const mongoose = require('mongoose')

// Коллекция refresh-сессий пользователей.
// В открытом виде refresh-токен не хранится — только его bcrypt-хеш.
// tokenId попадает в JWT (claim jti) и позволяет найти сессию без перебора хешей.
const sessionSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'UserData',
            required: true,
            index: true,
        },
        // Семья refresh-токенов. У сессий, созданных до Этапа 1, поле может быть пустым.
        familyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'TokenFamily',
            default: null,
            index: true,
        },
        // Стабильный идентификатор конкретного refresh-токена (jti).
        // Без default: старые сессии не попадают в sparse unique index с null.
        tokenId: { type: String },
        refreshTokenHash: { type: String, required: true },
        userAgent: { type: String, default: '' },
        ip: { type: String, default: '' },
        createdAt: { type: Date, default: Date.now },
        lastUsedAt: { type: Date, default: Date.now },
        expiresAt: { type: Date, required: true },
        revokedAt: { type: Date, default: null },
        revokeReason: { type: String, default: null },
        // Заполняется в момент ротации: старый токен одноразовый.
        usedAt: { type: Date, default: null },
        // Связи ротации внутри семьи.
        rotatedFrom: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', default: null },
        rotatedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', default: null },
    },
    { collection: 'sessions' }
)

sessionSchema.index({ userId: 1, revokedAt: 1 })
sessionSchema.index({ tokenId: 1 }, { unique: true, sparse: true })
sessionSchema.index({ familyId: 1, revokedAt: 1 })

const Session = mongoose.model('Session', sessionSchema)

module.exports = Session
