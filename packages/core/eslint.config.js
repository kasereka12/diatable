import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import { defineConfig } from 'eslint/config'

// @diatable/core runs in the browser (web) and in React Native (mobile).
// Browser-only globals are forbidden: inject what you need instead.
const browserOnly = ['window', 'document', 'localStorage', 'sessionStorage', 'navigator'].map(name => ({
  name,
  message: `"${name}" does not exist in React Native. Keep @diatable/core platform-neutral: inject it from the app.`,
}))

export default defineConfig([
  {
    files: ['src/**/*.ts'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    rules: {
      'no-restricted-globals': ['error', ...browserOnly],
    },
  },
])
