import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import client from '../api/client'
import { parseError } from '../api/errors'
import useFetch from '../api/useFetch'
import ErrorMessage from '../components/ErrorMessage'
import Header from '../components/Header'
import RequestForm from '../components/RequestForm'

// The white card around the form, same look as the cards on the dashboards. max-w-2xl (42rem)
// keeps the form from stretching across a wide screen, where short fields would be hard to scan.
const card = 'max-w-2xl rounded-card border border-line-subtle bg-surface p-card shadow-card'
// A text link with a 44px tall target (min-h-11), blue and underlined like the other pages.
const link = 'inline-flex min-h-11 items-center text-primary underline underline-offset-4'
// min-h-11 = 2.75rem = 44px. Used by Delete request and the two confirm buttons.
const button =
  'inline-flex min-h-11 items-center justify-center rounded-card border-2 px-4 py-2 ' +
  'disabled:cursor-not-allowed disabled:border-line disabled:bg-neutral-bg disabled:text-ink-muted'

export default function RequestEdit() {
  const { id } = useParams() // the :id from the URL
  const navigate = useNavigate()
  const { data: request, loading, error, reload } = useFetch(`/api/maintenance-requests/${id}/`)

  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  async function save(data) {
    await client.patch(`/api/maintenance-requests/${id}/`, data)
    navigate('/tenant')
  }

  async function deleteRequest() {
    setDeleting(true)
    setDeleteError('')
    try {
      await client.delete(`/api/maintenance-requests/${id}/`) // 204 No Content
      navigate('/tenant')
    } catch (err) {
      setDeleteError(parseError(err).message)
      setDeleting(false)
    }
  }

  let title = 'Request'
  let content
  if (loading) {
    content = <p className="text-ink-muted">Loading…</p>
  } else if (error?.status === 404) {
    // Another tenant's request (or one that doesn't exist) also comes back as 404.
    content = (
      <div className={card}>
        <p className="mb-2">Request not found.</p>
        <Link to="/tenant" className={link}>Back to my requests</Link>
      </div>
    )
  } else if (error) {
    content = <ErrorMessage message={error.message} onRetry={reload} />
  } else {
    // Tenants may only change a request while it is open (the API enforces this too, with a 403).
    const editable = request.status === 'open'
    title = editable ? 'Edit request' : 'Request'
    content = (
      <div className={card}>
        {!editable && (
          // Notice box: amber border (9.07:1 on white), dark ink text (16.61:1 on the pale amber) and a
          // padlock icon. The icon is decoration (aria-hidden); the words say what is going on.
          <div className="mb-card flex items-start gap-3 rounded-card border-2 border-warning bg-warning-bg p-4 text-ink">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-7 shrink-0 text-warning"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            <p>This request can't be changed because your landlord has started working on it.</p>
          </div>
        )}
        <RequestForm
          initialValues={{
            subject: request.subject,
            description: request.description,
            priority: request.priority,
          }}
          onSubmit={save}
          submitLabel="Save"
          cancelTo="/tenant"
          readOnly={!editable}
        />

        {editable && !confirmingDelete && (
          <button
            onClick={() => setConfirmingDelete(true)}
            className={`${button} mt-section w-full border-danger bg-surface text-danger`}
          >
            Delete request
          </button>
        )}

        {editable && confirmingDelete && (
          <div className="mt-section rounded-card border-2 border-danger bg-danger-bg p-card">
            <p>Delete this request? This cannot be undone.</p>
            {deleteError && <p className="mt-2 text-danger">{deleteError}</p>}
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                onClick={() => setConfirmingDelete(false)}
                disabled={deleting}
                className={`${button} flex-1 border-line bg-surface text-ink`}
              >
                Cancel
              </button>
              <button
                onClick={deleteRequest}
                disabled={deleting}
                className={`${button} flex-1 border-danger bg-danger text-white`}
              >
                {deleting ? 'Deleting…' : 'Yes, delete'}
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    // Same page frame as the dashboards: canvas background, Atkinson Hyperlegible, 18px text.
    <div className="min-h-screen bg-canvas font-body text-body text-ink">
      <Header />
      <main className="mx-auto max-w-6xl px-4 py-section">
        <h1 className="mb-section text-h1 font-bold">{title}</h1>
        {content}
      </main>
    </div>
  )
}
