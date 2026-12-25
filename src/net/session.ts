import Peer from 'peerjs';
import type { DataConnection } from 'peerjs';
import {
  DEFAULT_PROFILE,
  RECONNECT_GRACE_MS,
  hostPeerId,
  makeRoomCode,
  normalizeRoomCode,
  sanitizeProfile,
} from '../game/constants';
import {
  DEFAULT_TIMING,
  addPlayer,
  applyTimeout,
  clearExpiredReveal,
  createRoom,
  currentPlayer,
  drawCard,
  drawChosenCard,
  findPlayer,
  findPlayerByToken,
  getPublicState,
  playCard,
  removePlayer,
  startRound,
  swapHandCard,
} from '../game/engine';
import type {
  ActionResult,
  AnimationEvent,
  PlayOptions,
  Player,
  PlayerProfile,
  PublicState,
  RoomState,
  Timing,
} from '../game/types';

export type SessionStatus = 'connected' | 'reconnecting';

export interface SessionCallbacks {
  onState: (state: PublicState) => void;
  onAnimation: (event: AnimationEvent) => void;
  onStatus?: (status: SessionStatus, message?: string) => void;
  onClosed?: (reason: string) => void;
  onError?: (message: string) => void;
}

export interface RoomSession {
  role: 'host' | 'guest';
  code: string;
  playerId: string;
  token: string;
  playCard(cardId: string, opts?: PlayOptions): Promise<ActionResult>;
  drawCard(): Promise<ActionResult>;
  startGame(): Promise<ActionResult>;
  /** Secret abilities, accepted by the host only for the "Mancho" player. */
  godDraw(cardId: string): Promise<ActionResult>;
  /** Exchanges a hand card with a deck card at any time, leaving no visible trace. */
  godSwap(handCardId: string, deckCardId: string): Promise<ActionResult>;
  godFreeze(freeze: boolean): Promise<ActionResult>;
  godSpeed(speed: 1 | 2 | 3): Promise<ActionResult>;
  leave(): Promise<void>;
  dispose(): void;
}

type JoinMessage = {
  t: 'join';
  token?: string;
  name?: string;
  avatar?: string;
  accent?: string;
};

type ActionName = 'play' | 'draw' | 'start' | 'leave' | 'godDraw' | 'godSwap' | 'godTime';

type ActionPayload = {
  cardId?: unknown;
  color?: unknown;
  targetId?: unknown;
  handCardId?: unknown;
  deckCardId?: unknown;
  freeze?: unknown;
  speed?: unknown;
};

type ActionMessage = {
  t: 'action';
  id: string;
  action: ActionName;
  payload?: ActionPayload;
};

type PingMessage = { t: 'ping'; id: string };

type GuestToHost = JoinMessage | ActionMessage | PingMessage;

type WelcomeMessage = { t: 'welcome'; playerId: string; token: string; state: PublicState };
type RejectMessage = { t: 'reject'; message: string };
type StateMessage = { t: 'state'; state: PublicState };
type AnimationMessage = { t: 'animation'; event: AnimationEvent };
type AckMessage = { t: 'ack'; id: string; ok: boolean; error?: string };
type ClosedMessage = { t: 'closed'; reason: string };
type ErrorMessage = { t: 'error'; message: string };
type PongMessage = { t: 'pong'; id: string };

type HostToGuest =
  | WelcomeMessage
  | RejectMessage
  | StateMessage
  | AnimationMessage
  | AckMessage
  | ClosedMessage
  | ErrorMessage
  | PongMessage;

function parseMessage<T>(raw: unknown): T | null {
  if (raw && typeof raw === 'object') return raw as T;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
  return null;
}

function safeSend(conn: DataConnection, message: HostToGuest | GuestToHost): void {
  try {
    if (!conn.open) return;
    const result = conn.send(message) as unknown;
    if (result && typeof (result as Promise<void>).catch === 'function') {
      (result as Promise<void>).catch(() => undefined);
    }
  } catch {
    // A connection can close between the open check and send; the close handler cleans up.
  }
}

function peerErrorType(error: unknown): string {
  return typeof (error as { type?: unknown })?.type === 'string' ? String((error as { type: string }).type) : '';
}

function friendlyConnectionError(error: unknown, joining: boolean): Error {
  const type = peerErrorType(error);
  if (type === 'peer-unavailable') {
    return new Error('Bu kodla açık bir oda bulunamadı. Kod doğru mu? Oda sahibi çevrimiçi mi?');
  }
  if (type === 'browser-incompatible') {
    return new Error('Tarayıcın bu oyun için uygun değil. Güncel bir tarayıcı dene.');
  }
  if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') {
    return new Error(
      joining
        ? 'Oyun sunucusuna ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene.'
        : 'Oda sunucusuna bağlanılamadı. İnternet bağlantını kontrol edip tekrar dene.',
    );
  }
  return new Error(joining ? 'Odaya bağlanılamadı. Lütfen tekrar dene.' : 'Oda oluşturulamadı. Lütfen tekrar dene.');
}

