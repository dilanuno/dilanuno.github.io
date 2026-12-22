import type { StoredGuestSession } from './game/types';

const GUEST_KEY = 'dilan-uno-guest-v1';

export function loadGuestSession(): StoredGuestSession | null {
  try {
    const raw = sessionStorage.getItem(GUEST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredGuestSession>;
    if (
      parsed.role === 'guest' &&
      typeof parsed.code === 'string' &&
      /^[A-Z0-9]{6}$/.test(parsed.code) &&
      typeof parsed.token === 'string' &&
      parsed.token.length > 10 &&
      typeof parsed.playerId === 'string' &&
      parsed.playerId.length > 0
    ) {
      return {
        role: 'guest',
        code: parsed.code,
        token: parsed.token,
        playerId: parsed.playerId,
      };
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function saveGuestSession(session: StoredGuestSession): void {
  try {
    sessionStorage.setItem(GUEST_KEY, JSON.stringify(session));
  } catch {
    /* ignore */
  }
}

export function clearGuestSession(): void {
  try {
    sessionStorage.removeItem(GUEST_KEY);
  } catch {
    /* ignore */
  }
}
