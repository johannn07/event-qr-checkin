package com.johannn07.checkin.controller;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.johannn07.checkin.dto.TicketLookupRequest;
import com.johannn07.checkin.dto.TicketResponse;
import com.johannn07.checkin.service.RegistrationService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/tickets")
public class TicketController {
    private final RegistrationService registrationService;

    public TicketController(RegistrationService registrationService) {
        this.registrationService = registrationService;
    }

    // POST so the email stays out of the URL (and out of server logs and browser history)
    @PostMapping("/lookup")
    public TicketResponse lookupTicket(@Valid @RequestBody TicketLookupRequest request) {
        return registrationService.lookupTicket(request);
    }

    /** Attendee cancels their own ticket: same code + email check as lookup. */
    @PostMapping("/cancel")
    public TicketResponse cancelTicket(@Valid @RequestBody TicketLookupRequest request) {
        return registrationService.cancelOwnTicket(request);
    }

}
