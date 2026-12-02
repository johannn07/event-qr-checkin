// The API returns UTC timestamps; the event is in Manila, so always show Manila time.
const TIME_ZONE = 'Asia/Manila'

const dateTime = new Intl.DateTimeFormat('en-PH', {
  timeZone: TIME_ZONE,
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

const timeOnly = new Intl.DateTimeFormat('en-PH', {
  timeZone: TIME_ZONE,
  hour: 'numeric',
  minute: '2-digit',
})

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso))
}

export function formatTime(iso: string): string {
  return timeOnly.format(new Date(iso))
}

/** "Sat, Dec 12, 2026, 6:00 PM – 9:00 PM" */
export function formatEventTime(startsAt: string, endsAt: string | null): string {
  const start = formatDateTime(startsAt)
  return endsAt ? `${start} – ${formatTime(endsAt)}` : start
}
