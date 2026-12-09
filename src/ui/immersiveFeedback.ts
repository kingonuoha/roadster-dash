import { gamepadController } from '../input/gamepadController';

export type UiSoundKind = 'click' | 'tab' | 'switch' | 'launch' | 'error';
export type HapticPreset =
  | 'tap'
  | 'brake'
  | 'brakeLoop'
  | 'shock'
  | 'takedown'
  | 'boost'
  | 'land'
  | 'scrape'
  | 'crash'
  | 'noAir';

interface SettingsSnapshot {
  sound: boolean;
  muted: boolean;
  vibe: boolean;
}

function readSettings(): SettingsSnapshot {
  try {
    const raw = localStorage.getItem('rdstr.settings');
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        sound: parsed.sound !== false,
        muted: Boolean(parsed.muted),
        vibe: parsed.vibe !== false
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { sound: true, muted: false, vibe: true };
}

class ImmersiveFeedbackEngine {
  private ctx: AudioContext | null = null;
  private fxTimers: Record<string, number> = {};
  private lastAbsAt = 0;

  private ensureAudioContext(): AudioContext | null {
    const cfg = readSettings();
    if (!cfg.sound || cfg.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx.state === 'running' ? this.ctx : null;
  }

  playUiSound(kind: UiSoundKind): void {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const tone = (
      freq0: number,
      freq1: number,
      dur: number,
      type: OscillatorType,
      gainPeak: number,
      delay = 0
    ): void => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(30, freq0), now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq1), now + delay + dur);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.linearRampToValueAtTime(gainPeak, now + delay + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.01);
    };

    if (kind === 'click') {
      tone(980, 420, 0.032, 'triangle', 0.055);
      tone(160, 75, 0.038, 'sine', 0.045);
    } else if (kind === 'tab') {
      tone(680, 1140, 0.038, 'triangle', 0.05);
    } else if (kind === 'switch') {
      tone(145, 58, 0.085, 'sine', 0.09);
      tone(520, 920, 0.055, 'sawtooth', 0.035, 0.012);
    } else if (kind === 'launch') {
      tone(180, 620, 0.14, 'sawtooth', 0.065);
      tone(440, 880, 0.16, 'triangle', 0.075, 0.04);
      tone(880, 1320, 0.14, 'sine', 0.06, 0.09);
    } else if (kind === 'error') {
      tone(220, 145, 0.09, 'sawtooth', 0.06);
      tone(175, 110, 0.09, 'sawtooth', 0.05, 0.065);
    }
  }

  triggerFx(kind: 'shock' | 'takedown' | 'boost' | 'brakePulse'): void {
    if (typeof document === 'undefined') return;
    const hud = document.getElementById('hud');
    const target = hud && !hud.classList.contains('hidden') ? hud : document.body;
    const cls = `fx-${kind}`;
    target.classList.remove(cls);
    void target.offsetWidth;
    target.classList.add(cls);
    if (this.fxTimers[cls]) clearTimeout(this.fxTimers[cls]);
    const dur = kind === 'shock' ? 460 : kind === 'takedown' ? 320 : 240;
    this.fxTimers[cls] = window.setTimeout(() => {
      target.classList.remove(cls);
    }, dur);
  }

  setBraking(active: boolean): void {
    if (typeof document === 'undefined') return;
    document.body.classList.toggle('fx-braking', active);
  }

  haptic(preset: HapticPreset | number | number[], intensity = 1): void {
    const cfg = readSettings();
    const scale = Math.max(0.2, Math.min(1.6, intensity));

    if (typeof preset === 'number' || Array.isArray(preset)) {
      if (!cfg.vibe) return;
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
          navigator.vibrate(preset);
        } catch {
          // Ignore unsupported browser errors
        }
      }
      const dur = Array.isArray(preset)
        ? preset.reduce((sum, v, idx) => sum + (idx % 2 === 0 ? Number(v) || 0 : 0), 0)
        : Number(preset) || 30;
      gamepadController.rumble(dur, 0.45, 0.65);
      return;
    }

    if (preset === 'shock') this.triggerFx('shock');
    else if (preset === 'takedown') this.triggerFx('takedown');
    else if (preset === 'boost') this.triggerFx('boost');
    else if (preset === 'brake') this.triggerFx('brakePulse');

    if (!cfg.vibe) return;

    let pattern: number | number[] = 20;
    let durMs = 60;
    let weak = 0.4;
    let strong = 0.5;

    switch (preset) {
      case 'tap':
        pattern = 8;
        durMs = 24;
        weak = 0.22;
        strong = 0.12;
        break;
      case 'brake':
        pattern = [24, 14, 18];
        durMs = 95;
        weak = 0.4;
        strong = 0.62;
        break;
      case 'brakeLoop': {
        const now = performance.now();
        if (now - this.lastAbsAt < 105) return;
        this.lastAbsAt = now;
        pattern = 14;
        durMs = 55;
        weak = 0.25 * scale;
        strong = 0.46 * scale;
        break;
      }
      case 'shock':
        pattern = [65, 25, 105, 30, 55];
        durMs = 340;
        weak = 0.92;
        strong = 1.0;
        break;
      case 'takedown':
        pattern = [45, 18, 95];
        durMs = 250;
        weak = 0.85;
        strong = 0.96;
        break;
      case 'boost':
        pattern = [28, 12, 40];
        durMs = 145;
        weak = 0.58 * scale;
        strong = 0.44 * scale;
        break;
      case 'land':
        pattern = Math.round(28 * scale);
        durMs = Math.round(150 * scale);
        weak = Math.min(1, 0.38 * scale);
        strong = Math.min(1, 0.86 * scale);
        break;
      case 'scrape':
        pattern = 18;
        durMs = 65;
        weak = 0.62;
        strong = 0.28;
        break;
      case 'crash':
        pattern = [90, 26, 125, 35, 85];
        durMs = 420;
        weak = 1.0;
        strong = 1.0;
        break;
      case 'noAir':
        pattern = [16, 20, 16];
        durMs = 80;
        weak = 0.45;
        strong = 0.2;
        break;
    }

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore unsupported browser errors
      }
    }
    gamepadController.rumble(durMs, weak, strong);
  }
}

