import { render, screen, cleanup } from '@testing-library/react';
import App from './App';

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

test('guest sees the public home page instead of login', () => {
  window.history.pushState({}, '', '/');
  render(<App />);

  expect(screen.getByRole('heading', { name: /Читайте с удовольствием/i })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'С возвращением' })).not.toBeInTheDocument();
});

test('guest can open public search', () => {
  window.history.pushState({}, '', '/search');
  render(<App />);

  expect(screen.getByPlaceholderText('Введите название книги')).toBeInTheDocument();
});

test('register page is available at canonical route', async () => {
  window.history.pushState({}, '', '/register');
  render(<App />);

  expect(await screen.findByRole('heading', { name: 'Создать аккаунт' })).toBeInTheDocument();
});

test('login keeps a safe returnUrl in registration link', async () => {
  window.history.pushState({}, '', '/login?returnUrl=%2Faccount');
  render(<App />);

  expect(await screen.findByRole('link', { name: 'Зарегистрироваться' }))
    .toHaveAttribute('href', '/register?returnUrl=%2Faccount');
});

test('removed /auth/login path does not render auth page', async () => {
  window.history.pushState({}, '', '/auth/login');
  render(<App />);

  expect(await screen.findByPlaceholderText('Введите название книги')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'С возвращением' })).not.toBeInTheDocument();
});
