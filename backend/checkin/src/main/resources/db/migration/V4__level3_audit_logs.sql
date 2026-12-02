-- V4: Level 3 — audit log of key staff and attendee actions (who, what, when)

CREATE TABLE audit_logs (
    id            BIGSERIAL    PRIMARY KEY,
    -- who did it; NULL = the attendee themself (self-service cancel from the ticket page)
    staff_user_id BIGINT       REFERENCES staff_users (id),
    action        VARCHAR(40)  NOT NULL
        CHECK (action IN ('EVENT_CREATED', 'EVENT_UPDATED', 'REGISTRATION_CANCELLED',
                          'WAITLIST_PROMOTED', 'CHECKED_IN', 'CHECK_IN_UNDONE', 'STAFF_CREATED')),
    -- what it was done to: the event id for EVENT_*, the staff user id for STAFF_CREATED,
    -- otherwise the registration id
    target_id     BIGINT,
    -- the event it belongs to (for filtering the log by event); NULL for STAFF_CREATED
    event_id      BIGINT       REFERENCES events (id),
    details       TEXT,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_event ON audit_logs (event_id, id DESC);
