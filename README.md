# event-qr-checkin

Event registration with QR tickets and door check-in. Intern activity: **Cebu Dev Meetup 2026**.

**Level reached:** Level 1 (all checks pass). Camera scanning (Level 3 item 12) is also built.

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
| Cebu Startup Pitch Night | Dec 19, 2026 · 6:30–9:00 PM | 3 (3 registered) | shows **Full** |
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
| `events` | id, name, description, venue, starts_at, ends_at, capacity (> 0), created_at |
| `registrations` | id, event_id, full_name, email, mobile (`^09\d{9}$`), ticket_code (unique), checked_in_at, checked_in_by → staff_users, created_at · unique (event_id, email) |
| `staff_users` | id, username (unique), password_hash, role (`ORGANIZER` / `STAFF`), created_at |

## Features

- Event list with Cebu date/time, venue, spots left, **Full** and **Ended** badges
- Registration with field-level validation (client and server); duplicate email and capacity are checked on the server inside a row lock on the event
- Ticket page with QR (encodes the ticket code), event, time, venue, name; works on phones
- **Find my ticket** by ticket code + email; any wrong combination returns "Ticket not found" with no details
- Staff sign-in; staff API routes are protected on the server (401 when signed out)
- Check-in: choose the event, then type/paste or scan the code → **Checked in** (green) / **Already checked in** + first time (yellow) / **Invalid ticket** (red, unknown code or another event's code)
- Attendee list with registered/capacity and checked-in/registered totals, search by name or ticket code
- Organizer can create events

## Known limitations

- Level 2 (event edit/status, waitlist, cancel, dashboard, undo check-in) is not built yet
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
| Open the seeded full event: it shows "Full" and the Register button is disabled | Pass |
| Open a staff page while signed out: you are sent to the sign-in page | Pass |
| Check in a valid ticket: green "Checked in" with the name | Pass |
| Check in the same ticket again: yellow "Already checked in" with the first time | Pass |
| Enter a made-up code, and a real code from a different event: both show "Invalid ticket" | Pass |
| The attendee list shows correct registered and checked-in totals | Pass |
