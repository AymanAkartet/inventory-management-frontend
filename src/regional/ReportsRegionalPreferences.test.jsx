import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage } from '../i18n'
import Reports from '../pages/Reports'
import { RegionalPreferencesContext } from './RegionalPreferencesContext'
import {
  resolveRegionalPreferences,
} from './regionalPreferences'

vi.mock('../api/api', () => ({
  getFinancialReport: vi.fn(),
  getDetailedSalesReport: vi.fn(),
  getInventoryValuationReport: vi.fn(),
  exportFinancialReportPdf: vi.fn(),
  exportFinancialReportExcel: vi.fn(),
  exportInventoryValuationPdf: vi.fn(),
  exportInventoryValuationExcel: vi.fn(),
}))

import {
  exportFinancialReportExcel,
  exportFinancialReportPdf,
  exportInventoryValuationExcel,
  exportInventoryValuationPdf,
  getDetailedSalesReport,
  getFinancialReport,
  getInventoryValuationReport,
} from '../api/api'

const MIME_XLSX =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

const financialReport = {
  startDate: '2026-06-30T23:00:00Z',
  endDate: '2026-07-31T23:00:00Z',
  totalRevenue: 1000,
  totalCogs: 600,
  grossProfit: 400,
  profitMargin: 40,
  totalSales: 2,
  unitsSold: 5,
  averageOrderValue: 500,
  costDataComplete: true,
  salesWithoutCompletionDate: 0,
  missingHistoricalCosts: 0,
}

const inventoryValuation = {
  generatedAt: '2026-06-30T23:30:00Z',
  dataComplete: true,
  totalInventoryValue: 5000,
  potentialRevenue: 8000,
  potentialGrossProfit: 3000,
  potentialProfitMargin: 37.5,
  totalStockUnits: 40,
  totalProducts: 8,
  inStockProducts: 7,
  outOfStockProducts: 1,
  productsWithInvalidCost: 0,
  productsWithInvalidSellingPrice: 0,
  productsWithInvalidQuantity: 0,
  knownInventoryValue: 5000,
  knownPotentialRevenue: 8000,
}

const detailedSalesReport = {
  startDate: '2026-06-30T23:00:00Z',
  endDate: '2026-07-31T23:00:00Z',
  totalRevenue: 1000,
  totalCogs: 600,
  grossProfit: 400,
  profitMargin: 40,
  totalSales: 2,
  unitsSold: 5,
  totalSaleItems: 1,
  costDataComplete: true,
  salesWithoutCompletionDate: 0,
  missingHistoricalCosts: 0,
  knownCogs: 600,
  items: [
    {
      saleItemId: 1,
      saleId: 10,
      customerName: 'Jane Buyer',
      completedAt: '2026-06-30T23:30:00Z',
      productName: 'Cordless Drill',
      sku: 'DRILL-001',
      quantity: 2,
      unitPrice: 120,
      unitCost: 80,
      revenue: 240,
      totalCost: 160,
      grossProfit: 80,
      profitMargin: 33.33,
    },
  ],
}

function renderReportsWithPreferences(rawPreferences) {
  const effective = resolveRegionalPreferences(rawPreferences, null, 'en')

  return render(
    <RegionalPreferencesContext.Provider
      value={{
        rawPreferences,
        personalPreferences: rawPreferences,
        effective,
        status: 'loaded',
        loading: false,
        error: null,
      }}
    >
      <Reports />
    </RegionalPreferencesContext.Provider>
  )
}

async function waitForReportsLoaded() {
  await screen.findByText('Jane Buyer')
  await screen.findByText('Financial Overview')
  await screen.findByText(/Inventory Valuation/i)
}

