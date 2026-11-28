import { useState } from 'react'
import { Link } from 'react-router-dom'
import '../styles/App.css'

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
    <div className="auth-container">
      <h1>Восстановление пароля</h1>
      {message && <div className="error-message">{message}</div>}
      {error && <div className="error-message">{error}</div>}
      <form onSubmit={submit}>
        <input value={email} onChange={e => setEmail(e.target.value)} type="email" placeholder="Email" required />
        <br />
        <button type="submit" disabled={busy} className="auth-button register">
          {busy ? 'Отправляем...' : 'Отправить ссылку'}
        </button>
      </form>
      <p className="auth-switch"><Link to="/auth/login">Вернуться ко входу</Link></p>
    </div>
  )
}

export default ForgotPassword
