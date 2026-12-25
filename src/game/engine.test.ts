import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TIMING,
  addPlayer,
  applyTimeout,
  clearExpiredReveal,
  createRoom,
  drawCard,
  drawChosenCard,
  getPublicState,
  hasActiveColor,
  isCardPlayable,
  playCard,
  playableCards,
  removePlayer,
  startRound,
  swapHandCard,
  topCard,
} from './engine';
import { COLOR_HOUSES, HOUSES, isGodName, sanitizeProfile } from './constants';
import { DECK_SIZE, createDeck, groupPickerCards, isWildCard, sortPickerCards } from './deck';
import type { ActionResult, Card, CardColor, CardType, PlayerProfile, RoomState } from './types';

const NOW = 1_700_000_000_000;

const profiles: PlayerProfile[] = [
  { name: 'Dilan', avatar: 'gryffindor', accent: '#f6c667' },
  { name: 'Ayşe', avatar: 'hufflepuff', accent: '#ffd166' },
  { name: 'Mehmet', avatar: 'slytherin', accent: '#8ee6c0' },
  { name: 'Zeynep', avatar: 'ravenclaw', accent: '#9db8ff' },
];

function card(id: string, type: CardType, color: CardColor | null, value?: string): Card {
  return { id, type, color, ...(value !== undefined ? { value } : {}) };
}

function lobby(count: number, timing = DEFAULT_TIMING): RoomState {
  const { room } = createRoom('ABC123', profiles[0], NOW, timing);
  for (let i = 1; i < count; i += 1) {
    const res = addPlayer(room, profiles[i], NOW);
    expect(res.ok).toBe(true);
  }
  return room;
}

function deckOf(count: number, color: CardColor = 'green'): Card[] {
  return Array.from({ length: count }, (_, i) => card(`dk${i}`, 'number', color, String(i % 10)));
}

function controlled(
  room: RoomState,
  now: number,
  setup: {
    top: Card;
    color: CardColor;
    hands: Card[][];
    deck?: Card[];
    current?: number;
    direction?: 1 | -1;
  },
): void {
  room.phase = 'playing';
  room.discard = [setup.top];
  room.activeColor = setup.color;
  room.currentIndex = setup.current ?? 0;
  room.direction = setup.direction ?? 1;
  room.turnDeadline = now + room.turnMs;
  room.reveal = null;
  room.chest = { opened: false, openedBy: null, openedByName: null };
  room.winnerId = null;
  room.log = [];
  room.deck = setup.deck ?? deckOf(20, 'green');
  room.players.forEach((player, index) => {
    player.hand = setup.hands[index] ?? [];
  });
}

describe('deck', () => {
  it('builds a 115 card deck with two keys, two Hogwarts cards, two Dobby cards, one Voldemort card and standard UNO cards', () => {
    const { cards, nextSeq } = createDeck(0);
    expect(cards).toHaveLength(DECK_SIZE);
    expect(nextSeq).toBe(DECK_SIZE);
    expect(new Set(cards.map((c) => c.id)).size).toBe(DECK_SIZE);

    const count = (type: CardType) => cards.filter((c) => c.type === type).length;
    expect(count('key')).toBe(2);
    expect(count('hogwarts')).toBe(2);
    expect(count('dobby')).toBe(2);
    expect(count('voldemort')).toBe(1);
    expect(count('wild')).toBe(4);
    expect(count('wild4')).toBe(4);
    expect(count('number')).toBe(76);
    for (const color of ['red', 'yellow', 'green', 'blue'] as CardColor[]) {
      const colored = cards.filter((c) => c.color === color);
      expect(colored).toHaveLength(25);
      expect(colored.filter((c) => c.type === 'number' && c.value === '0')).toHaveLength(1);
    }
    expect(cards.filter((c) => isWildCard(c))).toHaveLength(15);
    expect(cards.filter((c) => c.type === 'voldemort' && c.color === null)).toHaveLength(1);
  });
});

describe('secret picker ordering', () => {
  const c = (id: string, type: CardType, color: CardColor | null, value?: string): Card => ({
    id,
    type,
    color,
    ...(value !== undefined ? { value } : {}),
  });

  const mixed: Card[] = [
    c('voldemort', 'voldemort', null),
    c('blue5', 'number', 'blue', '5'),
    c('skipBlue', 'skip', 'blue'),
    c('red1a', 'number', 'red', '1'),
    c('wild4', 'wild4', null),
    c('yellow5', 'number', 'yellow', '5'),
    c('reverseYellow', 'reverse', 'yellow'),
    c('red0', 'number', 'red', '0'),
    c('hogwarts', 'hogwarts', null),
    c('red5', 'number', 'red', '5'),
    c('draw2Green', 'draw2', 'green'),
    c('wild', 'wild', null),
    c('green5', 'number', 'green', '5'),
    c('skipRed', 'skip', 'red'),
    c('dobby', 'dobby', null),
    c('red1b', 'number', 'red', '1'),
    c('reverseRed', 'reverse', 'red'),
    c('key', 'key', null),
    c('blue9', 'number', 'blue', '9'),
    c('draw2Red', 'draw2', 'red'),
  ];

  it('sorts numbers 0→9 with colours side by side, then groups Skips, Reverses, +2s, Jokers and specials by kind', () => {
    const before = mixed.map((card) => card.id);
    const sorted = sortPickerCards(mixed);
    expect(sorted.map((card) => card.id)).toEqual([
      // numbers: 0, 1s, 5s (red, yellow, green, blue), 9
      'red0',
      'red1a',
      'red1b',
      'red5',
      'yellow5',
      'green5',
      'blue5',
      'blue9',
      // every Skip together, then every Reverse, then every +2 (each in colour order)
      'skipRed',
      'skipBlue',
      'reverseRed',
      'reverseYellow',
      'draw2Red',
      'draw2Green',
      // Jokers side by side, then special cards grouped by kind
      'wild',
      'wild4',
      'key',
      'hogwarts',
      'dobby',
      'voldemort',
    ]);
    // The original deck array is never mutated.
    expect(mixed.map((card) => card.id)).toEqual(before);
  });

  it('splits the sorted list into titled sections and omits empty ones', () => {
    const groups = groupPickerCards(mixed);
    expect(groups.map((group) => ({ id: group.id, title: group.title, count: group.cards.length }))).toEqual([
      { id: 'numbers', title: 'Sayılar', count: 8 },
      { id: 'actions', title: 'Aksiyonlar', count: 6 },
      { id: 'wilds', title: 'Jokerler', count: 2 },
      { id: 'specials', title: 'Özel Kartlar', count: 4 },
    ]);
    expect(groups[1].cards.map((card) => card.id)).toEqual([
      'skipRed',
      'skipBlue',
      'reverseRed',
      'reverseYellow',
      'draw2Red',
      'draw2Green',
    ]);
    expect(groups[3].cards.map((card) => card.id)).toEqual(['key', 'hogwarts', 'dobby', 'voldemort']);

    const onlyActions = groupPickerCards([c('s1', 'skip', 'red'), c('s2', 'skip', 'yellow')]);
    expect(onlyActions.map((group) => group.title)).toEqual(['Aksiyonlar']);
    expect(groupPickerCards([])).toEqual([]);
  });

  it('keeps identical cards stable and sorts a full shuffled 115-card deck without losing any card', () => {
    const { cards } = createDeck(0);
    const shuffled = [...cards].reverse();
    const sorted = sortPickerCards(shuffled);
    expect(sorted).toHaveLength(DECK_SIZE);
    expect(new Set(sorted.map((card) => card.id)).size).toBe(DECK_SIZE);
    // Two identical red 1s keep their relative order from the shuffled input
    // (the input is reversed, so c2 comes before c1 there and stays first).
    const redOnes = sorted.filter((card) => card.type === 'number' && card.color === 'red' && card.value === '1').map((card) => card.id);
    expect(redOnes).toEqual(['c2', 'c1']);
    // The last four cards are the special cards in their group order.
    expect(sorted.slice(-7).map((card) => card.type)).toEqual(['key', 'key', 'hogwarts', 'hogwarts', 'dobby', 'dobby', 'voldemort']);
    // All skip cards sit in one contiguous block right before the reverses.
    const types = sorted.map((card) => card.type);
    const firstSkip = types.indexOf('skip');
    const lastSkip = types.lastIndexOf('skip');
    expect(types.slice(firstSkip, lastSkip + 1).every((type) => type === 'skip')).toBe(true);
    expect(types[lastSkip + 1]).toBe('reverse');
    const firstReverse = types.indexOf('reverse');
    const lastReverse = types.lastIndexOf('reverse');
    expect(types.slice(firstReverse, lastReverse + 1).every((type) => type === 'reverse')).toBe(true);
    expect(types[lastReverse + 1]).toBe('draw2');
  });
});

describe('lobby', () => {
  it('allows at most four players and rejects joins after the game starts', () => {
    const room = lobby(4);
    const fifth = addPlayer(room, { name: 'Fazla', avatar: '🦊', accent: '#ffa07a' }, NOW);
    expect(fifth.ok).toBe(false);
    expect(room.players).toHaveLength(4);

    const res = startRound(room, room.hostId, NOW);
    expect(res.ok).toBe(true);
    const late = addPlayer(room, { name: 'Geç', avatar: '🦊', accent: '#ffa07a' }, NOW);
    expect(late.ok).toBe(false);
  });

  it('sanitizes names and makes duplicate names unique', () => {
    const room = lobby(2);
    const third = addPlayer(room, { name: '  Dilan  ', avatar: 'gecersiz', accent: 'yok' }, NOW);
    expect(third.ok).toBe(true);
    if (third.ok) {
      expect(third.player.name).toBe('Dilan (2)');
      expect(third.player.avatar).toBe('hufflepuff');
      expect(third.player.accent).toBe('#ffd166');
    }
  });

  it('only lets the host start and requires at least two players', () => {
    const solo = lobby(1);
    expect(startRound(solo, solo.hostId, NOW).ok).toBe(false);

    const room = lobby(2);
    const guest = room.players[1];
    expect(startRound(room, guest.id, NOW).ok).toBe(false);
    expect(room.phase).toBe('lobby');
    expect(startRound(room, room.hostId, NOW).ok).toBe(true);
    expect(room.phase).toBe('playing');
  });
});

