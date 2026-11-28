import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import '../styles/App.css'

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
      const response = await fetch('/api/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ token, password }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Ошибка запроса')
      setMessage('Пароль изменён. Все сессии завершены.')
      setTimeout(() => navigate('/auth/login'), 2000)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-container">
      <h1>Новый пароль</h1>
      {error && <div className="error-message">{error}</div>}
      {message && <div className="error-message">{message}</div>}
      {!token ? (
        <div className="error-message">Ссылка не содержит токен.</div>
      ) : (
        <form onSubmit={submit}>
          <input value={password} onChange={e => setPassword(e.target.value)} type="password" placeholder="Новый пароль" required minLength={6} />
          <br />
          <button type="submit" disabled={busy} className="auth-button register">
            {busy ? 'Сохраняем...' : 'Сменить пароль'}
          </button>
        </form>
      )}
      <p className="auth-switch"><Link to="/auth/login">Ко входу</Link></p>
    </div>
  )
}

export default ResetPassword
