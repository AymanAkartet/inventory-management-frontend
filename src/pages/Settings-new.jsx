import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe2,
  KeyRound,
  Languages,
  RefreshCw,
  Save,
  UserRound,
} from 'lucide-react'
import {
  changePassword,
  getCompanyLanguage,
  getPersonalRegionalPreferences,
  getPersonalSettings,
  updateCompanyLanguage,
  updatePersonalProfile,
  updatePersonalRegionalPreferences,
} from '../api/api'
import { ROLES } from '../auth/permissions'
import { useAuth } from '../auth/useAuth'
import { useOptionalRegionalPreferences } from '../regional/RegionalPreferencesContext'
import { isValidTimeZone } from '../regional/regionalPreferences'
import {
  getLanguageInfo,
  SUPPORTED_LANGUAGES,
} from '../i18n/languages'
import './Settings.css'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const FULL_NAME_MAX_LENGTH = 160
const EMAIL_MAX_LENGTH = 254
const TIME_ZONE_MAX_LENGTH = 64
const PASSWORD_MIN_BYTES = 8
const PASSWORD_MAX_BYTES = 72

const ROLE_LABEL_KEYS = {
  [ROLES.ADMIN]: 'settings.roles.admin',
  [ROLES.MANAGER]: 'settings.roles.manager',
  [ROLES.STOCK_KEEPER]: 'settings.roles.stockKeeper',
  [ROLES.VIEWER]: 'settings.roles.viewer',
}

const DATE_FORMAT_OPTIONS = [
  { value: 'ISO', labelKey: 'settings.regional.dateFormats.iso' },
  { value: 'DMY_SLASH', labelKey: 'settings.regional.dateFormats.dmySlash' },
  { value: 'MDY_SLASH', labelKey: 'settings.regional.dateFormats.mdySlash' },
]

const NUMBER_FORMAT_OPTIONS = [
  {
    value: 'COMMA_DOT',
    labelKey: 'settings.regional.numberFormats.commaDot',
  },
  {
    value: 'DOT_COMMA',
    labelKey: 'settings.regional.numberFormats.dotComma',
  },
  {
    value: 'SPACE_COMMA',
    labelKey: 'settings.regional.numberFormats.spaceComma',
  },
]

const PROFILE_FIELD_ERROR_KEYS = {
  fullName: {
    'Full name is required': 'settings.personal.validation.fullNameRequired',
    'Full name is too long': 'settings.personal.validation.fullNameTooLong',
  },
  email: {
    'Email is required': 'settings.personal.validation.emailRequired',
    'Email must be valid': 'settings.personal.validation.emailInvalid',
    'Email is too long': 'settings.personal.validation.emailTooLong',
  },
}

const PASSWORD_FIELD_ERROR_KEYS = {
  currentPassword: {
    'Current password is required': 'settings.password.validation.currentRequired',
  },
  newPassword: {
    'New password is required': 'settings.password.validation.newRequired',
    'Password must be between 8 and 72 UTF-8 bytes':
      'settings.password.validation.policy',
  },
}

const REGIONAL_FIELD_ERROR_KEYS = {
  timeZone: {
    'Time zone is too long': 'settings.regional.validation.timeZoneTooLong',
  },
}

const textEncoder = new TextEncoder()

function getUtf8ByteLength(value) {
  return textEncoder.encode(value).length
}

function getBackendMessage(error) {
  const message = error?.response?.data?.message
  return typeof message === 'string' ? message : ''
}

function getBackendFieldErrors(error) {
  const errors = error?.response?.data?.errors
  return errors && typeof errors === 'object' ? errors : {}
}

function mapFieldErrors(error, mapping) {
  const backendErrors = getBackendFieldErrors(error)
  const mapped = {}

  Object.entries(mapping).forEach(([field, messages]) => {
    const backendMessage = backendErrors[field]
    const key =
      typeof backendMessage === 'string' ? messages[backendMessage] : null

    if (key) {
      mapped[field] = key
    }
  })

  return mapped
}

function getProfileLoadErrorKey(error) {
  if (!error?.response) {
    return 'common.errors.network'
  }

  const status = error.response.status

  if (status === 401 || status === 403) {
    return 'common.errors.unauthorized'
  }

  return 'settings.personal.errors.loadFailed'
}

function getProfileSaveErrorKey(error) {
  if (!error?.response) {
    return 'common.errors.network'
  }

  const status = error.response.status
  const message = getBackendMessage(error)

  if (status === 409 || message === 'Email already exists') {
    return 'settings.personal.errors.emailExists'
  }

  if (status === 401 || status === 403) {
    return 'common.errors.unauthorized'
  }

  if (status === 400) {
    return message === 'Invalid profile details'
      ? 'settings.personal.errors.invalidProfile'
      : 'settings.errors.invalidRequest'
  }

  return 'settings.personal.errors.saveFailed'
}

