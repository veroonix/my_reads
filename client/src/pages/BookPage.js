import { useState, useEffect } from "react";
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import useReviews from '../hooks/useReviews';
import useUserBooks from '../hooks/useUserBooks';
import { publicFetch } from '../utils/api';
import { buildLoginUrl } from '../utils/returnUrl';
import "../styles/BookPage.css";

const STATUS_OPTIONS = [
  { value: 'planned', label: 'Запланировано' },
  { value: 'reading', label: 'Читаю' },
  { value: 'finished', label: 'Прочитано' },
  { value: 'favourites', label: 'Избранное' }
];

function BookPage() {
  const { bookId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthenticated = !!sessionStorage.getItem('accessToken');
  const loginUrl = buildLoginUrl(`${location.pathname}${location.search}`);
  const { userBooks, deleteBook, addBook, updateBookStatus } = useUserBooks(isAuthenticated);
  const {
    reviews,
    userReview,
    loading,
    error,
    averageRating,
    submitReview,
    deleteReview
  } = useReviews(bookId, isAuthenticated);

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
        const data = await publicFetch(`/books/volume/${encodeURIComponent(bookId)}`);
        if (mounted) setVolume(data);
      } catch (err) {
        console.error('Не удалось загрузить данные книги:', err);
        if (mounted) setVolumeError(err.message || 'Не удалось загрузить данные книги из каталога.');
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

  const hasLocalRatings = reviews?.length > 0;
  const localRating = hasLocalRatings ? Number(averageRating).toFixed(1) : '—';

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

          <div className="book-ratings">
            <div className="rating-primary">
              <div className="rating-score">
                <strong>{localRating}</strong>
                {hasLocalRatings && <span className="rating-star">★</span>}
              </div>
              <div className="rating-copy">
                <span className="rating-source">MyReads</span>
                <span className="rating-count">
                  {hasLocalRatings ? `оценок: ${reviews.length}` : 'пока нет оценок'}
                </span>
              </div>
            </div>

            {googleRating ? (
              <div className="rating-google">
                <span className="rating-source">Google Books</span>
                <span className="google-score">★ {googleRating} / 5</span>
                {googleRatingsCount ? (
                  <span className="rating-count">оценок: {googleRatingsCount}</span>
                ) : null}
              </div>
            ) : null}
          </div>

          {isAuthenticated ? (
            <div className="status-control">
              <label className="status-label" htmlFor="book-status">Статус книги</label>
              <select
                id="book-status"
                value={collectionBook?.status || ''}
                onChange={handleStatusChange}
                className="status-select"
              >
                <option value="">{collectionBook ? 'Выберите статус' : 'Добавить в коллекцию'}</option>
                {STATUS_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
          ) : (
            <p className="auth-hint">
              <Link to={loginUrl}>Войдите</Link>, чтобы добавить книгу в коллекцию и изменить статус.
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
          <p className="auth-hint"><Link to={loginUrl}>Войдите</Link>, чтобы оставить отзыв и оценку.</p>
        )}

        {!loading && isAuthenticated && (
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
        )}

        {!loading && reviews?.length > 0 && (
          <div className="reviews-list">
            {reviews.map(review => (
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
