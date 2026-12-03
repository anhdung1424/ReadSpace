import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '@/services/api-client'
import { useAuthStore } from '@/stores/auth-store'
import type { AuthResponse, User } from '@/types/api'

export const authKeys = {
  me: ['me'] as const,
}

export function useMe() {
  const status = useAuthStore((s) => s.status)
  return useQuery({
    queryKey: authKeys.me,
    queryFn: () => api.get<User>('/users/me/'),
    enabled: status === 'authenticated',
    staleTime: 5 * 60_000,
  })
}

/** Current user's timezone for display; falls back to the product default. */
export function useUserTimeZone(): string {
  const { data } = useMe()
  return data?.timezone ?? 'Asia/Ho_Chi_Minh'
}

function useAuthSuccess() {
  const qc = useQueryClient()
  return (data: AuthResponse) => {
    qc.clear()
    qc.setQueryData(authKeys.me, data.user)
    useAuthStore.getState().setSession(data.access)
  }
}

export function useLogin() {
  const onSuccess = useAuthSuccess()
  return useMutation({
    mutationFn: (input: { email: string; password: string }) => api.post<AuthResponse>('/auth/login/', input),
    onSuccess,
  })
}

export function useRegister() {
  const onSuccess = useAuthSuccess()
  return useMutation({
    mutationFn: (input: { email: string; password: string; display_name: string }) =>
      api.post<AuthResponse>('/auth/register/', input),
    onSuccess,
  })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api.post<void>('/auth/logout/'),
    onSettled: () => {
      useAuthStore.getState().setAnonymous(false)
      qc.clear()
    },
  })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: Partial<Pick<User, 'display_name' | 'timezone'>>) => api.patch<User>('/users/me/', input),
    onSuccess: (user) => {
      qc.setQueryData(authKeys.me, user)
      // Timezone affects every derived metric.
      void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' && q.queryKey[0] !== 'catalog' })
    },
  })
}
