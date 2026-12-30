
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import api, {
  getAllSales,
  getAllProducts,
  createSale,
  completeSale,
  cancelSale,
} from '../api/api'
import {
  canCancelSales,
  canCompleteSales,
  canCreateSales,
} from '../auth/permissions'
import { useAuth } from '../auth/useAuth'
import { useRegionalFormatters } from '../regional/RegionalPreferencesContext'

import {
  Search,
  Plus,
  ShoppingBag,
  X,
  Trash2,
  CheckCircle,
  XCircle,
} from 'lucide-react'

function Sales() {
  const { t } = useTranslation()
  const {
    formatNumber,
    formatCurrency,
    formatDate: formatDateValue,
  } = useRegionalFormatters()
  const { user } = useAuth()
  const role = user?.role
  const canCreate = canCreateSales(role)
  const canComplete = canCompleteSales(role)
  const canCancel = canCancelSales(role)

  const [sales, setSales] = useState([])
  const [products, setProducts] = useState([])
  const [customers, setCustomers] = useState([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)
  const [search, setSearch] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)

  const [customerId, setCustomerId] = useState('')

  const [items, setItems] = useState([
    {
      rowId: 1,
      productId: '',
      quantity: '1',
      unitPrice: '',
    },
  ])

  const [nextItemId, setNextItemId] = useState(2)
  const [processingSaleId, setProcessingSaleId] = useState(null)

  const resolveMessage = (feedback) => {
    if (!feedback) return ''
    return feedback.key
      ? t(feedback.key, feedback.values)
      : feedback.message
  }

  const getStatusLabel = (status) => {
    const normalizedStatus = String(status || '').toLowerCase()

    if (normalizedStatus === 'pending') {
      return t('sales.status.pending')
    }

    if (normalizedStatus === 'completed') {
      return t('sales.status.completed')
    }

    if (normalizedStatus === 'cancelled') {
      return t('sales.status.cancelled')
    }

    return t('sales.status.unknown')
  }

  // Fetch sales, products and customers
  const fetchPageData = async (showLoading = false) => {
    if (showLoading) {
      setLoading(true)
    }

    try {
      const [
        salesData,
        productsData,
        customersResponse,
      ] = await Promise.all([
        getAllSales(),
        getAllProducts(),
        api.get('/customers'),
      ])

      setSales(salesData)
      setProducts(productsData)
      setCustomers(customersResponse.data)
      setError(null)
    } catch (err) {
      console.error('Sales page error:', err)
      setError({ key: 'sales.loadError' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true

    const loadInitialData = async () => {
      try {
        const [
          salesData,
          productsData,
          customersResponse,
        ] = await Promise.all([
          getAllSales(),
          getAllProducts(),
          api.get('/customers'),
        ])

        if (!active) return

        setSales(salesData)
        setProducts(productsData)
        setCustomers(customersResponse.data)
        setError(null)
      } catch (err) {
        if (!active) return

        console.error('Sales page error:', err)
        setError({ key: 'sales.loadError' })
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

  // Search sales
  const filteredSales = sales.filter((sale) =>
    `${sale.id} ${sale.status || ''} ${sale.customer?.name || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )

  // Calculate line total
  const getLineTotal = (item) => {
    return (
      Number(item.quantity || 0) *
      Number(item.unitPrice || 0)
    )
  }

  // Calculate total sale amount
  const totalAmount = items.reduce(
    (total, item) => total + getLineTotal(item),
    0
  )

  // Reset form
  const resetForm = () => {
    setCustomerId('')

    setItems([
      {
        rowId: 1,
        productId: '',
        quantity: '1',
        unitPrice: '',
      },
    ])

    setNextItemId(2)
    setFormError(null)
  }

  // Open form
  const openAddForm = () => {
    if (!canCreate) return
    resetForm()
    setSuccess(null)
    setShowForm(true)
  }

  // Close form
  const closeForm = () => {
    if (saving) return

    setShowForm(false)
    resetForm()
  }

  // Add product row
  const addItemRow = () => {
    setItems((previous) => [
      ...previous,
      {
        rowId: nextItemId,
        productId: '',
        quantity: '1',
        unitPrice: '',
      },
    ])

    setNextItemId((previous) => previous + 1)
  }

  // Remove product row
  const removeItemRow = (rowId) => {
    setItems((previous) =>
      previous.filter((item) => item.rowId !== rowId)
    )
  }

  // Handle product and quantity inputs
  const handleItemChange = (rowId, field, value) => {
    setItems((previous) =>
      previous.map((item) => {
        if (item.rowId !== rowId) return item

        if (field === 'productId') {
          const selectedProduct = products.find(
            (product) => String(product.id) === value
          )

          return {
            ...item,
            productId: value,
            unitPrice: selectedProduct
              ? String(selectedProduct.price ?? '')
              : '',
          }
        }

        return {
          ...item,
          [field]: value,
        }
      })
    )
  }

  // Create sale
  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!canCreate) return

    setFormError(null)
    setSuccess(null)

    if (!customerId) {
      setFormError({ key: 'sales.form.customerRequired' })
      return
    }

    const invalidItem = items.some(
      (item) =>
        !item.productId ||
        !Number.isInteger(Number(item.quantity)) ||
        Number(item.quantity) <= 0 ||
        !Number.isFinite(Number(item.unitPrice)) ||
        Number(item.unitPrice) <= 0
    )

    if (invalidItem) {
      setFormError({ key: 'sales.form.itemsInvalid' })
      return
    }

    setSaving(true)

    const saleData = {
      customerId: Number(customerId),
      items: items.map((item) => ({
        productId: Number(item.productId),
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
      })),
    }

    try {
      await createSale(saleData)

      setShowForm(false)
      resetForm()

      await fetchPageData()

      setSuccess({ key: 'sales.success.created' })
    } catch (err) {
      console.error('Create sale error:', err)

      const message =
        err.response?.data?.detail ||
        err.response?.data?.message

      setFormError(
        message
          ? { message }
          : { key: 'sales.errors.create' }
      )
    } finally {
      setSaving(false)
    }
  }

  // Complete sale
  const handleCompleteSale = async (sale) => {
    if (!canComplete) return
    const confirmed = window.confirm(
      t('sales.confirm.complete', { id: sale.id })
    )

    if (!confirmed) return

    setProcessingSaleId(sale.id)
    setError(null)
    setSuccess(null)

    try {
      await completeSale(sale.id)

      await fetchPageData()

      setSuccess({
        key: 'sales.success.completed',
        values: { id: sale.id },
      })
    } catch (err) {
      console.error('Complete sale error:', err)

      const message =
        err.response?.data?.detail ||
        err.response?.data?.message

      setError(
        message
          ? { message }
          : { key: 'sales.errors.complete' }
      )
    } finally {
      setProcessingSaleId(null)
    }
  }

  // Cancel sale
  const handleCancelSale = async (sale) => {
    if (!canCancel) return
    const confirmed = window.confirm(
      t('sales.confirm.cancel', { id: sale.id })
    )

    if (!confirmed) return

    setProcessingSaleId(sale.id)
    setError(null)
    setSuccess(null)

    try {
      await cancelSale(sale.id)

      await fetchPageData()

      setSuccess({
        key: 'sales.success.cancelled',
        values: { id: sale.id },
      })
    } catch (err) {
      console.error('Cancel sale error:', err)

      const message =
        err.response?.data?.detail ||
        err.response?.data?.message

      setError(
        message
          ? { message }
          : { key: 'sales.errors.cancel' }
      )
    } finally {
      setProcessingSaleId(null)
    }
  }

  return (
    <div className="sales-page">

      {/* Header */}
      <div className="sales-header">
        <div>
          <h1>{t('navigation.sales')}</h1>
          <p>{t('sales.subtitle')}</p>
        </div>

        {canCreate && (
          <button
            className="add-product-btn"
            onClick={openAddForm}
          >
            <Plus size={18} aria-hidden="true" />
            {t('sales.newSale')}
          </button>
        )}
      </div>

      {/* Create Sale Modal */}
      {canCreate && showForm && (
        <div className="modal-overlay">
          <div
            className="product-modal sale-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sale-modal-title"
          >

            <div className="modal-header">
              <h2 id="sale-modal-title">{t('sales.form.title')}</h2>

              <button
                type="button"
                className="close-modal-btn"
                onClick={closeForm}
                disabled={saving}
                aria-label={t('common.actions.close')}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit}>

              {/* Customer Selection */}
              <label htmlFor="sale-customer">
                {t('sales.fields.customer')} *
              </label>

              <select
                id="sale-customer"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                required
              >
                <option value="">
                  {t('sales.form.customerPlaceholder')}
                </option>

                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name}
                    {customer.phone ? ` - ${customer.phone}` : ''}
                  </option>
                ))}
              </select>

              {customers.length === 0 && (
                <p className="form-error" role="status">
                  {t('sales.form.noCustomers')}
                </p>
              )}

              {/* Sale Items */}
              <div className="sale-items-header">
                <div>
                  <h3>{t('sales.form.itemsTitle')}</h3>
                  <p>{t('sales.form.itemsSubtitle')}</p>
                </div>

                <button
                  type="button"
                  className="add-sale-item-btn"
                  onClick={addItemRow}
                  disabled={products.length === 0 || saving}
                >
                  <Plus size={16} aria-hidden="true" />
                  {t('sales.form.addItem')}
                </button>
              </div>

              {items.map((item, index) => {
                const selectedProduct = products.find(
                  (product) => String(product.id) === item.productId
                )

                return (
                  <div
                    className="sale-item-row"
                    key={item.rowId}
                  >
                    <div className="sale-item-title">
                      <strong>
                        {t('sales.form.itemLabel', {
                          number: index + 1,
                        })}
                      </strong>

                      {items.length > 1 && (
                        <button
                          type="button"
                          className="remove-sale-item-btn"
                          onClick={() => removeItemRow(item.rowId)}
                          disabled={saving}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                          {t('sales.form.removeItem')}
                        </button>
                      )}
                    </div>

                    <div className="sale-item-fields">

                      <div>
                        <label
                          htmlFor={`sale-item-${item.rowId}-product`}
                        >
                          {t('stockMovements.fields.product')} *
                        </label>

                        <select
                          id={`sale-item-${item.rowId}-product`}
                          value={item.productId}
                          onChange={(e) =>
                            handleItemChange(
                              item.rowId,
                              'productId',
                              e.target.value
                            )
                          }
                          required
                        >
                          <option value="">
                            {t('sales.form.productPlaceholder')}
                          </option>

                          {products.map((product) => (
                            <option
                              key={product.id}
                              value={product.id}
                            >
                              {t('sales.form.productOption', {
                                name: product.name,
                                quantity: formatNumber(
                                  product.quantity
                                ),
                              })}
                            </option>
                          ))}
                        </select>

                        {selectedProduct && (
                          <small className="sale-available-stock">
                            {t('stockMovements.form.availableStock')}{' '}
                            <bdi dir="ltr">
                              {formatNumber(
                                selectedProduct.quantity
                              )}
                            </bdi>
                          </small>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor={`sale-item-${item.rowId}-quantity`}
                        >
                          {t('stockMovements.fields.quantity')} *
                        </label>

                        <input
                          id={`sale-item-${item.rowId}-quantity`}
                          type="number"
                          min="1"
                          step="1"
                          value={item.quantity}
                          onChange={(e) =>
                            handleItemChange(
                              item.rowId,
                              'quantity',
                              e.target.value
                            )
                          }
                          required
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`sale-item-${item.rowId}-unit-price`}
                        >
                          {t('sales.fields.unitPrice')} *
                        </label>

                        <input
                          id={`sale-item-${item.rowId}-unit-price`}
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={item.unitPrice}
                          onChange={(e) =>
                            handleItemChange(
                              item.rowId,
                              'unitPrice',
                              e.target.value
                            )
                          }
                          placeholder="0.00"
                          required
                        />
                      </div>

                      <div className="sale-line-total">
                        <span>{t('sales.fields.lineTotal')}</span>
                        <strong>
                          <bdi dir="ltr">
                            {formatCurrency(getLineTotal(item))}
                          </bdi>
                        </strong>
                      </div>

                    </div>
                  </div>
                )
              })}

              {formError && (
                <p className="form-error" role="alert">
                  {resolveMessage(formError)}
                </p>
              )}

              <div className="sale-grand-total">
                <span>{t('sales.fields.totalSaleAmount')}</span>
                <strong>
                  <bdi dir="ltr">
                    {formatCurrency(totalAmount)}
                  </bdi>
                </strong>
              </div>

              <p className="sale-note">
                {t('sales.form.note')}
              </p>

              <div className="form-actions">
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={closeForm}
                  disabled={saving}
                >
                  {t('common.actions.cancel')}
                </button>

                <button
                  type="submit"
                  className="save-product-btn"
                  disabled={
                    saving ||
                    products.length === 0 ||
                    customers.length === 0
                  }
                >
                  {saving
                    ? t('sales.form.saving')
                    : t('sales.form.submit')}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Statistics */}
      <section className="sales-stats">

        <div className="sales-stat-card">
          <div>
            <span>{t('sales.stats.total')}</span>
            <h2>
              <bdi dir="ltr">{formatNumber(sales.length)}</bdi>
            </h2>
          </div>
          <ShoppingBag size={26} aria-hidden="true" />
        </div>

        <div className="sales-stat-card">
          <div>
            <span>{t('sales.stats.pending')}</span>
            <h2>
              <bdi dir="ltr">
                {formatNumber(
                  sales.filter(
                    (sale) => sale.status === 'PENDING'
                  ).length
                )}
              </bdi>
            </h2>
          </div>
          <ShoppingBag size={26} aria-hidden="true" />
        </div>

        <div className="sales-stat-card">
          <div>
            <span>{t('sales.stats.completed')}</span>
            <h2>
              <bdi dir="ltr">
                {formatNumber(
                  sales.filter(
                    (sale) => sale.status === 'COMPLETED'
                  ).length
                )}
              </bdi>
            </h2>
          </div>
          <CheckCircle size={26} aria-hidden="true" />
        </div>

      </section>

      {/* Sales Table */}
      <div className="sales-table-panel">

        <div className="sales-toolbar">
          <div>
            <h2>{t('sales.list.title')}</h2>
            <p>{t('sales.list.subtitle')}</p>
          </div>

          <div className="sales-search">
            <Search size={18} aria-hidden="true" />

            <input
              type="text"
              placeholder={t('sales.search.placeholder')}
              aria-label={t('sales.search.label')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {success && (
          <p className="sale-success" role="status">
            {resolveMessage(success)}
          </p>
        )}

        {error && (
          <p className="sale-error" role="alert">
            {resolveMessage(error)}
          </p>
        )}

        {loading ? (
          <p role="status">{t('sales.loading')}</p>
        ) : (
          <table className="sales-table">

            <thead>
              <tr>
                <th>{t('sales.table.saleId')}</th>
                <th>{t('sales.table.customer')}</th>
                <th>{t('sales.table.products')}</th>
                <th>{t('sales.table.totalAmount')}</th>
                <th>{t('sales.table.saleDate')}</th>
                <th>{t('products.table.status')}</th>
                <th>{t('products.table.actions')}</th>
              </tr>
            </thead>

            <tbody>
              {filteredSales.map((sale) => (
                <tr key={sale.id}>

                  <td>
                    <strong>
                      <bdi dir="ltr">#{formatNumber(sale.id)}</bdi>
                    </strong>
                  </td>

                  <td>
                    <strong>
                      {sale.customer?.name ||
                        t('sales.table.legacySale')}
                    </strong>
                  </td>

                  <td>
                    <div className="sale-products-summary">
                      {(sale.items || []).map((item) => (
                        <span key={item.id}>
                          {item.product?.name ||
                            t('stockMovements.fields.product')}{' '}
                          Ã—{' '}
                          <bdi dir="ltr">
                            {formatNumber(item.quantity)}
                          </bdi>
                        </span>
                      ))}
                    </div>
                  </td>

                  <td>
                    <strong>
                      <bdi dir="ltr">
                        {formatCurrency(
                          Number(sale.totalAmount || 0)
                        )}
                      </bdi>
                    </strong>
                  </td>

                  <td>
                    <bdi dir="ltr">
                      {formatDateValue(
                    sale.saleDate || sale.createdAt,
                    { fallback: 'â€”' }
                  )}
                    </bdi>
                  </td>

                  <td>
                    <span
                      className={`sale-status ${String(
                        sale.status || ''
                      ).toLowerCase()}`}
                    >
                      {getStatusLabel(sale.status)}
                    </span>
                  </td>

                  <td>
                    <div className="sale-actions">

                      {sale.status === 'PENDING' &&
                      (canComplete || canCancel) ? (
                        <>
                          {canComplete && (
                            <button
                              type="button"
                              className="complete-sale-btn"
                              onClick={() => handleCompleteSale(sale)}
                              disabled={processingSaleId === sale.id}
                            >
                              <CheckCircle
                                size={15}
                                aria-hidden="true"
                              />
                              {t('sales.actions.complete')}
                            </button>
                          )}

                          {canCancel && (
                            <button
                              type="button"
                              className="cancel-sale-btn"
                              onClick={() => handleCancelSale(sale)}
                              disabled={processingSaleId === sale.id}
                            >
                              <XCircle
                                size={15}
                                aria-hidden="true"
                              />
                              {t('common.actions.cancel')}
                            </button>
                          )}
                        </>
                      ) : (
                        <span className="sale-no-actions">â€”</span>
                      )}

                    </div>
                  </td>

                </tr>
              ))}

              {filteredSales.length === 0 && (
                <tr>
                  <td colSpan="7" className="empty-sales">
                    {sales.length === 0
                      ? t('sales.empty.noSales')
                      : t('sales.empty.noMatches')}
                  </td>
                </tr>
              )}
            </tbody>

          </table>
        )}

      </div>
    </div>
  )
}

export default Sales

