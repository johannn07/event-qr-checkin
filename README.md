# event-qr-checkin

Event registration with QR tickets and door check-in. Intern activity: **Cebu Dev Meetup 2026**.

**Live app:** https://event-qr-checkin-flame.vercel.app (API: https://event-qr-checkin-xp4x.onrender.com/api/health). The API is on Render's free plan and sleeps after 15 minutes idle, so the first page load can take about a minute.

**Level reached:** Level 3. Items 12 (camera scan), 13 (last-spot race), 14 (secure QR + rate limits), 15 (emails, checked in the Mailtrap sandbox), 16 (roles + audit log) and 17 (HTTPS deploy on Render + Vercel) are built. Every check below passes locally; the last Level 3 check (phone + camera on the deployed link) is still to be run. See the Level 3 checklist.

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

Optional `.env` keys (all in `.env.example`): `MAIL_*` and `APP_PUBLIC_URL` for emails (empty `MAIL_HOST` = emails are only logged), `RATE_LIMIT_*` for the rate limits, and the production-only CORS / cookie keys below.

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

Capacity counts only Confirmed + Checked in.

### Level 3

- **Camera scanning:** the check-in page opens the camera (`html5-qrcode`), shows the result, then is ready for the next ticket; typing the code stays as a fallback
- **Roles:** the **Organizer** manages events, registrations (cancel, promote, CSV export), staff accounts, and reads the audit log. **Door staff** can only check people in and undo a check-in; they can see the dashboard counts and the attendee list but get no cancel/promote/export buttons, and the server answers 403 if they call those endpoints. Checked on the server (`SecurityConfig`), not only by hiding links
- **Staff accounts:** organizers add door staff (or another organizer) on the **Staff** page; passwords are BCrypt-hashed
- **Audit log** (organizer, **Audit log** page, filter by event): who, what, when for event created/edited (with the changed fields, e.g. `capacity 30 → 40`), registration cancelled (by staff or by the attendee), waitlist promotion, check-in, undo check-in, and staff account created. Each entry is written in the same database transaction as the action, so a check-in that loses a race leaves no entry
- **Rate limits** (per client IP, in memory): ticket lookup + attendee cancel share 10 requests/minute; check-in + undo 120/minute (several staff phones on one Wi-Fi share an IP). Over the limit the API answers **429** with `Retry-After`, and the page says "Too many … Please wait N seconds" (the camera pauses scanning until then)
- **Emails:** after registering, the attendee gets their ticket (QR image + ticket link) or their waitlist position; after a waitlist promotion they get the confirmed ticket with the QR. Sent over SMTP (Mailtrap / Ethereal / Resend sandbox), only after the database commit and on a background thread, so a failed or slow email never blocks or undoes a registration. No `MAIL_HOST` = the email is only logged

### Last-spot race (how it's prevented)

Every write that depends on "how many spots are taken" runs in one database transaction that first locks the event row with `SELECT … FOR UPDATE` (`EventRepository.findByIdForUpdate`, a JPA `PESSIMISTIC_WRITE` lock): register, promote, cancel, and editing an event. A second request for the same event waits at that line until the first commits, then counts again and sees the spot is gone, so it gets **"Event is full"** (or the waitlist). Check-in and undo lock the **registration** row the same way (`findByTicketCodeForUpdate`), so when two phones scan one ticket the second one waits, then sees `CHECKED_IN` and shows **"Already checked in"**. Locks are always taken event first, then registration, so two transactions can't deadlock. A partial unique index on `(event_id, email) WHERE status <> 'CANCELLED'` backs up the duplicate-email rule.

Tested with parallel curls against the running app: 10 simultaneous registrations for a capacity-1 event → 1 × 201, 9 × 409 "Event is full" (with `waitlist: true`: 1 confirmed, 9 waitlisted as #1–#9); 10 simultaneous check-ins of one ticket from organizer and staff sessions → 1 × 200, 9 × 409 "Already checked in", and exactly one `CHECKED_IN` audit entry.

### Secure ticket codes

Ticket codes (what the QR holds) are random **UUID v4** values: 122 random bits from `SecureRandom` (`UUID.randomUUID()`; seed rows use Postgres `gen_random_uuid()`). There is no sequence to follow, so `CDM-000001`, `1`, `00000000-…-0001`, a real code with one character changed, or a real code in upper case all return **Invalid ticket** (tested). Check-in also requires the code to belong to the selected event and be Confirmed, and lookup/cancel need the matching email. The rate limits above stop anyone from trying codes in bulk.

## Deploy (Render + Vercel)

Deployed: frontend https://event-qr-checkin-flame.vercel.app, backend https://event-qr-checkin-xp4x.onrender.com. Both builds come from `main`.

**Backend on Render** (Web Service → Docker, root directory `backend/checkin`, uses `backend/checkin/Dockerfile`). Environment variables:

| Key | Value |
|---|---|
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | Supabase session pooler |
| `ORGANIZER_USERNAME`, `ORGANIZER_PASSWORD`, `STAFF_USERNAME`, `STAFF_PASSWORD` | demo logins |
| `CORS_ALLOWED_ORIGINS` | the Vercel URL, e.g. `https://your-app.vercel.app` |
| `SESSION_COOKIE_SAME_SITE` / `SESSION_COOKIE_SECURE` | `none` / `true` (the frontend and API are on different sites) |
| `APP_PUBLIC_URL` | the Vercel URL (used in email links) |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` | SMTP sandbox (optional) |

Render sets `PORT`; the app reads it. Health check path: `/api/health`.

**Frontend on Vercel** (root directory `frontend`, framework Vite). Set `VITE_API_BASE_URL` to the Render URL (e.g. `https://your-api.onrender.com`). `frontend/vercel.json` sends every path to `index.html` so links like `/tickets/<code>` work on refresh. Both sites are HTTPS, which the camera needs.

Safari on iPhone blocks cross-site cookies by default, so staff login from an iPhone may fail with this setup. If that happens, proxy the API through Vercel instead: add `{ "source": "/api/(.*)", "destination": "https://your-api.onrender.com/api/$1" }` as the first rewrite in `vercel.json` and leave `VITE_API_BASE_URL` unset (the cookie is then first-party). Behind that proxy the rate limits see Vercel's IP rather than each visitor's.

## Known limitations

- Organizers can add staff accounts but not delete them or reset passwords yet
- Rate limits live in memory: they reset when the server restarts and aren't shared if you run more than one instance
- Emails are sent once; if the mail server is down, the attendee still has the ticket page but doesn't get a retry
- When a spot opens, a new attendee can still take it before staff promote someone from the waitlist (promotion is manual, as the brief describes)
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
