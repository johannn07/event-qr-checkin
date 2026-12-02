package com.johannn07.checkin.service;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.johannn07.checkin.dto.AttendeeResponse;
import com.johannn07.checkin.dto.RegisterRequest;
import com.johannn07.checkin.dto.TicketLookupRequest;
import com.johannn07.checkin.dto.TicketResponse;
import com.johannn07.checkin.entity.Registration;
import com.johannn07.checkin.repository.EventRepository;
import com.johannn07.checkin.repository.RegistrationRepository;

import org.springframework.transaction.annotation.Transactional;

@Service 
public class RegistrationService {
    private final EventRepository eventRepository;
    private final RegistrationRepository registrationRepository;

    public RegistrationService(EventRepository eventRepository, RegistrationRepository registrationRepository) {
        this.eventRepository = eventRepository;
        this.registrationRepository = registrationRepository;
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
            .map(TicketResponse::of)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ticket not found"));
    }

    @Transactional 
    public List<AttendeeResponse> listAttendees(Long eventId) {
        if (!eventRepository.existsById(eventId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Event with id: " + eventId + " not found");
        }
        
        return registrationRepository.findByEventIdOrderByCreatedAtAsc(eventId).stream()
            .map(registration -> new AttendeeResponse(
                registration.getFullName(),
                registration.getEmail(),
                registration.getMobile(),
                registration.getTicketCode(),
                registration.getCheckedInAt(),
                registration.getCreatedAt()
            ))
            .toList();
    }

    @Transactional
    public TicketResponse register(Long eventId, RegisterRequest request) {
        var event = eventRepository.findByIdForUpdate(eventId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Event with id: " + eventId + " not found"));
        
        if (EventTimes.isEnded(event, OffsetDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This event has ended");
        }

        String email = request.email().trim().toLowerCase();

        if (registrationRepository.existsByEventIdAndEmail(eventId, email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered for this event");
        }

        if (registrationRepository.countByEventId(eventId) >= event.getCapacity()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Event is full");
        }

        Registration registration = new Registration();
        registration.setEvent(event);
        registration.setFullName(request.fullName().trim());
        registration.setEmail(email);
        registration.setMobile(request.mobile().trim());
        registration.setTicketCode(UUID.randomUUID().toString());
        registrationRepository.save(registration);

        return TicketResponse.of(registration);
    }
}
