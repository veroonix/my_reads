const mongoose = require('mongoose')

// Метаданные выбранного издания Google Books.
// Хранятся рядом с bookId (Volume ID), чтобы полка не зависела от повторного
// запроса к внешнему API при каждом открытии списка книг.
const editionMetaSchema = new mongoose.Schema({
  publisher: { type: String, default: '' },
  publishedDate: { type: String, default: '' },
  language: { type: String, default: '' },
  isbn: { type: String, default: '' },
  pageCount: { type: Number, default: null },
}, { _id: false })

const userBookSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "user-data", required: true },
  books: [
    {
      bookId: { type: String, required: true }, // Google Volume ID выбранного издания
      workId: { type: String, required: true }, // Нормализованный идентификатор произведения
      title: { type: String, required: true },
      author: { type: String },
      cover: { type: String },
      status: { type: String, enum: ["reading", "planned", "finished", "favourites"], default: "planned" },
      editionMeta: { type: editionMetaSchema, default: () => ({}) },
      addedAt: { type: Date, default: Date.now },
    }
  ]
});

// workId — ключ защиты от дубликатов на полке одного пользователя.
userBookSchema.index({ userId: 1, 'books.workId': 1 })

const UserBooks = mongoose.model("UserBooks", userBookSchema);

module.exports = UserBooks;
