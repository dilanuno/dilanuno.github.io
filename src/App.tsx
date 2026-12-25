import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { COLOR_NAMES, REVEAL_MS, TURN_MS } from './game/constants';
import type { AnimationEvent, PlayOptions, PlayerProfile, PublicState } from './game/types';
import type { RoomSession, SessionCallbacks, SessionStatus } from './net/session';
import { createHostRoom, joinRoom } from './net/session';
import { clearGuestSession, loadGuestSession, saveGuestSession } from './storage';
import { clearInviteQuery, readInviteCode } from './utils';
import { isMuted, sfx, toggleMuted } from './sound';
import { HomeScreen, saveStoredProfile } from './components/HomeScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { GameScreen } from './components/GameScreen';
import type { QueuedFlight, QueuedOverlay } from './components/GameScreen';
import { LoadingOverlay, RulesModal, ToastStack } from './components/Common';
import type { ToastItem } from './components/Common';
import { ReconnectOverlay } from './components/Overlays';
import { MagicBackground } from './components/Art';

export default function App() {
  const [room, setRoom] = useState<PublicState | null>(null);
  const [overlays, setOverlays] = useState<QueuedOverlay[]>([]);
  const [flights, setFlights] = useState<QueuedFlight[]>([]);
  const [status, setStatus] = useState<SessionStatus>('connected');
  const [statusMessage, setStatusMessage] = useState<string | undefined>(undefined);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [muted, setMuted] = useState(isMuted());
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);
  const [resuming, setResuming] = useState(false);
  const [initialCode, setInitialCode] = useState(readInviteCode);

  const sessionRef = useRef<RoomSession | null>(null);
  const toastSeq = useRef(0);
  const overlaySeq = useRef(0);
  const flightSeq = useRef(0);

  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    toastSeq.current += 1;
    const id = toastSeq.current;
    setToasts((previous) => [...previous.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((previous) => previous.filter((toast) => toast.id !== id));
    }, 4800);
  }, []);

  const handleAnimation = useCallback(
    (event: AnimationEvent) => {
      const addFlight = (flightEvent: QueuedFlight['event']) => {
        flightSeq.current += 1;
        const key = flightSeq.current;
        setFlights((previous) => [...previous, { key, event: flightEvent }]);
      };

      if (event.type === 'cardPlayed') {
        sfx.card(event.card.type);
        addFlight(event);
      } else if (event.type === 'cardDrawn') {
        if (event.count > 0) addFlight(event);
      } else if (event.type === 'keyOpened') {
        sfx.key();
        overlaySeq.current += 1;
        const key = overlaySeq.current;
        setOverlays((previous) => [...previous, { key, event }]);
        notify(
          event.firstOpen
            ? `🔑 ${event.byName} sandığı açtı! Rakiplerin tüm kartları ${Math.round(event.revealMs / 1000)} saniye boyunca görünür.`
            : `🔑 ${event.byName} asayı yeniden uyandırdı! ${Math.round(event.revealMs / 1000)} saniye rakip kartları görünür.`,
          'magic',
        );
      } else if (event.type === 'hogwartsSwap') {
        sfx.swap();
        overlaySeq.current += 1;
        const key = overlaySeq.current;
        setOverlays((previous) => [...previous, { key, event }]);
        notify(`🏰 ${event.actorName} ⇄ ${event.targetName}: tüm eller havada uçarak yer değiştirdi!`, 'magic');
      } else if (event.type === 'dobbySnap') {
        sfx.dobby();
        overlaySeq.current += 1;
        const key = overlaySeq.current;
        setOverlays((previous) => [...previous, { key, event }]);
        notify(
          event.coloredCardCount > 0
            ? `🧦 ${event.actorName} parmak şıklattı! Elindeki ${event.coloredCardCount} renkli kart ${COLOR_NAMES[event.color]} renge dönüştü.`
            : `🧦 ${event.actorName} parmak şıklattı; elinde renkli kart yoktu.`,
          'magic',
        );
      } else if (event.type === 'avadaKedavra') {
        sfx.avada();
        overlaySeq.current += 1;
        const key = overlaySeq.current;
        setOverlays((previous) => [...previous, { key, event }]);
        notify(
          event.destroyedCards > 0
            ? `☠️ ${event.actorName} Voldemort kartını oynadı! Avada Kedavra ile rakiplerin ${event.destroyedCards} kartı toz olup uçtu ve oyunu anında kazandı!`
            : `☠️ ${event.actorName} Voldemort kartını oynadı! Avada Kedavra ile oyunu anında kazandı!`,
          'magic',
        );
      } else if (event.type === 'win') {
        // The victory fanfare is played by the result overlay when it mounts,
        // so it starts after any full-screen spell animation has finished.
      } else if (event.type === 'timeout') {
        sfx.timeout();
        notify(
          event.cardLabel
            ? `⏱ Süre doldu: ${event.playerName} otomatik olarak ${event.cardLabel} oynadı.`
            : `⏱ Süre doldu: ${event.playerName} için otomatik hamle yapıldı.`,
          'info',
        );
      } else if (event.type === 'autoDraw') {
        sfx.draw();
        if (event.count > 0) addFlight(event);
        notify(
          `${event.playerName} oynayabileceği kart bulamadı; ${
            event.count > 0 ? 'desteden 1 kart çekti' : 'deste bitti'
          } ve sıra diğer oyuncuya geçti.`,
          'info',
        );
      }
    },
    [notify],
  );

  const callbacks = useMemo<SessionCallbacks>(
    () => ({
      onState: (next) => {
        setRoom(next);
        setStatus('connected');
        setStatusMessage(undefined);
      },
      onAnimation: (event) => handleAnimation(event),
      onStatus: (nextStatus, message) => {
        setStatus(nextStatus);
        setStatusMessage(message);
      },
      onClosed: (reason) => {
        if (!sessionRef.current) return;
        sessionRef.current = null;
        clearGuestSession();
        setRoom(null);
        setOverlays([]);
        setFlights([]);
        setStatus('connected');
        setStatusMessage(undefined);
        notify(reason, 'error');
      },
      onError: (message) => notify(message, 'error'),
    }),
    [handleAnimation, notify],
  );

  // Resume a guest seat after an accidental refresh, as long as the invite link
  // does not point to a different room.
  useEffect(() => {
    const stored = loadGuestSession();
    if (!stored) return undefined;
    const invite = readInviteCode();
    if (invite && invite !== stored.code) {
      clearGuestSession();
      return undefined;
    }

    let cancelled = false;
    setResuming(true);
    joinRoom(
      stored.code,
      { name: 'Misafir', avatar: 'hufflepuff', accent: '#ffd166' },
      callbacks,
      { token: stored.token },
    )
      .then((session) => {
        if (cancelled) {
          session.dispose();
          return;
        }
        sessionRef.current = session;
        if (session.token !== stored.token || session.playerId !== stored.playerId) {
          saveGuestSession({
            role: 'guest',
            code: session.code,
            token: session.token,
            playerId: session.playerId,
          });
        }
        clearInviteQuery();
      })
      .catch(() => {
        if (cancelled) return;
        clearGuestSession();
        notify('Önceki oda oturumu bulunamadı. Davet linkin varsa yeniden katılabilirsin.', 'info');
      })
      .finally(() => {
        if (!cancelled) setResuming(false);
      });

    return () => {
      cancelled = true;
    };
  }, [callbacks, notify]);

  useEffect(
    () => () => {
      sessionRef.current?.dispose();
    },
    [],
  );

  // The room lives in the host's tab, so warn before an accidental refresh/close.
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (sessionRef.current?.role === 'host') {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const handleCreate = async (profile: PlayerProfile) => {
    setBusy('create');
    setOverlays([]);
    setFlights([]);
    try {
      const session = await createHostRoom(profile, callbacks, { turnMs: TURN_MS, revealMs: REVEAL_MS });
      sessionRef.current = session;
      saveStoredProfile(profile);
      clearGuestSession();
      clearInviteQuery();
    } finally {
      setBusy(null);
    }
  };

  const handleJoin = async (code: string, profile: PlayerProfile) => {
    setBusy('join');
    setOverlays([]);
    setFlights([]);
    try {
      const session = await joinRoom(code, profile, callbacks);
      sessionRef.current = session;
      saveStoredProfile(profile);
      saveGuestSession({
        role: 'guest',
        code: session.code,
        token: session.token,
        playerId: session.playerId,
      });
      clearInviteQuery();
    } finally {
      setBusy(null);
    }
  };

  const handleStart = async () => {
    const session = sessionRef.current;
    if (!session) return { ok: false, error: 'Oda bulunamadı.' };
    return session.startGame();
  };

  const handlePlay = async (cardId: string, opts?: PlayOptions) => {
    const session = sessionRef.current;
    if (!session) return { ok: false, error: 'Oda bulunamadı.' };
    return session.playCard(cardId, opts);
  };

  const handleDraw = async () => {
    const session = sessionRef.current;
    if (!session) return { ok: false, error: 'Oda bulunamadı.' };
    return session.drawCard();
  };

  const handleRestart = async () => {
    const session = sessionRef.current;
    if (!session) return { ok: false, error: 'Oda bulunamadı.' };
    return session.startGame();
  };

  const handleGodDraw = async (cardId: string) => {
    const session = sessionRef.current;
    if (!session) return { ok: false, error: 'Oda bulunamadı.' };
    return session.godDraw(cardId);
  };

  const handleGodSwap = async (handCardId: string, deckCardId: string) => {
    const session = sessionRef.current;
    if (!session) return { ok: false, error: 'Oda bulunamadı.' };
    return session.godSwap(handCardId, deckCardId);
  };

  const handleGodFreeze = async (freeze: boolean) => {
    const session = sessionRef.current;
    if (!session) return { ok: false, error: 'Oda bulunamadı.' };
    return session.godFreeze(freeze);
  };

  const handleGodSpeed = async (speed: 1 | 2 | 3) => {
    const session = sessionRef.current;
    if (!session) return { ok: false, error: 'Oda bulunamadı.' };
    return session.godSpeed(speed);
  };

  const handleLeave = () => {
    const session = sessionRef.current;
    sessionRef.current = null;
    clearGuestSession();
    setRoom(null);
    setOverlays([]);
    setFlights([]);
    setRulesOpen(false);
    setStatus('connected');
    setStatusMessage(undefined);
    setBusy(null);
    if (session) void session.leave();
  };

  const handleOverlayDone = useCallback((key: number) => {
    setOverlays((previous) => previous.filter((overlay) => overlay.key !== key));
  }, []);

  const handleFlightDone = useCallback((key: number) => {
    setFlights((previous) => previous.filter((flight) => flight.key !== key));
  }, []);

  const handleToggleMute = () => {
    setMuted(toggleMuted());
  };

  const handleOpenRules = () => {
    sfx.click();
    setRulesOpen(true);
  };

  let content;
  if (resuming && !room) {
    content = (
      <>
        <MagicBackground variant="landing" />
        <LoadingOverlay title="Büyülü odana dönülüyor…" sub="Önceki oturumun kontrol ediliyor." />
      </>
    );
  } else if (!room) {
    content = (
      <HomeScreen
        initialCode={initialCode}
        busy={busy}
        muted={muted}
        onToggleMute={handleToggleMute}
        onCreate={handleCreate}
        onJoin={handleJoin}
        onOpenRules={handleOpenRules}
      />
    );
  } else if (room.phase === 'lobby') {
    content = (
      <LobbyScreen
        state={room}
        muted={muted}
        onToggleMute={handleToggleMute}
        onOpenRules={handleOpenRules}
        onStart={handleStart}
        onLeave={handleLeave}
        notify={notify}
      />
    );
  } else {
    content = (
      <GameScreen
        state={room}
        overlays={overlays}
        flights={flights}
        onOverlayDone={handleOverlayDone}
        onFlightDone={handleFlightDone}
        muted={muted}
        onToggleMute={handleToggleMute}
        onOpenRules={handleOpenRules}
        onLeave={handleLeave}
        onPlay={handlePlay}
        onDraw={handleDraw}
        onRestart={handleRestart}
        onGodDraw={handleGodDraw}
        onGodSwap={handleGodSwap}
        onGodFreeze={handleGodFreeze}
        onGodSpeed={handleGodSpeed}
        notify={notify}
        reconnecting={status === 'reconnecting'}
      />
    );
  }

  return (
    <div className={`app ${room && room.phase !== 'lobby' ? 'app--game' : ''}`}>
      {content}
      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <ToastStack toasts={toasts} />
      {status === 'reconnecting' && room && <ReconnectOverlay message={statusMessage} />}
    </div>
  );
}
