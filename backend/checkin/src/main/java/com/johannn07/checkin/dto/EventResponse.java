package com.johannn07.checkin.dto;

import java.time.OffsetDateTime;

import com.johannn07.checkin.entity.EventStatus;

/** registered = confirmed + checked in (what counts toward capacity). */
public record EventResponse(
    Long id,
    String name,
    String description,
    String venue,
    OffsetDateTime startsAt,
    OffsetDateTime endsAt,
    int capacity,
    EventStatus status,
    long registered,
    long spotsLeft,
    long waitlisted,
    boolean ended,
    boolean checkinOpen
) {
}
