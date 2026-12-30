import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  getDashboard,
  getStockMovements,
  getLowStockProducts,
} from '../api/api'
import { useRegionalFormatters } from '../regional/RegionalPreferencesContext'

function Dashboard() {
  const { t } = useTranslation()
  const { formatNumber } = useRegionalFormatters()
  const [dashboard, setDashboard] = useState(null)
  const [movements, setMovements] = useState([])
  const [lowStockProducts, setLowStockProducts] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [hasError, setHasError] = useState(false)

  // Load dashboard data
  const loadDashboardData = useCallback(() => {
    return Promise.allSettled([
      getDashboard(),
      getStockMovements(),
      getLowStockProducts(),
    ])
  }, [])

  // Apply loaded dashboard data
  const applyDashboardResults = useCallback(([
    dashboardResult,
    movementsResult,
    lowStockResult,
  ]) => {
    let failed = false

    if (dashboardResult.status === 'fulfilled') {
      setDashboard(dashboardResult.value)
    } else {
      failed = true
      console.error('Dashboard error:', dashboardResult.reason)
    }

    if (movementsResult.status === 'fulfilled') {
      setMovements(movementsResult.value)
    } else {
      failed = true
      console.error('Stock movements error:', movementsResult.reason)
    }

    if (lowStockResult.status === 'fulfilled') {
      setLowStockProducts(lowStockResult.value)
    } else {
      failed = true
      console.error('Low stock error:', lowStockResult.reason)
    }

    setHasError(failed)
    setIsLoading(false)
  }, [])

  // Refresh dashboard manually
  const refreshDashboardData = useCallback(() => {
    setIsLoading(true)
    setHasError(false)

    loadDashboardData().then(applyDashboardResults)
  }, [loadDashboardData, applyDashboardResults])

  // Initial dashboard loading
  useEffect(() => {
    let active = true

    loadDashboardData().then((results) => {
      if (active) {
        applyDashboardResults(results)
      }
    })

    return () => {
      active = false
    }
  }, [loadDashboardData, applyDashboardResults])
  return (
    <>
      {isLoading && (
        <p className="dashboard-status" role="status">
          {t('common.loading')}
        </p>
      )}

      {!isLoading && hasError && (
        <div className="dashboard-error" role="alert">
          <span>{t('dashboard.loadError')}</span>
          <button type="button" onClick={refreshDashboardData}>
            {t('common.actions.retry')}
          </button>
        </div>
      )}

      <section className="stats">
        <div className="card">
          <div className="card-top">
            <span>{t('dashboard.stats.totalProducts')}</span>
            <div className="icon blue" aria-hidden="true">
              P
            </div>
          </div>
          <h2>
            <bdi dir="ltr">
              {formatNumber(dashboard ? dashboard.totalProducts : 0)}
            </bdi>
          </h2>
          <p>{t('dashboard.stats.totalProductsHint')}</p>
        </div>

        <div className="card">
          <div className="card-top">
            <span>{t('dashboard.stats.totalStock')}</span>
            <div className="icon green" aria-hidden="true">
              S
            </div>
          </div>
          <h2>
            <bdi dir="ltr">
              {formatNumber(dashboard ? dashboard.totalStock : 0)}
            </bdi>
          </h2>
          <p>{t('dashboard.stats.totalStockHint')}</p>
        </div>

        <div className="card">
          <div className="card-top">
            <span>{t('navigation.lowStock')}</span>
            <div className="icon orange" aria-hidden="true">
              !
            </div>
          </div>
          <h2>
            <bdi dir="ltr">
              {formatNumber(dashboard ? dashboard.lowStockProducts : 0)}
            </bdi>
          </h2>
          <p>{t('dashboard.stats.lowStockHint')}</p>
        </div>

        <div className="card">
          <div className="card-top">
            <span>{t('dashboard.stockOut')}</span>
            <div className="icon red" aria-hidden="true">
              ↓
            </div>
          </div>
          <h2>
            <bdi dir="ltr">
              {formatNumber(dashboard ? dashboard.totalStockOut : 0)}
            </bdi>
          </h2>
          <p>{t('dashboard.stats.stockOutHint')}</p>
        </div>
      </section>

      <section className="content-grid">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>{t('dashboard.movements.title')}</h2>
              <p>{t('dashboard.movements.subtitle')}</p>
            </div>
            <button type="button">{t('common.actions.viewAll')}</button>
          </div>

          {!isLoading &&
            movements.map((movement) => (
              <div className="movement" key={movement.id}>
                <div
                  className={`movement-icon ${
                    movement.type === 'IN' ? 'in' : 'out'
                  }`}
                  aria-hidden="true"
                >
                  {movement.type === 'IN' ? '↓' : '↑'}
                </div>

                <div className="movement-info">
                  <strong>{movement.productName}</strong>
                  <span>
                    {movement.type === 'IN'
                      ? t('dashboard.stockIn')
                      : t('dashboard.stockOut')}
                  </span>
                </div>

                <strong
                  className={`quantity ${
                    movement.type === 'IN' ? 'positive' : 'negative'
                  }`}
                >
                  <bdi dir="ltr">
                    {movement.type === 'IN' ? '+' : '-'}
                    {formatNumber(movement.quantity)}
                  </bdi>
                </strong>
              </div>
            ))}

          {!isLoading && !hasError && movements.length === 0 && (
            <p className="dashboard-empty">
              {t('dashboard.movements.empty')}
            </p>
          )}
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>{t('navigation.lowStock')}</h2>
              <p>{t('dashboard.lowStock.subtitle')}</p>
            </div>
            <button type="button">{t('common.actions.viewAll')}</button>
          </div>

          {!isLoading &&
            lowStockProducts.map((product) => (
              <div className="low-stock" key={product.id}>
                <div>
                  <strong>{product.name}</strong>
                  <span>
                    {t('dashboard.lowStock.skuLabel')}{' '}
                    <bdi dir="ltr">{product.sku}</bdi>
                  </span>
                </div>

                <div className="stock-number">
                  <strong>
                    <bdi dir="ltr">
                      {formatNumber(product.quantity)}
                    </bdi>
                  </strong>
                  <span>
                    {t('dashboard.lowStock.minimumLabel')}{' '}
                    <bdi dir="ltr">
                      {formatNumber(product.minimumStock)}
                    </bdi>
                  </span>
                </div>
              </div>
            ))}

          {!isLoading && !hasError && lowStockProducts.length === 0 && (
            <p className="dashboard-empty">
              {t('dashboard.lowStock.empty')}
            </p>
          )}
        </div>
      </section>
    </>
  )
}

export default Dashboard
