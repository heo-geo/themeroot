import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'devops/**/*.test.ts'],
    exclude: ['devops/dist/**', 'node_modules/**'],
    environment: 'happy-dom',
  },
})