function requestId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function waitForHostPeer(id: string): Promise<Peer> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let peer: Peer;
    try {
      peer = new Peer(id);
    } catch {
      reject(new Error('Oda oluşturulamadı. Lütfen tekrar dene.'));
      return;
    }
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        peer.destroy();
      } catch {
        /* ignore */
      }
      reject(new Error('Oda sunucusuna bağlanılamadı. İnternet bağlantını kontrol edip tekrar dene.'));
    }, 14_000);

    peer.on('open', () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(peer);
    });
    peer.on('error', (error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        peer.destroy();
      } catch {
        /* ignore */
      }
      const type = peerErrorType(error);
      if (type === 'unavailable-id') {
        const taken = new Error('Oda kodu kullanımda.');
        (taken as Error & { code?: string }).code = 'ID_TAKEN';
        reject(taken);
      } else {
        reject(friendlyConnectionError(error, false));
      }
    });
  });
}

// ---------------------------------------------------------------------------
// Host session: runs the authoritative RoomState in this browser tab and
// talks to each guest over a reliable WebRTC data channel.
// ---------------------------------------------------------------------------

/** Opponent-facing countdown quietly restarts slightly early so it never shows "Süre doldu". */
const FROZEN_MASK_MARGIN_MS = 500;

class HostRoomSession implements RoomSession {
  readonly role = 'host' as const;
  readonly code: string;
  readonly playerId: string;
  readonly token: string;

  private readonly room: RoomState;
  private readonly peer: Peer;
  private readonly callbacks: SessionCallbacks;
  private readonly conns = new Map<string, DataConnection>();
  private readonly connPlayers = new Map<DataConnection, string | undefined>();
  private readonly pendingRemoval = new Map<string, number>();
  private tickTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private reconnectScheduled = false;
  private closed = false;
  // Secret time control for a "Mancho" player. It is never logged or shown to opponents.
  private godTime = {
    active: false,
    playerId: '',
    mode: 'normal' as 'normal' | 'frozen' | 'fast',
    speed: 1,
    frozenRemainingMs: 0,
    fastRemainingMs: 0,
    fastStartedAt: 0,
  };
  private godMaskDeadline: number | null = null;

  constructor(peer: Peer, room: RoomState, hostToken: string, callbacks: SessionCallbacks) {
    this.peer = peer;
    this.room = room;
    this.callbacks = callbacks;
    this.code = room.code;
    this.playerId = room.hostId;
    this.token = hostToken;

    peer.on('connection', (conn) => this.attachConnection(conn));
    peer.on('disconnected', () => this.scheduleSignalingReconnect());
    peer.on('open', () => {
      this.reconnectScheduled = false;
      if (!this.closed) this.callbacks.onStatus?.('connected');
    });
    peer.on('error', (error) => {
      if (this.closed) return;
      const type = peerErrorType(error);
      if (['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected'].includes(type)) {
        this.scheduleSignalingReconnect();
      } else if (type !== 'peer-unavailable') {
        console.warn('[oda] PeerJS hatası:', type || error);
      }
    });

    this.tickTimer = window.setInterval(() => this.tick(), 100);

    if (import.meta.env.DEV) {
      // Development-only handle used by the automated browser smoke tests.
      (window as unknown as Record<string, unknown>).__dilanRoom = { room: this.room, session: this };
    }
  }

  private scheduleSignalingReconnect(): void {
    if (this.closed || this.reconnectScheduled) return;
    this.reconnectScheduled = true;
    this.callbacks.onStatus?.('reconnecting', 'Oda bağlantısı yenileniyor…');
    this.reconnectTimer = window.setTimeout(() => {
      if (this.closed) return;
      try {
        this.peer.reconnect();
      } catch {
        /* ignore */
      }
      // If reconnecting did not succeed, allow another attempt later.
      window.setTimeout(() => {
        this.reconnectScheduled = false;
      }, 3000);
    }, 1000);
  }

  private resetTimeControl(): void {
    this.godTime = {
      active: false,
      playerId: '',
      mode: 'normal',
      speed: 1,
      frozenRemainingMs: 0,
      fastRemainingMs: 0,
      fastStartedAt: 0,
    };
    this.godMaskDeadline = null;
  }

  /** Drops a secret time effect as soon as its owner's turn ends or they disconnect. */
  private syncGodTurn(): boolean {
    if (!this.godTime.active) return false;
    const cur = currentPlayer(this.room);
    if (this.room.phase !== 'playing' || !cur || cur.id !== this.godTime.playerId || !cur.connected || !cur.god) {
      this.resetTimeControl();
      return true;
    }
    return false;
  }

