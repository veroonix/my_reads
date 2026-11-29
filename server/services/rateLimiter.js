const rateLimit = require('express-rate-limit')
const { RedisStore } = require('rate-limit-redis')
const { createClient } = require('redis')

let redisClient = null
let redisReady = null

function getRedisClient() {
    if (!process.env.REDIS_URL) return null
    if (!redisClient) {
        redisClient = createClient({ url: process.env.REDIS_URL })
        redisClient.on('error', err => console.error('Redis error:', err.message))
        redisReady = redisClient.connect().catch(err => {
            console.error('Не удалось подключиться к Redis:', err.message)
            redisClient = null
            return null
        })
    }
    return redisClient
}

function createLimiter({ windowMs, max, prefix, skipSuccessfulRequests = false }) {
    const client = getRedisClient()

    const options = {
        windowMs,
        max,
        standardHeaders: true,
        legacyHeaders: false,
        skipSuccessfulRequests,
        message: { error: 'Слишком много запросов. Попробуйте позже.' },
    }

    if (client) {
        options.store = new RedisStore({
            sendCommand: (...args) => client.sendCommand(args),
            prefix: `rl:${prefix}:`,
        })
    }

    return rateLimit(options)
}

// Ограничение попыток входа: не более 5 неудачных попыток с IP+email за 15 минут.
const loginLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    max: 5,
    prefix: 'login',
})

const forgotLimiter = createLimiter({
    windowMs: 60 * 60 * 1000,
    max: 3,
    prefix: 'forgot',
})

const resendLimiter = createLimiter({
    windowMs: 60 * 60 * 1000,
    max: 3,
    prefix: 'resend',
})

const resetLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    prefix: 'reset',
})

const tokenLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    max: 30,
    prefix: 'token',
})

const googleLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    max: 20,
    prefix: 'google',
})

const apiLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    max: 300,
    prefix: 'api',
})

module.exports = {
    loginLimiter,
    forgotLimiter,
    resendLimiter,
    resetLimiter,
    tokenLimiter,
    googleLimiter,
    apiLimiter,
}
