const express = require('express')
const router = express.Router()
const UserReview = require('../models/reviews.model')
const verifyToken = require('../middleware/auth')
const requireVerified = require('../middleware/requireVerified')
const {
    readBookId,
    readWorkId,
    readReviewText,
    readOptionalRating,
} = require('../utils/validation')

// Публичные отзывы. Email и прочие приватные поля не возвращаем.
router.get('/books/reviews', async (req, res) => {
    const workId = readWorkId(req.query.workId)
    if (!workId) return res.status(400).json({ message: 'Некорректный workId' })

    try {
        const reviews = await UserReview.find({ workId })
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
    const workId = readWorkId(req.query.workId)
    if (!workId) return res.status(400).json({ message: 'Некорректный workId' })

    try {
        const aggregationResult = await UserReview.aggregate([
            { $match: { workId } },
            { $sort: { createdAt: -1 } },
            {
                $group: {
                    _id: '$workId',
                    averageRating: { $avg: '$userRating' },
                    reviewCount: { $sum: 1 },
                    ratingsCount: {
                        $sum: {
                            $cond: [{ $isNumber: '$userRating' }, 1, 0],
                        },
                    },
                    reviews: { $push: '$$ROOT' },
                },
            },
            {
                $project: {
                    _id: 0,
                    averageRating: { $round: ['$averageRating', 1] },
                    reviewCount: 1,
                    ratingsCount: 1,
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
            averageRating: aggregationResult[0].averageRating || 0,
            reviewCount: aggregationResult[0].reviewCount,
            ratingsCount: aggregationResult[0].ratingsCount,
        })
    } catch (error) {
        console.error('Ошибка при получении рейтинга:', error)
        return res.status(500).json({ message: 'Ошибка сервера' })
    }
})

router.get('/books/user-review', verifyToken, requireVerified, async (req, res) => {
    const workId = readWorkId(req.query.workId)
    if (!workId) return res.status(400).json({ message: 'Некорректный workId' })

    try {
        const existingReview = await UserReview.findOne({
            userId: req.user.id,
            workId,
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
    const workId = readWorkId(body.workId)
    const bookId = readBookId(body.bookId)
    const reviewText = readReviewText(body.reviewText)
    const userRating = readOptionalRating(body.userRating)

    if (!workId || !bookId || reviewText === null || userRating === null) {
        return res.status(400).json({ message: 'Некорректные данные отзыва' })
    }

    try {
        const update = { reviewText, bookId }
        if (userRating !== undefined) update.userRating = userRating

        // Один отзыв на произведение: разные издания не создают дубликаты.
        // Составной фильтр: пользователь может менять только свой отзыв.
        const result = await UserReview.findOneAndUpdate(
            { userId: req.user.id, workId },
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
    const workId = readWorkId((req.body || {}).workId)
    if (!workId) return res.status(400).json({ message: 'Некорректный workId' })

    try {
        // Удаляем только отзыв текущего пользователя.
        const deletedReview = await UserReview.findOneAndDelete({
            userId: req.user.id,
            workId,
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
