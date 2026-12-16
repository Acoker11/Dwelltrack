import { useNavigate } from 'react-router-dom'
import client from '../api/client'
import Header from '../components/Header'
import PropertyForm, { EMPTY_PROPERTY } from '../components/PropertyForm'

export default function PropertyNew() {
  const navigate = useNavigate()

  async function create(data) {
    // 201 Created: the response is the new property, including its generated property_code and id.
    const response = await client.post('/api/properties/', data)
    navigate(`/landlord/properties/${response.data.id}`)
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-md px-4 py-6">
        <h1 className="mb-4 text-2xl font-bold">Add property</h1>
        <PropertyForm
          initialValues={EMPTY_PROPERTY}
          onSubmit={create}
          submitLabel="Save"
          cancelTo="/landlord"
        />
      </main>
    </>
  )
}
