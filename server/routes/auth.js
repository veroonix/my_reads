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
    generateAccessToken,
    createSession,
    rotateSession,
    findActiveSession,
    revokeAllSessions,
    generateOpaqueToken,
    hashOpaqueToken,
    verifyOpaqueToken,
    getClientInfo,
} = require('../utils/tokens')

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

// --- Регистрация ---
router.post('/register', async (req, res) => {
    try {
        const hashedPassword = await bcrypt.hash(req.body.password, saltRounds)
        const verificationToken = generateOpaqueToken()
        const verificationTokenHash = await hashOpaqueToken(verificationToken)

        const user = await User.create({
            name: req.body.name,
            email: req.body.email,
            password: hashedPassword,
            isVerified: !requireVerification(),
            verificationTokenHash: requireVerification() ? verificationTokenHash : null,
            verificationExpires: requireVerification() ? new Date(Date.now() + VERIFICATION_TTL) : null,
            verificationSentAt: requireVerification() ? new Date() : null,
        })

        if (requireVerification()) {
            const link = `${CLIENT_URL}/verify-email?token=${verificationToken}`
            await safeSend(user.email, templates.verificationMail(user.name, link))
        } else {
            await safeSend(user.email, templates.welcomeMail(user.name))
        }

        // Пока email не подтверждён — не выдаём токены и не авторизуем пользователя.
        if (requireVerification()) {
            return res.status(200).json({
                status: 'ok',
                message: 'На вашу почту отправлено письмо для подтверждения',
                requiresVerification: true,
            })
        }

        const { refreshToken } = await createSession(user._id, req)
        res.cookie('refreshToken', refreshToken, cookieOptions())

        return res.status(200).json({
            status: 'ok',
            accessToken: generateAccessToken(user._id),
        })
    } catch (err) {
        console.error(err)
        return res.status(400).json({ status: 'error', error: 'Duplicate email' })
    }
})

// --- Подтверждение email ---
router.post('/verify-email', resetLimiter, async (req, res) => {
    try {
        const { token } = req.body
        if (!token) return res.status(400).json({ error: 'Не указан токен' })

        const user = await User.findOne({
            verificationTokenHash: { $ne: null },
            verificationExpires: { $gt: new Date() },
        })

        let verifiedUser = null
        if (user) {
            const candidates = await User.find({
                verificationTokenHash: { $ne: null },
                verificationExpires: { $gt: new Date() },
            })
            for (const candidate of candidates) {
                if (await verifyOpaqueToken(token, candidate.verificationTokenHash)) {
                    verifiedUser = candidate
                    break
                }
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
        console.error(err)
        return res.status(500).json({ error: 'Ошибка сервера' })
    }
})

// --- Повторная отправка письма подтверждения ---
router.post('/resend-verification', resendLimiter, async (req, res) => {
    try {
        const { email } = req.body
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
        console.error(err)
        return res.status(500).json({ error: 'Ошибка сервера' })
    }
})

// --- Логин ---
router.post('/login', loginLimiter, async (req, res) => {
    try {
        const user = await User.findOne({ email: req.body.email })
        if (!user) {
            return res.status(404).json({ status: 'error', message: 'Пользователь не найден' })
        }

        const passwordMatch = await bcrypt.compare(req.body.password, user.password)
        if (!passwordMatch) {
            return res.status(401).json({ status: 'error', message: 'Неверный пароль' })
        }

        if (requireVerification() && !user.isVerified) {
            return res.status(403).json({
                status: 'error',
                message: 'Подтвердите email перед входом',
                code: 'EMAIL_NOT_VERIFIED',
            })
        }

        const { userAgent, ip } = getClientInfo(req)
        const lastSession = await require('../models/session.model')
            .findOne({ userId: user._id })
            .sort({ createdAt: -1 })

        const isNewDevice = !lastSession || lastSession.userAgent !== userAgent || lastSession.ip !== ip

        const { refreshToken } = await createSession(user._id, req)
        res.cookie('refreshToken', refreshToken, cookieOptions())

        if (isNewDevice && (userAgent || ip)) {
            await safeSend(user.email, templates.newDeviceMail(user.name, userAgent, ip))
        }

        return res.json({
            status: 'ok',
            accessToken: generateAccessToken(user._id),
        })
    } catch (err) {
        console.error(err)
        return res.status(500).json({ status: 'error', message: 'Ошибка сервера' })
    }
})

// --- Обновление access-токена ---
router.post('/token', tokenLimiter, async (req, res) => {
    const refreshToken = req.cookies.refreshToken
    if (!refreshToken) return res.sendStatus(401)

    try {
        const tokens = await rotateSession(refreshToken, req)
        if (!tokens) return res.sendStatus(401)

        res.cookie('refreshToken', tokens.refreshToken, cookieOptions())
        return res.json({ accessToken: tokens.accessToken })
    } catch (err) {
        console.error('Ошибка обновления токена:', err)
        return res.status(500).json({ message: 'Ошибка сервера' })
    }
})

// --- Запрос на сброс пароля ---
router.post('/forgot-password', forgotLimiter, async (req, res) => {
    try {
        const { email } = req.body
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
        console.error(err)
        return res.status(500).json({ error: 'Ошибка сервера' })
    }
})

// --- Сброс пароля ---
router.post('/reset-password', resetLimiter, async (req, res) => {
    try {
        const { token, password } = req.body
        if (!token || !password) {
            return res.status(400).json({ error: 'Укажите токен и новый пароль' })
        }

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

        // Все активные refresh-сессии должны стать недействительными.
        await revokeAllSessions(user._id, 'password-reset')

        await safeSend(user.email, templates.passwordChangedMail(user.name))
        return res.json({ status: 'ok', message: 'Пароль изменён' })
    } catch (err) {
        console.error(err)
        return res.status(500).json({ error: 'Ошибка сервера' })
    }
})

module.exports = router
