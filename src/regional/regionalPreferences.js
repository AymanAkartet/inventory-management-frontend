import {
  DEFAULT_LANGUAGE_CODE,
  getLanguageInfo,
} from '../i18n/languages'

export const DATE_FORMAT_OPTIONS = Object.freeze([
  'ISO',
  'DMY_SLASH',
  'MDY_SLASH',
])

export const NUMBER_FORMAT_OPTIONS = Object.freeze([
  'COMMA_DOT',
  'DOT_COMMA',
  'SPACE_COMMA',
])

export const EMPTY_REGIONAL_PREFERENCES = Object.freeze({
  language: null,
  timeZone: null,
  dateFormat: null,
  numberFormat: null,
  updatedAt: null,
})

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const OFFSET_DATETIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:?\d{2})$/i
const NAIVE_DATETIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/

const TIME_ZONE_MAX_LENGTH = 64
const OFFSET_TIME_ZONE_PATTERN = /^[+-](?:0\d|1[0-8])(?::?[0-5]\d)?$/
const GMT_PREFIX_OFFSET_PATTERN = /^(?:GMT|UTC|UT)[+-]/
const SUPPORTED_SHORT_TIME_ZONES = new Set([
  'CET',
  'CST6CDT',
  'Cuba',
  'EET',
  'EST5EDT',
  'Egypt',
  'Eire',
  'GB',
  'GB-Eire',
  'GMT',
  'GMT0',
  'Greenwich',
  'Hongkong',
  'Iceland',
  'Iran',
  'Israel',
  'Jamaica',
  'Japan',
  'Kwajalein',
  'Libya',
  'MET',
  'MST7MDT',
  'NZ',
  'NZ-CHAT',
  'Navajo',
  'PRC',
  'PST8PDT',
  'Poland',
  'Portugal',
  'ROK',
  'Singapore',
  'Turkey',
  'UCT',
  'UTC',
  'Universal',
  'W-SU',
  'WET',
  'Zulu',
])

function isValidOffsetTimeZone(value) {
  if (!OFFSET_TIME_ZONE_PATTERN.test(value)) {
    return false
  }

  const normalized = value.slice(1).replace(':', '')
  const hours = Number(normalized.slice(0, 2))
  const minutes = normalized.length > 2 ? Number(normalized.slice(2, 4)) : 0

  if (hours === 18 && minutes !== 0) {
    return false
  }

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  } catch {
    return false
  }
}

export function isValidTimeZone(timeZone) {
  if (typeof timeZone !== 'string') {
    return false
  }

  const value = timeZone.trim()

  if (value.length === 0 || value.length > TIME_ZONE_MAX_LENGTH) {
    return false
  }

  if (value.startsWith('+') || value.startsWith('-')) {
    return isValidOffsetTimeZone(value)
  }

  // Reject Java-only identifiers that browsers/ICU reject or normalize
  // differently so a saved preference can never become invalid on the client.
  if (value.toUpperCase() === 'Z' || GMT_PREFIX_OFFSET_PATTERN.test(value)) {
    return false
  }

  if (!value.includes('/')) {
    if (!SUPPORTED_SHORT_TIME_ZONES.has(value)) {
      return false
    }
  } else if (
    value
      .split('/')
      .some(
        (segment) =>
          segment.length === 0 || !/^[A-Z0-9]/.test(segment)
      )
  ) {
    // Java's ZoneId is case-sensitive; reject browser-tolerated lowercase
    // spellings such as "etc/utc" that the backend would reject.
    return false
  }

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  } catch {
    return false
  }
}

export function getBrowserTimeZone() {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone

    if (isValidTimeZone(resolved)) {
      return resolved
    }
  } catch {
    // Fall through to UTC.
  }

  return 'UTC'
}

