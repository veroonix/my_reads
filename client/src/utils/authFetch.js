// Refresh-токен хранится только в httpOnly cookie сервера и в JS недоступен.
// Access-токен живёт в sessionStorage и автоматически обновляется через /api/v1/token.

import { apiUrl } from './api'
import { buildLoginUrl, isAuthPath } from './returnUrl'

function redirectToLogin() {
  if (typeof window === 'undefined') return

  const { pathname, search } = window.location
  if (!isAuthPath(pathname)) {
    window.location.assign(buildLoginUrl(`${pathname}${search}`))
  }
}

async function getAccessToken() {
  const response = await fetch(apiUrl('/token'), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
  })

  if (!response.ok) {
    sessionStorage.removeItem('accessToken')
    redirectToLogin()
    throw new Error('Не удалось обновить токен')
  }

  const data = await response.json()
  return data.accessToken
}

function isTokenExpired(token) {
  if (!token) return true

  try {
    const { exp } = JSON.parse(atob(token.split('.')[1]))
    return Date.now() >= exp * 1000
  } catch (error) {
    console.error('Ошибка проверки токена:', error)
    return true
  }
}

async function fetchWithAuth(url, options = {}) {
  let accessToken = sessionStorage.getItem('accessToken')

  if (isTokenExpired(accessToken)) {
    accessToken = await getAccessToken()
    sessionStorage.setItem('accessToken', accessToken)
  }

  let response = await fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${accessToken}`,
    },
    credentials: 'include',
  })

  // Access мог истечь между проверкой и запросом — обновляем и повторяем один раз.
  if (response.status === 401) {
    accessToken = await getAccessToken()
    sessionStorage.setItem('accessToken', accessToken)
    response = await fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${accessToken}`,
      },
      credentials: 'include',
    })
  }

  if (response.status === 204) return null

  if (!response.ok) {
    throw new Error(`Ошибка запроса: ${response.status}`)
  }

  return response.json()
}

export { fetchWithAuth }
