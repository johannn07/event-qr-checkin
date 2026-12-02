package com.johannn07.checkin.dto;

import java.time.OffsetDateTime;

import com.johannn07.checkin.entity.EventStatus;

/**
 * Staff view of one event. confirmed = everyone holding a spot (confirmed + checked in).
 * noShows = confirmed but not checked in; null until the event has started.
 */
public record DashboardEventResponse(
    Long id,
    String name,
    String venue,
    OffsetDateTime startsAt,
    OffsetDateTime endsAt,
    EventStatus status,
    int capacity,
    long confirmed,
    long checkedIn,
    long waitlisted,
    long cancelled,
    Long noShows,
    boolean started,
    boolean ended,
    boolean checkinOpen
) {}
