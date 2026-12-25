import { useId, useMemo } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { HOUSES } from '../game/constants';
import type { HouseId } from '../game/types';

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

// ---------------------------------------------------------------------------
// Background: night sky, romantic nebula, moon, floating candles and a castle.
// ---------------------------------------------------------------------------

const STAR_LIST = (() => {
  const rand = mulberry32(1447);
  return Array.from({ length: 96 }, (_, i) => ({
    id: i,
    x: Math.round(rand() * 1440),
    y: Math.round(rand() * 620),
    r: Math.round((0.7 + rand() * 1.9) * 10) / 10,
    o: Math.round((0.35 + rand() * 0.6) * 100) / 100,
    delay: Math.round(rand() * 80) / 10,
    dur: Math.round((2.8 + rand() * 4.2) * 10) / 10,
  }));
})();

const CANDLES = [
  { x: 250, y: 210, s: 1.0, dur: 7.2, delay: 0.2 },
  { x: 430, y: 360, s: 0.72, dur: 8.6, delay: 1.1 },
  { x: 128, y: 455, s: 0.82, dur: 6.4, delay: 0.7 },
  { x: 690, y: 140, s: 0.8, dur: 7.8, delay: 1.7 },
  { x: 836, y: 300, s: 0.64, dur: 9.1, delay: 0.4 },
  { x: 588, y: 64, s: 0.58, dur: 8.2, delay: 2.0 },
  { x: 1010, y: 190, s: 0.74, dur: 6.9, delay: 0.9 },
  { x: 1370, y: 180, s: 0.68, dur: 7.5, delay: 1.4 },
];

function CastleWindow({
  x,
  y,
  w = 8,
  h = 14,
  delay = 0,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  delay?: number;
}) {
  return (
    <rect
      className="castle-window"
      x={x}
      y={y}
      width={w}
      height={h}
      rx={w / 2.6}
      fill="#ffd98c"
      style={{ animationDelay: `${delay}s` }}
    />
  );
}

function Candle({ x, y, s, dur, delay }: { x: number; y: number; s: number; dur: number; delay: number }) {
  return (
    <g
      className="floating-candle"
      transform={`translate(${x} ${y}) scale(${s})`}
      style={{ animationDuration: `${dur}s`, animationDelay: `${-delay}s` } as CSSProperties}
    >
      <circle cx="0" cy="-24" r="34" fill="url(#candleGlow)" opacity="0.55" />
      <rect x="-4" y="-14" width="8" height="36" rx="3" fill="#f6e7c8" />
      <rect x="-4" y="-14" width="3" height="36" rx="1.5" fill="#fff8e6" opacity="0.7" />
      <path d="M0 -32 C7 -24 6 -16 0 -12 C-6 -16 -7 -24 0 -32Z" fill="#ffd46e" />
      <path d="M0 -27 C3 -22 3 -18 0 -15 C-3 -18 -3 -22 0 -27Z" fill="#fff6d4" />
      <ellipse cx="0" cy="-17" rx="5" ry="2" fill="#ffb84d" opacity="0.6" />
    </g>
  );
}

function BackgroundCastle() {
  return (
    <svg className="magic-bg__castle" viewBox="0 0 1440 900" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="castleStone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a1744" />
          <stop offset="0.55" stopColor="#160b2b" />
          <stop offset="1" stopColor="#09040f" />
        </linearGradient>
        <linearGradient id="castleRoof" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#482366" />
          <stop offset="1" stopColor="#160a2a" />
        </linearGradient>
        <linearGradient id="cliffFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1c0e2b" />
          <stop offset="1" stopColor="#05030b" />
        </linearGradient>
        <radialGradient id="candleGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffe6a3" stopOpacity="0.95" />
          <stop offset="0.45" stopColor="#ffc968" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ffb357" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="castleHalo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffb46b" stopOpacity="0.35" />
          <stop offset="0.55" stopColor="#b056a8" stopOpacity="0.13" />
          <stop offset="1" stopColor="#3a1a58" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="reflection" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffbd7a" stopOpacity="0.32" />
          <stop offset="0.5" stopColor="#a3509f" stopOpacity="0.12" />
          <stop offset="1" stopColor="#10061e" stopOpacity="0" />
        </linearGradient>
        <filter id="windowGlow" x="-200%" y="-200%" width="500%" height="500%">
          <feGaussianBlur stdDeviation="3.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="softBlur" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
      </defs>

      {/* warm halo behind the castle */}
      <ellipse cx="1160" cy="590" rx="430" ry="300" fill="url(#castleHalo)" />

      {/* floating candles on the left side of the sky */}
      {CANDLES.filter((c) => c.x < 1050).map((c, i) => (
        <Candle key={i} {...c} />
      ))}

      {/* distant mountains */}
      <path d="M0 900 L0 760 Q160 690 310 738 T610 716 Q790 660 930 696 L1100 640 L1440 700 L1440 900Z" fill="#120823" opacity="0.85" />
      <path d="M0 900 L0 812 Q240 760 440 792 T860 770 L1100 720 L1440 760 L1440 900Z" fill="#0a0516" />

      {/* lake reflection */}
      <rect x="780" y="790" width="660" height="110" fill="url(#reflection)" />
      <g opacity="0.45">
        <rect x="1070" y="812" width="150" height="3" rx="1.5" fill="#ffc274" opacity="0.5" />
        <rect x="1010" y="830" width="230" height="3" rx="1.5" fill="#ffb46b" opacity="0.35" />
        <rect x="1090" y="850" width="130" height="2.5" rx="1.2" fill="#ffcf8f" opacity="0.32" />
        <rect x="940" y="872" width="270" height="3" rx="1.5" fill="#d777b5" opacity="0.22" />
        <rect x="1130" y="886" width="110" height="2" rx="1" fill="#ffcf8f" opacity="0.25" />
      </g>

      {/* cliff and rock base */}
      <path
        d="M770 900 L790 842 Q832 810 864 772 Q894 736 952 722 L1010 672 L1092 690 L1152 640 L1310 626 L1440 648 L1440 900Z"
        fill="url(#cliffFill)"
      />
      <path d="M800 856 Q858 824 904 790 Q940 760 992 746" fill="none" stroke="#3d2256" strokeWidth="3" opacity="0.45" />

      {/* bridge with arches */}
      <g fill="url(#castleStone)">
        <rect x="826" y="714" width="208" height="24" rx="4" />
        <path d="M846 738 Q864 778 882 738Z" fill="#0a0516" />
        <path d="M902 738 Q920 782 938 738Z" fill="#0a0516" />
        <path d="M958 738 Q976 786 994 738Z" fill="#0a0516" />
      </g>
      <g fill="#ffd98c" opacity="0.85" filter="url(#windowGlow)">
        <rect x="862" y="722" width="6" height="9" rx="3" />
        <rect x="918" y="722" width="6" height="9" rx="3" />
        <rect x="976" y="722" width="6" height="9" rx="3" />
      </g>

      {/* main halls */}
      <g>
        <rect x="1010" y="590" width="396" height="170" fill="url(#castleStone)" />
        <path d="M1000 590 L1060 530 L1120 590Z" fill="url(#castleRoof)" />
        <path d="M1270 590 L1330 538 L1390 590Z" fill="url(#castleRoof)" />
        <rect x="1108" y="470" width="134" height="286" fill="url(#castleStone)" />
        <rect x="1104" y="472" width="142" height="10" fill="#3b2058" opacity="0.8" />
      </g>

      {/* left wing tower */}
      <g>
        <path d="M946 560 L980 378 L1016 560Z" fill="url(#castleRoof)" />
        <rect x="952" y="560" width="58" height="176" fill="url(#castleStone)" />
        <rect x="946" y="556" width="70" height="9" rx="2" fill="#3b2058" />
        <path d="M980 378 L980 352" stroke="#3b2058" strokeWidth="2.5" />
        <path d="M980 352 L1002 360 L980 369Z" fill="#ff8db3" opacity="0.85" />
        <g filter="url(#windowGlow)">
          <CastleWindow x={969} y={580} w={9} h={16} delay={0.2} />
          <CastleWindow x={986} y={580} w={9} h={16} delay={1.6} />
          <CastleWindow x={969} y={616} w={9} h={16} delay={0.9} />
          <CastleWindow x={986} y={616} w={9} h={16} delay={2.2} />
          <CastleWindow x={969} y={652} w={9} h={16} delay={1.2} />
          <CastleWindow x={986} y={652} w={9} h={16} delay={0.4} />
        </g>
      </g>

      {/* tall central tower */}
      <g>
        <path d="M1192 422 L1244 168 L1300 422Z" fill="url(#castleRoof)" />
        <path d="M1204 370 L1244 178 L1248 370Z" fill="#5a2e7d" opacity="0.38" />
        <rect x="1202" y="420" width="84" height="340" fill="url(#castleStone)" />
        <rect x="1194" y="418" width="100" height="10" rx="2" fill="#3b2058" />
        <path d="M1244 168 L1244 126" stroke="#3b2058" strokeWidth="3" />
        <path d="M1244 126 C1264 131 1274 137 1288 130 C1278 143 1264 146 1244 141Z" fill="#ffd27d" opacity="0.9" />
        <g filter="url(#windowGlow)">
          <CastleWindow x={1221} y={446} w={10} h={20} delay={0.1} />
          <CastleWindow x={1242} y={446} w={10} h={20} delay={1.3} />
          <CastleWindow x={1263} y={446} w={10} h={20} delay={0.6} />
          <CastleWindow x={1221} y={488} w={10} h={20} delay={1.8} />
          <CastleWindow x={1242} y={488} w={10} h={20} delay={0.4} />
          <CastleWindow x={1263} y={488} w={10} h={20} delay={1.0} />
          <CastleWindow x={1221} y={530} w={10} h={20} delay={0.8} />
          <CastleWindow x={1263} y={530} w={10} h={20} delay={2.0} />
          <CastleWindow x={1242} y={572} w={10} h={20} delay={0.2} />
        </g>
      </g>

      {/* right tower */}
      <g>
        <path d="M1322 520 L1362 306 L1404 520Z" fill="url(#castleRoof)" />
        <rect x="1328" y="518" width="68" height="170" fill="url(#castleStone)" />
        <rect x="1322" y="516" width="80" height="8" rx="2" fill="#3b2058" />
        <g filter="url(#windowGlow)">
          <CastleWindow x={1345} y={544} w={9} h={17} delay={0.5} />
          <CastleWindow x={1366} y={544} w={9} h={17} delay={1.5} />
          <CastleWindow x={1345} y={582} w={9} h={17} delay={1.1} />
          <CastleWindow x={1366} y={582} w={9} h={17} delay={0.2} />
          <CastleWindow x={1345} y={620} w={9} h={17} delay={0.7} />
          <CastleWindow x={1366} y={620} w={9} h={17} delay={1.9} />
        </g>
      </g>

      {/* main keep windows (wide arched hall) */}
      <g filter="url(#windowGlow)">
        <CastleWindow x={1118} y={618} w={11} h={24} delay={0.3} />
        <CastleWindow x={1142} y={618} w={11} h={24} delay={1.4} />
        <CastleWindow x={1256} y={618} w={11} h={24} delay={0.8} />
        <CastleWindow x={1280} y={618} w={11} h={24} delay={2.1} />
        <CastleWindow x={1118} y={664} w={11} h={24} delay={1.0} />
        <CastleWindow x={1142} y={664} w={11} h={24} delay={0.1} />
        <CastleWindow x={1256} y={664} w={11} h={24} delay={1.7} />
        <CastleWindow x={1280} y={664} w={11} h={24} delay={0.5} />
        <path d="M1182 752 L1182 688 Q1196 662 1210 688 L1210 752Z" fill="#ffcf87" opacity="0.8" />
      </g>

      {/* small foreground watchtower */}
      <g>
        <path d="M1034 620 L1054 520 L1076 620Z" fill="url(#castleRoof)" />
        <rect x="1038" y="618" width="34" height="86" fill="url(#castleStone)" />
        <CastleWindow x={1051} y={634} w={7} h={13} delay={1.1} />
      </g>

      {/* stray floating candles near the castle */}
      {CANDLES.filter((c) => c.x >= 1050).map((c, i) => (
        <Candle key={`r${i}`} {...c} />
      ))}
    </svg>
  );
}

