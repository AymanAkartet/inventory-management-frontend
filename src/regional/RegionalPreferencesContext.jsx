import { createContext, useContext, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  createFormatters,
  resolveRegionalPreferences,
} from './regionalPreferences'

export const RegionalPreferencesContext = createContext(null)

export function useOptionalRegionalPreferences() {
  return useContext(RegionalPreferencesContext)
}

export function useRegionalPreferences() {
  const context = useContext(RegionalPreferencesContext)
  const { i18n } = useTranslation()

  return useMemo(() => {
    if (context?.effective) {
      return context.effective
    }

    return resolveRegionalPreferences({}, null, i18n?.language)
  }, [context?.effective, i18n?.language])
}

export function useRegionalFormatters() {
  const preferences = useRegionalPreferences()

  return useMemo(
    () => ({
      preferences,
      ...createFormatters(preferences),
    }),
    [preferences]
  )
}
