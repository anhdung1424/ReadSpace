import { vi } from '@/i18n/vi'
import { useAuthStore } from '@/stores/auth-store'
import type { ApiErrorBody, AuthResponse } from '@/types/api'

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api/v1'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: Record<string, unknown>

  constructor(status: number, code: string, message: string, details: Record<string, unknown> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }

  /** First message for a field, if the server flagged one. */
  fieldError(field: string): string | undefined {
    const value = this.details[field]
    return Array.isArray(value) && typeof value[0] === 'string' ? value[0] : undefined
  }
}

type Query = Record<string, string | number | boolean | null | undefined>

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  query?: Query
  signal?: AbortSignal
}

function buildUrl(path: string, query?: Query): string {
  const url = new URL(API_BASE_URL.replace(/\/$/, '') + path)
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value))
    }
  }
  return url.toString()
}

async function toApiError(res: Response): Promise<ApiError> {
  try {
    const body = (await res.json()) as Partial<ApiErrorBody>
    if (body.error) {
      return new ApiError(res.status, body.error.code, body.error.message, body.error.details ?? {})
    }
  } catch {
    // non-JSON error body
  }
  return new ApiError(res.status, 'http_error', vi.errors.generic)
}

// --- Refresh (single-flight) ----------------------------------------------
// Rotation blacklists the old refresh token, so concurrent refreshes would
// race. Every caller shares one in-flight promise.
let refreshInFlight: Promise<AuthResponse | null> | null = null

export function refreshSession(): Promise<AuthResponse | null> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await fetch(buildUrl('/auth/refresh/'), {
          method: 'POST',
          credentials: 'include',
          headers: { 'X-Requested-With': 'ReadSpace' },
        })
        if (!res.ok || res.status === 204) return null // 204: no refresh cookie, nothing to restore
        const data = (await res.json()) as AuthResponse
        useAuthStore.getState().setSession(data.access)
        return data
      } catch {
        return null
      } finally {
        // Allow a later refresh once this one settles.
        setTimeout(() => {
          refreshInFlight = null
        }, 0)
      }
    })()
  }
  return refreshInFlight
}

let onSessionExpired: (() => void) | null = null
export function setSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, signal } = options
  const isAuthPath = path.startsWith('/auth/')

  const send = (token: string | null) =>
    fetch(buildUrl(path, query), {
      method,
      signal,
      credentials: isAuthPath ? 'include' : 'omit',
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(isAuthPath ? { 'X-Requested-With': 'ReadSpace' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })

  let res: Response
  try {
    const token = useAuthStore.getState().accessToken
    res = await send(token)
    if (res.status === 401 && token && !isAuthPath) {
      const refreshed = await refreshSession()
      if (refreshed) {
        res = await send(refreshed.access)
      } else {
        useAuthStore.getState().setAnonymous(true)
        onSessionExpired?.()
        // Public endpoints still work anonymously.
        res = await send(null)
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    throw new ApiError(0, 'network_error', vi.errors.network)
  }

  if (res.status === 204) return undefined as T
  if (!res.ok) throw await toApiError(res)
  return (await res.json()) as T
}

export const api = {
  get: <T>(path: string, query?: Query, signal?: AbortSignal) => apiRequest<T>(path, { query, signal }),
  post: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'POST', body: body ?? {} }),
  patch: <T>(path: string, body: unknown) => apiRequest<T>(path, { method: 'PATCH', body }),
  delete: <T = void>(path: string) => apiRequest<T>(path, { method: 'DELETE' }),
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message
  return vi.errors.generic
}