function getPasswordSaveErrorKey(error) {
  if (!error?.response) {
    return 'common.errors.network'
  }

  const status = error.response.status

  if (status === 401 || status === 403) {
    return 'common.errors.unauthorized'
  }

  if (status === 400) {
    const message = getBackendMessage(error)

    if (message === 'Current password is incorrect') {
      return 'settings.password.errors.currentIncorrect'
    }

    if (message === 'New password must differ from current password') {
      return 'settings.password.errors.sameAsCurrent'
    }

    if (message === 'Password must be between 8 and 72 UTF-8 bytes') {
      return 'settings.password.errors.invalidNewPassword'
    }

    return 'settings.errors.invalidRequest'
  }

  return 'settings.password.errors.changeFailed'
}

function getRegionalLoadErrorKey(error) {
  if (!error?.response) {
    return 'common.errors.network'
  }

  const status = error.response.status

  if (status === 401 || status === 403) {
    return 'common.errors.unauthorized'
  }

  return 'settings.regional.errors.loadFailed'
}

function getRegionalSaveErrorKey(error) {
  if (!error?.response) {
    return 'common.errors.network'
  }

  const status = error.response.status

  if (status === 401 || status === 403) {
    return 'common.errors.unauthorized'
  }

  if (status === 400) {
    const message = getBackendMessage(error)

    if (message === 'Invalid time zone') {
      return 'settings.regional.errors.invalidTimeZone'
    }

    return 'settings.errors.invalidRequest'
  }

  return 'settings.regional.errors.saveFailed'
}

function getCompanyErrorKey(error, fallbackKey) {
  if (!error?.response) {
    return 'common.errors.network'
  }

  const status = error.response.status

  if (status === 401 || status === 403) {
    return 'common.errors.unauthorized'
  }

  if (status === 400) {
    return 'settings.company.errors.invalidLanguage'
  }

  if (status >= 500) {
    return 'settings.company.errors.notConfigured'
  }

  return fallbackKey
}

function getRoleLabel(t, role) {
  const key = ROLE_LABEL_KEYS[role]
  return key ? t(key) : role
}

function getLanguageLabel(t, apiCode) {
  const language = getLanguageInfo(apiCode)
  return language ? t(language.labelKey) : apiCode
}

function normalizeProfile(data) {
  return {
    id: data?.id ?? null,
    username: typeof data?.username === 'string' ? data.username : '',
    email: typeof data?.email === 'string' ? data.email : '',
    fullName: typeof data?.fullName === 'string' ? data.fullName : '',
    role: typeof data?.role === 'string' ? data.role : '',
    enabled: Boolean(data?.enabled),
    createdAt: typeof data?.createdAt === 'string' ? data.createdAt : '',
  }
}

function normalizeRegionalPreferences(data) {
  const language = SUPPORTED_LANGUAGES.some(
    (option) => option.apiCode === data?.language
  )
    ? data.language
    : null
  const dateFormat = DATE_FORMAT_OPTIONS.some(
    (option) => option.value === data?.dateFormat
  )
    ? data.dateFormat
    : null
  const numberFormat = NUMBER_FORMAT_OPTIONS.some(
    (option) => option.value === data?.numberFormat
  )
    ? data.numberFormat
    : null
  const timeZone =
    typeof data?.timeZone === 'string' && data.timeZone.length > 0
      ? data.timeZone
      : null

  return {
    language,
    timeZone,
    dateFormat,
    numberFormat,
    updatedAt: typeof data?.updatedAt === 'string' ? data.updatedAt : null,
  }
}

function toRegionalForm(preferences) {
  return {
    language: preferences.language ?? '',
    timeZone: preferences.timeZone ?? '',
    dateFormat: preferences.dateFormat ?? '',
    numberFormat: preferences.numberFormat ?? '',
  }
}

function isRegionalPreferencesEmpty(preferences) {
  return (
    !preferences.language &&
    !preferences.timeZone &&
    !preferences.dateFormat &&
    !preferences.numberFormat
  )
}

function normalizeCompanyLanguage(data) {
  const language = getLanguageInfo(data?.language)

  if (!language) {
    return null
  }

  return {
    language: language.apiCode,
    direction: language.direction,
  }
}

function validateProfileForm(form) {
  const errors = {}
  const fullName = form.fullName.trim()
  const email = form.email.trim().toLowerCase()

  if (!fullName) {
    errors.fullName = 'settings.personal.validation.fullNameRequired'
  } else if (fullName.length > FULL_NAME_MAX_LENGTH) {
    errors.fullName = 'settings.personal.validation.fullNameTooLong'
  }

  if (!email) {
    errors.email = 'settings.personal.validation.emailRequired'
  } else if (email.length > EMAIL_MAX_LENGTH) {
    errors.email = 'settings.personal.validation.emailTooLong'
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'settings.personal.validation.emailInvalid'
  }

  return errors
}

