const mongoose = require('mongoose')

// Семейство refresh-токенов. Все ротации одной цепочки входа живут в одной семье.
// Если кто-то повторно использует уже ротированный refresh-токен, вся семья отзывается.
const tokenFamilySchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'UserData',
            required: true,
            index: true,
        },
        status: {
            type: String,
            enum: ['active', 'revoked'],
            default: 'active',
            index: true,
        },
        revokedAt: { type: Date, default: null },
        revokeReason: { type: String, default: null },
        createdAt: { type: Date, default: Date.now },
        lastRotatedAt: { type: Date, default: Date.now },
    },
    { collection: 'token-families' }
)

tokenFamilySchema.index({ userId: 1, status: 1 })

const TokenFamily = mongoose.model('TokenFamily', tokenFamilySchema)

module.exports = TokenFamily
