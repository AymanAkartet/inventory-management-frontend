import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage } from '../i18n'
import Customers from './Customers'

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
}))

import api from '../api/api'
import { useAuth } from '../auth/useAuth'

const sampleCustomer = {
  id: 1,
  name: 'Jane Buyer',
  phone: '555-0102',
  email: 'jane@example.com',
  address: '2 Buyer Lane',
  createdAt: '2026-01-01T10:00:00',
}

const newCustomer = {
  id: 2,
  name: 'New Customer',
  phone: '555-9999',
  email: 'new@example.com',
  address: '3 New Road',
  createdAt: '2026-01-03T10:00:00',
}

describe('Customers', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    await changeLanguage('en')

    useAuth.mockReturnValue({
      user: { id: 1, username: 'admin', role: 'ADMIN' },
      logout: vi.fn(),
    })
    api.get.mockResolvedValue({ data: [sampleCustomer] })
    api.post.mockResolvedValue({ data: newCustomer })
    api.put.mockResolvedValue({
      data: {
        ...sampleCustomer,
        name: 'Jane Updated',
        phone: '555-0199',
        email: 'jane.updated@example.com',
        address: '9 Updated Way',
      },
    })
    api.delete.mockResolvedValue({ data: {} })
  })

  it('renders the translated customers summary, table, and actions', async () => {
    render(<Customers />)

    expect(await screen.findByText('Jane Buyer')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Customers' })
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Manage your customers and their contact information.'
      )
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Add Customer' })
    ).toBeInTheDocument()
    expect(screen.getByText('Total Customers')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'All Customers' })
    ).toBeInTheDocument()
    expect(
      screen.getByText('View and manage your registered customers.')
    ).toBeInTheDocument()
    expect(
      screen.getByPlaceholderText('Search customers...')
    ).toBeInTheDocument()
    expect(
      screen.getByRole('textbox', { name: 'Search customers' })
    ).toBeInTheDocument()

    for (const header of [
      'Customer Name',
      'Phone',
      'Email',
      'Address',
      'Created At',
      'Actions',
    ]) {
      expect(
        screen.getByRole('columnheader', { name: header })
      ).toBeInTheDocument()
    }

    expect(screen.getByText('555-0102')).toHaveAttribute('dir', 'ltr')
    expect(screen.getByText('jane@example.com')).toHaveAttribute(
      'dir',
      'ltr'
    )
    expect(screen.getByText('2 Buyer Lane')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Edit' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Delete' })
    ).toBeInTheDocument()

    const statCard = document.querySelector('.customers-stat-card')
    expect(within(statCard).getByText('1')).toHaveAttribute('dir', 'ltr')
  })

  it('renders Arabic labels and the add-customer dialog in RTL', async () => {
    const user = userEvent.setup()
    await changeLanguage('ar')
    render(<Customers />)

    expect(await screen.findByText('Jane Buyer')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'العملاء' })
    ).toBeInTheDocument()
    expect(
      screen.getByText('إدارة العملاء ومعلومات الاتصال الخاصة بهم.')
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'اسم العميل' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'الهاتف' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'البريد الإلكتروني' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'العنوان' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'تاريخ الإنشاء' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'الإجراءات' })
    ).toBeInTheDocument()
    expect(screen.getByText('555-0102')).toHaveAttribute('dir', 'ltr')
    expect(screen.getByText('jane@example.com')).toHaveAttribute(
      'dir',
      'ltr'
    )

    await user.click(
      screen.getByRole('button', { name: 'إضافة عميل' })
    )

    const dialog = screen.getByRole('dialog')
    expect(
      within(dialog).getByRole('heading', {
        name: 'إضافة عميل جديد',
      })
    ).toBeInTheDocument()
    expect(
      within(dialog).getByLabelText('اسم العميل *')
    ).toBeInTheDocument()
    expect(
      within(dialog).getByPlaceholderText('أدخل اسم العميل')
    ).toBeInTheDocument()
    expect(
      within(dialog).getByLabelText('رقم الهاتف')
    ).toHaveAttribute('dir', 'ltr')
    expect(
      within(dialog).getByLabelText('البريد الإلكتروني')
    ).toHaveAttribute('dir', 'ltr')
    expect(
      within(dialog).getByLabelText('العنوان')
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'إغلاق' })
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'إلغاء' })
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'حفظ العميل' })
    ).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('ar')
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('shows the translated loading state', () => {
    api.get.mockReturnValue(new Promise(() => {}))
    render(<Customers />)

    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading customers...'
    )
  })

  it('shows the translated load error state', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    api.get.mockRejectedValueOnce(new Error('network'))
    render(<Customers />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to load customers.'
    )
    expect(
      screen.getByText('Unable to display customers.')
    ).toBeInTheDocument()
    consoleError.mockRestore()
  })

  it('shows the translated empty state when there are no customers', async () => {
    api.get.mockResolvedValue({ data: [] })
    render(<Customers />)

    expect(
      await screen.findByText(
        'No customers yet. Add your first customer.'
      )
    ).toBeInTheDocument()
  })

  it('shows the translated no-match empty state after filtering', async () => {
    const user = userEvent.setup()
    render(<Customers />)

    expect(await screen.findByText('Jane Buyer')).toBeInTheDocument()

    await user.type(
      screen.getByRole('textbox', { name: 'Search customers' }),
      'no-match'
    )

    expect(
      screen.getByText('No matching customers found.')
    ).toBeInTheDocument()
    expect(screen.queryByText('Jane Buyer')).not.toBeInTheDocument()
  })

  it('creates a customer with the existing payload and shows the translated success message', async () => {
    const user = userEvent.setup()
    render(<Customers />)

    expect(await screen.findByText('Jane Buyer')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Add Customer' })
    )

    const dialog = screen.getByRole('dialog')
    expect(
      within(dialog).getByRole('heading', {
        name: 'Add New Customer',
      })
    ).toBeInTheDocument()

    await user.type(
      within(dialog).getByLabelText('Customer Name *'),
      'New Customer'
    )
    await user.type(
      within(dialog).getByLabelText('Phone Number'),
      '555-9999'
    )
    await user.type(
      within(dialog).getByLabelText('Email Address'),
      'new@example.com'
    )
    await user.type(
      within(dialog).getByLabelText('Address'),
      '3 New Road'
    )
    await user.click(
      within(dialog).getByRole('button', { name: 'Save Customer' })
    )

    expect(api.post).toHaveBeenCalledWith('/customers', {
      name: 'New Customer',
      phone: '555-9999',
      email: 'new@example.com',
      address: '3 New Road',
    })
    expect(
      await screen.findByText('Customer created successfully!')
    ).toBeInTheDocument()
    expect(screen.getByText('New Customer')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('updates a customer with the existing payload and shows the translated success message', async () => {
    const user = userEvent.setup()
    render(<Customers />)

    expect(await screen.findByText('Jane Buyer')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Edit' })
    )

    const dialog = screen.getByRole('dialog')
    expect(
      within(dialog).getByRole('heading', {
        name: 'Edit Customer',
      })
    ).toBeInTheDocument()

    const nameInput = within(dialog).getByLabelText('Customer Name *')
    const phoneInput = within(dialog).getByLabelText('Phone Number')
    const emailInput = within(dialog).getByLabelText('Email Address')
    const addressInput = within(dialog).getByLabelText('Address')

    expect(nameInput).toHaveValue('Jane Buyer')
    expect(phoneInput).toHaveValue('555-0102')
    expect(emailInput).toHaveValue('jane@example.com')
    expect(addressInput).toHaveValue('2 Buyer Lane')

    await user.clear(nameInput)
    await user.type(nameInput, 'Jane Updated')
    await user.clear(phoneInput)
    await user.type(phoneInput, '555-0199')
    await user.clear(emailInput)
    await user.type(emailInput, 'jane.updated@example.com')
    await user.clear(addressInput)
    await user.type(addressInput, '9 Updated Way')
    await user.click(
      within(dialog).getByRole('button', { name: 'Save Changes' })
    )

    expect(api.put).toHaveBeenCalledWith('/customers/1', {
      name: 'Jane Updated',
      phone: '555-0199',
      email: 'jane.updated@example.com',
      address: '9 Updated Way',
    })
    expect(
      await screen.findByText('Customer updated successfully!')
    ).toBeInTheDocument()
    expect(screen.getByText('Jane Updated')).toBeInTheDocument()
    expect(screen.queryByText('Jane Buyer')).not.toBeInTheDocument()
  })

  it('disables customer form controls while saving', async () => {
    const user = userEvent.setup()
    let resolvePost
    api.post.mockReturnValue(
      new Promise((resolve) => {
        resolvePost = resolve
      })
    )
    render(<Customers />)

    expect(await screen.findByText('Jane Buyer')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Add Customer' })
    )

    const dialog = screen.getByRole('dialog')
    await user.type(
      within(dialog).getByLabelText('Customer Name *'),
      'New Customer'
    )
    await user.click(
      within(dialog).getByRole('button', { name: 'Save Customer' })
    )

    expect(
      within(dialog).getByRole('button', { name: 'Saving...' })
    ).toBeDisabled()
    expect(
      within(dialog).getByRole('button', { name: 'Cancel' })
    ).toBeDisabled()
    expect(
      within(dialog).getByRole('button', { name: 'Close' })
    ).toBeDisabled()

    await act(async () => {
      resolvePost({ data: newCustomer })
    })

    expect(
      await screen.findByText('Customer created successfully!')
    ).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows the translated customer save error fallback', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    api.post.mockRejectedValueOnce(new Error('failed'))
    const user = userEvent.setup()
    render(<Customers />)

    expect(await screen.findByText('Jane Buyer')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Add Customer' })
    )

    const dialog = screen.getByRole('dialog')
    await user.type(
      within(dialog).getByLabelText('Customer Name *'),
      'New Customer'
    )
    await user.click(
      within(dialog).getByRole('button', { name: 'Save Customer' })
    )

    expect(
      await within(dialog).findByRole('alert')
    ).toHaveTextContent(
      'Failed to save customer. Check the information.'
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    consoleError.mockRestore()
  })

  it('shows the backend customer save error detail unchanged', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    api.post.mockRejectedValueOnce({
      response: {
        data: {
          detail: 'Customer email is already registered.',
        },
      },
    })
    const user = userEvent.setup()
    render(<Customers />)

    expect(await screen.findByText('Jane Buyer')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Add Customer' })
    )

    const dialog = screen.getByRole('dialog')
    await user.type(
      within(dialog).getByLabelText('Customer Name *'),
      'New Customer'
    )
    await user.click(
      within(dialog).getByRole('button', { name: 'Save Customer' })
    )

    expect(
      await within(dialog).findByRole('alert')
    ).toHaveTextContent('Customer email is already registered.')
    consoleError.mockRestore()
  })

  it('confirms and deletes a customer with the translated confirmation and success message', async () => {
    const confirmSpy = vi
      .spyOn(window, 'confirm')
      .mockReturnValue(true)
    const user = userEvent.setup()
    render(<Customers />)

    expect(await screen.findByText('Jane Buyer')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Delete' })
    )

    expect(confirmSpy).toHaveBeenCalledWith(
      'Are you sure you want to delete "Jane Buyer"?'
    )
    expect(api.delete).toHaveBeenCalledWith('/customers/1')
    expect(
      await screen.findByText('Customer deleted successfully!')
    ).toBeInTheDocument()
    expect(screen.queryByText('Jane Buyer')).not.toBeInTheDocument()
    expect(
      screen.getByText('No customers yet. Add your first customer.')
    ).toBeInTheDocument()
    confirmSpy.mockRestore()
  })

  it('does not delete a customer when confirmation is cancelled', async () => {
    const confirmSpy = vi
      .spyOn(window, 'confirm')
      .mockReturnValue(false)
    const user = userEvent.setup()
    render(<Customers />)

    expect(await screen.findByText('Jane Buyer')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Delete' })
    )

    expect(confirmSpy).toHaveBeenCalledWith(
      'Are you sure you want to delete "Jane Buyer"?'
    )
    expect(api.delete).not.toHaveBeenCalled()
    expect(screen.getByText('Jane Buyer')).toBeInTheDocument()
    confirmSpy.mockRestore()
  })

  it('shows the translated customer delete error state', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    const confirmSpy = vi
      .spyOn(window, 'confirm')
      .mockReturnValue(true)
    api.delete.mockRejectedValueOnce(new Error('failed'))
    const user = userEvent.setup()
    render(<Customers />)

    expect(await screen.findByText('Jane Buyer')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Delete' })
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Cannot delete this customer. They may have existing sales.'
    )
    expect(screen.getByText('Jane Buyer')).toBeInTheDocument()
    confirmSpy.mockRestore()
    consoleError.mockRestore()
  })
})
