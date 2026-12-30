import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../auth/AuthProvider'
import { clearAccessToken } from '../auth/tokenStorage'
import Login from './Login'

vi.mock('../api/api', () => ({
  login: vi.fn(),
  getCurrentUser: vi.fn(),
  getPersonalRegionalPreferences: vi.fn(),
}))

import {
  getPersonalRegionalPreferences,
  login as apiLogin,
} from '../api/api'

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <Login />
      </AuthProvider>
    </MemoryRouter>
  )
}

describe('Login', () => {
  beforeEach(() => {
    clearAccessToken()
    window.sessionStorage.clear()
    window.localStorage.clear()
    vi.resetAllMocks()
    getPersonalRegionalPreferences.mockResolvedValue({
      language: null,
      timeZone: null,
      dateFormat: null,
      numberFormat: null,
      updatedAt: null,
    })
  })

  afterEach(() => {
    clearAccessToken()
    window.sessionStorage.clear()
    vi.restoreAllMocks()
  })

  it('submits exact credentials and disables the form while pending', async () => {
    const user = userEvent.setup()
    let resolveLogin

    apiLogin.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLogin = resolve
        })
    )

    renderLogin()

    await user.type(
      screen.getByLabelText(/username or email/i),
      'admin'
    )
    await user.type(
      screen.getByLabelText(/^password$/i),
      '  Secret Pass  '
    )
    await user.click(
      screen.getByRole('button', { name: /^sign in$/i })
    )

    expect(apiLogin).toHaveBeenCalledWith('admin', '  Secret Pass  ')
    expect(
      screen.getByRole('button', { name: /signing in/i })
    ).toBeDisabled()
    expect(screen.getByLabelText(/username or email/i)).toBeDisabled()
    expect(screen.getByLabelText(/^password$/i)).toBeDisabled()

    await act(async () => {
      resolveLogin({
        accessToken: 'login-token',
        tokenType: 'Bearer',
        expiresAt: '2026-12-20T12:00:00Z',
        user: {
          id: 1,
          username: 'admin',
          role: 'ADMIN',
        },
      })
    })

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /^sign in$/i })
      ).toBeEnabled()
    })

    expect(screen.getByLabelText(/^password$/i)).toHaveValue('')
    expect(
      window.sessionStorage.getItem('inventory.accessToken')
    ).toBe('login-token')
  })

  it('shows a generic backend error without logging credentials', async () => {
    const user = userEvent.setup()
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    const consoleLog = vi
      .spyOn(console, 'log')
      .mockImplementation(() => {})
    const consoleWarn = vi
      .spyOn(console, 'warn')
      .mockImplementation(() => {})

    apiLogin.mockRejectedValue({
      response: {
        status: 401,
        data: { status: 401, message: 'Unauthorized' },
      },
    })

    renderLogin()

    await user.type(
      screen.getByLabelText(/username or email/i),
      'alice'
    )
    await user.type(
      screen.getByLabelText(/^password$/i),
      'WrongPassword123'
    )
    await user.click(
      screen.getByRole('button', { name: /^sign in$/i })
    )

    const alert = await screen.findByRole('alert')

    expect(alert).toHaveTextContent('Unauthorized')
    expect(alert).not.toHaveTextContent('WrongPassword123')
    expect(
      screen.getByRole('button', { name: /^sign in$/i })
    ).toBeEnabled()
    expect(consoleError).not.toHaveBeenCalled()
    expect(consoleLog).not.toHaveBeenCalled()
    expect(consoleWarn).not.toHaveBeenCalled()
  })
})
