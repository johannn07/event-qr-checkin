package com.johannn07.checkin.service;

import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.johannn07.checkin.dto.TicketResponse;
import com.johannn07.checkin.entity.AuditAction;
import com.johannn07.checkin.entity.Registration;
import com.johannn07.checkin.entity.RegistrationStatus;
import com.johannn07.checkin.repository.EventRepository;
import com.johannn07.checkin.repository.RegistrationRepository;
import com.johannn07.checkin.repository.StaffUserRepository;

@Service
public class CheckinService {
    private static final DateTimeFormatter TIME_FMT =
        DateTimeFormatter.ofPattern("MMM d, h:mm a").withZone(EventTimes.MANILA);
    private static final DateTimeFormatter DAY_FMT =
        DateTimeFormatter.ofPattern("MMM d").withZone(EventTimes.MANILA);

    private final EventRepository eventRepository;
    private final RegistrationRepository registrationRepository;
    private final StaffUserRepository staffUserRepository;
    private final AuditService auditService;
    private final boolean eventDayOnly;

    public CheckinService(EventRepository eventRepository, RegistrationRepository registrationRepository,
            StaffUserRepository staffUserRepository, AuditService auditService,
            @Value("${app.checkin.event-day-only:true}") boolean eventDayOnly) {
        this.eventRepository = eventRepository;
        this.registrationRepository = registrationRepository;
        this.staffUserRepository = staffUserRepository;
        this.auditService = auditService;
        this.eventDayOnly = eventDayOnly;
    }

    /**
     * Checks a ticket in for the event chosen on the check-in screen.
     * Order: is check-in open for this event today, does the code belong to this event,
     * then what is its status. Only a Confirmed ticket gets checked in.
     * 409 = already checked in (yellow); 422 = waitlisted or cancelled (red).
     */
    @Transactional
    public TicketResponse checkIn(Long eventId, String ticketCode, String staffUsername) {
        var event = eventRepository.findById(eventId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Event with id: " + eventId + " not found"));

        if (eventDayOnly && !EventTimes.isEventDay(event, EventTimes.today())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Check-in for this event is only open on the event day (" + DAY_FMT.format(event.getStartsAt()) + ")");
        }

        var registration = findForEvent(eventId, ticketCode);

        switch (registration.getStatus()) {
            case CHECKED_IN -> throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Already checked in at " + TIME_FMT.format(registration.getCheckedInAt()));
            case WAITLISTED -> throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT,
                "On waitlist — not confirmed");
            case CANCELLED -> throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT, "Cancelled");
            case CONFIRMED -> {
                var staff = staffUserRepository.findByUsername(staffUsername).orElse(null);
                registration.setStatus(RegistrationStatus.CHECKED_IN);
                registration.setCheckedInAt(OffsetDateTime.now());
                registration.setCheckedInBy(staff);
                // no save() needed: the entity is managed, so the change is flushed on commit
                auditService.record(AuditAction.CHECKED_IN, staff, event, registration.getId(),
                    RegistrationService.describe(registration));
            }
        }
        return TicketResponse.of(registration);
    }

    /**
     * Undoes a mistaken check-in: the ticket goes back to Confirmed and can be checked in again.
     * Who undid it and when is kept on the registration.
     */
    @Transactional
    public TicketResponse undoCheckIn(Long eventId, String ticketCode, String staffUsername) {
        var registration = findForEvent(eventId, ticketCode);

        if (registration.getStatus() != RegistrationStatus.CHECKED_IN) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This ticket is not checked in");
        }

        var staff = staffUserRepository.findByUsername(staffUsername).orElse(null);
        String firstCheckIn = registration.getCheckedInAt() != null
            ? " · was checked in " + TIME_FMT.format(registration.getCheckedInAt())
                + (registration.getCheckedInBy() != null ? " by " + registration.getCheckedInBy().getUsername() : "")
            : "";
        registration.setStatus(RegistrationStatus.CONFIRMED);
        registration.setCheckedInAt(null);
        registration.setCheckedInBy(null);
        registration.setCheckInUndoneAt(OffsetDateTime.now());
        registration.setCheckInUndoneBy(staff);
        auditService.record(AuditAction.CHECK_IN_UNDONE, staff, registration.getEvent(), registration.getId(),
            RegistrationService.describe(registration) + firstCheckIn);
        return TicketResponse.of(registration);
    }

    /** Unknown code and a code from another event look the same to staff: "Invalid ticket". Row is locked. */
    private Registration findForEvent(Long eventId, String ticketCode) {
        return registrationRepository.findByTicketCodeForUpdate(ticketCode.trim())
            .filter(r -> r.getEvent().getId().equals(eventId))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Invalid ticket"));
    }
}
