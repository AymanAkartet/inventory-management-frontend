import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearAccessToken } from '../auth/tokenStorage'
import Register from './Register'

vi.mock('../api/api', () => ({
  register: vi.fn(),
}))

import { register as registerAccount } from '../api/api'

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <Register />
    </MemoryRouter>
  )
}

async function fillRegistrationForm(user) {
  await user.type(screen.getByLabelText(/^username$/i), 'newviewer')
  await user.type(
    screen.getByLabelText(/^email$/i),
    'viewer@example.com'
  )
  await user.type(screen.getByLabelText(/^full name$/i), 'New Viewer')
  await user.type(
    screen.getByLabelText(/^password$/i),
    'ViewerPass123'
  )
}

describe('Register', () => {
  beforeEach(() => {
    clearAccessToken()
    window.sessionStorage.clear()
    window.localStorage.clear()
    vi.resetAllMocks()
  })

  afterEach(() => {
    clearAccessToken()
    window.sessionStorage.clear()
    vi.restoreAllMocks()
  })

  it('submits only allowed fields and shows success with a login link', async () => {
    const user = userEvent.setup()

    registerAccount.mockResolvedValue({
      id: 5,
      username: 'newviewer',
      role: 'VIEWER',
    })

    renderRegister()
    await fillRegistrationForm(user)
    await user.click(
      screen.getByRole('button', { name: /create account/i })
    )

    expect(registerAccount).toHaveBeenCalledTimes(1)
    expect(registerAccount).toHaveBeenCalledWith({
      username: 'newviewer',
      email: 'viewer@example.com',
      password: 'ViewerPass123',
      fullName: 'New Viewer',
    })
    expect(await screen.findByRole('status')).toHaveTextContent(
      /account has been created/i
    )

    const loginLink = screen.getByRole('link', {
      name: /go to sign in/i,
    })

    expect(loginLink).toHaveAttribute('href', '/login')
    expect(
      window.sessionStorage.getItem('inventory.accessToken')
    ).toBeNull()
  })

  it('shows the backend message when registration is disabled', async () => {
    const user = userEvent.setup()
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    registerAccount.mockRejectedValue({
      response: {
        status: 403,
        data: { status: 403, message: 'Registration is disabled' },
      },
    })

    renderRegister()
    await fillRegistrationForm(user)
    await user.click(
      screen.getByRole('button', { name: /create account/i })
    )

    const alert = await screen.findByRole('alert')

    expect(alert).toHaveTextContent('Registration is disabled')
    expect(alert).not.toHaveTextContent('ViewerPass123')
    expect(
      screen.getByRole('button', { name: /create account/i })
    ).toBeEnabled()
    expect(
      screen.queryByText(/account has been created/i)
    ).not.toBeInTheDocument()
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('disables the submit button while registration is pending', async () => {
    const user = userEvent.setup()
    let resolveRegistration

    registerAccount.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRegistration = resolve
        })
    )

    renderRegister()
    await fillRegistrationForm(user)
    await user.click(
      screen.getByRole('button', { name: /create account/i })
    )

    expect(
      screen.getByRole('button', { name: /creating account/i })
    ).toBeDisabled()

    await act(async () => {
      resolveRegistration({
        id: 6,
        username: 'newviewer',
        role: 'VIEWER',
      })
    })

    await waitFor(() => {
      expect(screen.getByRole('status')).toBeInTheDocument()
    })
  })
})