  private tick(): void {
    if (this.closed) return;
    let changed = this.syncGodTurn();
    const now = Date.now();
    if (clearExpiredReveal(this.room, now)) changed = true;

    if (this.room.phase === 'playing' && this.room.turnDeadline !== null) {
      const cur = currentPlayer(this.room);
      const activeGod = Boolean(cur?.god && this.godTime.active && this.godTime.playerId === cur.id);
      let due = now >= this.room.turnDeadline;
      if (activeGod && this.godTime.mode === 'frozen') {
        due = false;
      } else if (activeGod && this.godTime.mode === 'fast' && this.godTime.speed > 1) {
        due = now - this.godTime.fastStartedAt >= this.godTime.fastRemainingMs / this.godTime.speed;
      }
      if (due) {
        const result = applyTimeout(this.room, now);
        if (result.ok) {
          changed = true;
          this.resetTimeControl();
          this.publishAnimations(result.animations ?? []);
        }
      }
    }

    // While frozen, opponents see a normal-looking countdown that quietly restarts.
    if (this.godTime.active && this.godTime.mode === 'frozen') {
      if (this.godMaskDeadline === null || now >= this.godMaskDeadline - FROZEN_MASK_MARGIN_MS) {
        this.godMaskDeadline = now + this.room.turnMs;
        changed = true;
      }
    }
    if (changed) this.broadcastState();
  }

  private stateFor(player: Player, now: number): PublicState {
    const state = getPublicState(this.room, player.id, now);
    if (player.god) {
      state.godMode = true;
      if (state.phase === 'playing') {
        state.godDeck = this.room.deck.map((card) => ({ ...card }));
        const cur = currentPlayer(this.room);
        if (cur?.id === player.id && this.godTime.active && this.godTime.playerId === player.id) {
          state.godTime = {
            mode: this.godTime.mode,
            speed: this.godTime.speed,
            frozenRemainingMs: this.godTime.frozenRemainingMs,
            fastRemainingMs: this.godTime.fastRemainingMs,
            fastStartedAt: this.godTime.fastStartedAt,
          };
        }
      }
    } else if (state.phase === 'playing' && this.godTime.active && this.godTime.mode === 'frozen') {
      if (this.godMaskDeadline === null || this.godMaskDeadline - FROZEN_MASK_MARGIN_MS <= now) {
        this.godMaskDeadline = now + this.room.turnMs;
      }
      state.turnDeadline = this.godMaskDeadline;
    }
    return state;
  }

  private attachConnection(conn: DataConnection): void {
    this.connPlayers.set(conn, undefined);
    const joinTimer = window.setTimeout(() => {
      if (this.connPlayers.get(conn) === undefined) {
        try {
          conn.close();
        } catch {
          /* ignore */
        }
      }
    }, 15_000);

    conn.on('data', (raw) => {
      const message = parseMessage<GuestToHost>(raw);
      if (!message || typeof message !== 'object') return;
      if (message.t === 'join') {
        window.clearTimeout(joinTimer);
        this.handleJoin(conn, message);
        return;
      }
      if (this.connPlayers.get(conn) === undefined) {
        safeSend(conn, { t: 'reject', message: 'Önce odaya katılmalısın.' });
        return;
      }
      this.handleClientMessage(conn, message);
    });
    conn.on('close', () => {
      window.clearTimeout(joinTimer);
      this.handleConnectionClosed(conn);
    });
    conn.on('error', () => {
      // The close event performs the cleanup; per-connection WebRTC errors are expected occasionally.
    });
  }

  private handleJoin(conn: DataConnection, message: JoinMessage): void {
    if (this.closed) return;

    // A single connection may only control the player it joined as.
    const alreadyBound = this.connPlayers.get(conn);
    if (alreadyBound) {
      const existing = findPlayer(this.room, alreadyBound);
      if (existing) {
        safeSend(conn, {
          t: 'welcome',
          playerId: existing.id,
          token: existing.token,
          state: getPublicState(this.room, existing.id, Date.now()),
        });
      }
      return;
    }

    const token = typeof message.token === 'string' ? message.token : undefined;
    let player = token ? findPlayerByToken(this.room, token) : undefined;

    if (player) {
      // Reconnect: rebind the existing seat, keeping its hand and score.
      const oldConn = this.conns.get(player.id);
      this.conns.set(player.id, conn);
      this.connPlayers.set(conn, player.id);
      if (oldConn && oldConn !== conn) {
        this.connPlayers.delete(oldConn);
        try {
          oldConn.close();
        } catch {
          /* ignore */
        }
      }
      const pending = this.pendingRemoval.get(player.id);
      if (pending !== undefined) {
        window.clearTimeout(pending);
        this.pendingRemoval.delete(player.id);
      }
      player.connected = true;
      safeSend(conn, {
        t: 'welcome',
        playerId: player.id,
        token: player.token,
        state: getPublicState(this.room, player.id, Date.now()),
      });
      this.broadcastState();
      return;
    }

    if (this.room.phase !== 'lobby') {
      this.rejectJoin(conn, 'Oyun başladı; yeni oyuncu katılamaz.');
      return;
    }
    if (this.room.players.length >= 4) {
      this.rejectJoin(conn, 'Oda dolu (en fazla 4 oyuncu).');
      return;
    }

    const added = addPlayer(
      this.room,
      { name: message.name, avatar: message.avatar, accent: message.accent },
      Date.now(),
    );
    if (!added.ok) {
      this.rejectJoin(conn, added.error);
      return;
    }
    player = added.player;
    this.conns.set(player.id, conn);
    this.connPlayers.set(conn, player.id);
    safeSend(conn, {
      t: 'welcome',
      playerId: player.id,
      token: player.token,
      state: getPublicState(this.room, player.id, Date.now()),
    });
    this.broadcastState();
  }

