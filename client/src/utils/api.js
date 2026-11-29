// Единственный источник базового префикса API на клиенте.
export const API_BASE = (process.env.REACT_APP_API_BASE || '/api/v1').replace(/\/+$/, '')

export function apiUrl(path = '') {
  if (!path) return API_BASE
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`
}

// Запросы к публичным эндпоинтам: не требуют access-токена и не запускают silent refresh.
export async function publicFetch(path, options = {}) {
  const response = await fetch(apiUrl(path), options)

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
      data?.error || data?.message || `Ошибка запроса: ${response.status}`
    )
    requestError.status = response.status
    requestError.data = data
    throw requestError
  }

  return data
}