export function normalizeRegionalPreferences(data) {
  const languageInfo = getLanguageInfo(data?.language)
  const dateFormat = DATE_FORMAT_OPTIONS.includes(data?.dateFormat)
    ? data.dateFormat
    : null
  const numberFormat = NUMBER_FORMAT_OPTIONS.includes(data?.numberFormat)
    ? data.numberFormat
    : null

  let timeZone = null

  if (typeof data?.timeZone === 'string') {
    const trimmed = data.timeZone.trim()
    timeZone = trimmed.length > 0 ? trimmed : null
  }

  return {
    language: languageInfo ? languageInfo.apiCode : null,
    timeZone,
    dateFormat,
    numberFormat,
    updatedAt: typeof data?.updatedAt === 'string' ? data.updatedAt : null,
  }
}

export function resolveRegionalPreferences(
  rawPreferences,
  user,
  fallbackLanguage = DEFAULT_LANGUAGE_CODE
) {
  const personal = normalizeRegionalPreferences(rawPreferences)

  const personalLanguage = getLanguageInfo(personal.language)
  const userEffectiveLanguage = getLanguageInfo(user?.effectiveLanguage)
  const companyDefaultLanguage = getLanguageInfo(
    user?.companyDefaultLanguage
  )
  const fallback =
    getLanguageInfo(fallbackLanguage) ?? getLanguageInfo(DEFAULT_LANGUAGE_CODE)

  const languageInfo =
    personalLanguage ??
    userEffectiveLanguage ??
    companyDefaultLanguage ??
    fallback

  const hasSavedTimeZone =
    typeof personal.timeZone === 'string' && personal.timeZone.length > 0
  const personalTimeZoneValid = isValidTimeZone(personal.timeZone)
  const timeZone = personalTimeZoneValid
    ? personal.timeZone
    : hasSavedTimeZone
      ? 'UTC'
      : getBrowserTimeZone()
  const effectiveLanguageMatchesCompany =
    Boolean(userEffectiveLanguage) &&
    Boolean(companyDefaultLanguage) &&
    userEffectiveLanguage.apiCode === companyDefaultLanguage.apiCode

  return {
    language: languageInfo.code,
    languageCode: languageInfo.apiCode,
    direction: languageInfo.direction,
    timeZone,
    dateFormat: personal.dateFormat,
    numberFormat: personal.numberFormat,
    personal,
    sources: {
      language: personalLanguage
        ? 'personal'
        : userEffectiveLanguage
          ? effectiveLanguageMatchesCompany
            ? 'company'
            : 'account'
          : companyDefaultLanguage
            ? 'company'
            : 'default',
      timeZone: personalTimeZoneValid
        ? 'personal'
        : hasSavedTimeZone
          ? 'invalid'
          : 'system',
      dateFormat: personal.dateFormat ? 'personal' : 'language',
      numberFormat: personal.numberFormat ? 'personal' : 'language',
    },
  }
}

function buildUtcTimestamp(
  year,
  month,
  day,
  hour = 0,
  minute = 0,
  second = 0,
  millisecond = 0
) {
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  date.setUTCHours(hour, minute, second, millisecond)
  return date.getTime()
}

function isValidCalendarDate(year, month, day) {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return false
  }

  const date = new Date(buildUtcTimestamp(year, month, day))

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

function isValidTimeParts(hour, minute, second) {
  return (
    hour >= 0 &&
    hour <= 23 &&
    minute >= 0 &&
    minute <= 59 &&
    second >= 0 &&
    second <= 59
  )
}

export function getZonedParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)

  const values = {}

  parts.forEach((part) => {
    if (part.type !== 'literal') {
      values[part.type] = Number(part.value)
    }
  })

  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour === 24 ? 0 : values.hour,
    minute: values.minute,
    second: values.second,
  }
}

function getTimeZoneOffsetMs(date, timeZone) {
  const parts = getZonedParts(date, timeZone)
  const asUtc = buildUtcTimestamp(
    parts.year,
    parts.month,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  )
  const truncated = Math.floor(date.getTime() / 1000) * 1000
  return asUtc - truncated
}

