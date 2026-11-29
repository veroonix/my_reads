const AUTH_PATHS = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/check-email',
]

export function isAuthPath(pathname = '') {
  return AUTH_PATHS.some(path => pathname === path || pathname.startsWith(`${path}/`))
}

// Разрешаем возврат только на локальный путь текущего приложения.
export function getSafeReturnUrl(value, fallback = '/') {
  if (typeof value !== 'string') return fallback

  const candidate = value.trim()
  if (
    !candidate.startsWith('/') ||
    candidate.startsWith('//') ||
    candidate.includes('\\') ||
    Array.from(candidate).some(char => char.charCodeAt(0) < 32)
  ) {
    return fallback
  }

  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost'
    const url = new URL(candidate, base)

    if (url.origin !== base || isAuthPath(url.pathname)) return fallback

    return `${url.pathname}${url.search}${url.hash}`
  } catch (error) {
    return fallback
  }
}

export function buildLoginUrl(returnTo) {
  const safePath = getSafeReturnUrl(returnTo, '/')
  if (safePath === '/') return '/login'
  return `/login?returnUrl=${encodeURIComponent(safePath)}`
}
