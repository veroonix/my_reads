const fetch = require('node-fetch')

const GOOGLE_BOOKS_API = 'https://www.googleapis.com'
const API_KEY = process.env.GOOGLE_BOOKS_API_KEY || process.env.REACT_APP_GOOGLE_BOOKS_API_KEY

// Ошибка внешнего сервиса с HTTP-статусом, который можно вернуть клиенту.
class GoogleBooksError extends Error {
    constructor(message, { status = 502, reason = null } = {}) {
        super(message)
        this.name = 'GoogleBooksError'
        this.status = status
        this.reason = reason
    }
}

function isConfigured() {
    return Boolean(API_KEY)
}

function readReason(data, response) {
    return data?.error?.errors?.[0]?.reason
        || data?.error?.message
        || `HTTP ${response.status}`
}

async function requestGoogleJson(url, label) {
    let response

    try {
        response = await fetch(url)
    } catch (error) {
        console.error(`[GOOGLE BOOKS] ${label}: сетевая ошибка:`, error.message)
        throw new GoogleBooksError('Внешний сервис книг временно недоступен', {
            status: 502,
            reason: 'network_error',
        })
    }

    let data = null
    try {
        data = await response.json()
    } catch (error) {
        data = null
    }

    if (!response.ok || data?.error) {
        const reason = readReason(data, response)
        console.error(`[GOOGLE BOOKS] ${label}:`, reason)

        if (response.status === 404) {
            throw new GoogleBooksError('Книга не найдена', { status: 404, reason })
        }

        throw new GoogleBooksError('Внешний сервис книг временно недоступен', {
            status: 502,
            reason,
        })
    }

    return data
}

function escapeQueryPhrase(value) {
    return String(value).replace(/"/g, '\\"')
}

// Обычный пользовательский запрос ищем по названию и автору.
// Если операторы уже переданы явно, не переписываем запрос.
function buildSearchQuery(query) {
    const trimmed = String(query || '').trim()
    if (!trimmed) return ''

    if (/(?:intitle|inauthor)\s*:/i.test(trimmed)) return trimmed

    const phrase = escapeQueryPhrase(trimmed)

    // Числовые названия вроде «1984» нельзя искать в авторе:
    // иначе Google Books находит годы рождения и названия организаций.
    if (/^\d+$/.test(trimmed)) {
        return `intitle:"${phrase}"`
    }

    return `intitle:"${phrase}" OR inauthor:"${phrase}"`
}

// Google Books возвращает 0 для кириллического OR-запроса вида
// intitle:"Война и мир" OR inauthor:"Война и мир".
// Поэтому после основного запроса пробуем точный поиск только по названию.
function buildSearchQueries(query) {
    const trimmed = String(query || '').trim()
    if (!trimmed) return []
    if (/(?:intitle|inauthor)\s*:/i.test(trimmed)) return [trimmed]

    const primary = buildSearchQuery(trimmed)
    if (/^\d+$/.test(trimmed)) return [primary]

    const phrase = escapeQueryPhrase(trimmed)
    return [primary, `intitle:"${phrase}"`]
}

function buildParamsForQuery(q, { maxResults = 40, langRestrict = 'ru' } = {}) {
    const params = new URLSearchParams()
    params.set('q', q)
    params.set('printType', 'books')
    params.set('maxResults', String(Math.min(Number(maxResults) || 40, 40)))
    if (langRestrict) params.set('langRestrict', langRestrict)
    if (API_KEY) params.set('key', API_KEY)
    return params
}

function buildSearchParams(query, options) {
    return buildParamsForQuery(buildSearchQuery(query), options)
}

function buildSearchUrl(query, options) {
    return `${GOOGLE_BOOKS_API}/books/v1/volumes?${buildSearchParams(query, options).toString()}`
}

async function searchVolumes(query, options = {}) {
    if (!isConfigured()) {
        throw new GoogleBooksError('Поиск по Google Books недоступен: не задан API-ключ', {
            status: 503,
            reason: 'missing_api_key',
        })
    }

    for (const q of buildSearchQueries(query)) {
        const url = `${GOOGLE_BOOKS_API}/books/v1/volumes?${buildParamsForQuery(q, options).toString()}`
        const data = await requestGoogleJson(url, 'search')
        if (data.items?.length) return data.items
    }

    return []
}

async function getVolume(volumeId) {
    if (!isConfigured()) {
        throw new GoogleBooksError('Данные книги недоступны: не задан API-ключ', {
            status: 503,
            reason: 'missing_api_key',
        })
    }

    const params = new URLSearchParams({ key: API_KEY })
    return requestGoogleJson(
        `${GOOGLE_BOOKS_API}/books/v1/volumes/${encodeURIComponent(volumeId)}?${params.toString()}`,
        'volume'
    )
}

module.exports = {
    GoogleBooksError,
    isConfigured,
    buildSearchQuery,
    buildSearchQueries,
    buildSearchParams,
    buildSearchUrl,
    searchVolumes,
    getVolume,
}
