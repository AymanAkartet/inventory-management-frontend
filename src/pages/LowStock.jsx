import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getLowStockProducts } from '../api/api'
import { useRegionalFormatters } from '../regional/RegionalPreferencesContext'
import { AlertTriangle, Package, Search } from 'lucide-react'

function LowStock() {
  const { t } = useTranslation()
  const { formatNumber } = useRegionalFormatters()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    const fetchLowStock = async () => {
      try {
        const data = await getLowStockProducts()
        setProducts(data)
      } catch (err) {
        console.error('Low stock error:', err)
        setError('lowStock.loadError')
      } finally {
        setLoading(false)
      }
    }

    fetchLowStock()
  }, [])

  const filteredProducts = products.filter((product) =>
    `${product.name} ${product.sku}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )

  const totalShortage = products.reduce(
    (total, product) =>
      total + Math.max(0, product.minimumStock - product.quantity),
    0
  )

  return (
    <div className="low-stock-page">
      <div className="low-stock-header">
        <div>
          <h1>{t('navigation.lowStock')}</h1>
          <p>{t('lowStock.subtitle')}</p>
        </div>
      </div>

      <section className="low-stock-stats">
        <div className="low-stock-stat-card">
          <div>
            <span>{t('products.stats.lowStock')}</span>
            <h2>
              <bdi dir="ltr">{formatNumber(products.length)}</bdi>
            </h2>
          </div>
          <AlertTriangle size={26} aria-hidden="true" />
        </div>

        <div className="low-stock-stat-card">
          <div>
            <span>{t('lowStock.stats.shortage')}</span>
            <h2>
              <bdi dir="ltr">{formatNumber(totalShortage)}</bdi>
            </h2>
          </div>
          <Package size={26} aria-hidden="true" />
        </div>
      </section>

      <div className="low-stock-table-panel">
        <div className="low-stock-toolbar">
          <div>
            <h2>{t('lowStock.toolbar.title')}</h2>
            <p>{t('lowStock.toolbar.subtitle')}</p>
          </div>

          <div className="low-stock-search">
            <Search size={18} aria-hidden="true" />
            <input
              type="text"
              placeholder={t('products.filters.searchPlaceholder')}
              aria-label={t('products.filters.searchLabel')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <p role="status">{t('lowStock.loading')}</p>
        ) : error ? (
          <p className="low-stock-error" role="alert">
            {t(error)}
          </p>
        ) : filteredProducts.length === 0 ? (
          <p className="low-stock-empty">
            {products.length === 0
              ? t('lowStock.empty.noProducts')
              : t('lowStock.empty.noMatches')}
          </p>
        ) : (
          <table className="low-stock-table">
            <thead>
              <tr>
                <th>{t('products.table.productName')}</th>
                <th>{t('products.table.sku')}</th>
                <th>{t('lowStock.table.availableQuantity')}</th>
                <th>{t('products.table.minimumStock')}</th>
                <th>{t('lowStock.table.unitsNeeded')}</th>
                <th>{t('products.table.status')}</th>
              </tr>
            </thead>

            <tbody>
              {filteredProducts.map((product) => (
                <tr key={product.id}>
                  <td>
                    <strong>{product.name}</strong>
                  </td>
                  <td>
                    <bdi dir="ltr">{product.sku}</bdi>
                  </td>
                  <td>
                    <bdi dir="ltr">
                      {formatNumber(product.quantity)}
                    </bdi>
                  </td>
                  <td>
                    <bdi dir="ltr">
                      {formatNumber(product.minimumStock)}
                    </bdi>
                  </td>
                  <td>
                    <bdi dir="ltr">
                      {formatNumber(
                        Math.max(
                          0,
                          product.minimumStock - product.quantity
                        )
                      )}
                    </bdi>
                  </td>
                  <td>
                    <span className="low-stock-badge">
                      <AlertTriangle size={13} aria-hidden="true" />
                      {t('navigation.lowStock')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

export default LowStock
