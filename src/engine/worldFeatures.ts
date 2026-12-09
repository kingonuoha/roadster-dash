/* eslint-disable @typescript-eslint/no-explicit-any */
import { roadBank, roadLanesFor, roadSlope, surfaceY } from './roadMath.ts';

export interface RivalSpec {
  name: string;
  dist: number;
  model: string;
  coins: number;
  pts: number;
  color: string;
}

export const RIVAL_LADDER: RivalSpec[] = [
  { name: 'SCOUT_ZERO', dist: 650, model: 'coupe', coins: 80, pts: 400, color: '#38bdf8' },
  { name: 'NEO_HAWK', dist: 1900, model: 'coupe', coins: 150, pts: 750, color: '#4be8cf' },
  { name: 'FALCON_HEAVY', dist: 3600, model: 'suv', coins: 220, pts: 1100, color: '#ff7a45' },
  { name: 'CYBERBEAST', dist: 5450, model: 'pickup', coins: 320, pts: 1600, color: '#ff4d6d' },
  { name: 'STARMAN', dist: 7800, model: 'coupe', coins: 500, pts: 2500, color: '#ffd34a' },
];

export type HazardKind = 'boostPad' | 'jumpRamp' | 'oilSlick';

export interface HazardItem {
  kind: HazardKind;
  x: number;
  z: number;
  hl: number;
  hw: number;
  hit: boolean;
  launched: boolean;
  gy: number;
  mesh: any;
}

/**
 * Pooled on-track interactive zones (Turbo Pads, Neon Launch Ramps, Oil Slicks)
 * aligned dynamically with 3D road elevation and banking.
 */
export class TrackHazards {
  scene: any;
  THREE: any;
  group: any;
  list: HazardItem[] = [];
  pool: Record<string, any[]> = {};
  nextD = 440;
  seed = 1;

  constructor(scene: any, THREE: any) {
    this.scene = scene;
    this.THREE = THREE;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.reset(0);
  }

