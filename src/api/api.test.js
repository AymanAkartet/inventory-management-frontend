import axios from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
  subscribeToAuthChanges,
} from '../auth/tokenStorage'
import api, {
  changePassword,
  createCategory,
  createUser,
  deleteUser,
  exportFinancialReportPdf,
  exportInventoryValuationPdf,
  getAllUsers,
  getCompanyLanguage,
  getCurrentUser,
  getDashboard,
  getPersonalRegionalPreferences,
  getPersonalSettings,
  login,
  register,
  updateCompanyLanguage,
  updatePersonalProfile,
  updatePersonalRegionalPreferences,
  updateUser,
} from './api'

const originalAdapter = api.defaults.adapter

function getHeader(config, name) {
  const headers = config?.headers

  if (!headers) {
    return undefined
  }

  if (typeof headers.get === 'function') {
    return headers.get(name)
  }

  return headers[name]
}

function rejectWithStatus(config, status, data) {
  const response = {
    data,
    status,
    statusText: String(status),
    headers: {},
    config,
  }
  const error = new axios.AxiosError(
    'Request failed',
    'ERR_BAD_RESPONSE',
    config,
    null,
    response
  )

  return Promise.reject(error)
}

describe('api authentication integration', () => {
  let adapter

  beforeEach(() => {
    clearAccessToken()
    window.sessionStorage.clear()
    window.localStorage.clear()

    adapter = vi.fn(async (config) => ({
      data: { ok: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }))

    api.defaults.adapter = adapter
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
    clearAccessToken()
    window.sessionStorage.clear()
    window.localStorage.clear()
    vi.restoreAllMocks()
  })

  it('does not attach a stale token to login requests', async () => {
    setAccessToken('stale-token')

    await login('alice', '  Secret Pass  ')

    const config = adapter.mock.calls[0][0]

    expect(config.url).toBe('/auth/login')
    expect(getHeader(config, 'Authorization')).toBeFalsy()
    expect(JSON.parse(config.data)).toEqual({
      identifier: 'alice',
      password: '  Secret Pass  ',
    })
  })

  it('does not attach a stale token and sends only allowed registration fields', async () => {
    setAccessToken('stale-token')

    await register({
      username: 'newuser',
      email: 'newuser@example.com',
      password: 'Password123',
      fullName: 'New User',
      role: 'ADMIN',
      enabled: true,
      bootstrapKey: 'forbidden',
    })

    const config = adapter.mock.calls[0][0]

    expect(config.url).toBe('/auth/register')
    expect(getHeader(config, 'Authorization')).toBeFalsy()
    expect(JSON.parse(config.data)).toEqual({
      username: 'newuser',
      email: 'newuser@example.com',
      password: 'Password123',
      fullName: 'New User',
    })
  })

  it('attaches the Bearer token to protected JSON GET and POST requests', async () => {
    setAccessToken('valid-token')

    await getCurrentUser()
    await createCategory({ name: 'Tools', description: 'Hand tools' })

    expect(adapter).toHaveBeenCalledTimes(2)

    const getConfig = adapter.mock.calls[0][0]
    const postConfig = adapter.mock.calls[1][0]

    expect(getConfig.url).toBe('/auth/me')
    expect(getHeader(getConfig, 'Authorization')).toBe(
      'Bearer valid-token'
    )
    expect(postConfig.url).toBe('/categories')
    expect(getHeader(postConfig, 'Authorization')).toBe(
      'Bearer valid-token'
    )
  })

  it('sends approved user management payloads through the existing helpers', async () => {
    setAccessToken('admin-users-token')

    await createUser({
      username: 'newuser',
      email: 'newuser@example.com',
      password: 'Password123',
      fullName: 'New User',
      role: 'VIEWER',
      enabled: true,
    })
    await updateUser(7, {
      email: 'updated@example.com',
      fullName: 'Updated User',
      role: 'MANAGER',
      enabled: false,
    })
    await deleteUser(7)

    expect(adapter).toHaveBeenCalledTimes(3)

    const createConfig = adapter.mock.calls[0][0]
    const updateConfig = adapter.mock.calls[1][0]
    const deleteConfig = adapter.mock.calls[2][0]

    expect(createConfig.method).toBe('post')
    expect(createConfig.url).toBe('/users')
    expect(JSON.parse(createConfig.data)).toEqual({
      username: 'newuser',
      email: 'newuser@example.com',
      password: 'Password123',
      fullName: 'New User',
      role: 'VIEWER',
      enabled: true,
    })
    expect(getHeader(createConfig, 'Authorization')).toBe(
      'Bearer admin-users-token'
    )

    expect(updateConfig.method).toBe('put')
    expect(updateConfig.url).toBe('/users/7')
    expect(JSON.parse(updateConfig.data)).toEqual({
      email: 'updated@example.com',
      fullName: 'Updated User',
      role: 'MANAGER',
      enabled: false,
    })
    expect(getHeader(updateConfig, 'Authorization')).toBe(
      'Bearer admin-users-token'
    )

    expect(deleteConfig.method).toBe('delete')
    expect(deleteConfig.url).toBe('/users/7')
    expect(getHeader(deleteConfig, 'Authorization')).toBe(
      'Bearer admin-users-token'
    )
  })

  it('attaches the Bearer token to PDF blob export requests', async () => {
    setAccessToken('blob-token')
    const blob = new Blob(['pdf-content'], {
      type: 'application/pdf',
    })

    adapter.mockImplementationOnce(async (config) => ({
      data: blob,
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }))

    const result = await exportFinancialReportPdf(
      '2026-01-01T00:00:00',
      '2026-02-01T00:00:00'
    )

    const config = adapter.mock.calls[0][0]

    expect(result).toBe(blob)
    expect(config.url).toBe('/reports/financial/pdf')
    expect(config.responseType).toBe('blob')
    expect(config.params).toEqual({
      startDate: '2026-01-01T00:00:00',
      endDate: '2026-02-01T00:00:00',
    })
    expect(getHeader(config, 'Authorization')).toBe(
      'Bearer blob-token'
    )
  })

  it('sends calendar and timezone export metadata while preserving query bounds', async () => {
    setAccessToken('blob-token')
    const blob = new Blob(['pdf-content'], {
      type: 'application/pdf',
    })

    adapter.mockImplementation(async (config) => ({
      data: blob,
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }))

    await exportFinancialReportPdf(
      '2026-06-30T23:00:00Z',
      '2026-07-31T23:00:00Z',
      {
        calendarStartDate: '2026-07-01',
        calendarEndDate: '2026-07-31',
        timeZone: 'Africa/Casablanca',
      }
    )
    await exportInventoryValuationPdf({
      calendarDate: '2026-07-01',
      timeZone: 'Africa/Casablanca',
    })

    expect(adapter.mock.calls[0][0].params).toEqual({
      startDate: '2026-06-30T23:00:00Z',
      endDate: '2026-07-31T23:00:00Z',
      calendarStartDate: '2026-07-01',
      calendarEndDate: '2026-07-31',
      timeZone: 'Africa/Casablanca',
    })
    expect(adapter.mock.calls[0][0].url).toBe('/reports/financial/pdf')
    expect(adapter.mock.calls[1][0].params).toEqual({
      calendarDate: '2026-07-01',
      timeZone: 'Africa/Casablanca',
    })
    expect(adapter.mock.calls[1][0].url).toBe(
      '/reports/inventory-valuation/pdf'
    )
  })

  it('clears the session on a protected 401 response', async () => {
    setAccessToken('session-token')
    const listener = vi.fn()
    const unsubscribe = subscribeToAuthChanges(listener)

    adapter.mockImplementationOnce((config) =>
      rejectWithStatus(config, 401, {
        status: 401,
        message: 'Unauthorized',
      })
    )

    await expect(getDashboard()).rejects.toBeTruthy()

    expect(getAccessToken()).toBeNull()
    expect(
      window.sessionStorage.getItem('inventory.accessToken')
    ).toBeNull()
    expect(listener).toHaveBeenCalledWith(false)

    unsubscribe()
  })

  it('clears the session on a 401 from the users endpoint', async () => {
    setAccessToken('users-session-token')
    const listener = vi.fn()
    const unsubscribe = subscribeToAuthChanges(listener)

    adapter.mockImplementationOnce((config) =>
      rejectWithStatus(config, 401, {
        status: 401,
        message: 'Unauthorized',
      })
    )

    await expect(getAllUsers()).rejects.toBeTruthy()

    expect(getAccessToken()).toBeNull()
    expect(
      window.sessionStorage.getItem('inventory.accessToken')
    ).toBeNull()
    expect(listener).toHaveBeenCalledWith(false)

    unsubscribe()
  })

  it('clears the session for a blob 401 response based on status', async () => {
    setAccessToken('blob-session-token')

    adapter.mockImplementationOnce((config) =>
      rejectWithStatus(
        config,
        401,
        new Blob(['{"status":401,"message":"Unauthorized"}'], {
          type: 'application/json',
        })
      )
    )

    await expect(exportInventoryValuationPdf()).rejects.toBeTruthy()

    expect(getAccessToken()).toBeNull()
    expect(
      window.sessionStorage.getItem('inventory.accessToken')
    ).toBeNull()
  })

  it('does not clear an unrelated session on login or registration 401', async () => {
    setAccessToken('existing-session')

    adapter.mockImplementation((config) =>
      rejectWithStatus(config, 401, {
        status: 401,
        message: 'Unauthorized',
      })
    )

    await expect(login('alice', 'wrong-password')).rejects.toBeTruthy()
    expect(getAccessToken()).toBe('existing-session')
    expect(
      window.sessionStorage.getItem('inventory.accessToken')
    ).toBe('existing-session')

    await expect(
      register({
        username: 'newuser',
        email: 'newuser@example.com',
        password: 'Password123',
        fullName: 'New User',
      })
    ).rejects.toBeTruthy()
    expect(getAccessToken()).toBe('existing-session')
    expect(
      window.sessionStorage.getItem('inventory.accessToken')
    ).toBe('existing-session')
  })

  it('preserves the session on a 403 response', async () => {
    setAccessToken('forbidden-session')
    const listener = vi.fn()
    const unsubscribe = subscribeToAuthChanges(listener)

    adapter.mockImplementationOnce((config) =>
      rejectWithStatus(config, 403, {
        status: 403,
        message: 'Forbidden',
      })
    )

    await expect(getDashboard()).rejects.toBeTruthy()

    expect(getAccessToken()).toBe('forbidden-session')
    expect(
      window.sessionStorage.getItem('inventory.accessToken')
    ).toBe('forbidden-session')
    expect(listener).not.toHaveBeenCalledWith(false)

    unsubscribe()
  })

  it('preserves the session on a 403 from the users endpoint', async () => {
    setAccessToken('users-forbidden-session')
    const listener = vi.fn()
    const unsubscribe = subscribeToAuthChanges(listener)

    adapter.mockImplementationOnce((config) =>
      rejectWithStatus(config, 403, {
        status: 403,
        message: 'Forbidden',
      })
    )

    await expect(getAllUsers()).rejects.toBeTruthy()

    expect(getAccessToken()).toBe('users-forbidden-session')
    expect(
      window.sessionStorage.getItem('inventory.accessToken')
    ).toBe('users-forbidden-session')
    expect(listener).not.toHaveBeenCalledWith(false)

    unsubscribe()
  })

  it('removes the Authorization value from rejected Axios errors', async () => {
    setAccessToken('never-expose-this-token')

    adapter.mockImplementationOnce((config) =>
      rejectWithStatus(config, 403, {
        status: 403,
        message: 'Forbidden',
      })
    )

    let caughtError

    try {
      await getDashboard()
    } catch (error) {
      caughtError = error
    }

    expect(caughtError).toBeDefined()
    expect(
      getHeader(caughtError.config, 'Authorization')
    ).toBeFalsy()
    expect(
      JSON.stringify(caughtError.config.headers)
    ).not.toContain('never-expose-this-token')
    expect(
      getHeader(caughtError.response?.config, 'Authorization')
    ).toBeFalsy()
  })

  it('uses the shared authenticated client for all Settings endpoints', async () => {
    setAccessToken('settings-token')

    const profile = {
      id: 1,
      username: 'alice',
      email: 'alice@example.com',
      fullName: 'Alice Admin',
      role: 'ADMIN',
      enabled: true,
      createdAt: '2026-01-15T10:30:00',
    }
    const regional = {
      language: 'AR',
      timeZone: 'Africa/Casablanca',
      dateFormat: 'ISO',
      numberFormat: 'COMMA_DOT',
      updatedAt: '2026-12-24T10:00:00',
    }
    const company = { language: 'AR', direction: 'rtl' }

    adapter.mockImplementation(async (config) => ({
      data:
        config.url === '/settings/personal'
          ? profile
          : config.url === '/settings/personal/profile'
            ? { ...profile, fullName: 'Alice Updated' }
            : config.url === '/settings/personal/regional'
              ? regional
              : config.url === '/settings/company/language'
                ? company
                : { ok: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }))

    expect(await getPersonalSettings()).toEqual(profile)
    expect(
      await updatePersonalProfile({
        fullName: ' Alice Updated ',
        email: 'Alice.New@Example.com',
      })
    ).toEqual({ ...profile, fullName: 'Alice Updated' })

    await changePassword({
      currentPassword: 'CurrentPass1',
      newPassword: 'NewPass123',
    })

    expect(await getPersonalRegionalPreferences()).toEqual(regional)

    await updatePersonalRegionalPreferences({
      language: 'AR',
      timeZone: 'Africa/Casablanca',
      dateFormat: 'ISO',
      numberFormat: 'COMMA_DOT',
    })

    expect(await getCompanyLanguage()).toEqual(company)
    expect(await updateCompanyLanguage('AR')).toEqual(company)

    const calls = adapter.mock.calls.map(([config]) => config)

    expect(
      calls.map((config) => [
        String(config.method).toLowerCase(),
        config.url,
      ])
    ).toEqual([
      ['get', '/settings/personal'],
      ['put', '/settings/personal/profile'],
      ['put', '/settings/personal/password'],
      ['get', '/settings/personal/regional'],
      ['put', '/settings/personal/regional'],
      ['get', '/settings/company/language'],
      ['put', '/settings/company/language'],
    ])

    calls.forEach((config) => {
      expect(getHeader(config, 'Authorization')).toBe(
        'Bearer settings-token'
      )
    })

    expect(JSON.parse(calls[1].data)).toEqual({
      fullName: ' Alice Updated ',
      email: 'Alice.New@Example.com',
    })
    expect(JSON.parse(calls[2].data)).toEqual({
      currentPassword: 'CurrentPass1',
      newPassword: 'NewPass123',
    })
    expect(JSON.parse(calls[4].data)).toEqual({
      language: 'AR',
      timeZone: 'Africa/Casablanca',
      dateFormat: 'ISO',
      numberFormat: 'COMMA_DOT',
    })
    expect(JSON.parse(calls[6].data)).toEqual({ language: 'AR' })
  })

  it('sends all four regional fields as null when updating without values', async () => {
    await updatePersonalRegionalPreferences()

    const config = adapter.mock.calls[0][0]

    expect(config.url).toBe('/settings/personal/regional')
    expect(JSON.parse(config.data)).toEqual({
      language: null,
      timeZone: null,
      dateFormat: null,
      numberFormat: null,
    })
  })
})