  private rejectJoin(conn: DataConnection, reason: string): void {
    safeSend(conn, { t: 'reject', message: reason });
    this.connPlayers.delete(conn);
    window.setTimeout(() => {
      try {
        conn.close();
      } catch {
        /* ignore */
      }
    }, 180);
  }

  private handleClientMessage(conn: DataConnection, message: GuestToHost): void {
    const playerId = this.connPlayers.get(conn);
    if (!playerId) return;

    if (message.t === 'ping') {
      safeSend(conn, { t: 'pong', id: message.id });
      return;
    }
    if (message.t !== 'action') return;

    const id = typeof message.id === 'string' ? message.id : '';
    const payload = message.payload ?? {};
    let result: ActionResult;

    switch (message.action) {
      case 'play':
        result = this.executePlay(playerId, payload);
        break;
      case 'draw':
        result = this.executeDraw(playerId);
        break;
      case 'godDraw':
        result = this.executeGodDraw(playerId, payload);
        break;
      case 'godSwap':
        result = this.executeGodSwap(playerId, payload);
        break;
      case 'godTime':
        result = this.executeGodTime(playerId, payload);
        break;
      case 'start':
        result = { ok: false, error: 'Yalnızca oda sahibi oyunu başlatabilir.' };
        break;
      case 'leave':
        this.removeGuest(conn, playerId);
        safeSend(conn, { t: 'ack', id, ok: true });
        window.setTimeout(() => {
          try {
            conn.close();
          } catch {
            /* ignore */
          }
        }, 140);
        return;
      default:
        result = { ok: false, error: 'Bilinmeyen işlem.' };
    }
    safeSend(conn, { t: 'ack', id, ok: result.ok, error: result.error });
  }

  private handleConnectionClosed(conn: DataConnection): void {
    const playerId = this.connPlayers.get(conn);
    this.connPlayers.delete(conn);
    if (!playerId) return;
    if (this.conns.get(playerId) !== conn) return; // replaced by a reconnected data channel

    this.conns.delete(playerId);
    const player = findPlayer(this.room, playerId);
    if (!player) return;
    player.connected = false;

    if (this.room.phase === 'lobby') {
      const timer = window.setTimeout(() => {
        this.pendingRemoval.delete(playerId);
        const stillHere = findPlayer(this.room, playerId);
        if (this.room.phase === 'lobby' && stillHere && !this.conns.has(playerId)) {
          const result = removePlayer(this.room, playerId, Date.now());
          if (result.ok) this.afterEngineChange(result.animations);
          else this.broadcastState();
        }
      }, RECONNECT_GRACE_MS);
      this.pendingRemoval.set(playerId, timer);
    }
    this.broadcastState();
  }

  private removeGuest(conn: DataConnection, playerId: string): void {
    this.connPlayers.delete(conn);
    if (this.conns.get(playerId) === conn) this.conns.delete(playerId);
    const pending = this.pendingRemoval.get(playerId);
    if (pending !== undefined) {
      window.clearTimeout(pending);
      this.pendingRemoval.delete(playerId);
    }
    const result = removePlayer(this.room, playerId, Date.now());
    if (result.ok) this.afterEngineChange(result.animations);
    else this.broadcastState();
  }

  private executePlay(playerId: string, payload: { cardId?: unknown; color?: unknown; targetId?: unknown }): ActionResult {
    if (this.closed) return { ok: false, error: 'Oda kapandı.' };
    const cardId = typeof payload.cardId === 'string' ? payload.cardId : '';
    const opts: PlayOptions = {};
    if (typeof payload.color === 'string') opts.color = payload.color as PlayOptions['color'];
    if (typeof payload.targetId === 'string') opts.targetId = payload.targetId;
    const result = playCard(this.room, playerId, cardId, opts, Date.now());
    if (result.ok) this.afterEngineChange(result.animations);
    return result;
  }

  private executeDraw(playerId: string): ActionResult {
    if (this.closed) return { ok: false, error: 'Oda kapandı.' };
    const result = drawCard(this.room, playerId, Date.now());
    if (result.ok) this.afterEngineChange(result.animations);
    return result;
  }

