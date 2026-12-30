import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import './App.css'

import { AUTH_STATUS } from './auth/AuthContext'
import { AuthProvider } from './auth/AuthProvider'
import { ROLES } from './auth/permissions'
import { useAuth } from './auth/useAuth'
import RequireAuth, { AuthLoadingScreen } from './components/RequireAuth'
import RequireRole from './components/RequireRole'
import AppLayout from './layout/AppLayout'
import Categories from './pages/Categories'
import Customers from './pages/Customers'
import Dashboard from './pages/Dashboard'
import Forbidden from './pages/Forbidden'
import Login from './pages/Login'
import LowStock from './pages/LowStock'
import Products from './pages/Products'
import Purchases from './pages/Purchases'
import Register from './pages/Register'
import Reports from './pages/Reports'
import Sales from './pages/Sales'
import Settings from './pages/Settings'
import StockMovements from './pages/StockMovements'
import Suppliers from './pages/Suppliers'
import Users from './pages/Users'

function isSafePath(pathname) {
  return (
    typeof pathname === 'string' &&
    pathname.startsWith('/') &&
    !pathname.startsWith('//') &&
    !pathname.startsWith('/\\')
  )
}

function getSafeRedirectTarget(from) {
  let pathname
  let search
  let hash

  if (typeof from === 'string') {
    if (!isSafePath(from)) {
      return '/'
    }

    const hashIndex = from.indexOf('#')
    const beforeHash = hashIndex >= 0 ? from.slice(0, hashIndex) : from
    const searchIndex = beforeHash.indexOf('?')

    pathname = searchIndex >= 0 ? beforeHash.slice(0, searchIndex) : beforeHash
    search = searchIndex >= 0 ? beforeHash.slice(searchIndex) : ''
    hash = hashIndex >= 0 ? from.slice(hashIndex) : ''
  } else if (from && typeof from === 'object') {
    if (!isSafePath(from.pathname)) {
      return '/'
    }

    pathname = from.pathname
    search =
      typeof from.search === 'string' && from.search.startsWith('?')
        ? from.search
        : ''
    hash =
      typeof from.hash === 'string' && from.hash.startsWith('#')
        ? from.hash
        : ''
  } else {
    return '/'
  }

  if (pathname === '/login' || pathname === '/register') {
    return '/'
  }

  return `${pathname}${search}${hash}`
}

function PublicOnly({ children }) {
  const { status } = useAuth()
  const location = useLocation()

  if (status === AUTH_STATUS.INITIALIZING) {
    return <AuthLoadingScreen />
  }

  if (status === AUTH_STATUS.AUTHENTICATED) {
    return (
      <Navigate
        to={getSafeRedirectTarget(location.state?.from)}
        replace
      />
    )
  }

  return children
}

export function AppRoutes() {
  return (
    <AuthProvider>
      <Routes>
        <Route
          path="/login"
          element={
            <PublicOnly>
              <Login />
            </PublicOnly>
          }
        />

        <Route
          path="/register"
          element={
            <PublicOnly>
              <Register />
            </PublicOnly>
          }
        />

        <Route element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="products" element={<Products />} />
            <Route path="categories" element={<Categories />} />
            <Route path="suppliers" element={<Suppliers />} />
            <Route path="customers" element={<Customers />} />
            <Route path="purchases" element={<Purchases />} />
            <Route path="sales" element={<Sales />} />
            <Route path="stock-movements" element={<StockMovements />} />
            <Route path="low-stock" element={<LowStock />} />
            <Route
              path="reports"
              element={
                <RequireRole
                  allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}
                >
                  <Reports />
                </RequireRole>
              }
            />
            <Route
              path="users"
              element={
                <RequireRole allowedRoles={[ROLES.ADMIN]}>
                  <Users />
                </RequireRole>
              }
            />
            <Route path="settings" element={<Settings />} />
            <Route path="forbidden" element={<Forbidden />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}

export default App
