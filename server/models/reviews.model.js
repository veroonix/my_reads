const mongoose = require('mongoose')

const reviewSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "UserData", required: true },
  workId: { type: String, required: true }, // Произведение: объединяет отзывы всех изданий
  bookId: { type: String, required: true }, // Google Volume ID издания, с которого оставлен отзыв
  reviewText: { type: String }, // Комментарий
  userRating: { type: Number, min: 1, max: 5 }, // Оценка пользователя
  createdAt: { type: Date, default: Date.now },
});

// Быстрый расчёт локального рейтинга по всем изданиям произведения.
reviewSchema.index({ workId: 1 })
// У пользователя не может быть больше одного отзыва на произведение.
reviewSchema.index({ workId: 1, userId: 1 }, { unique: true })

const UserReview = mongoose.model("Review", reviewSchema);

module.exports = UserReview;
