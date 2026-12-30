import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage } from '../i18n'
import Categories from './Categories'

vi.mock('../auth/useAuth', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../api/api', () => ({
  getAllCategories: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
}))

import {
  createCategory,
  getAllCategories,
} from '../api/api'
import { useAuth } from '../auth/useAuth'

const sampleCategory = {
  id: 1,
  name: 'Power Tools',
  description: 'Electric tools',
  createdAt: '2026-01-01T10:00:00',
}

describe('Categories', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    await changeLanguage('en')

    useAuth.mockReturnValue({
      user: { id: 1, username: 'admin', role: 'ADMIN' },
      logout: vi.fn(),
    })
    getAllCategories.mockResolvedValue([sampleCategory])
    createCategory.mockResolvedValue({
      id: 2,
      name: 'Hand Tools',
      description: 'Manual tools',
      createdAt: '2026-01-02T10:00:00',
    })
  })

  it('renders the translated categories table and actions', async () => {
    render(<Categories />)

    expect(await screen.findByText('Power Tools')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Categories' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Category Name' })
    ).toBeInTheDocument()
    expect(screen.getByText('Electric tools')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Add Category' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Edit' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Delete' })
    ).toBeInTheDocument()
  })

  it('renders Arabic labels and the add-category dialog with RTL direction', async () => {
    const user = userEvent.setup()
    await changeLanguage('ar')
    render(<Categories />)

    expect(await screen.findByText('Power Tools')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'الفئات' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'اسم الفئة' })
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'إضافة فئة' })
    )

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'إضافة فئة جديدة' })
    ).toBeInTheDocument()
    expect(screen.getByLabelText('اسم الفئة *')).toBeInTheDocument()
    expect(
      screen.getByPlaceholderText('أدخل اسم الفئة')
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'إغلاق' })
    ).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('shows the translated empty state when no categories match', async () => {
    const user = userEvent.setup()
    render(<Categories />)

    expect(await screen.findByText('Power Tools')).toBeInTheDocument()

    await user.type(
      screen.getByRole('textbox', { name: 'Search categories' }),
      'no-match'
    )

    expect(screen.getByText('No categories found.')).toBeInTheDocument()
  })

  it('shows the translated load error state', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    getAllCategories.mockRejectedValue(new Error('network'))
    render(<Categories />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to load categories.'
    )
    consoleError.mockRestore()
  })

  it('creates a category and shows the translated success message', async () => {
    const user = userEvent.setup()
    render(<Categories />)

    expect(await screen.findByText('Power Tools')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Add Category' })
    )
    await user.type(
      screen.getByLabelText('Category Name *'),
      'Hand Tools'
    )
    await user.type(
      screen.getByLabelText('Description'),
      'Manual tools'
    )
    await user.click(
      screen.getByRole('button', { name: 'Save Category' })
    )

    expect(createCategory).toHaveBeenCalledWith({
      name: 'Hand Tools',
      description: 'Manual tools',
    })
    expect(
      await screen.findByText('Category created successfully!')
    ).toBeInTheDocument()
    expect(screen.getByText('Hand Tools')).toBeInTheDocument()
  })
})
