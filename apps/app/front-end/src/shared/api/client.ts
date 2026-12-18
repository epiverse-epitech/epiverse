/**
 * Thin, typed wrapper around `fetch` for the EpiVerse API.
 *
 * It centralises the base URL, JSON handling, the bearer token and the error
 * contract. Feature modules call `apiGet` / `apiPost` and never touch `fetch`
 * directly, so authentication and error mapping stay in one place when the real
 * endpoints land.
 */
import { apiUrl } from '../../config/env'
import { ApiError } from './types'
import type { ErrorResponse } from './types'

/**
 * In-memory bearer token. Kept out of `localStorage` on purpose: the current
 * build is a demo whose state resets on reload (see the front-end README).
 * Persisting real sessions is a later change.
 */
let authToken: string | null = null

export function setAuthToken(token: string | null): void {
  authToken = token
}

export function getAuthToken(): string | null {
  return authToken
}

interface RequestOptions {
  method?: string
  /** JSON-serialisable request body. */
  body?: unknown
  signal?: AbortSignal
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (authToken) headers.Authorization = `Bearer ${authToken}`

  let response: Response
  try {
    response = await fetch(`${apiUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    })
  } catch {
    // Network failure, CORS, aborted request: no HTTP status to report.
    throw new ApiError('Le serveur est injoignable.', 0, null)
  }

  const payload = await parseJson(response)

  if (!response.ok) {
    const body = (payload ?? null) as ErrorResponse | null
    throw new ApiError(ApiError.messageOf(body, response.statusText), response.status, body)
  }

  return payload as T
}

async function parseJson(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

export function apiGet<T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T> {
  return request<T>(path, options)
}

export function apiPost<T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method'>): Promise<T> {
  return request<T>(path, { ...options, method: 'POST', body })
}
