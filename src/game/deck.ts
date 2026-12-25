import { COLOR_NAMES, COLORS } from './constants';
import type { Card, CardColor, CardType } from './types';

export const DECK_SIZE = 115;

/**
 * Builds the full 115-card deck:
 *  - 4 colors x (0..9, two of each 1-9, skip, reverse, draw two) = 100 cards
 *  - 4 classic wild cards, 4 wild draw-four cards
 *  - 2 Anahtar (key) cards: a wild +4 that opens the chest and reveals opponents for 10 seconds
 *  - 2 Hogwarts cards: swap hands with a chosen opponent
 *  - 2 Dobby cards: recolor every colored card in the actor's own hand
 *  - 1 Voldemort card: Avada Kedavra — instantly wins the round (never dealt at round start)
 */
export function createDeck(startSeq: number): { cards: Card[]; nextSeq: number } {
  const cards: Card[] = [];
  let seq = startSeq;

  const push = (type: CardType, color: CardColor | null, value?: string) => {
    cards.push({ id: `c${seq}`, type, color, ...(value !== undefined ? { value } : {}) });
    seq += 1;
  };

  for (const color of COLORS) {
    push('number', color, '0');
    for (let n = 1; n <= 9; n += 1) {
      const value = String(n);
      push('number', color, value);
      push('number', color, value);
    }
    for (const action of ['skip', 'reverse', 'draw2'] as const) {
      push(action, color);
      push(action, color);
    }
  }

  for (let i = 0; i < 4; i += 1) push('wild', null);
  for (let i = 0; i < 4; i += 1) push('wild4', null);
  for (let i = 0; i < 2; i += 1) push('key', null);
  for (let i = 0; i < 2; i += 1) push('hogwarts', null);
  for (let i = 0; i < 2; i += 1) push('dobby', null);
  push('voldemort', null);

  return { cards, nextSeq: seq };
}

export function shuffle<T>(items: T[], rng: () => number = Math.random): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function isWildCard(card: Card): boolean {
  return (
    card.color === null ||
    card.type === 'wild' ||
    card.type === 'wild4' ||
    card.type === 'key' ||
    card.type === 'hogwarts' ||
    card.type === 'dobby'
  );
}

export function needsColorChoice(card: Card): boolean {
  // Voldemort is always playable and ends the round immediately, so it needs no color choice.
  return isWildCard(card) && card.type !== 'voldemort';
}

export function cardLabel(card: Card): string {
  switch (card.type) {
    case 'wild':
      return 'Joker';
    case 'wild4':
      return '+4 Joker';
    case 'key':
      return 'Anahtar Kartı';
    case 'hogwarts':
      return 'Hogwarts Kartı';
    case 'dobby':
      return 'Dobby Kartı';
    case 'voldemort':
      return 'Voldemort Kartı';
    case 'skip':
      return `${COLOR_NAMES[card.color!]} Atla`;
    case 'reverse':
      return `${COLOR_NAMES[card.color!]} Yön Değiştir`;
    case 'draw2':
      return `${COLOR_NAMES[card.color!]} +2`;
    default:
      return `${COLOR_NAMES[card.color!]} ${card.value}`;
  }
}

export function cardShortLabel(card: Card): string {
  switch (card.type) {
    case 'wild':
      return 'Joker';
    case 'wild4':
      return '+4';
    case 'key':
      return 'Anahtar';
    case 'hogwarts':
      return 'Hogwarts';
    case 'dobby':
      return 'Dobby';
    case 'voldemort':
      return 'Voldemort';
    case 'skip':
      return 'Atla';
    case 'reverse':
      return 'Yön Değiştir';
    case 'draw2':
      return '+2';
    default:
      return card.value ?? '?';
  }
}

const PICKER_TYPE_ORDER: Record<CardType, number> = {
  number: 0,
  skip: 1,
  reverse: 2,
  draw2: 3,
  wild: 4,
  wild4: 5,
  key: 6,
  hogwarts: 7,
  dobby: 8,
  voldemort: 9,
};

const PICKER_COLOR_ORDER: Record<CardColor, number> = { red: 0, yellow: 1, green: 2, blue: 3 };

const pickerTypeRank = (card: Card): number => PICKER_TYPE_ORDER[card.type] ?? 99;
const pickerColorRank = (card: Card): number => (card.color ? PICKER_COLOR_ORDER[card.color] ?? 9 : 9);

/**
 * Orders cards for the secret Mancho pickers so they are easy to scan:
 *  - numbers in sequence 0 → 9, all copies of the same number side by side
 *    (colours in red, yellow, green, blue order: e.g. all 0s, then all 1s…)
 *  - every Skip card together, then every Reverse card, then every +2 card
 *    (each in colour order)
 *  - Jokers together, +4 Jokers together
 *  - special cards grouped by kind: Anahtar, Hogwarts, Dobby, Voldemort
 */
export function sortPickerCards(cards: Card[]): Card[] {
  return cards
    .map((card, index) => ({ card, index }))
    .sort((a, b) => {
      const aNumber = a.card.type === 'number';
      const bNumber = b.card.type === 'number';
      if (aNumber && bNumber) {
        const valueDiff = Number(a.card.value) - Number(b.card.value);
        if (valueDiff !== 0) return valueDiff;
      } else {
        const typeDiff = pickerTypeRank(a.card) - pickerTypeRank(b.card);
        if (typeDiff !== 0) return typeDiff;
      }
      const colorDiff = pickerColorRank(a.card) - pickerColorRank(b.card);
      if (colorDiff !== 0) return colorDiff;
      return a.index - b.index;
    })
    .map((entry) => entry.card);
}

export interface PickerGroup {
  id: 'numbers' | 'actions' | 'wilds' | 'specials';
  title: string;
  cards: Card[];
}

/** Splits the sorted picker list into titled sections for the secret panel. */
export function groupPickerCards(cards: Card[]): PickerGroup[] {
  const sorted = sortPickerCards(cards);
  const defs: { id: PickerGroup['id']; title: string; match: (card: Card) => boolean }[] = [
    { id: 'numbers', title: 'Sayılar', match: (card) => card.type === 'number' },
    {
      id: 'actions',
      title: 'Aksiyonlar',
      match: (card) => card.type === 'skip' || card.type === 'reverse' || card.type === 'draw2',
    },
    { id: 'wilds', title: 'Jokerler', match: (card) => card.type === 'wild' || card.type === 'wild4' },
    {
      id: 'specials',
      title: 'Özel Kartlar',
      match: (card) => card.type === 'key' || card.type === 'hogwarts' || card.type === 'dobby' || card.type === 'voldemort',
    },
  ];
  return defs
    .map((def) => ({ id: def.id, title: def.title, cards: sorted.filter((card) => def.match(card)) }))
    .filter((group) => group.cards.length > 0);
}

export function sortHand(hand: Card[]): Card[] {
  const order: Record<CardType, number> = {
    number: 0,
    skip: 1,
    reverse: 1,
    draw2: 1,
    wild: 3,
    wild4: 3,
    key: 4,
    hogwarts: 5,
    dobby: 5,
    voldemort: 7,
  };
  const colorOrder: Record<string, number> = { red: 0, yellow: 1, green: 2, blue: 3 };
  return [...hand].sort((a, b) => {
    const t = order[a.type] - order[b.type];
    if (t !== 0) return t;
    const c = (colorOrder[a.color ?? ''] ?? 9) - (colorOrder[b.color ?? ''] ?? 9);
    if (c !== 0) return c;
    return (a.value ?? '').localeCompare(b.value ?? '');
  });
}
