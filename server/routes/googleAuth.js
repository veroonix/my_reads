const express = require('express')
const router = express.Router()
const User = require('../models/user.model')
const { googleLimiter } = require('../services/rateLimiter')
const { GoogleAuthError, verifyGoogleIdToken } = require('../services/googleAuthService')
const {
    cookieOptions,
    generateAccessToken,
    createSession,
} = require('../utils/tokens')
const { readString } = require('../utils/validation')

// Вход через Google Identity Services.
// Клиент присылает Google ID token, сервер проверяет его у Google
// и выдаёт собственные access/refresh-токены.
router.post('/auth/google', googleLimiter, async (req, res) => {
    const credential = readString((req.body || {}).credential, { min: 20, max: 8192 })
    if (!credential) {
        return res.status(400).json({ error: 'Не передан Google-токен', code: 'GOOGLE_TOKEN_MISSING' })
    }

    try {
        const profile = await verifyGoogleIdToken(credential)
        let user = await User.findOne({ googleId: profile.googleId })

        if (!user) {
            const byEmail = await User.findOne({ email: profile.email })

            if (byEmail) {
                if (byEmail.googleId && byEmail.googleId !== profile.googleId) {
                    return res.status(409).json({
                        error: 'С этим email уже связан другой Google-аккаунт',
                        code: 'GOOGLE_ACCOUNT_MISMATCH',
                    })
                }

                // Автоматически связываем только подтверждённый локальный аккаунт.
                if (!byEmail.isVerified) {
                    return res.status(409).json({
                        error: 'Аккаунт с таким email ещё не подтверждён. Войдите паролем или подтвердите email.',
                        code: 'ACCOUNT_LINK_REQUIRES_VERIFICATION',
                    })
                }

                if (!byEmail.googleId) {
                    byEmail.googleId = profile.googleId
                    await byEmail.save()
                }

                user = byEmail
            } else {
                try {
                    user = await User.create({
                        name: profile.name,
                        email: profile.email,
                        password: null,
                        googleId: profile.googleId,
                        isVerified: true,
                        verificationTokenHash: null,
                        verificationExpires: null,
                        verificationSentAt: null,
                    })
                } catch (error) {
                    // Параллельный первый вход мог уже создать пользователя.
                    if (error?.code === 11000) {
                        user = await User.findOne({ googleId: profile.googleId })
                    }
                    if (!user) throw error
                }
            }
        }

        const created = await createSession(user._id, req)
        if (!created) {
            return res.status(500).json({ error: 'Ошибка сервера' })
        }

        res.cookie('refreshToken', created.refreshToken, cookieOptions())
        return res.json({
            status: 'ok',
            accessToken: generateAccessToken(user._id, created.session),
        })
    } catch (error) {
        if (error instanceof GoogleAuthError) {
            return res.status(error.status).json({ error: error.message, code: error.code })
        }
        console.error('Ошибка входа через Google:', error)
        return res.status(500).json({ error: 'Ошибка сервера' })
    }
})

module.exports = router