describe('starting a round', () => {
  it('deals 7 cards, starts on a number card and sets a 15 second deadline', () => {
    const room = lobby(4);
    const res = startRound(room, room.hostId, NOW);
    expect(res.ok).toBe(true);
    expect(room.round).toBe(1);
    expect(room.phase).toBe('playing');
    expect(room.turnDeadline).toBe(NOW + 15_000);
    expect(topCard(room)?.type).toBe('number');
    expect(room.activeColor).toBe(topCard(room)?.color);
    // Everyone gets 7 cards; players before the first playable turn may have auto-drawn one extra card.
    room.players.forEach((player) => expect(player.hand.length).toBeGreaterThanOrEqual(7));
    expect(room.log.some((l) => l.text.includes('Yeni el başladı'))).toBe(true);
    expect(room.log.some((l) => l.text.includes('İlk sıra'))).toBe(true);
  });

  it('never deals the single Voldemort card in starting hands or opening auto-draws; it waits in the deck', () => {
    for (let trial = 0; trial < 40; trial += 1) {
      const room = lobby(2 + (trial % 3));
      expect(startRound(room, room.hostId, NOW).ok).toBe(true);
      for (const player of room.players) {
        expect(player.hand.some((c) => c.type === 'voldemort')).toBe(false);
      }
      expect(topCard(room)?.type).not.toBe('voldemort');
      expect(room.deck.filter((c) => c.type === 'voldemort')).toHaveLength(1);
      // The card is in the deck, never duplicated: full deck still intact.
      const all = [...room.deck, ...room.discard, ...room.players.flatMap((p) => p.hand)];
      expect(all.filter((c) => c.type === 'voldemort')).toHaveLength(1);
      expect(all).toHaveLength(DECK_SIZE);
    }
  });

  it('starts a rematch and keeps scores', () => {
    const room = lobby(3);
    expect(startRound(room, room.hostId, NOW).ok).toBe(true);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [[card('a', 'number', 'red', '7')], [card('b', 'number', 'blue', '2')], [card('c', 'number', 'green', '2')]],
      deck: deckOf(10, 'red'),
    });
    const win = playCard(room, room.players[0].id, 'a', {}, NOW);
    expect(win.ok).toBe(true);
    expect(room.phase).toBe('finished');
    expect(room.players[0].score).toBe(1);

    const rematch = startRound(room, room.hostId, NOW + 1000);
    expect(rematch.ok).toBe(true);
    expect(room.round).toBe(2);
    expect(room.turnDeadline).toBe(NOW + 1000 + 15_000);
    expect(room.players[0].score).toBe(1);
    expect(room.chest.opened).toBe(false);
    expect(room.reveal).toBeNull();
    expect(room.winnerId).toBeNull();
    room.players.forEach((player) => expect(player.hand.length).toBeGreaterThanOrEqual(7));
  });
});

describe('playability', () => {
  const top = card('top', 'number', 'red', '5');
  it('matches color, number, action symbol and wilds', () => {
    expect(isCardPlayable(card('a', 'number', 'red', '2'), top, 'red')).toBe(true);
    expect(isCardPlayable(card('b', 'number', 'blue', '5'), top, 'red')).toBe(true);
    expect(isCardPlayable(card('c', 'number', 'blue', '6'), top, 'red')).toBe(false);
    expect(isCardPlayable(card('d', 'skip', 'blue'), top, 'red')).toBe(false);
    expect(isCardPlayable(card('e', 'wild', null), top, 'red')).toBe(true);
    expect(isCardPlayable(card('f', 'key', null), top, 'red')).toBe(true);
    expect(isCardPlayable(card('g', 'hogwarts', null), top, 'red')).toBe(true);

    const topSkip = card('topSkip', 'skip', 'green');
    expect(isCardPlayable(card('h', 'skip', 'blue'), topSkip, 'green')).toBe(true);
    expect(isCardPlayable(card('i', 'reverse', 'blue'), topSkip, 'green')).toBe(false);
  });

  it('rejects out-of-turn plays, missing cards, wrong colors and missing wild color choices', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('r1', 'number', 'red', '7'), card('b1', 'number', 'blue', '2'), card('w1', 'wild', null)],
        [card('r2', 'number', 'red', '1')],
      ],
    });
    const [p0, p1] = room.players;
    expect(playCard(room, p0.id, 'r2', {}, NOW).ok).toBe(false); // not in hand
    expect(playCard(room, p1.id, 'r2', {}, NOW).ok).toBe(false); // not their turn
    expect(playCard(room, p0.id, 'b1', {}, NOW).ok).toBe(false); // blue 2 cannot go on red 5
    expect(playCard(room, p0.id, 'w1', {}, NOW).ok).toBe(false); // wild needs a color
    expect(room.players[0].hand).toHaveLength(3);
    expect(room.currentIndex).toBe(0);
    expect(playCard(room, p0.id, 'r1', {}, NOW).ok).toBe(true);
  });
});

describe('house rule: automatic single-card draw and one move per turn', () => {
  it('draws exactly one card and passes the turn when the player has nothing playable', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      current: 1,
      hands: [
        [card('b1', 'number', 'blue', '1')],
        [card('p1r', 'number', 'red', '9'), card('p1x', 'number', 'red', '8')],
      ],
      // draw order is pop(): green 4 is drawn first and then no further card should be drawn
      deck: [card('d-extra', 'number', 'green', '6'), card('d-top', 'number', 'green', '4')],
    });
    const [p0, p1] = room.players;
    const t = NOW + 500;
    const res = playCard(room, p1.id, 'p1r', {}, t);
    expect(res.ok).toBe(true);

    // P0 had no playable card: exactly one card was drawn, then the turn went back to P1.
    expect(p0.hand.map((c) => c.id)).toEqual(['b1', 'd-top']);
    expect(room.deck.map((c) => c.id)).toEqual(['d-extra']);
    expect(room.players[room.currentIndex].id).toBe(p1.id);
    expect(p1.hand.map((c) => c.id)).toEqual(['p1x']);
    expect(topCard(room)?.id).toBe('p1r');
    expect(room.turnDeadline).toBe(t + 15_000);
    expect(room.log.some((l) => l.text.includes('desteden 1 kart çekti ve sıra Ayşe oyuncusuna geçti'))).toBe(true);
    const autoDraws = (res.animations ?? []).filter((a) => a.type === 'autoDraw');
    expect(autoDraws).toHaveLength(1);
    expect(autoDraws[0]).toMatchObject({ type: 'autoDraw', playerId: p0.id, count: 1 });
  });

  it('passes the turn even when the single drawn card matches the active color', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      current: 1,
      hands: [
        [card('b1', 'number', 'blue', '1')],
        [card('p1r', 'number', 'red', '9'), card('p1x', 'number', 'red', '8')],
      ],
      // P0 draws a red 3, which would be playable — the turn must still pass without playing it
      deck: [card('d-green', 'number', 'green', '6'), card('d-red', 'number', 'red', '3')],
    });
    const [p0, p1] = room.players;
    const res = playCard(room, p1.id, 'p1r', {}, NOW + 200);
    expect(res.ok).toBe(true);

    expect(p0.hand.map((c) => c.id)).toEqual(['b1', 'd-red']);
    expect(topCard(room)?.id).toBe('p1r'); // drawn red 3 was not auto-played
    expect(room.players[room.currentIndex].id).toBe(p1.id);
    expect(room.deck.map((c) => c.id)).toEqual(['d-green']);
    expect((res.animations ?? []).find((a) => a.type === 'autoDraw')).toMatchObject({ playerId: p0.id, count: 1 });
  });

  it('does not draw when the player already has a wild card or a matching number', () => {
    const wildRoom = lobby(2);
    startRound(wildRoom, wildRoom.hostId, NOW);
    controlled(wildRoom, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      current: 1,
      hands: [
        [card('w1', 'wild', null), card('b1', 'number', 'blue', '1')],
        [card('p1r', 'number', 'red', '9'), card('p1x', 'number', 'red', '8')],
      ],
      deck: deckOf(5, 'green'),
    });
    const wildDeckBefore = wildRoom.deck.length;
    const wildRes = playCard(wildRoom, wildRoom.players[1].id, 'p1r', {}, NOW);
    expect(wildRes.ok).toBe(true);
    expect(wildRoom.players[0].hand.map((c) => c.id)).toEqual(['w1', 'b1']);
    expect(wildRoom.deck).toHaveLength(wildDeckBefore);
    expect(wildRoom.players[wildRoom.currentIndex].id).toBe(wildRoom.players[0].id);
    expect((wildRes.animations ?? []).some((a) => a.type === 'autoDraw')).toBe(false);

    const matchRoom = lobby(2);
    startRound(matchRoom, matchRoom.hostId, NOW);
    controlled(matchRoom, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      current: 1,
      hands: [
        [card('b9', 'number', 'blue', '9')],
        [card('p1r', 'number', 'red', '9'), card('p1x', 'number', 'red', '8')],
      ],
      deck: deckOf(5, 'green'),
    });
    const matchDeckBefore = matchRoom.deck.length;
    const matchRes = playCard(matchRoom, matchRoom.players[1].id, 'p1r', {}, NOW);
    expect(matchRes.ok).toBe(true);
    // Blue 9 matches the number of the played red 9, so the player keeps their turn without drawing.
    expect(matchRoom.players[0].hand.map((c) => c.id)).toEqual(['b9']);
    expect(matchRoom.deck).toHaveLength(matchDeckBefore);
    expect(matchRoom.players[matchRoom.currentIndex].id).toBe(matchRoom.players[0].id);
    expect((matchRes.animations ?? []).some((a) => a.type === 'autoDraw')).toBe(false);
  });

  it('auto-passes through several players, one card each, until a player can move', () => {
    const room = lobby(3);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      current: 1,
      hands: [
        [card('y1', 'number', 'yellow', '2')],
        [card('p1r', 'number', 'red', '9'), card('p1x', 'number', 'red', '8')],
        [card('b1', 'number', 'blue', '1')],
      ],
      // P2 draws yellow 4, P0 draws green 6; neither is playable, then P1 has red 8 and plays on
      deck: [card('d-green', 'number', 'green', '6'), card('d-yellow', 'number', 'yellow', '4')],
    });
    const [p0, p1, p2] = room.players;
    const res = playCard(room, p1.id, 'p1r', {}, NOW + 300);
    expect(res.ok).toBe(true);

    expect(p2.hand.map((c) => c.id)).toEqual(['b1', 'd-yellow']);
    expect(p0.hand.map((c) => c.id)).toEqual(['y1', 'd-green']);
    expect(p1.hand.map((c) => c.id)).toEqual(['p1x']);
    expect(room.deck).toHaveLength(0);
    expect(room.players[room.currentIndex].id).toBe(p1.id);
    expect(room.turnDeadline).toBe(NOW + 300 + 15_000);
    const autoDraws = (res.animations ?? []).filter((a) => a.type === 'autoDraw');
    expect(autoDraws).toHaveLength(2);
    expect(autoDraws[0]).toMatchObject({ playerId: p2.id, count: 1 });
    expect(autoDraws[1]).toMatchObject({ playerId: p0.id, count: 1 });
  });

  it('reshuffles the discard pile for the single automatic draw when the deck is empty', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      current: 1,
      hands: [
        [card('b1', 'number', 'blue', '1')],
        [card('p1r', 'number', 'red', '9'), card('p1x', 'number', 'red', '8')],
      ],
      deck: [],
    });
    room.discard = [card('t', 'number', 'red', '5')];
    const res = playCard(room, room.players[1].id, 'p1r', {}, NOW + 400);
    expect(res.ok).toBe(true);

    // The only recyclable discard card (old top red 5) is drawn as the single automatic draw.
    expect(room.players[0].hand.map((c) => c.id)).toEqual(['b1', 't']);
    expect(room.deck).toHaveLength(0);
    expect(topCard(room)?.id).toBe('p1r');
    expect(room.players[room.currentIndex].id).toBe(room.players[1].id);
    expect(room.players.reduce((n, p) => n + p.hand.length, 0) + room.deck.length + room.discard.length).toBe(4);
    expect((res.animations ?? []).find((a) => a.type === 'autoDraw')).toMatchObject({ playerId: room.players[0].id, count: 1 });
  });
});

