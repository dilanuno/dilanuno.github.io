import { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Crown,
  Heart,
  Info,
  KeyRound,
  Landmark,
  Link2,
  LoaderCircle,
  LogOut,
  Play,
  Share2,
  Skull,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import type { ActionResult, Card, PublicState } from '../game/types';
import { MAX_PLAYERS, MIN_PLAYERS } from '../game/constants';
import { sfx } from '../sound';
import { buildInviteUrl, copyText } from '../utils';
import { AvatarBubble, ConfirmDialog } from './Common';
import { Brand, HeartIcon, MagicBackground } from './Art';
import { CardBack, UnoCard } from './UnoCard';

const SAMPLE_KEY: Card = { id: 'lobby-key', type: 'key', color: null };
const SAMPLE_HOGWARTS: Card = { id: 'lobby-hogwarts', type: 'hogwarts', color: null };
const SAMPLE_DOBBY: Card = { id: 'lobby-dobby', type: 'dobby', color: null };

export interface LobbyScreenProps {
  state: PublicState;
  muted: boolean;
  onToggleMute: () => void;
  onOpenRules: () => void;
  onStart: () => Promise<ActionResult>;
  onLeave: () => void;
  notify: (message: string, tone?: 'info' | 'success' | 'error' | 'magic') => void;
}

export function LobbyScreen({
  state,
  muted,
  onToggleMute,
  onOpenRules,
  onStart,
  onLeave,
  notify,
}: LobbyScreenProps) {
  const isHost = state.you === state.hostId;
  const me = state.players.find((player) => player.id === state.you);
  const [copied, setCopied] = useState<'link' | 'code' | null>(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const inviteUrl = buildInviteUrl(state.code);
  const enoughPlayers = state.players.length >= MIN_PLAYERS;
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(null), 2200);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopyLink = async () => {
    sfx.click();
    const ok = await copyText(inviteUrl);
    if (ok) {
      setCopied('link');
      sfx.join();
      notify('Davet bağlantısı kopyalandı. Arkadaşına gönder!', 'success');
    } else {
      notify('Bağlantı kopyalanamadı. Adres çubuğundaki linki elle paylaşabilirsin.', 'error');
    }
  };

  const handleCopyCode = async () => {
    sfx.click();
    const ok = await copyText(state.code);
    if (ok) {
      setCopied('code');
      sfx.join();
      notify(`Oda kodu kopyalandı: ${state.code}`, 'success');
    } else {
      notify('Kod kopyalanamadı. Kodu elle paylaşabilirsin.', 'error');
    }
  };

  const handleShare = async () => {
    sfx.click();
    if (canShare) {
      try {
        await navigator.share({
          title: "Dilan'ın Büyülü UNO'su",
          text: `Büyülü UNO masama katıl! Oda kodu: ${state.code}`,
          url: inviteUrl,
        });
        return;
      } catch (error) {
        if ((error as { name?: string })?.name === 'AbortError') return;
      }
    }
    await handleCopyLink();
  };

  const handleStart = async () => {
    if (starting || !isHost || !enoughPlayers) return;
    sfx.click();
    setStartError(null);
    setStarting(true);
    try {
      const result = await onStart();
      if (!result.ok) {
        setStartError(result.error ?? 'Oyun başlatılamadı.');
        sfx.error();
      }
    } catch (error) {
      setStartError(error instanceof Error ? error.message : 'Oyun başlatılamadı.');
      sfx.error();
    } finally {
      setStarting(false);
    }
  };

  const requestLeave = () => {
    sfx.click();
    if (isHost && state.players.length > 1) setConfirmLeave(true);
    else onLeave();
  };

  return (
    <div className="lobby">
      <MagicBackground variant="lobby" />

      <header className="lobby-top">
        <Brand />
        <div className="lobby-top__right">
          <span className="chip chip--code">
            <span className="chip__dot" />
            Oda: <strong>{state.code}</strong>
          </span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onOpenRules}>
            <BookOpen size={15} />
            <span>Kurallar</span>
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
          <button type="button" className="btn btn--ghost btn--sm lobby-top__leave" onClick={requestLeave}>
            <LogOut size={15} />
            <span>Ayrıl</span>
          </button>
        </div>
      </header>

      <main className="lobby-main">
        <section className="lobby-invite glass glass--ornate">
          <div className="lobby-invite__head">
            <span className="eyebrow">
              <Sparkles size={13} /> Oda kuruldu · Davet zamanı
            </span>
            <h1>
              Arkadaşlarını <span className="gold-text">masaya çağır</span>
            </h1>
            <p>
              Davet bağlantısını paylaş; arkadaşların kendi tarayıcılarından katılsın. En az {MIN_PLAYERS}, en fazla{' '}
              {MAX_PLAYERS} büyücüyle oynayabilirsin.
            </p>
          </div>

          <div className="room-code-block">
            <span className="room-code-block__label">Oda kodu</span>
            <div className="room-code" aria-label={`Oda kodu ${state.code}`}>
              {state.code.split('').map((char, index) => (
                <span key={`${char}-${index}`} className="room-code__char" style={{ animationDelay: `${index * 0.05}s` }}>
                  {char}
                </span>
              ))}
            </div>
          </div>

          <div className="lobby-invite__actions">
            <button type="button" className="btn btn--gold btn--lg" onClick={handleCopyLink}>
              {copied === 'link' ? <Check size={18} /> : <Link2 size={18} />}
              {copied === 'link' ? 'Bağlantı kopyalandı!' : 'Davet linkini kopyala'}
            </button>
            <button type="button" className="btn btn--ghost btn--lg" onClick={handleCopyCode}>
              {copied === 'code' ? <Check size={17} /> : <Copy size={17} />}
              {copied === 'code' ? 'Kod kopyalandı!' : 'Kodu kopyala'}
            </button>
            <button
              type="button"
              className="icon-btn icon-btn--gold lobby-invite__share"
              onClick={handleShare}
              aria-label="Daveti paylaş"
              title="Daveti paylaş"
            >
              <Share2 size={18} />
            </button>
          </div>

          <div className="invite-link-preview">
            <Link2 size={14} />
            <span>{inviteUrl}</span>
          </div>

          <div className="lobby-invite__note">
            <Info size={15} />
            <span>
              Oda, senin bu sekmeyi açık tuttuğun sürece yaşar. Oyun sırasında sekmeyi kapatmamaya çalış; bağlantın
              koparsa otomatik yeniden bağlanırsın.
            </span>
          </div>

          <div className="lobby-cards" aria-hidden="true">
            <div className="lobby-cards__stack">
              <div className="lobby-cards__item lobby-cards__item--back">
                <CardBack />
              </div>
              <div className="lobby-cards__item lobby-cards__item--key">
                <UnoCard card={SAMPLE_KEY} />
              </div>
              <div className="lobby-cards__item lobby-cards__item--hogwarts">
                <UnoCard card={SAMPLE_HOGWARTS} />
              </div>
              <div className="lobby-cards__item lobby-cards__item--dobby">
                <UnoCard card={SAMPLE_DOBBY} />
              </div>
            </div>
            <div className="lobby-cards__copy">
              <span className="lobby-cards__title">
                <HeartIcon size={13} /> Masada neler var?
              </span>
              <ul>
                <li>
                  <KeyRound size={14} /> <strong>Anahtar Kartı:</strong> sandığı açar, 10 saniye rakip elleri gösterir.
                </li>
                <li>
                  <Landmark size={14} /> <strong>Hogwarts Kartı:</strong> tüm elleri havada uçurarak değiştirir.
                </li>
                <li>
                  <Sparkles size={14} /> <strong>Dobby Kartı:</strong> parmak şıklatır, kendi renkli kartlarını seçtiğin renge çevirir.
                </li>
                <li>
                  <Skull size={14} /> <strong>Voldemort Kartı:</strong> destede yalnızca 1 tane; çekip oynayan Avada Kedavra ile anında kazanır.
                </li>
                <li>
                  <Heart size={14} /> <strong>♥DİLAN♥</strong> kapalı kartlar ve 15 saniyelik hamle barı.
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section className="lobby-players glass glass--ornate">
          <div className="lobby-players__head">
            <div>
              <span className="eyebrow">
                <Users size={13} /> Büyücüler
              </span>
              <h2>Masadaki büyücüler</h2>
            </div>
            <span className="lobby-players__count">
              {state.players.length}
              <span>/{MAX_PLAYERS}</span>
            </span>
          </div>

          <ul className="player-slots">
            {Array.from({ length: MAX_PLAYERS }, (_, index) => {
              const player = state.players[index];
              if (!player) {
                return (
                  <li key={`empty-${index}`} className="player-slot player-slot--empty">
                    <span className="player-slot__empty-icon">
                      <Users size={20} />
                    </span>
                    <div>
                      <strong>Boş koltuk</strong>
                      <span>Bir arkadaşın davet linkine tıklayınca burada belirecek.</span>
                    </div>
                    <span className="player-slot__waiting">
                      <span />
                      <span />
                      <span />
                    </span>
                  </li>
                );
              }
              const isYou = player.id === state.you;
              const isHostPlayer = player.id === state.hostId;
              return (
                <li
                  key={player.id}
                  className={`player-slot player-slot--filled ${isYou ? 'is-you' : ''} ${
                    !player.connected ? 'is-disconnected' : ''
                  }`}
                  style={{ animationDelay: `${index * 0.06}s` }}
                >
                  <AvatarBubble avatar={player.avatar} accent={player.accent} size={48} />
                  <div className="player-slot__info">
                    <div className="player-slot__name-row">
                      <strong>{player.name}</strong>
                      {isHostPlayer && (
                        <span className="tag tag--gold">
                          <Crown size={11} /> Oda sahibi
                        </span>
                      )}
                      {isYou && <span className="tag tag--rose">Sen</span>}
                    </div>
                    <span className="player-slot__status">
                      {player.connected ? (
                        <>
                          <span className="online-dot" /> Masada · hazır
                        </>
                      ) : (
                        <>
                          <WifiOff size={12} /> Bağlantı bekleniyor…
                        </>
                      )}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="lobby-start">
            {isHost ? (
              <>
                <button
                  type="button"
                  className={`btn btn--rose btn--lg btn--block ${enoughPlayers ? 'lobby-start__pulse' : ''}`}
                  onClick={handleStart}
                  disabled={!enoughPlayers || starting}
                >
                  {starting ? <LoaderCircle size={19} className="spin" /> : <Play size={19} fill="currentColor" />}
                  {starting ? 'Büyü başlatılıyor…' : 'Oyunu Başlat'}
                </button>
                <p className="lobby-start__hint">
                  {enoughPlayers
                    ? `${state.players.length} büyücü hazır. ${state.players.length < MAX_PLAYERS ? 'İstersen boş koltukları bekleyebilir ya da şimdi başlayabilirsin.' : 'Masa tam kadro!'}`
                    : 'Başlamak için en az bir arkadaşının katılması gerekiyor.'}
                </p>
              </>
            ) : (
              <div className="lobby-waiting">
                <span className="spinner" />
                <div>
                  <strong>Oda sahibinin başlaması bekleniyor…</strong>
                  <span>Hazır ol! Oyun başlayınca masa otomatik açılacak.</span>
                </div>
              </div>
            )}
            {startError && (
              <div className="field__error" role="alert" style={{ marginTop: 12 }}>
                {startError}
              </div>
            )}
          </div>

          {me && (
            <div className="lobby-me">
              <span>Bu odada</span>
              <AvatarBubble avatar={me.avatar} accent={me.accent} size={24} ring={false} />
              <strong>{me.name}</strong>
              <span>olarak bekliyorsun.</span>
            </div>
          )}
        </section>
      </main>

      <footer className="home-footer home-footer--tight">
        <p>
          <HeartIcon size={13} /> Davet linkini paylaş, büyü başlasın.
        </p>
      </footer>

      <ConfirmDialog
        open={confirmLeave}
        title="Odayı kapatmak istiyor musun?"
        text="Oda sahibi olarak ayrılırsan masa kapanır ve arkadaşların da odadan çıkarılır."
        confirmLabel="Odayı Kapat ve Ayrıl"
        tone="danger"
        onCancel={() => setConfirmLeave(false)}
        onConfirm={() => {
          setConfirmLeave(false);
          onLeave();
        }}
      />
    </div>
  );
}
