const express = require('express')
const app = express()
const cors = require('cors')
const mongoose = require('mongoose')
const User = require('./models/user.model')
require('dotenv').config()
const cookieParser = require('cookie-parser')
app.use(cookieParser())

// nginx передаёт X-Forwarded-For — доверяем одному прокси для корректного rate limiting.
app.set('trust proxy', 1)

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

const authRoute = require('./routes/auth')
const bookSearchRoute = require('./routes/booksSearch')
const bookAddRoute = require('./routes/Books')
const reviewsRoute = require('./routes/reviews')
const sessionsRoute = require('./routes/sessions')
const verifyToken = require('./middleware/auth')
const requireVerified = require('./middleware/requireVerified')
const { apiLimiter } = require('./services/rateLimiter')

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/book-app'
mongoose.connect(MONGO_URI)

app.use('/api', apiLimiter)

// Публичные маршруты аутентификации (логин/регистрация/сброс и т.д.)
app.use('/api', authRoute)

// Защищённые маршруты
app.use('/api', bookSearchRoute)
app.use('/api', bookAddRoute)
app.use('/api', reviewsRoute)
app.use('/api', sessionsRoute)

app.get('/api/me', verifyToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.userId).select('name email createdAt isVerified')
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
