import type { ContractHudState } from '../types/game';

interface CachedContractNodes {
  root: HTMLElement | null;
  title: HTMLElement | null;
  progress: HTMLElement | null;
  desc: HTMLElement | null;
  fill: HTMLElement | null;
  lastKey: string;
  lastFill: string;
}

const cache: CachedContractNodes = {
  root: null,
  title: null,
  progress: null,
  desc: null,
  fill: null,
  lastKey: '',
  lastFill: ''
};

function ensureNodes(): boolean {
  if (!cache.root) {
    cache.root = document.getElementById('hud-contract');
    cache.title = document.getElementById('hud-contract-title');
    cache.progress = document.getElementById('hud-contract-progress');
    cache.desc = document.getElementById('hud-contract-desc');
    cache.fill = document.getElementById('hud-contract-fill');
  }
  return Boolean(cache.root && cache.title && cache.progress && cache.desc && cache.fill);
}

/** Updates the live mid-run Risk Contract HUD widget cleanly without layout thrash. */
export function updateContractHud(contract: ContractHudState | null): void {
  if (!ensureNodes()) return;
  const root = cache.root!;
  if (!contract) {
    if (cache.lastKey !== 'hidden') {
      cache.lastKey = 'hidden';
      root.classList.add('hidden');
    }
    return;
  }

  const secs = Math.max(0, Math.ceil(contract.timeLeft));
  const progStr = `${contract.progress}/${contract.target} · ${secs}s`;
  const key = `${contract.id}|${contract.title}|${progStr}|${contract.rewardCoins}|${contract.accentColor}`;

  if (cache.lastKey !== key) {
    cache.lastKey = key;
    root.classList.remove('hidden');
    root.style.setProperty('--contract-accent', contract.accentColor);
    cache.title!.textContent = `${contract.title} · +${contract.rewardCoins}C`;
    cache.progress!.textContent = progStr;
    cache.desc!.textContent = contract.desc;
  }

  const ratio = contract.duration > 0 ? Math.max(0, Math.min(1, contract.timeLeft / contract.duration)) : 0;
  const tf = `scaleX(${ratio.toFixed(3)})`;
  if (cache.lastFill !== tf) {
    cache.lastFill = tf;
    cache.fill!.style.transform = tf;
  }
}
