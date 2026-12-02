package com.johannn07.checkin.dto;

import java.time.OffsetDateTime;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record CreateEventRequest(
    @NotBlank @Size(max=200) String name,
    String description,
    @Size(max=200) String venue,
    @NotNull OffsetDateTime startsAt,
    OffsetDateTime endsAt,
    @NotNull @Positive Integer capacity
) {}
