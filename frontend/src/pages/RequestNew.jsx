import { useNavigate } from 'react-router-dom'
import client from '../api/client'
import Header from '../components/Header'
import RequestForm, { EMPTY_REQUEST } from '../components/RequestForm'

// The white card around the form, same look as the cards on the dashboards. max-w-2xl (42rem)
// keeps the form from stretching across a wide screen, where short fields would be hard to scan.
const card = 'max-w-2xl rounded-card border border-line-subtle bg-surface p-card shadow-card'

export default function RequestNew() {
  const navigate = useNavigate()

  async function create(data) {
    // 201 Created. Django fills in the property, the submitter and the status ("open").
    await client.post('/api/maintenance-requests/', data)
    navigate('/tenant')
  }

  // Same page frame as the dashboards: canvas background, Atkinson Hyperlegible, 18px text.
  return (
    <div className="min-h-screen bg-canvas font-body text-body text-ink">
      <Header />
      <main className="mx-auto max-w-6xl px-4 py-section">
        <h1 className="mb-section text-h1 font-bold">New request</h1>
        <div className={card}>
          <RequestForm
            initialValues={EMPTY_REQUEST}
            onSubmit={create}
            submitLabel="Submit"
            cancelTo="/tenant"
          />
        </div>
      </main>
    </div>
  )
}
