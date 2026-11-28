import { useState } from 'react';
import { Link } from 'react-router-dom';
import '../styles/Auth.css';

function AuthForm({ type, onSubmit }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    const formData = type === 'login'
      ? { email, password }
      : { name, email, password };
    onSubmit(formData);
  };

  const isLogin = type === 'login';

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-icon">{isLogin ? '📚' : '✍️'}</div>
        <h1>{isLogin ? 'С возвращением' : 'Создать аккаунт'}</h1>
        <p className="auth-lead">
          {isLogin
            ? 'Войдите, чтобы управлять своей библиотекой и отзывами.'
            : 'Зарегистрируйтесь, чтобы вести список прочитанных книг.'}
        </p>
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
            required
          />
          <label htmlFor="auth-password">Пароль</label>
          <input
            id="auth-password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            type="password"
            placeholder="Не менее 6 символов"
            required
            minLength={6}
          />
          <button type="submit" className="auth-primary">
            {isLogin ? 'Войти' : 'Зарегистрироваться'}
          </button>
        </form>
        {isLogin && (
          <p className="auth-switch"><Link to="/forgot-password">Забыли пароль?</Link></p>
        )}
      </div>
    </div>
  );
}

export default AuthForm;