function zonedPartsMatch(parts, target) {
  return (
    parts.year === target.year &&
    parts.month === target.month &&
    parts.day === target.day &&
    parts.hour === target.hour &&
    parts.minute === target.minute &&
    parts.second === target.second
  )
}

function wallTimestampFromParts(parts) {
  return buildUtcTimestamp(
    parts.year,
    parts.month,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  )
}

export function zonedDateTimeToInstant(
  { year, month, day, hour = 0, minute = 0, second = 0, millisecond = 0 },
  timeZone
) {
  const target = { year, month, day, hour, minute, second }
  const wallTimestamp = buildUtcTimestamp(
    year,
    month,
    day,
    hour,
    minute,
    second,
    millisecond
  )

  // Sample offsets around the requested wall time so transitions that skip or
  // repeat local times are represented explicitly rather than by iterating to
  // an oscillating fixed point.
  const offsets = new Set()

  ;[
    wallTimestamp - 172800000,
    wallTimestamp - 86400000,
    wallTimestamp,
    wallTimestamp + 86400000,
    wallTimestamp + 172800000,
  ].forEach((sampleTimestamp) => {
    offsets.add(getTimeZoneOffsetMs(new Date(sampleTimestamp), timeZone))
  })

  const exactMatches = []
  const forwardMatches = []

  offsets.forEach((offset) => {
    const instantMs = wallTimestamp - offset
    const parts = getZonedParts(new Date(instantMs), timeZone)

    if (zonedPartsMatch(parts, target)) {
      exactMatches.push(instantMs)
      return
    }

    // For a non-existent local time (spring-forward gap), the first valid
    // instant at or after the requested wall time is the transition instant.
    if (wallTimestampFromParts(parts) >= wallTimestamp) {
      forwardMatches.push(instantMs)
    }
  })

  if (exactMatches.length > 0) {
    // For repeated local times (fall-back overlap), pick the earliest instant.
    return new Date(Math.min(...exactMatches))
  }

  if (forwardMatches.length > 0) {
    return new Date(Math.min(...forwardMatches))
  }

  return new Date(wallTimestamp)
}

export function formatUtcOffset(offsetMs) {
  if (offsetMs === 0) {
    return 'Z'
  }

  const sign = offsetMs > 0 ? '+' : '-'
  const absoluteMinutes = Math.round(Math.abs(offsetMs) / 60000)
  const hours = String(Math.floor(absoluteMinutes / 60)).padStart(2, '0')
  const minutes = String(absoluteMinutes % 60).padStart(2, '0')

  return `${sign}${hours}:${minutes}`
}

