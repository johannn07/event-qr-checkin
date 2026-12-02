package com.johannn07.checkin.dto;

import java.time.OffsetDateTime;

import com.johannn07.checkin.entity.Registration;

public record TicketResponse(
    String ticketCode,
    String fullName,
    Long eventId,
    String eventName,
    String venue,
    OffsetDateTime startsAt,
    OffsetDateTime endsAt,
    OffsetDateTime checkedInAt
) {
    public static TicketResponse of(Registration registration) {
        var event = registration.getEvent();
        return new TicketResponse(
            registration.getTicketCode(),
            registration.getFullName(),
            event.getId(),
            event.getName(),
            event.getVenue(),
            event.getStartsAt(),
            event.getEndsAt(),
            registration.getCheckedInAt()
        );
    }
}
