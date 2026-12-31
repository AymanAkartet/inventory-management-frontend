import {
  act,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage } from '../i18n'
import { DEFAULT_LANGUAGE_CODE } from '../i18n/languages'
import Users from './Users'

vi.mock('../auth/useAuth', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../api/api', () => ({
  getAllUsers: vi.fn(),
  createUser: vi.fn(),
  updateUser: vi.fn(),
  deleteUser: vi.fn(),
}))

import {
  createUser,
  deleteUser,
  getAllUsers,
  updateUser,
} from '../api/api'
import { useAuth } from '../auth/useAuth'

function makeUsers() {
  return [
    {
      id: 1,
      username: 'admin',
      email: 'admin@example.com',
      fullName: 'Alice Admin',
      role: 'ADMIN',
      enabled: true,
      createdAt: '2026-01-15T10:30:00',
    },
    {
      id: 2,
      username: 'manager',
      email: 'manager@example.com',
      fullName: 'Morgan Manager',
      role: 'MANAGER',
      enabled: true,
      createdAt: '2026-02-20T09:00:00',
    },
    {
      id: 3,
      username: 'keeper',
      email: 'keeper@example.com',
      fullName: 'Kai Keeper',
      role: 'STOCK_KEEPER',
      enabled: false,
      createdAt: '2026-03-05T14:15:00',
    },
    {
      id: 4,
      username: 'viewer',
      email: 'viewer@example.com',
      fullName: 'Vera Viewer',
      role: 'VIEWER',
      enabled: true,
      createdAt: '2026-04-10T08:45:00',
    },
  ]
}

function createDeferred() {
  let resolve
  let reject

  const promise = new Promise((promiseResolve, promiseReject) => {
    resolve = promiseResolve
    reject = promiseReject
  })

  return { promise, resolve, reject }
}

function renderUsers() {
  return render(<Users />)
}

async function waitForLoadedUsers() {
  expect(await screen.findByText('admin@example.com')).toBeInTheDocument()
}

async function openCreateForm(user) {
  await user.click(screen.getByRole('button', { name: /^add user$/i }))

  return screen.getByRole('dialog', { name: /create user/i })
}

async function fillCreateForm(user, overrides = {}) {
  const values = {
    username: 'newuser',
    email: 'newuser@example.com',
    fullName: 'New User',
    password: 'Password123',
    role: 'VIEWER',
    enabled: true,
    ...overrides,
  }

  const dialog = screen.getByRole('dialog', { name: /create user/i })

  await user.type(
    within(dialog).getByLabelText(/^username$/i),
    values.username
  )
  await user.type(
    within(dialog).getByLabelText(/^email$/i),
    values.email
  )
  await user.type(
    within(dialog).getByLabelText(/^full name$/i),
    values.fullName
  )
  await user.type(
    within(dialog).getByLabelText(/^password$/i),
    values.password
  )

  if (values.role !== 'VIEWER') {
    await user.selectOptions(
      within(dialog).getByLabelText(/^role$/i),
      values.role
    )
  }

  if (!values.enabled) {
    await user.click(
      within(dialog).getByLabelText(/account enabled/i)
    )
  }

  return values
}

function getUserRow(email) {
  return screen.getByRole('row', { name: new RegExp(email, 'i') })
}

function getLoggedOutput(consoleSpies) {
  return consoleSpies
    .flatMap((spy) =>
      spy.mock.calls.map((call) =>
        call
          .map((argument) => {
            if (typeof argument === 'string') {
              return argument
            }

            try {
              return JSON.stringify(argument)
            } catch {
              return String(argument)
            }
          })
          .join(' ')
      )
    )
    .join('\n')
}

