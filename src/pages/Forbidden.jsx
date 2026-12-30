import { Link } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'

function Forbidden() {
  return (
    <main className="forbidden-page">
      <section className="forbidden-card" aria-labelledby="forbidden-title">
        <div className="forbidden-icon" aria-hidden="true">
          <ShieldAlert size={34} />
        </div>

        <p className="forbidden-code">403</p>
        <h1 id="forbidden-title">Access denied</h1>
        <p className="forbidden-message">
          You do not have permission to access this page. Contact an
          administrator if you believe this is a mistake.
        </p>

        <Link className="forbidden-home-link" to="/">
          Back to Dashboard
        </Link>
      </section>
    </main>
  )
}

export default Forbidden
