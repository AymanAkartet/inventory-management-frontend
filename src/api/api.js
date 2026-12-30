
import axios from 'axios'
import { clearAccessToken, getAccessToken } from '../auth/tokenStorage'

const apiBaseUrl = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080'
).replace(/\/+$/, '')

const api = axios.create({
  baseURL: `${apiBaseUrl}/api`,
})

function isPublicAuthRequest(config) {
  if (!config) {
    return false
  }

  if (config.skipAuth === true) {
    return true
  }

  if (typeof config.url !== 'string') {
    return false
  }

  return /(?:^|\/)auth\/(?:login|register)(?:[?#]|$)/.test(config.url)
}

function getAuthorizationHeader(headers) {
  if (!headers) {
    return undefined
  }

  if (typeof headers.get === 'function') {
    return headers.get('Authorization')
  }

  return headers.Authorization ?? headers.authorization
}

function stripAuthorizationHeader(error) {
  const headerContainers = [
    error?.config?.headers,
    error?.response?.config?.headers,
  ]

  headerContainers.forEach((headers) => {
    if (!headers) {
      return
    }

    if (typeof headers.delete === 'function') {
      headers.delete('Authorization')
      headers.delete('authorization')
      return
    }

    if (typeof headers === 'object') {
      Object.keys(headers).forEach((key) => {
        if (key.toLowerCase() === 'authorization') {
          delete headers[key]
        }
      })
    }
  })
}

api.interceptors.request.use((config) => {
  if (isPublicAuthRequest(config)) {
    return config
  }

  const token = getAccessToken()

  if (!token) {
    return config
  }

  if (config.headers && typeof config.headers.set === 'function') {
    config.headers.set('Authorization', `Bearer ${token}`)
  } else {
    config.headers = {
      ...(config.headers ?? {}),
      Authorization: `Bearer ${token}`,
    }
  }

  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error?.response?.status === 401 &&
      !isPublicAuthRequest(error.config)
    ) {
      const requestAuthorization = getAuthorizationHeader(
        error.config?.headers
      )
      const currentToken = getAccessToken()

      if (
        !currentToken ||
        requestAuthorization === `Bearer ${currentToken}`
      ) {
        clearAccessToken()
      }
    }

    stripAuthorizationHeader(error)
    return Promise.reject(error)
  }
)

// =============================
// Dashboard
// =============================

export const getDashboard = async () => {
  const response = await api.get('/dashboard')
  return response.data
}

// =============================
// Stock Movements
// =============================

export const getStockMovements = async () => {
  const response = await api.get('/stock-movements')
  return response.data
}

export const createStockMovement = async (productId, type, quantity) => {
  const response = await api.post(
    `/stock-movements/product/${productId}`,
    null,
    {
      params: { type, quantity },
    }
  )

  return response.data
}

// =============================
// Products
// =============================

export const getAllProducts = async () => {
  const response = await api.get('/products')
  return response.data
}

export const createProduct = async (productData) => {
  const response = await api.post('/products', productData)
  return response.data
}

export const getLowStockProducts = async () => {
  const response = await api.get('/products/low-stock')
  return response.data
}

// =============================
// Categories
// =============================

export const getAllCategories = async () => {
  const response = await api.get('/categories')
  return response.data
}

export const createCategory = async (categoryData) => {
  const response = await api.post('/categories', categoryData)
  return response.data
}

export const updateCategory = async (id, categoryData) => {
  const response = await api.put(`/categories/${id}`, categoryData)
  return response.data
}

export const deleteCategory = async (id) => {
  await api.delete(`/categories/${id}`)
}

// =============================
// Suppliers
// =============================

export const getAllSuppliers = async () => {
  const response = await api.get('/suppliers')
  return response.data
}

export const getSupplierById = async (id) => {
  const response = await api.get(`/suppliers/${id}`)
  return response.data
}

export const createSupplier = async (supplierData) => {
  const response = await api.post('/suppliers', supplierData)
  return response.data
}

export const updateSupplier = async (id, supplierData) => {
  const response = await api.put(`/suppliers/${id}`, supplierData)
  return response.data
}

export const deleteSupplier = async (id) => {
  await api.delete(`/suppliers/${id}`)
}

// =============================
// Purchases
// =============================

export const getAllPurchases = async () => {
  const response = await api.get('/purchases')
  return response.data
}

export const getPurchaseById = async (id) => {
  const response = await api.get(`/purchases/${id}`)
  return response.data
}

export const createPurchase = async (purchaseData) => {
  const response = await api.post('/purchases', purchaseData)
  return response.data
}

export const receivePurchase = async (id) => {
  const response = await api.put(`/purchases/${id}/receive`)
  return response.data
}

export const cancelPurchase = async (id) => {
  const response = await api.put(`/purchases/${id}/cancel`)
  return response.data
}

// =============================
// Sales
// =============================

export const getAllSales = async () => {
  const response = await api.get('/sales')
  return response.data
}

export const getSaleById = async (id) => {
  const response = await api.get(`/sales/${id}`)
  return response.data
}

export const createSale = async (saleData) => {
  const response = await api.post('/sales', saleData)
  return response.data
}

export const completeSale = async (id) => {
  const response = await api.put(`/sales/${id}/complete`)
  return response.data
}

export const cancelSale = async (id) => {
  const response = await api.put(`/sales/${id}/cancel`)
  return response.data
}

// =============================
// Reports & Analytics
// =============================

export const getFinancialReport = async (startDate, endDate) => {
  const response = await api.get('/reports/financial', {
    params: {
      startDate,
      endDate,
    },
  })

  return response.data
}

// =============================
// Financial Report - PDF Export
// =============================

function buildFinancialExportParams(
  startDate,
  endDate,
  metadata
) {
  const params = {
    startDate,
    endDate,
  }

  if (metadata && typeof metadata === 'object') {
    if (metadata.calendarStartDate) {
      params.calendarStartDate = metadata.calendarStartDate
    }

    if (metadata.calendarEndDate) {
      params.calendarEndDate = metadata.calendarEndDate
    }

    if (metadata.timeZone) {
      params.timeZone = metadata.timeZone
    }
  }

  return params
}

function buildInventoryExportParams(metadata) {
  const params = {}

  if (metadata && typeof metadata === 'object') {
    if (metadata.calendarDate) {
      params.calendarDate = metadata.calendarDate
    }

    if (metadata.timeZone) {
      params.timeZone = metadata.timeZone
    }
  }

  return params
}

export const exportFinancialReportPdf = async (
  startDate,
  endDate,
  metadata
) => {
  const response = await api.get('/reports/financial/pdf', {
    params: buildFinancialExportParams(
      startDate,
      endDate,
      metadata
    ),
    responseType: 'blob',
  })

  return response.data
}

// =============================
// Financial Report - Excel Export
// =============================

export const exportFinancialReportExcel = async (
  startDate,
  endDate,
  metadata
) => {
  const response = await api.get('/reports/financial/excel', {
    params: buildFinancialExportParams(
      startDate,
      endDate,
      metadata
    ),
    responseType: 'blob',
  })

  return response.data
}
export const getInventoryValuationReport = async () => {
  const response = await api.get('/reports/inventory-valuation')
  return response.data
}

// Inventory Valuation PDF Export
export const exportInventoryValuationPdf = async (metadata) => {
  const response = await api.get(
    '/reports/inventory-valuation/pdf',
    {
      params: buildInventoryExportParams(metadata),
      responseType: 'blob',
    }
  )

  return response.data
}

// Inventory Valuation Excel Export
export const exportInventoryValuationExcel = async (metadata) => {
  const response = await api.get(
    '/reports/inventory-valuation/excel',
    {
      params: buildInventoryExportParams(metadata),
      responseType: 'blob',
    }
  )

  return response.data
}

export const getDetailedSalesReport = async (
  startDate,
  endDate
) => {
  const response = await api.get('/reports/detailed-sales', {
    params: {
      startDate,
      endDate,
    },
  })

  return response.data
}

// =============================
// Authentication
// =============================

export const login = async (identifier, password) => {
  const response = await api.post(
    '/auth/login',
    {
      identifier,
      password,
    },
    {
      skipAuth: true,
    }
  )

  return response.data
}

export const register = async ({
  username,
  email,
  password,
  fullName,
}) => {
  const response = await api.post(
    '/auth/register',
    {
      username,
      email,
      password,
      fullName,
    },
    {
      skipAuth: true,
    }
  )

  return response.data
}

export const getCurrentUser = async () => {
  const response = await api.get('/auth/me')
  return response.data
}

// =============================
// User Management
// =============================

export const getAllUsers = async () => {
  const response = await api.get('/users')
  return response.data
}

export const getUserById = async (id) => {
  const response = await api.get(`/users/${id}`)
  return response.data
}

export const createUser = async (userData) => {
  const response = await api.post('/users', userData)
  return response.data
}

export const updateUser = async (id, userData) => {
  const response = await api.put(`/users/${id}`, userData)
  return response.data
}

export const deleteUser = async (id) => {
  await api.delete(`/users/${id}`)
}

// =============================
// Settings
// =============================

export const getPersonalSettings = async () => {
  const response = await api.get('/settings/personal')
  return response.data
}

export const updatePersonalProfile = async ({ fullName, email }) => {
  const response = await api.put('/settings/personal/profile', {
    fullName,
    email,
  })
  return response.data
}

export const changePassword = async ({
  currentPassword,
  newPassword,
}) => {
  const response = await api.put('/settings/personal/password', {
    currentPassword,
    newPassword,
  })
  return response.data
}

export const getPersonalRegionalPreferences = async () => {
  const response = await api.get('/settings/personal/regional')
  return response.data
}

export const updatePersonalRegionalPreferences = async ({
  language = null,
  timeZone = null,
  dateFormat = null,
  numberFormat = null,
} = {}) => {
  const response = await api.put('/settings/personal/regional', {
    language,
    timeZone,
    dateFormat,
    numberFormat,
  })
  return response.data
}

export const getCompanyLanguage = async () => {
  const response = await api.get('/settings/company/language')
  return response.data
}

export const updateCompanyLanguage = async (language) => {
  const response = await api.put('/settings/company/language', {
    language,
  })
  return response.data
}

export default api
