import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: {
    projects: [
      { test: { name: 'unit', include: ['src/**/*.test.ts'] } },
      // Carrega o modelo de verdade e leva cerca de um minuto.
      { test: { name: 'model', include: ['src/**/*.check.ts'] } },
    ],
  },
})
