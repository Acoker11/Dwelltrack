import { Link, useNavigate, useParams } from 'react-router-dom'
import client from '../api/client'
import useFetch from '../api/useFetch'
import ErrorMessage from '../components/ErrorMessage'
import Header from '../components/Header'
import PropertyForm from '../components/PropertyForm'
import { US_STATES } from '../usStates'

// The white card around the form, same look as the cards on the dashboards. max-w-2xl (42rem)
// keeps the form from stretching across a wide screen, where short fields would be hard to scan.
const card = 'max-w-2xl rounded-card border border-line-subtle bg-surface p-card shadow-card'
// A text link with a 44px tall target (min-h-11), blue and underlined like the other pages.
const link = 'inline-flex min-h-11 items-center text-primary underline underline-offset-4'

export default function PropertyEdit() {
  const { id } = useParams() // the :id from the URL
  const navigate = useNavigate()
  const { data: property, loading, error, reload } = useFetch(`/api/properties/${id}/`)

  async function save(data) {
    await client.patch(`/api/properties/${id}/`, data)
    navigate(`/landlord/properties/${id}`)
  }

  let content
  if (loading) {
    content = <p className="text-ink-muted">Loading…</p>
  } else if (error?.status === 404) {
    // Someone else's property (or one that doesn't exist) also comes back as 404.
    content = (
      <div className={card}>
        <p className="mb-2">Property not found.</p>
        <Link to="/landlord" className={link}>Back to my properties</Link>
      </div>
    )
  } else if (error) {
    content = <ErrorMessage message={error.message} onRetry={reload} />
  } else {
    // The API sends numbers and null; inputs want text, so convert before filling the form.
    const initialValues = {
      address: property.address,
      city: property.city,
      // An older property may have a state that isn't a valid code (like "Illinois").
      // Start the dropdown empty in that case so the landlord picks one.
      state: US_STATES.some((state) => state.code === property.state) ? property.state : '',
      zip_code: property.zip_code,
      num_bedrooms: String(property.num_bedrooms),
      square_feet: property.square_feet === null ? '' : String(property.square_feet),
      monthly_rent: property.monthly_rent,
      rent_due_day: String(property.rent_due_day),
    }
    content = (
      <div className={card}>
        <PropertyForm
          initialValues={initialValues}
          onSubmit={save}
          submitLabel="Save"
          cancelTo={`/landlord/properties/${id}`}
        />
      </div>
    )
  }

  return (
    // Same page frame as the dashboards: canvas background, Atkinson Hyperlegible, 18px text.
    <div className="min-h-screen bg-canvas font-body text-body text-ink">
      <Header />
      <main className="mx-auto max-w-6xl px-4 py-section">
        <h1 className="mb-section text-h1 font-bold">Edit property</h1>
        {content}
      </main>
    </div>
  )
}
