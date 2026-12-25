export const BFF_CSRF_COOKIE = 'bb_csrf';

/**
 * Reads an arbitrary non-HttpOnly cookie value (such as `bb_csrf`).
 * Never reads or stores JWTs or touches localStorage/sessionStorage.
 */
export function readCookie(name: string, cookieSource?: string): string | undefined {
  const raw = cookieSource ?? (typeof document !== 'undefined' ? document.cookie : '');
  if (!raw) {
    return undefined;
  }
  for (const segment of raw.split(';')) {
    const trimmed = segment.trim();
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = trimmed.slice(0, eqIndex).trim();
    if (key !== name) {
      continue;
    }
    const value = trimmed.slice(eqIndex + 1).trim();
    if (!value) {
      return undefined;
    }
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return undefined;
}

export function readCsrfCookie(cookieSource?: string): string | undefined {
  return readCookie(BFF_CSRF_COOKIE, cookieSource);
}