describe('action cards', () => {
  it('skip: three players lose their turn; in a two-player game the same player goes again and auto-draws one card if stuck', () => {
    const three = lobby(3);
    startRound(three, three.hostId, NOW);
    controlled(three, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('s', 'skip', 'red'), card('sx', 'number', 'red', '8')],
        [card('a', 'number', 'red', '1')],
        [card('b', 'number', 'red', '2'), card('b2', 'number', 'red', '3')],
      ],
    });
    const t = NOW + 100;
    expect(playCard(three, three.players[0].id, 's', {}, t).ok).toBe(true);
    expect(three.players[three.currentIndex].id).toBe(three.players[2].id);
    expect(three.turnDeadline).toBe(t + 15_000);

    const two = lobby(2);
    startRound(two, two.hostId, NOW);
    controlled(two, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [[card('s', 'skip', 'red'), card('b1', 'number', 'blue', '1')], [card('a', 'number', 'red', '1')]],
      deck: [card('d-red', 'number', 'red', '3'), card('d-green', 'number', 'green', '6')],
    });
    const res = playCard(two, two.players[0].id, 's', {}, NOW);
    expect(res.ok).toBe(true);
    // The same player continues, but the blue 1 is not playable on a red Skip.
    // They automatically draw exactly ONE card (green 6), which is not played, and the turn passes.
    expect(two.players[0].hand.map((c) => c.id)).toEqual(['b1', 'd-green']);
    expect(two.deck.map((c) => c.id)).toEqual(['d-red']);
    expect(two.players[two.currentIndex].id).toBe(two.players[1].id);
    const autoDraws = (res.animations ?? []).filter((a) => a.type === 'autoDraw');
    expect(autoDraws).toHaveLength(1);
    expect(autoDraws[0]).toMatchObject({
      type: 'autoDraw',
      playerId: two.players[0].id,
      count: 1,
    });
  });

  it('reverse changes direction and skips in a two-player game', () => {
    const four = lobby(4);
    startRound(four, four.hostId, NOW);
    controlled(four, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('r', 'reverse', 'red'), card('r2', 'number', 'red', '7')],
        [card('a', 'number', 'red', '1')],
        [card('b', 'number', 'red', '2')],
        [card('c', 'number', 'red', '3')],
      ],
    });
    const res = playCard(four, four.players[0].id, 'r', {}, NOW);
    expect(res.ok).toBe(true);
    expect(four.direction).toBe(-1);
    expect(four.players[four.currentIndex].id).toBe(four.players[3].id);

    const two = lobby(2);
    startRound(two, two.hostId, NOW);
    controlled(two, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [[card('r', 'reverse', 'red'), card('r2', 'number', 'red', '7')], [card('a', 'number', 'red', '1')]],
    });
    expect(playCard(two, two.players[0].id, 'r', {}, NOW).ok).toBe(true);
    expect(two.players[two.currentIndex].id).toBe(two.players[0].id);
  });

  it('draw two gives the next player two cards and skips them', () => {
    const room = lobby(3);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('d2', 'draw2', 'red'), card('extra', 'number', 'red', '7')],
        [card('a', 'number', 'red', '1')],
        [card('b', 'number', 'red', '2'), card('b2', 'number', 'green', '3')],
      ],
      deck: deckOf(10, 'green'),
    });
    const res = playCard(room, room.players[0].id, 'd2', {}, NOW);
    expect(res.ok).toBe(true);
    expect(room.players[1].hand).toHaveLength(3); // 1 + 2, and they are skipped so no refill
    expect(room.players[room.currentIndex].id).toBe(room.players[2].id);
    // P2 already had green so no automatic draw.
    expect(room.players[2].hand).toHaveLength(2);
  });

  it('wild draw four lets the player pick the color and gives four cards', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('w4', 'wild4', null), card('b', 'number', 'blue', '7')],
        [card('a', 'number', 'red', '1')],
      ],
      deck: deckOf(10, 'green'),
    });
    expect(playCard(room, room.players[0].id, 'w4', {}, NOW).ok).toBe(false);
    const res = playCard(room, room.players[0].id, 'w4', { color: 'blue' }, NOW);
    expect(res.ok).toBe(true);
    expect(room.activeColor).toBe('blue');
    expect(room.players[1].hand).toHaveLength(5);
    expect(room.currentIndex).toBe(0); // skipped in a 2 player game, P0 goes again
    expect(room.players[0].hand.map((c) => c.id)).toEqual(['b']);
  });

  it('classic wild changes color, the next player auto-draws one card and passes', () => {
    const room = lobby(3);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('w', 'wild', null), card('x', 'number', 'red', '7')],
        [card('a', 'number', 'red', '1')],
        [card('b', 'number', 'yellow', '2')],
      ],
      deck: [card('y', 'number', 'yellow', '9')],
    });
    const res = playCard(room, room.players[0].id, 'w', { color: 'yellow' }, NOW);
    expect(res.ok).toBe(true);
    expect(room.activeColor).toBe('yellow');
    // P1 has no playable card, so P1 draws exactly one card (a yellow 9) but still passes;
    // P2 already holds a yellow card and starts their turn normally.
    expect(room.players[1].hand.map((c) => c.id)).toEqual(['a', 'y']);
    expect(room.deck).toHaveLength(0);
    expect(room.players[room.currentIndex].id).toBe(room.players[2].id);
    const autoDraws = (res.animations ?? []).filter((a) => a.type === 'autoDraw');
    expect(autoDraws).toHaveLength(1);
    expect(autoDraws[0]).toMatchObject({ playerId: room.players[1].id, count: 1 });
  });
});

describe('key card, chest and wand reveal', () => {
  it('opens the chest, +4 to the next player and reveals every opponent hand to the key player for 10 seconds', () => {
    const room = lobby(3);
    startRound(room, room.hostId, NOW);
    const t = NOW + 5000;
    controlled(room, t, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('key', 'key', null), card('g', 'number', 'green', '8')],
        [card('a1', 'number', 'red', '1'), card('a2', 'number', 'blue', '2')],
        [card('b1', 'number', 'red', '3'), card('b2', 'number', 'yellow', '4'), card('b3', 'number', 'green', '6')],
      ],
      deck: deckOf(10, 'green'),
    });
    const [p0, p1, p2] = room.players;

    // Other cards never open the chest.
    const noKeyRoom = lobby(2);
    startRound(noKeyRoom, noKeyRoom.hostId, NOW);
    controlled(noKeyRoom, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [[card('r', 'number', 'red', '7'), card('x', 'number', 'blue', '2')], [card('a', 'number', 'red', '1')]],
    });
    expect(playCard(noKeyRoom, noKeyRoom.players[0].id, 'r', {}, NOW).ok).toBe(true);
    expect(noKeyRoom.chest.opened).toBe(false);

    const res = playCard(room, p0.id, 'key', { color: 'green' }, t);
    expect(res.ok).toBe(true);
    expect(room.chest).toEqual({ opened: true, openedBy: p0.id, openedByName: 'Dilan' });
    expect(room.reveal).toEqual({ by: p0.id, byName: 'Dilan', until: t + 10_000 });
    expect(room.activeColor).toBe('green');
    expect(p1.hand).toHaveLength(6); // +4, skipped
    expect(room.players[room.currentIndex].id).toBe(p2.id); // p2 had green, no auto draw
    expect(p2.hand).toHaveLength(3);

    const keyEvent = (res.animations ?? []).find((a) => a.type === 'keyOpened');
    expect(keyEvent).toMatchObject({ type: 'keyOpened', byId: p0.id, firstOpen: true, revealMs: 10_000 });
    if (keyEvent?.type === 'keyOpened') {
      expect(keyEvent.targetIds.sort()).toEqual([p1.id, p2.id].sort());
    }

    // While active, the key player sees every opponent's full hand.
    const p0View = getPublicState(room, p0.id, t + 1000);
    expect(p0View.reveal).toMatchObject({ by: p0.id, remainingMs: 9000 });
    expect(p0View.players.find((p) => p.id === p1.id)?.hand?.map((c) => c.id)).toEqual([
      'a1',
      'a2',
      ...room.players[1].hand.slice(2).map((c) => c.id),
    ]);
    expect(p0View.players.find((p) => p.id === p2.id)?.hand).toHaveLength(3);

    // Other players only see counts, even though they know a reveal is happening.
    const p1View = getPublicState(room, p1.id, t + 1000);
    expect(p1View.reveal).toMatchObject({ by: p0.id });
    expect(p1View.players.find((p) => p.id === p0.id)?.hand).toBeUndefined();
    expect(p1View.players.find((p) => p.id === p2.id)?.hand).toBeUndefined();
    expect(p1View.players.find((p) => p.id === p1.id)?.hand).toHaveLength(6);

    // After 10 seconds the reveal is stripped, even before the room state is cleaned.
    const p0After = getPublicState(room, p0.id, t + 10_001);
    expect(p0After.reveal).toBeNull();
    expect(p0After.players.find((p) => p.id === p1.id)?.hand).toBeUndefined();
    expect(p0After.players.find((p) => p.id === p2.id)?.hand).toBeUndefined();
    expect(clearExpiredReveal(room, t + 10_001)).toBe(true);
    expect(room.reveal).toBeNull();
    expect(clearExpiredReveal(room, t + 10_001)).toBe(false);
  });

  it('a second key keeps the chest opened by the first player and refreshes the 10 second reveal', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    const t = NOW + 1000;
    controlled(room, t, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('k1', 'key', null), card('r', 'number', 'red', '9')],
        [card('a', 'number', 'red', '1'), card('b', 'number', 'green', '2')],
      ],
      deck: deckOf(10, 'green'),
    });
    const [p0, p1] = room.players;
    expect(playCard(room, p0.id, 'k1', { color: 'red' }, t).ok).toBe(true);
    expect(room.chest.openedBy).toBe(p0.id);
    // P0 plays again (2 players); give P1 the second key to test a different opener.
    controlled(room, t + 20_000, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('p0r', 'number', 'red', '3')],
        [card('k2', 'key', null), card('p1r', 'number', 'red', '4'), card('g', 'number', 'green', '5')],
      ],
      deck: deckOf(10, 'green'),
      current: 1,
    });
    room.chest = { opened: true, openedBy: p0.id, openedByName: 'Dilan' };
    const t2 = t + 21_000;
    const res = playCard(room, p1.id, 'k2', { color: 'green' }, t2);
    expect(res.ok).toBe(true);
    expect(room.chest.openedBy).toBe(p0.id);
    expect(room.reveal).toEqual({ by: p1.id, byName: 'Ayşe', until: t2 + 10_000 });
    expect((res.animations ?? []).find((a) => a.type === 'keyOpened')).toMatchObject({ firstOpen: false });
    // P0 took 4 cards + auto-refill until green.
    expect(room.players[0].hand.length).toBeGreaterThanOrEqual(5);
  });
});

