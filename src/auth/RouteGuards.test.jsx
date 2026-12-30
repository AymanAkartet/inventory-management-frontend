import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App, { AppRoutes } from '../App'
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from './tokenStorage'

vi.mock('../api/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
  getDashboard: vi.fn(),
  getStockMovements: vi.fn(),
  createStockMovement: vi.fn(),
  getAllProducts: vi.fn(),
  createProduct: vi.fn(),
  getLowStockProducts: vi.fn(),
  getAllCategories: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
  getAllSuppliers: vi.fn(),
  getSupplierById: vi.fn(),
  createSupplier: vi.fn(),
  updateSupplier: vi.fn(),
  deleteSupplier: vi.fn(),
  getAllPurchases: vi.fn(),
  getPurchaseById: vi.fn(),
  createPurchase: vi.fn(),
  receivePurchase: vi.fn(),
  cancelPurchase: vi.fn(),
  getAllSales: vi.fn(),
  getSaleById: vi.fn(),
  createSale: vi.fn(),
  completeSale: vi.fn(),
  cancelSale: vi.fn(),
  getFinancialReport: vi.fn(),
  exportFinancialReportPdf: vi.fn(),
  exportFinancialReportExcel: vi.fn(),
  getInventoryValuationReport: vi.fn(),
  exportInventoryValuationPdf: vi.fn(),
  exportInventoryValuationExcel: vi.fn(),
  getDetailedSalesReport: vi.fn(),
  login: vi.fn(),
  register: vi.fn(),
  getCurrentUser: vi.fn(),
  getAllUsers: vi.fn(),
  getUserById: vi.fn(),
  createUser: vi.fn(),
  updateUser: vi.fn(),
  deleteUser: vi.fn(),
  getPersonalSettings: vi.fn(),
  updatePersonalProfile: vi.fn(),
  changePassword: vi.fn(),
  getPersonalRegionalPreferences: vi.fn(),
  updatePersonalRegionalPreferences: vi.fn(),
  getCompanyLanguage: vi.fn(),
  updateCompanyLanguage: vi.fn(),
}))

import api, {
  getAllCategories,
  getAllProducts,
  getAllPurchases,
  getAllSales,
  getAllSuppliers,
  getAllUsers,
  getCompanyLanguage,
  getCurrentUser,
  getDashboard,
  getDetailedSalesReport,
  getFinancialReport,
  getInventoryValuationReport,
  getLowStockProducts,
  getPersonalRegionalPreferences,
  getPersonalSettings,
  getStockMovements,
  login,
} from '../api/api'

const sampleProduct = {
  id: 1,
  name: 'Cordless Drill',
  sku: 'DRILL-001',
  category: { id: 1, name: 'Tools' },
  price: 120,
  costPrice: 80,
  quantity: 10,
  minimumStock: 2,
}

const sampleUser = {
  id: 1,
  username: 'admin',
  email: 'admin@example.com',
  fullName: 'System Administrator',
  role: 'ADMIN',
  enabled: true,
  createdAt: '2026-01-15T10:30:00',
}

const pendingPromise = () => new Promise(() => {})

function renderRoutes(initialEntries) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AppRoutes />
    </MemoryRouter>
  )
}

function setAuthenticatedAdmin() {
  setAccessToken('admin-session-token')
  getCurrentUser.mockResolvedValue({
    id: 1,
    username: 'admin',
    role: 'ADMIN',
  })
}

