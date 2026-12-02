package com.johannn07.checkin.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.johannn07.checkin.dto.EventRequest;
import com.johannn07.checkin.dto.EventResponse;
import com.johannn07.checkin.service.EventService;

import jakarta.validation.Valid;

@RestController
@RequestMapping ("/api/events")
public class EventController {
    private final EventService eventService;

    public EventController(EventService eventService) {
        this.eventService = eventService;
    }

    /** Public list: Published events only. */
    @GetMapping
    public List<EventResponse> listEvents() {
        return eventService.listPublishedEvents();
    }

    /** Public, but a Draft event is only visible to signed-in staff. */
    @GetMapping("/{id}")
    public EventResponse getEvent(@PathVariable Long id, Authentication auth) {
        boolean staff = auth != null && auth.isAuthenticated() && !(auth instanceof AnonymousAuthenticationToken);
        return eventService.getEvent(id, staff);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EventResponse createEvent(@Valid @RequestBody EventRequest request, Authentication auth) {
        return eventService.createEvent(request, auth.getName());
    }

    @PutMapping("/{id}")
    public EventResponse updateEvent(@PathVariable Long id, @Valid @RequestBody EventRequest request,
            Authentication auth) {
        return eventService.updateEvent(id, request, auth.getName());
    }
}
