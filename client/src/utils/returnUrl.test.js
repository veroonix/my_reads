import { buildLoginUrl, getSafeReturnUrl, isAuthPath } from './returnUrl';

test('keeps local paths and query', () => {
  expect(getSafeReturnUrl('/books/abc?tab=reviews')).toBe('/books/abc?tab=reviews');
});

test('rejects external and protocol-relative URLs', () => {
  expect(getSafeReturnUrl('https://example.com')).toBe('/');
  expect(getSafeReturnUrl('//example.com')).toBe('/');
  expect(getSafeReturnUrl('/\\example.com')).toBe('/');
});

test('rejects auth pages to prevent redirect loops', () => {
  expect(getSafeReturnUrl('/login')).toBe('/');
  expect(getSafeReturnUrl('/register?returnUrl=%2Faccount')).toBe('/');
});

test('builds login URL with encoded return path', () => {
  expect(buildLoginUrl('/account?tab=sessions'))
    .toBe('/login?returnUrl=%2Faccount%3Ftab%3Dsessions');
  expect(buildLoginUrl('/')).toBe('/login');
});

test('detects auth paths', () => {
  expect(isAuthPath('/login')).toBe(true);
  expect(isAuthPath('/check-email')).toBe(true);
  expect(isAuthPath('/search')).toBe(false);
});
