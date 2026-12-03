import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, isUnauthorized, type StaffUserRequest, type StaffUserResponse } from '../api'
import { formatDateTime } from '../format'
import BackLink from '../components/BackLink'
import '../styles/staff.css'

const USERNAME = /^[a-zA-Z0-9._-]{3,50}$/

/** Organizer only: see staff accounts and add door staff (or another organizer). */
export default function StaffUsersPage() {
  const navigate = useNavigate()
  const [users, setUsers] = useState<StaffUserResponse[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<StaffUserRequest>({ username: '', name: '', password: '', role: 'STAFF' })
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(() => {
    api.staffUsers()
      .then(setUsers)
      .catch((err: Error) => {
        if (isUnauthorized(err)) {
          navigate('/staff/login', { state: { from: '/staff/users' } })
          return
        }
        setError(err.message)
      })
  }, [navigate])

  useEffect(load, [load])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSaved(null)
    if (!form.name.trim() || form.name.trim().length > 100) {
      setFormError('Name: 1 to 100 characters.')
      return
    }
    if (!USERNAME.test(form.username.trim())) {
      setFormError('Username: 3 to 50 letters, digits, dots, dashes or underscores.')
      return
    }
    if (form.password.length < 8 || form.password.length > 72) {
      setFormError('Password: 8 to 72 characters.')
      return
    }
    setFormError(null)
    setSubmitting(true)
    try {
      const user = await api.createStaffUser({ ...form, name: form.name.trim(), username: form.username.trim() })
      setSaved(`Created ${user.role === 'ORGANIZER' ? 'organizer' : 'door staff'} account “${user.username}” for ${user.name}.`)
      setForm({ username: '', name: '', password: '', role: 'STAFF' })
      load()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not create the account.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="stack">
      <div>
        <BackLink to="/staff/dashboard" label="Dashboard" />
        <h1 style={{ marginTop: 8, marginBottom: 4 }}>Staff accounts</h1>
        <p className="muted" style={{ margin: 0 }}>
          Door staff can only check people in. Organizers also manage events, registrations and staff, and see the audit log.
        </p>
      </div>

      <section className="card">
        {error && <p className="alert alert-error" role="alert">Could not load staff: {error}</p>}
        {!users && !error && <p className="muted">Loading…</p>}
        {users && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Username</th>
                  <th>Role</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>{u.name}</td>
                    <td className="muted">{u.username}</td>
                    <td>
                      <span className={`badge ${u.role === 'ORGANIZER' ? 'badge-success' : 'badge-neutral'}`}>
                        {u.role === 'ORGANIZER' ? 'Organizer' : 'Door staff'}
                      </span>
                    </td>
                    <td className="muted">{formatDateTime(u.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card" style={{ maxWidth: 440 }}>
        <h2>Add an account</h2>
        <form onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="staffName">Name</label>
            <input
              id="staffName"
              autoComplete="off"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="staffUsername">Username</label>
            <input
              id="staffUsername"
              autoComplete="off"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="staffPassword">Password</label>
            <input
              id="staffPassword"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <span className="hint">At least 8 characters. Share it with the person directly.</span>
          </div>
          <div className="field">
            <label htmlFor="staffRole">Role</label>
            <select
              id="staffRole"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as StaffUserRequest['role'] })}
            >
              <option value="STAFF">Door staff (check-in only)</option>
              <option value="ORGANIZER">Organizer</option>
            </select>
          </div>
          {formError && <p className="alert alert-error" role="alert">{formError}</p>}
          {saved && <p className="alert alert-success" role="status">{saved}</p>}
          <button type="submit" disabled={submitting}>{submitting ? 'Creating…' : 'Create account'}</button>
        </form>
      </section>
    </div>
  )
}