export function FloatingParticles({ count = 18, seed = 7 }: { count?: number; seed?: number }) {
  const particles = useMemo(() => {
    const rand = mulberry32(seed * 997 + 31);
    const kinds = ['dust', 'star', 'petal', 'dust', 'heart', 'dust', 'star', 'petal'] as const;
    return Array.from({ length: count }, (_, i) => {
      const kind = kinds[i % kinds.length];
      const size = kind === 'heart' ? 11 + rand() * 9 : kind === 'petal' ? 7 + rand() * 7 : kind === 'star' ? 8 + rand() * 9 : 3 + rand() * 5;
      return {
        id: i,
        kind,
        left: Math.round(rand() * 1000) / 10,
        top: Math.round((8 + rand() * 100) * 10) / 10,
        size: Math.round(size * 10) / 10,
        drift: Math.round((rand() - 0.5) * 240),
        sway: Math.round(30 + rand() * 80),
        dur: Math.round((16 + rand() * 22) * 10) / 10,
        delay: -Math.round(rand() * 36 * 10) / 10,
        opacity: Math.round((0.35 + rand() * 0.5) * 100) / 100,
      };
    });
  }, [count, seed]);

  return (
    <div className="particles" aria-hidden="true">
      {particles.map((p) => {
        const style = {
          left: `${p.left}%`,
          top: `${p.top}%`,
          width: `${p.size}px`,
          height: `${p.size}px`,
          opacity: p.opacity,
          animationDuration: `${p.dur}s`,
          animationDelay: `${p.delay}s`,
          '--drift': `${p.drift}px`,
          '--sway': `${p.sway}px`,
          '--p-opacity': p.opacity,
          fontSize: `${p.size}px`,
        } as CSSProperties;
        return (
          <span key={p.id} className={`particle particle--${p.kind}`} style={style}>
            {p.kind === 'heart' ? '♥' : p.kind === 'star' ? '✦' : null}
          </span>
        );
      })}
    </div>
  );
}

export function MagicBackground({ variant = 'landing' }: { variant?: 'landing' | 'lobby' | 'game' }) {
  return (
    <div className={`magic-bg magic-bg--${variant}`} aria-hidden="true">
      <div className="magic-bg__sky" />
      <div className="magic-bg__nebula" />
      <div className="magic-bg__moon" />
      <svg className="magic-bg__stars" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        {STAR_LIST.map((s) => (
          <circle
            key={s.id}
            className="bg-star"
            cx={s.x}
            cy={s.y}
            r={s.r}
            fill={s.id % 5 === 0 ? '#ffd9e8' : '#fff4dd'}
            opacity={s.o}
            style={{ animationDelay: `${s.delay}s`, animationDuration: `${s.dur}s` }}
          />
        ))}
      </svg>
      <BackgroundCastle />
      <div className="magic-bg__mist magic-bg__mist--one" />
      <div className="magic-bg__mist magic-bg__mist--two" />
      <div className="magic-bg__shade" />
      <FloatingParticles count={variant === 'landing' ? 26 : 14} seed={variant === 'landing' ? 5 : 11} />
      <div className="magic-bg__vignette" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Small ornaments
// ---------------------------------------------------------------------------

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? 'brand--compact' : ''}`}>
      <span className="brand__crest" aria-hidden="true">
        <svg viewBox="0 0 48 48">
          <defs>
            <linearGradient id="brandHeart" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffe9b0" />
              <stop offset="0.5" stopColor="#f6c460" />
              <stop offset="1" stopColor="#d98a8f" />
            </linearGradient>
          </defs>
          <circle cx="24" cy="24" r="22" fill="rgba(26,12,44,.72)" stroke="url(#brandHeart)" strokeWidth="1.6" />
          <path
            d="M24 36.5s-10.4-6-10.4-13.8c0-4.7 3.5-7.6 7.1-7.6 1.7 0 3 .8 3.3 2 .3-1.2 1.6-2 3.3-2 3.6 0 7.1 2.9 7.1 7.6C34.4 30.5 24 36.5 24 36.5Z"
            fill="url(#brandHeart)"
          />
          <path d="M35.5 8.5l1.2 3.3 3.3 1.2-3.3 1.2-1.2 3.3-1.2-3.3-3.3-1.2 3.3-1.2 1.2-3.3Z" fill="#ffe9b0" />
        </svg>
      </span>
      <span className="brand__text">
        <span className="brand__name">Büyülü UNO</span>
        {!compact && <span className="brand__tag">Dilan'ın büyülü dünyası</span>}
      </span>
    </div>
  );
}

export function Flourish({ className = '' }: { className?: string }) {
  return (
    <svg className={`flourish ${className}`} viewBox="0 0 260 24" aria-hidden="true">
      <path d="M4 12 H98" stroke="currentColor" strokeWidth="1" opacity="0.55" />
      <path d="M162 12 H256" stroke="currentColor" strokeWidth="1" opacity="0.55" />
      <path d="M98 12 C108 2 116 2 122 12 C116 22 108 22 98 12Z" fill="none" stroke="currentColor" strokeWidth="1.1" />
      <path d="M162 12 C152 2 144 2 138 12 C144 22 152 22 162 12Z" fill="none" stroke="currentColor" strokeWidth="1.1" />
      <path d="M130 17s-6-3.5-6-8c0-2.8 2-4.5 4-4.5 1 0 1.7.5 2 1.2.3-.7 1-1.2 2-1.2 2 0 4 1.7 4 4.5 0 4.5-6 8-6 8Z" fill="currentColor" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Wand, key and chest illustrations
// ---------------------------------------------------------------------------

export function WandArt({ className = '' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg className={`wand-art ${className}`} viewBox="0 0 380 140" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-shaft`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f1c993" />
          <stop offset="0.45" stopColor="#c68b55" />
          <stop offset="0.8" stopColor="#7a4726" />
          <stop offset="1" stopColor="#3c1f11" />
        </linearGradient>
        <linearGradient id={`${uid}-grip`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6e402b" />
          <stop offset="0.5" stopColor="#3d2016" />
          <stop offset="1" stopColor="#190c08" />
        </linearGradient>
        <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff2c2" />
          <stop offset="0.45" stopColor="#f4c25a" />
          <stop offset="1" stopColor="#9a5f1e" />
        </linearGradient>
        <radialGradient id={`${uid}-tip`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fffdf2" />
          <stop offset="0.25" stopColor="#ffe39a" stopOpacity="0.95" />
          <stop offset="0.6" stopColor="#ff9fc4" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ff8db3" stopOpacity="0" />
        </radialGradient>
        <filter id={`${uid}-glow`} x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* grip */}
      <path
        d="M18 74 C30 64 54 58 92 60 L120 62 C132 63 140 69 140 80 C140 92 130 99 118 99 L88 98 C58 98 34 92 18 82 C12 78 13 77 18 74Z"
        fill={`url(#${uid}-grip)`}
        stroke="#120806"
        strokeWidth="2.5"
      />
      <path d="M34 70 C56 64 82 63 112 65" fill="none" stroke="#9a6445" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
      {/* grip ridges */}
      {[48, 62, 76, 90].map((x) => (
        <path key={x} d={`M${x} 64 C${x + 3} 72 ${x + 3} 88 ${x} 96`} fill="none" stroke="#1a0c08" strokeWidth="3" opacity="0.7" />
      ))}
      {/* grip ornaments */}
      <path d="M98 61 C110 68 110 92 98 99" fill="none" stroke={`url(#${uid}-gold)`} strokeWidth="5" strokeLinecap="round" />
      <path d="M112 62 C124 69 124 91 112 98" fill="none" stroke={`url(#${uid}-gold)`} strokeWidth="3" strokeLinecap="round" />
      <circle cx="105" cy="80" r="3.2" fill="#ff8db3" stroke="#5a2a1a" strokeWidth="1.2" />
      {/* shaft */}
      <path d="M138 72 L346 62 C354 62 358 66 358 70 C358 74 354 78 346 78 L138 90Z" fill={`url(#${uid}-shaft)`} stroke="#3b1f12" strokeWidth="2.2" />
      <path d="M142 76 L340 66" fill="none" stroke="#ffe1b5" strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
      <path d="M142 86 L340 76" fill="none" stroke="#5b321d" strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
      {/* collar */}
      <rect x="136" y="67" width="9" height="27" rx="3.5" fill={`url(#${uid}-gold)`} stroke="#5e3614" strokeWidth="1.6" />
      {/* tip glow */}
      <circle cx="356" cy="70" r="52" fill={`url(#${uid}-tip)`} className="wand-tip-halo" />
      <g filter={`url(#${uid}-glow)`}>
        <path d="M356 46 L361 63 L378 68 L361 73 L356 92 L351 73 L334 68 L351 63Z" fill="#fff3c2" />
        <path d="M372 34 L375 42 L383 45 L375 48 L372 56 L369 48 L361 45 L369 42Z" fill="#ffb8d1" />
        <path d="M332 30 L334.5 37 L341 39.5 L334.5 42 L332 49 L329.5 42 L323 39.5 L329.5 37Z" fill="#ffe5a3" />
        <circle cx="382" cy="88" r="2.8" fill="#ffb8d1" />
        <circle cx="342" cy="99" r="2.2" fill="#ffe5a3" />
        <circle cx="300" cy="46" r="2.4" fill="#ffe5a3" />
        <circle cx="270" cy="94" r="2" fill="#ffb8d1" />
      </g>
    </svg>
  );
}

