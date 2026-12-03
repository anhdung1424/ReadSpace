import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/Feedback'
import { PasswordField, TextField } from '@/components/ui/Field'
import { useRegister } from '@/features/auth/api'
import { safeNext } from '@/features/auth/guards'
import { registerSchema, type RegisterValues } from '@/features/auth/schemas'
import { vi } from '@/i18n/vi'
import { ApiError } from '@/services/api-client'

export default function RegisterPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const registerUser = useRegister()
  const next = safeNext(params.get('next'))

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { display_name: '', email: '', password: '' },
  })

  // Map server field errors (e.g. email taken, common password) onto the form.
  useEffect(() => {
    const err = registerUser.error
    if (err instanceof ApiError && err.code === 'validation_error') {
      for (const field of ['email', 'password', 'display_name'] as const) {
        const msg = err.fieldError(field)
        if (msg) setError(field, { message: msg })
      }
    }
  }, [registerUser.error, setError])

  const onSubmit = handleSubmit((values) => {
    registerUser.mutate(values, { onSuccess: () => navigate(next, { replace: true }) })
  })

  const generalError =
    registerUser.error instanceof ApiError && registerUser.error.code !== 'validation_error'
      ? registerUser.error.message
      : registerUser.error && !(registerUser.error instanceof ApiError)
        ? vi.errors.generic
        : null

  return (
    <div>
      <h1 className="text-[36px] leading-tight sm:text-[42px]">{vi.auth.registerTitle}</h1>
      <p className="mt-2 text-ink-muted">{vi.auth.registerLead}</p>
      {generalError && <InlineAlert tone="error" className="mt-6">{generalError}</InlineAlert>}

      <form onSubmit={onSubmit} noValidate className="mt-8 flex flex-col gap-5">
        <TextField label={vi.auth.displayName} autoComplete="nickname" error={errors.display_name?.message} {...register('display_name')} />
        <TextField label={vi.auth.email} type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <PasswordField
          label={vi.auth.password}
          autoComplete="new-password"
          hint={vi.auth.passwordHint}
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" size="lg" loading={registerUser.isPending} className="mt-2 w-full">
          {vi.auth.registerCta}
        </Button>
      </form>

      <p className="mt-8 text-[15px] text-ink-muted">
        {vi.auth.haveAccount}{' '}
        <Link to={`/login${params.toString() ? `?${params}` : ''}`} className="link font-medium">
          {vi.auth.loginCta}
        </Link>
      </p>
    </div>
  )
}
