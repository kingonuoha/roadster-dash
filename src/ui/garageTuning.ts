import type { TuningStatId, VehicleId, VehicleTuning } from '../types/game';
import {
  computeVehicleStats,
  TUNING_STATS,
  VEHICLE_CLASSES
} from '../vehicles/vehicleClasses';

export interface GarageTuneRenderOptions {
  container: HTMLElement;
  vehicle: VehicleId;
  coins: number;
  tuning: VehicleTuning;
  busy: boolean;
  onUpgrade: (vehicle: VehicleId, stat: TuningStatId) => void;
}

export function renderGarageClassBadge(container: HTMLElement | null, vehicle: VehicleId): void {
  if (!container) return;
  const profile = VEHICLE_CLASSES[vehicle] ?? VEHICLE_CLASSES.roadster;
  container.style.setProperty('--ability-accent', profile.ability.accentColor);

  const header = document.createElement('div');
  header.className = 'gcb-head';

  const cls = document.createElement('span');
  cls.className = 'gcb-class';
  cls.textContent = profile.className;

  const badge = document.createElement('span');
  badge.className = 'gcb-ability';
  badge.textContent = profile.ability.name;

  header.append(cls, badge);

  const desc = document.createElement('div');
  desc.className = 'gcb-desc';
  desc.textContent = profile.ability.description;

  container.replaceChildren(header, desc);
}

export function renderGarageTunePanel({
  container,
  vehicle,
  coins,
  tuning,
  busy,
  onUpgrade
}: GarageTuneRenderOptions): void {
  const stats = computeVehicleStats(vehicle, tuning);
  const cards = TUNING_STATS.map((spec) => {
    const level = stats.tuning[spec.id] ?? 0;
    const isMax = level >= spec.maxLevel;
    const nextPrice = isMax ? 0 : spec.prices[level];
    const canAfford = !isMax && coins >= nextPrice;

    const card = document.createElement('div');
    card.className = `tune-card${isMax ? ' maxed' : ''}`;

    const top = document.createElement('div');
    top.className = 'tune-top';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'tune-title-wrap';

    const title = document.createElement('span');
    title.className = 'tune-title';
    title.textContent = spec.label;

    const val = document.createElement('span');
    val.className = 'tune-val mono';
    val.textContent = `LV ${level}/${spec.maxLevel} · ${spec.perLevelLabel(level)}`;

    titleWrap.append(title, val);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tune-btn${isMax ? ' maxed' : ''}`;
    btn.disabled = busy || isMax || !canAfford;

    if (isMax) {
      btn.textContent = 'MAX';
    } else {
      const labelSpan = document.createElement('span');
      labelSpan.textContent = `${nextPrice.toLocaleString('en-US')}`;
      const coinSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      coinSvg.setAttribute('class', 'coin');
      coinSvg.setAttribute('aria-hidden', 'true');
      const useEl = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      useEl.setAttribute('href', '#i-coin');
      coinSvg.appendChild(useEl);
      btn.append(coinSvg, labelSpan);
      btn.onclick = () => onUpgrade(vehicle, spec.id);
    }

    top.append(titleWrap, btn);

    const desc = document.createElement('div');
    desc.className = 'tune-desc';
    desc.textContent = spec.shortDesc;

    const pips = document.createElement('div');
    pips.className = 'tune-pips';
    for (let i = 0; i < spec.maxLevel; i++) {
      const pip = document.createElement('span');
      pip.className = `tune-pip${i < level ? ' on' : ''}`;
      pips.appendChild(pip);
    }

    card.append(top, desc, pips);
    return card;
  });

  container.replaceChildren(...cards);
}
