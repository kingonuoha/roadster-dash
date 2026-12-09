import { isValidVehicle } from '../config/runtimeConfig';
import { gameStore } from '../state/gameStore';
import type { VehicleId } from '../types/game';
import { VEHICLE_ORDER } from '../vehicles/specs';
import { VEHICLE_CLASSES } from '../vehicles/vehicleClasses';

function applyButtonToggle(btn: Element, activeVeh: VehicleId): void {
  const btnVeh = btn.getAttribute('data-veh');
  const isOn = btnVeh
    ? btnVeh === activeVeh
    : btn.id === `veh-btn-${activeVeh}` || btn.id === `gar-veh-${activeVeh}`;

  btn.classList.toggle('on', isOn);
  const isRadio = btn.getAttribute('role') === 'radio' || btn.id.startsWith('gar-veh-');
  btn.setAttribute(isRadio ? 'aria-checked' : 'aria-pressed', String(isOn));
}

const SHOWCASE_TIERS: Record<VehicleId, { rank: string; title: string }> = {
  roadster: { rank: 'S-CLASS // HYPER', title: 'ROADSTER' },
  cybertruck: { rank: 'HEAVY-X // SIEGE', title: 'CYBERTRUCK' },
  robotaxi: { rank: 'FSD-AI // STEALTH', title: 'ROBOTAXI' }
};

function clampStat(val: number): number {
  return Math.max(40, Math.min(99, Math.round(val)));
}

function syncShowcaseTelemetry(activeVeh: VehicleId): void {
  const card = document.getElementById('menu-showcase-card');
  if (!card) return;

  const stats = gameStore.getActiveVehicleStats(activeVeh);
  const { profile } = stats;
  const meta = SHOWCASE_TIERS[activeVeh] ?? SHOWCASE_TIERS.roadster;

  card.style.setProperty('--showcase-accent', profile.ability.accentColor);

  const rankEl = document.getElementById('showcase-rank-badge');
  const nameEl = document.getElementById('showcase-veh-name');
  const skillEl = document.getElementById('showcase-skill-name');
  if (rankEl) rankEl.textContent = meta.rank;
  if (nameEl) nameEl.textContent = meta.title;
  if (skillEl) skillEl.textContent = profile.ability.name;

  const ratings = {
    speed: clampStat(72 + (stats.topSpeedMult - 0.94) * 105),
    agility: clampStat(56 + (1 / Math.max(0.65, stats.laneShiftMult) - 0.85) * 76 + (stats.jumpHeightMult - 0.85) * 28),
    nitro: clampStat(58 + (stats.airCapacity - 600) * 0.045 + (1 / stats.airCostMult - 0.9) * 52 + (stats.airRechargeMult - 0.95) * 18),
    impact: clampStat(50 + stats.maxHull * 9 + stats.slamShockwaveRadius * 1.9 + stats.pickupMagnetRadius * 2.2)
  };

  for (const [key, score] of Object.entries(ratings)) {
    const valEl = document.getElementById(`stat-val-${key}`);
    const barEl = document.getElementById(`stat-bar-${key}`);
    if (valEl) valEl.textContent = String(score);
    if (barEl) barEl.style.width = `${score}%`;
  }
}

function syncVehicleClassBar(activeVeh: VehicleId): void {
  const bar = document.getElementById('veh-class-bar');
  const tag = document.getElementById('veh-class-tag');
  const perk = document.getElementById('veh-class-perk');
  if (!bar || !tag || !perk) return;

  const profile = VEHICLE_CLASSES[activeVeh] ?? VEHICLE_CLASSES.roadster;
  bar.style.setProperty('--ability-accent', profile.ability.accentColor);
  tag.textContent = profile.className;
  perk.textContent = profile.ability.badge;
}

function syncVehicleButtons(activeVeh: VehicleId): void {
  syncVehicleClassBar(activeVeh);
  syncShowcaseTelemetry(activeVeh);

  const buttons = document.querySelectorAll('#vehicle-selector [data-veh], #garage-vehicles [data-veh]');
  if (buttons.length > 0) {
    buttons.forEach((btn) => applyButtonToggle(btn, activeVeh));
    return;
  }

  for (const prefix of ['veh-btn-', 'gar-veh-'] as const) {
    for (const v of VEHICLE_ORDER) {
      const el = document.getElementById(`${prefix}${v}`);
      if (el) applyButtonToggle(el, activeVeh);
    }
  }
}

export function initVehicleDock(): void {
  syncVehicleButtons(gameStore.activeVehicle);

  gameStore.events.on('vehicle:changed', ({ vehicle }) => {
    syncVehicleButtons(vehicle);
  });

  gameStore.events.on('tuning:changed', ({ vehicle }) => {
    if (vehicle === gameStore.activeVehicle) {
      syncShowcaseTelemetry(vehicle);
    }
  });

  const dockButtons = document.querySelectorAll<HTMLElement>(
    '#vehicle-selector [data-veh], #garage-vehicles [data-veh]'
  );

  if (dockButtons.length > 0) {
    dockButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const veh = btn.getAttribute('data-veh');
        if (isValidVehicle(veh)) {
          gameStore.setVehicle(veh, 'ui');
        }
      });
    });
  } else {
    for (const prefix of ['veh-btn-', 'gar-veh-'] as const) {
      for (const v of VEHICLE_ORDER) {
        const el = document.getElementById(`${prefix}${v}`);
        el?.addEventListener('click', () => gameStore.setVehicle(v, 'ui'));
      }
    }
  }
}
