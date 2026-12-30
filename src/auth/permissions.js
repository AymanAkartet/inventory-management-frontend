export const ROLES = Object.freeze({
  ADMIN: 'ADMIN',
  MANAGER: 'MANAGER',
  STOCK_KEEPER: 'STOCK_KEEPER',
  VIEWER: 'VIEWER',
})

const ADMIN_ROLES = new Set([ROLES.ADMIN])
const ADMIN_MANAGER_ROLES = new Set([ROLES.ADMIN, ROLES.MANAGER])
const STOCK_OPERATION_ROLES = new Set([
  ROLES.ADMIN,
  ROLES.MANAGER,
  ROLES.STOCK_KEEPER,
])

function hasRole(role, allowedRoles) {
  return typeof role === 'string' && allowedRoles.has(role)
}

export function canManageMasterData(role) {
  return hasRole(role, ADMIN_MANAGER_ROLES)
}

export function canDeleteRecords(role) {
  return hasRole(role, ADMIN_ROLES)
}

export function canCreatePurchases(role) {
  return hasRole(role, ADMIN_MANAGER_ROLES)
}

export function canReceivePurchases(role) {
  return hasRole(role, STOCK_OPERATION_ROLES)
}

export function canCancelPurchases(role) {
  return hasRole(role, ADMIN_MANAGER_ROLES)
}

export function canCreateSales(role) {
  return hasRole(role, ADMIN_MANAGER_ROLES)
}

export function canCompleteSales(role) {
  return hasRole(role, STOCK_OPERATION_ROLES)
}

export function canCancelSales(role) {
  return hasRole(role, ADMIN_MANAGER_ROLES)
}

export function canCreateStockMovements(role) {
  return hasRole(role, STOCK_OPERATION_ROLES)
}

export function canViewReports(role) {
  return hasRole(role, ADMIN_MANAGER_ROLES)
}

export function canManageUsers(role) {
  return hasRole(role, ADMIN_ROLES)
}
