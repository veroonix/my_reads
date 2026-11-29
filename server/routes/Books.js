const express = require('express')
const router = express.Router()
const UserBooks = require('../models/book.model')
const verifyToken = require('../middleware/auth')
const requireVerified = require('../middleware/requireVerified')
const {
    readBookId,
    readString,
    readOptionalString,
    readStatus,
    readHttpUrl,
} = require('../utils/validation')

// Владелец коллекции всегда определяется по проверенному JWT.
router.post('/books/add', verifyToken, requireVerified, async (req, res) => {
    const body = req.body || {}
    const bookId = readBookId(body.bookId)
    const title = readString(body.title, { min: 1, max: 512 })
    const author = readOptionalString(body.author, { min: 1, max: 512 })
    const cover = readHttpUrl(body.cover)
    const status = readStatus(body.status)

    if (!bookId || !title || status === null) {
        return res.status(400).json({ message: 'Некорректные данные книги' })
    }
    if (author === null || cover === null) {
        return res.status(400).json({ message: 'Некорректные данные книги' })
    }

    const userId = req.user.id

    try {
        let userBooks = await UserBooks.findOne({ userId })

        if (!userBooks) {
            userBooks = new UserBooks({
                userId,
                books: [{ bookId, title, author: author || '', cover: cover || '', status }],
            })
        } else {
            const existing = userBooks.books.find(book => book.bookId === bookId)
            if (existing) {
                existing.status = status
                if (title) existing.title = title
                if (author) existing.author = author
                if (cover) existing.cover = cover
            } else {
                userBooks.books.push({ bookId, title, author: author || '', cover: cover || '', status })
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
    const bookId = readBookId(body.bookId)
    const status = readStatus(body.status)

    if (!bookId || status === null) {
        return res.status(400).json({ message: 'Некорректные данные книги' })
    }

    try {
        // Составной фильтр: документ и вложенная книга принадлежат текущему пользователю.
        const updatedBook = await UserBooks.findOneAndUpdate(
            { userId: req.user.id, 'books.bookId': bookId },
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
    const bookId = readBookId((req.body || {}).bookId)
    if (!bookId) return res.status(400).json({ message: 'Некорректный bookId' })

    try {
        const userBooks = await UserBooks.findOne({
            userId: req.user.id,
            'books.bookId': bookId,
        })

        if (!userBooks) {
            return res.status(404).json({ message: 'Книга с указанным bookId не найдена' })
        }

        const initialCount = userBooks.books.length
        userBooks.books = userBooks.books.filter(book => book.bookId !== bookId)

        if (userBooks.books.length === initialCount) {
            return res.status(404).json({ message: 'Книга с указанным bookId не найдена' })
        }

        await userBooks.save()
        return res.status(200).json({ message: 'Книга успешно удалена' })
    } catch (error) {
        console.error('Ошибка удаления книги:', error)
        return res.status(500).json({ message: 'Ошибка сервера' })
    }
})

module.exports = router
