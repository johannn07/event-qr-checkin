-- V3: Level 2 — event status, registration status (waitlist / cancel), undo check-in

-- Events: DRAFT (hidden from attendees), PUBLISHED (open), CLOSED (no new registrations)
ALTER TABLE events
    ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED'
        CHECK (status IN ('DRAFT', 'PUBLISHED', 'CLOSED'));
ALTER TABLE events ALTER COLUMN status DROP DEFAULT;

-- Registrations: only CONFIRMED and CHECKED_IN count toward capacity
ALTER TABLE registrations
    ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED'
        CHECK (status IN ('CONFIRMED', 'CHECKED_IN', 'WAITLISTED', 'CANCELLED'));
UPDATE registrations SET status = 'CHECKED_IN' WHERE checked_in_at IS NOT NULL;
ALTER TABLE registrations ALTER COLUMN status DROP DEFAULT;

ALTER TABLE registrations
    ADD COLUMN cancelled_at       TIMESTAMPTZ,
    -- last time a check-in was undone, and by whom
    ADD COLUMN check_in_undone_at TIMESTAMPTZ,
    ADD COLUMN check_in_undone_by BIGINT REFERENCES staff_users (id);

-- One ACTIVE registration per email per event: a cancelled one no longer blocks re-registering
ALTER TABLE registrations DROP CONSTRAINT uq_registrations_event_email;
CREATE UNIQUE INDEX uq_registrations_event_email_active
    ON registrations (event_id, email)
    WHERE status <> 'CANCELLED';

CREATE INDEX idx_registrations_event_status ON registrations (event_id, status);

-- One person on the full event's waitlist, so testers can see and promote the waitlist
INSERT INTO registrations (event_id, full_name, email, mobile, ticket_code, status)
SELECT id, 'Carlo Mendoza', 'carlo.mendoza@example.com', '09171234504', gen_random_uuid()::text, 'WAITLISTED'
FROM events
WHERE name = 'Cebu Startup Pitch Night';
