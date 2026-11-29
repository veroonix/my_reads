const mongoose = require('mongoose')

const User = new mongoose.Schema(
    {
        name: { type: String, required: true },
        email: { type: String, required: true, unique: true },
        // У аккаунтов, созданных только через Google, пароля может не быть.
        password: { type: String, default: null },
        // Стабильный идентификатор Google-аккаунта (claim sub).
        googleId: { type: String },

        // Подтверждение email
        isVerified: { type: Boolean, default: false },
        verificationTokenHash: { type: String, default: null },
        verificationExpires: { type: Date, default: null },
        verificationSentAt: { type: Date, default: null },

        // Восстановление пароля
        resetPasswordTokenHash: { type: String, default: null },
        resetPasswordExpires: { type: Date, default: null },
        passwordChangedAt: { type: Date, default: null },

        createdAt: { type: Date, default: Date.now },
    },
    { collection: 'user-data' }
)

// sparse: обычные пользователи без Google не мешают уникальности.
User.index({ googleId: 1 }, { unique: true, sparse: true })

const model = mongoose.model('UserData', User)

module.exports = model