describe('Reports with saved regional preferences', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    await changeLanguage('en')

    getFinancialReport.mockResolvedValue(financialReport)
    getDetailedSalesReport.mockResolvedValue(detailedSalesReport)
    getInventoryValuationReport.mockResolvedValue(inventoryValuation)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('renders report periods, timestamps, and numbers using saved preferences', async () => {
    renderReportsWithPreferences({
      language: 'EN',
      timeZone: 'Africa/Casablanca',
      dateFormat: 'DMY_SLASH',
      numberFormat: 'DOT_COMMA',
    })

    await waitForReportsLoaded()

    const summaries = Array.from(
      document.querySelectorAll('.reports-period-summary')
    ).map((node) =>
      Array.from(node.querySelectorAll('bdi')).map((item) => item.textContent)
    )

    // Financial and detailed periods end at the exclusive end stored in UTC:
    // 2026-07-31T23:00Z is 2026-08-01 00:00 in Casablanca, so the inclusive
    // displayed end date must be 2026-07-31.
    expect(summaries[0]).toEqual(['01/07/2026', '31/07/2026'])
    expect(summaries[1]).toEqual([
      '01/07/2026 12:30:00 AM',
    ])
    expect(summaries[2]).toEqual(['01/07/2026', '31/07/2026'])

    expect(
      screen.getAllByText('01/07/2026 12:30:00 AM').length
    ).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText('1.000,00').length).toBeGreaterThan(0)
    expect(screen.getAllByText('40,00%').length).toBeGreaterThan(0)
    expect(screen.queryByText('1,234.5')).toBeNull()
  })

  it('computes default report filters in the saved timezone at UTC boundaries', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-06-30T21:30:00Z'))

    const casablanca = renderReportsWithPreferences({
      language: 'EN',
      timeZone: 'Africa/Casablanca',
      dateFormat: 'ISO',
      numberFormat: 'COMMA_DOT',
    })

    await waitFor(() => {
      expect(getFinancialReport).toHaveBeenLastCalledWith(
        '2026-06-01T00:00:00+01:00',
        '2026-07-01T00:00:00+01:00'
      )
      expect(getDetailedSalesReport).toHaveBeenLastCalledWith(
        '2026-06-01T00:00:00+01:00',
        '2026-07-01T00:00:00+01:00'
      )
      expect(getInventoryValuationReport).toHaveBeenCalledTimes(1)
    })

    expect(
      screen.getByLabelText('Start Date', { selector: '#report-start-date' })
    ).toHaveValue('2026-06-01')
    expect(
      screen.getByLabelText('End Date', { selector: '#report-end-date' })
    ).toHaveValue('2026-06-30')

    casablanca.unmount()

    getFinancialReport.mockClear()
    getDetailedSalesReport.mockClear()
    getInventoryValuationReport.mockClear()

    renderReportsWithPreferences({
      language: 'EN',
      timeZone: 'Europe/Istanbul',
      dateFormat: 'ISO',
      numberFormat: 'COMMA_DOT',
    })

    // Same instant is already 2026-07-01 00:30 in Istanbul (UTC+3).
    await waitFor(() => {
      expect(getFinancialReport).toHaveBeenLastCalledWith(
        '2026-07-01T00:00:00+03:00',
        '2026-07-02T00:00:00+03:00'
      )
      expect(getDetailedSalesReport).toHaveBeenLastCalledWith(
        '2026-07-01T00:00:00+03:00',
        '2026-07-02T00:00:00+03:00'
      )
      expect(getInventoryValuationReport).toHaveBeenCalledTimes(1)
    })

    expect(
      screen.getByLabelText('Start Date', { selector: '#report-start-date' })
    ).toHaveValue('2026-07-01')
    expect(
      screen.getByLabelText('End Date', { selector: '#report-end-date' })
    ).toHaveValue('2026-07-01')
  })

  it('sends offset-aware bounds and keeps report end dates exclusive when filters change', async () => {
    const user = userEvent.setup()

    renderReportsWithPreferences({
      language: 'EN',
      timeZone: 'Africa/Casablanca',
      dateFormat: 'ISO',
      numberFormat: 'COMMA_DOT',
    })

    await waitForReportsLoaded()

    const forms = document.querySelectorAll('.reports-filter-panel')
    const financialForm = forms[0]
    const detailedForm = forms[1]

    fireEvent.change(
      within(financialForm).getByLabelText('Start Date'),
      { target: { value: '2026-07-01' } }
    )
    fireEvent.change(
      within(financialForm).getByLabelText('End Date'),
      { target: { value: '2026-07-31' } }
    )
    await user.click(
      within(financialForm).getByRole('button', {
        name: 'Generate Report',
      })
    )

    await waitFor(() => {
      expect(getFinancialReport).toHaveBeenLastCalledWith(
        '2026-07-01T00:00:00+01:00',
        '2026-08-01T00:00:00+01:00'
      )
    })
    await waitFor(() => {
      expect(
        within(financialForm).getByRole('button', {
          name: 'Generate Report',
        })
      ).toBeEnabled()
    })

    fireEvent.change(
      within(detailedForm).getByLabelText('Start Date'),
      { target: { value: '2026-07-10' } }
    )
    fireEvent.change(
      within(detailedForm).getByLabelText('End Date'),
      { target: { value: '2026-07-20' } }
    )
    await user.click(
      within(detailedForm).getByRole('button', {
        name: 'Generate Report',
      })
    )

    await waitFor(() => {
      expect(getDetailedSalesReport).toHaveBeenLastCalledWith(
        '2026-07-10T00:00:00+01:00',
        '2026-07-21T00:00:00+01:00'
      )
    })
  })

  it('names exported files from calendar dates in the saved timezone', async () => {
    const user = userEvent.setup()
    const downloads = []

    window.URL.createObjectURL = vi.fn(() => 'blob:mock-export')
    window.URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
      function recordDownload() {
        downloads.push(this.download)
      }
    )

    exportFinancialReportExcel.mockResolvedValue(
      new Blob(['excel-content'], { type: MIME_XLSX })
    )
    exportInventoryValuationPdf.mockResolvedValue(
      new Blob(['pdf-content'], { type: 'application/pdf' })
    )
    exportFinancialReportPdf.mockResolvedValue(
      new Blob(['pdf-content'], { type: 'application/pdf' })
    )
    exportInventoryValuationExcel.mockResolvedValue(
      new Blob(['excel-content'], { type: MIME_XLSX })
    )

    renderReportsWithPreferences({
      language: 'EN',
      timeZone: 'Africa/Casablanca',
      dateFormat: 'DMY_SLASH',
      numberFormat: 'COMMA_DOT',
    })

    await waitForReportsLoaded()

    const excelButtons = screen.getAllByRole('button', {
      name: /export excel/i,
    })
    const pdfButtons = screen.getAllByRole('button', {
      name: /export pdf/i,
    })

    expect(excelButtons).toHaveLength(2)
    expect(pdfButtons).toHaveLength(2)

    await user.click(excelButtons[0])

    await waitFor(() => {
      expect(exportFinancialReportExcel).toHaveBeenCalledWith(
        '2026-06-30T23:00:00Z',
        '2026-07-31T23:00:00Z',
        {
          calendarStartDate: '2026-07-01',
          calendarEndDate: '2026-07-31',
          timeZone: 'Africa/Casablanca',
        }
      )
      expect(downloads).toContain(
        'financial-report-2026-07-01-until-2026-07-31.xlsx'
      )
    })

    await waitFor(() => {
      expect(excelButtons[0]).toBeEnabled()
    })

    await user.click(pdfButtons[1])

    await waitFor(() => {
      expect(exportInventoryValuationPdf).toHaveBeenCalledWith({
        calendarDate: '2026-07-01',
        timeZone: 'Africa/Casablanca',
      })
      expect(downloads).toContain('inventory-valuation-2026-07-01.pdf')
    })
  })

  it('does not let a host timezone change alter report defaults for a saved timezone', async () => {
    const originalTz = process.env.TZ

    try {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-06-30T21:30:00Z'))
      process.env.TZ = 'America/Los_Angeles'

      renderReportsWithPreferences({
        language: 'EN',
        timeZone: 'Africa/Casablanca',
        dateFormat: 'ISO',
        numberFormat: 'COMMA_DOT',
      })

      await waitFor(() => {
        expect(getFinancialReport).toHaveBeenLastCalledWith(
          '2026-06-01T00:00:00+01:00',
          '2026-07-01T00:00:00+01:00'
        )
      })

      process.env.TZ = 'Asia/Tokyo'

      expect(
        screen.getByLabelText('Start Date', {
          selector: '#report-start-date',
        })
      ).toHaveValue('2026-06-01')
      expect(
        screen.getByLabelText('End Date', {
          selector: '#report-end-date',
        })
      ).toHaveValue('2026-06-30')
    } finally {
      if (originalTz === undefined) {
        delete process.env.TZ
      } else {
        process.env.TZ = originalTz
      }
    }
  })
})
