import { isValidVehicle, STORAGE_KEYS } from '../config/runtimeConfig';
import type {
  EngineBridge,
  FleetTuning,
  GameEventMap,
  GameMode,
  GamePhase,
  StoryAuthUser,
  VehicleId,
  VehicleTuning
} from '../types/game';
import {
  computeVehicleStats,
  createDefaultFleetTuning,
  sanitizeFleetTuning,
  type ComputedVehicleStats
} from '../vehicles/vehicleClasses';
import { EventBus } from './eventBus';

function readStoredVehicle(): VehicleId {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.activeVehicle);
    if (isValidVehicle(raw)) return raw;
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
  return 'roadster';
}

function writeStoredVehicle(vehicle: VehicleId): void {
  try {
    localStorage.setItem(STORAGE_KEYS.activeVehicle, vehicle);
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

export class GameStore {
  readonly events = new EventBus<GameEventMap>();

  private _activeVehicle: VehicleId;
  private _phase: GamePhase = 'boot';
  private _bridge: EngineBridge | null = null;
  private _pendingVehicleSwap: VehicleId | null = null;
  private _fleetTuning: FleetTuning = createDefaultFleetTuning();
  private _storyUser: StoryAuthUser | null = null;
  private _gameMode: GameMode = 'arcade';

  constructor() {
    this._activeVehicle = readStoredVehicle();
    if (typeof window !== 'undefined') {
      window.__ROADSTER_VEHICLE = this._activeVehicle;
      window.switchVehicle = (veh: VehicleId) => this.setVehicle(veh, 'ui');
      window.__GARAGE_SYNC_VEHICLE = (veh: VehicleId) => this.syncVehicleFromEngine(veh);
    }
  }

  get activeVehicle(): VehicleId {
    return this._activeVehicle;
  }

  get phase(): GamePhase {
    return this._phase;
  }

  get isEngineReady(): boolean {
    return this._bridge !== null;
  }

  get fleetTuning(): FleetTuning {
    return this._fleetTuning;
  }

  get storyUser(): StoryAuthUser | null {
    return this._storyUser;
  }

  get isStoryAuthenticated(): boolean {
    return this._storyUser !== null;
  }

  get gameMode(): GameMode {
    return this._gameMode;
  }

  setStoryUser(user: StoryAuthUser | null): void {
    this._storyUser = user;
    if (user?.callsign && this._bridge?.syncPilotCallsign) {
      this._bridge.syncPilotCallsign(user.callsign);
    }
    this.events.emit('story:authChanged', { user });
  }

  setGameMode(mode: GameMode): void {
    const resolved: GameMode = mode === 'story' && this._storyUser ? 'story' : 'arcade';
    if (this._gameMode === resolved) return;
    this._gameMode = resolved;
    this.events.emit('story:modeChanged', { mode: resolved });
  }

  getActiveTuning(vehicle: VehicleId = this._activeVehicle): VehicleTuning {
    return this._fleetTuning[vehicle] ?? this._fleetTuning.roadster;
  }

  getActiveVehicleStats(vehicle: VehicleId = this._activeVehicle): ComputedVehicleStats {
    return computeVehicleStats(vehicle, this.getActiveTuning(vehicle));
  }

  setFleetTuning(raw: unknown): void {
    this._fleetTuning = sanitizeFleetTuning(raw);
    const veh = this._activeVehicle;
    this.events.emit('tuning:changed', {
      vehicle: veh,
      tuning: this.getActiveTuning(veh)
    });
    this._bridge?.syncTuning?.();
  }

  setVehicleTuning(vehicle: VehicleId, raw: unknown): void {
    const clean = sanitizeFleetTuning({ ...this._fleetTuning, [vehicle]: raw });
    this._fleetTuning = clean;
    this.events.emit('tuning:changed', {
      vehicle,
      tuning: this.getActiveTuning(vehicle)
    });
    this._bridge?.syncTuning?.();
  }

  setPhase(phase: GamePhase): void {
    if (this._phase === phase) return;
    this._phase = phase;
    this.events.emit('phase:changed', { phase });
  }

  /**
   * Registers the live 3D runtime bridge once the engine scene is initialized.
   * Deterministic replacement for legacy `setInterval` polling on `window.swapMenuCar`.
   */
  registerEngineBridge(bridge: EngineBridge): void {
    this._bridge = bridge;
    if (typeof window !== 'undefined') {
      window.swapMenuCar = (veh: VehicleId) => this.setVehicle(veh, 'engine');
    }

    const target = this._pendingVehicleSwap ?? this._activeVehicle;
    this._pendingVehicleSwap = null;
    if (target !== 'roadster') {
      bridge.swapVehicle(target);
    }
    if (this._storyUser?.callsign && bridge.syncPilotCallsign) {
      bridge.syncPilotCallsign(this._storyUser.callsign);
    }
    bridge.syncTuning?.();

    this.events.emit('engine:ready', { bridge });
  }

  setVehicle(nextRaw: unknown, source: 'init' | 'ui' | 'engine' = 'ui'): void {
    const next: VehicleId = isValidVehicle(nextRaw) ? nextRaw : 'roadster';
    this._activeVehicle = next;
    writeStoredVehicle(next);

    if (typeof window !== 'undefined') {
      window.__ROADSTER_VEHICLE = next;
    }

    if (this._bridge) {
      this._pendingVehicleSwap = null;
      this._bridge.swapVehicle(next);
    } else {
      this._pendingVehicleSwap = next;
    }

    this.events.emit('vehicle:changed', { vehicle: next, source });
  }

  syncVehicleFromEngine(vehRaw: unknown): void {
    const next: VehicleId = isValidVehicle(vehRaw) ? vehRaw : 'roadster';
    if (this._activeVehicle === next) return;
    this._activeVehicle = next;
    writeStoredVehicle(next);
    if (typeof window !== 'undefined') {
      window.__ROADSTER_VEHICLE = next;
    }
    this.events.emit('vehicle:changed', { vehicle: next, source: 'engine' });
  }

  openRankings(): void {
    if (this._bridge) {
      this._bridge.openRankings();
      return;
    }
    document.getElementById('ranking')?.classList.remove('hidden');
  }

  openHelp(): void {
    if (this._bridge) {
      this._bridge.openHelp();
      return;
    }
    document.getElementById('help-btn')?.click();
  }
}

export const gameStore = new GameStore();
