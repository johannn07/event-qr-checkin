import type { EventResponse } from '../api'

type Tone = 'open' | 'filling' | 'full'

/**
 * Picks the colour of the capacity bar:
 *   'open'    → accent green
 *   'filling' → amber, nudges people to register soon
 *   'full'    → red
 */
function capacityTone(event: EventResponse): Tone {
  if (event.spotsLeft === 0) return 'full'
  // TODO(John): decide when the bar turns amber ('filling').
  // e.g. a percentage of capacity taken, or a fixed number of spots left.
  return 'open'
}

/** "12 of 30 spots left" with a progress bar; turns amber when filling up and red when full. */
export default function Capacity({ event }: { event: EventResponse }) {
  const tone = capacityTone(event)
  const percent = Math.min(100, Math.round((event.registered / event.capacity) * 100))

  return (
    <div className="capacity">
      <div className="capacity-bar" aria-hidden="true">
        <div className={`capacity-fill${tone === 'open' ? '' : ` ${tone}`}`} style={{ width: `${percent}%` }} />
      </div>
      <span className="muted">
        {tone === 'full'
          ? `Full · ${event.capacity} of ${event.capacity} spots taken`
          : `${event.spotsLeft} of ${event.capacity} spots left`}
      </span>
    </div>
  )
}
