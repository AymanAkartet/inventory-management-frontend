import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage } from '../i18n'
import { ROLES } from '../auth/permissions'
import Categories from './Categories'
import Customers from './Customers'
import Products from './Products'
import Purchases from './Purchases'
import Sales from './Sales'
import StockMovements from './StockMovements'
import Suppliers from './Suppliers'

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
  createProduct: vi.fn(),
  getAllCategories: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
  getAllSuppliers: vi.fn(),
  createSupplier: vi.fn(),
  updateSupplier: vi.fn(),
  deleteSupplier: vi.fn(),
  getAllPurchases: vi.fn(),
  createPurchase: vi.fn(),
  receivePurchase: vi.fn(),
  cancelPurchase: vi.fn(),
  getAllSales: vi.fn(),
  createSale: vi.fn(),
  completeSale: vi.fn(),
  cancelSale: vi.fn(),
  getStockMovements: vi.fn(),
  createStockMovement: vi.fn(),
}))

import api, {
  cancelPurchase,
  cancelSale,
  createCategory,
  createProduct,
  createPurchase,
  createSale,
  createStockMovement,
  createSupplier,
  deleteCategory,
  deleteSupplier,
  getAllCategories,
  getAllProducts,
  getAllPurchases,
  getAllSales,
  getAllSuppliers,
  getStockMovements,
  receivePurchase,
} from '../api/api'
import { useAuth } from '../auth/useAuth'

const sampleProduct = {
  id: 1,
  name: 'Cordless Drill',
  sku: 'DRILL-001',
  description: '18V drill',
  price: 120,
  costPrice: 80,
  quantity: 10,
  minimumStock: 2,
  category: { id: 1, name: 'Power Tools' },
}

const sampleCategory = {
  id: 1,
  name: 'Power Tools',
  description: 'Electric tools',
  createdAt: '2026-01-01T10:00:00',
}

const sampleSupplier = {
  id: 1,
  name: 'Acme Supply',
  contactPerson: 'Sam',
  phone: '555-0101',
  email: 'sam@acme.example',
  address: '1 Supply Road',
  createdAt: '2026-01-01T10:00:00',
}

const sampleCustomer = {
  id: 1,
  name: 'Jane Buyer',
  phone: '555-0102',
  email: 'jane@example.com',
  address: '2 Buyer Lane',
  createdAt: '2026-01-01T10:00:00',
}

const samplePurchase = {
  id: 1,
  supplier: { id: 1, name: 'Acme Supply' },
  items: [
    {
      id: 1,
      product: { id: 1, name: 'Cordless Drill' },
      quantity: 5,
    },
  ],
  totalAmount: 400,
  purchaseDate: '2026-01-02T10:00:00',
  status: 'PENDING',
}

const sampleSale = {
  id: 1,
  customer: { id: 1, name: 'Jane Buyer' },
  items: [
    {
      id: 1,
      product: { id: 1, name: 'Cordless Drill' },
      quantity: 2,
    },
  ],
  totalAmount: 240,
  saleDate: '2026-01-02T10:00:00',
  status: 'PENDING',
}

const sampleMovement = {
  id: 1,
  productId: 1,
  productName: 'Cordless Drill',
  type: 'IN',
  quantity: 5,
  createdAt: '2026-01-02T10:00:00',
}

function renderForRole(component, role) {
  useAuth.mockReturnValue({
    user: { id: 1, username: 'tester', role },
    logout: vi.fn(),
  })

  return render(component)
}

