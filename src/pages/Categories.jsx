
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  getAllCategories,
  createCategory,
  updateCategory,
  deleteCategory as deleteCategoryApi,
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
  Layers,
  X,
  Pencil,
  Trash2,
} from 'lucide-react'

function Categories() {
  const { t } = useTranslation()
  const { formatDate, formatNumber } = useRegionalFormatters()
  const { user } = useAuth()
  const role = user?.role
  const canManage = canManageMasterData(role)
  const canDelete = canDeleteRecords(role)

  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)
  const [editingCategoryId, setEditingCategoryId] = useState(null)

  const [formData, setFormData] = useState({
    name: '',
    description: '',
  })

  const resolveMessage = (feedback) => {
    if (!feedback) return ''
    return feedback.key ? t(feedback.key) : feedback.message
  }

  useEffect(() => {
    let active = true

    getAllCategories()
      .then((data) => {
        if (active) setCategories(data)
      })
      .catch((err) => {
        console.error('Categories error:', err)
        if (active) setError({ key: 'categories.loadError' })
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const filteredCategories = categories.filter((category) =>
    `${category.name} ${category.description || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
    })
    setEditingCategoryId(null)
    setFormError(null)
  }

  const openAddForm = () => {
    if (!canManage) return
    resetForm()
    setSuccess('')
    setShowForm(true)
  }

  const openEditForm = (category) => {
    if (!canManage) return
    setFormData({
      name: category.name,
      description: category.description || '',
    })
    setEditingCategoryId(category.id)
    setFormError(null)
    setSuccess('')
    setShowForm(true)
  }

  const closeForm = () => {
    if (saving) return
    setShowForm(false)
    resetForm()
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!canManage) return
    setFormError(null)
    setSuccess('')

    if (!formData.name.trim()) {
      setFormError({ key: 'categories.form.nameRequired' })
      return
    }

    setSaving(true)

    const categoryData = {
      name: formData.name.trim(),
      description: formData.description.trim(),
    }

    try {
      if (editingCategoryId !== null) {
        const updatedCategory = await updateCategory(
          editingCategoryId,
          categoryData
        )

        setCategories((previous) =>
          previous.map((category) =>
            category.id === editingCategoryId
              ? updatedCategory
              : category
          )
        )

        setSuccess('categories.success.updated')
      } else {
        const newCategory = await createCategory(categoryData)

        setCategories((previous) => [...previous, newCategory])
        setSuccess('categories.success.created')
      }

      setShowForm(false)
      resetForm()
    } catch (err) {
      console.error('Save category error:', err)

      if (err.response?.status === 409) {
        setFormError({ key: 'categories.form.nameExists' })
      } else {
        const message =
          err.response?.data?.detail ||
          err.response?.data?.message

        setFormError(
          message
            ? { message }
            : { key: 'categories.form.saveError' }
        )
      }
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteCategory = async (category) => {
    if (!canDelete) return
    const confirmed = window.confirm(
      t('categories.deleteConfirm', { name: category.name })
    )

    if (!confirmed) return

    setError(null)
    setSuccess('')

    try {
      await deleteCategoryApi(category.id)

      setCategories((previous) =>
        previous.filter((item) => item.id !== category.id)
      )

      setSuccess('categories.success.deleted')
    } catch (err) {
      console.error('Delete category error:', err)

      const message =
        err.response?.data?.detail ||
        err.response?.data?.message

      setError(
        message
          ? { message }
          : { key: 'categories.deleteError' }
      )
    }
  }

  return (
    <div className="categories-page">
      <div className="categories-header">
        <div>
          <h1>{t('navigation.categories')}</h1>
          <p>{t('categories.subtitle')}</p>
        </div>

        {canManage && (
          <button
            className="add-product-btn"
            onClick={openAddForm}
          >
            <Plus size={18} aria-hidden="true" />
            {t('categories.addCategory')}
          </button>
        )}
      </div>

      {canManage && showForm && (
        <div className="modal-overlay">
          <div
            className="product-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-modal-title"
          >
            <div className="modal-header">
              <h2 id="category-modal-title">
                {editingCategoryId !== null
                  ? t('categories.form.editTitle')
                  : t('categories.form.addTitle')}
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
              <label htmlFor="category-name">
                {t('categories.table.name')} *
              </label>
              <input
                id="category-name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder={t('categories.form.namePlaceholder')}
                required
              />

              <label htmlFor="category-description">
                {t('categories.table.description')}
              </label>
              <textarea
                id="category-description"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                placeholder={t(
                  'categories.form.descriptionPlaceholder'
                )}
              />

              {formError && (
                <p className="form-error" role="alert">
                  {resolveMessage(formError)}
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
                  disabled={saving}
                >
                  {saving
                    ? t('categories.form.saving')
                    : editingCategoryId !== null
                      ? t('categories.form.saveChanges')
                      : t('categories.form.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <section className="categories-stats">
        <div className="categories-stat-card">
          <div>
            <span>{t('categories.stats.total')}</span>
            <h2>
              <bdi dir="ltr">{formatNumber(categories.length)}</bdi>
            </h2>
          </div>
          <Layers size={26} aria-hidden="true" />
        </div>
      </section>

      <div className="categories-table-panel">
        <div className="categories-toolbar">
          <div>
            <h2>{t('categories.all')}</h2>
            <p>{t('categories.toolbarSubtitle')}</p>
          </div>

          <div className="categories-search">
            <Search size={18} aria-hidden="true" />
            <input
              type="text"
              placeholder={t('categories.searchPlaceholder')}
              aria-label={t('categories.searchLabel')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {success && (
          <p className="category-success" role="status">
            {t(success)}
          </p>
        )}

        {error && (
          <p className="category-error" role="alert">
            {resolveMessage(error)}
          </p>
        )}

        {loading ? (
          <p role="status">{t('categories.loading')}</p>
        ) : (
          <table className="categories-table">
            <thead>
              <tr>
                <th>{t('categories.table.name')}</th>
                <th>{t('categories.table.description')}</th>
                <th>{t('categories.table.createdAt')}</th>
                <th>{t('categories.table.actions')}</th>
              </tr>
            </thead>

            <tbody>
              {filteredCategories.map((category) => (
                <tr key={category.id}>
                  <td>
                    <strong>{category.name}</strong>
                  </td>

                  <td>
                    {category.description || 'â€”'}
                  </td>

                  <td>
                    {formatDate(category.createdAt, {
                      fallback: 'â€”',
                    })}
                  </td>

                  <td>
                    <div className="product-actions">
                      {canManage && (
                        <button
                          type="button"
                          className="edit-product-btn"
                          onClick={() => openEditForm(category)}
                        >
                          <Pencil size={15} aria-hidden="true" />
                          {t('common.actions.edit')}
                        </button>
                      )}

                      {canDelete && (
                        <button
                          type="button"
                          className="delete-product-btn"
                          onClick={() => handleDeleteCategory(category)}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                          {t('common.actions.delete')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}

              {filteredCategories.length === 0 && (
                <tr>
                  <td colSpan="4" className="empty-categories">
                    {t('categories.empty')}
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

export default Categories

