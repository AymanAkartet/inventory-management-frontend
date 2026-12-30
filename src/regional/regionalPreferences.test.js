import { afterEach, describe, expect, it } from 'vitest'
import {
  createFormatters,
  formatCurrencyValue,
  formatDateValue,
  formatDateTimeValue,
  formatNumberValue,
  formatPercentValue,
  formatReportCalendarDate,
  getExclusiveEndDate,
  getFirstDayOfMonthInTimeZone,
  getTodayInTimeZone,
  isValidTimeZone,
  normalizeRegionalPreferences,
  parseTemporalValue,
  resolveRegionalPreferences,
  toZonedStartOfDayIso,
} from './regionalPreferences'

const CASABLANCA = 'Africa/Casablanca'
const ISTANBUL = 'Europe/Istanbul'

function makePreferences(overrides = {}, user = null, fallbackLanguage = 'en') {
  return resolveRegionalPreferences(
    {
      language: null,
      timeZone: CASABLANCA,
      dateFormat: 'ISO',
      numberFormat: null,
      ...overrides,
    },
    user,
    fallbackLanguage
  )
}

describe('regional preferences', () => {
  const originalProcessTimeZone = process.env.TZ

  afterEach(() => {
    if (originalProcessTimeZone === undefined) {
      delete process.env.TZ
    } else {
      process.env.TZ = originalProcessTimeZone
    }
  })

  it('normalizes supported values and preserves explicit personal overrides', () => {
    expect(
      normalizeRegionalPreferences({
        language: 'FR',
        timeZone: ' Africa/Casablanca ',
        dateFormat: 'DMY_SLASH',
        numberFormat: 'DOT_COMMA',
        updatedAt: '2026-12-24T10:00:00',
      })
    ).toEqual({
      language: 'FR',
      timeZone: 'Africa/Casablanca',
      dateFormat: 'DMY_SLASH',
      numberFormat: 'DOT_COMMA',
      updatedAt: '2026-12-24T10:00:00',
    })

    expect(
      normalizeRegionalPreferences({
        language: 'not-a-language',
        timeZone: '   ',
        dateFormat: 'YYYY',
        numberFormat: 'SPACES',
        updatedAt: 123,
      })
    ).toEqual({
      language: null,
      timeZone: null,
      dateFormat: null,
      numberFormat: null,
      updatedAt: null,
    })
  })

  it('keeps personal overrides distinct from account and company defaults', () => {
    const user = {
      effectiveLanguage: 'TR',
      companyDefaultLanguage: 'AR',
    }

    const personal = resolveRegionalPreferences(
      {
        language: 'FR',
        timeZone: CASABLANCA,
        dateFormat: 'DMY_SLASH',
        numberFormat: 'SPACE_COMMA',
      },
      user,
      'en'
    )

    expect(personal).toMatchObject({
      language: 'fr',
      languageCode: 'FR',
      direction: 'ltr',
      timeZone: CASABLANCA,
      dateFormat: 'DMY_SLASH',
      numberFormat: 'SPACE_COMMA',
      personal: {
        language: 'FR',
        timeZone: CASABLANCA,
        dateFormat: 'DMY_SLASH',
        numberFormat: 'SPACE_COMMA',
      },
      sources: {
        language: 'personal',
        timeZone: 'personal',
        dateFormat: 'personal',
        numberFormat: 'personal',
      },
    })

    const account = resolveRegionalPreferences({}, user, 'en')

    expect(account).toMatchObject({
      language: 'tr',
      personal: {
        language: null,
        timeZone: null,
        dateFormat: null,
        numberFormat: null,
      },
      sources: {
        language: 'account',
        dateFormat: 'language',
        numberFormat: 'language',
      },
    })

    const company = resolveRegionalPreferences(
      {},
      { companyDefaultLanguage: 'AR' },
      'en'
    )

    expect(company).toMatchObject({
      language: 'ar',
      direction: 'rtl',
      sources: {
        language: 'company',
      },
    })

    const companyEffective = resolveRegionalPreferences(
      {},
      { effectiveLanguage: 'AR', companyDefaultLanguage: 'AR' },
      'en'
    )

    expect(companyEffective).toMatchObject({
      language: 'ar',
      direction: 'rtl',
      sources: {
        language: 'company',
      },
    })

    const accountOverride = resolveRegionalPreferences(
      {},
      { effectiveLanguage: 'TR', companyDefaultLanguage: 'AR' },
      'en'
    )

    expect(accountOverride.sources.language).toBe('account')
  })

  it('never silently falls back to the browser timezone for an invalid saved timezone', () => {
    process.env.TZ = 'America/New_York'
    const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
    const user = null

    const invalidSaved = resolveRegionalPreferences(
      { timeZone: 'Not/AZone' },
      user,
      'fr'
    )

    expect(invalidSaved.timeZone).toBe('UTC')
    expect(invalidSaved.timeZone).not.toBe(browserZone)
    expect(invalidSaved.sources.timeZone).toBe('invalid')
    expect(invalidSaved.personal.timeZone).toBe('Not/AZone')

    const unsaved = resolveRegionalPreferences({ timeZone: null }, user, 'en')

    expect(unsaved.timeZone).toBe(browserZone)
    expect(unsaved.sources.timeZone).toBe('system')
  })

  it('validates time zones consistently with backend support', () => {
    const accepted = [
      'Africa/Casablanca',
      'Asia/Beirut',
      'UTC',
      'GMT',
      'Etc/GMT+3',
      'US/Eastern',
      'Asia/Calcutta',
      'SystemV/AST4',
      'CET',
      'EST5EDT',
      '+03:00',
      '-05:30',
      '+0300',
      '-0530',
      '+03',
      '-05',
      '+18:00',
      '-18:00',
      '-00:00',
    ]
    const rejected = [
      '',
      '   ',
      'Z',
      'GMT+3',
      'UTC+03:00',
      'GMT+03:00',
      '+3',
      '+0:00',
      '+18:30',
      '+19:00',
      '+23:59',
      'EST',
      'PST',
      'Mars/Olympus',
      'utc',
      'etc/utc',
      'US/eastern',
      'A'.repeat(65),
    ]

    accepted.forEach((timeZone) => {
      expect(isValidTimeZone(timeZone), timeZone).toBe(true)
    })
    rejected.forEach((timeZone) => {
      expect(isValidTimeZone(timeZone), timeZone).toBe(false)
    })
  })

  it('uses a saved time zone even when the host/browser time zone changes', () => {
    process.env.TZ = 'America/New_York'
    const hostZone = Intl.DateTimeFormat().resolvedOptions().timeZone

    expect(hostZone).toBe('America/New_York')

    const saved = makePreferences({
      timeZone: CASABLANCA,
      dateFormat: 'DMY_SLASH',
    })

    expect(saved.timeZone).toBe(CASABLANCA)
    expect(saved.sources.timeZone).toBe('personal')
    expect(saved.dateFormat).toBe('DMY_SLASH')
    expect(
      formatDateTimeValue('2026-06-30T23:30:00Z', saved)
    ).toBe('01/07/2026 12:30:00 AM')

    process.env.TZ = 'Asia/Tokyo'
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('Asia/Tokyo')
    expect(
      formatDateTimeValue('2026-06-30T23:30:00Z', saved)
    ).toBe('01/07/2026 12:30:00 AM')

    const unsaved = resolveRegionalPreferences(
      { timeZone: null },
      null,
      'en'
    )
    expect(unsaved.timeZone).toBe('Asia/Tokyo')
    expect(unsaved.sources.timeZone).toBe('system')
  })

  it('formats UTC instants at date boundaries in Casablanca and Istanbul', () => {
    const casablanca = makePreferences({
      timeZone: CASABLANCA,
      dateFormat: 'DMY_SLASH',
    })
    const istanbul = makePreferences({
      timeZone: ISTANBUL,
      dateFormat: 'DMY_SLASH',
    })

    // 2026-06-30T23:30Z is 2026-07-01 00:30 in Casablanca (UTC+1 in July 2026).
    expect(formatDateValue('2026-06-30T23:30:00Z', casablanca)).toBe(
      '01/07/2026'
    )
    expect(
      formatDateTimeValue('2026-06-30T23:30:00Z', casablanca)
    ).toBe('01/07/2026 12:30:00 AM')

    // 2026-07-01T21:30Z is 2026-07-02 00:30 in Istanbul (UTC+3).
    expect(formatDateValue('2026-07-01T21:30:00Z', istanbul)).toBe(
      '02/07/2026'
    )
    expect(
      formatDateTimeValue('2026-07-01T21:30:00Z', istanbul)
    ).toBe('02/07/2026 12:30:00 AM')

    // An offset-aware timestamp is parsed as an instant rather than wall time.
    expect(
      formatDateValue('2026-07-01T00:00:00+03:00', casablanca)
    ).toBe('30/06/2026')
    expect(
      formatDateValue('2026-06-30T22:00:00+00:00', istanbul)
    ).toBe('01/07/2026')

    // Legacy timezone-naive values are interpreted as wall-clock time in the
    // saved time zone and must not depend on the host time zone.
    process.env.TZ = 'America/Los_Angeles'
    expect(
      formatDateTimeValue('2026-07-01T00:30:00', casablanca)
    ).toBe('01/07/2026 12:30:00 AM')
    expect(
      formatDateTimeValue('2026-07-01T00:30:00', istanbul)
    ).toBe('01/07/2026 12:30:00 AM')
  })

  it('keeps date-only values as calendar dates without timezone shifts', () => {
    for (const timeZone of [
      CASABLANCA,
      ISTANBUL,
      'America/Los_Angeles',
      'UTC',
    ]) {
      const iso = makePreferences({ timeZone, dateFormat: 'ISO' })
      const dmy = makePreferences({ timeZone, dateFormat: 'DMY_SLASH' })
      const mdy = makePreferences({ timeZone, dateFormat: 'MDY_SLASH' })

      expect(parseTemporalValue('2026-07-01')).toMatchObject({
        kind: 'date-only',
        calendarDate: '2026-07-01',
      })
      expect(formatDateValue('2026-07-01', iso)).toBe('2026-07-01')
      expect(formatDateValue('2026-07-01', dmy)).toBe('01/07/2026')
      expect(formatDateValue('2026-07-01', mdy)).toBe('07/01/2026')
      expect(formatDateTimeValue('2026-07-01', iso)).toBe('2026-07-01')
      expect(formatDateTimeValue('2026-07-01', dmy)).toBe('01/07/2026')
      expect(formatReportCalendarDate('2026-07-01', iso)).toBe(
        '2026-07-01'
      )
    }

    expect(formatDateValue('2026-02-30', makePreferences())).toBe('')
    expect(formatDateTimeValue(null, makePreferences())).toBe('')
  })

  it('applies explicit date formats and locale defaults', () => {
    const iso = makePreferences({ dateFormat: 'ISO' })
    const dmy = makePreferences({ dateFormat: 'DMY_SLASH' })
    const mdy = makePreferences({ dateFormat: 'MDY_SLASH' })
    const localeDefault = makePreferences({
      dateFormat: null,
      language: 'fr',
    })

    expect(formatDateValue('2026-07-01T10:00:00Z', iso)).toBe(
      '2026-07-01'
    )
    expect(formatDateValue('2026-07-01T10:00:00Z', dmy)).toBe(
      '01/07/2026'
    )
    expect(formatDateValue('2026-07-01T10:00:00Z', mdy)).toBe(
      '07/01/2026'
    )
    expect(formatDateValue('2026-07-01T10:00:00Z', localeDefault)).toBe(
      '01/07/2026'
    )
    expect(
      formatDateValue('2026-07-01T10:00:00Z', {
        ...makePreferences(),
        dateFormat: null,
        language: 'ar',
      })
    ).toBe(
      new Intl.DateTimeFormat('ar', {
        timeZone: 'UTC',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
      }).format(new Date(Date.UTC(2026, 6, 1)))
    )
  })

  it('applies number, currency, and percent formats without changing locale symbols', () => {
    const commaDot = makePreferences({
      language: 'en',
      numberFormat: 'COMMA_DOT',
    })
    const dotComma = makePreferences({
      language: 'en',
      numberFormat: 'DOT_COMMA',
    })
    const spaceComma = makePreferences({
      language: 'en',
      numberFormat: 'SPACE_COMMA',
    })
    const localeDefault = makePreferences({
      language: 'fr',
      numberFormat: null,
    })
    const turkish = makePreferences({
      language: 'tr',
      numberFormat: 'DOT_COMMA',
    })

    expect(formatNumberValue(1234567.89, commaDot)).toBe('1,234,567.89')
    expect(formatNumberValue(1234567.89, dotComma)).toBe('1.234.567,89')
    expect(formatNumberValue(1234567.89, spaceComma)).toBe('1 234 567,89')
    expect(formatNumberValue(1234567.89, localeDefault)).toBe(
      new Intl.NumberFormat('fr').format(1234567.89)
    )

    expect(formatCurrencyValue(1234.5, commaDot)).toBe('$1,234.50')
    expect(formatCurrencyValue(1234.5, dotComma)).toBe('$1.234,50')
    expect(formatCurrencyValue(0, dotComma)).toBe('$0,00')
    expect(formatCurrencyValue('0', dotComma)).toBe('$0,00')
    expect(formatCurrencyValue(null, dotComma)).toBe('')
    expect(formatCurrencyValue(undefined, dotComma)).toBe('')
    expect(formatCurrencyValue('', dotComma)).toBe('')
    expect(formatCurrencyValue('   ', dotComma)).toBe('')
    expect(formatCurrencyValue(null, dotComma, { fallback: 'N/A' })).toBe(
      'N/A'
    )
    expect(formatPercentValue(12.5, commaDot)).toBe('12.50%')
    expect(formatPercentValue(12.5, dotComma)).toBe('12,50%')
    expect(formatPercentValue(12.5, turkish)).toBe('%12,50')
    expect(formatNumberValue(null, commaDot, { fallback: 'N/A' })).toBe(
      'N/A'
    )
    expect(formatPercentValue(null, commaDot, { fallback: '-' })).toBe('-')
    expect(formatNumberValue('not-a-number', dotComma, { fallback: '-' })).toBe(
      '-'
    )
  })

  it('computes zoned report bounds and calendar dates', () => {
    expect(toZonedStartOfDayIso('2026-07-01', CASABLANCA)).toBe(
      '2026-07-01T00:00:00+01:00'
    )
    expect(toZonedStartOfDayIso('2026-07-01', ISTANBUL)).toBe(
      '2026-07-01T00:00:00+03:00'
    )
    expect(toZonedStartOfDayIso('2026-07-01', 'UTC')).toBe(
      '2026-07-01T00:00:00Z'
    )
    expect(toZonedStartOfDayIso('2026-02-30', CASABLANCA)).toBeNull()
    expect(toZonedStartOfDayIso('not-a-date', CASABLANCA)).toBeNull()

    expect(getExclusiveEndDate('2026-07-31')).toBe('2026-08-01')
    expect(getExclusiveEndDate('2026-12-31')).toBe('2027-01-01')
    expect(getExclusiveEndDate('2028-02-28')).toBe('2028-02-29')
    expect(
      toZonedStartOfDayIso(getExclusiveEndDate('2026-07-31'), CASABLANCA)
    ).toBe('2026-08-01T00:00:00+01:00')

    const beforeMidnightInCasablanca = new Date('2026-07-01T21:30:00Z')
    expect(
      getTodayInTimeZone(CASABLANCA, beforeMidnightInCasablanca)
    ).toBe('2026-07-01')
    expect(getTodayInTimeZone(ISTANBUL, beforeMidnightInCasablanca)).toBe(
      '2026-07-02'
    )
    expect(getTodayInTimeZone('UTC', beforeMidnightInCasablanca)).toBe(
      '2026-07-01'
    )

    const afterMidnightInCasablanca = new Date('2026-06-30T23:30:00Z')
    expect(
      getTodayInTimeZone(CASABLANCA, afterMidnightInCasablanca)
    ).toBe('2026-07-01')
    expect(
      getFirstDayOfMonthInTimeZone(CASABLANCA, afterMidnightInCasablanca)
    ).toBe('2026-07-01')
    expect(
      getFirstDayOfMonthInTimeZone('UTC', afterMidnightInCasablanca)
    ).toBe('2026-06-01')

    const casablanca = makePreferences({
      timeZone: CASABLANCA,
      dateFormat: 'ISO',
    })
    const istanbul = makePreferences({
      timeZone: ISTANBUL,
      dateFormat: 'ISO',
    })

    expect(
      formatReportCalendarDate('2026-06-30T23:00:00Z', casablanca)
    ).toBe('2026-07-01')
    expect(
      formatReportCalendarDate('2026-07-31T23:00:00Z', casablanca, {
        shiftMs: -1,
      })
    ).toBe('2026-07-31')
    expect(
      formatReportCalendarDate('2026-07-01T21:30:00Z', istanbul)
    ).toBe('2026-07-02')
    expect(
      formatReportCalendarDate('2026-01-01T00:00:00', casablanca)
    ).toBe('2026-01-01')
  })

  it('uses the first valid instant when local midnight is skipped by DST', () => {
    const BEIRUT = 'Asia/Beirut'
    const HAVANA = 'America/Havana'

    // Beirut springs forward at 00:00 on 2026-03-29 to 01:00 (+03:00).
    const beirutBound = toZonedStartOfDayIso('2026-03-29', BEIRUT)

    expect(beirutBound).toBe('2026-03-29T01:00:00+03:00')
    expect(new Date(beirutBound).toISOString()).toBe(
      '2026-03-28T22:00:00.000Z'
    )
    // A record from the previous local day (23:30+02:00) is earlier than the
    // start bound and must not be pulled into the 29 March query.
    const previousDayRecord = new Date('2026-03-28T23:30:00+02:00')
    expect(previousDayRecord.getTime()).toBeLessThan(
      new Date(beirutBound).getTime()
    )
    expect(
      getTodayInTimeZone(BEIRUT, new Date(beirutBound))
    ).toBe('2026-03-29')
    expect(
      formatReportCalendarDate(beirutBound, makePreferences({
        timeZone: BEIRUT,
        dateFormat: 'ISO',
      }))
    ).toBe('2026-03-29')

    // The exclusive next-day bound is normal midnight on 30 March.
    expect(toZonedStartOfDayIso('2026-03-30', BEIRUT)).toBe(
      '2026-03-30T00:00:00+03:00'
    )
    expect(
      toZonedStartOfDayIso(getExclusiveEndDate('2026-03-29'), BEIRUT)
    ).toBe('2026-03-30T00:00:00+03:00')

    // Havana also skips midnight on 2026-03-08 and repeats it on 2026-11-01.
    expect(toZonedStartOfDayIso('2026-03-08', HAVANA)).toBe(
      '2026-03-08T01:00:00-04:00'
    )
    expect(toZonedStartOfDayIso('2026-11-01', HAVANA)).toBe(
      '2026-11-01T00:00:00-04:00'
    )
    expect(
      new Date(toZonedStartOfDayIso('2026-11-01', HAVANA)).toISOString()
    ).toBe('2026-11-01T04:00:00.000Z')
    expect(
      getTodayInTimeZone(HAVANA, new Date('2026-03-08T05:00:00Z'))
    ).toBe('2026-03-08')
    expect(
      getTodayInTimeZone(HAVANA, new Date('2026-03-08T04:59:59Z'))
    ).toBe('2026-03-07')
  })

  it('exposes the same behavior through createFormatters', () => {
    const formatters = createFormatters(
      makePreferences({
        timeZone: CASABLANCA,
        dateFormat: 'DMY_SLASH',
        numberFormat: 'DOT_COMMA',
      })
    )

    expect(formatters.formatDate('2026-06-30T23:30:00Z')).toBe(
      '01/07/2026'
    )
    expect(formatters.formatDateTime('2026-06-30T23:30:00Z')).toBe(
      '01/07/2026 12:30:00 AM'
    )
    expect(formatters.formatNumber(1234.5)).toBe('1.234,5')
    expect(formatters.toStartOfDayIso('2026-07-01')).toBe(
      '2026-07-01T00:00:00+01:00'
    )
    expect(formatters.toReportDate('2026-06-30T23:00:00Z')).toBe(
      '2026-07-01'
    )
    expect(formatters.getCalendarDate('2026-06-30T23:00:00Z')).toBe(
      '2026-07-01'
    )
    expect(
      formatters.getToday(new Date('2026-07-01T21:30:00Z'))
    ).toBe('2026-07-01')
  })
})