function validatePasswordForm(form) {
  const errors = {}

  if (!form.currentPassword) {
    errors.currentPassword = 'settings.password.validation.currentRequired'
  }

  if (!form.newPassword) {
    errors.newPassword = 'settings.password.validation.newRequired'
  } else {
    const bytes = getUtf8ByteLength(form.newPassword)

    if (bytes < PASSWORD_MIN_BYTES || bytes > PASSWORD_MAX_BYTES) {
      errors.newPassword = 'settings.password.validation.policy'
    }
  }

  if (!form.confirmPassword) {
    errors.confirmPassword = 'settings.password.validation.confirmRequired'
  } else if (
    form.newPassword &&
    form.confirmPassword !== form.newPassword
  ) {
    errors.confirmPassword = 'settings.password.validation.mismatch'
  }

  return errors
}

function validateRegionalForm(form) {
  const errors = {}
  const timeZone = form.timeZone.trim()

  if (timeZone.length > TIME_ZONE_MAX_LENGTH) {
    errors.timeZone = 'settings.regional.validation.timeZoneTooLong'
  } else if (timeZone.length > 0 && !isValidTimeZone(timeZone)) {
    errors.timeZone = 'settings.regional.errors.invalidTimeZone'
  }

  return errors
}

function SectionLoading({ label }) {
  return (
    <div
      className="settings-section-state settings-state-loading"
      role="status"
    >
      <RefreshCw
        size={16}
        className="settings-spin"
        aria-hidden="true"
      />
      <span>{label}</span>
    </div>
  )
}

function SectionLoadError({ message, retryLabel, onRetry }) {
  return (
    <div className="settings-section-state" role="alert">
      <p className="settings-state-message">{message}</p>
      <button
        type="button"
        className="settings-secondary-btn"
        onClick={onRetry}
      >
        <RefreshCw size={15} aria-hidden="true" />
        {retryLabel}
      </button>
    </div>
  )
}

function FeedbackMessage({ feedback, t }) {
  if (!feedback) {
    return null
  }

  const isError = feedback.type === 'error'

  return (
    <p
      className={`settings-feedback ${feedback.type}`}
      role={isError ? 'alert' : 'status'}
    >
      {isError ? (
        <AlertTriangle size={16} aria-hidden="true" />
      ) : (
        <CheckCircle2 size={16} aria-hidden="true" />
      )}
      <span>{t(feedback.key, feedback.params)}</span>
    </p>
  )
}

function FieldError({ id, message }) {
  if (!message) {
    return null
  }

  return (
    <p id={id} className="settings-field-error" role="alert">
      {message}
    </p>
  )
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  disabled,
  visible,
  onToggle,
  toggleLabel,
  error,
  errorId,
  hintId,
}) {
  const describedBy =
    [hintId, error ? errorId : null].filter(Boolean).join(' ') || undefined

  return (
    <div className="settings-field">
      <label htmlFor={id}>{label}</label>
      <div className="settings-password-control">
        <input
          id={id}
          name={id}
          type={visible ? 'text' : 'password'}
          className={`settings-input${error ? ' has-error' : ''}`}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          disabled={disabled}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
        />
        <button
          type="button"
          className="settings-password-toggle"
          onClick={onToggle}
          aria-label={toggleLabel}
          aria-pressed={visible}
          disabled={disabled}
        >
          {visible ? (
            <EyeOff size={17} aria-hidden="true" />
          ) : (
            <Eye size={17} aria-hidden="true" />
          )}
        </button>
      </div>
      <FieldError id={errorId} message={error} />
    </div>
  )
}

