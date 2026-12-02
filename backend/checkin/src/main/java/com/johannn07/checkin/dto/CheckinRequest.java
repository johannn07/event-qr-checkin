package com.johannn07.checkin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CheckinRequest (
    @NotNull Long eventId,
    @NotBlank String ticketCode
){}
