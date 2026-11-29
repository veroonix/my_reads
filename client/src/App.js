import { BrowserRouter as Router, Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import SearchPage from './pages/MySearchPage';
import HomePage from './pages/HomePage';
import MyBooksPage from './pages/MyBooksPage';
import BookPage from './pages/BookPage';
import Account from './pages/Account';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import VerifyEmail from './pages/VerifyEmail';
import VerificationBanner from './components/VerificationBanner';
import CheckEmail from './pages/CheckEmail';
import RequireAuth from './components/RequireAuth';
import { buildLoginUrl, getSafeReturnUrl, isAuthPath } from './utils/returnUrl';
import { apiUrl } from './utils/api';
import { useState } from 'react';
import "./styles/App.css";

// Компонент шапки с навигацией
function Header({ isAuthenticated, logout }) {
  const location = useLocation();

  // Не показывать шапку на страницах входа, регистрации и восстановления доступа
  if (isAuthPath(location.pathname)) {
    return null;
  }

  const currentPath = `${location.pathname}${location.search}`;

  return (
    <header className="app-header">
      <h1 className="logo">
        <Link to="/" className="logo-link">My reads</Link>
      </h1>
      <nav className="main-nav">
        <div className="nav-links">
          <Link to="/search" className="nav-link">Поиск</Link>
          <Link to="/my-books" className="nav-link">Мои книги</Link>
          {isAuthenticated && <Link to="/account" className="nav-link">Профиль</Link>}
        </div>
        {isAuthenticated ? (
          <button onClick={logout} className="auth-button logout">Выйти</button>
        ) : (
          <div className="nav-links">
            <Link to={buildLoginUrl(currentPath)} className="nav-link">Войти</Link>
            <Link to="/register" className="auth-button register">Регистрация</Link>
          </div>
        )}
      </nav>
    </header>
  );
}

// Функция проверки аутентификации
function useAuth() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    return !!token;
  });

  return { isAuthenticated, setIsAuthenticated };
}

function GuestOnlyRoute({ isAuthenticated, children }) {
  const location = useLocation();
  const returnUrl = new URLSearchParams(location.search).get('returnUrl');
  const target = getSafeReturnUrl(returnUrl, '/');

  return isAuthenticated ? <Navigate to={target} replace /> : children;
}

function App() {
  const { isAuthenticated, setIsAuthenticated } = useAuth();

  // Функция выхода: сначала отзываем сессию на сервере, затем чистим storage
  const logout = async () => {
    try {
      await fetch(apiUrl('/logout'), { method: 'POST', credentials: 'include' });
    } catch (err) {
      console.error('Ошибка выхода:', err);
    }
    localStorage.clear();
    sessionStorage.clear();
    setIsAuthenticated(false);
  };

  return (
    <Router>
      <Header isAuthenticated={isAuthenticated} logout={logout} />
      <VerificationBanner isAuthenticated={isAuthenticated} />

      <Routes>
        <Route
          path="/login"
          element={(
            <GuestOnlyRoute isAuthenticated={isAuthenticated}>
              <LoginPage setIsAuthenticated={setIsAuthenticated} />
            </GuestOnlyRoute>
          )}
        />
        <Route
          path="/register"
          element={(
            <GuestOnlyRoute isAuthenticated={isAuthenticated}>
              <RegisterPage setIsAuthenticated={setIsAuthenticated} />
            </GuestOnlyRoute>
          )}
        />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/check-email" element={<CheckEmail />} />

        <Route path="/" element={<HomePage isAuthenticated={isAuthenticated} />} />
        <Route path="/search" element={<SearchPage />} />
        <Route
          path="/my-books"
          element={(
            <RequireAuth isAuthenticated={isAuthenticated}>
              <MyBooksPage />
            </RequireAuth>
          )}
        />
        <Route path="/books/:bookId" element={<BookPage />} />
        <Route
          path="/account"
          element={(
            <RequireAuth isAuthenticated={isAuthenticated}>
              <Account onLogout={logout} />
            </RequireAuth>
          )}
        />

        <Route path="*" element={<Navigate to={isAuthenticated ? "/" : "/search"} replace />} />
      </Routes>
    </Router>
  );
}

export default App;
