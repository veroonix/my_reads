// Генерация ключей для RS256 (access) и HS256 (refresh).
// Запуск: node generate-keys.js
const fs = require('fs')
const path = require('path')
const { generateKeyPairSync } = require('crypto')

const keysDir = path.join(__dirname, 'keys')
if (!fs.existsSync(keysDir)) fs.mkdirSync(keysDir)

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
})

fs.writeFileSync(path.join(keysDir, 'private.pem'), privateKey)
fs.writeFileSync(path.join(keysDir, 'public.pem'), publicKey)
fs.writeFileSync(path.join(keysDir, 'refresh.pem'), require('crypto').randomBytes(64).toString('hex'))

console.log('Ключи созданы в', keysDir)
