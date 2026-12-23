import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Eye, LoaderCircle, LogOut, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { COLOR_HEX, COLOR_NAMES } from '../game/constants';
import type { AnimationEvent, PublicState } from '../game/types';
import { sfx } from '../sound';
import { AvatarBubble } from './Common';
import { ChestArt, DobbyArt, WandArt } from './Art';
import { CardBack } from './UnoCard';

type KeyEvent = Extract<AnimationEvent, { type: 'keyOpened' }>;
type SwapEvent = Extract<AnimationEvent, { type: 'hogwartsSwap' }>;
type DobbyEvent = Extract<AnimationEvent, { type: 'dobbySnap' }>;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function secondsLabel(ms: number): string {
  return String(Math.round(ms / 1000));
}

// ---------------------------------------------------------------------------
// Key card: the chest opens, the wand rises and swings, golden sparks burst.
// ---------------------------------------------------------------------------

const KEY_DURATION = 3900;

export function KeyRevealOverlay({
  event,
  forViewer,
  onDone,
}: {
  event: KeyEvent;
  forViewer: boolean;
  onDone: () => void;
}) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const timer = window.setTimeout(() => doneRef.current(), KEY_DURATION);
    return () => window.clearTimeout(timer);
  }, [event.id]);

  const sparks = useMemo(() => {
    const rand = mulberry32(991 + event.byName.length * 17);
    return Array.from({ length: 34 }, (_, i) => {
      const angle = rand() * Math.PI * 2;
      const radius = 140 + rand() * 360;
      const startX = 28 + rand() * 12;
      const startY = 58 + rand() * 12;
      return {
        id: i,
        left: startX,
        top: startY,
        dx: Math.cos(angle) * radius,
        dy: Math.sin(angle) * radius - 110,
        size: 6 + rand() * 12,
        delay: 0.25 + rand() * 1.4,
        duration: 1.5 + rand() * 1.1,
        color: ['#ffe9a8', '#ffb6d1', '#fff7e0', '#f7c65e'][i % 4],
        char: i % 3 === 0 ? '✦' : i % 3 === 1 ? '✧' : '•',
      };
    });
  }, [event.byName, event.id]);

  return createPortal(
    <div className={`fx-overlay fx-key ${event.firstOpen ? 'is-first' : ''}`} aria-hidden="true">
      <div className="fx-key__backdrop" />
      <div className="fx-key__rays" />
      <div className="fx-key__pulse" />
      <div className="fx-key__rings">
        <span />
        <span />
        <span />
      </div>
      <div className="fx-key__chest">
        <ChestArt open />
      </div>
      <div className="fx-key__wand">
        <WandArt />
      </div>
      <div className="fx-key__sparks">
        {sparks.map((spark) => (
          <span
            key={spark.id}
            style={
              {
                left: `${spark.left}%`,
                top: `${spark.top}%`,
                color: spark.color,
                fontSize: `${spark.size}px`,
                animationDelay: `${spark.delay}s`,
                animationDuration: `${spark.duration}s`,
                '--dx': `${spark.dx}px`,
                '--dy': `${spark.dy}px`,
              } as CSSProperties
            }
          >
            {spark.char}
          </span>
        ))}
      </div>
      <div className="fx-key__title">
        <span className="fx-key__kicker">
          <span className="fx-key__kicker-icon">🔑</span>
          {event.firstOpen ? `${event.byName} sandığı açtı` : `${event.byName} asayı yeniden uyandırdı`}
        </span>
        <h2>{event.firstOpen ? 'Sandıktan asa yükseldi!' : 'Asa yeniden büyülüyor!'}</h2>
        <p>
          {forViewer ? (
            <>
              Rakiplerin tüm kartları <strong>{secondsLabel(event.revealMs)} saniye</strong> boyunca görünür.
            </>
          ) : (
            <>
              {event.byName}, <strong>{secondsLabel(event.revealMs)} saniye</strong> boyunca rakip kartlarını görecek.
            </>
          )}
        </p>
      </div>
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------------------
// Hogwarts card: magic circle + cards flying through the air between seats.
// ---------------------------------------------------------------------------

const SWAP_DURATION = 3700;

interface FlyingCard {
  id: number;
  wave: 'out' | 'in';
  width: number;
  height: number;
  delay: number;
  duration: number;
  spin: number;
  keys: Keyframe[];
}

type Point = { x: number; y: number };

function seatCenter(playerId: string, fallback: Point): Point {
  try {
    const el = document.querySelector<HTMLElement>(`[data-seat-id="${CSS.escape(playerId)}"]`);
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      }
    }
  } catch {
    /* fall back to defaults */
  }
  return fallback;
}

