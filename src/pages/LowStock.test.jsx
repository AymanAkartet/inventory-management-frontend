import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage } from '../i18n'
import LowStock from './LowStock'

vi.mock('../api/api', () => ({
  getLowStockProducts: vi.fn(),
}))

import { getLowStockProducts } from '../api/api'

const sampleProduct = {
  id: 1,
  name: 'Cordless Drill',
  sku: 'DRILL-001',
  quantity: 1,
  minimumStock: 5,
}

describe('LowStock', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    await changeLanguage('en')
    getLowStockProducts.mockResolvedValue([sampleProduct])
  })

  it('renders the translated low stock summary and table', async () => {
    render(<LowStock />)

    expect(await screen.findByText('Cordless Drill')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Low Stock' })
    ).toBeInTheDocument()
    expect(
      screen.getByText('Monitor products that need restocking.')
    ).toBeInTheDocument()
    expect(screen.getByText('Low Stock Products')).toBeInTheDocument()
    expect(
      screen.getByText('Total Units Below Minimum')
    ).toBeInTheDocument()
    expect(
      screen.getByText('Products Requiring Attention')
    ).toBeInTheDocument()
    expect(
      screen.getByText('Products at or below their minimum stock level.')
    ).toBeInTheDocument()
    expect(
      screen.getByPlaceholderText('Search by name or SKU...')
    ).toBeInTheDocument()
    expect(
      screen.getByRole('textbox', { name: 'Search products' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Product Name' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'SKU' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Available Quantity' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Minimum Stock' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Units Needed' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Status' })
    ).toBeInTheDocument()
    expect(screen.getAllByText('Low Stock')).toHaveLength(2)

    const statCards = document.querySelectorAll('.low-stock-stat-card')
    expect(within(statCards[0]).getByText('1')).toBeInTheDocument()
    expect(within(statCards[1]).getByText('4')).toBeInTheDocument()

    const row = screen.getByText('Cordless Drill').closest('tr')
    expect(within(row).getByText('DRILL-001')).toBeInTheDocument()
    expect(within(row).getByText('1')).toBeInTheDocument()
    expect(within(row).getByText('5')).toBeInTheDocument()
    expect(within(row).getByText('4')).toBeInTheDocument()
  })

  it('renders Arabic labels and RTL direction', async () => {
    await changeLanguage('ar')
    render(<LowStock />)

    expect(await screen.findByText('Cordless Drill')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'المخزون المنخفض' })
    ).toBeInTheDocument()
    expect(
      screen.getByText('راقب المنتجات التي تحتاج إلى إعادة تخزين.')
    ).toBeInTheDocument()
    expect(
      screen.getByText('منتجات ذات مخزون منخفض')
    ).toBeInTheDocument()
    expect(
      screen.getByText('إجمالي الوحدات أقل من الحد الأدنى')
    ).toBeInTheDocument()
    expect(
      screen.getByText('منتجات تحتاج إلى انتباه')
    ).toBeInTheDocument()
    expect(
      screen.getByPlaceholderText('ابحث بالاسم أو SKU...')
    ).toBeInTheDocument()
    expect(
      screen.getByRole('textbox', { name: 'البحث عن المنتجات' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'الكمية المتاحة' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'الوحدات المطلوبة' })
    ).toBeInTheDocument()
    expect(screen.getAllByText('المخزون المنخفض')).toHaveLength(2)
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('shows the translated loading state', () => {
    getLowStockProducts.mockReturnValue(new Promise(() => {}))
    render(<LowStock />)

    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading low stock products...'
    )
  })

  it('shows the translated empty state when no products need restocking', async () => {
    getLowStockProducts.mockResolvedValue([])
    render(<LowStock />)

    expect(
      await screen.findByText(
        'Great! No products currently need restocking.'
      )
    ).toBeInTheDocument()
  })

  it('shows the translated no-match empty state after filtering', async () => {
    const user = userEvent.setup()
    render(<LowStock />)

    expect(await screen.findByText('Cordless Drill')).toBeInTheDocument()
    await user.type(
      screen.getByRole('textbox', { name: 'Search products' }),
      'no-match'
    )

    expect(
      screen.getByText('No matching products found.')
    ).toBeInTheDocument()
  })

  it('shows the translated load error state', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    getLowStockProducts.mockRejectedValue(new Error('network'))
    render(<LowStock />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to load low stock products.'
    )
    consoleError.mockRestore()
  })
})
