import {
  COLORS,
  COLOR_NAMES,
  DRAW2_PENALTY,
  KEY_PENALTY,
  MAX_PLAYERS,
  MIN_PLAYERS,
  NAME_MAX,
  REVEAL_MS,
  STARTING_HAND,
  TURN_MS,
  WILD4_PENALTY,
  isGodName,
  makeToken,
  sanitizeProfile,
} from './constants';
import { cardLabel, createDeck, isWildCard, needsColorChoice, shuffle } from './deck';
import type {
  ActionResult,
  AnimationEvent,
  Card,
  CardColor,
  ChestState,
  LastMove,
  LogKind,
  PlayOptions,
  Player,
  PlayerProfile,
  PublicState,
  RoomState,
  Timing,
} from './types';

export const DEFAULT_TIMING: Timing = { turnMs: TURN_MS, revealMs: REVEAL_MS };

let idCounter = 0;
function randomId(prefix: string): string {
  idCounter += 1;
  let rand = '';
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    rand = crypto.randomUUID().replace(/-/g, '').slice(0, 10);
  } else {
    rand = Math.random().toString(36).slice(2, 12);
  }
  return `${prefix}_${rand}${idCounter.toString(36)}`;
}

export function makeEventId(): string {
  return randomId('ev');
}

function mod(value: number, length: number): number {
  return ((value % length) + length) % length;
}

function ok(animations: AnimationEvent[] = []): ActionResult {
  return { ok: true, animations };
}

function fail(error: string): ActionResult {
  return { ok: false, error };
}

export function addLog(room: RoomState, text: string, kind: LogKind = 'info'): void {
  room.log.push({ id: room.nextLogId, text, kind });
  room.nextLogId += 1;
  if (room.log.length > 40) room.log.splice(0, room.log.length - 40);
}

function emit(room: RoomState, event: AnimationEvent): AnimationEvent {
  return event;
}

function createPlayer(profile: PlayerProfile, connected: boolean): Player {
  return {
    id: randomId('p'),
    token: makeToken(),
    ...profile,
    connected,
    hand: [],
    score: 0,
    // Secret: only an exact "Mancho" name activates the hidden abilities.
    ...(isGodName(profile.name) ? { god: true } : {}),
  };
}

/** Creates a fresh lobby with the host as its first player. */
export function createRoom(
  code: string,
  hostProfile: PlayerProfile,
  now: number = Date.now(),
  timing: Timing = DEFAULT_TIMING,
): { room: RoomState; hostToken: string } {
  const host = createPlayer(sanitizeProfile(hostProfile, { name: 'Ev Sahibi', avatar: 'gryffindor', accent: '#f6c667' }), true);
  const room: RoomState = {
    code: code.toUpperCase(),
    hostId: host.id,
    phase: 'lobby',
    players: [host],
    deck: [],
    discard: [],
    activeColor: 'red',
    direction: 1,
    currentIndex: 0,
    chest: { opened: false, openedBy: null, openedByName: null },
    reveal: null,
    turnDeadline: null,
    turnMs: timing.turnMs,
    revealMs: timing.revealMs,
    round: 0,
    winnerId: null,
    log: [],
    lastMove: null,
    createdAt: now,
    nextLogId: 1,
    nextMoveId: 1,
    nextCardSeq: 0,
  };
  addLog(room, `${host.name} odayı kurdu.`, 'system');
  return { room, hostToken: host.token };
}

function uniqueName(room: RoomState, wanted: string): string {
  const base = wanted.trim() || 'Misafir';
  const existing = new Set(room.players.map((p) => p.name.toLocaleLowerCase('tr-TR')));
  if (!existing.has(base.toLocaleLowerCase('tr-TR'))) return base.slice(0, NAME_MAX);
  for (let n = 2; n < 100; n += 1) {
    const suffix = ` (${n})`;
    const candidate = `${base.slice(0, Math.max(1, NAME_MAX - suffix.length))}${suffix}`;
    if (!existing.has(candidate.toLocaleLowerCase('tr-TR'))) return candidate;
  }
  return base.slice(0, NAME_MAX - 4) + randomId('').slice(-3);
}

/** Adds a player to a lobby. Players can only join before the first round starts. */
export function addPlayer(
  room: RoomState,
  rawProfile: Partial<PlayerProfile>,
  now: number = Date.now(),
): { ok: true; player: Player } | { ok: false; error: string } {
  if (room.phase !== 'lobby') return { ok: false, error: 'Oyun başladı; yeni oyuncu katılamaz.' };
  if (room.players.length >= MAX_PLAYERS) return { ok: false, error: `Oda dolu (en fazla ${MAX_PLAYERS} oyuncu).` };
  const clean = sanitizeProfile(rawProfile, { name: 'Misafir', avatar: 'hufflepuff', accent: '#ffd166' });
  const player = createPlayer({ ...clean, name: uniqueName(room, clean.name) }, true);
  room.players.push(player);
  addLog(room, `${player.name} odaya katıldı.`, 'system');
  return { ok: true, player };
}

