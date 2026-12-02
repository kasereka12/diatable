// https://docs.expo.dev/guides/using-eslint/
import { defineConfig } from 'eslint/config'
import expoConfig from 'eslint-config-expo/flat.js'
import { configs as tsConfigs } from 'typescript-eslint'

export default defineConfig([
  expoConfig,
  tsConfigs.recommended,
  {
    ignores: ['dist/*', '.expo/*', 'expo-env.d.ts'],
  },
])
