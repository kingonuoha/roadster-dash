import type { RunHighlightsState, SetPieceHudState } from '../types/game';

interface CachedSetPieceNodes {
  root: HTMLElement | null;
  badge: HTMLElement | null;
  title: HTMLElement | null;
  dist: HTMLElement | null;
  sub: HTMLElement | null;
  lanes: HTMLElement | null;
  fill: HTMLElement | null;
  lastKey: string;
  lastFill: string;
}

const spCache: CachedSetPieceNodes = {
  root: null,
  badge: null,
  title: null,
  dist: null,
  sub: null,
  lanes: null,
  fill: null,
  lastKey: '',
  lastFill: '',
};

let cyberTimer: number | null = null;
let skimTimer: number | null = null;
let latestHighlights: RunHighlightsState | null = null;
let xShareBound = false;

function ensureSetPieceNodes(): boolean {
  if (!spCache.root && typeof document !== 'undefined') {
    spCache.root = document.getElementById('hud-setpiece');
    spCache.badge = document.getElementById('hud-sp-badge');
    spCache.title = document.getElementById('hud-sp-title');
    spCache.dist = document.getElementById('hud-sp-dist');
    spCache.sub = document.getElementById('hud-sp-sub');
    spCache.lanes = document.getElementById('hud-sp-lanes');
    spCache.fill = document.getElementById('hud-sp-fill');
  }
  return Boolean(
    spCache.root && spCache.badge && spCache.title && spCache.dist && spCache.sub && spCache.lanes && spCache.fill
  );
}

/** Updates the top-center tactical radar strip for Booster Drops & Hyperloop tunnels. */
export function updateSetPieceHud(state: SetPieceHudState | null): void {
  if (!ensureSetPieceNodes()) return;
  const root = spCache.root!;
  if (!state) {
    if (spCache.lastKey !== 'hidden') {
      spCache.lastKey = 'hidden';
      root.classList.add('hidden');
    }
    return;
  }

  const key = `${state.kind}|${state.badge}|${state.title}|${state.subtitle}|${state.distanceLeft}|${state.targetLaneIndex}|${state.laneCount}|${state.accentColor}`;
  if (spCache.lastKey !== key) {
    spCache.lastKey = key;
    root.classList.remove('hidden');
    root.style.setProperty('--sp-accent', state.accentColor);
    spCache.badge!.textContent = state.badge;
    spCache.title!.textContent = state.title;
    spCache.dist!.textContent = `${state.distanceLeft}M`;
    spCache.sub!.textContent = state.subtitle;

    const laneWrap = spCache.lanes!;
    if (laneWrap.childElementCount !== state.laneCount) {
      laneWrap.replaceChildren();
      for (let i = 0; i < state.laneCount; i++) {
        laneWrap.appendChild(document.createElement('i'));
      }
    }
    const pips = laneWrap.children;
    for (let i = 0; i < pips.length; i++) {
      pips[i].classList.toggle('hot', i === state.targetLaneIndex);
    }
  }

  const tf = `scaleX(${Math.max(0, Math.min(1, state.progress)).toFixed(3)})`;
  if (spCache.lastFill !== tf) {
    spCache.lastFill = tf;
    spCache.fill!.style.transform = tf;
  }
}

/** Flashes stylized cracked polymer glass overlay when Armor / Shield absorbs an impact. */
export function triggerCyberglassOverlay(durationMs = 2100): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('hud-cyberglass');
  if (!el) return;
  el.classList.remove('hidden');
  if (cyberTimer !== null) clearTimeout(cyberTimer);
  cyberTimer = window.setTimeout(() => {
    el.classList.add('hidden');
    cyberTimer = null;
  }, durationMs);
}

/** Triggers scorching amber thermal flash when skimming past a landing Falcon booster plume. */
export function triggerBoosterSkimFx(): void {
  if (typeof document === 'undefined') return;
  document.body.classList.remove('fx-booster-skim');
  void document.body.offsetWidth;
  document.body.classList.add('fx-booster-skim');
  if (skimTimer !== null) clearTimeout(skimTimer);
  skimTimer = window.setTimeout(() => {
    document.body.classList.remove('fx-booster-skim');
    skimTimer = null;
  }, 560);
}

