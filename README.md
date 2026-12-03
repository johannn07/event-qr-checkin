# event-qr-checkin
Event registration with QR tickets and door check-in..

**Live app:** https://event-qr-checkin-flame.vercel.app

**Level reached:** Level 3.

## Tech stack

- **Backend:** Spring Boot 4.2, Java 25, Spring Security (session login, BCrypt), Spring Data JPA, Flyway, Spring Mail (SMTP) + ZXing (QR image in emails)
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
| `staff_users` | id, username (unique), name, password_hash, role (`ORGANIZER` / `STAFF`), created_at |
| `audit_logs` | id, staff_user_id → staff_users (NULL = the attendee did it), action (`EVENT_CREATED` / `EVENT_UPDATED` / `REGISTRATION_CANCELLED` / `WAITLIST_PROMOTED` / `CHECKED_IN` / `CHECK_IN_UNDONE` / `STAFF_CREATED`), target_id (registration, event or staff user id), event_id → events, details, created_at |

## Features

### Level 1
- **Event list:** date/time (Cebu), venue, spots left, **Full** / **Ended** badges
- **Registration:** form validation on both client and server; duplicate emails and capacity are checked on the server
- **Ticket page:** QR code (encodes the ticket code), event details and attendee name; works on phones
- **Find my ticket:** ticket code + email; any wrong combination shows "Ticket not found"
- **Staff sign-in:** staff routes are protected on the server (401 when signed out)
- **Check-in:** pick the event, then type, paste or scan a code → **Checked in** (green), **Already checked in** + first time (yellow), or **Invalid ticket** (red)
- **Attendee list:** registered and checked-in totals, search by name or ticket code

### Level 2
- **Event management (organizer):** create/edit events with Draft, Published or Closed status. End must be after start, and capacity can't drop below the number already confirmed
- **Waitlist:** a full event offers the waitlist ("You are #N"); a waitlisted code scans as **On waitlist — not confirmed**. Staff promote the next person when a spot opens
- **Cancel:** attendees cancel with code + email, staff from the attendee list. The spot frees up and the ticket scans as **Cancelled**. Checked-in tickets can't be cancelled
- **Dashboard:** per event: capacity, confirmed, checked in, waitlisted, cancelled and no-shows, plus a live "18 / 25 checked in" counter on the check-in page
- **CSV export:** opens correctly in Excel (UTF-8, Manila times, mobile numbers keep the leading 0)
- **Undo check-in:** from the check-in result or the attendee list; records who undid it and when

### Level 3
- **Camera scanning** with `html5-qrcode`, typing stays as a fallback
- **Roles:** organizers manage events, registrations, staff accounts and the audit log. Door staff only check in and undo; the server answers 403 to anything else
- **Audit log:** who did what and when (event edits with changed fields, cancels, promotions, check-ins, undos, new staff accounts), saved in the same transaction as the action
- **Rate limits:** ticket lookup/cancel 10 per minute and check-in 120 per minute per IP. Over the limit you get **429** and a "please wait N seconds" message
- **Emails:** ticket with QR after registering, waitlist position, and confirmation after promotion. Sent after the database commit on a background thread, so a failed email never blocks a registration

### Last-spot race (how it's prevented)

Register, promote, cancel and event edits all lock the **event row** first (`SELECT … FOR UPDATE`). A second request for the same event waits until the first one finishes, then recounts and gets **"Event is full"** (or the waitlist). Check-in and undo lock the **registration row** the same way, so if two phones scan one ticket, the second one shows **"Already checked in"**. Locks are always taken event first, then registration, so they can't deadlock.

**Tested** with parallel requests:
- 10 registrations for 1 spot → 1 confirmed, 9 "Event is full"
- 10 check-ins of one ticket → 1 "Checked in", 9 "Already checked in", and exactly one audit entry

### Secure ticket codes

Ticket codes (what the QR holds) are random **UUID v4** values, so there's no pattern to guess. Sequential codes, made-up codes and real codes with one character changed all show **Invalid ticket** (tested). 
Extra safeguards:
- Check-in only accepts a confirmed code for the selected event
- Ticket lookup and cancel also need the matching email
- Rate limits stop anyone from trying codes in bulk

## Deploy (Render + Vercel)

frontend https://event-qr-checkin-flame.vercel.app
backend https://event-qr-checkin-xp4x.onrender.com
The API is on Render's free plan, so the first page load can take about a minute.

Environment variables:
| Key | Value |
|---|---|
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | Supabase session pooler |
| `ORGANIZER_USERNAME`, `ORGANIZER_PASSWORD`, `STAFF_USERNAME`, `STAFF_PASSWORD` | demo logins |
| `CORS_ALLOWED_ORIGINS` | the Vercel URL, e.g. `https://your-app.vercel.app` |
| `SESSION_COOKIE_SAME_SITE` / `SESSION_COOKIE_SECURE` | `none` / `true` (the frontend and API are on different sites) |
| `APP_PUBLIC_URL` | the Vercel URL (used in email links) |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` | SMTP sandbox (optional) |

Health check path: `/api/health`.

Safari on iPhone blocks cross-site cookies by default, so staff login from an iPhone may fail with this setup. If that happens, proxy the API through Vercel instead: add `{ "source": "/api/(.*)", "destination": "https://your-api.onrender.com/api/$1" }` as the first rewrite in `vercel.json` and leave `VITE_API_BASE_URL` unset.

## Known limitations

- Organizers can add staff accounts but not delete them or reset passwords yet
- Rate limits live in memory: they reset when the server restarts and aren't shared if you run more than one instance
- Emails are sent once; if the mail server is down, the attendee still has the ticket page but doesn't get a retry
- When a spot opens, a new attendee can still take it before staff promote someone from the waitlist (promotion is manual)
- An event's start and end are on the same day
- Undo keeps only the latest undo (who and when) per registration, not a full history
- Ticket codes are random UUIDs rather than a short `CDM-XXXXXX` format
- The API runs on Render's free plan: it sleeps after 15 minutes idle (the next request takes about a minute), and staff sessions are kept in memory, so a restart or redeploy signs everyone out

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

## Acceptance checks — Level 3

| Check | Result |
|---|---|
| Scan a ticket from another phone's screen with the camera: correct result, then ready for the next scan | Pass (item 12, PR #6) |
| Two browsers register for the last spot at the same moment: only one gets it | Pass (10 parallel requests → 1 confirmed, 9 "Event is full") |
| Two devices check in the same ticket at the same moment: only one says "Checked in" | Pass (10 parallel check-ins → 1 "Checked in", 9 "Already checked in") |
| Guess a sequential or edited ticket code: never valid | Pass |
| Registration and waitlist-promotion emails arrive in the sandbox inbox with the QR or ticket link | Pass (Mailtrap sandbox: ticket with QR image + link, waitlist position, promotion with QR) |
| Door staff cannot create or edit events; Organizer can | Pass (door staff get 403) |
| The deployed link works on a phone over HTTPS, including the camera | Pending: deployed (links at the top); phone + camera run not done yet |
