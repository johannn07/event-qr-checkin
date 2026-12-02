package com.johannn07.checkin.dto;

import java.time.OffsetDateTime;

import com.johannn07.checkin.entity.Registration;
import com.johannn07.checkin.entity.RegistrationStatus;

/** waitlistPosition is 1-based and only set while the ticket is WAITLISTED. */
public record TicketResponse(
    String ticketCode,
    String fullName,
    Long eventId,
    String eventName,
    String venue,
    OffsetDateTime startsAt,
    OffsetDateTime endsAt,
    RegistrationStatus status,
    Integer waitlistPosition,
    OffsetDateTime checkedInAt
) {
    public static TicketResponse of(Registration registration) {
        return of(registration, null);
    }

    public static TicketResponse of(Registration registration, Integer waitlistPosition) {
        var event = registration.getEvent();
        return new TicketResponse(
            registration.getTicketCode(),
            registration.getFullName(),
            event.getId(),
            event.getName(),
            event.getVenue(),
            event.getStartsAt(),
            event.getEndsAt(),
            registration.getStatus(),
            registration.getStatus() == RegistrationStatus.WAITLISTED ? waitlistPosition : null,
            registration.getCheckedInAt()
        );
    }
}
