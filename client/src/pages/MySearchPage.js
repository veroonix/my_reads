import { publicFetch } from "../utils/api";
import { buildLoginUrl } from "../utils/returnUrl";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import BookSearchForm from "../components/BookSearchForm";
import BookGrid from "../components/BookGrid";
import useUserBooks from "../hooks/useUserBooks";
import "../styles/BookCard.css";

function getDefaultEdition(work) {
  const editions = work.editions || [];
  return editions.find(edition => edition.bookId === work.defaultEditionId) || editions[0] || null;
}

function App({ isAuthenticated = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const { userBooks, addBook, updateBookStatus } = useUserBooks(isAuthenticated);

  async function searchBooks(searchTerm) {
    setLoading(true);
    setError(null);

    try {
      const searchParams = new URLSearchParams({ title: searchTerm });
      const data = await publicFetch(`/books/search?${searchParams.toString()}`, {
        method: "GET",
        headers: { "Content-Type": "application/json" }
      });

      setSearchResults(Array.isArray(data?.items) ? data.items : []);
    } catch (err) {
      console.error("Ошибка поиска книги:", err);
      setError(err.message || "Не удалось загрузить книги. Пожалуйста, попробуйте снова.");
    } finally {
      setLoading(false);
    }
  }

  async function addToList(workId, status) {
    if (!isAuthenticated) {
      navigate(buildLoginUrl(`${location.pathname}${location.search}`));
      return;
    }

    const work = searchResults.find(item => item.workId === workId);
    if (!work) return;

    try {
      // Если книга уже на полке, меняем только статус и не затираем выбранное издание.
      const existingBook = userBooks.find(book => book.workId === workId);
      if (existingBook) {
        await updateBookStatus(workId, status);
        return;
      }

      const edition = getDefaultEdition(work);
      if (!edition) return;

      await addBook(work, edition, status);
    } catch (error) {
      console.error("Ошибка добавления книги:", error);
    }
  }

  // Статус берём из личной коллекции по workId: поиск и полка используют один ключ.
  const resultsWithStatus = searchResults.map(work => {
    const userBook = userBooks.find(book => book.workId === work.workId);
    return {
      ...work,
      status: userBook ? userBook.status : null
    };
  });

  return (
    <div className="book-app">
      <header className="search-header">
        <BookSearchForm
          loading={loading}
          onSearch={searchBooks}
        />
      </header>

      {error && <div className="error-message">{error}</div>}

      <div className="search-results">
        {resultsWithStatus.length > 0 ? (
          <>
            <section className="primary-result">
              <h2 className="search-section-title">Основная книга</h2>
              <BookGrid
                books={resultsWithStatus.slice(0, 1)}
                onStatusChange={addToList}
              />
            </section>

            {resultsWithStatus.length > 1 && (
              <section className="similar-results">
                <h2 className="search-section-title">Похожие упоминания</h2>
                <BookGrid
                  books={resultsWithStatus.slice(1)}
                  onStatusChange={addToList}
                />
              </section>
            )}
          </>
        ) : (
          !loading && <div className="no-results">Книги не найдены. Попробуйте другой запрос.</div>
        )}

        {loading && <div className="loading-spinner"></div>}
      </div>
    </div>
  );
}

export default App;
