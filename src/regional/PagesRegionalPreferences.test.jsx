import { render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage } from '../i18n'
import Categories from '../pages/Categories'
import Products from '../pages/Products'
import StockMovements from '../pages/StockMovements'
import Suppliers from '../pages/Suppliers'
import Users from '../pages/Users'
import { RegionalPreferencesContext } from './RegionalPreferencesContext'
import { resolveRegionalPreferences } from './regionalPreferences'

vi.mock('../auth/useAuth', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../api/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
  getAllProducts: vi.fn(),
  getStockMovements: vi.fn(),
  createStockMovement: vi.fn(),
  createProduct: vi.fn(),
  getAllCategories: vi.fn(),
  getAllSuppliers: vi.fn(),
  getAllUsers: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
  createSupplier: vi.fn(),
  updateSupplier: vi.fn(),
  deleteSupplier: vi.fn(),
  createUser: vi.fn(),
  updateUser: vi.fn(),
  deleteUser: vi.fn(),
}))

import api, {
  getAllCategories,
  getAllProducts,
  getAllSuppliers,
  getAllUsers,
  getStockMovements,
  createCategory,
  updateCategory,
  deleteCategory,
  createProduct,
  createStockMovement,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  createUser,
  updateUser,
  deleteUser,
} from '../api/api'
import { useAuth } from '../auth/useAuth'

function renderWithPreferences(ui, rawPreferences) {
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
      {ui}
    </RegionalPreferencesContext.Provider>
  )
}

const sampleProduct = {
  id: 1,
  name: 'Cordless Drill',
  sku: 'DRILL-001',
  quantity: 10,
}

function makeMovement(overrides = {}) {
  return {
    id: 1,
    productId: 1,
    productName: 'Cordless Drill',
    type: 'IN',
    quantity: 1234,
    createdAt: '2026-06-30T23:30:00Z',
    ...overrides,
  }
}

function makeUsers() {
  return [
    {
      id: 1,
      username: 'dateonly',
      email: 'dateonly@example.com',
      fullName: 'Date Only',
      role: 'ADMIN',
      enabled: true,
      createdAt: '2026-07-01',
    },
    {
      id: 2,
      username: 'offsetprev',
      email: 'offsetprev@example.com',
      fullName: 'Offset Previous',
      role: 'MANAGER',
      enabled: true,
      createdAt: '2026-06-30T22:30:00Z',
    },
    {
      id: 3,
      username: 'offsetnext',
      email: 'offsetnext@example.com',
      fullName: 'Offset Next',
      role: 'VIEWER',
      enabled: true,
      createdAt: '2026-06-30T23:30:00Z',
    },
  ]
}

