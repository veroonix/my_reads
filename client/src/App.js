import { BrowserRouter as Router, Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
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
import { clearAccessToken, restoreSession } from './utils/authFetch';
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

function GuestOnlyRoute({ status, children }) {
  const location = useLocation();
  const returnUrl = new URLSearchParams(location.search).get('returnUrl');
  const target = getSafeReturnUrl(returnUrl, '/');

  // Пока silent auth не завершён, не показываем форму и не редиректим.
  if (status === 'loading') return <div className="page-loading">Проверяем сессию…</div>;

  return status === 'authenticated' ? <Navigate to={target} replace /> : children;
}

function App() {
  // loading → guest | authenticated. Редиректы выполняются только после silent auth.
  const [authStatus, setAuthStatus] = useState('loading');
  const isAuthenticated = authStatus === 'authenticated';

  useEffect(() => {
    let active = true;

    restoreSession().then(ok => {
      if (active) setAuthStatus(ok ? 'authenticated' : 'guest');
    });

    return () => {
      active = false;
    };
  }, []);

  // Функция выхода: сначала отзываем сессию на сервере, затем чистим память.
  const logout = async () => {
    try {
      await fetch(apiUrl('/logout'), { method: 'POST', credentials: 'include' });
    } catch (err) {
      console.error('Ошибка выхода:', err);
    }
    clearAccessToken();
    setAuthStatus('guest');
  };

  return (
    <Router>
      <Header isAuthenticated={isAuthenticated} logout={logout} />
      <VerificationBanner isAuthenticated={isAuthenticated} />

      <Routes>
        <Route
          path="/login"
          element={(
            <GuestOnlyRoute status={authStatus}>
              <LoginPage onAuthenticated={() => setAuthStatus('authenticated')} />
            </GuestOnlyRoute>
          )}
        />
        <Route
          path="/register"
          element={(
            <GuestOnlyRoute status={authStatus}>
              <RegisterPage onAuthenticated={() => setAuthStatus('authenticated')} />
            </GuestOnlyRoute>
          )}
        />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/check-email" element={<CheckEmail />} />

        <Route path="/" element={<HomePage isAuthenticated={isAuthenticated} />} />
        <Route path="/search" element={<SearchPage isAuthenticated={isAuthenticated} />} />
        <Route
          path="/my-books"
          element={(
            <RequireAuth status={authStatus}>
              <MyBooksPage />
            </RequireAuth>
          )}
        />
        <Route path="/books/:bookId" element={<BookPage isAuthenticated={isAuthenticated} />} />
        <Route
          path="/account"
          element={(
            <RequireAuth status={authStatus}>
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
