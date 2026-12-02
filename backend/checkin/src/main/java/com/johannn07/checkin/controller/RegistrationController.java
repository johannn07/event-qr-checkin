package com.johannn07.checkin.controller;

import java.nio.charset.StandardCharsets;
import java.util.List;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.johannn07.checkin.dto.AttendeeResponse;
import com.johannn07.checkin.dto.RegisterRequest;
import com.johannn07.checkin.dto.TicketResponse;
import com.johannn07.checkin.service.RegistrationService;

import jakarta.validation.Valid;

@RestController
@RequestMapping ("/api/events/{eventId}")
public class RegistrationController {
    private final RegistrationService registrationService;

    public RegistrationController(RegistrationService registrationService) {
        this.registrationService = registrationService;
    }

    @GetMapping("/registrations")
    public List<AttendeeResponse> list(@PathVariable Long eventId) {
        return registrationService.listAttendees(eventId);
    }

    @PostMapping("/registrations")
    @ResponseStatus(HttpStatus.CREATED)
    public TicketResponse register(@PathVariable Long eventId, @Valid @RequestBody RegisterRequest request) {
        return registrationService.register(eventId, request);
    }

    /** Staff cancel from the attendee list. */
    @PostMapping("/registrations/{ticketCode}/cancel")
    public TicketResponse cancel(@PathVariable Long eventId, @PathVariable String ticketCode, Authentication auth) {
        return registrationService.cancelByStaff(eventId, ticketCode, auth.getName());
    }

    /** Staff promote the first person on the waitlist to Confirmed. */
    @PostMapping("/waitlist/promote")
    public TicketResponse promote(@PathVariable Long eventId, Authentication auth) {
        return registrationService.promoteFirstWaitlisted(eventId, auth.getName());
    }

    /** Attendee list as a CSV file that opens in Excel. */
    @GetMapping("/registrations/export")
    public ResponseEntity<byte[]> export(@PathVariable Long eventId) {
        String csv = registrationService.exportCsv(eventId);
        String slug = registrationService.eventName(eventId).toLowerCase()
            .replaceAll("[^a-z0-9]+", "-")
            .replaceAll("^-+|-+$", "");
        return ResponseEntity.ok()
            .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
            .header(HttpHeaders.CONTENT_DISPOSITION,
                ContentDisposition.attachment().filename(slug + "-attendees.csv").build().toString())
            .body(csv.getBytes(StandardCharsets.UTF_8));
    }
}