describe('Hogwarts card', () => {
  it('swaps both hands in a two-player game; the opponent auto-draws one card and passes back when stuck', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('h', 'hogwarts', null), card('p0a', 'number', 'red', '7'), card('p0b', 'number', 'blue', '2')],
        [card('p1a', 'number', 'red', '1'), card('p1b', 'number', 'green', '8'), card('p1c', 'number', 'yellow', '4')],
      ],
      deck: deckOf(10, 'green'),
    });
    const [p0, p1] = room.players;
    const res = playCard(room, p0.id, 'h', { color: 'green' }, NOW);
    expect(res.ok).toBe(true);
    // P0 now holds what P1 had. P1 holds P0's two remaining cards (no green, nothing playable),
    // so P1 automatically draws exactly one card and the turn passes back to P0.
    expect(p0.hand.map((c) => c.id)).toEqual(['p1a', 'p1b', 'p1c']);
    expect(room.activeColor).toBe('green');
    expect(room.players[room.currentIndex].id).toBe(p0.id);
    expect(p1.hand.map((c) => c.id)).toEqual(['p0a', 'p0b', 'dk9']);
    expect(room.deck).toHaveLength(9);
    const autoDraws = (res.animations ?? []).filter((a) => a.type === 'autoDraw');
    expect(autoDraws).toHaveLength(1);
    expect(autoDraws[0]).toMatchObject({ playerId: p1.id, count: 1 });

    const swap = (res.animations ?? []).find((a) => a.type === 'hogwartsSwap');
    expect(swap).toMatchObject({
      type: 'hogwartsSwap',
      actorId: p0.id,
      targetId: p1.id,
      actorOldCount: 2,
      targetOldCount: 3,
    });
    expect(room.log.some((l) => l.text.includes('Hogwarts') && l.text.includes('havada uçurarak'))).toBe(true);
  });

  it('requires and respects an explicit target with three or four players', () => {
    const room = lobby(4);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('h', 'hogwarts', null), card('p0a', 'number', 'red', '7')],
        [card('p1a', 'number', 'red', '1')],
        [card('p2a', 'number', 'red', '2')],
        [card('p3a', 'number', 'red', '3'), card('p3b', 'number', 'red', '4'), card('p3c', 'number', 'red', '6')],
      ],
      deck: deckOf(10, 'red'),
    });
    const [p0, p1, p2, p3] = room.players;
    expect(playCard(room, p0.id, 'h', { color: 'red' }, NOW).ok).toBe(false); // target required
    expect(playCard(room, p0.id, 'h', { color: 'red', targetId: p0.id }, NOW).ok).toBe(false); // self not allowed
    expect(playCard(room, p0.id, 'h', { color: 'red', targetId: 'yok' }, NOW).ok).toBe(false);

    const res = playCard(room, p0.id, 'h', { color: 'red', targetId: p3.id }, NOW);
    expect(res.ok).toBe(true);
    expect(p0.hand.map((c) => c.id)).toEqual(['p3a', 'p3b', 'p3c']);
    expect(p3.hand.map((c) => c.id)).toEqual(['p0a']);
    expect(p1.hand.map((c) => c.id)).toEqual(['p1a']);
    expect(p2.hand.map((c) => c.id)).toEqual(['p2a']);
    // Normal turn order continues with the next player after the actor (P1).
    expect(room.players[room.currentIndex].id).toBe(p1.id);
  });

  it('does not declare an immediate win when Hogwarts is played as the last card', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('h', 'hogwarts', null)],
        [card('p1a', 'number', 'red', '1'), card('p1b', 'number', 'red', '2')],
      ],
      // draw order is pop(): blue 1 is drawn by P1, then the turn passes back to P0
      deck: [card('d-red', 'number', 'red', '9'), card('d-blue', 'number', 'blue', '1')],
    });
    const [p0, p1] = room.players;
    const res = playCard(room, p0.id, 'h', { color: 'red' }, NOW);
    expect(res.ok).toBe(true);
    expect(room.phase).toBe('playing');
    expect(room.winnerId).toBeNull();
    expect(p0.hand.map((c) => c.id)).toEqual(['p1a', 'p1b']);
    // P1 has no cards: they auto-draw exactly one card, it is not played, and the turn passes to P0.
    expect(p1.hand.map((c) => c.id)).toEqual(['d-blue']);
    expect(room.deck.map((c) => c.id)).toEqual(['d-red']);
    expect(topCard(room)?.id).toBe('h');
    expect(room.players[room.currentIndex].id).toBe(p0.id);
    const autoDraws = (res.animations ?? []).filter((a) => a.type === 'autoDraw');
    expect(autoDraws).toHaveLength(1);
    expect(autoDraws[0]).toMatchObject({ playerId: p1.id, count: 1 });
  });
});

