import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { offline } from './src/offline/plugin.ts'

export default defineConfig({
  plugins: [react(), offline()],
  test: {
    projects: [
      { test: { name: 'unit', include: ['src/**/*.test.ts'] } },
      // Carrega o modelo de verdade e leva cerca de um minuto.
      { test: { name: 'model', include: ['src/**/*.check.ts'] } },
    ],
  },
})
