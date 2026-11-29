import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AuthForm from '../components/AuthForm';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { apiUrl } from '../utils/api';
import { getSafeReturnUrl } from '../utils/returnUrl';
import { setAccessToken } from '../utils/authFetch';

function LoginPage({ onAuthenticated }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState('');
  const returnUrl = getSafeReturnUrl(searchParams.get('returnUrl'), '/');

  const handleLogin = async ({ email, password }) => {
    setError('');

    try {
      const response = await fetch(apiUrl('/login'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (data.code === 'EMAIL_NOT_VERIFIED') {
        navigate('/check-email', {
          state: { email, returnUrl },
        });
        return;
      }

      if (response.ok && data.accessToken) {
        setAccessToken(data.accessToken);
        onAuthenticated();
        navigate(returnUrl, { replace: true });
        return;
      }

      setError(data.message || data.error || 'Проверьте email и пароль');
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
      type="login"
      onSubmit={handleLogin}
      error={error}
      google={<GoogleSignInButton text="signin_with" onSuccess={handleGoogleSuccess} onError={setError} />}
    />
  );
}

export default LoginPage;
