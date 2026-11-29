import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { apiUrl } from '../utils/api'
import { buildLoginUrl } from '../utils/returnUrl'
import '../styles/Auth.css'

function CheckEmail() {
  const location = useLocation()
  const [email, setEmail] = useState(location.state?.email || '')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const loginUrl = buildLoginUrl(location.state?.returnUrl)

  const resend = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const response = await fetch(apiUrl('/resend-verification'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Ошибка запроса')
      setMessage(data.message || 'Если аккаунт существует, письмо отправлено')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-icon">✉️</div>
        <h1>Проверьте почту</h1>
        <p className="auth-lead">
          На вашу почту отправлено письмо для подтверждения регистрации.
          Перейдите по ссылке в письме, чтобы активировать аккаунт.
        </p>
        {message && <div className="auth-success">{message}</div>}
        {error && <div className="auth-error">{error}</div>}
        <form onSubmit={resend} className="auth-form">
          <label htmlFor="resend-email">Ваш email</label>
          <input
            id="resend-email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            type="email"
            placeholder="you@example.com"
            required
          />
          <button type="submit" className="auth-primary" disabled={busy}>
            {busy ? 'Отправляем...' : 'Отправить письмо повторно'}
          </button>
        </form>
        <p className="auth-switch">Письмо не пришло? Проверьте папку «Спам».</p>
        <p className="auth-switch"><Link to={loginUrl}>Вернуться ко входу</Link></p>
      </div>
    </div>
  )
}

export default CheckEmail
