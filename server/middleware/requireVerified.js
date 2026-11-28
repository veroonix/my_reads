const User = require('../models/user.model')

// Пропускает только пользователей с подтверждённым email.
// Если REQUIRE_EMAIL_VERIFICATION=false — проверка отключена.
module.exports = async function requireVerified(req, res, next) {
    try {
        if (process.env.REQUIRE_EMAIL_VERIFICATION === 'false') return next()

        const user = await User.findById(req.user.userId).select('isVerified')
        if (!user) return res.status(404).json({ error: 'Пользователь не найден' })

        if (!user.isVerified) {
            return res.status(403).json({
                error: 'Подтвердите email для доступа к этому разделу',
                code: 'EMAIL_NOT_VERIFIED',
            })
        }

        return next()
    } catch (err) {
        console.error(err)
        return res.status(500).json({ error: 'Ошибка сервера' })
    }
}
