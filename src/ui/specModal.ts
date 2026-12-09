import { isValidVehicle } from '../config/runtimeConfig';
import { gameStore } from '../state/gameStore';
import type { VehicleId } from '../types/game';
import { VEHICLE_SPECS } from '../vehicles/specs';

function renderSpecModal(veh: VehicleId): void {
  const spec = VEHICLE_SPECS[veh] ?? VEHICLE_SPECS.cybertruck;
  const titleEl = document.getElementById('veh-modal-title');
  const imgEl = document.getElementById('veh-modal-img');
  const capEl = document.getElementById('veh-modal-caption');
  const gridEl = document.getElementById('veh-specs-grid');

  if (titleEl) titleEl.textContent = spec.title;
  if (imgEl) {
    imgEl.setAttribute('src', spec.img);
    imgEl.setAttribute('alt', spec.alt);
  }
  if (capEl) capEl.textContent = spec.caption;

  if (gridEl) {
    const items = spec.specs.map(([key, value]) => {
      const card = document.createElement('div');
      card.className = 'veh-spec-item';

      const kEl = document.createElement('span');
      kEl.className = 'spec-k';
      kEl.textContent = key;

      const vEl = document.createElement('span');
      vEl.className = 'spec-v';
      vEl.textContent = value;

      card.append(kEl, vEl);
      return card;
    });
    gridEl.replaceChildren(...items);
  }

  document.querySelectorAll('#veh-modal-tabs [data-spec-veh]').forEach((tab) => {
    const on = tab.getAttribute('data-spec-veh') === veh;
    tab.classList.toggle('on', on);
    tab.setAttribute('aria-selected', String(on));
  });
}

export function initSpecModal(): void {
  const specsBtn = document.getElementById('veh-specs-btn');
  const modal = document.getElementById('vehicle-modal');
  const closeBtn = document.getElementById('veh-modal-x');
  if (!modal) return;

  const openModal = (veh: VehicleId = 'cybertruck') => {
    renderSpecModal(veh);
    modal.classList.remove('hidden');
    gameStore.events.emit('specModal:open', { vehicle: veh });
  };

  const closeModal = () => {
    if (modal.classList.contains('hidden')) return;
    modal.classList.add('hidden');
    gameStore.events.emit('specModal:close', undefined);
  };

  specsBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    openModal('cybertruck');
  });

  document.getElementById('showcase-specs-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    openModal(gameStore.activeVehicle);
  });

  closeBtn?.addEventListener('click', closeModal);

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
      e.stopPropagation();
      closeModal();
    }
  });

  document.querySelectorAll('#veh-modal-tabs [data-spec-veh]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const specVeh = tab.getAttribute('data-spec-veh');
      if (isValidVehicle(specVeh)) {
        renderSpecModal(specVeh);
      }
    });
  });
}
