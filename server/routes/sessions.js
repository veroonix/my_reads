const express = require('express')
const router = express.Router()
const verifyToken = require('../middleware/auth')
const requireVerified = require("../middleware/requireVerified");
const Session = require('../models/session.model')
const {
    findActiveSession,
    revokeSession,
    revokeAllSessions,
    serializeSession,
} = require('../utils/tokens')

// Активные сессии пользователя
router.get('/sessions', verifyToken, requireVerified, async (req, res) => {
    try {
        const sessions = await Session.find({
            userId: req.user.userId,
            revokedAt: null,
            expiresAt: { $gt: new Date() },
        }).sort({ lastUsedAt: -1 })

        const currentHash = req.cookies.refreshToken
        const current = currentHash ? await findActiveSession(currentHash) : null

        return res.json(sessions.map(s => ({
            ...serializeSession(s),
            current: !!current && current._id.equals(s._id),
        })))
    } catch (err) {
        console.error('Ошибка получения сессий:', err)
        return res.status(500).json({ message: 'Ошибка сервера' })
    }
})

// Выход из текущей сессии
router.post('/logout', async (req, res) => {
    try {
        const refreshToken = req.cookies.refreshToken
        const session = refreshToken ? await findActiveSession(refreshToken) : null
        await revokeSession(session, 'logout')
        res.clearCookie('refreshToken', { path: '/api' })
        return res.json({ message: 'Выход выполнен' })
    } catch (err) {
        console.error('Ошибка выхода:', err)
        return res.status(500).json({ message: 'Ошибка сервера' })
    }
})

// Выход со всех устройств. Требует access-токен.
router.post('/logout-all', verifyToken, requireVerified, async (req, res) => {
    try {
        await revokeAllSessions(req.user.userId, 'logout-all')
        res.clearCookie('refreshToken', { path: '/api' })
        return res.json({ message: 'Все сессии завершены' })
    } catch (err) {
        console.error('Ошибка отзыва сессий:', err)
        return res.status(500).json({ message: 'Ошибка сервера' })
    }
})

// Отзыв конкретной сессии
router.delete('/sessions/:id', verifyToken, requireVerified, async (req, res) => {
    try {
        const session = await Session.findOne({
            _id: req.params.id,
            userId: req.user.userId,
        })
        if (!session) return res.status(404).json({ message: 'Сессия не найдена' })

        await revokeSession(session, 'revoked-by-user')
        return res.json({ message: 'Сессия завершена' })
    } catch (err) {
        console.error('Ошибка отзыва сессии:', err)
        return res.status(500).json({ message: 'Ошибка сервера' })
    }
})

module.exports = router
