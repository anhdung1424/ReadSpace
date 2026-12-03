import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'

import { Toaster } from '@/components/ui/Feedback'
import { authKeys } from '@/features/auth/api'
import { vi } from '@/i18n/vi'
import { ApiError, refreshSession, setSessionExpiredHandler } from '@/services/api-client'
import { useAuthStore } from '@/stores/auth-store'
import { toast } from '@/stores/toast-store'

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (count, err) => {
          // Don't retry client errors (validation, 404, auth).
          if (err instanceof ApiError && err.status >= 400 && err.status < 500) return false
          return count < 2
        },
      },
    },
    mutationCache: new MutationCache({
      onError: (err, _vars, _ctx, mutation) => {
        // Screens handle their own errors when they declare meta.silent.
        if (mutation.meta?.silent) return
        if (err instanceof ApiError && (err.code === 'validation_error' || err.status === 401)) return
        toast.error(err instanceof ApiError ? err.message : vi.errors.generic)
      },
    }),
  })
}

/** Restores the session on load via the HttpOnly refresh cookie. */
function AuthBootstrap({ client }: { client: QueryClient }) {
  useEffect(() => {
    let cancelled = false
    setSessionExpiredHandler(() => {
      client.clear()
      toast.error(vi.errors.sessionExpired)
    })
    if (useAuthStore.getState().status === 'unknown') {
      void refreshSession().then((data) => {
        if (cancelled) return
        if (data) client.setQueryData(authKeys.me, data.user)
        else useAuthStore.getState().setAnonymous(false)
      })
    }
    return () => {
      cancelled = true
    }
  }, [client])
  return null
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient)
  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">
        <AuthBootstrap client={client} />
        {children}
        <Toaster />
      </MotionConfig>
    </QueryClientProvider>
  )
}