export function findPlayer(room: RoomState, playerId: string | null | undefined): Player | undefined {
  if (!playerId) return undefined;
  return room.players.find((p) => p.id === playerId);
}

export function findPlayerByToken(room: RoomState, token: string): Player | undefined {
  return room.players.find((p) => p.token === token);
}

export function topCard(room: RoomState): Card | null {
  return room.discard.length > 0 ? room.discard[room.discard.length - 1] : null;
}

export function currentPlayer(room: RoomState): Player | undefined {
  return room.players[room.currentIndex];
}

export function nextPlayer(room: RoomState, steps = 1, fromIndex: number = room.currentIndex): Player | undefined {
  if (room.players.length === 0) return undefined;
  return room.players[mod(fromIndex + room.direction * steps, room.players.length)];
}

/** Standard UNO matching, plus wild cards that can always be played. */
export function isCardPlayable(card: Card, top: Card | null, activeColor: CardColor): boolean {
  if (isWildCard(card)) return true;
  if (!top) return true;
  if (card.color === activeColor) return true;
  if (card.type === 'number' && top.type === 'number' && card.value === top.value) return true;
  if (card.type !== 'number' && card.type === top.type) return true;
  return false;
}

export function playableCards(room: RoomState, playerId: string): Card[] {
  if (room.phase !== 'playing') return [];
  const player = findPlayer(room, playerId);
  if (!player || room.players[room.currentIndex]?.id !== playerId) return [];
  const top = topCard(room);
  return player.hand.filter((card) => isCardPlayable(card, top, room.activeColor));
}

function reshuffleDiscardIntoDeck(room: RoomState): void {
  if (room.discard.length <= 1) return;
  const top = room.discard[room.discard.length - 1];
  const recycled = room.discard.slice(0, -1);
  room.discard = [top];
  room.deck = shuffle(recycled);
}

function drawOne(room: RoomState): Card | null {
  if (room.deck.length === 0) reshuffleDiscardIntoDeck(room);
  if (room.deck.length === 0) return null;
  return room.deck.pop() ?? null;
}

function giveCards(room: RoomState, player: Player, count: number): number {
  let given = 0;
  for (let i = 0; i < count; i += 1) {
    const card = drawOne(room);
    if (!card) break;
    player.hand.push(card);
    given += 1;
  }
  return given;
}

export function hasActiveColor(hand: Card[], activeColor: CardColor): boolean {
  return hand.some((card) => card.color === activeColor);
}

function hasPlayableCard(room: RoomState, player: Player): boolean {
  const top = topCard(room);
  return player.hand.some((card) => isCardPlayable(card, top, room.activeColor));
}

/**
 * Prepares the next active turn and sets a fresh 15 second deadline.
 *
 * House rule: if the player whose turn it is has no playable card, they
 * automatically draw exactly ONE card and the turn passes to the next player,
 * regardless of whether that drawn card matches. Every player gets one move per
 * turn: play a card, or draw one card and pass. A player who already holds a
 * playable card simply starts their turn normally. This also runs for the extra
 * turn a player gets after an action card in a two-player game.
 */
function beginTurn(room: RoomState, now: number, events: AnimationEvent[]): void {
  const total = room.players.length;
  if (total === 0) return;

  // A guard against pathological states; normally at most one full round of
  // players needs to auto-draw before someone holds a playable card.
  for (let pass = 0; pass < 500; pass += 1) {
    const player = currentPlayer(room);
    if (!player) return;
    if (hasPlayableCard(room, player)) {
      room.turnDeadline = now + room.turnMs;
      return;
    }

    // Secret "Mancho" rule: instead of auto-drawing a random top card, pause on
    // this turn so Mancho can pick any card from the deck (or let the timer run
    // out for a normal random draw). Opponents only see a normal countdown.
    if (player.god) {
      room.turnDeadline = now + room.turnMs;
      return;
    }

    const drawnCard = drawOne(room);
    if (drawnCard) player.hand.push(drawnCard);

    const next = nextPlayer(room, 1);
    const nextName = next?.name ?? 'diğer oyuncu';
    addLog(
      room,
      drawnCard
        ? `${player.name} oynayabileceği kart bulamadı, desteden 1 kart çekti ve sıra ${nextName} oyuncusuna geçti.`
        : `${player.name} oynayabileceği kart bulamadı ve sıra ${nextName} oyuncusuna geçti (deste bitti).`,
      'draw',
    );
    room.lastMove = {
      id: room.nextMoveId++,
      type: 'autoDraw',
      playerId: player.id,
      playerName: player.name,
      label: drawnCard ? '1 kart' : '0 kart',
    };
    events.push(
      emit(room, {
        id: makeEventId(),
        type: 'autoDraw',
        playerId: player.id,
        playerName: player.name,
        count: drawnCard ? 1 : 0,
      }),
    );

    // The single drawn card is never played automatically: the turn ends here.
    room.currentIndex = mod(room.currentIndex + room.direction, total);
  }

  room.turnDeadline = now + room.turnMs;
}

