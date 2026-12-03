type Props = {
  value: number
  max: number
  /** Short caption under the number, e.g. "checked in" */
  label: string
  size?: number
}

/**
 * Single-value meter: how much of `max` is filled. The number is always printed as text beside
 * the ring, so the ring is never the only way to read it.
 */
export default function ProgressRing({ value, max, label, size = 76 }: Props) {
  const stroke = 8
  const r = (size - stroke) / 2
  const circumference = 2 * Math.PI * r
  const fraction = max > 0 ? Math.min(1, value / max) : 0
  const percent = Math.round(fraction * 100)

  return (
    <div className="ring" role="img" aria-label={`${value} of ${max} ${label} (${percent}%)`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" />
        <circle
          className="ring-fill"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" className="ring-percent">{percent}%</text>
      </svg>
      <div className="ring-text" aria-hidden="true">
        <span className="ring-value">{value}<span className="muted"> / {max}</span></span>
        <span className="ring-label">{label}</span>
      </div>
    </div>
  )
}