describe('role-based page actions', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    await changeLanguage('en')

    api.get.mockImplementation(async (url) => {
      if (url === '/products') {
        return { data: [sampleProduct] }
      }

      if (url === '/customers') {
        return { data: [sampleCustomer] }
      }

      return { data: [] }
    })
    api.post.mockResolvedValue({ data: {} })
    api.put.mockResolvedValue({ data: {} })
    api.delete.mockResolvedValue({ data: {} })

    getAllProducts.mockResolvedValue([sampleProduct])
    getAllCategories.mockResolvedValue([sampleCategory])
    getAllSuppliers.mockResolvedValue([sampleSupplier])
    getAllPurchases.mockResolvedValue([samplePurchase])
    getAllSales.mockResolvedValue([sampleSale])
    getStockMovements.mockResolvedValue([sampleMovement])
  })

  const masterDataCases = [
    {
      label: 'Products',
      Component: Products,
      rowText: 'Cordless Drill',
      addButton: /add product/i,
      createMock: createProduct,
      deleteMock: api.delete,
    },
    {
      label: 'Categories',
      Component: Categories,
      rowText: 'Power Tools',
      addButton: /add category/i,
      createMock: createCategory,
      deleteMock: deleteCategory,
    },
    {
      label: 'Suppliers',
      Component: Suppliers,
      rowText: 'Acme Supply',
      addButton: /add supplier/i,
      createMock: createSupplier,
      deleteMock: deleteSupplier,
    },
    {
      label: 'Customers',
      Component: Customers,
      rowText: 'Jane Buyer',
      addButton: /add customer/i,
      createMock: api.post,
      deleteMock: api.delete,
    },
  ]

  describe.each(masterDataCases)(
    '$label master data actions',
    ({
      Component,
      rowText,
      addButton,
      createMock,
      deleteMock,
    }) => {
      it('ADMIN can create, edit, and delete', async () => {
        renderForRole(<Component />, ROLES.ADMIN)

        expect(await screen.findByText(rowText)).toBeInTheDocument()
        expect(
          screen.getByRole('button', { name: addButton })
        ).toBeInTheDocument()
        expect(
          screen.getByRole('button', { name: /^edit$/i })
        ).toBeInTheDocument()
        expect(
          screen.getByRole('button', { name: /^delete$/i })
        ).toBeInTheDocument()
        expect(createMock).not.toHaveBeenCalled()
        expect(deleteMock).not.toHaveBeenCalled()
      })

      it('MANAGER can create and edit but cannot delete', async () => {
        renderForRole(<Component />, ROLES.MANAGER)

        expect(await screen.findByText(rowText)).toBeInTheDocument()
        expect(
          screen.getByRole('button', { name: addButton })
        ).toBeInTheDocument()
        expect(
          screen.getByRole('button', { name: /^edit$/i })
        ).toBeInTheDocument()
        expect(
          screen.queryByRole('button', { name: /^delete$/i })
        ).not.toBeInTheDocument()
        expect(deleteMock).not.toHaveBeenCalled()
      })

      it.each([ROLES.STOCK_KEEPER, ROLES.VIEWER])(
        '%s is read-only and cannot trigger mutations',
        async (role) => {
          renderForRole(<Component />, role)

          expect(await screen.findByText(rowText)).toBeInTheDocument()
          expect(
            screen.queryByRole('button', { name: addButton })
          ).not.toBeInTheDocument()
          expect(
            screen.queryByRole('button', { name: /^edit$/i })
          ).not.toBeInTheDocument()
          expect(
            screen.queryByRole('button', { name: /^delete$/i })
          ).not.toBeInTheDocument()
          expect(createMock).not.toHaveBeenCalled()
          expect(deleteMock).not.toHaveBeenCalled()
        }
      )
    }
  )

  describe('Purchases actions', () => {
    it.each([ROLES.ADMIN, ROLES.MANAGER])(
      '%s can create, receive, and cancel purchases',
      async (role) => {
        renderForRole(<Purchases />, role)

        expect(await screen.findByText('#1')).toBeInTheDocument()
        expect(
          screen.getByRole('button', { name: /new purchase/i })
        ).toBeInTheDocument()
        expect(
          screen.getByRole('button', { name: /^receive$/i })
        ).toBeInTheDocument()
        expect(
          screen.getByRole('button', { name: /^cancel$/i })
        ).toBeInTheDocument()
        expect(createPurchase).not.toHaveBeenCalled()
        expect(receivePurchase).not.toHaveBeenCalled()
        expect(cancelPurchase).not.toHaveBeenCalled()
      }
    )

    it('STOCK_KEEPER can receive but cannot create or cancel purchases', async () => {
      renderForRole(<Purchases />, ROLES.STOCK_KEEPER)

      expect(await screen.findByText('#1')).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /new purchase/i })
      ).not.toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: /^receive$/i })
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /^cancel$/i })
      ).not.toBeInTheDocument()
      expect(createPurchase).not.toHaveBeenCalled()
      expect(cancelPurchase).not.toHaveBeenCalled()
    })

    it('VIEWER sees purchase history without mutation controls', async () => {
      renderForRole(<Purchases />, ROLES.VIEWER)

      expect(await screen.findByText('#1')).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /new purchase/i })
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /^receive$/i })
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /^cancel$/i })
      ).not.toBeInTheDocument()
      expect(createPurchase).not.toHaveBeenCalled()
      expect(receivePurchase).not.toHaveBeenCalled()
      expect(cancelPurchase).not.toHaveBeenCalled()
    })
  })

  describe('Sales actions', () => {
    it.each([ROLES.ADMIN, ROLES.MANAGER])(
      '%s can create, complete, and cancel sales',
      async (role) => {
        renderForRole(<Sales />, role)

        expect(await screen.findByText('#1')).toBeInTheDocument()
        expect(
          screen.getByRole('button', { name: /new sale/i })
        ).toBeInTheDocument()
        expect(
          screen.getByRole('button', { name: /^complete$/i })
        ).toBeInTheDocument()
        expect(
          screen.getByRole('button', { name: /^cancel$/i })
        ).toBeInTheDocument()
        expect(createSale).not.toHaveBeenCalled()
        expect(cancelSale).not.toHaveBeenCalled()
      }
    )

    it('STOCK_KEEPER can complete but cannot create or cancel sales', async () => {
      renderForRole(<Sales />, ROLES.STOCK_KEEPER)

      expect(await screen.findByText('#1')).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /new sale/i })
      ).not.toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: /^complete$/i })
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /^cancel$/i })
      ).not.toBeInTheDocument()
      expect(createSale).not.toHaveBeenCalled()
      expect(cancelSale).not.toHaveBeenCalled()
    })

    it('VIEWER sees sales history without mutation controls', async () => {
      renderForRole(<Sales />, ROLES.VIEWER)

      expect(await screen.findByText('#1')).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /new sale/i })
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /^complete$/i })
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /^cancel$/i })
      ).not.toBeInTheDocument()
      expect(createSale).not.toHaveBeenCalled()
      expect(cancelSale).not.toHaveBeenCalled()
    })
  })

  describe('Stock movement actions', () => {
    it.each([ROLES.ADMIN, ROLES.MANAGER, ROLES.STOCK_KEEPER])(
      '%s can create stock movements and view history',
      async (role) => {
        renderForRole(<StockMovements />, role)

        expect(
          await screen.findByRole('heading', {
            name: /new stock movement/i,
          })
        ).toBeInTheDocument()
        expect(
          screen.getByRole('button', { name: /save movement/i })
        ).toBeInTheDocument()
        expect(await screen.findByText('Movement History')).toBeInTheDocument()
        expect(screen.getAllByText('Cordless Drill').length).toBeGreaterThan(0)
        expect(createStockMovement).not.toHaveBeenCalled()
      }
    )

    it('VIEWER can only view movement history', async () => {
      renderForRole(<StockMovements />, ROLES.VIEWER)

      expect(await screen.findByText('Movement History')).toBeInTheDocument()
      expect(await screen.findByText('+5')).toBeInTheDocument()
      expect(
        screen.queryByRole('heading', {
          name: /new stock movement/i,
        })
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /save movement/i })
      ).not.toBeInTheDocument()
      expect(createStockMovement).not.toHaveBeenCalled()
    })
  })
})
