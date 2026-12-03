# CLAUDE.md — event-qr-checkin

Handoff notes for Claude Code. Last updated 2026-11-28 (Asia/Manila).

## Goal

Web app for event registration with QR check-in:
- **Organizers** create events with a set capacity.
- **Attendees** register (full name, email, mobile = 11 digits starting `09`) and receive a QR code ticket.
- **Door staff** scan the QR code to check people in.

Intern activity, 2 weeks. Levels are defined by the activity doc (`Downloads\Event_Registration_QR_Checkin_Intern_Activity(1).docx`), not by this file: **Level 1** = items 01–06 (required), **Level 2** = 07–11 (event management, waitlist, cancel, dashboard/CSV, undo check-in), **Level 3** = at least 3 of 12–17 (camera scan, race conditions, secure QR + rate limit, email, roles + audit log, HTTPS deploy). Camera scanning (PR #6) is item 12. A level only counts when every acceptance check for it passes.
Demo event: **Cebu Dev Meetup 2026**, capacity 30, timezone **Asia/Manila**.

## Working rules (important)

- **John builds everything himself.** Claude is a guide: tell him what to build next, explain why, review when asked.
- **Do not write code into the repo, commit, push, or open PRs unless John explicitly asks.** If he asks for a specific file, write only that file and explain it.
- Steps must be simple and concrete: numbered, each naming the **exact file, its full path, what goes in it**, and any commands to run. No vague high-level lists.
- One branch + PR per feature (`feat/<name>`), merged into `main`.
- John is on Windows, tests endpoints with **curl in Git Bash** (session cookie saved to `cookies.txt`, which is gitignored). VS Code runs the app from the **repo root**.

## Stack & config

**Backend** — `backend/checkin`, package `com.johannn07.checkin`
- Spring Boot **4.2**, Java **25**, Maven (`mvnw`), Lombok (`@Getter/@Setter` on entities).
- Spring Security 7: session-based `formLogin` at `POST /api/auth/login` (form fields `username`, `password`), BCrypt, CSRF disabled. Roles `ORGANIZER` / `STAFF` stored **without** `ROLE_` prefix (use `.roles(...)`, `hasAnyRole(...)`).
- JPA with `ddl-auto=validate`; schema owned by **Flyway** (`baseline-on-migrate=true`, `baseline-version=0`). **Never edit an applied migration**; add `V2__...sql`, etc.
- DB: Supabase Postgres via the **session pooler** (Singapore).
- Boot 4 property names (e.g. `spring.web.error.include-message=always`, not `server.error.*`).
- Secrets: `backend/checkin/.env` (gitignored, never committed), loaded via `spring.config.import=optional:file:.env[.properties],optional:file:backend/checkin/.env[.properties]` so it works from either directory. Keys:
  `DB_URL`, `DB_USER`, `DB_PASSWORD`, `ORGANIZER_USERNAME`, `ORGANIZER_PASSWORD`, `STAFF_USERNAME`, `STAFF_PASSWORD`.

**Frontend** (not started) — React + Vite + TypeScript in `/frontend`, `qrcode.react` for the ticket QR, `html5-qrcode` for Level 2.

**Deploy** — backend on Render, frontend on Vercel.

## Database (V1__init.sql)

- `events` — id, name, description, venue, starts_at, ends_at, capacity (>0), created_at. Seeds the demo event (2026-12-12 18:00–21:00 +08, capacity 30).
- `registrations` — id, event_id → events, full_name, email, mobile (CHECK `^09[0-9]{9}$`), ticket_code (UNIQUE, what the QR encodes), checked_in_at (NULL = not in yet), created_at. UNIQUE (event_id, email).
- `staff_users` — id, username (UNIQUE), password_hash, role (`ORGANIZER`|`STAFF`), created_at.

## Backend code map

- `config/SecurityConfig` — filter chain, JSON-style status handlers (login 200/401, logout 204, unauthenticated 401), `PasswordEncoder` bean.
- `config/StaffSeeder` — `CommandLineRunner`; creates organizer + staff users from env if missing.
- `service/` — `EventService`, `RegistrationService` (register, ticket lookup, attendee list), `CheckinService`, `StaffUserDetailsService`.
- `repository/` — `EventRepository.findByIdForUpdate` and `RegistrationRepository.findByTicketCodeForUpdate` use `PESSIMISTIC_WRITE` locks.
- `dto/` — records: `EventResponse`, `RegisterRequest`, `TicketResponse`, `CheckinRequest`, `AttendeeResponse`, `MeResponse`.

## API (all done and curl-tested)

| Method | Path | Access | Result |
|---|---|---|---|
| GET | `/api/health` | public | 200 `{status: ok}` |
| GET | `/api/events` | public | 200 list (with `registered`, `spotsLeft`) |
| GET | `/api/events/{id}` | public | 200, 404 |
| POST | `/api/events/{eventId}/registrations` | public | 201 ticket; 400 validation; 404 event; 409 duplicate email or event full (event row locked) |
| GET | `/api/tickets/{ticketCode}` | public | 200 ticket (no email/mobile), 404 |
| POST | `/api/auth/login` | public (form) | 200 / 401, sets `JSESSIONID` |
| POST | `/api/auth/logout` | any | 204 |
| GET | `/api/auth/me` | logged in | 200 `{username, role}`, 401 |
| POST | `/api/checkin` body `{ticketCode}` | STAFF, ORGANIZER | 200 ticket; 404 unknown; 409 "Already checked in at …" (Manila time) |
| GET | `/api/events/{eventId}/registrations` | STAFF, ORGANIZER | 200 attendee list (oldest first), 404 |

`TicketResponse` = `ticketCode, fullName, eventName, startsAt, checkedInAt`.

## Progress / git state (verified 2026-11-28)

- `main` is clean and up to date with origin. PR #3 (`feat/staff-auth`) is **merged**; Level 1 backend is done.
- Earlier review items are resolved: `checkedInAt` naming is correct, `cookies.txt` is gitignored and untracked.

**Open issues found in the code:**
1. `StaffUserDetailsService` still has `.roles("STAFF")` hardcoded → the organizer logs in as STAFF and `/api/auth/me` returns `STAFF`. Should be `.roles(user.getRole())`.
2. No endpoint for organizers to **create events** (the demo event is seeded by migration). The spec says organizers create events: consider `POST /api/events` restricted to `ORGANIZER` (validate name, startsAt, capacity > 0).
3. Minor: `.vscode/launch.json` `envFile` points to `${workspaceFolder}/.env` (doesn't exist at root); harmless because of `spring.config.import`.

## Next steps

1. Small fix branch for issues 1 (and optionally 2).
2. **Frontend** in `/frontend` (`npm create vite@latest frontend -- --template react-ts`), with React Router. Pages:
   - Event page + register form (client-side mobile check `^09\d{9}$`, show spots left / full).
   - Ticket page `/tickets/:code` with QR (`qrcode.react`) encoding the ticket code, plus checked-in status.
   - Staff login (POST form-encoded to `/api/auth/login`, then `/api/auth/me`).
   - Check-in page: input for ticket code → `POST /api/checkin`, show success / 409 / 404 clearly.
   - Attendee list for staff/organizer with checked-in status.
   - All API calls with `credentials: 'include'`.
3. **CORS + cookies**: add a `CorsConfigurationSource` bean allowing the frontend origin (`http://localhost:5173`, later the Vercel URL) with `allowCredentials(true)` and call `.cors(...)` in the filter chain. In dev, a Vite proxy (`/api` → `http://localhost:8080`) avoids CORS entirely. For production cross-site cookies (Vercel ↔ Render), the session cookie needs `SameSite=None; Secure`.
4. Level 2: camera scanning with `html5-qrcode` on the check-in page.
5. Deploy: backend to Render (env vars from the list above), frontend to Vercel (API base URL env var).
