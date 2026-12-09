import { gameStore } from '../state/gameStore';

export function initCockpitControls(): void {
  // Prevent Space / Enter on top-right cockpit pills from accidentally launching a run
  document.querySelectorAll<HTMLElement>('.cockpit-pill-btn').forEach((btn) => {
    for (const evt of ['keydown', 'keyup'] as const) {
      btn.addEventListener(evt, (e: KeyboardEvent) => {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.stopPropagation();
        }
      });
    }
  });

  const rankBtn = document.getElementById('menu-rank-btn') as HTMLButtonElement | null;
  if (rankBtn) {
    rankBtn.addEventListener('click', () => {
      if (typeof rankBtn.onclick === 'function') return;
      const rankingModal = document.getElementById('ranking');
      if (rankingModal && !rankingModal.classList.contains('hidden')) return;
      gameStore.openRankings();
    });
  }

  const controlsGuideBtn = document.getElementById('controls-guide-btn');
  controlsGuideBtn?.addEventListener('click', () => {
    gameStore.openHelp();
  });
}
