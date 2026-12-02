package com.johannn07.checkin.dto;

import jakarta.validation.constraints.NotBlank;

public record TicketLookupRequest(
    @NotBlank String ticketCode,
    @NotBlank String email
) {}
