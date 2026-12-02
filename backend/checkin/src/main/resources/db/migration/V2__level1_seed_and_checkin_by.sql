-- V2: Level 1 seed data and who checked each ticket in

-- Staff user who checked the ticket in (NULL until checked in)
ALTER TABLE registrations ADD COLUMN checked_in_by BIGINT REFERENCES staff_users (id);

-- Demo event details from the activity brief
UPDATE events
SET venue = 'Ayala Center Cebu, Function Room 2',
    description = 'Community meetup for Cebu developers: lightning talks, demos, and networking.'
WHERE name = 'Cebu Dev Meetup 2026';

-- A small event that is already full, so testers can see "Full" without 30 sign-ups
WITH full_event AS (
    INSERT INTO events (name, description, venue, starts_at, ends_at, capacity)
    VALUES (
        'Cebu Startup Pitch Night',
        'Five local startups pitch to a panel of mentors. Small room, limited seats.',
        'The Company Cebu, Mandaue City',
        '2026-12-19 18:30+08',
        '2026-12-19 21:00+08',
        3
    )
    RETURNING id
)
INSERT INTO registrations (event_id, full_name, email, mobile, ticket_code)
SELECT full_event.id, seed.full_name, seed.email, seed.mobile, gen_random_uuid()::text
FROM full_event,
     (VALUES
        ('Maria Santos',   'maria.santos@example.com',   '09171234501'),
        ('Jose Reyes',     'jose.reyes@example.com',     '09171234502'),
        ('Ana Villanueva', 'ana.villanueva@example.com', '09171234503')
     ) AS seed (full_name, email, mobile);

-- A past event, shown as "Ended"
INSERT INTO events (name, description, venue, starts_at, ends_at, capacity)
VALUES (
    'Cebu Dev Meetup 2025',
    'Last year''s meetup.',
    'Ayala Center Cebu, Function Room 2',
    '2025-12-13 18:00+08',
    '2025-12-13 21:00+08',
    30
);
