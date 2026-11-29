import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { apiUrl } from '../utils/api'
import '../styles/Auth.css'

function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const response = await fetch(apiUrl('/reset-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ token, password }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Ошибка запроса')
      setMessage('Пароль изменён. Все сессии завершены.')
      setTimeout(() => navigate('/login'), 2000)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-icon">🔒</div>
        <h1>Новый пароль</h1>
        <p className="auth-lead">Придумайте новый пароль для вашего аккаунта.</p>
        {error && <div className="auth-error">{error}</div>}
        {message && <div className="auth-success">{message}</div>}
        {!token ? (
          <div className="auth-error">Ссылка не содержит токен.</div>
        ) : (
          <form onSubmit={submit} className="auth-form">
            <label htmlFor="rp-password">Новый пароль</label>
            <input
              id="rp-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              type="password"
              placeholder="Не менее 6 символов"
              required
              minLength={6}
            />
            <button type="submit" disabled={busy} className="auth-primary">
              {busy ? 'Сохраняем...' : 'Сменить пароль'}
            </button>
          </form>
        )}
        <p className="auth-switch"><Link to="/login">Ко входу</Link></p>
      </div>
    </div>
  )
}

export default ResetPassword