  rand(): number {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  makeMesh(kind: HazardKind): any {
    const T = this.THREE;
    const g = new T.Group();
    if (kind === 'boostPad') {
      const base = new T.Mesh(
        new T.PlaneGeometry(2.35, 4.2).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({
          color: 0x0ff7ff,
          transparent: true,
          opacity: 0.68,
          depthWrite: false,
          blending: T.AdditiveBlending,
          toneMapped: false,
        })
      );
      base.position.y = 0.028;
      g.add(base);
      for (const k of [-1.1, 0, 1.1]) {
        const chev = new T.Mesh(
          new T.PlaneGeometry(1.85, 0.34).rotateX(-Math.PI / 2),
          new T.MeshBasicMaterial({
            color: 0x67f2ff,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
            blending: T.AdditiveBlending,
            toneMapped: false,
          })
        );
        chev.position.set(0, 0.038, k);
        g.add(chev);
      }
    } else if (kind === 'jumpRamp') {
      const geo = new T.BoxGeometry(2.5, 0.28, 5.6);
      const pa = geo.attributes.position;
      for (let k = 0; k < pa.count; k++) {
        const pz = pa.getZ(k);
        const u = Math.max(0, Math.min(1, (2.8 - pz) / 5.6));
        pa.setY(k, pa.getY(k) + u * 1.42);
      }
      geo.computeVertexNormals();
      const ramp = new T.Mesh(
        geo,
        new T.MeshStandardMaterial({ color: 0x283bd4, roughness: 0.45, metalness: 0.55 })
      );
      ramp.position.y = 0.14;
      g.add(ramp);
      const railGeo = new T.BoxGeometry(0.18, 0.08, 5.5);
      const railMat = new T.MeshBasicMaterial({ color: 0xffc400, toneMapped: false });
      for (const sx of [-1.12, 1.12]) {
        const strip = new T.Mesh(railGeo, railMat);
        strip.position.set(sx, 0.75, 0);
        strip.rotation.x = 0.248;
        g.add(strip);
      }
    } else {
      const oil = new T.Mesh(
        new T.CylinderGeometry(1.35, 1.35, 0.02, 24).scale(1, 1, 1.9),
        new T.MeshStandardMaterial({
          color: 0x0f121a,
          roughness: 0.06,
          metalness: 0.92,
          emissive: 0x18021c,
          emissiveIntensity: 0.38,
        })
      );
      oil.position.y = 0.018;
      g.add(oil);
    }
    return g;
  }

  get(kind: HazardKind): any {
    const p = this.pool[kind] || (this.pool[kind] = []);
    const m = p.pop() || this.makeMesh(kind);
    m.visible = true;
    this.group.add(m);
    return m;
  }

  reset(d = 0): void {
    for (const h of this.list) {
      this.group.remove(h.mesh);
      (this.pool[h.kind] || (this.pool[h.kind] = [])).push(h.mesh);
    }
    this.list.length = 0;
    this.nextD = Math.max(440, d + 150);
  }

  update(dt: number, dist: number, spd: number): void {
    if (dist + 170 >= this.nextD) {
      const lanes = roadLanesFor(this.nextD).filter((x) => !(this.nextD >= 5400 && x < -6));
      const lx = lanes[Math.floor(this.rand() * lanes.length)];
      const r = this.rand();
      const kind: HazardKind = r < 0.42 ? 'boostPad' : r < 0.72 ? 'jumpRamp' : 'oilSlick';
      const z = -(this.nextD - dist);
      this.list.push({
        kind,
        x: lx,
        z,
        hl: kind === 'jumpRamp' ? 2.8 : kind === 'oilSlick' ? 2.5 : 2.1,
        hw: 1.28,
        hit: false,
        launched: false,
        gy: 0,
        mesh: this.get(kind),
      });
      this.nextD += 135 + this.rand() * 115;
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const h = this.list[i];
      h.z += spd * dt;
      if (h.z > 28) {
        this.group.remove(h.mesh);
        (this.pool[h.kind] || (this.pool[h.kind] = [])).push(h.mesh);
        this.list.splice(i, 1);
        continue;
      }
      const gd = dist - h.z;
      const gy = surfaceY(gd, h.x);
      h.gy = gy;
      h.mesh.position.set(h.x, gy, h.z);
      h.mesh.rotation.order = 'ZXY';
      h.mesh.rotation.set(Math.atan(roadSlope(gd)), 0, roadBank(gd));
    }
  }
}

/**
 * 3D Holographic Ghost Rivals with procedural endless scaling past STARMAN (7,800m+).
 */
export class RivalSystem {
  scene: any;
  models: any;
  THREE: any;
  group: any;
  active: any = null;
  nextIdx = 0;
  cooldownT = 0;

  constructor(scene: any, models: any, THREE: any) {
    this.scene = scene;
    this.models = models;
    this.THREE = THREE;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.reset();
  }

  reset(): void {
    if (this.active) {
      this.group.remove(this.active.mesh);
      this.active = null;
    }
    this.nextIdx = 0;
    this.cooldownT = 0;
  }

  rivalForIndex(idx: number): RivalSpec {
    if (idx < RIVAL_LADDER.length) return RIVAL_LADDER[idx];
    const extra = idx - RIVAL_LADDER.length + 1;
    const models = ['coupe', 'suv', 'pickup'];
    const colors = ['#a855f7', '#00f0ff', '#ff4d6d', '#ffd34a'];
    return {
      name: `APEX_GHOST_${idx + 1}`,
      dist: 7800 + extra * 1950,
      model: models[extra % models.length],
      coins: Math.min(600, 400 + extra * 40),
      pts: 2500 + extra * 350,
      color: colors[extra % colors.length],
    };
  }

