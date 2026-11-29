import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AuthForm from '../components/AuthForm';
import { apiUrl } from '../utils/api';
import { getSafeReturnUrl } from '../utils/returnUrl';

function RegisterPage({ setIsAuthenticated }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState('');

  const handleRegister = async ({ name, email, password }) => {
    setError('');
    const returnUrl = getSafeReturnUrl(searchParams.get('returnUrl'), '/');

    try {
      const response = await fetch(apiUrl('/register'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      });

      const data = await response.json();

      if (data.status === 'ok') {
        // При включённой верификации сервер не выдаёт токен — ждём подтверждения.
        if (data.requiresVerification) {
          navigate('/check-email', { state: { email, returnUrl } });
          return;
        }

        sessionStorage.setItem('accessToken', data.accessToken);
        setIsAuthenticated(true);
        navigate(returnUrl, { replace: true });
      } else {
        setError(data.error || data.message || 'Не удалось зарегистрироваться');
      }
    } catch (err) {
      setError('Ошибка сети. Попробуйте позже.');
    }
  };

  return <AuthForm type="register" onSubmit={handleRegister} error={error} />;
}

export default RegisterPage;
