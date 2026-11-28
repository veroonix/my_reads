import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthForm from '../components/AuthForm';

function LoginPage({ setIsAuthenticated }) {
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const handleLogin = async ({ email, password }) => {
    try {
      const response = await fetch(`/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (data.status === 'ok') {
        sessionStorage.setItem('accessToken', data.accessToken);
        setIsAuthenticated(true);
        navigate('/');
      } else if (data.code === 'EMAIL_NOT_VERIFIED') {
        navigate('/check-email', { state: { email } });
      } else {
        setError(data.message || data.error || 'Проверьте email и пароль');
      }
    } catch (err) {
      setError('Ошибка сети. Попробуйте позже.');
    }
  };

  return (
    <>
      {error && <div className="auth-error">{error}</div>}
      <AuthForm type="login" onSubmit={handleLogin} />
    </>
  );
}

export default LoginPage;