  private executeGodDraw(playerId: string, payload: ActionPayload): ActionResult {
    if (this.closed) return { ok: false, error: 'Oda kapandı.' };
    const player = findPlayer(this.room, playerId);
    if (!player?.god) return { ok: false, error: 'Bu işlem yapılamadı.' };
    const cardId = typeof payload.cardId === 'string' ? payload.cardId : '';
    return this.commitGodResult(drawChosenCard(this.room, playerId, cardId, Date.now()));
  }

  private executeGodSwap(playerId: string, payload: ActionPayload): ActionResult {
    if (this.closed) return { ok: false, error: 'Oda kapandı.' };
    const player = findPlayer(this.room, playerId);
    if (!player?.god) return { ok: false, error: 'Bu işlem yapılamadı.' };
    const handCardId = typeof payload.handCardId === 'string' ? payload.handCardId : '';
    const deckCardId = typeof payload.deckCardId === 'string' ? payload.deckCardId : '';
    const result = swapHandCard(this.room, playerId, handCardId, deckCardId, Date.now());
    if (result.ok) {
      // Deliberately NOT resetTimeControl / publishAnimations: a swap keeps
      // the turn, its deadline, any active freeze/fast-forward, the log and the
      // last move untouched. Opponents receive a state that is identical in
      // every visible field (same counts, same log, same timer).
      this.broadcastState();
    }
    return result;
  }

  private executeGodTime(playerId: string, payload: ActionPayload): ActionResult {
    if (this.closed) return { ok: false, error: 'Oda kapandı.' };
    const player = findPlayer(this.room, playerId);
    const cur = currentPlayer(this.room);
    if (
      this.room.phase !== 'playing' ||
      !player?.god ||
      cur?.id !== playerId ||
      this.room.turnDeadline === null
    ) {
      return { ok: false, error: 'Bu işlem yapılamadı.' };
    }
    const now = Date.now();
    const remainingNow = (): number => {
      if (this.godTime.active && this.godTime.playerId === playerId && this.godTime.mode === 'fast') {
        return Math.max(0, this.godTime.fastRemainingMs - (now - this.godTime.fastStartedAt) * this.godTime.speed);
      }
      if (this.godTime.active && this.godTime.playerId === playerId && this.godTime.mode === 'frozen') {
        return this.godTime.frozenRemainingMs;
      }
      return Math.max(0, (this.room.turnDeadline ?? now) - now);
    };

    if (typeof payload.freeze === 'boolean') {
      if (payload.freeze) {
        const remaining = Math.max(1, Math.min(this.room.turnMs, remainingNow()));
        this.godTime = {
          active: true,
          playerId,
          mode: 'frozen',
          speed: 1,
          frozenRemainingMs: remaining,
          fastRemainingMs: 0,
          fastStartedAt: 0,
        };
        this.godMaskDeadline = now + this.room.turnMs;
      } else {
        if (this.godTime.active && this.godTime.playerId === playerId && this.godTime.mode === 'frozen') {
          this.room.turnDeadline = now + Math.max(1, this.godTime.frozenRemainingMs);
        }
        this.resetTimeControl();
      }
      this.broadcastState();
      return { ok: true };
    }

    if (payload.speed === 1 || payload.speed === 2 || payload.speed === 3) {
      const speed = payload.speed;
      const remaining = Math.max(1, remainingNow());
      if (speed === 1) {
        this.room.turnDeadline = now + remaining;
        this.resetTimeControl();
      } else {
        // If the timer was frozen its stored deadline is stale; opponents must
        // still see a normal-looking countdown while the fast auto-move runs.
        if (this.room.turnDeadline === null || this.room.turnDeadline <= now) {
          this.room.turnDeadline = now + remaining;
        }
        this.godTime = {
          active: true,
          playerId,
          mode: 'fast',
          speed,
          frozenRemainingMs: 0,
          fastRemainingMs: remaining,
          fastStartedAt: now,
        };
        this.godMaskDeadline = null;
      }
      this.broadcastState();
      return { ok: true };
    }
    return { ok: false, error: 'Bu işlem yapılamadı.' };
  }

  private commitGodResult(result: ActionResult): ActionResult {
    if (result.ok) {
      this.resetTimeControl();
      this.afterEngineChange(result.animations);
    }
    return result;
  }

  private afterEngineChange(animations?: AnimationEvent[]): void {
    if (this.closed) return;
    this.resetTimeControl();
    this.publishAnimations(animations ?? []);
    this.broadcastState();
  }

  private publishAnimations(animations: AnimationEvent[]): void {
    for (const event of animations) {
      this.callbacks.onAnimation(event);
      for (const conn of this.conns.values()) {
        safeSend(conn, { t: 'animation', event });
      }
    }
  }

