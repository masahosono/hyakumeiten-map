import { appConfig } from '@hyakumeiten-map/vite-config'
import { defineConfig } from 'vite'

// No API key or other settings needed: the build is a plain static site
export default defineConfig(appConfig())
