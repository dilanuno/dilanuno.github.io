import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import type { CSSProperties, MutableRefObject } from 'react';
import {
  BookOpen,
  Check,
  Clock,
  Copy,
  Eye,
  EyeOff,
  FastForward,
  Hand,
  History,
  KeyRound,
  Landmark,
  Layers,
  Link2,
  LoaderCircle,
  Lock,
  LockOpen,
  LogOut,
  Palette,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { COLORS, COLOR_HEX, COLOR_NAMES, REVEAL_MS, TURN_MS } from '../game/constants';
import { cardLabel, groupPickerCards, needsColorChoice, sortHand, sortPickerCards } from '../game/deck';
import { isCardPlayable } from '../game/engine';
import type {
  ActionResult,
  AnimationEvent,
  Card,
  CardColor,
  PlayOptions,
  PublicPlayer,
  PublicState,
} from '../game/types';
import { sfx } from '../sound';
import { buildInviteUrl, copyText } from '../utils';
import { AvatarBubble, ConfirmDialog, Modal } from './Common';
import { Brand, ChestArt, HeartIcon, MagicBackground } from './Art';
import { CardBack, UnoCard } from './UnoCard';
import { AvadaKedavraOverlay, DobbySnapOverlay, HogwartsSwapOverlay, KeyRevealOverlay, WinOverlay } from './Overlays';

export interface QueuedOverlay {
  key: number;
  event: Extract<AnimationEvent, { type: 'keyOpened' | 'hogwartsSwap' | 'dobbySnap' | 'avadaKedavra' }>;
}

export interface QueuedFlight {
  key: number;
  event: Extract<AnimationEvent, { type: 'cardPlayed' | 'cardDrawn' | 'autoDraw' }>;
}

export interface GameScreenProps {
  state: PublicState;
  overlays: QueuedOverlay[];
  flights: QueuedFlight[];
  onOverlayDone: (key: number) => void;
  onFlightDone: (key: number) => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenRules: () => void;
  onLeave: () => void;
  onPlay: (cardId: string, opts?: PlayOptions) => Promise<ActionResult>;
  onDraw: () => Promise<ActionResult>;
  onRestart: () => Promise<ActionResult>;
  onGodDraw: (cardId: string) => Promise<ActionResult>;
  onGodSwap: (handCardId: string, deckCardId: string) => Promise<ActionResult>;
  onGodFreeze: (freeze: boolean) => Promise<ActionResult>;
  onGodSpeed: (speed: 1 | 2 | 3) => Promise<ActionResult>;
  notify: (message: string, tone?: 'info' | 'success' | 'error' | 'magic') => void;
  reconnecting?: boolean;
}

type ToastFn = (message: string, tone?: 'info' | 'success' | 'error' | 'magic') => void;

// ---------------------------------------------------------------------------
// Server clock offset + reveal ticker
// ---------------------------------------------------------------------------

function useServerOffset(state: PublicState) {
  const offsetRef = useRef(state.serverNow - Date.now());
  useEffect(() => {
    offsetRef.current = state.serverNow - Date.now();
  }, [state.serverNow]);
  return offsetRef;
}

function useReveal(state: PublicState, offsetRef: MutableRefObject<number>) {
  const [, forceTick] = useReducer((n: number) => n + 1, 0);
  const reveal = state.reveal;

  useEffect(() => {
    if (!reveal) return undefined;
    const remaining = reveal.until - (Date.now() + offsetRef.current);
    if (remaining <= 0) return undefined;
    const interval = window.setInterval(forceTick, 100);
    const stop = window.setTimeout(() => {
      window.clearInterval(interval);
      forceTick();
    }, remaining + 80);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(stop);
    };
  }, [reveal?.by, reveal?.until, offsetRef, reveal]);

  const remaining = reveal ? Math.max(0, reveal.until - (Date.now() + offsetRef.current)) : 0;
  const activeReveal = reveal && remaining > 0 ? reveal : null;
  return { activeReveal, remaining };
}

// ---------------------------------------------------------------------------
// Turn timer (isolated so the 100ms tick only re-renders this small block)
// ---------------------------------------------------------------------------

