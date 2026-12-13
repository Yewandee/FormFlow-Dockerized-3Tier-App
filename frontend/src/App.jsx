import { useCallback, useEffect, useState } from 'react'

const initialForm = {
  name: '',
  email: '',
  subject: '',
  message: '',
}

function Field({ label, name, type = 'text', value, onChange, placeholder, children }) {
  return (
    <label className="field" htmlFor={name}>
      <span>{label}</span>
      {children || (
        <input
          id={name}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required
        />
      )}
    </label>
  )
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function App() {
  const [form, setForm] = useState(initialForm)
  const [submissions, setSubmissions] = useState([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [notice, setNotice] = useState(null)

  const loadSubmissions = useCallback(async () => {
    setIsLoading(true)

    try {
      const response = await fetch('/api/submissions')
      const payload = await response.json()

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to load submissions.')
      }

      setSubmissions(payload.data)
    } catch (error) {
      setNotice({ type: 'error', message: error.message })
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    const initialLoad = window.setTimeout(loadSubmissions, 0)

    return () => window.clearTimeout(initialLoad)
  }, [loadSubmissions])

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setIsSubmitting(true)
    setNotice(null)

    try {
      const response = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const payload = await response.json()

      if (!response.ok) {
        throw new Error(payload.message || 'Your request could not be submitted.')
      }

      setForm(initialForm)
      setSubmissions((current) => [payload.data, ...current])
      setNotice({
        type: 'success',
        message: 'Thanks! Your request has been added to the queue.',
      })
    } catch (error) {
      setNotice({ type: 'error', message: error.message })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="FormFlow home">
          <span className="brand-mark" aria-hidden="true">
            F
          </span>
          <span>FormFlow</span>
        </a>
        <span className="environment-pill">
          <span aria-hidden="true" /> Live workspace
        </span>
      </header>

      <main id="top">
        <section className="hero-grid" aria-labelledby="page-title">
          <div className="intro-panel">
            <p className="eyebrow">Simple requests. Clear follow-through.</p>
            <h1 id="page-title">Turn every message into meaningful action.</h1>
            <p className="intro-copy">
              Tell us what you need and our team will take it from here. Every request is
              captured, organized, and ready for the next step.
            </p>

            <div className="benefit-list" aria-label="Service benefits">
              <div>
                <span>01</span>
                <p><strong>Fast capture</strong>Submit a complete request in under two minutes.</p>
              </div>
              <div>
                <span>02</span>
                <p><strong>One clear queue</strong>See new requests appear as soon as they arrive.</p>
              </div>
              <div>
                <span>03</span>
                <p><strong>Reliable record</strong>Every submission is safely stored and timestamped.</p>
              </div>
            </div>
          </div>

          <div className="form-card">
            <div className="card-heading">
              <div>
                <p className="eyebrow">New request</p>
                <h2>How can we help?</h2>
              </div>
              <span className="step-label">All fields required</span>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="field-row">
                <Field
                  label="Your name"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Ada Lovelace"
                />
                <Field
                  label="Email address"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="ada@example.com"
                />
              </div>
              <Field
                label="Subject"
                name="subject"
                value={form.subject}
                onChange={handleChange}
                placeholder="What would you like help with?"
              />
              <Field label="Message" name="message">
                <textarea
                  id="message"
                  name="message"
                  value={form.message}
                  onChange={handleChange}
                  placeholder="Share the details, desired outcome, and any helpful context."
                  rows="5"
                  minLength="10"
                  required
                />
              </Field>

              {notice && (
                <div className={`notice ${notice.type}`} role="status">
                  {notice.message}
                </div>
              )}

              <button className="primary-button" type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Sending request…' : 'Send request'}
              </button>
              <p className="privacy-note">Your details are used only to respond to this request.</p>
            </form>
          </div>
        </section>

        <section className="submissions-section" aria-labelledby="submissions-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Activity</p>
              <h2 id="submissions-title">Recent requests</h2>
            </div>
            <button className="secondary-button" type="button" onClick={loadSubmissions}>
              Refresh list
            </button>
          </div>

          {isLoading ? (
            <p className="empty-state">Loading requests…</p>
          ) : submissions.length === 0 ? (
            <p className="empty-state">No requests yet. The first submission will appear here.</p>
          ) : (
            <div className="submission-grid">
              {submissions.map((submission) => (
                <article className="submission-card" key={submission.id}>
                  <div className="submission-meta">
                    <span>{submission.name.slice(0, 1).toUpperCase()}</span>
                    <time dateTime={submission.createdAt}>{formatDate(submission.createdAt)}</time>
                  </div>
                  <h3>{submission.subject}</h3>
                  <p>{submission.message}</p>
                  <a href={`mailto:${submission.email}`}>{submission.name} · {submission.email}</a>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer>
        <span>FormFlow</span>
        <p>Thoughtful forms for teams that move.</p>
      </footer>
    </div>
  )
}

export default App