export function parseTemporalValue(value) {
  if (value === null || value === undefined || value === '') {
    return null
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? null
      : { kind: 'instant', date: value }
  }

  if (typeof value === 'number') {
    const date = new Date(value)
    return Number.isNaN(date.getTime())
      ? null
      : { kind: 'instant', date }
  }

  if (typeof value !== 'string') {
    return null
  }

  const trimmed = value.trim()

  if (trimmed.length === 0) {
    return null
  }

  const dateOnlyMatch = DATE_ONLY_PATTERN.exec(trimmed)

  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1])
    const month = Number(dateOnlyMatch[2])
    const day = Number(dateOnlyMatch[3])

    if (!isValidCalendarDate(year, month, day)) {
      return null
    }

    return {
      kind: 'date-only',
      year,
      month,
      day,
      hour: 0,
      minute: 0,
      second: 0,
      millisecond: 0,
      calendarDate: `${dateOnlyMatch[1]}-${dateOnlyMatch[2]}-${dateOnlyMatch[3]}`,
    }
  }

  const offsetMatch = OFFSET_DATETIME_PATTERN.exec(trimmed)

  if (offsetMatch) {
    const year = Number(offsetMatch[1])
    const month = Number(offsetMatch[2])
    const day = Number(offsetMatch[3])
    const hour = Number(offsetMatch[4])
    const minute = Number(offsetMatch[5])
    const second = offsetMatch[6] ? Number(offsetMatch[6]) : 0
    const millisecond = offsetMatch[7]
      ? Number(offsetMatch[7].slice(0, 3).padEnd(3, '0'))
      : 0

    if (
      !isValidCalendarDate(year, month, day) ||
      !isValidTimeParts(hour, minute, second)
    ) {
      return null
    }

    const offsetToken = offsetMatch[8]
    let offsetMinutes = 0

    if (offsetToken.toUpperCase() !== 'Z') {
      const sign = offsetToken.startsWith('-') ? -1 : 1
      const normalized = offsetToken.slice(1).replace(':', '')
      const offsetHours = Number(normalized.slice(0, 2))
      const offsetMins = Number(normalized.slice(2, 4))

      if (offsetMins > 59 || offsetHours > 18) {
        return null
      }

      offsetMinutes = sign * (offsetHours * 60 + offsetMins)
    }

    const instantMs =
      buildUtcTimestamp(year, month, day, hour, minute, second, millisecond) -
      offsetMinutes * 60000

    return {
      kind: 'instant',
      date: new Date(instantMs),
    }
  }

  const naiveMatch = NAIVE_DATETIME_PATTERN.exec(trimmed)

  if (naiveMatch) {
    const year = Number(naiveMatch[1])
    const month = Number(naiveMatch[2])
    const day = Number(naiveMatch[3])
    const hour = naiveMatch[4] ? Number(naiveMatch[4]) : 0
    const minute = naiveMatch[5] ? Number(naiveMatch[5]) : 0
    const second = naiveMatch[6] ? Number(naiveMatch[6]) : 0
    const millisecond = naiveMatch[7]
      ? Number(naiveMatch[7].padEnd(3, '0'))
      : 0

    if (
      !isValidCalendarDate(year, month, day) ||
      !isValidTimeParts(hour, minute, second)
    ) {
      return null
    }

    return {
      kind: 'naive',
      year,
      month,
      day,
      hour,
      minute,
      second,
      millisecond,
    }
  }

  const parsedDate = new Date(trimmed)

  return Number.isNaN(parsedDate.getTime())
    ? null
    : { kind: 'instant', date: parsedDate }
}

export function getCalendarDateParts(value, timeZone) {
  const parsed = parseTemporalValue(value)

  if (!parsed) {
    return null
  }

  if (parsed.kind === 'instant') {
    return getZonedParts(parsed.date, timeZone)
  }

  return {
    year: parsed.year,
    month: parsed.month,
    day: parsed.day,
    hour: parsed.hour,
    minute: parsed.minute,
    second: parsed.second,
  }
}

export function formatCalendarDateParts(parts, preferences) {
  if (!parts) {
    return ''
  }

  const year = String(parts.year).padStart(4, '0')
  const month = String(parts.month).padStart(2, '0')
  const day = String(parts.day).padStart(2, '0')

  switch (preferences.dateFormat) {
    case 'ISO':
      return `${year}-${month}-${day}`
    case 'DMY_SLASH':
      return `${day}/${month}/${year}`
    case 'MDY_SLASH':
      return `${month}/${day}/${year}`
    default: {
      const date = new Date(
        buildUtcTimestamp(parts.year, parts.month, parts.day)
      )
      return new Intl.DateTimeFormat(preferences.language, {
        timeZone: 'UTC',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
      }).format(date)
    }
  }
}

function getWallDate(parts) {
  return new Date(
    buildUtcTimestamp(
      parts.year,
      parts.month,
      parts.day,
      parts.hour ?? 0,
      parts.minute ?? 0,
      parts.second ?? 0
    )
  )
}

