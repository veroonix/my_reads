const express = require("express");
const router = express.Router();
const fetch = require("node-fetch"); // Для запроса в Google API
const verifyToken = require("../middleware/auth"); // Защита маршрутов

const api = 'https://www.googleapis.com';
const apiKey = process.env.GOOGLE_BOOKS_API_KEY || process.env.REACT_APP_GOOGLE_BOOKS_API_KEY;

function normalizeTitle(title = '') {
    return title
        .toLowerCase()
        .replace(/ё/g, 'е')
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function dedupeItems(items = []) {
    const byId = new Set();
    const byWork = new Map();

    for (const item of items) {
        if (!item?.id || byId.has(item.id)) continue;
        byId.add(item.id);

        const title = normalizeTitle(item.volumeInfo?.title);
        const author = normalizeTitle(item.volumeInfo?.authors?.[0] || '');
        const workKey = title ? `${title}::${author}` : `id::${item.id}`;

        const score =
            (item.volumeInfo?.imageLinks?.thumbnail ? 4 : 0) +
            (item.volumeInfo?.description ? 2 : 0) +
            (item.volumeInfo?.averageRating ? 1 : 0) +
            (item.volumeInfo?.ratingsCount || 0) / 1000;

        const existing = byWork.get(workKey);
        if (!existing || score > existing.score) {
            byWork.set(workKey, { item, score });
        }
    }

    return Array.from(byWork.values()).map(v => v.item);
}

// 🔍 Поиск книги в Google Books API.
// Статус книги в коллекции пользователя проставляется на клиенте,
// чтобы не ломать контракт { source, items } и не терять результаты.
router.get("/books/search", verifyToken, async (req, res) => {
    const { title } = req.query;

    if (!title || !title.trim()) {
        return res.status(400).json({ error: "Укажите название книги" });
    }

    try {
        if (!apiKey) {
            return res.status(503).json({
                error: "Поиск по Google Books недоступен: не задан API-ключ (GOOGLE_BOOKS_API_KEY)",
                source: "google",
                items: [],
            });
        }

        const url = `${api}/books/v1/volumes?q=${encodeURIComponent(title)}&langRestrict=ru&maxResults=20&key=${apiKey}`;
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

        return res.json({ source: "google", items: dedupeItems(googleData.items || []) });
    } catch (error) {
        console.error("Ошибка сервера:", error);
        res.status(500).json({ error: "Ошибка сервера" });
    }
});

// Детали книги по Google Books volumeId.
// Нужны, чтобы открывать страницу книги и оставлять отзывы,
// даже если книга не добавлена в коллекцию пользователя.
router.get("/books/volume/:id", verifyToken, async (req, res) => {
    const { id } = req.params;

    if (!id) {
        return res.status(400).json({ error: "Не указан id книги" });
    }

    try {
        if (!apiKey) {
            return res.status(503).json({
                error: "Данные книги недоступны: не задан API-ключ (GOOGLE_BOOKS_API_KEY)",
            });
        }

        const url = `${api}/books/v1/volumes/${encodeURIComponent(id)}?key=${apiKey}`;
        const googleResponse = await fetch(url);
        const googleData = await googleResponse.json();

        if (!googleResponse.ok || googleData.error) {
            const reason = googleData.error?.errors?.[0]?.reason || googleData.error?.message || `HTTP ${googleResponse.status}`;
            console.error("[VOLUME] Ошибка Google Books API:", reason);
            return res.status(502).json({
                error: "Не удалось загрузить данные книги",
                reason,
            });
        }

        return res.json(googleData);
    } catch (error) {
        console.error("Ошибка сервера:", error);
        res.status(500).json({ error: "Ошибка сервера" });
    }
});

module.exports = router;
