import './styles/base.css';
import './styles/vehicles.css';
import './styles/cockpit.css';

import { isCloudAuthMode } from './config/runtimeConfig';
import { registerServiceWorker } from './pwa/registerSw';
import { gameStore } from './state/gameStore';
import { initCockpitControls } from './ui/cockpitControls';
import { initImmersiveFeedback } from './ui/immersiveFeedback';
import { initLoadingScreen } from './ui/loadingScreen';
import { initSpecModal } from './ui/specModal';
import { initStoryAuthModal } from './ui/storyAuthModal';
import { initVehicleDock } from './ui/vehicleDock';

async function bootstrap(): Promise<void> {
  document.body.classList.toggle('local-mode', !isCloudAuthMode());

  initLoadingScreen();
  window.__loading?.(0.28);
  const runtimePromise = import('./engine/coreRuntime.js');

  initImmersiveFeedback();
  initVehicleDock();
  initSpecModal();
  initStoryAuthModal();
  initCockpitControls();
  registerServiceWorker();

  window.__loading?.(0.52);
  await runtimePromise;
  window.__loading?.(0.86);
  gameStore.setPhase('menu');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    void bootstrap();
  });
} else {
  void bootstrap();
}
