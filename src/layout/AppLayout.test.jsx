import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage } from '../i18n'
import AppLayout from './AppLayout'

vi.mock('../auth/useAuth', () => ({
  useAuth: vi.fn(),
}))

import { useAuth } from '../auth/useAuth'

const commonNavigation = [
  'Dashboard',
  'Products',
  'Categories',
  'Suppliers',
  'Customers',
  'Purchases',
  'Sales',
  'Stock Movements',
  'Low Stock',
]

function renderLayout(
  role,
  username = 'alice',
  logout = vi.fn(),
  initialPath = '/'
) {
  useAuth.mockReturnValue({
    user: { id: 1, username, role },
    logout,
  })

  return {
    logout,
    ...render(
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route
              path="/"
              element={<div>Dashboard route content</div>}
            />
            <Route
              path="/settings"
              element={<div>Settings route content</div>}
            />
          </Route>
          <Route
            path="/login"
            element={<div>Login route content</div>}
          />
        </Routes>
      </MemoryRouter>
    ),
  }
}

function getNavigationLabels() {
  const nav = screen.getByRole('navigation')

  return within(nav)
    .getAllByRole('link')
    .map((link) => link.textContent)
}

describe('AppLayout', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await changeLanguage('en')
  })

  it('shows the authenticated username and role instead of hardcoded Admin labels', () => {
    renderLayout('MANAGER', 'morgan')

    expect(screen.getByText('morgan')).toBeInTheDocument()
    expect(screen.getByText('MANAGER')).toBeInTheDocument()
    expect(screen.queryByText('Administrator')).not.toBeInTheDocument()
    expect(screen.queryByText(/^Admin$/)).not.toBeInTheDocument()
  })

  it('shows Users navigation for ADMIN', () => {
    renderLayout('ADMIN', 'admin')

    expect(getNavigationLabels()).toEqual([
      ...commonNavigation,
      'Reports & Analytics',
      'Users',
    ])
    expect(
      screen.getByRole('link', { name: /^users$/i })
    ).toHaveAttribute('href', '/users')
  })

  it('hides Users navigation from MANAGER', () => {
    renderLayout('MANAGER', 'manager')

    expect(getNavigationLabels()).toEqual([
      ...commonNavigation,
      'Reports & Analytics',
    ])
    expect(
      screen.queryByRole('link', { name: /^users$/i })
    ).not.toBeInTheDocument()
  })

  it.each([
    ['STOCK_KEEPER', 'stockkeeper'],
    ['VIEWER', 'viewer'],
  ])(
    'hides Reports and Users from %s navigation',
    (role, username) => {
      renderLayout(role, username)

      expect(getNavigationLabels()).toEqual(commonNavigation)
      expect(
        screen.queryByRole('link', { name: /reports & analytics/i })
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('link', { name: /^users$/i })
      ).not.toBeInTheDocument()
    }
  )

  it('renders nested routes through the router Outlet', () => {
    renderLayout('ADMIN')

    expect(screen.getByText('Dashboard route content')).toBeInTheDocument()
  })

  it('renders the Settings sidebar link pointing to the settings route', () => {
    renderLayout('VIEWER', 'viewer')

    const settingsLink = screen.getByRole('link', {
      name: /^settings$/i,
    })

    expect(settingsLink).toHaveAttribute('href', '/settings')
    expect(settingsLink.tagName).toBe('A')
  })

  it('marks the Settings sidebar link active on the settings route', () => {
    renderLayout('ADMIN', 'admin', vi.fn(), '/settings')

    const settingsLink = screen.getByRole('link', {
      name: /^settings$/i,
    })

    expect(settingsLink).toHaveClass('active')
    expect(settingsLink).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText('Settings route content')).toBeInTheDocument()
  })

  it('translates navigation and dashboard header in Arabic with RTL direction', async () => {
    await changeLanguage('ar')
    renderLayout('ADMIN', 'admin')

    expect(getNavigationLabels()).toEqual([
      'لوحة التحكم',
      'المنتجات',
      'الفئات',
      'الموردون',
      'العملاء',
      'المشتريات',
      'المبيعات',
      'حركات المخزون',
      'المخزون المنخفض',
      'التقارير والتحليلات',
      'المستخدمون',
    ])
    expect(
      screen.getByRole('heading', { name: 'لوحة التحكم' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'تسجيل الخروج' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('navigation', { name: 'التنقل الرئيسي' })
    ).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('logs out and navigates to login', async () => {
    const user = userEvent.setup()
    const { logout } = renderLayout('ADMIN', 'admin')

    await user.click(
      screen.getByRole('button', { name: /^logout$/i })
    )

    expect(logout).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Login route content')).toBeInTheDocument()
  })
})