function Settings() {
  const { t } = useTranslation()
  const { user, refreshUser } = useAuth()
  const regionalContext = useOptionalRegionalPreferences()
  const hasExternalRegionalContext = regionalContext !== null

  const isAdmin = user?.role === ROLES.ADMIN

  const [profile, setProfile] = useState({
    username: '',
    email: '',
    fullName: '',
    role: '',
  })
  const [profileForm, setProfileForm] = useState({
    fullName: '',
    email: '',
  })
  const [profileErrors, setProfileErrors] = useState({})
  const [profileFeedback, setProfileFeedback] = useState(null)
  const [profileLoading, setProfileLoading] = useState(true)
  const [profileLoadErrorKey, setProfileLoadErrorKey] = useState(null)
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileReloadToken, setProfileReloadToken] = useState(0)

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [passwordErrors, setPasswordErrors] = useState({})
  const [passwordFeedback, setPasswordFeedback] = useState(null)
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [regionalForm, setRegionalForm] = useState({
    language: '',
    timeZone: '',
    dateFormat: '',
    numberFormat: '',
  })
  const [regionalErrors, setRegionalErrors] = useState({})
  const [regionalFeedback, setRegionalFeedback] = useState(null)
  const [regionalLoading, setRegionalLoading] = useState(true)
  const [regionalLoadErrorKey, setRegionalLoadErrorKey] = useState(null)
  const [regionalSaving, setRegionalSaving] = useState(false)
  const [regionalEmpty, setRegionalEmpty] = useState(false)
  const [regionalReloadToken, setRegionalReloadToken] = useState(0)

  const [company, setCompany] = useState(null)
  const [companyForm, setCompanyForm] = useState('')
  const [companyFeedback, setCompanyFeedback] = useState(null)
  const [companyLoading, setCompanyLoading] = useState(true)
  const [companyLoadErrorKey, setCompanyLoadErrorKey] = useState(null)
  const [companySaving, setCompanySaving] = useState(false)
  const [companyReloadToken, setCompanyReloadToken] = useState(0)
  const [previousRegionalPreferences, setPreviousRegionalPreferences] =
    useState(null)

  if (
    hasExternalRegionalContext &&
    regionalContext.status === 'loaded' &&
    regionalContext.rawPreferences &&
    previousRegionalPreferences !== regionalContext.rawPreferences
  ) {
    setPreviousRegionalPreferences(regionalContext.rawPreferences)

    const normalized = normalizeRegionalPreferences(
      regionalContext.rawPreferences
    )
    setRegionalForm(toRegionalForm(normalized))
    setRegionalEmpty(isRegionalPreferencesEmpty(normalized))
    setRegionalErrors({})
  }

  useEffect(() => {
    let active = true

    getPersonalSettings()
      .then((data) => {
        if (!active) {
          return
        }

        const normalized = normalizeProfile(data)
        setProfile(normalized)
        setProfileForm({
          fullName: normalized.fullName,
          email: normalized.email,
        })
      })
      .catch((error) => {
        if (active) {
          setProfileLoadErrorKey(getProfileLoadErrorKey(error))
        }
      })
      .finally(() => {
        if (active) {
          setProfileLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [profileReloadToken])

  useEffect(() => {
    if (hasExternalRegionalContext) {
      return undefined
    }

    let active = true

    getPersonalRegionalPreferences()
      .then((data) => {
        if (!active) {
          return
        }

        const normalized = normalizeRegionalPreferences(data)
        setRegionalForm(toRegionalForm(normalized))
        setRegionalEmpty(isRegionalPreferencesEmpty(normalized))
      })
      .catch((error) => {
        if (active) {
          setRegionalLoadErrorKey(getRegionalLoadErrorKey(error))
        }
      })
      .finally(() => {
        if (active) {
          setRegionalLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [regionalReloadToken, hasExternalRegionalContext])

  const regionalSectionLoading = hasExternalRegionalContext
    ? regionalContext.status === 'loading' ||
      regionalContext.status === 'idle'
    : regionalLoading
  const regionalSectionLoadErrorKey = hasExternalRegionalContext
    ? regionalContext.status === 'error'
      ? getRegionalLoadErrorKey(regionalContext.error)
      : null
    : regionalLoadErrorKey
  const handleProfileRetry = () => {
    setProfileLoading(true)
    setProfileLoadErrorKey(null)
    setProfileReloadToken((value) => value + 1)
  }

  const handleRegionalRetry = () => {
    if (hasExternalRegionalContext) {
      void regionalContext.refreshRegionalPreferences()
      return
    }

    setRegionalLoading(true)
    setRegionalLoadErrorKey(null)
    setRegionalReloadToken((value) => value + 1)
  }

  useEffect(() => {
    let active = true

    getCompanyLanguage()
      .then((data) => {
        if (!active) {
          return
        }

        const normalized = normalizeCompanyLanguage(data)

        if (!normalized) {
          setCompanyLoadErrorKey('settings.company.errors.loadFailed')
          return
        }

        setCompany(normalized)
        setCompanyForm(normalized.language)
      })
      .catch((error) => {
        if (active) {
          setCompanyLoadErrorKey(
            getCompanyErrorKey(error, 'settings.company.errors.loadFailed')
          )
        }
      })
      .finally(() => {
        if (active) {
          setCompanyLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [companyReloadToken])

  const handleCompanyRetry = () => {
    setCompanyLoading(true)
    setCompanyLoadErrorKey(null)
    setCompanyReloadToken((value) => value + 1)
  }

  const handleProfileFieldChange = (field) => (event) => {
    const value = event.target.value

    setProfileForm((current) => ({ ...current, [field]: value }))
    setProfileErrors((current) => {
      if (!current[field]) {
        return current
      }

      const next = { ...current }
      delete next[field]
      return next
    })
    setProfileFeedback(null)
  }

  const handleProfileSubmit = async (event) => {
    event.preventDefault()

    if (profileSaving) {
      return
    }

    const clientErrors = validateProfileForm(profileForm)
    setProfileErrors(clientErrors)
    setProfileFeedback(null)

    if (Object.keys(clientErrors).length > 0) {
      return
    }

    setProfileSaving(true)

    try {
      const response = await updatePersonalProfile({
        fullName: profileForm.fullName.trim(),
        email: profileForm.email.trim().toLowerCase(),
      })
      const normalized = normalizeProfile(response)

      setProfile(normalized)
      setProfileForm({
        fullName: normalized.fullName,
        email: normalized.email,
      })
      setProfileErrors({})
      setProfileFeedback({
        type: 'success',
        key: 'settings.personal.success',
      })
    } catch (error) {
      const fieldErrors = mapFieldErrors(error, PROFILE_FIELD_ERROR_KEYS)

      if (Object.keys(fieldErrors).length > 0) {
        setProfileErrors(fieldErrors)
      } else {
        setProfileFeedback({
          type: 'error',
          key: getProfileSaveErrorKey(error),
        })
      }
    } finally {
      setProfileSaving(false)
    }
  }

  const handlePasswordFieldChange = (field) => (event) => {
    const value = event.target.value

    setPasswordForm((current) => ({ ...current, [field]: value }))
    setPasswordErrors((current) => {
      if (!current[field]) {
        return current
      }

      const next = { ...current }
      delete next[field]
      return next
    })
    setPasswordFeedback(null)
  }

  const handlePasswordSubmit = async (event) => {
    event.preventDefault()

    if (passwordSaving) {
      return
    }

    const clientErrors = validatePasswordForm(passwordForm)
    setPasswordErrors(clientErrors)
    setPasswordFeedback(null)

    if (Object.keys(clientErrors).length > 0) {
      return
    }

    setPasswordSaving(true)

    try {
      await changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      })

      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      })
      setPasswordErrors({})
      setShowCurrentPassword(false)
      setShowNewPassword(false)
      setShowConfirmPassword(false)
      setPasswordFeedback({
        type: 'success',
        key: 'settings.password.success',
      })
    } catch (error) {
      const fieldErrors = mapFieldErrors(error, PASSWORD_FIELD_ERROR_KEYS)

      if (Object.keys(fieldErrors).length > 0) {
        setPasswordErrors(fieldErrors)
      } else {
        setPasswordFeedback({
          type: 'error',
          key: getPasswordSaveErrorKey(error),
        })
      }
    } finally {
      setPasswordSaving(false)
    }
  }

  const handleRegionalFieldChange = (field) => (event) => {
    const value = event.target.value

    setRegionalForm((current) => ({ ...current, [field]: value }))
    setRegionalErrors((current) => {
      if (!current[field]) {
        return current
      }

      const next = { ...current }
      delete next[field]
      return next
    })
    setRegionalFeedback(null)
  }

  const applyRegionalResponse = (data) => {
    const normalized = normalizeRegionalPreferences(data)
    setRegionalForm(toRegionalForm(normalized))
    setRegionalEmpty(isRegionalPreferencesEmpty(normalized))
    setRegionalErrors({})

    if (hasExternalRegionalContext) {
      regionalContext.applyRegionalPreferences(data)
    }
  }

  const refreshSessionLanguage = async () => {
    if (typeof refreshUser !== 'function') {
      return false
    }

    try {
      const refreshedUser = await refreshUser()
      return Boolean(refreshedUser)
    } catch {
      return false
    }
  }

  const handleRegionalSubmit = async (event) => {
    event.preventDefault()

    if (regionalSaving) {
      return
    }

    const clientErrors = validateRegionalForm(regionalForm)
    setRegionalErrors(clientErrors)
    setRegionalFeedback(null)

    if (Object.keys(clientErrors).length > 0) {
      return
    }

    const payload = {
      language: regionalForm.language || null,
      timeZone: regionalForm.timeZone.trim() || null,
      dateFormat: regionalForm.dateFormat || null,
      numberFormat: regionalForm.numberFormat || null,
    }

    setRegionalSaving(true)

    try {
      const response = await updatePersonalRegionalPreferences(payload)

      if (response && typeof response === 'object') {
        applyRegionalResponse(response)
      }

      const refreshed = await refreshSessionLanguage()

      setRegionalFeedback(
        refreshed
          ? { type: 'success', key: 'settings.regional.success' }
          : { type: 'error', key: 'settings.languageSyncFailed' }
      )
    } catch (error) {
      const fieldErrors = mapFieldErrors(error, REGIONAL_FIELD_ERROR_KEYS)

      if (Object.keys(fieldErrors).length > 0) {
        setRegionalErrors(fieldErrors)
      } else {
        setRegionalFeedback({
          type: 'error',
          key: getRegionalSaveErrorKey(error),
        })
      }
    } finally {
      setRegionalSaving(false)
    }
  }

  const handleCompanyChange = (event) => {
    setCompanyForm(event.target.value)
    setCompanyFeedback(null)
  }

  const handleCompanySubmit = async (event) => {
    event.preventDefault()

    if (companySaving || !isAdmin) {
      return
    }

    const selectedLanguage = getLanguageInfo(companyForm)

    if (!selectedLanguage) {
      setCompanyFeedback({
        type: 'error',
        key: 'settings.company.errors.invalidLanguage',
      })
      return
    }

    setCompanySaving(true)
    setCompanyFeedback(null)

    try {
      const response = await updateCompanyLanguage(selectedLanguage.apiCode)
      const normalized = normalizeCompanyLanguage(response)

      if (normalized) {
        setCompany(normalized)
        setCompanyForm(normalized.language)
      } else {
        setCompany({
          language: selectedLanguage.apiCode,
          direction: selectedLanguage.direction,
        })
        setCompanyForm(selectedLanguage.apiCode)
      }

      const refreshed = await refreshSessionLanguage()

      setCompanyFeedback(
        refreshed
          ? { type: 'success', key: 'settings.company.success' }
          : { type: 'error', key: 'settings.languageSyncFailed' }
      )
    } catch (error) {
      setCompanyFeedback({
        type: 'error',
        key: getCompanyErrorKey(error, 'settings.company.errors.saveFailed'),
      })
    } finally {
      setCompanySaving(false)
    }
  }

  return (
    <div className="settings-page">
      <header className="settings-header">
        <h1>{t('navigation.settings')}</h1>
        <p>{t('settings.subtitle')}</p>
      </header>

      <div className="settings-grid">
        <section
          className="settings-section"
          aria-labelledby="settings-personal-title"
        >
          <div className="settings-section-header">
            <span className="settings-section-icon" aria-hidden="true">
              <UserRound size={20} />
            </span>
            <div>
              <h2 id="settings-personal-title">
                {t('settings.personal.title')}
              </h2>
              <p>{t('settings.personal.subtitle')}</p>
            </div>
          </div>

          {profileLoading ? (
            <SectionLoading label={t('common.loading')} />
          ) : profileLoadErrorKey ? (
            <SectionLoadError
              message={t(profileLoadErrorKey)}
              retryLabel={t('common.actions.retry')}
              onRetry={handleProfileRetry}
            />
          ) : (
            <form
              className="settings-form"
              onSubmit={handleProfileSubmit}
              noValidate
            >
              <div className="settings-field-row">
                <div className="settings-readonly">
                  <span className="settings-readonly-label">
                    {t('settings.personal.username')}
                  </span>
                  <strong className="settings-readonly-value">
                    <bdi dir="ltr">{profile.username}</bdi>
                  </strong>
                </div>

                <div className="settings-readonly">
                  <span className="settings-readonly-label">
                    {t('settings.personal.role')}
                  </span>
                  <strong className="settings-readonly-value">
                    {getRoleLabel(t, profile.role)}
                  </strong>
                </div>
              </div>

              <p className="settings-field-hint">
                {t('settings.personal.readOnlyHint')}
              </p>

              <div className="settings-field">
                <label htmlFor="settings-full-name">
                  {t('settings.personal.fullName')}
                </label>
                <input
                  id="settings-full-name"
                  name="fullName"
                  type="text"
                  className={`settings-input${
                    profileErrors.fullName ? ' has-error' : ''
                  }`}
                  value={profileForm.fullName}
                  onChange={handleProfileFieldChange('fullName')}
                  autoComplete="name"
                  disabled={profileSaving}
                  aria-invalid={profileErrors.fullName ? 'true' : undefined}
                  aria-describedby={
                    profileErrors.fullName
                      ? 'settings-full-name-error'
                      : undefined
                  }
                />
                <FieldError
                  id="settings-full-name-error"
                  message={
                    profileErrors.fullName
                      ? t(profileErrors.fullName)
                      : null
                  }
                />
              </div>

              <div className="settings-field">
                <label htmlFor="settings-email">
                  {t('settings.personal.email')}
                </label>
                <input
                  id="settings-email"
                  name="email"
                  type="email"
                  dir="ltr"
                  className={`settings-input${
                    profileErrors.email ? ' has-error' : ''
                  }`}
                  value={profileForm.email}
                  onChange={handleProfileFieldChange('email')}
                  autoComplete="email"
                  disabled={profileSaving}
                  aria-invalid={profileErrors.email ? 'true' : undefined}
                  aria-describedby={
                    profileErrors.email
                      ? 'settings-email-error'
                      : undefined
                  }
                />
                <FieldError
                  id="settings-email-error"
                  message={
                    profileErrors.email ? t(profileErrors.email) : null
                  }
                />
              </div>

              <FeedbackMessage feedback={profileFeedback} t={t} />

              <div className="settings-actions">
                <button
                  type="submit"
                  className="settings-primary-btn"
                  disabled={profileSaving}
                >
                  <Save size={16} aria-hidden="true" />
                  {profileSaving
                    ? t('settings.personal.saving')
                    : t('common.actions.save')}
                </button>
              </div>
            </form>
          )}
        </section>

        <section
          className="settings-section"
          aria-labelledby="settings-password-title"
        >
          <div className="settings-section-header">
            <span className="settings-section-icon" aria-hidden="true">
              <KeyRound size={20} />
            </span>
            <div>
              <h2 id="settings-password-title">
                {t('settings.password.title')}
              </h2>
              <p>{t('settings.password.subtitle')}</p>
            </div>
          </div>

          <form
            className="settings-form"
            onSubmit={handlePasswordSubmit}
            noValidate
          >
            <PasswordField
              id="settings-current-password"
              label={t('settings.password.current')}
              value={passwordForm.currentPassword}
              onChange={handlePasswordFieldChange('currentPassword')}
              autoComplete="current-password"
              disabled={passwordSaving}
              visible={showCurrentPassword}
              onToggle={() => setShowCurrentPassword((value) => !value)}
              toggleLabel={t(
                showCurrentPassword
                  ? 'settings.password.hideCurrent'
                  : 'settings.password.showCurrent'
              )}
              error={
                passwordErrors.currentPassword
                  ? t(passwordErrors.currentPassword)
                  : null
              }
              errorId="settings-current-password-error"
            />

            <PasswordField
              id="settings-new-password"
              label={t('settings.password.new')}
              value={passwordForm.newPassword}
              onChange={handlePasswordFieldChange('newPassword')}
              autoComplete="new-password"
              disabled={passwordSaving}
              visible={showNewPassword}
              onToggle={() => setShowNewPassword((value) => !value)}
              toggleLabel={t(
                showNewPassword
                  ? 'settings.password.hideNew'
                  : 'settings.password.showNew'
              )}
              error={
                passwordErrors.newPassword
                  ? t(passwordErrors.newPassword)
                  : null
              }
              errorId="settings-new-password-error"
              hintId="settings-password-policy"
            />

            <p
              id="settings-password-policy"
              className="settings-field-hint"
            >
              {t('settings.password.policy')}
            </p>

            <PasswordField
              id="settings-confirm-password"
              label={t('settings.password.confirm')}
              value={passwordForm.confirmPassword}
              onChange={handlePasswordFieldChange('confirmPassword')}
              autoComplete="new-password"
              disabled={passwordSaving}
              visible={showConfirmPassword}
              onToggle={() => setShowConfirmPassword((value) => !value)}
              toggleLabel={t(
                showConfirmPassword
                  ? 'settings.password.hideConfirm'
                  : 'settings.password.showConfirm'
              )}
              error={
                passwordErrors.confirmPassword
                  ? t(passwordErrors.confirmPassword)
                  : null
              }
              errorId="settings-confirm-password-error"
            />

            <FeedbackMessage feedback={passwordFeedback} t={t} />

            <div className="settings-actions">
              <button
                type="submit"
                className="settings-primary-btn"
                disabled={passwordSaving}
              >
                <KeyRound size={16} aria-hidden="true" />
                {passwordSaving
                  ? t('settings.password.submitting')
                  : t('settings.password.submit')}
              </button>
            </div>
          </form>
        </section>

        <section
          className="settings-section"
          aria-labelledby="settings-regional-title"
        >
          <div className="settings-section-header">
            <span className="settings-section-icon" aria-hidden="true">
              <Globe2 size={20} />
            </span>
            <div>
              <h2 id="settings-regional-title">
                {t('settings.regional.title')}
              </h2>
              <p>{t('settings.regional.subtitle')}</p>
            </div>
          </div>

          {regionalSectionLoading ? (
            <SectionLoading label={t('common.loading')} />
          ) : regionalSectionLoadErrorKey ? (
            <SectionLoadError
              message={t(regionalSectionLoadErrorKey)}
              retryLabel={t('common.actions.retry')}
              onRetry={handleRegionalRetry}
            />
          ) : (
            <form
              className="settings-form"
              onSubmit={handleRegionalSubmit}
              noValidate
            >
              {regionalEmpty && (
                <p className="settings-note">{t('settings.regional.empty')}</p>
              )}

              <div className="settings-field">
                <label htmlFor="settings-regional-language">
                  {t('settings.regional.language')}
                </label>
                <select
                  id="settings-regional-language"
                  name="language"
                  className="settings-select"
                  value={regionalForm.language}
                  onChange={handleRegionalFieldChange('language')}
                  disabled={regionalSaving}
                  aria-describedby="settings-regional-language-hint"
                >
                  <option value="">
                    {t('settings.regional.useCompanyDefault')}
                  </option>
                  {SUPPORTED_LANGUAGES.map((language) => (
                    <option
                      key={language.apiCode}
                      value={language.apiCode}
                    >
                      {t(language.labelKey)}
                    </option>
                  ))}
                </select>
                <p
                  id="settings-regional-language-hint"
                  className="settings-field-hint"
                >
                  {t('settings.regional.languageHint')}
                  {company
                    ? ` ${t('settings.regional.companyDefaultHint', {
                        language: getLanguageLabel(t, company.language),
                      })}`
                    : ''}
                </p>
              </div>

              <div className="settings-field">
                <label htmlFor="settings-time-zone">
                  {t('settings.regional.timeZone')}
                </label>
                <input
                  id="settings-time-zone"
                  name="timeZone"
                  type="text"
                  dir="ltr"
                  className={`settings-input${
                    regionalErrors.timeZone ? ' has-error' : ''
                  }`}
                  value={regionalForm.timeZone}
                  onChange={handleRegionalFieldChange('timeZone')}
                  placeholder={t('settings.regional.timeZonePlaceholder')}
                  autoComplete="off"
                  disabled={regionalSaving}
                  aria-invalid={
                    regionalErrors.timeZone ? 'true' : undefined
                  }
                  aria-describedby={
                    regionalErrors.timeZone
                      ? 'settings-time-zone-error'
                      : undefined
                  }
                />
                <FieldError
                  id="settings-time-zone-error"
                  message={
                    regionalErrors.timeZone
                      ? t(regionalErrors.timeZone)
                      : null
                  }
                />
              </div>

              <div className="settings-field-row">
                <div className="settings-field">
                  <label htmlFor="settings-date-format">
                    {t('settings.regional.dateFormat')}
                  </label>
                  <select
                    id="settings-date-format"
                    name="dateFormat"
                    className="settings-select"
                    value={regionalForm.dateFormat}
                    onChange={handleRegionalFieldChange('dateFormat')}
                    disabled={regionalSaving}
                  >
                    <option value="">
                      {t('settings.regional.useDefault')}
                    </option>
                    {DATE_FORMAT_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.labelKey)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="settings-field">
                  <label htmlFor="settings-number-format">
                    {t('settings.regional.numberFormat')}
                  </label>
                  <select
                    id="settings-number-format"
                    name="numberFormat"
                    className="settings-select"
                    value={regionalForm.numberFormat}
                    onChange={handleRegionalFieldChange('numberFormat')}
                    disabled={regionalSaving}
                  >
                    <option value="">
                      {t('settings.regional.useDefault')}
                    </option>
                    {NUMBER_FORMAT_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.labelKey)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <FeedbackMessage feedback={regionalFeedback} t={t} />

              <div className="settings-actions">
                <button
                  type="submit"
                  className="settings-primary-btn"
                  disabled={regionalSaving}
                >
                  <Save size={16} aria-hidden="true" />
                  {regionalSaving
                    ? t('settings.regional.saving')
                    : t('common.actions.save')}
                </button>
              </div>
            </form>
          )}
        </section>

        <section
          className="settings-section"
          aria-labelledby="settings-company-title"
        >
          <div className="settings-section-header">
            <span className="settings-section-icon" aria-hidden="true">
              <Languages size={20} />
            </span>
            <div>
              <h2 id="settings-company-title">
                {t('settings.company.title')}
              </h2>
              <p>{t('settings.company.subtitle')}</p>
            </div>
          </div>

          {companyLoading ? (
            <SectionLoading label={t('common.loading')} />
          ) : companyLoadErrorKey ? (
            <SectionLoadError
              message={t(companyLoadErrorKey)}
              retryLabel={t('common.actions.retry')}
              onRetry={handleCompanyRetry}
            />
          ) : (
            <div className="settings-form">
              <div className="settings-readonly">
                <span className="settings-readonly-label">
                  {t('settings.company.currentDefault')}
                </span>
                <strong className="settings-readonly-value">
                  <bdi dir="ltr">
                    {company ? getLanguageLabel(t, company.language) : ''}
                  </bdi>
                </strong>
              </div>

              <p className="settings-field-hint">
                {t('settings.company.inheritanceHint')}
              </p>

              {isAdmin ? (
                <form
                  className="settings-form"
                  onSubmit={handleCompanySubmit}
                  noValidate
                >
                  <div className="settings-field">
                    <label htmlFor="settings-company-language">
                      {t('settings.company.defaultLanguage')}
                    </label>
                    <select
                      id="settings-company-language"
                      name="companyLanguage"
                      className="settings-select"
                      value={companyForm}
                      onChange={handleCompanyChange}
                      disabled={companySaving}
                    >
                      {SUPPORTED_LANGUAGES.map((language) => (
                        <option
                          key={language.apiCode}
                          value={language.apiCode}
                        >
                          {t(language.labelKey)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <FeedbackMessage feedback={companyFeedback} t={t} />

                  <div className="settings-actions">
                    <button
                      type="submit"
                      className="settings-primary-btn"
                      disabled={companySaving || !companyForm}
                    >
                      <Save size={16} aria-hidden="true" />
                      {companySaving
                        ? t('settings.company.saving')
                        : t('common.actions.save')}
                    </button>
                  </div>
                </form>
              ) : (
                <p className="settings-note">
                  {t('settings.company.adminOnly')}
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

export default Settings

