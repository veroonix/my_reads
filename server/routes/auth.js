const express = require('express')
const router = express.Router()
const bcrypt = require('bcrypt')
const User = require('../models/user.model')
const { sendMail } = require('../services/mailer')
const templates = require('../services/mailTemplates')
const {
    loginLimiter,
    forgotLimiter,
    resendLimiter,
    resetLimiter,
    tokenLimiter,
} = require('../services/rateLimiter')
const {
    cookieOptions,
    clearCookieOptions,
    generateAccessToken,
    createSession,
    rotateSession,
    revokeAllSessions,
    generateOpaqueToken,
    hashOpaqueToken,
    verifyOpaqueToken,
    getClientInfo,
} = require('../utils/tokens')
const {
    readString,
    readName,
    readEmail,
    readPassword,
    readOpaqueToken,
} = require('../utils/validation')

const saltRounds = 10
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000'
const VERIFICATION_TTL = 24 * 60 * 60 * 1000
const RESET_TTL = 30 * 60 * 1000

function requireVerification() {
    return process.env.REQUIRE_EMAIL_VERIFICATION !== 'false'
}

async function safeSend(to, mail) {
    try {
        await sendMail({ to, ...mail })
    } catch (err) {
        console.error('Не удалось отправить письмо:', err.message)
    }
}

// Проверяет, отличается ли устройство от последней известной сессии,
// и отправляет предупреждение. Вызывается до создания новой сессии.
async function notifyNewDeviceIfNeeded(user, req) {
    const { userAgent, ip } = getClientInfo(req)
    const Session = require('../models/session.model')
    const lastSession = await Session.findOne({ userId: user._id }).sort({ createdAt: -1 })

    const isNewDevice = !lastSession || lastSession.userAgent !== userAgent || lastSession.ip !== ip
    if (isNewDevice && (userAgent || ip)) {
        await safeSend(user.email, templates.newDeviceMail(user.name, userAgent, ip))
    }
}

// Локальный вход: создаёт сессию, выставляет httpOnly refresh-cookie
// и возвращает access-токен.
async function issueSessionResponse(req, res, user) {
    const created = await createSession(user._id, req)
    if (!created) return res.status(500).json({ status: 'error', message: 'Ошибка сервера' })

    res.cookie('refreshToken', created.refreshToken, cookieOptions())
    return res.json({
        status: 'ok',
        accessToken: generateAccessToken(user._id, created.session),
    })
}

// --- Регистрация ---
router.post('/register', async (req, res) => {
    const body = req.body || {}
    const name = readName(body.name)
    const email = readEmail(body.email)
    const password = readPassword(body.password)

    if (!name || !email || !password) {
        return res.status(400).json({
            status: 'error',
            message: 'Укажите имя, корректный email и пароль не короче 8 символов',
        })
    }

    try {
        const existing = await User.findOne({ email }).select('_id')
        if (existing) {
            return res.status(409).json({ status: 'error', message: 'Email уже зарегистрирован' })
        }

        const hashedPassword = await bcrypt.hash(password, saltRounds)
        const verificationToken = generateOpaqueToken()
        const verificationTokenHash = await hashOpaqueToken(verificationToken)

        const user = await User.create({
            name,
            email,
            password: hashedPassword,
            isVerified: !requireVerification(),
            verificationTokenHash: requireVerification() ? verificationTokenHash : null,
            verificationExpires: requireVerification() ? new Date(Date.now() + VERIFICATION_TTL) : null,
            verificationSentAt: requireVerification() ? new Date() : null,
        })

        if (requireVerification()) {
            const link = `${CLIENT_URL}/verify-email?token=${verificationToken}`
            await safeSend(user.email, templates.verificationMail(user.name, link))

            // Пока email не подтверждён — не выдаём токены.
            return res.status(200).json({
                status: 'ok',
                message: 'На вашу почту отправлено письмо для подтверждения',
                requiresVerification: true,
            })
        }

        await safeSend(user.email, templates.welcomeMail(user.name))
        return issueSessionResponse(req, res, user)
    } catch (err) {
        if (err?.code === 11000) {
            return res.status(409).json({ status: 'error', message: 'Email уже зарегистрирован' })
        }
        console.error('Ошибка регистрации:', err)
        return res.status(500).json({ status: 'error', message: 'Ошибка сервера' })
    }
})

// --- Подтверждение email ---
router.post('/verify-email', resetLimiter, async (req, res) => {
    const token = readOpaqueToken((req.body || {}).token)
    if (!token) return res.status(400).json({ error: 'Некорректный токен' })

    try {
        const candidates = await User.find({
            verificationTokenHash: { $ne: null },
            verificationExpires: { $gt: new Date() },
        })

        let verifiedUser = null
        for (const candidate of candidates) {
            if (await verifyOpaqueToken(token, candidate.verificationTokenHash)) {
                verifiedUser = candidate
                break
            }
        }

        if (!verifiedUser) {
            return res.status(400).json({ error: 'Ссылка недействительна или истекла' })
        }

        verifiedUser.isVerified = true
        verifiedUser.verificationTokenHash = null
        verifiedUser.verificationExpires = null
        await verifiedUser.save()

        await safeSend(verifiedUser.email, templates.welcomeMail(verifiedUser.name))
        return res.json({ status: 'ok', message: 'Email подтверждён' })
    } catch (err) {
        console.error('Ошибка подтверждения email:', err)
        return res.status(500).json({ error: 'Ошибка сервера' })
    }
})

