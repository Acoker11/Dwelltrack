// Test 3: the route guards. A logged-out visitor goes to /login, and each role is sent
// back to its own home page if it opens the other role's pages. (The server is still the
// real authority; this only checks what the browser does.)
const API = 'http://localhost:8000'
const password = 'Str0ng-Passw0rd!'

describe('Role guards', () => {
  let landlordTokens
  let tenantTokens

  // Register through the API (fast) and log in, so the tests below can start already logged in.
  // `extra` adds fields to the register body (a tenant needs the property code).
  function createUser(role, extra = {}) {
    const email = `${role}-${Date.now()}@example.com`
    return cy
      .request('POST', `${API}/api/auth/register/`, {
        first_name: 'Rhea',
        last_name: 'Role',
        email,
        password,
        confirm_password: password,
        role,
        ...extra,
      })
      .then(() => cy.request('POST', `${API}/api/auth/login/`, { email, password }))
      .its('body')
  }

  before(() => {
    createUser('landlord').then((tokens) => {
      landlordTokens = tokens
      // The landlord adds a property so the tenant has a code to register with.
      cy.request({
        method: 'POST',
        url: `${API}/api/properties/`,
        headers: { Authorization: `Bearer ${tokens.access}` },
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
        .then((code) => createUser('tenant', { property_code: code }))
        .then((tenant) => {
          tenantTokens = tenant
        })
    })
  })

  // Open a page as someone who is already logged in: the tokens go into localStorage before
  // the app loads, exactly where api/tokens.js looks for them. This also tests the "Loading…"
  // moment, because the app has to ask /api/auth/me/ who this is before it can decide.
  function visitAs(tokens, path) {
    cy.visit(path, {
      onBeforeLoad(win) {
        win.localStorage.setItem('dwelltrack_access', tokens.access)
        win.localStorage.setItem('dwelltrack_refresh', tokens.refresh)
      },
    })
  }

  it('sends a logged-out visitor to /login from protected pages', () => {
    cy.visit('/landlord')
    cy.location('pathname').should('eq', '/login')

    cy.visit('/tenant/requests/new')
    cy.location('pathname').should('eq', '/login')
  })

  it('sends a tenant who opens a landlord page to /tenant', () => {
    visitAs(tenantTokens, '/landlord/properties/new')
    cy.location('pathname').should('eq', '/tenant')
  })

  it('sends a landlord who opens a tenant page to /landlord', () => {
    visitAs(landlordTokens, '/tenant/requests/new')
    cy.location('pathname').should('eq', '/landlord')
  })
})
