import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { changeLanguage } from '../i18n'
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
  exportFinancialReportPdf,
  exportInventoryValuationPdf,
  getDetailedSalesReport,
  getFinancialReport,
  getInventoryValuationReport,
} from '../api/api'

const normalizeWhitespace = (value) =>
  String(value).replace(/\s+/g, ' ')

const money = (value, language = 'en') =>
  normalizeWhitespace(
    new Intl.NumberFormat(language, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
  )

const number = (value, language = 'en') =>
  normalizeWhitespace(new Intl.NumberFormat(language).format(value))

const percent = (value, language = 'en') =>
  normalizeWhitespace(
    new Intl.NumberFormat(language, {
      style: 'percent',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value / 100)
  )

const dateTime = (value, language = 'en') =>
  normalizeWhitespace(new Date(value).toLocaleString(language))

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

const detailedSalesReport = {
  startDate: '2026-01-01T00:00:00',
  endDate: '2026-02-01T00:00:00',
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
      completedAt: '2026-01-15T10:30:00',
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

const localizations = [
  {
    language: 'tr',
    direction: 'ltr',
    title: 'Raporlar ve Analizler',
    subtitle:
      'Finansal performansınızı izleyin ve bilinçli iş kararları verin.',
    periodHeading: 'Rapor Dönemi',
    detailedPeriodHeading: 'Satış Raporu Dönemi',
    startLabel: 'Başlangıç Tarihi',
    endLabel: 'Bitiş Tarihi',
    generate: 'Rapor Oluştur',
    reset: 'Sıfırla',
    refresh: 'Yenile',
    exportPdf: 'PDF Dışa Aktar',
    exportExcel: 'Excel Dışa Aktar',
    financialChartTitle: 'Finansal Genel Bakış',
    financialChartSubtitle:
      'Gelir, maliyet ve brüt kâr karşılaştırması',
    revenueBreakdownTitle: 'Gelir Dağılımı',
    revenueLabel: 'Gelir',
    cogsLabel: 'SMM',
    grossProfitLabel: 'Brüt Kâr',
    grossMarginLabel: 'Brüt Kâr Marjı',
    revenueCardTitle: 'Toplam Gelir',
    revenueCardDescription:
      'Tamamlanan satışlardan elde edilen gelir',
    inventoryTitle: 'Envanter Değerlemesi',
    inventorySubtitle:
      'Güncel envanterin finansal genel bakışı',
    toolbarTitle: 'Satış İşlemleri',
    showing: `${number(1, 'tr')} satış kaleminden ${number(1, 'tr')} tanesi gösteriliyor`,
    searchLabel: 'Satış işlemlerinde ara',
    searchPlaceholder: 'Satış, müşteri, ürün ara...',
    tableHeaders: [
      'Satış Kimliği',
      'Müşteri',
      'Tamamlanma Tarihi',
      'Ürün',
      'SKU',
      'Adet',
      'Birim Fiyat',
      'Birim Maliyet',
      'Gelir',
      'SMM',
      'Brüt Kâr',
      'Marj',
    ],
    financialFooter:
      'Finansal hesaplamalar, satış tamamlandığında kaydedilen geçmiş ürün maliyetlerini kullanır.',
    detailedFooter:
      'Finansal değerler geçmiş maliyetleri kullanır. Özet toplamlar seçilen dönemin tamamını kapsar. Arama yalnızca tabloyu filtreler. Müşteri ve ürün adları güncel kayıtları yansıtır.',
  },
  {
    language: 'fr',
    direction: 'ltr',
    title: 'Rapports et analyses',
    subtitle:
      'Surveillez votre performance financière et prenez des décisions commerciales éclairées.',
    periodHeading: 'Période du rapport',
    detailedPeriodHeading: 'Période du rapport des ventes',
    startLabel: 'Date de début',
    endLabel: 'Date de fin',
    generate: 'Générer le rapport',
    reset: 'Réinitialiser',
    refresh: 'Actualiser',
    exportPdf: 'Exporter en PDF',
    exportExcel: 'Exporter en Excel',
    financialChartTitle: 'Aperçu financier',
    financialChartSubtitle:
      "Comparaison du chiffre d'affaires, des coûts et du bénéfice brut",
    revenueBreakdownTitle: "Répartition du chiffre d'affaires",
    revenueLabel: "Chiffre d'affaires",
    cogsLabel: 'Coût des ventes',
    grossProfitLabel: 'Bénéfice brut',
    grossMarginLabel: 'Marge brute',
    revenueCardTitle: "Chiffre d'affaires total",
    revenueCardDescription:
      "Chiffre d'affaires des ventes terminées",
    inventoryTitle: "Évaluation de l'inventaire",
    inventorySubtitle:
      "Aperçu financier de l'inventaire actuel",
    toolbarTitle: 'Transactions de vente',
    showing: `Affichage de ${number(1, 'fr')} sur ${number(1, 'fr')} articles de vente`,
    searchLabel:
      'Rechercher dans les transactions de vente',
    searchPlaceholder:
      'Rechercher une vente, un client, un produit...',
    tableHeaders: [
      'ID de la vente',
      'Client',
      'Date de finalisation',
      'Produit',
      'SKU',
      'Qté',
      'Prix unitaire',
      'Coût unitaire',
      "Chiffre d'affaires",
      'Coût des ventes',
      'Bénéfice brut',
      'Marge',
    ],
    financialFooter:
      'Les calculs financiers utilisent les coûts historiques des produits enregistrés lors de la finalisation de la vente.',
    detailedFooter:
      'Les valeurs financières utilisent les coûts historiques. Les totaux récapitulatifs couvrent toute la période sélectionnée. La recherche filtre uniquement le tableau. Les noms des clients et des produits reflètent les enregistrements actuels.',
  },
  {
    language: 'ar',
    direction: 'rtl',
    title: 'التقارير والتحليلات',
    subtitle: 'راقب أداءك المالي واتخذ قرارات أعمال مدروسة.',
    periodHeading: 'فترة التقرير',
    detailedPeriodHeading: 'فترة تقرير المبيعات',
    startLabel: 'تاريخ البدء',
    endLabel: 'تاريخ الانتهاء',
    generate: 'إنشاء التقرير',
    reset: 'إعادة تعيين',
    refresh: 'تحديث',
    exportPdf: 'تصدير PDF',
    exportExcel: 'تصدير Excel',
    financialChartTitle: 'نظرة عامة مالية',
    financialChartSubtitle:
      'مقارنة الإيرادات والتكاليف والربح الإجمالي',
    revenueBreakdownTitle: 'تفصيل الإيرادات',
    revenueLabel: 'الإيرادات',
    cogsLabel: 'تكلفة البضاعة المباعة',
    grossProfitLabel: 'الربح الإجمالي',
    grossMarginLabel: 'هامش الربح الإجمالي',
    revenueCardTitle: 'إجمالي الإيرادات',
    revenueCardDescription: 'الإيرادات من المبيعات المكتملة',
    inventoryTitle: 'تقييم المخزون',
    inventorySubtitle:
      'نظرة عامة مالية على المخزون الحالي',
    toolbarTitle: 'معاملات البيع',
    showing: `عرض ${number(1, 'ar')} من أصل ${number(1, 'ar')} صنف بيع`,
    searchLabel: 'البحث في معاملات البيع',
    searchPlaceholder: 'ابحث عن بيع أو عميل أو منتج...',
    tableHeaders: [
      'رقم البيع',
      'العميل',
      'تاريخ الإكمال',
      'المنتج',
      'رمز SKU',
      'الكمية',
      'سعر الوحدة',
      'تكلفة الوحدة',
      'الإيراد',
      'تكلفة البضاعة المباعة',
      'الربح الإجمالي',
      'الهامش',
    ],
    financialFooter:
      'تستخدم الحسابات المالية التكاليف التاريخية للمنتجات المسجّلة عند إكمال البيع.',
    detailedFooter:
      'تستخدم القيم المالية التكاليف التاريخية. تغطي الإجماليات الملخصة كامل الفترة المحددة. يقتصر البحث على تصفية الجدول فقط. تعكس أسماء العملاء والمنتجات السجلات الحالية.',
  },
]

const getFinancialForm = () =>
  document.querySelectorAll('form.reports-filter-panel')[0]

const getDetailedSalesForm = () =>
  document.querySelectorAll('form.reports-filter-panel')[1]

const getCard = (title) => {
  const card = [...document.querySelectorAll('.report-card')].find(
    (candidate) =>
      candidate.querySelector('.report-card-title')?.textContent ===
      title
  )

  if (!card) {
    throw new Error(`Report card not found: ${title}`)
  }

  return card
}

const waitForReportsLoaded = async () => {
  await waitFor(() => {
    expect(document.querySelectorAll('.report-card')).toHaveLength(24)
  })
}

describe('Reports', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    await changeLanguage('en')

    window.URL.createObjectURL = vi.fn(() => 'blob:mock-export')
    window.URL.revokeObjectURL = vi.fn()
    vi.spyOn(
      HTMLAnchorElement.prototype,
      'click'
    ).mockImplementation(() => {})

    getFinancialReport.mockResolvedValue(financialReport)
    getInventoryValuationReport.mockResolvedValue(inventoryValuation)
    getDetailedSalesReport.mockResolvedValue(detailedSalesReport)
    exportFinancialReportPdf.mockResolvedValue(
      new Blob(['pdf-content'], { type: 'application/pdf' })
    )
    exportInventoryValuationPdf.mockResolvedValue(
      new Blob(['pdf-content'], { type: 'application/pdf' })
    )
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    await changeLanguage('en')
  })

  it('renders the English reports, charts, valuation, and detailed sales table', async () => {
    render(<Reports />)
    await waitForReportsLoaded()

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Reports & Analytics',
      })
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Monitor your financial performance and make informed business decisions.'
      )
    ).toBeInTheDocument()

    const financialForm = getFinancialForm()
    const detailedForm = getDetailedSalesForm()

    expect(
      within(financialForm).getByRole('heading', {
        name: 'Report Period',
      })
    ).toBeInTheDocument()
    expect(
      within(financialForm).getByLabelText('Start Date')
    ).toHaveAttribute('dir', 'ltr')
    expect(
      within(financialForm).getByLabelText('End Date')
    ).toHaveAttribute('dir', 'ltr')
    expect(
      within(financialForm).getByRole('button', {
        name: 'Generate Report',
      })
    ).toBeEnabled()
    expect(
      within(financialForm).getByRole('button', { name: 'Reset' })
    ).toBeEnabled()

    expect(
      within(detailedForm).getByRole('heading', {
        name: 'Sales Report Period',
      })
    ).toBeInTheDocument()
    expect(
      within(detailedForm).getByLabelText('Start Date')
    ).toHaveAttribute('dir', 'ltr')
    expect(
      within(detailedForm).getByLabelText('End Date')
    ).toHaveAttribute('dir', 'ltr')
    expect(
      within(detailedForm).getByRole('button', {
        name: 'Generate Report',
      })
    ).toBeEnabled()
    expect(
      within(detailedForm).getByRole('button', { name: 'Reset' })
    ).toBeEnabled()

    expect(
      screen.getByRole('heading', { name: 'Financial Overview' })
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Revenue, costs and gross profit comparison'
      )
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Revenue Breakdown' })
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Distribution of revenue between cost and profit'
      )
    ).toBeInTheDocument()

    expect(
      screen.getByTitle(`Revenue: ${money(1000)}`)
    ).toBeInTheDocument()
    expect(screen.getByTitle(`COGS: ${money(600)}`)).toBeInTheDocument()
    expect(
      screen.getByTitle(`Gross Profit: ${money(400)}`)
    ).toBeInTheDocument()
    expect(
      screen.getByTitle(`Gross Margin: ${percent(40)}`)
    ).toBeInTheDocument()
    expect(screen.getByText('Gross Margin')).toBeInTheDocument()
    expect(
      screen.getAllByText('Cost of Goods Sold')
    ).toHaveLength(2)
    expect(
      [...document.querySelectorAll('.report-chart-bar')].map(
        (bar) => bar.style.width
      )
    ).toEqual(['100%', '60%', '40%'])

    const revenueCard = getCard('Total Revenue')

    expect(
      within(revenueCard).getByText(money(1000))
    ).toHaveAttribute('dir', 'ltr')
    expect(
      within(revenueCard).getByText(
        'Revenue from completed sales'
      )
    ).toBeInTheDocument()
    expect(
      within(getCard('Average Order Value')).getByText(money(500))
    ).toHaveAttribute('dir', 'ltr')
    expect(
      within(getCard('Cost Data Quality')).getByText('Complete')
    ).toBeInTheDocument()
    expect(
      within(getCard('Total Inventory Value')).getByText(money(5000))
    ).toHaveAttribute('dir', 'ltr')
    expect(
      within(getCard('Potential Profit Margin')).getByText(
        percent(37.5)
      )
    ).toHaveAttribute('dir', 'ltr')
    expect(
      within(getCard('Out of Stock Products')).getByText(
        number(1)
      )
    ).toHaveAttribute('dir', 'ltr')

    const snapshot = [
      ...document.querySelectorAll('.reports-period-summary'),
    ].find((element) =>
      element.textContent.includes('Current inventory snapshot')
    )

    expect(snapshot).toBeTruthy()
    expect(snapshot.querySelector('bdi')).toHaveAttribute('dir', 'ltr')
    expect(snapshot.querySelector('bdi')).toHaveTextContent(
      dateTime('2026-01-15T10:00:00')
    )

    const exportGroups = document.querySelectorAll(
      '.reports-export-actions'
    )

    expect(exportGroups).toHaveLength(2)
    exportGroups.forEach((group) => {
      expect(
        within(group).getByRole('button', { name: 'Export PDF' })
      ).toBeEnabled()
      expect(
        within(group).getByRole('button', { name: 'Export Excel' })
      ).toBeEnabled()
    })

    expect(
      screen.getByRole('heading', { name: 'Detailed Sales Report' })
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Transaction-level sales and profitability analysis'
      )
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Sales Transactions' })
    ).toBeInTheDocument()
    expect(
      screen.getByText('Showing 1 of 1 sale items')
    ).toBeInTheDocument()

    const search = screen.getByRole('searchbox', {
      name: 'Search sales transactions',
    })

    expect(search).toHaveAttribute(
      'placeholder',
      'Search sale, customer, product...'
    )

    const table = screen.getByRole('table')

    for (const header of [
      'Sale ID',
      'Customer',
      'Completed At',
      'Product',
      'SKU',
      'Qty',
      'Unit Price',
      'Unit Cost',
      'Revenue',
      'COGS',
      'Gross Profit',
      'Margin',
    ]) {
      expect(
        within(table).getByRole('columnheader', { name: header })
      ).toBeInTheDocument()
    }

    expect(within(table).getByText('#10')).toHaveAttribute('dir', 'ltr')
    expect(within(table).getByText('Jane Buyer')).toBeInTheDocument()
    expect(
      within(table).getByText('Cordless Drill')
    ).toBeInTheDocument()
    expect(within(table).getByText('DRILL-001')).toHaveAttribute(
      'dir',
      'ltr'
    )
    expect(
      within(table).getByText(dateTime('2026-01-15T10:30:00'))
    ).toHaveAttribute('dir', 'ltr')
    expect(within(table).getByText(money(240))).toHaveAttribute(
      'dir',
      'ltr'
    )
    expect(within(table).getByText(percent(33.33))).toHaveAttribute(
      'dir',
      'ltr'
    )

    expect(
      screen.getByText(
        'Financial calculations use historical product costs recorded at sale completion.'
      )
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Financial values use historical costs. Summary totals cover the full selected period. Search filters the table only. Customer and product names reflect current records.'
      )
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Potential revenue and profit are estimates based on current stock, recorded costs and selling prices. They are not realized profits.'
      )
    ).toBeInTheDocument()
  })

  it.each(localizations)(
    'renders localized $language labels, formatting, charts, and table',
    async (expected) => {
      await changeLanguage(expected.language)
      render(<Reports />)
      await waitForReportsLoaded()

      expect(document.documentElement.lang).toBe(expected.language)
      expect(document.documentElement.dir).toBe(expected.direction)

      expect(
        screen.getByRole('heading', {
          level: 1,
          name: expected.title,
        })
      ).toBeInTheDocument()
      expect(screen.getByText(expected.subtitle)).toBeInTheDocument()

      const financialForm = getFinancialForm()
      const detailedForm = getDetailedSalesForm()

      expect(
        within(financialForm).getByRole('heading', {
          name: expected.periodHeading,
        })
      ).toBeInTheDocument()
      expect(
        within(detailedForm).getByRole('heading', {
          name: expected.detailedPeriodHeading,
        })
      ).toBeInTheDocument()

      expect(
        within(financialForm).getByLabelText(expected.startLabel)
      ).toHaveAttribute('dir', 'ltr')
      expect(
        within(financialForm).getByLabelText(expected.endLabel)
      ).toHaveAttribute('dir', 'ltr')
      expect(
        within(financialForm).getByRole('button', {
          name: expected.generate,
        })
      ).toBeEnabled()
      expect(
        within(financialForm).getByRole('button', {
          name: expected.reset,
        })
      ).toBeEnabled()
      expect(
        within(detailedForm).getByLabelText(expected.startLabel)
      ).toHaveAttribute('dir', 'ltr')
      expect(
        within(detailedForm).getByLabelText(expected.endLabel)
      ).toHaveAttribute('dir', 'ltr')
      expect(
        within(detailedForm).getByRole('button', {
          name: expected.generate,
        })
      ).toBeEnabled()
      expect(
        within(detailedForm).getByRole('button', {
          name: expected.reset,
        })
      ).toBeEnabled()

      expect(
        screen.getByRole('heading', {
          name: expected.financialChartTitle,
        })
      ).toBeInTheDocument()
      expect(
        screen.getByText(expected.financialChartSubtitle)
      ).toBeInTheDocument()
      expect(
        screen.getByRole('heading', {
          name: expected.revenueBreakdownTitle,
        })
      ).toBeInTheDocument()
      expect(
        screen.getByTitle(
          `${expected.revenueLabel}: ${money(
            1000,
            expected.language
          )}`
        )
      ).toBeInTheDocument()
      expect(
        screen.getByTitle(
          `${expected.cogsLabel}: ${money(
            600,
            expected.language
          )}`
        )
      ).toBeInTheDocument()
      expect(
        screen.getByTitle(
          `${expected.grossProfitLabel}: ${money(
            400,
            expected.language
          )}`
        )
      ).toBeInTheDocument()
      expect(
        screen.getByTitle(
          `${expected.grossMarginLabel}: ${percent(
            40,
            expected.language
          )}`
        )
      ).toBeInTheDocument()

      const revenueCard = getCard(expected.revenueCardTitle)

      expect(
        within(revenueCard).getByText(money(1000, expected.language))
      ).toHaveAttribute('dir', 'ltr')
      expect(
        within(revenueCard).getByText(
          expected.revenueCardDescription
        )
      ).toBeInTheDocument()

      expect(
        screen.getByRole('heading', {
          name: expected.inventoryTitle,
        })
      ).toBeInTheDocument()
      expect(
        screen.getByText(expected.inventorySubtitle)
      ).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: expected.refresh })
      ).toBeEnabled()

      const exportGroups = document.querySelectorAll(
        '.reports-export-actions'
      )

      expect(exportGroups).toHaveLength(2)
      exportGroups.forEach((group) => {
        expect(
          within(group).getByRole('button', {
            name: expected.exportPdf,
          })
        ).toBeEnabled()
        expect(
          within(group).getByRole('button', {
            name: expected.exportExcel,
          })
        ).toBeEnabled()
      })

      expect(
        screen.getByRole('heading', { name: expected.toolbarTitle })
      ).toBeInTheDocument()
      expect(screen.getByText(expected.showing)).toBeInTheDocument()

      const search = screen.getByRole('searchbox', {
        name: expected.searchLabel,
      })

      expect(search).toHaveAttribute(
        'placeholder',
        expected.searchPlaceholder
      )

      const table = screen.getByRole('table')

      expected.tableHeaders.forEach((header) => {
        expect(
          within(table).getByRole('columnheader', { name: header })
        ).toBeInTheDocument()
      })

      expect(within(table).getByText('#10')).toHaveAttribute(
        'dir',
        'ltr'
      )
      expect(within(table).getByText('DRILL-001')).toHaveAttribute(
        'dir',
        'ltr'
      )
      expect(
        within(table).getByText(
          dateTime('2026-01-15T10:30:00', expected.language)
        )
      ).toHaveAttribute('dir', 'ltr')
      expect(
        within(table).getByText(money(240, expected.language))
      ).toHaveAttribute('dir', 'ltr')
      expect(
        within(table).getByText(percent(33.33, expected.language))
      ).toHaveAttribute('dir', 'ltr')

      expect(
        screen.getByText(expected.financialFooter)
      ).toBeInTheDocument()
      expect(
        screen.getByText(expected.detailedFooter)
      ).toBeInTheDocument()
      expect(screen.queryByText('Total Revenue')).not.toBeInTheDocument()
      expect(screen.queryByText('Export PDF')).not.toBeInTheDocument()
    }
  )

  it('keeps Arabic RTL layout while isolating report numbers, IDs, and dates in LTR', async () => {
    await changeLanguage('ar')
    render(<Reports />)
    await waitForReportsLoaded()

    expect(document.documentElement.dir).toBe('rtl')
    expect(document.documentElement.lang).toBe('ar')
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'التقارير والتحليلات',
      })
    ).toBeInTheDocument()

    const bdiElements = [
      ...document.querySelectorAll('.reports-page bdi'),
    ]

    expect(bdiElements.length).toBeGreaterThan(0)
    bdiElements.forEach((element) => {
      expect(element).toHaveAttribute('dir', 'ltr')
    })

    expect(
      screen.getByTitle(
        `الإيرادات: ${money(1000, 'ar')}`
      )
    ).toBeInTheDocument()
    expect(
      within(getCard('إجمالي الإيرادات')).getByText(
        money(1000, 'ar')
      )
    ).toHaveAttribute('dir', 'ltr')

    const table = screen.getByRole('table')

    expect(within(table).getByText('#10')).toHaveAttribute('dir', 'ltr')
    expect(within(table).getByText('DRILL-001')).toHaveAttribute(
      'dir',
      'ltr'
    )
    expect(
      within(table).getByText(money(240, 'ar'))
    ).toHaveAttribute('dir', 'ltr')
    expect(
      within(table).getByText(dateTime('2026-01-15T10:30:00', 'ar'))
    ).toHaveAttribute('dir', 'ltr')
  })

  it('shows translated warnings, localized fallback values, and the chart empty state', async () => {
    await changeLanguage('tr')

    getFinancialReport.mockResolvedValue({
      ...financialReport,
      totalCogs: null,
      grossProfit: null,
      profitMargin: null,
      costDataComplete: false,
      salesWithoutCompletionDate: 2,
      missingHistoricalCosts: 3,
      knownCogs: 450,
    })

    getInventoryValuationReport.mockResolvedValue({
      ...inventoryValuation,
      dataComplete: false,
      totalInventoryValue: null,
      potentialRevenue: null,
      potentialGrossProfit: null,
      potentialProfitMargin: null,
      totalStockUnits: 12,
      totalProducts: 5,
      inStockProducts: 3,
      outOfStockProducts: 2,
      productsWithInvalidCost: 2,
      productsWithInvalidSellingPrice: 1,
      productsWithInvalidQuantity: 4,
      knownInventoryValue: 1200,
      knownPotentialRevenue: 2000,
    })

    getDetailedSalesReport.mockResolvedValue({
      ...detailedSalesReport,
      totalCogs: null,
      grossProfit: null,
      profitMargin: null,
      costDataComplete: false,
      salesWithoutCompletionDate: 2,
      missingHistoricalCosts: 3,
      knownCogs: 450,
      items: [
        {
          ...detailedSalesReport.items[0],
          unitCost: null,
          totalCost: null,
          grossProfit: null,
          profitMargin: null,
        },
      ],
    })

    render(<Reports />)
    await waitForReportsLoaded()

    expect(
      screen.getAllByRole('heading', {
        level: 3,
        name: 'Geçmiş Veri Uyarısı',
      })
    ).toHaveLength(2)
    expect(
      screen.getByText(
        `${number(2, 'tr')} tamamlanmış satışın tamamlanma tarihi eksik ve tarih bazlı raporlardan hariç tutuluyor.`
      )
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        `${number(2, 'tr')} tamamlanmış satışın tamamlanma tarihi eksik ve bu rapordan hariç tutuluyor.`
      )
    ).toBeInTheDocument()

    const incompleteCostWarning = screen
      .getByRole('heading', { name: 'Eksik Maliyet Verisi' })
      .closest('.reports-warning')

    expect(incompleteCostWarning).toHaveTextContent(
      `Seçilen dönemdeki ${number(3, 'tr')} satış kaleminin geçmiş maliyetleri eksik. Toplam SMM, brüt kâr ve kâr marjı güvenilir şekilde hesaplanamaz.`
    )
    expect(incompleteCostWarning).toHaveTextContent(
      `Bilinen SMM: ${money(450, 'tr')} (yalnızca kısmi maliyet)`
    )

    const incompleteHistoricalWarning = screen
      .getByRole('heading', {
        name: 'Eksik Geçmiş Maliyetler',
      })
      .closest('.reports-warning')

    expect(incompleteHistoricalWarning).toHaveTextContent(
      `${number(3, 'tr')} satış kaleminin geçmiş maliyetleri eksik. Kullanılamayan finansal değerler Mevcut Değil olarak gösterilir.`
    )

    expect(
      screen.getByText(
        'Bu dağılımı görüntülemek için eksiksiz maliyet verisi gerekir.'
      )
    ).toBeInTheDocument()

    const inventoryWarning = screen
      .getByRole('heading', {
        name: 'Envanter Veri Kalitesi Uyarısı',
      })
      .closest('.reports-warning')

    expect(inventoryWarning).toHaveTextContent(
      `Geçersiz maliyetli ürünler: ${number(2, 'tr')}`
    )
    expect(inventoryWarning).toHaveTextContent(
      `Geçersiz satış fiyatlı ürünler: ${number(1, 'tr')}`
    )
    expect(inventoryWarning).toHaveTextContent(
      `Geçersiz miktarlı ürünler: ${number(4, 'tr')}`
    )
    expect(inventoryWarning).toHaveTextContent(
      `Bilinen envanter değeri: ${money(1200, 'tr')}`
    )
    expect(inventoryWarning).toHaveTextContent(
      `Bilinen potansiyel gelir: ${money(2000, 'tr')}`
    )
    expect(inventoryWarning).toHaveTextContent(
      'Kullanılamayan toplamlar Mevcut Değil olarak gösterilir. Bilinen değerler kısmi olabilir.'
    )

    expect(screen.getByText('Veri Kalitesi: Eksik')).toBeInTheDocument()

    const fallbackValues = screen.getAllByText('Mevcut Değil')

    expect(fallbackValues.length).toBeGreaterThan(0)
    fallbackValues.forEach((element) => {
      expect(element).toHaveAttribute('dir', 'ltr')
    })
    expect(screen.queryByText('N/A')).not.toBeInTheDocument()
  })

  it('filters detailed sales in the table and shows translated empty and no-match states', async () => {
    const user = userEvent.setup()

    render(<Reports />)
    await waitForReportsLoaded()

    const search = screen.getByRole('searchbox', {
      name: 'Search sales transactions',
    })

    await user.type(search, 'Cordless')

    expect(screen.getByText('Cordless Drill')).toBeInTheDocument()
    expect(
      screen.getByText('Showing 1 of 1 sale items')
    ).toBeInTheDocument()

    await user.clear(search)
    await user.type(search, 'no-match')

    expect(
      screen.getByText('No matching sales found.')
    ).toBeInTheDocument()
    expect(
      screen.getByText('Showing 0 of 1 sale items')
    ).toBeInTheDocument()
    expect(screen.queryByText('Cordless Drill')).not.toBeInTheDocument()
  })

  it('shows translated financial and detailed sales empty reports', async () => {
    getFinancialReport.mockResolvedValue({
      ...financialReport,
      totalRevenue: 0,
      totalCogs: 0,
      grossProfit: 0,
      profitMargin: 0,
      totalSales: 0,
      unitsSold: 0,
      averageOrderValue: 0,
    })

    getDetailedSalesReport.mockResolvedValue({
      ...detailedSalesReport,
      totalRevenue: 0,
      totalCogs: 0,
      grossProfit: 0,
      profitMargin: 0,
      totalSales: 0,
      unitsSold: 0,
      totalSaleItems: 0,
      knownCogs: 0,
      items: [],
    })

    render(<Reports />)
    await waitForReportsLoaded()

    expect(
      screen.getByText(
        'No dated completed sales were found for the selected period.'
      )
    ).toBeInTheDocument()
    expect(
      screen.getByText('No completed sales in this period.')
    ).toBeInTheDocument()
    expect(
      screen.getByText('No positive revenue in the selected period.')
    ).toBeInTheDocument()
    expect(screen.getAllByText('No Sales')).toHaveLength(2)
  })

  it('shows translated loading states', async () => {
    await changeLanguage('fr')
    getFinancialReport.mockImplementation(() => new Promise(() => {}))
    getInventoryValuationReport.mockImplementation(
      () => new Promise(() => {})
    )
    getDetailedSalesReport.mockImplementation(
      () => new Promise(() => {})
    )

    render(<Reports />)

    expect(screen.getAllByRole('status')).toHaveLength(3)
    expect(
      screen.getByText('Chargement du rapport financier...')
    ).toBeInTheDocument()
    expect(
      screen.getByText("Chargement de l'évaluation de l'inventaire...")
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Chargement du rapport détaillé des ventes...'
      )
    ).toBeInTheDocument()

    screen.getAllByRole('button', { name: 'Génération...' }).forEach(
      (button) => expect(button).toBeDisabled()
    )
    screen.getAllByRole('button', { name: 'Réinitialiser' }).forEach(
      (button) => expect(button).toBeDisabled()
    )
    expect(
      screen.getByRole('button', { name: 'Chargement...' })
    ).toBeDisabled()
  })

  it('shows translated load errors and preserves backend messages', async () => {
    await changeLanguage('fr')
    vi.spyOn(console, 'error').mockImplementation(() => {})

    getFinancialReport.mockRejectedValue(new Error('network'))
    getInventoryValuationReport.mockRejectedValue({
      response: { data: { message: 'Backend inventory detail' } },
    })
    getDetailedSalesReport.mockRejectedValue({})

    render(<Reports />)

    await waitFor(() => {
      expect(document.querySelectorAll('[role="alert"]')).toHaveLength(3)
    })

    expect(
      screen.getByText(
        'Impossible de charger le rapport financier. Veuillez réessayer.'
      )
    ).toBeInTheDocument()
    expect(
      screen.getByText('Backend inventory detail')
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Impossible de charger le rapport détaillé des ventes.'
      )
    ).toBeInTheDocument()
    expect(document.querySelectorAll('.report-card')).toHaveLength(0)
  })

  it('validates date ranges and sends the existing report API parameters', async () => {
    const user = userEvent.setup()

    render(<Reports />)
    await waitForReportsLoaded()

    const financialForm = getFinancialForm()
    const detailedForm = getDetailedSalesForm()

    fireEvent.change(
      within(financialForm).getByLabelText('Start Date'),
      { target: { value: '2026-03-01' } }
    )
    fireEvent.change(
      within(financialForm).getByLabelText('End Date'),
      { target: { value: '2026-03-31' } }
    )
    await user.click(
      within(financialForm).getByRole('button', {
        name: 'Generate Report',
      })
    )

    await waitFor(() => {
      expect(getFinancialReport).toHaveBeenLastCalledWith(
        '2026-03-01T00:00:00Z',
        '2026-04-01T00:00:00Z'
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
      { target: { value: '2026-02-01' } }
    )
    fireEvent.change(
      within(detailedForm).getByLabelText('End Date'),
      { target: { value: '2026-02-28' } }
    )
    await user.click(
      within(detailedForm).getByRole('button', {
        name: 'Generate Report',
      })
    )

    await waitFor(() => {
      expect(getDetailedSalesReport).toHaveBeenLastCalledWith(
        '2026-02-01T00:00:00Z',
        '2026-03-01T00:00:00Z'
      )
    })
    await waitFor(() => {
      expect(
        within(detailedForm).getByRole('button', {
          name: 'Generate Report',
        })
      ).toBeEnabled()
    })

    fireEvent.change(
      within(financialForm).getByLabelText('Start Date'),
      { target: { value: '2026-03-10' } }
    )
    fireEvent.change(
      within(financialForm).getByLabelText('End Date'),
      { target: { value: '2026-03-01' } }
    )
    fireEvent.submit(financialForm)

    expect(
      await screen.findByText(
        'Start date cannot be after end date.'
      )
    ).toBeInTheDocument()

    fireEvent.change(
      within(detailedForm).getByLabelText('Start Date'),
      { target: { value: '' } }
    )
    fireEvent.submit(detailedForm)

    expect(
      await screen.findByText('Please select both dates.')
    ).toBeInTheDocument()
  })

  it('localizes export failures and preserves backend export errors', async () => {
    await changeLanguage('fr')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const user = userEvent.setup()

    render(<Reports />)
    await waitForReportsLoaded()

    const exportGroups = document.querySelectorAll(
      '.reports-export-actions'
    )
    const financialExportGroup = exportGroups[0]
    const inventoryExportGroup = exportGroups[1]

    const clickExportButton = async (group) => {
      await waitFor(() => {
        expect(
          within(group).getByRole('button', {
            name: 'Exporter en PDF',
          })
        ).toBeEnabled()
      })
      await user.click(
        within(group).getByRole('button', {
          name: 'Exporter en PDF',
        })
      )
    }

    exportFinancialReportPdf.mockRejectedValueOnce({})

    await clickExportButton(financialExportGroup)

    expect(
      await screen.findByText(
        "Impossible d'exporter le rapport PDF. Veuillez réessayer."
      )
    ).toBeInTheDocument()

    exportFinancialReportPdf.mockResolvedValueOnce(
      new Blob(['not-a-pdf'], { type: 'text/plain' })
    )

    await clickExportButton(financialExportGroup)

    expect(
      await screen.findByText(
        'Le serveur a renvoyé un type de fichier inattendu.'
      )
    ).toBeInTheDocument()

    exportFinancialReportPdf.mockResolvedValueOnce(
      new Blob([], { type: 'application/pdf' })
    )

    await clickExportButton(financialExportGroup)

    expect(
      await screen.findByText(
        'Le fichier téléchargé est vide ou non valide.'
      )
    ).toBeInTheDocument()

    exportFinancialReportPdf.mockRejectedValueOnce({
      response: {
        data: new Blob(
          [JSON.stringify({ message: 'Backend export blocked' })],
          { type: 'application/json' }
        ),
      },
    })

    await clickExportButton(financialExportGroup)

    expect(
      await screen.findByText('Backend export blocked')
    ).toBeInTheDocument()

    exportInventoryValuationPdf.mockRejectedValueOnce({})

    await clickExportButton(inventoryExportGroup)

    expect(
      await screen.findByText("Échec de l'exportation.")
    ).toBeInTheDocument()

    exportInventoryValuationPdf.mockResolvedValueOnce(
      new Blob(['not-a-pdf'], { type: 'text/plain' })
    )

    await clickExportButton(inventoryExportGroup)

    expect(
      await screen.findByText(
        "Fichier d'exportation non valide reçu."
      )
    ).toBeInTheDocument()
  })
})
