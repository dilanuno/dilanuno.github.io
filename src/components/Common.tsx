import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Clock,
  Hand,
  KeyRound,
  Landmark,
  Layers,
  Repeat2,
  Skull,
  Sparkles,
  Target,
  Users,
  X,
} from 'lucide-react';
import { HOUSES } from '../game/constants';
import type { Card, HouseId } from '../game/types';
import { RULE_SECTIONS } from '../data/content';
import type { RuleSection } from '../data/content';
import { Flourish, HouseCrest } from './Art';
import { UnoCard } from './UnoCard';

export interface ToastItem {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'error' | 'magic';
}

export function Modal({
  children,
  onClose,
  className = '',
  labelledBy,
  backdropClose = true,
}: {
  children: ReactNode;
  onClose: () => void;
  className?: string;
  labelledBy?: string;
  backdropClose?: boolean;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const previous = document.body.classList.contains('no-scroll');
    document.body.classList.add('no-scroll');
    return () => {
      window.removeEventListener('keydown', onKey);
      if (!previous) document.body.classList.remove('no-scroll');
    };
  }, [onClose]);

  return createPortal(
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (backdropClose && event.target === event.currentTarget) onClose();
      }}
    >
      <div className={`modal ${className}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

const RULE_ICONS: Record<RuleSection['icon'], ReactNode> = {
  target: <Target size={18} />,
  layers: <Layers size={18} />,
  sparkles: <Sparkles size={18} />,
  clock: <Clock size={18} />,
  ban: <Ban size={18} />,
  key: <KeyRound size={18} />,
  castle: <Landmark size={18} />,
  dobby: <Hand size={18} />,
  voldemort: <Skull size={18} />,
  repeat: <Repeat2 size={18} />,
  users: <Users size={18} />,
};

const SAMPLE_KEY: Card = { id: 'rule-key', type: 'key', color: null };
const SAMPLE_HOGWARTS: Card = { id: 'rule-hogwarts', type: 'hogwarts', color: null };
const SAMPLE_DOBBY: Card = { id: 'rule-dobby', type: 'dobby', color: null };
const SAMPLE_VOLDEMORT: Card = { id: 'rule-voldemort', type: 'voldemort', color: null };

export function RulesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <Modal onClose={onClose} className="modal--wide" labelledBy="rules-title">
      <button type="button" className="icon-btn icon-btn--sm modal__close" onClick={onClose} aria-label="Kuralları kapat">
        <X size={17} />
      </button>
      <div className="modal__head">
        <span className="modal__kicker">Büyücü el kitabı</span>
        <h2 className="modal__title" id="rules-title">
          Nasıl Oynanır?
        </h2>
        <p className="modal__lead">Klasik UNO + Dilan için yazılmış büyülü özel kartlar.</p>
      </div>

      <div className="rules-samples">
        <div className="rules-sample">
          <UnoCard card={SAMPLE_KEY} className="rules-sample__card" />
          <div>
            <strong>Anahtar Kartı</strong>
            <span>+4 gibi çalışır, sandığı açar ve 10 saniye rakip elleri gösterir.</span>
          </div>
        </div>
        <div className="rules-sample">
          <UnoCard card={SAMPLE_HOGWARTS} className="rules-sample__card" />
          <div>
            <strong>Hogwarts Kartı</strong>
            <span>Tüm elini seçtiğin rakibin eliyle havada uçurarak değiştirir.</span>
          </div>
        </div>
        <div className="rules-sample">
          <UnoCard card={SAMPLE_DOBBY} className="rules-sample__card" />
          <div>
            <strong>Dobby Kartı</strong>
            <span>Parmak şıklatır, kendi renkli kartlarını seçtiğin renge çevirir.</span>
          </div>
        </div>
        <div className="rules-sample">
          <UnoCard card={SAMPLE_VOLDEMORT} className="rules-sample__card" />
          <div>
            <strong>Voldemort Kartı</strong>
            <span>Destede tek! Avada Kedavra ile rakiplerin kartlarını toz eder ve oyunu anında kazandırır.</span>
          </div>
        </div>
      </div>

      <ul className="rules-list">
        {RULE_SECTIONS.map((rule) => (
          <li key={rule.title} className="rules-list__item">
            <span className="rules-list__icon">{RULE_ICONS[rule.icon]}</span>
            <div>
              <h3>{rule.title}</h3>
              <p>{rule.text}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="rules-footer">
        <Flourish />
        <button type="button" className="btn btn--gold" onClick={onClose}>
          Anladım, büyüye hazırım
        </button>
      </div>
    </Modal>
  );
}

export function ToastStack({ toasts }: { toasts: ToastItem[] }) {
  if (toasts.length === 0) return null;
  return createPortal(
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast--${toast.tone}`} role="status">
          <span className="toast__icon">
            {toast.tone === 'error' ? (
              <AlertCircle size={17} />
            ) : toast.tone === 'success' ? (
              <CheckCircle2 size={17} />
            ) : (
              <Sparkles size={17} />
            )}
          </span>
          <span className="toast__text">{toast.message}</span>
        </div>
      ))}
    </div>,
    document.body,
  );
}

export function LoadingOverlay({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="screen-loading" role="status" aria-live="polite">
      <span className="spinner" />
      <span>{title}</span>
      {sub && <span className="screen-loading__sub">{sub}</span>}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  text,
  confirmLabel,
  cancelLabel = 'Vazgeç',
  tone = 'gold',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  text: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'gold' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <Modal onClose={onCancel} className="modal--small" labelledBy="confirm-title">
      <div className="modal__head">
        <span className="modal__kicker">Emin misin?</span>
        <h2 className="modal__title" id="confirm-title">
          {title}
        </h2>
        <p className="modal__lead">{text}</p>
      </div>
      <div className="modal__actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>
          {cancelLabel}
        </button>
        <button type="button" className={`btn ${tone === 'danger' ? 'btn--danger' : 'btn--gold'}`} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function AvatarBubble({
  avatar,
  accent,
  size = 40,
  ring = true,
  className = '',
}: {
  avatar: string;
  accent: string;
  size?: number;
  ring?: boolean;
  className?: string;
}) {
  const isHouse = HOUSES.some((house) => house.id === avatar);
  return (
    <span
      className={`avatar-bubble ${ring ? 'avatar-bubble--ring' : ''} ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.5,
        background: `radial-gradient(circle at 32% 24%, ${accent}44, ${accent}14 55%, rgba(10,6,20,.9) 100%)`,
        borderColor: ring ? `${accent}cc` : undefined,
        boxShadow: ring ? `0 0 0 2px rgba(10,6,20,.65), 0 0 18px ${accent}33` : undefined,
      }}
      aria-hidden="true"
    >
      {isHouse ? <HouseCrest house={avatar as HouseId} className="avatar-bubble__crest" /> : avatar}
    </span>
  );
}
