/** `GET /api/health` — the API's liveness probe, the one route that exists today. */
import { apiGet } from '../client'

export interface HealthStatus {
  status: string
}

export function getHealth(signal?: AbortSignal): Promise<HealthStatus> {
  return apiGet<HealthStatus>('/health', { signal })
}
