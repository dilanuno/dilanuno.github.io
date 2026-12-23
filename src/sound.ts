let ctx: AudioContext | null = null;
let muted = false;

try {
  muted = localStorage.getItem('dilan-uno-muted') === '1';
} catch {
  muted = false;
}

type ToneOptions = {
  type?: OscillatorType;
  gain?: number;
  slideTo?: number;
  delay?: number;
};

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }
  return ctx;
}

function tone(freq: number, duration: number, options: ToneOptions = {}): void {
  if (muted) return;
  const audio = getCtx();
  if (!audio) return;
  const { type = 'sine', gain = 0.05, slideTo, delay = 0 } = options;
  try {
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const volume = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), start);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + duration);
    }
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + Math.min(0.025, duration * 0.25));
    volume.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(volume);
    volume.connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration + 0.04);
  } catch {
    // Sound is purely decorative; never let audio break gameplay.
  }
}

function sparkle(base: number, count: number, gap = 0.055, gain = 0.025): void {
  for (let i = 0; i < count; i += 1) {
    const frequencies = [1, 1.25, 1.5, 2, 2.5, 3];
    tone(base * frequencies[i % frequencies.length], 0.16, {
      type: 'sine',
      gain,
      delay: 0.1 + i * gap,
    });
  }
}

export function isMuted(): boolean {
  return muted;
}

export function toggleMuted(): boolean {
  muted = !muted;
  try {
    localStorage.setItem('dilan-uno-muted', muted ? '1' : '0');
  } catch {
    /* ignore */
  }
  if (!muted) {
    tone(740, 0.09, { type: 'sine', gain: 0.04 });
    tone(988, 0.12, { type: 'sine', gain: 0.035, delay: 0.07 });
  }
  return muted;
}

export const sfx = {
  click(): void {
    tone(640, 0.055, { type: 'sine', gain: 0.035 });
  },
  card(kind?: string): void {
    if (kind === 'wild4' || kind === 'wild' || kind === 'key' || kind === 'hogwarts') {
      tone(392, 0.12, { type: 'triangle', gain: 0.05, slideTo: 587 });
      sparkle(880, 2);
      return;
    }
    tone(420, 0.09, { type: 'triangle', gain: 0.055, slideTo: 560 });
    tone(700, 0.05, { type: 'sine', gain: 0.025, delay: 0.05 });
  },
  draw(): void {
    tone(300, 0.13, { type: 'sine', gain: 0.045, slideTo: 220 });
    tone(240, 0.08, { type: 'triangle', gain: 0.025, delay: 0.07 });
  },
  shuffle(): void {
    for (let i = 0; i < 5; i += 1) {
      tone(260 + i * 38, 0.06, { type: 'triangle', gain: 0.025, delay: i * 0.055 });
    }
  },
  error(): void {
    tone(185, 0.13, { type: 'square', gain: 0.025, slideTo: 125 });
  },
  timeout(): void {
    tone(440, 0.14, { type: 'triangle', gain: 0.045 });
    tone(294, 0.22, { type: 'triangle', gain: 0.04, delay: 0.14 });
  },
  key(): void {
    tone(110, 0.75, { type: 'sine', gain: 0.07, slideTo: 440 });
    tone(196, 0.6, { type: 'triangle', gain: 0.036, slideTo: 784, delay: 0.08 });
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
    notes.forEach((note, i) => {
      tone(note, 0.36, { type: 'sine', gain: 0.055, delay: 0.28 + i * 0.105 });
      tone(note / 2, 0.3, { type: 'triangle', gain: 0.025, delay: 0.28 + i * 0.105 });
    });
    sparkle(1046.5, 6, 0.06, 0.02);
  },
  swap(): void {
    tone(330, 0.62, { type: 'triangle', gain: 0.055, slideTo: 990 });
    tone(990, 0.62, { type: 'sine', gain: 0.045, slideTo: 277, delay: 0.5 });
    sparkle(660, 5, 0.085, 0.022);
    tone(165, 0.7, { type: 'sine', gain: 0.045, slideTo: 330, delay: 0.2 });
  },
  dobby(): void {
    // two quick finger snaps
    for (const delay of [0.02, 0.16]) {
      tone(1480, 0.025, { type: 'triangle', gain: 0.075, delay });
      tone(940, 0.05, { type: 'sine', gain: 0.045, delay: delay + 0.012 });
      tone(2100, 0.018, { type: 'square', gain: 0.018, delay: delay + 0.008 });
    }
    // apparition whoosh
    tone(180, 0.55, { type: 'sine', gain: 0.06, slideTo: 840, delay: 0.55 });
    tone(840, 0.62, { type: 'sine', gain: 0.045, slideTo: 230, delay: 1.14 });
    tone(110, 0.5, { type: 'triangle', gain: 0.035, slideTo: 300, delay: 0.6 });
    // colour-changing spell arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((note, i) => {
      tone(note, 0.34, { type: 'triangle', gain: 0.05, delay: 1.5 + i * 0.09 });
      tone(note * 2, 0.24, { type: 'sine', gain: 0.022, delay: 1.5 + i * 0.09 });
    });
    sparkle(1046.5, 6, 0.07, 0.022);
  },
  avada(): void {
    // dark low swell, eerie chord and green lightning crackles
    tone(72, 1.0, { type: 'sine', gain: 0.13, slideTo: 36 });
    tone(116, 0.95, { type: 'sawtooth', gain: 0.03, slideTo: 54, delay: 0.04 });
    [349.23, 415.3, 523.25].forEach((note, i) => {
      tone(note, 1.15, { type: 'sine', gain: 0.026, delay: 0.95 + i * 0.06 });
      tone(note * 1.5, 0.9, { type: 'sine', gain: 0.014, delay: 1.05 + i * 0.07 });
    });
    [1.24, 1.52, 1.84, 2.18, 2.55, 2.9, 3.25].forEach((delay, i) => {
      tone(1500 - i * 70, 0.065, { type: 'square', gain: 0.022, delay, slideTo: 520 });
      tone(2200, 0.03, { type: 'triangle', gain: 0.018, delay: delay + 0.02 });
      tone(260, 0.12, { type: 'triangle', gain: 0.03, delay: delay + 0.03, slideTo: 150 });
    });
    tone(56, 0.9, { type: 'sine', gain: 0.11, slideTo: 30, delay: 3.3 });
  },
  win(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((note, i) => {
      tone(note, 0.3, { type: 'triangle', gain: 0.065, delay: i * 0.13 });
      tone(note * 2, 0.22, { type: 'sine', gain: 0.022, delay: i * 0.13 });
    });
    [523.25, 659.25, 783.99, 1046.5].forEach((note) => {
      tone(note, 0.9, { type: 'sine', gain: 0.032, delay: 0.56 });
    });
    sparkle(1046.5, 6, 0.07, 0.02);
  },
  roundStart(): void {
    tone(392, 0.16, { type: 'triangle', gain: 0.045 });
    tone(523.25, 0.18, { type: 'triangle', gain: 0.045, delay: 0.12 });
    tone(659.25, 0.28, { type: 'sine', gain: 0.04, delay: 0.24 });
  },
  join(): void {
    tone(587.33, 0.12, { type: 'sine', gain: 0.035 });
    tone(880, 0.16, { type: 'sine', gain: 0.035, delay: 0.09 });
  },
};
