import type { EventResponse } from '../api'

/** "12 of 30 spots taken" with a progress bar; turns red when full. */
export default function Capacity({ event }: { event: EventResponse }) {
  const full = event.spotsLeft === 0
  const percent = Math.min(100, Math.round((event.registered / event.capacity) * 100))

  return (
    <div className="capacity">
      <div className="capacity-bar" aria-hidden="true">
        <div className={`capacity-fill${full ? ' full' : ''}`} style={{ width: `${percent}%` }} />
      </div>
      <span className="muted">
        {full
          ? `Full · ${event.capacity} of ${event.capacity} spots taken`
          : `${event.spotsLeft} of ${event.capacity} spots left`}
      </span>
    </div>
  )
}
