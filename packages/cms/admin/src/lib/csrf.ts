export function getCsrfToken(): string | null {
  const cookies = document.cookie.split(';').map((c) => c.trim());
  const csrfCookie = cookies.find((c) => c.startsWith('csrf_token='));
  return csrfCookie ? decodeURIComponent(csrfCookie.slice('csrf_token='.length)) : null;
}
