import { create } from 'zustand'

/**
 * Client-side auth state only. The access token lives in memory (never in
 * localStorage); the refresh token is an HttpOnly cookie the browser holds.
 * The user profile itself is server state and lives in TanStack Query (['me']).
 */
type AuthStatus = 'unknown' | 'authenticated' | 'anonymous'

interface AuthState {
  accessToken: string | null
  status: AuthStatus
  expiredReason: boolean
  setSession: (token: string) => void
  setAnonymous: (expired?: boolean) => void
  clearExpired: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  status: 'unknown',
  expiredReason: false,
  setSession: (token) => set({ accessToken: token, status: 'authenticated', expiredReason: false }),
  setAnonymous: (expired = false) => set({ accessToken: null, status: 'anonymous', expiredReason: expired }),
  clearExpired: () => set({ expiredReason: false }),
}))
