const express = require('express')
const router = express.Router()
const UserReview = require('../models/reviews.model')
const verifyToken = require('../middleware/auth')
const requireVerified = require('../middleware/requireVerified')
const {
    readBookId,
    readReviewText,
    readOptionalRating,
} = require('../utils/validation')

// Публичные отзывы. Email и прочие приватные поля не возвращаем.
router.get('/books/reviews', async (req, res) => {
    const bookId = readBookId(req.query.bookId)
    if (!bookId) return res.status(400).json({ message: 'Некорректный bookId' })

    try {
        const reviews = await UserReview.find({ bookId })
            .populate({ path: 'userId', select: 'name' })
            .sort({ createdAt: -1 })

        if (reviews.length === 0) return res.sendStatus(204)

        return res.status(200).json(reviews)
    } catch (error) {
        console.error('Ошибка при получении отзывов:', error)
        return res.status(500).json({ message: 'Ошибка сервера' })
    }
})

router.get('/books/raiting', async (req, res) => {
    const bookId = readBookId(req.query.bookId)
    if (!bookId) return res.status(400).json({ message: 'Некорректный bookId' })

    try {
        const aggregationResult = await UserReview.aggregate([
            { $match: { bookId } },
            {
                $group: {
                    _id: '$bookId',
                    averageRating: { $avg: '$userRating' },
                    reviews: { $push: '$$ROOT' },
                },
            },
            {
                $project: {
                    _id: 0,
                    averageRating: { $round: ['$averageRating', 1] },
                    reviews: 1,
                },
            },
        ])

        if (!aggregationResult.length) return res.sendStatus(204)

        const result = await UserReview.populate(aggregationResult[0].reviews, {
            path: 'userId',
            select: 'name',
        })

        return res.status(200).json({
            reviews: result,
            averageRating: aggregationResult[0].averageRating,
        })
    } catch (error) {
        console.error('Ошибка при получении рейтинга:', error)
        return res.status(500).json({ message: 'Ошибка сервера' })
    }
})

router.get('/books/user-review', verifyToken, requireVerified, async (req, res) => {
    const bookId = readBookId(req.query.bookId)
    if (!bookId) return res.status(400).json({ message: 'Некорректный bookId' })

    try {
        const existingReview = await UserReview.findOne({
            userId: req.user.id,
            bookId,
        }).populate({ path: 'userId', select: 'name' })

        if (!existingReview) return res.sendStatus(204)

        return res.status(200).json(existingReview)
    } catch (error) {
        console.error('Ошибка при получении отзыва:', error)
        return res.status(500).json({ message: 'Ошибка сервера' })
    }
})

router.post('/books/review/add', verifyToken, requireVerified, async (req, res) => {
    const body = req.body || {}
    const bookId = readBookId(body.bookId)
    const reviewText = readReviewText(body.reviewText)
    const userRating = readOptionalRating(body.userRating)

    if (!bookId || reviewText === null || userRating === null) {
        return res.status(400).json({ message: 'Некорректные данные отзыва' })
    }

    try {
        const update = { reviewText }
        if (userRating !== undefined) update.userRating = userRating

        // Составной фильтр: пользователь может менять только свой отзыв.
        const result = await UserReview.findOneAndUpdate(
            { userId: req.user.id, bookId },
            {
                $set: update,
                $setOnInsert: { createdAt: new Date() },
            },
            {
                new: true,
                upsert: true,
                runValidators: true,
                setDefaultsOnInsert: true,
                includeResultMetadata: true,
            }
        )

        const created = !result.lastErrorObject?.updatedExisting
        return res.status(created ? 201 : 200).json({
            message: created ? 'Отзыв успешно добавлен!' : 'Отзыв успешно обновлён!',
        })
    } catch (error) {
        console.error('Ошибка при сохранении отзыва:', error)
        return res.status(500).json({ message: 'Ошибка сервера' })
    }
})

router.delete('/books/review/delete', verifyToken, requireVerified, async (req, res) => {
    const bookId = readBookId((req.body || {}).bookId)
    if (!bookId) return res.status(400).json({ message: 'Некорректный bookId' })

    try {
        // Удаляем только отзыв текущего пользователя.
        const deletedReview = await UserReview.findOneAndDelete({
            userId: req.user.id,
            bookId,
        })

        if (!deletedReview) {
            return res.status(404).json({ message: 'Отзыв не найден' })
        }

        return res.status(200).json({ message: 'Отзыв успешно удалён' })
    } catch (error) {
        console.error('Ошибка при удалении отзыва:', error)
        return res.status(500).json({ message: 'Ошибка сервера' })
    }
})

module.exports = router
