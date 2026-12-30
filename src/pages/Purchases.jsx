
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  getAllPurchases,
  getAllSuppliers,
  getAllProducts,
  createPurchase,
  receivePurchase,
  cancelPurchase,
} from '../api/api'
import {
  canCancelPurchases,
  canCreatePurchases,
  canReceivePurchases,
} from '../auth/permissions'
import { useAuth } from '../auth/useAuth'
import { useRegionalFormatters } from '../regional/RegionalPreferencesContext'

import {
  Search,
  Plus,
  ShoppingCart,
  X,
  Trash2,
  Package,
  CheckCircle,
  XCircle,
} from 'lucide-react'

function Purchases() {
  const { t } = useTranslation()
  const {
    formatNumber,
    formatCurrency,
    formatDate: formatDateValue,
  } = useRegionalFormatters()
  const { user } = useAuth()
  const role = user?.role
  const canCreate = canCreatePurchases(role)
  const canReceive = canReceivePurchases(role)
  const canCancel = canCancelPurchases(role)

  const [purchases, setPurchases] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [products, setProducts] = useState([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)
  const [search, setSearch] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)

  const [supplierId, setSupplierId] = useState('')

  const [items, setItems] = useState([
    {
      rowId: 1,
      productId: '',
      quantity: '1',
      unitCost: '',
    },
  ])

  const [nextItemId, setNextItemId] = useState(2)
  const [processingPurchaseId, setProcessingPurchaseId] = useState(null)

  const resolveMessage = (feedback) => {
    if (!feedback) return ''
    return feedback.key
      ? t(feedback.key, feedback.values)
      : feedback.message
  }

  const getStatusLabel = (status) => {
    const normalizedStatus = String(status || '').toLowerCase()

    if (normalizedStatus === 'pending') {
      return t('purchases.status.pending')
    }

    if (normalizedStatus === 'received') {
      return t('purchases.status.received')
    }

    if (normalizedStatus === 'cancelled') {
      return t('purchases.status.cancelled')
    }

    return t('purchases.status.unknown')
  }

  // Fetch purchases, suppliers and products
  const fetchPageData = async (showLoading = false) => {
    if (showLoading) {
      setLoading(true)
    }

    try {
      const [purchasesData, suppliersData, productsData] =
        await Promise.all([
          getAllPurchases(),
          getAllSuppliers(),
          getAllProducts(),
        ])

      setPurchases(purchasesData)
      setSuppliers(suppliersData)
      setProducts(productsData)
      setError(null)
    } catch (err) {
      console.error('Purchases page error:', err)
      setError({ key: 'purchases.loadError' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true

    const loadInitialData = async () => {
      try {
        const [purchasesData, suppliersData, productsData] =
          await Promise.all([
            getAllPurchases(),
            getAllSuppliers(),
            getAllProducts(),
          ])

        if (!active) return

        setPurchases(purchasesData)
        setSuppliers(suppliersData)
        setProducts(productsData)
        setError(null)
      } catch (err) {
        console.error('Purchases page error:', err)
        if (active) setError({ key: 'purchases.loadError' })
      } finally {
        if (active) setLoading(false)
      }
    }

    loadInitialData()

    return () => {
      active = false
    }
  }, [])

  // Search purchases
  const filteredPurchases = purchases.filter((purchase) =>
    `${purchase.id} ${purchase.supplier?.name || ''} ${purchase.status || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )

  // Calculate line total
  const getLineTotal = (item) => {
    return Number(item.quantity || 0) * Number(item.unitCost || 0)
  }

  // Calculate purchase total
  const totalAmount = items.reduce(
    (total, item) => total + getLineTotal(item),
    0
  )

  // Reset form
  const resetForm = () => {
    setSupplierId('')

    setItems([
      {
        rowId: 1,
        productId: '',
        quantity: '1',
        unitCost: '',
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
        unitCost: '',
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

  // Handle product selection and item inputs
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
            unitCost: selectedProduct
              ? String(selectedProduct.costPrice ?? '')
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

  // Create purchase
  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!canCreate) return

    setFormError(null)
    setSuccess(null)

    if (!supplierId) {
      setFormError({ key: 'purchases.form.supplierRequired' })
      return
    }

    const invalidItem = items.some(
      (item) =>
        !item.productId ||
        !Number.isInteger(Number(item.quantity)) ||
        Number(item.quantity) <= 0 ||
        !Number.isFinite(Number(item.unitCost)) ||
        Number(item.unitCost) <= 0
    )

    if (invalidItem) {
      setFormError({ key: 'purchases.form.itemsInvalid' })
      return
    }

    setSaving(true)

    const purchaseData = {
      supplierId: Number(supplierId),
      items: items.map((item) => ({
        productId: Number(item.productId),
        quantity: Number(item.quantity),
        unitCost: Number(item.unitCost),
      })),
    }

    try {
      await createPurchase(purchaseData)

      setShowForm(false)
      resetForm()

      await fetchPageData()

      setSuccess({ key: 'purchases.success.created' })
    } catch (err) {
      console.error('Create purchase error:', err)

      const message =
        err.response?.data?.detail ||
        err.response?.data?.message

      setFormError(
        message
          ? { message }
          : { key: 'purchases.errors.create' }
      )
    } finally {
      setSaving(false)
    }
  }

  // Receive purchase
  const handleReceivePurchase = async (purchase) => {
    if (!canReceive) return
    const confirmed = window.confirm(
      t('purchases.confirm.receive', { id: purchase.id })
    )

    if (!confirmed) return

    setProcessingPurchaseId(purchase.id)
    setError(null)
    setSuccess(null)

    try {
      await receivePurchase(purchase.id)

      await fetchPageData()

      setSuccess({
        key: 'purchases.success.received',
        values: { id: purchase.id },
      })
    } catch (err) {
      console.error('Receive purchase error:', err)

      const message =
        err.response?.data?.detail ||
        err.response?.data?.message

      setError(
        message
          ? { message }
          : { key: 'purchases.errors.receive' }
      )
    } finally {
      setProcessingPurchaseId(null)
    }
  }

  // Cancel purchase
  const handleCancelPurchase = async (purchase) => {
    if (!canCancel) return
    const confirmed = window.confirm(
      t('purchases.confirm.cancel', { id: purchase.id })
    )

    if (!confirmed) return

    setProcessingPurchaseId(purchase.id)
    setError(null)
    setSuccess(null)

    try {
      await cancelPurchase(purchase.id)

      await fetchPageData()

      setSuccess({
        key: 'purchases.success.cancelled',
        values: { id: purchase.id },
      })
    } catch (err) {
      console.error('Cancel purchase error:', err)

      const message =
        err.response?.data?.detail ||
        err.response?.data?.message

      setError(
        message
          ? { message }
          : { key: 'purchases.errors.cancel' }
      )
    } finally {
      setProcessingPurchaseId(null)
    }
  }

  return (
    <div className="purchases-page">

      {/* Page Header */}
      <div className="purchases-header">
        <div>
          <h1>{t('navigation.purchases')}</h1>
          <p>{t('purchases.subtitle')}</p>
        </div>

        {canCreate && (
          <button
            className="add-product-btn"
            onClick={openAddForm}
          >
            <Plus size={18} aria-hidden="true" />
            {t('purchases.newPurchase')}
          </button>
        )}
      </div>

      {/* Create Purchase Modal */}
      {canCreate && showForm && (
        <div className="modal-overlay">
          <div
            className="product-modal purchase-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="purchase-modal-title"
          >

            <div className="modal-header">
              <h2 id="purchase-modal-title">
                {t('purchases.form.title')}
              </h2>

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

              <label htmlFor="purchase-supplier">
                {t('purchases.fields.supplier')} *
              </label>

              <select
                id="purchase-supplier"
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                required
              >
                <option value="">
                  {t('purchases.form.supplierPlaceholder')}
                </option>

                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </select>

              {suppliers.length === 0 && (
                <p className="form-error" role="status">
                  {t('purchases.form.noSuppliers')}
                </p>
              )}

              <div className="purchase-items-header">
                <div>
                  <h3>{t('purchases.form.itemsTitle')}</h3>
                  <p>{t('purchases.form.itemsSubtitle')}</p>
                </div>

                <button
                  type="button"
                  className="add-purchase-item-btn"
                  onClick={addItemRow}
                  disabled={products.length === 0 || saving}
                >
                  <Plus size={16} aria-hidden="true" />
                  {t('purchases.form.addItem')}
                </button>
              </div>

              {items.map((item, index) => (
                <div
                  className="purchase-item-row"
                  key={item.rowId}
                >
                  <div className="purchase-item-title">
                    <strong>
                      {t('purchases.form.itemLabel', {
                        number: index + 1,
                      })}
                    </strong>

                    {items.length > 1 && (
                      <button
                        type="button"
                        className="remove-purchase-item-btn"
                        onClick={() => removeItemRow(item.rowId)}
                        disabled={saving}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                        {t('purchases.form.removeItem')}
                      </button>
                    )}
                  </div>

                  <div className="purchase-item-fields">

                    <div>
                      <label
                        htmlFor={`purchase-item-${item.rowId}-product`}
                      >
                        {t('stockMovements.fields.product')} *
                      </label>

                      <select
                        id={`purchase-item-${item.rowId}-product`}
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
                          {t('purchases.form.productPlaceholder')}
                        </option>

                        {products.map((product) => (
                          <option
                            key={product.id}
                            value={product.id}
                          >
                            {product.name} ({product.sku})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`purchase-item-${item.rowId}-quantity`}
                      >
                        {t('stockMovements.fields.quantity')} *
                      </label>

                      <input
                        id={`purchase-item-${item.rowId}-quantity`}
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
                        htmlFor={`purchase-item-${item.rowId}-unit-cost`}
                      >
                        {t('purchases.fields.unitCost')} *
                      </label>

                      <input
                        id={`purchase-item-${item.rowId}-unit-cost`}
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={item.unitCost}
                        onChange={(e) =>
                          handleItemChange(
                            item.rowId,
                            'unitCost',
                            e.target.value
                          )
                        }
                        placeholder="0.00"
                        required
                      />
                    </div>

                    <div className="purchase-line-total">
                      <span>{t('purchases.fields.lineTotal')}</span>
                      <strong>
                        <bdi dir="ltr">
                          {formatCurrency(getLineTotal(item))}
                        </bdi>
                      </strong>
                    </div>

                  </div>
                </div>
              ))}

              {formError && (
                <p className="form-error" role="alert">
                  {resolveMessage(formError)}
                </p>
              )}

              <div className="purchase-grand-total">
                <span>
                  {t('purchases.fields.totalPurchaseAmount')}
                </span>
                <strong>
                  <bdi dir="ltr">
                    {formatCurrency(totalAmount)}
                  </bdi>
                </strong>
              </div>

              <p className="purchase-note">
                {t('purchases.form.note')}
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
                    suppliers.length === 0 ||
                    products.length === 0
                  }
                >
                  {saving
                    ? t('purchases.form.saving')
                    : t('purchases.form.submit')}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Purchase Statistics */}
      <section className="purchases-stats">

        <div className="purchases-stat-card">
          <div>
            <span>{t('purchases.stats.total')}</span>
            <h2>
              <bdi dir="ltr">
                {formatNumber(purchases.length)}
              </bdi>
            </h2>
          </div>
          <ShoppingCart size={26} aria-hidden="true" />
        </div>

        <div className="purchases-stat-card">
          <div>
            <span>{t('purchases.stats.pending')}</span>
            <h2>
              <bdi dir="ltr">
                {formatNumber(
                  purchases.filter(
                    (purchase) => purchase.status === 'PENDING'
                  ).length
                )}
              </bdi>
            </h2>
          </div>
          <Package size={26} aria-hidden="true" />
        </div>

        <div className="purchases-stat-card">
          <div>
            <span>{t('purchases.stats.received')}</span>
            <h2>
              <bdi dir="ltr">
                {formatNumber(
                  purchases.filter(
                    (purchase) => purchase.status === 'RECEIVED'
                  ).length
                )}
              </bdi>
            </h2>
          </div>
          <CheckCircle size={26} aria-hidden="true" />
        </div>

      </section>

      {/* Purchases Table */}
      <div className="purchases-table-panel">

        <div className="purchases-toolbar">
          <div>
            <h2>{t('purchases.list.title')}</h2>
            <p>{t('purchases.list.subtitle')}</p>
          </div>

          <div className="purchases-search">
            <Search size={18} aria-hidden="true" />

            <input
              type="text"
              placeholder={t('purchases.search.placeholder')}
              aria-label={t('purchases.search.label')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {success && (
          <p className="purchase-success" role="status">
            {resolveMessage(success)}
          </p>
        )}

        {error && (
          <p className="purchase-error" role="alert">
            {resolveMessage(error)}
          </p>
        )}

        {loading ? (
          <p role="status">{t('purchases.loading')}</p>
        ) : (
          <table className="purchases-table">

            <thead>
              <tr>
                <th>{t('purchases.table.purchaseId')}</th>
                <th>{t('purchases.table.supplier')}</th>
                <th>{t('purchases.table.products')}</th>
                <th>{t('purchases.table.totalAmount')}</th>
                <th>{t('purchases.table.purchaseDate')}</th>
                <th>{t('products.table.status')}</th>
                <th>{t('products.table.actions')}</th>
              </tr>
            </thead>

            <tbody>
              {filteredPurchases.map((purchase) => (
                <tr key={purchase.id}>

                  <td>
                    <strong>
                      <bdi dir="ltr">#{formatNumber(purchase.id)}</bdi>
                    </strong>
                  </td>

                  <td>
                    <strong>
                      {purchase.supplier?.name ||
                        t('purchases.table.unknownSupplier')}
                    </strong>
                  </td>

                  <td>
                    <div className="purchase-products-summary">
                      {(purchase.items || []).map((item) => (
                        <span key={item.id}>
                          {item.product?.name ||
                            t('stockMovements.fields.product')}{' '}
                          ×{' '}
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
                          Number(purchase.totalAmount || 0)
                        )}
                      </bdi>
                    </strong>
                  </td>

                  <td>
                    <bdi dir="ltr">
                      {formatDateValue(
                        purchase.purchaseDate || purchase.createdAt,
                        { fallback: '—' }
                      )}
                    </bdi>
                  </td>

                  <td>
                    <span
                      className={`purchase-status ${String(
                        purchase.status || ''
                      ).toLowerCase()}`}
                    >
                      {getStatusLabel(purchase.status)}
                    </span>
                  </td>

                  <td>
                    <div className="purchase-actions">

                      {purchase.status === 'PENDING' &&
                      (canReceive || canCancel) ? (
                        <>
                          {canReceive && (
                            <button
                              type="button"
                              className="receive-purchase-btn"
                              onClick={() =>
                                handleReceivePurchase(purchase)
                              }
                              disabled={
                                processingPurchaseId === purchase.id
                              }
                            >
                              <CheckCircle
                                size={15}
                                aria-hidden="true"
                              />
                              {t('purchases.actions.receive')}
                            </button>
                          )}

                          {canCancel && (
                            <button
                              type="button"
                              className="cancel-purchase-btn"
                              onClick={() =>
                                handleCancelPurchase(purchase)
                              }
                              disabled={
                                processingPurchaseId === purchase.id
                              }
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
                        <span className="purchase-no-actions">—</span>
                      )}

                    </div>
                  </td>

                </tr>
              ))}

              {filteredPurchases.length === 0 && (
                <tr>
                  <td colSpan="7" className="empty-purchases">
                    {purchases.length === 0
                      ? t('purchases.empty.noPurchases')
                      : t('purchases.empty.noMatches')}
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

export default Purchases
