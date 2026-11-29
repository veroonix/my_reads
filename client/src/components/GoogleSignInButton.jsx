import { useEffect, useRef } from 'react'
import { apiUrl } from '../utils/api'
import { setAccessToken } from '../utils/authFetch'
import '../styles/Auth.css'

const GOOGLE_CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID

// Кнопка Google Identity Services. Google возвращает подписанный ID token,
// который backend проверяет самостоятельно. Клиент не доверяет профилю из JS.
function GoogleSignInButton({ onSuccess, onError, text = 'continue_with' }) {
  const containerRef = useRef(null)
  const callbacksRef = useRef({ onSuccess, onError })

  useEffect(() => {
    callbacksRef.current = { onSuccess, onError }
  }, [onSuccess, onError])

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return undefined

    let cancelled = false
    let timer = null
    let attempts = 0

    async function handleCredential(response) {
      if (!response?.credential) return

      try {
        const request = await fetch(apiUrl('/auth/google'), {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ credential: response.credential }),
        })

        let data = null
        try {
          data = await request.json()
        } catch (error) {
          data = null
        }

        if (!request.ok || !data?.accessToken) {
          throw new Error(
            data?.message || data?.error || 'Не удалось войти через Google'
          )
        }

        setAccessToken(data.accessToken)
        callbacksRef.current.onSuccess?.()
      } catch (error) {
        callbacksRef.current.onError?.(error.message || 'Не удалось войти через Google')
      }
    }

    function initialize() {
      if (cancelled || !containerRef.current) return
      const googleId = window.google?.accounts?.id

      if (!googleId) {
        attempts += 1
        if (attempts < 25) timer = setTimeout(initialize, 200)
        return
      }

      googleId.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleCredential,
        ux_mode: 'popup',
      })

      containerRef.current.innerHTML = ''
      googleId.renderButton(containerRef.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text,
        shape: 'rectangular',
        locale: 'ru',
        width: 320,
      })
    }

    initialize()

    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [text])

  if (!GOOGLE_CLIENT_ID) return null

  return (
    <div className="auth-google">
      <div className="auth-divider"><span>или</span></div>
      <div ref={containerRef} className="auth-google-button" />
    </div>
  )
}

export default GoogleSignInButton
