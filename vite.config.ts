import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: '/chatukcha/',
  build: { target: 'es2023', chunkSizeWarningLimit: 1600 },
  test: { include: ['src/**/*.test.ts'] },
})
