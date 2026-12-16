import { useNavigate } from 'react-router-dom'
import client from '../api/client'
import Header from '../components/Header'
import RequestForm, { EMPTY_REQUEST } from '../components/RequestForm'

export default function RequestNew() {
  const navigate = useNavigate()

  async function create(data) {
    // 201 Created. Django fills in the property, the submitter and the status ("open").
    await client.post('/api/maintenance-requests/', data)
    navigate('/tenant')
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-md px-4 py-6">
        <h1 className="mb-4 text-2xl font-bold">New request</h1>
        <RequestForm
          initialValues={EMPTY_REQUEST}
          onSubmit={create}
          submitLabel="Submit"
          cancelTo="/tenant"
        />
      </main>
    </>
  )
}
