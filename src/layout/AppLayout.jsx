import { useTranslation } from 'react-i18next'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { canManageUsers, canViewReports } from '../auth/permissions'
import { useAuth } from '../auth/useAuth'

const NAV_ITEMS = [
  { to: '/', labelKey: 'navigation.dashboard', end: true },
  { to: '/products', labelKey: 'navigation.products' },
  { to: '/categories', labelKey: 'navigation.categories' },
  { to: '/suppliers', labelKey: 'navigation.suppliers' },
  { to: '/customers', labelKey: 'navigation.customers' },
  { to: '/purchases', labelKey: 'navigation.purchases' },
  { to: '/sales', labelKey: 'navigation.sales' },
  { to: '/stock-movements', labelKey: 'navigation.stockMovements' },
  { to: '/low-stock', labelKey: 'navigation.lowStock' },
  {
    to: '/reports',
    labelKey: 'navigation.reports',
    reportsOnly: true,
  },
  { to: '/users', labelKey: 'navigation.users', usersOnly: true },
]

function AppLayout() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const role = user?.role
  const username = user?.username ?? ''
  const avatarInitial = username
    ? username.charAt(0).toUpperCase()
    : '?'
  const showReports = canViewReports(role)
  const showUsers = canManageUsers(role)
  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (item.reportsOnly) {
      return showReports
    }

    if (item.usersOnly) {
      return showUsers
    }

    return true
  })

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="logo">
          <div className="logo-icon" aria-hidden="true">
            IS
          </div>
          <div>
            <h2>{t('app.name')}</h2>
          </div>
        </div>

        <nav aria-label={t('navigation.primaryLabel')}>
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              {t(item.labelKey)}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <NavLink
            to="/settings"
            className={({ isActive }) => (isActive ? 'active' : '')}
          >
            {t('navigation.settings')}
          </NavLink>
          <button
            type="button"
            className="logout-btn"
            onClick={handleLogout}
          >
            {t('common.actions.logout')}
          </button>
        </div>
      </aside>

      <main className="main">
        {location.pathname === '/' && (
          <header className="header">
            <div>
              <h1>{t('navigation.dashboard')}</h1>
              <p>{t('layout.welcome')}</p>
            </div>

            <div className="user">
              <div className="avatar" aria-hidden="true">
                {avatarInitial}
              </div>
              <div>
                <strong>{username}</strong>
                <span>
                  <bdi dir="ltr">{role}</bdi>
                </span>
              </div>
            </div>
          </header>
        )}

        <Outlet />
      </main>
    </div>
  )
}

export default AppLayout
