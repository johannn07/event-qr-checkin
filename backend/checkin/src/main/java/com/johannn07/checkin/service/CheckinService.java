package com.johannn07.checkin.service;

import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.johannn07.checkin.dto.TicketResponse;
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
    private final boolean eventDayOnly;

    public CheckinService(EventRepository eventRepository, RegistrationRepository registrationRepository,
            StaffUserRepository staffUserRepository,
            @Value("${app.checkin.event-day-only:true}") boolean eventDayOnly) {
        this.eventRepository = eventRepository;
        this.registrationRepository = registrationRepository;
        this.staffUserRepository = staffUserRepository;
        this.eventDayOnly = eventDayOnly;
    }

    /**
     * Checks a ticket in for the event chosen on the check-in screen.
     * Order: is check-in open for this event today, does the code belong to this event,
     * then has it already been used.
     */
    @Transactional
    public TicketResponse checkIn(Long eventId, String ticketCode, String staffUsername) {
        var event = eventRepository.findById(eventId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Event with id: " + eventId + " not found"));

        if (eventDayOnly && !EventTimes.isEventDay(event, EventTimes.today())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Check-in for this event is only open on the event day (" + DAY_FMT.format(event.getStartsAt()) + ")");
        }

        // Unknown code and a code from another event look the same to staff: "Invalid ticket"
        var registration = registrationRepository.findByTicketCodeForUpdate(ticketCode.trim())
            .filter(r -> r.getEvent().getId().equals(eventId))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Invalid ticket"));

        if (registration.getCheckedInAt() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Already checked in at " + TIME_FMT.format(registration.getCheckedInAt()));
        }

        registration.setCheckedInAt(OffsetDateTime.now());
        registration.setCheckedInBy(staffUserRepository.findByUsername(staffUsername).orElse(null));
        // no save() needed: the entity is managed, so the change is flushed on commit

        return TicketResponse.of(registration);
    }
}
