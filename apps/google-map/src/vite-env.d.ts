/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Maps JavaScript API key, embedded at build time (.env.local or a build-time environment variable) */
  readonly VITE_GOOGLE_MAPS_API_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
