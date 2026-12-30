import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage } from '../i18n'
import Dashboard from './Dashboard'

vi.mock('../api/api', () => ({
  getDashboard: vi.fn(),
  getStockMovements: vi.fn(),
  getLowStockProducts: vi.fn(),
}))

import {
  getDashboard,
  getLowStockProducts,
  getStockMovements,
} from '../api/api'

function DashboardNavigationHarness() {
  const navigate = useNavigate()

  return (
    <>
      <button type="button" onClick={() => navigate('/other')}>
        Leave dashboard
      </button>
      <button type="button" onClick={() => navigate('/')}>
        Return to dashboard
      </button>

      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/other" element={<p>Other route</p>} />
      </Routes>
    </>
  )
}

describe('Dashboard', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    await changeLanguage('en')

    getDashboard.mockResolvedValue({
      totalProducts: 12,
      totalStock: 145,
      lowStockProducts: 3,
      totalStockOut: 27,
    })
    getStockMovements.mockResolvedValue([
      {
        id: 1,
        productName: 'Cordless Drill',
        type: 'IN',
        quantity: 8,
      },
    ])
    getLowStockProducts.mockResolvedValue([
      {
        id: 2,
        name: 'Safety Goggles',
        sku: 'GOG-002',
        quantity: 1,
        minimumStock: 5,
      },
    ])
  })

  it('loads dashboard data and preserves the existing cards and panels', async () => {
    render(<Dashboard />)

    expect(await screen.findByText('Cordless Drill')).toBeInTheDocument()
    expect(screen.getByText('Safety Goggles')).toBeInTheDocument()
    expect(screen.getByText('GOG-002')).toBeInTheDocument()
    expect(screen.getByText('12')).toBeInTheDocument()
    expect(screen.getByText('145')).toBeInTheDocument()
    expect(screen.getByText('27')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Recent Stock Movements' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Low Stock' })
    ).toBeInTheDocument()

    expect(getDashboard).toHaveBeenCalledTimes(1)
    expect(getStockMovements).toHaveBeenCalledTimes(1)
    expect(getLowStockProducts).toHaveBeenCalledTimes(1)
  })

  it('refreshes dashboard data when returning to the dashboard route', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter initialEntries={['/']}>
        <DashboardNavigationHarness />
      </MemoryRouter>
    )

    expect(await screen.findByText('Cordless Drill')).toBeInTheDocument()
    expect(getDashboard).toHaveBeenCalledTimes(1)
    expect(getStockMovements).toHaveBeenCalledTimes(1)
    expect(getLowStockProducts).toHaveBeenCalledTimes(1)

    await user.click(
      screen.getByRole('button', { name: /leave dashboard/i })
    )

    expect(screen.getByText('Other route')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: /return to dashboard/i })
    )

    await waitFor(() => {
      expect(getDashboard).toHaveBeenCalledTimes(2)
    })
    expect(getStockMovements).toHaveBeenCalledTimes(2)
    expect(getLowStockProducts).toHaveBeenCalledTimes(2)
  })

  it('translates dashboard content in Arabic with RTL direction', async () => {
    await changeLanguage('ar')
    render(<Dashboard />)

    expect(await screen.findByText('Cordless Drill')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'حركات المخزون الأخيرة' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'المخزون المنخفض' })
    ).toBeInTheDocument()
    expect(screen.getByText('إجمالي المنتجات')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'عرض الكل' })).toHaveLength(2)
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('shows empty states when there are no recent movements or low-stock products', async () => {
    getStockMovements.mockResolvedValue([])
    getLowStockProducts.mockResolvedValue([])
    render(<Dashboard />)

    expect(
      await screen.findByText('No recent stock movements.')
    ).toBeInTheDocument()
    expect(
      screen.getByText('No products are below minimum stock.')
    ).toBeInTheDocument()
  })

  it('shows an error state when dashboard loading fails', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    getDashboard.mockRejectedValue(new Error('network'))
    render(<Dashboard />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to load dashboard data. Please try again.'
    )
    consoleError.mockRestore()
  })
})