describe('Dobby card', () => {
  it('recolors every colored card in the actor\'s own hand but keeps the active color', () => {
    const room = lobby(3);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [
          card('dobby', 'dobby', null),
          card('r9', 'number', 'red', '9'),
          card('b2', 'number', 'blue', '2'),
          card('s1', 'skip', 'green'),
          card('w1', 'wild', null),
          card('h1', 'hogwarts', null),
        ],
        [card('p1a', 'number', 'red', '1'), card('p1b', 'number', 'blue', '2')],
        [card('p2a', 'number', 'yellow', '3'), card('p2b', 'draw2', 'blue')],
      ],
      deck: deckOf(10, 'red'),
    });
    const [p0, p1, p2] = room.players;
    const res = playCard(room, p0.id, 'dobby', { color: 'green' }, NOW + 100);
    expect(res.ok).toBe(true);

    // Active color and discard top: Dobby stays in the middle, active color is still red.
    expect(topCard(room)?.id).toBe('dobby');
    expect(room.activeColor).toBe('red');
    // Actor's own colored cards all became green; wild-type cards stay colorless.
    expect(p0.hand.map((c) => c.id)).toEqual(['r9', 'b2', 's1', 'w1', 'h1']);
    expect(p0.hand.map((c) => c.color)).toEqual(['green', 'green', 'green', null, null]);
    expect(p0.hand[0]).toMatchObject({ type: 'number', value: '9', color: 'green' });
    expect(p0.hand[3]).toMatchObject({ type: 'wild', color: null });
    expect(p0.hand[4]).toMatchObject({ type: 'hogwarts', color: null });
    // Opponents' hands are completely untouched by Dobby now.
    expect(p1.hand.map((c) => c.color)).toEqual(['red', 'blue']);
    expect(p2.hand.map((c) => c.color)).toEqual(['yellow', 'blue']);

    // P1 has a red card and can move normally; the turn simply advances one seat.
    expect(room.players[room.currentIndex].id).toBe(p1.id);
    expect(p1.hand).toHaveLength(2);
    expect(p0.hand).toHaveLength(5);
    const snap = (res.animations ?? []).find((a) => a.type === 'dobbySnap');
    expect(snap).toMatchObject({
      type: 'dobbySnap',
      actorId: p0.id,
      actorName: 'Dilan',
      color: 'green',
      coloredCardCount: 3,
      changedCount: 2,
    });
    expect(snap).not.toHaveProperty('targetId');
    expect((res.animations ?? []).some((a) => a.type === 'cardPlayed')).toBe(false);
    expect(room.lastMove).toMatchObject({ type: 'dobby', color: 'green', playerId: p0.id });
    expect(room.lastMove).not.toHaveProperty('targetId');
    expect(room.log.some((l) => l.text.includes('elindeki 3 renkli kart Yeşil renge dönüştü'))).toBe(true);
    // The hand stays private for other viewers.
    const view = getPublicState(room, p1.id, NOW + 200);
    expect(view.players.find((p) => p.id === p0.id)?.hand).toBeUndefined();
    expect(view.activeColor).toBe('red');
  });

  it('never touches opponents\' hands, even if an old targetId is passed along', () => {
    const room = lobby(3);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('dobby', 'dobby', null), card('p0b', 'number', 'blue', '1'), card('p0y', 'number', 'yellow', '2')],
        [card('p1a', 'number', 'red', '1'), card('p1b', 'number', 'blue', '2')],
        [card('p2a', 'number', 'red', '2'), card('p2b', 'number', 'green', '3')],
      ],
      deck: deckOf(10, 'red'),
    });
    const [p0, p1, p2] = room.players;
    const res = playCard(room, p0.id, 'dobby', { color: 'green', targetId: p1.id }, NOW + 150);
    expect(res.ok).toBe(true);

    expect(p0.hand.map((c) => c.color)).toEqual(['green', 'green']);
    expect(p1.hand.map((c) => c.color)).toEqual(['red', 'blue']);
    expect(p2.hand.map((c) => c.color)).toEqual(['red', 'green']);
    expect(room.activeColor).toBe('red');
    expect(room.players[room.currentIndex].id).toBe(p1.id);
    expect((res.animations ?? []).find((a) => a.type === 'dobbySnap')).toMatchObject({
      actorId: p0.id,
      color: 'green',
      coloredCardCount: 2,
      changedCount: 2,
    });
  });

  it('makes the actor\'s remaining colored cards playable when the active color is chosen', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('dobby', 'dobby', null), card('b1', 'number', 'blue', '1'), card('y2', 'number', 'yellow', '2'), card('r3', 'number', 'red', '3'), card('w1', 'wild', null)],
        [card('p1a', 'number', 'red', '1'), card('p1b', 'number', 'red', '2')],
      ],
      deck: deckOf(10, 'green'),
    });
    const [p0, p1] = room.players;
    const res = playCard(room, p0.id, 'dobby', { color: 'red' }, NOW + 100);
    expect(res.ok).toBe(true);

    expect(room.activeColor).toBe('red');
    expect(topCard(room)?.id).toBe('dobby');
    expect(p0.hand.map((c) => c.color)).toEqual(['red', 'red', 'red', null]);
    // All three colored cards now match the unchanged active color and are playable.
    expect(p0.hand.slice(0, 3).every((c) => isCardPlayable(c, topCard(room), room.activeColor))).toBe(true);
    expect(p1.hand.map((c) => c.color)).toEqual(['red', 'red']);
    // P1 holds red cards, so P1 starts their turn normally without an auto-draw.
    expect(room.players[room.currentIndex].id).toBe(p1.id);
    expect(room.deck).toHaveLength(10);
    const snap = (res.animations ?? []).find((a) => a.type === 'dobbySnap');
    expect(snap).toMatchObject({ actorId: p0.id, color: 'red', coloredCardCount: 3, changedCount: 2 });
    expect((res.animations ?? []).some((a) => a.type === 'autoDraw')).toBe(false);
  });

  it('can be played as the last card to win without touching the opponent hand', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('dobby', 'dobby', null)],
        [card('p1a', 'number', 'red', '1'), card('p1b', 'number', 'blue', '2')],
      ],
      deck: deckOf(8, 'green'),
    });
    const [p0, p1] = room.players;
    const res = playCard(room, p0.id, 'dobby', { color: 'yellow' }, NOW + 300);
    expect(res.ok).toBe(true);
    expect(room.phase).toBe('finished');
    expect(room.winnerId).toBe(p0.id);
    expect(room.players[0].score).toBe(1);
    expect(p1.hand.map((c) => c.color)).toEqual(['red', 'blue']);
    expect(p0.hand).toHaveLength(0);
    expect(room.activeColor).toBe('red');
    const animations = res.animations ?? [];
    expect(animations.find((a) => a.type === 'dobbySnap')).toMatchObject({
      actorId: p0.id,
      color: 'yellow',
      coloredCardCount: 0,
      changedCount: 0,
    });
    expect(animations.some((a) => a.type === 'win')).toBe(true);
  });

  it('timeout auto-play uses Dobby, picks the active color for the actor\'s hand and passes the turn', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('dobby', 'dobby', null), card('p0b', 'number', 'blue', '1')],
        [card('p1a', 'number', 'red', '1'), card('p1b', 'number', 'red', '2')],
      ],
      deck: deckOf(10, 'green'),
    });
    const [p0, p1] = room.players;
    const res = applyTimeout(room, NOW + 15_000);
    expect(res.ok).toBe(true);

    // Only Dobby is playable; the auto move picks the active color (red) for P0's own hand.
    expect(topCard(room)?.id).toBe('dobby');
    expect(room.activeColor).toBe('red');
    expect(p0.hand.map((c) => c.id)).toEqual(['p0b']);
    expect(p0.hand[0].color).toBe('red');
    expect(p1.hand.map((c) => c.color)).toEqual(['red', 'red']);
    expect(room.players[room.currentIndex].id).toBe(p1.id); // P1 has red cards and moves next
    const snap = (res.animations ?? []).find((a) => a.type === 'dobbySnap');
    expect(snap).toMatchObject({ actorId: p0.id, color: 'red', coloredCardCount: 1, changedCount: 1 });
    expect(room.lastMove).toMatchObject({ type: 'dobby', auto: true, color: 'red' });
  });
});

describe('drawing and automatic timeout moves', () => {
  it('manual draw takes one card and passes the turn', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [[card('p0r', 'number', 'red', '9')], [card('p1r', 'number', 'red', '2')]],
      deck: [card('d1', 'number', 'green', '1'), card('d2', 'number', 'yellow', '2')],
    });
    const t = NOW + 700;
    const res = drawCard(room, room.players[0].id, t);
    expect(res.ok).toBe(true);
    expect(room.players[0].hand.map((c) => c.id)).toEqual(['p0r', 'd2']);
    expect(room.players[room.currentIndex].id).toBe(room.players[1].id);
    expect(room.turnDeadline).toBe(t + 15_000);
    expect(drawCard(room, room.players[0].id, t).ok).toBe(false);
  });

  it('timeout auto-plays a legal card, using skip/reverse first when hands are balanced', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [
          card('hog', 'hogwarts', null),
          card('key', 'key', null),
          card('nr', 'number', 'red', '7'),
          card('rr', 'reverse', 'red'),
        ],
        [
          card('p1r', 'number', 'red', '1'),
          card('p1b', 'number', 'blue', '2'),
          card('p1g', 'number', 'green', '3'),
          card('p1y', 'number', 'yellow', '4'),
        ],
      ],
      deck: deckOf(10, 'red'),
    });
    const t = NOW + 15_000;
    const res = applyTimeout(room, t);
    expect(res.ok).toBe(true);
    expect(res.animations?.[0]).toMatchObject({
      type: 'timeout',
      playerId: room.players[0].id,
      cardLabel: 'Kırmızı Yön Değiştir',
    });
    expect(room.players[0].hand.map((c) => c.id)).toEqual(['hog', 'key', 'nr']);
    expect(topCard(room)?.id).toBe('rr');
    expect(room.lastMove?.auto).toBe(true);
    // Two-player reverse gives the same player the next turn as a continuation.
    expect(room.players[room.currentIndex].id).toBe(room.players[0].id);
  });

  it('timeout plays a plain active-color number when there is no action or wild card', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('hog', 'hogwarts', null), card('nr', 'number', 'red', '7'), card('b1', 'number', 'blue', '1')],
        [
          card('p1r', 'number', 'red', '1'),
          card('p1b', 'number', 'blue', '2'),
          card('p1g', 'number', 'green', '3'),
        ],
      ],
      deck: deckOf(10, 'red'),
    });
    const res = applyTimeout(room, NOW + 15_000);
    expect(res.ok).toBe(true);
    expect(topCard(room)?.id).toBe('nr');
    expect(room.players[room.currentIndex].id).toBe(room.players[1].id);
    expect(room.players[0].hand.map((c) => c.id)).toEqual(['hog', 'b1']);
  });

  it('timeout uses Hogwarts to shed a much bigger hand onto a player with fewer cards', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [
          card('hog', 'hogwarts', null),
          card('b1', 'number', 'blue', '1'),
          card('b2', 'number', 'blue', '2'),
          card('b3', 'number', 'blue', '3'),
          card('b4', 'number', 'blue', '4'),
        ],
        [card('p1r', 'number', 'red', '1')],
      ],
      deck: deckOf(10, 'red'),
    });
    const res = applyTimeout(room, NOW + 15_000);
    expect(res.ok).toBe(true);
    expect(topCard(room)?.id).toBe('hog');
    expect(room.players[0].hand.map((c) => c.id)).toEqual(['p1r']);
    expect(room.players[1].hand.slice(0, 4).map((c) => c.id)).toEqual(['b1', 'b2', 'b3', 'b4']);
    expect((res.animations ?? []).some((a) => a.type === 'hogwartsSwap')).toBe(true);
    expect(room.players[room.currentIndex].id).toBe(room.players[1].id);
  });

  it('timeout picks a color for a wild card and auto-plays a key when it is the best option', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('key', 'key', null), card('b', 'number', 'blue', '1'), card('b2', 'number', 'blue', '2')],
        [card('p1r', 'number', 'red', '1'), card('p1b', 'number', 'blue', '3')],
      ],
      deck: deckOf(10, 'green'),
    });
    const t = NOW + 15_000;
    const res = applyTimeout(room, t);
    expect(res.ok).toBe(true);
    expect(topCard(room)?.id).toBe('key');
    expect(room.activeColor).toBe('blue');
    expect(room.chest.opened).toBe(true);
    expect(room.reveal?.by).toBe(room.players[0].id);
    expect(res.animations?.some((a) => a.type === 'keyOpened')).toBe(true);
    // P0 goes again (2 players) and now has blue cards.
    expect(room.players[room.currentIndex].id).toBe(room.players[0].id);
  });

  it('timeout auto-draws and passes if no card can be played', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('b', 'number', 'blue', '1')],
        [card('p1r', 'number', 'red', '1'), card('p1b', 'number', 'blue', '3')],
      ],
      deck: [card('dblue', 'number', 'blue', '8')],
    });
    const t = NOW + 15_000;
    const res = applyTimeout(room, t);
    expect(res.ok).toBe(true);
    expect(res.animations?.[0]).toMatchObject({ type: 'timeout' });
    expect(room.players[0].hand.map((c) => c.id)).toEqual(['b', 'dblue']);
    expect(room.players[room.currentIndex].id).toBe(room.players[1].id);
    expect(room.phase).toBe('playing');
  });

  it('timeout with a Hogwarts-only hand picks an opponent and resolves the swap', () => {
    const room = lobby(3);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('h', 'hogwarts', null)],
        [card('p1a', 'number', 'red', '1'), card('p1b', 'number', 'red', '2')],
        [card('p2a', 'number', 'red', '3'), card('p2b', 'number', 'red', '4'), card('p2c', 'number', 'red', '6')],
      ],
      deck: deckOf(10, 'red'),
    });
    const res = applyTimeout(room, NOW + 15_000);
    expect(res.ok).toBe(true);
    const swap = (res.animations ?? []).find((a) => a.type === 'hogwartsSwap');
    expect(swap).toMatchObject({ targetId: room.players[1].id }); // fewest cards
    expect(room.players[0].hand).toHaveLength(2);
    expect(room.phase).toBe('playing');
  });
});