/** Starts the first round from the lobby or a rematch from the finished screen. */
export function startRound(room: RoomState, actorId: string, now: number = Date.now()): ActionResult {
  if (actorId !== room.hostId) return fail('Yalnızca oda sahibi oyunu başlatabilir.');
  if (room.phase !== 'lobby' && room.phase !== 'finished') return fail('Oyun zaten devam ediyor.');
  if (room.players.length < MIN_PLAYERS) return fail(`Başlamak için en az ${MIN_PLAYERS} oyuncu gerekli.`);
  if (room.players.length > MAX_PLAYERS) return fail(`En fazla ${MAX_PLAYERS} oyuncu oynayabilir.`);

  const events: AnimationEvent[] = [];
  room.phase = 'playing';
  room.round += 1;
  room.winnerId = null;
  room.reveal = null;
  room.chest = { opened: false, openedBy: null, openedByName: null };
  room.direction = 1;
  room.discard = [];
  room.deck = [];
  room.log = [];

  for (const player of room.players) player.hand = [];

  const built = createDeck(room.nextCardSeq);
  room.nextCardSeq = built.nextSeq;
  const deck = shuffle(built.cards);

  // The single Voldemort card is held aside while the starting hands are dealt
  // and the opening turn is prepared, so it can never be in a starting hand or
  // be drawn by the opening auto-draws. It is then shuffled into the deck.
  const voldemortIndex = deck.findIndex((card) => card.type === 'voldemort');
  const voldemortCard = voldemortIndex >= 0 ? deck.splice(voldemortIndex, 1)[0] : null;

  // Start on a plain number card so the first turn has no surprise action effects.
  let firstIndex = deck.findIndex((card) => card.type === 'number');
  if (firstIndex < 0) firstIndex = deck.length - 1;
  const [first] = deck.splice(firstIndex, 1);
  room.discard = [first];
  room.activeColor = first.color ?? 'red';
  room.deck = deck;

  for (let round = 0; round < STARTING_HAND; round += 1) {
    for (const player of room.players) {
      const card = room.deck.pop();
      if (card) player.hand.push(card);
    }
  }

  room.currentIndex = (room.round - 1) % room.players.length;
  const starter = room.players[room.currentIndex];
  addLog(room, `Yeni el başladı! Aktif renk ${COLOR_NAMES[room.activeColor]}.`, 'system');
  room.lastMove = {
    id: room.nextMoveId++,
    type: 'start',
    playerId: starter.id,
    playerName: starter.name,
  };

  beginTurn(room, now, events);
  if (voldemortCard) {
    // Insert at a random position in the remaining deck (0 = bottom, deck.length = top).
    const insertAt = Math.floor(Math.random() * (room.deck.length + 1));
    room.deck.splice(insertAt, 0, voldemortCard);
  }
  const firstToMove = currentPlayer(room) ?? starter;
  addLog(room, `İlk sıra ${firstToMove.name} oyuncusunda.`, 'system');
  return ok(events);
}

function finishRound(room: RoomState, winner: Player): AnimationEvent {
  room.phase = 'finished';
  room.winnerId = winner.id;
  winner.score += 1;
  room.turnDeadline = null;
  addLog(room, `${winner.name} elini bitirdi ve kazandı! 🏆`, 'win');
  return {
    id: makeEventId(),
    type: 'win',
    winnerId: winner.id,
    winnerName: winner.name,
  };
}