// --- Повторная отправка письма подтверждения ---
router.post('/resend-verification', resendLimiter, async (req, res) => {
    const email = readEmail((req.body || {}).email)
    if (!email) return res.status(400).json({ error: 'Некорректный email' })

    try {
        const user = await User.findOne({ email })
        if (!user) return res.json({ status: 'ok', message: 'Если аккаунт существует, письмо отправлено' })
        if (user.isVerified) return res.json({ status: 'ok', message: 'Email уже подтверждён' })

        const token = generateOpaqueToken()
        user.verificationTokenHash = await hashOpaqueToken(token)
        user.verificationExpires = new Date(Date.now() + VERIFICATION_TTL)
        user.verificationSentAt = new Date()
        await user.save()

        const link = `${CLIENT_URL}/verify-email?token=${token}`
        await safeSend(user.email, templates.verificationMail(user.name, link))
        return res.json({ status: 'ok', message: 'Если аккаунт существует, письмо отправлено' })
    } catch (err) {
        console.error('Ошибка повторной отправки:', err)
        return res.status(500).json({ error: 'Ошибка сервера' })
    }
})

// --- Логин ---
router.post('/login', loginLimiter, async (req, res) => {
    const body = req.body || {}
    const email = readEmail(body.email)
    // На входе проверяем только тип и длину: старые аккаунты могут иметь
    // пароль короче новых требований регистрации.
    const password = readString(body.password, { min: 1, max: 128 })

    if (!email || !password) {
        return res.status(400).json({ status: 'error', message: 'Проверьте email и пароль' })
    }

    try {
        const user = await User.findOne({ email })
        if (!user || !user.password) {
            return res.status(401).json({ status: 'error', message: 'Неверный email или пароль' })
        }

        const passwordMatch = await bcrypt.compare(password, user.password)
        if (!passwordMatch) {
            return res.status(401).json({ status: 'error', message: 'Неверный email или пароль' })
        }

        if (requireVerification() && !user.isVerified) {
            return res.status(403).json({
                status: 'error',
                message: 'Подтвердите email перед входом',
                code: 'EMAIL_NOT_VERIFIED',
            })
        }

        await notifyNewDeviceIfNeeded(user, req)
        return issueSessionResponse(req, res, user)
    } catch (err) {
        console.error('Ошибка входа:', err)
        return res.status(500).json({ status: 'error', message: 'Ошибка сервера' })
    }
})

// --- Обновление access-токена по refresh-cookie ---
router.post('/token', tokenLimiter, async (req, res) => {
    try {
        const refreshToken = req.cookies.refreshToken
        if (!refreshToken) return res.sendStatus(401)

        const tokens = await rotateSession(refreshToken, req)
        if (!tokens) {
            res.clearCookie('refreshToken', clearCookieOptions())
            return res.sendStatus(401)
        }

        res.cookie('refreshToken', tokens.refreshToken, cookieOptions())
        return res.json({ accessToken: tokens.accessToken })
    } catch (err) {
        console.error('Ошибка выдачи токена:', err)
        return res.status(500).json({ error: 'Ошибка сервера' })
    }
})

// --- Запрос на сброс пароля ---
router.post('/forgot-password', forgotLimiter, async (req, res) => {
    const email = readEmail((req.body || {}).email)
    if (!email) return res.status(400).json({ error: 'Некорректный email' })

    try {
        const user = await User.findOne({ email })

        // Всегда один и тот же ответ — не раскрываем наличие аккаунта.
        if (user) {
            const token = generateOpaqueToken()
            user.resetPasswordTokenHash = await hashOpaqueToken(token)
            user.resetPasswordExpires = new Date(Date.now() + RESET_TTL)
            await user.save()

            const link = `${CLIENT_URL}/reset-password?token=${token}`
            await safeSend(user.email, templates.resetPasswordMail(user.name, link))
        }

        return res.json({ status: 'ok', message: 'Если аккаунт существует, письмо отправлено' })
    } catch (err) {
        console.error('Ошибка запроса сброса пароля:', err)
        return res.status(500).json({ error: 'Ошибка сервера' })
    }
})

// --- Сброс пароля ---
router.post('/reset-password', resetLimiter, async (req, res) => {
    const body = req.body || {}
    const token = readOpaqueToken(body.token)
    const password = readPassword(body.password)

    if (!token || !password) {
        return res.status(400).json({ error: 'Укажите корректный токен и пароль не короче 8 символов' })
    }

    try {
        const candidates = await User.find({
            resetPasswordTokenHash: { $ne: null },
            resetPasswordExpires: { $gt: new Date() },
        })

        let user = null
        for (const candidate of candidates) {
            if (await verifyOpaqueToken(token, candidate.resetPasswordTokenHash)) {
                user = candidate
                break
            }
        }

        if (!user) {
            return res.status(400).json({ error: 'Ссылка недействительна или истекла' })
        }

        user.password = await bcrypt.hash(password, saltRounds)
        user.resetPasswordTokenHash = null
        user.resetPasswordExpires = null
        user.passwordChangedAt = new Date()
        await user.save()

        // Все активные refresh-сессии и их семьи становятся недействительными.
        await revokeAllSessions(user._id, 'password-reset')

        await safeSend(user.email, templates.passwordChangedMail(user.name))
        return res.json({ status: 'ok', message: 'Пароль изменён' })
    } catch (err) {
        console.error('Ошибка сброса пароля:', err)
        return res.status(500).json({ error: 'Ошибка сервера' })
    }
})

module.exports = router
