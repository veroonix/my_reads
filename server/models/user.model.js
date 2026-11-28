const mongoose = require('mongoose')

const User = new mongoose.Schema(
    {
        name: { type: String, required: true },
        email: { type: String, required: true, unique: true },
        password: { type: String, required: true },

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

const model = mongoose.model('UserData', User)

module.exports = model