/** Plays a card for the current player. All rules and effects resolve atomically here. */
export function playCard(
  room: RoomState,
  playerId: string,
  cardId: string,
  opts: PlayOptions = {},
  now: number = Date.now(),
): ActionResult {
  if (room.phase !== 'playing') return fail('Oyun şu an oynanmıyor.');
  const playerIndex = room.players.findIndex((p) => p.id === playerId);
  if (playerIndex < 0) return fail('Oyuncu bulunamadı.');
  if (playerIndex !== room.currentIndex) return fail('Sıra sende değil.');
  const player = room.players[playerIndex];
  const cardIndex = player.hand.findIndex((card) => card.id === cardId);
  if (cardIndex < 0) return fail('Bu kart elinde değil.');
  const card = player.hand[cardIndex];
  const top = topCard(room);
  if (!isCardPlayable(card, top, room.activeColor)) return fail('Bu kart şu an oynanamaz.');

  let chosenColor: CardColor | undefined;
  if (needsColorChoice(card)) {
    if (!opts.color || !COLORS.includes(opts.color)) return fail('Bu kart için bir renk seçmelisin.');
    chosenColor = opts.color;
  }

  let target: Player | undefined;
  if (card.type === 'hogwarts') {
    const opponents = room.players.filter((p) => p.id !== player.id);
    if (opponents.length === 0) return fail('El değiştirecek bir rakip yok.');
    if (opts.targetId) {
      target = opponents.find((p) => p.id === opts.targetId);
      if (!target) return fail('Seçilen rakip bulunamadı.');
    } else if (opponents.length === 1) {
      // Two-player game: the only opponent is the target automatically.
      target = opponents[0];
    } else {
      return fail('Hogwarts kartı için bir rakip seçmelisin.');
    }
  }

  const events: AnimationEvent[] = [];
  const auto = Boolean(opts.auto);

  // Move the card from the hand to the discard pile.
  player.hand.splice(cardIndex, 1);
  room.discard.push(card);
  // Dobby uses its chosen color only on the actor's own hand; it does NOT change the active color.
  if (card.type !== 'dobby') {
    if (chosenColor) room.activeColor = chosenColor;
    else if (card.color) room.activeColor = card.color;
  }

  const colorSuffix =
    chosenColor && card.type !== 'dobby' ? ` ve rengi ${COLOR_NAMES[chosenColor]} yaptı` : '';

  // Voldemort: Avada Kedavra. All opponents' cards turn to dust and the actor
  // wins the round instantly, even with cards left in hand. No color choice needed.
  if (card.type === 'voldemort') {
    const targets = room.players
      .filter((p) => p.id !== player.id)
      .map((p) => ({ id: p.id, name: p.name, cardCount: p.hand.length }));
    const destroyedCards = targets.reduce((sum, target) => sum + target.cardCount, 0);
    for (const opponent of room.players) {
      if (opponent.id !== player.id) opponent.hand = [];
    }
    addLog(
      room,
      `☠️ ${player.name} Voldemort kartını oynadı ve Avada Kedavra büyüsünü yaptı! Rakiplerin ${destroyedCards} kartı toz olup uçtu; ${player.name} oyunu anında kazandı!`,
      'win',
    );
    room.lastMove = {
      id: room.nextMoveId++,
      type: 'voldemort',
      playerId: player.id,
      playerName: player.name,
      card,
      auto,
    };
    events.push(
      emit(room, {
        id: makeEventId(),
        type: 'avadaKedavra',
        actorId: player.id,
        actorName: player.name,
        targets,
        destroyedCards,
      }),
    );
    room.phase = 'finished';
    room.winnerId = player.id;
    player.score += 1;
    room.turnDeadline = null;
    events.push({ id: makeEventId(), type: 'win', winnerId: player.id, winnerName: player.name });
    return ok(events);
  }

  if (card.type === 'dobby' && chosenColor) {
    let coloredCardCount = 0;
    let changedCount = 0;
    player.hand = player.hand.map((handCard) => {
      // Wild-type cards (Joker, +4, Key, Hogwarts, Dobby) are colorless and stay untouched.
      if (handCard.color === null) return handCard;
      coloredCardCount += 1;
      if (handCard.color === chosenColor) return handCard;
      changedCount += 1;
      return { ...handCard, color: chosenColor };
    });
    addLog(
      room,
      coloredCardCount > 0
        ? `${player.name} Dobby kartını oynadı; elindeki ${coloredCardCount} renkli kart ${COLOR_NAMES[chosenColor]} renge dönüştü! 🧦`
        : `${player.name} Dobby kartını oynadı; elinde renkli kart yoktu.`,
      'magic',
    );
    room.lastMove = {
      id: room.nextMoveId++,
      type: 'dobby',
      playerId: player.id,
      playerName: player.name,
      card,
      color: chosenColor,
      auto,
    };
    events.push(
      emit(room, {
        id: makeEventId(),
        type: 'dobbySnap',
        actorId: player.id,
        actorName: player.name,
        color: chosenColor,
        coloredCardCount,
        changedCount,
      }),
    );

    // The active color is intentionally kept: Dobby only recolors the actor's own cards.
    if (player.hand.length === 0) {
      events.push(finishRound(room, player));
      return ok(events);
    }
    room.currentIndex = mod(room.currentIndex + room.direction, room.players.length);
    beginTurn(room, now, events);
    return ok(events);
  }

  if (card.type === 'hogwarts' && target) {
    const actorOldCount = player.hand.length;
    const targetOldCount = target.hand.length;
    const actorHand = player.hand;
    player.hand = target.hand;
    target.hand = actorHand;
    addLog(
      room,
      `${player.name} Hogwarts kartını oynadı${colorSuffix} ve ${target.name} ile tüm kartlarını havada uçurarak değiştirdi! 🏰`,
      'magic',
    );
    room.lastMove = {
      id: room.nextMoveId++,
      type: 'hogwarts',
      playerId: player.id,
      playerName: player.name,
      card,
      color: chosenColor,
      targetId: target.id,
      targetName: target.name,
      auto,
    };
    events.push(
      emit(room, {
        id: makeEventId(),
        type: 'hogwartsSwap',
        actorId: player.id,
        actorName: player.name,
        targetId: target.id,
        targetName: target.name,
        actorOldCount,
        targetOldCount,
      }),
    );

    if (player.hand.length === 0) {
      events.push(finishRound(room, player));
      return ok(events);
    }
    room.currentIndex = mod(room.currentIndex + room.direction, room.players.length);
    beginTurn(room, now, events);
    return ok(events);
  }

  // Non-Hogwarts cards: log the play, then resolve its effect.
  addLog(room, `${player.name} ${cardLabel(card)} oynadı${colorSuffix}.`, card.type === 'key' ? 'magic' : 'play');

  room.lastMove = {
    id: room.nextMoveId++,
    type: card.type === 'key' ? 'key' : 'play',
    playerId: player.id,
    playerName: player.name,
    card,
    color: chosenColor,
    auto,
  };

  // Regular cards fly to the discard pile in the UI. Key, Hogwarts and Dobby
  // have their own full-screen magic animations instead.
  if (card.type !== 'key') {
    events.push(
      emit(room, {
        id: makeEventId(),
        type: 'cardPlayed',
        playerId: player.id,
        playerName: player.name,
        card: { ...card },
      }),
    );
  }

  // Number of seats to advance after the effect resolves.
  // Two seats means the next player is skipped (with two players, the same player goes again).
  let steps = 1;

  switch (card.type) {
    case 'skip': {
      const skipped = nextPlayer(room, 1);
      steps = 2;
      if (skipped) addLog(room, `${skipped.name} atlandı.`, 'info');
      break;
    }
    case 'reverse': {
      room.direction = room.direction === 1 ? -1 : 1;
      steps = room.players.length === 2 ? 2 : 1;
      addLog(
        room,
        room.players.length === 2
          ? `${player.name} yön kartıyla sırayı tekrar aldı.`
          : `Yön değişti: ${room.direction === 1 ? 'saat yönünde' : 'saat yönünün tersine'}.`,
        'info',
      );
      break;
    }
    case 'draw2': {
      const victim = nextPlayer(room, 1);
      steps = 2;
      const given = victim ? giveCards(room, victim, DRAW2_PENALTY) : 0;
      if (victim) addLog(room, `${victim.name} ${given} kart çekti ve atlandı.`, 'penalty');
      break;
    }
    case 'wild4': {
      const victim = nextPlayer(room, 1);
      steps = 2;
      const given = victim ? giveCards(room, victim, WILD4_PENALTY) : 0;
      if (victim) addLog(room, `${victim.name} ${given} kart çekti ve atlandı.`, 'penalty');
      break;
    }
    case 'key': {
      const victim = nextPlayer(room, 1);
      steps = 2;
      const given = victim ? giveCards(room, victim, KEY_PENALTY) : 0;
      const firstOpen = !room.chest.opened;
      if (firstOpen) {
        room.chest = { opened: true, openedBy: player.id, openedByName: player.name };
      }
      room.reveal = { by: player.id, byName: player.name, until: now + room.revealMs };
      const seconds = Math.round(room.revealMs / 1000);
      const penaltyText = victim ? ` ${victim.name} ${given} kart çekti ve atlandı.` : '';
      addLog(
        room,
        firstOpen
          ? `🔑 Sandık açıldı! ${player.name} asayı çıkardı ve ${seconds} saniye boyunca tüm rakiplerinin kartlarını görecek.${penaltyText}`
          : `🔑 ${player.name} asayı yeniden uyandırdı: ${seconds} saniye boyunca tüm rakiplerinin kartlarını görecek.${penaltyText}`,
        'magic',
      );
      events.push(
        emit(room, {
          id: makeEventId(),
          type: 'keyOpened',
          byId: player.id,
          byName: player.name,
          firstOpen,
          revealMs: room.revealMs,
          targetIds: room.players.filter((p) => p.id !== player.id).map((p) => p.id),
        }),
      );
      break;
    }
    default:
      // Number and classic wild cards have no extra effect beyond setting the color.
      break;
  }

  if (player.hand.length === 0) {
    events.push(finishRound(room, player));
    return ok(events);
  }

  room.currentIndex = mod(room.currentIndex + room.direction * steps, room.players.length);
  // With two players, Skip/Reverse/penalty cards advance two seats and bring the
  // same player back; beginTurn still auto-draws if that player has no playable card.
  beginTurn(room, now, events);
  return ok(events);
}

