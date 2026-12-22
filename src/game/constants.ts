import type { CardColor, PlayerProfile } from './types';

export const COLORS: CardColor[] = ['red', 'yellow', 'green', 'blue'];

export const COLOR_NAMES: Record<CardColor, string> = {
  red: 'Kırmızı',
  yellow: 'Sarı',
  green: 'Yeşil',
  blue: 'Mavi',
};

export const COLOR_HEX: Record<CardColor, string> = {
  red: '#e5323f',
  yellow: '#f4b61d',
  green: '#1fa85b',
  blue: '#2e6de8',
};

export const TURN_MS = 15_000;
export const REVEAL_MS = 10_000;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
export const STARTING_HAND = 7;
export const KEY_PENALTY = 4;
export const WILD4_PENALTY = 4;
export const DRAW2_PENALTY = 2;
export const NAME_MAX = 16;
export const RECONNECT_GRACE_MS = 25_000;

export const PEER_PREFIX = 'dilanuno-v1-';

export const AVATARS = ['🦁', '🐍', '🦅', '🦡', '🦉', '🦌', '🦊', '🐈‍⬛'];

export const ACCENTS = ['#ff8db3', '#f6c667', '#8ee6c0', '#b89bff', '#7fc7ff', '#ffa07a'];

export const DEFAULT_PROFILE: PlayerProfile = {
  name: '',
  avatar: AVATARS[0],
  accent: ACCENTS[0],
};

export function sanitizeProfile(input: Partial<PlayerProfile> | null | undefined, fallback?: PlayerProfile): PlayerProfile {
  const rawName = typeof input?.name === 'string' ? input.name : fallback?.name ?? '';
  const name = rawName.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) || 'Misafir';
  const avatar =
    typeof input?.avatar === 'string' && AVATARS.includes(input.avatar) ? input.avatar : fallback?.avatar ?? AVATARS[0];
  const accent =
    typeof input?.accent === 'string' && ACCENTS.includes(input.accent) ? input.accent : fallback?.accent ?? ACCENTS[0];
  return { name, avatar, accent };
}

/** Room codes avoid lookalike characters (0/O, 1/I) so they are easy to read out loud. */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeRoomCode(length = 6): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = '';
  for (let i = 0; i < length; i += 1) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return out;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

export function makeToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function hostPeerId(code: string): string {
  return `${PEER_PREFIX}${code.toUpperCase()}`;
}
