const express = require("express");
const router = express.Router();
const UserBooks = require("../models/book.model"); // Импорт модели
const fetch = require("node-fetch"); // Для запроса в Google API
const verifyToken = require("../middleware/auth"); // Защита маршрутов

const api = 'https://www.googleapis.com';
const apiKey = process.env.GOOGLE_BOOKS_API_KEY || process.env.REACT_APP_GOOGLE_BOOKS_API_KEY;

// 🔍 Поиск книги у пользователя или в Google Books API
router.get("/books/search", verifyToken, async (req, res) => {
    const { title } = req.query;
    const userId = req.user.userId; // Получаем ID пользователя из токена

    if (!title || !title.trim()) {
        return res.status(400).json({ error: "Укажите название книги" });
    }

    try {
        // Ищем книгу в базе пользователя
        const userBooks = await UserBooks.findOne({ userId });

        if (userBooks) {
            const book = userBooks.books.find((b) => b.title.toLowerCase() === title.toLowerCase());
            if (book) {
                return res.json({ source: "database", status: book.status, title: book.title, bookId: book.bookId, author: book.author });
            }
        }

        if (!apiKey) {
            return res.status(503).json({
                error: "Поиск по Google Books недоступен: не задан API-ключ (GOOGLE_BOOKS_API_KEY)",
                source: "google",
                items: [],
            });
        }

        const url = `${api}/books/v1/volumes?q=${encodeURIComponent(title)}&langRestrict=ru&key=${apiKey}`;
        const googleResponse = await fetch(url);
        const googleData = await googleResponse.json();

        if (!googleResponse.ok || googleData.error) {
            const reason = googleData.error?.errors?.[0]?.reason || googleData.error?.message || `HTTP ${googleResponse.status}`;
            console.error("[SEARCH] Ошибка Google Books API:", reason);
            return res.status(502).json({
                error: "Внешний сервис книг временно недоступен",
                reason,
                source: "google",
                items: [],
            });
        }

        return res.json({ source: "google", items: googleData.items || [] });
    } catch (error) {
        console.error("Ошибка сервера:", error);
        res.status(500).json({ error: "Ошибка сервера" });
    }
});

module.exports = router;