function buildFlights(event: SwapEvent): FlyingCard[] {
  if (typeof window === 'undefined') return [];
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const actor = seatCenter(event.actorId, { x: vw / 2, y: vh * 0.82 });
  const target = seatCenter(event.targetId, { x: vw / 2, y: vh * 0.2 });
  const width = vw < 640 ? 46 : 60;
  const height = width * 1.5;
  const rand = mulberry32(4242 + event.actorOldCount * 13 + event.targetOldCount * 7);
  const flights: FlyingCard[] = [];
  let id = 0;

  const addWave = (from: Point, to: Point, count: number, wave: 'out' | 'in', baseDelay: number) => {
    const shown = Math.min(6, Math.max(0, count));
    for (let i = 0; i < shown; i += 1) {
      const spread = shown === 1 ? 0 : i / (shown - 1) - 0.5;
      const startSpread = spread * width * 2.6 + (rand() - 0.5) * 18;
      const endSpread = spread * width * 2.4 + (rand() - 0.5) * 18;
      const start: Point = {
        x: from.x + startSpread * 0.6,
        y: from.y + (rand() - 0.5) * 44,
      };
      const end: Point = {
        x: to.x + endSpread * 0.65,
        y: to.y + (rand() - 0.5) * 34,
      };
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const length = Math.max(1, Math.hypot(dx, dy));
      const perp = { x: -dy / length, y: dx / length };
      const arc = (wave === 'out' ? 1 : -1) * (130 + rand() * 150) * (i % 2 === 0 ? 1 : 0.72);
      const control: Point = {
        x: (start.x + end.x) / 2 + perp.x * arc + (rand() - 0.5) * 80,
        y: (start.y + end.y) / 2 + perp.y * arc - 70 - rand() * 50,
      };
      const quad = (t: number): Point => ({
        x: (1 - t) * (1 - t) * start.x + 2 * (1 - t) * t * control.x + t * t * end.x,
        y: (1 - t) * (1 - t) * start.y + 2 * (1 - t) * t * control.y + t * t * end.y,
      });
      const rotation = (rand() - 0.5) * 50;
      const direction = wave === 'out' ? 1 : -1;
      const spin = direction * (240 + rand() * 260);
      const offset = [0, 0.22, 0.5, 0.78, 1];
      const keys: Keyframe[] = offset.map((t, index) => {
        const p = quad(t);
        const scale = index === 0 ? 0.32 : index === 1 ? 1.04 : index === 2 ? 1.12 : index === 3 ? 0.92 : 0.36;
        const rotate = rotation + spin * t;
        return {
          offset: t,
          opacity: index === 0 || index === 4 ? 0 : 1,
          transform: `translate3d(${p.x - width / 2}px, ${p.y - height / 2}px, 0) rotate(${rotate}deg) scale(${scale})`,
        };
      });
      flights.push({
        id: id++,
        wave,
        width,
        height,
        delay: (baseDelay + i * 92 + rand() * 60) * 1000,
        duration: (1180 + rand() * 320) * 1000,
        spin,
        keys,
      });
    }
  };

  addWave(actor, target, event.actorOldCount, 'out', 0.24);
  addWave(target, actor, event.targetOldCount, 'in', 0.46);
  return flights;
}

