import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage } from '../i18n'
import StockMovements from './StockMovements'

vi.mock('../auth/useAuth', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../api/api', () => ({
  getAllProducts: vi.fn(),
  getStockMovements: vi.fn(),
  createStockMovement: vi.fn(),
}))

import {
  createStockMovement,
  getAllProducts,
  getStockMovements,
} from '../api/api'
import { useAuth } from '../auth/useAuth'

const sampleProduct = {
  id: 1,
  name: 'Cordless Drill',
  sku: 'DRILL-001',
  quantity: 10,
}

const sampleMovement = {
  id: 1,
  productId: 1,
  productName: 'Cordless Drill',
  type: 'IN',
  quantity: 5,
  createdAt: '2026-01-02T10:00:00',
}

describe('StockMovements', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    await changeLanguage('en')

    useAuth.mockReturnValue({
      user: { id: 1, username: 'admin', role: 'ADMIN' },
      logout: vi.fn(),
    })
    getAllProducts.mockResolvedValue([sampleProduct])
    getStockMovements.mockResolvedValue([sampleMovement])
    createStockMovement.mockResolvedValue({})
  })

  it('renders the translated stock movement form and history table', async () => {
    render(<StockMovements />)

    expect(await screen.findByText('Cordless Drill')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Stock Movements' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'New Stock Movement' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Movement History' })
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Product *')).toBeInTheDocument()
    expect(screen.getByLabelText('Quantity *')).toBeInTheDocument()
    expect(
      screen.getByPlaceholderText('Enter quantity')
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Save Movement' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Product' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Movement Type' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Quantity' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Date' })
    ).toBeInTheDocument()
    expect(screen.getByText('+5')).toBeInTheDocument()
    expect(screen.getByText(/Product ID:/)).toBeInTheDocument()
    expect(screen.getAllByText('Stock In')).toHaveLength(2)
  })

  it('shows the translated loading state', () => {
    getStockMovements.mockReturnValue(new Promise(() => {}))
    render(<StockMovements />)

    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading movements...'
    )
  })

  it('renders Arabic labels and the stock movement form in RTL', async () => {
    await changeLanguage('ar')
    render(<StockMovements />)

    expect(await screen.findByText('Cordless Drill')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'حركات المخزون' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'حركة مخزون جديدة' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'سجل الحركات' })
    ).toBeInTheDocument()
    expect(screen.getByLabelText('المنتج *')).toBeInTheDocument()
    expect(screen.getByLabelText('الكمية *')).toBeInTheDocument()
    expect(
      screen.getByPlaceholderText('أدخل الكمية')
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'إدخال مخزون' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'إخراج مخزون' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'حفظ الحركة' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'نوع الحركة' })
    ).toBeInTheDocument()
    expect(screen.getByText(/معرّف المنتج:/)).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('shows the translated empty state when there are no movements', async () => {
    getStockMovements.mockResolvedValue([])
    render(<StockMovements />)

    expect(
      await screen.findByText('No stock movements yet.')
    ).toBeInTheDocument()
  })

  it('shows the translated load error state', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    getAllProducts.mockRejectedValue(new Error('network'))
    render(<StockMovements />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to load stock movements.'
    )
    consoleError.mockRestore()
  })

  it('creates an IN movement and shows the translated success message', async () => {
    const user = userEvent.setup()
    render(<StockMovements />)

    await screen.findByRole('option', {
      name: 'Cordless Drill (DRILL-001)',
    })

    await user.selectOptions(
      screen.getByLabelText('Product *'),
      '1'
    )
    expect(
      await screen.findByText(/Available stock:/)
    ).toBeInTheDocument()
    await user.type(
      screen.getByLabelText('Quantity *'),
      '3'
    )
    await user.click(
      screen.getByRole('button', { name: 'Save Movement' })
    )

    expect(createStockMovement).toHaveBeenCalledWith(1, 'IN', 3)
    expect(
      await screen.findByText('Stock added successfully!')
    ).toBeInTheDocument()
    expect(getAllProducts).toHaveBeenCalledTimes(2)
  })

  it('shows the translated processing state while saving', async () => {
    let resolveCreate
    createStockMovement.mockReturnValue(
      new Promise((resolve) => {
        resolveCreate = resolve
      })
    )
    const user = userEvent.setup()
    render(<StockMovements />)

    await screen.findByRole('option', {
      name: 'Cordless Drill (DRILL-001)',
    })
    await user.selectOptions(
      screen.getByLabelText('Product *'),
      '1'
    )
    await user.type(
      screen.getByLabelText('Quantity *'),
      '3'
    )
    await user.click(
      screen.getByRole('button', { name: 'Save Movement' })
    )

    const processingButton = screen.getByRole('button', {
      name: 'Processing...',
    })
    expect(processingButton).toBeDisabled()

    await act(async () => {
      resolveCreate({})
    })
    expect(
      await screen.findByText('Stock added successfully!')
    ).toBeInTheDocument()
  })

  it('creates an OUT movement and shows the translated success message', async () => {
    const user = userEvent.setup()
    render(<StockMovements />)

    await screen.findByRole('option', {
      name: 'Cordless Drill (DRILL-001)',
    })

    await user.click(
      screen.getByRole('button', { name: 'Stock Out' })
    )
    await user.selectOptions(
      screen.getByLabelText('Product *'),
      '1'
    )
    await user.type(
      screen.getByLabelText('Quantity *'),
      '2'
    )
    await user.click(
      screen.getByRole('button', { name: 'Save Movement' })
    )

    expect(createStockMovement).toHaveBeenCalledWith(1, 'OUT', 2)
    expect(
      await screen.findByText('Stock removed successfully!')
    ).toBeInTheDocument()
  })

  it('shows the translated movement creation error fallback', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    createStockMovement.mockRejectedValueOnce(new Error('failed'))
    const user = userEvent.setup()
    render(<StockMovements />)

    await screen.findByRole('option', {
      name: 'Cordless Drill (DRILL-001)',
    })
    await user.selectOptions(
      screen.getByLabelText('Product *'),
      '1'
    )
    await user.type(
      screen.getByLabelText('Quantity *'),
      '3'
    )
    await user.click(
      screen.getByRole('button', { name: 'Save Movement' })
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to create stock movement. Please check the quantity and available stock.'
    )
    consoleError.mockRestore()
  })

  it('shows the backend movement error detail unchanged', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    createStockMovement.mockRejectedValueOnce({
      response: {
        data: {
          detail: 'Insufficient stock for this product.',
        },
      },
    })
    const user = userEvent.setup()
    render(<StockMovements />)

    await screen.findByRole('option', {
      name: 'Cordless Drill (DRILL-001)',
    })
    await user.click(
      screen.getByRole('button', { name: 'Stock Out' })
    )
    await user.selectOptions(
      screen.getByLabelText('Product *'),
      '1'
    )
    await user.type(
      screen.getByLabelText('Quantity *'),
      '99'
    )
    await user.click(
      screen.getByRole('button', { name: 'Save Movement' })
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Insufficient stock for this product.'
    )
    consoleError.mockRestore()
  })
})
