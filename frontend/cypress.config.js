import { defineConfig } from 'cypress'

export default defineConfig({
  e2e: {
    // cy.visit('/register') becomes http://localhost:5173/register (the Docker frontend).
    baseUrl: 'http://localhost:5173',
    video: false, // skip recording videos of headless runs
    supportFile: false, // we have no shared setup code, so no cypress/support file is needed
  },
})
