import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    env: {
      // Same-origin requests: apiRequest prefixes paths with this; empty
      // keeps URLs exactly as the tests assert them.
      VITE_API_BASE_URL: '',
    },
  },
})
