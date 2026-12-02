package com.johannn07.checkin.service;

import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.johannn07.checkin.dto.AttendeeResponse;
import com.johannn07.checkin.dto.RegisterRequest;
import com.johannn07.checkin.dto.TicketLookupRequest;
import com.johannn07.checkin.dto.TicketResponse;
import com.johannn07.checkin.entity.AuditAction;
import com.johannn07.checkin.entity.Event;
import com.johannn07.checkin.entity.EventStatus;
import com.johannn07.checkin.entity.Registration;
import com.johannn07.checkin.entity.RegistrationStatus;
import com.johannn07.checkin.entity.StaffUser;
import com.johannn07.checkin.repository.EventRepository;
import com.johannn07.checkin.repository.RegistrationRepository;
import com.johannn07.checkin.repository.StaffUserRepository;
import com.johannn07.checkin.service.email.TicketEmailEvent;

@Service
public class RegistrationService {
    private static final DateTimeFormatter CSV_TIME =
        DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm").withZone(EventTimes.MANILA);

    private final EventRepository eventRepository;
    private final RegistrationRepository registrationRepository;
    private final StaffUserRepository staffUserRepository;
    private final AuditService auditService;
    private final ApplicationEventPublisher events;

    public RegistrationService(EventRepository eventRepository, RegistrationRepository registrationRepository,
            StaffUserRepository staffUserRepository, AuditService auditService, ApplicationEventPublisher events) {
        this.eventRepository = eventRepository;
        this.registrationRepository = registrationRepository;
        this.staffUserRepository = staffUserRepository;
        this.auditService = auditService;
        this.events = events;
    }

    /**
     * Finds a ticket only when the code AND the email match. A wrong code and a wrong
     * email give the same 404, so the response never reveals whether a code exists.
     */
    @Transactional (readOnly = true)
    public TicketResponse lookupTicket(TicketLookupRequest request) {
        String email = request.email().trim().toLowerCase();
        return registrationRepository.findByTicketCode(request.ticketCode().trim())
            .filter(registration -> registration.getEmail().equals(email))
            .map(this::toTicket)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ticket not found"));
    }

    @Transactional (readOnly = true)
    public List<AttendeeResponse> listAttendees(Long eventId) {
        if (!eventRepository.existsById(eventId)) {
            throw eventNotFound(eventId);
        }

        // id order = sign-up order, which is also waitlist order
        int[] waitlistPosition = {0};
        return registrationRepository.findByEventIdOrderByIdAsc(eventId).stream()
            .map(registration -> new AttendeeResponse(
                registration.getFullName(),
                registration.getEmail(),
                registration.getMobile(),
                registration.getTicketCode(),
                registration.getStatus(),
                registration.getStatus() == RegistrationStatus.WAITLISTED ? ++waitlistPosition[0] : null,
                registration.getCheckedInAt(),
                username(registration.getCheckedInBy()),
                registration.getCheckInUndoneAt(),
                username(registration.getCheckInUndoneBy()),
                registration.getCancelledAt(),
                registration.getCreatedAt()
            ))
            .toList();
    }

    /**
     * Registers an attendee. The event row is locked, so two people can't both take the last spot.
     * When the event is full, the attendee joins the waitlist only if they asked to (request.waitlist).
     */
    @Transactional
    public TicketResponse register(Long eventId, RegisterRequest request) {
        var event = eventRepository.findByIdForUpdate(eventId)
            .filter(e -> e.getStatus() != EventStatus.DRAFT)
            .orElseThrow(() -> eventNotFound(eventId));

        if (EventTimes.isEnded(event, OffsetDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This event has ended");
        }
        if (event.getStatus() == EventStatus.CLOSED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Registration for this event is closed");
        }

        String email = request.email().trim().toLowerCase();

        // a cancelled registration doesn't block signing up again
        if (registrationRepository.existsByEventIdAndEmailAndStatusNot(eventId, email, RegistrationStatus.CANCELLED)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered for this event");
        }

        boolean full = spotsTaken(eventId) >= event.getCapacity();
        if (full && !request.wantsWaitlist()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Event is full. You can join the waitlist instead.");
        }

        Registration registration = new Registration();
        registration.setEvent(event);
        registration.setFullName(request.fullName().trim());
        registration.setEmail(email);
        registration.setMobile(request.mobile().trim());
        registration.setTicketCode(UUID.randomUUID().toString());
        registration.setStatus(full ? RegistrationStatus.WAITLISTED : RegistrationStatus.CONFIRMED);
        registrationRepository.save(registration);

        var ticket = toTicket(registration);
        // sent after the transaction commits (see TicketEmailSender), never for a rolled-back registration
        events.publishEvent(new TicketEmailEvent(TicketEmailEvent.Kind.REGISTERED, email, ticket));
        return ticket;
    }

    /** Attendee cancels their own ticket from the lookup page (code + email must match). */
    @Transactional
    public TicketResponse cancelOwnTicket(TicketLookupRequest request) {
        String code = request.ticketCode().trim();
        String email = request.email().trim().toLowerCase();
        Long eventId = registrationRepository.findEventIdByTicketCode(code)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ticket not found"));
        var registration = lockForCancel(eventId, code);
        if (!registration.getEmail().equals(email)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Ticket not found");
        }
        return cancel(registration, null);
    }

    /** Staff cancel any registration of this event from the attendee list. */
    @Transactional
    public TicketResponse cancelByStaff(Long eventId, String ticketCode, String staffUsername) {
        var registration = lockForCancel(eventId, ticketCode.trim());
        if (!registration.getEvent().getId().equals(eventId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Ticket not found for this event");
        }
        return cancel(registration, staff(staffUsername));
    }

    /**
     * Moves the first person on the waitlist to Confirmed, if a spot is open.
     * Locks the event (spot count) and the waitlisted row (so two staff can't promote twice).
     */
    @Transactional
    public TicketResponse promoteFirstWaitlisted(Long eventId, String staffUsername) {
        var event = eventRepository.findByIdForUpdate(eventId).orElseThrow(() -> eventNotFound(eventId));

        if (EventTimes.isEnded(event, OffsetDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This event has ended");
        }
        var next = registrationRepository.findFirstByEventIdAndStatusOrderByIdAsc(eventId, RegistrationStatus.WAITLISTED)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "No one is on the waitlist"));
        if (spotsTaken(eventId) >= event.getCapacity()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "No spot is open. Cancel a registration or raise the capacity first.");
        }

        next.setStatus(RegistrationStatus.CONFIRMED);
        auditService.record(AuditAction.WAITLIST_PROMOTED, staff(staffUsername), event, next.getId(), describe(next));
        var ticket = toTicket(next);
        events.publishEvent(new TicketEmailEvent(TicketEmailEvent.Kind.PROMOTED, next.getEmail(), ticket));
        return ticket;
    }

