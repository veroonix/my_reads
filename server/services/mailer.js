const { google } = require('googleapis')
const nodemailer = require('nodemailer')

let cachedOAuthClient = null

function transportMode() {
    return (process.env.MAIL_TRANSPORT || 'console').toLowerCase()
}

function buildGmailClient() {
    if (cachedOAuthClient) return cachedOAuthClient

    const client = new google.auth.OAuth2(
        process.env.GOOGLE_OAUTH_CLIENT_ID,
        process.env.GOOGLE_OAUTH_CLIENT_SECRET,
        process.env.GOOGLE_OAUTH_REDIRECT_URI || 'http://localhost'
    )
    client.setCredentials({
        refresh_token: process.env.GOOGLE_OAUTH_REFRESH_TOKEN,
    })

    cachedOAuthClient = client
    return client
}

function encodeMime({ from, to, subject, html, text }) {
    const boundary = 'myreads_' + Date.now()
    const textPart = text || html.replace(/<[^>]+>/g, ' ')
    const raw = [
        `From: ${from}`,
        `To: ${to}`,
        `Subject: =?UTF-8?B?${Buffer.from(subject).toString('base64')}?=`,
        'MIME-Version: 1.0',
        `Content-Type: multipart/alternative; boundary="${boundary}"`,
        '',
        `--${boundary}`,
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        '',
        Buffer.from(textPart).toString('base64'),
        `--${boundary}`,
        'Content-Type: text/html; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        '',
        Buffer.from(html).toString('base64'),
        `--${boundary}--`,
        '',
    ].join('\r\n')

    return Buffer.from(raw).toString('base64url')
}

async function sendViaGmailOAuth({ to, subject, html, text }) {
    const auth = buildGmailClient()
    const from = process.env.GOOGLE_OAUTH_USER
    const gmail = google.gmail({ version: 'v1', auth })

    const raw = encodeMime({ from, to, subject, html, text })
    await gmail.users.messages.send({
        userId: 'me',
        requestBody: { raw },
    })
}

function buildSmtpTransport() {
    return nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
        },
    })
}

async function sendMail({ to, subject, html, text }) {
    const mode = transportMode()

    if (mode === 'gmail-oauth2') {
        if (
            !process.env.GOOGLE_OAUTH_CLIENT_ID ||
            !process.env.GOOGLE_OAUTH_CLIENT_SECRET ||
            !process.env.GOOGLE_OAUTH_REFRESH_TOKEN ||
            !process.env.GOOGLE_OAUTH_USER
        ) {
            throw new Error('Не заданы параметры GOOGLE_OAUTH_* для отправки почты')
        }
        await sendViaGmailOAuth({ to, subject, html, text })
        return
    }

    if (mode === 'smtp') {
        await buildSmtpTransport().sendMail({
            from: process.env.SMTP_FROM || process.env.SMTP_USER,
            to,
            subject,
            html,
            text,
        })
        return
    }

    // console — безопасный fallback для локального запуска и Docker без секретов.
    console.log('\n--- EMAIL (console mode) ---')
    console.log('To:', to)
    console.log('Subject:', subject)
    console.log(text || html.replace(/<[^>]+>/g, ' '))
    console.log('---------------------------\n')
}

module.exports = { sendMail }
