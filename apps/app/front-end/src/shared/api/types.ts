/**
 * Shared API contracts. The error shape mirrors the API's `ErrorResponseDto`
 * (see `apps/api/src/common/error-response.dto.ts`), so every failed request
 * surfaces the same structure to the UI.
 */

export interface ErrorResponse {
  statusCode: number
  error: string
  /** A single message, or a list of messages for validation errors. */
  message: string | string[]
  path: string
  timestamp: string
}

/** Thrown by the API client for any non-2xx response. */
export class ApiError extends Error {
  readonly statusCode: number
  readonly body: ErrorResponse | null

  constructor(message: string, statusCode: number, body: ErrorResponse | null) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.body = body
  }

  /** Flattens `message` (string or string[]) into a single readable string. */
  static messageOf(body: ErrorResponse | null, fallback: string): string {
    if (!body) return fallback
    return Array.isArray(body.message) ? body.message.join('\n') : body.message
  }
}