export const immersiveFeedback = new ImmersiveFeedbackEngine();

function spawnButtonRipple(el: HTMLElement, evt: PointerEvent | MouseEvent): void {
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const size = Math.max(rect.width, rect.height) * 1.15;
  const hasPointer = evt.clientX > 0 || evt.clientY > 0;
  const x = hasPointer ? evt.clientX - rect.left : rect.width * 0.5;
  const y = hasPointer ? evt.clientY - rect.top : rect.height * 0.5;

  const rip = document.createElement('span');
  rip.className = 'asphalt-ripple';
  rip.style.width = `${size}px`;
  rip.style.height = `${size}px`;
  rip.style.left = `${x - size / 2}px`;
  rip.style.top = `${y - size / 2}px`;

  if (getComputedStyle(el).position === 'static') {
    el.style.position = 'relative';
  }
  el.classList.add('has-asphalt-ripple');
  el.appendChild(rip);
  window.setTimeout(() => rip.remove(), 480);
}

let initialized = false;

export function initImmersiveFeedback(): void {
  if (initialized || typeof document === 'undefined') return;
  initialized = true;

  if (typeof window !== 'undefined') {
    (window as unknown as Record<string, unknown>).__IMMERSIVE = immersiveFeedback;
  }

  document.addEventListener(
    'click',
    (evt) => {
      const target = evt.target instanceof Element ? evt.target : null;
      const btn = target?.closest<HTMLElement>(
        'button, .hub-tile, .cockpit-pill-btn, .veh-card, .gar-veh-card, [role="tab"]'
      );
      if (!btn || (btn as HTMLButtonElement).disabled) return;

      spawnButtonRipple(btn, evt);

      if (btn.id === 'play-btn' || btn.id === 'retry-btn' || btn.id === 'story-hub-arcade-btn') {
        immersiveFeedback.playUiSound('launch');
        immersiveFeedback.haptic('boost', 0.65);
      } else if (btn.classList.contains('veh-card') || btn.classList.contains('gar-veh-card')) {
        immersiveFeedback.playUiSound('switch');
        immersiveFeedback.haptic('tap');
        (window as unknown as { __MENU_SCENE?: { revPulse?: (s?: number) => void } }).__MENU_SCENE?.revPulse?.(0.75);
      } else if (btn.id === 'showcase-specs-btn') {
        immersiveFeedback.playUiSound('click');
        immersiveFeedback.haptic('tap');
        (window as unknown as { __MENU_SCENE?: { revPulse?: (s?: number) => void } }).__MENU_SCENE?.revPulse?.(0.6);
      } else if (
        btn.getAttribute('role') === 'tab' ||
        btn.closest('.lb-tabs, .lb-areas, .lb-metrics, .today-metrics, .garage-groups, .garage-tabs')
      ) {
        immersiveFeedback.playUiSound('tab');
        immersiveFeedback.haptic('tap');
      } else {
        immersiveFeedback.playUiSound('click');
        immersiveFeedback.haptic('tap');
      }
    },
    { capture: true, passive: true }
  );
}