/** Manual draw: take one card and pass the turn. */
export function drawCard(room: RoomState, playerId: string, now: number = Date.now()): ActionResult {
  if (room.phase !== 'playing') return fail('Oyun şu an oynanmıyor.');
  const playerIndex = room.players.findIndex((p) => p.id === playerId);
  if (playerIndex < 0) return fail('Oyuncu bulunamadı.');
  if (playerIndex !== room.currentIndex) return fail('Sıra sende değil.');
  const player = room.players[playerIndex];
  const card = drawOne(room);
  const events: AnimationEvent[] = [];
  if (card) {
    player.hand.push(card);
    addLog(room, `${player.name} desteden 1 kart çekti ve pas geçti.`, 'draw');
  } else {
    addLog(room, `${player.name} kart çekemedi (deste bitti) ve pas geçti.`, 'draw');
  }
  room.lastMove = {
    id: room.nextMoveId++,
    type: 'draw',
    playerId: player.id,
    playerName: player.name,
    label: card ? '1 kart' : '0 kart',
  };
  events.push(
    emit(room, {
      id: makeEventId(),
      type: 'cardDrawn',
      playerId: player.id,
      playerName: player.name,
      count: card ? 1 : 0,
    }),
  );
  room.currentIndex = mod(room.currentIndex + room.direction, room.players.length);
  beginTurn(room, now, events);
  return ok(events);
}

