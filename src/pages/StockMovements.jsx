
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  getAllProducts,
  getStockMovements,
  createStockMovement,
} from '../api/api'
import { canCreateStockMovements } from '../auth/permissions'
import { useAuth } from '../auth/useAuth'
import { useRegionalFormatters } from '../regional/RegionalPreferencesContext'
import { ArrowDownCircle, ArrowUpCircle, Package } from 'lucide-react'

function StockMovements() {
  const { t } = useTranslation()
  const {
    formatNumber,
    formatDateTime,
  } = useRegionalFormatters()
  const { user } = useAuth()
  const canCreateMovement = canCreateStockMovements(user?.role)

  const [products, setProducts] = useState([])
  const [movements, setMovements] = useState([])
  const [productId, setProductId] = useState('')
  const [type, setType] = useState('IN')
  const [quantity, setQuantity] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState('')

  const resolveMessage = (feedback) => {
    if (!feedback) return ''
    return feedback.key ? t(feedback.key) : feedback.message
  }

  const fetchData = async () => {
    try {
      const [productsData, movementsData] = await Promise.all([
        getAllProducts(),
        getStockMovements(),
      ])

      setProducts(productsData)
      setMovements(movementsData)
    } catch (err) {
      console.error('Stock movements error:', err)
      setError({ key: 'stockMovements.loadError' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true

    const loadInitialData = async () => {
      try {
        const [productsData, movementsData] = await Promise.all([
          getAllProducts(),
          getStockMovements(),
        ])

        if (!active) return

        setProducts(productsData)
        setMovements(movementsData)
      } catch (err) {
        if (!active) return

        console.error('Stock movements error:', err)
        setError({ key: 'stockMovements.loadError' })
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadInitialData()

    return () => {
      active = false
    }
  }, [])

  const selectedProduct = products.find(
    (product) => String(product.id) === productId
  )

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!canCreateMovement) return
    setError(null)
    setSuccess('')
    setSubmitting(true)

    try {
      await createStockMovement(
        Number(productId),
        type,
        Number(quantity)
      )

      await fetchData()

      setQuantity('')
      setSuccess(
        type === 'IN'
          ? 'stockMovements.success.in'
          : 'stockMovements.success.out'
      )
    } catch (err) {
      console.error('Create movement error:', err)
      const message =
        err.response?.data?.detail ||
        err.response?.data?.message

      setError(
        message
          ? { message }
          : { key: 'stockMovements.form.createError' }
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="stock-movements-page">
      <div className="stock-page-header">
        <div>
          <h1>{t('navigation.stockMovements')}</h1>
          <p>{t('stockMovements.subtitle')}</p>
        </div>
      </div>

      {canCreateMovement && (
        <div className="movement-form-panel">
          <div className="movement-section-header">
            <div>
              <h2>{t('stockMovements.form.title')}</h2>
              <p>{t('stockMovements.form.subtitle')}</p>
            </div>
            <Package size={26} aria-hidden="true" />
          </div>

          <form onSubmit={handleSubmit}>
            <label htmlFor="movement-product">
              {t('stockMovements.fields.product')} *
            </label>
            <select
              id="movement-product"
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              required
            >
              <option value="">
                {t('stockMovements.form.productPlaceholder')}
              </option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} ({product.sku})
                </option>
              ))}
            </select>

            {selectedProduct && (
              <p className="available-stock">
                {t('stockMovements.form.availableStock')}{' '}
                <strong>
                  <bdi dir="ltr">
                    {formatNumber(selectedProduct.quantity)}
                  </bdi>
                </strong>
              </p>
            )}

            <label id="movement-type-label">
              {t('stockMovements.fields.movementType')} *
            </label>
            <div
              className="movement-type-options"
              role="group"
              aria-labelledby="movement-type-label"
            >
              <button
                type="button"
                className={type === 'IN' ? 'movement-type-btn selected in' : 'movement-type-btn'}
                onClick={() => setType('IN')}
                aria-pressed={type === 'IN'}
              >
                <ArrowDownCircle size={18} aria-hidden="true" />
                {t('dashboard.stockIn')}
              </button>

              <button
                type="button"
                className={type === 'OUT' ? 'movement-type-btn selected out' : 'movement-type-btn'}
                onClick={() => setType('OUT')}
                aria-pressed={type === 'OUT'}
              >
                <ArrowUpCircle size={18} aria-hidden="true" />
                {t('dashboard.stockOut')}
              </button>
            </div>

            <label htmlFor="movement-quantity">
              {t('stockMovements.fields.quantity')} *
            </label>
            <input
              id="movement-quantity"
              type="number"
              min="1"
              step="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder={t('stockMovements.form.quantityPlaceholder')}
              required
            />

            {error && (
              <p className="movement-error" role="alert">
                {resolveMessage(error)}
              </p>
            )}
            {success && (
              <p className="movement-success" role="status">
                {t(success)}
              </p>
            )}

            <button
              type="submit"
              className="submit-movement-btn"
              disabled={submitting || products.length === 0}
            >
              {submitting
                ? t('stockMovements.form.processing')
                : t('stockMovements.form.submit')}
            </button>
          </form>
        </div>
      )}

      <div className="movements-history-panel">
        <div className="movement-section-header">
          <div>
            <h2>{t('stockMovements.history.title')}</h2>
            <p>{t('stockMovements.history.subtitle')}</p>
          </div>
        </div>

        {loading ? (
          <p role="status">{t('stockMovements.loading')}</p>
        ) : movements.length === 0 ? (
          <p className="empty-movements">
            {t('stockMovements.empty')}
          </p>
        ) : (
          <table className="movements-table">
            <thead>
              <tr>
                <th>{t('stockMovements.fields.product')}</th>
                <th>{t('stockMovements.fields.movementType')}</th>
                <th>{t('stockMovements.fields.quantity')}</th>
                <th>{t('stockMovements.fields.date')}</th>
              </tr>
            </thead>

            <tbody>
              {movements.map((movement) => (
                <tr key={movement.id}>
                  <td>
                    <strong>{movement.productName}</strong>
                    <small>
                      {t('stockMovements.table.productId')}{' '}
                      <bdi dir="ltr">
                        {formatNumber(movement.productId)}
                      </bdi>
                    </small>
                  </td>
                  <td>
                    <span className={`movement-status ${movement.type === 'IN' ? 'in' : 'out'}`}>
                      {movement.type === 'IN'
                        ? t('dashboard.stockIn')
                        : t('dashboard.stockOut')}
                    </span>
                  </td>
                  <td>
                    <strong className={movement.type === 'IN' ? 'movement-positive' : 'movement-negative'}>
                      <bdi dir="ltr">
                        {movement.type === 'IN' ? '+' : '-'}
                        {formatNumber(movement.quantity)}
                      </bdi>
                    </strong>
                  </td>
                  <td>
                    <bdi dir="ltr">
                      {formatDateTime(movement.createdAt, {
                        fallback: 'â€”',
                      })}
                    </bdi>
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

export default StockMovements
