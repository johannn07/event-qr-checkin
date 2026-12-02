package com.johannn07.checkin.entity;

import java.time.OffsetDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "audit_logs")
@Getter
@Setter
public class AuditLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Who did it. Null = the attendee themself (self-service cancel). */
    @JoinColumn(name = "staff_user_id")
    @ManyToOne(fetch = FetchType.LAZY)
    private StaffUser staffUser;

    @Enumerated(EnumType.STRING)
    private AuditAction action;

    /** Event id for EVENT_*, staff user id for STAFF_CREATED, otherwise the registration id. */
    private Long targetId;

    @JoinColumn(name = "event_id")
    @ManyToOne(fetch = FetchType.LAZY)
    private Event event;

    private String details;

    @Column(insertable = false, updatable = false)
    private OffsetDateTime createdAt;
}
