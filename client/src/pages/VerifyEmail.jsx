import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import '../styles/App.css'

function VerifyEmail() {
  const [params] = useSearchParams()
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
        const response = await fetch('/api/verify-email', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Ошибка подтверждения')
        if (alive) setState({ loading: false, ok: true, message: 'Email подтверждён. Можно войти.' })
      } catch (err) {
        if (alive) setState({ loading: false, ok: false, message: err.message })
      }
    }
    verify()
    return () => { alive = false }
  }, [token])

  return (
    <div className="auth-container">
      <h1>Подтверждение email</h1>
      <div className="error-message">{state.loading ? 'Проверяем ссылку...' : state.message}</div>
      <p className="auth-switch"><Link to="/auth/login">Перейти ко входу</Link></p>
    </div>
  )
}

export default VerifyEmail
