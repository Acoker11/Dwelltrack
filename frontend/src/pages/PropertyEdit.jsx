import { Link, useNavigate, useParams } from 'react-router-dom'
import client from '../api/client'
import useFetch from '../api/useFetch'
import ErrorMessage from '../components/ErrorMessage'
import Header from '../components/Header'
import PropertyForm from '../components/PropertyForm'
import { US_STATES } from '../usStates'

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
    content = <p className="text-gray-500">Loading…</p>
  } else if (error?.status === 404) {
    // Someone else's property (or one that doesn't exist) also comes back as 404.
    content = (
      <>
        <p className="mb-3">Property not found.</p>
        <Link to="/landlord" className="text-blue-600">Back to my properties</Link>
      </>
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
      <PropertyForm
        initialValues={initialValues}
        onSubmit={save}
        submitLabel="Save"
        cancelTo={`/landlord/properties/${id}`}
      />
    )
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-md px-4 py-6">
        <h1 className="mb-4 text-2xl font-bold">Edit property</h1>
        {content}
      </main>
    </>
  )
}
