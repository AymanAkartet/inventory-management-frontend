import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  getCurrentUser,
  getPersonalRegionalPreferences,
  login as loginRequest,
} from '../api/api'
import { changeLanguage } from '../i18n'
import {
  DEFAULT_LANGUAGE,
  DEFAULT_LANGUAGE_CODE,
  getLanguageInfo,
} from '../i18n/languages'
import {
  normalizeRegionalPreferences,
  resolveRegionalPreferences,
} from '../regional/regionalPreferences'
import { RegionalPreferencesContext } from '../regional/RegionalPreferencesContext'
import { AUTH_STATUS, AuthContext } from './AuthContext'
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
  subscribeToAuthChanges,
} from './tokenStorage'

const VALID_ROLES = new Set([
  'ADMIN',
  'MANAGER',
  'STOCK_KEEPER',
  'VIEWER',
])

let pendingRestore = null

function applyLanguage(language) {
  return changeLanguage(language).catch(() => undefined)
}

function emptyRegionalState() {
  return {
    raw: normalizeRegionalPreferences(null),
    status: 'idle',
    error: null,
  }
}

function fetchRegionalPreferencesSafely() {
  if (typeof getPersonalRegionalPreferences !== 'function') {
    return Promise.resolve({
      ok: false,
      raw: normalizeRegionalPreferences(null),
      error: null,
    })
  }

  return Promise.resolve()
    .then(() => getPersonalRegionalPreferences())
    .then((data) => ({
      ok: true,
      raw: normalizeRegionalPreferences(data),
      error: null,
    }))
    .catch((error) => ({
      ok: false,
      raw: normalizeRegionalPreferences(null),
      error,
    }))
}

function parseUser(candidate) {
  if (!candidate || typeof candidate !== 'object') {
    return null
  }

  const { id, username, role } = candidate

  if (
    !Number.isInteger(id) ||
    id <= 0 ||
    typeof username !== 'string' ||
    username.length === 0 ||
    typeof role !== 'string' ||
    !VALID_ROLES.has(role)
  ) {
    return null
  }

  const effectiveLanguage =
    getLanguageInfo(candidate.effectiveLanguage) ??
    getLanguageInfo(candidate.companyDefaultLanguage) ??
    DEFAULT_LANGUAGE
  const companyDefaultLanguage =
    getLanguageInfo(candidate.companyDefaultLanguage) ?? effectiveLanguage

  return {
    id,
    username,
    role,
    effectiveLanguage: effectiveLanguage.apiCode,
    companyDefaultLanguage: companyDefaultLanguage.apiCode,
    direction: effectiveLanguage.direction,
  }
}

