import { useEffect, useState } from 'react'
import { Timer } from '@phosphor-icons/react'

type Props = { startsAt: string; endsAt: string | null }

type Part = { value: number; unit: string }

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Splits a duration into the two largest units, e.g. 9 days 4 hrs, or 12 min 30 sec under an hour. */
function parts(ms: number): Part[] {
  const days = Math.floor(ms / DAY)
  const hours = Math.floor((ms % DAY) / HOUR)
  const minutes = Math.floor((ms % HOUR) / MINUTE)
  const seconds = Math.floor((ms % MINUTE) / 1000)
  if (days > 0) return [{ value: days, unit: days === 1 ? 'day' : 'days' }, { value: hours, unit: 'hrs' }]
  if (hours > 0) return [{ value: hours, unit: hours === 1 ? 'hr' : 'hrs' }, { value: minutes, unit: 'min' }]
  return [{ value: minutes, unit: 'min' }, { value: seconds, unit: 'sec' }]
}

/**
 * "Starts in 9 days 4 hrs". Ticks every second only in the last hour, otherwise every 30 s,
 * and pauses while the tab is hidden. Shows "Happening now" during the event and nothing after.
 */
export default function Countdown({ startsAt, endsAt }: Props) {
  const [now, setNow] = useState(() => Date.now())
  const start = new Date(startsAt).getTime()
  const end = endsAt ? new Date(endsAt).getTime() : start
  const remaining = start - now

  useEffect(() => {
    if (now > end) return
    const delay = remaining > 0 && remaining < HOUR ? 1000 : 30_000
    const timer = setTimeout(() => {
      if (!document.hidden) setNow(Date.now())
    }, delay)
    function onVisible() {
      if (!document.hidden) setNow(Date.now())
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [now, end, remaining])

  if (now > end) return null

  if (remaining <= 0) {
    return (
      <div className="countdown countdown-live">
        <span className="countdown-dot" aria-hidden="true" />
        Happening now
      </div>
    )
  }

  const [a, b] = parts(remaining)
  return (
    <div className="countdown" role="timer" aria-label={`Starts in ${a.value} ${a.unit} ${b.value} ${b.unit}`}>
      <Timer size={18} aria-hidden="true" />
      <span className="countdown-label">Starts in</span>
      <span className="countdown-num">{a.value}</span><span className="countdown-unit">{a.unit}</span>
      <span className="countdown-num">{b.value}</span><span className="countdown-unit">{b.unit}</span>
    </div>
  )
}
