const { OAuth2Client } = require('google-auth-library')
const { readString, readName, readEmail } = require('../utils/validation')

let googleClient = null

function getGoogleClient() {
    if (!googleClient) googleClient = new OAuth2Client()
    return googleClient
}

class GoogleAuthError extends Error {
    constructor(message, { status = 401, code = null } = {}) {
        super(message)
        this.name = 'GoogleAuthError'
        this.status = status
        this.code = code
    }
}

// Проверяет Google ID token (JWT, подписанный Google) и возвращает только
// доверенные поля. Клиентские email/name/sub без проверки не принимаются.
async function verifyGoogleIdToken(credential) {
    const idToken = readString(credential, { min: 20, max: 8192 })
    if (!idToken) {
        throw new GoogleAuthError('Некорректный Google-токен', { status: 400, code: 'GOOGLE_TOKEN_INVALID' })
    }

    const clientId = readString(process.env.GOOGLE_CLIENT_ID, { min: 10, max: 256 })
    if (!clientId) {
        throw new GoogleAuthError('Вход через Google не настроен', {
            status: 503,
            code: 'GOOGLE_LOGIN_NOT_CONFIGURED',
        })
    }

    let payload = null
    try {
        const ticket = await getGoogleClient().verifyIdToken({ idToken, audience: clientId })
        payload = ticket.getPayload()
    } catch (error) {
        // Не логируем сам токен и детали проверки.
        console.warn('Google ID token verification failed')
        throw new GoogleAuthError('Google-токен недействителен', {
            status: 401,
            code: 'GOOGLE_TOKEN_INVALID',
        })
    }

    if (!payload || payload.email_verified !== true) {
        throw new GoogleAuthError('Google-аккаунт должен иметь подтверждённый email', {
            status: 401,
            code: 'GOOGLE_EMAIL_NOT_VERIFIED',
        })
    }

    const googleId = readString(payload.sub, { min: 1, max: 255 })
    const email = readEmail(payload.email)
    if (!googleId || !email) {
        throw new GoogleAuthError('Google не вернул обязательные данные профиля', {
            status: 401,
            code: 'GOOGLE_PROFILE_INVALID',
        })
    }

    const name = readName(payload.name)
        || email.split('@')[0].slice(0, 100)
        || 'Пользователь'

    return { googleId, email, name }
}

module.exports = {
    GoogleAuthError,
    verifyGoogleIdToken,
}
