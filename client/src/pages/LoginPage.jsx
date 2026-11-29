import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AuthForm from '../components/AuthForm';
import { apiUrl } from '../utils/api';
import { getSafeReturnUrl } from '../utils/returnUrl';

function LoginPage({ setIsAuthenticated }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState('');

  const handleLogin = async ({ email, password }) => {
    setError('');
    try {
      const response = await fetch(apiUrl('/login'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (data.status === 'ok' && data.accessToken) {
        sessionStorage.setItem('accessToken', data.accessToken);
        setIsAuthenticated(true);
        navigate(getSafeReturnUrl(searchParams.get('returnUrl'), '/'), { replace: true });
      } else if (data.code === 'EMAIL_NOT_VERIFIED') {
        navigate('/check-email', {
          state: {
            email,
            returnUrl: getSafeReturnUrl(searchParams.get('returnUrl'), '/'),
          },
        });
      } else {
        setError(data.message || data.error || 'Проверьте email и пароль');
      }
    } catch (err) {
      setError('Ошибка сети. Попробуйте позже.');
    }
  };

  return <AuthForm type="login" onSubmit={handleLogin} error={error} />;
}

export default LoginPage;