describe('Users page', () => {
  beforeEach(() => {
    vi.resetAllMocks()

    useAuth.mockReturnValue({
      user: { id: 1, username: 'admin', role: 'ADMIN' },
      logout: vi.fn(),
    })

    getAllUsers.mockResolvedValue(makeUsers())
    createUser.mockResolvedValue({})
    updateUser.mockResolvedValue({})
    deleteUser.mockResolvedValue(undefined)
  })

  it('translates the page into all supported languages', async () => {
    const languages = [
      { code: 'en', title: 'User Management', addUser: 'Add User' },
      { code: 'fr', title: 'Gestion des utilisateurs', addUser: 'Ajouter un utilisateur' },
      { code: 'tr', title: 'Kullanıcı Yönetimi', addUser: 'Kullanıcı Ekle' },
      { code: 'ar', title: 'إدارة المستخدمين', addUser: 'إضافة مستخدم' },
    ]

    renderUsers()
    await waitForLoadedUsers()

    try {
      for (const language of languages) {
        await act(async () => {
          await changeLanguage(language.code)
        })

        expect(screen.getByText(language.title)).toBeInTheDocument()
        expect(
          screen.getByRole('button', { name: language.addUser })
        ).toBeInTheDocument()
      }
    } finally {
      await act(async () => {
        await changeLanguage(DEFAULT_LANGUAGE_CODE)
      })
    }
  })
  it('loads the user list and displays only safe user fields', async () => {
    renderUsers()

    await waitForLoadedUsers()

    expect(screen.getByText('Alice Admin')).toBeInTheDocument()
    expect(screen.getByText('Morgan Manager')).toBeInTheDocument()
    expect(screen.getByText('Kai Keeper')).toBeInTheDocument()
    expect(screen.getByText('Vera Viewer')).toBeInTheDocument()
    expect(screen.getByText('manager@example.com')).toBeInTheDocument()
    expect(screen.getByText('1/15/2026')).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: /^username$/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: /^role$/i })
    ).toBeInTheDocument()

    const adminRow = getUserRow('admin@example.com')
    expect(within(adminRow).getByText('Administrator')).toBeInTheDocument()
    expect(within(adminRow).getByText('Enabled')).toBeInTheDocument()

    const keeperRow = getUserRow('keeper@example.com')
    expect(within(keeperRow).getByText('Stock Keeper')).toBeInTheDocument()
    expect(within(keeperRow).getByText('Disabled')).toBeInTheDocument()

    expect(getAllUsers).toHaveBeenCalledTimes(1)
  })

  it('shows the loading state while the list is pending', () => {
    getAllUsers.mockReturnValue(new Promise(() => {}))

    renderUsers()

    expect(screen.getByRole('status')).toHaveTextContent(/loading users/i)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows the empty state when no users are returned', async () => {
    getAllUsers.mockResolvedValue([])

    renderUsers()

    expect(await screen.findByText('No users found.')).toBeInTheDocument()
    expect(screen.queryByText(/loading users/i)).not.toBeInTheDocument()
  })

  it('shows a load error and retries without leaving the page', async () => {
    const user = userEvent.setup()

    getAllUsers
      .mockRejectedValueOnce({
        response: {
          status: 500,
          data: { message: 'Unable to load users right now' },
        },
      })
      .mockResolvedValueOnce(makeUsers())

    renderUsers()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to load users right now'
    )

    await user.click(screen.getByRole('button', { name: /try again/i }))

    expect(await screen.findByText('admin@example.com')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(getAllUsers).toHaveBeenCalledTimes(2)
  })

  it('creates a user with exactly the approved fields and refreshes the list', async () => {
    const user = userEvent.setup()
    const createdUser = {
      id: 5,
      username: 'newuser',
      email: 'newuser@example.com',
      fullName: 'New User',
      role: 'MANAGER',
      enabled: false,
      createdAt: '2026-05-01T11:00:00',
    }

    getAllUsers
      .mockResolvedValueOnce(makeUsers())
      .mockResolvedValueOnce([...makeUsers(), createdUser])
    createUser.mockResolvedValue(createdUser)

    renderUsers()
    await waitForLoadedUsers()

    const dialog = await openCreateForm(user)
    await fillCreateForm(user, {
      role: 'MANAGER',
      enabled: false,
    })

    await user.click(
      within(dialog).getByRole('button', { name: /^create user$/i })
    )

    await waitFor(() => {
      expect(createUser).toHaveBeenCalledTimes(1)
    })

    const payload = createUser.mock.calls[0][0]

    expect(payload).toEqual({
      username: 'newuser',
      email: 'newuser@example.com',
      password: 'Password123',
      fullName: 'New User',
      role: 'MANAGER',
      enabled: false,
    })
    expect(Object.keys(payload).sort()).toEqual([
      'email',
      'enabled',
      'fullName',
      'password',
      'role',
      'username',
    ])

    expect(
      await screen.findByText(/user created successfully/i)
    ).toBeInTheDocument()
    expect(await screen.findByText('newuser@example.com')).toBeInTheDocument()
    expect(getAllUsers).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it.each(['ADMIN', 'MANAGER', 'STOCK_KEEPER', 'VIEWER'])(
    'allows ADMIN to assign the %s role',
    async (role) => {
      const user = userEvent.setup()
      const username = `new-${role.toLowerCase()}`
      const createdUser = {
        id: 9,
        username,
        email: `${username}@example.com`,
        fullName: `${role} User`,
        role,
        enabled: true,
        createdAt: '2026-05-02T09:00:00',
      }

      getAllUsers
        .mockResolvedValueOnce(makeUsers())
        .mockResolvedValueOnce([...makeUsers(), createdUser])
      createUser.mockResolvedValue(createdUser)

      renderUsers()
      await waitForLoadedUsers()

      const dialog = await openCreateForm(user)
      await fillCreateForm(user, {
        username,
        email: `${username}@example.com`,
        fullName: `${role} User`,
        role,
      })

      await user.click(
        within(dialog).getByRole('button', { name: /^create user$/i })
      )

      await waitFor(() => {
        expect(createUser).toHaveBeenCalledTimes(1)
      })
      expect(createUser.mock.calls[0][0].role).toBe(role)
      expect(
        await screen.findByText(`${username}@example.com`)
      ).toBeInTheDocument()
    }
  )

  it('validates required fields and UTF-8 password byte length', async () => {
    const user = userEvent.setup()

    renderUsers()
    await waitForLoadedUsers()

    const dialog = await openCreateForm(user)

    await user.click(
      within(dialog).getByRole('button', { name: /^create user$/i })
    )

    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Username is required.'
    )
    expect(createUser).not.toHaveBeenCalled()

    await fillCreateForm(user, {
      password: 'é'.repeat(37),
    })

    await user.click(
      within(dialog).getByRole('button', { name: /^create user$/i })
    )

    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Password must be between 8 and 72 UTF-8 bytes'
    )
    expect(createUser).not.toHaveBeenCalled()
  })

  it('disables submission while creating and prevents duplicate requests', async () => {
    const user = userEvent.setup()
    const deferred = createDeferred()
    const createdUser = {
      id: 6,
      username: 'newuser',
      email: 'newuser@example.com',
      fullName: 'New User',
      role: 'VIEWER',
      enabled: true,
      createdAt: '2026-05-03T10:00:00',
    }

    getAllUsers
      .mockResolvedValueOnce(makeUsers())
      .mockResolvedValueOnce([...makeUsers(), createdUser])
    createUser.mockReturnValue(deferred.promise)

    renderUsers()
    await waitForLoadedUsers()

    const dialog = await openCreateForm(user)
    await fillCreateForm(user)

    const submitButton = within(dialog).getByRole('button', {
      name: /^create user$/i,
    })
    await user.click(submitButton)

    expect(
      within(dialog).getByRole('button', { name: /creating/i })
    ).toBeDisabled()
    expect(createUser).toHaveBeenCalledTimes(1)

    await user.click(
      within(dialog).getByRole('button', { name: /creating/i })
    )
    expect(createUser).toHaveBeenCalledTimes(1)

    await act(async () => {
      deferred.resolve(createdUser)
      await deferred.promise
    })

    await waitFor(() => {
      expect(
        screen.getByText(/user created successfully/i)
      ).toBeInTheDocument()
    })
  })

  it('edits only email, full name, role, and enabled while keeping username immutable', async () => {
    const user = userEvent.setup()
    const users = makeUsers()
    const updatedUser = {
      ...users[1],
      email: 'updated.manager@example.com',
      fullName: 'Updated Manager',
      role: 'STOCK_KEEPER',
      enabled: false,
    }

    getAllUsers
      .mockResolvedValueOnce(users)
      .mockResolvedValueOnce([users[0], updatedUser, users[2], users[3]])
    updateUser.mockResolvedValue(updatedUser)

    renderUsers()
    await waitForLoadedUsers()

    const managerRow = getUserRow('manager@example.com')

    await user.click(
      within(managerRow).getByRole('button', {
        name: /edit user manager/i,
      })
    )

    const dialog = screen.getByRole('dialog', { name: /edit user/i })

    expect(within(dialog).getByText('manager')).toBeInTheDocument()
    expect(
      within(dialog).getByText(/username cannot be changed/i)
    ).toBeInTheDocument()
    expect(
      within(dialog).queryByLabelText(/^username$/i)
    ).not.toBeInTheDocument()
    expect(
      within(dialog).queryByLabelText(/^password$/i)
    ).not.toBeInTheDocument()

    const emailInput = within(dialog).getByLabelText(/^email$/i)
    const fullNameInput = within(dialog).getByLabelText(/^full name$/i)

    await user.clear(emailInput)
    await user.type(emailInput, 'updated.manager@example.com')
    await user.clear(fullNameInput)
    await user.type(fullNameInput, 'Updated Manager')
    await user.selectOptions(
      within(dialog).getByLabelText(/^role$/i),
      'STOCK_KEEPER'
    )
    await user.click(
      within(dialog).getByLabelText(/account enabled/i)
    )

    await user.click(
      within(dialog).getByRole('button', { name: /^save changes$/i })
    )

    await waitFor(() => {
      expect(updateUser).toHaveBeenCalledTimes(1)
    })

    const payload = updateUser.mock.calls[0][1]

    expect(updateUser).toHaveBeenCalledWith(2, {
      email: 'updated.manager@example.com',
      fullName: 'Updated Manager',
      role: 'STOCK_KEEPER',
      enabled: false,
    })
    expect(Object.keys(payload).sort()).toEqual([
      'email',
      'enabled',
      'fullName',
      'role',
    ])

    expect(
      await screen.findByText(/user updated successfully/i)
    ).toBeInTheDocument()
    expect(
      await screen.findByText('updated.manager@example.com')
    ).toBeInTheDocument()
    expect(getAllUsers).toHaveBeenCalledTimes(2)
  })

  it('displays a last-enabled-ADMIN 409 on update without changing the list or reporting success', async () => {
    const user = userEvent.setup()
    const users = makeUsers()

    getAllUsers.mockResolvedValue(users)
    updateUser.mockRejectedValue({
      response: {
        status: 409,
        data: {
          status: 409,
          message: 'At least one enabled ADMIN must remain',
        },
      },
    })

    renderUsers()
    await waitForLoadedUsers()

    const adminRow = getUserRow('admin@example.com')

    await user.click(
      within(adminRow).getByRole('button', {
        name: /edit user admin/i,
      })
    )

    const dialog = screen.getByRole('dialog', { name: /edit user/i })

    await user.selectOptions(
      within(dialog).getByLabelText(/^role$/i),
      'VIEWER'
    )
    await user.click(
      within(dialog).getByLabelText(/account enabled/i)
    )
    await user.click(
      within(dialog).getByRole('button', { name: /^save changes$/i })
    )

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'At least one enabled ADMIN must remain'
    )
    expect(updateUser).toHaveBeenCalledTimes(1)
    expect(getAllUsers).toHaveBeenCalledTimes(1)
    expect(
      screen.queryByText(/user updated successfully/i)
    ).not.toBeInTheDocument()

    const unchangedAdminRow = getUserRow('admin@example.com')
    expect(
      within(unchangedAdminRow).getByText('Administrator')
    ).toBeInTheDocument()
    expect(within(unchangedAdminRow).getByText('Enabled')).toBeInTheDocument()
  })

  it('requires explicit confirmation before deleting and refreshes after success', async () => {
    const user = userEvent.setup()
    const users = makeUsers()

    getAllUsers
      .mockResolvedValueOnce(users)
      .mockResolvedValueOnce(users.filter((item) => item.id !== 4))
    deleteUser.mockResolvedValue(undefined)

    renderUsers()
    await waitForLoadedUsers()

    await user.click(
      within(getUserRow('viewer@example.com')).getByRole('button', {
        name: /delete user viewer/i,
      })
    )

    let dialog = screen.getByRole('alertdialog', {
      name: /delete user/i,
    })

    expect(deleteUser).not.toHaveBeenCalled()

    await user.click(
      within(dialog).getByRole('button', { name: /^cancel$/i })
    )

    expect(
      screen.queryByRole('alertdialog')
    ).not.toBeInTheDocument()
    expect(deleteUser).not.toHaveBeenCalled()

    await user.click(
      within(getUserRow('viewer@example.com')).getByRole('button', {
        name: /delete user viewer/i,
      })
    )

    dialog = screen.getByRole('alertdialog', { name: /delete user/i })

    await user.click(
      within(dialog).getByRole('button', { name: /^delete user$/i })
    )

    await waitFor(() => {
      expect(deleteUser).toHaveBeenCalledWith(4)
    })

    expect(
      await screen.findByText(/deleted successfully/i)
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(
        screen.queryByText('viewer@example.com')
      ).not.toBeInTheDocument()
    })
    expect(getAllUsers).toHaveBeenCalledTimes(2)
  })

  it('displays a last-enabled-ADMIN 409 on delete without removing the user', async () => {
    const user = userEvent.setup()
    const users = makeUsers()

    getAllUsers.mockResolvedValue(users)
    deleteUser.mockRejectedValue({
      response: {
        status: 409,
        data: {
          status: 409,
          message: 'At least one enabled ADMIN must remain',
        },
      },
    })

    renderUsers()
    await waitForLoadedUsers()

    await user.click(
      within(getUserRow('admin@example.com')).getByRole('button', {
        name: /delete user admin/i,
      })
    )

    const dialog = screen.getByRole('alertdialog', {
      name: /delete user/i,
    })

    await user.click(
      within(dialog).getByRole('button', { name: /^delete user$/i })
    )

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'At least one enabled ADMIN must remain'
    )
    expect(deleteUser).toHaveBeenCalledTimes(1)
    expect(getAllUsers).toHaveBeenCalledTimes(1)
    expect(screen.getByText('admin@example.com')).toBeInTheDocument()
    expect(
      screen.queryByText(/deleted successfully/i)
    ).not.toBeInTheDocument()
  })

  it('never renders or logs returned passwords, hashes, or bootstrap keys', async () => {
    const user = userEvent.setup()
    const sensitiveUser = {
      ...makeUsers()[0],
      password: 'ReturnedPassword123',
      passwordHash: '$2a$10$verySecretHashValue',
      bootstrapKey: 'bootstrap-secret-key',
    }
    const consoleSpies = ['log', 'info', 'warn', 'error', 'debug'].map(
      (method) =>
        vi.spyOn(console, method).mockImplementation(() => {})
    )

    getAllUsers.mockResolvedValue([sensitiveUser])

    try {
      renderUsers()
      await waitForLoadedUsers()

      expect(document.body.textContent).not.toContain(
        'ReturnedPassword123'
      )
      expect(document.body.textContent).not.toContain(
        '$2a$10$verySecretHashValue'
      )
      expect(document.body.textContent).not.toContain(
        'bootstrap-secret-key'
      )
      expect(document.body.innerHTML).not.toContain(
        'bootstrap-secret-key'
      )

      const dialog = await openCreateForm(user)
      await fillCreateForm(user, {
        password: 'CreatedSecretPass123',
      })

      await user.click(
        within(dialog).getByRole('button', { name: /^create user$/i })
      )

      await waitFor(() => {
        expect(createUser).toHaveBeenCalledTimes(1)
      })

      const loggedOutput = getLoggedOutput(consoleSpies)

      expect(loggedOutput).not.toContain('ReturnedPassword123')
      expect(loggedOutput).not.toContain('$2a$10$verySecretHashValue')
      expect(loggedOutput).not.toContain('bootstrap-secret-key')
      expect(loggedOutput).not.toContain('CreatedSecretPass123')
      expect(document.body.textContent).not.toContain(
        'CreatedSecretPass123'
      )
    } finally {
      consoleSpies.forEach((spy) => spy.mockRestore())
    }
  })
})

