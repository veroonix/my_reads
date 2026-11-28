import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from 'react-router-dom';
import useReviews from '../hooks/useReviews';
import useUserBooks from '../hooks/useUserBooks';
import { fetchWithAuth } from '../utils/authFetch';
import "../styles/BookPage.css";

const STATUS_OPTIONS = [
  { value: 'planned', label: 'Запланировано' },
  { value: 'reading', label: 'Читаю' },
  { value: 'finished', label: 'Прочитано' },
  { value: 'favourites', label: 'Избранное' }
];

const STATUS_LABELS = {
  planned: 'Запланировано',
  reading: 'Читаю',
  finished: 'Прочитано',
  favourites: 'Избранное',
};

function BookPage() {
  const { bookId } = useParams();
  const navigate = useNavigate();
  const { userBooks, deleteBook, addBook, updateBookStatus } = useUserBooks();
  const {
    reviews,
    userReview,
    loading,
    error,
    averageRating,
    submitReview,
    deleteReview
  } = useReviews(bookId);

  const isAuthenticated = !!sessionStorage.getItem('accessToken');
  const [volume, setVolume] = useState(null);
  const [volumeError, setVolumeError] = useState('');
  const [formData, setFormData] = useState({ text: '', rating: 0 });

  useEffect(() => {
    if (userReview) {
      setFormData({
        text: userReview.reviewText || '',
        rating: userReview.userRating || 0
      });
    }
  }, [userReview]);

  useEffect(() => {
    let mounted = true;
    async function loadVolume() {
      try {
        const data = await fetchWithAuth(`/api/books/volume/${encodeURIComponent(bookId)}`);
        if (mounted) setVolume(data);
      } catch (err) {
        console.error('Не удалось загрузить данные книги:', err);
        if (mounted) setVolumeError('Не удалось загрузить данные книги из каталога.');
      }
    }
    if (bookId) loadVolume();
    return () => { mounted = false; };
  }, [bookId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await submitReview({
        reviewText: formData.text,
        userRating: formData.rating
      });
    } catch (err) {
      alert(err.message);
    }
  };

  const collectionBook = userBooks.find(b => b.bookId === bookId);
  const info = volume?.volumeInfo || {};

  const title = info.title || collectionBook?.title || 'Без названия';
  const authors = info.authors?.join(', ') || collectionBook?.author || 'Автор не указан';
  const cover = info.imageLinks?.thumbnail?.replace('http://', 'https://') || collectionBook?.cover || '';
  const description = info.description || 'Описание отсутствует.';
  const googleRating = info.averageRating;
  const googleRatingsCount = info.ratingsCount;

  const handleStatusChange = async (e) => {
    const status = e.target.value;
    if (!status) return;

    try {
      if (collectionBook) {
        await updateBookStatus(bookId, status);
      } else {
        await addBook(bookId, {
          title,
          authors: info.authors || (collectionBook?.author ? [collectionBook.author] : []),
          imageLinks: { thumbnail: cover },
        }, status);
      }
    } catch (err) {
      alert('Не удалось обновить статус книги');
    }
  };

  const handleDelete = async () => {
    if (window.confirm('Удалить книгу из коллекции?')) {
      try {
        await deleteBook(bookId);
      } catch (err) {
        alert('Не удалось удалить книгу');
      }
    }
  };

  const myReadsRatingText = reviews?.length
    ? `Оценка MyReads: ${Number(averageRating).toFixed(1)} ★ (${reviews.length} ${reviews.length === 1 ? 'отзыв' : 'отзывов'})`
    : 'Пока нет оценок MyReads. Станьте первым!';

  return (
    <div className="book-page">
      <button className="back-button" onClick={() => navigate(-1)}>
        ← Назад
      </button>

      <div className="book-header">
        {cover ? <img src={cover} alt={title} /> : <div className="no-cover">Обложка отсутствует</div>}
        <div className="book-info">
          <h1>{title}</h1>
          <p className="authors">{authors}</p>
          <div className="rating-container">
            <span className="average-rating">{myReadsRatingText}</span>
            {googleRating ? (
              <span className="status">
                Google Books: ★ {googleRating}/5{googleRatingsCount ? ` (${googleRatingsCount})` : ''}
              </span>
            ) : null}
          </div>

          {isAuthenticated ? (
            <div className="status-control">
              <select value={collectionBook?.status || ''} onChange={handleStatusChange} className="status-select">
                <option value="">{collectionBook ? 'Изменить статус' : 'Добавить в коллекцию'}</option>
                {STATUS_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              {collectionBook?.status && (
                <span className="status">Статус: {STATUS_LABELS[collectionBook.status] || collectionBook.status}</span>
              )}
            </div>
          ) : (
            <p className="auth-hint">
              <Link to="/auth/login">Войдите</Link>, чтобы добавить книгу в коллекцию и изменить статус.
            </p>
          )}
        </div>
      </div>

      <section className="book-description">
        <h2>Описание</h2>
        <p dangerouslySetInnerHTML={{ __html: description }} />
      </section>

      {volumeError && <div className="error">{volumeError}</div>}

      <div className="reviews-section">
        <h2>Отзывы MyReads ({reviews ? reviews.length : 0})</h2>

        {!loading && !isAuthenticated && (
          <p className="auth-hint"><Link to="/auth/login">Войдите</Link>, чтобы оставить отзыв и оценку.</p>
        )}

        {!loading && isAuthenticated && (
          <>
            <form onSubmit={handleSubmit} className="review-form">
              <div className="rating">
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    type="button"
                    className={formData.rating >= star ? 'active' : ''}
                    onClick={() => setFormData(prev => ({ ...prev, rating: star }))}
                  >
                    ★
                  </button>
                ))}
              </div>

              <textarea
                value={formData.text}
                onChange={e => setFormData(prev => ({ ...prev, text: e.target.value }))}
                placeholder="Ваш отзыв..."
              />

              <div className="form-actions">
                <button type="submit" className="submit-review-btn">
                  {userReview ? 'Обновить' : 'Опубликовать'}
                </button>
                {userReview && (
                  <button type="button" className="delete" onClick={deleteReview}>
                    Удалить отзыв
                  </button>
                )}
              </div>
            </form>

            <div className="reviews-list">
              {(reviews || []).map(review => (
                <div key={review._id} className="review-card">
                  <div className="review-header">
                    <span className="user">{review.userId?.name || 'Аноним'}</span>
                    <div className="stars">{'★'.repeat(review.userRating)}</div>
                  </div>
                  <p className="review-text">{review.reviewText}</p>
                  <time>{new Date(review.createdAt).toLocaleDateString()}</time>
                </div>
              ))}
            </div>
          </>
        )}

        {loading && <div>Загрузка отзывов...</div>}
        {error && <div className="error">{error}</div>}
      </div>

      {isAuthenticated && collectionBook && (
        <button className="delete-book" onClick={handleDelete}>
          Удалить книгу из коллекции
        </button>
      )}
    </div>
  );
}

export default BookPage;
