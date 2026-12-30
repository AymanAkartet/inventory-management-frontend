import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'
import ar from './locales/ar.json'
import en from './locales/en.json'
import fr from './locales/fr.json'
import tr from './locales/tr.json'
import {
  DEFAULT_LANGUAGE_CODE,
  resolveLanguageInfo,
  SUPPORTED_LANGUAGE_CODES,
} from './languages'

export const DEFAULT_NAMESPACE = 'translation'

const resources = {
  en: { [DEFAULT_NAMESPACE]: en },
  tr: { [DEFAULT_NAMESPACE]: tr },
  fr: { [DEFAULT_NAMESPACE]: fr },
  ar: { [DEFAULT_NAMESPACE]: ar },
}

export function syncDocumentLanguage(language) {
  const info = resolveLanguageInfo(language)

  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = info.code
    document.documentElement.dir = info.direction
  }

  return info
}

export function changeLanguage(language) {
  const info = resolveLanguageInfo(language)
  syncDocumentLanguage(info.code)

  return i18next.changeLanguage(info.code).then(() => {
    syncDocumentLanguage(info.code)
    return info
  })
}

i18next.on('languageChanged', (language) => {
  syncDocumentLanguage(language)
})

i18next.use(initReactI18next).init({
  resources,
  lng: DEFAULT_LANGUAGE_CODE,
  fallbackLng: DEFAULT_LANGUAGE_CODE,
  supportedLngs: [...SUPPORTED_LANGUAGE_CODES],
  defaultNS: DEFAULT_NAMESPACE,
  ns: [DEFAULT_NAMESPACE],
  initAsync: false,
  interpolation: {
    escapeValue: false,
  },
  react: {
    useSuspense: false,
  },
})

syncDocumentLanguage(DEFAULT_LANGUAGE_CODE)

export default i18next
