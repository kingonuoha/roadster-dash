import type { RuntimeConfig, VehicleId } from '../types/game';

export const STORAGE_KEYS = {
  activeVehicle: 'roadster_vehicle',
  localSave: 'rdstr_cyber_save_v2',
  pilotNameLegacy: 'rdstr_pilot_name'
} as const;

export const VALID_VEHICLES: ReadonlySet<VehicleId> = new Set<VehicleId>([
  'roadster',
  'cybertruck',
  'robotaxi'
]);

export function isValidVehicle(value: unknown): value is VehicleId {
  return typeof value === 'string' && VALID_VEHICLES.has(value as VehicleId);
}

const DEFAULT_CONFIG: RuntimeConfig = {
  mode: 'local',
  supabaseUrl: 'https://xjvmixiqxaqcvqeuuvvw.supabase.co',
  supabaseKey: 'sb_publishable_Cax10hTl6QQbJcfvXPnweA_pfhQWsQN',
  googleClientId: ''
};

export function getRuntimeConfig(): RuntimeConfig {
  const winCfg = (typeof window !== 'undefined' && window.__ROADSTER_CONFIG__) || {};
  return {
    mode: winCfg.mode === 'cloud' ? 'cloud' : DEFAULT_CONFIG.mode,
    supabaseUrl: winCfg.supabaseUrl || DEFAULT_CONFIG.supabaseUrl,
    supabaseKey: winCfg.supabaseKey || DEFAULT_CONFIG.supabaseKey,
    googleClientId: winCfg.googleClientId || DEFAULT_CONFIG.googleClientId
  };
}

export function isCloudAuthMode(): boolean {
  const cfg = getRuntimeConfig();
  return Boolean(
    cfg.mode === 'cloud' &&
      cfg.googleClientId &&
      typeof navigator !== 'undefined' &&
      navigator.onLine
  );
}
