/* eslint-disable @typescript-eslint/no-explicit-any */
import type { DirectorHudState, EndlessWaveKind } from '../types/game';
import { roadBank, roadLanesFor, roadSlope, surfaceY } from './roadMath.ts';

export type DirectorEvent =
  | { type: 'gateSafe'; gateDist: number }
  | { type: 'gateOverclock'; gateDist: number }
  | { type: 'waveStart'; wave: EndlessWaveKind; label: string; sub: string; accentColor: string }
  | { type: 'waveEnd'; wave: EndlessWaveKind }
  | { type: 'heatUp'; heatLevel: number }
  | { type: 'pursuitStart' }
  | { type: 'pursuitWrecked'; x: number }
  | { type: 'pursuitHit'; x: number }
  | { type: 'pursuitEvaded' };

interface PursuitState {
  x: number;
  z: number;
  lifeT: number;
}

interface GatePairState {
  dist: number;
  leftX: number;
  rightX: number;
  resolved: boolean;
}

interface WaveConfig {
  label: string;
  sub: string;
  accent: string;
  duration: number;
  speedMult: number;
  gravityMult: number;
  scoreMult: number;
}

const WAVE_CONFIGS: Record<EndlessWaveKind, WaveConfig> = {
  cruise: {
    label: 'SECTOR CRUISE',
    sub: 'WEAVE & BOOST TO BUILD HEAT',
    accent: '#00f0ff',
    duration: 0,
    speedMult: 1,
    gravityMult: 1,
    scoreMult: 1,
  },
  mars_gravity: {
    label: 'MARS GRAVITY SIM',
    sub: '0.62G HANG TIME · +20% SCORE',
    accent: '#ff8c38',
    duration: 15,
    speedMult: 1.12,
    gravityMult: 0.62,
    scoreMult: 1.2,
  },
  hyperloop_surge: {
    label: 'HYPERLOOP SURGE',
    sub: 'VACUUM PULL · +24% VELOCITY',
    accent: '#38bdf8',
    duration: 14,
    speedMult: 1.24,
    gravityMult: 0.94,
    scoreMult: 1.35,
  },
  mach_overdrive: {
    label: 'MACH OVERDRIVE',
    sub: 'PLASMA RAM · INVINCIBLE',
    accent: '#ffd34a',
    duration: 11,
    speedMult: 1.3,
    gravityMult: 0.88,
    scoreMult: 1.5,
  },
};

