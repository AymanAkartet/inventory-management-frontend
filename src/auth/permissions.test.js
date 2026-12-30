import { describe, expect, it } from 'vitest'
import {
  ROLES,
  canCancelPurchases,
  canCancelSales,
  canCompleteSales,
  canCreatePurchases,
  canCreateSales,
  canCreateStockMovements,
  canDeleteRecords,
  canManageMasterData,
  canManageUsers,
  canReceivePurchases,
  canViewReports,
} from './permissions'

const roleNames = [
  ROLES.ADMIN,
  ROLES.MANAGER,
  ROLES.STOCK_KEEPER,
  ROLES.VIEWER,
]

const permissionMatrix = [
  ['canManageMasterData', canManageMasterData, [true, true, false, false]],
  ['canDeleteRecords', canDeleteRecords, [true, false, false, false]],
  ['canCreatePurchases', canCreatePurchases, [true, true, false, false]],
  ['canReceivePurchases', canReceivePurchases, [true, true, true, false]],
  ['canCancelPurchases', canCancelPurchases, [true, true, false, false]],
  ['canCreateSales', canCreateSales, [true, true, false, false]],
  ['canCompleteSales', canCompleteSales, [true, true, true, false]],
  ['canCancelSales', canCancelSales, [true, true, false, false]],
  [
    'canCreateStockMovements',
    canCreateStockMovements,
    [true, true, true, false],
  ],
  ['canViewReports', canViewReports, [true, true, false, false]],
  ['canManageUsers', canManageUsers, [true, false, false, false]],
]

describe('permissions', () => {
  it('uses the exact backend role names', () => {
    expect(ROLES).toEqual({
      ADMIN: 'ADMIN',
      MANAGER: 'MANAGER',
      STOCK_KEEPER: 'STOCK_KEEPER',
      VIEWER: 'VIEWER',
    })
  })

  it.each(permissionMatrix)(
    '%s returns the approved result for every role',
    (_name, predicate, expected) => {
      roleNames.forEach((role, index) => {
        expect(predicate(role)).toBe(expected[index])
      })
    }
  )

  it('denies missing, unknown, and non-string roles', () => {
    permissionMatrix.forEach(([, predicate]) => {
      expect(predicate(undefined)).toBe(false)
      expect(predicate(null)).toBe(false)
      expect(predicate('')).toBe(false)
      expect(predicate('SUPER_ADMIN')).toBe(false)
      expect(predicate('admin')).toBe(false)
      expect(predicate(123)).toBe(false)
    })
  })

  it('grants ADMIN full business and administrative permissions', () => {
    permissionMatrix.forEach(([, predicate]) => {
      expect(predicate(ROLES.ADMIN)).toBe(true)
    })
  })

  it('allows MANAGER business writes and reports but not delete or users', () => {
    expect(canManageMasterData(ROLES.MANAGER)).toBe(true)
    expect(canCreatePurchases(ROLES.MANAGER)).toBe(true)
    expect(canReceivePurchases(ROLES.MANAGER)).toBe(true)
    expect(canCancelPurchases(ROLES.MANAGER)).toBe(true)
    expect(canCreateSales(ROLES.MANAGER)).toBe(true)
    expect(canCompleteSales(ROLES.MANAGER)).toBe(true)
    expect(canCancelSales(ROLES.MANAGER)).toBe(true)
    expect(canCreateStockMovements(ROLES.MANAGER)).toBe(true)
    expect(canViewReports(ROLES.MANAGER)).toBe(true)
    expect(canDeleteRecords(ROLES.MANAGER)).toBe(false)
    expect(canManageUsers(ROLES.MANAGER)).toBe(false)
  })

  it('allows STOCK_KEEPER stock operations only', () => {
    expect(canReceivePurchases(ROLES.STOCK_KEEPER)).toBe(true)
    expect(canCompleteSales(ROLES.STOCK_KEEPER)).toBe(true)
    expect(canCreateStockMovements(ROLES.STOCK_KEEPER)).toBe(true)
    expect(canManageMasterData(ROLES.STOCK_KEEPER)).toBe(false)
    expect(canDeleteRecords(ROLES.STOCK_KEEPER)).toBe(false)
    expect(canCreatePurchases(ROLES.STOCK_KEEPER)).toBe(false)
    expect(canCancelPurchases(ROLES.STOCK_KEEPER)).toBe(false)
    expect(canCreateSales(ROLES.STOCK_KEEPER)).toBe(false)
    expect(canCancelSales(ROLES.STOCK_KEEPER)).toBe(false)
    expect(canViewReports(ROLES.STOCK_KEEPER)).toBe(false)
    expect(canManageUsers(ROLES.STOCK_KEEPER)).toBe(false)
  })

  it('keeps VIEWER read-only', () => {
    permissionMatrix.forEach(([, predicate]) => {
      expect(predicate(ROLES.VIEWER)).toBe(false)
    })
  })
})
