import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ACCESS_TOKEN_KEY,
  clearAccessToken,
  getAccessToken,
  setAccessToken,
  subscribeToAuthChanges,
} from './tokenStorage'

function clearBrowserStorage() {
  window.sessionStorage.clear()
  window.localStorage.clear()
}

describe('tokenStorage', () => {
  beforeEach(() => {
    clearAccessToken()
    clearBrowserStorage()
  })

  afterEach(() => {
    clearAccessToken()
    clearBrowserStorage()
    vi.restoreAllMocks()
  })

  it('keeps the token in memory and synchronizes only sessionStorage', () => {
    setAccessToken('token-value-123')

    expect(getAccessToken()).toBe('token-value-123')
    expect(window.sessionStorage.getItem(ACCESS_TOKEN_KEY)).toBe(
      'token-value-123'
    )
    expect(window.sessionStorage.length).toBe(1)
    expect(window.localStorage.length).toBe(0)
    expect(window.localStorage.getItem(ACCESS_TOKEN_KEY)).toBeNull()
    expect(document.cookie).not.toContain('token-value-123')
  })

  it('loads an existing session token and clears both memory and storage', () => {
    window.sessionStorage.setItem(ACCESS_TOKEN_KEY, 'restored-token')

    expect(getAccessToken()).toBe('restored-token')

    clearAccessToken()

    expect(getAccessToken()).toBeNull()
    expect(window.sessionStorage.getItem(ACCESS_TOKEN_KEY)).toBeNull()
  })

  it('notifies subscribers of auth changes without exposing the token', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeToAuthChanges(listener)

    setAccessToken('secret-token')
    expect(listener).toHaveBeenLastCalledWith(true)

    clearAccessToken()
    expect(listener).toHaveBeenLastCalledWith(false)
    expect(listener.mock.calls.flat()).not.toContain('secret-token')

    unsubscribe()
    setAccessToken('another-token')
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('handles an unavailable sessionStorage without throwing', () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(
      window,
      'sessionStorage'
    )

    Object.defineProperty(window, 'sessionStorage', {
      configurable: true,
      get() {
        throw new Error('Storage blocked')
      },
    })

    try {
      expect(() => getAccessToken()).not.toThrow()
      expect(getAccessToken()).toBeNull()

      expect(() => setAccessToken('memory-only-token')).not.toThrow()
      expect(getAccessToken()).toBe('memory-only-token')

      expect(() => clearAccessToken()).not.toThrow()
      expect(getAccessToken()).toBeNull()
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(
          window,
          'sessionStorage',
          originalDescriptor
        )
      } else {
        delete window.sessionStorage
      }
    }
  })

  it('handles storage operation failures without losing memory state', () => {
    const storagePrototype = Object.getPrototypeOf(
      window.sessionStorage
    )
    const setItemSpy = vi
      .spyOn(storagePrototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('Quota exceeded')
      })
    const getItemSpy = vi
      .spyOn(storagePrototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('Storage unavailable')
      })
    const removeItemSpy = vi
      .spyOn(storagePrototype, 'removeItem')
      .mockImplementation(() => {
        throw new Error('Storage unavailable')
      })

    expect(() => setAccessToken('memory-token')).not.toThrow()
    expect(getAccessToken()).toBe('memory-token')

    expect(() => clearAccessToken()).not.toThrow()
    expect(getAccessToken()).toBeNull()

    expect(setItemSpy).toHaveBeenCalled()
    expect(getItemSpy).toHaveBeenCalled()
    expect(removeItemSpy).toHaveBeenCalled()
  })
})