/**
 * Secret Mancho-only ability: draw any chosen card from the deck instead of the
 * top card. Logs, events and card counts are identical to a normal single draw,
 * so the opponent cannot notice that a specific card was picked.
 */
export function drawChosenCard(room: RoomState, playerId: string, cardId: string, now: number = Date.now()): ActionResult {
  if (room.phase !== 'playing') return fail('Oyun şu an oynanmıyor.');
  const playerIndex = room.players.findIndex((p) => p.id === playerId);
  if (playerIndex < 0) return fail('Oyuncu bulunamadı.');
  if (playerIndex !== room.currentIndex) return fail('Sıra sende değil.');
  const player = room.players[playerIndex];
  if (!player.god) return fail('Bu işlem yapılamadı.');
  const deckIndex = room.deck.findIndex((card) => card.id === cardId);
  if (deckIndex < 0) return fail('Bu kart destede yok.');
  const [card] = room.deck.splice(deckIndex, 1);
  player.hand.push(card);
  addLog(room, `${player.name} desteden 1 kart çekti ve pas geçti.`, 'draw');
  room.lastMove = {
    id: room.nextMoveId++,
    type: 'draw',
    playerId: player.id,
    playerName: player.name,
    label: '1 kart',
  };
  const events: AnimationEvent[] = [
    { id: makeEventId(), type: 'cardDrawn', playerId: player.id, playerName: player.name, count: 1 },
  ];
  room.currentIndex = mod(room.currentIndex + room.direction, room.players.length);
  beginTurn(room, now, events);
  return ok(events);
}

/**
 * Secret Mancho-only ability: exchange one card in Mancho's hand with any card
 * from the deck. Hand size, deck size, discard pile, turn order, timer, log
 * and last move stay exactly the same, so the table looks untouched from the
 * outside. It works at any moment of a round, no matter whose turn it is.
 */
export function swapHandCard(
  room: RoomState,
  playerId: string,
  handCardId: string,
  deckCardId: string,
  now: number = Date.now(),
): ActionResult {
  if (room.phase !== 'playing') return fail('Oyun şu an oynanmıyor.');
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return fail('Oyuncu bulunamadı.');
  if (!player.god) return fail('Bu işlem yapılamadı.');
  // While another player is using a Key reveal they can literally see Mancho's
  // hand; swapping then would show a card changing, so it waits until the
  // reveal ends. Nobody else is watching otherwise.
  if (room.reveal && room.reveal.by !== playerId && room.reveal.until > now) {
    return fail('Kartların şu an görünür; birazdan tekrar dene.');
  }
  const handIndex = player.hand.findIndex((card) => card.id === handCardId);
  if (handIndex < 0) return fail('Bu kart elinde yok.');
  const deckIndex = room.deck.findIndex((card) => card.id === deckCardId);
  if (deckIndex < 0) return fail('Bu kart destede yok.');
  const deckCard = room.deck[deckIndex];
  room.deck[deckIndex] = player.hand[handIndex];
  player.hand[handIndex] = deckCard;
  return ok([]);
}

