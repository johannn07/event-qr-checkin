import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <section className="card empty">
      <span className="empty-code" aria-hidden="true">404</span>
      <h1>Page not found</h1>
      <p className="muted">The link may be mistyped, or the page was moved. Your ticket is still safe.</p>
      <div className="actions" style={{ justifyContent: 'center', marginTop: 12 }}>
        <Link to="/" className="button">Back to events</Link>
        <Link to="/tickets" className="button button-secondary">Find my ticket</Link>
      </div>
    </section>
  )
}
