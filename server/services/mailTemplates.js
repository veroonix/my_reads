function layout(title, body) {
    return `<!doctype html><html><body style="font-family:Segoe UI,Arial,sans-serif;color:#2c3e50;max-width:600px;margin:auto">
<h2>${title}</h2>${body}<hr><small>My Reads — веб-приложение для учёта книг.</small></body></html>`
}

function button(url, label) {
    return `<p><a href="${url}" style="background:#3498db;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;display:inline-block">${label}</a></p>`
}

function verificationMail(name, url) {
    return {
        subject: 'Подтвердите email — My Reads',
        html: layout(`Здравствуйте, ${name}!`, `
            <p>Для завершения регистрации подтвердите свой email.</p>
            ${button(url, 'Подтвердить почту')}
            <p>Если вы не регистрировались в My Reads, просто проигнорируйте это письмо.</p>
            <p>Ссылка действительна 24 часа.</p>`),
        text: `Подтвердите почту: ${url} (действует 24 часа)`,
    }
}

function welcomeMail(name) {
    return {
        subject: 'Добро пожаловать в My Reads',
        html: layout(`Здравствуйте, ${name}!`, `<p>Ваш email подтверждён. Приятного чтения!</p>`),
        text: `Ваш email подтверждён. Добро пожаловать в My Reads!`,
    }
}

function resetPasswordMail(name, url) {
    return {
        subject: 'Восстановление пароля — My Reads',
        html: layout(`Здравствуйте, ${name}!`, `
            <p>Мы получили запрос на сброс пароля.</p>
            ${button(url, 'Сбросить пароль')}
            <p>Если это были не вы — проигнорируйте письмо. Ссылка действительна 30 минут.</p>`),
        text: `Сбросить пароль: ${url} (действует 30 минут)`,
    }
}

function passwordChangedMail(name) {
    return {
        subject: 'Пароль изменён — My Reads',
        html: layout(`Здравствуйте, ${name}!`, `<p>Пароль вашего аккаунта был изменён. Если это были не вы — срочно восстановите доступ.</p>`),
        text: 'Пароль вашего аккаунта My Reads был изменён.',
    }
}

function newDeviceMail(name, userAgent, ip) {
    return {
        subject: 'Новый вход в аккаунт — My Reads',
        html: layout(`Здравствуйте, ${name}!`, `
            <p>В ваш аккаунт выполнен вход с нового устройства.</p>
            <p>Устройство: ${userAgent || 'неизвестно'}<br>IP: ${ip || 'неизвестно'}</p>
            <p>Если это были не вы — измените пароль в личном кабинете.</p>`),
        text: `Новый вход в My Reads. Устройство: ${userAgent}. IP: ${ip}.`,
    }
}

module.exports = {
    verificationMail,
    welcomeMail,
    resetPasswordMail,
    passwordChangedMail,
    newDeviceMail,
}