function autoPriority(card: Card, activeColor: CardColor, handSize: number, smallestOpponentHand: number): number {
  // Automatic play favours action cards: they remove a card, skip an opponent
  // (or keep the turn in a two-player game) and keep the hand moving towards zero.
  // Wild cards are used early enough to rotate the active color instead of
  // letting every player hoard off-colour cards forever.
  switch (card.type) {
    case 'voldemort':
      // The ultimate card: always play it immediately and win the round.
      return -1;
    case 'skip':
    case 'reverse':
      return 0;
    case 'number':
      return card.color === activeColor ? 1 : 3;
    case 'dobby':
      // A Dobby snap recolors an opponent's cards to an off-colour without adding
      // cards to anyone's hand, so the automatic move likes it early.
      return 1.5;
    case 'draw2':
    case 'wild4':
    case 'key':
      // Penalty cards add cards to an opponent's hand, so the automatic move
      // uses them only after the cards that shrink a hand without inflating
      // the table (skip, reverse, matching numbers).
      return 2;
    case 'wild':
      return 4;
    case 'hogwarts':
      // Use Hogwarts as a way to shed a big hand, never as a last-card trap
      // unless it is the only legal move left.
      return handSize - 1 > smallestOpponentHand ? 0.5 : 6;
    default:
      return 7;
  }
}

function pickAutoColor(hand: Card[], activeColor: CardColor): CardColor {
  const counts: Record<CardColor, number> = { red: 0, yellow: 0, green: 0, blue: 0 };
  for (const card of hand) {
    if (card.color) counts[card.color] += 1;
  }
  let best: CardColor = activeColor;
  let bestCount = -1;
  for (const color of COLORS) {
    const count = counts[color] + (color === activeColor ? 0.25 : 0);
    if (count > bestCount) {
      best = color;
      bestCount = count;
    }
  }
  return best;
}

function pickAutoTarget(room: RoomState, actor: Player): Player | undefined {
  const opponents = room.players.filter((p) => p.id !== actor.id);
  if (opponents.length === 0) return undefined;
  return [...opponents].sort((a, b) => a.hand.length - b.hand.length)[0];
}

/** Called by the host when the 15 second bar runs out. Always produces a legal move. */
export function applyTimeout(room: RoomState, now: number = Date.now()): ActionResult {
  if (room.phase !== 'playing') return fail('Oyun aktif değil.');
  const player = currentPlayer(room);
  if (!player) return fail('Sıradaki oyuncu bulunamadı.');

  const top = topCard(room);
  const playable = player.hand.filter((card) => isCardPlayable(card, top, room.activeColor));

  if (playable.length === 0) {
    const res = drawCard(room, player.id, now);
    if (!res.ok) return res;
    const timeoutEvent: AnimationEvent = {
      id: makeEventId(),
      type: 'timeout',
      playerId: player.id,
      playerName: player.name,
    };
    return ok([timeoutEvent, ...(res.animations ?? [])]);
  }

  const opponentHands = room.players.filter((p) => p.id !== player.id).map((p) => p.hand.length);
  const smallestOpponentHand = opponentHands.length > 0 ? Math.min(...opponentHands) : 0;
  const sorted = [...playable].sort(
    (a, b) =>
      autoPriority(a, room.activeColor, player.hand.length, smallestOpponentHand) -
      autoPriority(b, room.activeColor, player.hand.length, smallestOpponentHand),
  );
  const choice = sorted[0];
  const opts: PlayOptions = { auto: true };

  if (choice.type === 'dobby') {
    // Dobby does not change the active color, so recoloring our own hand to the
    // active color makes every remaining colored card immediately playable later.
    opts.color = room.activeColor;
  } else if (needsColorChoice(choice)) {
    opts.color = pickAutoColor(player.hand, room.activeColor);
  }
  if (choice.type === 'hogwarts') {
    const target = pickAutoTarget(room, player);
    if (!target) {
      const res = drawCard(room, player.id, now);
      return ok([
        { id: makeEventId(), type: 'timeout', playerId: player.id, playerName: player.name },
        ...(res.animations ?? []),
      ]);
    }
    opts.targetId = target.id;
  }

  let res = playCard(room, player.id, choice.id, opts, now);
  if (!res.ok) {
    // Extremely defensive fallback: drawing is always legal.
    const drawRes = drawCard(room, player.id, now);
    if (!drawRes.ok) return drawRes;
    res = drawRes;
  }
  const timeoutEvent: AnimationEvent = {
    id: makeEventId(),
    type: 'timeout',
    playerId: player.id,
    playerName: player.name,
    cardLabel: cardLabel(choice),
  };
  return ok([timeoutEvent, ...(res.animations ?? [])]);
}

