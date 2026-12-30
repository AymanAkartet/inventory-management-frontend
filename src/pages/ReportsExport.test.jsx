import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../i18n'
import Reports from './Reports'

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

const pendingPromise = () => new Promise(() => {})

const financialReport = {
  startDate: '2026-01-01T00:00:00',
  endDate: '2026-02-01T00:00:00',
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
  generatedAt: '2026-01-15T10:00:00',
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

describe('Reports exports', () => {
  beforeEach(() => {
    vi.resetAllMocks()

    window.URL.createObjectURL = vi.fn(() => 'blob:mock-export')
    window.URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
      () => {}
    )

    getFinancialReport.mockImplementation(pendingPromise)
    getDetailedSalesReport.mockImplementation(pendingPromise)
    getInventoryValuationReport.mockImplementation(pendingPromise)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('keeps financial PDF and Excel exports using the existing API functions', async () => {
    const user = userEvent.setup()

    getFinancialReport.mockResolvedValue(financialReport)
    exportFinancialReportPdf.mockResolvedValue(
      new Blob(['pdf-content'], { type: 'application/pdf' })
    )
    exportFinancialReportExcel.mockResolvedValue(
      new Blob(['excel-content'], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
    )

    render(<Reports />)

    expect(
      await screen.findByRole('button', { name: /export pdf/i })
    ).toBeEnabled()
    expect(
      screen.getByRole('button', { name: /export excel/i })
    ).toBeEnabled()

    await user.click(
      screen.getByRole('button', { name: /export pdf/i })
    )
    await waitFor(() => {
      expect(exportFinancialReportPdf).toHaveBeenCalledWith(
        '2026-01-01T00:00:00',
        '2026-02-01T00:00:00',
        {
          calendarStartDate: '2026-01-01',
          calendarEndDate: '2026-01-31',
          timeZone: 'UTC',
        }
      )
    })

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /export pdf/i })
      ).toBeEnabled()
    })

    await user.click(
      screen.getByRole('button', { name: /export excel/i })
    )
    await waitFor(() => {
      expect(exportFinancialReportExcel).toHaveBeenCalledWith(
        '2026-01-01T00:00:00',
        '2026-02-01T00:00:00',
        {
          calendarStartDate: '2026-01-01',
          calendarEndDate: '2026-01-31',
          timeZone: 'UTC',
        }
      )
    })

    expect(window.URL.createObjectURL).toHaveBeenCalledWith(
      expect.any(Blob)
    )
    expect(
      HTMLAnchorElement.prototype.click
    ).toHaveBeenCalled()
  })

  it('keeps inventory valuation PDF and Excel exports using the existing API functions', async () => {
    const user = userEvent.setup()

    getInventoryValuationReport.mockResolvedValue(inventoryValuation)
    exportInventoryValuationPdf.mockResolvedValue(
      new Blob(['pdf-content'], { type: 'application/pdf' })
    )
    exportInventoryValuationExcel.mockResolvedValue(
      new Blob(['excel-content'], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
    )

    render(<Reports />)

    expect(
      await screen.findByRole('button', { name: /export pdf/i })
    ).toBeEnabled()
    expect(
      screen.getByRole('button', { name: /export excel/i })
    ).toBeEnabled()

    await user.click(
      screen.getByRole('button', { name: /export pdf/i })
    )
    await waitFor(() => {
      expect(exportInventoryValuationPdf).toHaveBeenCalledWith({
        calendarDate: '2026-01-15',
        timeZone: 'UTC',
      })
    })

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /export pdf/i })
      ).toBeEnabled()
    })

    await user.click(
      screen.getByRole('button', { name: /export excel/i })
    )
    await waitFor(() => {
      expect(exportInventoryValuationExcel).toHaveBeenCalledWith({
        calendarDate: '2026-01-15',
        timeZone: 'UTC',
      })
    })

    expect(getFinancialReport).toHaveBeenCalled()
    expect(getDetailedSalesReport).toHaveBeenCalled()
  })
})