describe('Voldemort card (Avada Kedavra)', () => {
  it('instantly wins the round, destroys every opponent hand and emits the avadaKedavra event', () => {
    const room = lobby(3);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('voldemort', 'voldemort', null), card('p0r', 'number', 'red', '9'), card('p0b', 'number', 'blue', '2')],
        [card('p1a', 'number', 'red', '1'), card('p1b', 'number', 'blue', '2'), card('p1g', 'number', 'green', '3')],
        [card('p2a', 'number', 'yellow', '4'), card('p2w', 'wild', null)],
      ],
      deck: deckOf(10, 'red'),
    });
    const [p0, p1, p2] = room.players;
    const res = playCard(room, p0.id, 'voldemort', {}, NOW + 200);
    expect(res.ok).toBe(true);

    expect(room.phase).toBe('finished');
    expect(room.winnerId).toBe(p0.id);
    expect(p0.score).toBe(1);
    expect(room.turnDeadline).toBeNull();
    expect(topCard(room)?.id).toBe('voldemort');
    expect(room.activeColor).toBe('red');
    // The winner keeps the rest of their hand; every opponent hand is dust.
    expect(p0.hand.map((c) => c.id)).toEqual(['p0r', 'p0b']);
    expect(p1.hand).toHaveLength(0);
    expect(p2.hand).toHaveLength(0);
    expect(room.lastMove).toMatchObject({ type: 'voldemort', playerId: p0.id, playerName: 'Dilan' });
    const animations = res.animations ?? [];
    expect(animations.find((a) => a.type === 'avadaKedavra')).toMatchObject({
      type: 'avadaKedavra',
      actorId: p0.id,
      actorName: 'Dilan',
      destroyedCards: 5,
      targets: [
        { id: p1.id, name: 'Ayşe', cardCount: 3 },
        { id: p2.id, name: 'Mehmet', cardCount: 2 },
      ],
    });
    expect(animations.some((a) => a.type === 'cardPlayed')).toBe(false);
    expect(animations.some((a) => a.type === 'win')).toBe(true);
    expect(room.log.some((l) => l.text.includes('Avada Kedavra') && l.text.includes('toz olup uçtu'))).toBe(true);
    const view = getPublicState(room, p1.id, NOW + 300);
    expect(view.currentId).toBeNull();
    expect(view.winnerId).toBe(p0.id);
    // No further action is possible after Avada Kedavra.
    expect(playCard(room, p1.id, 'anything', {}, NOW + 400).ok).toBe(false);
  });

  it('is always playable without a color choice and the automatic timeout uses it first', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('voldemort', 'voldemort', null), card('p0r', 'number', 'red', '9'), card('p0b', 'number', 'blue', '2')],
        [card('p1a', 'number', 'red', '1'), card('p1b', 'number', 'blue', '2')],
      ],
      deck: deckOf(10, 'red'),
    });
    const [p0, p1] = room.players;
    expect(isCardPlayable(card('v', 'voldemort', null), card('top', 'number', 'green', '8'), 'green')).toBe(true);
    const res = applyTimeout(room, NOW + 15_000);
    expect(res.ok).toBe(true);
    expect(res.animations?.[0]).toMatchObject({ type: 'timeout', playerId: p0.id });
    expect(res.animations?.some((a) => a.type === 'avadaKedavra')).toBe(true);
    expect(room.phase).toBe('finished');
    expect(room.winnerId).toBe(p0.id);
    expect(room.lastMove).toMatchObject({ type: 'voldemort', auto: true });
    expect(p0.hand.map((c) => c.id)).toEqual(['p0r', 'p0b']);
    expect(p1.hand).toHaveLength(0);
  });

  it('only enters a hand by being drawn from the deck, then can be played on the next turn', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('p0r', 'number', 'red', '9'), card('p0b', 'number', 'blue', '1')],
        [card('p1r', 'number', 'red', '2'), card('p1g', 'number', 'green', '3')],
      ],
      // Voldemort sits on top of the deck and is drawn manually.
      deck: [card('d-green', 'number', 'green', '4'), card('voldemort', 'voldemort', null)],
    });
    const [p0, p1] = room.players;

    // P0 draws Voldemort with the normal one-card draw and the turn passes (no auto-play).
    const draw = drawCard(room, p0.id, NOW + 100);
    expect(draw.ok).toBe(true);
    expect(p0.hand.map((c) => c.id)).toEqual(['p0r', 'p0b', 'voldemort']);
    expect(room.players[room.currentIndex].id).toBe(p1.id);
    expect(room.phase).toBe('playing');

    // P1 plays a red card; then P0 gets the turn and may play the drawn Voldemort.
    expect(playCard(room, p1.id, 'p1r', {}, NOW + 200).ok).toBe(true);
    expect(room.players[room.currentIndex].id).toBe(p0.id);
    const win = playCard(room, p0.id, 'voldemort', {}, NOW + 300);
    expect(win.ok).toBe(true);
    expect(room.phase).toBe('finished');
    expect(room.winnerId).toBe(p0.id);
    expect(p0.hand.map((c) => c.id)).toEqual(['p0r', 'p0b']);
    expect(p1.hand).toHaveLength(0);
    expect((win.animations ?? []).find((a) => a.type === 'avadaKedavra')).toMatchObject({ destroyedCards: 1 });
  });
});

describe('card flight animation events', () => {
  it('emits cardPlayed for regular cards and cardDrawn for manual draws (with suit targets)', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [
        [card('r9', 'number', 'red', '9'), card('r8', 'number', 'red', '8'), card('b1', 'number', 'blue', '1')],
        [card('p1r', 'number', 'red', '2'), card('p1b', 'number', 'yellow', '3')],
      ],
      deck: [card('d-green', 'number', 'green', '4'), card('d-top', 'number', 'blue', '8')],
    });
    const [p0, p1] = room.players;
    const playRes = playCard(room, p0.id, 'r9', {}, NOW + 100);
    expect(playRes.ok).toBe(true);
    expect((playRes.animations ?? []).find((a) => a.type === 'cardPlayed')).toMatchObject({
      type: 'cardPlayed',
      playerId: p0.id,
      playerName: 'Dilan',
      card: { id: 'r9', type: 'number', color: 'red', value: '9' },
    });

    // P1 plays red 2; then P0 manually draws blue 8 from the top of the deck.
    expect(playCard(room, p1.id, 'p1r', {}, NOW + 200).ok).toBe(true);
    expect(room.players[room.currentIndex].id).toBe(p0.id);
    const drawRes = drawCard(room, p0.id, NOW + 300);
    expect(drawRes.ok).toBe(true);
    expect((drawRes.animations ?? []).find((a) => a.type === 'cardDrawn')).toMatchObject({
      type: 'cardDrawn',
      playerId: p0.id,
      playerName: 'Dilan',
      count: 1,
    });
    expect(p0.hand.map((c) => c.id)).toEqual(['r8', 'b1', 'd-top']);
  });

  it('does not emit cardPlayed for cards that have their own full-screen magic animations', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [[card('h', 'hogwarts', null), card('r9', 'number', 'red', '9')], [card('p1r', 'number', 'red', '2')]],
      deck: deckOf(5, 'red'),
    });
    const res = playCard(room, room.players[0].id, 'h', { color: 'red' }, NOW);
    expect(res.ok).toBe(true);
    const animations = res.animations ?? [];
    expect(animations.some((a) => a.type === 'cardPlayed')).toBe(false);
    expect(animations.some((a) => a.type === 'hogwartsSwap')).toBe(true);
  });
});

describe('Hogwarts houses and the hidden name trigger', () => {
  it('sanitizes any profile into a valid house and always derives its accent from the house', () => {
    expect(sanitizeProfile({ name: '  Dilan  ', avatar: 'ravenclaw', accent: 'pink' })).toEqual({
      name: 'Dilan',
      avatar: 'ravenclaw',
      accent: '#9db8ff',
    });
    expect(
      sanitizeProfile({ name: 'Eski', avatar: '🦉', accent: '#fff' }, { name: '', avatar: 'hufflepuff', accent: '#000' }),
    ).toEqual({ name: 'Eski', avatar: 'hufflepuff', accent: '#ffd166' });
    expect(sanitizeProfile(null, { name: 'Yedek', avatar: 'slytherin', accent: '#000' })).toEqual({
      name: 'Yedek',
      avatar: 'slytherin',
      accent: '#8ee6c0',
    });
    expect(sanitizeProfile({ name: '   ' }).name).toBe('Misafir');
  });

  it('maps the four classic UNO colours to the matching Hogwarts houses', () => {
    expect(COLOR_HOUSES).toEqual({ red: 'gryffindor', green: 'slytherin', yellow: 'hufflepuff', blue: 'ravenclaw' });
    expect(HOUSES.map((house) => house.id)).toEqual(['gryffindor', 'slytherin', 'hufflepuff', 'ravenclaw']);
  });

  it('activates only for a trimmed, case-insensitive exact "Mancho"', () => {
    expect(isGodName('Mancho')).toBe(true);
    expect(isGodName('  mancho ')).toBe(true);
    expect(isGodName('MANCHO')).toBe(true);
    expect(isGodName('Mancho (2)')).toBe(false);
    expect(isGodName('Manchoo')).toBe(false);
    expect(isGodName('Man')).toBe(false);
    expect(isGodName('')).toBe(false);
  });
});

