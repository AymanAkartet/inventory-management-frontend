
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  getAllSuppliers,
  createSupplier,
  updateSupplier,
  deleteSupplier,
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
  Users,
  X,
  Pencil,
  Trash2,
  Phone,
  Mail,
} from 'lucide-react'

function Suppliers() {
  const { t } = useTranslation()
  const { formatDate, formatNumber } = useRegionalFormatters()
  const { user } = useAuth()

  const role = user?.role
  const canManage = canManageMasterData(role)
  const canDelete = canDeleteRecords(role)

  const [suppliers, setSuppliers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [editingSupplierId, setEditingSupplierId] = useState(null)

  const [formData, setFormData] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
  })

  // Load suppliers when the component mounts.
  useEffect(() => {
    let active = true

    const loadSuppliers = async () => {
      try {
        const data = await getAllSuppliers()

        if (!active) return

        setSuppliers(Array.isArray(data) ? data : [])
        setError('')
      } catch (err) {
        if (!active) return

        console.error('Suppliers loading error:', err)
        setError(
          err.response?.data?.detail ||
          err.response?.data?.message ||
          t('suppliers.loadError')
        )
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadSuppliers()

    return () => {
      active = false
    }
  }, [])

  // Filter suppliers using the search input.
  const filteredSuppliers = suppliers.filter((supplier) => {
    const searchText = [
      supplier.name,
      supplier.contactPerson,
      supplier.email,
      supplier.phone,
      supplier.address,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()

    return searchText.includes(search.trim().toLowerCase())
  })

  // Reset the supplier form.
  const resetForm = () => {
    setFormData({
      name: '',
      contactPerson: '',
      phone: '',
      email: '',
      address: '',
    })

    setEditingSupplierId(null)
    setFormError('')
  }

  // Open the form for creating a supplier.
  const openAddForm = () => {
    if (!canManage) return

    resetForm()
    setSuccess('')
    setError('')
    setShowForm(true)
  }

  // Open the form for editing a supplier.
  const openEditForm = (supplier) => {
    if (!canManage) return

    setFormData({
      name: supplier.name || '',
      contactPerson: supplier.contactPerson || '',
      phone: supplier.phone || '',
      email: supplier.email || '',
      address: supplier.address || '',
    })

    setEditingSupplierId(supplier.id)
    setFormError('')
    setSuccess('')
    setError('')
    setShowForm(true)
  }

  // Close the form.
  const closeForm = () => {
    if (saving) return

    setShowForm(false)
    resetForm()
  }

  // Handle form input changes.
  const handleInputChange = (e) => {
    const { name, value } = e.target

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  // Create or update a supplier.
  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!canManage || saving) return

    const supplierData = {
      name: formData.name.trim(),
      contactPerson: formData.contactPerson.trim(),
      phone: formData.phone.trim(),
      email: formData.email.trim(),
      address: formData.address.trim(),
    }

    if (!supplierData.name) {
      setFormError(t('suppliers.form.nameRequired'))
      return
    }

    setSaving(true)
    setFormError('')
    setError('')
    setSuccess('')

    try {
      if (editingSupplierId !== null) {
        const updatedSupplier = await updateSupplier(
          editingSupplierId,
          supplierData
        )

        setSuppliers((previous) =>
          previous.map((supplier) =>
            supplier.id === editingSupplierId
              ? updatedSupplier
              : supplier
          )
        )

        setSuccess(t('suppliers.success.updated'))
      } else {
        const newSupplier = await createSupplier(supplierData)

        setSuppliers((previous) => [...previous, newSupplier])
        setSuccess(t('suppliers.success.created'))
      }

      setShowForm(false)
      resetForm()
    } catch (err) {
      console.error('Save supplier error:', err)

      if (err.response?.status === 400) {
        setFormError(
          t('suppliers.form.invalid')
        )
      } else {
        setFormError(
          err.response?.data?.detail ||
          err.response?.data?.message ||
          t('suppliers.form.saveError')
        )
      }
    } finally {
      setSaving(false)
    }
  }

  // Delete a supplier after confirmation.
  const handleDeleteSupplier = async (supplier) => {
    if (!canDelete) return

    const confirmed = window.confirm(
      t('suppliers.deleteConfirm', { name: supplier.name })
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    try {
      await deleteSupplier(supplier.id)

      setSuppliers((previous) =>
        previous.filter((item) => item.id !== supplier.id)
      )

      setSuccess(t('suppliers.success.deleted'))
    } catch (err) {
      console.error('Delete supplier error:', err)

      setError(
        err.response?.data?.detail ||
        err.response?.data?.message ||
        t('suppliers.deleteError')
      )
    }
  }

  return (
    <div className="suppliers-page">
      {/* Page Header */}
      <div className="suppliers-header">
        <div>
          <h1>{t('navigation.suppliers')}</h1>
          <p>{t('suppliers.subtitle')}</p>
        </div>

        {canManage && (
          <button
            type="button"
            className="add-product-btn"
            onClick={openAddForm}
          >
            <Plus size={18} />
            {t('suppliers.addSupplier')}
          </button>
        )}
      </div>

      {/* Add / Edit Modal */}
      {canManage && showForm && (
        <div className="modal-overlay">
          <div className="product-modal">
            <div className="modal-header">
              <h2>
                {editingSupplierId !== null
                  ? t('suppliers.form.editTitle')
                  : t('suppliers.form.addTitle')}
              </h2>

              <button
                type="button"
                className="close-modal-btn"
                onClick={closeForm}
                disabled={saving}
                aria-label={t('common.actions.close')}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <label htmlFor="supplier-name">{t('suppliers.table.companyName')} *</label>
              <input
                id="supplier-name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder={t('suppliers.form.namePlaceholder')}
                required
                maxLength={150}
              />

              <label htmlFor="supplier-contact">{t('suppliers.table.contactPerson')}</label>
              <input
                id="supplier-contact"
                name="contactPerson"
                value={formData.contactPerson}
                onChange={handleInputChange}
                placeholder={t('suppliers.form.contactPlaceholder')}
                maxLength={150}
              />

              <label htmlFor="supplier-phone">{t('suppliers.table.phone')}</label>
              <input
                id="supplier-phone"
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleInputChange}
                placeholder={t('suppliers.form.phonePlaceholder')}
                maxLength={30}
              />

              <label htmlFor="supplier-email">{t('suppliers.table.email')}</label>
              <input
                id="supplier-email"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder={t('suppliers.form.emailPlaceholder')}
                maxLength={254}
              />

              <label htmlFor="supplier-address">{t('suppliers.table.address')}</label>
              <textarea
                id="supplier-address"
                name="address"
                value={formData.address}
                onChange={handleInputChange}
                placeholder={t('suppliers.form.addressPlaceholder')}
                maxLength={500}
              />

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
                  disabled={saving}
                >
                  {saving
                    ? t('suppliers.form.saving')
                    : editingSupplierId !== null
                      ? t('suppliers.form.saveChanges')
                      : t('suppliers.form.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supplier Statistics */}
      <section className="suppliers-stats">
        <div className="suppliers-stat-card">
          <div>
            <span>{t('suppliers.stats.total')}</span>
            <h2>{formatNumber(suppliers.length)}</h2>
          </div>
          <Users size={26} />
        </div>
      </section>

      {/* Suppliers Table */}
      <div className="suppliers-table-panel">
        <div className="suppliers-toolbar">
          <div>
            <h2>{t('suppliers.all')}</h2>
            <p>{t('suppliers.toolbarSubtitle')}</p>
          </div>

          <div className="suppliers-search">
            <Search size={18} />

            <input
              type="text"
              placeholder={t('suppliers.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={t('suppliers.searchLabel')}
            />
          </div>
        </div>

        {success && (
          <p className="supplier-success" role="status">
            {success}
          </p>
        )}

        {error && (
          <p className="supplier-error" role="alert">
            {error}
          </p>
        )}

        {loading ? (
          <p>{t('suppliers.loading')}</p>
        ) : error && suppliers.length === 0 ? (
          <p>{t('suppliers.displayError')}</p>
        ) : (
          <table className="suppliers-table">
            <thead>
              <tr>
                <th>{t('suppliers.table.companyName')}</th>
                <th>{t('suppliers.table.contactPerson')}</th>
                <th>{t('suppliers.table.phone')}</th>
                <th>{t('suppliers.table.email')}</th>
                <th>{t('suppliers.table.address')}</th>
                <th>{t('suppliers.table.createdAt')}</th>
                <th>{t('suppliers.table.actions')}</th>
              </tr>
            </thead>

            <tbody>
              {filteredSuppliers.map((supplier) => (
                <tr key={supplier.id}>
                  <td>
                    <strong>{supplier.name}</strong>
                  </td>

                  <td>{supplier.contactPerson || '—'}</td>

                  <td>
                    <div className="supplier-contact">
                      <Phone size={14} />
                      {supplier.phone || '—'}
                    </div>
                  </td>

                  <td>
                    <div className="supplier-contact">
                      <Mail size={14} />
                      {supplier.email || '—'}
                    </div>
                  </td>

                  <td>{supplier.address || '—'}</td>

                  <td>
                    {formatDate(supplier.createdAt, {
                      fallback: '—',
                    })}
                  </td>

                  <td>
                    <div className="product-actions">
                      {canManage && (
                        <button
                          type="button"
                          className="edit-product-btn"
                          onClick={() => openEditForm(supplier)}
                        >
                          <Pencil size={15} />
                          {t('common.actions.edit')}
                        </button>
                      )}

                      {canDelete && (
                        <button
                          type="button"
                          className="delete-product-btn"
                          onClick={() => handleDeleteSupplier(supplier)}
                        >
                          <Trash2 size={15} />
                          {t('common.actions.delete')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}

              {filteredSuppliers.length === 0 && (
                <tr>
                  <td colSpan="7" className="empty-suppliers">
                    {suppliers.length === 0
                      ? t('suppliers.empty.noSuppliers')
                      : t('suppliers.empty.noMatches')}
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

export default Suppliers
