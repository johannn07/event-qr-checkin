// Builds an .ics file so attendees can add the event to Google Calendar, Outlook or Apple Calendar.
// Times are written in UTC ("Z"), so every calendar shows them in the reader's own time zone.

type CalendarEvent = {
  id: number
  name: string
  venue: string | null
  description?: string | null
  startsAt: string
  endsAt: string | null
}

const TWO_HOURS = 2 * 60 * 60 * 1000

/** 2026-12-12T10:00:00Z → 20261212T100000Z */
function icsDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

/** Commas, semicolons, backslashes and newlines must be escaped inside .ics text fields. */
function icsText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

export function buildIcs(event: CalendarEvent, url: string): string {
  const start = new Date(event.startsAt)
  const end = event.endsAt ? new Date(event.endsAt) : new Date(start.getTime() + TWO_HOURS)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//event-qr-checkin//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:event-${event.id}@event-qr-checkin`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(event.name)}`,
    event.venue ? `LOCATION:${icsText(event.venue)}` : null,
    `DESCRIPTION:${icsText([event.description, url].filter(Boolean).join('\n\n'))}`,
    `URL:${url}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter((line): line is string => line !== null)
  return lines.join('\r\n')
}

/** Triggers a browser download of a text or binary blob. */
export function downloadBlob(blob: Blob, filename: string) {
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(href)
}

/** "Cebu Dev Meetup 2026" → "cebu-dev-meetup-2026" */
export function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'event'
}

export function downloadIcs(event: CalendarEvent) {
  const url = `${window.location.origin}/events/${event.id}`
  downloadBlob(new Blob([buildIcs(event, url)], { type: 'text/calendar;charset=utf-8' }), `${slug(event.name)}.ics`)
}