export function HogwartsSwapOverlay({ event, onDone }: { event: SwapEvent; onDone: () => void }) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const flights = useMemo(() => buildFlights(event), [event]);
  const [renderFlights] = useState<FlyingCard[]>(flights);

  useEffect(() => {
    const timer = window.setTimeout(() => doneRef.current(), SWAP_DURATION);
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('.fx-flight'));
    const animations: Animation[] = [];
    nodes.forEach((node, index) => {
      const flight = renderFlights[index];
      if (!flight || typeof node.animate !== 'function') return;
      try {
        const animation = node.animate(flight.keys, {
          duration: flight.duration,
          delay: flight.delay,
          easing: 'cubic-bezier(.3,.05,.35,1)',
          fill: 'both',
        });
        animations.push(animation);
      } catch {
        /* ignore animation failures */
      }
    });
    return () => {
      window.clearTimeout(timer);
      animations.forEach((animation) => {
        try {
          animation.cancel();
        } catch {
          /* ignore */
        }
      });
    };
  }, [event.id, renderFlights]);

  const glyphs = ['✦', '✧', '⟡', '✦', '✧', '⟡', '✦', '✧', '⟡', '✦', '✧', '⟡'];

  return createPortal(
    <div className="fx-overlay fx-swap" aria-hidden="true">
      <div className="fx-swap__backdrop" />
      <div className="fx-swap__halo" />
      <div className="fx-swap__circle">
        <span className="fx-swap__ring fx-swap__ring--one" />
        <span className="fx-swap__ring fx-swap__ring--two" />
        <span className="fx-swap__ring fx-swap__ring--three" />
        <span className="fx-swap__glyphs">
          {glyphs.map((glyph, index) => (
            <i key={index} style={{ transform: `rotate(${index * 30}deg) translateY(-25vmin)` }}>
              {glyph}
            </i>
          ))}
        </span>
      </div>
      <div className="fx-swap__beam fx-swap__beam--one" />
      <div className="fx-swap__beam fx-swap__beam--two" />
      <div className="fx-swap__title">
        <span className="fx-swap__kicker">
          <Sparkles size={14} /> Hogwarts Değişimi
        </span>
        <h2>
          <span>{event.actorName}</span>
          <span className="fx-swap__arrows">⇄</span>
          <span>{event.targetName}</span>
        </h2>
        <p>Tüm kartlar havada uçarak yer değiştiriyor…</p>
      </div>
      <div className="fx-swap__flights">
        {renderFlights.map((flight) => (
          <div
            key={flight.id}
            className={`fx-flight fx-flight--${flight.wave}`}
            style={{ '--cw': `${flight.width}px` } as CSSProperties}
          >
            <CardBack />
            <span className="fx-flight__aura" />
          </div>
        ))}
      </div>
      <div className="fx-swap__flash" />
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------------------
// Dobby card: finger snap, apparition and a spell that recolors the target's cards
// ---------------------------------------------------------------------------

const DOBBY_DURATION = 3800;

interface DobbyFlight {
  id: number;
  width: number;
  height: number;
  delay: number;
  duration: number;
  keys: Keyframe[];
}

function buildDobbyFlights(event: DobbyEvent): DobbyFlight[] {
  if (typeof window === 'undefined') return [];
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const target = seatCenter(event.targetId, { x: vw / 2, y: vh * 0.2 });
  const origin: Point = { x: vw / 2, y: vh * 0.52 };
  const width = vw < 640 ? 30 : 38;
  const height = width * 1.45;
  const rand = mulberry32(921 + event.color.length * 13 + event.coloredCardCount * 7);
  const count = Math.min(8, Math.max(3, event.coloredCardCount || 0));
  const flights: DobbyFlight[] = [];

  for (let i = 0; i < count; i += 1) {
    const spread = count === 1 ? 0 : i / (count - 1) - 0.5;
    const start: Point = {
      x: origin.x + spread * width * 2.2 + (rand() - 0.5) * 28,
      y: origin.y + (rand() - 0.5) * 46,
    };
    const end: Point = {
      x: target.x + spread * width * 3.4 + (rand() - 0.5) * 18,
      y: target.y + (rand() - 0.5) * 42,
    };
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.max(1, Math.hypot(dx, dy));
    const perp = { x: -dy / length, y: dx / length };
    const arc = (95 + rand() * 120) * (i % 2 === 0 ? 1 : -1);
    const control: Point = {
      x: (start.x + end.x) / 2 + perp.x * arc,
      y: (start.y + end.y) / 2 + perp.y * arc - 35 - rand() * 35,
    };
    const quad = (t: number): Point => ({
      x: (1 - t) * (1 - t) * start.x + 2 * (1 - t) * t * control.x + t * t * end.x,
      y: (1 - t) * (1 - t) * start.y + 2 * (1 - t) * t * control.y + t * t * end.y,
    });
    const rotation = (rand() - 0.5) * 40;
    const spin = (rand() > 0.5 ? 1 : -1) * (200 + rand() * 200);
    const offset = [0, 0.24, 0.5, 0.78, 1];
    const keys: Keyframe[] = offset.map((t, index) => {
      const p = quad(t);
      const scale = index === 0 ? 0.25 : index === 1 ? 1.05 : index === 2 ? 1.1 : index === 3 ? 0.92 : 0.42;
      return {
        offset: t,
        opacity: index === 0 || index === 4 ? 0 : 1,
        transform: `translate3d(${p.x - width / 2}px, ${p.y - height / 2}px, 0) rotate(${rotation + spin * t}deg) scale(${scale})`,
      };
    });
    flights.push({
      id: i,
      width,
      height,
      delay: 1480 + i * 70 + rand() * 90,
      duration: 880 + rand() * 300,
      keys,
    });
  }
  return flights;
}

export function DobbySnapOverlay({ event, onDone }: { event: DobbyEvent; onDone: () => void }) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const flights = useMemo(() => buildDobbyFlights(event), [event]);
  const [renderFlights] = useState<DobbyFlight[]>(flights);
  const color = COLOR_HEX[event.color];

  useEffect(() => {
    const timer = window.setTimeout(() => doneRef.current(), DOBBY_DURATION);
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('.fx-dobby__flight'));
    const animations: Animation[] = [];
    nodes.forEach((node, index) => {
      const flight = renderFlights[index];
      if (!flight || typeof node.animate !== 'function') return;
      try {
        const animation = node.animate(flight.keys, {
          duration: flight.duration,
          delay: flight.delay,
          easing: 'cubic-bezier(.25,.05,.3,1)',
          fill: 'both',
        });
        animations.push(animation);
      } catch {
        /* ignore animation failures */
      }
    });
    return () => {
      window.clearTimeout(timer);
      animations.forEach((animation) => {
        try {
          animation.cancel();
        } catch {
          /* ignore */
        }
      });
    };
  }, [event.id, renderFlights]);

  const sparks = useMemo(() => {
    const rand = mulberry32(733 + event.coloredCardCount * 19 + event.color.length * 5);
    const palette = ['#ffe7aa', '#9ff0d0', color, '#fff7e0', '#ffb6d1'];
    return Array.from({ length: 38 }, (_, i) => {
      const angle = rand() * Math.PI * 2;
      const radius = 130 + rand() * 340;
      const sock = i % 11 === 0;
      return {
        id: i,
        left: 44 + rand() * 15,
        top: 42 + rand() * 22,
        dx: Math.cos(angle) * radius,
        dy: Math.sin(angle) * radius - 70,
        size: sock ? 18 + rand() * 8 : 6 + rand() * 12,
        delay: 0.22 + rand() * 1.35,
        duration: 1.35 + rand() * 0.95,
        color: palette[i % palette.length],
        char: sock ? '🧦' : i % 3 === 0 ? '✦' : i % 3 === 1 ? '✧' : '•',
      };
    });
  }, [event.color, event.coloredCardCount]);

  const hasCards = event.coloredCardCount > 0;

  return createPortal(
    <div
      className="fx-overlay fx-dobby"
      style={{ '--dobby-color': color, '--dobby-color-soft': `${color}66` } as CSSProperties}
      aria-hidden="true"
    >
      <div className="fx-dobby__backdrop" />
      <div className="fx-dobby__rings">
        <span />
        <span />
        <span />
      </div>
      <div className="fx-dobby__smoke">
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="fx-dobby__figure">
        <div className="fx-dobby__halo" />
        <div className="fx-dobby__art">
          <DobbyArt />
        </div>
        <div className="fx-dobby__snap-ring" />
        <div className="fx-dobby__snap-word">ŞAK!</div>
      </div>
      <div className="fx-dobby__flash" />
      <div className="fx-dobby__sparks">
        {sparks.map((spark) => (
          <span
            key={spark.id}
            style={
              {
                left: `${spark.left}%`,
                top: `${spark.top}%`,
                color: spark.color,
                fontSize: `${spark.size}px`,
                animationDelay: `${spark.delay}s`,
                animationDuration: `${spark.duration}s`,
                '--dx': `${spark.dx}px`,
                '--dy': `${spark.dy}px`,
              } as CSSProperties
            }
          >
            {spark.char}
          </span>
        ))}
      </div>
      <div className="fx-dobby__title">
        <span className="fx-dobby__kicker">🧦 Dobby'nin büyüsü</span>
        <h2>{event.actorName} parmak şıklattı!</h2>
        <p>
          {hasCards ? (
            <>
              <strong>{event.targetName}</strong> oyuncusunun <strong>{event.coloredCardCount} renkli kartı</strong> artık{' '}
              <b className="fx-dobby__color">{COLOR_NAMES[event.color]}</b> renk.
            </>
          ) : (
            <>
              <strong>{event.targetName}</strong> oyuncusunun elinde renkli kart yoktu.
            </>
          )}
        </p>
      </div>
      <div className="fx-dobby__flights">
        {renderFlights.map((flight) => (
          <div
            key={flight.id}
            className="fx-dobby__flight"
            style={{ width: `${flight.width}px`, height: `${flight.height}px` }}
          >
            <span className="fx-dobby__flight-spark">✦</span>
          </div>
        ))}
      </div>
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------------------
// Win overlay with confetti and scoreboard
// ---------------------------------------------------------------------------

export function WinOverlay({
  state,
  onRestart,
  onLeave,
  onDismiss,
}: {
  state: PublicState;
  onRestart: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
  onDismiss: () => void;
}) {
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isHost = state.you === state.hostId;
  const winner = state.players.find((player) => player.id === state.winnerId) ?? null;
  const isWinner = winner?.id === state.you;

  const confetti = useMemo(() => {
    const rand = mulberry32(881 + state.round * 31);
    const colors = ['#ffd77a', '#ff9ec2', '#b89bff', '#8ee6c0', '#fff2cf', '#f6c667'];
    return Array.from({ length: 54 }, (_, i) => ({
      id: i,
      left: rand() * 100,
      delay: rand() * 2.4,
      duration: 3.1 + rand() * 2.7,
      drift: (rand() - 0.5) * 260,
      size: 6 + rand() * 8,
      color: colors[i % colors.length],
      round: i % 3 === 0,
      spin: 360 + rand() * 720,
    }));
  }, [state.round, winner?.id]);

  const handleRestart = async () => {
    if (starting) return;
    setError(null);
    setStarting(true);
    sfx.click();
    try {
      const result = await onRestart();
      if (!result.ok) {
        setError(result.error ?? 'Yeni el başlatılamadı.');
        sfx.error();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yeni el başlatılamadı.');
      sfx.error();
    } finally {
      setStarting(false);
    }
  };

  const sortedPlayers = [...state.players].sort((a, b) => b.score - a.score);

  return createPortal(
    <div className="win-backdrop" role="dialog" aria-modal="true" aria-labelledby="win-title">
      <div className="win-confetti" aria-hidden="true">
        {confetti.map((piece) => (
          <span
            key={piece.id}
            style={
              {
                left: `${piece.left}%`,
                width: `${piece.size}px`,
                height: `${piece.round ? piece.size : piece.size * 1.9}px`,
                background: piece.color,
                borderRadius: piece.round ? '50%' : '2px',
                animationDelay: `${piece.delay}s`,
                animationDuration: `${piece.duration}s`,
                '--drift': `${piece.drift}px`,
                '--spin': `${piece.spin}deg`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div className="win-card glass glass--ornate">
        <div className="win-card__glow" aria-hidden="true" />
        <span className="win-card__trophy" aria-hidden="true">
          {winner ? <AvatarBubble avatar={winner.avatar} accent={winner.accent} size={86} /> : <Trophy size={48} />}
          <span className="win-card__crown">
            <Trophy size={20} />
          </span>
        </span>
        <span className="eyebrow">
          <Sparkles size={13} /> El tamamlandı · {state.round}. el
        </span>
        <h2 className="win-card__title" id="win-title">
          <span className="gold-text">{winner ? winner.name : 'Kazanan'}</span> kazandı!
        </h2>
        <p className="win-card__lead">
          {isWinner
            ? 'Tebrikler büyücü! Bu elin bütün ihtişamı senin oldu. ✨'
            : winner
              ? `Bu el ${winner.name}'ın oldu. Rövanş için masaya dönmeye hazır mısın?`
              : 'El tamamlandı.'}
        </p>

        <ul className="scoreboard">
          {sortedPlayers.map((player, index) => {
            const won = player.id === winner?.id;
            return (
              <li key={player.id} className={`scoreboard__row ${won ? 'is-winner' : ''}`}>
                <span className="scoreboard__rank">{index + 1}</span>
                <AvatarBubble avatar={player.avatar} accent={player.accent} size={34} ring={false} />
                <div className="scoreboard__name">
                  <strong>{player.name}</strong>
                  <span>
                    {won ? 'Bu elin galibi' : `${player.score} galibiyet`}
                    {player.id === state.you ? ' · sen' : ''}
                  </span>
                </div>
                <span className="scoreboard__score">
                  <b>{player.score}</b>
                  <small>puan</small>
                </span>
              </li>
            );
          })}
        </ul>

        {error && (
          <div className="field__error" role="alert" style={{ marginTop: 12 }}>
            {error}
          </div>
        )}

        <div className="win-card__actions">
          {isHost ? (
            <button type="button" className="btn btn--gold btn--lg" onClick={handleRestart} disabled={starting}>
              {starting ? <LoaderCircle size={18} className="spin" /> : <RotateCcw size={18} />}
              {starting ? 'Yeni el hazırlanıyor…' : 'Yeni El Başlat'}
            </button>
          ) : (
            <div className="win-card__waiting">
              <span className="spinner" />
              <span>Oda sahibi yeni eli başlatabilir. Puanlar korunuyor.</span>
            </div>
          )}
          <div className="win-card__secondary">
            <button type="button" className="btn btn--ghost" onClick={onDismiss}>
              <Eye size={16} /> Masayı Gör
            </button>
            <button type="button" className="btn btn--ghost" onClick={onLeave}>
              <LogOut size={16} /> Odadan Ayrıl
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function ReconnectOverlay({ message }: { message?: string }) {
  return createPortal(
    <div className="reconnect-overlay" role="status" aria-live="assertive">
      <div className="reconnect-card glass">
        <span className="spinner" />
        <strong>Bağlantı yeniden kuruluyor…</strong>
        <span>{message ?? 'Büyü akışı geri geliyor, birkaç saniye bekle.'}</span>
      </div>
    </div>,
    document.body,
  );
}
