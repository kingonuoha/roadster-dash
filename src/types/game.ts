export type VehicleId = 'roadster' | 'cybertruck' | 'robotaxi';

export type GamePhase =
  | 'boot'
  | 'menu'
  | 'start'
  | 'game'
  | 'paused'
  | 'revive'
  | 'over'
  | 'resuming';

export type RuntimeMode = 'local' | 'cloud';

export type TuningStatId = 'tank' | 'thrusters' | 'drivetrain';

export type VehicleTuning = Record<TuningStatId, number>;

export type FleetTuning = Record<VehicleId, VehicleTuning>;

export interface VehicleClassAbility {
  id: 'cold_gas_overdrive' | 'exoskeleton_armor' | 'fsd_auto_evade';
  name: string;
  badge: string;
  description: string;
  cooldownSec: number;
  activeSec?: number;
  accentColor: string;
}

export interface VehicleClassProfile {
  id: VehicleId;
  className: string;
  topSpeedMult: number;
  laneShiftMult: number;
  jumpHeightMult: number;
  hoverEnabled: boolean;
  airTricksEnabled: boolean;
  trickSpeedMult: number;
  airCostMult: number;
  airRechargeMult: number;
  pickupMagnetRadius: number;
  slamShockwaveRadius: number;
  suspBounceMult: number;
  maxHull: number;
  ability: VehicleClassAbility;
}

export interface RuntimeConfig {
  mode: RuntimeMode;
  supabaseUrl: string;
  supabaseKey: string;
  googleClientId: string;
}

export interface VehicleHitbox {
  hw: number;
  hl: number;
  height: number;
}

export interface VehicleSpec {
  id: VehicleId;
  label: string;
  defaultPlate: string;
  title: string;
  img: string;
  alt: string;
  caption: string;
  hitbox: VehicleHitbox;
  specs: ReadonlyArray<readonly [label: string, value: string]>;
}

export interface VehicleWheelOptions {
  style: string;
  spoke: string;
  insert: string;
  lip?: string;
  metalness: number;
  roughness: number;
}

export interface VehicleTintOptions {
  color: string;
  metalness: number;
}

export interface VehicleRig {
  group: unknown;
  body: unknown;
  wheels: Array<{
    wheel: { position: { x: number }; rotation: { y: number; z: number } };
    spin: { rotation: { x: number } };
    front: boolean;
    radius?: number;
  }>;
  nozzles: Record<string, unknown>;
  materials: Record<string, unknown>;
  shieldSurfaces: unknown[];
  plumes: Record<string, unknown>;
  __vehicleType: VehicleId;
  readonly wingT: number;
  setWing(value: number): void;
  setTaillight(intensity: number): void;
  setNozzleGlow(id: string, intensity: number): void;
  setPlate(text: string): void;
  setWheel(opts: VehicleWheelOptions): void;
  setTint(opts: VehicleTintOptions): void;
  setBoostColor(color: string): void;
  setNeon(color?: string | null): void;
  setFrontNeon(visible: boolean): void;
}

export type GameMode = 'arcade' | 'story';

export interface StoryProgress {
  unlockedChapter: number;
  completedChapters: number[];
  keys: string[];
  defeatedRivals: string[];
  totalStoryRuns: number;
  updatedAt: string | null;
}

export interface StoryAuthUser {
  id: string;
  callsign: string;
  email: string;
  createdAt: string;
  lastLoginAt: string;
  storyProgress: StoryProgress;
}

export interface EngineBridge {
  swapVehicle(vehicle: VehicleId): void;
  openRankings(): void;
  openHelp(): void;
  syncTuning?(): void;
  syncPilotCallsign?(callsign: string): void;
}

export interface AbilityHudState {
  vehicle: VehicleId;
  name: string;
  status: 'ready' | 'recharging' | 'active';
  ratio: number;
  cooldownLeft: number;
  accentColor: string;
  hull?: number;
  maxHull?: number;
  drafting?: number;
  drifting?: number;
  shockwave?: boolean;
  braking?: boolean;
  modeLabel?: string;
  toggleable?: boolean;
}

export interface ContractHudState {
  id: string;
  title: string;
  desc: string;
  progress: number;
  target: number;
  timeLeft: number;
  duration: number;
  rewardCoins: number;
  accentColor: string;
}

export interface TelemetryHudState {
  speedKmh: number;
  driftRatio: number;
  driftReady: boolean;
  shockwaveReady: boolean;
  shockwaveActive: boolean;
  boosting: boolean;
  takedowns: number;
  streak: number;
}

export type EndlessWaveKind =
  | 'cruise'
  | 'mars_gravity'
  | 'hyperloop_surge'
  | 'mach_overdrive';

export interface DirectorHudState {
  heatLevel: number;
  heatProgress: number;
  wave: EndlessWaveKind;
  waveLabel: string;
  waveSub: string;
  waveTimeLeft: number;
  waveDuration: number;
  scoreMult: number;
  accentColor: string;
  gatePending: boolean;
  pursuitDistM: number | null;
}

export type SetPieceKind =
  | 'booster_drop'
  | 'hyperloop_tunnel'
  | 'starlink_grid'
  | 'solar_overpass';

export interface SetPieceHudState {
  kind: SetPieceKind;
  title: string;
  subtitle: string;
  badge: string;
  progress: number;
  distanceLeft: number;
  accentColor: string;
  targetLaneIndex: number;
  laneCount: number;
  active: boolean;
}

export interface RunHighlightsState {
  peakHeat: number;
  peakSpeedKmh: number;
  takedowns: number;
  boosterSkims: number;
  hyperloopsCleared: number;
  starlinkPods?: number;
  overpassNodes?: number;
  distanceM: number;
  score: number;
  vehicle: VehicleId;
}

export interface GameEventMap {
  'vehicle:changed': { vehicle: VehicleId; source: 'init' | 'ui' | 'engine' };
  'phase:changed': { phase: GamePhase };
  'engine:ready': { bridge: EngineBridge };
  'tuning:changed': { vehicle: VehicleId; tuning: VehicleTuning };
  'specModal:open': { vehicle: VehicleId };
  'specModal:close': undefined;
  'story:authChanged': { user: StoryAuthUser | null };
  'story:modeChanged': { mode: GameMode };
}

declare global {
  interface Window {
    __ROADSTER_CONFIG__?: Partial<RuntimeConfig>;
    __ROADSTER_VEHICLE?: VehicleId;
    __GARAGE_SYNC_VEHICLE?: (veh: VehicleId) => void;
    swapMenuCar?: (veh: VehicleId) => void;
    switchVehicle?: (veh: VehicleId) => void;
    __MENU_SCENE?: unknown;
    __GAME_PLAYER?: { setVehicle?: (veh?: VehicleId) => void };
    __loading?: (progress: number) => void;
    __loadingDone?: (onHide: () => void) => void;
    google?: {
      accounts?: {
        id?: {
          initialize(opts: Record<string, unknown>): void;
          prompt(): void;
          cancel(): void;
        };
      };
    };
  }
}
