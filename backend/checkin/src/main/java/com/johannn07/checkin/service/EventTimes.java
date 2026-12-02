package com.johannn07.checkin.service;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;

import com.johannn07.checkin.entity.Event;

/** Time rules shared by events, registration, and check-in. All dates are Cebu time. */
public final class EventTimes {
    public static final ZoneId MANILA = ZoneId.of("Asia/Manila");

    private EventTimes() {
    }

    /** An event has ended once its end time (or start time, if it has no end) has passed. */
    public static boolean isEnded(Event event, OffsetDateTime now) {
        OffsetDateTime end = event.getEndsAt() != null ? event.getEndsAt() : event.getStartsAt();
        return now.isAfter(end);
    }

    /** True when today (Manila) falls between the event's start date and end date. */
    public static boolean isEventDay(Event event, LocalDate today) {
        LocalDate first = event.getStartsAt().atZoneSameInstant(MANILA).toLocalDate();
        LocalDate last = event.getEndsAt() != null
            ? event.getEndsAt().atZoneSameInstant(MANILA).toLocalDate()
            : first;
        return !today.isBefore(first) && !today.isAfter(last);
    }

    public static LocalDate today() {
        return LocalDate.now(MANILA);
    }
}
