import { useEffect, useState } from 'react'
import { fetchWithAuth } from '../utils/authFetch'
import { apiUrl } from '../utils/api'
import '../styles/App.css'

function VerificationBanner({ isAuthenticated }) {
  const [needVerify, setNeedVerify] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let alive = true
    async function check() {
      if (!isAuthenticated) return
      try {
        const me = await fetchWithAuth(apiUrl('/me'))
        if (alive) setNeedVerify(me?.isVerified === false)
      } catch (err) {
        console.error(err)
      }
    }
    check()
    return () => { alive = false }
  }, [isAuthenticated])

  if (!needVerify) return null

  const resend = async () => {
    try {
      const email = prompt('Введите email аккаунта:')
      if (!email) return
      const response = await fetch(apiUrl('/resend-verification'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await response.json()
      setMessage(data.message || 'Если аккаунт существует, письмо отправлено')
    } catch (err) {
      setMessage(err.message)
    }
  }

  return (
    <div className="error-message" style={{ margin: '10px 5%', textAlign: 'center' }}>
      Подтвердите email, чтобы пользоваться приложением.{' '}
      <button onClick={resend} className="auth-button register">Отправить письмо повторно</button>
      {message && <div>{message}</div>}
    </div>
  )
}

export default VerificationBanner