  makeLabel(text: string, color: string): any {
    const T = this.THREE;
    const cv = document.createElement('canvas');
    cv.width = 384;
    cv.height = 96;
    const ctx = cv.getContext('2d')!;
    // Chamfered Asphalt telemetry nameplate
    ctx.fillStyle = 'rgba(8,14,26,0.9)';
    ctx.beginPath();
    ctx.moveTo(26, 14);
    ctx.lineTo(372, 14);
    ctx.lineTo(358, 82);
    ctx.lineTo(12, 82);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.stroke();

    // Custom vector apex diamond-chevron icon on the left
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(42, 48);
    ctx.lineTo(54, 33);
    ctx.lineTo(66, 48);
    ctx.lineTo(54, 63);
    ctx.closePath();
    ctx.fill();

    ctx.font = 'italic 800 26px Orbitron, "Chakra Petch", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`RIVAL // ${text}`, 80, 49);
    const tx = new T.CanvasTexture(cv);
    tx.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(
      new T.PlaneGeometry(2.9, 0.72),
      new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, side: T.DoubleSide })
    );
    m.position.set(0, 2.15, 0);
    return m;
  }

  spawn(rival: RivalSpec): void {
    const T = this.THREE;
    const car = this.models.build(rival.model);
    const gMat = new T.MeshBasicMaterial({
      color: rival.color,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    car.traverse((o: any) => {
      if (o.isMesh) {
        o.material = gMat;
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
    const grp = new T.Group();
    grp.add(car, this.makeLabel(rival.name, rival.color));
    const laneX = 3.4;
    grp.position.set(laneX, 0, -165);
    this.group.add(grp);
    this.active = {
      rival,
      mesh: grp,
      x: laneX,
      fromX: laneX,
      toX: laneX,
      laneT: 1,
      z: -165,
      switchCD: 0,
    };
  }

  update(dt: number, dist: number, pSpeed: number, pX: number, traffic: any, onPass?: (rv: RivalSpec) => void): void {
    if (this.cooldownT > 0) this.cooldownT -= dt;
    if (!this.active) {
      if (this.cooldownT > 0) return;
      const rv = this.rivalForIndex(this.nextIdx);
      if (dist >= rv.dist - 220) this.spawn(rv);
      return;
    }
    const g = this.active;
    const tierFactor = Math.min(0.93, 0.86 + this.nextIdx * 0.008);
    const rSpeed = Math.max(22, pSpeed * tierFactor);
    g.z += (pSpeed - rSpeed) * dt;
    if (g.laneT < 1) {
      g.laneT = Math.min(1, g.laneT + dt / 0.35);
      const k = g.laneT * g.laneT * (3 - 2 * g.laneT);
      g.x = g.fromX + (g.toX - g.fromX) * k;
    }
    if (g.switchCD > 0) {
      g.switchCD -= dt;
    } else if (g.laneT >= 1) {
      const lanes = roadLanesFor(dist).filter((x) => !(dist >= 5400 && x < -6));
      const blocked = traffic.list.some(
        (o: any) => !o.dead && Math.abs(o.x - g.x) < 1.35 && o.z < g.z + 6 && o.z > g.z - 32
      );
      if (blocked || (Math.abs(g.x - pX) < 1.2 && g.z < -6 && g.z > -24)) {
        const cands = lanes.filter((x) => x !== g.x && traffic.isLaneClear(x, g.z - 22, g.z + 12));
        if (cands.length) {
          g.fromX = g.x;
          g.toX = cands[Math.floor(Math.random() * cands.length)];
          g.laneT = 0;
          g.switchCD = 1.1;
        }
      }
    }
    const rDist = dist - g.z;
    const rGy = surfaceY(rDist, g.x);
    g.mesh.position.set(g.x, rGy, g.z);
    g.mesh.rotation.order = 'ZXY';
    g.mesh.rotation.set(Math.atan(roadSlope(rDist)), Math.sin(performance.now() * 0.005) * 0.02, roadBank(rDist));
    if (g.z > 2.8) {
      this.group.remove(g.mesh);
      this.active = null;
      this.nextIdx++;
      this.cooldownT = 4;
      onPass?.(g.rival);
    } else if (g.z < -260) {
      this.group.remove(g.mesh);
      this.active = null;
      this.nextIdx++;
      this.cooldownT = 6;
    }
  }
}
