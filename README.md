# 📚 My Reads — веб‑приложение для учёта и обмена впечатлениями о книгах

**My Reads** — это клиент‑серверное веб‑приложение для:
- учёта личной библиотеки,
- отслеживания прогресса чтения,
- оценки и рецензирования книг,
- обмена впечатлениями с другими пользователями.

---

## ✨ Основной функционал

### 1. 🔐 Регистрация и авторизация
- Создание аккаунта с **email** и **паролем**.
- Безопасная аутентификация с помощью **JWT‑токенов**.

### 2. 📥 Добавление и управление книгами
- Интеграция с **Google Books API** для автозаполнения информации о книге.
- Редактирование статуса книги.
- Удаление книги из личной коллекции.
- Поиск и фильтрация по названию.

### 3. 📊 Отслеживание прогресса чтения
- Статусы:
  - 📝 *Запланировано*
  - 📖 *Читаю*
  - ✅ *Прочитано*
  - ❤️ *Избранное*

### 4. ⭐ Оценки и рецензии
- Выставление рейтинга по **5‑балльной шкале**.
- Расчёт и отображение **средней оценки** книги.
- Публикация текстовых отзывов.

---

## 🛠 Технологии и инструменты

Языки программирования: **JavaScript (ES6+), JSX, CSS, HTML5**; среда разработки: **Visual Studio Code**; frontend: **React, React Router, Material UI, Axios**; backend: **Node.js, Express**; база данных: **MongoDB**; авторизация: **JWT и bcrypt**; API: **Google Books API**; инструменты: **npm, Git, GitHub**.

---

## 🚀 Как запустить проект локально

```bash
# Клонирование репозитория
git clone https://github.com/veroonix/my_reads.git

# Переход в папку проекта
cd my_reads

# Установка зависимостей клиента и сервера
cd client && npm install
cd ../server && npm install

# Запуск клиента
cd ../client && npm start

# Запуск сервера (в другом терминале)
cd ../server && npm run dev
```

Перед локальным запуском сервера создайте ключи и `.env`:

```bash
cd server
node generate-keys.js
cp .env.example .env   # укажите пути к ключам, GOOGLE_CLIENT_ID, GOOGLE_BOOKS_API_KEY и настройки почты
```

### Вход через Google

Создайте OAuth 2.0 Client ID типа «Web application» в Google Cloud Console и добавьте `http://localhost:3000` в Authorized JavaScript origins.

- В `server/.env`: `GOOGLE_CLIENT_ID=...`
- В `client/.env`: `REACT_APP_GOOGLE_CLIENT_ID=...`
- Для Docker оба файла уже используются при сборке: `client/.env` попадает в React-бандл, `server/.env` монтируется в контейнер сервера.

Секрет клиента для входа через Google ID token не нужен. Если Client ID не задан, кнопка Google не показывается, а локальный вход по email/паролю продолжает работать.

### Почта (Gmail OAuth2)

Для отправки писем подтверждения email и восстановления пароля задайте в `server/.env`:

```
MAIL_TRANSPORT=gmail-oauth2
GOOGLE_OAUTH_CLIENT_ID=...
GOOGLE_OAUTH_CLIENT_SECRET=...
GOOGLE_OAUTH_REFRESH_TOKEN=...
GOOGLE_OAUTH_USER=ваш@gmail.com
CLIENT_URL=http://localhost:3000
```

Нужны разрешения `gmail.send`. Если OAuth не настроен — используйте `MAIL_TRANSPORT=smtp` (пароль приложения Gmail) или `MAIL_TRANSPORT=console`: в последнем случае письма выводятся в консоль сервера со всеми ссылками.

### Защита аккаунта

- Регистрация создаёт неактивный аккаунт: вход возможен только после перехода по ссылке из письма. Флаг `REQUIRE_EMAIL_VERIFICATION=false` отключает требование (для демонстрации).
- Восстановление пароля: `/forgot-password` → письмо со ссылкой на `/reset-password?token=...`. После смены пароля **все активные сессии отзываются**.
- Ограничение частоты запросов через Redis (`REDIS_URL`): не более 5 попыток входа с IP+email за 15 минут, 3 запроса сброса в час. Без Redis используется in-memory хранилище.

### Запуск через Docker

```bash
# Ключи должны быть созданы заранее: node server/generate-keys.js
docker-compose up --build
```

После запуска:
- клиент — http://localhost:3000
- сервер — http://localhost:1337
- MongoDB — localhost:27017

Cookie `refreshToken` выставляется сервером с флагами `HttpOnly`, `SameSite=Lax`, `Path=/api` и **без атрибута `Domain`** (браузеры отвергают `Domain=localhost`). Для локального HTTP `Secure` отключён. Для продакшена по HTTPS установите `COOKIE_SECURE=true` и `COOKIE_SAME_SITE=none`.

### Аутентификация

- `accessToken` живёт 15 минут и хранится в `sessionStorage`.
- `refreshToken` хранится только в httpOnly cookie, в JavaScript недоступен и отдаётся сервером только при логине/регистрации и ротации.
- Все API-маршруты версионированы и доступны под префиксом `/api/v1`. На клиенте базовый префикс задаётся только в `client/src/utils/api.js`.
- При истечении `accessToken` клиент обращается к `/api/v1/token`, сервер проверяет хеш refresh-токена в коллекции `sessions`, ротирует его и выдает новую пару.
- Личный кабинет доступен по адресу `/account`: профиль, статистика и управление активными сессиями.

