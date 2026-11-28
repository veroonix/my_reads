import { useState } from 'react'
import { Link } from 'react-router-dom'
import '../styles/Auth.css'

function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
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
      <div className="auth-card"><div className="auth-icon">🔑</div><h1>Восстановление пароля</h1><p className="auth-lead">Введите email — мы отправим ссылку для смены пароля.</p>
      {message && <div className="auth-success">{message}</div>}
      {error && <div className="auth-error">{error}</div>}
      <form onSubmit={submit} className="auth-form">
        <label htmlFor="fp-email">Email</label>
          <input id="fp-email" value={email} onChange={e => setEmail(e.target.value)} type="email" placeholder="you@example.com" required />
        <button type="submit" disabled={busy} className="auth-primary">
          {busy ? 'Отправляем...' : 'Отправить ссылку'}
        </button>
      </form>
      </div>
      <p className="auth-switch"><Link to="/auth/login">Вернуться ко входу</Link></p>
    </div>
  )
}

export default ForgotPassword