function restoreSession(token) {
  if (pendingRestore && pendingRestore.token === token) {
    return pendingRestore.promise
  }

  const userPromise = getCurrentUser()
    .then((response) => {
      const user = parseUser(response)
      return user ? { ok: true, user } : { ok: false }
    })
    .catch(() => ({ ok: false }))

  const promise = Promise.all([
    userPromise,
    fetchRegionalPreferencesSafely(),
  ])
    .then(([userResult, regionalResult]) => {
      if (!userResult.ok) {
        return { ok: false }
      }

      return {
        ok: true,
        user: userResult.user,
        regional: regionalResult,
      }
    })
    .finally(() => {
      if (pendingRestore?.promise === promise) {
        pendingRestore = null
      }
    })

  pendingRestore = { token, promise }
  return promise
}

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(() => ({
    status: getAccessToken()
      ? AUTH_STATUS.INITIALIZING
      : AUTH_STATUS.UNAUTHENTICATED,
    user: null,
  }))
  const [regionalState, setRegionalState] = useState(emptyRegionalState)
  const refreshVersionRef = useRef(0)
  const regionalVersionRef = useRef(0)
  const languageRequestRef = useRef(0)
  const latestLanguageRef = useRef(DEFAULT_LANGUAGE_CODE)
  const [currentLanguage, setCurrentLanguage] = useState(DEFAULT_LANGUAGE_CODE)

  const applyVersionedLanguage = useCallback(async (language) => {
    const requestId = languageRequestRef.current + 1
    languageRequestRef.current = requestId
    latestLanguageRef.current = language
    setCurrentLanguage(language)

    await applyLanguage(language)

    if (languageRequestRef.current === requestId) {
      return true
    }

    const latestLanguage = latestLanguageRef.current

    if (latestLanguage !== language) {
      await applyLanguage(latestLanguage)
    }

    return false
  }, [])

  const resetRegionalPreferences = useCallback(() => {
    regionalVersionRef.current += 1
    setRegionalState(emptyRegionalState())
  }, [])

  const refreshRegionalPreferences = useCallback(async () => {
    const token = getAccessToken()

    if (!token) {
      return null
    }

    const requestVersion = regionalVersionRef.current + 1
    regionalVersionRef.current = requestVersion

    setRegionalState((current) => ({
      ...current,
      status: 'loading',
      error: null,
    }))

    const result = await fetchRegionalPreferencesSafely()

    if (
      regionalVersionRef.current !== requestVersion ||
      getAccessToken() !== token
    ) {
      return null
    }

    if (!result.ok) {
      setRegionalState({
        raw: result.raw,
        status: 'error',
        error: result.error,
      })
      return null
    }

    setRegionalState({
      raw: result.raw,
      status: 'loaded',
      error: null,
    })

    return result.raw
  }, [])

  const applyRegionalPreferences = useCallback(
    (data) => {
      const raw = normalizeRegionalPreferences(data)
      regionalVersionRef.current += 1
      setRegionalState({
        raw,
        status: 'loaded',
        error: null,
      })

      const { language } = resolveRegionalPreferences(
        raw,
        authState.user,
        latestLanguageRef.current
      )

      void applyVersionedLanguage(language)
    },
    [applyVersionedLanguage, authState.user]
  )

  useEffect(() => {
    return subscribeToAuthChanges((hasToken) => {
      if (!hasToken) {
        refreshVersionRef.current += 1
        resetRegionalPreferences()
        void applyVersionedLanguage(DEFAULT_LANGUAGE_CODE)
        setAuthState({
          status: AUTH_STATUS.UNAUTHENTICATED,
          user: null,
        })
      }
    })
  }, [
    applyVersionedLanguage,
    resetRegionalPreferences,
  ])

  useEffect(() => {
    const storedToken = getAccessToken()

    if (!storedToken) {
      return undefined
    }

    let active = true

    restoreSession(storedToken).then((result) => {
      if (!active) {
        return
      }

      const currentToken = getAccessToken()

      if (!result.ok) {
        if (currentToken === storedToken) {
          refreshVersionRef.current += 1
          clearAccessToken()
        }

        if (currentToken === storedToken || currentToken === null) {
          resetRegionalPreferences()
          void applyVersionedLanguage(DEFAULT_LANGUAGE_CODE)
          setAuthState({
            status: AUTH_STATUS.UNAUTHENTICATED,
            user: null,
          })
        }

        return
      }

      if (currentToken !== storedToken) {
        return
      }

      const regional = result.regional
      regionalVersionRef.current += 1
      setRegionalState({
        raw: regional.raw,
        status: regional.ok ? 'loaded' : 'error',
        error: regional.error,
      })

      const { language } = resolveRegionalPreferences(
        regional.raw,
        result.user,
        DEFAULT_LANGUAGE_CODE
      )

      void applyVersionedLanguage(language)
      setAuthState({
        status: AUTH_STATUS.AUTHENTICATED,
        user: result.user,
      })
    })

    return () => {
      active = false
    }
  }, [
    applyVersionedLanguage,
    resetRegionalPreferences,
  ])

  const login = useCallback(
    async (identifier, password) => {
      const tokenBeforeLogin = getAccessToken()
      refreshVersionRef.current += 1
      const requestVersion = refreshVersionRef.current

      const isCurrentLogin = () =>
        refreshVersionRef.current === requestVersion

      const response = await loginRequest(identifier, password)
      const accessToken = response?.accessToken
      const user = parseUser(response?.user)

      if (
        typeof accessToken !== 'string' ||
        accessToken.length === 0 ||
        !user
      ) {
        throw new Error('Invalid authentication response')
      }

      // A logout, newer login, or externally replaced token while the
      // credentials request was in flight makes this response stale.
      if (!isCurrentLogin() || getAccessToken() !== tokenBeforeLogin) {
        return null
      }

      setAccessToken(accessToken)

      const isCurrentSession = () =>
        isCurrentLogin() && getAccessToken() === accessToken

      const regional = await fetchRegionalPreferencesSafely()

      if (!isCurrentSession()) {
        return null
      }

      regionalVersionRef.current += 1
      setRegionalState({
        raw: regional.raw,
        status: regional.ok ? 'loaded' : 'error',
        error: regional.error,
      })

      const { language } = resolveRegionalPreferences(
        regional.raw,
        user,
        latestLanguageRef.current
      )

      await applyVersionedLanguage(language)

      if (!isCurrentSession()) {
        return null
      }

      setAuthState({
        status: AUTH_STATUS.AUTHENTICATED,
        user,
      })

      return user
    },
    [applyVersionedLanguage]
  )

  const logout = useCallback(() => {
    refreshVersionRef.current += 1
    clearAccessToken()
    resetRegionalPreferences()
    void applyVersionedLanguage(DEFAULT_LANGUAGE_CODE)
    setAuthState({
      status: AUTH_STATUS.UNAUTHENTICATED,
      user: null,
    })
  }, [
    applyVersionedLanguage,
    resetRegionalPreferences,
  ])

  const refreshUser = useCallback(async () => {
    const token = getAccessToken()

    if (!token) {
      return null
    }

    refreshVersionRef.current += 1
    const requestVersion = refreshVersionRef.current

    const isCurrentRequest = () =>
      refreshVersionRef.current === requestVersion &&
      getAccessToken() === token

    const response = await getCurrentUser()
    const user = parseUser(response)

    if (!user) {
      throw new Error('Invalid authentication response')
    }

    if (!isCurrentRequest()) {
      return null
    }

    await applyVersionedLanguage(user.effectiveLanguage)

    if (!isCurrentRequest()) {
      return null
    }

    setAuthState((current) => {
      if (current.status !== AUTH_STATUS.AUTHENTICATED) {
        return current
      }

      return {
        status: AUTH_STATUS.AUTHENTICATED,
        user,
      }
    })

    await refreshRegionalPreferences()

    return user
  }, [
    applyVersionedLanguage,
    refreshRegionalPreferences,
  ])

  const value = useMemo(
    () => ({
      status: authState.status,
      user: authState.user,
      isAuthenticated: authState.status === AUTH_STATUS.AUTHENTICATED,
      hasToken: getAccessToken() !== null,
      login,
      logout,
      refreshUser,
    }),
    [authState, login, logout, refreshUser]
  )

  const regionalContextValue = useMemo(() => {
    const effective = resolveRegionalPreferences(
      regionalState.raw,
      authState.user,
      currentLanguage
    )

    return {
      rawPreferences: regionalState.raw,
      personalPreferences: regionalState.raw,
      effective,
      status: regionalState.status,
      loading: regionalState.status === 'loading',
      error: regionalState.error,
      refreshRegionalPreferences,
      applyRegionalPreferences,
    }
  }, [
    regionalState,
    authState.user,
    currentLanguage,
    refreshRegionalPreferences,
    applyRegionalPreferences,
  ])

  return (
    <AuthContext.Provider value={value}>
      <RegionalPreferencesContext.Provider value={regionalContextValue}>
        {children}
      </RegionalPreferencesContext.Provider>
    </AuthContext.Provider>
  )
}


