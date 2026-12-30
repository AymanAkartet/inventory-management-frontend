import {
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import i18n, { changeLanguage } from '../i18n'
import { AuthProvider } from '../auth/AuthProvider'
import {
  clearAccessToken,
  setAccessToken,
} from '../auth/tokenStorage'
import Settings from '../pages/Settings'
import { useOptionalRegionalPreferences } from './RegionalPreferencesContext'

vi.mock('../api/api', () => ({
  getCurrentUser: vi.fn(),
  getPersonalRegionalPreferences: vi.fn(),
  login: vi.fn(),
  getPersonalSettings: vi.fn(),
  updatePersonalProfile: vi.fn(),
  changePassword: vi.fn(),
  updatePersonalRegionalPreferences: vi.fn(),
  getCompanyLanguage: vi.fn(),
  updateCompanyLanguage: vi.fn(),
}))

import {
  changePassword,
  getCompanyLanguage,
  getCurrentUser,
  getPersonalRegionalPreferences,
  getPersonalSettings,
  updateCompanyLanguage,
  updatePersonalProfile,
  updatePersonalRegionalPreferences,
} from '../api/api'

const initialPreferences = {
  language: 'EN',
  timeZone: 'Africa/Casablanca',
  dateFormat: 'DMY_SLASH',
  numberFormat: 'COMMA_DOT',
  updatedAt: '2026-12-20T08:00:00',
}

const savedPreferences = {
  language: 'FR',
  timeZone: 'Europe/Istanbul',
  dateFormat: 'ISO',
  numberFormat: 'SPACE_COMMA',
  updatedAt: '2026-12-24T10:00:00',
}

const profile = {
  id: 1,
  username: 'alice',
  email: 'alice@example.com',
  fullName: 'Alice Admin',
  role: 'ADMIN',
  enabled: true,
  createdAt: '2026-01-15T10:30:00',
}

const companyEnglish = {
  language: 'EN',
  direction: 'ltr',
}

function createDeferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })

  return { promise, resolve, reject }
}

function RegionalProbe() {
  const regional = useOptionalRegionalPreferences()
  const effective = regional.effective

  return (
    <output data-testid="regional-probe">
      {JSON.stringify({
        status: regional.status,
        language: effective.language,
        timeZone: effective.timeZone,
        dateFormat: effective.dateFormat,
        numberFormat: effective.numberFormat,
        rawLanguage: regional.rawPreferences.language,
        rawTimeZone: regional.rawPreferences.timeZone,
      })}
    </output>
  )
}

function renderSettingsWithinAuth() {
  return render(
    <AuthProvider>
      <Settings />
      <RegionalProbe />
    </AuthProvider>
  )
}

describe('Settings regional preferences with AuthProvider', () => {
  beforeEach(async () => {
    clearAccessToken()
    window.sessionStorage.clear()
    window.localStorage.clear()
    vi.resetAllMocks()
    await changeLanguage('en')

    setAccessToken('settings-session-token')

    getCurrentUser.mockResolvedValueOnce({
      id: 1,
      username: 'alice',
      role: 'ADMIN',
      effectiveLanguage: 'EN',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })
    getCurrentUser.mockResolvedValue({
      id: 1,
      username: 'alice',
      role: 'ADMIN',
      effectiveLanguage: 'FR',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })

    getPersonalRegionalPreferences.mockResolvedValueOnce(initialPreferences)

    getPersonalSettings.mockResolvedValue(profile)
    updatePersonalProfile.mockResolvedValue(profile)
    changePassword.mockResolvedValue(undefined)
    updatePersonalRegionalPreferences.mockResolvedValue(savedPreferences)
    getCompanyLanguage.mockResolvedValue(companyEnglish)
    updateCompanyLanguage.mockResolvedValue(companyEnglish)
  })

  afterEach(async () => {
    clearAccessToken()
    window.sessionStorage.clear()
    window.localStorage.clear()
    await changeLanguage('en')
  })

  it('reuses context preferences, avoids a duplicate load, and applies saved values app-wide immediately', async () => {
    const user = userEvent.setup()
    const refreshDeferred = createDeferred()
    getPersonalRegionalPreferences.mockReturnValueOnce(
      refreshDeferred.promise
    )

    renderSettingsWithinAuth()

    const timeZoneInput = await waitFor(() => {
      const element = document.querySelector('#settings-time-zone')
      expect(element).not.toBeNull()
      return element
    })

    await waitFor(() => {
      expect(timeZoneInput).toHaveValue('Africa/Casablanca')
    })

    // AuthProvider loaded preferences once; Settings reused the context state.
    expect(getPersonalRegionalPreferences).toHaveBeenCalledTimes(1)
    expect(
      document.querySelector('[data-testid="regional-probe"]').textContent
    ).toContain('"timeZone":"Africa/Casablanca"')

    fireEvent.change(timeZoneInput, {
      target: { value: 'Europe/Istanbul' },
    })
    fireEvent.change(document.querySelector('#settings-date-format'), {
      target: { value: 'ISO' },
    })
    fireEvent.change(document.querySelector('#settings-number-format'), {
      target: { value: 'SPACE_COMMA' },
    })
    fireEvent.change(
      document.querySelector('#settings-regional-language'),
      { target: { value: 'FR' } }
    )

    const regionalSection = timeZoneInput.closest('section')

    await user.click(
      within(regionalSection).getByRole('button', { name: /^save$/i })
    )

    await waitFor(() => {
      expect(updatePersonalRegionalPreferences).toHaveBeenCalledWith({
        language: 'FR',
        timeZone: 'Europe/Istanbul',
        dateFormat: 'ISO',
        numberFormat: 'SPACE_COMMA',
      })
    })

    // The context reflects the saved response before the refresh network call finishes.
    await waitFor(() => {
      const probe = document.querySelector(
        '[data-testid="regional-probe"]'
      ).textContent
      expect(probe).toContain('"language":"fr"')
      expect(probe).toContain('"timeZone":"Europe/Istanbul"')
      expect(probe).toContain('"dateFormat":"ISO"')
      expect(probe).toContain('"numberFormat":"SPACE_COMMA"')
      expect(probe).toContain('"rawLanguage":"FR"')
    })

    await waitFor(() => {
      expect(i18n.language).toBe('fr')
    })

    refreshDeferred.resolve(savedPreferences)

    await waitFor(() => {
      expect(
        document.querySelector('[data-testid="regional-probe"]').textContent
      ).toContain('"status":"loaded"')
      expect(
        within(regionalSection).getByRole('button')
      ).toBeEnabled()
    })

    // One additional refresh happens via refreshUser after saving; no duplicate
    // preview fetch was triggered by Settings itself.
    expect(getPersonalRegionalPreferences).toHaveBeenCalledTimes(2)
    expect(getPersonalRegionalPreferences).toHaveBeenLastCalledWith()
    expect(timeZoneInput).toHaveValue('Europe/Istanbul')
    expect(document.querySelector('#settings-date-format')).toHaveValue(
      'ISO'
    )
    expect(document.querySelector('#settings-number-format')).toHaveValue(
      'SPACE_COMMA'
    )
    expect(
      document.querySelector('#settings-regional-language')
    ).toHaveValue('FR')
  })
})
