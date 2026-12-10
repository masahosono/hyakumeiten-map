import { appConfig } from '@hyakumeiten-map/vite-config'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ command, mode }) => {
  // The Maps JavaScript API key is embedded at build time. It is visible to every visitor anyway,
  // and is protected by its HTTP referrer and API restrictions in Google Cloud (see README)
  // Read from this app's directory (.env.local next to this file) and the environment, as Vite does
  const env = loadEnv(mode, import.meta.dirname, 'VITE_')
  if (command === 'build' && !env.VITE_GOOGLE_MAPS_API_KEY) {
    // Stop here rather than publishing a site that can't show the map
    throw new Error(
      'VITE_GOOGLE_MAPS_API_KEY is not set. Set it in apps/google-map/.env.local or as a build-time environment variable',
    )
  }
  return appConfig()
})
