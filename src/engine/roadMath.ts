/**
 * Analytic C1 highway geometry helpers shared across road mesh sculpting,
 * traffic/pickup/hazard placement, Ghost Rivals, camera framing, and player physics.
 */

export const ROAD_WIDEN = {
  widenStart: 5000,
  widenEnd: 5200,
  width: 12,
  extraWidth: 6.8,
} as const;

export const LANES_NARROW = [-3.4, 0, 3.4] as const;
export const LANES_WIDE = [-6.8, -3.4, 0, 3.4, 6.8] as const;

export function roadFade(d: number): number {
  const t = Math.max(0, Math.min(1, (d - 260) / 300));
  return t * t * (3 - 2 * t);
}

/** Elevated rolling highway centerline height (>= 0m so terrain y <= 0 never clips). */
export function roadY(d: number): number {
  const f = roadFade(d);
  if (f <= 0) return 0;
  const wave = 3.6 * (1 - Math.cos(d * 0.0105)) + 1.85 * (1 - Math.cos(d * 0.0215 + 1.1));
  return f * (0.68 + wave * 0.64);
}

/** Lateral superelevation banking angle in radians. */
export function roadBank(d: number): number {
  const f = roadFade(d);
  return f <= 0 ? 0 : f * (0.052 * Math.sin(d * 0.0082 + 0.6));
}

export function roadSlope(d: number): number {
  return roadY(d + 0.5) - roadY(d - 0.5);
}

export function roadCurv(d: number): number {
  return roadY(d + 1) - 2 * roadY(d) + roadY(d - 1);
}

export function surfaceY(d: number, x = 0): number {
  return roadY(d) + x * roadBank(d);
}

export function roadLanesFor(d: number): readonly number[] {
  return d >= ROAD_WIDEN.widenEnd ? LANES_WIDE : LANES_NARROW;
}
