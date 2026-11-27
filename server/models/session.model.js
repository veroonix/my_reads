const mongoose = require('mongoose')

// Коллекция активных сессий пользователей.
// В открытом виде refresh-токен не хранится — только его bcrypt-хеш.
const sessionSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'UserData',
            required: true,
            index: true,
        },
        refreshTokenHash: { type: String, required: true },
        userAgent: { type: String, default: '' },
        ip: { type: String, default: '' },
        createdAt: { type: Date, default: Date.now },
        lastUsedAt: { type: Date, default: Date.now },
        expiresAt: { type: Date, required: true },
        revokedAt: { type: Date, default: null },
        revokeReason: { type: String, default: null },
    },
    { collection: 'sessions' }
)

sessionSchema.index({ userId: 1, revokedAt: 1 })

const Session = mongoose.model('Session', sessionSchema)

module.exports = Session
