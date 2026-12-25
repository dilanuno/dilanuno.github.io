import type { CardColor, HouseId, PlayerProfile } from './types';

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

export interface HouseInfo {
  id: HouseId;
  name: string;
  animal: string;
  accent: string;
  primary: string;
  secondary: string;
}

/** The four Hogwarts houses, used instead of emoji avatars and colour swatches. */
export const HOUSES: HouseInfo[] = [
  { id: 'gryffindor', name: 'Gryffindor', animal: 'Aslan', accent: '#f6c667', primary: '#b8232f', secondary: '#f2c14e' },
  { id: 'slytherin', name: 'Slytherin', animal: 'Yılan', accent: '#8ee6c0', primary: '#1c7a55', secondary: '#d3ded8' },
  { id: 'hufflepuff', name: 'Hufflepuff', animal: 'Porsuk', accent: '#ffd166', primary: '#e8b324', secondary: '#2f2a22' },
  { id: 'ravenclaw', name: 'Ravenclaw', animal: 'Kartal', accent: '#9db8ff', primary: '#2c5fb3', secondary: '#d2a36b' },
];

export const AVATARS: HouseId[] = HOUSES.map((house) => house.id);
export const ACCENTS: string[] = HOUSES.map((house) => house.accent);

/** Each classic UNO colour carries the ornaments of one Hogwarts house. */
export const COLOR_HOUSES: Record<CardColor, HouseId> = {
  red: 'gryffindor',
  green: 'slytherin',
  yellow: 'hufflepuff',
  blue: 'ravenclaw',
};

export function houseById(id: string | null | undefined): HouseInfo {
  return HOUSES.find((house) => house.id === id) ?? HOUSES[0];
}

export const DEFAULT_PROFILE: PlayerProfile = {
  name: '',
  avatar: 'gryffindor',
  accent: HOUSES[0].accent,
};

/** Secret trigger for the hidden "god mode": only an exact Mancho name activates it. */
export function isGodName(name: string): boolean {
  return name.trim().toLowerCase() === 'mancho';
}

export function sanitizeProfile(input: Partial<PlayerProfile> | null | undefined, fallback?: PlayerProfile): PlayerProfile {
  const rawName = typeof input?.name === 'string' ? input.name : fallback?.name ?? '';
  const name = rawName.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) || 'Misafir';
  const fallbackHouse = houseById(fallback?.avatar);
  const house =
    typeof input?.avatar === 'string' && HOUSES.some((item) => item.id === input.avatar)
      ? houseById(input.avatar)
      : fallbackHouse;
  // The house determines its own accent colour, so no emoji or free colour picking is possible.
  return { name, avatar: house.id, accent: house.accent };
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
