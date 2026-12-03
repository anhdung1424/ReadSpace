import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi as mock } from 'vitest'

import LoginPage from '@/pages/LoginPage'
import RegisterPage from '@/pages/RegisterPage'
import { useAuthStore } from '@/stores/auth-store'
import { renderWithProviders } from '@/test/utils'

import { RequireAuth, safeNext } from './guards'

beforeEach(() => useAuthStore.setState({ accessToken: null, status: 'anonymous', expiredReason: false }))
afterEach(() => mock.restoreAllMocks())

describe('RequireAuth', () => {
  it('redirects guests to login and preserves the intended destination', async () => {
    const { router } = renderWithProviders(
      [
        { path: '/app/library', element: <RequireAuth><p>secret</p></RequireAuth> },
        { path: '/login', element: <p>login page</p> },
      ],
      '/app/library?status=READING',
    )
    expect(await screen.findByText('login page')).toBeInTheDocument()
    expect(router.state.location.search).toBe(`?next=${encodeURIComponent('/app/library?status=READING')}`)
    expect(screen.queryByText('secret')).not.toBeInTheDocument()
  })

  it('waits for session restore before deciding', () => {
    useAuthStore.setState({ status: 'unknown' })
    renderWithProviders([{ path: '/', element: <RequireAuth><p>secret</p></RequireAuth> }])
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByText('secret')).not.toBeInTheDocument()
  })

  it('renders protected content for signed-in readers', () => {
    useAuthStore.setState({ status: 'authenticated', accessToken: 't' })
    renderWithProviders([{ path: '/', element: <RequireAuth><p>secret</p></RequireAuth> }])
    expect(screen.getByText('secret')).toBeInTheDocument()
  })
})

describe('safeNext', () => {
  it('only allows same-app relative paths', () => {
    expect(safeNext('/app/goals')).toBe('/app/goals')
    expect(safeNext('//evil.example')).toBe('/app')
    expect(safeNext('https://evil.example')).toBe('/app')
    expect(safeNext(null)).toBe('/app')
  })
})

describe('LoginPage', () => {
  it('validates inline without calling the API', async () => {
    const fetchSpy = mock.spyOn(globalThis, 'fetch')
    renderWithProviders([{ path: '/login', element: <LoginPage /> }], '/login')
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(await screen.findByText('Vui lòng nhập email hợp lệ.')).toBeInTheDocument()
    expect(screen.getByText('Vui lòng nhập mật khẩu.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('shows a safe error for invalid credentials', async () => {
    mock.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ error: { code: 'invalid_credentials', message: 'Email hoặc mật khẩu không đúng.', details: {} } }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    renderWithProviders([{ path: '/login', element: <LoginPage /> }], '/login')
    await userEvent.type(screen.getByLabelText('Email'), 'reader@example.com')
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'wrong-password')
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(await screen.findByText('Email hoặc mật khẩu không đúng.')).toBeInTheDocument()
  })

  it('toggles password visibility', async () => {
    renderWithProviders([{ path: '/login', element: <LoginPage /> }], '/login')
    const input = screen.getByLabelText('Mật khẩu')
    expect(input).toHaveAttribute('type', 'password')
    await userEvent.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }))
    expect(input).toHaveAttribute('type', 'text')
  })
})

describe('RegisterPage', () => {
  it('maps server field errors onto the form', async () => {
    mock.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: 'validation_error', message: 'x', details: { email: ['Email này đã được sử dụng.'] } },
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    renderWithProviders([{ path: '/register', element: <RegisterPage /> }], '/register')
    await userEvent.type(screen.getByLabelText('Tên hiển thị'), 'Lan')
    await userEvent.type(screen.getByLabelText('Email'), 'taken@example.com')
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'Reading-is-fun-42')
    await userEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))
    await waitFor(() => expect(screen.getByText('Email này đã được sử dụng.')).toBeInTheDocument())
  })

  it('rejects numeric-only passwords client-side', async () => {
    renderWithProviders([{ path: '/register', element: <RegisterPage /> }], '/register')
    await userEvent.type(screen.getByLabelText('Tên hiển thị'), 'Lan')
    await userEvent.type(screen.getByLabelText('Email'), 'lan@example.com')
    await userEvent.type(screen.getByLabelText('Mật khẩu'), '12345678')
    await userEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))
    expect(await screen.findByText('Mật khẩu không được chỉ gồm chữ số.')).toBeInTheDocument()
  })
})
