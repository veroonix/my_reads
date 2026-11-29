const jwt = require('jsonwebtoken')
const fs = require('fs')

// Загружаем публичный ключ из .env
const publicKey = fs.readFileSync(process.env.PUBLIC_KEY_PATH)

const verifyToken = (req, res, next) => {
    const authHeader = req.headers.authorization || ''

    if (!authHeader.startsWith('Bearer ')) {
        return res.sendStatus(401)
    }

    const token = authHeader.slice('Bearer '.length).trim()
    if (!token) return res.sendStatus(401)

    jwt.verify(token, publicKey, { algorithms: ['RS256'] }, (err, decoded) => {
        if (err || !decoded?.userId) {
            return res.sendStatus(401)
        }

        // Исторический контракт middleware; унификация на req.user.id — Этап 1.
        req.user = { userId: decoded.userId }
        next()
    })
}

module.exports = verifyToken
