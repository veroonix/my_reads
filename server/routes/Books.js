const express = require('express')
const router = express.Router()
const UserBooks = require('../models/book.model')
const verifyToken = require('../middleware/auth')
const requireVerified = require('../middleware/requireVerified')
const {
    readBookId,
    readWorkId,
    readString,
    readOptionalString,
    readStatus,
    readHttpUrl,
} = require('../utils/validation')

// Явно извлекаем только разрешённые поля издания и не пропускаем вложенные объекты.
function readEditionMeta(value) {
    if (value === undefined || value === null) return undefined
    if (typeof value !== 'object' || Array.isArray(value)) return null

    const publisher = readOptionalString(value.publisher, { min: 1, max: 256 })
    const publishedDate = readOptionalString(value.publishedDate, { min: 1, max: 32 })
    const language = readOptionalString(value.language, { min: 1, max: 32 })
    const isbn = readOptionalString(value.isbn, { min: 1, max: 32 })

    if (publisher === null || publishedDate === null || language === null || isbn === null) {
        return null
    }

    let pageCount
    const rawPageCount = value.pageCount
    if (rawPageCount !== undefined && rawPageCount !== null && rawPageCount !== '') {
        if (!Number.isInteger(rawPageCount) || rawPageCount < 1 || rawPageCount > 100000) {
            return null
        }
        pageCount = rawPageCount
    }

    const meta = {}
    if (publisher !== undefined) meta.publisher = publisher
    if (publishedDate !== undefined) meta.publishedDate = publishedDate
    if (language !== undefined) meta.language = language
    if (isbn !== undefined) meta.isbn = isbn
    if (pageCount !== undefined) meta.pageCount = pageCount

    return meta
}

// Владелец коллекции всегда определяется по проверенному JWT.
router.post('/books/add', verifyToken, requireVerified, async (req, res) => {
    const body = req.body || {}
    const bookId = readBookId(body.bookId)
    const workId = readWorkId(body.workId)
    const title = readString(body.title, { min: 1, max: 512 })
    const author = readOptionalString(body.author, { min: 1, max: 512 })
    const cover = readHttpUrl(body.cover)
    const status = readStatus(body.status)
    const editionMeta = readEditionMeta(body.editionMeta)

    if (!bookId || !workId || !title || status === null) {
        return res.status(400).json({ message: 'Некорректные данные книги' })
    }
    if (author === null || cover === null || editionMeta === null) {
        return res.status(400).json({ message: 'Некорректные данные книги' })
    }

    const userId = req.user.id

    try {
        let userBooks = await UserBooks.findOne({ userId })

        if (!userBooks) {
            userBooks = new UserBooks({
                userId,
                books: [{
                    bookId,
                    workId,
                    title,
                    author: author || '',
                    cover: cover || '',
                    status,
                    editionMeta: editionMeta || {},
                }],
            })
        } else {
            // Одна запись на произведение: смена издания обновляет её, а не создаёт дубликат.
            const existing = userBooks.books.find(book => book.workId === workId)
            if (existing) {
                existing.bookId = bookId
                existing.status = status
                if (title) existing.title = title
                if (author) existing.author = author
                if (cover) existing.cover = cover
                if (editionMeta !== undefined) existing.editionMeta = editionMeta
            } else {
                userBooks.books.push({
                    bookId,
                    workId,
                    title,
                    author: author || '',
                    cover: cover || '',
                    status,
                    editionMeta: editionMeta || {},
                })
            }
        }

        await userBooks.save()
        return res.status(201).json({ message: 'Книга успешно добавлена!' })
    } catch (error) {
        console.error('Ошибка добавления книги:', error)
        return res.status(500).json({ message: 'Ошибка сервера' })
    }
})

// Маршрут для получения списка книг пользователя
router.get('/books/get', verifyToken, requireVerified, async (req, res) => {
    try {
        const userBooks = await UserBooks.findOne({ userId: req.user.id })

        // Отсутствие документа означает пустую коллекцию, а не ошибку.
        if (!userBooks) return res.json([])

        return res.json(userBooks.books)
    } catch (error) {
        console.error('Ошибка получения книг:', error)
        return res.status(500).json({ message: 'Ошибка сервера' })
    }
})

router.put('/books/update', verifyToken, requireVerified, async (req, res) => {
    const body = req.body || {}
    const workId = readWorkId(body.workId)
    const status = readStatus(body.status)

    if (!workId || status === null) {
        return res.status(400).json({ message: 'Некорректные данные книги' })
    }

    try {
        // Составной фильтр: документ и вложенная книга принадлежат текущему пользователю.
        const updatedBook = await UserBooks.findOneAndUpdate(
            { userId: req.user.id, 'books.workId': workId },
            { $set: { 'books.$.status': status } },
            { new: true, runValidators: true }
        )

        if (!updatedBook) {
            return res.status(404).json({ message: 'Книга не найдена' })
        }

        return res.json({ message: 'Статус книги обновлен' })
    } catch (error) {
        console.error('Ошибка обновления книги:', error)
        return res.status(500).json({ message: 'Ошибка сервера' })
    }
})

// Маршрут для удаления книги пользователя
router.delete('/books/delete', verifyToken, requireVerified, async (req, res) => {
    const workId = readWorkId((req.body || {}).workId)
    if (!workId) return res.status(400).json({ message: 'Некорректный workId' })

    try {
        const userBooks = await UserBooks.findOne({
            userId: req.user.id,
            'books.workId': workId,
        })

        if (!userBooks) {
            return res.status(404).json({ message: 'Книга с указанным workId не найдена' })
        }

        const initialCount = userBooks.books.length
        userBooks.books = userBooks.books.filter(book => book.workId !== workId)

        if (userBooks.books.length === initialCount) {
            return res.status(404).json({ message: 'Книга с указанным workId не найдена' })
        }

        await userBooks.save()
        return res.status(200).json({ message: 'Книга успешно удалена' })
    } catch (error) {
        console.error('Ошибка удаления книги:', error)
        return res.status(500).json({ message: 'Ошибка сервера' })
    }
})

module.exports = router
