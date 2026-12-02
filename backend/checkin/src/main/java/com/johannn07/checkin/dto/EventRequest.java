package com.johannn07.checkin.dto;

import java.time.OffsetDateTime;

import com.johannn07.checkin.entity.EventStatus;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Body for creating (POST) and editing (PUT) an event. */
public record EventRequest(
    @NotBlank @Size(max=200) String name,
    String description,
    @Size(max=200) String venue,
    @NotNull OffsetDateTime startsAt,
    @NotNull OffsetDateTime endsAt,
    @NotNull @Min(value = 1, message = "Capacity must be at least 1") Integer capacity,
    @NotNull EventStatus status
) {}
