import type { CSSProperties, ReactNode } from 'react';
import { COLOR_HOUSES } from '../game/constants';
import type { Card } from '../game/types';
import {
  DobbyArt,
  HogwartsScene,
  HouseCardEmblem,
  HouseCardFrame,
  HouseCardPattern,
  KeyArt,
  VoldemortArt,
} from './Art';

export function SkipGlyph({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="17" stroke="currentColor" strokeWidth="6.5" />
      <path d="M12 12 L36 36" stroke="currentColor" strokeWidth="6.5" strokeLinecap="round" />
    </svg>
  );
}

export function ReverseGlyph({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path
        d="M10 17 H33 C37.4 17 41 20.6 41 25 C41 29.4 37.4 33 33 33 H31"
        stroke="currentColor"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M17 9 L9 17 L17 25" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M38 31 L31 39 L24 31" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M38 31 H15 C10.6 31 7 27.4 7 23" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SwapGlyph({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M8 18 H36" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M27 9 L36 18 L27 27" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M40 30 H12" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M21 21 L12 30 L21 39" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SnapGlyph({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M24 6 L28 19 L41 23 L28 27 L24 41 L20 27 L7 23 L20 19Z" fill="currentColor" />
      <path d="M38 9 L40 14 M43 18 L38 19 M10 35 L13 31 M15 41 L16 36 M38 36 L34 33" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

export function SkullGlyph({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path
        d="M24 5 C14 5 7 12 7 22 C7 28 10 32.5 14 35.5 L14 41 H20 L21 37 H23 L24 41 L25 37 H27 L28 41 H34 L34 35.5 C38 32.5 41 28 41 22 C41 12 34 5 24 5 Z"
        fill="currentColor"
      />
      <ellipse cx="17" cy="22" rx="4.2" ry="4.8" fill="#071410" />
      <ellipse cx="31" cy="22" rx="4.2" ry="4.8" fill="#071410" />
      <path d="M24 26 L21 31 H27 Z" fill="#071410" />
      <path d="M21 36 V41 M27 36 V41" stroke="#071410" strokeWidth="2" />
    </svg>
  );
}

export function WildDotsGlyph({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <ellipse cx="16" cy="17" rx="10" ry="7.5" transform="rotate(-25 16 17)" fill="#e5323f" />
      <ellipse cx="32" cy="17" rx="10" ry="7.5" transform="rotate(25 32 17)" fill="#f4b61d" />
      <ellipse cx="16" cy="32" rx="10" ry="7.5" transform="rotate(25 16 32)" fill="#2e6de8" />
      <ellipse cx="32" cy="32" rx="10" ry="7.5" transform="rotate(-25 32 32)" fill="#1fa85b" />
    </svg>
  );
}

export function BackOrnament({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 150" fill="none" aria-hidden="true">
      <path d="M50 8 C68 28 86 52 86 75 C86 104 68 130 50 142 C32 130 14 104 14 75 C14 52 32 28 50 8Z" stroke="currentColor" strokeWidth="1" opacity="0.45" />
      <path d="M50 18 C63 34 76 55 76 75 C76 98 62 120 50 131 C38 120 24 98 24 75 C24 55 37 34 50 18Z" stroke="currentColor" strokeWidth="0.7" opacity="0.35" />
      <path d="M8 42 C20 36 28 39 34 48 M92 42 C80 36 72 39 66 48" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.6" />
      <path d="M8 108 C20 114 28 111 34 102 M92 108 C80 114 72 111 66 102" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.6" />
      <path d="M50 4 L53 11 L60 14 L53 17 L50 24 L47 17 L40 14 L47 11Z" fill="currentColor" opacity="0.85" />
      <path d="M50 146 L52.5 139 L50 132 L47.5 139Z" fill="currentColor" opacity="0.7" />
      <circle cx="18" cy="75" r="1.8" fill="currentColor" opacity="0.7" />
      <circle cx="82" cy="75" r="1.8" fill="currentColor" opacity="0.7" />
      <path d="M14 75 H26 M74 75 H86" stroke="currentColor" strokeWidth="0.8" opacity="0.6" />
    </svg>
  );
}

export type CardStyle = CSSProperties & { '--cw'?: string };

export function CardBack({ className = '', style }: { className?: string; style?: CardStyle }) {
  return (
    <div className={`uno-card uno-card--back ${className}`} style={style} aria-hidden="true">
      <div className="card-back">
        <div className="card-back__rays" />
        <div className="card-back__frame">
          <span className="card-back__corner card-back__corner--tl">♥</span>
          <span className="card-back__corner card-back__corner--tr">♥</span>
          <span className="card-back__corner card-back__corner--bl">♥</span>
          <span className="card-back__corner card-back__corner--br">♥</span>
          <BackOrnament className="card-back__ornament" />
          <div className="card-back__title">
            <span className="card-back__heart">♥</span>
            <span className="card-back__name">DİLAN</span>
            <span className="card-back__heart">♥</span>
          </div>
          <div className="card-back__sub">BÜYÜLÜ UNO</div>
          <span className="card-back__spark card-back__spark--one">✦</span>
          <span className="card-back__spark card-back__spark--two">✦</span>
          <span className="card-back__spark card-back__spark--three">✧</span>
        </div>
      </div>
    </div>
  );
}

function cornerContent(card: Card): { node: ReactNode; wide: boolean; icon: boolean } {
  switch (card.type) {
    case 'number':
      return { node: card.value, wide: false, icon: false };
    case 'skip':
      return { node: <SkipGlyph />, wide: false, icon: true };
    case 'reverse':
      return { node: <ReverseGlyph />, wide: false, icon: true };
    case 'draw2':
      return { node: '+2', wide: true, icon: false };
    case 'wild':
      return { node: <WildDotsGlyph />, wide: false, icon: true };
    case 'wild4':
      return { node: '+4', wide: true, icon: false };
    case 'key':
      return { node: '+4', wide: true, icon: false };
    case 'hogwarts':
      return { node: <SwapGlyph />, wide: false, icon: true };
    case 'dobby':
      return { node: <SnapGlyph />, wide: false, icon: true };
    case 'voldemort':
      return { node: <SkullGlyph />, wide: false, icon: true };
    default:
      return { node: '', wide: false, icon: false };
  }
}

function Corner({ card, position, dark = false }: { card: Card; position: 'tl' | 'br' | 'tr'; dark?: boolean }) {
  const content = cornerContent(card);
  return (
    <div
      className={`card-corner card-corner--${position} ${content.wide ? 'card-corner--wide' : ''} ${
        content.icon ? 'card-corner--icon' : ''
      } ${dark ? 'card-corner--dark' : ''}`}
    >
      {content.node}
    </div>
  );
}

function ColorCardFace({ card }: { card: Card }) {
  const isNumber = card.type === 'number';
  const house = COLOR_HOUSES[card.color ?? 'red'];
  // Every card glints at its own moment so a hand of cards shimmers naturally.
  const glintDelay = -((card.id.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 64) / 10);
  return (
    <>
      <div className={`card-face__inner card-face__inner--${house}`}>
        <HouseCardPattern house={house} />
        <div className="card-face__sheen" />
        <HouseCardFrame house={house} />
        <div className="card-house-ornament card-house-ornament--tr">
          <HouseCardEmblem house={house} />
        </div>
        <div className="card-house-ornament card-house-ornament--bl">
          <HouseCardEmblem house={house} />
        </div>
        <Corner card={card} position="tl" />
        <Corner card={card} position="br" />
        <div className="card-oval">
          <div className="card-oval__content">
            {isNumber && <span className="card-number">{card.value}</span>}
            {card.type === 'skip' && <SkipGlyph className="card-oval__glyph" />}
            {card.type === 'reverse' && <ReverseGlyph className="card-oval__glyph" />}
            {card.type === 'draw2' && <span className="card-action-text">+2</span>}
          </div>
        </div>
        <div className="card-house-glint" style={{ '--glint-delay': `${glintDelay.toFixed(1)}s` } as CSSProperties} />
      </div>
    </>
  );
}

function WildFace({ card }: { card: Card }) {
  return (
    <div className="card-face__inner card-face__inner--dark">
      <div className="card-face__rays" />
      <Corner card={card} position="tl" dark />
      <Corner card={card} position="br" dark />
      <div className="wild-oval">
        <span className="wild-oval__shine" />
      </div>
      <div className="card-tag card-tag--dark">JOKER</div>
    </div>
  );
}

function Wild4Face({ card }: { card: Card }) {
  return (
    <div className="card-face__inner card-face__inner--dark">
      <div className="card-face__rays" />
      <Corner card={card} position="tl" dark />
      <Corner card={card} position="br" dark />
      <div className="wild4-stack" aria-hidden="true">
        <span className="wild4-mini wild4-mini--red" />
        <span className="wild4-mini wild4-mini--yellow" />
        <span className="wild4-mini wild4-mini--green" />
        <span className="wild4-mini wild4-mini--blue" />
        <span className="wild4-number">+4</span>
      </div>
      <div className="card-tag card-tag--dark">DÖRT ÇEK</div>
    </div>
  );
}

function KeyFace({ card }: { card: Card }) {
  return (
    <div className="card-face__inner card-face__inner--key">
      <div className="key-face__nebula" />
      <span className="key-face__star key-face__star--1">✦</span>
      <span className="key-face__star key-face__star--2">✧</span>
      <span className="key-face__star key-face__star--3">✦</span>
      <span className="key-face__star key-face__star--4">·</span>
      <Corner card={card} position="tl" dark />
      <Corner card={card} position="br" dark />
      <div className="key-face__art">
        <KeyArt />
      </div>
      <div className="key-face__label">
        <span className="key-face__title">ANAHTAR</span>
        <span className="key-face__sub">SANDIĞI AÇ</span>
      </div>
    </div>
  );
}

function HogwartsFace({ card }: { card: Card }) {
  return (
    <div className="card-face__inner card-face__inner--hogwarts">
      <HogwartsScene className="hogwarts-card__scene" />
      <div className="hogwarts-card__shade" />
      <div className="hogwarts-card__frame" />
      <Corner card={card} position="tl" dark />
      <Corner card={card} position="tr" dark />
      <div className="hogwarts-card__info">
        <span className="hogwarts-card__title">HOGWARTS</span>
        <span className="hogwarts-card__sub">EL DEĞİŞTİR</span>
        <span className="hogwarts-card__dots" aria-hidden="true">
          <i className="dot-red" />
          <i className="dot-yellow" />
          <i className="dot-green" />
          <i className="dot-blue" />
        </span>
      </div>
    </div>
  );
}

function DobbyFace({ card }: { card: Card }) {
  return (
    <div className="card-face__inner card-face__inner--dobby">
      <div className="dobby-face__rays" />
      <span className="dobby-face__spark dobby-face__spark--1">✦</span>
      <span className="dobby-face__spark dobby-face__spark--2">✧</span>
      <span className="dobby-face__spark dobby-face__spark--3">✦</span>
      <span className="dobby-face__spark dobby-face__spark--4">·</span>
      <Corner card={card} position="tl" dark />
      <Corner card={card} position="tr" dark />
      <div className="dobby-face__scene">
        <DobbyArt />
      </div>
      <div className="dobby-face__label">
        <span className="dobby-face__title">DOBBY</span>
        <span className="dobby-face__sub">PARMAK ŞIKLAT</span>
      </div>
    </div>
  );
}

function VoldemortFace({ card }: { card: Card }) {
  return (
    <div className="card-face__inner card-face__inner--voldemort">
      <div className="voldemort-face__rays" />
      <span className="voldemort-face__spark voldemort-face__spark--1">✦</span>
      <span className="voldemort-face__spark voldemort-face__spark--2">✧</span>
      <span className="voldemort-face__spark voldemort-face__spark--3">·</span>
      <Corner card={card} position="tl" dark />
      <Corner card={card} position="tr" dark />
      <div className="voldemort-face__scene">
        <VoldemortArt />
      </div>
      <div className="voldemort-face__label">
        <span className="voldemort-face__title">VOLDEMORT</span>
        <span className="voldemort-face__sub">AVADA KEDAVRA</span>
      </div>
    </div>
  );
}

export function UnoCard({
  card,
  faceDown = false,
  className = '',
  style,
}: {
  card?: Card | null;
  faceDown?: boolean;
  className?: string;
  style?: CardStyle;
}) {
  if (faceDown || !card) {
    return <CardBack className={className} style={style} />;
  }
  const colorClass = card.color ? `card-color-${card.color}` : 'card-color-wild';
  return (
    <div className={`uno-card uno-card--face card-type-${card.type} ${colorClass} ${className}`} style={style}>
      {card.type === 'number' || card.type === 'skip' || card.type === 'reverse' || card.type === 'draw2' ? (
        <ColorCardFace card={card} />
      ) : null}
      {card.type === 'wild' ? <WildFace card={card} /> : null}
      {card.type === 'wild4' ? <Wild4Face card={card} /> : null}
      {card.type === 'key' ? <KeyFace card={card} /> : null}
      {card.type === 'hogwarts' ? <HogwartsFace card={card} /> : null}
      {card.type === 'dobby' ? <DobbyFace card={card} /> : null}
      {card.type === 'voldemort' ? <VoldemortFace card={card} /> : null}
    </div>
  );
}
