
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import api from '../api/api'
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

function Customers() {
  const { t } = useTranslation()
  const {
    formatNumber,
    formatDate: formatDateValue,
  } = useRegionalFormatters()
  const { user } = useAuth()
  const role = user?.role
  const canManage = canManageMasterData(role)
  const canDelete = canDeleteRecords(role)

  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)
  const [editingCustomerId, setEditingCustomerId] = useState(null)

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
  })

  const resolveMessage = (feedback) => {
    if (!feedback) return ''
    return feedback.key ? t(feedback.key) : feedback.message
  }

  // Fetch customers
  useEffect(() => {
    let active = true

    api.get('/customers')
      .then((response) => {
        if (!active) return
        setCustomers(response.data)
        setError(null)
      })
      .catch((err) => {
        console.error('Customers error:', err)
        if (active) setError({ key: 'customers.loadError' })
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  // Search customers
  const filteredCustomers = customers.filter((customer) =>
    `${customer.name} ${customer.phone || ''} ${customer.email || ''} ${customer.address || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )

  // Reset form
  const resetForm = () => {
    setFormData({
      name: '',
      phone: '',
      email: '',
      address: '',
    })

    setEditingCustomerId(null)
    setFormError(null)
  }

  // Open Add Form
  const openAddForm = () => {
    if (!canManage) return
    resetForm()
    setSuccess('')
    setShowForm(true)
  }

  // Open Edit Form
  const openEditForm = (customer) => {
    if (!canManage) return
    setFormData({
      name: customer.name || '',
      phone: customer.phone || '',
      email: customer.email || '',
      address: customer.address || '',
    })

    setEditingCustomerId(customer.id)
    setFormError(null)
    setSuccess('')
    setShowForm(true)
  }

  // Close Form
  const closeForm = () => {
    if (saving) return

    setShowForm(false)
    resetForm()
  }

  // Handle Inputs
  const handleInputChange = (e) => {
    const { name, value } = e.target

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  // Create or Update Customer
  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!canManage) return

    setSaving(true)
    setFormError(null)
    setSuccess('')

    const customerData = {
      name: formData.name.trim(),
      phone: formData.phone.trim(),
      email: formData.email.trim(),
      address: formData.address.trim(),
    }

    try {
      if (editingCustomerId !== null) {
        const response = await api.put(
          `/customers/${editingCustomerId}`,
          customerData
        )

        setCustomers((previous) =>
          previous.map((customer) =>
            customer.id === editingCustomerId
              ? response.data
              : customer
          )
        )

        setSuccess('customers.success.updated')
      } else {
        const response = await api.post(
          '/customers',
          customerData
        )

        setCustomers((previous) => [
          ...previous,
          response.data,
        ])

        setSuccess('customers.success.created')
      }

      setShowForm(false)
      resetForm()
    } catch (err) {
      console.error('Save customer error:', err)

      const message =
        err.response?.data?.detail ||
        err.response?.data?.message

      setFormError(
        message
          ? { message }
          : { key: 'customers.form.saveError' }
      )
    } finally {
      setSaving(false)
    }
  }

  // Delete Customer
  const handleDeleteCustomer = async (customer) => {
    if (!canDelete) return
    const confirmed = window.confirm(
      t('customers.deleteConfirm', { name: customer.name })
    )

    if (!confirmed) return

    setError(null)
    setSuccess('')

    try {
      await api.delete(`/customers/${customer.id}`)

      setCustomers((previous) =>
        previous.filter((item) => item.id !== customer.id)
      )

      setSuccess('customers.success.deleted')
    } catch (err) {
      console.error('Delete customer error:', err)

      setError({ key: 'customers.deleteError' })
    }
  }

  return (
    <div className="customers-page">

      {/* Header */}
      <div className="customers-header">
        <div>
          <h1>{t('navigation.customers')}</h1>
          <p>{t('customers.subtitle')}</p>
        </div>

        {canManage && (
          <button
            className="add-product-btn"
            onClick={openAddForm}
          >
            <Plus size={18} aria-hidden="true" />
            {t('customers.addCustomer')}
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
            aria-labelledby="customer-modal-title"
          >

            <div className="modal-header">
              <h2 id="customer-modal-title">
                {editingCustomerId !== null
                  ? t('customers.form.editTitle')
                  : t('customers.form.addTitle')}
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

              <label htmlFor="customer-name">
                {t('customers.table.name')} *
              </label>

              <input
                id="customer-name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder={t('customers.form.namePlaceholder')}
                required
              />

              <label htmlFor="customer-phone">
                {t('customers.form.phoneLabel')}
              </label>

              <input
                id="customer-phone"
                type="tel"
                name="phone"
                dir="ltr"
                value={formData.phone}
                onChange={handleInputChange}
                placeholder={t('customers.form.phonePlaceholder')}
              />

              <label htmlFor="customer-email">
                {t('customers.form.emailLabel')}
              </label>

              <input
                id="customer-email"
                type="email"
                name="email"
                dir="ltr"
                value={formData.email}
                onChange={handleInputChange}
                placeholder={t('customers.form.emailPlaceholder')}
              />

              <label htmlFor="customer-address">
                {t('customers.table.address')}
              </label>

              <textarea
                id="customer-address"
                name="address"
                value={formData.address}
                onChange={handleInputChange}
                placeholder={t('customers.form.addressPlaceholder')}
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
                    ? t('customers.form.saving')
                    : editingCustomerId !== null
                      ? t('customers.form.saveChanges')
                      : t('customers.form.save')}
                </button>

              </div>
            </form>
          </div>
        </div>
      )}

      {/* Statistics */}
      <section className="customers-stats">

        <div className="customers-stat-card">
          <div>
            <span>{t('customers.stats.total')}</span>
            <h2>
              <bdi dir="ltr">{formatNumber(customers.length)}</bdi>
            </h2>
          </div>

          <Users size={26} aria-hidden="true" />
        </div>

      </section>

      {/* Customers Table */}
      <div className="customers-table-panel">

        <div className="customers-toolbar">
          <div>
            <h2>{t('customers.allCustomers')}</h2>
            <p>{t('customers.toolbarSubtitle')}</p>
          </div>

          <div className="customers-search">
            <Search size={18} aria-hidden="true" />

            <input
              type="text"
              placeholder={t('customers.search.placeholder')}
              aria-label={t('customers.search.label')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {success && (
          <p className="customer-success" role="status">
            {t(success)}
          </p>
        )}

        {error && (
          <p className="customer-error" role="alert">
            {resolveMessage(error)}
          </p>
        )}

        {loading ? (
          <p role="status">{t('customers.loading')}</p>
        ) : error && customers.length === 0 ? (
          <p>{t('customers.unableToDisplay')}</p>
        ) : (
          <table className="customers-table">

            <thead>
              <tr>
                <th>{t('customers.table.name')}</th>
                <th>{t('customers.table.phone')}</th>
                <th>{t('customers.table.email')}</th>
                <th>{t('customers.table.address')}</th>
                <th>{t('customers.table.createdAt')}</th>
                <th>{t('products.table.actions')}</th>
              </tr>
            </thead>

            <tbody>
              {filteredCustomers.map((customer) => (
                <tr key={customer.id}>

                  <td>
                    <strong>{customer.name}</strong>
                  </td>

                  <td>
                    <div className="customer-contact">
                      <Phone size={14} aria-hidden="true" />
                      <bdi dir="ltr">
                        {customer.phone || 'â€”'}
                      </bdi>
                    </div>
                  </td>

                  <td>
                    <div className="customer-contact">
                      <Mail size={14} aria-hidden="true" />
                      <bdi dir="ltr">
                        {customer.email || 'â€”'}
                      </bdi>
                    </div>
                  </td>

                  <td>{customer.address || 'â€”'}</td>

                  <td>
                    <bdi dir="ltr">
                      {formatDateValue(customer.createdAt, {
                      fallback: 'â€”',
                    })}
                    </bdi>
                  </td>

                  <td>
                    <div className="product-actions">

                      {canManage && (
                        <button
                          type="button"
                          className="edit-product-btn"
                          onClick={() => openEditForm(customer)}
                        >
                          <Pencil size={15} aria-hidden="true" />
                          {t('common.actions.edit')}
                        </button>
                      )}

                      {canDelete && (
                        <button
                          type="button"
                          className="delete-product-btn"
                          onClick={() => handleDeleteCustomer(customer)}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                          {t('common.actions.delete')}
                        </button>
                      )}

                    </div>
                  </td>

                </tr>
              ))}

              {filteredCustomers.length === 0 && (
                <tr>
                  <td colSpan="6" className="empty-customers">
                    {customers.length === 0
                      ? t('customers.empty.noCustomers')
                      : t('customers.empty.noMatches')}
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

export default Customers

