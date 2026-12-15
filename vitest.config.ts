import { defineConfig } from 'vitest/config'

// Unit tests (npm test): shared logic in packages/core and the order pricing
// of the Edge Functions (supabase/functions/_shared, pure TypeScript).
export default defineConfig({
  test: {
    include: [
      'packages/core/src/**/*.test.ts',
      'supabase/functions/_shared/**/*.test.ts',
    ],
    environment: 'node',
  },
})
