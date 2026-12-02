package com.johannn07.checkin.entity;

import java.util.List;

/** Only CONFIRMED and CHECKED_IN count toward an event's capacity. */
public enum RegistrationStatus {
    CONFIRMED,
    CHECKED_IN,
    WAITLISTED,
    CANCELLED;

    /** Statuses that take a spot. */
    public static final List<RegistrationStatus> HOLDS_SPOT = List.of(CONFIRMED, CHECKED_IN);
}
