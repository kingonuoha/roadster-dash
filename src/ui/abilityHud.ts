import type { AbilityHudState } from '../types/game';

interface CachedNodes {
  root: HTMLElement | null;
  name: HTMLElement | null;
  state: HTMLElement | null;
  fill: HTMLElement | null;
  lastKey: string;
  lastFill: string;
}

const cache: CachedNodes = {
  root: null,
  name: null,
  state: null,
  fill: null,
  lastKey: '',
  lastFill: ''
};

function ensureNodes(): boolean {
  if (!cache.root) {
    cache.root = document.getElementById('hud-ability');
    cache.name = document.getElementById('hud-ability-name');
    cache.state = document.getElementById('hud-ability-state');
    cache.fill = document.getElementById('hud-ability-fill');
  }
  return Boolean(cache.root && cache.name && cache.state && cache.fill);
}

export function updateAbilityHud(ability: AbilityHudState | null): void {
  if (!ensureNodes()) return;
  const root = cache.root!;
  if (!ability) {
    if (cache.lastKey !== 'hidden') {
      cache.lastKey = 'hidden';
      root.classList.add('hidden');
    }
    return;
  }

  const stateLabel =
    ability.modeLabel
      ? ability.modeLabel
      : ability.status === 'ready'
        ? 'READY [E]'
        : ability.status === 'active'
          ? 'ACTIVE'
          : `${Math.ceil(ability.cooldownLeft)}s`;

  const maxHull = ability.maxHull ?? 0;
  const hull = Math.max(0, Math.min(maxHull, ability.hull ?? maxHull));
  const hullPips = maxHull > 0 ? ` · ${'◆'.repeat(hull)}${'◇'.repeat(maxHull - hull)}` : '';
  const draftTag = ability.shockwave
    ? ' · SHOCKWAVE'
    : (ability.drafting ?? 0) >= 0.35
      ? ' · DRAFT'
      : (ability.drifting ?? 0) > 0.08
        ? ' · DRIFT'
        : ability.braking
          ? ' · BRAKE'
          : '';

  const key = `${ability.vehicle}|${ability.name}|${ability.status}|${stateLabel}|${ability.accentColor}|${hullPips}|${draftTag}|${Boolean(ability.toggleable)}`;
  if (cache.lastKey !== key) {
    cache.lastKey = key;
    root.classList.remove('hidden', 'ready', 'recharging', 'active', 'toggleable');
    root.classList.add(ability.status);
    if (ability.toggleable) root.classList.add('toggleable');
    root.style.setProperty('--ability-accent', ability.accentColor);
    cache.name!.textContent = `${ability.name}${hullPips}${draftTag}`;
    cache.state!.textContent = stateLabel;
  }

  const clamped = Math.max(0, Math.min(1, ability.ratio));
  const transformVal = `scaleX(${clamped.toFixed(3)})`;
  if (cache.lastFill !== transformVal) {
    cache.lastFill = transformVal;
    cache.fill!.style.transform = transformVal;
  }
}
