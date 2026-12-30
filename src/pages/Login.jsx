import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'

function getLoginErrorMessage(error) {
  const message = error?.response?.data?.message

  if (typeof message === 'string' && message.trim().length > 0) {
    return message
  }

  return 'Unable to sign in. Please try again.'
}

function Login() {
  const { login } = useAuth()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (submitting) {
      return
    }

    setError('')
    setSubmitting(true)

    try {
      await login(identifier, password)
      setPassword('')
    } catch (err) {
      setError(getLoginErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <div className="auth-brand">
          <div className="auth-logo">IS</div>
          <div>
            <h2>Inventory</h2>
            <span>Management System</span>
          </div>
        </div>

        <h1 id="login-title">Sign in</h1>
        <p className="auth-subtitle">
          Access your inventory workspace.
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {error && (
            <p className="form-error auth-error" role="alert">
              {error}
            </p>
          )}

          <label htmlFor="login-identifier">Username or email</label>
          <input
            id="login-identifier"
            name="identifier"
            type="text"
            autoComplete="username"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            placeholder="Enter username or email"
            disabled={submitting}
            required
          />

          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter password"
            disabled={submitting}
            required
          />

          <button
            type="submit"
            className="auth-submit"
            disabled={submitting}
          >
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="auth-switch">
          New to the system?{' '}
          <Link to="/register">Create an account</Link>
        </p>
      </section>
    </main>
  )
}

export default Login
