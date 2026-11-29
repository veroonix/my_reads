// hooks/useReviews.js
import { useState, useEffect, useCallback } from 'react';
import { fetchWithAuth } from '../utils/authFetch';
import { apiUrl, publicFetch } from '../utils/api';

export default function useReviews(workId, enabled = true) {
  const [reviews, setReviews] = useState([]);
  const [userReview, setUserReview] = useState(null);
  const [loading, setLoading] = useState(Boolean(workId));
  const [error, setError] = useState(null);
  const [averageRating, setAverageRating] = useState(0);
  const [ratingsCount, setRatingsCount] = useState(0);

  // Основная функция загрузки данных
  const loadData = useCallback(async () => {
    if (!workId) {
      setReviews([]);
      setUserReview(null);
      setAverageRating(0);
      setRatingsCount(0);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Рейтинг и отзывы публичны; личный отзыв запрашиваем только для авторизованного.
      const [reviewsResponse, userReviewResponse] = await Promise.all([
        publicFetch(`/books/raiting?workId=${encodeURIComponent(workId)}`),
        enabled
          ? fetchWithAuth(apiUrl(`/books/user-review?workId=${encodeURIComponent(workId)}`))
          : Promise.resolve(null)
      ]);

      if (reviewsResponse) {
        setReviews(reviewsResponse.reviews || []);
        setAverageRating(reviewsResponse.averageRating || 0);
        setRatingsCount(reviewsResponse.ratingsCount || 0);
      } else {
        setReviews([]);
        setAverageRating(0);
        setRatingsCount(0);
      }

      setUserReview(userReviewResponse);
    } catch (error) {
      setError(error.message || 'Ошибка загрузки отзывов');
    } finally {
      setLoading(false);
    }
  }, [workId, enabled]);

  // При переходе к другому произведению не показываем отзыв предыдущего.
  useEffect(() => {
    setUserReview(null);
    setReviews([]);
    setAverageRating(0);
    setRatingsCount(0);
  }, [workId]);

  // Эффект для первичной загрузки данных
  useEffect(() => {
    loadData();
  }, [loadData]);

  // Отправка/обновление отзыва. bookId — выбранное издание, workId — произведение.
  const submitReview = async (reviewData) => {
    try {
      const response = await fetchWithAuth(apiUrl('/books/review/add'), {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workId,
          bookId: reviewData.bookId,
          reviewText: reviewData.reviewText,
          userRating: reviewData.userRating,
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
        body: JSON.stringify({ workId })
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
    ratingsCount,
    submitReview,
    deleteReview,
    refreshReviews: loadData
  };
}
