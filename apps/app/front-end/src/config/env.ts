/**
 * Typed, validated access to the build-time environment.
 *
 * Vite only exposes variables prefixed with `VITE_`. Read configuration from
 * here, never from `import.meta.env` directly, so defaults and normalisation
 * live in a single place.
 */

const DEFAULT_API_URL = 'http://localhost:3000/api'

/** API base URL without a trailing slash, e.g. `http://localhost:3000/api`. */
export const apiUrl = (import.meta.env.VITE_API_URL ?? DEFAULT_API_URL).replace(/\/+$/, '')

export const env = {
  apiUrl,
} as const
