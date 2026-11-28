import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthForm from '../components/AuthForm';

function RegisterPage() {
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const handleRegister = async ({ name, email, password }) => {
    try {
      const response = await fetch(`/api/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      });

      const data = await response.json();

      if (data.status === 'ok') {
        // При включённой верификации сервер не выдаёт токен — ждём подтверждения.
        if (data.requiresVerification) {
          navigate('/check-email', { state: { email } });
          return;
        }
        sessionStorage.setItem('accessToken', data.accessToken);
        window.location.href = '/';
      } else {
        setError(data.error || 'Не удалось зарегистрироваться');
      }
    } catch (err) {
      setError('Ошибка сети. Попробуйте позже.');
    }
  };

  return (
    <>
      {error && <div className="auth-error">{error}</div>}
      <AuthForm type="register" onSubmit={handleRegister} />
    </>
  );
}

export default RegisterPage;
