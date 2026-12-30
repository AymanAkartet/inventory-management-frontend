import { useState } from 'react'
import { Link } from 'react-router-dom'
import { register as registerAccount } from '../api/api'

function getRegistrationErrorMessage(error) {
  const status = error?.response?.status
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

    if (
      typeof data.message === 'string' &&
      data.message.trim().length > 0
    ) {
      return data.message
    }
  }

  if (status === 403) {
    return 'Registration is disabled'
  }

  return 'Unable to register. Please try again.'
}

function Register() {
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    fullName: '',
  })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)

  const handleChange = (event) => {
    const { name, value } = event.target

    setFormData((current) => ({
      ...current,
      [name]: value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (submitting) {
      return
    }

    setError('')
    setSubmitting(true)

    try {
      await registerAccount({
        username: formData.username,
        email: formData.email,
        password: formData.password,
        fullName: formData.fullName,
      })

      setFormData({
        username: '',
        email: '',
        password: '',
        fullName: '',
      })
      setSuccess(true)
    } catch (err) {
      setError(getRegistrationErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (success) {
    return (
      <main className="auth-page">
        <section className="auth-card" aria-labelledby="register-success-title">
          <div className="auth-brand">
            <div className="auth-logo">IS</div>
            <div>
              <h2>Inventory</h2>
              <span>Management System</span>
            </div>
          </div>

          <h1 id="register-success-title">Account created</h1>
          <p className="auth-success" role="status">
            Your account has been created successfully. You can now sign in.
          </p>

          <Link className="auth-submit auth-link-button" to="/login">
            Go to sign in
          </Link>
        </section>
      </main>
    )
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="register-title">
        <div className="auth-brand">
          <div className="auth-logo">IS</div>
          <div>
            <h2>Inventory</h2>
            <span>Management System</span>
          </div>
        </div>

        <h1 id="register-title">Create an account</h1>
        <p className="auth-subtitle">
          Register a new account to get started.
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {error && (
            <p className="form-error auth-error" role="alert">
              {error}
            </p>
          )}

          <label htmlFor="register-username">Username</label>
          <input
            id="register-username"
            name="username"
            type="text"
            autoComplete="username"
            value={formData.username}
            onChange={handleChange}
            placeholder="Choose a username"
            disabled={submitting}
            required
          />

          <label htmlFor="register-email">Email</label>
          <input
            id="register-email"
            name="email"
            type="email"
            autoComplete="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="Enter your email"
            disabled={submitting}
            required
          />

          <label htmlFor="register-fullName">Full name</label>
          <input
            id="register-fullName"
            name="fullName"
            type="text"
            autoComplete="name"
            value={formData.fullName}
            onChange={handleChange}
            placeholder="Enter your full name"
            disabled={submitting}
            required
          />

          <label htmlFor="register-password">Password</label>
          <input
            id="register-password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={formData.password}
            onChange={handleChange}
            placeholder="Use 8 to 72 characters"
            disabled={submitting}
            required
          />

          <button
            type="submit"
            className="auth-submit"
            disabled={submitting}
          >
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="auth-switch">
          Already have an account?{' '}
          <Link to="/login">Sign in</Link>
        </p>
      </section>
    </main>
  )
}

export default Register