describe('hidden "Mancho" god mode', () => {
  it('marks only an exact Mancho player as god and keeps that flag out of public snapshots', () => {
    const { room } = createRoom('ABC123', profiles[0], NOW);
    addPlayer(room, { name: 'Mancho', avatar: 'slytherin', accent: '#8ee6c0' }, NOW);
    addPlayer(room, { name: 'MANCHO', avatar: 'hufflepuff', accent: '#ffd166' }, NOW); // duplicate -> "MANCHO (2)"
    expect(room.players[0].god).toBeUndefined();
    expect(room.players[1].god).toBe(true);
    expect(room.players[2].name).toBe('MANCHO (2)');
    expect(room.players[2].god).toBeUndefined();
    for (const viewer of room.players) {
      const view = getPublicState(room, viewer.id, NOW);
      expect(view.godMode).toBeUndefined();
      expect(view.godDeck).toBeUndefined();
      expect(view.godTime).toBeUndefined();
      expect(JSON.stringify(view)).not.toContain('"god"');
    }
  });

  it('lets Mancho draw any chosen card from the deck with the same log and turn pass as a normal draw', () => {
    const { room } = createRoom('ABC123', { name: 'Mancho', avatar: 'slytherin', accent: '#8ee6c0' }, NOW);
    addPlayer(room, profiles[0], NOW);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      current: 0,
      hands: [
        [card('m0r', 'number', 'red', '9'), card('m0b', 'number', 'blue', '1')],
        [card('p1r', 'number', 'red', '2'), card('p1y', 'number', 'yellow', '3')],
      ],
      // top of deck is d-top; Mancho picks d-wild4 from the middle instead.
      deck: [
        card('d-red7', 'number', 'red', '7'),
        card('d-wild4', 'wild4', null),
        card('d-hogwarts', 'hogwarts', null),
        card('d-top', 'number', 'blue', '3'),
      ],
    });
    const [mancho, other] = room.players;
    const beforeLogs = room.log.length;
    const res = drawChosenCard(room, mancho.id, 'd-wild4', NOW + 100);
    expect(res.ok).toBe(true);
    expect(mancho.hand.map((c) => c.id)).toEqual(['m0r', 'm0b', 'd-wild4']);
    expect(room.deck.map((c) => c.id)).toEqual(['d-red7', 'd-hogwarts', 'd-top']);
    expect(room.discard.map((c) => c.id)).toEqual(['t']); // top card did not change
    expect(room.lastMove).toMatchObject({ type: 'draw', playerId: mancho.id, label: '1 kart' });
    expect(room.players[room.currentIndex].id).toBe(other.id);
    const newLogs = room.log.slice(beforeLogs).map((l) => l.text).join(' | ');
    expect(newLogs).toContain('Mancho desteden 1 kart çekti ve pas geçti.');
    expect(newLogs.toLowerCase()).not.toContain('god');
    expect(newLogs.toLowerCase()).not.toContain('özel');
    expect((res.animations ?? []).find((a) => a.type === 'cardDrawn')).toMatchObject({ playerId: mancho.id, count: 1 });

    // A normal player can never use the chosen-card draw, even on their own turn.
    controlled(room, NOW + 200, {
      top: card('t2', 'number', 'red', '5'),
      color: 'red',
      current: 1, // the normal player's turn: they cannot use the secret draw
      hands: [[card('a', 'number', 'red', '1')], [card('b', 'number', 'red', '2')]],
      deck: [card('x1', 'wild4', null), card('x2', 'number', 'green', '4')],
    });
    expect(drawChosenCard(room, other.id, 'x1', NOW + 300).ok).toBe(false);
    // Mancho cannot draw out of turn either.
    expect(drawChosenCard(room, mancho.id, 'x1', NOW + 300).ok).toBe(false);
  });

  it('pauses automatic drawing for a stuck Mancho, then accepts the chosen deck card', () => {
    const { room } = createRoom('ABC123', { name: 'Mancho', avatar: 'slytherin', accent: '#8ee6c0' }, NOW);
    addPlayer(room, profiles[0], NOW);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      current: 1, // Dilan is about to play; Mancho (seat 0) is next and has nothing playable.
      hands: [
        [card('m0b', 'number', 'blue', '1')],
        [card('p1r', 'number', 'red', '9'), card('p1x', 'number', 'red', '8')],
      ],
      deck: [card('d-green', 'number', 'green', '4'), card('d-hogwarts', 'hogwarts', null), card('d-top', 'number', 'blue', '6')],
    });
    const [mancho, dilan] = room.players;
    const playTime = NOW + 400;
    const play = playCard(room, dilan.id, 'p1r', {}, playTime);
    expect(play.ok).toBe(true);

    // Normal players would auto-draw one card immediately. Mancho's turn pauses instead.
    expect(room.players[room.currentIndex].id).toBe(mancho.id);
    expect(mancho.hand.map((c) => c.id)).toEqual(['m0b']);
    expect(room.deck).toHaveLength(3);
    expect(room.turnDeadline).toBe(playTime + 15_000);

    // Mancho then picks any card from the deck as the single draw.
    const chosen = drawChosenCard(room, mancho.id, 'd-hogwarts', playTime + 500);
    expect(chosen.ok).toBe(true);
    expect(mancho.hand.map((c) => c.id)).toEqual(['m0b', 'd-hogwarts']);
    expect(room.deck.map((c) => c.id)).toEqual(['d-green', 'd-top']);
    expect(room.players[room.currentIndex].id).toBe(dilan.id); // Dilan still has red 8 and moves next
    expect(room.turnDeadline).toBe(playTime + 500 + 15_000);
  });

  it('lets Mancho swap a hand card with any deck card at any time with zero visible change for the opponent', () => {
    const { room } = createRoom('ABC123', { name: 'Mancho', avatar: 'slytherin', accent: '#8ee6c0' }, NOW);
    addPlayer(room, profiles[0], NOW);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      current: 1, // Dilan's turn: swapping must never require Mancho's turn
      hands: [
        [card('m-blue', 'number', 'blue', '1'), card('m-red', 'number', 'red', '9')],
        [card('d-red', 'number', 'red', '2'), card('d-blue', 'number', 'blue', '3')],
      ],
      deck: [
        card('dk-green', 'number', 'green', '4'),
        card('dk-voldemort', 'voldemort', null),
        card('dk-hogwarts', 'hogwarts', null),
      ],
    });
    const [mancho, dilan] = room.players;
    room.turnDeadline = NOW + 9_000;
    const before = getPublicState(room, dilan.id, NOW + 100);
    const beforeMancho = getPublicState(room, mancho.id, NOW + 100);
    const logBefore = room.log.length;
    const moveBefore = room.lastMove;

    const res = swapHandCard(room, mancho.id, 'm-blue', 'dk-voldemort', NOW + 200);
    expect(res.ok).toBe(true);
    expect(res.animations ?? []).toEqual([]);
    // Cards trade places in the exact same hand slot / deck slot.
    expect(mancho.hand.map((c) => c.id)).toEqual(['dk-voldemort', 'm-red']);
    expect(room.deck.map((c) => c.id)).toEqual(['dk-green', 'm-blue', 'dk-hogwarts']);
    // Hand size, deck size, discard, turn, deadline, log and last move are untouched.
    expect(mancho.hand).toHaveLength(2);
    expect(room.deck).toHaveLength(3);
    expect(room.players[room.currentIndex].id).toBe(dilan.id);
    expect(room.turnDeadline).toBe(NOW + 9_000);
    expect(room.discard.map((c) => c.id)).toEqual(['t']);
    expect(room.log).toHaveLength(logBefore);
    expect(room.lastMove).toBe(moveBefore);

    // The opponent's complete public snapshot (apart from the clock) is identical.
    const after = getPublicState(room, dilan.id, NOW + 200);
    expect({ ...after, serverNow: 0 }).toEqual({ ...before, serverNow: 0 });
    expect(after.godMode).toBeUndefined();
    expect(after.godDeck).toBeUndefined();
    expect(after.godTime).toBeUndefined();
    expect(JSON.stringify(after)).not.toContain('dk-voldemort');
    // The counts visible to both players never move (the session attaches the
    // updated secret deck to Mancho's own copy of this snapshot).
    const afterMancho = getPublicState(room, mancho.id, NOW + 200);
    expect(afterMancho.deckCount).toBe(beforeMancho.deckCount);
    expect(afterMancho.players[0].cardCount).toBe(beforeMancho.players[0].cardCount);
    expect(afterMancho.players[0].hand?.map((c) => c.id)).toEqual(['dk-voldemort', 'm-red']);

    // Swapping can be chained freely without consuming the turn.
    const second = swapHandCard(room, mancho.id, 'm-red', 'dk-hogwarts', NOW + 300);
    expect(second.ok).toBe(true);
    expect(mancho.hand.map((c) => c.id)).toEqual(['dk-voldemort', 'dk-hogwarts']);
    expect(room.deck.map((c) => c.id)).toEqual(['dk-green', 'm-blue', 'm-red']);
    expect(room.players[room.currentIndex].id).toBe(dilan.id);
  });

  it('rejects swaps from non-god players, for missing cards, and while an opponent is watching Mancho\'s hand', () => {
    const { room } = createRoom('ABC123', { name: 'Mancho', avatar: 'slytherin', accent: '#8ee6c0' }, NOW);
    addPlayer(room, profiles[0], NOW);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      current: 0,
      hands: [[card('m-blue', 'number', 'blue', '1'), card('m-red', 'number', 'red', '9')], [card('d-red', 'number', 'red', '2')]],
      deck: [card('dk-green', 'number', 'green', '4'), card('dk-hogwarts', 'hogwarts', null)],
    });
    const [mancho, dilan] = room.players;

    // Non-god players can never use it, even on their own turn.
    room.currentIndex = 1;
    expect(swapHandCard(room, dilan.id, 'd-red', 'dk-green', NOW).ok).toBe(false);
    expect(room.players[1].hand.map((c) => c.id)).toEqual(['d-red']);
    expect(room.deck.map((c) => c.id)).toEqual(['dk-green', 'dk-hogwarts']);
    room.currentIndex = 0;

    // Unknown cards are rejected and nothing moves.
    expect(swapHandCard(room, mancho.id, 'nope', 'dk-green', NOW).ok).toBe(false);
    expect(swapHandCard(room, mancho.id, 'm-blue', 'nope', NOW).ok).toBe(false);
    expect(mancho.hand.map((c) => c.id)).toEqual(['m-blue', 'm-red']);
    expect(room.deck.map((c) => c.id)).toEqual(['dk-green', 'dk-hogwarts']);

    // Dilan is using a Key reveal, so he can literally see Mancho's hand: swapping waits.
    room.reveal = { by: dilan.id, byName: dilan.name, until: NOW + 10_000 };
    const blocked = swapHandCard(room, mancho.id, 'm-blue', 'dk-hogwarts', NOW + 500);
    expect(blocked.ok).toBe(false);
    expect(mancho.hand.map((c) => c.id)).toEqual(['m-blue', 'm-red']);
    expect(room.deck.map((c) => c.id)).toEqual(['dk-green', 'dk-hogwarts']);
    expect(getPublicState(room, dilan.id, NOW + 500).players[0].hand?.map((c) => c.id)).toEqual(['m-blue', 'm-red']);

    // Once the reveal expires the swap works again.
    const allowed = swapHandCard(room, mancho.id, 'm-blue', 'dk-hogwarts', NOW + 10_001);
    expect(allowed.ok).toBe(true);
    expect(mancho.hand.map((c) => c.id)).toEqual(['dk-hogwarts', 'm-red']);
    expect(room.deck.map((c) => c.id)).toEqual(['dk-green', 'm-blue']);

    // Mancho's own Key reveal never shows his hand to others, so it does not block swaps.
    room.reveal = { by: mancho.id, byName: mancho.name, until: NOW + 20_000 };
    const ownReveal = swapHandCard(room, mancho.id, 'm-red', 'dk-green', NOW + 10_500);
    expect(ownReveal.ok).toBe(true);
    expect(mancho.hand.map((c) => c.id)).toEqual(['dk-hogwarts', 'dk-green']);
    expect(room.deck.map((c) => c.id)).toEqual(['m-red', 'm-blue']);

    // A finished round refuses swaps.
    room.phase = 'finished';
    expect(swapHandCard(room, mancho.id, 'dk-green', 'm-red', NOW + 11_000).ok).toBe(false);
  });
});

