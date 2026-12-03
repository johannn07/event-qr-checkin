import { Link } from 'react-router-dom'
import { ArrowLeft } from '@phosphor-icons/react'

/** "← Dashboard" style link at the top of a page, so no page is a dead end. */
export default function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="back-link no-print">
      <ArrowLeft size={16} aria-hidden="true" /> {label}
    </Link>
  )
}
