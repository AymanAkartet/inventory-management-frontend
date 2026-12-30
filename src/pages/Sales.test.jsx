import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage } from '../i18n'
import Sales from './Sales'

vi.mock('../auth/useAuth', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../api/api', () => ({
  default: {
    get: vi.fn(),
  },
  getAllSales: vi.fn(),
  getAllProducts: vi.fn(),
  createSale: vi.fn(),
  completeSale: vi.fn(),
  cancelSale: vi.fn(),
}))

import api, {
  cancelSale,
  completeSale,
  createSale,
  getAllProducts,
  getAllSales,
} from '../api/api'
import { useAuth } from '../auth/useAuth'

const sampleProduct = {
  id: 1,
  name: 'Cordless Drill',
  sku: 'DRILL-001',
  price: 120,
  quantity: 10,
}

const sampleCustomer = {
  id: 1,
  name: 'Jane Buyer',
  phone: '555-0102',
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

describe('Sales', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    await changeLanguage('en')

    useAuth.mockReturnValue({
      user: { id: 1, username: 'admin', role: 'ADMIN' },
      logout: vi.fn(),
    })
    api.get.mockResolvedValue({ data: [sampleCustomer] })
    getAllSales.mockResolvedValue([sampleSale])
    getAllProducts.mockResolvedValue([sampleProduct])
    createSale.mockResolvedValue({})
    completeSale.mockResolvedValue({})
    cancelSale.mockResolvedValue({})
  })

  it('renders the translated sales summary, table, and actions', async () => {
    render(<Sales />)

    expect(await screen.findByText('#1')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Sales' })
    ).toBeInTheDocument()
    expect(
      screen.getByText('Manage customer sales and outgoing products.')
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'New Sale' })
    ).toBeInTheDocument()
    expect(screen.getByText('Total Sales')).toBeInTheDocument()
    expect(screen.getByText('Pending Sales')).toBeInTheDocument()
    expect(screen.getByText('Completed Sales')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'All Sales' })
    ).toBeInTheDocument()
    expect(
      screen.getByPlaceholderText(
        'Search by sale ID, customer or status...'
      )
    ).toBeInTheDocument()
    expect(
      screen.getByRole('textbox', { name: 'Search sales' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Sale ID' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Customer' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Products' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Total Amount' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Sale Date' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Status' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Actions' })
    ).toBeInTheDocument()
    expect(screen.getByText('Jane Buyer')).toBeInTheDocument()
    expect(screen.getByText(/Cordless Drill/)).toBeInTheDocument()
    expect(screen.getByText('$240.00')).toBeInTheDocument()
    expect(screen.getByText('Pending')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Complete' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Cancel' })
    ).toBeInTheDocument()

    const statCards = document.querySelectorAll('.sales-stat-card')
    expect(within(statCards[0]).getByText('1')).toBeInTheDocument()
    expect(within(statCards[1]).getByText('1')).toBeInTheDocument()
    expect(within(statCards[2]).getByText('0')).toBeInTheDocument()
  })

  it('translates sale status labels and legacy fallbacks', async () => {
    getAllSales.mockResolvedValue([
      {
        ...sampleSale,
        id: 2,
        status: 'COMPLETED',
        customer: null,
        items: [
          {
            id: 2,
            product: null,
            quantity: 3,
          },
        ],
      },
      {
        ...sampleSale,
        id: 3,
        status: 'CANCELLED',
      },
      {
        ...sampleSale,
        id: 4,
        status: null,
      },
    ])
    render(<Sales />)

    expect(await screen.findByText('#2')).toBeInTheDocument()
    expect(screen.getByText('Completed')).toBeInTheDocument()
    expect(screen.getByText('Cancelled')).toBeInTheDocument()
    expect(screen.getByText('Unknown')).toBeInTheDocument()
    expect(screen.getByText('Legacy Sale')).toBeInTheDocument()

    const completedRow = screen.getByText('#2').closest('tr')
    expect(within(completedRow).getByText(/Product/)).toBeInTheDocument()
  })

  it('renders Arabic labels and the create-sale dialog in RTL', async () => {
    const user = userEvent.setup()
    await changeLanguage('ar')
    render(<Sales />)

    expect(await screen.findByText('#1')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'المبيعات' })
    ).toBeInTheDocument()
    expect(
      screen.getByText('إدارة مبيعات العملاء والمنتجات الصادرة.')
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'رقم البيع' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'العميل' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'المبلغ الإجمالي' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'الحالة' })
    ).toBeInTheDocument()
    expect(screen.getByText('قيد الانتظار')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'بيع جديد' })
    )

    const dialog = screen.getByRole('dialog')
    expect(
      within(dialog).getByRole('heading', {
        name: 'إنشاء بيع جديد',
      })
    ).toBeInTheDocument()
    expect(
      within(dialog).getByLabelText('العميل *')
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('option', { name: 'اختر عميلًا' })
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText('أصناف البيع')
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'إضافة صنف' })
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText('الصنف 1')
    ).toBeInTheDocument()
    expect(
      within(dialog).getByLabelText('المنتج *')
    ).toBeInTheDocument()
    expect(
      within(dialog).getByLabelText('الكمية *')
    ).toBeInTheDocument()
    expect(
      within(dialog).getByLabelText('سعر الوحدة *')
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText('إجمالي السطر')
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText('إجمالي مبلغ البيع')
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'إغلاق' })
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'إلغاء' })
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'إنشاء البيع' })
    ).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('shows the translated loading state', () => {
    getAllSales.mockReturnValue(new Promise(() => {}))
    render(<Sales />)

    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading sales...'
    )
  })

  it('shows the translated load error state', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    getAllSales.mockRejectedValue(new Error('network'))
    render(<Sales />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to load sales, products or customers data.'
    )
    consoleError.mockRestore()
  })

  it('shows the translated empty state when there are no sales', async () => {
    getAllSales.mockResolvedValue([])
    render(<Sales />)

    expect(
      await screen.findByText('No sales yet. Create your first sale.')
    ).toBeInTheDocument()
  })

  it('shows the translated no-match empty state after filtering', async () => {
    const user = userEvent.setup()
    render(<Sales />)

    expect(await screen.findByText('#1')).toBeInTheDocument()
    await user.type(
      screen.getByRole('textbox', { name: 'Search sales' }),
      'no-match'
    )

    expect(
      screen.getByText('No matching sales found.')
    ).toBeInTheDocument()
  })

  it('shows translated form validation messages', async () => {
    const user = userEvent.setup()
    render(<Sales />)

    expect(await screen.findByText('#1')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'New Sale' })
    )

    const dialog = screen.getByRole('dialog')
    const form = dialog.querySelector('form')

    fireEvent.submit(form)
    expect(
      await within(dialog).findByRole('alert')
    ).toHaveTextContent('Please select a customer.')

    await user.selectOptions(
      within(dialog).getByLabelText('Customer *'),
      '1'
    )
    fireEvent.submit(form)
    expect(
      await within(dialog).findByRole('alert')
    ).toHaveTextContent(
      'Please select products and enter valid quantities and prices.'
    )
  })

  it('creates a sale with the existing payload and shows the success message', async () => {
    const user = userEvent.setup()
    render(<Sales />)

    expect(await screen.findByText('#1')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'New Sale' })
    )

    const dialog = screen.getByRole('dialog')
    await user.selectOptions(
      within(dialog).getByLabelText('Customer *'),
      '1'
    )
    await user.selectOptions(
      within(dialog).getByLabelText('Product *'),
      '1'
    )
    expect(
      within(dialog).getByText(/Available stock:/)
    ).toHaveTextContent('Available stock: 10')

    const quantityInput = within(dialog).getByLabelText('Quantity *')
    await user.clear(quantityInput)
    await user.type(quantityInput, '2')
    expect(
      within(dialog).getByLabelText('Unit Price *')
    ).toHaveValue(120)

    await user.click(
      within(dialog).getByRole('button', { name: 'Create Sale' })
    )

    expect(createSale).toHaveBeenCalledWith({
      customerId: 1,
      items: [
        {
          productId: 1,
          quantity: 2,
          unitPrice: 120,
        },
      ],
    })
    expect(
      await screen.findByText(
        'Sale created successfully! Status: PENDING.'
      )
    ).toBeInTheDocument()
  })

  it('shows the translated sale creation error fallback', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    createSale.mockRejectedValueOnce(new Error('failed'))
    const user = userEvent.setup()
    render(<Sales />)

    expect(await screen.findByText('#1')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'New Sale' })
    )

    const dialog = screen.getByRole('dialog')
    await user.selectOptions(
      within(dialog).getByLabelText('Customer *'),
      '1'
    )
    await user.selectOptions(
      within(dialog).getByLabelText('Product *'),
      '1'
    )
    await user.click(
      within(dialog).getByRole('button', { name: 'Create Sale' })
    )

    expect(
      await within(dialog).findByRole('alert')
    ).toHaveTextContent('Failed to create sale.')
    consoleError.mockRestore()
  })

  it('confirms and completes a sale with the translated success message', async () => {
    const confirmSpy = vi
      .spyOn(window, 'confirm')
      .mockReturnValue(true)
    const user = userEvent.setup()
    render(<Sales />)

    expect(await screen.findByText('#1')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Complete' })
    )

    expect(confirmSpy).toHaveBeenCalledWith(
      'Confirm completing Sale #1? This will decrease product stock.'
    )
    expect(completeSale).toHaveBeenCalledWith(1)
    expect(
      await screen.findByText(
        'Sale #1 completed successfully. Stock has been updated.'
      )
    ).toBeInTheDocument()
    confirmSpy.mockRestore()
  })

  it('confirms and cancels a sale with the translated success message', async () => {
    const confirmSpy = vi
      .spyOn(window, 'confirm')
      .mockReturnValue(true)
    const user = userEvent.setup()
    render(<Sales />)

    expect(await screen.findByText('#1')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Cancel' })
    )

    expect(confirmSpy).toHaveBeenCalledWith(
      'Are you sure you want to cancel Sale #1?'
    )
    expect(cancelSale).toHaveBeenCalledWith(1)
    expect(
      await screen.findByText('Sale #1 cancelled successfully.')
    ).toBeInTheDocument()
    confirmSpy.mockRestore()
  })
})
