import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage } from '../i18n'
import Products from './Products'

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
  createProduct: vi.fn(),
  getAllCategories: vi.fn(),
}))

import api, { getAllCategories } from '../api/api'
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
}

describe('Products', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    await changeLanguage('en')

    useAuth.mockReturnValue({
      user: { id: 1, username: 'admin', role: 'ADMIN' },
      logout: vi.fn(),
    })
    api.get.mockResolvedValue({ data: [sampleProduct] })
    getAllCategories.mockResolvedValue([sampleCategory])
  })

  it('renders the translated products table and status labels', async () => {
    render(<Products />)

    expect(await screen.findByText('Cordless Drill')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Products' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Product Name' })
    ).toBeInTheDocument()
    expect(screen.getByText('DRILL-001')).toBeInTheDocument()
    expect(screen.getByText('In Stock')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /add product/i })
    ).toBeInTheDocument()
  })

  it('renders Arabic labels and the add-product dialog with RTL direction', async () => {
    const user = userEvent.setup()
    await changeLanguage('ar')
    render(<Products />)

    expect(await screen.findByText('Cordless Drill')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'المنتجات' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'اسم المنتج' })
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'إضافة منتج' })
    )

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'إضافة منتج جديد' })
    ).toBeInTheDocument()
    expect(screen.getByLabelText('اسم المنتج *')).toBeInTheDocument()
    expect(
      screen.getByPlaceholderText('أدخل اسم المنتج')
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'إغلاق' })
    ).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('shows the translated empty state when no products match', async () => {
    render(<Products />)
    expect(await screen.findByText('Cordless Drill')).toBeInTheDocument()

    const user = userEvent.setup()
    await user.type(
      screen.getByRole('textbox', { name: 'Search products' }),
      'no-match'
    )

    expect(screen.getByText('No products found.')).toBeInTheDocument()
  })

  it('shows the translated load error state', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    api.get.mockRejectedValue(new Error('network'))
    render(<Products />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to load products.'
    )
    consoleError.mockRestore()
  })
})