describe('full-game simulations', () => {
  function seededRng(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function checkCardConservation(room: RoomState): void {
    // Avada Kedavra intentionally destroys every opponent card, so the normal
    // conservation check only applies to rounds that ended in another way.
    if (room.lastMove?.type === 'voldemort') {
      const remaining = [...room.deck, ...room.discard, ...room.players.flatMap((p) => p.hand)];
      expect(new Set(remaining.map((c) => c.id)).size).toBe(remaining.length);
      for (const player of room.players) {
        if (player.id !== room.winnerId) expect(player.hand).toHaveLength(0);
      }
      return;
    }
    const all = [...room.deck, ...room.discard, ...room.players.flatMap((p) => p.hand)];
    expect(all).toHaveLength(DECK_SIZE);
    expect(new Set(all.map((c) => c.id)).size).toBe(DECK_SIZE);
  }

  function checkPrivacy(room: RoomState, now: number): void {
    if (room.reveal) {
      expect(room.chest.opened).toBe(true);
      expect(room.reveal.until).toBeGreaterThan(now);
    }
    for (const viewer of room.players) {
      const view = getPublicState(room, viewer.id, now);
      const canSee = Boolean(room.reveal && room.reveal.by === viewer.id && room.reveal.until > now);
      for (const p of view.players) {
        if (p.id === viewer.id || canSee) expect(p.hand).toBeDefined();
        else expect(p.hand).toBeUndefined();
      }
      expect(JSON.stringify(view)).not.toContain(viewer.token);
    }
  }

  it('the automatic move policy finishes 24 seeded games without losing or duplicating a card', () => {
    let longest = 0;
    for (let game = 0; game < 24; game += 1) {
      const playerCount = 2 + (game % 3);
      const room = lobby(playerCount);
      let now = NOW;
      expect(startRound(room, room.hostId, now).ok).toBe(true);

      let steps = 0;
      while (room.phase === 'playing' && steps < 2500) {
        steps += 1;
        now += 1000;
        clearExpiredReveal(room, now); // the host's 100ms tick does this in a live room
        const res = applyTimeout(room, now);
        expect(res.ok, res.error).toBe(true);
        checkCardConservation(room);
        if (steps % 15 === 0) checkPrivacy(room, now);
      }

      longest = Math.max(longest, steps);
      expect(room.phase, `game ${game} did not finish within 2500 steps`).toBe('finished');
      expect(room.winnerId).toBeTruthy();
      const winner = room.players.find((p) => p.id === room.winnerId);
      expect(winner).toBeDefined();
      if (room.lastMove?.type === 'voldemort') {
        // The Voldemort winner may still hold cards; every opponent hand was destroyed.
        room.players.forEach((player) => {
          if (player.id !== winner?.id) expect(player.hand).toHaveLength(0);
        });
      } else {
        expect(winner?.hand).toHaveLength(0);
      }
      expect(winner?.score).toBe(1);
    }
    expect(longest).toBeLessThan(2500);
  });

  it('random legal and illegal-ish input sequences keep deck, privacy and chest invariants intact', () => {
    for (let game = 0; game < 6; game += 1) {
      const rng = seededRng(3100 + game * 53);
      const playerCount = 2 + (game % 3);
      const room = lobby(playerCount);
      let now = NOW;
      expect(startRound(room, room.hostId, now).ok).toBe(true);

      for (let step = 0; step < 320 && room.phase === 'playing'; step += 1) {
        now += 300 + Math.floor(rng() * 3000);
        clearExpiredReveal(room, now);
        const current = room.players[room.currentIndex];
        const playable = playableCards(room, current.id);
        const roll = rng();
        let res: ActionResult;

        if (roll < 0.1) {
          res = applyTimeout(room, now);
        } else if (playable.length > 0 && roll < 0.8) {
          const chosen = playable[Math.floor(rng() * playable.length)];
          const opts: { color?: CardColor; targetId?: string } = {};
          if (chosen.color === null) {
            const colors = ['red', 'yellow', 'green', 'blue'] as CardColor[];
            opts.color = colors[Math.floor(rng() * colors.length)];
          }
          if (chosen.type === 'hogwarts' || chosen.type === 'dobby') {
            const opponents = room.players.filter((p) => p.id !== current.id);
            opts.targetId = opponents[Math.floor(rng() * opponents.length)].id;
          }
          res = playCard(room, current.id, chosen.id, opts, now);
        } else if (roll < 0.9) {
          res = drawCard(room, current.id, now);
        } else {
          // Invalid requests must be rejected without mutating the game.
          res = playCard(room, room.players[(room.currentIndex + 1) % room.players.length].id, 'not-a-card', {}, now);
          expect(res.ok).toBe(false);
          res = { ok: true };
        }

        expect(res.ok, res.error).toBe(true);
        checkCardConservation(room);
        checkPrivacy(room, now);
        expect(room.players[room.currentIndex]).toBeDefined();
        if (room.phase === 'playing') expect(room.turnDeadline).not.toBeNull();
        else expect(room.turnDeadline).toBeNull();
      }
    }
  });
});

describe('winning and leaving', () => {
  it('declares the winner, increments score and stops the timer', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      hands: [[card('last', 'number', 'red', '9')], [card('p1r', 'number', 'red', '1')]],
      deck: deckOf(4, 'red'),
    });
    const res = playCard(room, room.players[0].id, 'last', {}, NOW);
    expect(res.ok).toBe(true);
    expect(room.phase).toBe('finished');
    expect(room.winnerId).toBe(room.players[0].id);
    expect(room.players[0].score).toBe(1);
    expect(room.turnDeadline).toBeNull();
    expect((res.animations ?? []).some((a) => a.type === 'win')).toBe(true);
    const view = getPublicState(room, room.players[1].id, NOW);
    expect(view.currentId).toBeNull();
    expect(view.winnerId).toBe(room.players[0].id);
    // No more plays after the round ended.
    expect(playCard(room, room.players[1].id, 'p1r', {}, NOW).ok).toBe(false);
    expect(applyTimeout(room, NOW + 20_000).ok).toBe(false);
  });

  it('awarding the win by forfeit when only one player remains', () => {
    const room = lobby(2);
    startRound(room, room.hostId, NOW);
    const [host, guest] = room.players;
    const res = removePlayer(room, guest.id, NOW);
    expect(res.ok).toBe(true);
    expect(room.players).toHaveLength(1);
    expect(room.phase).toBe('finished');
    expect(room.winnerId).toBe(host.id);
    expect(host.score).toBe(1);
  });

  it('removes a leaving current player and hands the turn to the correct next player', () => {
    const room = lobby(4);
    startRound(room, room.hostId, NOW);
    controlled(room, NOW, {
      top: card('t', 'number', 'red', '5'),
      color: 'red',
      direction: -1,
      current: 2,
      hands: [
        [card('p0r', 'number', 'red', '1')],
        [card('p1r', 'number', 'red', '2')],
        [card('p2r', 'number', 'red', '3')],
        [card('p3r', 'number', 'red', '4')],
      ],
      deck: deckOf(10, 'red'),
    });
    const leaving = room.players[2];
    const t = NOW + 400;
    const res = removePlayer(room, leaving.id, t);
    expect(res.ok).toBe(true);
    expect(room.players.map((p) => p.name)).toEqual(['Dilan', 'Ayşe', 'Zeynep']);
    // Direction is -1, so the player before the removed player's seat (index 2 -> index 1, Ayşe) is next.
    expect(room.players[room.currentIndex].name).toBe('Ayşe');
    expect(room.turnDeadline).toBe(t + 15_000);
  });

  it('removes lobby players and clears their reveal when they leave mid-game', () => {
    const room = lobby(3);
    const guest = room.players[2];
    expect(removePlayer(room, guest.id, NOW).ok).toBe(true);
    expect(room.players).toHaveLength(2);
    expect(room.phase).toBe('lobby');

    startRound(room, room.hostId, NOW);
    room.reveal = { by: room.players[1].id, byName: room.players[1].name, until: NOW + 10_000 };
    expect(removePlayer(room, room.players[1].id, NOW + 100).ok).toBe(true);
    expect(room.reveal).toBeNull();
    expect(room.phase).toBe('finished');
  });
});
