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

function readYear(publishedDate = '') {
  const match = String(publishedDate).match(/\d{4}/);
  return match ? match[0] : '';
}

function formatEditionOption(edition) {
  const parts = [
    edition.publisher || 'Издательство не указано',
    readYear(edition.publishedDate) || 'год не указан',
    edition.language || ''
  ].filter(Boolean);

  return parts.join(' · ');
}

function BookPage({ isAuthenticated = false }) {
  const { bookId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const loginUrl = buildLoginUrl(`${location.pathname}${location.search}`);
  const { userBooks, deleteBook, addBook } = useUserBooks(isAuthenticated);

  const [work, setWork] = useState(null);
  const [selectedEditionId, setSelectedEditionId] = useState(bookId);
  const [volumeError, setVolumeError] = useState('');
  const [formData, setFormData] = useState({ text: '', rating: 0 });

  const workId = work?.workId;
  const {
    reviews,
    userReview,
    loading,
    error,
    averageRating,
    ratingsCount,
    submitReview,
    deleteReview
  } = useReviews(workId, isAuthenticated);

  useEffect(() => {
    let mounted = true;

    setWork(null);
    setVolumeError('');
    setSelectedEditionId(bookId);

    async function loadWork() {
      try {
        const data = await publicFetch(`/books/volume/${encodeURIComponent(bookId)}`);
        if (!mounted) return;

        const editionIds = (data.editions || []).map(edition => edition.bookId);
        setWork(data);
        setSelectedEditionId(
          editionIds.includes(bookId) ? bookId : data.defaultEditionId
        );
      } catch (err) {
        console.error('Не удалось загрузить данные книги:', err);
        if (mounted) setVolumeError(err.message || 'Не удалось загрузить данные книги из каталога.');
      }
    }

    if (bookId) loadWork();
    return () => { mounted = false; };
  }, [bookId]);

  useEffect(() => {
    setFormData({ text: '', rating: 0 });
  }, [workId]);

  useEffect(() => {
    if (userReview) {
      setFormData({
        text: userReview.reviewText || '',
        rating: userReview.userRating || 0
      });
    }
  }, [userReview]);

  const selectedEdition = work?.editions?.find(edition => edition.bookId === selectedEditionId)
    || work?.editions?.find(edition => edition.bookId === work.defaultEditionId)
    || work?.editions?.[0]
    || null;

  const collectionBook = userBooks.find(book => book.workId === workId);

  const title = selectedEdition?.title || work?.title || collectionBook?.title || 'Без названия';
  const authorsList = selectedEdition?.authors?.length ? selectedEdition.authors : (work?.authors || []);
  const authors = authorsList.join(', ') || collectionBook?.author || 'Автор не указан';
  const cover = selectedEdition?.cover || work?.cover || collectionBook?.cover || '';
  const description = selectedEdition?.description || work?.description || 'Описание отсутствует.';
  const googleRating = selectedEdition ? selectedEdition.averageRating : work?.googleRating;
  const googleRatingsCount = selectedEdition ? selectedEdition.ratingsCount : work?.googleRatingsCount;

  const editionMeta = selectedEdition ? [
    selectedEdition.publisher && `Издательство: ${selectedEdition.publisher}`,
    selectedEdition.publishedDate && `Год: ${selectedEdition.publishedDate}`,
    selectedEdition.language && `Язык: ${selectedEdition.language}`,
    selectedEdition.isbn && `ISBN: ${selectedEdition.isbn}`,
    selectedEdition.pageCount && `Страниц: ${selectedEdition.pageCount}`
  ].filter(Boolean) : [];

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await submitReview({
        reviewText: formData.text,
        userRating: formData.rating,
        bookId: selectedEdition?.bookId || bookId
      });
    } catch (err) {
      alert(err.message);
    }
  };

  const handleStatusChange = async (e) => {
    const status = e.target.value;
    if (!status || !work || !selectedEdition) return;

    try {
      // Повторное сохранение обновляет запись по workId и выбранное издание.
      await addBook(work, selectedEdition, status);
    } catch (err) {
      alert('Не удалось обновить статус книги');
    }
  };

  const handleDelete = async () => {
    if (!workId) return;
    if (window.confirm('Удалить книгу из коллекции?')) {
      try {
        await deleteBook(workId);
      } catch (err) {
        alert('Не удалось удалить книгу');
      }
    }
  };

  const hasLocalRatings = ratingsCount > 0;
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

          {work?.editions?.length > 1 && (
            <div className="edition-selector">
              <label htmlFor="edition-select" className="status-label">Издание</label>
              <select
                id="edition-select"
                value={selectedEdition?.bookId || ''}
                onChange={e => setSelectedEditionId(e.target.value)}
                className="status-select"
              >
                {work.editions.map(edition => (
                  <option key={edition.bookId} value={edition.bookId}>
                    {formatEditionOption(edition)}
                  </option>
                ))}
              </select>
              <p className="edition-count">Доступно изданий: {work.editions.length}</p>
            </div>
          )}

          {editionMeta.length > 0 && (
            <p className="edition-meta">{editionMeta.join(' · ')}</p>
          )}

          <div className="book-ratings">
            <div className="rating-primary">
              <div className="rating-score">
                <strong>{localRating}</strong>
                {hasLocalRatings && <span className="rating-star">★</span>}
              </div>
              <div className="rating-copy">
                <span className="rating-source">MyReads</span>
                <span className="rating-count">
                  {hasLocalRatings ? `оценок: ${ratingsCount}` : 'пока нет оценок'}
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
