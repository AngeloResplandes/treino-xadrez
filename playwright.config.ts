import { defineConfig } from '@playwright/test'

const phone = { width: 375, height: 667 }
const desktop = { width: 1440, height: 900 }

export default defineConfig({
  testDir: 'e2e',
  // O service worker responderia antes de page.route, e os testes não conseguiriam trocar o motor. O teste offline o liga.
  use: { baseURL: 'http://localhost:4173', serviceWorkers: 'block' },
  projects: [
    { name: 'celular-chromium', use: { browserName: 'chromium', viewport: phone, hasTouch: true } },
    { name: 'computador-chromium', use: { browserName: 'chromium', viewport: desktop } },
    { name: 'celular-webkit', use: { browserName: 'webkit', viewport: phone, hasTouch: true } },
    { name: 'computador-webkit', use: { browserName: 'webkit', viewport: desktop } },
  ],
  webServer: { command: 'npm run build && npm run preview', url: 'http://localhost:4173', reuseExistingServer: false },
})