function makeBannerTexture(THREE: any, title: string, subtitle: string, borderColor: string, fillTop: string): any {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = fillTop;
  ctx.beginPath();
  ctx.moveTo(28, 12);
  ctx.lineTo(498, 12);
  ctx.lineTo(484, 148);
  ctx.lineTo(14, 148);
  ctx.closePath();
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px "Orbitron", "Arial Black", sans-serif';
  ctx.fillText(title, 256, 72);

  ctx.fillStyle = borderColor;
  ctx.font = '700 28px "Chakra Petch", Arial, sans-serif';
  ctx.fillText(subtitle, 256, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Escalating Arcade Director for Endless Mode:
 * - Dynamic Heat escalation (★1..★5) with multiplier bonuses
 * - Periodic Elon-Verse Sector Waves (Mars Gravity Sim, Hyperloop Surge, Mach Overdrive)
 * - Dual Risk/Reward highway gates (Left: Safe Air+Shield | Right: Overclock Shockwave)
 * - 3D Mach Plasma Shock-Cone attached to the vehicle nose during Overdrive / Shockwave
 */
export class EndlessDirector {
  private THREE: any;
  private group: any = null;
  private gateRoot: any = null;
  private leftPortal: any = null;
  private rightPortal: any = null;
  private coneGroup: any = null;
  private coneOuterMat: any = null;
  private coneInnerMat: any = null;
  private pursuitGroup: any = null;
  private sirenRedMat: any = null;
  private sirenBlueMat: any = null;

  heatLevel = 1;
  heatMeter = 0;
  wave: EndlessWaveKind = 'cruise';
  waveTimeLeft = 0;
  overclockBuffT = 0;
  activeGate: GatePairState | null = null;
  activePursuit: PursuitState | null = null;

  private nextGateDist = 620;
  private nextWaveDist = 920;
  private nextPursuitDist = 1350;
  private waveCycleIdx = 0;
  private totalTime = 0;

  constructor(scene: any = null, THREE: any = null) {
    this.THREE = THREE;
    if (scene && THREE) {
      this.group = new THREE.Group();
      scene.add(this.group);
      this.buildGateMeshes();
      this.buildMachCone();
      this.buildPursuitMesh();
    }
    this.reset();
  }

  private buildPortal(hexColor: number, title: string, subtitle: string, cssColor: string): any {
    const T = this.THREE;
    const arch = new T.Group();
    const postMat = new T.MeshBasicMaterial({
      color: hexColor,
      transparent: true,
      opacity: 0.92,
      toneMapped: false,
    });
    const fieldMat = new T.MeshBasicMaterial({
      color: hexColor,
      transparent: true,
      opacity: 0.24,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    });

    const leftPost = new T.Mesh(new T.BoxGeometry(0.18, 3.6, 0.28), postMat);
    leftPost.position.set(-1.55, 1.8, 0);
    const rightPost = new T.Mesh(new T.BoxGeometry(0.18, 3.6, 0.28), postMat);
    rightPost.position.set(1.55, 1.8, 0);
    const topBar = new T.Mesh(new T.BoxGeometry(3.32, 0.22, 0.34), postMat);
    topBar.position.set(0, 3.55, 0);
    const field = new T.Mesh(new T.PlaneGeometry(2.94, 3.4), fieldMat);
    field.position.set(0, 1.75, 0);
    arch.add(leftPost, rightPost, topBar, field);

    const tex = makeBannerTexture(T, title, subtitle, cssColor, 'rgba(8, 12, 22, 0.92)');
    if (tex) {
      const bannerMat = new T.MeshBasicMaterial({
        map: tex,
        transparent: true,
        side: T.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const sign = new T.Mesh(new T.PlaneGeometry(3.2, 1.0), bannerMat);
      sign.position.set(0, 4.25, 0);
      arch.add(sign);
    }

    arch.userData.fieldMat = fieldMat;
    return arch;
  }

  private buildGateMeshes(): void {
    const T = this.THREE;
    this.gateRoot = new T.Group();
    this.gateRoot.visible = false;
    this.leftPortal = this.buildPortal(0x00f0ff, 'SAFE', '+180L AIR · SHIELD', '#00f0ff');
    this.rightPortal = this.buildPortal(0xff3b5c, 'OVERCLOCK', 'SHOCKWAVE · x1.35', '#ffd34a');
    this.gateRoot.add(this.leftPortal, this.rightPortal);
    this.group.add(this.gateRoot);
  }

  private buildMachCone(): void {
    const T = this.THREE;
    this.coneGroup = new T.Group();
    this.coneOuterMat = new T.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    });
    this.coneInnerMat = new T.MeshBasicMaterial({
      color: 0xff8c38,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    });

    const outer = new T.Mesh(new T.CylinderGeometry(0.08, 1.55, 4.2, 24, 1, true), this.coneOuterMat);
    outer.rotation.x = -Math.PI / 2;
    outer.position.set(0, 0.38, -0.75);

    const inner = new T.Mesh(new T.CylinderGeometry(0.05, 1.08, 3.1, 20, 1, true), this.coneInnerMat);
    inner.rotation.x = -Math.PI / 2;
    inner.position.set(0, 0.36, -0.55);

    this.coneGroup.add(outer, inner);
    this.coneGroup.visible = false;
  }

  private buildPursuitMesh(): void {
    const T = this.THREE;
    this.pursuitGroup = new T.Group();
    const hullMat = new T.MeshStandardMaterial({
      color: 0x10141d,
      roughness: 0.35,
      metalness: 0.78,
    });
    const trimMat = new T.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
    });
    this.sirenRedMat = new T.MeshBasicMaterial({
      color: 0xff2244,
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
    });
    this.sirenBlueMat = new T.MeshBasicMaterial({
      color: 0x00aaff,
      transparent: true,
      opacity: 0.25,
      toneMapped: false,
    });

    const chassis = new T.Mesh(new T.BoxGeometry(1.95, 0.72, 4.35), hullMat);
    chassis.position.y = 0.56;
    const cabin = new T.Mesh(new T.BoxGeometry(1.62, 0.46, 1.95), hullMat);
    cabin.position.set(0, 1.1, 0.1);
    const barL = new T.Mesh(new T.BoxGeometry(0.68, 0.16, 0.32), this.sirenRedMat);
    barL.position.set(-0.38, 1.4, 0.1);
    const barR = new T.Mesh(new T.BoxGeometry(0.68, 0.16, 0.32), this.sirenBlueMat);
    barR.position.set(0.38, 1.4, 0.1);
    const headL = new T.Mesh(new T.BoxGeometry(0.42, 0.12, 0.1), trimMat);
    headL.position.set(-0.62, 0.62, -2.18);
    const headR = new T.Mesh(new T.BoxGeometry(0.42, 0.12, 0.1), trimMat);
    headR.position.set(0.62, 0.62, -2.18);

    this.pursuitGroup.add(chassis, cabin, barL, barR, headL, headR);
    this.pursuitGroup.visible = false;
    this.group.add(this.pursuitGroup);
  }

  /** Attaches the reusable 3D Mach Plasma Shock-Cone onto the active vehicle mesh group. */
  attachCarVfx(carGroup: any): void {
    if (!this.coneGroup || !carGroup) return;
    if (this.coneGroup.parent) {
      this.coneGroup.parent.remove(this.coneGroup);
    }
    carGroup.add(this.coneGroup);
  }

  reset(): void {
    this.heatLevel = 1;
    this.heatMeter = 0;
    this.wave = 'cruise';
    this.waveTimeLeft = 0;
    this.overclockBuffT = 0;
    this.activeGate = null;
    this.activePursuit = null;
    this.nextGateDist = 620;
    this.nextWaveDist = 920;
    this.nextPursuitDist = 1350;
    this.waveCycleIdx = 0;
    this.totalTime = 0;
    if (this.gateRoot) this.gateRoot.visible = false;
    if (this.coneGroup) this.coneGroup.visible = false;
    if (this.pursuitGroup) this.pursuitGroup.visible = false;
    if (typeof document !== 'undefined') {
      document.body.classList.remove('fx-overdrive', 'fx-pursuit');
    }
  }

  addHeat(amount: number, onEvent?: (evt: DirectorEvent) => void): void {
    if (amount <= 0 || this.heatLevel >= 5) {
      if (this.heatLevel >= 5) this.heatMeter = Math.min(1, this.heatMeter + amount);
      return;
    }
    this.heatMeter += amount;
    while (this.heatMeter >= 1 && this.heatLevel < 5) {
      this.heatMeter -= 1;
      this.heatLevel += 1;
      onEvent?.({ type: 'heatUp', heatLevel: this.heatLevel });
    }
    if (this.heatLevel >= 5) this.heatMeter = 1;
  }

  recordNearMiss(onEvent?: (evt: DirectorEvent) => void): void {
    this.addHeat(0.14, onEvent);
  }

  recordTakedown(onEvent?: (evt: DirectorEvent) => void): void {
    this.addHeat(0.28, onEvent);
  }

  recordTrick(onEvent?: (evt: DirectorEvent) => void): void {
    this.addHeat(0.16, onEvent);
  }

  isOverdriveInvincible(): boolean {
    return this.wave === 'mach_overdrive' && this.waveTimeLeft > 0;
  }

  getSpeedMult(): number {
    const base = WAVE_CONFIGS[this.wave].speedMult;
    const heatBonus = 1 + (this.heatLevel - 1) * 0.025;
    const buff = this.overclockBuffT > 0 ? 1.12 : 1;
    return base * heatBonus * buff;
  }

  getGravityMult(): number {
    return WAVE_CONFIGS[this.wave].gravityMult;
  }

  getScoreMult(): number {
    const waveMult = WAVE_CONFIGS[this.wave].scoreMult;
    const heatMult = 1 + (this.heatLevel - 1) * 0.08;
    const buff = this.overclockBuffT > 0 ? 1.35 : 1;
    return waveMult * heatMult * buff;
  }

  private pickNextWave(): EndlessWaveKind {
    if (this.heatLevel >= 4 && this.waveCycleIdx % 2 === 1) {
      this.waveCycleIdx++;
      return 'mach_overdrive';
    }
    const order: EndlessWaveKind[] = ['mars_gravity', 'hyperloop_surge', 'mach_overdrive'];
    const kind = order[this.waveCycleIdx % order.length];
    this.waveCycleIdx++;
    return kind;
  }

  update(
    dt: number,
    dist: number,
    speed: number,
    playerX: number,
    playerY: number,
    boostingOrShock: boolean,
    braking: boolean,
    onEvent?: (evt: DirectorEvent) => void
  ): void {
    this.totalTime += dt;
    if (this.overclockBuffT > 0) this.overclockBuffT = Math.max(0, this.overclockBuffT - dt);

    // Passive heat dynamics
    if (braking && speed < 32 && this.wave === 'cruise') {
      this.heatMeter = Math.max(0, this.heatMeter - 0.08 * dt);
    } else if (speed > 44 || boostingOrShock) {
      const rate = (speed > 62 ? 0.045 : 0.024) + (boostingOrShock ? 0.04 : 0);
      this.addHeat(rate * dt, onEvent);
    }

    // Active wave countdown
    if (this.wave !== 'cruise') {
      this.waveTimeLeft = Math.max(0, this.waveTimeLeft - dt);
      if (this.waveTimeLeft <= 0) {
        const ended = this.wave;
        this.wave = 'cruise';
        onEvent?.({ type: 'waveEnd', wave: ended });
      }
    } else if (dist >= this.nextWaveDist) {
      const next = this.pickNextWave();
      const cfg = WAVE_CONFIGS[next];
      this.wave = next;
      this.waveTimeLeft = cfg.duration;
      this.nextWaveDist = dist + 1050;
      onEvent?.({
        type: 'waveStart',
        wave: next,
        label: cfg.label,
        sub: cfg.sub,
        accentColor: cfg.accent,
      });
    }

    // Dual Risk/Reward Gate spawn & crossing check
    if (!this.activeGate && dist + 190 >= this.nextGateDist) {
      const lanes = roadLanesFor(this.nextGateDist);
      const leftX = lanes[0];
      const rightX = lanes[lanes.length - 1];
      this.activeGate = {
        dist: this.nextGateDist,
        leftX,
        rightX,
        resolved: false,
      };
      this.nextGateDist += 940;
    }

    if (this.activeGate) {
      const relZ = -(this.activeGate.dist - dist);
      if (relZ >= -1.6 && relZ <= 2.4 && !this.activeGate.resolved && playerY <= surfaceY(this.activeGate.dist, playerX) + 4.4) {
        if (Math.abs(playerX - this.activeGate.leftX) <= 1.78) {
          this.activeGate.resolved = true;
          onEvent?.({ type: 'gateSafe', gateDist: this.activeGate.dist });
        } else if (Math.abs(playerX - this.activeGate.rightX) <= 1.78) {
          this.activeGate.resolved = true;
          this.overclockBuffT = 18;
          this.addHeat(0.45, onEvent);
          onEvent?.({ type: 'gateOverclock', gateDist: this.activeGate.dist });
        }
      }

      if (this.gateRoot && this.leftPortal && this.rightPortal) {
        const show = relZ < 22 && relZ > -220 && !this.activeGate.resolved;
        this.gateRoot.visible = show;
        if (show) {
          const gd = this.activeGate.dist;
          const gyL = surfaceY(gd, this.activeGate.leftX);
          const gyR = surfaceY(gd, this.activeGate.rightX);
          const pitch = Math.atan(roadSlope(gd));
          const bank = roadBank(gd);

          this.leftPortal.position.set(this.activeGate.leftX, gyL, relZ);
          this.leftPortal.rotation.order = 'ZXY';
          this.leftPortal.rotation.set(pitch, 0, bank);

          this.rightPortal.position.set(this.activeGate.rightX, gyR, relZ);
          this.rightPortal.rotation.order = 'ZXY';
          this.rightPortal.rotation.set(pitch, 0, bank);

          const pulse = 0.2 + 0.08 * Math.sin(this.totalTime * 7);
          this.leftPortal.userData.fieldMat.opacity = pulse;
          this.rightPortal.userData.fieldMat.opacity = pulse + 0.04;
        }
      }

      if (relZ > 18 || this.activeGate.resolved) {
        this.activeGate = null;
        if (this.gateRoot) this.gateRoot.visible = false;
      }
    }

    // Heat 3+ Rear Cyber-Interceptor Pursuit
    if (!this.activePursuit && this.heatLevel >= 3 && dist >= this.nextPursuitDist) {
      this.activePursuit = {
        x: playerX,
        z: 22,
        lifeT: 0,
      };
      this.nextPursuitDist = dist + 1250;
      onEvent?.({ type: 'pursuitStart' });
    }

    if (this.activePursuit) {
      const p = this.activePursuit;
      p.lifeT += dt;
      // Close in from behind (+22m -> -4m pass/lunge)
      const closeRate = p.z > 6 ? 5.6 : 4.2;
      p.z -= (closeRate + (braking ? 7.5 : 0)) * dt;
      // Lock onto player lane from afar, then commit to final lunge line below 4.5m so sharp dodges escape cleanly
      const trackRate = p.z > 4.5 ? 1.5 : 0.25;
      p.x += (playerX - p.x) * Math.min(1, dt * trackRate);

      if (this.pursuitGroup) {
        this.pursuitGroup.visible = true;
        const pDist = dist - p.z;
        const gyP = surfaceY(pDist, p.x);
        this.pursuitGroup.position.set(p.x, gyP, p.z);
        this.pursuitGroup.rotation.order = 'ZXY';
        this.pursuitGroup.rotation.set(Math.atan(roadSlope(pDist)), 0, roadBank(pDist));
        const flash = Math.floor(this.totalTime * 11) % 2 === 0;
        if (this.sirenRedMat && this.sirenBlueMat) {
          this.sirenRedMat.opacity = flash ? 1 : 0.18;
          this.sirenBlueMat.opacity = flash ? 0.18 : 1;
        }
      }

      const closeHit = Math.abs(p.z) <= 1.9 && Math.abs(p.x - playerX) <= 1.55 && playerY < surfaceY(dist, playerX) + 1.45;
      if (closeHit) {
        const rx = p.x;
        this.activePursuit = null;
        if (this.pursuitGroup) this.pursuitGroup.visible = false;
        if (boostingOrShock || this.isOverdriveInvincible()) {
          onEvent?.({ type: 'pursuitWrecked', x: rx });
        } else {
          onEvent?.({ type: 'pursuitHit', x: rx });
        }
      } else if (p.z < -5.2 || p.lifeT > 11) {
        this.activePursuit = null;
        if (this.pursuitGroup) this.pursuitGroup.visible = false;
        onEvent?.({ type: 'pursuitEvaded' });
      }
    }

    // Sync body plasma & pursuit border classes + 3D Mach Cone
    const overdriveOn = this.isOverdriveInvincible();
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('fx-overdrive', overdriveOn);
      document.body.classList.toggle('fx-pursuit', Boolean(this.activePursuit));
    }

    if (this.coneGroup && this.coneOuterMat && this.coneInnerMat) {
      const showCone = overdriveOn || (boostingOrShock && speed > 56);
      this.coneGroup.visible = showCone;
      if (showCone) {
        const intensity = overdriveOn ? 1 : 0.55;
        this.coneOuterMat.opacity = (0.24 + 0.1 * Math.sin(this.totalTime * 22)) * intensity;
        this.coneInnerMat.opacity = (0.18 + 0.08 * Math.cos(this.totalTime * 29)) * intensity;
        this.coneGroup.rotation.z += dt * (overdriveOn ? 4.8 : 2.5);
        const s = overdriveOn ? 1.08 + 0.04 * Math.sin(this.totalTime * 18) : 0.9;
        this.coneGroup.scale.set(s, s, 1 + 0.1 * Math.sin(this.totalTime * 15));
      }
    }
  }

  getHudState(): DirectorHudState {
    const cfg = WAVE_CONFIGS[this.wave];
    const gatePending = Boolean(this.activeGate && !this.activeGate.resolved);
    let waveLabel = cfg.label;
    let waveSub = cfg.sub;
    if (this.wave === 'cruise' && gatePending) {
      waveLabel = 'SPLIT GATE AHEAD';
      waveSub = 'L: SAFE +AIR | R: OVERCLOCK';
    } else if (this.overclockBuffT > 0 && this.wave === 'cruise') {
      waveLabel = 'ELON OVERCLOCK';
      waveSub = `${Math.ceil(this.overclockBuffT)}S SCORE +35%`;
    } else if (this.wave !== 'cruise') {
      waveSub = `${cfg.sub} · ${Math.max(1, Math.ceil(this.waveTimeLeft))}S`;
    }

    return {
      heatLevel: this.heatLevel,
      heatProgress: this.heatMeter,
      wave: this.wave,
      waveLabel,
      waveSub,
      waveTimeLeft: this.waveTimeLeft,
      waveDuration: cfg.duration,
      scoreMult: this.getScoreMult(),
      accentColor: this.overclockBuffT > 0 && this.wave === 'cruise' ? '#ffd34a' : cfg.accent,
      gatePending,
      pursuitDistM: this.activePursuit ? Math.max(1, Math.round(Math.abs(this.activePursuit.z))) : null,
    };
  }
}
