package com.johannn07.checkin.entity;

/** What an audit log entry records. Stored as text (see the CHECK in V4__level3_audit_logs.sql). */
public enum AuditAction {
    EVENT_CREATED,
    EVENT_UPDATED,
    REGISTRATION_CANCELLED,
    WAITLIST_PROMOTED,
    CHECKED_IN,
    CHECK_IN_UNDONE,
    STAFF_CREATED
}
