import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage } from '../i18n'
import Purchases from './Purchases'

vi.mock('../auth/useAuth', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../api/api', () => ({
  getAllPurchases: vi.fn(),
  getAllSuppliers: vi.fn(),
  getAllProducts: vi.fn(),
  createPurchase: vi.fn(),
  receivePurchase: vi.fn(),
  cancelPurchase: vi.fn(),
}))

import {
  cancelPurchase,
  createPurchase,
  getAllProducts,
  getAllPurchases,
  getAllSuppliers,
  receivePurchase,
} from '../api/api'
import { useAuth } from '../auth/useAuth'

const sampleSupplier = {
  id: 1,
  name: 'Acme Supply',
  phone: '555-0100',
}

const sampleProduct = {
  id: 1,
  name: 'Cordless Drill',
  sku: 'DRILL-001',
  costPrice: 80,
  price: 120,
  quantity: 10,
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

async function openPurchaseDialog(user) {
  expect(await screen.findByText('#1')).toBeInTheDocument()
  await user.click(
    screen.getByRole('button', { name: 'New Purchase' })
  )
  return screen.getByRole('dialog')
}

describe('Purchases', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    await changeLanguage('en')

    useAuth.mockReturnValue({
      user: { id: 1, username: 'admin', role: 'ADMIN' },
      logout: vi.fn(),
    })
    getAllPurchases.mockResolvedValue([samplePurchase])
    getAllSuppliers.mockResolvedValue([sampleSupplier])
    getAllProducts.mockResolvedValue([sampleProduct])
    createPurchase.mockResolvedValue({})
    receivePurchase.mockResolvedValue({})
    cancelPurchase.mockResolvedValue({})
  })

  it('renders the translated purchases summary, table, and actions', async () => {
    render(<Purchases />)

    expect(await screen.findByText('#1')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Purchases' })
    ).toBeInTheDocument()
    expect(
      screen.getByText('Manage supplier purchases and incoming products.')
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'New Purchase' })
    ).toBeInTheDocument()
    expect(screen.getByText('Total Purchases')).toBeInTheDocument()
    expect(screen.getByText('Pending Purchases')).toBeInTheDocument()
    expect(screen.getByText('Received Purchases')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'All Purchases' })
    ).toBeInTheDocument()
    expect(
      screen.getByPlaceholderText(
        'Search by purchase ID, supplier or status...'
      )
    ).toBeInTheDocument()
    expect(
      screen.getByRole('textbox', { name: 'Search purchases' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Purchase ID' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Supplier' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Products' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Total Amount' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Purchase Date' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Status' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Actions' })
    ).toBeInTheDocument()
    expect(screen.getByText('Acme Supply')).toBeInTheDocument()
    expect(screen.getByText(/Cordless Drill/)).toBeInTheDocument()
    expect(screen.getByText('$400.00')).toBeInTheDocument()
    expect(screen.getByText('Pending')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Receive' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Cancel' })
    ).toBeInTheDocument()
    expect(screen.getByText('#1')).toHaveAttribute('dir', 'ltr')

    const statCards = document.querySelectorAll('.purchases-stat-card')
    expect(within(statCards[0]).getByText('1')).toBeInTheDocument()
    expect(within(statCards[1]).getByText('1')).toBeInTheDocument()
    expect(within(statCards[2]).getByText('0')).toBeInTheDocument()
  })

  it('translates purchase status labels and legacy fallbacks', async () => {
    getAllPurchases.mockResolvedValue([
      {
        ...samplePurchase,
        id: 2,
        status: 'RECEIVED',
        supplier: null,
        items: [
          {
            id: 2,
            product: null,
            quantity: 3,
          },
        ],
      },
      {
        ...samplePurchase,
        id: 3,
        status: 'CANCELLED',
      },
      {
        ...samplePurchase,
        id: 4,
        status: null,
      },
    ])
    render(<Purchases />)

    expect(await screen.findByText('#2')).toBeInTheDocument()
    expect(screen.getByText('Received')).toBeInTheDocument()
    expect(screen.getByText('Cancelled')).toBeInTheDocument()
    expect(screen.getByText('Unknown')).toBeInTheDocument()
    expect(screen.getByText('Unknown Supplier')).toBeInTheDocument()

    const receivedRow = screen.getByText('#2').closest('tr')
    expect(within(receivedRow).getByText(/Product/)).toBeInTheDocument()

    const statCards = document.querySelectorAll('.purchases-stat-card')
    expect(within(statCards[0]).getByText('3')).toBeInTheDocument()
    expect(within(statCards[1]).getByText('0')).toBeInTheDocument()
    expect(within(statCards[2]).getByText('1')).toBeInTheDocument()
  })

  it('renders Arabic labels and the create-purchase dialog in RTL', async () => {
    const user = userEvent.setup()
    await changeLanguage('ar')
    render(<Purchases />)

    expect(await screen.findByText('#1')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'المشتريات' })
    ).toBeInTheDocument()
    expect(
      screen.getByText('إدارة مشتريات الموردين والمنتجات الواردة.')
    ).toBeInTheDocument()
    expect(screen.getByText('إجمالي المشتريات')).toBeInTheDocument()
    expect(screen.getByText('المشتريات المعلّقة')).toBeInTheDocument()
    expect(screen.getByText('المشتريات المستلمة')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'جميع المشتريات' })
    ).toBeInTheDocument()
    expect(
      screen.getByPlaceholderText(
        'ابحث برقم الشراء أو المورد أو الحالة...'
      )
    ).toBeInTheDocument()
    expect(
      screen.getByRole('textbox', { name: 'البحث في المشتريات' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'رقم الشراء' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'المورد' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'المنتجات' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'المبلغ الإجمالي' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'تاريخ الشراء' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'الحالة' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'الإجراءات' })
    ).toBeInTheDocument()
    expect(screen.getByText('قيد الانتظار')).toBeInTheDocument()
    expect(screen.getByText('#1')).toHaveAttribute('dir', 'ltr')

    await user.click(
      screen.getByRole('button', { name: 'شراء جديد' })
    )

    const dialog = screen.getByRole('dialog')
    expect(
      within(dialog).getByRole('heading', {
        name: 'إنشاء عملية شراء جديدة',
      })
    ).toBeInTheDocument()
    expect(
      within(dialog).getByLabelText('المورد *')
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('option', { name: 'اختر موردًا' })
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText('أصناف الشراء')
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
      within(dialog).getByLabelText('تكلفة الوحدة *')
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText('إجمالي السطر')
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText('إجمالي مبلغ الشراء')
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'إغلاق' })
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'إلغاء' })
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'إنشاء الشراء' })
    ).toBeInTheDocument()
    expect(
      dialog.querySelectorAll('bdi[dir="ltr"]').length
    ).toBeGreaterThan(0)
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('shows the translated loading state', () => {
    getAllPurchases.mockReturnValue(new Promise(() => {}))
    render(<Purchases />)

    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading purchases...'
    )
  })

  it('shows the translated load error state', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    getAllPurchases.mockRejectedValue(new Error('network'))
    render(<Purchases />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to load purchases data.'
    )
    consoleError.mockRestore()
  })

  it('shows the translated empty state when there are no purchases', async () => {
    getAllPurchases.mockResolvedValue([])
    render(<Purchases />)

    expect(
      await screen.findByText(
        'No purchases yet. Create your first purchase.'
      )
    ).toBeInTheDocument()
  })

  it('shows the translated no-match empty state after filtering', async () => {
    const user = userEvent.setup()
    render(<Purchases />)

    expect(await screen.findByText('#1')).toBeInTheDocument()
    await user.type(
      screen.getByRole('textbox', { name: 'Search purchases' }),
      'no-match'
    )

    expect(
      screen.getByText('No matching purchases found.')
    ).toBeInTheDocument()
  })

  it('shows translated form validation messages', async () => {
    const user = userEvent.setup()
    render(<Purchases />)

    const dialog = await openPurchaseDialog(user)
    expect(
      within(dialog).getByRole('heading', {
        name: 'Create New Purchase',
      })
    ).toBeInTheDocument()
    const form = dialog.querySelector('form')

    fireEvent.submit(form)
    expect(
      await within(dialog).findByRole('alert')
    ).toHaveTextContent('Please select a supplier.')

    await user.selectOptions(
      within(dialog).getByLabelText('Supplier *'),
      '1'
    )
    fireEvent.submit(form)
    expect(
      await within(dialog).findByRole('alert')
    ).toHaveTextContent(
      'Please select a product and enter a valid quantity and unit cost for every item.'
    )
  })

  it('adds and removes purchase item rows', async () => {
    const user = userEvent.setup()
    render(<Purchases />)

    const dialog = await openPurchaseDialog(user)
    await user.click(
      within(dialog).getByRole('button', { name: 'Add Item' })
    )

    expect(within(dialog).getByText('Item 2')).toBeInTheDocument()
    expect(
      within(dialog).getAllByRole('button', { name: 'Remove' })
    ).toHaveLength(2)

    await user.click(
      within(dialog).getAllByRole('button', { name: 'Remove' })[1]
    )

    expect(within(dialog).queryByText('Item 2')).not.toBeInTheDocument()
    expect(
      within(dialog).queryByRole('button', { name: 'Remove' })
    ).not.toBeInTheDocument()
  })

  it('creates a purchase with the existing payload and shows the success message', async () => {
    const user = userEvent.setup()
    render(<Purchases />)

    const dialog = await openPurchaseDialog(user)
    await user.selectOptions(
      within(dialog).getByLabelText('Supplier *'),
      '1'
    )
    await user.selectOptions(
      within(dialog).getByLabelText('Product *'),
      '1'
    )
    expect(
      within(dialog).getByLabelText('Unit Cost *')
    ).toHaveValue(80)

    const quantityInput = within(dialog).getByLabelText('Quantity *')
    await user.clear(quantityInput)
    await user.type(quantityInput, '2')
    expect(
      within(dialog).getAllByText('$160.00')
    ).toHaveLength(2)

    await user.click(
      within(dialog).getByRole('button', { name: 'Create Purchase' })
    )

    expect(createPurchase).toHaveBeenCalledWith({
      supplierId: 1,
      items: [
        {
          productId: 1,
          quantity: 2,
          unitCost: 80,
        },
      ],
    })
    expect(
      await screen.findByText(
        'Purchase created successfully! Status: PENDING.'
      )
    ).toBeInTheDocument()
    expect(getAllPurchases).toHaveBeenCalledTimes(2)
  })

  it('shows the translated purchase creation error fallback', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    createPurchase.mockRejectedValueOnce(new Error('failed'))
    const user = userEvent.setup()
    render(<Purchases />)

    const dialog = await openPurchaseDialog(user)
    await user.selectOptions(
      within(dialog).getByLabelText('Supplier *'),
      '1'
    )
    await user.selectOptions(
      within(dialog).getByLabelText('Product *'),
      '1'
    )
    await user.click(
      within(dialog).getByRole('button', { name: 'Create Purchase' })
    )

    expect(
      await within(dialog).findByRole('alert')
    ).toHaveTextContent('Failed to create purchase.')
    consoleError.mockRestore()
  })

  it('shows the backend purchase creation error detail unchanged', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    createPurchase.mockRejectedValueOnce({
      response: {
        data: {
          detail: 'Supplier is inactive.',
        },
      },
    })
    const user = userEvent.setup()
    render(<Purchases />)

    const dialog = await openPurchaseDialog(user)
    await user.selectOptions(
      within(dialog).getByLabelText('Supplier *'),
      '1'
    )
    await user.selectOptions(
      within(dialog).getByLabelText('Product *'),
      '1'
    )
    await user.click(
      within(dialog).getByRole('button', { name: 'Create Purchase' })
    )

    expect(
      await within(dialog).findByRole('alert')
    ).toHaveTextContent('Supplier is inactive.')
    consoleError.mockRestore()
  })

  it('confirms and receives a purchase with the translated success message', async () => {
    const confirmSpy = vi
      .spyOn(window, 'confirm')
      .mockReturnValue(true)
    const user = userEvent.setup()
    render(<Purchases />)

    expect(await screen.findByText('#1')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Receive' })
    )

    expect(confirmSpy).toHaveBeenCalledWith(
      'Confirm receiving Purchase #1? This will increase product stock.'
    )
    expect(receivePurchase).toHaveBeenCalledWith(1)
    expect(
      await screen.findByText(
        'Purchase #1 received successfully. Stock has been updated.'
      )
    ).toBeInTheDocument()
    confirmSpy.mockRestore()
  })

  it('disables purchase actions while receiving and shows backend errors unchanged', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    const confirmSpy = vi
      .spyOn(window, 'confirm')
      .mockReturnValue(true)
    let rejectReceive
    receivePurchase.mockReturnValue(
      new Promise((_, reject) => {
        rejectReceive = reject
      })
    )
    const user = userEvent.setup()
    render(<Purchases />)

    expect(await screen.findByText('#1')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Receive' })
    )

    expect(
      screen.getByRole('button', { name: 'Receive' })
    ).toBeDisabled()
    expect(
      screen.getByRole('button', { name: 'Cancel' })
    ).toBeDisabled()

    await act(async () => {
      rejectReceive({
        response: {
          data: {
            detail: 'Purchase was already received.',
          },
        },
      })
    })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Purchase was already received.'
    )
    expect(
      screen.getByRole('button', { name: 'Receive' })
    ).not.toBeDisabled()
    confirmSpy.mockRestore()
    consoleError.mockRestore()
  })

  it('confirms and cancels a purchase with the translated success message', async () => {
    const confirmSpy = vi
      .spyOn(window, 'confirm')
      .mockReturnValue(true)
    const user = userEvent.setup()
    render(<Purchases />)

    expect(await screen.findByText('#1')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Cancel' })
    )

    expect(confirmSpy).toHaveBeenCalledWith(
      'Are you sure you want to cancel Purchase #1?'
    )
    expect(cancelPurchase).toHaveBeenCalledWith(1)
    expect(
      await screen.findByText('Purchase #1 cancelled successfully.')
    ).toBeInTheDocument()
    confirmSpy.mockRestore()
  })

  it('shows the translated cancel error fallback', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    const confirmSpy = vi
      .spyOn(window, 'confirm')
      .mockReturnValue(true)
    cancelPurchase.mockRejectedValueOnce(new Error('failed'))
    const user = userEvent.setup()
    render(<Purchases />)

    expect(await screen.findByText('#1')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Cancel' })
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to cancel purchase.'
    )
    confirmSpy.mockRestore()
    consoleError.mockRestore()
  })
})
