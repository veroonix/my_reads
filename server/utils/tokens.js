const fs = require('fs')
const crypto = require('crypto')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcrypt')
const mongoose = require('mongoose')
const Session = require('../models/session.model')
const TokenFamily = require('../models/tokenFamily.model')

const privateKey = fs.readFileSync(process.env.PRIVATE_KEY_PATH)
const refreshTokenKey = fs.readFileSync(process.env.REFRESHTOKEN_KEY_PATH)

const ACCESS_TTL = '15m'
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000

// Cookie выставляется на /api, поэтому доступна и для /api/v1/token.
const COOKIE_PATH = '/api'

function cookieOptions() {
    return {
        httpOnly: true,
        secure: process.env.COOKIE_SECURE === 'true',
        sameSite: process.env.COOKIE_SAME_SITE === 'none' ? 'none' : 'lax',
        path: COOKIE_PATH,
        maxAge: REFRESH_TTL_MS,
    }
}

function clearCookieOptions() {
    return {
        httpOnly: true,
        secure: process.env.COOKIE_SECURE === 'true',
        sameSite: process.env.COOKIE_SAME_SITE === 'none' ? 'none' : 'lax',
        path: COOKIE_PATH,
    }
}

function getClientInfo(req) {
    return {
        userAgent: (req.headers['user-agent'] || '').slice(0, 500),
        ip: (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(),
    }
}

function generateAccessToken(userId, session = null) {
    const payload = { userId: String(userId) }

    // Стабильные идентификаторы сессии и семьи доступны обработчикам через req.user.
    if (session?._id) payload.sid = String(session._id)
    if (session?.familyId) payload.fid = String(session.familyId)
    if (session?.tokenId) payload.jti = session.tokenId

    return jwt.sign(payload, privateKey, { algorithm: 'RS256', expiresIn: ACCESS_TTL })
}

function generateRefreshToken({ userId, sessionId, familyId, tokenId }) {
    return jwt.sign(
        {
            userId: String(userId),
            sid: String(sessionId),
            fid: String(familyId),
            jti: tokenId,
        },
        refreshTokenKey,
        { algorithm: 'HS256', expiresIn: '7d' }
    )
}

function decodeRefreshToken(refreshToken) {
    if (!refreshToken || typeof refreshToken !== 'string') return null
    try {
        return jwt.verify(refreshToken, refreshTokenKey, { algorithms: ['HS256'] })
    } catch (err) {
        return null
    }
}

async function createFamily(userId) {
    return TokenFamily.create({
        userId,
        status: 'active',
        createdAt: new Date(),
        lastRotatedAt: new Date(),
    })
}

// Создаёт новую refresh-сессию. Если передана семья — продолжает её цепочку.
// Возвращает null, если семья уже отозвана.
async function createSession(userId, req, { familyId = null, rotatedFrom = null } = {}) {
    let family = null

    if (familyId) {
        family = await TokenFamily.findOne({ _id: familyId, userId })
        if (!family || family.status !== 'active') return null
    } else {
        family = await createFamily(userId)
    }

    const sessionId = new mongoose.Types.ObjectId()
    const tokenId = crypto.randomBytes(24).toString('hex')
    const refreshToken = generateRefreshToken({
        userId,
        sessionId,
        familyId: family._id,
        tokenId,
    })
    const refreshTokenHash = await bcrypt.hash(refreshToken, 10)
    const { userAgent, ip } = getClientInfo(req)

    const session = await Session.create({
        _id: sessionId,
        userId,
        familyId: family._id,
        tokenId,
        refreshTokenHash,
        userAgent,
        ip,
        createdAt: new Date(),
        lastUsedAt: new Date(),
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
        revokedAt: null,
        revokeReason: null,
        usedAt: null,
        rotatedFrom,
    })

    return { refreshToken, session, family }
}

// Ищет сессию по refresh-токену. Новые токены содержат jti и ищутся напрямую;
// для токенов, выданных до Этапа 1, сохраняется перебор активных сессий по хешу.
async function findSessionByToken(refreshToken) {
    const decoded = decodeRefreshToken(refreshToken)
    if (!decoded?.userId) return { decoded: null, session: null }

    let session = null

    if (decoded.jti) {
        session = await Session.findOne({
            tokenId: decoded.jti,
            userId: decoded.userId,
        })
    } else {
        const candidates = await Session.find({
            userId: decoded.userId,
            revokedAt: null,
            usedAt: null,
            expiresAt: { $gt: new Date() },
        })

        for (const candidate of candidates) {
            if (await bcrypt.compare(refreshToken, candidate.refreshTokenHash)) {
                session = candidate
                break
            }
        }
    }

    if (!session) return { decoded, session: null }

    const hashMatches = await bcrypt.compare(refreshToken, session.refreshTokenHash)
    if (!hashMatches) return { decoded, session: null }

    return { decoded, session }
}

// Только активная сессия: не отозвана, не использована и не истекла.
async function findActiveSession(refreshToken) {
    const { session } = await findSessionByToken(refreshToken)
    if (!session) return null
    if (session.revokedAt || session.usedAt) return null
    if (session.expiresAt <= new Date()) return null
    return session
}

// Атомарно отзывает всю семью. Уже отозванные сессии не трогаем.
async function revokeTokenFamily(familyId, reason = 'family-revoked') {
    if (!familyId) return

    await TokenFamily.updateOne(
        { _id: familyId, status: 'active' },
        { $set: { status: 'revoked', revokedAt: new Date(), revokeReason: reason } }
    )

    await Session.updateMany(
        { familyId, revokedAt: null },
        { $set: { revokedAt: new Date(), revokeReason: reason } }
    )
}

// Ротация refresh-токена.
// 1. Проверяем подпись и хеш.
// 2. Атомарно помечаем старый токен использованным (защита от гонок).
// 3. Создаём новый токен в той же семье.
// Повторное использование старого токена отзывает всю семью.
async function rotateSession(refreshToken, req) {
    const { session } = await findSessionByToken(refreshToken)
    if (!session) return null

    if (session.revokedAt || session.usedAt) {
        // Токен уже ротирован — это признак кражи/повторного использования.
        if (session.revokeReason === 'rotation' && session.familyId) {
            await revokeTokenFamily(session.familyId, 'refresh-token-reuse')
        }
        return null
    }

    if (session.expiresAt <= new Date()) return null

    const claimed = await Session.findOneAndUpdate(
        { _id: session._id, revokedAt: null, usedAt: null },
        {
            $set: {
                usedAt: new Date(),
                revokedAt: new Date(),
                revokeReason: 'rotation',
                lastUsedAt: new Date(),
            },
        },
        { new: true }
    )

    if (!claimed) {
        // Параллельный запрос успел ротировать тот же токен.
        if (session.familyId) await revokeTokenFamily(session.familyId, 'refresh-token-reuse')
        return null
    }

    const created = await createSession(claimed.userId, req, {
        familyId: claimed.familyId,
        rotatedFrom: claimed._id,
    })

    if (!created) {
        if (claimed.familyId) await revokeTokenFamily(claimed.familyId, 'family-revoked')
        return null
    }

    await Session.updateOne(
        { _id: claimed._id },
        { $set: { rotatedTo: created.session._id } }
    )

    await TokenFamily.updateOne(
        { _id: created.family._id },
        { $set: { lastRotatedAt: new Date() } }
    )

    return {
        accessToken: generateAccessToken(claimed.userId, created.session),
        refreshToken: created.refreshToken,
        session: created.session,
    }
}

async function revokeSession(session, reason = 'logout') {
    if (!session || session.revokedAt) return
    session.revokedAt = new Date()
    session.revokeReason = reason
    await session.save()
}

async function revokeAllSessions(userId, reason = 'logout-all') {
    const familyIds = await Session.distinct('familyId', { userId, familyId: { $ne: null } })

    if (familyIds.length > 0) {
        await TokenFamily.updateMany(
            { _id: { $in: familyIds }, status: 'active' },
            { $set: { status: 'revoked', revokedAt: new Date(), revokeReason: reason } }
        )
    }

    await Session.updateMany(
        { userId, revokedAt: null },
        { $set: { revokedAt: new Date(), revokeReason: reason } }
    )
}

function serializeSession(session) {
    return {
        id: session._id,
        userAgent: session.userAgent,
        ip: session.ip,
        createdAt: session.createdAt,
        lastUsedAt: session.lastUsedAt,
        expiresAt: session.expiresAt,
        current: false, // клиент отметит текущую сессию сам по пользовательским данным
    }
}

// Одноразовые токены для подтверждения email и сброса пароля.
// В БД хранится только bcrypt-хеш, открытый токен уходит в письме.
function generateOpaqueToken() {
    return crypto.randomBytes(32).toString('hex')
}

function hashOpaqueToken(token) {
    return bcrypt.hash(token, 10)
}

function verifyOpaqueToken(token, hash) {
    if (!token || !hash) return Promise.resolve(false)
    return bcrypt.compare(token, hash)
}

module.exports = {
    cookieOptions,
    clearCookieOptions,
    getClientInfo,
    generateAccessToken,
    generateOpaqueToken,
    hashOpaqueToken,
    verifyOpaqueToken,
    createSession,
    findActiveSession,
    rotateSession,
    revokeSession,
    revokeAllSessions,
    serializeSession,
}
