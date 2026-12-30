
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import api, {
  createProduct,
  getAllCategories,
} from '../api/api'
import {
  canDeleteRecords,
  canManageMasterData,
} from '../auth/permissions'
import { useAuth } from '../auth/useAuth'
import { useRegionalFormatters } from '../regional/RegionalPreferencesContext'

import {
  Search,
  Plus,
  Package,
  AlertTriangle,
  X,
  Pencil,
  Trash2,
} from 'lucide-react'

function Products() {
  const { t } = useTranslation()
  const { formatCurrency, formatNumber } = useRegionalFormatters()
  const { user } = useAuth()
  const role = user?.role
  const canManage = canManageMasterData(role)
  const canDelete = canDeleteRecords(role)

  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [categoryError, setCategoryError] = useState(false)
  const [formError, setFormError] = useState('')

  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')

  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editingProductId, setEditingProductId] = useState(null)

  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    description: '',
    price: '',
    costPrice: '',
    quantity: '',
    minimumStock: '',
    categoryId: '',
  })

  // Fetch products and categories
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await api.get('/products')
        setProducts(response.data)
      } catch (err) {
        console.error('Products error:', err)
        setError(true)
      } finally {
        setLoading(false)
      }
    }

    const fetchCategories = async () => {
      try {
        const data = await getAllCategories()
        setCategories(data)
      } catch (err) {
        console.error('Categories error:', err)
        setCategoryError(true)
      }
    }

    fetchProducts()
    fetchCategories()
  }, [])

  // Search and category filtering
  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      `${product.name} ${product.sku} ${product.category?.name || ''}`
        .toLowerCase()
        .includes(search.toLowerCase())

    const matchesCategory =
      categoryFilter === 'all' ||
      (categoryFilter === 'uncategorized'
        ? !product.category?.id
        : String(product.category?.id ?? '') === categoryFilter)

    return matchesSearch && matchesCategory
  })

  const lowStockCount = products.filter(
    (product) => product.quantity <= product.minimumStock
  ).length

  // Reset form
  const resetForm = () => {
    setFormData({
      name: '',
      sku: '',
      description: '',
      price: '',
      costPrice: '',
      quantity: '',
      minimumStock: '',
      categoryId: '',
    })

    setEditingProductId(null)
    setFormError('')
  }

  // Open Add Product
  const openAddForm = () => {
    if (!canManage) return
    resetForm()
    setShowForm(true)
  }

  // Open Edit Product
  const openEditForm = (product) => {
    if (!canManage) return
    setFormData({
      name: product.name,
      sku: product.sku,
      description: product.description || '',
      price: String(product.price ?? ''),
      costPrice: String(product.costPrice ?? ''),
      quantity: String(product.quantity ?? ''),
      minimumStock: String(product.minimumStock ?? ''),
      categoryId: product.category?.id
        ? String(product.category.id)
        : '',
    })

    setEditingProductId(product.id)
    setFormError('')
    setShowForm(true)
  }

  // Close form
  const closeForm = () => {
    if (saving) return

    setShowForm(false)
    resetForm()
  }

  // Handle form inputs
  const handleInputChange = (e) => {
    const { name, value } = e.target

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  // Create or Update Product
  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!canManage) return
    setSaving(true)
    setFormError('')

    const productData = {
      name: formData.name.trim(),
      sku: formData.sku.trim(),
      description: formData.description.trim(),
      price: Number(formData.price),
      costPrice: Number(formData.costPrice),
      quantity: Number(formData.quantity),
      minimumStock: Number(formData.minimumStock),
      category: formData.categoryId
        ? { id: Number(formData.categoryId) }
        : null,
    }

    try {
      if (editingProductId !== null) {
        const response = await api.put(
          `/products/${editingProductId}`,
          productData
        )

        setProducts((previous) =>
          previous.map((product) =>
            product.id === editingProductId
              ? response.data
              : product
          )
        )
      } else {
        const newProduct = await createProduct(productData)

        setProducts((previous) => [...previous, newProduct])
      }

      setShowForm(false)
      resetForm()
    } catch (err) {
      console.error('Save product error:', err)

      if (err.response?.status === 409) {
        setFormError(t('products.form.skuExists'))
      } else {
        setFormError(
          err.response?.data?.detail ||
          err.response?.data?.message ||
          t('products.form.saveError')
        )
      }
    } finally {
      setSaving(false)
    }
  }

  // Delete Product
  const handleDeleteProduct = async (product) => {
    if (!canDelete) return
    const confirmed = window.confirm(
      t('products.deleteConfirm', { name: product.name })
    )

    if (!confirmed) return

    try {
      await api.delete(`/products/${product.id}`)

      setProducts((previous) =>
        previous.filter((item) => item.id !== product.id)
      )
    } catch (err) {
      console.error('Delete product error:', err)

      window.alert(
        err.response?.data?.detail ||
        err.response?.data?.message ||
        t('products.deleteError')
      )
    }
  }

  return (
    <div className="products-page">

      {/* Page Header */}
      <div className="products-header">
        <div>
          <h1>{t('navigation.products')}</h1>
          <p>{t('products.subtitle')}</p>
        </div>

        {canManage && (
          <button
            className="add-product-btn"
            onClick={openAddForm}
          >
            <Plus size={18} aria-hidden="true" />
            {t('products.addProduct')}
          </button>
        )}
      </div>

      {/* Add / Edit Modal */}
      {canManage && showForm && (
        <div className="modal-overlay">
          <div
            className="product-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-modal-title"
          >

            <div className="modal-header">
              <h2 id="product-modal-title">
                {editingProductId !== null
                  ? t('products.form.editTitle')
                  : t('products.form.addTitle')}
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
              <label htmlFor="product-name">
                {t('products.table.productName')} *
              </label>

              <input
                id="product-name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder={t('products.form.namePlaceholder')}
                required
              />

              <label htmlFor="product-sku">
                {t('products.table.sku')} *
              </label>

              <input
                id="product-sku"
                name="sku"
                value={formData.sku}
                onChange={handleInputChange}
                placeholder={t('products.form.skuPlaceholder')}
                required
              />

              <label htmlFor="product-category">
                {t('products.table.category')} *
              </label>

              <select
                id="product-category"
                name="categoryId"
                value={formData.categoryId}
                onChange={handleInputChange}
                required
              >
                <option value="">
                  {t('products.form.categoryPlaceholder')}
                </option>

                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>

              {categoryError && (
                <p className="form-error" role="alert">
                  {t('products.form.categoriesError')}
                </p>
              )}

              <label htmlFor="product-description">
                {t('products.form.description')}
              </label>

              <textarea
                id="product-description"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                placeholder={t('products.form.descriptionPlaceholder')}
              />

              <div className="form-grid">
                <div>
                  <label htmlFor="product-price">
                    {t('products.form.sellingPrice')} *
                  </label>

                  <input
                    id="product-price"
                    type="number"
                    name="price"
                    value={formData.price}
                    onChange={handleInputChange}
                    min="0"
                    step="0.01"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="product-cost-price">
                    {t('products.form.costPrice')} *
                  </label>

                  <input
                    id="product-cost-price"
                    type="number"
                    name="costPrice"
                    value={formData.costPrice}
                    onChange={handleInputChange}
                    min="0"
                    step="0.01"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="product-quantity">
                    {t('products.table.quantity')} *
                  </label>

                  <input
                    id="product-quantity"
                    type="number"
                    name="quantity"
                    value={formData.quantity}
                    onChange={handleInputChange}
                    min="0"
                    step="1"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="product-minimum-stock">
                    {t('products.table.minimumStock')} *
                  </label>

                  <input
                    id="product-minimum-stock"
                    type="number"
                    name="minimumStock"
                    value={formData.minimumStock}
                    onChange={handleInputChange}
                    min="0"
                    step="1"
                    required
                  />
                </div>
              </div>

              {formError && (
                <p className="form-error" role="alert">
                  {formError}
                </p>
              )}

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
                  disabled={saving || categories.length === 0}
                >
                  {saving
                    ? t('products.form.saving')
                    : editingProductId !== null
                      ? t('products.form.saveChanges')
                      : t('products.form.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Statistics */}
      <section className="products-stats">

        <div className="products-stat-card">
          <div>
            <span>{t('dashboard.stats.totalProducts')}</span>
            <h2>
              <bdi dir="ltr">{formatNumber(products.length)}</bdi>
            </h2>
          </div>
          <Package size={25} aria-hidden="true" />
        </div>

        <div className="products-stat-card">
          <div>
            <span>{t('products.stats.lowStock')}</span>
            <h2>
              <bdi dir="ltr">{formatNumber(lowStockCount)}</bdi>
            </h2>
          </div>
          <AlertTriangle size={25} aria-hidden="true" />
        </div>

      </section>

      {/* Products Table */}
      <div className="products-table-panel">

        <div className="products-toolbar">
          <div>
            <h2>{t('products.allProducts')}</h2>
            <p>{t('products.toolbarSubtitle')}</p>
          </div>

          {/* Category Filter and Search */}
          <div className="products-filters">

            <div className="products-category-filter">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label={t('products.filters.categoryLabel')}
              >
                <option value="all">
                  {t('products.filters.allCategories')}
                </option>

                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}

                <option value="uncategorized">
                  {t('products.uncategorized')}
                </option>
              </select>
            </div>

            <div className="products-search">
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
        </div>

        {loading ? (
          <p role="status">{t('products.loading')}</p>
        ) : error ? (
          <p role="alert">{t('products.loadError')}</p>
        ) : (
          <table className="products-table">

            <thead>
              <tr>
                <th>{t('products.table.productName')}</th>
                <th>{t('products.table.sku')}</th>
                <th>{t('products.table.category')}</th>
                <th>{t('products.table.price')}</th>
                <th>{t('products.table.quantity')}</th>
                <th>{t('products.table.minimumStock')}</th>
                <th>{t('products.table.status')}</th>
                <th>{t('products.table.actions')}</th>
              </tr>
            </thead>

            <tbody>
              {filteredProducts.map((product) => {
                const isLowStock =
                  product.quantity <= product.minimumStock

                return (
                  <tr key={product.id}>

                    <td>
                      <strong>{product.name}</strong>
                    </td>

                    <td>
                      <bdi dir="ltr">{product.sku}</bdi>
                    </td>

                    <td>
                      <span className="category-name-badge">
                        {product.category?.name || t('products.uncategorized')}
                      </span>
                    </td>

                    <td>
                      <bdi dir="ltr">{formatCurrency(product.price)}</bdi>
                    </td>

                    <td>
                      <bdi dir="ltr">{formatNumber(product.quantity)}</bdi>
                    </td>

                    <td>
                      <bdi dir="ltr">{formatNumber(product.minimumStock)}</bdi>
                    </td>

                    <td>
                      <span
                        className={`stock-status ${
                          isLowStock ? 'low' : 'normal'
                        }`}
                      >
                        {isLowStock
                          ? t('navigation.lowStock')
                          : t('products.status.inStock')}
                      </span>
                    </td>

                    <td>
                      <div className="product-actions">

                        {canManage && (
                          <button
                            type="button"
                            className="edit-product-btn"
                            onClick={() => openEditForm(product)}
                          >
                            <Pencil size={15} aria-hidden="true" />
                            {t('common.actions.edit')}
                          </button>
                        )}

                        {canDelete && (
                          <button
                            type="button"
                            className="delete-product-btn"
                            onClick={() => handleDeleteProduct(product)}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                            {t('common.actions.delete')}
                          </button>
                        )}

                      </div>
                    </td>

                  </tr>
                )
              })}

              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan="8" className="empty-products">
                    {t('products.empty')}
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

export default Products
