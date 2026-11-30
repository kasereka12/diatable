import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// .env lives at the repository root (monorepo), not in apps/web.
const envDir = fileURLToPath(new URL('../..', import.meta.url))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, '')
  return {
    envDir,
    plugins: [
      react(),
      {
        name: 'inject-google-maps',
        transformIndexHtml() {
          const key = env.VITE_GOOGLE_MAPS_KEY
          if (!key) return []
          return [
            {
              tag: 'script' as const,
              attrs: {
                src: `https://maps.googleapis.com/maps/api/js?key=${key}&libraries=places`,
                async: true,
                defer: true,
              },
              injectTo: 'head' as const,
            },
          ]
        },
      },
    ],
  }
})
