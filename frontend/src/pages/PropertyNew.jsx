import { useNavigate } from 'react-router-dom'
import client from '../api/client'
import Header from '../components/Header'
import PropertyForm, { EMPTY_PROPERTY } from '../components/PropertyForm'

// The white card around the form, same look as the cards on the dashboards. max-w-2xl (42rem)
// keeps the form from stretching across a wide screen, where short fields would be hard to scan.
const card = 'max-w-2xl rounded-card border border-line-subtle bg-surface p-card shadow-card'

export default function PropertyNew() {
  const navigate = useNavigate()

  async function create(data) {
    // 201 Created: the response is the new property, including its generated property_code and id.
    const response = await client.post('/api/properties/', data)
    navigate(`/landlord/properties/${response.data.id}`)
  }

  // Same page frame as the dashboards: canvas background, Atkinson Hyperlegible, 18px text.
  return (
    <div className="min-h-screen bg-canvas font-body text-body text-ink">
      <Header />
      <main className="mx-auto max-w-6xl px-4 py-section">
        <h1 className="mb-section text-h1 font-bold">Add property</h1>
        <div className={card}>
          <PropertyForm
            initialValues={EMPTY_PROPERTY}
            onSubmit={create}
            submitLabel="Save"
            cancelTo="/landlord"
          />
        </div>
      </main>
    </div>
  )
}
