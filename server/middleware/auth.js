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

        // Канонический контракт: идентичность только из проверенного JWT.
        req.user = {
            id: decoded.userId,
            sessionId: decoded.sid || null,
            familyId: decoded.fid || null,
        }
        next()
    })
}

module.exports = verifyToken
