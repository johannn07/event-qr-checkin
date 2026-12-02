package com.johannn07.checkin.dto;

import java.time.OffsetDateTime;

import com.johannn07.checkin.entity.AuditAction;

/** One audit log row. actor is null when the attendee did it themself (self-service cancel). */
public record AuditLogResponse(
    Long id,
    OffsetDateTime createdAt,
    String actor,
    String actorRole,
    AuditAction action,
    Long eventId,
    String eventName,
    Long targetId,
    String details
) {}
