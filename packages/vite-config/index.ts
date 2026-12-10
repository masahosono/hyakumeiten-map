import { createRequire } from 'node:module'
import path from 'node:path'
import { datasetPlugin } from '@hyakumeiten-map/data/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { UserConfig } from 'vite'
import { sitePagesPlugin } from './sitePages.ts'

const require = createRequire(import.meta.url)

/** public/ of the UI package: the favicon, app icons, link preview images, and other static resources shared by the apps */
const uiPublicDir = path.join(path.dirname(require.resolve('@hyakumeiten-map/ui/package.json')), 'public')

/**
 * Vite config shared by every app (apps/*). Each app's vite.config.ts uses this,
 * so that apps differ only in their base map.
 * - react(), tailwindcss(): the UI
 * - datasetPlugin(): combines the source data of @hyakumeiten-map/data into a single JSON for delivery
 * - sitePagesPlugin(): a page per language, with the tags for search engines and link previews, the web app
 *   manifests, robots.txt and sitemap.xml (absolute URLs need VITE_SITE_URL)
 * - publicDir: static resources shared by the apps
 * Env files (.env.local etc.) are read from each app's own directory (Vite's default), since only some apps need them
 */
export function appConfig(): UserConfig {
  return {
    publicDir: uiPublicDir,
    plugins: [react(), tailwindcss(), datasetPlugin(), sitePagesPlugin()],
  }
}