    /**
     * The attendee list as CSV for Excel: UTF-8 with a BOM (so names like "Peña" show correctly),
     * Manila times, and the mobile written as ="0917..." so Excel keeps the leading zero.
     */
    @Transactional(readOnly = true)
    public String exportCsv(Long eventId) {
        var csv = new StringBuilder("﻿");
        csv.append("Name,Email,Mobile,Ticket code,Status,Waitlist #,Registered at,Checked in at,Checked in by,Cancelled at\r\n");
        for (var a : listAttendees(eventId)) {
            csv.append(String.join(",",
                quote(a.fullName()),
                quote(a.email()),
                "\"=\"\"" + a.mobile() + "\"\"\"", // mobile is always 11 digits (DB check), safe to wrap
                quote(a.ticketCode()),
                quote(a.status().name()),
                a.waitlistPosition() != null ? a.waitlistPosition().toString() : "",
                time(a.createdAt()),
                time(a.checkedInAt()),
                quote(a.checkedInBy()),
                time(a.cancelledAt())
            )).append("\r\n");
        }
        return csv.toString();
    }

    @Transactional(readOnly = true)
    public String eventName(Long eventId) {
        return eventRepository.findById(eventId).map(Event::getName).orElseThrow(() -> eventNotFound(eventId));
    }

    /**
     * Lock order is event, then registration (same as register and promote) so these never deadlock.
     * The registration is loaded only after the lock, so its status is current.
     */
    private Registration lockForCancel(Long eventId, String ticketCode) {
        eventRepository.findByIdForUpdate(eventId).orElseThrow(() -> eventNotFound(eventId));
        return registrationRepository.findByTicketCodeForUpdate(ticketCode)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ticket not found"));
    }

    /**
     * Checked-in tickets can't be cancelled; cancelling frees a spot (the status no longer counts).
     * staffUser null = the attendee cancelled it themself.
     */
    private TicketResponse cancel(Registration registration, StaffUser staffUser) {
        var previous = registration.getStatus();
        switch (registration.getStatus()) {
            case CHECKED_IN -> throw new ResponseStatusException(HttpStatus.CONFLICT,
                "This ticket is already checked in and can't be cancelled");
            case CANCELLED -> throw new ResponseStatusException(HttpStatus.CONFLICT,
                "This registration is already cancelled");
            case CONFIRMED, WAITLISTED -> {
                registration.setStatus(RegistrationStatus.CANCELLED);
                registration.setCancelledAt(OffsetDateTime.now());
            }
        }
        auditService.record(AuditAction.REGISTRATION_CANCELLED, staffUser, registration.getEvent(), registration.getId(),
            describe(registration) + " · was " + previous + (staffUser == null ? " · by the attendee" : ""));
        return toTicket(registration);
    }

    private StaffUser staff(String username) {
        return staffUserRepository.findByUsername(username).orElse(null);
    }

    /** "Maria Santos · ticket 1a2b3c4d…" for the audit log (start of the code only). */
    static String describe(Registration registration) {
        String code = registration.getTicketCode();
        return registration.getFullName() + " · ticket " + (code.length() > 8 ? code.substring(0, 8) + "…" : code);
    }

    private long spotsTaken(Long eventId) {
        return registrationRepository.countByEventIdAndStatusIn(eventId, RegistrationStatus.HOLDS_SPOT);
    }

    /** Adds the waitlist position ("You are #3") for waitlisted tickets. */
    private TicketResponse toTicket(Registration registration) {
        if (registration.getStatus() != RegistrationStatus.WAITLISTED) {
            return TicketResponse.of(registration);
        }
        long ahead = registrationRepository.countByEventIdAndStatusAndIdLessThan(
            registration.getEvent().getId(), RegistrationStatus.WAITLISTED, registration.getId());
        return TicketResponse.of(registration, (int) ahead + 1);
    }

    private static String time(OffsetDateTime time) {
        return time != null ? CSV_TIME.format(time) : "";
    }

    /** Quotes a CSV value; a leading = + - @ gets a ' so Excel never runs it as a formula. */
    private static String quote(String value) {
        if (value == null) {
            return "";
        }
        String safe = !value.isEmpty() && "=+-@\t\r".indexOf(value.charAt(0)) >= 0 ? "'" + value : value;
        return "\"" + safe.replace("\"", "\"\"") + "\"";
    }

    private static String username(StaffUser user) {
        return user != null ? user.getUsername() : null;
    }

    private static ResponseStatusException eventNotFound(Long eventId) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Event with id: " + eventId + " not found");
    }
}
