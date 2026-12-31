import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CheckCircle2,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users as UsersIcon,
  UserX,
  X,
  XCircle,
} from 'lucide-react'
import {
  createUser,
  deleteUser,
  getAllUsers,
  updateUser,
} from '../api/api'
import { ROLES, canManageUsers } from '../auth/permissions'
import { useAuth } from '../auth/useAuth'
import { useRegionalFormatters } from '../regional/RegionalPreferencesContext'

const ROLE_OPTIONS = [
  { value: ROLES.ADMIN, key: 'roles.ADMIN' },
  { value: ROLES.MANAGER, key: 'roles.MANAGER' },
  { value: ROLES.STOCK_KEEPER, key: 'roles.STOCK_KEEPER' },
  { value: ROLES.VIEWER, key: 'roles.VIEWER' },
]


const VALID_ROLES = new Set(ROLE_OPTIONS.map((option) => option.value))

const EMPTY_FORM = {
  username: '',
  email: '',
  fullName: '',
  password: '',
  role: ROLES.VIEWER,
  enabled: true,
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function sanitizeUser(user) {
  if (!user || typeof user !== 'object' || user.id == null) {
    return null
  }

  return {
    id: user.id,
    username: typeof user.username === 'string' ? user.username : '',
    email: typeof user.email === 'string' ? user.email : '',
    fullName: typeof user.fullName === 'string' ? user.fullName : '',
    role: typeof user.role === 'string' ? user.role : '',
    enabled: user.enabled === true,
    createdAt: typeof user.createdAt === 'string' ? user.createdAt : '',
  }
}

function sanitizeUsers(data) {
  if (!Array.isArray(data)) {
    return []
  }

  return data.map(sanitizeUser).filter(Boolean)
}

function getApiErrorMessage(error, fallback) {
  const data = error?.response?.data

  if (data && typeof data === 'object') {
    if (data.errors && typeof data.errors === 'object') {
      const firstError = Object.values(data.errors).find(
        (message) =>
          typeof message === 'string' && message.trim().length > 0
      )

      if (firstError) {
        return firstError
      }
    }

    if (typeof data.message === 'string' && data.message.trim().length > 0) {
      return data.message
    }
  }

  return fallback
}

function validateForm(formData, isEdit, t) {
  const username = formData.username.trim()
  const email = formData.email.trim()
  const fullName = formData.fullName.trim()

  if (!isEdit && !username) {
    return t('users.usernameRequired')
  }

  if (!email) {
    return t('users.emailRequired')
  }

  if (!EMAIL_PATTERN.test(email)) {
    return t('users.emailInvalid')
  }

  if (!fullName) {
    return t('users.fullNameRequired')
  }

  if (!VALID_ROLES.has(formData.role)) {
    return t('users.roleInvalid')
  }

  if (!isEdit) {
    if (!formData.password) {
      return t('users.passwordRequired')
    }

    const passwordBytes = new TextEncoder().encode(formData.password).length

    if (passwordBytes < 8 || passwordBytes > 72) {
      return t('users.passwordInvalid')
    }
  }

  return ''
}

function getRoleLabel(role, t) {
  const option = ROLE_OPTIONS.find((item) => item.value === role)
  return option ? t(`users.${option.key}`) : (role || t('users.unknown'))
}

function Users() {
  const { t } = useTranslation()
  const { formatDate, formatNumber } = useRegionalFormatters()
  const { user: currentUser } = useAuth()
  const canManage = canManageUsers(currentUser?.role)

  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [formData, setFormData] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [userToDelete, setUserToDelete] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true

    getAllUsers()
      .then((data) => {
        if (!active) {
          return
        }

        setUsers(sanitizeUsers(data))
        setListError('')
      })
      .catch((error) => {
        if (!active) {
          return
        }

        setListError(
          getApiErrorMessage(
            error,
            t('users.failedLoad')
          )
        )
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  const refreshUsers = async () => {
    const data = await getAllUsers()
    const nextUsers = sanitizeUsers(data)
    setUsers(nextUsers)
    setListError('')
    return nextUsers
  }

  const handleRetryLoad = async () => {
    if (loading) {
      return
    }

    setLoading(true)
    setListError('')

    try {
      await refreshUsers()
    } catch (error) {
      setListError(
        getApiErrorMessage(error, t('users.failedLoad'))
      )
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
    setFormData(EMPTY_FORM)
    setEditingUser(null)
    setFormError('')
  }

  const openCreateForm = () => {
    if (!canManage || saving) {
      return
    }

    resetForm()
    setSuccess('')
    setShowForm(true)
  }

  const openEditForm = (user) => {
    if (!canManage || saving) {
      return
    }

    setEditingUser(user)
    setFormData({
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      password: '',
      role: user.role,
      enabled: user.enabled,
    })
    setFormError('')
    setSuccess('')
    setShowForm(true)
  }

  const closeForm = () => {
    if (saving) {
      return
    }

    setShowForm(false)
    resetForm()
  }

  const handleInputChange = (event) => {
    const { name, value, type, checked } = event.target

    setFormData((previous) => ({
      ...previous,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!canManage || saving) {
      return
    }

    const isEdit = editingUser !== null
    const validationError = validateForm(formData, isEdit, t)

    if (validationError) {
      setFormError(validationError)
      return
    }

    setFormError('')
    setSuccess('')
    setSaving(true)

    try {
      if (isEdit) {
        const updateData = {
          email: formData.email.trim(),
          fullName: formData.fullName.trim(),
          role: formData.role,
          enabled: Boolean(formData.enabled),
        }

        await updateUser(editingUser.id, updateData)
      } else {
        const createData = {
          username: formData.username.trim(),
          email: formData.email.trim(),
          password: formData.password,
          fullName: formData.fullName.trim(),
          role: formData.role,
          enabled: Boolean(formData.enabled),
        }

        await createUser(createData)
      }

      try {
        await refreshUsers()
      } catch (refreshError) {
        setListError(
          getApiErrorMessage(
            refreshError,
            t('users.savedRefresh')
          )
        )
      }

      setSuccess(
        isEdit
          ? t('users.updatedSuccess')
          : t('users.createdSuccess')
      )
      setShowForm(false)
      resetForm()
    } catch (error) {
      setFormError(
        getApiErrorMessage(
          error,
          isEdit
            ? t('users.failedUpdate')
            : t('users.failedCreate')
        )
      )
    } finally {
      setSaving(false)
    }
  }

  const openDeleteDialog = (user) => {
    if (!canManage || deleting) {
      return
    }

    setUserToDelete(user)
    setDeleteError('')
    setSuccess('')
  }

  const closeDeleteDialog = () => {
    if (deleting) {
      return
    }

    setUserToDelete(null)
    setDeleteError('')
  }

  const handleDeleteUser = async () => {
    if (!canManage || deleting || !userToDelete) {
      return
    }

    const target = userToDelete

    setDeleting(true)
    setDeleteError('')
    setSuccess('')

    try {
      await deleteUser(target.id)

      try {
        await refreshUsers()
      } catch (refreshError) {
        setUsers((previous) =>
          previous.filter((user) => user.id !== target.id)
        )
        setListError(
          getApiErrorMessage(
            refreshError,
            t('users.deletedRefresh')
          )
        )
      }

      setSuccess(t('users.deletedSuccess', { username: target.username }))
      setUserToDelete(null)
      setDeleteError('')
    } catch (error) {
      setDeleteError(
        getApiErrorMessage(
          error,
          t('users.failedDelete')
        )
      )
    } finally {
      setDeleting(false)
    }
  }

  const filteredUsers = users.filter((user) => {
    const query = search.trim().toLowerCase()

    if (!query) {
      return true
    }

    return [
      user.username,
      user.fullName,
      user.email,
      user.role,
      getRoleLabel(user.role, t),
    ]
      .join(' ')
      .toLowerCase()
      .includes(query)
  })

  const enabledCount = users.filter((user) => user.enabled).length
  const adminCount = users.filter(
    (user) => user.role === ROLES.ADMIN
  ).length

  const hasActiveMutation = saving || deleting

  return (
    <div className="users-page">
      <div className="users-header">
        <div>
          <h1>{t("users.title")}</h1>
          <p>{t("users.subtitle")}</p>
        </div>

        {canManage && (
          <button
            type="button"
            className="add-product-btn"
            onClick={openCreateForm}
            disabled={hasActiveMutation}
          >
            <Plus size={18} />
            {t("users.addUser")}
          </button>
        )}
      </div>

      {showForm && canManage && (
        <div className="modal-overlay">
          <div
            className="product-modal users-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-form-title"
          >
            <div className="modal-header">
              <h2 id="user-form-title">
                {editingUser ? t('users.editUser') : t('users.createUser')}
              </h2>

              <button
                type="button"
                className="close-modal-btn"
                onClick={closeForm}
                disabled={saving}
                aria-label={t("users.close")}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate>
              {editingUser ? (
                <div className="users-readonly-field">
                  <span className="users-readonly-label">{t("users.username")}</span>
                  <strong className="users-readonly-value">
                    {editingUser.username}
                  </strong>
                  <span className="users-readonly-note">
                    {t('users.usernameReadonly')}
                  </span>
                </div>
              ) : (
                <>
                  <label htmlFor="user-username">{t("users.username")}</label>
                  <input
                    id="user-username"
                    name="username"
                    type="text"
                    value={formData.username}
                    onChange={handleInputChange}
                    placeholder={t("users.usernamePlaceholder")}
                    autoComplete="off"
                    disabled={saving}
                    required
                    autoFocus
                  />
                </>
              )}

              <label htmlFor="user-email">{t("users.email")}</label>
              <input
                id="user-email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder={t("users.emailPlaceholder")}
                autoComplete="off"
                disabled={saving}
                required
              />

              <label htmlFor="user-fullname">{t("users.fullName")}</label>
              <input
                id="user-fullname"
                name="fullName"
                type="text"
                value={formData.fullName}
                onChange={handleInputChange}
                placeholder={t("users.fullNamePlaceholder")}
                autoComplete="off"
                disabled={saving}
                required
              />

              {!editingUser && (
                <>
                  <label htmlFor="user-password">{t("users.password")}</label>
                  <input
                    id="user-password"
                    name="password"
                    type="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    placeholder={t("users.passwordPlaceholder")}
                    autoComplete="new-password"
                    aria-describedby="user-password-help"
                    disabled={saving}
                    required
                  />
                  <p
                    id="user-password-help"
                    className="users-field-note"
                  >
                    {t('users.passwordHelp')}
                  </p>
                </>
              )}

              <label htmlFor="user-role">{t("users.role")}</label>
              <select
                id="user-role"
                name="role"
                value={formData.role}
                onChange={handleInputChange}
                disabled={saving}
                required
              >
                {ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(`users.${option.key}`)} ({option.value})
                  </option>
                ))}
              </select>

              <div className="users-checkbox-field">
                <input
                  id="user-enabled"
                  name="enabled"
                  type="checkbox"
                  checked={formData.enabled}
                  onChange={handleInputChange}
                  disabled={saving}
                />
                <label htmlFor="user-enabled">{t("users.accountEnabled")}</label>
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
                  Cancel
                </button>

                <button
                  type="submit"
                  className="save-product-btn"
                  disabled={saving}
                >
                  {saving
                    ? editingUser
                      ? t('users.saving')
                      : t('users.creating')
                    : editingUser
                      ? t('users.saveChanges')
                      : t('users.createUser')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {userToDelete && canManage && (
        <div className="modal-overlay">
          <div
            className="product-modal users-confirm-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-user-title"
            aria-describedby="delete-user-description"
          >
            <div className="modal-header">
              <h2 id="delete-user-title">{t("users.deleteTitle")}</h2>

              <button
                type="button"
                className="close-modal-btn"
                onClick={closeDeleteDialog}
                disabled={deleting}
                aria-label={t("users.close")}
              >
                <X size={20} />
              </button>
            </div>

            <div className="users-confirm-body">
              <p id="delete-user-description">
                {t('users.deleteQuestion', { username: userToDelete.username })}
              </p>

              <p className="users-modal-note">
                {t('users.lastAdmin')}
              </p>

              {deleteError && (
                <p className="form-error" role="alert">
                  {deleteError}
                </p>
              )}
            </div>

            <div className="form-actions users-confirm-actions">
              <button
                type="button"
                className="cancel-btn"
                onClick={closeDeleteDialog}
                disabled={deleting}
              >
                Cancel
              </button>

              <button
                type="button"
                className="delete-product-btn users-confirm-delete-btn"
                onClick={handleDeleteUser}
                disabled={deleting}
              >
                <Trash2 size={16} />
                {deleting ? t('users.deleting') : t('users.deleteTitle')}
              </button>
            </div>
          </div>
        </div>
      )}

      <section className="users-stats" aria-label={t("users.title")}>
        <div className="users-stat-card">
          <div>
            <span>{t("users.totalUsers")}</span>
            <h2>{loading ? '—' : formatNumber(users.length)}</h2>
          </div>
          <UsersIcon size={26} aria-hidden="true" />
        </div>

        <div className="users-stat-card">
          <div>
            <span>{t("users.enabledAccounts")}</span>
            <h2>{loading ? '—' : formatNumber(enabledCount)}</h2>
          </div>
          <UserCheck size={26} aria-hidden="true" />
        </div>

        <div className="users-stat-card">
          <div>
            <span>{t("users.administrators")}</span>
            <h2>{loading ? '—' : formatNumber(adminCount)}</h2>
          </div>
          <ShieldCheck size={26} aria-hidden="true" />
        </div>
      </section>

      <section className="users-table-panel">
        <div className="users-toolbar">
          <div>
            <h2>{t("users.allUsers")}</h2>
            <p>{t("users.toolbarSubtitle")}</p>
          </div>

          <div className="users-search">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("users.searchPlaceholder")}
              aria-label={t("users.searchLabel")}
              disabled={loading}
            />
          </div>
        </div>

        {success && (
          <p className="users-success" role="status">
            <CheckCircle2 size={17} aria-hidden="true" />
            <span>{success}</span>
          </p>
        )}

        {loading ? (
          <div className="users-state" role="status">
            <UsersIcon size={34} aria-hidden="true" />
            <p>{t("users.loading")}</p>
          </div>
        ) : listError && users.length === 0 ? (
          <div className="users-state users-state-error" role="alert">
            <XCircle size={34} aria-hidden="true" />
            <p>{listError}</p>
            <button
              type="button"
              className="users-retry-btn"
              onClick={handleRetryLoad}
            >
              {t("users.tryAgain")}
            </button>
          </div>
        ) : (
          <>
            {listError && (
              <div className="users-error" role="alert">
                <span>{listError}</span>
                <button
                  type="button"
                  className="users-retry-btn"
                  onClick={handleRetryLoad}
                >
                  {t("users.tryAgain")}
                </button>
              </div>
            )}

            <table className="users-table">
              <thead>
                <tr>
                  <th>{t("users.username")}</th>
                  <th>{t("users.fullName")}</th>
                  <th>{t("users.email")}</th>
                  <th>{t("users.role")}</th>
                  <th>{t("users.status")}</th>
                  <th>{t("users.created")}</th>
                  <th>{t("users.actions")}</th>
                </tr>
              </thead>

              <tbody>
                {filteredUsers.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div className="users-user-cell">
                        <span className="users-avatar" aria-hidden="true">
                          {user.username
                            ? user.username.charAt(0).toUpperCase()
                            : '?'}
                        </span>
                        <strong>{user.username}</strong>
                      </div>
                    </td>

                    <td>
                      <span className="users-fullname">
                        {user.fullName || '—'}
                      </span>
                    </td>

                    <td>
                      <span className="users-email">
                        {user.email || '—'}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`users-role-badge users-role-${String(
                          user.role
                        ).toLowerCase()}`}
                        title={user.role}
                      >
                        {getRoleLabel(user.role, t)}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`users-status-badge ${
                          user.enabled ? 'enabled' : 'disabled'
                        }`}
                      >
                        <span
                          className="users-status-dot"
                          aria-hidden="true"
                        />
                        {user.enabled ? t('users.enabled') : t('users.disabled')}
                      </span>
                    </td>

                    <td>
                      {formatDate(user.createdAt, { fallback: '—' })}
                    </td>

                    <td>
                      <div className="product-actions">
                        {canManage && (
                          <button
                            type="button"
                            className="edit-product-btn"
                            onClick={() => openEditForm(user)}
                            disabled={hasActiveMutation}
                            aria-label={t("users.editUser") + " " + user.username}
                          >
                            +
                            Edit
                          </button>
                        )}

                        {canManage && (
                          <button
                            type="button"
                            className="delete-product-btn"
                            onClick={() => openDeleteDialog(user)}
                            disabled={hasActiveMutation}
                            aria-label={t("users.deleteTitle") + " " + user.username}
                          >
                            +
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}

                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan="7" className="users-empty">
                      <UserX size={28} aria-hidden="true" />
                      <span>
                        {search.trim()
                          ? t('users.noMatches')
                          : t('users.noUsers')}
                      </span>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </>
        )}
      </section>
    </div>
  )
}

export default Users