export function KeyArt({ className = '' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg className={`key-art ${className}`} viewBox="0 0 140 200" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-keyGold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff4c8" />
          <stop offset="0.35" stopColor="#f7c85d" />
          <stop offset="0.7" stopColor="#d18f2c" />
          <stop offset="1" stopColor="#8e5718" />
        </linearGradient>
        <linearGradient id={`${uid}-keyShine`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.8" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${uid}-keyGlow`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd77a" stopOpacity="0.55" />
          <stop offset="0.6" stopColor="#ff9cc4" stopOpacity="0.14" />
          <stop offset="1" stopColor="#ff9cc4" stopOpacity="0" />
        </radialGradient>
        <filter id={`${uid}-keyShadow`} x="-40%" y="-20%" width="180%" height="140%">
          <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#0a0316" floodOpacity="0.65" />
          <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#ffd77a" floodOpacity="0.45" />
        </filter>
      </defs>

      <ellipse cx="70" cy="104" rx="64" ry="90" fill={`url(#${uid}-keyGlow)`} />

      <g filter={`url(#${uid}-keyShadow)`}>
        {/* shaft */}
        <rect x="63" y="72" width="14" height="116" rx="6" fill={`url(#${uid}-keyGold)`} stroke="#5a3410" strokeWidth="2" />
        <rect x="66" y="80" width="4" height="98" rx="2" fill={`url(#${uid}-keyShine)`} opacity="0.7" />
        {/* shaft rings */}
        <rect x="57" y="112" width="26" height="8" rx="4" fill={`url(#${uid}-keyGold)`} stroke="#5a3410" strokeWidth="1.8" />
        <rect x="59" y="132" width="22" height="6" rx="3" fill={`url(#${uid}-keyGold)`} stroke="#5a3410" strokeWidth="1.6" />
        {/* bow: ornate heart-ring */}
        <path
          d="M70 14 C96 14 116 34 116 59 C116 84 97 104 70 104 C43 104 24 84 24 59 C24 34 44 14 70 14Z"
          fill="none"
          stroke={`url(#${uid}-keyGold)`}
          strokeWidth="11"
        />
        <path
          d="M70 14 C96 14 116 34 116 59 C116 84 97 104 70 104 C43 104 24 84 24 59 C24 34 44 14 70 14Z"
          fill="none"
          stroke="#5a3410"
          strokeWidth="1.6"
          opacity="0.75"
        />
        <path d="M36 38 C44 25 56 19 70 19" fill="none" stroke="#fff8df" strokeWidth="3" strokeLinecap="round" opacity="0.75" />
        {/* inner heart */}
        <path
          d="M70 84 C53 73 45 63 45 51 C45 43 51 38 58 38 C63 38 68 41 70 46 C72 41 77 38 82 38 C89 38 95 43 95 51 C95 63 87 73 70 84Z"
          fill={`url(#${uid}-keyGold)`}
          stroke="#6b3f12"
          strokeWidth="2"
        />
        <path d="M55 49 C56 44 61 43 64 46" fill="none" stroke="#fff8df" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
        {/* crown ornaments */}
        <circle cx="70" cy="13" r="5.5" fill={`url(#${uid}-keyGold)`} stroke="#5a3410" strokeWidth="1.6" />
        <circle cx="23" cy="60" r="4.2" fill={`url(#${uid}-keyGold)`} stroke="#5a3410" strokeWidth="1.4" />
        <circle cx="117" cy="60" r="4.2" fill={`url(#${uid}-keyGold)`} stroke="#5a3410" strokeWidth="1.4" />
        {/* bit / teeth */}
        <path
          d="M77 142 H103 V158 H91 V166 H103 V186 H77Z"
          fill={`url(#${uid}-keyGold)`}
          stroke="#5a3410"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M80 146 H99" stroke="#fff4c8" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
      </g>
      {/* sparkles */}
      <g className="key-sparkles">
        <path d="M22 24 l2.2 6 6 2.2 -6 2.2 -2.2 6 -2.2 -6 -6 -2.2 6 -2.2Z" fill="#ffe7aa" />
        <path d="M122 104 l1.8 5 5 1.8 -5 1.8 -1.8 5 -1.8 -5 -5 -1.8 5 -1.8Z" fill="#ffb6d0" />
        <path d="M104 16 l1.5 4.2 4.2 1.5 -4.2 1.5 -1.5 4.2 -1.5 -4.2 -4.2 -1.5 4.2 -1.5Z" fill="#ffe7aa" />
      </g>
    </svg>
  );
}

export function ChestArt({
  open = false,
  withWand = false,
  className = '',
  label,
}: {
  open?: boolean;
  withWand?: boolean;
  className?: string;
  label?: string;
}) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      className={`chest-art ${open ? 'chest-art--open' : ''} ${className}`}
      viewBox="0 0 200 190"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <linearGradient id={`${uid}-wood`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a4e2b" />
          <stop offset="0.45" stopColor="#5d301c" />
          <stop offset="1" stopColor="#32170f" />
        </linearGradient>
        <linearGradient id={`${uid}-lid`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a86238" />
          <stop offset="0.5" stopColor="#6f3a21" />
          <stop offset="1" stopColor="#432014" />
        </linearGradient>
        <linearGradient id={`${uid}-metal`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff0b8" />
          <stop offset="0.35" stopColor="#e9b54e" />
          <stop offset="0.7" stopColor="#b57625" />
          <stop offset="1" stopColor="#704413" />
        </linearGradient>
        <radialGradient id={`${uid}-inner`} cx="0.5" cy="0.65" r="0.7">
          <stop offset="0" stopColor="#fff3b5" />
          <stop offset="0.4" stopColor="#ffc556" />
          <stop offset="0.8" stopColor="#9a4a18" />
          <stop offset="1" stopColor="#3a180c" />
        </radialGradient>
        <linearGradient id={`${uid}-ray`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ffe292" stopOpacity="0.8" />
          <stop offset="1" stopColor="#ffb1cd" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${uid}-ground`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffc868" stopOpacity="0.42" />
          <stop offset="1" stopColor="#ffc868" stopOpacity="0" />
        </radialGradient>
        <filter id={`${uid}-glow`} x="-70%" y="-70%" width="240%" height="240%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <ellipse cx="100" cy="164" rx="88" ry="18" fill={`url(#${uid}-ground)`} />

      {open && (
        <g className="chest-rays" filter={`url(#${uid}-glow)`}>
          <path d="M100 86 L24 6 L48 0Z" fill={`url(#${uid}-ray)`} opacity="0.55" />
          <path d="M100 86 L78 0 L102 0Z" fill={`url(#${uid}-ray)`} opacity="0.65" />
          <path d="M100 86 L126 0 L152 4Z" fill={`url(#${uid}-ray)`} opacity="0.55" />
          <path d="M100 86 L176 22 L190 46Z" fill={`url(#${uid}-ray)`} opacity="0.4" />
          <path d="M100 86 L10 36 L20 58Z" fill={`url(#${uid}-ray)`} opacity="0.4" />
        </g>
      )}

      {/* lid (rotates back when open) */}
      <g
        className="chest-lid-group"
        transform={open ? 'translate(-4 -28) rotate(-22 32 86)' : undefined}
      >
        <path
          d="M24 88 C24 56 56 38 100 38 C144 38 176 56 176 88Z"
          fill={`url(#${uid}-lid)`}
          stroke="#2a120b"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path d="M40 66 C58 50 82 45 100 45 C118 45 142 50 160 66" fill="none" stroke="#d2975e" strokeWidth="2.5" opacity="0.35" />
        <path d="M52 84 C54 62 66 50 82 45" fill="none" stroke={`url(#${uid}-metal)`} strokeWidth="11" strokeLinecap="round" />
        <path d="M148 84 C146 62 134 50 118 45" fill="none" stroke={`url(#${uid}-metal)`} strokeWidth="11" strokeLinecap="round" />
        <path d="M56 82 C58 64 68 54 80 49" fill="none" stroke="#fff1c1" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
        <circle cx="72" cy="62" r="2.2" fill="#4a260c" />
        <circle cx="128" cy="62" r="2.2" fill="#4a260c" />
      </g>

      {/* inside glow when open */}
      {open && (
        <g>
          <path d="M26 86 Q100 60 174 86 L170 104 L30 104Z" fill="#1a0a08" />
          <ellipse cx="100" cy="86" rx="62" ry="17" fill={`url(#${uid}-inner)`} filter={`url(#${uid}-glow)`} />
          <ellipse cx="80" cy="88" rx="7" ry="3.5" fill="#ffe9a8" opacity="0.9" />
          <ellipse cx="112" cy="86" rx="8" ry="3.8" fill="#ffd77a" opacity="0.85" />
          <ellipse cx="128" cy="91" rx="5" ry="2.6" fill="#ffe9a8" opacity="0.8" />
          {withWand && (
            <g className="chest-wand" transform="translate(100 86) rotate(-58)">
              <rect x="-14" y="-6" width="34" height="12" rx="6" fill="#3d1f14" stroke="#1c0c08" strokeWidth="2" />
              <rect x="14" y="-7" width="6" height="14" rx="2.5" fill={`url(#${uid}-metal)`} />
              <path d="M20 -3 L96 -2.2 C100 -2 102 0 102 2 C102 4 100 6 96 6 L20 5Z" fill="#d6a06c" stroke="#5d331b" strokeWidth="1.6" />
              <circle cx="103" cy="2" r="18" fill="#ffe29a" opacity="0.35" filter={`url(#${uid}-glow)`} />
              <path d="M103 -6 L105.5 0.5 L112 3 L105.5 5.5 L103 12 L100.5 5.5 L94 3 L100.5 0.5Z" fill="#fff4c8" filter={`url(#${uid}-glow)`} />
            </g>
          )}
        </g>
      )}

      {/* chest body */}
      <g>
        <rect x="28" y="86" width="144" height="66" rx="12" fill={`url(#${uid}-wood)`} stroke="#2a120b" strokeWidth="4" />
        <path d="M60 88 V150 M100 88 V150 M140 88 V150" stroke="#2b130c" strokeWidth="2.2" opacity="0.45" />
        <path d="M36 98 C60 94 140 94 164 98" fill="none" stroke="#d59a63" strokeWidth="2.2" opacity="0.3" />
        {/* metal bands */}
        <rect x="48" y="84" width="17" height="70" rx="5" fill={`url(#${uid}-metal)`} stroke="#5a3410" strokeWidth="2.2" />
        <rect x="135" y="84" width="17" height="70" rx="5" fill={`url(#${uid}-metal)`} stroke="#5a3410" strokeWidth="2.2" />
        <path d="M52 90 V148" stroke="#fff1c1" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
        <path d="M139 90 V148" stroke="#fff1c1" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
        <circle cx="56.5" cy="98" r="2.2" fill="#4a260c" />
        <circle cx="56.5" cy="140" r="2.2" fill="#4a260c" />
        <circle cx="143.5" cy="98" r="2.2" fill="#4a260c" />
        <circle cx="143.5" cy="140" r="2.2" fill="#4a260c" />
        {/* corner caps */}
        <path d="M30 132 H44 V150 H36 Q30 150 30 144Z" fill={`url(#${uid}-metal)`} stroke="#5a3410" strokeWidth="1.8" />
        <path d="M170 132 H156 V150 H164 Q170 150 170 144Z" fill={`url(#${uid}-metal)`} stroke="#5a3410" strokeWidth="1.8" />
        {/* lock plate */}
        {!open ? (
          <g>
            <rect x="84" y="70" width="32" height="38" rx="8" fill={`url(#${uid}-metal)`} stroke="#5a3410" strokeWidth="2.4" />
            <rect x="88" y="74" width="6" height="24" rx="3" fill="#fff3c8" opacity="0.5" />
            <circle cx="100" cy="86" r="5.5" fill="#2a120b" />
            <path d="M97 89 L100 100 L103 89Z" fill="#2a120b" />
            <circle cx="100" cy="102" r="1.6" fill="#ffe7a8" opacity="0.7" />
          </g>
        ) : (
          <g>
            <rect x="90" y="96" width="20" height="24" rx="6" fill={`url(#${uid}-metal)`} stroke="#5a3410" strokeWidth="2" />
            <circle cx="100" cy="106" r="4" fill="#2a120b" />
            <path d="M98 109 L100 117 L102 109Z" fill="#2a120b" />
          </g>
        )}
      </g>

      {/* magic sparkles */}
      <g className={open ? 'chest-sparkles chest-sparkles--on' : 'chest-sparkles'}>
        <path d="M36 42 l2 5.5 5.5 2 -5.5 2 -2 5.5 -2 -5.5 -5.5 -2 5.5 -2Z" fill="#ffe7aa" filter={`url(#${uid}-glow)`} />
        <path d="M168 54 l1.7 4.6 4.6 1.7 -4.6 1.7 -1.7 4.6 -1.7 -4.6 -4.6 -1.7 4.6 -1.7Z" fill="#ffb6d0" filter={`url(#${uid}-glow)`} />
        <path d="M152 22 l1.4 3.8 3.8 1.4 -3.8 1.4 -1.4 3.8 -1.4 -3.8 -3.8 -1.4 3.8 -1.4Z" fill="#ffe7aa" />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Hogwarts card artwork: a miniature magical castle night scene.
// ---------------------------------------------------------------------------

export function HogwartsScene({ className = '' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const g = (name: string) => `${uid}-${name}`;
  return (
    <svg className={`hogwarts-scene ${className}`} viewBox="0 0 200 270" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={g('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#090620" />
          <stop offset="0.38" stopColor="#2b1456" />
          <stop offset="0.68" stopColor="#64276a" />
          <stop offset="1" stopColor="#b24e67" />
        </linearGradient>
        <radialGradient id={g('moon')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff7df" />
          <stop offset="0.55" stopColor="#ffe4b0" />
          <stop offset="1" stopColor="#ffd39c" />
        </radialGradient>
        <radialGradient id={g('moonHalo')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffe5b5" stopOpacity="0.65" />
          <stop offset="0.5" stopColor="#ffb6c9" stopOpacity="0.22" />
          <stop offset="1" stopColor="#ffb6c9" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={g('water')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffbd7d" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#8c428c" stopOpacity="0.5" />
          <stop offset="1" stopColor="#150b2d" />
        </linearGradient>
        <linearGradient id={g('castle')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#271243" />
          <stop offset="0.6" stopColor="#12081f" />
          <stop offset="1" stopColor="#070310" />
        </linearGradient>
        <linearGradient id={g('roof')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6f3a8e" />
          <stop offset="1" stopColor="#1d0b36" />
        </linearGradient>
        <linearGradient id={g('ribbon')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ff9ec3" stopOpacity="0" />
          <stop offset="0.5" stopColor="#ffc2da" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ffd98c" stopOpacity="0" />
        </linearGradient>
        <filter id={g('glow')} x="-150%" y="-150%" width="400%" height="400%">
          <feGaussianBlur stdDeviation="2.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={g('soft')} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>

      <rect width="200" height="270" fill={`url(#${g('sky')})`} />

      {/* stars */}
      {[
        [18, 20, 1.2],
        [38, 42, 0.9],
        [58, 14, 1.1],
        [82, 32, 1.3],
        [104, 12, 0.8],
        [170, 26, 1.1],
        [188, 64, 0.9],
        [28, 82, 1.0],
        [68, 64, 0.8],
        [120, 74, 0.9],
        [184, 104, 1.1],
        [12, 122, 0.9],
        [154, 96, 0.8],
        [96, 54, 0.7],
      ].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={i % 3 === 0 ? '#ffd0e2' : '#fff2d0'} opacity={0.85} />
      ))}
      <g fill="#fff2d0">
        <path d="M45 22 l1.4 4 4 1.4 -4 1.4 -1.4 4 -1.4 -4 -4 -1.4 4 -1.4Z" opacity="0.9" />
        <path d="M164 132 l1.2 3.4 3.4 1.2 -3.4 1.2 -1.2 3.4 -1.2 -3.4 -3.4 -1.2 3.4 -1.2Z" opacity="0.8" />
      </g>

      {/* magic aurora ribbons */}
      <path d="M-10 112 C40 72 84 128 130 88 C158 64 186 70 210 52" fill="none" stroke={`url(#${g('ribbon')})`} strokeWidth="14" opacity="0.35" filter={`url(#${g('soft')})`} />
      <path d="M-10 146 C50 112 96 158 146 118 C170 98 192 102 212 92" fill="none" stroke={`url(#${g('ribbon')})`} strokeWidth="8" opacity="0.25" filter={`url(#${g('soft')})`} />

      {/* moon */}
      <circle cx="148" cy="54" r="46" fill={`url(#${g('moonHalo')})`} />
      <circle cx="148" cy="54" r="21" fill={`url(#${g('moon')})`} />
      <circle cx="141" cy="48" r="3.4" fill="#eac58c" opacity="0.45" />
      <circle cx="155" cy="60" r="2.4" fill="#eac58c" opacity="0.4" />
      <circle cx="150" cy="42" r="1.7" fill="#eac58c" opacity="0.35" />

      {/* distant hills */}
      <path d="M0 215 Q34 182 70 204 T140 198 T200 188 L200 270 L0 270Z" fill="#150a2c" />
      <path d="M0 232 Q50 208 104 224 T200 214 L200 270 L0 270Z" fill="#0c0620" />

      {/* floating candles + hearts */}
      <g filter={`url(#${g('glow')})`}>
        {[
          [28, 128, 1],
          [62, 106, 0.8],
          [180, 150, 0.9],
          [104, 92, 0.75],
          [42, 172, 0.7],
        ].map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
            <circle cx="0" cy="-8" r="9" fill="#ffd98c" opacity="0.25" />
            <rect x="-2" y="-4" width="4" height="15" rx="1.6" fill="#f8ead0" />
            <path d="M0 -12 C3.5 -8 3 -5 0 -3 C-3 -5 -3.5 -8 0 -12Z" fill="#ffd36b" />
          </g>
        ))}
      </g>
      <path d="M34 152 c-3.5-4 2-9 5-5.5 3-3.5 8.5 1.5 5 5.5l-5 5Z" fill="#ff9fc2" opacity="0.7" />
      <path d="M168 178 c-2.8-3.2 1.6-7.2 4-4.4 2.4-2.8 6.8 1.2 4 4.4l-4 4Z" fill="#ff9fc2" opacity="0.55" />

      {/* castle silhouette */}
      <g>
        {/* cliff */}
        <path d="M0 270 L0 232 Q34 218 58 226 Q84 204 108 216 Q138 204 164 218 Q184 212 200 224 L200 270Z" fill="#080411" />
        {/* bridge */}
        <rect x="0" y="212" width="62" height="9" fill={`url(#${g('castle')})`} />
        <path d="M8 221 Q18 236 28 221Z" fill="#070310" />
        <path d="M34 221 Q44 238 54 221Z" fill="#070310" />
        {/* left tower */}
        <path d="M32 176 L48 122 L65 176Z" fill={`url(#${g('roof')})`} />
        <rect x="36" y="176" width="25" height="52" fill={`url(#${g('castle')})`} />
        {/* hall */}
        <rect x="56" y="190" width="94" height="44" fill={`url(#${g('castle')})`} />
        <path d="M58 190 L74 166 L92 190Z" fill={`url(#${g('roof')})`} />
        <path d="M104 190 L122 160 L142 190Z" fill={`url(#${g('roof')})`} />
        {/* tall main tower */}
        <path d="M86 138 L108 58 L131 138Z" fill={`url(#${g('roof')})`} />
        <path d="M96 110 L108 62 L112 110Z" fill="#a564bd" opacity="0.32" />
        <rect x="90" y="138" width="37" height="94" fill={`url(#${g('castle')})`} />
        <path d="M108 58 V40" stroke="#3b1c5c" strokeWidth="2" />
        <path d="M108 40 C118 42 123 46 130 42 C125 50 118 52 108 50Z" fill="#ffd27d" />
        {/* right tower */}
        <path d="M142 158 L160 102 L179 158Z" fill={`url(#${g('roof')})`} />
        <rect x="146" y="158" width="29" height="68" fill={`url(#${g('castle')})`} />
        {/* small turret */}
        <path d="M172 188 L183 152 L195 188Z" fill={`url(#${g('roof')})`} />
        <rect x="176" y="188" width="17" height="38" fill={`url(#${g('castle')})`} />
        {/* windows */}
        <g fill="#ffdc94" filter={`url(#${g('glow')})`}>
          <rect x="44" y="186" width="4" height="8" rx="2" />
          <rect x="51" y="186" width="4" height="8" rx="2" />
          <rect x="44" y="202" width="4" height="8" rx="2" />
          <rect x="51" y="202" width="4" height="8" rx="2" />
          <rect x="72" y="199" width="5" height="10" rx="2.5" />
          <rect x="84" y="199" width="5" height="10" rx="2.5" />
          <rect x="122" y="199" width="5" height="10" rx="2.5" />
          <rect x="133" y="199" width="4" height="10" rx="2" />
          <rect x="72" y="215" width="5" height="10" rx="2.5" />
          <rect x="84" y="215" width="5" height="10" rx="2.5" />
          <rect x="122" y="215" width="5" height="10" rx="2.5" />
          <rect x="99" y="152" width="5" height="11" rx="2.5" />
          <rect x="110" y="152" width="5" height="11" rx="2.5" />
          <rect x="99" y="174" width="5" height="11" rx="2.5" />
          <rect x="110" y="174" width="5" height="11" rx="2.5" />
          <rect x="104" y="196" width="7" height="12" rx="3.5" />
          <rect x="104" y="214" width="7" height="12" rx="3.5" />
          <rect x="155" y="170" width="4" height="9" rx="2" />
          <rect x="164" y="170" width="4" height="9" rx="2" />
          <rect x="155" y="188" width="4" height="9" rx="2" />
          <rect x="164" y="188" width="4" height="9" rx="2" />
          <rect x="181" y="197" width="3.5" height="8" rx="1.7" />
          <rect x="187" y="197" width="3.5" height="8" rx="1.7" />
          <path d="M103 236 L103 226 Q107.5 220 112 226 L112 236Z" />
        </g>
      </g>

      {/* lake with reflections */}
      <rect x="0" y="236" width="200" height="34" fill={`url(#${g('water')})`} />
      <g opacity="0.6">
        <rect x="86" y="242" width="42" height="1.8" rx="0.9" fill="#ffd48c" opacity="0.6" />
        <rect x="72" y="248" width="72" height="1.8" rx="0.9" fill="#ffbf85" opacity="0.45" />
        <rect x="92" y="254" width="36" height="1.6" rx="0.8" fill="#ffdca0" opacity="0.4" />
        <rect x="58" y="260" width="86" height="1.6" rx="0.8" fill="#e28abb" opacity="0.35" />
        <rect x="100" y="266" width="46" height="1.4" rx="0.7" fill="#ffdca0" opacity="0.3" />
      </g>
      <g filter={`url(#${g('glow')})`}>
        <circle cx="26" cy="248" r="1.6" fill="#ffe39a" />
        <circle cx="170" cy="252" r="1.4" fill="#ffb6d0" />
        <circle cx="52" cy="258" r="1.2" fill="#ffe39a" />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Hogwarts house crests: original heraldic shield illustrations used instead of
// emoji avatars on the entry screen and on every player badge.
// ---------------------------------------------------------------------------

function HouseAnimal({ house }: { house: HouseId }) {
  if (house === 'gryffindor') {
    return (
      <g>
        {/* lion mane + face */}
        <path d="M32 17 L37 20 L43 19 L44 25 L49 29 L46 35 L48 41 L42 43 L39 49 L32 47 L25 49 L22 43 L16 41 L18 35 L15 29 L20 25 L21 19 L27 20 Z" fill="#f6c85f" />
        <circle cx="24.5" cy="26.5" r="4.2" fill="#e8a23a" />
        <circle cx="39.5" cy="26.5" r="4.2" fill="#e8a23a" />
        <circle cx="32" cy="34" r="10.5" fill="#e3a03a" />
        <ellipse cx="32" cy="39" rx="6" ry="4.6" fill="#ffe2a6" />
        <circle cx="27.5" cy="31.5" r="1.9" fill="#321508" />
        <circle cx="36.5" cy="31.5" r="1.9" fill="#321508" />
        <path d="M32 35.2 L29.5 38 H34.5 Z" fill="#3b1a0a" />
        <path d="M32 38 V40.5 M32 40.5 Q29 42.5 27 40.5 M32 40.5 Q35 42.5 37 40.5" fill="none" stroke="#4a2410" strokeWidth="1.4" strokeLinecap="round" />
      </g>
    );
  }
  if (house === 'slytherin') {
    return (
      <g>
        {/* serpent coiled in an S shape */}
        <path d="M43 23 C35 18 23 19 22 26 C21 32 34 32 36 37 C38 43 26 46 19 42" fill="none" stroke="#d9e6df" strokeWidth="5.2" strokeLinecap="round" />
        <path d="M43 23 C47 24 48 28 45 30 C42 32 39 29 40 26 Z" fill="#d9e6df" />
        <circle cx="43.5" cy="25.5" r="1.3" fill="#124f3c" />
        <path d="M46 29 L51 31 M46 30 L51 34" stroke="#ff8fa3" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M19 42 L15 45" stroke="#8fe0be" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M25 24 C29 22.5 34 23 37 25" fill="none" stroke="#7bc9a8" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
      </g>
    );
  }
  if (house === 'hufflepuff') {
    return (
      <g>
        {/* badger head with cream stripes */}
        <ellipse cx="32" cy="37" rx="13" ry="11" fill="#2c2620" />
        <path d="M20 26 C21 20 27 18 32 21 C37 18 43 20 44 26 C46 32 41 39 32 40 C23 39 18 32 20 26 Z" fill="#3a3128" />
        <circle cx="21.5" cy="23" r="3" fill="#3a3128" />
        <circle cx="42.5" cy="23" r="3" fill="#3a3128" />
        <path d="M32 21 C30 27 29 32 32 39 C35 32 34 27 32 21 Z" fill="#f6efdf" />
        <path d="M22.5 27 C24 30 26 32 28 33 M41.5 27 C40 30 38 32 36 33" fill="none" stroke="#f6efdf" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="26.5" cy="28.5" r="1.6" fill="#f8f2e6" />
        <circle cx="37.5" cy="28.5" r="1.6" fill="#f8f2e6" />
        <circle cx="26.5" cy="28.5" r="0.8" fill="#1a1512" />
        <circle cx="37.5" cy="28.5" r="0.8" fill="#1a1512" />
        <ellipse cx="32" cy="36" rx="3.2" ry="2.4" fill="#17130f" />
        <path d="M32 38 V40.5" stroke="#17130f" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    );
  }
  return (
    <g>
      {/* raven / eagle with spread wings */}
      <path d="M32 28 C26 22 18 18 11 20 C15 24 17 28 17 33 C21 31 25 32 28 35 Z" fill="#d2a36b" />
      <path d="M32 28 C38 22 46 18 53 20 C49 24 47 28 47 33 C43 31 39 32 36 35 Z" fill="#d2a36b" />
      <path d="M32 24 C35 27 36 31 36 37 L40 46 L32 43 L24 46 L28 37 C28 31 29 27 32 24 Z" fill="#e3bb85" />
      <circle cx="32" cy="25" r="5" fill="#d2a36b" />
      <path d="M32 27 L38 29.5 L32 31 Z" fill="#7a5327" />
      <circle cx="30.5" cy="24" r="1" fill="#1e2a47" />
      <path d="M27 40 L27 48 M32 41 V50 M37 40 L37 48" stroke="#d2a36b" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}

export function HouseCrest({ house, className = '' }: { house: HouseId; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const info = HOUSES.find((item) => item.id === house) ?? HOUSES[0];
  return (
    <svg className={`house-crest house-crest--${house} ${className}`} viewBox="0 0 64 72" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-base`} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor={info.primary} />
          <stop offset="1" stopColor="#0c0a16" />
        </linearGradient>
        <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff2c8" />
          <stop offset="0.45" stopColor={info.secondary} />
          <stop offset="1" stopColor={info.accent} />
        </linearGradient>
      </defs>
      <path d="M32 3 L57 10.5 V32.5 C57 47.5 46.5 59 32 67 C17.5 59 7 47.5 7 32.5 V10.5 Z" fill={`url(#${uid}-base)`} stroke={`url(#${uid}-rim)`} strokeWidth="3.2" strokeLinejoin="round" />
      <path d="M32 8.4 L52 14.4 V32.2 C52 44.8 43.5 54.4 32 61.2 C20.5 54.4 12 44.8 12 32.2 V14.4 Z" fill={info.primary} opacity="0.5" />
      <path d="M32 8.4 L52 14.4 V32.2 C52 44.8 43.5 54.4 32 61.2 C20.5 54.4 12 44.8 12 32.2 V14.4 Z" fill="none" stroke={info.secondary} strokeWidth="1.1" opacity="0.75" />
      <HouseAnimal house={house} />
      <path d="M32 5.6 L34.2 9 L32 12.4 L29.8 9 Z" fill="#fff3cf" />
      <path d="M24 62.5 Q32 66 40 62.5" fill="none" stroke={info.secondary} strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Card ornaments: every classic UNO colour carries the full heraldry of its
// Hogwarts house — an engraved tartan / scale / honeycomb / lattice pattern,
// an ornate double frame, and two large animated corner medallions (halo,
// sunburst rays, acanthus scrolls, ribbon banner and twinkling stars around
// the shield).
// ---------------------------------------------------------------------------

const HOUSE_DECOR: Record<HouseId, { ink: string; accent: string; glow: string; deep: string; pale: string }> = {
  gryffindor: { ink: '#a51d2b', accent: '#c9962f', glow: '#ffd77a', deep: '#6d1220', pale: '#fff3d6' },
  slytherin: { ink: '#17694a', accent: '#7eb59e', glow: '#9ff0cf', deep: '#0d4531', pale: '#f0fff8' },
  hufflepuff: { ink: '#a8780a', accent: '#3a3128', glow: '#ffe08a', deep: '#5f4707', pale: '#fff8df' },
  ravenclaw: { ink: '#27539c', accent: '#b07a3c', glow: '#a9c4ff', deep: '#183a72', pale: '#f4f8ff' },
};

/** Engraved background pattern: woven tartan, serpent scales, honeycomb or star lattice. */
export function HouseCardPattern({ house, className = '' }: { house: HouseId; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const c = HOUSE_DECOR[house];
  const pid = `${uid}-pat`;
  return (
    <svg
      className={`card-house-pattern card-house-pattern--${house} ${className}`}
      viewBox="0 0 100 150"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        {house === 'gryffindor' && (
          <pattern id={pid} width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 0 H36 M0 0 V36" stroke={c.ink} strokeWidth="2" opacity="0.13" />
            <path d="M6 0 V36 M0 6 H36" stroke={c.accent} strokeWidth="0.8" opacity="0.42" />
            <path d="M10 0 V36 M0 10 H36" stroke={c.ink} strokeWidth="0.5" opacity="0.2" />
            <circle cx="18" cy="18" r="8.2" fill="none" stroke={c.accent} strokeWidth="0.7" strokeDasharray="1.5 2.2" opacity="0.42" />
            <path d="M18 10.5 L20.2 15.8 L25.5 18 L20.2 20.2 L18 25.5 L15.8 20.2 L10.5 18 L15.8 15.8 Z" fill={c.accent} opacity="0.5" />
            <circle cx="18" cy="18" r="1.6" fill={c.ink} opacity="0.5" />
            <path d="M0 13.5 l2 2 l-2 2 l-2 -2 Z M36 31.5 l-2 -2 l2 -2 l2 2 Z" fill={c.ink} opacity="0.3" />
          </pattern>
        )}
        {house === 'slytherin' && (
          <pattern id={pid} width="32" height="24" patternUnits="userSpaceOnUse">
            <path d="M0 7 C5 1 11 1 16 7 C21 13 27 13 32 7" fill="none" stroke={c.ink} strokeWidth="1.5" opacity="0.24" />
            <path d="M0 19 C5 13 11 13 16 19 C21 25 27 25 32 19" fill="none" stroke={c.ink} strokeWidth="1.5" opacity="0.24" />
            <path d="M0 9.6 C5 3.6 11 3.6 16 9.6 C21 15.6 27 15.6 32 9.6" fill="none" stroke={c.accent} strokeWidth="0.55" opacity="0.5" />
            <path d="M0 21.6 C5 15.6 11 15.6 16 21.6 C21 27.6 27 27.6 32 21.6" fill="none" stroke={c.accent} strokeWidth="0.55" opacity="0.35" />
            <path d="M8 1 L11 4 L8 7 L5 4 Z M24 13 L27 16 L24 19 L21 16 Z" fill={c.accent} opacity="0.48" />
            <circle cx="16" cy="1" r="1.2" fill={c.ink} opacity="0.4" />
            <circle cx="0" cy="13" r="1.2" fill={c.ink} opacity="0.4" />
            <circle cx="16" cy="13" r="1.5" fill={c.ink} opacity="0.35" />
          </pattern>
        )}
        {house === 'hufflepuff' && (
          <pattern id={pid} width="30" height="26" patternUnits="userSpaceOnUse">
            <path d="M0 13 L15 0 L30 13 L15 26 Z" fill="none" stroke={c.ink} strokeWidth="1.35" opacity="0.32" />
            <path d="M15 1.2 L28.7 13 L15 24.8 L1.3 13 Z" fill="none" stroke={c.accent} strokeWidth="0.55" opacity="0.34" />
            <path d="M15 6 L20 13 L15 20 L10 13 Z" fill={c.ink} opacity="0.42" />
            <path d="M15 9 L17.2 13 L15 17 L12.8 13 Z" fill={c.pale} opacity="0.92" />
            <circle cx="0" cy="0" r="2.3" fill={c.accent} opacity="0.36" />
            <circle cx="30" cy="0" r="2.3" fill={c.accent} opacity="0.36" />
            <circle cx="0" cy="26" r="2.3" fill={c.accent} opacity="0.36" />
            <circle cx="30" cy="26" r="2.3" fill={c.accent} opacity="0.36" />
            <circle cx="15" cy="13" r="1.1" fill={c.pale} opacity="0.95" />
          </pattern>
        )}
        {house === 'ravenclaw' && (
          <pattern id={pid} width="28" height="28" patternUnits="userSpaceOnUse">
            <rect x="1.4" y="1.4" width="25.2" height="25.2" rx="3.2" fill="none" stroke={c.ink} strokeWidth="1.25" opacity="0.32" />
            <rect x="6.2" y="6.2" width="15.6" height="15.6" rx="2" fill="none" stroke={c.ink} strokeWidth="0.6" opacity="0.28" />
            <rect x="6.6" y="6.6" width="14.8" height="14.8" rx="1.6" fill="none" stroke={c.accent} strokeWidth="0.75" opacity="0.5" transform="rotate(45 14 14)" />
            <path d="M14 7.3 L15.9 12.1 L20.7 14 L15.9 15.9 L14 20.7 L12.1 15.9 L7.3 14 L12.1 12.1 Z" fill={c.accent} opacity="0.52" />
            <circle cx="14" cy="14" r="1.5" fill={c.pale} opacity="0.95" />
            <path d="M0 14 H3 M25 14 H28 M14 0 V3 M14 25 V28" stroke={c.ink} strokeWidth="0.8" opacity="0.32" />
            <circle cx="1.4" cy="1.4" r="1.4" fill={c.ink} opacity="0.32" />
            <circle cx="26.6" cy="26.6" r="1.4" fill={c.ink} opacity="0.32" />
          </pattern>
        )}
      </defs>
      <rect width="100" height="150" fill={`url(#${pid})`} />
    </svg>
  );
}

/** Double filigree frame with scalloped corners and gem studs. */
export function HouseCardFrame({ house, className = '' }: { house: HouseId; className?: string }) {
  const c = HOUSE_DECOR[house];
  return (
    <svg
      className={`card-house-frame card-house-frame--${house} ${className}`}
      viewBox="0 0 100 150"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect x="3.2" y="3.2" width="93.6" height="143.6" rx="8.6" fill="none" stroke={c.ink} strokeWidth="1.3" opacity="0.55" />
      <rect x="5.6" y="5.6" width="88.8" height="138.8" rx="7" fill="none" stroke={c.accent} strokeWidth="0.55" opacity="0.65" />
      <g fill="none" stroke={c.accent} strokeWidth="0.85" strokeLinecap="round" opacity="0.9">
        <path d="M8.2 16.5 C8.2 11.2 11.2 8.2 16.5 8.2" />
        <path d="M8.2 22.2 C8.2 18.4 10.6 16 14.4 16" opacity="0.65" />
        <path d="M91.8 16.5 C91.8 11.2 88.8 8.2 83.5 8.2" />
        <path d="M91.8 22.2 C91.8 18.4 89.4 16 85.6 16" opacity="0.65" />
        <path d="M8.2 133.5 C8.2 138.8 11.2 141.8 16.5 141.8" />
        <path d="M8.2 127.8 C8.2 131.6 10.6 134 14.4 134" opacity="0.65" />
        <path d="M91.8 133.5 C91.8 138.8 88.8 141.8 83.5 141.8" />
        <path d="M91.8 127.8 C91.8 131.6 89.4 134 85.6 134" opacity="0.65" />
      </g>
      <path d="M50 4.6 L53 8.6 L50 12.6 L47 8.6 Z M50 137.4 L53 141.4 L50 145.4 L47 141.4 Z" fill={c.accent} stroke={c.ink} strokeWidth="0.45" />
      <circle cx="50" cy="8.6" r="0.95" fill={c.pale} />
      <circle cx="50" cy="141.4" r="0.95" fill={c.pale} />
      <path d="M4.6 75 l2.4 -2.4 l2.4 2.4 l-2.4 2.4 Z M95.4 75 l-2.4 -2.4 l-2.4 2.4 l2.4 2.4 Z" fill={c.accent} opacity="0.78" />
    </svg>
  );
}

/**
 * Large decorative corner medallion: glowing halo, rotating sunburst, crown
 * gem, mirrored acanthus scrolls, ribbon banner with studs and four twinkling
 * stars around the house shield. Sized in cqw by its parent ornament wrapper.
 */
export function HouseCardEmblem({ house, className = '' }: { house: HouseId; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const info = HOUSES.find((item) => item.id === house) ?? HOUSES[0];
  const c = HOUSE_DECOR[house];
  const g = (name: string) => `${uid}-${name}`;
  const rays = Array.from({ length: 14 }, (_, i) => {
    const angle = ((i * 360) / 14) * (Math.PI / 180);
    const long = i % 2 === 0;
    const r1 = long ? 43 : 47;
    const r2 = long ? 59 : 54;
    return {
      x1: 60 + Math.cos(angle) * r1,
      y1: 66 + Math.sin(angle) * r1,
      x2: 60 + Math.cos(angle) * r2,
      y2: 66 + Math.sin(angle) * r2,
      long,
    };
  });
  const scroll = (
    <>
      <path d="M31 37 C22 28 8 32 7 43 C6.2 52 15 56 20.5 50.5 C25 46 20 39.5 14.5 43.5 C12 45.5 12.5 49 15 49.5" />
      <path d="M8 59 C3 66 5 76 13 79 C20 81.5 25 76 22 71.5 C19.5 68 14.5 70 15 74" />
      <path d="M30 87 C22 96 10 98 5 91 C2 86 5 82 9 84" />
      <path d="M24 30 C20 24 23 18 29 17 C33 16.5 35 20 32.5 22.5" opacity="0.8" />
    </>
  );
  return (
    <div className={`house-emblem house-emblem--${house} ${className}`} aria-hidden="true">
      <svg className="house-emblem__art" viewBox="0 0 120 140">
        <defs>
          <radialGradient id={g('halo')} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor={c.glow} stopOpacity="0.74" />
            <stop offset="0.5" stopColor={info.primary} stopOpacity="0.36" />
            <stop offset="1" stopColor={info.primary} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={g('gold')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff5d6" />
            <stop offset="0.42" stopColor={info.secondary} />
            <stop offset="1" stopColor={c.accent} />
          </linearGradient>
          <linearGradient id={g('ribbon')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={info.primary} />
            <stop offset="1" stopColor={c.deep} />
          </linearGradient>
        </defs>

        <circle className="house-emblem__halo" cx="60" cy="64" r="60" fill={`url(#${g('halo')})`} />

        <g className="house-emblem__rays" stroke={c.accent} strokeWidth="1.5" strokeLinecap="round" opacity="0.72">
          {rays.map((r, i) => (
            <line key={i} x1={r.x1} y1={r.y1} x2={r.x2} y2={r.y2} opacity={r.long ? 0.9 : 0.55} />
          ))}
        </g>

        {/* crown crest above the shield */}
        <g className="house-emblem__crown" fill="none" stroke={`url(#${g('gold')})`} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M34 22 C42 14 52 12 60 19 C68 12 78 14 86 22" opacity="0.92" />
          <path d="M42 24 C47 19 53 18 58 22 M78 24 C73 19 67 18 62 22" opacity="0.72" />
        </g>
        <path className="house-emblem__gem" d="M60 4 L65 13 L60 22 L55 13 Z" fill={`url(#${g('gold')})`} stroke={c.deep} strokeWidth="0.9" />
        <path d="M60 8 L62 13 L60 18 L58 13 Z" fill="#fff8e3" opacity="0.9" />

        {/* mirrored acanthus scrolls hugging the shield */}
        <g className="house-emblem__flourish" fill="none" stroke={`url(#${g('gold')})`} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          {scroll}
        </g>
        <g className="house-emblem__flourish" fill="none" stroke={`url(#${g('gold')})`} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" transform="translate(120 0) scale(-1 1)">
          {scroll}
        </g>

        {/* ribbon banner with studs under the shield */}
        <g className="house-emblem__ribbon">
          <path d="M26 101 L20 106 L24 119 L32 118 Z" fill={c.deep} stroke={`url(#${g('gold')})`} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M94 101 L100 106 L96 119 L88 118 Z" fill={c.deep} stroke={`url(#${g('gold')})`} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M22 99 C35 107 48 108 60 102 C72 108 85 107 98 99 L94 115 C84 124 72 121 60 113 C48 121 36 124 26 115 Z" fill={`url(#${g('ribbon')})`} stroke={`url(#${g('gold')})`} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M31 108 C41 113 51 113 60 108 C69 113 79 113 89 108" fill="none" stroke={info.secondary} strokeWidth="1.1" opacity="0.8" />
          <circle cx="48" cy="116" r="1.7" fill="#fff4d2" opacity="0.92" />
          <circle cx="60" cy="119" r="2.1" fill="#fff4d2" opacity="0.96" />
          <circle cx="72" cy="116" r="1.7" fill="#fff4d2" opacity="0.92" />
        </g>

        {/* twinkling stars and floating sparks */}
        <g className="house-emblem__stars" fill="#fff3cf">
          <path className="house-emblem__star house-emblem__star--1" d="M15 18 L17 24 L23 26 L17 28 L15 34 L13 28 L7 26 L13 24 Z" />
          <path className="house-emblem__star house-emblem__star--2" d="M104 30 L105.6 34.4 L110 36 L105.6 37.6 L104 42 L102.4 37.6 L98 36 L102.4 34.4 Z" />
          <path className="house-emblem__star house-emblem__star--3" d="M108 78 L109.3 81.7 L113 83 L109.3 84.3 L108 88 L106.7 84.3 L103 83 L106.7 81.7 Z" />
          <path className="house-emblem__star house-emblem__star--4" d="M12 96 L13.3 99.7 L17 101 L13.3 102.3 L12 106 L10.7 102.3 L7 101 L10.7 99.7 Z" />
          <circle className="house-emblem__spark house-emblem__spark--1" cx="28" cy="8" r="1.8" />
          <circle className="house-emblem__spark house-emblem__spark--2" cx="94" cy="56" r="1.5" />
          <circle className="house-emblem__spark house-emblem__spark--3" cx="34" cy="128" r="1.4" />
        </g>
      </svg>
      <div className="house-emblem__crest">
        <HouseCrest house={house} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Dobby card artwork: an original fan-art house-elf snapping his fingers.
// ---------------------------------------------------------------------------

export function DobbyArt({ className = '' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const g = (name: string) => `${uid}-${name}`;
  return (
    <svg className={`dobby-art ${className}`} viewBox="0 0 220 250" aria-hidden="true">
      <defs>
        <linearGradient id={g('skin')} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor="#f2e2cf" />
          <stop offset="0.5" stopColor="#d8bea2" />
          <stop offset="1" stopColor="#aa856b" />
        </linearGradient>
        <linearGradient id={g('ear')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e6cab0" />
          <stop offset="1" stopColor="#b48b70" />
        </linearGradient>
        <linearGradient id={g('innerEar')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d99e91" />
          <stop offset="1" stopColor="#a66b66" />
        </linearGradient>
        <radialGradient id={g('eyeWhite')} cx="0.5" cy="0.42" r="0.6">
          <stop offset="0" stopColor="#fcfff2" />
          <stop offset="1" stopColor="#d5e4c4" />
        </radialGradient>
        <radialGradient id={g('iris')} cx="0.42" cy="0.35" r="0.72">
          <stop offset="0" stopColor="#c7f48c" />
          <stop offset="0.45" stopColor="#6cc65e" />
          <stop offset="1" stopColor="#23794c" />
        </radialGradient>
        <linearGradient id={g('nose')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e2c9ae" />
          <stop offset="1" stopColor="#b08a6e" />
        </linearGradient>
        <linearGradient id={g('tunic')} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#f0e5d0" />
          <stop offset="0.55" stopColor="#cdbc9f" />
          <stop offset="1" stopColor="#9d8a70" />
        </linearGradient>
        <linearGradient id={g('arm')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dec5a9" />
          <stop offset="1" stopColor="#b18c70" />
        </linearGradient>
        <radialGradient id={g('snapGlow')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff8d8" stopOpacity="0.95" />
          <stop offset="0.35" stopColor="#ffe08a" stopOpacity="0.65" />
          <stop offset="1" stopColor="#ffd77a" stopOpacity="0" />
        </radialGradient>
        <filter id={g('glow')} x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* apparition swirls and sparkles */}
      <g className="dobby-art__swirl" fill="none" strokeLinecap="round">
        <path d="M36 122 C10 78 54 26 110 24 C168 22 212 72 190 126" stroke="#ffe29a" strokeWidth="2" strokeDasharray="3 9" opacity="0.55" />
        <path d="M26 154 C56 200 172 212 196 150" stroke="#9ff0d0" strokeWidth="2" strokeDasharray="5 10" opacity="0.45" />
        <circle cx="110" cy="126" r="94" stroke="#ffe29a" strokeWidth="1" strokeDasharray="1 12" opacity="0.5" />
      </g>
      <g className="dobby-art__stars" filter={`url(#${g('glow')})`}>
        <path d="M31 34 L34 43 L43 46 L34 49 L31 58 L28 49 L19 46 L28 43Z" fill="#ffe7aa" />
        <path d="M190 28 L192.5 35.5 L200 38 L192.5 40.5 L190 48 L187.5 40.5 L180 38 L187.5 35.5Z" fill="#ffd0e2" />
        <path d="M198 104 L200 110 L206 112 L200 114 L198 120 L196 114 L190 112 L196 110Z" fill="#b8f3dc" />
        <path d="M20 92 L22 98 L28 100 L22 102 L20 108 L18 102 L12 100 L18 98Z" fill="#ffe7aa" />
        <circle cx="46" cy="26" r="2.2" fill="#ffe7aa" />
        <circle cx="176" cy="70" r="2" fill="#ffd0e2" />
        <circle cx="200" cy="180" r="2.3" fill="#ffe7aa" />
        <circle cx="16" cy="152" r="2" fill="#b8f3dc" />
      </g>

      {/* little socks (Dobby's favourite gift) */}
      <g className="dobby-art__socks">
        <g transform="translate(14 132) rotate(-14)">
          <path d="M2 0 H15 V16 C15 22 21 23 21 29 C21 34 15 36 8 36 H2Z" fill="#9adcc3" stroke="#2d5d54" strokeWidth="2" />
          <rect x="1" y="-2" width="15" height="7" rx="2.5" fill="#ff9fc2" stroke="#5f3147" strokeWidth="1.6" />
          <path d="M5 26 H14" stroke="#fff3d6" strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />
        </g>
        <g transform="translate(186 190) rotate(16) scale(0.86)">
          <path d="M2 0 H15 V16 C15 22 21 23 21 29 C21 34 15 36 8 36 H2Z" fill="#ffb3cd" stroke="#6b334a" strokeWidth="2" />
          <rect x="1" y="-2" width="15" height="7" rx="2.5" fill="#ffe29a" stroke="#6b4a22" strokeWidth="1.6" />
          <path d="M5 26 H14" stroke="#fff3d6" strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />
        </g>
      </g>

      {/* ears */}
      <path
        d="M86 98 C66 84 42 62 20 40 C22 68 32 96 50 118 C62 132 78 130 89 120 Z"
        fill={`url(#${g('ear')})`}
        stroke="#4a2e22"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path d="M74 94 C58 82 42 64 30 52 C34 76 44 96 58 110 C66 118 76 114 80 108 Z" fill={`url(#${g('innerEar')})`} opacity="0.9" />
      <path d="M60 86 C52 80 44 70 38 61 M52 104 C58 104 64 100 66 94" fill="none" stroke="#7d4b45" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
      <path
        d="M134 98 C154 84 178 62 200 40 C198 68 188 96 170 118 C158 132 142 130 131 120 Z"
        fill={`url(#${g('ear')})`}
        stroke="#4a2e22"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path d="M146 94 C162 82 178 64 190 52 C186 76 176 96 162 110 C154 118 144 114 140 108 Z" fill={`url(#${g('innerEar')})`} opacity="0.9" />
      <path d="M160 86 C168 80 176 70 182 61 M168 104 C162 104 156 100 154 94" fill="none" stroke="#7d4b45" strokeWidth="2" strokeLinecap="round" opacity="0.55" />

      {/* neck */}
      <path d="M100 158 L98 180 Q110 188 122 180 L120 158 Z" fill="#c6a589" stroke="#4a2e22" strokeWidth="2.6" strokeLinejoin="round" />

      {/* pillowcase tunic */}
      <path
        d="M86 170 C76 178 70 190 68 204 C66 218 70 230 73 240 L82 233 L91 243 L100 234 L110 245 L120 234 L129 243 L138 233 L147 241 C150 230 154 217 151 203 C149 189 143 179 132 170 C120 179 98 179 86 170 Z"
        fill={`url(#${g('tunic')})`}
        stroke="#4a3226"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M92 179 C96 190 100 202 102 214 M128 179 C124 190 120 202 118 214" fill="none" stroke="#8f7a60" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
      <path d="M80 228 L84 236 M98 230 L100 240 M117 230 L119 240 M135 229 L137 237" stroke="#7e6a52" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
      {/* rope belt */}
      <path d="M68 211 Q110 222 151 210" fill="none" stroke="#8a6a45" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M68 211 Q110 222 151 210" fill="none" stroke="#d7b07e" strokeWidth="1.8" strokeDasharray="5 6" strokeLinecap="round" opacity="0.8" />
      <path d="M112 219 C108 225 108 232 112 236 M114 219 C119 224 120 230 117 235" fill="none" stroke="#8a6a45" strokeWidth="3.5" strokeLinecap="round" />

      {/* left arm resting down */}
      <path d="M84 186 C74 200 65 218 60 234" fill="none" stroke="#4a2e22" strokeWidth="13.5" strokeLinecap="round" />
      <path d="M84 186 C74 200 65 218 60 234" fill="none" stroke={`url(#${g('arm')})`} strokeWidth="9.5" strokeLinecap="round" />
      <g transform="translate(57 236) rotate(18)">
        <ellipse cx="0" cy="0" rx="8" ry="9.5" fill={`url(#${g('skin')})`} stroke="#4a2e22" strokeWidth="2.4" />
        <path d="M-5 5 L-7 14 M-1 7 L-1 16 M3 7 L5 15" stroke="#4a2e22" strokeWidth="5" strokeLinecap="round" />
        <path d="M-5 5 L-7 14 M-1 7 L-1 16 M3 7 L5 15" stroke={`url(#${g('skin')})`} strokeWidth="2.6" strokeLinecap="round" />
      </g>

      {/* right arm raised with a finger snap */}
      <path d="M137 186 C150 190 164 186 169 172" fill="none" stroke="#4a2e22" strokeWidth="14" strokeLinecap="round" />
      <path d="M137 186 C150 190 164 186 169 172" fill="none" stroke={`url(#${g('arm')})`} strokeWidth="10" strokeLinecap="round" />
      <circle cx="163" cy="126" r="31" fill={`url(#${g('snapGlow')})`} className="dobby-art__snap-glow" />
      <g className="dobby-art__snap-hand">
        {/* palm */}
        <ellipse cx="170" cy="160" rx="11" ry="12" fill={`url(#${g('skin')})`} stroke="#4a2e22" strokeWidth="2.6" />
        {/* curled fingers */}
        <path d="M174 158 Q182 158 180 164 M172 164 Q180 165 178 170" fill="none" stroke="#4a2e22" strokeWidth="5.5" strokeLinecap="round" />
        <path d="M174 158 Q182 158 180 164 M172 164 Q180 165 178 170" fill="none" stroke={`url(#${g('skin')})`} strokeWidth="2.8" strokeLinecap="round" />
        {/* thumb and middle finger meeting at the snap point */}
        <path d="M164 153 Q152 148 154 136 Q156 128 162 126" fill="none" stroke="#4a2e22" strokeWidth="9" strokeLinecap="round" />
        <path d="M164 153 Q152 148 154 136 Q156 128 162 126" fill="none" stroke={`url(#${g('skin')})`} strokeWidth="5.2" strokeLinecap="round" />
        <path d="M173 152 Q177 140 170 132 Q165 126 161 125" fill="none" stroke="#4a2e22" strokeWidth="9" strokeLinecap="round" />
        <path d="M173 152 Q177 140 170 132 Q165 126 161 125" fill="none" stroke={`url(#${g('skin')})`} strokeWidth="5.2" strokeLinecap="round" />
      </g>
      {/* finger snap burst */}
      <g className="dobby-art__snap-burst" filter={`url(#${g('glow')})`}>
        <path d="M160 106 L163.5 118 L176 121.5 L163.5 125 L160 138 L156.5 125 L144 121.5 L156.5 118Z" fill="#fff4c8" />
        <path d="M182 110 L185 117 M191 124 L184 125 M138 106 L143 113 M130 120 L137 121" stroke="#ffe08a" strokeWidth="3" strokeLinecap="round" />
        <circle cx="180" cy="132" r="2.4" fill="#ffd0e2" />
        <circle cx="142" cy="133" r="2" fill="#ffe7aa" />
      </g>

      {/* head */}
      <path
        d="M110 50 C82 50 66 75 68 104 C70 134 86 161 110 170 C134 161 150 134 152 104 C154 75 138 50 110 50 Z"
        fill={`url(#${g('skin')})`}
        stroke="#4a2e22"
        strokeWidth="3.4"
      />
      {/* forehead wrinkles */}
      <path d="M92 73 Q110 66 128 73 M96 81 Q110 76 124 81 M101 88 Q110 85 119 88" fill="none" stroke="#8c6752" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
      {/* cheeks shading */}
      <path d="M78 132 Q86 148 96 154 M142 132 Q134 148 124 154" fill="none" stroke="#a47f65" strokeWidth="2.4" strokeLinecap="round" opacity="0.4" />

      {/* big green eyes */}
      <g>
        <ellipse cx="92" cy="108" rx="13.5" ry="14" fill={`url(#${g('eyeWhite')})`} stroke="#4a2e22" strokeWidth="3.2" />
        <circle cx="93" cy="108.5" r="9.4" fill={`url(#${g('iris')})`} />
        <circle cx="93" cy="108.5" r="4.6" fill="#132416" />
        <circle cx="89.6" cy="104.4" r="2.8" fill="#ffffff" />
        <circle cx="96.6" cy="112.2" r="1.3" fill="#ffffff" opacity="0.8" />
        <path d="M80 97 Q92 91 104 97" fill="none" stroke="#4a2e22" strokeWidth="2.8" strokeLinecap="round" />
        <ellipse cx="128" cy="108" rx="13.5" ry="14" fill={`url(#${g('eyeWhite')})`} stroke="#4a2e22" strokeWidth="3.2" />
        <circle cx="127" cy="108.5" r="9.4" fill={`url(#${g('iris')})`} />
        <circle cx="127" cy="108.5" r="4.6" fill="#132416" />
        <circle cx="123.6" cy="104.4" r="2.8" fill="#ffffff" />
        <circle cx="130.6" cy="112.2" r="1.3" fill="#ffffff" opacity="0.8" />
        <path d="M116 97 Q128 91 140 97" fill="none" stroke="#4a2e22" strokeWidth="2.8" strokeLinecap="round" />
        {/* raised eyebrows */}
        <path d="M81 88 Q92 82 103 88 M117 88 Q128 82 139 88" fill="none" stroke="#614636" strokeWidth="2.6" strokeLinecap="round" />
      </g>

      {/* long pointed nose */}
      <path
        d="M106 104 C100 118 98 136 105 151 C108.5 157 111.5 157 115 151 C122 136 120 118 114 104 Z"
        fill={`url(#${g('nose')})`}
        stroke="#4a2e22"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path d="M108.5 112 C105.5 124 105.5 138 109.5 148" fill="none" stroke="#fff3e4" strokeWidth="2.4" strokeLinecap="round" opacity="0.4" />
      <path d="M105 150 Q107 153 109 149 M111 149 Q113 153 115 150" fill="none" stroke="#6b4a39" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />

      {/* shy smile */}
      <path d="M93 160 Q110 171 127 160" fill="none" stroke="#5a352c" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M90 157 Q92 161 95 163 M130 157 Q128 161 125 163" fill="none" stroke="#7c5545" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      <path d="M102 170 Q110 174 118 170" fill="none" stroke="#a47f65" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Voldemort card artwork: an original fan-art dark wizard casting a green curse.
// ---------------------------------------------------------------------------

export function VoldemortArt({ className = '' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const g = (name: string) => `${uid}-${name}`;
  return (
    <svg className={`voldemort-art ${className}`} viewBox="0 0 220 250" aria-hidden="true">
      <defs>
        <linearGradient id={g('skin')} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#e2ebe0" />
          <stop offset="0.45" stopColor="#b6c8bd" />
          <stop offset="1" stopColor="#6d877e" />
        </linearGradient>
        <linearGradient id={g('robe')} x1="0" y1="0" x2="0.5" y2="1">
          <stop offset="0" stopColor="#232c33" />
          <stop offset="0.5" stopColor="#0d1317" />
          <stop offset="1" stopColor="#040708" />
        </linearGradient>
        <linearGradient id={g('collar')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b2429" />
          <stop offset="1" stopColor="#070b0d" />
        </linearGradient>
        <linearGradient id={g('wand')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c9d7cb" />
          <stop offset="0.5" stopColor="#75877d" />
          <stop offset="1" stopColor="#2b3632" />
        </linearGradient>
        <radialGradient id={g('curse')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#f4ffe8" />
          <stop offset="0.25" stopColor="#9dffbf" stopOpacity="0.95" />
          <stop offset="0.58" stopColor="#2ee07f" stopOpacity="0.42" />
          <stop offset="1" stopColor="#0a5c3a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={g('eye')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd0c4" />
          <stop offset="0.4" stopColor="#ff4c43" />
          <stop offset="1" stopColor="#8a0f16" />
        </radialGradient>
        <filter id={g('glow')} x="-90%" y="-90%" width="280%" height="280%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* green curse arcs behind the figure */}
      <g className="voldemort-art__curse" fill="none" stroke="#7dffb2" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${g('glow')})`}>
        <path d="M194 84 L176 66 L184 94 L160 76 L170 104" strokeWidth="2.6" opacity="0.9" />
        <path d="M198 88 L164 44 L170 70 L144 38 L154 70 L128 50" strokeWidth="2" opacity="0.7" />
        <path d="M202 96 L208 54 L196 68 L188 30 L184 62 L166 26" strokeWidth="1.8" opacity="0.55" />
        <path d="M38 72 L54 58 L48 82 L68 66 L60 90" strokeWidth="1.8" opacity="0.4" />
      </g>

      {/* high collar behind the head */}
      <path d="M84 164 C66 152 54 128 58 100 C68 116 78 134 94 150 Z" fill={`url(#${g('collar')})`} stroke="#020405" strokeWidth="3" strokeLinejoin="round" />
      <path d="M136 164 C154 152 166 128 162 100 C152 116 142 134 126 150 Z" fill={`url(#${g('collar')})`} stroke="#020405" strokeWidth="3" strokeLinejoin="round" />

      {/* robe body */}
      <path
        d="M86 168 C70 180 60 200 54 226 C50 238 46 246 44 250 L176 250 C172 242 166 228 162 214 C154 192 144 178 134 168 C120 180 100 180 86 168 Z"
        fill={`url(#${g('robe')})`}
        stroke="#020405"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path d="M104 182 C100 204 92 230 86 250 M118 182 C122 204 128 230 132 250 M70 204 C68 222 64 238 62 250 M152 202 C156 220 160 238 162 250" fill="none" stroke="#36434a" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
      <path d="M92 172 C102 188 118 188 128 172" fill="none" stroke="#020405" strokeWidth="3" strokeLinecap="round" />

      {/* neck */}
      <path d="M98 152 L94 174 Q110 186 126 174 L122 152 Z" fill="#8ea397" stroke="#1a2420" strokeWidth="2.6" />

      {/* head */}
      <path
        d="M110 48 C86 48 72 68 74 96 C75 114 80 132 88 146 C94 157 102 165 110 168 C118 165 126 157 132 146 C140 132 145 114 146 96 C148 68 134 48 110 48 Z"
        fill={`url(#${g('skin')})`}
        stroke="#1a2420"
        strokeWidth="3.2"
      />
      {/* bald dome highlight and shading */}
      <path d="M94 64 C102 56 119 55 128 63" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" opacity="0.28" />
      <path d="M80 112 C82 130 90 146 100 156 M140 112 C138 130 130 146 120 156" fill="none" stroke="#4d665d" strokeWidth="2.6" strokeLinecap="round" opacity="0.6" />
      <path d="M84 88 C92 82 100 82 106 86 M134 88 C126 82 118 82 112 86" fill="none" stroke="#4d665d" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
      {/* faint veins */}
      <path d="M88 78 C92 84 90 90 96 94 M132 76 C128 84 132 88 126 94" fill="none" stroke="#5c7a6c" strokeWidth="1.4" strokeLinecap="round" opacity="0.5" />

      {/* eye sockets */}
      <path d="M82 96 C88 90 100 91 106 99 C101 108 88 109 82 103 Z" fill="#465a52" opacity="0.5" />
      <path d="M138 96 C132 90 120 91 114 99 C119 108 132 109 138 103 Z" fill="#465a52" opacity="0.5" />
      {/* glowing red eyes with slit pupils */}
      <g filter={`url(#${g('glow')})`}>
        <ellipse cx="94" cy="100" rx="8" ry="4.2" transform="rotate(12 94 100)" fill={`url(#${g('eye')})`} />
        <ellipse cx="126" cy="100" rx="8" ry="4.2" transform="rotate(-12 126 100)" fill={`url(#${g('eye')})`} />
      </g>
      <ellipse cx="94" cy="100" rx="2" ry="4" transform="rotate(12 94 100)" fill="#160203" />
      <ellipse cx="126" cy="100" rx="2" ry="4" transform="rotate(-12 126 100)" fill="#160203" />
      <circle cx="91.5" cy="98.5" r="1.2" fill="#fff2ed" />
      <circle cx="123.5" cy="98.5" r="1.2" fill="#fff2ed" />
      {/* angry brow ridges */}
      <path d="M80 91 C88 86 100 88 107 95 M140 91 C132 86 120 88 113 95" fill="none" stroke="#2c3d37" strokeWidth="3.2" strokeLinecap="round" />

      {/* snake-like nostrils (no nose bridge) */}
      <path d="M105 120 C103 123 103 126 105 128 M115 120 C117 123 117 126 115 128" fill="none" stroke="#2d413a" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M102 130 Q110 133 118 130" fill="none" stroke="#4d665d" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />

      {/* thin cruel mouth */}
      <path d="M95 140 Q110 146 125 140" fill="none" stroke="#26332f" strokeWidth="3" strokeLinecap="round" />
      <path d="M99 145 Q110 150 121 145" fill="none" stroke="#6f877c" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
      <path d="M105 156 Q110 159 115 156" fill="none" stroke="#3a4f47" strokeWidth="2" strokeLinecap="round" opacity="0.7" />

      {/* wand arm (viewer right) */}
      <path d="M144 186 C164 186 180 180 184 164" fill="none" stroke="#020405" strokeWidth="20" strokeLinecap="round" />
      <path d="M144 186 C164 186 180 180 184 164" fill="none" stroke="#141c20" strokeWidth="15" strokeLinecap="round" />
      <path d="M140 180 C160 184 172 178 178 168" fill="none" stroke="#3b474d" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
      {/* pale hand gripping the wand */}
      <ellipse cx="184" cy="158" rx="10" ry="11" fill={`url(#${g('skin')})`} stroke="#1a2420" strokeWidth="2.4" />
      <path d="M176 154 Q184 148 192 154 M177 161 Q185 156 192 161" fill="none" stroke="#2f403a" strokeWidth="2.2" strokeLinecap="round" />
      {/* wand */}
      <path d="M186 160 L197 91" stroke="#1a2420" strokeWidth="7.5" strokeLinecap="round" />
      <path d="M186 160 L197 91" stroke={`url(#${g('wand')})`} strokeWidth="4.4" strokeLinecap="round" />
      {/* curse glow at wand tip */}
      <circle cx="198" cy="88" r="34" fill={`url(#${g('curse')})`} className="voldemort-art__tip" />
      <g filter={`url(#${g('glow')})`}>
        <path d="M198 76 L202 84 L211 88 L202 92 L198 101 L194 92 L185 88 L194 84 Z" fill="#e9ffe8" />
        <circle cx="184" cy="72" r="2.4" fill="#8dffbb" />
        <circle cx="210" cy="64" r="2" fill="#d9ffe0" />
      </g>
      {/* green embers around the figure */}
      <g filter={`url(#${g('glow')})`}>
        <circle cx="58" cy="176" r="2.2" fill="#7dffb2" />
        <circle cx="160" cy="112" r="1.8" fill="#b5ffd0" />
        <circle cx="48" cy="228" r="2" fill="#7dffb2" />
        <circle cx="36" cy="142" r="1.6" fill="#d9ffe0" />
      </g>
    </svg>
  );
}

export function HeartIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 21s-8-4.6-8-11c0-3.6 2.7-6 5.4-6 1.3 0 2.3.6 2.6 1.6C12.3 4.6 13.3 4 14.6 4 17.3 4 20 6.4 20 10c0 6.4-8 11-8 11Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function Stars({ count = 3, className = '' }: { count?: number; className?: string }) {
  const icons: ReactNode[] = [];
  for (let i = 0; i < count; i += 1) {
    icons.push(
      <svg key={i} viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
        <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8Z" fill="currentColor" />
      </svg>,
    );
  }
  return <span className={`stars-row ${className}`}>{icons}</span>;
}