function computePilotTier(h: RunHighlightsState): { label: string; isStarman: boolean } {
  const ops = h.boosterSkims + h.hyperloopsCleared + (h.starlinkPods || 0);
  if (h.distanceM >= 5500 || (h.peakHeat >= 5 && ops >= 3)) {
    return { label: 'ORBITAL STARMAN CLASS', isStarman: true };
  }
  if (h.distanceM >= 2800 || h.peakHeat >= 4 || ops >= 2) {
    return { label: 'LUDICROUS SPEC ACE', isStarman: false };
  }
  if (h.distanceM >= 1200 || h.peakHeat >= 2) {
    return { label: 'HYPERLOOP RUNNER', isStarman: false };
  }
  return { label: 'SECTOR CHALLENGER', isStarman: false };
}

function formatXHighlight(h: RunHighlightsState): string {
  const vehName =
    h.vehicle === 'cybertruck' ? 'Cybertruck' : h.vehicle === 'robotaxi' ? 'Robotaxi' : 'Roadster';
  const tier = computePilotTier(h).label;
  const feats: string[] = [];
  if (h.boosterSkims > 0) feats.push(`Skimmed ${h.boosterSkims} Falcon Booster${h.boosterSkims > 1 ? 's' : ''}`);
  if (h.hyperloopsCleared > 0) feats.push(`Blasted ${h.hyperloopsCleared} Hyperloop Tunnel${h.hyperloopsCleared > 1 ? 's' : ''}`);
  if ((h.starlinkPods || 0) > 0) feats.push(`Caught ${h.starlinkPods} Starlink Pod${(h.starlinkPods || 0) > 1 ? 's' : ''}`);
  if (h.takedowns > 0) feats.push(`${h.takedowns} Takedowns`);
  const featStr = feats.length ? ` | ${feats.join(' · ')}` : '';
  return `[${tier}] Clocked ${h.peakSpeedKmh} km/h & ${h.distanceM.toLocaleString('en-US')}m (${h.score.toLocaleString('en-US')} pts, Heat ★${h.peakHeat}) in the ${vehName}${featStr} on Tesla-Dash! @elonmusk`;
}

/** Updates Game Over run highlight chips and binds 1-click X highlight copy action. */
export function updateGameOverHighlights(stats: RunHighlightsState | null): void {
  if (typeof document === 'undefined') return;
  latestHighlights = stats;
  const wrap = document.getElementById('go-highlights');
  const tierEl = document.getElementById('go-class-tier');
  const xBtn = document.getElementById('go-x-share');
  if (!wrap) return;

  if (!stats) {
    wrap.classList.add('hidden');
    tierEl?.classList.add('hidden');
    return;
  }

  wrap.classList.remove('hidden');
  if (tierEl) {
    const tier = computePilotTier(stats);
    tierEl.textContent = tier.label;
    tierEl.classList.remove('hidden', 'starman');
    if (tier.isStarman) tierEl.classList.add('starman');
  }
  const heatEl = document.getElementById('go-hl-heat');
  const speedEl = document.getElementById('go-hl-speed');
  const tkEl = document.getElementById('go-hl-takedowns');
  const opsEl = document.getElementById('go-hl-ops');
  if (heatEl) heatEl.textContent = `★${stats.peakHeat}`;
  if (speedEl) speedEl.textContent = `${stats.peakSpeedKmh} KM/H`;
  if (tkEl) tkEl.textContent = String(stats.takedowns);
  if (opsEl) opsEl.textContent = String(stats.boosterSkims + stats.hyperloopsCleared + (stats.starlinkPods || 0));

  if (xBtn && !xShareBound) {
    xShareBound = true;
    xBtn.addEventListener('click', async () => {
      if (!latestHighlights) return;
      const text = formatXHighlight(latestHighlights);
      try {
        await navigator.clipboard?.writeText(text);
        const toast = document.getElementById('toast');
        if (toast) {
          toast.textContent = 'Copied X highlight to clipboard!';
          toast.classList.add('show');
          window.setTimeout(() => toast.classList.remove('show'), 2200);
        }
      } catch {
        // Ignore clipboard denial on restricted origins
      }
    });
  }
}
