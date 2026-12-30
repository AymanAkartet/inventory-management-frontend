import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import i18n, { changeLanguage } from '../i18n'
import ar from '../i18n/locales/ar.json'
import Settings from './Settings'

vi.mock('../auth/useAuth', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../api/api', () => ({
  getPersonalSettings: vi.fn(),
  updatePersonalProfile: vi.fn(),
  changePassword: vi.fn(),
  getPersonalRegionalPreferences: vi.fn(),
  updatePersonalRegionalPreferences: vi.fn(),
  getCompanyLanguage: vi.fn(),
  updateCompanyLanguage: vi.fn(),
}))

import {
  changePassword,
  getCompanyLanguage,
  getPersonalRegionalPreferences,
  getPersonalSettings,
  updateCompanyLanguage,
  updatePersonalProfile,
  updatePersonalRegionalPreferences,
} from '../api/api'
import { useAuth } from '../auth/useAuth'

const defaultProfile = {
  id: 1,
  username: 'alice',
  email: 'alice@example.com',
  fullName: 'Alice Admin',
  role: 'ADMIN',
  enabled: true,
  createdAt: '2026-01-15T10:30:00',
}

const emptyRegional = {
  language: null,
  timeZone: null,
  dateFormat: null,
  numberFormat: null,
  updatedAt: null,
}

const companyEnglish = {
  language: 'EN',
  direction: 'ltr',
}

const pendingPromise = () => new Promise(() => {})

let refreshUser

function setUser(role = 'ADMIN', overrides = {}) {
  useAuth.mockReturnValue({
    user: {
      id: 1,
      username: 'alice',
      role,
      effectiveLanguage: 'EN',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
      ...overrides,
    },
    refreshUser,
  })
}


