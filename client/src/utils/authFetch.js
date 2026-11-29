// Access-токен хранится только в памяти вкладки.
// Refresh-токен доступен только серверу через httpOnly cookie.
// Параллельные 401 объединяются в один запрос обновления (single-flight).

import { apiUrl } from './api'
import { buildLoginUrl, isAuthPath } from './returnUrl'

let accessToken = null
let refreshPromise = null

export function setAccessToken(token) {
  accessToken = token || null
}

export function clearAccessToken() {
  accessToken = null
}

function isTokenExpired(token) {
  if (!token) return true

  try {
    const encoded = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = encoded.padEnd(encoded.length + ((4 - (encoded.length % 4)) % 4), '=')
    const payload = JSON.parse(atob(padded))
    return !payload.exp || Date.now() >= payload.exp * 1000
  } catch (error) {
    return true
  }
}

function redirectToLogin() {
  if (typeof window === 'undefined') return

  const { pathname, search } = window.location
  if (!isAuthPath(pathname)) {
    window.location.assign(buildLoginUrl(`${pathname}${search}`))
  }
}

async function requestTokens(payload = {}) {
  const response = await fetch(apiUrl('/token'), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  let data = null
  try {
    data = await response.json()
  } catch (error) {
    data = null
  }

  if (!response.ok || !data?.accessToken) {
    const requestError = new Error(data?.error || data?.message || 'Не удалось получить токен')
    requestError.status = response.status
    throw requestError
  }

  setAccessToken(data.accessToken)
  return data.accessToken
}

// Обновление access-токена по httpOnly refresh-cookie.
// redirect=false используется при тихом восстановлении сессии на старте приложения.
async function refreshAccessToken({ redirect = true } = {}) {
  if (!refreshPromise) {
    const promise = requestTokens({ grant_type: 'refresh_token' })
    refreshPromise = promise
    // Сбрасываем только если это всё ещё тот же запрос.
    promise.then(
      () => { if (refreshPromise === promise) refreshPromise = null },
      () => { if (refreshPromise === promise) refreshPromise = null }
    )
  }

  try {
    return await refreshPromise
  } catch (error) {
    clearAccessToken()
    if (redirect) redirectToLogin()
    throw error
  }
}

// Silent auth: пробуем восстановить сессию, никуда не редиректим.
export async function restoreSession() {
  try {
    await refreshAccessToken({ redirect: false })
    return true
  } catch (error) {
    return false
  }
}

function requestWithToken(url, options, token) {
  return fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${token}`,
    },
    credentials: 'include',
  })
}

async function parseResponse(response) {
  if (response.status === 204) return null

  const text = await response.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch (error) {
      data = null
    }
  }

  if (!response.ok) {
    const requestError = new Error(
      data?.message || data?.error || `Ошибка запроса: ${response.status}`
    )
    requestError.status = response.status
    requestError.data = data
    throw requestError
  }

  return data
}

// Запрос к приватному API. Токен обновляется заранее и один раз после 401.
export async function fetchWithAuth(url, options = {}, { redirect = true } = {}) {
  let token = accessToken

  if (isTokenExpired(token)) {
    token = await refreshAccessToken({ redirect })
  }

  let response = await requestWithToken(url, options, token)

  if (response.status === 401) {
    // Один повтор исходного запроса после обновления. Дальше — только редирект.
    token = await refreshAccessToken({ redirect })
    response = await requestWithToken(url, options, token)

    if (response.status === 401) {
      clearAccessToken()
      if (redirect) redirectToLogin()
      throw new Error('Сессия истекла. Войдите снова.')
    }
  }

  return parseResponse(response)
}