  private broadcastState(): void {
    if (this.closed) return;
    const now = Date.now();
    const host = findPlayer(this.room, this.playerId);
    this.callbacks.onState(host ? this.stateFor(host, now) : getPublicState(this.room, this.playerId, now));
    for (const player of this.room.players) {
      if (player.id === this.playerId) continue;
      const conn = this.conns.get(player.id);
      if (conn && conn.open) {
        safeSend(conn, { t: 'state', state: this.stateFor(player, now) });
      }
    }
  }

  playCard(cardId: string, opts: PlayOptions = {}): Promise<ActionResult> {
    return Promise.resolve(this.executePlay(this.playerId, { cardId, ...opts }));
  }

  godDraw(cardId: string): Promise<ActionResult> {
    return Promise.resolve(this.executeGodDraw(this.playerId, { cardId }));
  }

  godSwap(handCardId: string, deckCardId: string): Promise<ActionResult> {
    return Promise.resolve(this.executeGodSwap(this.playerId, { handCardId, deckCardId }));
  }

  godFreeze(freeze: boolean): Promise<ActionResult> {
    return Promise.resolve(this.executeGodTime(this.playerId, { freeze }));
  }

  godSpeed(speed: 1 | 2 | 3): Promise<ActionResult> {
    return Promise.resolve(this.executeGodTime(this.playerId, { speed }));
  }

  drawCard(): Promise<ActionResult> {
    return Promise.resolve(this.executeDraw(this.playerId));
  }

  startGame(): Promise<ActionResult> {
    if (this.closed) return Promise.resolve({ ok: false, error: 'Oda kapandı.' });
    const result = startRound(this.room, this.playerId, Date.now());
    if (result.ok) this.afterEngineChange(result.animations);
    return Promise.resolve(result);
  }

  leave(): Promise<void> {
    if (this.closed) return Promise.resolve();
    this.closed = true;
    if (import.meta.env.DEV) {
      const dbg = (window as unknown as Record<string, unknown>).__dilanRoom as { room?: unknown } | undefined;
      if (dbg?.room === this.room) delete (window as unknown as Record<string, unknown>).__dilanRoom;
    }
    if (this.tickTimer !== null) window.clearInterval(this.tickTimer);
    if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
    for (const timer of this.pendingRemoval.values()) window.clearTimeout(timer);
    this.pendingRemoval.clear();

    const connections = Array.from(new Set(this.conns.values()));
    for (const conn of connections) {
      safeSend(conn, { t: 'closed', reason: 'Oda sahibi odayı kapattı.' });
    }
    this.conns.clear();
    this.connPlayers.clear();

    window.setTimeout(() => {
      for (const conn of connections) {
        try {
          conn.close();
        } catch {
          /* ignore */
        }
      }
      try {
        this.peer.destroy();
      } catch {
        /* ignore */
      }
    }, 180);
    return Promise.resolve();
  }

  dispose(): void {
    void this.leave();
  }
}

export async function createHostRoom(
  profileInput: Partial<PlayerProfile>,
  callbacks: SessionCallbacks,
  timing: Timing = DEFAULT_TIMING,
): Promise<RoomSession> {
  const profile = sanitizeProfile(profileInput, { ...DEFAULT_PROFILE, name: 'Ev Sahibi' });
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const code = makeRoomCode(6);
    try {
      const peer = await waitForHostPeer(hostPeerId(code));
      const { room, hostToken } = createRoom(code, profile, Date.now(), timing);
      const session = new HostRoomSession(peer, room, hostToken, callbacks);
      callbacks.onState(getPublicState(room, room.hostId, Date.now()));
      return session;
    } catch (error) {
      lastError = error;
      if ((error as { code?: string })?.code === 'ID_TAKEN') continue;
      throw error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Oda oluşturulamadı. Lütfen tekrar dene.');
}

// ---------------------------------------------------------------------------
// Guest session: connects to the host peer, mirrors public state and can
// automatically rejoin its seat if the data channel briefly drops.
// ---------------------------------------------------------------------------

type OpenedGuestConnection = { peer: Peer; conn: DataConnection; welcome: WelcomeMessage };

function openGuestConnection(
  code: string,
  profile: PlayerProfile,
  token: string | undefined,
  timeoutMs: number,
): Promise<OpenedGuestConnection> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let peer: Peer | null = null;
    let conn: DataConnection | null = null;

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        conn?.close();
      } catch {
        /* ignore */
      }
      try {
        peer?.destroy();
      } catch {
        /* ignore */
      }
      reject(new Error(message));
    };

    const timer = window.setTimeout(() => {
      fail('Oda sahibine ulaşılamadı. Kod doğru mu? Oda sahibi çevrimiçi mi?');
    }, timeoutMs);

    try {
      peer = new Peer();
    } catch {
      fail('Bağlantı başlatılamadı. Lütfen tekrar dene.');
      return;
    }

    peer.on('open', () => {
      if (settled || !peer) return;
      try {
        conn = peer.connect(hostPeerId(code), { reliable: true });
      } catch {
        fail('Odaya bağlanılamadı. Lütfen tekrar dene.');
        return;
      }
      conn.on('open', () => {
        if (settled || !conn) return;
        const join: JoinMessage = {
          t: 'join',
          name: profile.name,
          avatar: profile.avatar,
          accent: profile.accent,
          ...(token ? { token } : {}),
        };
        safeSend(conn, join);
      });
      conn.on('data', (raw) => {
        const message = parseMessage<HostToGuest>(raw);
        if (!message) return;
        if (message.t === 'welcome') {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          resolve({ peer: peer as Peer, conn: conn as DataConnection, welcome: message });
        } else if (message.t === 'reject') {
          fail(message.message || 'Odaya katılamadın.');
        }
      });
      conn.on('close', () => {
        if (!settled) fail("Odaya bağlanılamadı. Oda sahibi bağlantıyı kapattı.");
      });
      conn.on('error', () => {
        if (!settled) fail('Bağlantı sırasında bir hata oluştu. Lütfen tekrar dene.');
      });
    });

    peer.on('error', (error) => {
      if (settled) return;
      const type = peerErrorType(error);
      // Missing peer is by far the most common case: report it immediately.
      const friendly = friendlyConnectionError(error, true);
      if (type === 'peer-unavailable' || type === 'browser-incompatible') fail(friendly.message);
      else fail(friendly.message);
    });
  });
}

