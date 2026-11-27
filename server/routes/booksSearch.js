const express = require("express");
const router = express.Router();
const fetch = require("node-fetch"); // Для запроса в Google API
const verifyToken = require("../middleware/auth"); // Защита маршрутов

const api = 'https://www.googleapis.com';
const apiKey = process.env.GOOGLE_BOOKS_API_KEY || process.env.REACT_APP_GOOGLE_BOOKS_API_KEY;

function stripDiacritics(value = '') {
    return value.normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

function normalizeText(value = '') {
    return stripDiacritics(String(value))
        .toLowerCase()
        .replace(/ё/g, 'е')
        .replace(/&quot;|&#39;/g, ' ')
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function coreTitle(title = '') {
    let t = String(title);
    t = t.split(/[:(\[\|–—]/)[0];
    t = t.replace(/,\s*(ed\.?|edited|by|translated|illustrated|adapted|with|vol\.?|volume)\b.*$/i, ' ');
    t = normalizeText(t);
    t = t.replace(/\b(illustrated|annotated|complete|unabridged|abridged|edition|version|novel|an autobiography|autobiography|the graphic novel)\b/g, ' ');
    t = t.replace(/\s+/g, ' ').trim();
    return t;
}

function scoreItem(item) {
    const info = item?.volumeInfo || {};
    return (
        (info.imageLinks?.thumbnail ? 4 : 0) +
        (info.description ? 2 : 0) +
        (info.averageRating ? 1 : 0) +
        Math.min((info.ratingsCount || 0) / 1000, 2) +
        (info.pageCount ? 0.5 : 0)
    );
}

function dedupeItems(items = []) {
    const byId = new Set();
    const byWork = new Map();

    for (const item of items) {
        if (!item?.id || byId.has(item.id)) continue;
        byId.add(item.id);

        const info = item.volumeInfo || {};
        const titleKey = coreTitle(info.title || '');
        const authorKey = normalizeText(info.authors?.[0] || '');
        const workKey = titleKey ? `t:${titleKey}` : `id:${item.id}`;

        const candidate = { item, score: scoreItem(item), authorKey };
        const existing = byWork.get(workKey);

        if (!existing) {
            byWork.set(workKey, candidate);
            continue;
        }
        
        const candidateScore = candidate.score + (candidate.authorKey ? 0.1 : 0);
        const existingScore = existing.score + (existing.authorKey ? 0.1 : 0);
        if (candidateScore > existingScore) {
            byWork.set(workKey, candidate);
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

        const url = `${api}/books/v1/volumes?q=${encodeURIComponent(title)}&langRestrict=ru&maxResults=40&key=${apiKey}`;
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