export function formatDateValue(value, preferences, { fallback = '' } = {}) {
  if (value === null || value === undefined || value === '') {
    return fallback
  }

  const parts = getCalendarDateParts(value, preferences.timeZone)

  if (!parts) {
    return fallback
  }

  return formatCalendarDateParts(parts, preferences)
}

export function formatDateTimeValue(
  value,
  preferences,
  { fallback = '' } = {}
) {
  if (value === null || value === undefined || value === '') {
    return fallback
  }

  const parsed = parseTemporalValue(value)

  if (!parsed) {
    return fallback
  }

  if (parsed.kind === 'date-only') {
    return formatCalendarDateParts(parsed, preferences)
  }

  const parts =
    parsed.kind === 'instant'
      ? getZonedParts(parsed.date, preferences.timeZone)
      : parsed
  const wallDate = getWallDate(parts)

  if (preferences.dateFormat) {
    const dateText = formatCalendarDateParts(parts, preferences)
    const timeText = new Intl.DateTimeFormat(preferences.language, {
      timeZone: 'UTC',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
    }).format(wallDate)

    return `${dateText} ${timeText}`
  }

  return new Intl.DateTimeFormat(preferences.language, {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  }).format(wallDate)
}

function getSeparators(numberFormat) {
  switch (numberFormat) {
    case 'COMMA_DOT':
      return { group: ',', decimal: '.' }
    case 'DOT_COMMA':
      return { group: '.', decimal: ',' }
    case 'SPACE_COMMA':
      return { group: ' ', decimal: ',' }
    default:
      return null
  }
}

function formatNumberWithPreferences(value, preferences, options = {}) {
  const formatter = new Intl.NumberFormat(preferences.language, options)
  const separators = getSeparators(preferences.numberFormat)

  if (!separators) {
    return formatter.format(value)
  }

  return formatter
    .formatToParts(value)
    .map((part) => {
      if (part.type === 'group') {
        return separators.group
      }

      if (part.type === 'decimal') {
        return separators.decimal
      }

      return part.value
    })
    .join('')
}

export function formatNumberValue(value, preferences, options = {}) {
  const { fallback, ...intlOptions } = options

  if (value === null || value === undefined) {
    return fallback !== undefined ? fallback : ''
  }

  const numericValue = typeof value === 'number' ? value : Number(value)

  if (!Number.isFinite(numericValue)) {
    return fallback !== undefined ? fallback : value
  }

  return formatNumberWithPreferences(
    numericValue,
    preferences,
    intlOptions
  )
}

export function formatCurrencyValue(value, preferences, options = {}) {
  const { currency = 'USD', fallback, ...intlOptions } = options

  if (
    value === null ||
    value === undefined ||
    (typeof value === 'string' && value.trim() === '')
  ) {
    return fallback !== undefined ? fallback : ''
  }

  const numericValue = Number(value)

  if (!Number.isFinite(numericValue)) {
    return fallback !== undefined ? fallback : value
  }

  return formatNumberWithPreferences(numericValue, preferences, {
    style: 'currency',
    currency,
    ...intlOptions,
  })
}

export function formatPercentValue(value, preferences, options = {}) {
  const {
    fallback,
    divideBy100 = true,
    ...intlOptions
  } = options

  if (value === null || value === undefined) {
    return fallback !== undefined ? fallback : ''
  }

  const numericValue = Number(value)

  if (!Number.isFinite(numericValue)) {
    return fallback !== undefined ? fallback : value
  }

  const percentValue = divideBy100 ? numericValue / 100 : numericValue

  return formatNumberWithPreferences(percentValue, preferences, {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    ...intlOptions,
  })
}

export function getZonedCalendarDate(date, timeZone) {
  const parts = getZonedParts(date, timeZone)
  return `${String(parts.year).padStart(4, '0')}-${String(
    parts.month
  ).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`
}

export function getTodayInTimeZone(timeZone, now = new Date()) {
  return getZonedCalendarDate(now, timeZone)
}

