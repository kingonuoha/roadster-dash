import type { DirectorHudState } from '../types/game';

interface CachedDirectorNodes {
  root: HTMLElement | null;
  pips: HTMLElement[];
  mult: HTMLElement | null;
  wave: HTMLElement | null;
  sub: HTMLElement | null;
  pursuit: HTMLElement | null;
  fill: HTMLElement | null;
  lastKey: string;
  lastFill: string;
}

const cache: CachedDirectorNodes = {
  root: null,
  pips: [],
  mult: null,
  wave: null,
  sub: null,
  pursuit: null,
  fill: null,
  lastKey: '',
  lastFill: '',
};

function ensureNodes(): boolean {
  if (!cache.root) {
    cache.root = document.getElementById('hud-director');
    const pipWrap = document.getElementById('hud-dir-pips');
    cache.pips = pipWrap ? Array.from(pipWrap.querySelectorAll('i')) : [];
    cache.mult = document.getElementById('hud-dir-mult');
    cache.wave = document.getElementById('hud-dir-wave');
    cache.sub = document.getElementById('hud-dir-sub');
    cache.pursuit = document.getElementById('hud-dir-pursuit');
    cache.fill = document.getElementById('hud-dir-fill');
  }
  return Boolean(cache.root && cache.mult && cache.wave && cache.sub && cache.fill);
}

/** Updates the top-center Endless Director Heat, Sector Event, and Score Multiplier HUD cleanly. */
export function updateDirectorHud(state: DirectorHudState | null): void {
  if (!ensureNodes()) return;
  const root = cache.root!;
  if (!state) {
    if (cache.lastKey !== 'hidden') {
      cache.lastKey = 'hidden';
      root.classList.add('hidden');
      root.classList.remove('event-active', 'overdrive');
      cache.pursuit?.classList.add('hidden');
    }
    return;
  }

  const secs = Math.max(0, Math.ceil(state.waveTimeLeft));
  const pDist = state.pursuitDistM ?? -1;
  const key = `${state.heatLevel}|${state.wave}|${state.waveLabel}|${state.waveSub}|${state.scoreMult.toFixed(2)}|${secs}|${state.accentColor}|${pDist}`;

  if (cache.lastKey !== key) {
    cache.lastKey = key;
    root.classList.remove('hidden');
    root.classList.toggle('event-active', state.wave !== 'cruise' || state.gatePending);
    root.classList.toggle('overdrive', state.wave === 'mach_overdrive');
    root.style.setProperty('--dir-accent', state.accentColor);

    cache.pips.forEach((pip, idx) => {
      pip.classList.toggle('lit', idx < state.heatLevel);
    });
    cache.mult!.textContent = `x${state.scoreMult.toFixed(2)}`;
    cache.wave!.textContent = state.waveLabel;
    cache.sub!.textContent = state.waveSub;

    if (cache.pursuit) {
      if (state.pursuitDistM !== null) {
        cache.pursuit.classList.remove('hidden');
        cache.pursuit.textContent = `INTERCEPTOR CLOSING · ${state.pursuitDistM}M`;
      } else {
        cache.pursuit.classList.add('hidden');
      }
    }
  }

  const ratio =
    state.wave !== 'cruise' && state.waveDuration > 0
      ? Math.max(0, Math.min(1, state.waveTimeLeft / state.waveDuration))
      : state.heatProgress;
  const tf = `scaleX(${ratio.toFixed(3)})`;
  if (cache.lastFill !== tf) {
    cache.lastFill = tf;
    cache.fill!.style.transform = tf;
  }
}
