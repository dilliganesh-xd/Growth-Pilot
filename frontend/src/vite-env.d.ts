/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** '1' in the static demo build: the API runs in the browser (src/demo). */
  readonly VITE_DEMO?: string
}
