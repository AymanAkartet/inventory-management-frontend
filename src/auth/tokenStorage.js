export const ACCESS_TOKEN_KEY = 'inventory.accessToken'

let memoryToken = null
const listeners = new Set()

function getSessionStorage() {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) {
      return null
    }

    return window.sessionStorage
  } catch {
    return null
  }
}

function readStoredToken() {
  const storage = getSessionStorage()

  if (!storage) {
    return null
  }

  try {
    const storedToken = storage.getItem(ACCESS_TOKEN_KEY)

    return typeof storedToken === 'string' && storedToken.length > 0
      ? storedToken
      : null
  } catch {
    return null
  }
}

function writeStoredToken(token) {
  const storage = getSessionStorage()

  if (!storage) {
    return
  }

  try {
    storage.setItem(ACCESS_TOKEN_KEY, token)
  } catch {
    // Memory remains the source of truth when storage is unavailable.
  }
}

function removeStoredToken() {
  const storage = getSessionStorage()

  if (!storage) {
    return
  }

  try {
    storage.removeItem(ACCESS_TOKEN_KEY)
  } catch {
    // Ignore storage failures during cleanup.
  }
}

function notifyAuthChange(hasToken) {
  listeners.forEach((listener) => {
    try {
      listener(hasToken)
    } catch {
      // A failing subscriber must not break auth state updates.
    }
  })
}

export function getAccessToken() {
  if (memoryToken !== null) {
    return memoryToken
  }

  const storedToken = readStoredToken()

  if (storedToken !== null) {
    memoryToken = storedToken
  }

  return memoryToken
}

export function setAccessToken(token) {
  if (typeof token !== 'string' || token.length === 0) {
    clearAccessToken()
    return
  }

  const previousToken = memoryToken !== null ? memoryToken : readStoredToken()

  memoryToken = token
  writeStoredToken(token)

  if (previousToken !== token) {
    notifyAuthChange(true)
  }
}

export function clearAccessToken() {
  const hadToken = memoryToken !== null || readStoredToken() !== null

  memoryToken = null
  removeStoredToken()

  if (hadToken) {
    notifyAuthChange(false)
  }
}

export function subscribeToAuthChanges(listener) {
  if (typeof listener !== 'function') {
    return () => {}
  }

  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}