export function getFirstDayOfMonthInTimeZone(
  timeZone,
  now = new Date()
) {
  const parts = getZonedParts(now, timeZone)
  return `${String(parts.year).padStart(4, '0')}-${String(
    parts.month
  ).padStart(2, '0')}-01`
}

export function addCalendarDays(dateString, days) {
  const match = DATE_ONLY_PATTERN.exec(dateString)

  if (!match) {
    return null
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  if (!isValidCalendarDate(year, month, day)) {
    return null
  }

  const timestamp = buildUtcTimestamp(year, month, day) + days * 86400000
  const shifted = new Date(timestamp)

  return `${String(shifted.getUTCFullYear()).padStart(4, '0')}-${String(
    shifted.getUTCMonth() + 1
  ).padStart(2, '0')}-${String(shifted.getUTCDate()).padStart(2, '0')}`
}

export function getExclusiveEndDate(dateString) {
  return addCalendarDays(dateString, 1)
}

export function toZonedStartOfDayIso(dateString, timeZone) {
  const match = DATE_ONLY_PATTERN.exec(dateString)

  if (!match) {
    return null
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  if (!isValidCalendarDate(year, month, day)) {
    return null
  }

  const instant = zonedDateTimeToInstant(
    { year, month, day, hour: 0, minute: 0, second: 0 },
    timeZone
  )
  const parts = getZonedParts(instant, timeZone)
  const offset = getTimeZoneOffsetMs(instant, timeZone)
  const pad = (value, length = 2) => String(value).padStart(length, '0')

  // Emit the actual first valid wall time for the requested calendar date.
  // When midnight is skipped by a DST transition this is, for example,
  // 01:00:00+03:00 rather than a non-existent 00:00:00+03:00.
  return (
    `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(parts.day)}` +
    `T${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}` +
    formatUtcOffset(offset)
  )
}

export function toZonedInstant(value, timeZone) {
  const parsed = parseTemporalValue(value)

  if (!parsed) {
    return null
  }

  if (parsed.kind === 'instant') {
    return parsed.date
  }

  return zonedDateTimeToInstant(
    {
      year: parsed.year,
      month: parsed.month,
      day: parsed.day,
      hour: parsed.hour ?? 0,
      minute: parsed.minute ?? 0,
      second: parsed.second ?? 0,
      millisecond: parsed.millisecond ?? 0,
    },
    timeZone
  )
}

export function formatReportCalendarDate(
  value,
  preferences,
  { shiftMs = 0 } = {}
) {
  const instant = toZonedInstant(value, preferences.timeZone)

  if (!instant) {
    return ''
  }

  return getZonedCalendarDate(
    new Date(instant.getTime() + shiftMs),
    preferences.timeZone
  )
}

export function createFormatters(preferences) {
  return {
    formatDate(value, options) {
      return formatDateValue(value, preferences, options)
    },
    formatDateTime(value, options) {
      return formatDateTimeValue(value, preferences, options)
    },
    formatNumber(value, options) {
      return formatNumberValue(value, preferences, options)
    },
    formatCurrency(value, options) {
      return formatCurrencyValue(value, preferences, options)
    },
    formatPercent(value, options) {
      return formatPercentValue(value, preferences, options)
    },
    getToday(now) {
      return getTodayInTimeZone(preferences.timeZone, now)
    },
    getFirstDayOfMonth(now) {
      return getFirstDayOfMonthInTimeZone(preferences.timeZone, now)
    },
    toStartOfDayIso(dateString) {
      return toZonedStartOfDayIso(dateString, preferences.timeZone)
    },
    toReportDate(value, options) {
      return formatReportCalendarDate(value, preferences, options)
    },
    getCalendarDate(value) {
      const parts = getCalendarDateParts(value, preferences.timeZone)
      if (!parts) return ''
      return `${String(parts.year).padStart(4, '0')}-${String(
        parts.month
      ).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`
    },
  }
}
