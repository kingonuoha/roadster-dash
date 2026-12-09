import type {
  FleetTuning,
  TuningStatId,
  VehicleClassProfile,
  VehicleId,
  VehicleTuning
} from '../types/game';

export const VEHICLE_CLASSES: Record<VehicleId, VehicleClassProfile> = {
  roadster: {
    id: 'roadster',
    className: 'SPACEX HYPERCAR',
    topSpeedMult: 1.09,
    laneShiftMult: 0.82,
    jumpHeightMult: 1.14,
    hoverEnabled: true,
    airTricksEnabled: true,
    trickSpeedMult: 1.2,
    airCostMult: 0.82,
    airRechargeMult: 1.0,
    pickupMagnetRadius: 2.2,
    slamShockwaveRadius: 0,
    suspBounceMult: 0.78,
    maxHull: 2,
    ability: {
      id: 'cold_gas_overdrive',
      name: 'COLD-GAS OVERDRIVE',
      badge: '0.5s SNAP · HOVER · E/LB BURST',
      description: '0.52s supersonic launch, SpaceX hover (6.2m), flips, +9% top speed, & E/LB Vector Burst.',
      cooldownSec: 16,
      activeSec: 2.2,
      accentColor: '#00f0ff'
    }
  },
  cybertruck: {
    id: 'cybertruck',
    className: 'ARMORED BRAWLER',
    topSpeedMult: 0.97,
    laneShiftMult: 1.12,
    jumpHeightMult: 0.88,
    hoverEnabled: false,
    airTricksEnabled: false,
    trickSpeedMult: 0.92,
    airCostMult: 1.04,
    airRechargeMult: 0.95,
    pickupMagnetRadius: 2.0,
    slamShockwaveRadius: 9.5,
    suspBounceMult: 1.45,
    maxHull: 3,
    ability: {
      id: 'exoskeleton_armor',
      name: 'EXOSKETON RAM',
      badge: '3 HULL · CRAB-STEER · SLAM',
      description: '3 Hull pips, Brake+Steer 4WS Crab cut, 9.5m Slam shockwave, & E/LB Kinetic Ram.',
      cooldownSec: 24,
      activeSec: 3.2,
      accentColor: '#ff5a6a'
    }
  },
  robotaxi: {
    id: 'robotaxi',
    className: 'AUTONOMOUS TECH',
    topSpeedMult: 1.02,
    laneShiftMult: 0.9,
    jumpHeightMult: 0.82,
    hoverEnabled: false,
    airTricksEnabled: false,
    trickSpeedMult: 1.0,
    airCostMult: 0.84,
    airRechargeMult: 1.5,
    pickupMagnetRadius: 6.5,
    slamShockwaveRadius: 0,
    suspBounceMult: 0.65,
    maxHull: 2,
    ability: {
      id: 'fsd_auto_evade',
      name: 'FSD AUTOPILOT',
      badge: 'E/LB AUTO-MANUAL · 2.8x REGEN',
      description: 'Live [E/LB] Auto-Drive / Manual switch, 2.8x Brake Regen, 20s auto-evade & 6.5m magnet.',
      cooldownSec: 20,
      activeSec: 2.6,
      accentColor: '#4be8cf'
    }
  }
};

export interface TuningStatSpec {
  id: TuningStatId;
  label: string;
  shortDesc: string;
  maxLevel: number;
  prices: readonly number[];
  perLevelLabel: (level: number) => string;
}

export const TUNING_STATS: readonly TuningStatSpec[] = [
  {
    id: 'tank',
    label: 'AIR TANK CAPACITY',
    shortDesc: 'Expands compressed-air reserve (+40 L / tier)',
    maxLevel: 5,
    prices: [300, 600, 1000, 1600, 2400],
    perLevelLabel: (lv) => `${600 + lv * 40} L`
  },
  {
    id: 'thrusters',
    label: 'THRUSTER EFFICIENCY',
    shortDesc: 'Cuts boost, hover & trick air burn (-5% / tier)',
    maxLevel: 5,
    prices: [300, 600, 1000, 1600, 2400],
    perLevelLabel: (lv) => `-${lv * 5}% burn`
  },
  {
    id: 'drivetrain',
    label: 'PLAID DRIVETRAIN',
    shortDesc: 'Raises cruise & boost top speed (+2.5% / tier)',
    maxLevel: 5,
    prices: [350, 700, 1150, 1750, 2600],
    perLevelLabel: (lv) => `+${(lv * 2.5).toFixed(1)}% spd`
  }
];

export const TUNING_MAP: Record<TuningStatId, TuningStatSpec> = {
  tank: TUNING_STATS[0],
  thrusters: TUNING_STATS[1],
  drivetrain: TUNING_STATS[2]
};

export function createDefaultVehicleTuning(): VehicleTuning {
  return { tank: 0, thrusters: 0, drivetrain: 0 };
}

export function createDefaultFleetTuning(): FleetTuning {
  return {
    roadster: createDefaultVehicleTuning(),
    cybertruck: createDefaultVehicleTuning(),
    robotaxi: createDefaultVehicleTuning()
  };
}

export function sanitizeVehicleTuning(raw: unknown): VehicleTuning {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const clampLv = (val: unknown, max: number): number => {
    const n = Number(val);
    return Number.isInteger(n) && n >= 0 ? Math.min(max, n) : 0;
  };
  return {
    tank: clampLv(src.tank, TUNING_MAP.tank.maxLevel),
    thrusters: clampLv(src.thrusters, TUNING_MAP.thrusters.maxLevel),
    drivetrain: clampLv(src.drivetrain, TUNING_MAP.drivetrain.maxLevel)
  };
}

export function sanitizeFleetTuning(raw: unknown): FleetTuning {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    roadster: sanitizeVehicleTuning(src.roadster),
    cybertruck: sanitizeVehicleTuning(src.cybertruck),
    robotaxi: sanitizeVehicleTuning(src.robotaxi)
  };
}

export interface ComputedVehicleStats {
  profile: VehicleClassProfile;
  tuning: VehicleTuning;
  airCapacity: number;
  airCostMult: number;
  topSpeedMult: number;
  laneShiftMult: number;
  jumpHeightMult: number;
  hoverEnabled: boolean;
  airTricksEnabled: boolean;
  trickSpeedMult: number;
  airRechargeMult: number;
  pickupMagnetRadius: number;
  slamShockwaveRadius: number;
  suspBounceMult: number;
  maxHull: number;
}

export function computeVehicleStats(
  vehicle: VehicleId,
  tuning: VehicleTuning = createDefaultVehicleTuning()
): ComputedVehicleStats {
  const profile = VEHICLE_CLASSES[vehicle] ?? VEHICLE_CLASSES.roadster;
  const clean = sanitizeVehicleTuning(tuning);
  return {
    profile,
    tuning: clean,
    airCapacity: 600 + clean.tank * 40,
    airCostMult: Math.max(0.55, profile.airCostMult * (1 - clean.thrusters * 0.05)),
    topSpeedMult: profile.topSpeedMult * (1 + clean.drivetrain * 0.025),
    laneShiftMult: profile.laneShiftMult,
    jumpHeightMult: profile.jumpHeightMult,
    hoverEnabled: profile.hoverEnabled,
    airTricksEnabled: profile.airTricksEnabled,
    trickSpeedMult: profile.trickSpeedMult,
    airRechargeMult: profile.airRechargeMult,
    pickupMagnetRadius: profile.pickupMagnetRadius,
    slamShockwaveRadius: profile.slamShockwaveRadius,
    suspBounceMult: profile.suspBounceMult,
    maxHull: profile.maxHull
  };
}