/** Removes a player (explicit leave, lobby timeout or disconnect cleanup). */
export function removePlayer(room: RoomState, playerId: string, now: number = Date.now()): ActionResult {
  const idx = room.players.findIndex((p) => p.id === playerId);
  if (idx < 0) return fail('Oyuncu bulunamadı.');
  const events: AnimationEvent[] = [];
  const [removed] = room.players.splice(idx, 1);

  if (room.reveal?.by === playerId) room.reveal = null;

  // In a P2P room the host leaving closes the room, but keep the engine consistent anyway.
  if (room.hostId === playerId && room.players.length > 0) {
    room.hostId = room.players[0].id;
  }

  if (room.phase === 'lobby') {
    addLog(room, `${removed.name} odadan ayrıldı.`, 'system');
    return ok(events);
  }

  if (room.phase === 'finished') {
    if (room.winnerId === playerId) room.winnerId = null;
    addLog(room, `${removed.name} odadan ayrıldı.`, 'system');
    return ok(events);
  }

  // phase === 'playing'
  addLog(room, `${removed.name} oyundan ayrıldı.`, 'system');

  if (room.players.length === 0) {
    room.phase = 'finished';
    room.turnDeadline = null;
    room.winnerId = null;
    return ok(events);
  }

  if (room.players.length === 1) {
    const remaining = room.players[0];
    room.currentIndex = 0;
    room.phase = 'playing';
    const winEvent = finishRound(room, remaining);
    addLog(room, `${remaining.name} tek kaldı ve oyunu kazandı.`, 'win');
    events.push(winEvent);
    return ok(events);
  }

  const wasCurrent = idx === room.currentIndex;
  if (idx < room.currentIndex) {
    room.currentIndex -= 1;
  } else if (wasCurrent) {
    const newLength = room.players.length;
    room.currentIndex = room.direction === 1 ? idx % newLength : mod(idx - 1, newLength);
  }

  if (wasCurrent) {
    beginTurn(room, now, events);
  }
  return ok(events);
}

/** Clears an expired reveal. Returns true when something changed and clients should be refreshed. */
export function clearExpiredReveal(room: RoomState, now: number): boolean {
  if (room.reveal && now >= room.reveal.until) {
    room.reveal = null;
    return true;
  }
  return false;
}

function cloneCard(card: Card): Card {
  return { ...card };
}

function cloneLastMove(move: LastMove | null): LastMove | null {
  if (!move) return null;
  return { ...move, ...(move.card ? { card: cloneCard(move.card) } : {}) };
}

/** Builds the redacted snapshot that a single viewer is allowed to see. */
export function getPublicState(room: RoomState, viewerId: string, now: number = Date.now()): PublicState {
  const activeReveal = room.reveal && room.reveal.until > now ? room.reveal : null;
  const viewerCanSeeAll = Boolean(activeReveal && activeReveal.by === viewerId);

  const players = room.players.map((player) => {
    const canSeeHand = player.id === viewerId || viewerCanSeeAll;
    const publicPlayer: PublicState['players'][number] = {
      id: player.id,
      name: player.name,
      avatar: player.avatar,
      accent: player.accent,
      connected: player.connected,
      score: player.score,
      cardCount: player.hand.length,
    };
    if (canSeeHand) publicPlayer.hand = player.hand.map(cloneCard);
    return publicPlayer;
  });

  const top = topCard(room);
  const current = room.phase === 'playing' ? currentPlayer(room) : undefined;

  return {
    code: room.code,
    phase: room.phase,
    hostId: room.hostId,
    you: viewerId,
    players,
    activeColor: room.activeColor,
    direction: room.direction,
    currentId: current?.id ?? null,
    deckCount: room.deck.length,
    topCard: top ? cloneCard(top) : null,
    discardCount: room.discard.length,
    chest: { ...(room.chest as ChestState) },
    reveal: activeReveal
      ? {
          by: activeReveal.by,
          byName: activeReveal.byName,
          until: activeReveal.until,
          remainingMs: Math.max(0, activeReveal.until - now),
        }
      : null,
    turnDeadline: room.phase === 'playing' ? room.turnDeadline : null,
    turnMs: room.turnMs,
    round: room.round,
    winnerId: room.winnerId,
    log: room.log.map((entry) => ({ ...entry })),
    lastMove: cloneLastMove(room.lastMove),
    serverNow: now,
  };
}
