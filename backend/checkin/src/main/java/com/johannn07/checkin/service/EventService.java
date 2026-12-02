package com.johannn07.checkin.service;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.johannn07.checkin.dto.CreateEventRequest;
import com.johannn07.checkin.dto.EventResponse;
import com.johannn07.checkin.entity.Event;
import com.johannn07.checkin.repository.EventRepository;
import com.johannn07.checkin.repository.RegistrationRepository;

@Service
public class EventService {
    private final EventRepository eventRepository;
    private final RegistrationRepository registrationRepository;
    
    public EventService(EventRepository eventRepository, RegistrationRepository registrationRepository) {
        this.eventRepository = eventRepository;
        this.registrationRepository = registrationRepository;
    }

    public List<EventResponse> listEvents() {
        return eventRepository.findAll().stream()
            .map(this::toResponse)
            .toList();
    }

    public EventResponse getEvent(Long id){
        var event = eventRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Event with id: " + id + " not found"));
        return toResponse(event);
    }

    @Transactional
    public EventResponse createEvent(CreateEventRequest request) {
        if (request.endsAt() != null && !request.endsAt().isAfter(request.startsAt())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "endsAt must be after startsAt");
        }

        Event event = new Event();
        event.setName(request.name().trim());
        event.setDescription(request.description() != null ? request.description().trim() : null);
        event.setVenue(request.venue() != null ? request.venue().trim() : null);
        event.setStartsAt(request.startsAt());
        event.setEndsAt(request.endsAt());
        event.setCapacity(request.capacity());
        eventRepository.save(event);

        return toResponse(event);
    }

    private EventResponse toResponse(Event event){
        long registered = registrationRepository.countByEventId(event.getId());
        long spotsLeft = Math.max(0, event.getCapacity() - registered);
        return new EventResponse(
            event.getId(),
            event.getName(),
            event.getDescription(),
            event.getVenue(),
            event.getStartsAt(),
            event.getEndsAt(),
            event.getCapacity(),
            registered,
            spotsLeft
        );
    }
}
