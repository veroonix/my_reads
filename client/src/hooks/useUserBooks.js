import { useState, useEffect } from 'react';
import { fetchWithAuth } from '../utils/authFetch';
import { apiUrl } from '../utils/api';

// Одна запись на произведение (workId). Издание (bookId) можно менять,
// не создавая дубликат на полке.
function buildBookPayload(work, edition, status) {
  const authors = edition.authors?.length ? edition.authors : (work.authors || []);
  const editionMeta = {
    publisher: edition.publisher || '',
    publishedDate: edition.publishedDate || '',
    language: edition.language || '',
    isbn: edition.isbn || '',
    pageCount: edition.pageCount || null,
  };

  return {
    workId: work.workId,
    bookId: edition.bookId,
    title: edition.title || work.title || '',
    author: authors.join(', '),
    cover: edition.cover || work.cover || '',
    status,
    editionMeta,
  };
}

function useUserBooks(enabled = true) {
  const [userBooks, setUserBooks] = useState([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);

  // Загрузка книг. Гостю приватный запрос не нужен.
  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      setUserBooks([]);
      return;
    }

    const fetchUserBooks = async () => {
      try {
        setLoading(true);
        const response = await fetchWithAuth(apiUrl("/books/get"));
        if (response) setUserBooks(response);
      } catch (error) {
        setError("Не удалось загрузить ваши книги");
        console.error("Ошибка загрузки книг пользователя:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchUserBooks();
  }, [enabled]);

  // Добавление книги или обновление существующей записи по workId.
  const addBook = async (work, edition, status) => {
    const payload = buildBookPayload(work, edition, status);

    try {
      await fetchWithAuth(apiUrl("/books/add"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      setUserBooks(prev => {
        const existing = prev.find(book => book.workId === payload.workId);
        if (existing) {
          return prev.map(book => (
            book.workId === payload.workId
              ? { ...book, ...payload, addedAt: book.addedAt }
              : book
          ));
        }
        return [...prev, { ...payload, addedAt: new Date().toISOString() }];
      });
    } catch (error) {
      console.error("Ошибка добавления книги:", error);
      throw error;
    }
  };

  // Обновление статуса книги
  const updateBookStatus = async (workId, newStatus) => {
    try {
      await fetchWithAuth(apiUrl("/books/update"), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workId, status: newStatus })
      });

      setUserBooks(prev =>
        prev.map(book =>
          book.workId === workId ? { ...book, status: newStatus } : book
        )
      );
    } catch (error) {
      console.error("Ошибка обновления статуса:", error);
      throw error;
    }
  };

  const deleteBook = async (workId) => {
    try {
      await fetchWithAuth(apiUrl("/books/delete"), {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workId })
      });

      setUserBooks(prev =>
        prev.filter(book => book.workId !== workId)
      );
    } catch (error) {
      console.error("Ошибка удаления книги:", error);
      throw error;
    }
  };

  return {
    userBooks,
    loading,
    error,
    addBook,
    updateBookStatus,
    deleteBook
  };
}

export default useUserBooks;
