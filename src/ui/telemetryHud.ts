import type { TelemetryHudState } from '../types/game';

interface TelemetryNodes {
  root: HTMLElement | null;
  speed: HTMLElement | null;
  mode: HTMLElement | null;
  driftFill: HTMLElement | null;
  driftLabel: HTMLElement | null;
  streak: HTMLElement | null;
  lastKey: string;
  lastDrift: string;
}

const nodes: TelemetryNodes = {
  root: null,
  speed: null,
  mode: null,
  driftFill: null,
  driftLabel: null,
  streak: null,
  lastKey: '',
  lastDrift: '',
};

function ensureNodes(): boolean {
  if (!nodes.root) {
    nodes.root = document.getElementById('hud-telemetry');
    nodes.speed = document.getElementById('hud-tel-speed');
    nodes.mode = document.getElementById('hud-tel-mode');
    nodes.driftFill = document.getElementById('hud-tel-drift-fill');
    nodes.driftLabel = document.getElementById('hud-tel-drift-label');
    nodes.streak = document.getElementById('hud-tel-streak');
  }
  return Boolean(nodes.root && nodes.speed && nodes.mode && nodes.driftFill && nodes.driftLabel && nodes.streak);
}

export function updateTelemetryHud(tel: TelemetryHudState | null): void {
  if (!ensureNodes()) return;
  const root = nodes.root!;
  if (!tel) {
    if (nodes.lastKey !== 'hidden') {
      nodes.lastKey = 'hidden';
      root.classList.add('hidden');
    }
    return;
  }

  const mode = tel.shockwaveActive
    ? 'SHOCKWAVE'
    : tel.shockwaveReady
      ? '2×BOOST SW'
      : tel.boosting
        ? 'NITRO'
        : 'CRUISE';

  const driftTxt = tel.driftReady ? 'DRIFT READY' : tel.driftRatio > 0.04 ? 'DRIFTING' : 'DRIFT';
  const streakTxt = tel.streak >= 2 ? `TAKEDOWN ×${tel.streak}` : tel.takedowns > 0 ? `KO ${tel.takedowns}` : '';
  const key = `${tel.speedKmh}|${mode}|${driftTxt}|${streakTxt}|${tel.shockwaveActive}|${tel.shockwaveReady}|${tel.driftReady}`;

  if (nodes.lastKey !== key) {
    nodes.lastKey = key;
    root.classList.remove('hidden', 'sw-active', 'sw-ready', 'drift-ready', 'boosting');
    if (tel.shockwaveActive) root.classList.add('sw-active');
    else if (tel.shockwaveReady) root.classList.add('sw-ready');
    if (tel.driftReady) root.classList.add('drift-ready');
    if (tel.boosting) root.classList.add('boosting');

    nodes.speed!.textContent = `${tel.speedKmh}`;
    nodes.mode!.textContent = mode;
    nodes.driftLabel!.textContent = driftTxt;
    nodes.streak!.textContent = streakTxt;
    nodes.streak!.classList.toggle('hidden', !streakTxt);
  }

  const ratioStr = Math.max(0, Math.min(1, tel.driftRatio)).toFixed(3);
  if (nodes.lastDrift !== ratioStr) {
    nodes.lastDrift = ratioStr;
    nodes.driftFill!.style.transform = `scaleX(${ratioStr})`;
  }
}