describe('authentication routing', () => {
  beforeEach(() => {
    clearAccessToken()
    window.sessionStorage.clear()
    window.localStorage.clear()
    window.history.replaceState({}, '', '/')
    vi.resetAllMocks()

    api.get.mockImplementation(async (url) => {
      if (url === '/products') {
        return { data: [sampleProduct] }
      }

      return { data: [] }
    })
    api.post.mockResolvedValue({ data: {} })
    api.put.mockResolvedValue({ data: {} })
    api.delete.mockResolvedValue({ data: {} })

    getDashboard.mockResolvedValue({
      totalProducts: 1,
      totalStock: 10,
      lowStockProducts: 0,
      totalStockOut: 0,
    })
    getStockMovements.mockResolvedValue([])
    getLowStockProducts.mockResolvedValue([])
    getAllProducts.mockResolvedValue([sampleProduct])
    getAllCategories.mockResolvedValue([{ id: 1, name: 'Tools' }])
    getAllSuppliers.mockResolvedValue([])
    getAllPurchases.mockResolvedValue([])
    getAllSales.mockResolvedValue([])
    getAllUsers.mockResolvedValue([sampleUser])
    getFinancialReport.mockImplementation(pendingPromise)
    getDetailedSalesReport.mockImplementation(pendingPromise)
    getInventoryValuationReport.mockImplementation(pendingPromise)
    getCurrentUser.mockResolvedValue({
      id: 1,
      username: 'admin',
      role: 'ADMIN',
    })
    getPersonalSettings.mockResolvedValue(sampleUser)
    getPersonalRegionalPreferences.mockResolvedValue({
      language: null,
      timeZone: null,
      dateFormat: null,
      numberFormat: null,
      updatedAt: null,
    })
    getCompanyLanguage.mockResolvedValue({
      language: 'EN',
      direction: 'ltr',
    })
    login.mockResolvedValue({
      accessToken: 'issued-login-token',
      tokenType: 'Bearer',
      expiresAt: '2026-12-20T12:00:00Z',
      user: {
        id: 1,
        username: 'admin',
        role: 'ADMIN',
      },
    })
  })

  afterEach(() => {
    clearAccessToken()
    window.sessionStorage.clear()
    window.localStorage.clear()
    window.history.replaceState({}, '', '/')
  })

  it('does not render protected content while authentication is initializing', () => {
    setAccessToken('stored-session-token')
    getCurrentUser.mockImplementation(pendingPromise)

    renderRoutes(['/products'])

    expect(
      screen.getByRole('status')
    ).toHaveTextContent(/checking your session/i)
    expect(
      screen.queryByRole('heading', { name: /^products$/i })
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Cordless Drill')).not.toBeInTheDocument()
  })

  it('redirects unauthenticated users to login without calling /auth/me', async () => {
    renderRoutes(['/products'])

    expect(
      await screen.findByRole('heading', { name: /^sign in$/i })
    ).toBeInTheDocument()
    expect(getCurrentUser).not.toHaveBeenCalled()
    expect(
      screen.queryByRole('heading', { name: /^products$/i })
    ).not.toBeInTheDocument()
  })

  it('renders the intended protected route for an authenticated user', async () => {
    setAuthenticatedAdmin()

    renderRoutes(['/products'])

    expect(
      await screen.findByRole('heading', { name: /^products$/i })
    ).toBeInTheDocument()
    expect(await screen.findByText('Cordless Drill')).toBeInTheDocument()
    expect(getCurrentUser).toHaveBeenCalledTimes(1)
  })

  it('preserves the intended path, search, and hash after login', async () => {
    const user = userEvent.setup()

    window.history.pushState(
      {},
      '',
      '/products?search=drill#inventory'
    )

    render(<App />)

    expect(
      await screen.findByRole('heading', { name: /^sign in$/i })
    ).toBeInTheDocument()

    await user.type(
      screen.getByLabelText(/username or email/i),
      'admin'
    )
    await user.type(screen.getByLabelText(/^password$/i), 'AdminPass123')
    await user.click(
      screen.getByRole('button', { name: /^sign in$/i })
    )

    expect(
      await screen.findByRole('heading', { name: /^products$/i })
    ).toBeInTheDocument()
    expect(login).toHaveBeenCalledWith('admin', 'AdminPass123')

    await waitFor(() => {
      expect(window.location.pathname).toBe('/products')
    })
    expect(window.location.search).toBe('?search=drill')
    expect(window.location.hash).toBe('#inventory')
  })

  it.each(['/login', '/register'])(
    'redirects authenticated users away from %s',
    async (path) => {
      setAuthenticatedAdmin()

      renderRoutes([path])

      expect(
        await screen.findByRole('heading', { name: /^dashboard$/i })
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('heading', { name: /^sign in$/i })
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('heading', { name: /create an account/i })
      ).not.toBeInTheDocument()
    }
  )

  it.each(['STOCK_KEEPER', 'VIEWER'])(
    'redirects %s users away from reports to the forbidden page',
    async (role) => {
      setAccessToken('restricted-role-token')
      getCurrentUser.mockResolvedValue({
        id: 7,
        username: 'restricted',
        role,
      })

      renderRoutes(['/reports'])

      expect(
        await screen.findByRole('heading', { name: /access denied/i })
      ).toBeInTheDocument()
      expect(
        screen.getByRole('link', { name: /back to dashboard/i })
      ).toHaveAttribute('href', '/')
      expect(
        screen.queryByRole('heading', { name: /reports & analytics/i })
      ).not.toBeInTheDocument()
    }
  )

  it.each(['ADMIN', 'MANAGER'])(
    'allows %s users to access reports',
    async (role) => {
      setAccessToken(`${role.toLowerCase()}-session-token`)
      getCurrentUser.mockResolvedValue({
        id: 4,
        username: role.toLowerCase(),
        role,
      })

      renderRoutes(['/reports'])

      expect(
        await screen.findByRole('heading', {
          name: /reports & analytics/i,
        })
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('heading', { name: /access denied/i })
      ).not.toBeInTheDocument()
    }
  )

  it('allows ADMIN users to access user management', async () => {
    setAuthenticatedAdmin()

    renderRoutes(['/users'])

    expect(
      await screen.findByRole('heading', { name: /user management/i })
    ).toBeInTheDocument()
    expect(await screen.findByText('admin@example.com')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /^users$/i })
    ).toHaveAttribute('href', '/users')
    expect(getAllUsers).toHaveBeenCalledTimes(1)
  })

  it.each(['MANAGER', 'STOCK_KEEPER', 'VIEWER'])(
    'redirects %s users away from user management to the forbidden page',
    async (role) => {
      setAccessToken(`${role.toLowerCase()}-users-token`)
      getCurrentUser.mockResolvedValue({
        id: 8,
        username: `${role.toLowerCase()}-user`,
        role,
      })

      renderRoutes(['/users'])

      expect(
        await screen.findByRole('heading', { name: /access denied/i })
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('heading', { name: /user management/i })
      ).not.toBeInTheDocument()
      expect(getAllUsers).not.toHaveBeenCalled()
    }
  )

  it('redirects unauthenticated users from user management to login', async () => {
    renderRoutes(['/users'])

    expect(
      await screen.findByRole('heading', { name: /^sign in$/i })
    ).toBeInTheDocument()
    expect(getAllUsers).not.toHaveBeenCalled()
  })

  it('allows VIEWER users to access settings from the sidebar link', async () => {
    setAccessToken('viewer-settings-token')
    getCurrentUser.mockResolvedValue({
      id: 7,
      username: 'viewer',
      role: 'VIEWER',
      effectiveLanguage: 'EN',
      companyDefaultLanguage: 'EN',
      direction: 'ltr',
    })
    getPersonalSettings.mockResolvedValue({
      ...sampleUser,
      id: 7,
      username: 'viewer',
      email: 'viewer@example.com',
      fullName: 'Vera Viewer',
      role: 'VIEWER',
    })

    renderRoutes(['/settings'])

    expect(
      await screen.findByRole('heading', { name: /^settings$/i })
    ).toBeInTheDocument()
    expect(await screen.findByText('viewer')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /^settings$/i })
    ).toHaveAttribute('href', '/settings')
    expect(
      await screen.findByText(
        'Only administrators can change the company default language.'
      )
    ).toBeInTheDocument()
    expect(getPersonalSettings).toHaveBeenCalledTimes(1)
    expect(getPersonalRegionalPreferences).toHaveBeenCalledTimes(1)
    expect(getCompanyLanguage).toHaveBeenCalledTimes(1)
  })

  it('redirects unauthenticated users from settings to login', async () => {
    renderRoutes(['/settings'])

    expect(
      await screen.findByRole('heading', { name: /^sign in$/i })
    ).toBeInTheDocument()
    expect(getPersonalSettings).not.toHaveBeenCalled()
  })

  it('redirects unauthenticated unknown routes to login safely', async () => {
    renderRoutes(['/does-not-exist'])

    expect(
      await screen.findByRole('heading', { name: /^sign in$/i })
    ).toBeInTheDocument()
    expect(getCurrentUser).not.toHaveBeenCalled()
  })

  it('redirects authenticated unknown routes to the dashboard safely', async () => {
    setAuthenticatedAdmin()

    renderRoutes(['/does-not-exist'])

    expect(
      await screen.findByRole('heading', { name: /^dashboard$/i })
    ).toBeInTheDocument()
    expect(getDashboard).toHaveBeenCalledTimes(1)
  })

  it('does not redirect authenticated users back to login from a protected route', async () => {
    setAuthenticatedAdmin()

    renderRoutes(['/products'])

    expect(
      await screen.findByRole('heading', { name: /^products$/i })
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: /^sign in$/i })
    ).not.toBeInTheDocument()
  })

  it('logs out, clears authentication, and returns to login', async () => {
    const user = userEvent.setup()
    setAuthenticatedAdmin()

    renderRoutes(['/'])

    expect(
      await screen.findByRole('heading', { name: /^dashboard$/i })
    ).toBeInTheDocument()
    expect(screen.getByText('admin')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: /^logout$/i })
    )

    expect(
      await screen.findByRole('heading', { name: /^sign in$/i })
    ).toBeInTheDocument()
    expect(getAccessToken()).toBeNull()
    expect(
      window.sessionStorage.getItem('inventory.accessToken')
    ).toBeNull()
  })

  it('never exposes the access token in rendered UI or console output', async () => {
    const token = 'super-secret-ui-token-123'
    const consoleSpies = ['log', 'info', 'warn', 'error', 'debug'].map(
      (method) =>
        vi.spyOn(console, method).mockImplementation(() => {})
    )

    setAccessToken(token)
    getCurrentUser.mockResolvedValue({
      id: 1,
      username: 'admin',
      role: 'ADMIN',
    })

    try {
      renderRoutes(['/'])

      expect(
        await screen.findByRole('heading', { name: /^dashboard$/i })
      ).toBeInTheDocument()
      expect(document.body.textContent).not.toContain(token)
      expect(document.body.innerHTML).not.toContain(token)

      const loggedOutput = consoleSpies
        .flatMap((spy) =>
          spy.mock.calls.map((call) =>
            call
              .map((argument) => {
                if (typeof argument === 'string') {
                  return argument
                }

                try {
                  return JSON.stringify(argument)
                } catch {
                  return String(argument)
                }
              })
              .join(' ')
          )
        )
        .join('\n')

      expect(loggedOutput).not.toContain(token)
    } finally {
      consoleSpies.forEach((spy) => spy.mockRestore())
    }
  })
})
