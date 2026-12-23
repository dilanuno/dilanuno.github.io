import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Clock,
  Heart,
  KeyRound,
  Landmark,
  Link2,
  LoaderCircle,
  LogIn,
  ShieldCheck,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { ACCENTS, AVATARS, NAME_MAX, sanitizeProfile } from '../game/constants';
import type { Card, PlayerProfile } from '../game/types';
import { HOME_FEATURES } from '../data/content';
import { sfx } from '../sound';
import {
  Brand,
  ChestArt,
  Flourish,
  HeartIcon,
  KeyArt,
  MagicBackground,
  Stars,
  WandArt,
} from './Art';
import { CardBack, UnoCard } from './UnoCard';

const SAMPLE_KEY: Card = { id: 'home-key', type: 'key', color: null };
const SAMPLE_HOGWARTS: Card = { id: 'home-hogwarts', type: 'hogwarts', color: null };
const SAMPLE_DOBBY: Card = { id: 'home-dobby', type: 'dobby', color: null };

const PROFILE_KEY = 'dilan-uno-profile-v1';

function loadStoredProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      return sanitizeProfile(parsed, { name: '', avatar: AVATARS[0], accent: ACCENTS[0] });
    }
  } catch {
    /* ignore */
  }
  return { name: '', avatar: AVATARS[0], accent: ACCENTS[0] };
}

export function saveStoredProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    /* ignore */
  }
}

function cleanCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export interface HomeScreenProps {
  initialCode: string;
  busy: 'create' | 'join' | null;
  muted: boolean;
  onToggleMute: () => void;
  onCreate: (profile: PlayerProfile) => Promise<void>;
  onJoin: (code: string, profile: PlayerProfile) => Promise<void>;
  onOpenRules: () => void;
}

