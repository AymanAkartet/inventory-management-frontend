import { useEffect, useState } from 'react'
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
  { value: ROLES.ADMIN, label: 'Administrator' },
  { value: ROLES.MANAGER, label: 'Manager' },
  { value: ROLES.STOCK_KEEPER, label: 'Stock Keeper' },
  { value: ROLES.VIEWER, label: 'Viewer' },
]

const ROLE_LABELS = Object.fromEntries(
  ROLE_OPTIONS.map((option) => [option.value, option.label])
)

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

function validateForm(formData, isEdit) {
  const username = formData.username.trim()
  const email = formData.email.trim()
  const fullName = formData.fullName.trim()

  if (!isEdit && !username) {
    return 'Username is required.'
  }

  if (!email) {
    return 'Email is required.'
  }

  if (!EMAIL_PATTERN.test(email)) {
    return 'Enter a valid email address.'
  }

  if (!fullName) {
    return 'Full name is required.'
  }

  if (!VALID_ROLES.has(formData.role)) {
    return 'Select a valid role.'
  }

  if (!isEdit) {
    if (!formData.password) {
      return 'Password is required.'
    }

    const passwordBytes = new TextEncoder().encode(formData.password).length

    if (passwordBytes < 8 || passwordBytes > 72) {
      return 'Password must be between 8 and 72 UTF-8 bytes'
    }
  }

  return ''
}

function getRoleLabel(role) {
  return ROLE_LABELS[role] || role || 'Unknown'
}

function Users() {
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
            'Failed to load users. Please try again.'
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
        getApiErrorMessage(error, 'Failed to load users. Please try again.')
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
    const validationError = validateForm(formData, isEdit)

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
            'The user was saved, but the list could not be refreshed.'
          )
        )
      }

      setSuccess(
        isEdit
          ? 'User updated successfully.'
          : 'User created successfully.'
      )
      setShowForm(false)
      resetForm()
    } catch (error) {
      setFormError(
        getApiErrorMessage(
          error,
          isEdit
            ? 'Failed to update user. Please try again.'
            : 'Failed to create user. Please try again.'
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
            'The user was deleted, but the list could not be refreshed.'
          )
        )
      }

      setSuccess(`User "${target.username}" deleted successfully.`)
      setUserToDelete(null)
      setDeleteError('')
    } catch (error) {
      setDeleteError(
        getApiErrorMessage(
          error,
          'Failed to delete user. Please try again.'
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
      getRoleLabel(user.role),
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
          <h1>User Management</h1>
          <p>Create and manage accounts, roles, and access status.</p>
        </div>

        {canManage && (
          <button
            type="button"
            className="add-product-btn"
            onClick={openCreateForm}
            disabled={hasActiveMutation}
          >
            <Plus size={18} />
            Add User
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
                {editingUser ? 'Edit User' : 'Create User'}
              </h2>

              <button
                type="button"
                className="close-modal-btn"
                onClick={closeForm}
                disabled={saving}
                aria-label="Close user form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate>
              {editingUser ? (
                <div className="users-readonly-field">
                  <span className="users-readonly-label">Username</span>
                  <strong className="users-readonly-value">
                    {editingUser.username}
                  </strong>
                  <span className="users-readonly-note">
                    Username cannot be changed after the account is created.
                  </span>
                </div>
              ) : (
                <>
                  <label htmlFor="user-username">Username</label>
                  <input
                    id="user-username"
                    name="username"
                    type="text"
                    value={formData.username}
                    onChange={handleInputChange}
                    placeholder="Enter a username"
                    autoComplete="off"
                    disabled={saving}
                    required
                    autoFocus
                  />
                </>
              )}

              <label htmlFor="user-email">Email</label>
              <input
                id="user-email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder="Enter an email address"
                autoComplete="off"
                disabled={saving}
                required
              />

              <label htmlFor="user-fullname">Full name</label>
              <input
                id="user-fullname"
                name="fullName"
                type="text"
                value={formData.fullName}
                onChange={handleInputChange}
                placeholder="Enter the user's full name"
                autoComplete="off"
                disabled={saving}
                required
              />

              {!editingUser && (
                <>
                  <label htmlFor="user-password">Password</label>
                  <input
                    id="user-password"
                    name="password"
                    type="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    placeholder="Enter a temporary password"
                    autoComplete="new-password"
                    aria-describedby="user-password-help"
                    disabled={saving}
                    required
                  />
                  <p
                    id="user-password-help"
                    className="users-field-note"
                  >
                    Password must be between 8 and 72 UTF-8 bytes.
                  </p>
                </>
              )}

              <label htmlFor="user-role">Role</label>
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
                    {option.label} ({option.value})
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
                <label htmlFor="user-enabled">Account enabled</label>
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
                      ? 'Saving...'
                      : 'Creating...'
                    : editingUser
                      ? 'Save Changes'
                      : 'Create User'}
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
              <h2 id="delete-user-title">Delete User</h2>

              <button
                type="button"
                className="close-modal-btn"
                onClick={closeDeleteDialog}
                disabled={deleting}
                aria-label="Close delete confirmation"
              >
                <X size={20} />
              </button>
            </div>

            <div className="users-confirm-body">
              <p id="delete-user-description">
                Are you sure you want to delete{' '}
                <strong>{userToDelete.username}</strong>? This action cannot
                be undone.
              </p>

              <p className="users-modal-note">
                The server prevents deleting the last enabled Administrator.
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
                {deleting ? 'Deleting...' : 'Delete User'}
              </button>
            </div>
          </div>
        </div>
      )}

      <section className="users-stats" aria-label="User summary">
        <div className="users-stat-card">
          <div>
            <span>Total Users</span>
            <h2>{loading ? '—' : formatNumber(users.length)}</h2>
          </div>
          <UsersIcon size={26} aria-hidden="true" />
        </div>

        <div className="users-stat-card">
          <div>
            <span>Enabled Accounts</span>
            <h2>{loading ? '—' : formatNumber(enabledCount)}</h2>
          </div>
          <UserCheck size={26} aria-hidden="true" />
        </div>

        <div className="users-stat-card">
          <div>
            <span>Administrators</span>
            <h2>{loading ? '—' : formatNumber(adminCount)}</h2>
          </div>
          <ShieldCheck size={26} aria-hidden="true" />
        </div>
      </section>

      <section className="users-table-panel">
        <div className="users-toolbar">
          <div>
            <h2>All Users</h2>
            <p>Review user accounts, roles, and access status.</p>
          </div>

          <div className="users-search">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search users..."
              aria-label="Search users"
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
            <p>Loading users...</p>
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
              Try again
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
                  Try again
                </button>
              </div>
            )}

            <table className="users-table">
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Full Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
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
                        {getRoleLabel(user.role)}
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
                        {user.enabled ? 'Enabled' : 'Disabled'}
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
                            aria-label={`Edit user ${user.username}`}
                          >
                            <Pencil size={15} />
                            Edit
                          </button>
                        )}

                        {canManage && (
                          <button
                            type="button"
                            className="delete-product-btn"
                            onClick={() => openDeleteDialog(user)}
                            disabled={hasActiveMutation}
                            aria-label={`Delete user ${user.username}`}
                          >
                            <Trash2 size={15} />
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
                          ? 'No users match your search.'
                          : 'No users found.'}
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
