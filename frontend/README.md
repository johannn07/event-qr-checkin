# frontend

React + Vite + TypeScript client for event-qr-checkin.

## Run locally

Start the backend first (port 8080), then:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Vite proxies `/api` to `http://localhost:8080`, so no CORS setup is needed in dev.

## Pages

| Path | Who | What |
|---|---|---|
| `/` | public | event list with spots left |
| `/events/:id` | public | event details + register form |
| `/tickets/:code` | public | QR ticket + checked-in status |
| `/staff/login` | staff | login |
| `/staff/checkin` | staff, organizer | enter/paste a ticket code to check in |
| `/staff/events/:id/attendees` | staff, organizer | attendee list with check-in status |
| `/staff/events/new` | organizer | create an event |

## Production

Set `VITE_API_BASE_URL` to the backend URL (e.g. the Render URL) when building.