export function HomeScreen({
  initialCode,
  busy,
  muted,
  onToggleMute,
  onCreate,
  onJoin,
  onOpenRules,
}: HomeScreenProps) {
  const stored = useMemo(loadStoredProfile, []);
  const [name, setName] = useState(stored.name);
  const [avatar, setAvatar] = useState(stored.avatar);
  const [accent, setAccent] = useState(stored.accent);
  const [joinOpen, setJoinOpen] = useState(Boolean(initialCode));
  const [code, setCode] = useState(cleanCode(initialCode));
  const [error, setError] = useState<string | null>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialCode) {
      setCode(cleanCode(initialCode));
      setJoinOpen(true);
    }
  }, [initialCode]);

  useEffect(() => {
    if (joinOpen) {
      const timer = window.setTimeout(() => {
        if (code.length === 0 && name.trim().length > 0) codeRef.current?.focus();
      }, 80);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [joinOpen, code.length, name]);

  const profile = (): PlayerProfile => ({ name: name.trim(), avatar, accent });

  const validate = (): string | null => {
    if (name.trim().length < 2) return 'Büyücü adını yazmayı unutma (en az 2 harf).';
    if (name.trim().length > NAME_MAX) return `Adın en fazla ${NAME_MAX} karakter olabilir.`;
    if (joinOpen && code.length !== 6) return 'Oda kodu 6 karakter olmalı. Davet linkindeki kodu kontrol et.';
    return null;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const problem = validate();
    if (problem) {
      setError(problem);
      sfx.error();
      return;
    }
    setError(null);
    sfx.click();
    const clean = profile();
    saveStoredProfile(clean);
    try {
      if (joinOpen) await onJoin(code, clean);
      else await onCreate(clean);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Bir şeyler ters gitti. Lütfen tekrar dene.';
      setError(message);
      sfx.error();
    }
  };

  const switchToJoin = () => {
    sfx.click();
    setError(null);
    setJoinOpen(true);
  };

  const switchToCreate = () => {
    sfx.click();
    setError(null);
    setJoinOpen(false);
  };

  const handleMute = () => {
    onToggleMute();
  };

  const featureIcons = {
    '♥ DİLAN ♥': <Heart size={20} />,
    '🔑 +4': <KeyRound size={20} />,
    '🏰 ⇄': <Landmark size={20} />,
    '⏱ 15 sn': <Clock size={20} />,
  } as Record<string, ReactNode>;

  return (
    <div className="home">
      <MagicBackground variant="landing" />

      <header className="home-top">
        <Brand />
        <div className="home-top__actions">
          <button type="button" className="btn btn--ghost btn--sm" onClick={onOpenRules}>
            <BookOpen size={16} />
            <span>Nasıl Oynanır?</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={handleMute}
            aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
            title={muted ? 'Sesi aç' : 'Sesi kapat'}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        </div>
      </header>

      <main className="home-main">
        <section className="hero">
          <div className="hero__copy">
            <span className="eyebrow hero__eyebrow">
              <HeartIcon size={13} />
              Sevgilim için hazırlandı
              <HeartIcon size={13} />
            </span>
            <h1 className="hero__title">
              <span className="hero__title-top">Dilan'ın</span>
              <span className="hero__title-main gold-text">Büyülü UNO'su</span>
            </h1>
            <p className="hero__lead">
              Bir deste kart, gizli bir sandık, sadık bir asa ve{' '}
              <em>arkadaşlarınla paylaşacağın büyülü bir gece.</em>
            </p>
            <div className="hero__meta">
              <span className="chip">
                <Users size={14} /> 2–4 oyuncu
              </span>
              <span className="chip">
                <Wifi size={14} /> Bağlantıyı paylaş, anında katıl
              </span>
              <span className="chip">
                <ShieldCheck size={14} /> Ücretsiz & kurulumsuz
              </span>
            </div>

          </div>

          <div className="hero__panel">
            <form className="setup-panel glass glass--ornate" onSubmit={handleSubmit} noValidate>
              <div className="setup-panel__glow" aria-hidden="true" />
              <div className="setup-panel__head">
                <span className="setup-panel__kicker">
                  <Sparkles size={13} /> Büyülü davetiyen
                </span>
                <h2>{joinOpen ? 'Odaya Katıl' : 'Masanı Kur'}</h2>
                <p>
                  {joinOpen
                    ? code.length === 6
                      ? 'Davet kodu hazır. Adını yaz ve arkadaşının masasına otur.'
                      : 'Arkadaşından aldığın 6 haneli oda kodunu gir.'
                    : 'Önce kendine bir isim ve büyücü simgesi seç; gerisini büyü halleder.'}
                </p>
              </div>

              <div className="field">
                <label className="field__label" htmlFor="player-name">
                  Büyücü adın
                </label>
                <input
                  id="player-name"
                  ref={nameRef}
                  className="input"
                  type="text"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Örn. Dilan"
                  maxLength={NAME_MAX}
                  autoComplete="nickname"
                  autoCapitalize="words"
                  spellCheck={false}
                  disabled={busy !== null}
                />
              </div>

              <div className="field">
                <span className="field__label">Büyücü simgen</span>
                <div className="avatar-picker" role="group" aria-label="Avatar seç">
                  {AVATARS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className={`avatar-choice ${avatar === item ? 'is-active' : ''}`}
                      style={
                        avatar === item
                          ? { borderColor: accent, boxShadow: `0 0 0 3px ${accent}33, 0 0 22px ${accent}55` }
                          : undefined
                      }
                      onClick={() => {
                        setAvatar(item);
                        sfx.click();
                      }}
                      aria-pressed={avatar === item}
                      aria-label={`Avatar ${item}`}
                      disabled={busy !== null}
                    >
                      {item}
                    </button>
                  ))}
                </div>
                <div className="accent-picker" role="group" aria-label="Renk seç">
                  {ACCENTS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`accent-choice ${accent === color ? 'is-active' : ''}`}
                      style={{ background: color }}
                      onClick={() => {
                        setAccent(color);
                        sfx.click();
                      }}
                      aria-pressed={accent === color}
                      aria-label={`Vurgu rengi ${color}`}
                      disabled={busy !== null}
                    />
                  ))}
                </div>
              </div>

              {joinOpen && (
                <div className="field">
                  <label className="field__label" htmlFor="room-code">
                    Oda kodu
                  </label>
                  <input
                    id="room-code"
                    ref={codeRef}
                    className="input input--code"
                    type="text"
                    value={code}
                    onChange={(event) => {
                      setCode(cleanCode(event.target.value));
                      if (error) setError(null);
                    }}
                    placeholder="ABC123"
                    maxLength={6}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    inputMode="text"
                    disabled={busy !== null}
                    aria-describedby="room-code-hint"
                  />
                  <span className="field__hint" id="room-code-hint">
                    Kod 6 karakterdir. Harf ve rakamlardan oluşur.
                  </span>
                </div>
              )}

              {error && (
                <div className="field__error" role="alert">
                  <AlertCircle size={16} style={{ flex: 'none', marginTop: 2 }} />
                  <span>{error}</span>
                </div>
              )}

              {joinOpen ? (
                <div className="setup-panel__actions">
                  <button type="submit" className="btn btn--gold btn--lg btn--block" disabled={busy !== null}>
                    {busy === 'join' ? <LoaderCircle size={18} className="spin" /> : <LogIn size={18} />}
                    {busy === 'join' ? 'Odaya bağlanılıyor…' : 'Odaya Katıl'}
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--block"
                    onClick={switchToCreate}
                    disabled={busy !== null}
                  >
                    <Sparkles size={16} />
                    Kendi odamı kurmak istiyorum
                  </button>
                </div>
              ) : (
                <div className="setup-panel__actions">
                  <button type="submit" className="btn btn--gold btn--lg btn--block" disabled={busy !== null}>
                    {busy === 'create' ? <LoaderCircle size={18} className="spin" /> : <Sparkles size={18} />}
                    {busy === 'create' ? 'Oda hazırlanıyor…' : 'Yeni Oda Kur'}
                    {busy !== 'create' && <ArrowRight size={17} />}
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--block"
                    onClick={switchToJoin}
                    disabled={busy !== null}
                  >
                    <Users size={16} />
                    Odaya Katıl
                  </button>
                </div>
              )}

              <div className="setup-panel__foot">
                <Link2 size={14} />
                <span>Oda kurunca arkadaşlarına davet bağlantısını göndereceksin.</span>
              </div>
            </form>
          </div>

          <div className="hero-showcase" aria-hidden="true">
            <div className="showcase-stage">
              <div className="showcase-card showcase-card--back">
                <CardBack />
              </div>
              <div className="showcase-card showcase-card--key">
                <UnoCard card={SAMPLE_KEY} />
              </div>
              <div className="showcase-card showcase-card--hogwarts">
                <UnoCard card={SAMPLE_HOGWARTS} />
              </div>
              <div className="showcase-card showcase-card--dobby">
                <UnoCard card={SAMPLE_DOBBY} />
              </div>
              <div className="showcase-glow" />
            </div>
            <div className="showcase-note">
              <Stars count={3} />
              <p>
                <strong>♥DİLAN♥</strong> kapalı kartların sırtında. <br />
                Anahtar sandığı açar, Hogwarts elleri, Dobby renkleri değiştirir; Voldemort ise tek başına oyunu bitirir.
              </p>
            </div>
          </div>
        </section>

        <section className="features" aria-label="Oyunun büyülü özellikleri">
          {HOME_FEATURES.map((feature, index) => (
            <article
              key={feature.title}
              className={`feature-card feature-card--${feature.tone}`}
              style={{ animationDelay: `${0.12 + index * 0.08}s` }}
            >
              <span className="feature-card__badge">
                {featureIcons[feature.badge]}
                {feature.badge}
              </span>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </article>
          ))}
        </section>

        <section className="home-teaser">
          <div className="home-teaser__art" aria-hidden="true">
            <ChestArt open withWand label={undefined} />
            <WandArt className="home-teaser__wand" />
          </div>
          <div className="home-teaser__copy">
            <span className="eyebrow">
              <KeyRound size={13} /> Sandığın sırrı
            </span>
            <h2>
              Sandık yalnızca <span className="gold-text">Anahtar Kartı</span> ile açılır.
            </h2>
            <p>
              +4 gibi çalışan Anahtar Kartı'nı oynadığın anda sol alttaki sandık açılır, içinden asa yükselir ve{' '}
              <strong>10 saniye boyunca tüm rakiplerinin kartlarını görürsün.</strong> Asa sallanırken ışıklar senin
              için dans eder.
            </p>
            <div className="home-teaser__key" aria-hidden="true">
              <KeyArt />
            </div>
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <Flourish />
        <p>
          <HeartIcon size={13} /> Dilan için, biraz büyüyle hazırlandı.
        </p>
        <span>Büyülü UNO · 2–4 oyuncu · Tarayıcıda online</span>
      </footer>
    </div>
  );
}
