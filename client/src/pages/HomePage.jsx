import { Link } from 'react-router-dom';
import '../styles/HomePage.css';

function HomePage({ isAuthenticated }) {
  return (
    <main className="home-page">
      <section className="home-hero">
        <span className="home-eyebrow">Ваша личная книжная полка</span>
        <h1>
          Читайте с удовольствием,
          <br />
          запоминайте лучшее
        </h1>
        <p className="home-lead">
          My Reads помогает собирать книги, отслеживать прогресс чтения
          и делиться впечатлениями с другими читателями.
        </p>

        <div className="home-actions">
          <Link to="/search" className="home-button primary">Найти книгу</Link>
          {isAuthenticated ? (
            <Link to="/my-books" className="home-button secondary">Моя библиотека</Link>
          ) : (
            <Link to="/register" className="home-button secondary">Создать аккаунт</Link>
          )}
        </div>

        <div className="home-features">
          <article className="home-feature">
            <span className="home-feature-icon">🔎</span>
            <h2>Поиск книг</h2>
            <p>Каталог Google Books доступен даже без регистрации.</p>
          </article>
          <article className="home-feature">
            <span className="home-feature-icon">📚</span>
            <h2>Личная полка</h2>
            <p>Запланируйте чтение, отмечайте прогресс и избранное.</p>
          </article>
          <article className="home-feature">
            <span className="home-feature-icon">⭐</span>
            <h2>Отзывы</h2>
            <p>Ставьте оценки и делитесь мнением о прочитанном.</p>
          </article>
        </div>

        {!isAuthenticated && (
          <p className="home-note">
            Уже есть аккаунт? <Link to="/login">Войдите</Link>, чтобы открыть личную библиотеку.
          </p>
        )}
      </section>
    </main>
  );
}

export default HomePage;
