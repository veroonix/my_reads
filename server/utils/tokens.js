const fs = require('fs')
const crypto = require('crypto')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcrypt')
const Session = require('../models/session.model')

const privateKey = fs.readFileSync(process.env.PRIVATE_KEY_PATH)
const refreshTokenKey = fs.readFileSync(process.env.REFRESHTOKEN_KEY_PATH)

const ACCESS_TTL = '15m'
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000


function cookieOptions() {
    return {
        httpOnly: true,
        secure: process.env.COOKIE_SECURE === 'true',
        sameSite: process.env.COOKIE_SAME_SITE === 'none' ? 'none' : 'lax',
        path: '/api',
        maxAge: REFRESH_TTL_MS,
       
    }
}

function getClientInfo(req) {
    return {
        userAgent: (req.headers['user-agent'] || '').slice(0, 500),
        ip: (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(),
    }
}

function generateAccessToken(userId) {
    return jwt.sign({ userId }, privateKey, { algorithm: 'RS256', expiresIn: ACCESS_TTL })
}

function generateRefreshToken(userId) {
    return jwt.sign({ userId }, refreshTokenKey, { algorithm: 'HS256', expiresIn: '7d' })
}

async function createSession(userId, req) {
    const refreshToken = generateRefreshToken(userId)
    const refreshTokenHash = await bcrypt.hash(refreshToken, 10)
    const { userAgent, ip } = getClientInfo(req)

    const session = await Session.create({
        userId,
        refreshTokenHash,
        userAgent,
        ip,
        createdAt: new Date(),
        lastUsedAt: new Date(),
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
        revokedAt: null,
        revokeReason: null,
    })

    return { refreshToken, session }
}

// Проверяет refresh-токен: ищет активную сессию по хешу и срокам.
async function findActiveSession(refreshToken) {
    if (!refreshToken) return null

    let decoded
    try {
        decoded = jwt.verify(refreshToken, refreshTokenKey, { algorithms: ['HS256'] })
    } catch (err) {
        return null
    }

    const candidates = await Session.find({
        userId: decoded.userId,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
    })

    for (const session of candidates) {
        if (await bcrypt.compare(refreshToken, session.refreshTokenHash)) {
            return session
        }
    }

    return null
}

// Ротация: старая сессия отзывается, создаётся новая пара и новая сессия.
async function rotateSession(refreshToken, req) {
    const session = await findActiveSession(refreshToken)
    if (!session) return null

    session.revokedAt = new Date()
    session.revokeReason = 'rotation'
    await session.save()

    const rotated = await createSession(session.userId, req)
    return {
        accessToken: generateAccessToken(session.userId),
        refreshToken: rotated.refreshToken,
    }
}

async function revokeSession(session, reason = 'logout') {
    if (!session || session.revokedAt) return
    session.revokedAt = new Date()
    session.revokeReason = reason
    await session.save()
}

async function revokeAllSessions(userId, reason = 'logout-all') {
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
    ACCESS_TTL,
    REFRESH_TTL_MS,
    cookieOptions,
    getClientInfo,
    generateAccessToken,
    generateRefreshToken,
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
