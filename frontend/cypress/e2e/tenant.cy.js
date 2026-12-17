// Test 2: a tenant registers with a property code and submits a maintenance request.
const API = 'http://localhost:8000'

describe('Tenant flow', () => {
  let propertyCode

  // Set the landlord and property up through the API (fast), so this test does not
  // depend on test 1. The thing being tested here is the tenant's journey in the browser.
  before(() => {
    const landlordEmail = `landlord-${Date.now()}@example.com`
    const password = 'Str0ng-Passw0rd!'

    cy.request('POST', `${API}/api/auth/register/`, {
      first_name: 'Lana',
      last_name: 'Lord',
      email: landlordEmail,
      password,
      confirm_password: password,
      role: 'landlord',
    })
    cy.request('POST', `${API}/api/auth/login/`, { email: landlordEmail, password })
      .its('body.access')
      .then((access) => {
        cy.request({
          method: 'POST',
          url: `${API}/api/properties/`,
          headers: { Authorization: `Bearer ${access}` },
          body: {
            address: '1600 Pennsylvania Avenue NW',
            city: 'Washington',
            state: 'DC',
            zip_code: '20500',
            num_bedrooms: 2,
            square_feet: null,
            monthly_rent: '1800',
            rent_due_day: 1,
          },
        })
          .its('body.property_code')
          .then((code) => {
            propertyCode = code
          })
      })
  })

  it('registers with the property code, submits a request and sees it as Open', () => {
    const email = `tenant-${Date.now()}@example.com`
    const subject = `Leaky faucet ${Date.now()}`

    // Register as a tenant (the form starts on Tenant).
    cy.visit('/register')
    cy.get('input[name="first_name"]').type('Tina')
    cy.get('input[name="last_name"]').type('Tenant')
    cy.get('input[name="email"]').type(email)
    cy.get('input[name="password"]').type('Str0ng-Passw0rd!')
    cy.get('input[name="confirm_password"]').type('Str0ng-Passw0rd!')
    cy.get('input[name="property_code"]').type(propertyCode)
    cy.contains('button', 'Create account').click()

    cy.location('pathname').should('eq', '/tenant')
    cy.contains('No requests yet.')

    // Submit a maintenance request.
    cy.contains('a', '+ New request').click()
    cy.get('input[name="subject"]').type(subject)
    cy.get('textarea[name="description"]').type('The kitchen faucet drips all night.')
    cy.get('select[name="priority"]').select('urgent')
    cy.contains('button', 'Submit').click()

    // Back on the tenant home, the new request is listed with the status Open.
    cy.location('pathname').should('eq', '/tenant')
    cy.contains('li', subject).should('contain', 'Open')
  })
})
