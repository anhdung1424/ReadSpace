import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/Feedback'
import { PasswordField, TextField } from '@/components/ui/Field'
import { useLogin } from '@/features/auth/api'
import { safeNext } from '@/features/auth/guards'
import { loginSchema, type LoginValues } from '@/features/auth/schemas'
import { vi } from '@/i18n/vi'
import { ApiError } from '@/services/api-client'

export default function LoginPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const login = useLogin()
  const next = safeNext(params.get('next'))
  const reason = params.get('reason')
  const fromSave = params.get('intent') === 'save'

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } })

  const onSubmit = handleSubmit((values) => {
    login.mutate(values, { onSuccess: () => navigate(next, { replace: true }) })
  })

  const serverError = login.error instanceof ApiError ? login.error.message : login.error ? vi.errors.generic : null

  return (
    <div>
      <h1 className="text-[36px] leading-tight sm:text-[42px]">{vi.auth.loginTitle}</h1>
      <p className="mt-2 text-ink-muted">{vi.auth.loginLead}</p>

      <div className="mt-6 flex flex-col gap-3">
        {reason === 'expired' && <InlineAlert tone="warning">{vi.auth.expired}</InlineAlert>}
        {fromSave && <InlineAlert>{vi.auth.loginRequiredToSave}</InlineAlert>}
        {serverError && <InlineAlert tone="error">{serverError}</InlineAlert>}
      </div>

      <form onSubmit={onSubmit} noValidate className="mt-6 flex flex-col gap-5">
        <TextField label={vi.auth.email} type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <PasswordField
          label={vi.auth.password}
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" size="lg" loading={login.isPending} className="mt-2 w-full">
          {vi.auth.loginCta}
        </Button>
      </form>

      <p className="mt-8 text-[15px] text-ink-muted">
        {vi.auth.noAccount}{' '}
        <Link to={`/register${params.toString() ? `?${params}` : ''}`} className="link font-medium">
          {vi.auth.registerCta}
        </Link>
      </p>
    </div>
  )
}