describe('Settings page', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    refreshUser = vi.fn().mockResolvedValue({
      id: 1,
      username: 'alice',
      role: 'ADMIN',
      effectiveLanguage: 'EN',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })
    setUser('ADMIN')

    await changeLanguage('en')

    getPersonalSettings.mockResolvedValue(defaultProfile)
    updatePersonalProfile.mockImplementation(async ({ fullName, email }) => ({
      ...defaultProfile,
      fullName,
      email,
    }))
    changePassword.mockResolvedValue(undefined)
    getPersonalRegionalPreferences.mockResolvedValue(emptyRegional)
    updatePersonalRegionalPreferences.mockImplementation(
      async (preferences) => ({
        ...preferences,
        updatedAt: '2026-12-24T10:00:00',
      })
    )
    getCompanyLanguage.mockResolvedValue(companyEnglish)
    updateCompanyLanguage.mockImplementation(async (language) => ({
      language,
      direction: language === 'AR' ? 'rtl' : 'ltr',
    }))
  })

  afterEach(async () => {
    await changeLanguage('en')
  })

  it('loads the profile and updates trimmed, normalized profile data', async () => {
    const user = userEvent.setup()

    render(<Settings />)

    const personalSection = await screen.findByRole('region', {
      name: 'Personal Information',
    })
    const fullNameInput = await within(personalSection).findByLabelText(
      'Full name'
    )
    const emailInput = within(personalSection).getByLabelText('Email')

    expect(fullNameInput).toHaveValue('Alice Admin')
    expect(emailInput).toHaveValue('alice@example.com')
    expect(within(personalSection).getByText('alice').tagName).toBe('BDI')
    expect(within(personalSection).getByText('Administrator')).toBeInTheDocument()

    await user.clear(fullNameInput)
    await user.type(fullNameInput, '  Alice Updated  ')
    await user.clear(emailInput)
    await user.type(emailInput, 'Alice.New@Example.com')

    await user.click(
      within(personalSection).getByRole('button', { name: /^save$/i })
    )

    expect(updatePersonalProfile).toHaveBeenCalledWith({
      fullName: 'Alice Updated',
      email: 'alice.new@example.com',
    })
    expect(
      await within(personalSection).findByText(
        'Profile updated successfully.'
      )
    ).toBeInTheDocument()
    expect(fullNameInput).toHaveValue('Alice Updated')
    expect(emailInput).toHaveValue('alice.new@example.com')
    expect(refreshUser).not.toHaveBeenCalled()
  })

  it('shows localized profile validation and API errors without raw backend text', async () => {
    const user = userEvent.setup()

    render(<Settings />)

    const personalSection = await screen.findByRole('region', {
      name: 'Personal Information',
    })
    const fullNameInput = await within(personalSection).findByLabelText(
      'Full name'
    )
    const emailInput = within(personalSection).getByLabelText('Email')

    await user.clear(fullNameInput)
    await user.clear(emailInput)
    await user.type(emailInput, 'not-an-email')
    await user.click(
      within(personalSection).getByRole('button', { name: /^save$/i })
    )

    expect(
      within(personalSection).getByText('Full name is required.')
    ).toBeInTheDocument()
    expect(
      within(personalSection).getByText('Enter a valid email address.')
    ).toBeInTheDocument()
    expect(updatePersonalProfile).not.toHaveBeenCalled()

    await user.type(fullNameInput, 'Alice Updated')
    await user.clear(emailInput)
    await user.type(emailInput, 'taken@example.com')

    const conflictError = new Error('Conflict')
    conflictError.response = {
      status: 409,
      data: { status: 409, message: 'Email already exists' },
    }
    updatePersonalProfile.mockRejectedValueOnce(conflictError)

    await user.click(
      within(personalSection).getByRole('button', { name: /^save$/i })
    )

    expect(
      await within(personalSection).findByText(
        'This email is already in use.'
      )
    ).toBeInTheDocument()
    expect(
      within(personalSection).queryByText('Email already exists')
    ).not.toBeInTheDocument()

    const validationError = new Error('Bad request')
    validationError.response = {
      status: 400,
      data: {
        status: 400,
        message: 'Validation failed',
        errors: { email: 'Email must be valid' },
      },
    }
    updatePersonalProfile.mockRejectedValueOnce(validationError)

    await user.click(
      within(personalSection).getByRole('button', { name: /^save$/i })
    )

    expect(
      await within(personalSection).findByText(
        'Enter a valid email address.'
      )
    ).toBeInTheDocument()
    expect(
      within(personalSection).queryByText('Email must be valid')
    ).not.toBeInTheDocument()
  })

  it('validates password bytes and confirmation, supports visibility toggles, and clears fields after success', async () => {
    const user = userEvent.setup()

    render(<Settings />)

    const passwordSection = await screen.findByRole('region', {
      name: 'Change Password',
    })
    const currentInput = within(passwordSection).getByLabelText(
      'Current password'
    )
    const newInput = within(passwordSection).getByLabelText('New password')
    const confirmInput = within(passwordSection).getByLabelText(
      'Confirm new password'
    )

    await user.type(currentInput, 'CurrentPass1')
    await user.type(newInput, 'Ã©'.repeat(40))
    await user.type(confirmInput, 'Ã©'.repeat(40))
    await user.click(
      within(passwordSection).getByRole('button', {
        name: /^change password$/i,
      })
    )

    expect(
      within(passwordSection).getByText(
        'New password must be between 8 and 72 UTF-8 bytes.'
      )
    ).toBeInTheDocument()
    expect(changePassword).not.toHaveBeenCalled()

    await user.clear(newInput)
    await user.type(newInput, 'NewPass123')
    await user.clear(confirmInput)
    await user.type(confirmInput, 'Different123')
    await user.click(
      within(passwordSection).getByRole('button', {
        name: /^change password$/i,
      })
    )

    expect(
      within(passwordSection).getByText('New passwords do not match.')
    ).toBeInTheDocument()
    expect(changePassword).not.toHaveBeenCalled()

    await user.click(
      within(passwordSection).getByRole('button', {
        name: 'Show new password',
      })
    )
    expect(newInput).toHaveAttribute('type', 'text')
    await user.click(
      within(passwordSection).getByRole('button', {
        name: 'Hide new password',
      })
    )
    expect(newInput).toHaveAttribute('type', 'password')

    await user.clear(confirmInput)
    await user.type(confirmInput, 'NewPass123')
    await user.click(
      within(passwordSection).getByRole('button', {
        name: /^change password$/i,
      })
    )

    expect(changePassword).toHaveBeenCalledWith({
      currentPassword: 'CurrentPass1',
      newPassword: 'NewPass123',
    })
    expect(
      await within(passwordSection).findByText(
        'Password changed successfully.'
      )
    ).toBeInTheDocument()
    expect(currentInput).toHaveValue('')
    expect(newInput).toHaveValue('')
    expect(confirmInput).toHaveValue('')
    expect(refreshUser).not.toHaveBeenCalled()
  })

  it('maps password API errors to localized messages', async () => {
    const user = userEvent.setup()

    render(<Settings />)

    const passwordSection = await screen.findByRole('region', {
      name: 'Change Password',
    })
    await user.type(
      within(passwordSection).getByLabelText('Current password'),
      'CurrentPass1'
    )
    await user.type(
      within(passwordSection).getByLabelText('New password'),
      'NewPass123'
    )
    await user.type(
      within(passwordSection).getByLabelText('Confirm new password'),
      'NewPass123'
    )

    const apiError = new Error('Bad request')
    apiError.response = {
      status: 400,
      data: {
        status: 400,
        message: 'New password must differ from current password',
      },
    }
    changePassword.mockRejectedValueOnce(apiError)

    await user.click(
      within(passwordSection).getByRole('button', {
        name: /^change password$/i,
      })
    )

    expect(
      await within(passwordSection).findByText(
        'New password must differ from current password.'
      )
    ).toBeInTheDocument()
    expect(
      within(passwordSection).queryByText(
        'New password must differ from current password'
      )
    ).not.toBeInTheDocument()
  })

  it('shows the inherited empty state and sends explicit null language when saving regional preferences', async () => {
    const user = userEvent.setup()

    render(<Settings />)

    const regionalSection = await screen.findByRole('region', {
      name: 'Regional Preferences',
    })

    expect(
      await within(regionalSection).findByText(
        'No personal regional preferences are set. Company defaults are used.'
      )
    ).toBeInTheDocument()
    expect(
      within(regionalSection).getByLabelText('Language')
    ).toHaveValue('')
    expect(
      within(regionalSection).getByText(
        /Use company default.*Company default: English/
      )
    ).toBeInTheDocument()

    await user.type(
      within(regionalSection).getByLabelText('Time zone'),
      'Africa/Casablanca'
    )
    await user.selectOptions(
      within(regionalSection).getByLabelText('Date format'),
      'DMY_SLASH'
    )
    await user.click(
      within(regionalSection).getByRole('button', { name: /^save$/i })
    )

    expect(updatePersonalRegionalPreferences).toHaveBeenCalledWith({
      language: null,
      timeZone: 'Africa/Casablanca',
      dateFormat: 'DMY_SLASH',
      numberFormat: null,
    })
    expect(refreshUser).toHaveBeenCalledTimes(1)
    expect(
      await within(regionalSection).findByText(
        'Regional preferences updated successfully.'
      )
    ).toBeInTheDocument()
  })

  it('preserves existing regional values during a complete update and allows clearing preferences', async () => {
    const user = userEvent.setup()

    getPersonalRegionalPreferences.mockResolvedValue({
      language: 'FR',
      timeZone: 'Europe/Paris',
      dateFormat: 'ISO',
      numberFormat: 'COMMA_DOT',
      updatedAt: '2026-12-20T08:00:00',
    })

    render(<Settings />)

    const regionalSection = await screen.findByRole('region', {
      name: 'Regional Preferences',
    })
    const languageSelect = await within(regionalSection).findByLabelText(
      'Language'
    )
    const dateSelect = within(regionalSection).getByLabelText('Date format')

    await waitFor(() => {
      expect(languageSelect).toHaveValue('FR')
    })
    expect(languageSelect).toHaveDisplayValue('Français')
    expect(within(regionalSection).getByLabelText('Time zone')).toHaveValue(
      'Europe/Paris'
    )
    expect(dateSelect).toHaveValue('ISO')
    expect(
      within(regionalSection).getByLabelText('Number format')
    ).toHaveValue('COMMA_DOT')

    await user.selectOptions(dateSelect, 'MDY_SLASH')
    await user.click(
      within(regionalSection).getByRole('button', { name: /^save$/i })
    )

    expect(updatePersonalRegionalPreferences).toHaveBeenCalledWith({
      language: 'FR',
      timeZone: 'Europe/Paris',
      dateFormat: 'MDY_SLASH',
      numberFormat: 'COMMA_DOT',
    })
    expect(
      await within(regionalSection).findByText(
        'Regional preferences updated successfully.'
      )
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(
        within(regionalSection).getByRole('button', { name: /^save$/i })
      ).toBeEnabled()
    })

    await user.selectOptions(languageSelect, '')
    await user.clear(within(regionalSection).getByLabelText('Time zone'))
    await user.selectOptions(
      within(regionalSection).getByLabelText('Number format'),
      ''
    )
    await user.click(
      within(regionalSection).getByRole('button', { name: /^save$/i })
    )

    expect(updatePersonalRegionalPreferences).toHaveBeenLastCalledWith({
      language: null,
      timeZone: null,
      dateFormat: 'MDY_SLASH',
      numberFormat: null,
    })
    expect(refreshUser).toHaveBeenCalledTimes(2)
  })

  it('validates time zones consistently with the backend and maps invalid time zone errors', async () => {
    const user = userEvent.setup()

    render(<Settings />)

    const regionalSection = await screen.findByRole('region', {
      name: 'Regional Preferences',
    })
    const timeZoneInput = await within(regionalSection).findByLabelText(
      'Time zone'
    )
    const saveButton = within(regionalSection).getByRole('button', {
      name: /^save$/i,
    })

    await user.type(timeZoneInput, 'a'.repeat(65))
    await user.click(saveButton)

    expect(
      within(regionalSection).getByText(
        'Time zone must be 64 characters or fewer.'
      )
    ).toBeInTheDocument()
    expect(updatePersonalRegionalPreferences).not.toHaveBeenCalled()

    await user.clear(timeZoneInput)
    await user.type(timeZoneInput, 'Not/AZone')
    await user.click(saveButton)

    expect(
      await within(regionalSection).findByText('Enter a valid time zone.')
    ).toBeInTheDocument()
    expect(updatePersonalRegionalPreferences).not.toHaveBeenCalled()

    // Java accepts these identifiers but browsers reject them; the frontend
    // must reject them before they can be saved.
    for (const invalidTimeZone of ['GMT+3', 'UTC+03:00', 'etc/utc']) {
      await user.clear(timeZoneInput)
      await user.type(timeZoneInput, invalidTimeZone)
      await user.click(saveButton)

      expect(
        within(regionalSection).getByText('Enter a valid time zone.')
      ).toBeInTheDocument()
      expect(updatePersonalRegionalPreferences).not.toHaveBeenCalled()
    }

    // A browser- and backend-supported alias is submitted, and a backend
    // validation error is still mapped to the localized field error.
    await user.clear(timeZoneInput)
    await user.type(timeZoneInput, 'US/Eastern')

    const apiError = new Error('Bad request')
    apiError.response = {
      status: 400,
      data: { status: 400, message: 'Invalid time zone' },
    }
    updatePersonalRegionalPreferences.mockRejectedValueOnce(apiError)

    await user.click(saveButton)

    await waitFor(() => {
      expect(updatePersonalRegionalPreferences).toHaveBeenCalledWith(
        expect.objectContaining({ timeZone: 'US/Eastern' })
      )
    })
    expect(
      await within(regionalSection).findByText('Enter a valid time zone.')
    ).toBeInTheDocument()
    expect(refreshUser).not.toHaveBeenCalled()

    await user.clear(timeZoneInput)
    await user.type(timeZoneInput, '+03:00')
    await waitFor(() => {
      expect(saveButton).toBeEnabled()
    })
    await user.click(saveButton)

    await waitFor(() => {
      expect(updatePersonalRegionalPreferences).toHaveBeenLastCalledWith(
        expect.objectContaining({ timeZone: '+03:00' })
      )
    })
    expect(
      await within(regionalSection).findByText(
        'Regional preferences updated successfully.'
      )
    ).toBeInTheDocument()
  })

  it('shows a localized sync error when the auth refresh fails after saving', async () => {
    const user = userEvent.setup()

    refreshUser.mockRejectedValueOnce(new Error('Network down'))

    render(<Settings />)

    const regionalSection = await screen.findByRole('region', {
      name: 'Regional Preferences',
    })
    await user.selectOptions(
      await within(regionalSection).findByLabelText('Language'),
      'TR'
    )
    await user.click(
      within(regionalSection).getByRole('button', { name: /^save$/i })
    )

    expect(
      await within(regionalSection).findByText(
        'Your settings were saved, but the interface language could not be refreshed. Reload the page to apply the new language.'
      )
    ).toBeInTheDocument()
  })

  it('treats a null refresh result as a language sync failure', async () => {
    const user = userEvent.setup()

    refreshUser.mockResolvedValueOnce(null)

    render(<Settings />)

    const regionalSection = await screen.findByRole('region', {
      name: 'Regional Preferences',
    })
    await user.selectOptions(
      await within(regionalSection).findByLabelText('Language'),
      'TR'
    )
    await user.click(
      within(regionalSection).getByRole('button', { name: /^save$/i })
    )

    expect(updatePersonalRegionalPreferences).toHaveBeenCalledWith({
      language: 'TR',
      timeZone: null,
      dateFormat: null,
      numberFormat: null,
    })
    expect(
      await within(regionalSection).findByText(
        'Your settings were saved, but the interface language could not be refreshed. Reload the page to apply the new language.'
      )
    ).toBeInTheDocument()
  })

  it('treats an unavailable refreshUser as a language sync failure', async () => {
    const user = userEvent.setup()

    useAuth.mockReturnValue({
      user: {
        id: 1,
        username: 'alice',
        role: 'ADMIN',
        effectiveLanguage: 'EN',
        companyDefaultLanguage: 'EN',
        direction: 'ltr',
      },
    })

    render(<Settings />)

    const regionalSection = await screen.findByRole('region', {
      name: 'Regional Preferences',
    })
    await user.selectOptions(
      await within(regionalSection).findByLabelText('Language'),
      'EN'
    )
    await user.click(
      within(regionalSection).getByRole('button', { name: /^save$/i })
    )

    expect(
      await within(regionalSection).findByText(
        'Your settings were saved, but the interface language could not be refreshed. Reload the page to apply the new language.'
      )
    ).toBeInTheDocument()
  })

  it('lets ADMIN update the company default language and refreshes the session', async () => {
    const user = userEvent.setup()

    render(<Settings />)

    const companySection = await screen.findByRole('region', {
      name: 'Company Language',
    })
    const select = await within(companySection).findByLabelText(
      'Company default language'
    )

    expect(
      within(companySection).getByText('English', { selector: 'bdi' })
    ).toBeInTheDocument()

    await user.selectOptions(select, 'AR')
    await user.click(
      within(companySection).getByRole('button', { name: /^save$/i })
    )

    expect(updateCompanyLanguage).toHaveBeenCalledWith('AR')
    expect(refreshUser).toHaveBeenCalledTimes(1)
    expect(
      await within(companySection).findByText(
        'Company default language updated successfully.'
      )
    ).toBeInTheDocument()
    expect(
      within(companySection).getByText('العربية', { selector: 'bdi' })
    ).toBeInTheDocument()
  })

  it('shows a localized sync error when the company update succeeds but refresh fails', async () => {
    const user = userEvent.setup()

    refreshUser.mockRejectedValueOnce(new Error('Network down'))

    render(<Settings />)

    const companySection = await screen.findByRole('region', {
      name: 'Company Language',
    })
    await user.selectOptions(
      await within(companySection).findByLabelText(
        'Company default language'
      ),
      'AR'
    )
    await user.click(
      within(companySection).getByRole('button', { name: /^save$/i })
    )

    expect(updateCompanyLanguage).toHaveBeenCalledWith('AR')
    expect(
      await within(companySection).findByText(
        'Your settings were saved, but the interface language could not be refreshed. Reload the page to apply the new language.'
      )
    ).toBeInTheDocument()
    expect(
      within(companySection).getByText('العربية', { selector: 'bdi' })
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(
        within(companySection).getByRole('button', { name: /^save$/i })
      ).toBeEnabled()
    })
  })

  it('maps company language update errors to localized feedback', async () => {
    const user = userEvent.setup()

    render(<Settings />)

    const companySection = await screen.findByRole('region', {
      name: 'Company Language',
    })
    const select = await within(companySection).findByLabelText(
      'Company default language'
    )
    await user.selectOptions(select, 'AR')

    const invalidError = new Error('Bad request')
    invalidError.response = {
      status: 400,
      data: { status: 400, message: 'Invalid language' },
    }
    updateCompanyLanguage.mockRejectedValueOnce(invalidError)
    await user.click(
      within(companySection).getByRole('button', { name: /^save$/i })
    )
    expect(
      await within(companySection).findByText('Select a valid language.')
    ).toBeInTheDocument()
    expect(
      within(companySection).queryByText('Invalid language')
    ).not.toBeInTheDocument()

    const forbiddenError = new Error('Forbidden')
    forbiddenError.response = {
      status: 403,
      data: { status: 403, message: 'Forbidden' },
    }
    updateCompanyLanguage.mockRejectedValueOnce(forbiddenError)
    await user.click(
      within(companySection).getByRole('button', { name: /^save$/i })
    )
    expect(
      await within(companySection).findByText(
        'You are not authorized to perform this action.'
      )
    ).toBeInTheDocument()

    const serverError = new Error('Server error')
    serverError.response = {
      status: 500,
      data: { status: 500, message: 'An unexpected error occurred.' },
    }
    updateCompanyLanguage.mockRejectedValueOnce(serverError)
    await user.click(
      within(companySection).getByRole('button', { name: /^save$/i })
    )
    expect(
      await within(companySection).findByText(
        'The company default language is not configured.'
      )
    ).toBeInTheDocument()
    expect(
      within(companySection).queryByText('An unexpected error occurred.')
    ).not.toBeInTheDocument()

    updateCompanyLanguage.mockRejectedValueOnce(new Error('Network'))
    await user.click(
      within(companySection).getByRole('button', { name: /^save$/i })
    )
    expect(
      await within(companySection).findByText(
        'Unable to reach the server. Please try again.'
      )
    ).toBeInTheDocument()
    expect(refreshUser).not.toHaveBeenCalled()
  })

  it('shows company language read-only to non-admin roles', async () => {
    setUser('VIEWER')

    render(<Settings />)

    const companySection = await screen.findByRole('region', {
      name: 'Company Language',
    })

    expect(
      await within(companySection).findByText('English', {
        selector: 'bdi',
      })
    ).toBeInTheDocument()
    expect(
      within(companySection).getByText(
        'Only administrators can change the company default language.'
      )
    ).toBeInTheDocument()
    expect(
      within(companySection).queryByLabelText('Company default language')
    ).not.toBeInTheDocument()
    expect(
      within(companySection).queryByRole('button', { name: /^save$/i })
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('region', { name: 'Personal Information' })
    ).toBeInTheDocument()
    expect(updateCompanyLanguage).not.toHaveBeenCalled()
  })

  it('renders Arabic RTL content with LTR isolation for identifiers', async () => {
    await changeLanguage('ar')
    setUser('ADMIN')

    render(<Settings />)

    const personalSection = await screen.findByRole('region', {
      name: ar.settings.personal.title,
    })

    expect(document.documentElement.lang).toBe('ar')
    expect(document.documentElement.dir).toBe('rtl')
    expect(i18n.language).toBe('ar')

    const username = await within(personalSection).findByText('alice')
    expect(username.tagName).toBe('BDI')
    expect(username).toHaveAttribute('dir', 'ltr')
    expect(within(personalSection).getByLabelText(ar.settings.personal.email))
      .toHaveAttribute('dir', 'ltr')

    const regionalSection = screen.getByRole('region', {
      name: ar.settings.regional.title,
    })
    expect(
      await within(regionalSection).findByLabelText(
        ar.settings.regional.timeZone
      )
    ).toHaveAttribute('dir', 'ltr')
  })

  it('shows loading states for all sections while data is pending', () => {
    getPersonalSettings.mockImplementation(pendingPromise)
    getPersonalRegionalPreferences.mockImplementation(pendingPromise)
    getCompanyLanguage.mockImplementation(pendingPromise)

    render(<Settings />)

    expect(screen.getAllByText('Loading...')).toHaveLength(3)
  })

  it('retries a failed profile load and shows localized load errors', async () => {
    const user = userEvent.setup()

    const loadError = new Error('Server error')
    loadError.response = {
      status: 500,
      data: {
        status: 500,
        message: 'An unexpected error occurred.',
      },
    }
    getPersonalSettings.mockRejectedValueOnce(loadError)

    render(<Settings />)

    const personalSection = await screen.findByRole('region', {
      name: 'Personal Information',
    })
    expect(
      await within(personalSection).findByText(
        'Unable to load your profile.'
      )
    ).toBeInTheDocument()
    expect(
      within(personalSection).queryByText('Loading...')
    ).not.toBeInTheDocument()
    expect(
      within(personalSection).queryByLabelText('Full name')
    ).not.toBeInTheDocument()

    await user.click(
      within(personalSection).getByRole('button', { name: /^retry$/i })
    )

    expect(
      await within(personalSection).findByLabelText('Full name')
    ).toHaveValue('Alice Admin')
    expect(getPersonalSettings).toHaveBeenCalledTimes(2)
  })

  it('localizes network and company configuration errors', async () => {
    const networkError = new Error('Network')
    getCompanyLanguage.mockRejectedValueOnce(networkError)

    const { unmount } = render(<Settings />)

    const companySection = await screen.findByRole('region', {
      name: 'Company Language',
    })
    expect(
      await within(companySection).findByText(
        'Unable to reach the server. Please try again.'
      )
    ).toBeInTheDocument()

    unmount()

    const serverError = new Error('Server error')
    serverError.response = {
      status: 500,
      data: {
        status: 500,
        message: 'An unexpected error occurred.',
      },
    }
    getCompanyLanguage.mockRejectedValueOnce(serverError)

    render(<Settings />)

    const failedCompanySection = await screen.findByRole('region', {
      name: 'Company Language',
    })
    expect(
      await within(failedCompanySection).findByText(
        'The company default language is not configured.'
      )
    ).toBeInTheDocument()
    expect(
      within(failedCompanySection).queryByText(
        'An unexpected error occurred.'
      )
    ).not.toBeInTheDocument()
  })
})
