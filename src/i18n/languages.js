const LANGUAGE_DEFINITIONS = [
  {
    apiCode: 'EN',
    code: 'en',
    direction: 'ltr',
    labelKey: 'languages.en',
  },
  {
    apiCode: 'TR',
    code: 'tr',
    direction: 'ltr',
    labelKey: 'languages.tr',
  },
  {
    apiCode: 'FR',
    code: 'fr',
    direction: 'ltr',
    labelKey: 'languages.fr',
  },
  {
    apiCode: 'AR',
    code: 'ar',
    direction: 'rtl',
    labelKey: 'languages.ar',
  },
]

export const SUPPORTED_LANGUAGES = Object.freeze(
  LANGUAGE_DEFINITIONS.map((language) => Object.freeze(language))
)

const LANGUAGES_BY_API_CODE = Object.freeze(
  Object.fromEntries(
    SUPPORTED_LANGUAGES.map((language) => [language.apiCode, language])
  )
)

const LANGUAGES_BY_CODE = Object.freeze(
  Object.fromEntries(
    SUPPORTED_LANGUAGES.map((language) => [language.code, language])
  )
)

export const SUPPORTED_LANGUAGE_CODES = Object.freeze(
  SUPPORTED_LANGUAGES.map((language) => language.code)
)

export const DEFAULT_LANGUAGE = LANGUAGES_BY_API_CODE.EN
export const DEFAULT_LANGUAGE_CODE = DEFAULT_LANGUAGE.code

export function getLanguageInfo(value) {
  if (typeof value !== 'string') {
    return null
  }

  if (Object.hasOwn(LANGUAGES_BY_API_CODE, value)) {
    return LANGUAGES_BY_API_CODE[value]
  }

  if (Object.hasOwn(LANGUAGES_BY_CODE, value)) {
    return LANGUAGES_BY_CODE[value]
  }

  return null
}

export function resolveLanguageInfo(value) {
  return getLanguageInfo(value) ?? DEFAULT_LANGUAGE
}

export function getLanguageDirection(value) {
  return resolveLanguageInfo(value).direction
}

export function isSupportedLanguage(value) {
  return getLanguageInfo(value) !== null
}
