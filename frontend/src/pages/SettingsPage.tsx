import { zodResolver } from '@hookform/resolvers/zod'
import { LogOut } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { z } from 'zod'

import { BackButton } from '@/components/shared/BackButton'
import { Button } from '@/components/ui/Button'
import { Avatar, PageHeader } from '@/components/ui/Display'
import { ErrorState, Skeleton } from '@/components/ui/Feedback'
import { SelectField, TextField } from '@/components/ui/Field'
import { useLogout, useMe, useUpdateProfile } from '@/features/auth/api'
import { vi } from '@/i18n/vi'
import { formatDate } from '@/lib/format'
import { useDocumentTitle } from '@/lib/hooks'
import { ApiError } from '@/services/api-client'
import { toast } from '@/stores/toast-store'

const schema = z.object({
  display_name: z.string().trim().min(1, vi.auth.validation.displayName).max(80),
  timezone: z.string().min(1),
})
type Values = z.infer<typeof schema>

function timeZones(current: string): string[] {
  const list = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []
  return list.includes(current) ? list : [current, ...list]
}

export default function SettingsPage() {
  useDocumentTitle(vi.settings.title)
  const navigate = useNavigate()
  const { data: me, isPending, isError, error, refetch } = useMe()
  const update = useUpdateProfile()
  const logout = useLogout()
  const zones = useMemo(() => timeZones(me?.timezone ?? 'Asia/Ho_Chi_Minh'), [me?.timezone])

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<Values>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (me) reset({ display_name: me.display_name, timezone: me.timezone })
  }, [me, reset])

  const onSubmit = handleSubmit((v) =>
    update.mutate(v, {
      onSuccess: (user) => {
        reset({ display_name: user.display_name, timezone: user.timezone })
        toast.success(vi.settings.saved)
      },
      onError: (err) => {
        if (err instanceof ApiError) {
          for (const f of ['display_name', 'timezone'] as const) {
            const m = err.fieldError(f)
            if (m) setError(f, { message: m })
          }
        }
      },
    }),
  )

  return (
    <div className="workspace-page max-w-[760px]">
      <BackButton fallback="/app" className="mb-6" />
      <PageHeader title={vi.settings.title} />
      {isPending ? (
        <Skeleton className="h-72 w-full" />
      ) : isError ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : (
        <>
          <section aria-labelledby="profile-heading" className="border-t border-line pt-8">
            <div className="flex items-center gap-4">
              <Avatar name={me.display_name} className="size-14 text-lg" />
              <div>
                <h2 id="profile-heading" className="text-[24px]">
                  {me.display_name}
                </h2>
                <p className="text-sm text-ink-muted">
                  {vi.settings.memberSince} {formatDate(me.date_joined, me.timezone)}
                </p>
              </div>
            </div>
            <form onSubmit={onSubmit} noValidate className="mt-8 flex flex-col gap-6">
              <TextField label={vi.auth.displayName} error={errors.display_name?.message} {...register('display_name')} />
              <TextField label={vi.settings.email} value={me.email} readOnly disabled hint={vi.settings.emailReadonly} />
              <SelectField label={vi.settings.timezone} hint={vi.settings.timezoneHint} error={errors.timezone?.message} {...register('timezone')}>
                {zones.map((z) => (
                  <option key={z} value={z}>
                    {z.replaceAll('_', ' ')}
                  </option>
                ))}
              </SelectField>
              <div>
                <Button type="submit" loading={update.isPending} disabled={!isDirty}>
                  {vi.common.save}
                </Button>
              </div>
            </form>
          </section>

          <section aria-labelledby="account-heading" className="mt-14 border-t border-line pt-8">
            <h2 id="account-heading" className="text-[24px]">
              {vi.settings.account}
            </h2>
            <p className="mt-2 text-[15px] text-ink-muted">{vi.settings.logoutHint}</p>
            <Button
              variant="secondary"
              className="mt-5"
              icon={<LogOut className="size-4" aria-hidden />}
              loading={logout.isPending}
              onClick={() => logout.mutate(undefined, { onSettled: () => navigate('/', { replace: true }) })}
            >
              {vi.nav.logout}
            </Button>
          </section>
        </>
      )}
    </div>
  )
}