describe('pages with saved regional preferences', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    await changeLanguage('en')

    useAuth.mockReturnValue({
      user: {
        id: 1,
        username: 'admin',
        role: 'ADMIN',
        effectiveLanguage: 'EN',
        companyDefaultLanguage: 'EN',
        direction: 'ltr',
      },
    })

    getAllProducts.mockResolvedValue([sampleProduct])
    api.get.mockResolvedValue({ data: [sampleProduct] })
    createProduct.mockResolvedValue({})
    getAllCategories.mockResolvedValue([])
    getAllSuppliers.mockResolvedValue([])
    getStockMovements.mockResolvedValue([makeMovement()])
    createStockMovement.mockResolvedValue({})
    getAllUsers.mockResolvedValue(makeUsers())
    createCategory.mockResolvedValue({})
    updateCategory.mockResolvedValue({})
    deleteCategory.mockResolvedValue({})
    createSupplier.mockResolvedValue({})
    updateSupplier.mockResolvedValue({})
    deleteSupplier.mockResolvedValue({})
    createUser.mockResolvedValue({})
    updateUser.mockResolvedValue({})
    deleteUser.mockResolvedValue({})
  })

  afterEach(async () => {
    await changeLanguage('en')
  })

  it('formats stock movement timestamps and quantities in Casablanca', async () => {
    renderWithPreferences(<StockMovements />, {
      language: 'EN',
      timeZone: 'Africa/Casablanca',
      dateFormat: 'DMY_SLASH',
      numberFormat: 'SPACE_COMMA',
    })

    expect(
      await screen.findByText('01/07/2026 12:30:00 AM')
    ).toBeInTheDocument()
    expect(
      document.querySelector('.movement-positive').textContent.trim()
    ).toBe('+1 234')
  })

  it('formats stock movement timestamps in Istanbul at the next-day boundary', async () => {
    getStockMovements.mockResolvedValue([
      makeMovement({
        quantity: 1000,
        createdAt: '2026-07-01T21:30:00Z',
      }),
    ])

    renderWithPreferences(<StockMovements />, {
      language: 'EN',
      timeZone: 'Europe/Istanbul',
      dateFormat: 'ISO',
      numberFormat: 'COMMA_DOT',
    })

    expect(
      await screen.findByText('2026-07-02 12:30:00 AM')
    ).toBeInTheDocument()
    expect(
      document.querySelector('.movement-positive').textContent.trim()
    ).toBe('+1,000')
  })

  it('formats product prices and stock quantities with saved number formats', async () => {
    api.get.mockResolvedValue({
      data: [
        {
          ...sampleProduct,
          price: 1234.5,
          quantity: 1234,
          minimumStock: 10,
        },
      ],
    })

    renderWithPreferences(<Products />, {
      language: 'EN',
      timeZone: 'Africa/Casablanca',
      dateFormat: 'DMY_SLASH',
      numberFormat: 'DOT_COMMA',
    })

    expect(await screen.findByText('$1.234,50')).toBeInTheDocument()
    expect(screen.getAllByText('1.234').length).toBeGreaterThan(0)
    expect(screen.getByText('10')).toBeInTheDocument()
  })

  it('formats list counts with the shared number formatter', async () => {
    const sparseWithCount = (items, count) => {
      const result = items.slice()
      result.length = count
      return result
    }
    const sparseCategories = sparseWithCount(
      [
        {
          id: 1,
          name: 'Tools',
          description: '',
          createdAt: '2026-07-01',
        },
      ],
      1234
    )
    const sparseSuppliers = sparseWithCount(
      [
        {
          id: 1,
          name: 'Acme',
          contactPerson: '',
          phone: '',
          email: '',
          address: '',
          createdAt: '2026-07-01',
        },
      ],
      1234
    )
    const manyUsers = Array.from({ length: 1234 }, (_, index) => ({
      id: index + 1,
      username: `user${index + 1}`,
      email: `user${index + 1}@example.com`,
      fullName: `User ${index + 1}`,
      role: 'VIEWER',
      enabled: false,
      createdAt: '2026-07-01',
    }))

    api.get.mockResolvedValue({
      data: sparseWithCount([{ ...sampleProduct }], 1234),
    })
    getAllCategories.mockResolvedValue(sparseCategories)
    getAllSuppliers.mockResolvedValue(sparseSuppliers)
    getAllUsers.mockResolvedValue(manyUsers)

    const productsView = renderWithPreferences(<Products />, {
      language: 'EN',
      timeZone: 'UTC',
      dateFormat: 'ISO',
      numberFormat: 'DOT_COMMA',
    })
    expect(
      await within(
        productsView.container.querySelector('.products-stats')
      ).findByText('1.234')
    ).toBeInTheDocument()
    productsView.unmount()

    const categoriesView = renderWithPreferences(<Categories />, {
      language: 'EN',
      timeZone: 'UTC',
      dateFormat: 'ISO',
      numberFormat: 'DOT_COMMA',
    })
    expect(
      await within(
        categoriesView.container.querySelector('.categories-stats')
      ).findByText('1.234')
    ).toBeInTheDocument()
    categoriesView.unmount()

    const suppliersView = renderWithPreferences(<Suppliers />, {
      language: 'EN',
      timeZone: 'UTC',
      dateFormat: 'ISO',
      numberFormat: 'DOT_COMMA',
    })
    expect(
      await within(
        suppliersView.container.querySelector('.suppliers-stats')
      ).findByText('1.234')
    ).toBeInTheDocument()
    suppliersView.unmount()

    const usersView = renderWithPreferences(<Users />, {
      language: 'EN',
      timeZone: 'UTC',
      dateFormat: 'ISO',
      numberFormat: 'DOT_COMMA',
    })
    expect(
      await within(
        usersView.container.querySelector('.users-stats')
      ).findByText('1.234')
    ).toBeInTheDocument()
    usersView.unmount()
  })

  it('preserves date-only user dates while converting offset timestamps in the saved timezone', async () => {
    renderWithPreferences(<Users />, {
      language: 'EN',
      timeZone: 'Africa/Casablanca',
      dateFormat: 'ISO',
      numberFormat: 'COMMA_DOT',
    })

    const dateOnlyRow = (await screen.findByText('dateonly')).closest(
      'tr'
    )
    const offsetPrevRow = screen.getByText('offsetprev').closest('tr')
    const offsetNextRow = screen.getByText('offsetnext').closest('tr')

    // Date-only values stay on their calendar date without shifting.
    expect(within(dateOnlyRow).getByText('2026-07-01')).toBeInTheDocument()

    // 2026-06-30T22:30Z is 2026-06-30 23:30 in Casablanca.
    expect(within(offsetPrevRow).getByText('2026-06-30')).toBeInTheDocument()

    // 2026-06-30T23:30Z is 2026-07-01 00:30 in Casablanca.
    expect(within(offsetNextRow).getByText('2026-07-01')).toBeInTheDocument()
  })
})
