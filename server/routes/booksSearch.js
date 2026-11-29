const express = require('express')
const router = express.Router()
const { GoogleBooksError, isConfigured, searchVolumes, getVolume } = require('../services/googleBooksService')
const { aggregateVolumes, aggregateVolumeWithRelated } = require('../services/workAggregationService')
const { rankWorks } = require('../services/bookSearchRankingService')

function sendGoogleError(res, error, fallbackMessage) {
    const status = error instanceof GoogleBooksError ? error.status : 500
    const message = error instanceof GoogleBooksError ? error.message : fallbackMessage

    return res.status(status).json({
        error: message,
        reason: error instanceof GoogleBooksError ? error.reason : undefined,
        source: 'google',
    })
}

function buildRelatedQuery(volume) {
    const info = volume?.volumeInfo || {}
    const title = typeof info.title === 'string' ? info.title.trim() : ''

    if (!title) return ''

    // Явный оператор нужен, чтобы searchVolumes не оборачивал запрос повторно.
    const escapedTitle = title.replace(/"/g, '\\"')
    return `intitle:"${escapedTitle}"`
}

router.get('/books/search', async (req, res) => {
    const { title } = req.query

    if (typeof title !== 'string' || !title.trim() || title.length > 200) {
        return res.status(400).json({ error: 'Укажите название книги' })
    }

    if (!isConfigured()) {
        return res.status(503).json({
            error: 'Поиск по Google Books недоступен: не задан API-ключ (GOOGLE_BOOKS_API_KEY)',
            source: 'google',
        })
    }

    try {
        // Берём максимум результатов Google Books, чтобы объединить больше изданий.
        const volumes = await searchVolumes(title.trim(), { maxResults: 40 })
        const works = rankWorks(aggregateVolumes(volumes), title.trim())
        return res.json({ source: 'google', items: works })
    } catch (error) {
        if (!(error instanceof GoogleBooksError)) {
            console.error('Ошибка сервера при поиске книг:', error)
        }
        return sendGoogleError(res, error, 'Ошибка сервера')
    }
})

router.get('/books/volume/:id', async (req, res) => {
    const { id } = req.params

    if (typeof id !== 'string' || !id.trim() || id.length > 128) {
        return res.status(400).json({ error: 'Не указан id книги' })
    }

    if (!isConfigured()) {
        return res.status(503).json({
            error: 'Данные книги недоступны: не задан API-ключ (GOOGLE_BOOKS_API_KEY)',
        })
    }

    try {
        const volume = await getVolume(id)

        let relatedVolumes = []
        const relatedQuery = buildRelatedQuery(volume)
        if (relatedQuery) {
            try {
                // Дополнительные издания нужны только для выбора; ошибка не ломает карточку.
                relatedVolumes = await searchVolumes(relatedQuery, { maxResults: 40, langRestrict: null })
            } catch (error) {
                if (!(error instanceof GoogleBooksError)) {
                    console.error('Ошибка загрузки связанных изданий:', error)
                } else {
                    console.error('Не удалось загрузить связанные издания:', error.reason)
                }
            }
        }

        const work = aggregateVolumeWithRelated(volume, relatedVolumes)
        if (!work) {
            return res.status(404).json({ error: 'Книга не найдена' })
        }

        return res.json(work)
    } catch (error) {
        if (!(error instanceof GoogleBooksError)) {
            console.error('Ошибка сервера при загрузке книги:', error)
        }
        return sendGoogleError(res, error, 'Ошибка сервера')
    }
})

module.exports = router
