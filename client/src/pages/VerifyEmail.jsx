import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { apiUrl } from '../utils/api'
import '../styles/Auth.css'

function VerifyEmail() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token') || ''
  const [state, setState] = useState({ loading: true, ok: false, message: '' })

  useEffect(() => {
    let alive = true
    async function verify() {
      if (!token) {
        setState({ loading: false, ok: false, message: 'Ссылка не содержит токен.' })
        return
      }
      try {
        const response = await fetch(apiUrl('/verify-email'), {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Ошибка подтверждения')
        if (alive) setState({ loading: false, ok: true, message: 'Email подтверждён. Теперь вы можете войти.' })
      } catch (err) {
        if (alive) setState({ loading: false, ok: false, message: err.message })
      }
    }
    verify()
    return () => { alive = false }
  }, [token])

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-icon">{state.ok ? '✅' : state.loading ? '⏳' : '✉️'}</div>
        <h1>Подтверждение email</h1>
        <p className="auth-lead">{state.loading ? 'Проверяем ссылку...' : state.message}</p>
        {!state.loading && (
          state.ok ? (
            <button className="auth-primary" onClick={() => navigate('/login')}>Войти на сайт</button>
          ) : (
            <p className="auth-switch"><Link to="/login">Вернуться ко входу</Link></p>
          )
        )}
      </div>
    </div>
  )
}

export default VerifyEmail
