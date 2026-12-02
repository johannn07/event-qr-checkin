package com.johannn07.checkin.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.johannn07.checkin.dto.DashboardEventResponse;
import com.johannn07.checkin.service.EventService;

/** Staff-only counts per event (dashboard, and the live counter on the check-in screen). */
@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    private final EventService eventService;

    public DashboardController(EventService eventService) {
        this.eventService = eventService;
    }

    @GetMapping
    public List<DashboardEventResponse> dashboard() {
        return eventService.dashboard();
    }

    @GetMapping("/events/{id}")
    public DashboardEventResponse event(@PathVariable Long id) {
        return eventService.dashboardEvent(id);
    }
}