function TurnTimer({ state }: { state: PublicState }) {
  const offsetRef = useServerOffset(state);
  const [, tick] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    if (state.phase !== 'playing' || state.turnDeadline === null) return undefined;
    const interval = window.setInterval(tick, 100);
    return () => window.clearInterval(interval);
  }, [state.phase, state.turnDeadline, state.currentId, state.round]);

  const current = state.players.find((player) => player.id === state.currentId);
  if (state.phase !== 'playing' || !current || state.turnDeadline === null) return null;

  const total = state.turnMs || TURN_MS;
  const isMine = state.currentId === state.you;
  const nowServer = Date.now() + offsetRef.current;
  let remaining = Math.max(0, state.turnDeadline - nowServer);
  let rawRemaining = remaining;
  let frozen = false;
  // Secret time control is only present in the Mancho player's own state.
  const godTime = isMine ? state.godTime : undefined;
  if (godTime?.mode === 'frozen') {
    remaining = godTime.frozenRemainingMs;
    rawRemaining = godTime.frozenRemainingMs;
    frozen = true;
  } else if (godTime?.mode === 'fast' && godTime.speed > 1) {
    rawRemaining = Math.max(0, godTime.fastRemainingMs - (nowServer - godTime.fastStartedAt) * godTime.speed);
    remaining = rawRemaining / godTime.speed;
  }
  const pct = Math.max(0, Math.min(100, (rawRemaining / total) * 100));
  const urgency = remaining <= 3000 ? 'danger' : remaining <= 7000 ? 'warn' : 'good';
  const seconds = Math.max(0, Math.ceil(remaining / 1000));

  return (
    <div className={`turn-timer turn-timer--${urgency} ${isMine ? 'is-mine' : ''} ${frozen ? 'turn-timer--frozen' : ''}`}>
      <div className="turn-timer__top">
        <span className="turn-timer__who">
          {isMine ? (
            <>
              <Sparkles size={15} /> Sıra sende!
            </>
          ) : (
            <>
              <Clock size={15} /> {current.name} oynuyor
            </>
          )}
        </span>
        <span className="turn-timer__secs">{remaining <= 0 ? 'Süre doldu' : `${seconds} sn`}</span>
      </div>
      <div
        className="turn-timer__bar"
        role="progressbar"
        aria-label="Hamle süresi"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={Math.round(remaining)}
      >
        <span className={`turn-timer__fill turn-timer__fill--${urgency}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="turn-timer__foot">
        {remaining <= 0 ? (
          <span className="turn-timer__auto">Süre doldu, otomatik hamle hazırlanıyor…</span>
        ) : (
          <span>Hamle için {Math.round(total / 1000)} saniye · süre dolarsa otomatik oynanır</span>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Opponents
// ---------------------------------------------------------------------------

/**
 * Revealed opponent hand: one compact row, with overlap computed so even a
 * dozen cards fit at once without making the panel grow. Very large hands
 * scroll horizontally instead.
 */
function RevealedHand({ hand }: { hand: Card[] }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [margin, setMargin] = useState(0);
  const cardWidth = 42;

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;
    const measure = () => {
      const width = wrap.clientWidth - 8;
      const count = hand.length;
      if (count <= 1) {
        setMargin(0);
        return;
      }
      const step = Math.max(19, Math.min(cardWidth + 4, (width - cardWidth) / (count - 1)));
      setMargin(Math.round(step - cardWidth));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [hand.length]);

  return (
    <div className="opponent-revealed__cards" ref={wrapRef}>
      <div className="revealed-fan">
        {hand.map((card, index) => (
          <UnoCard
            key={card.id}
            card={card}
            className="revealed-card"
            style={{ '--cw': `${cardWidth}px`, marginLeft: index === 0 ? 0 : margin, zIndex: index }}
          />
        ))}
      </div>
    </div>
  );
}

function OpponentPanel({
  player,
  isCurrent,
  revealed,
  revealSeconds,
}: {
  player: PublicPlayer;
  isCurrent: boolean;
  revealed: boolean;
  revealSeconds: number;
}) {
  const hand = useMemo(() => sortHand(player.hand ?? []), [player.hand]);
  const backCount = Math.min(7, Math.max(0, player.cardCount));
  const hiddenExtra = Math.max(0, player.cardCount - 7);

  return (
    <article
      className={`opponent-panel glass ${isCurrent ? 'is-current' : ''} ${revealed ? 'is-revealed' : ''} ${
        !player.connected ? 'is-offline' : ''
      }`}
      data-seat-id={player.id}
    >
      <div className="opponent-head">
        <AvatarBubble avatar={player.avatar} accent={player.accent} size={38} />
        <div className="opponent-meta">
          <div className="opponent-name-row">
            <strong>{player.name}</strong>
            {isCurrent && (
              <span className="turn-pill">
                <span className="turn-pill__dot" /> oynuyor
              </span>
            )}
          </div>
          <span className="opponent-sub">
            {player.score} puan {!player.connected && '· bağlantı koptu'}
          </span>
        </div>
        <span className="opponent-count" title={`${player.cardCount} kart`}>
          {player.cardCount}
          <small>kart</small>
        </span>
      </div>

      {revealed ? (
        <div className="opponent-revealed">
          {hand.length > 0 ? (
            <RevealedHand hand={hand} />
          ) : (
            <span className="empty-hand">Elinde kart yok</span>
          )}
          <span className="revealed-badge">
            <Eye size={12} /> {revealSeconds.toFixed(1).replace('.', ',')} sn görünür
          </span>
        </div>
      ) : (
        <div className="opponent-backs">
          {backCount > 0 ? (
            <div className="mini-fan" aria-label={`${player.cardCount} kapalı kart`}>
              {Array.from({ length: backCount }, (_, index) => {
                const mid = (backCount - 1) / 2;
                const angle = (index - mid) * (backCount > 1 ? 8 : 0);
                const lift = Math.pow(Math.abs(index - mid), 2) * 1.6;
                return (
                  <span
                    key={index}
                    className="mini-fan__card"
                    style={{ '--rot': `${angle}deg`, '--lift': `${lift}px`, zIndex: index } as CSSProperties}
                  >
                    <CardBack style={{ '--cw': '40px' }} />
                  </span>
                );
              })}
            </div>
          ) : (
            <span className="empty-hand">Elinde kart yok</span>
          )}
          {hiddenExtra > 0 && <span className="more-cards">+{hiddenExtra}</span>}
          {!player.connected && (
            <span className="offline-tag">
              <WifiOff size={11} /> bekleniyor
            </span>
          )}
        </div>
      )}
    </article>
  );
}

// ---------------------------------------------------------------------------
// Player hand (measured fan + responsive overlap)
// ---------------------------------------------------------------------------

function PlayerHand({
  cards,
  isMyTurn,
  topCard,
  activeColor,
  submitting,
  shakeCardId,
  recolored = false,
  recolorColor,
  onCardClick,
}: {
  cards: Card[];
  isMyTurn: boolean;
  topCard: Card | null;
  activeColor: CardColor;
  submitting: boolean;
  shakeCardId: string | null;
  recolored?: boolean;
  recolorColor?: string;
  onCardClick: (card: Card) => void;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState({ cw: 96, margin: -10 });

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return undefined;

    const measure = () => {
      const width = scroller.clientWidth;
      const vh = window.innerHeight;
      const n = cards.length;
      const heightCap = vh <= 800 ? 90 : 104;
      const cw = Math.round(Math.max(58, Math.min(104, heightCap, Math.min((width - 28) / 6.2, vh * 0.15))));
      let step = cw;
      if (n > 1) {
        const available = width - 28;
        const fitStep = (available - cw) / (n - 1);
        const minStep = Math.max(23, cw * 0.27);
        step = Math.max(minStep, Math.min(cw * 0.9, fitStep));
      }
      setLayout({ cw, margin: n > 1 ? Math.round(step - cw) : 0 });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [cards.length]);

  const sorted = useMemo(() => sortHand(cards), [cards]);

  return (
    <div className="hand-scroll" ref={scrollerRef}>
      <div
        className={`hand-cards ${recolored ? 'hand-cards--recolored' : ''}`}
        style={{ '--cw': `${layout.cw}px`, '--recolor-color': recolorColor ?? '#56d69a' } as CSSProperties}
      >
        {sorted.map((card, index) => {
          const playable = isCardPlayable(card, topCard, activeColor);
          const stateClass = isMyTurn ? (playable ? 'is-playable' : 'is-dim') : 'is-locked';
          return (
            <button
              key={card.id}
              type="button"
              className={`hand-card ${stateClass} ${shakeCardId === card.id ? 'is-shaking' : ''}`}
              style={{ marginLeft: index === 0 ? 0 : layout.margin, zIndex: index + 2 }}
              onClick={() => onCardClick(card)}
              aria-label={`${cardLabel(card)}${isMyTurn && playable ? ' — oynanabilir' : ''}`}
              aria-disabled={submitting}
              title={cardLabel(card)}
            >
              <UnoCard card={card} />
              {isMyTurn && playable && <span className="hand-card__glow" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Play choice modal (color + target for Hogwarts / Dobby)
// ---------------------------------------------------------------------------

function PlayChoiceModal({
  card,
  opponents,
  activeColor,
  submitting,
  onSubmit,
  onCancel,
}: {
  card: Card;
  opponents: PublicPlayer[];
  activeColor: CardColor;
  submitting: boolean;
  onSubmit: (opts: PlayOptions) => void;
  onCancel: () => void;
}) {
  const [color, setColor] = useState<CardColor | null>(null);
  const [targetId, setTargetId] = useState<string | null>(opponents.length === 1 ? opponents[0].id : null);
  const isHogwarts = card.type === 'hogwarts';
  const isDobby = card.type === 'dobby';
  const isKey = card.type === 'key';
  const isWild4 = card.type === 'wild4';
  const needsTarget = isHogwarts;

  useEffect(() => {
    setColor(null);
    setTargetId(opponents.length === 1 ? opponents[0].id : null);
  }, [card.id, opponents.length]);

  const canSubmit = Boolean(color) && (!needsTarget || Boolean(targetId));
  const target = opponents.find((player) => player.id === targetId);

  const title = isDobby
    ? "Dobby'nin Büyüsü"
    : isKey
      ? 'Anahtarı Çevir'
      : isHogwarts
        ? 'Hogwarts Büyüsü'
        : isWild4
          ? '+4 Joker'
          : 'Joker';
  const kicker = isDobby
    ? 'Parmak şıklatan büyü'
    : isKey
      ? 'Sandığın sırrı'
      : isHogwarts
        ? 'Elleri değiştiren büyü'
        : 'Büyülü hamle';
  const lead = isDobby
    ? 'Bir renk seç. Elindeki tüm renkli kartlar seçtiğin renge dönüşür; Dobby parmak şıklatıp ışınlanır.'
    : isKey
      ? 'Anahtar Kartı +4 gibi çalışır, sandığı açar ve 10 saniye boyunca rakip ellerini gösterir.'
      : isHogwarts
        ? 'Tüm elinle seçtiğin rakibin tüm eli havada uçarak yer değiştirir.'
        : isWild4
          ? 'Yeni rengi seç; sıradaki oyuncu 4 kart çekip atlanır.'
          : 'Yeni aktif rengi sen belirle.';
  const confirmLabel = isDobby
    ? 'Parmak Şıklat!'
    : isKey
      ? 'Sandığı Aç ve Oyna'
      : isHogwarts
        ? 'Elleri Değiştir'
        : 'Rengi Seç ve Oyna';

  return (
    <Modal onClose={() => !submitting && onCancel()} className="play-modal" labelledBy="play-modal-title">
      <button
        type="button"
        className="icon-btn icon-btn--sm modal__close"
        onClick={onCancel}
        disabled={submitting}
        aria-label="Vazgeç"
      >
        <X size={17} />
      </button>

      <div className="play-modal__top">
        <div className={`play-modal__preview play-modal__preview--${card.type}`}>
          <UnoCard card={card} style={{ '--cw': '86px' }} />
        </div>
        <div className="play-modal__intro">
          <span className="modal__kicker">{kicker}</span>
          <h2 className="modal__title" id="play-modal-title">
            {title}
          </h2>
          <p>{lead}</p>
        </div>
      </div>

      {needsTarget && (
        <div className="field play-modal__field">
          <span className="field__label">
            <Users size={13} /> Hedef rakip
          </span>
          <div className="target-grid">
            {opponents.map((player) => (
              <button
                key={player.id}
                type="button"
                className={`target-option ${targetId === player.id ? 'is-active' : ''}`}
                onClick={() => {
                  setTargetId(player.id);
                  sfx.click();
                }}
                disabled={submitting}
                aria-pressed={targetId === player.id}
              >
                <AvatarBubble avatar={player.avatar} accent={player.accent} size={34} ring={false} />
                <span className="target-option__text">
                  <strong>{player.name}</strong>
                  <small>{player.cardCount} kart</small>
                </span>
                {targetId === player.id && <Check size={16} />}
              </button>
            ))}
          </div>
          {opponents.length === 1 && <span className="field__hint">İki kişilik oyunda hedef otomatik olarak rakibin.</span>}
        </div>
      )}

      <div className="field play-modal__field">
        <span className="field__label">
          <Palette size={13} /> {isDobby ? 'Elindeki kartların yeni rengi' : 'Yeni renk'}
        </span>
        <div className="color-grid" role="group" aria-label={isDobby ? 'Elindeki kartların yeni rengini seç' : 'Yeni renk seç'}>
          {COLORS.map((item) => (
            <button
              key={item}
              type="button"
              className={`color-option color-option--${item} ${color === item ? 'is-active' : ''}`}
              onClick={() => {
                setColor(item);
                sfx.click();
              }}
              disabled={submitting}
              aria-pressed={color === item}
            >
              <span className="color-option__orb" />
              <strong>{COLOR_NAMES[item]}</strong>
              {color === item && <Check size={16} />}
            </button>
          ))}
        </div>
        {isDobby && (
          <span className="field__hint">
            Aktif renk <strong>{COLOR_NAMES[activeColor]}</strong> olarak kalır. Dobby yalnızca senin elindeki renkli
            kartları değiştirir.
          </span>
        )}
      </div>

      <div className="play-modal__tip">
        {isKey && (
          <>
            <KeyRound size={16} />
            <span>
              Sandık açılır, asa yükselir ve <strong>10 saniye</strong> boyunca tüm rakiplerin kartlarını görürsün.
              Sıradaki oyuncu 4 kart çeker ve atlanır.
            </span>
          </>
        )}
        {isHogwarts && (
          <>
            <Landmark size={16} />
            <span>
              Senin elindeki kartlarla <strong>{target ? target.name : 'seçtiğin rakibin'}</strong> elindeki kartlar
              havada uçarak yer değiştirir. Sıra normal yönde devam eder.
            </span>
          </>
        )}
        {isDobby && (
          <>
            <Hand size={16} />
            <span>
              Elindeki tüm renkli sayı ve aksiyon kartları <strong>{color ? COLOR_NAMES[color] : 'seçtiğin'}</strong>{' '}
              renge dönüşür. Joker, +4, Anahtar, Hogwarts ve Dobby gibi renksiz kartlar etkilenmez. Aktif renkle aynı
              rengi seçersen kalan renkli kartların aktif renge uygun hale gelir.
            </span>
          </>
        )}
        {isWild4 && (
          <>
            <Sparkles size={16} />
            <span>Sıradaki oyuncu 4 kart çeker ve atlanır.</span>
          </>
        )}
        {!isKey && !isHogwarts && !isDobby && !isWild4 && (
          <>
            <Sparkles size={16} />
            <span>Joker her renk için oynanabilir; seçtiğin renk yeni aktif renk olur.</span>
          </>
        )}
      </div>

      <div className="modal__actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={submitting}>
          Vazgeç
        </button>
        <button
          type="button"
          className="btn btn--gold"
          disabled={!canSubmit || submitting}
          onClick={() => {
            if (!color || !canSubmit) return;
            onSubmit({ color, ...(needsTarget && targetId ? { targetId } : {}) });
          }}
        >
          {submitting ? (
            <LoaderCircle size={17} className="spin" />
          ) : isDobby ? (
            <Hand size={17} />
          ) : isKey ? (
            <KeyRound size={17} />
          ) : isHogwarts ? (
            <Landmark size={17} />
          ) : (
            <Sparkles size={17} />
          )}
          {submitting ? 'Büyü yapılıyor…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Log list & modal
// ---------------------------------------------------------------------------

function LogList({ state, limit }: { state: PublicState; limit?: number }) {
  const entries = useMemo(() => {
    const items = state.log.map((entry, index) => ({ ...entry, index }));
    return (limit ? items.slice(-limit) : items).reverse();
  }, [state.log, limit]);

  if (entries.length === 0) return <p className="log-empty">Henüz bir hamle yapılmadı.</p>;

  return (
    <ol className="log-list">
      {entries.map((entry) => (
        <li key={`${entry.id}-${entry.index}`} className={`log-list__item log-list__item--${entry.kind}`}>
          <span className="log-list__dot" />
          <span>{entry.text}</span>
        </li>
      ))}
    </ol>
  );
}

function LogModal({ state, onClose }: { state: PublicState; onClose: () => void }) {
  return (
    <Modal onClose={onClose} className="log-modal" labelledBy="log-modal-title">
      <button type="button" className="icon-btn icon-btn--sm modal__close" onClick={onClose} aria-label="Günlüğü kapat">
        <X size={17} />
      </button>
      <div className="modal__head">
        <span className="modal__kicker">Masadan notlar</span>
        <h2 className="modal__title" id="log-modal-title">
          Büyü Günlüğü
        </h2>
        <p className="modal__lead">Bu elde yaşanan her şey, en yeniden en eskiye.</p>
      </div>
      <LogList state={state} />
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Chest widget (fixed lower-left of the game screen)
// ---------------------------------------------------------------------------

function ChestWidget({
  state,
  watching,
  revealRemainingMs,
  holdingKey,
}: {
  state: PublicState;
  watching: boolean;
  revealRemainingMs: number;
  holdingKey: boolean;
}) {
  const { chest } = state;
  const live = watching && revealRemainingMs > 0;
  return (
    <div
      className={`chest-widget ${chest.opened ? 'is-open' : ''} ${live ? 'is-watching' : ''} ${
        holdingKey && !chest.opened ? 'has-key' : ''
      }`}
    >
      <div className="chest-widget__art">
        <ChestArt
          open={chest.opened}
          withWand={chest.opened}
          label={
            chest.opened
              ? `Anahtar Sandığı açık. Sandığı ${chest.openedByName ?? 'bir oyuncu'} açtı.`
              : 'Anahtar Sandığı kilitli. Yalnızca Anahtar Kartı ile açılabilir.'
          }
        />
        {holdingKey && !chest.opened && (
          <span className="chest-widget__bubble">
            <KeyRound size={12} /> Anahtar sende!
          </span>
        )}
        {live && (
          <span className="chest-widget__eye">
            <Eye size={12} /> {Math.max(0, revealRemainingMs / 1000).toFixed(1).replace('.', ',')} sn
          </span>
        )}
      </div>
      <div className="chest-widget__label">
        <span className="chest-widget__title">
          {chest.opened ? <LockOpen size={12} /> : <Lock size={12} />} Anahtar Sandığı
        </span>
        <span className="chest-widget__status">
          {chest.opened ? `Açıldı · ${chest.openedByName ?? 'Büyücü'}` : 'Kilitli · Anahtar Kartı gerekli'}
        </span>
        {live && (
          <span className="chest-widget__live">
            <Sparkles size={11} /> Rakipler görünür
          </span>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Table flights: a played card flies to the discard pile and a drawn card
// flies from the deck to the player, so every move is easy to follow.
// ---------------------------------------------------------------------------

type FlightEvent = QueuedFlight['event'];

interface TableFlightPlan {
  kind: 'play' | 'draw';
  card?: Card;
  width: number;
  height: number;
  duration: number;
  keys: Keyframe[];
}

function elementCenter(selector: string, fallback: { x: number; y: number }): { x: number; y: number } {
  try {
    const el = document.querySelector<HTMLElement>(selector);
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
  } catch {
    /* ignore */
  }
  return fallback;
}

function flightSeatCenter(playerId: string): { x: number; y: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  try {
    const seat = document.querySelector<HTMLElement>(`[data-seat-id="${CSS.escape(playerId)}"]`);
    if (seat) {
      const isSelf = seat.classList.contains('player-area');
      const el = (isSelf ? document.querySelector<HTMLElement>('.hand-cards') : null) ?? seat;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        return { x: r.left + r.width / 2, y: r.top + r.height * (isSelf ? 0.46 : 0.5) };
      }
    }
  } catch {
    /* ignore */
  }
  return { x: vw / 2, y: vh * 0.5 };
}

function buildTableFlight(event: FlightEvent): TableFlightPlan | null {
  if (typeof window === 'undefined') return null;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const small = vw < 640;
  const compactHeight = vh <= 800;

  if (event.type === 'cardPlayed') {
    const width = small ? 64 : compactHeight ? 76 : 84;
    const height = width * 1.5;
    const start = flightSeatCenter(event.playerId);
    const end = elementCenter('.discard-wrap', { x: vw / 2, y: vh * 0.46 });
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.max(1, Math.hypot(dx, dy));
    const perp = { x: -dy / length, y: dx / length };
    const arc = (start.x <= end.x ? 1 : -1) * Math.min(96, 42 + length * 0.12);
    const control = {
      x: (start.x + end.x) / 2 + perp.x * arc,
      y: (start.y + end.y) / 2 + perp.y * arc - 26,
    };
    const quad = (t: number) => ({
      x: (1 - t) * (1 - t) * start.x + 2 * (1 - t) * t * control.x + t * t * end.x,
      y: (1 - t) * (1 - t) * start.y + 2 * (1 - t) * t * control.y + t * t * end.y,
    });
    const startRot = start.x < end.x - 30 ? -22 : start.x > end.x + 30 ? 22 : arc > 0 ? -14 : 14;
    const offset = [0, 0.25, 0.5, 0.78, 1];
    const scales = [0.6, 0.93, 1.07, 1.03, 0.97];
    const keys: Keyframe[] = offset.map((t, index) => {
      const p = quad(t);
      return {
        offset: t,
        opacity: index === 0 || index === 4 ? 0 : 1,
        transform: `translate3d(${p.x - width / 2}px, ${p.y - height / 2}px, 0) rotate(${startRot * (1 - t)}deg) scale(${scales[index]})`,
      };
    });
    return { kind: 'play', card: event.card, width, height, duration: 560, keys };
  }

  if (event.type === 'cardDrawn' || event.type === 'autoDraw') {
    if (event.type === 'autoDraw' && event.count <= 0) return null;
    const width = small ? 46 : compactHeight ? 54 : 62;
    const height = width * 1.5;
    const start = elementCenter('.deck-stack', { x: vw * 0.42, y: vh * 0.45 });
    const end = flightSeatCenter(event.playerId);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.max(1, Math.hypot(dx, dy));
    const perp = { x: -dy / length, y: dx / length };
    const arc = (start.x <= end.x ? 1 : -1) * Math.min(86, 38 + length * 0.1);
    const control = {
      x: (start.x + end.x) / 2 + perp.x * arc,
      y: (start.y + end.y) / 2 + perp.y * arc - 22,
    };
    const quad = (t: number) => ({
      x: (1 - t) * (1 - t) * start.x + 2 * (1 - t) * t * control.x + t * t * end.x,
      y: (1 - t) * (1 - t) * start.y + 2 * (1 - t) * t * control.y + t * t * end.y,
    });
    const startRot = arc > 0 ? 16 : -16;
    const endRot = arc > 0 ? -8 : 8;
    const offset = [0, 0.24, 0.5, 0.78, 1];
    const scales = [0.5, 1.02, 1.08, 1.0, 0.74];
    const keys: Keyframe[] = offset.map((t, index) => {
      const p = quad(t);
      return {
        offset: t,
        opacity: index === 0 || index === 4 ? 0 : 1,
        transform: `translate3d(${p.x - width / 2}px, ${p.y - height / 2}px, 0) rotate(${startRot + (endRot - startRot) * t}deg) scale(${scales[index]})`,
      };
    });
    return { kind: 'draw', width, height, duration: 640, keys };
  }

  return null;
}

function TableFlight({ event, onDone }: { event: FlightEvent; onDone: () => void }) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const [plan] = useState<TableFlightPlan | null>(() => buildTableFlight(event));
  const nodeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!plan) {
      const timer = window.setTimeout(() => doneRef.current(), 0);
      return () => window.clearTimeout(timer);
    }
    const node = nodeRef.current;
    let animation: Animation | null = null;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      doneRef.current();
    };
    if (node && typeof node.animate === 'function') {
      try {
        animation = node.animate(plan.keys as Keyframe[], {
          duration: plan.duration,
          easing: 'cubic-bezier(.22,.75,.3,1)',
          fill: 'both',
        });
        animation.onfinish = finish;
      } catch {
        /* the fallback timer below still removes the flight */
      }
    }
    const timer = window.setTimeout(finish, plan.duration + 160);
    return () => {
      window.clearTimeout(timer);
      try {
        animation?.cancel();
      } catch {
        /* ignore */
      }
    };
  }, [event.id, plan]);

  if (!plan) return null;

  return (
    <div
      ref={nodeRef}
      className={`table-flight table-flight--${plan.kind}`}
      style={{ width: plan.width, height: plan.height }}
      aria-hidden="true"
    >
      {plan.card ? (
        <UnoCard card={plan.card} style={{ '--cw': `${plan.width}px` }} />
      ) : (
        <CardBack style={{ '--cw': `${plan.width}px` }} />
      )}
      <span className="table-flight__spark">{plan.kind === 'play' ? '✦' : '✧'}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Secret Mancho controls. This component is only ever rendered when the local
// player's own state includes godMode; opponents never receive godDeck/godTime.
// ---------------------------------------------------------------------------

function GodControls({
  state,
  onGodDraw,
  onGodSwap,
  onGodFreeze,
  onGodSpeed,
}: {
  state: PublicState;
  onGodDraw: (cardId: string) => Promise<ActionResult>;
  onGodSwap: (handCardId: string, deckCardId: string) => Promise<ActionResult>;
  onGodFreeze: (freeze: boolean) => Promise<ActionResult>;
  onGodSpeed: (speed: 1 | 2 | 3) => Promise<ActionResult>;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'draw' | 'swap'>('draw');
  const [busy, setBusy] = useState(false);
  const [handPick, setHandPick] = useState<string | null>(null);
  const [deckPick, setDeckPick] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isMyTurn = state.phase === 'playing' && state.currentId === state.you;
  // The secret picker is sorted for easy scanning (numbers 0→9, then all Skips,
  // Reverses, +2s, Jokers and special cards grouped side by side). Selection is
  // still by card id, so the real deck order never matters.
  const deck = state.godDeck ?? [];
  const deckGroups = useMemo(() => groupPickerCards(deck), [deck]);
  const myHand = state.players.find((player) => player.id === state.you)?.hand ?? [];
  const sortedHand = useMemo(() => sortPickerCards(myHand), [myHand]);
  const frozen = isMyTurn && state.godTime?.mode === 'frozen';
  const speed = isMyTurn && state.godTime?.mode === 'fast' ? state.godTime.speed : 1;
  const pickedHand = handPick && myHand.some((card) => card.id === handPick) ? handPick : null;
  const pickedDeck = deckPick && deck.some((card) => card.id === deckPick) ? deckPick : null;

  const resetPicks = () => {
    setHandPick(null);
    setDeckPick(null);
    setError(null);
  };

  const closePanel = () => {
    setOpen(false);
    setMode('draw');
    resetPicks();
  };

  const toggleOpen = () => {
    if (open) closePanel();
    else setOpen(true);
  };

  const switchMode = (next: 'draw' | 'swap') => {
    if (next === mode) return;
    setMode(next);
    resetPicks();
  };

  const pickCard = async (cardId: string) => {
    if (busy || !isMyTurn) return;
    setBusy(true);
    setError(null);
    try {
      const result = await onGodDraw(cardId);
      if (result.ok) closePanel();
      else setError(result.error ?? 'Kart çekilemedi.');
    } finally {
      setBusy(false);
    }
  };

  // The hand card and deck card simply trade places. No turn is consumed, so
  // this works even while the opponent is thinking or while time is frozen.
  const swap = async (handCardId: string, deckCardId: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await onGodSwap(handCardId, deckCardId);
      setHandPick(null);
      setDeckPick(null);
      if (!result.ok) setError(result.error ?? 'Kart değiştirilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const clickHand = (cardId: string) => {
    if (busy) return;
    if (pickedDeck) {
      void swap(cardId, pickedDeck);
      return;
    }
    setError(null);
    setDeckPick(null);
    setHandPick((current) => (current === cardId ? null : cardId));
  };

  const clickDeckForSwap = (cardId: string) => {
    if (busy) return;
    if (pickedHand) {
      void swap(pickedHand, cardId);
      return;
    }
    setError(null);
    setHandPick(null);
    setDeckPick((current) => (current === cardId ? null : cardId));
  };

  const toggleFreeze = async () => {
    if (busy || !isMyTurn) return;
    setBusy(true);
    try {
      await onGodFreeze(!frozen);
    } finally {
      setBusy(false);
    }
  };

  const cycleSpeed = async () => {
    if (busy || !isMyTurn) return;
    const next: 1 | 2 | 3 = speed === 1 ? 2 : speed === 2 ? 3 : 1;
    setBusy(true);
    try {
      await onGodSpeed(next);
    } finally {
      setBusy(false);
    }
  };

  const swapStatus =
    pickedHand && pickedDeck
      ? 'Kartlar yer değiştiriyor…'
      : pickedHand
        ? 'Şimdi desteden değiştirmek istediğin karta dokun.'
        : pickedDeck
          ? 'Şimdi elinden değiştirmek istediğin karta dokun.'
          : 'Önce elinden bir kart, sonra desteden bir kart seç.';

  return (
    <div className="god-dock">
      {open && (
        <div className="god-panel glass" role="group" aria-label="Gizli kontroller">
          <div className="god-time-row">
            <button
              type="button"
              className={`god-time-btn god-time-freeze ${frozen ? 'is-active' : ''}`}
              onClick={() => void toggleFreeze()}
              disabled={!isMyTurn || busy}
              aria-label={frozen ? 'Süreyi devam ettir' : 'Süreyi dondur'}
              title={frozen ? 'Süreyi devam ettir' : 'Süreyi dondur'}
            >
              {frozen ? <Play size={16} /> : <Pause size={16} />}
            </button>
            <button
              type="button"
              className={`god-time-btn god-time-speed ${speed > 1 ? 'is-active' : ''}`}
              onClick={() => void cycleSpeed()}
              disabled={!isMyTurn || busy}
              aria-label="Zaman hızı"
              title="Zaman hızı"
            >
              <FastForward size={16} />
              <span>×{speed}</span>
            </button>
            <span className="god-deck-count">{deck.length}</span>
          </div>

          <div className="god-tabs" role="tablist" aria-label="Gizli işlem">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'draw'}
              className={`god-tab ${mode === 'draw' ? 'is-active' : ''}`}
              onClick={() => switchMode('draw')}
            >
              Desteden Çek
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'swap'}
              className={`god-tab ${mode === 'swap' ? 'is-active' : ''}`}
              onClick={() => switchMode('swap')}
            >
              Kart Değiştir
            </button>
          </div>

          {mode === 'draw' ? (
            <>
              <p className="god-hint">
                {error ??
                  (isMyTurn
                    ? 'Desteden istediğin kartı çek; sıra karşıya geçer.'
                    : 'Sıra sende değil; kart çekmek için sıranı bekle.')}
              </p>
              <div className="god-deck-grid">
                {deckGroups.map((group) => (
                  <Fragment key={group.id}>
                    <div className="god-deck-heading" data-group={group.id}>
                      <span>{group.title}</span>
                      <em>{group.cards.length}</em>
                    </div>
                    {group.cards.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        className="god-deck-card"
                        data-card-id={card.id}
                        onClick={() => void pickCard(card.id)}
                        disabled={!isMyTurn || busy}
                        aria-label={cardLabel(card)}
                        title={cardLabel(card)}
                      >
                        <UnoCard card={card} style={{ '--cw': '50px' }} />
                      </button>
                    ))}
                  </Fragment>
                ))}
              </div>
            </>
          ) : (
            <>
              <p className="god-hint">Elindeki bir kartla destedeki bir kartı değiştir. Sıra beklemezsin.</p>
              <span className="god-section-label">Elindeki kart</span>
              <div className="god-hand-row">
                {sortedHand.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    className={`god-deck-card god-hand-card ${pickedHand === card.id ? 'is-picked' : ''}`}
                    data-hand-card-id={card.id}
                    onClick={() => clickHand(card.id)}
                    disabled={busy}
                    aria-label={`Elindeki ${cardLabel(card)}`}
                    aria-pressed={pickedHand === card.id}
                    title={cardLabel(card)}
                  >
                    <UnoCard card={card} style={{ '--cw': '50px' }} />
                  </button>
                ))}
              </div>
              <span className="god-section-label">Destedeki kart</span>
              <div className="god-deck-grid god-deck-grid--swap">
                {deckGroups.map((group) => (
                  <Fragment key={group.id}>
                    <div className="god-deck-heading" data-group={group.id}>
                      <span>{group.title}</span>
                      <em>{group.cards.length}</em>
                    </div>
                    {group.cards.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        className={`god-deck-card god-deck-card--swap ${pickedDeck === card.id ? 'is-picked' : ''}`}
                        data-card-id={card.id}
                        onClick={() => clickDeckForSwap(card.id)}
                        disabled={busy}
                        aria-label={`Destedeki ${cardLabel(card)}`}
                        aria-pressed={pickedDeck === card.id}
                        title={cardLabel(card)}
                      >
                        <UnoCard card={card} style={{ '--cw': '50px' }} />
                      </button>
                    ))}
                  </Fragment>
                ))}
              </div>
              <p className={`god-hint god-swap-status ${error ? 'is-error' : ''}`}>{error ?? swapStatus}</p>
            </>
          )}
        </div>
      )}
      <button
        type="button"
        className={`god-toggle ${open ? 'is-open' : ''}`}
        onClick={toggleOpen}
        aria-label="Gizli kontroller"
        aria-expanded={open}
        title="✦"
      >
        <Sparkles size={16} />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Game screen
// ---------------------------------------------------------------------------

export function GameScreen({
  state,
  overlays,
  flights,
  onOverlayDone,
  onFlightDone,
  muted,
  onToggleMute,
  onOpenRules,
  onLeave,
  onPlay,
  onDraw,
  onRestart,
  onGodDraw,
  onGodSwap,
  onGodFreeze,
  onGodSpeed,
  notify,
  reconnecting = false,
}: GameScreenProps) {
  const offsetRef = useServerOffset(state);
  const { activeReveal, remaining: revealRemaining } = useReveal(state, offsetRef);
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [shakeCardId, setShakeCardId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [dismissedRound, setDismissedRound] = useState<number | null>(null);
  const [quickRestarting, setQuickRestarting] = useState(false);
  const shakeTimer = useRef<number | null>(null);
  const lastMoveIdRef = useRef(state.lastMove?.id ?? 0);

  const me = state.players.find((player) => player.id === state.you);
  const opponents = useMemo(() => state.players.filter((player) => player.id !== state.you), [state.players, state.you]);
  const current = state.players.find((player) => player.id === state.currentId);
  const isHost = state.you === state.hostId;
  const isMyTurn = state.phase === 'playing' && state.currentId === state.you;
  const activeOverlay = overlays[0] ?? null;
  const dobbyRecoloringMe = Boolean(
    activeOverlay?.event.type === 'dobbySnap' && activeOverlay.event.actorId === state.you,
  );
  const dobbyRecolorColor =
    activeOverlay?.event.type === 'dobbySnap' ? COLOR_HEX[activeOverlay.event.color] : undefined;
  const winner = state.winnerId ? state.players.find((player) => player.id === state.winnerId) ?? null : null;
  const revealByMe = Boolean(activeReveal && activeReveal.by === state.you);
  const revealByOther = Boolean(activeReveal && activeReveal.by !== state.you);
  // While a full-screen spell animation is running (Avada Kedavra, Key, Hogwarts,
  // Dobby), keep the result overlay hidden so the spell can finish first.
  const spellOverlayActive = overlays.length > 0;
  const winnerOverlayVisible =
    state.phase === 'finished' && Boolean(winner) && dismissedRound !== state.round && !spellOverlayActive;
  const resultBarVisible =
    state.phase === 'finished' && Boolean(winner) && dismissedRound === state.round && !spellOverlayActive;
  const holdingKey = Boolean(me?.hand?.some((card) => card.type === 'key'));
  const hasPlayable = Boolean(me?.hand?.some((card) => isCardPlayable(card, state.topCard, state.activeColor)));
  const inviteUrl = buildInviteUrl(state.code);
  const latestLog = state.log.length > 0 ? state.log[state.log.length - 1] : null;
  const DirectionIcon = state.direction === 1 ? RotateCw : RotateCcw;

  // Clear a stale selection if the turn ends or the card leaves the hand.
  useEffect(() => {
    if (!selectedCard) return;
    if (!isMyTurn || !me?.hand?.some((card) => card.id === selectedCard.id)) {
      setSelectedCard(null);
    }
  }, [selectedCard, isMyTurn, me?.hand]);

  // Card sounds for moves that do not have an overlay animation.
  useEffect(() => {
    const move = state.lastMove;
    if (!move) return;
    if (move.id <= lastMoveIdRef.current) return;
    lastMoveIdRef.current = move.id;
    if (move.type === 'draw') sfx.draw();
    else if (move.type === 'start') sfx.roundStart();
    // Card play and auto-draw sounds are played from the animation events in App.
  }, [state.lastMove]);

  // Tell the key player when their 10 second sight ends.
  const previousRevealRef = useRef<{ by: string; until: number } | null>(null);
  useEffect(() => {
    const currentReveal = activeReveal ? { by: activeReveal.by, until: activeReveal.until } : null;
    const previous = previousRevealRef.current;
    if (previous && !currentReveal && previous.by === state.you) {
      notify('Büyü sona erdi; rakiplerin kartları yeniden gizlendi.', 'info');
    }
    previousRevealRef.current = currentReveal;
  }, [activeReveal, notify, state.you]);

  const shake = (cardId: string) => {
    if (shakeTimer.current !== null) window.clearTimeout(shakeTimer.current);
    setShakeCardId(cardId);
    shakeTimer.current = window.setTimeout(() => setShakeCardId(null), 450);
  };

  useEffect(
    () => () => {
      if (shakeTimer.current !== null) window.clearTimeout(shakeTimer.current);
    },
    [],
  );

  const submitPlay = async (cardId: string, opts: PlayOptions = {}): Promise<boolean> => {
    if (submitting) return false;
    setSubmitting(true);
    try {
      const result = await onPlay(cardId, opts);
      if (!result.ok) {
        notify(result.error ?? 'Bu hamle yapılamadı.', 'error');
        sfx.error();
        return false;
      }
      setSelectedCard(null);
      return true;
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Hamle gönderilemedi. Lütfen tekrar dene.', 'error');
      sfx.error();
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCardClick = (card: Card) => {
    if (submitting) return;
    if (state.phase !== 'playing') return;
    if (!isMyTurn) {
      sfx.error();
      notify(current ? `Sıra sende değil; ${current.name} oynuyor.` : 'Sıra sende değil.', 'info');
      shake(card.id);
      return;
    }
    if (!isCardPlayable(card, state.topCard, state.activeColor)) {
      sfx.error();
      notify(
        `Bu kart şu an oynanamaz. Aktif renk ${COLOR_NAMES[state.activeColor]} ya da üstteki kartla aynı sayı/sembol olmalı.`,
        'info',
      );
      shake(card.id);
      return;
    }
    if (needsColorChoice(card)) {
      sfx.click();
      setSelectedCard(card);
      return;
    }
    void submitPlay(card.id, {});
  };

  const handleDraw = async () => {
    if (submitting) return;
    if (!isMyTurn) {
      notify(current ? `Sıra sende değil; ${current.name} oynuyor.` : 'Sıra sende değil.', 'info');
      sfx.error();
      return;
    }
    setSubmitting(true);
    try {
      const result = await onDraw();
      if (!result.ok) {
        notify(result.error ?? 'Kart çekilemedi.', 'error');
        sfx.error();
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Kart çekilemedi.', 'error');
      sfx.error();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyInvite = async () => {
    sfx.click();
    const ok = await copyText(inviteUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      notify('Davet bağlantısı kopyalandı.', 'success');
    } else {
      notify('Bağlantı kopyalanamadı. Tarayıcı adresini elle paylaşabilirsin.', 'error');
    }
  };

  const handleQuickRestart = async () => {
    if (quickRestarting) return;
    setQuickRestarting(true);
    try {
      const result = await onRestart();
      if (!result.ok) {
        notify(result.error ?? 'Yeni el başlatılamadı.', 'error');
        sfx.error();
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Yeni el başlatılamadı.', 'error');
      sfx.error();
    } finally {
      setQuickRestarting(false);
    }
  };

  const closeLog = () => setShowLog(false);

  return (
    <div className="game">
      <MagicBackground variant="game" />

      <header className="game-top">
        <div className="game-top__left">
          <Brand compact />
        </div>
        <div className="game-top__center">
          <button
            type="button"
            className="room-pill"
            onClick={handleCopyInvite}
            title="Davet bağlantısını kopyala"
            aria-label={`Oda kodu ${state.code}. Davet bağlantısını kopyala.`}
          >
            <Link2 size={14} />
            <span className="room-pill__label">Oda</span>
            <strong>{state.code}</strong>
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </button>
          <span className="round-pill">El {Math.max(1, state.round)}</span>
        </div>
        <div className="game-top__actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              sfx.click();
              setShowLog(true);
            }}
            aria-label="Hamle geçmişi"
            title="Hamle geçmişi"
          >
            <History size={18} />
          </button>
          <button type="button" className="icon-btn" onClick={onOpenRules} aria-label="Kurallar" title="Kurallar">
            <BookOpen size={18} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleMute}
            aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
            title={muted ? 'Sesi aç' : 'Sesi kapat'}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm game-top__leave"
            onClick={() => {
              sfx.click();
              setConfirmLeave(true);
            }}
          >
            <LogOut size={15} />
            <span>Çık</span>
          </button>
        </div>
      </header>

      <main className={`game-board ${activeReveal ? 'game-board--reveal-active' : ''}`}>
        {resultBarVisible && winner && (
          <div className="result-bar glass">
            <span className="result-bar__text">
              <Trophy size={16} /> <strong>{winner.name}</strong> bu eli kazandı.
            </span>
            <div className="result-bar__actions">
              {isHost && (
                <button
                  type="button"
                  className="btn btn--gold btn--sm"
                  onClick={handleQuickRestart}
                  disabled={quickRestarting}
                >
                  {quickRestarting ? <LoaderCircle size={14} className="spin" /> : <RotateCcw size={14} />}
                  Yeni El
                </button>
              )}
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  sfx.click();
                  setDismissedRound(null);
                }}
              >
                <Eye size={14} /> Sonucu Gör
              </button>
            </div>
          </div>
        )}

        {revealByMe && activeReveal && (
          <div className="reveal-banner" role="status" aria-live="polite">
            <span className="reveal-banner__icon">
              <Eye size={18} />
            </span>
            <div className="reveal-banner__body">
              <div className="reveal-banner__top">
                <strong>Rakiplerin tüm kartları görünür!</strong>
                <span>{Math.max(0, revealRemaining / 1000).toFixed(1).replace('.', ',')} sn</span>
              </div>
              <div className="reveal-banner__bar">
                <span
                  style={{
                    width: `${Math.max(0, Math.min(100, (revealRemaining / REVEAL_MS) * 100))}%`,
                  }}
                />
              </div>
            </div>
            <Sparkles size={18} className="reveal-banner__spark" />
          </div>
        )}

        <section className="opponents" aria-label="Rakipler">
          {opponents.map((player) => (
            <OpponentPanel
              key={player.id}
              player={player}
              isCurrent={state.phase === 'playing' && state.currentId === player.id}
              revealed={revealByMe && Boolean(player.hand)}
              revealSeconds={revealRemaining / 1000}
            />
          ))}
        </section>

        <section className="table-center" aria-label="Masa">
          <div className="table-status">
            <span className="status-chip status-chip--color">
              <i className={`color-orb color-orb--${state.activeColor}`} />
              Aktif renk: <strong>{COLOR_NAMES[state.activeColor]}</strong>
            </span>
            <span className="status-chip">
              <DirectionIcon size={14} />
              {state.direction === 1 ? 'Saat yönü' : 'Ters yön'}
            </span>
            <span className="status-chip status-chip--subtle">
              <Layers size={13} /> Deste: {state.deckCount}
            </span>
          </div>

          {revealByOther && activeReveal && (
            <div className="reveal-note">
              <EyeOff size={14} />
              <span>
                <strong>{activeReveal.byName}</strong> şu an rakip kartlarını görüyor ·{' '}
                {Math.max(0, revealRemaining / 1000).toFixed(1).replace('.', ',')} sn
              </span>
            </div>
          )}

          <div className="table-piles">
            <div className="pile pile--deck">
              <button
                type="button"
                className={`deck-btn ${isMyTurn ? 'is-active' : ''}`}
                onClick={handleDraw}
                disabled={!isMyTurn || submitting}
                aria-label="Desteden bir kart çek ve pas geç"
                title={isMyTurn ? 'Desteden 1 kart çek ve pas geç' : 'Sıra sende olunca kart çekebilirsin'}
              >
                <span className="deck-stack" aria-hidden="true">
                  <CardBack className="deck-stack__card deck-stack__card--3" style={{ '--cw': '78px' }} />
                  <CardBack className="deck-stack__card deck-stack__card--2" style={{ '--cw': '78px' }} />
                  <CardBack className="deck-stack__card deck-stack__card--1" style={{ '--cw': '78px' }} />
                </span>
                <span className="deck-badge">{state.deckCount}</span>
                {isMyTurn && (
                  <span className="deck-hint">
                    <Hand size={13} /> Çek &amp; pas geç
                  </span>
                )}
              </button>
              <span className="pile__label">Deste</span>
            </div>

            <div className="pile pile--discard">
              <div className="discard-wrap">
                <span className={`discard-aura discard-aura--${state.activeColor}`} aria-hidden="true" />
                {state.topCard ? (
                  <div className="discard-card" key={state.topCard.id}>
                    <UnoCard card={state.topCard} style={{ '--cw': '102px' }} />
                  </div>
                ) : (
                  <div className="discard-empty glass">
                    <HeartIcon size={22} />
                  </div>
                )}
              </div>
              <span className="pile__label">Masa · {state.topCard ? cardLabel(state.topCard) : 'Bekleniyor'}</span>
            </div>
          </div>

          {state.phase === 'playing' ? (
            <TurnTimer state={state} />
          ) : (
            <div className="table-finished">
              <Trophy size={16} /> El tamamlandı{winner ? ` · Kazanan: ${winner.name}` : ''}
            </div>
          )}

          {latestLog && (
            <p className="last-event" key={latestLog.id}>
              <Sparkles size={13} />
              <span>{latestLog.text}</span>
            </p>
          )}
        </section>

        <section className="player-area" data-seat-id={state.you} aria-label="Senin elin">
          <div className="player-bar glass">
            <div className="player-bar__me">
              {me && <AvatarBubble avatar={me.avatar} accent={me.accent} size={38} />}
              <div className="player-bar__meta">
                <div className="player-bar__name-row">
                  <strong>{me?.name ?? 'Sen'}</strong>
                  <span className="tag tag--rose">Sen</span>
                </div>
                <span className="player-bar__sub">
                  {state.phase === 'finished'
                    ? 'El bitti'
                    : isMyTurn
                      ? !hasPlayable
                        ? 'Oynanabilir kartın yok · desteden kart çek ve pas geç'
                        : holdingKey
                          ? 'Sıra sende · Anahtar Kartı sandığı açabilir!'
                          : 'Sıra sende · altın ışıklı bir karta dokun'
                      : current
                        ? `${current.name} oynuyor…`
                        : 'Bekleniyor…'}
                </span>
              </div>
            </div>

            <div className="player-bar__right">
              <span className="player-bar__score" title="Toplam puan">
                <Trophy size={14} /> <strong>{me?.score ?? 0}</strong> puan
              </span>
              <button
                type="button"
                className="btn btn--ghost btn--sm player-bar__draw"
                onClick={handleDraw}
                disabled={!isMyTurn || submitting}
                title="Desteden bir kart çek ve sırayı devret"
              >
                {submitting ? <LoaderCircle size={15} className="spin" /> : <Hand size={15} />}
                Kart Çek &amp; Pas
              </button>
            </div>
          </div>

          <PlayerHand
            cards={me?.hand ?? []}
            isMyTurn={isMyTurn}
            topCard={state.topCard}
            activeColor={state.activeColor}
            submitting={submitting}
            shakeCardId={shakeCardId}
            recolored={dobbyRecoloringMe}
            recolorColor={dobbyRecolorColor}
            onCardClick={handleCardClick}
          />
        </section>
      </main>

      <ChestWidget
        state={state}
        watching={revealByMe}
        revealRemainingMs={revealRemaining}
        holdingKey={holdingKey}
      />

      <aside className="game-log glass" aria-label="Hamle günlüğü">
        <div className="game-log__head">
          <History size={15} />
          <span>Büyü Günlüğü</span>
        </div>
        <LogList state={state} limit={7} />
      </aside>

      {selectedCard && (
        <PlayChoiceModal
          card={selectedCard}
          opponents={opponents}
          activeColor={state.activeColor}
          submitting={submitting}
          onSubmit={(opts) => {
            if (selectedCard) void submitPlay(selectedCard.id, opts);
          }}
          onCancel={() => {
            if (!submitting) setSelectedCard(null);
          }}
        />
      )}

      {showLog && <LogModal state={state} onClose={closeLog} />}

      <ConfirmDialog
        open={confirmLeave}
        title={isHost ? 'Odayı kapatmak istiyor musun?' : 'Odadan ayrılmak istiyor musun?'}
        text={
          isHost
            ? 'Oda sahibi olarak ayrılırsan masa kapanır ve arkadaşların da odadan çıkarılır.'
            : 'Ayrılırsan elindeki kartlar masadan kalkar; arkadaşların oyuna devam eder.'
        }
        confirmLabel={isHost ? 'Odayı Kapat ve Ayrıl' : 'Odadan Ayrıl'}
        tone="danger"
        onCancel={() => setConfirmLeave(false)}
        onConfirm={() => {
          setConfirmLeave(false);
          onLeave();
        }}
      />

      {state.godMode && state.phase === 'playing' && (
        <GodControls
          state={state}
          onGodDraw={onGodDraw}
          onGodSwap={onGodSwap}
          onGodFreeze={onGodFreeze}
          onGodSpeed={onGodSpeed}
        />
      )}

      {flights.map((flight) => (
        <TableFlight
          key={flight.key}
          event={flight.event}
          onDone={() => onFlightDone(flight.key)}
        />
      ))}

      {activeOverlay?.event.type === 'keyOpened' && (
        <KeyRevealOverlay
          key={activeOverlay.key}
          event={activeOverlay.event}
          forViewer={activeOverlay.event.byId === state.you}
          onDone={() => onOverlayDone(activeOverlay.key)}
        />
      )}
      {activeOverlay?.event.type === 'hogwartsSwap' && (
        <HogwartsSwapOverlay
          key={activeOverlay.key}
          event={activeOverlay.event}
          onDone={() => onOverlayDone(activeOverlay.key)}
        />
      )}
      {activeOverlay?.event.type === 'dobbySnap' && (
        <DobbySnapOverlay
          key={activeOverlay.key}
          event={activeOverlay.event}
          onDone={() => onOverlayDone(activeOverlay.key)}
        />
      )}
      {activeOverlay?.event.type === 'avadaKedavra' && (
        <AvadaKedavraOverlay
          key={activeOverlay.key}
          event={activeOverlay.event}
          onDone={() => onOverlayDone(activeOverlay.key)}
        />
      )}

      {winnerOverlayVisible && winner && (
        <WinOverlay
          state={state}
          onRestart={onRestart}
          onLeave={onLeave}
          onDismiss={() => {
            sfx.click();
            setDismissedRound(state.round);
          }}
        />
      )}
      {reconnecting && <span className="sr-only">Bağlantı yeniden kuruluyor</span>}
    </div>
  );
}
