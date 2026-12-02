# event-qr-checkin

Event registration with QR tickets and door check-in. Intern activity: **Cebu Dev Meetup 2026**.

**Level reached:** Level 2 (all Level 1 and Level 2 checks pass). Camera scanning (Level 3 item 12) is also built.

## Tech stack

- **Backend:** Spring Boot 4.2, Java 25, Spring Security (session login, BCrypt), Spring Data JPA, Flyway
- **Database:** PostgreSQL (Supabase)
- **Frontend:** React 19 + Vite + TypeScript, React Router, `qrcode.react` (ticket QR), `html5-qrcode` (camera scan)

## Run locally

Requirements: Java 25, Node 20+, a Postgres database.

1. Copy `backend/checkin/.env.example` to `backend/checkin/.env` and fill in `DB_URL`, `DB_USER`, `DB_PASSWORD`.
2. Start the backend (port 8080). Flyway creates the tables and loads the seed data on first start:
   ```bash
   cd backend/checkin
   ./mvnw spring-boot:run
   ```
3. Start the frontend (port 5173, proxies `/api` to the backend):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
4. Open http://localhost:5173.

## Seed data

Loaded by Flyway migrations (`backend/checkin/src/main/resources/db/migration`):

| Event | Date (Cebu time) | Capacity | Why |
|---|---|---|---|
| Cebu Dev Meetup 2026 | Dec 12, 2026 · 6:00–9:00 PM | 30 | demo event |
| Cebu Startup Pitch Night | Dec 19, 2026 · 6:30–9:00 PM | 3 (3 confirmed + 1 waitlisted) | shows **Full** and the waitlist |
| Cebu Dev Meetup 2025 | Dec 13, 2025 | 30 | shows **Ended** |

## Demo staff login

Created on startup from `.env` if missing (passwords stored as BCrypt hashes):

| Role | Username | Password |
|---|---|---|
| Door staff | `staff` | `demo-staff-123` |
| Organizer | `organizer` | `demo-organizer-123` |

These are the `.env.example` values; use whatever you put in your `.env`.

**Check-in only works on the event day** (Asia/Manila). To test on another day, create an event for today as the organizer, or set `CHECKIN_EVENT_DAY_ONLY=false` in `.env`.

## Data model

| Table | Key columns |
|---|---|
| `events` | id, name, description, venue, starts_at, ends_at (> starts_at), capacity (> 0), status (`DRAFT` / `PUBLISHED` / `CLOSED`), created_at |
| `registrations` | id, event_id, full_name, email, mobile (`^09\d{9}$`), ticket_code (unique), status (`CONFIRMED` / `CHECKED_IN` / `WAITLISTED` / `CANCELLED`), checked_in_at, checked_in_by → staff_users, check_in_undone_at, check_in_undone_by → staff_users, cancelled_at, created_at · unique (event_id, email) **where status ≠ CANCELLED** |
| `staff_users` | id, username (unique), password_hash, role (`ORGANIZER` / `STAFF`), created_at |

## Features

- Event list with Cebu date/time, venue, spots left, **Full** and **Ended** badges
- Registration with field-level validation (client and server); duplicate email and capacity are checked on the server inside a row lock on the event
- Ticket page with QR (encodes the ticket code), event, time, venue, name; works on phones
- **Find my ticket** by ticket code + email; any wrong combination returns "Ticket not found" with no details
- Staff sign-in; staff API routes are protected on the server (401 when signed out)
- Check-in: choose the event, then type/paste or scan the code → **Checked in** (green) / **Already checked in** + first time (yellow) / **Invalid ticket** (red, unknown code or another event's code)
- Attendee list with registered/capacity and checked-in/registered totals, search by name or ticket code
- **Event management (organizer):** create and edit title, description, venue, date, start/end time, capacity, and status. Draft events are hidden from attendees; Closed events are hidden from the list and refuse new registrations (check-in still works). End must be after start, capacity ≥ 1, and capacity can't go below the confirmed + checked-in count (clear message)
- **Waitlist:** when an event is full, attendees join the waitlist and see "You are #N on the waitlist" with no QR. Scanning a waitlisted code shows **On waitlist — not confirmed** (red). Staff promote the first waitlisted person from the attendee list (only when a spot is open)
- **Cancel:** attendees cancel from the ticket lookup page (code + email); staff cancel from the attendee list. A cancelled ticket frees its spot and scans as **Cancelled** (red). Checked-in tickets can't be cancelled. A cancelled registration doesn't block signing up again with the same email (partial unique index)
- **Dashboard:** per event: capacity, confirmed, checked in, waitlisted, cancelled, and no-shows (shown once the event has started). Past events are folded away
- **Live counter** on the check-in screen ("18 / 25 checked in"), refreshed after each check-in or undo and every 15 s
- **CSV export** per event (dashboard or attendee list): UTF-8 with BOM, Manila times, mobile kept as text so Excel keeps the leading 0
- **Undo check-in** from the check-in result or the attendee list; the ticket goes back to Confirmed and the attendee list shows who undid it and when

Capacity counts only Confirmed + Checked in. Register, promote, cancel and event edits lock the event row (`SELECT … FOR UPDATE`, always event first, then registration), and check-in / undo lock the registration row, so two requests can't take the same last spot or check in the same ticket twice.

## Known limitations

- Door staff can't create or edit events (organizer only); all other staff actions are open to both roles
- When a spot opens, a new attendee can still take it before staff promote someone from the waitlist (promotion is manual, as the brief describes)
- An event's start and end are on the same day
- Undo keeps only the latest undo (who and when) per registration, not a full history
- Ticket codes are random UUIDs rather than a short `CDM-XXXXXX` format
- Not deployed yet

## Acceptance checks — Level 1

| Check | Result |
|---|---|
| Register for Cebu Dev Meetup 2026 on a phone-sized screen and see a ticket with a QR code | Pass |
| Scan the QR with any phone QR app: it shows the same ticket code | Pass |
| Refresh the browser, then find the ticket again with ticket code + email | Pass |
| A wrong ticket code or wrong email shows "Ticket not found" and no details | Pass |
| Register the same email twice for one event: the second attempt is blocked | Pass |
| Submit the form with a bad email and a 10-digit mobile number: both show errors | Pass |
| Open the seeded full event: it shows "Full" and the Register button is disabled | Pass (since Level 2 the button becomes "Join the waitlist") |
| Open a staff page while signed out: you are sent to the sign-in page | Pass |
| Check in a valid ticket: green "Checked in" with the name | Pass |
| Check in the same ticket again: yellow "Already checked in" with the first time | Pass |
| Enter a made-up code, and a real code from a different event: both show "Invalid ticket" | Pass |
| The attendee list shows correct registered and checked-in totals | Pass |

## Acceptance checks — Level 2

| Check | Result |
|---|---|
| Create a Draft event: attendees cannot see it. Publish it: it appears | Pass |
| Try to save an event whose end time is before its start time: blocked | Pass |
| Try to lower capacity below the number registered: blocked with a message | Pass |
| Fill an event, then join the waitlist and see your position | Pass |
| Scan a waitlisted ticket: "On waitlist — not confirmed" | Pass |
| Cancel one confirmed registration: spots left goes up by 1; scanning it shows "Cancelled" | Pass |
| Promote the first waitlisted person: they now check in successfully | Pass |
| Try to cancel a checked-in registration: blocked | Pass |
| Undo a check-in: the ticket can be checked in again, and the undo is recorded | Pass |
| Dashboard counts match the attendee list. CSV export opens correctly in Excel | Pass |
