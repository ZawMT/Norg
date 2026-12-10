import { defineConfig } from 'vitest/config'

// Separate from vite.config.ts: tests need no React or Tailwind plugins.
export default defineConfig({
  test: {
    environment: 'happy-dom',
    include: ['src/**/*.test.ts'],
    setupFiles: ['src/test/setup.ts'],
  },
})
