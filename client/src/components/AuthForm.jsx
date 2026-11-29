import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getSafeReturnUrl } from '../utils/returnUrl';
import '../styles/Auth.css';

function AuthForm({ type, onSubmit, error = '', google = null }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [searchParams] = useSearchParams();

  const isLogin = type === 'login';

  const safeReturnUrl = getSafeReturnUrl(searchParams.get('returnUrl'), '');
  const returnQuery = safeReturnUrl
    ? `?returnUrl=${encodeURIComponent(safeReturnUrl)}`
    : '';

  const handleSubmit = (event) => {
    event.preventDefault();
    setFormError('');

    if (!isLogin && password !== confirmPassword) {
      setFormError('Пароли не совпадают');
      return;
    }

    const formData = isLogin
      ? { email, password }
      : { name, email, password };
    onSubmit(formData);
  };

  const visibleError = formError || error;

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-icon">{isLogin ? '📚' : '✍️'}</div>
        <h1>{isLogin ? 'С возвращением' : 'Создать аккаунт'}</h1>
        <p className="auth-lead">
          {isLogin
            ? 'Войдите, чтобы управлять своей библиотекой и отзывами.'
            : 'Зарегистрируйтесь по email или через Google, чтобы собирать книги и делиться отзывами.'}
        </p>
        {visibleError && <div className="auth-error">{visibleError}</div>}
        <form onSubmit={handleSubmit} className="auth-form">
          {!isLogin && (
            <>
              <label htmlFor="auth-name">Имя</label>
              <input
                id="auth-name"
                value={name}
                onChange={e => setName(e.target.value)}
                type="text"
                placeholder="Как к вам обращаться"
                autoComplete="name"
                required
              />
            </>
          )}
          <label htmlFor="auth-email">Email</label>
          <input
            id="auth-email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
          <label htmlFor="auth-password">Пароль</label>
          <input
            id="auth-password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            type="password"
            placeholder="Не менее 8 символов"
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            required
            minLength={8}
          />
          {!isLogin && (
            <>
              <label htmlFor="auth-confirm-password">Повторите пароль</label>
              <input
                id="auth-confirm-password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                type="password"
                placeholder="Ещё раз"
                autoComplete="new-password"
                required
                minLength={8}
              />
              <p className="auth-hint">Пароль должен содержать не менее 8 символов.</p>
            </>
          )}
          <button type="submit" className="auth-primary">
            {isLogin ? 'Войти' : 'Зарегистрироваться'}
          </button>
        </form>
        {google}
        {isLogin ? (
          <>
            <p className="auth-switch"><Link to={`/forgot-password${returnQuery}`}>Забыли пароль?</Link></p>
            <p className="auth-switch">
              Нет аккаунта? <Link to={`/register${returnQuery}`}>Зарегистрироваться</Link>
            </p>
          </>
        ) : (
          <p className="auth-switch">
            Уже есть аккаунт? <Link to={`/login${returnQuery}`}>Войти</Link>
          </p>
        )}
      </div>
    </div>
  );
}

export default AuthForm;
