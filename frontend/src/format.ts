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

const monthShort = new Intl.DateTimeFormat('en-PH', { timeZone: TIME_ZONE, month: 'short' })
const dayOfMonth = new Intl.DateTimeFormat('en-PH', { timeZone: TIME_ZONE, day: 'numeric' })

/** ISO timestamp → { month: "Dec", day: "12" } in Manila time, for the date tile on event cards */
export function dateParts(iso: string): { month: string; day: string } {
  const d = new Date(iso)
  return { month: monthShort.format(d), day: dayOfMonth.format(d) }
}

const manilaDate =new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
const manilaClock = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** ISO timestamp → "2026-12-12" (Manila), for <input type="date"> */
export function toManilaDateInput(iso: string): string {
  return manilaDate.format(new Date(iso))
}

/** ISO timestamp → "18:00" (Manila), for <input type="time"> */
export function toManilaTimeInput(iso: string): string {
  return manilaClock.format(new Date(iso))
}

/** "2026-12-12" + "18:00" (Manila) → "2026-12-12T18:00:00+08:00" for the API */
export function manilaIso(date: string, time: string): string {
  return `${date}T${time}:00+08:00`
}
