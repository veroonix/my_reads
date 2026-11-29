const mongoose = require('mongoose')

// Строгие функции чтения пользовательских значений.
// Каждая функция принимает только ожидаемый скалярный тип и не пропускает
// объекты/массивы, чтобы в фильтры MongoDB не попадали операторы $ne/$gt и т.п.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const BOOK_STATUSES = ['planned', 'reading', 'finished', 'favourites']

function readString(value, { min = 1, max = 256 } = {}) {
    if (typeof value !== 'string') return null
    const trimmed = value.trim()
    if (trimmed.length < min || trimmed.length > max) return null
    return trimmed
}

// Отличает "поле не передано" (undefined) от "передано и невалидно" (null).
function readOptionalString(value, options) {
    if (value === undefined || value === null || value === '') return undefined
    const result = readString(value, options)
    return result === null ? null : result
}

function readEmail(value) {
    const email = readString(value, { min: 3, max: 254 })
    if (!email || !EMAIL_RE.test(email)) return null
    return email.toLowerCase()
}

function readPassword(value) {
    return readString(value, { min: 8, max: 128 })
}

function readName(value) {
    return readString(value, { min: 2, max: 100 })
}

function readBookId(value) {
    return readString(value, { min: 1, max: 128 })
}

// workId формируется сервером как work_ + SHA-1 от нормализованных названия и авторов.
function readWorkId(value) {
    if (typeof value !== 'string') return null
    const workId = value.trim()
    return /^work_[a-f0-9]{40}$/.test(workId) ? workId : null
}

function readStatus(value) {
    if (typeof value !== 'string') return null
    return BOOK_STATUSES.includes(value) ? value : null
}

// 0 означает "оценку не указали" и не сохраняется.
function readOptionalRating(value) {
    if (value === undefined || value === null || value === 0) return undefined
    if (typeof value !== 'number' || !Number.isInteger(value)) return null
    if (value < 1 || value > 5) return null
    return value
}

function readReviewText(value) {
    if (value === undefined || value === null) return ''
    return readString(value, { min: 0, max: 5000 })
}

function readHttpUrl(value) {
    if (value === undefined || value === null || value === '') return ''
    const raw = readString(value, { min: 1, max: 2048 })
    if (!raw) return null
    try {
        const url = new URL(raw)
        if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
        return raw
    } catch (error) {
        return null
    }
}

function readObjectId(value) {
    if (typeof value !== 'string') return null
    const id = value.trim()
    if (!mongoose.isValidObjectId(id)) return null
    return id
}

// Одноразовые токены email/сброса пароля: 32 случайных байта в hex.
function readOpaqueToken(value) {
    if (typeof value !== 'string') return null
    return /^[a-f0-9]{64}$/.test(value) ? value : null
}

module.exports = {
    readString,
    readOptionalString,
    readEmail,
    readPassword,
    readName,
    readBookId,
    readWorkId,
    readStatus,
    readOptionalRating,
    readReviewText,
    readHttpUrl,
    readObjectId,
    readOpaqueToken,
}
