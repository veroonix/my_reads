const express = require('express')
const app = express()
const cors = require('cors')
const mongoose = require('mongoose')
const User = require('./models/user.model')
require('dotenv').config()
const cookieParser = require('cookie-parser')
app.use(cookieParser())
const bcrypt = require('bcrypt')
const saltRounds = 10

// Express
app.use(cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:3000',
    credentials: true,
    allowedHeaders: [
        'Content-Type',
        'Authorization',
        'Accept',
        'X-Requested-With',
    ],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
}))
app.use(express.json())

const bookSearchRoute = require('./routes/booksSearch')
const bookAddRoute = require('./routes/Books')
const reviewsRoute = require('./routes/reviews')
const sessionsRoute = require('./routes/sessions')
const verifyToken = require('./middleware/auth')
const Session = require('./models/session.model')

const {
    cookieOptions,
    generateAccessToken,
    createSession,
    findActiveSession,
    rotateSession,
    revokeSession,
    revokeAllSessions,
} = require('./utils/tokens')

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/book-app'
mongoose.connect(MONGO_URI)

// Подключаем маршруты
app.use('/api', bookSearchRoute)
app.use('/api', bookAddRoute)
app.use('/api', reviewsRoute)
app.use('/api', sessionsRoute)

// Регистрация: refresh-токен отдаётся только в httpOnly cookie.
app.post('/api/register', async (req, res) => {
    try {
        const hashedPassword = await bcrypt.hash(req.body.password, saltRounds)
        const user = await User.create({
            name: req.body.name,
            email: req.body.email,
            password: hashedPassword,
        })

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

// Аутентификация: refresh-токен отдаётся только в httpOnly cookie.
app.post('/api/login', async (req, res) => {
    try {
        const user = await User.findOne({ email: req.body.email })
        if (!user) {
            console.warn('Пользователь не найден:', req.body.email)
            return res.status(404).json({ status: 'error', message: 'Пользователь не найден' })
        }

        const passwordMatch = await bcrypt.compare(req.body.password, user.password)
        if (!passwordMatch) {
            console.warn('Неверный пароль для:', req.body.email)
            return res.status(401).json({ status: 'error', message: 'Неверный пароль' })
        }

        const { refreshToken } = await createSession(user._id, req)
        res.cookie('refreshToken', refreshToken, cookieOptions())

        return res.json({
            status: 'ok',
            accessToken: generateAccessToken(user._id),
        })
    } catch (err) {
        console.error(err)
        return res.status(500).json({ status: 'error', message: 'Ошибка сервера' })
    }
})

// Обновление access-токена по refresh-токену из cookie.
// При успехе выполняется ротация refresh-токена.
app.post('/api/token', async (req, res) => {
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

// Профиль текущего пользователя
app.get('/api/me', verifyToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.userId).select('name email createdAt')
        if (!user) return res.status(404).json({ message: 'Пользователь не найден' })
        return res.json(user)
    } catch (err) {
        console.error(err)
        return res.status(500).json({ message: 'Ошибка сервера' })
    }
})

const PORT = process.env.PORT || 1337
app.listen(PORT, () => {
    console.log(`Server started at ${PORT}`)
})
