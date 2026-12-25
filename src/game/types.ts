export type CardColor = 'red' | 'yellow' | 'green' | 'blue';

export type CardType =
  | 'number'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'wild'
  | 'wild4'
  | 'key'
  | 'hogwarts'
  | 'dobby'
  | 'voldemort';

export interface Card {
  id: string;
  type: CardType;
  /** null for wild cards, key, Hogwarts, Dobby and Voldemort cards */
  color: CardColor | null;
  /** only used by number cards: '0' ... '9' */
  value?: string;
}

export interface PlayerProfile {
  name: string;
  avatar: string;
  accent: string;
}

export type HouseId = 'gryffindor' | 'slytherin' | 'hufflepuff' | 'ravenclaw';

export interface Player extends PlayerProfile {
  id: string;
  token: string;
  connected: boolean;
  hand: Card[];
  score: number;
  /** Host-side secret flag: only an exact "Mancho" player gets it. Never sent in PublicState. */
  god?: boolean;
}

export interface ChestState {
  opened: boolean;
  openedBy: string | null;
  openedByName: string | null;
}

export interface RevealState {
  by: string;
  byName: string;
  until: number;
}

export type LogKind = 'info' | 'play' | 'draw' | 'magic' | 'system' | 'penalty' | 'win';

export interface LogEntry {
  id: number;
  text: string;
  kind: LogKind;
}

export type MoveType =
  | 'start'
  | 'play'
  | 'draw'
  | 'timeout'
  | 'autoDraw'
  | 'win'
  | 'join'
  | 'leave'
  | 'key'
  | 'hogwarts'
  | 'dobby'
  | 'voldemort';

export interface LastMove {
  id: number;
  type: MoveType;
  playerId?: string;
  playerName?: string;
  card?: Card;
  color?: CardColor;
  targetId?: string;
  targetName?: string;
  auto?: boolean;
  label?: string;
}

export type RoomPhase = 'lobby' | 'playing' | 'finished';

/** The complete, authoritative room state. It only lives on the host device. */
export interface RoomState {
  code: string;
  hostId: string;
  phase: RoomPhase;
  players: Player[];
  deck: Card[];
  discard: Card[];
  activeColor: CardColor;
  direction: 1 | -1;
  currentIndex: number;
  chest: ChestState;
  reveal: RevealState | null;
  turnDeadline: number | null;
  turnMs: number;
  revealMs: number;
  round: number;
  winnerId: string | null;
  log: LogEntry[];
  lastMove: LastMove | null;
  createdAt: number;
  nextLogId: number;
  nextMoveId: number;
  nextCardSeq: number;
}

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: string;
  accent: string;
  connected: boolean;
  score: number;
  cardCount: number;
  /** Present for the viewer's own player and for opponents while a reveal is active. */
  hand?: Card[];
}

export interface PublicReveal {
  by: string;
  byName: string;
  until: number;
  remainingMs: number;
}

/** Personalized state that each player receives. Opponent hands are stripped unless revealed. */
export interface PublicState {
  code: string;
  phase: RoomPhase;
  hostId: string;
  you: string;
  players: PublicPlayer[];
  activeColor: CardColor;
  direction: 1 | -1;
  currentId: string | null;
  deckCount: number;
  topCard: Card | null;
  discardCount: number;
  chest: ChestState;
  reveal: PublicReveal | null;
  turnDeadline: number | null;
  turnMs: number;
  round: number;
  winnerId: string | null;
  log: LogEntry[];
  lastMove: LastMove | null;
  serverNow: number;
  /** Secret extras are only attached for the "Mancho" player; absent for everyone else. */
  godMode?: boolean;
  godDeck?: Card[];
  godTime?: GodTimeView;
}

export interface GodTimeView {
  mode: 'normal' | 'frozen' | 'fast';
  speed: number;
  frozenRemainingMs: number;
  fastRemainingMs: number;
  fastStartedAt: number;
}

export type AnimationEvent =
  | {
      id: string;
      type: 'cardPlayed';
      playerId: string;
      playerName: string;
      card: Card;
    }
  | {
      id: string;
      type: 'cardDrawn';
      playerId: string;
      playerName: string;
      count: number;
    }
  | {
      id: string;
      type: 'keyOpened';
      byId: string;
      byName: string;
      firstOpen: boolean;
      revealMs: number;
      targetIds: string[];
    }
  | {
      id: string;
      type: 'hogwartsSwap';
      actorId: string;
      actorName: string;
      targetId: string;
      targetName: string;
      actorOldCount: number;
      targetOldCount: number;
    }
  | {
      id: string;
      type: 'dobbySnap';
      actorId: string;
      actorName: string;
      color: CardColor;
      /** Number of colored (number / action) cards in the actor's hand that were affected. */
      coloredCardCount: number;
      /** How many of those cards actually changed color. */
      changedCount: number;
    }
  | {
      id: string;
      type: 'avadaKedavra';
      actorId: string;
      actorName: string;
      targets: Array<{ id: string; name: string; cardCount: number }>;
      destroyedCards: number;
    }
  | {
      id: string;
      type: 'timeout';
      playerId: string;
      playerName: string;
      cardLabel?: string;
    }
  | {
      id: string;
      type: 'autoDraw';
      playerId: string;
      playerName: string;
      count: number;
    }
  | {
      id: string;
      type: 'win';
      winnerId: string;
      winnerName: string;
    };

export interface PlayOptions {
  color?: CardColor;
  targetId?: string;
  /** Set only by the host's automatic timeout move. */
  auto?: boolean;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  animations?: AnimationEvent[];
}

export interface Timing {
  turnMs: number;
  revealMs: number;
}

export interface StoredGuestSession {
  role: 'guest';
  code: string;
  token: string;
  playerId: string;
}

export interface StoredHostSession {
  role: 'host';
  code: string;
}
