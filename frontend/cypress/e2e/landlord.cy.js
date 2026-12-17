// Test 1: a landlord registers, adds a property, and finds it in the app.
describe('Landlord flow', () => {
  it('registers, adds a property, sees it on the dashboard and opens its detail page', () => {
    // Date.now() makes the email different on every run, so the test can be repeated.
    const email = `landlord-${Date.now()}@example.com`
    const address = '1600 Pennsylvania Avenue NW'

    // Register as a landlord.
    cy.visit('/register')
    cy.contains('button', 'Landlord').click()
    cy.get('input[name="first_name"]').type('Lana')
    cy.get('input[name="last_name"]').type('Lord')
    cy.get('input[name="email"]').type(email)
    cy.get('input[name="password"]').type('Str0ng-Passw0rd!')
    cy.get('input[name="confirm_password"]').type('Str0ng-Passw0rd!')
    cy.contains('button', 'Create account').click()

    // Registering logs us in and sends a landlord to their dashboard.
    cy.location('pathname').should('eq', '/landlord')
    cy.contains('Add your first property to get started.')

    // Add a property.
    cy.contains('a', '+ Add property').click()
    cy.get('input[name="address"]').type(address)
    cy.get('input[name="city"]').type('Washington')
    cy.get('select[name="state"]').select('DC')
    cy.get('input[name="zip_code"]').type('20500')
    cy.get('input[name="num_bedrooms"]').type('2')
    cy.get('input[name="monthly_rent"]').type('1800')
    cy.get('input[name="rent_due_day"]').type('1')
    cy.contains('button', 'Save').click()

    // Saving sends us to the new property's detail page, which shows its DT- code.
    cy.location('pathname').should('match', /^\/landlord\/properties\/\d+$/)
    cy.get('[data-testid="property-code"]').invoke('text').should('match', /^DT-/)

    // The property is on the dashboard, and clicking it opens the detail page again.
    cy.visit('/landlord')
    cy.contains('a', address).click()
    cy.location('pathname').should('match', /^\/landlord\/properties\/\d+$/)
    cy.get('[data-testid="property-code"]').invoke('text').should('match', /^DT-/)
  })
})
