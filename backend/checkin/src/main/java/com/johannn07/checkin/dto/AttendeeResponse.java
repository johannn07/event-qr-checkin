package com.johannn07.checkin.dto;

import java.time.OffsetDateTime;

import com.johannn07.checkin.entity.RegistrationStatus;

public record AttendeeResponse(
    String fullName, 
    String email, 
    String mobile,
    String ticketCode,
    RegistrationStatus status,
    Integer waitlistPosition,
    OffsetDateTime checkedInAt,
    String checkedInBy,
    OffsetDateTime checkInUndoneAt,
    String checkInUndoneBy,
    OffsetDateTime cancelledAt,
    OffsetDateTime createdAt
) {}
