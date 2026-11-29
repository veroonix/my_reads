// hooks/useReviews.js
import { useState, useEffect, useCallback } from 'react';
import { fetchWithAuth } from '../utils/authFetch';
import { apiUrl, publicFetch } from '../utils/api';

export default function useReviews(bookId, enabled = true) {
  const [reviews, setReviews] = useState([]);
  const [userReview, setUserReview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [averageRating, setAverageRating] = useState(0);

  // Основная функция загрузки данных
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // Рейтинг и отзывы публичны; личный отзыв запрашиваем только для авторизованного.
      const [reviewsResponse, userReviewResponse] = await Promise.all([
        publicFetch(`/books/raiting?bookId=${encodeURIComponent(bookId)}`),
        enabled
          ? fetchWithAuth(apiUrl(`/books/user-review?bookId=${encodeURIComponent(bookId)}`))
          : Promise.resolve(null)
      ]);

      if (reviewsResponse) {
        setReviews(reviewsResponse.reviews || []);
        setAverageRating(reviewsResponse.averageRating || 0);
      } else {
        setReviews([]);
        setAverageRating(0);
      }

      setUserReview(userReviewResponse);
    } catch (error) {
      setError(error.message || 'Ошибка загрузки отзывов');
    } finally {
      setLoading(false);
    }
  }, [bookId, enabled]);

  // Эффект для первичной загрузки данных
  useEffect(() => {
    if (bookId) loadData();
  }, [bookId, loadData]);

  // Отправка/обновление отзыва
  const submitReview = async (reviewData) => {
    try {
      const response = await fetchWithAuth(apiUrl('/books/review/add'), {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookId: bookId,
          reviewText: reviewData.reviewText,
          userRating: reviewData.userRating,
          createdAt: new Date().toISOString()
        })
      });

      await loadData();
      return response;
    } catch (error) {
      throw new Error(error.message || 'Ошибка сохранения отзыва');
    }
  };

  // Удаление отзыва
  const deleteReview = async () => {
    try {
      await fetchWithAuth(apiUrl('/books/review/delete'), {
        method: 'DELETE',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookId })
      });

      await loadData();
    } catch (error) {
      throw new Error(error.message || 'Ошибка удаления отзыва');
    }
  };

  return {
    reviews,
    userReview,
    loading,
    error,
    averageRating,
    submitReview,
    deleteReview,
    refreshReviews: loadData
  };
}
