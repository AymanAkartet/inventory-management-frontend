import { StrictMode } from 'react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from './tokenStorage'
import i18n, { changeLanguage } from '../i18n'
import { AuthProvider } from './AuthProvider'
import { useAuth } from './useAuth'
import { useOptionalRegionalPreferences } from '../regional/RegionalPreferencesContext'

vi.mock('../api/api', () => ({
  getCurrentUser: vi.fn(),
  getPersonalRegionalPreferences: vi.fn(),
  login: vi.fn(),
}))

import {
  getCurrentUser,
  getPersonalRegionalPreferences,
  login as apiLogin,
} from '../api/api'

const emptyRegionalPreferences = {
  language: null,
  timeZone: null,
  dateFormat: null,
  numberFormat: null,
  updatedAt: null,
}

const wrapper = ({ children }) => (
  <AuthProvider>{children}</AuthProvider>
)

const strictWrapper = ({ children }) => (
  <StrictMode>
    <AuthProvider>{children}</AuthProvider>
  </StrictMode>
)

function createDeferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })

  return { promise, resolve, reject }
}

describe('AuthProvider', () => {
  beforeEach(async () => {
    clearAccessToken()
    window.sessionStorage.clear()
    window.localStorage.clear()
    vi.resetAllMocks()
    getPersonalRegionalPreferences.mockResolvedValue(
      emptyRegionalPreferences
    )
    await changeLanguage('en')
  })

  afterEach(() => {
    clearAccessToken()
    window.sessionStorage.clear()
    window.localStorage.clear()
  })

  it('starts unauthenticated without calling /auth/me when no token exists', () => {
    const { result } = renderHook(() => useAuth(), { wrapper })

    expect(result.current.status).toBe('unauthenticated')
    expect(result.current.user).toBeNull()
    expect(result.current.isAuthenticated).toBe(false)
    expect(result.current.hasToken).toBe(false)
    expect(getCurrentUser).not.toHaveBeenCalled()
  })

  it('restores a valid session under StrictMode without duplicate /auth/me calls', async () => {
    setAccessToken('valid-session-token')
    getCurrentUser.mockResolvedValue({
      id: 1,
      username: 'admin',
      role: 'ADMIN',
    })

    const { result } = renderHook(() => useAuth(), {
      wrapper: strictWrapper,
    })

    expect(result.current.status).toBe('initializing')

    await waitFor(() => {
      expect(result.current.status).toBe('authenticated')
    })

    expect(result.current.user).toEqual({
      id: 1,
      username: 'admin',
      role: 'ADMIN',
      effectiveLanguage: 'EN',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })
    expect(result.current.isAuthenticated).toBe(true)
    expect(result.current.hasToken).toBe(true)
    expect(getCurrentUser).toHaveBeenCalledTimes(1)
  })

  it('applies the restored backend effective language without another /auth/me request', async () => {
    setAccessToken('turkish-session-token')
    getCurrentUser.mockResolvedValue({
      id: 5,
      username: 'manager',
      role: 'MANAGER',
      effectiveLanguage: 'TR',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => {
      expect(result.current.status).toBe('authenticated')
    })

    expect(result.current.user).toEqual({
      id: 5,
      username: 'manager',
      role: 'MANAGER',
      effectiveLanguage: 'TR',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })
    expect(getCurrentUser).toHaveBeenCalledTimes(1)

    await waitFor(() => {
      expect(i18n.language).toBe('tr')
    })
    expect(document.documentElement.lang).toBe('tr')
    expect(document.documentElement.dir).toBe('ltr')
  })

  it('clears an invalid or expired token during restoration', async () => {
    setAccessToken('expired-session-token')
    const error = new Error('Unauthorized')
    error.response = {
      status: 401,
      data: { status: 401, message: 'Unauthorized' },
    }
    getCurrentUser.mockRejectedValue(error)

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => {
      expect(result.current.status).toBe('unauthenticated')
    })

    expect(result.current.user).toBeNull()
    expect(result.current.hasToken).toBe(false)
    expect(getAccessToken()).toBeNull()
    expect(
      window.sessionStorage.getItem('inventory.accessToken')
    ).toBeNull()
  })

  it('logs in with exact credentials and clears state on logout', async () => {
    apiLogin.mockResolvedValue({
      accessToken: 'issued-token',
      tokenType: 'Bearer',
      expiresAt: '2026-12-20T12:00:00Z',
      user: {
        id: 2,
        username: 'manager',
        role: 'MANAGER',
      },
    })

    const { result } = renderHook(() => useAuth(), { wrapper })

    expect(result.current.status).toBe('unauthenticated')

    let returnedUser

    await act(async () => {
      returnedUser = await result.current.login(
        ' manager ',
        '  Secret Pass  '
      )
    })

    expect(apiLogin).toHaveBeenCalledWith(
      ' manager ',
      '  Secret Pass  '
    )
    expect(returnedUser).toEqual({
      id: 2,
      username: 'manager',
      role: 'MANAGER',
      effectiveLanguage: 'EN',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })
    expect(result.current.status).toBe('authenticated')
    expect(result.current.user).toEqual({
      id: 2,
      username: 'manager',
      role: 'MANAGER',
      effectiveLanguage: 'EN',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })
    expect(result.current.hasToken).toBe(true)
    expect(getAccessToken()).toBe('issued-token')
    expect(
      window.sessionStorage.getItem('inventory.accessToken')
    ).toBe('issued-token')
    expect(window.localStorage.length).toBe(0)

    act(() => {
      result.current.logout()
    })

    expect(result.current.status).toBe('unauthenticated')
    expect(result.current.user).toBeNull()
    expect(result.current.hasToken).toBe(false)
    expect(getAccessToken()).toBeNull()
    expect(
      window.sessionStorage.getItem('inventory.accessToken')
    ).toBeNull()
  })

  it('applies the effective language on login and resets to English on logout', async () => {
    apiLogin.mockResolvedValue({
      accessToken: 'arabic-token',
      tokenType: 'Bearer',
      expiresAt: '2026-12-20T12:00:00Z',
      user: {
        id: 4,
        username: 'viewer',
        role: 'VIEWER',
        effectiveLanguage: 'AR',
        companyDefaultLanguage: 'FR',
        direction: 'rtl',
      },
    })

    const { result } = renderHook(() => useAuth(), { wrapper })

    let returnedUser

    await act(async () => {
      returnedUser = await result.current.login('viewer', 'Password123')
    })

    expect(returnedUser).toEqual({
      id: 4,
      username: 'viewer',
      role: 'VIEWER',
      effectiveLanguage: 'AR',
      companyDefaultLanguage: 'FR',
      direction: 'rtl',
    })
    expect(i18n.language).toBe('ar')
    expect(document.documentElement.lang).toBe('ar')
    expect(document.documentElement.dir).toBe('rtl')

    act(() => {
      result.current.logout()
    })

    await waitFor(() => {
      expect(i18n.language).toBe('en')
    })
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
  })

  it('becomes unauthenticated when the token is cleared externally', async () => {
    setAccessToken('active-token')
    getCurrentUser.mockResolvedValue({
      id: 3,
      username: 'stockkeeper',
      role: 'STOCK_KEEPER',
    })

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => {
      expect(result.current.status).toBe('authenticated')
    })

    act(() => {
      clearAccessToken()
    })

    expect(result.current.status).toBe('unauthenticated')
    expect(result.current.user).toBeNull()
    expect(result.current.hasToken).toBe(false)
  })

  it('refreshes the user summary and applies a changed effective language', async () => {
    setAccessToken('refresh-session-token')
    getCurrentUser.mockResolvedValueOnce({
      id: 5,
      username: 'manager',
      role: 'MANAGER',
      effectiveLanguage: 'TR',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => {
      expect(result.current.status).toBe('authenticated')
    })
    await waitFor(() => {
      expect(i18n.language).toBe('tr')
    })

    getCurrentUser.mockResolvedValueOnce({
      id: 5,
      username: 'manager',
      role: 'MANAGER',
      effectiveLanguage: 'AR',
      companyDefaultLanguage: 'AR',
      direction: 'rtl',
    })

    let refreshedUser

    await act(async () => {
      refreshedUser = await result.current.refreshUser()
    })

    expect(getCurrentUser).toHaveBeenCalledTimes(2)
    expect(refreshedUser).toEqual({
      id: 5,
      username: 'manager',
      role: 'MANAGER',
      effectiveLanguage: 'AR',
      companyDefaultLanguage: 'AR',
      direction: 'rtl',
    })
    expect(result.current.user).toEqual(refreshedUser)
    expect(getAccessToken()).toBe('refresh-session-token')
    expect(window.localStorage.length).toBe(0)

    await waitFor(() => {
      expect(i18n.language).toBe('ar')
    })
    expect(document.documentElement.lang).toBe('ar')
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('keeps an explicit personal language override when the company default changes', async () => {
    setAccessToken('override-session-token')
    getCurrentUser.mockResolvedValueOnce({
      id: 6,
      username: 'viewer',
      role: 'VIEWER',
      effectiveLanguage: 'TR',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => {
      expect(result.current.status).toBe('authenticated')
    })

    getCurrentUser.mockResolvedValueOnce({
      id: 6,
      username: 'viewer',
      role: 'VIEWER',
      effectiveLanguage: 'TR',
      companyDefaultLanguage: 'AR',
      direction: 'ltr',
    })

    await act(async () => {
      await result.current.refreshUser()
    })

    expect(result.current.user).toEqual({
      id: 6,
      username: 'viewer',
      role: 'VIEWER',
      effectiveLanguage: 'TR',
      companyDefaultLanguage: 'AR',
      direction: 'ltr',
    })
    await waitFor(() => {
      expect(i18n.language).toBe('tr')
    })
    expect(document.documentElement.dir).toBe('ltr')
  })

  it('returns null from refreshUser without a request when no token exists', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper })

    let refreshedUser

    await act(async () => {
      refreshedUser = await result.current.refreshUser()
    })

    expect(refreshedUser).toBeNull()
    expect(getCurrentUser).not.toHaveBeenCalled()
  })

  it('ignores a refresh response when the access token changes', async () => {
    setAccessToken('token-before-refresh')
    getCurrentUser.mockResolvedValueOnce({
      id: 1,
      username: 'admin',
      role: 'ADMIN',
      effectiveLanguage: 'EN',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => {
      expect(result.current.status).toBe('authenticated')
    })

    const deferred = createDeferred()
    getCurrentUser.mockReturnValueOnce(deferred.promise)

    let refreshPromise
    act(() => {
      refreshPromise = result.current.refreshUser()
    })

    let refreshedUser
    await act(async () => {
      setAccessToken('token-after-refresh')
      deferred.resolve({
        id: 1,
        username: 'admin',
        role: 'ADMIN',
        effectiveLanguage: 'AR',
        companyDefaultLanguage: 'AR',
        direction: 'rtl',
      })
      refreshedUser = await refreshPromise
    })

    expect(refreshedUser).toBeNull()
    expect(getAccessToken()).toBe('token-after-refresh')
    expect(result.current.user).toEqual({
      id: 1,
      username: 'admin',
      role: 'ADMIN',
      effectiveLanguage: 'EN',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })
    await waitFor(() => {
      expect(i18n.language).toBe('en')
    })
    expect(document.documentElement.dir).toBe('ltr')
  })

  it('ignores a refresh response and language update after logout', async () => {
    setAccessToken('logout-race-token')
    getCurrentUser.mockResolvedValueOnce({
      id: 5,
      username: 'manager',
      role: 'MANAGER',
      effectiveLanguage: 'TR',
      companyDefaultLanguage: 'TR',
      direction: 'ltr',
    })

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => {
      expect(result.current.status).toBe('authenticated')
    })
    await waitFor(() => {
      expect(i18n.language).toBe('tr')
    })

    const deferred = createDeferred()
    getCurrentUser.mockReturnValueOnce(deferred.promise)

    let refreshPromise
    act(() => {
      refreshPromise = result.current.refreshUser()
    })

    let refreshedUser
    await act(async () => {
      result.current.logout()
      deferred.resolve({
        id: 5,
        username: 'manager',
        role: 'MANAGER',
        effectiveLanguage: 'AR',
        companyDefaultLanguage: 'AR',
        direction: 'rtl',
      })
      refreshedUser = await refreshPromise
    })

    expect(refreshedUser).toBeNull()
    expect(result.current.status).toBe('unauthenticated')
    expect(result.current.user).toBeNull()
    expect(getAccessToken()).toBeNull()
    await waitFor(() => {
      expect(i18n.language).toBe('en')
    })
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
  })

  it('propagates a rejected refresh without overwriting the session', async () => {
    setAccessToken('rejected-refresh-token')
    getCurrentUser.mockResolvedValueOnce({
      id: 2,
      username: 'manager',
      role: 'MANAGER',
      effectiveLanguage: 'EN',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => {
      expect(result.current.status).toBe('authenticated')
    })

    const error = new Error('Network down')
    getCurrentUser.mockRejectedValueOnce(error)

    let caughtError
    await act(async () => {
      try {
        await result.current.refreshUser()
      } catch (caught) {
        caughtError = caught
      }
    })

    expect(caughtError).toBe(error)
    expect(result.current.status).toBe('authenticated')
    expect(result.current.user).toEqual({
      id: 2,
      username: 'manager',
      role: 'MANAGER',
      effectiveLanguage: 'EN',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })
    expect(i18n.language).toBe('en')
  })

  it('keeps the newest refresh result when responses resolve out of order', async () => {
    setAccessToken('concurrent-refresh-token')
    getCurrentUser.mockResolvedValueOnce({
      id: 5,
      username: 'manager',
      role: 'MANAGER',
      effectiveLanguage: 'EN',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => {
      expect(result.current.status).toBe('authenticated')
    })

    const firstDeferred = createDeferred()
    const secondDeferred = createDeferred()
    getCurrentUser
      .mockReturnValueOnce(firstDeferred.promise)
      .mockReturnValueOnce(secondDeferred.promise)

    let firstRefresh
    let secondRefresh
    act(() => {
      firstRefresh = result.current.refreshUser()
      secondRefresh = result.current.refreshUser()
    })

    let secondResult
    await act(async () => {
      secondDeferred.resolve({
        id: 5,
        username: 'manager',
        role: 'MANAGER',
        effectiveLanguage: 'AR',
        companyDefaultLanguage: 'AR',
        direction: 'rtl',
      })
      secondResult = await secondRefresh
    })

    expect(secondResult).toEqual({
      id: 5,
      username: 'manager',
      role: 'MANAGER',
      effectiveLanguage: 'AR',
      companyDefaultLanguage: 'AR',
      direction: 'rtl',
    })
    await waitFor(() => {
      expect(i18n.language).toBe('ar')
    })

    let firstResult
    await act(async () => {
      firstDeferred.resolve({
        id: 5,
        username: 'manager',
        role: 'MANAGER',
        effectiveLanguage: 'TR',
        companyDefaultLanguage: 'TR',
        direction: 'ltr',
      })
      firstResult = await firstRefresh
    })

    expect(firstResult).toBeNull()
    expect(result.current.status).toBe('authenticated')
    expect(result.current.user).toEqual(secondResult)
    await waitFor(() => {
      expect(i18n.language).toBe('ar')
    })
    expect(document.documentElement.lang).toBe('ar')
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('loads personal regional preferences during session restoration', async () => {
    setAccessToken('regional-session-token')
    getCurrentUser.mockResolvedValue({
      id: 7,
      username: 'alice',
      role: 'MANAGER',
      effectiveLanguage: 'EN',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })
    getPersonalRegionalPreferences.mockResolvedValue({
      language: 'FR',
      timeZone: 'Africa/Casablanca',
      dateFormat: 'DMY_SLASH',
      numberFormat: 'DOT_COMMA',
      updatedAt: '2026-12-24T10:00:00',
    })

    const { result } = renderHook(
      () => ({
        auth: useAuth(),
        regional: useOptionalRegionalPreferences(),
      }),
      { wrapper: strictWrapper }
    )

    await waitFor(() => {
      expect(result.current.auth.status).toBe('authenticated')
      expect(result.current.regional.status).toBe('loaded')
    })

    expect(getCurrentUser).toHaveBeenCalledTimes(1)
    expect(getPersonalRegionalPreferences).toHaveBeenCalledTimes(1)

    expect(result.current.regional.rawPreferences).toEqual({
      language: 'FR',
      timeZone: 'Africa/Casablanca',
      dateFormat: 'DMY_SLASH',
      numberFormat: 'DOT_COMMA',
      updatedAt: '2026-12-24T10:00:00',
    })
    expect(result.current.regional.personalPreferences).toEqual(
      result.current.regional.rawPreferences
    )
    expect(result.current.regional.effective).toMatchObject({
      language: 'fr',
      languageCode: 'FR',
      timeZone: 'Africa/Casablanca',
      dateFormat: 'DMY_SLASH',
      numberFormat: 'DOT_COMMA',
      sources: {
        language: 'personal',
        timeZone: 'personal',
        dateFormat: 'personal',
        numberFormat: 'personal',
      },
    })

    await waitFor(() => {
      expect(i18n.language).toBe('fr')
    })
    expect(document.documentElement.lang).toBe('fr')
  })

  it('loads regional preferences on login and clears them on logout', async () => {
    apiLogin.mockResolvedValue({
      accessToken: 'regional-login-token',
      tokenType: 'Bearer',
      expiresAt: '2026-12-20T12:00:00Z',
      user: {
        id: 8,
        username: 'viewer',
        role: 'VIEWER',
      },
    })
    getPersonalRegionalPreferences.mockResolvedValue({
      language: 'TR',
      timeZone: 'Europe/Istanbul',
      dateFormat: 'ISO',
      numberFormat: 'SPACE_COMMA',
      updatedAt: '2026-12-24T10:00:00',
    })

    const { result } = renderHook(
      () => ({
        auth: useAuth(),
        regional: useOptionalRegionalPreferences(),
      }),
      { wrapper }
    )

    await act(async () => {
      await result.current.auth.login('viewer', 'Password123')
    })

    expect(getPersonalRegionalPreferences).toHaveBeenCalledTimes(1)
    expect(result.current.regional.rawPreferences).toMatchObject({
      language: 'TR',
      timeZone: 'Europe/Istanbul',
      dateFormat: 'ISO',
      numberFormat: 'SPACE_COMMA',
    })
    expect(result.current.regional.effective).toMatchObject({
      language: 'tr',
      timeZone: 'Europe/Istanbul',
      dateFormat: 'ISO',
      numberFormat: 'SPACE_COMMA',
    })
    await waitFor(() => {
      expect(i18n.language).toBe('tr')
    })

    act(() => {
      result.current.auth.logout()
    })

    await waitFor(() => {
      expect(i18n.language).toBe('en')
    })
    expect(result.current.regional.status).toBe('idle')
    expect(result.current.regional.rawPreferences).toEqual(
      emptyRegionalPreferences
    )
    expect(result.current.regional.effective).toMatchObject({
      language: 'en',
      dateFormat: null,
      numberFormat: null,
      personal: emptyRegionalPreferences,
      sources: {
        language: 'default',
        timeZone: 'system',
        dateFormat: 'language',
        numberFormat: 'language',
      },
    })
    expect(result.current.regional.effective.timeZone).not.toBe(
      'Europe/Istanbul'
    )
  })

  it('keeps personal overrides separate from company defaults and applies saved preferences immediately', async () => {
    apiLogin.mockResolvedValue({
      accessToken: 'override-apply-token',
      tokenType: 'Bearer',
      expiresAt: '2026-12-20T12:00:00Z',
      user: {
        id: 9,
        username: 'manager',
        role: 'MANAGER',
        effectiveLanguage: 'FR',
        companyDefaultLanguage: 'FR',
        direction: 'ltr',
      },
    })

    const { result } = renderHook(
      () => ({
        auth: useAuth(),
        regional: useOptionalRegionalPreferences(),
      }),
      { wrapper }
    )

    await act(async () => {
      await result.current.auth.login('manager', 'Password123')
    })

    // No personal overrides yet: the effective language comes from the
    // company default, so it is attributed to the company.
    expect(result.current.regional.effective).toMatchObject({
      language: 'fr',
      dateFormat: null,
      numberFormat: null,
      sources: {
        language: 'company',
        dateFormat: 'language',
        numberFormat: 'language',
      },
    })
    expect(result.current.regional.rawPreferences).toEqual(
      emptyRegionalPreferences
    )

    act(() => {
      result.current.regional.applyRegionalPreferences({
        language: 'TR',
        timeZone: 'Europe/Istanbul',
        dateFormat: 'DMY_SLASH',
        numberFormat: 'DOT_COMMA',
        updatedAt: '2026-12-24T10:00:00',
      })
    })

    expect(result.current.regional.effective).toMatchObject({
      language: 'tr',
      timeZone: 'Europe/Istanbul',
      dateFormat: 'DMY_SLASH',
      numberFormat: 'DOT_COMMA',
      sources: {
        language: 'personal',
        timeZone: 'personal',
        dateFormat: 'personal',
        numberFormat: 'personal',
      },
    })
    await waitFor(() => {
      expect(i18n.language).toBe('tr')
    })

    // Clearing personal overrides restores the account default language.
    act(() => {
      result.current.regional.applyRegionalPreferences({
        language: null,
        timeZone: null,
        dateFormat: null,
        numberFormat: null,
      })
    })

    expect(result.current.regional.rawPreferences).toEqual(
      emptyRegionalPreferences
    )
    expect(result.current.regional.effective).toMatchObject({
      language: 'fr',
      dateFormat: null,
      numberFormat: null,
      sources: {
        language: 'company',
        timeZone: 'system',
        dateFormat: 'language',
        numberFormat: 'language',
      },
    })
    await waitFor(() => {
      expect(i18n.language).toBe('fr')
    })
  })

  it('keeps saved timezone when refreshing account defaults and reloads preferences', async () => {
    setAccessToken('regional-refresh-token')
    getCurrentUser.mockResolvedValueOnce({
      id: 10,
      username: 'manager',
      role: 'MANAGER',
      effectiveLanguage: 'TR',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })
    getPersonalRegionalPreferences.mockResolvedValueOnce({
      language: null,
      timeZone: 'Africa/Casablanca',
      dateFormat: 'DMY_SLASH',
      numberFormat: null,
      updatedAt: '2026-12-20T08:00:00',
    })

    const { result } = renderHook(
      () => ({
        auth: useAuth(),
        regional: useOptionalRegionalPreferences(),
      }),
      { wrapper }
    )

    await waitFor(() => {
      expect(result.current.auth.status).toBe('authenticated')
      expect(result.current.regional.status).toBe('loaded')
    })

    expect(result.current.regional.effective).toMatchObject({
      language: 'tr',
      timeZone: 'Africa/Casablanca',
      dateFormat: 'DMY_SLASH',
      sources: {
        language: 'account',
        timeZone: 'personal',
      },
    })

    getCurrentUser.mockResolvedValueOnce({
      id: 10,
      username: 'manager',
      role: 'MANAGER',
      effectiveLanguage: 'AR',
      companyDefaultLanguage: 'AR',
      direction: 'rtl',
    })
    getPersonalRegionalPreferences.mockResolvedValueOnce({
      language: null,
      timeZone: 'Europe/Istanbul',
      dateFormat: 'ISO',
      numberFormat: 'SPACE_COMMA',
      updatedAt: '2026-12-21T08:00:00',
    })

    await act(async () => {
      await result.current.auth.refreshUser()
    })

    expect(getPersonalRegionalPreferences).toHaveBeenCalledTimes(2)
    expect(result.current.regional.rawPreferences).toEqual({
      language: null,
      timeZone: 'Europe/Istanbul',
      dateFormat: 'ISO',
      numberFormat: 'SPACE_COMMA',
      updatedAt: '2026-12-21T08:00:00',
    })
    expect(result.current.regional.effective).toMatchObject({
      language: 'ar',
      timeZone: 'Europe/Istanbul',
      dateFormat: 'ISO',
      numberFormat: 'SPACE_COMMA',
      sources: {
        language: 'company',
        timeZone: 'personal',
      },
    })
    await waitFor(() => {
      expect(i18n.language).toBe('ar')
    })
  })

  it('keeps the session usable when regional preferences fail to load', async () => {
    setAccessToken('regional-error-token')
    getCurrentUser.mockResolvedValue({
      id: 11,
      username: 'admin',
      role: 'ADMIN',
      effectiveLanguage: 'TR',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })
    const error = new Error('Regional preferences unavailable')
    error.response = {
      status: 503,
      data: { status: 503, message: 'Service unavailable' },
    }
    getPersonalRegionalPreferences.mockRejectedValue(error)

    const { result } = renderHook(
      () => ({
        auth: useAuth(),
        regional: useOptionalRegionalPreferences(),
      }),
      { wrapper }
    )

    await waitFor(() => {
      expect(result.current.auth.status).toBe('authenticated')
      expect(result.current.regional.status).toBe('error')
    })

    expect(result.current.regional.error).toBe(error)
    expect(result.current.regional.rawPreferences).toEqual(
      emptyRegionalPreferences
    )
    expect(result.current.regional.effective).toMatchObject({
      language: 'tr',
      dateFormat: null,
      numberFormat: null,
      sources: {
        language: 'account',
        timeZone: 'system',
      },
    })
    expect(getAccessToken()).toBe('regional-error-token')

    await waitFor(() => {
      expect(i18n.language).toBe('tr')
    })
  })

  it('ignores a delayed regional preference response and language update after logout during login', async () => {
    apiLogin.mockResolvedValue({
      accessToken: 'delayed-login-token',
      tokenType: 'Bearer',
      expiresAt: '2026-12-20T12:00:00Z',
      user: {
        id: 12,
        username: 'viewer',
        role: 'VIEWER',
        effectiveLanguage: 'AR',
        companyDefaultLanguage: 'FR',
        direction: 'rtl',
      },
    })
    const preferencesDeferred = createDeferred()
    getPersonalRegionalPreferences.mockReturnValueOnce(
      preferencesDeferred.promise
    )

    const { result } = renderHook(
      () => ({
        auth: useAuth(),
        regional: useOptionalRegionalPreferences(),
      }),
      { wrapper }
    )

    let loginPromise
    act(() => {
      loginPromise = result.current.auth.login('viewer', 'Password123')
    })

    await waitFor(() => {
      expect(getPersonalRegionalPreferences).toHaveBeenCalledTimes(1)
    })
    expect(getAccessToken()).toBe('delayed-login-token')

    act(() => {
      result.current.auth.logout()
    })
    expect(getAccessToken()).toBeNull()

    let returnedUser
    await act(async () => {
      preferencesDeferred.resolve({
        language: 'TR',
        timeZone: 'Europe/Istanbul',
        dateFormat: 'DMY_SLASH',
        numberFormat: 'DOT_COMMA',
        updatedAt: '2026-12-24T10:00:00',
      })
      returnedUser = await loginPromise
    })

    expect(returnedUser).toBeNull()
    expect(result.current.auth.status).toBe('unauthenticated')
    expect(result.current.auth.user).toBeNull()
    expect(getAccessToken()).toBeNull()
    expect(result.current.regional.status).toBe('idle')
    expect(result.current.regional.rawPreferences).toEqual(
      emptyRegionalPreferences
    )
    expect(result.current.regional.effective.timeZone).not.toBe(
      'Europe/Istanbul'
    )
    await waitFor(() => {
      expect(i18n.language).toBe('en')
    })
  })

  it('ignores a stale login when the token is replaced while regional preferences load', async () => {
    apiLogin.mockResolvedValue({
      accessToken: 'login-token',
      tokenType: 'Bearer',
      expiresAt: '2026-12-20T12:00:00Z',
      user: {
        id: 13,
        username: 'manager',
        role: 'MANAGER',
        effectiveLanguage: 'TR',
        companyDefaultLanguage: 'EN',
        direction: 'ltr',
      },
    })
    const preferencesDeferred = createDeferred()
    getPersonalRegionalPreferences.mockReturnValueOnce(
      preferencesDeferred.promise
    )

    const { result } = renderHook(
      () => ({
        auth: useAuth(),
        regional: useOptionalRegionalPreferences(),
      }),
      { wrapper }
    )

    let loginPromise
    act(() => {
      loginPromise = result.current.auth.login('manager', 'Password123')
    })

    await waitFor(() => {
      expect(getPersonalRegionalPreferences).toHaveBeenCalledTimes(1)
    })
    expect(getAccessToken()).toBe('login-token')

    act(() => {
      setAccessToken('replacement-session-token')
    })
    expect(getAccessToken()).toBe('replacement-session-token')

    let returnedUser
    await act(async () => {
      preferencesDeferred.resolve({
        language: 'AR',
        timeZone: 'Africa/Casablanca',
        dateFormat: 'ISO',
        numberFormat: 'COMMA_DOT',
        updatedAt: '2026-12-24T10:00:00',
      })
      returnedUser = await loginPromise
    })

    expect(returnedUser).toBeNull()
    expect(getAccessToken()).toBe('replacement-session-token')
    expect(result.current.auth.status).toBe('unauthenticated')
    expect(result.current.auth.user).toBeNull()
    expect(result.current.regional.status).toBe('idle')
    expect(result.current.regional.rawPreferences).toEqual(
      emptyRegionalPreferences
    )
    await waitFor(() => {
      expect(i18n.language).toBe('en')
    })
  })

  it('keeps the newest login when an older login resolves later', async () => {
    const olderLoginDeferred = createDeferred()
    apiLogin
      .mockReturnValueOnce(olderLoginDeferred.promise)
      .mockResolvedValueOnce({
        accessToken: 'newer-token',
        tokenType: 'Bearer',
        expiresAt: '2026-12-20T12:00:00Z',
        user: {
          id: 14,
          username: 'newer',
          role: 'MANAGER',
          effectiveLanguage: 'TR',
          companyDefaultLanguage: 'EN',
          direction: 'ltr',
        },
      })
    getPersonalRegionalPreferences.mockResolvedValueOnce({
      language: null,
      timeZone: 'Europe/Istanbul',
      dateFormat: null,
      numberFormat: null,
      updatedAt: null,
    })

    const { result } = renderHook(
      () => ({
        auth: useAuth(),
        regional: useOptionalRegionalPreferences(),
      }),
      { wrapper }
    )

    let olderLoginPromise
    let newerLoginPromise
    act(() => {
      olderLoginPromise = result.current.auth.login(
        'older',
        'Password123'
      )
      newerLoginPromise = result.current.auth.login(
        'newer',
        'Password123'
      )
    })

    let newerUser
    await act(async () => {
      newerUser = await newerLoginPromise
    })

    expect(newerUser.username).toBe('newer')
    expect(getAccessToken()).toBe('newer-token')
    await waitFor(() => {
      expect(i18n.language).toBe('tr')
    })
    expect(result.current.regional.rawPreferences.timeZone).toBe(
      'Europe/Istanbul'
    )

    let olderUser
    await act(async () => {
      olderLoginDeferred.resolve({
        accessToken: 'older-token',
        tokenType: 'Bearer',
        expiresAt: '2026-12-20T12:00:00Z',
        user: {
          id: 15,
          username: 'older',
          role: 'VIEWER',
          effectiveLanguage: 'AR',
          companyDefaultLanguage: 'AR',
          direction: 'rtl',
        },
      })
      olderUser = await olderLoginPromise
    })

    expect(olderUser).toBeNull()
    expect(getAccessToken()).toBe('newer-token')
    expect(result.current.auth.status).toBe('authenticated')
    expect(result.current.auth.user.username).toBe('newer')
    expect(result.current.regional.rawPreferences.timeZone).toBe(
      'Europe/Istanbul'
    )
    expect(getPersonalRegionalPreferences).toHaveBeenCalledTimes(1)
    expect(i18n.language).toBe('tr')
  })
})
