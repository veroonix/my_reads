import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AuthForm from '../components/AuthForm';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { apiUrl } from '../utils/api';
import { getSafeReturnUrl } from '../utils/returnUrl';
import { setAccessToken } from '../utils/authFetch';

function RegisterPage({ onAuthenticated }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState('');
  const returnUrl = getSafeReturnUrl(searchParams.get('returnUrl'), '/');

  const handleRegister = async ({ name, email, password }) => {
    setError('');

    try {
      const response = await fetch(apiUrl('/register'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await response.json();

      if (response.ok && data.status === 'ok') {
        // При включённой верификации сервер не выдаёт токен.
        if (data.requiresVerification) {
          navigate('/check-email', { state: { email, returnUrl } });
          return;
        }

        if (data.accessToken) {
          setAccessToken(data.accessToken);
          onAuthenticated();
          navigate(returnUrl, { replace: true });
          return;
        }
      }

      setError(data.error || data.message || 'Не удалось зарегистрироваться');
    } catch (err) {
      setError('Ошибка сети. Попробуйте позже.');
    }
  };

  const handleGoogleSuccess = () => {
    onAuthenticated();
    navigate(returnUrl, { replace: true });
  };

  return (
    <AuthForm
      type="register"
      onSubmit={handleRegister}
      error={error}
      google={<GoogleSignInButton text="signup_with" onSuccess={handleGoogleSuccess} onError={setError} />}
    />
  );
}

export default RegisterPage;
