import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import client from '../api/client'
import { parseError } from '../api/errors'
import useFetch from '../api/useFetch'
import ErrorMessage from '../components/ErrorMessage'
import Header from '../components/Header'
import RequestForm from '../components/RequestForm'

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
    content = <p className="text-gray-500">Loading…</p>
  } else if (error?.status === 404) {
    // Another tenant's request (or one that doesn't exist) also comes back as 404.
    content = (
      <>
        <p className="mb-3">Request not found.</p>
        <Link to="/tenant" className="text-blue-600">Back to my requests</Link>
      </>
    )
  } else if (error) {
    content = <ErrorMessage message={error.message} onRetry={reload} />
  } else {
    // Tenants may only change a request while it is open (the API enforces this too, with a 403).
    const editable = request.status === 'open'
    title = editable ? 'Edit request' : 'Request'
    content = (
      <>
        {!editable && (
          <p className="mb-4 rounded bg-gray-100 p-3 text-sm text-gray-700">
            This request can't be changed because your landlord has started working on it.
          </p>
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
            className="mt-6 w-full rounded border border-red-600 py-2 font-medium text-red-700"
          >
            Delete request
          </button>
        )}

        {editable && confirmingDelete && (
          <div className="mt-6 rounded border border-red-600 bg-red-50 p-3">
            <p className="text-sm">Delete this request? This cannot be undone.</p>
            {deleteError && <p className="mt-2 text-sm text-red-700">{deleteError}</p>}
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => setConfirmingDelete(false)}
                disabled={deleting}
                className="flex-1 rounded border border-gray-400 bg-white py-2"
              >
                Cancel
              </button>
              <button
                onClick={deleteRequest}
                disabled={deleting}
                className="flex-1 rounded bg-red-600 py-2 font-medium text-white disabled:opacity-50"
              >
                {deleting ? 'Deleting…' : 'Yes, delete'}
              </button>
            </div>
          </div>
        )}
      </>
    )
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-md px-4 py-6">
        <h1 className="mb-4 text-2xl font-bold">{title}</h1>
        {content}
      </main>
    </>
  )
}
