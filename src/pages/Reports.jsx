
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  getFinancialReport,
  getDetailedSalesReport,
  getInventoryValuationReport,
  exportFinancialReportPdf,
  exportFinancialReportExcel,
  exportInventoryValuationPdf,
  exportInventoryValuationExcel,
} from '../api/api'

import {
  BarChart3,
  CalendarDays,
  Wallet,
  Package,
  TrendingUp,
  Percent,
  ShoppingBag,
  Boxes,
  Receipt,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  FileText,
  FileSpreadsheet,
  Search,
} from 'lucide-react'


import { useRegionalFormatters } from '../regional/RegionalPreferencesContext'
import { getExclusiveEndDate } from '../regional/regionalPreferences'

// =============================
// Shared Report Formatters
// =============================

function useReportFormatters() {
  const { t } = useTranslation()
  const {
    formatNumber: formatNumberBase,
    formatPercent: formatPercentBase,
    ...formatters
  } = useRegionalFormatters()
  const fallback = t('reports.notAvailable')

  return {
    ...formatters,
    formatMoney: (value) =>
      formatNumberBase(value, {
        fallback,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    formatNumber: (value) => formatNumberBase(value, { fallback }),
    formatPercent: (value) => formatPercentBase(value, { fallback }),
  }
}
// =============================
// Reusable KPI Card
// =============================

function ReportCard({
  title,
  value,
  description,
  icon: Icon,
  variant = 'default',
  numeric = true,
}) {
  return (
    <div className={`report-card report-card--${variant}`}>
      <div className="report-card-header">
        <span className="report-card-title">
          {title}
        </span>

        <div className="report-card-icon">
          <Icon size={21} aria-hidden="true" />
        </div>
      </div>

      <div className="report-card-value">
        {numeric ? <bdi dir="ltr">{value}</bdi> : value}
      </div>

      <p className="report-card-description">
        {description}
      </p>
    </div>
  )
}
// =============================
// Financial Comparison Chart
// =============================

function FinancialChart({ report }) {
  const { t } = useTranslation()
  const { formatMoney } = useReportFormatters()

  const metrics = [
    {
      label: t('reports.charts.financialOverview.revenue'),
      value: report.totalRevenue,
      className: 'revenue',
    },
    {
      label: t('reports.charts.financialOverview.cogs'),
      value: report.totalCogs,
      className: 'cogs',
    },
    {
      label: t('reports.charts.financialOverview.grossProfit'),
      value: report.grossProfit,
      className:
        report.grossProfit < 0 ? 'loss' : 'profit',
    },
  ]

  const maxValue = Math.max(
    1,
    ...metrics.map((metric) =>
      Math.abs(Number(metric.value ?? 0))
    )
  )

  return (
    <section className="report-panel">
      <div className="report-panel-header">
        <div>
          <h2>{t('reports.charts.financialOverview.title')}</h2>
          <p>{t('reports.charts.financialOverview.subtitle')}</p>
        </div>

        <BarChart3 size={22} aria-hidden="true" />
      </div>

      <div className="report-comparison-chart">
        {metrics.map((metric) => {
          const formattedValue = formatMoney(metric.value)

          return (
            <div
              className="report-chart-row"
              key={metric.className}
              title={`${metric.label}: ${formattedValue}`}
            >
              <div className="report-chart-label">
                <span>{metric.label}</span>

                <strong>
                  <bdi dir="ltr">{formattedValue}</bdi>
                </strong>
              </div>

              <div className="report-chart-track">
                {metric.value !== null &&
                  metric.value !== undefined && (
                    <div
                      className={
                        `report-chart-bar ${metric.className}`
                      }
                      style={{
                        width: `${
                          (Math.abs(Number(metric.value)) /
                            maxValue) *
                          100
                        }%`,
                      }}
                    />
                  )}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}// =============================
// Revenue Breakdown
// =============================

function RevenueBreakdown({ report }) {
  const { t } = useTranslation()
  const { formatMoney, formatPercent } = useReportFormatters()

  const revenue = Number(report.totalRevenue ?? 0)
  const cogs = Number(report.totalCogs ?? 0)
  const profit = Number(report.grossProfit ?? 0)

  const canShowBreakdown =
    report.costDataComplete &&
    report.totalCogs !== null &&
    report.grossProfit !== null &&
    revenue > 0 &&
    cogs >= 0 &&
    profit >= 0

  const profitShare = canShowBreakdown
    ? (profit / revenue) * 100
    : 0
  const formattedMargin = formatPercent(report.profitMargin)

  return (
    <section className="report-panel">
      <div className="report-panel-header">
        <div>
          <h2>{t('reports.charts.revenueBreakdown.title')}</h2>
          <p>{t('reports.charts.revenueBreakdown.subtitle')}</p>
        </div>

        <Percent size={22} aria-hidden="true" />
      </div>

      {canShowBreakdown ? (
        <div className="report-breakdown-content">
          <div
            className="report-donut"
            title={`${t('reports.charts.revenueBreakdown.grossMargin')}: ${formattedMargin}`}
            style={{
              background: `conic-gradient(
                #d4af37 0% ${profitShare}%,
                #55555f ${profitShare}% 100%
              )`,
            }}
          >
            <div className="report-donut-center">
              <strong>
                <bdi dir="ltr">{formattedMargin}</bdi>
              </strong>

              <span>{t('reports.charts.revenueBreakdown.grossMargin')}</span>
            </div>
          </div>

          <div className="report-breakdown-legend">
            <div className="report-legend-item">
              <span className="report-legend-dot profit" />

              <div>
                <span>{t('reports.charts.revenueBreakdown.grossProfit')}</span>
                <strong>
                  <bdi dir="ltr">{formatMoney(profit)}</bdi>
                </strong>
              </div>
            </div>

            <div className="report-legend-item">
              <span className="report-legend-dot cogs" />

              <div>
                <span>{t('reports.charts.revenueBreakdown.costOfGoodsSold')}</span>
                <strong>
                  <bdi dir="ltr">{formatMoney(cogs)}</bdi>
                </strong>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="report-chart-empty">
          <AlertTriangle size={24} aria-hidden="true" />

          <p>
            {!report.costDataComplete
              ? t('reports.charts.empty.incompleteCostData')
              : revenue <= 0
                ? t('reports.charts.empty.noPositiveRevenue')
                : t('reports.charts.empty.unavailable')}
          </p>
        </div>
      )}
    </section>
  )
}// =============================
// Main Reports Page
// =============================

function InventoryValuation() {
  const { t } = useTranslation()
  const {
    preferences,
    formatMoney,
    formatNumber,
    formatPercent,
    formatDateTime,
    getToday,
    getCalendarDate,
  } = useReportFormatters()

  const resolveMessage = (feedback) => {
    if (!feedback) return ''
    return feedback.key
      ? t(feedback.key, feedback.values)
      : feedback.message
  }

  const [inventory, setInventory] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [exporting, setExporting] = useState(null)
  const [exportError, setExportError] = useState(null)

  const fetchInventory = async () => {
    try {
      setLoading(true)
      setError(null)

      const data = await getInventoryValuationReport()

      setInventory(data)
    } catch (err) {
      console.error('Inventory valuation error:', err)

      const message = err.response?.data?.message

      setError(
        message
          ? { message }
          : { key: 'reports.errors.inventory' }
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true

    const loadInitialInventory = async () => {
      try {
        const data = await getInventoryValuationReport()

        if (active) setInventory(data)
      } catch (err) {
        console.error('Inventory valuation error:', err)

        const message = err.response?.data?.message

        if (active) {
          setError(
            message
              ? { message }
              : { key: 'reports.errors.inventory' }
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadInitialInventory()

    return () => {
      active = false
    }
  }, [])

  const handleInventoryExport = async (format) => {
    if (!inventory || loading || exporting) return

    if (format !== 'pdf' && format !== 'excel') return

    setExporting(format)
    setExportError(null)

    let url = null
    let link = null

    try {
      const isPdf = format === 'pdf'
      const date =
        getCalendarDate(inventory.generatedAt) || getToday()
      const exportMetadata = {
        calendarDate: date,
        timeZone: preferences.timeZone,
      }

      const blob = isPdf
        ? await exportInventoryValuationPdf(exportMetadata)
        : await exportInventoryValuationExcel(exportMetadata)

      const expectedType = isPdf
        ? 'application/pdf'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

      if (
        !(blob instanceof Blob) ||
        blob.size === 0 ||
        blob.type !== expectedType
      ) {
        throw { key: 'reports.export.invalidFile' }
      }

      const extension = isPdf ? 'pdf' : 'xlsx'

      url = window.URL.createObjectURL(blob)

      link = document.createElement('a')
      link.href = url
      link.download = `inventory-valuation-${date}.${extension}`

      document.body.appendChild(link)
      link.click()

    } catch (err) {
      console.error('Inventory export error:', err)

      let feedback = err?.key
        ? { key: err.key }
        : err?.message
          ? { message: err.message }
          : { key: 'reports.export.failedGeneric' }

      if (err?.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text()
          const data = JSON.parse(text)

          if (typeof data.message === 'string') {
            feedback = { message: data.message }
          }
        } catch {
          // Keep the original error message.
        }
      }

      setExportError(feedback)

    } finally {
      if (link) link.remove()

      if (url) {
        setTimeout(() => {
          window.URL.revokeObjectURL(url)
        }, 1000)
      }

      setExporting(null)
    }
  }



  const getProfitVariant = (value) => {
    if (value == null) return 'default'
    return value < 0 ? 'danger' : 'success'
  }

  return (
    <section
      className="report-panel"
      style={{ marginBlockStart: '32px' }}
    >
      <div className="report-panel-header">
        <div>
          <h2>{t('reports.inventory.title')}</h2>
          <p>{t('reports.inventory.subtitle')}</p>
        </div>

        <button
          type="button"
          className="reports-reset-btn"
          onClick={fetchInventory}
          disabled={loading || Boolean(exporting)}
        >
          <RefreshCw
            size={17}
            className={loading ? 'reports-spinner' : ''}
            aria-hidden="true"
          />

          {loading ? t('common.loading') : t('reports.actions.refresh')}
        </button>
      </div>

      {loading && (
        <div className="reports-loading" role="status">
          <RefreshCw
            size={30}
            className="reports-spinner"
            aria-hidden="true"
          />

          <p>{t('reports.loading.inventory')}</p>
        </div>
      )}

      {error && (
        <div className="reports-error" role="alert">
          <AlertTriangle size={22} aria-hidden="true" />
          <p>{resolveMessage(error)}</p>
        </div>
      )}

      {!loading && !error && inventory && (
        <>
          <div className="reports-period-summary">
            <CalendarDays size={17} aria-hidden="true" />

            <span>
              {t('reports.inventory.snapshot')} —{' '}
              <bdi dir="ltr">
                {formatDateTime(inventory.generatedAt)}
              </bdi>
            </span>
          </div>

          <div className="reports-export-actions">

            <button
              type="button"
              className="reports-export-btn reports-export-pdf"
              onClick={() => handleInventoryExport('pdf')}
              disabled={loading || Boolean(exporting)}
            >
              <FileText size={18} aria-hidden="true" />

              {exporting === 'pdf'
                ? t('reports.actions.exportingPdf')
                : t('reports.actions.exportPdf')}
            </button>

            <button
              type="button"
              className="reports-export-btn reports-export-excel"
              onClick={() => handleInventoryExport('excel')}
              disabled={loading || Boolean(exporting)}
            >
              <FileSpreadsheet size={18} aria-hidden="true" />

              {exporting === 'excel'
                ? t('reports.actions.exportingExcel')
                : t('reports.actions.exportExcel')}
            </button>

          </div>

          {exportError && (
            <div
              className="reports-error reports-export-error"
              role="alert"
            >
              <AlertTriangle size={22} aria-hidden="true" />
              <p>{resolveMessage(exportError)}</p>
            </div>
          )}



          {!inventory.dataComplete && (
            <div className="reports-warning">
              <AlertTriangle size={23} aria-hidden="true" />

              <div>
                <h3>{t('reports.warnings.inventoryTitle')}</h3>

                <p>
                  {t('reports.warnings.invalidCost')}{' '}
                  <bdi dir="ltr">
                    {formatNumber(
                      inventory.productsWithInvalidCost
                    )}
                  </bdi>
                </p>

                <p>
                  {t('reports.warnings.invalidSellingPrice')}{' '}
                  <bdi dir="ltr">
                    {formatNumber(
                      inventory.productsWithInvalidSellingPrice
                    )}
                  </bdi>
                </p>

                <p>
                  {t('reports.warnings.invalidQuantity')}{' '}
                  <bdi dir="ltr">
                    {formatNumber(
                      inventory.productsWithInvalidQuantity
                    )}
                  </bdi>
                </p>

                <p>
                  {t('reports.warnings.knownInventoryValue')}{' '}
                  <bdi dir="ltr">
                    {formatMoney(
                      inventory.knownInventoryValue
                    )}
                  </bdi>
                </p>

                <p>
                  {t('reports.warnings.knownPotentialRevenue')}{' '}
                  <bdi dir="ltr">
                    {formatMoney(
                      inventory.knownPotentialRevenue
                    )}
                  </bdi>
                </p>

                <p>
                  {t('reports.warnings.unavailableTotals', {
                    value: t('reports.notAvailable'),
                  })}
                </p>
              </div>
            </div>
          )}

          <div className="reports-kpi-grid">

            <ReportCard
              title={t('reports.inventory.kpi.totalInventoryValue.title')}
              value={formatMoney(
                inventory.totalInventoryValue
              )}
              description={t(
                'reports.inventory.kpi.totalInventoryValue.description'
              )}
              icon={Wallet}
              variant="gold"
            />

            <ReportCard
              title={t('reports.inventory.kpi.potentialRevenue.title')}
              value={formatMoney(
                inventory.potentialRevenue
              )}
              description={t(
                'reports.inventory.kpi.potentialRevenue.description'
              )}
              icon={TrendingUp}
              variant="gold"
            />

            <ReportCard
              title={t('reports.inventory.kpi.potentialGrossProfit.title')}
              value={formatMoney(
                inventory.potentialGrossProfit
              )}
              description={t(
                'reports.inventory.kpi.potentialGrossProfit.description'
              )}
              icon={BarChart3}
              variant={getProfitVariant(
                inventory.potentialGrossProfit
              )}
            />

            <ReportCard
              title={t('reports.inventory.kpi.potentialProfitMargin.title')}
              value={formatPercent(
                inventory.potentialProfitMargin
              )}
              description={t(
                'reports.inventory.kpi.potentialProfitMargin.description'
              )}
              icon={Percent}
              variant={getProfitVariant(
                inventory.potentialProfitMargin
              )}
            />

            <ReportCard
              title={t('reports.inventory.kpi.totalStockUnits.title')}
              value={formatNumber(
                inventory.totalStockUnits
              )}
              description={t(
                'reports.inventory.kpi.totalStockUnits.description'
              )}
              icon={Boxes}
            />

            <ReportCard
              title={t('dashboard.stats.totalProducts')}
              value={formatNumber(
                inventory.totalProducts
              )}
              description={t(
                'reports.inventory.kpi.totalProducts.description'
              )}
              icon={Package}
            />

            <ReportCard
              title={t('reports.inventory.kpi.inStockProducts.title')}
              value={formatNumber(
                inventory.inStockProducts
              )}
              description={t(
                'reports.inventory.kpi.inStockProducts.description'
              )}
              icon={ShoppingBag}
              variant="success"
            />

            <ReportCard
              title={t('reports.inventory.kpi.outOfStockProducts.title')}
              value={formatNumber(
                inventory.outOfStockProducts
              )}
              description={t(
                'reports.inventory.kpi.outOfStockProducts.description'
              )}
              icon={AlertTriangle}
              variant={
                inventory.outOfStockProducts > 0
                  ? 'danger'
                  : 'default'
              }
            />

          </div>

          <div className="reports-footer">
            {inventory.dataComplete ? (
              <ShieldCheck size={19} aria-hidden="true" />
            ) : (
              <AlertTriangle size={19} aria-hidden="true" />
            )}

            <span>
              {t('reports.quality.label')}{' '}
              {inventory.dataComplete
                ? t('reports.quality.complete')
                : t('reports.quality.incomplete')}
            </span>
          </div>

          <div className="reports-footer">
            <Receipt size={17} aria-hidden="true" />

            <span>
              {t('reports.inventory.footerEstimate')}
            </span>
          </div>
        </>
      )}
    </section>
  )
}

function DetailedSalesReport() {
  const { t } = useTranslation()
  const {
    formatMoney,
    formatNumber,
    formatPercent,
    formatDate,
    formatDateTime,
    getToday,
    getFirstDayOfMonth,
    toStartOfDayIso,
    toReportDate,
  } = useReportFormatters()

  const resolveMessage = (feedback) => {
    if (!feedback) return ''
    return feedback.key
      ? t(feedback.key, feedback.values)
      : feedback.message
  }

  const [report, setReport] = useState(null)
  const [startDate, setStartDate] = useState(() => getFirstDayOfMonth())
  const [endDate, setEndDate] = useState(() => getToday())

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState('')

  const fetchDetailedSales = async (from, to) => {
    if (!from || !to) {
      setError({ key: 'reports.validation.selectBothDates' })
      setLoading(false)
      return
    }

    if (from > to) {
      setError({ key: 'reports.validation.startAfterEnd' })
      setLoading(false)
      return
    }

    const formattedStartDate = toStartOfDayIso(from)
    const formattedEndDate = toStartOfDayIso(
      getExclusiveEndDate(to)
    )

    if (!formattedStartDate || !formattedEndDate) {
      setError({ key: 'reports.validation.selectBothDates' })
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError(null)
      setReport(null)

      const data = await getDetailedSalesReport(
        formattedStartDate,
        formattedEndDate
      )

      setReport(data)
    } catch (err) {
      console.error('Detailed sales report error:', err)

      const message = err.response?.data?.message

      setError(
        message
          ? { message }
          : { key: 'reports.errors.detailedSales' }
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true

    const loadInitialDetailedSales = async () => {
      const from = getFirstDayOfMonth()
      const to = getToday()

      try {
        const formattedStartDate = toStartOfDayIso(from)
        const formattedEndDate = toStartOfDayIso(
          getExclusiveEndDate(to)
        )

        if (!formattedStartDate || !formattedEndDate) {
          if (active) {
            setError({ key: 'reports.validation.selectBothDates' })
          }
          return
        }

        const data = await getDetailedSalesReport(
          formattedStartDate,
          formattedEndDate
        )

        if (active) {
          setReport(data)
          setError(null)
        }
      } catch (err) {
        console.error('Detailed sales report error:', err)

        const message = err.response?.data?.message

        if (active) {
          setError(
            message
              ? { message }
              : { key: 'reports.errors.detailedSales' }
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadInitialDetailedSales()

    return () => {
      active = false
    }
  }, [getFirstDayOfMonth, getToday, toStartOfDayIso])

  const handleGenerate = (event) => {
    event.preventDefault()

    if (loading) return

    fetchDetailedSales(startDate, endDate)
  }

  const handleReset = () => {
    if (loading) return

    const from = getFirstDayOfMonth()
    const to = getToday()

    setStartDate(from)
    setEndDate(to)
    setSearch('')

    fetchDetailedSales(from, to)
  }

  const filteredItems = (report?.items ?? []).filter(
    (item) =>
      `${item.saleId} ${item.customerName} ${item.productName} ${item.sku}`
        .toLowerCase()
        .includes(search.trim().toLowerCase())
  )

  const getProfitVariant = (value) => {
    if (value == null) return 'default'
    return value < 0 ? 'danger' : 'success'
  }

  
  return (
    <section
      className="report-panel"
      style={{ marginBlockStart: '32px' }}
    >
      <div className="report-panel-header">
        <div>
          <h2>{t('reports.detailedSales.title')}</h2>
          <p>{t('reports.detailedSales.subtitle')}</p>
        </div>

        <Receipt size={22} aria-hidden="true" />
      </div>

      <form
        className="reports-filter-panel"
        onSubmit={handleGenerate}
      >
        <div className="reports-filter-title">
          <CalendarDays size={21} aria-hidden="true" />
          <h2>{t('reports.detailedSales.periodTitle')}</h2>
        </div>

        <div className="reports-filter-fields">
          <div className="reports-filter-field">
            <label htmlFor="detailed-sales-start">
              {t('reports.filters.startDate')}
            </label>

            <input
              id="detailed-sales-start"
              type="date"
              dir="ltr"
              value={startDate}
              max={endDate || undefined}
              onChange={(e) => setStartDate(e.target.value)}
              disabled={loading}
              required
            />
          </div>

          <div className="reports-filter-field">
            <label htmlFor="detailed-sales-end">
              {t('reports.filters.endDate')}
            </label>

            <input
              id="detailed-sales-end"
              type="date"
              dir="ltr"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => setEndDate(e.target.value)}
              disabled={loading}
              required
            />
          </div>

          <button
            type="submit"
            className="reports-generate-btn"
            disabled={loading}
          >
            <BarChart3 size={18} aria-hidden="true" />
            {loading
              ? t('reports.actions.generating')
              : t('reports.actions.generate')}
          </button>

          <button
            type="button"
            className="reports-reset-btn"
            onClick={handleReset}
            disabled={loading}
          >
            <RefreshCw size={17} aria-hidden="true" />
            {t('reports.actions.reset')}
          </button>
        </div>
      </form>

      {loading && (
        <div className="reports-loading" role="status">
          <RefreshCw
            size={30}
            className="reports-spinner"
            aria-hidden="true"
          />
          <p>{t('reports.loading.detailedSales')}</p>
        </div>
      )}

      {error && (
        <div className="reports-error" role="alert">
          <AlertTriangle size={22} aria-hidden="true" />
          <p>{resolveMessage(error)}</p>
        </div>
      )}

      {!loading && !error && report && (
        <>
          <div className="reports-period-summary">
            <CalendarDays size={17} aria-hidden="true" />

            <span>
              {t('reports.periodLabel')}{' '}
              <bdi dir="ltr">
                {formatDate(toReportDate(report.startDate))}
              </bdi>
              {' – '}
              <bdi dir="ltr">
                {formatDate(
                  toReportDate(report.endDate, { shiftMs: -1 })
                )}
              </bdi>
            </span>
          </div>

          {report.salesWithoutCompletionDate > 0 && (
            <div className="reports-warning">
              <AlertTriangle size={23} aria-hidden="true" />
              <div>
                <h3>{t('reports.warnings.historicalTitle')}</h3>
                <p>
                  {t('reports.warnings.detailedHistorical', {
                    number: formatNumber(
                      report.salesWithoutCompletionDate
                    ),
                  })}
                </p>
              </div>
            </div>
          )}

          {!report.costDataComplete && (
            <div className="reports-warning">
              <AlertTriangle size={23} aria-hidden="true" />
              <div>
                <h3>{t('reports.warnings.incompleteHistoricalTitle')}</h3>
                <p>
                  {t('reports.warnings.incompleteHistorical', {
                    number: formatNumber(
                      report.missingHistoricalCosts
                    ),
                    value: t('reports.notAvailable'),
                  })}
                </p>
                <p>
                  {t('reports.warnings.knownCogs')}{' '}
                  <bdi dir="ltr">{formatMoney(report.knownCogs)}</bdi>{' '}
                  {t('reports.warnings.partialCostOnly')}
                </p>
              </div>
            </div>
          )}

          <div className="reports-kpi-grid">
            <ReportCard
              title={t('reports.detailedSales.kpi.totalRevenue.title')}
              value={formatMoney(report.totalRevenue)}
              description={t(
                'reports.detailedSales.kpi.totalRevenue.description'
              )}
              icon={Wallet}
              variant="gold"
            />

            <ReportCard
              title={t('reports.detailedSales.kpi.totalCogs.title')}
              value={formatMoney(report.totalCogs)}
              description={t(
                'reports.detailedSales.kpi.totalCogs.description'
              )}
              icon={Package}
            />

            <ReportCard
              title={t('reports.detailedSales.kpi.grossProfit.title')}
              value={formatMoney(report.grossProfit)}
              description={t(
                'reports.detailedSales.kpi.grossProfit.description'
              )}
              icon={TrendingUp}
              variant={getProfitVariant(report.grossProfit)}
            />

            <ReportCard
              title={t('reports.detailedSales.kpi.profitMargin.title')}
              value={formatPercent(report.profitMargin)}
              description={t(
                'reports.detailedSales.kpi.profitMargin.description'
              )}
              icon={Percent}
              variant={getProfitVariant(report.profitMargin)}
            />

            <ReportCard
              title={t('sales.stats.completed')}
              value={formatNumber(report.totalSales)}
              description={t(
                'reports.detailedSales.kpi.completedSales.description'
              )}
              icon={ShoppingBag}
            />

            <ReportCard
              title={t('reports.detailedSales.kpi.unitsSold.title')}
              value={formatNumber(report.unitsSold)}
              description={t(
                'reports.detailedSales.kpi.unitsSold.description'
              )}
              icon={Boxes}
            />

            <ReportCard
              title={t('reports.detailedSales.kpi.saleItems.title')}
              value={formatNumber(report.totalSaleItems)}
              description={t(
                'reports.detailedSales.kpi.saleItems.description'
              )}
              icon={Receipt}
            />

            <ReportCard
              title={t('reports.detailedSales.kpi.costDataQuality.title')}
              value={
                report.totalSaleItems === 0
                  ? t('reports.quality.noSales')
                  : report.costDataComplete
                    ? t('reports.quality.complete')
                    : t('reports.quality.incomplete')
              }
              description={t(
                'reports.detailedSales.kpi.costDataQuality.description'
              )}
              icon={ShieldCheck}
              numeric={false}
              variant={
                report.totalSaleItems === 0
                  ? 'default'
                  : report.costDataComplete
                    ? 'success'
                    : 'danger'
              }
            />
          </div>

          
          <div className="detailed-sales-toolbar">
            <div>
              <h3>{t('reports.detailedSales.toolbar.title')}</h3>
              <p>
                {t('reports.detailedSales.toolbar.showing', {
                  shown: formatNumber(filteredItems.length),
                  total: formatNumber(report.totalSaleItems),
                })}
              </p>
            </div>

            <div className="detailed-sales-search">
              <Search size={18} aria-hidden="true" />

              <input
                type="search"
                aria-label={t(
                  'reports.detailedSales.toolbar.searchLabel'
                )}
                placeholder={t(
                  'reports.detailedSales.toolbar.searchPlaceholder'
                )}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="detailed-sales-table-wrapper">
            <table className="detailed-sales-table">
              <thead>
                <tr>
                  <th>{t('sales.table.saleId')}</th>
                  <th>{t('sales.table.customer')}</th>
                  <th>{t('reports.detailedSales.table.completedAt')}</th>
                  <th>{t('stockMovements.fields.product')}</th>
                  <th>{t('products.table.sku')}</th>
                  <th>{t('reports.detailedSales.table.qty')}</th>
                  <th>{t('sales.fields.unitPrice')}</th>
                  <th>{t('purchases.fields.unitCost')}</th>
                  <th>{t('reports.detailedSales.table.revenue')}</th>
                  <th>{t('reports.detailedSales.table.cogs')}</th>
                  <th>{t('reports.detailedSales.table.grossProfit')}</th>
                  <th>{t('reports.detailedSales.table.margin')}</th>
                </tr>
              </thead>

              <tbody>
                {filteredItems.map((item) => (
                  <tr key={item.saleItemId}>
                    <td>
                      <strong>
                        <bdi dir="ltr">
                          #{formatNumber(item.saleId)}
                        </bdi>
                      </strong>
                    </td>

                    <td>{item.customerName}</td>

                    <td>
                      <bdi dir="ltr">
                        {formatDateTime(item.completedAt)}
                      </bdi>
                    </td>

                    <td>{item.productName}</td>
                    <td>
                      <bdi dir="ltr">{item.sku}</bdi>
                    </td>
                    <td>
                      <bdi dir="ltr">
                        {formatNumber(item.quantity)}
                      </bdi>
                    </td>
                    <td>
                      <bdi dir="ltr">
                        {formatMoney(item.unitPrice)}
                      </bdi>
                    </td>
                    <td>
                      <bdi dir="ltr">
                        {formatMoney(item.unitCost)}
                      </bdi>
                    </td>
                    <td>
                      <bdi dir="ltr">
                        {formatMoney(item.revenue)}
                      </bdi>
                    </td>
                    <td>
                      <bdi dir="ltr">
                        {formatMoney(item.totalCost)}
                      </bdi>
                    </td>

                    <td
                      className={
                        item.grossProfit == null
                          ? ''
                          : item.grossProfit < 0
                            ? 'sales-negative'
                            : 'sales-positive'
                      }
                    >
                      <bdi dir="ltr">
                        {formatMoney(item.grossProfit)}
                      </bdi>
                    </td>

                    <td>
                      <bdi dir="ltr">
                        {formatPercent(item.profitMargin)}
                      </bdi>
                    </td>
                  </tr>
                ))}

                {filteredItems.length === 0 && (
                  <tr>
                    <td
                      colSpan={12}
                      className="detailed-sales-empty"
                    >
                      {report.totalSaleItems === 0
                        ? t('reports.empty.detailedSales')
                        : t('reports.empty.detailedSalesNoMatches')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="reports-footer">
            <ShieldCheck size={17} aria-hidden="true" />
            <span>
              {t('reports.detailedSales.footer')}
            </span>
          </div>


        </>
      )}
    </section>
  )

}


function Reports() {
  const { t } = useTranslation()
  const {
    preferences,
    formatMoney,
    formatNumber,
    formatPercent,
    formatDate,
    getToday,
    getFirstDayOfMonth,
    toStartOfDayIso,
    toReportDate,
  } = useReportFormatters()

  const resolveMessage = (feedback) => {
    if (!feedback) return ''
    return feedback.key
      ? t(feedback.key, feedback.values)
      : feedback.message
  }

  const [report, setReport] = useState(null)

  const [startDate, setStartDate] = useState(
    () => getFirstDayOfMonth()
  )

  const [endDate, setEndDate] = useState(() => getToday())

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Export States
  const [exporting, setExporting] = useState(null)
  const [exportError, setExportError] = useState(null)

  // =============================
  // Fetch Financial Report
  // =============================

  const fetchReport = async (from, to) => {
    if (!from || !to) {
      setError({ key: 'reports.validation.selectDateRange' })
      setLoading(false)
      return
    }

    if (from > to) {
      setError({ key: 'reports.validation.startAfterEnd' })
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError(null)
      setExportError(null)
      setReport(null)

      const formattedStartDate = toStartOfDayIso(from)
      const formattedEndDate = toStartOfDayIso(
        getExclusiveEndDate(to)
      )

      if (!formattedStartDate || !formattedEndDate) {
        setError({ key: 'reports.validation.selectDateRange' })
        setLoading(false)
        return
      }

      const data = await getFinancialReport(
        formattedStartDate,
        formattedEndDate
      )

      setReport(data)
    } catch (err) {
      console.error('Financial report error:', err)

      const message = err.response?.data?.message

      setError(
        message
          ? { message }
          : { key: 'reports.errors.financial' }
      )
    } finally {
      setLoading(false)
    }
  }

  // =============================
  // Initial Report
  // =============================

  useEffect(() => {
    let active = true

    const loadInitialReport = async () => {
      const from = getFirstDayOfMonth()
      const to = getToday()

      try {
        const formattedStartDate = toStartOfDayIso(from)
        const formattedEndDate = toStartOfDayIso(
          getExclusiveEndDate(to)
        )

        if (!formattedStartDate || !formattedEndDate) {
          if (active) {
            setError({ key: 'reports.validation.selectDateRange' })
          }
          return
        }

        const data = await getFinancialReport(
          formattedStartDate,
          formattedEndDate
        )

        if (active) {
          setReport(data)
          setError(null)
          setExportError(null)
        }
      } catch (err) {
        console.error('Financial report error:', err)

        const message = err.response?.data?.message

        if (active) {
          setError(
            message
              ? { message }
              : { key: 'reports.errors.financial' }
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadInitialReport()

    return () => {
      active = false
    }
  }, [getFirstDayOfMonth, getToday, toStartOfDayIso])

  // =============================
  // Generate Report
  // =============================

  const handleGenerateReport = (event) => {
    event.preventDefault()

    if (loading || exporting) {
      return
    }

    fetchReport(startDate, endDate)
  }

  // =============================
  // Reset Filters
  // =============================

  const handleResetFilters = () => {
    if (loading || exporting) {
      return
    }

    const firstDay = getFirstDayOfMonth()
    const today = getToday()

    setStartDate(firstDay)
    setEndDate(today)

    fetchReport(firstDay, today)
  }

  // =============================
  // Export Financial Report
  // =============================

  const handleExport = async (format) => {
    if (!report || loading || exporting) {
      return
    }

    if (format !== 'pdf' && format !== 'excel') {
      return
    }

    let objectUrl = null
    let link = null

    const isPdf = format === 'pdf'
    const formatName = isPdf ? 'PDF' : 'Excel'

    try {
      setExporting(format)
      setExportError(null)

      const exportReport = isPdf
        ? exportFinancialReportPdf
        : exportFinancialReportExcel

      const from =
        toReportDate(report.startDate) ||
        report.startDate.slice(0, 10)
      const until =
        toReportDate(report.endDate, { shiftMs: -1 }) ||
        report.endDate.slice(0, 10)

      const blob = await exportReport(
        report.startDate,
        report.endDate,
        {
          calendarStartDate: from,
          calendarEndDate: until,
          timeZone: preferences.timeZone,
        }
      )

      // Validate the downloaded file

      const expectedMimeType = isPdf
        ? 'application/pdf'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

      if (!(blob instanceof Blob) || blob.size === 0) {
        throw { key: 'reports.export.emptyOrInvalid' }
      }

      if (blob.type !== expectedMimeType) {
        throw { key: 'reports.export.unexpectedFileType' }
      }

      // Generate file name

      const extension = isPdf ? 'pdf' : 'xlsx'

      const fileName =
        `financial-report-${from}-until-${until}.${extension}`

      // Create temporary download URL

      objectUrl = URL.createObjectURL(blob)

      link = document.createElement('a')

      link.href = objectUrl
      link.download = fileName

      document.body.appendChild(link)

      link.click()

    } catch (err) {
      console.error(`${formatName} export error:`, err)

      let feedback = {
        key: 'reports.export.failed',
        values: { format: formatName },
      }

      const responseData = err?.response?.data

      if (typeof err?.key === 'string') {
        feedback = { key: err.key }
      } else if (responseData instanceof Blob) {
        try {
          const errorText = await responseData.text()
          const parsedError = JSON.parse(errorText)

          if (typeof parsedError.message === 'string') {
            feedback = { message: parsedError.message }
          }
        } catch {
          // Keep default error message
        }
      } else if (typeof responseData?.message === 'string') {
        feedback = { message: responseData.message }
      } else if (!err?.response && err?.message) {
        feedback = { message: err.message }
      }

      setExportError(feedback)

    } finally {
      link?.remove()

      if (objectUrl) {
        const url = objectUrl

        setTimeout(() => {
          URL.revokeObjectURL(url)
        }, 1000)
      }

      setExporting(null)
    }
  }

  // =============================
  // Render Page
  // =============================

  return (
    <div className="reports-page">

      {/* Page Header */}

      <div className="reports-header">
        <div>
          <div className="reports-heading">
            <BarChart3 size={30} aria-hidden="true" />
            <h1>{t('navigation.reports')}</h1>
          </div>

          <p>
            {t('reports.subtitle')}
          </p>
        </div>
      </div>

      {/* Date Filters */}

      <form
        className="reports-filter-panel"
        onSubmit={handleGenerateReport}
      >
        <div className="reports-filter-title">
          <CalendarDays size={21} aria-hidden="true" />
          <h2>{t('reports.filters.periodTitle')}</h2>
        </div>

        <div className="reports-filter-fields">

          <div className="reports-filter-field">
            <label htmlFor="report-start-date">
              {t('reports.filters.startDate')}
            </label>

            <input
              id="report-start-date"
              type="date"
              dir="ltr"
              value={startDate}
              max={endDate || undefined}
              onChange={(event) =>
                setStartDate(event.target.value)
              }
              disabled={loading || Boolean(exporting)}
              required
            />
          </div>

          <div className="reports-filter-field">
            <label htmlFor="report-end-date">
              {t('reports.filters.endDate')}
            </label>

            <input
              id="report-end-date"
              type="date"
              dir="ltr"
              value={endDate}
              min={startDate || undefined}
              onChange={(event) =>
                setEndDate(event.target.value)
              }
              disabled={loading || Boolean(exporting)}
              required
            />
          </div>

          <button
            type="submit"
            className="reports-generate-btn"
            disabled={loading || Boolean(exporting)}
          >
            <BarChart3 size={18} aria-hidden="true" />

            {loading
              ? t('reports.actions.generating')
              : t('reports.actions.generate')}
          </button>

          <button
            type="button"
            className="reports-reset-btn"
            onClick={handleResetFilters}
            disabled={loading || Boolean(exporting)}
          >
            <RefreshCw size={17} aria-hidden="true" />
            {t('reports.actions.reset')}
          </button>

        </div>
      </form>

      {/* Loading State */}

      {loading && (
        <div className="reports-loading" role="status">
          <RefreshCw
            size={30}
            className="reports-spinner"
            aria-hidden="true"
          />

          <p>{t('reports.loading.financial')}</p>
        </div>
      )}

      {/* Error State */}

      {error && (
        <div className="reports-error" role="alert">
          <AlertTriangle size={22} aria-hidden="true" />
          <p>{resolveMessage(error)}</p>
        </div>
      )}

      {/* Financial Report */}

      {!loading && !error && report && (
        <>

          {/* Applied Report Period */}

          <div className="reports-period-summary">
            <CalendarDays size={17} aria-hidden="true" />

            <span>
              {t('reports.periodLabel')}{' '}
              <bdi dir="ltr">
                {formatDate(toReportDate(report.startDate))}
              </bdi>
              {' – '}
              <bdi dir="ltr">
                {formatDate(
                  toReportDate(report.endDate, { shiftMs: -1 })
                )}
              </bdi>
            </span>
          </div>

          {/* Export Actions */}

          <div className="reports-export-actions">

            <button
              type="button"
              className="reports-export-btn reports-export-pdf"
              onClick={() => handleExport('pdf')}
              disabled={loading || Boolean(exporting)}
            >
              {exporting === 'pdf' ? (
                <RefreshCw
                  size={18}
                  className="reports-spinner"
                  aria-hidden="true"
                />
              ) : (
                <FileText size={18} aria-hidden="true" />
              )}

              {exporting === 'pdf'
                ? t('reports.actions.exportingPdf')
                : t('reports.actions.exportPdf')}
            </button>

            <button
              type="button"
              className="reports-export-btn reports-export-excel"
              onClick={() => handleExport('excel')}
              disabled={loading || Boolean(exporting)}
            >
              {exporting === 'excel' ? (
                <RefreshCw
                  size={18}
                  className="reports-spinner"
                  aria-hidden="true"
                />
              ) : (
                <FileSpreadsheet size={18} aria-hidden="true" />
              )}

              {exporting === 'excel'
                ? t('reports.actions.exportingExcel')
                : t('reports.actions.exportExcel')}
            </button>

          </div>

          {/* Export Error */}

          {exportError && (
            <div
              className="reports-error reports-export-error"
              role="alert"
            >
              <AlertTriangle size={22} aria-hidden="true" />
              <p>{resolveMessage(exportError)}</p>
            </div>
          )}

          {/* Missing Completion Dates */}

          {report.salesWithoutCompletionDate > 0 && (
            <div className="reports-warning">
              <AlertTriangle size={23} aria-hidden="true" />

              <div>
                <h3>{t('reports.warnings.historicalTitle')}</h3>

                <p>
                  {t('reports.warnings.financialHistorical', {
                    number: formatNumber(
                      report.salesWithoutCompletionDate
                    ),
                  })}
                </p>
              </div>
            </div>
          )}

          {/* Missing Historical Costs */}

          {!report.costDataComplete && (
            <div className="reports-warning">
              <AlertTriangle size={23} aria-hidden="true" />

              <div>
                <h3>{t('reports.warnings.incompleteCostTitle')}</h3>

                <p>
                  {t('reports.warnings.incompleteCost', {
                    number: formatNumber(
                      report.missingHistoricalCosts
                    ),
                  })}
                </p>

                <p>
                  {t('reports.warnings.knownCogs')}{' '}
                  <bdi dir="ltr">
                    {formatMoney(report.knownCogs)}
                  </bdi>{' '}
                  {t('reports.warnings.partialCostOnly')}
                </p>
              </div>
            </div>
          )}

          {/* Empty Report */}

          {report.totalSales === 0 && (
            <div className="reports-empty-notice">
              <ShoppingBag size={20} aria-hidden="true" />

              <p>
                {t('reports.empty.financial')}
              </p>
            </div>
          )}

          {/* Financial KPI Cards */}

          <div className="reports-kpi-grid">

            <ReportCard
              title={t('reports.financial.kpi.totalRevenue.title')}
              value={formatMoney(report.totalRevenue)}
              description={t(
                'reports.financial.kpi.totalRevenue.description'
              )}
              icon={Wallet}
              variant="gold"
            />

            <ReportCard
              title={t('reports.financial.kpi.totalCogs.title')}
              value={formatMoney(report.totalCogs)}
              description={t(
                'reports.financial.kpi.totalCogs.description'
              )}
              icon={Package}
            />

            <ReportCard
              title={t('reports.financial.kpi.grossProfit.title')}
              value={formatMoney(report.grossProfit)}
              description={t(
                'reports.financial.kpi.grossProfit.description'
              )}
              icon={TrendingUp}
              variant={
                report.grossProfit == null
                  ? 'default'
                  : report.grossProfit < 0
                    ? 'danger'
                    : 'success'
              }
            />

            <ReportCard
              title={t('reports.financial.kpi.profitMargin.title')}
              value={formatPercent(report.profitMargin)}
              description={t(
                'reports.financial.kpi.profitMargin.description'
              )}
              icon={Percent}
              variant={
                report.profitMargin == null
                  ? 'default'
                  : report.profitMargin < 0
                    ? 'danger'
                    : 'success'
              }
            />

            <ReportCard
              title={t('sales.stats.completed')}
              value={formatNumber(report.totalSales)}
              description={t(
                'reports.financial.kpi.completedSales.description'
              )}
              icon={ShoppingBag}
            />

            <ReportCard
              title={t('reports.financial.kpi.unitsSold.title')}
              value={formatNumber(report.unitsSold)}
              description={t(
                'reports.financial.kpi.unitsSold.description'
              )}
              icon={Boxes}
            />

            <ReportCard
              title={t('reports.financial.kpi.averageOrderValue.title')}
              value={formatMoney(report.averageOrderValue)}
              description={t(
                'reports.financial.kpi.averageOrderValue.description'
              )}
              icon={Receipt}
              variant="gold"
            />

            <ReportCard
              title={t('reports.financial.kpi.costDataQuality.title')}
              value={
                report.totalSales === 0
                  ? t('reports.quality.noSales')
                  : report.costDataComplete
                    ? t('reports.quality.complete')
                    : t('reports.quality.incomplete')
              }
              description={t(
                'reports.financial.kpi.costDataQuality.description'
              )}
              icon={ShieldCheck}
              numeric={false}
              variant={
                report.totalSales === 0
                  ? 'default'
                  : report.costDataComplete
                    ? 'success'
                    : 'danger'
              }
            />

          </div>

          {/* Financial Charts */}

          <div className="reports-charts-grid">
            <FinancialChart report={report} />
            <RevenueBreakdown report={report} />
          </div>

          {/* Report Footer */}

          <div className="reports-footer">
            <ShieldCheck size={17} aria-hidden="true" />

            <span>
              {t('reports.financial.footer')}
            </span>
          </div>

                </>
      )}

      <InventoryValuation />

      <DetailedSalesReport />

    </div>
  )
}

export default Reports