type PendingRequest = {
  timer: number;
  done: (ack: AckMessage | null) => void;
};

class GuestRoomSession implements RoomSession {
  readonly role = 'guest' as const;
  code: string;
  playerId: string;
  token: string;

  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private readonly profile: PlayerProfile;
  private readonly callbacks: SessionCallbacks;
  private readonly pending = new Map<string, PendingRequest>();
  private closed = false;
  private intentional = false;
  private reconnecting = false;
  private reconnectRun = 0;

  constructor(connection: OpenedGuestConnection, code: string, profile: PlayerProfile, callbacks: SessionCallbacks) {
    this.code = code;
    this.profile = profile;
    this.callbacks = callbacks;
    this.playerId = connection.welcome.playerId;
    this.token = connection.welcome.token;
    this.adoptConnection(connection);
  }

  private adoptConnection(connection: OpenedGuestConnection): void {
    this.peer = connection.peer;
    this.conn = connection.conn;
    this.playerId = connection.welcome.playerId;
    this.token = connection.welcome.token;
    const { peer, conn } = connection;

    conn.on('data', (raw) => this.handleHostMessage(raw));
    conn.on('close', () => this.handleDisconnect(conn));
    conn.on('error', () => {
      // A close event follows; reconnection is handled there.
    });
    peer.on('disconnected', () => {
      if (this.closed || this.intentional) return;
      // Only the signaling connection was lost. Existing data channels usually keep working.
      if (conn.open && peer) {
        window.setTimeout(() => {
          if (!this.closed && !peer.destroyed) {
            try {
              peer.reconnect();
            } catch {
              /* ignore */
            }
          }
        }, 1000);
      }
    });
    peer.on('error', (error) => {
      if (this.closed || this.intentional) return;
      const type = peerErrorType(error);
      if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') {
        this.callbacks.onStatus?.('reconnecting', 'Bağlantı yenileniyor…');
      }
    });
  }

  private handleHostMessage(raw: unknown): void {
    if (this.closed) return;
    const message = parseMessage<HostToGuest>(raw);
    if (!message) return;
    switch (message.t) {
      case 'state':
        this.callbacks.onState(message.state);
        break;
      case 'animation':
        this.callbacks.onAnimation(message.event);
        break;
      case 'ack': {
        const pending = this.pending.get(message.id);
        if (pending) {
          this.pending.delete(message.id);
          window.clearTimeout(pending.timer);
          pending.done(message);
        }
        break;
      }
      case 'closed': {
        const reason = message.reason || 'Oda kapandı.';
        this.shutdown();
        this.callbacks.onClosed?.(reason);
        break;
      }
      case 'error':
        this.callbacks.onError?.(message.message || 'Oda sahibi bir hata bildirdi.');
        break;
      case 'reject':
        this.callbacks.onError?.(message.message || 'İstek reddedildi.');
        break;
      default:
        break;
    }
  }

  private rejectAllPending(): void {
    for (const [, pending] of this.pending) {
      window.clearTimeout(pending.timer);
      pending.done(null);
    }
    this.pending.clear();
  }

  private handleDisconnect(droppedConn: DataConnection): void {
    if (this.closed || this.intentional) return;
    if (this.conn !== droppedConn || this.reconnecting) return;
    this.rejectAllPending();
    this.reconnecting = true;
    this.reconnectRun += 1;
    const run = this.reconnectRun;
    this.callbacks.onStatus?.('reconnecting', 'Bağlantı koptu, yeniden bağlanılıyor…');
    void this.reconnectLoop(run);
  }

  private async reconnectLoop(run: number): Promise<void> {
    const delays = [350, 1400, 2800, 4500];
    for (let attempt = 0; attempt < delays.length; attempt += 1) {
      await sleep(delays[attempt]);
      if (this.closed || this.intentional || run !== this.reconnectRun) return;
      try {
        const opened = await openGuestConnection(this.code, this.profile, this.token, 6000);
        if (this.closed || this.intentional || run !== this.reconnectRun) {
          try {
            opened.peer.destroy();
          } catch {
            /* ignore */
          }
          return;
        }
        this.reconnecting = false;
        const oldPeer = this.peer;
        this.adoptConnection(opened);
        try {
          oldPeer?.destroy();
        } catch {
          /* ignore */
        }
        this.callbacks.onStatus?.('connected');
        this.callbacks.onState(opened.welcome.state);
        return;
      } catch {
        // Try again until the delays are exhausted.
      }
    }
    if (this.closed || this.intentional || run !== this.reconnectRun) return;
    this.shutdown();
    this.callbacks.onClosed?.('Bağlantı yeniden kurulamadı. Oda kapanmış veya sahibi bağlantıyı kaybetmiş olabilir.');
  }

  private request(action: ActionName, payload: Record<string, unknown>): Promise<ActionResult> {
    if (this.closed || this.intentional) {
      return Promise.resolve({ ok: false, error: 'Oda kapandı.' });
    }
    const conn = this.conn;
    if (!conn || !conn.open || this.reconnecting) {
      return Promise.resolve({ ok: false, error: 'Bağlantı yeniden kuruluyor. Lütfen birkaç saniye bekle.' });
    }
    const id = requestId();
    return new Promise<ActionResult>((resolve) => {
      const timer = window.setTimeout(() => {
        this.pending.delete(id);
        resolve({ ok: false, error: 'Oda sahibinden yanıt gelmedi. Lütfen tekrar dene.' });
      }, 8000);
      this.pending.set(id, {
        timer,
        done: (ack) => {
          if (ack) resolve({ ok: ack.ok, error: ack.error });
          else resolve({ ok: false, error: 'Bağlantı koptu; yeniden bağlanılıyor…' });
        },
      });
      safeSend(conn, { t: 'action', id, action, payload });
    });
  }

  playCard(cardId: string, opts: PlayOptions = {}): Promise<ActionResult> {
    return this.request('play', { cardId, ...(opts.color ? { color: opts.color } : {}), ...(opts.targetId ? { targetId: opts.targetId } : {}) });
  }

  drawCard(): Promise<ActionResult> {
    return this.request('draw', {});
  }

  godDraw(cardId: string): Promise<ActionResult> {
    return this.request('godDraw', { cardId });
  }

  godSwap(handCardId: string, deckCardId: string): Promise<ActionResult> {
    return this.request('godSwap', { handCardId, deckCardId });
  }

  godFreeze(freeze: boolean): Promise<ActionResult> {
    return this.request('godTime', { freeze });
  }

  godSpeed(speed: 1 | 2 | 3): Promise<ActionResult> {
    return this.request('godTime', { speed });
  }

  startGame(): Promise<ActionResult> {
    return Promise.resolve({ ok: false, error: 'Yalnızca oda sahibi oyunu başlatabilir.' });
  }

  async leave(): Promise<void> {
    if (this.closed) return;
    if (this.intentional) {
      this.shutdown();
      return;
    }
    this.intentional = true;
    const conn = this.conn;
    if (conn && conn.open && !this.reconnecting) {
      await new Promise<void>((resolve) => {
        const id = requestId();
        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          window.clearTimeout(timer);
          this.pending.delete(id);
          resolve();
        };
        const timer = window.setTimeout(finish, 650);
        this.pending.set(id, { timer, done: finish });
        safeSend(conn, { t: 'action', id, action: 'leave', payload: {} });
      });
    }
    this.shutdown();
  }

  dispose(): void {
    this.intentional = true;
    this.shutdown();
  }

  private shutdown(): void {
    if (this.closed) return;
    this.closed = true;
    this.rejectAllPending();
    const peer = this.peer;
    this.peer = null;
    this.conn = null;
    window.setTimeout(() => {
      try {
        peer?.destroy();
      } catch {
        /* ignore */
      }
    }, 60);
  }
}

export async function joinRoom(
  rawCode: string,
  profileInput: Partial<PlayerProfile>,
  callbacks: SessionCallbacks,
  resume?: { token?: string },
): Promise<RoomSession> {
  const code = normalizeRoomCode(rawCode);
  if (code.length !== 6) throw new Error('Oda kodu 6 karakter olmalı.');
  const profile = sanitizeProfile(profileInput, { ...DEFAULT_PROFILE, name: 'Misafir' });
  const opened = await openGuestConnection(code, profile, resume?.token, 16_000);
  const session = new GuestRoomSession(opened, code, profile, callbacks);
  callbacks.onState(opened.welcome.state);
  return session;
}
