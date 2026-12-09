/* eslint-disable @typescript-eslint/no-explicit-any */
import type { SetPieceHudState } from '../types/game';
import { roadBank, roadLanesFor, roadSlope, roadY, surfaceY } from './roadMath.ts';

export type SetPieceEvent =
  | { type: 'boosterIncoming'; dist: number }
  | { type: 'boosterSkim'; dist: number }
  | { type: 'boosterHit'; dist: number }
  | { type: 'hyperloopEnter'; dist: number }
  | { type: 'hyperloopExit'; dist: number }
  | { type: 'starlinkPod'; dist: number }
  | { type: 'starlinkZap'; dist: number }
  | { type: 'overpassNode'; dist: number };

interface BoosterState {
  dist: number;
  laneX: number;
  laneIndex: number;
  laneCount: number;
  skimmed: boolean;
  hitChecked: boolean;
  landedT: number;
}

interface HyperloopState {
  startDist: number;
  endDist: number;
  entered: boolean;
  exited: boolean;
}

interface StarlinkState {
  dist: number;
  beamXs: number[];
  safeX: number;
  safeIdx: number;
  laneCount: number;
  podGrabbed: boolean;
  zapped: boolean;
}

interface OverpassState {
  startDist: number;
  endDist: number;
  rampLen: number;
  deckH: number;
  nodes: Array<{ dist: number; taken: boolean }>;
}

function makeSpaceXDecalTex(THREE: any): any {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 512;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#f2f5f9');
  grad.addColorStop(0.55, '#d8e0ea');
  grad.addColorStop(0.84, '#434b56');
  grad.addColorStop(1, '#1a1e24');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Carbon scorch streaks
  ctx.fillStyle = 'rgba(20, 24, 30, 0.24)';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(18 + i * 38, 250, 12, 260);
  }

  ctx.save();
  ctx.translate(128, 220);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 42px "Orbitron", "Arial Black", sans-serif';
  ctx.textAlign = 'center'; 
  ctx.textBaseline = 'middle';
  ctx.fillText('S P A C E X', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHyperloopSignTex(THREE: any): any {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 768;
  cv.height = 192;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, 768, 192);
  ctx.fillStyle = 'rgba(6, 12, 24, 0.94)';
  ctx.beginPath();
  ctx.moveTo(36, 14);
  ctx.lineTo(754, 14);
  ctx.lineTo(732, 178);
  ctx.lineTo(14, 178);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#00f0ff';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#00f0ff';
  ctx.font = '700 26px "Chakra Petch", Arial, sans-serif';
  ctx.fillText('THE BORING COMPANY // VACUUM TUBE', 384, 64);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px "Orbitron", "Arial Black", sans-serif';
  ctx.fillText('HYPERLOOP  1.35X', 384, 134);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeChevronStripTex(THREE: any): any {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#04121e';
  ctx.fillRect(0, 0, 64, 256);

  for (let y = 0; y < 256; y += 64) {
    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.moveTo(8, y + 48);
    ctx.lineTo(32, y + 14);
    ctx.lineTo(56, y + 48);
    ctx.lineTo(44, y + 48);
    ctx.lineTo(32, y + 28);
    ctx.lineTo(20, y + 48);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  // 1000 = THREE.RepeatWrapping
  tex.wrapS = 1000;
  tex.wrapT = 1000;
  tex.repeat.set(1, 3);
  return tex;
}

/**
 * Orchestrates playable AAA Elon-Verse Endless Set-Pieces:
 * 1) SpaceX Falcon Booster Propulsive Touchdown ("LZ-42" hazard + Plume Skim bonus)
 * 2) The Boring Company Hyperloop Vacuum Tunnel (segmented spline-following neon maglev tube)
 */
export class WorldSetPieces {
  private THREE: any;
  private root: any = null;

  // Booster 3D objects
  private boosterGroup: any = null;
  private padGroup: any = null;
  private rocketBodyGroup: any = null;
  private legs: any[] = [];
  private outerPlume: any = null;
  private innerPlume: any = null;
  private padRingMat: any = null;

  // Hyperloop 3D objects
  private tunnelGroup: any = null;
  private tunnelSlices: Array<{ group: any; relOffset: number }> = [];
  private portalGroup: any = null;
  private chevronTex: any = null;

  // Starlink Laser Grid & Megapack Drop Pod 3D objects
  private starlinkGroup: any = null;
  private starlinkBeams: any[] = [];
  private podMesh: any = null;

  // Elevated Solar Express Overpass 3D objects
  private overpassGroup: any = null;
  private overpassSlices: Array<{ group: any; relOffset: number }> = [];
  private overpassRampGroup: any = null;
  private overpassNodeMeshes: any[] = [];

  // Phase C: Starman Cherry-Red Orbital Roadster in upper atmosphere
  private starmanGroup: any = null;

  activeBooster: BoosterState | null = null;
  activeHyperloop: HyperloopState | null = null;
  activeStarlink: StarlinkState | null = null;
  activeOverpass: OverpassState | null = null;

  nextBoosterDist = 880;
  nextHyperloopDist = 1420;
  nextOverpassDist = 1140;
  nextStarlinkDist = 1780;
  boosterSkims = 0;
  hyperloopsCleared = 0;
  starlinkPods = 0;
  overpassNodes = 0;

  private animT = 0;

  constructor(scene: any = null, THREE: any = null) {
    this.THREE = THREE;
    if (scene && THREE) {
      this.root = new THREE.Group();
      scene.add(this.root);
      this.buildBoosterAssembly();
      this.buildHyperloopAssembly();
      this.buildStarlinkAssembly();
      this.buildOverpassAssembly();
      this.buildStarmanSkyAssembly();
    }
    this.reset();
  }

  private buildBoosterAssembly(): void {
    const T = this.THREE;
    this.boosterGroup = new T.Group();
    this.boosterGroup.visible = false;

    // Holographic LZ-42 Landing Target Rings on asphalt
    this.padGroup = new T.Group();
    this.padRingMat = new T.MeshBasicMaterial({
      color: 0xff6b2c,
      transparent: true,
      opacity: 0.78,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    });
    const outerRing = new T.Mesh(new T.RingGeometry(2.6, 3.1, 36).rotateX(-Math.PI / 2), this.padRingMat);
    outerRing.position.y = 0.04;
    const innerRing = new T.Mesh(new T.RingGeometry(1.15, 1.55, 28).rotateX(-Math.PI / 2), this.padRingMat);
    innerRing.position.y = 0.045;
    const crossA = new T.Mesh(new T.PlaneGeometry(5.6, 0.24).rotateX(-Math.PI / 2), this.padRingMat);
    crossA.position.y = 0.042;
    const crossB = new T.Mesh(new T.PlaneGeometry(0.24, 5.6).rotateX(-Math.PI / 2), this.padRingMat);
    crossB.position.y = 0.042;
    this.padGroup.add(outerRing, innerRing, crossA, crossB);

    // 38m Falcon Booster fuselages + grid fins + deployable landing legs + plumes
    this.rocketBodyGroup = new T.Group();
    const bodyTex = makeSpaceXDecalTex(T);
    const hullMat = new T.MeshStandardMaterial({
      color: 0xffffff,
      map: bodyTex || null,
      roughness: 0.34,
      metalness: 0.48,
    });
    const darkCarbonMat = new T.MeshStandardMaterial({
      color: 0x161b24,
      roughness: 0.55,
      metalness: 0.7,
    });
    const finMat = new T.MeshStandardMaterial({
      color: 0x8b99ab,
      roughness: 0.35,
      metalness: 0.85,
    });

    const core = new T.Mesh(new T.CylinderGeometry(1.06, 1.12, 32, 24), hullMat);
    core.position.y = 17.6;
    const interstage = new T.Mesh(new T.CylinderGeometry(1.08, 1.08, 4.8, 24), darkCarbonMat);
    interstage.position.y = 35.8;
    const octaweb = new T.Mesh(new T.CylinderGeometry(1.14, 1.24, 2.2, 20), darkCarbonMat);
    octaweb.position.y = 1.6;
    this.rocketBodyGroup.add(core, interstage, octaweb);

    // 4 Titanium Grid Fins
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2 + Math.PI / 4;
      const fin = new T.Mesh(new T.BoxGeometry(0.9, 0.14, 1.4), finMat);
      fin.position.set(Math.cos(ang) * 1.45, 34.4, Math.sin(ang) * 1.45);
      fin.rotation.y = -ang;
      this.rocketBodyGroup.add(fin);
    }

    // 4 Hinged Carbon Landing Legs
    this.legs = [];
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2;
      const pivot = new T.Group();
      pivot.position.set(Math.cos(ang) * 1.12, 2.6, Math.sin(ang) * 1.12);
      pivot.rotation.y = -ang;
      const legMesh = new T.Mesh(new T.BoxGeometry(0.32, 5.2, 0.55), darkCarbonMat);
      legMesh.position.y = 2.4;
      pivot.add(legMesh);
      this.rocketBodyGroup.add(pivot);
      this.legs.push(pivot);
    }

    // Triple Merlin Methalox Plume + Shock Core
    const outerPlumeMat = new T.MeshBasicMaterial({
      color: 0xff621e,
      transparent: true,
      opacity: 0.52,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    });
    const innerPlumeMat = new T.MeshBasicMaterial({
      color: 0xfff0b8,
      transparent: true,
      opacity: 0.85,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    });

    this.outerPlume = new T.Mesh(new T.ConeGeometry(2.15, 13.5, 20, 1, true), outerPlumeMat);
    this.outerPlume.position.y = -6.2;
    this.innerPlume = new T.Mesh(new T.ConeGeometry(1.05, 8.2, 16, 1, true), innerPlumeMat);
    this.innerPlume.position.y = -3.8;
    this.rocketBodyGroup.add(this.outerPlume, this.innerPlume);

    this.boosterGroup.add(this.padGroup, this.rocketBodyGroup);
    this.root.add(this.boosterGroup);
  }

  private buildHyperloopAssembly(): void {
    const T = this.THREE;
    this.tunnelGroup = new T.Group();
    this.tunnelGroup.visible = false;

    const frameMat = new T.MeshStandardMaterial({
      color: 0x162235,
      roughness: 0.42,
      metalness: 0.78,
    });
    const canopyMat = new T.MeshBasicMaterial({
      color: 0x0b486b,
      transparent: true,
      opacity: 0.22,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const railGlowMat = new T.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
    });

    this.chevronTex = makeChevronStripTex(T);
    const chevronMat = new T.MeshBasicMaterial({
      map: this.chevronTex,
      transparent: true,
      opacity: 0.85,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    });

    // 18 segmented 12m road-hugging vacuum tube slices (~216m tunnel)
    const sliceLen = 12;
    const count = 18;
    const halfSpan = 5.6;
    this.tunnelSlices = [];

    for (let i = 0; i < count; i++) {
      const sg = new T.Group();
      // Left & right titanium wall struts + overhead crown truss
      const postL = new T.Mesh(new T.BoxGeometry(0.45, 5.2, 0.65), frameMat);
      postL.position.set(-halfSpan, 2.6, 0);
      const postR = new T.Mesh(new T.BoxGeometry(0.45, 5.2, 0.65), frameMat);
      postR.position.set(halfSpan, 2.6, 0);
      const crown = new T.Mesh(new T.BoxGeometry(halfSpan * 2 + 0.5, 0.42, 0.75), frameMat);
      crown.position.set(0, 5.25, 0);

      // Overhead translucent cylindrical polycarbonate shell aligned along Z
      const archGeo = new T.CylinderGeometry(halfSpan, halfSpan, sliceLen + 0.25, 14, 1, true, Math.PI * 0.5, Math.PI);
      archGeo.rotateX(Math.PI / 2);
      const arch = new T.Mesh(archGeo, canopyMat);
      arch.position.set(0, 0.3, -sliceLen * 0.5);

      // Glowing Maglev ceiling strips & directional accelerator wall strips
      const glowTop = new T.Mesh(new T.BoxGeometry(0.28, 0.12, sliceLen), railGlowMat);
      glowTop.position.set(0, 5.05, -sliceLen * 0.5);

      const stripL = new T.Mesh(new T.PlaneGeometry(sliceLen, 0.85), chevronMat);
      stripL.rotation.y = Math.PI / 2;
      stripL.position.set(-halfSpan + 0.26, 1.35, -sliceLen * 0.5);

      const stripR = new T.Mesh(new T.PlaneGeometry(sliceLen, 0.85), chevronMat);
      stripR.rotation.y = -Math.PI / 2;
      stripR.position.set(halfSpan - 0.26, 1.35, -sliceLen * 0.5);

      sg.add(postL, postR, crown, arch, glowTop, stripL, stripR);
      this.tunnelGroup.add(sg);
      this.tunnelSlices.push({ group: sg, relOffset: i * sliceLen });
    }

    // Entrance Neon Signboard Portal at slice 0
    this.portalGroup = new T.Group();
    const signTex = makeHyperloopSignTex(T);
    if (signTex) {
      const signMesh = new T.Mesh(
        new T.PlaneGeometry(7.2, 1.8),
        new T.MeshBasicMaterial({
          map: signTex,
          transparent: true,
          side: T.DoubleSide,
          depthWrite: false,
          toneMapped: false,
        })
      );
      signMesh.position.set(0, 6.2, 0.3);
      this.portalGroup.add(signMesh);
    }
    this.tunnelGroup.add(this.portalGroup);
    this.root.add(this.tunnelGroup);
  }

  private buildStarlinkAssembly(): void {
    const T = this.THREE;
    this.starlinkGroup = new T.Group();
    this.starlinkGroup.visible = false;

    const beamMat = new T.MeshBasicMaterial({
      color: 0xff2d55,
      transparent: true,
      opacity: 0.72,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    });
    const ringMat = new T.MeshBasicMaterial({
      color: 0xff5e7e,
      transparent: true,
      opacity: 0.85,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    });

    this.starlinkBeams = [];
    for (let i = 0; i < 4; i++) {
      const bg = new T.Group();
      const shaft = new T.Mesh(new T.CylinderGeometry(0.14, 0.55, 76, 12, 1, true), beamMat);
      shaft.position.y = 38;
      const ring = new T.Mesh(new T.RingGeometry(0.8, 1.45, 24).rotateX(-Math.PI / 2), ringMat);
      ring.position.y = 0.05;
      bg.add(shaft, ring);
      bg.visible = false;
      this.starlinkGroup.add(bg);
      this.starlinkBeams.push(bg);
    }

    // Glowing Megapack Drop Pod in safe lane
    this.podMesh = new T.Group();
    const podCore = new T.Mesh(
      new T.BoxGeometry(1.25, 0.78, 1.7),
      new T.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.25, metalness: 0.65 })
    );
    podCore.position.y = 0.65;
    const podGlow = new T.Mesh(
      new T.RingGeometry(1.05, 1.55, 24).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.9,
        side: T.DoubleSide,
        depthWrite: false,
        blending: T.AdditiveBlending,
        toneMapped: false,
      })
    );
    podGlow.position.y = 0.08;
    const podTrim = new T.Mesh(
      new T.BoxGeometry(1.32, 0.16, 1.76),
      new T.MeshBasicMaterial({ color: 0x00f0ff, toneMapped: false })
    );
    podTrim.position.y = 0.65;
    this.podMesh.add(podCore, podGlow, podTrim);
    this.starlinkGroup.add(this.podMesh);
    this.root.add(this.starlinkGroup);
  }

  private buildOverpassAssembly(): void {
    const T = this.THREE;
    this.overpassGroup = new T.Group();
    this.overpassGroup.visible = false;

    const deckMat = new T.MeshStandardMaterial({
      color: 0x102844,
      roughness: 0.2,
      metalness: 0.82,
      transparent: true,
      opacity: 0.86,
    });
    const edgeMat = new T.MeshBasicMaterial({
      color: 0x38bdf8,
      toneMapped: false,
    });
    const pylonMat = new T.MeshStandardMaterial({
      color: 0x1a2230,
      roughness: 0.55,
      metalness: 0.7,
    });

    // Inclined entry ramp (24m long ascending 0 -> 3.1m)
    this.overpassRampGroup = new T.Group();
    const rampLen = 24;
    const slopeAng = Math.atan2(3.1, rampLen);
    const rampHyp = Math.hypot(rampLen, 3.1);
    const rampDeck = new T.Mesh(new T.BoxGeometry(3.8, 0.22, rampHyp), deckMat);
    rampDeck.rotation.x = slopeAng;
    rampDeck.position.set(0, 1.55, -rampLen * 0.5);
    const railL = new T.Mesh(new T.BoxGeometry(0.14, 0.18, rampHyp), edgeMat);
    railL.rotation.x = slopeAng;
    railL.position.set(-1.9, 1.66, -rampLen * 0.5);
    const railR = new T.Mesh(new T.BoxGeometry(0.14, 0.18, rampHyp), edgeMat);
    railR.rotation.x = slopeAng;
    railR.position.set(1.9, 1.66, -rampLen * 0.5);
    this.overpassRampGroup.add(rampDeck, railL, railR);
    this.overpassGroup.add(this.overpassRampGroup);

    // 7 flat elevated 12m solar deck segments (total 84m deck after 24m ramp)
    this.overpassSlices = [];
    for (let i = 0; i < 7; i++) {
      const sg = new T.Group();
      const slab = new T.Mesh(new T.BoxGeometry(3.8, 0.24, 12.1), deckMat);
      slab.position.set(0, 3.1, -6);
      const rL = new T.Mesh(new T.BoxGeometry(0.14, 0.18, 12.1), edgeMat);
      rL.position.set(-1.9, 3.22, -6);
      const rR = new T.Mesh(new T.BoxGeometry(0.14, 0.18, 12.1), edgeMat);
      rR.position.set(1.9, 3.22, -6);
      const colL = new T.Mesh(new T.BoxGeometry(0.28, 3.1, 0.45), pylonMat);
      colL.position.set(-1.82, 1.55, -1);
      const colR = new T.Mesh(new T.BoxGeometry(0.28, 3.1, 0.45), pylonMat);
      colR.position.set(1.82, 1.55, -1);
      sg.add(slab, rL, rR, colL, colR);
      this.overpassGroup.add(sg);
      this.overpassSlices.push({ group: sg, relOffset: rampLen + i * 12 });
    }

    // 6 rotating cyan Starlink Energy Nodes on elevated deck
    this.overpassNodeMeshes = [];
    const nodeMat = new T.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.92,
      toneMapped: false,
    });
    for (let i = 0; i < 6; i++) {
      const node = new T.Mesh(new T.BoxGeometry(0.75, 0.75, 0.75), nodeMat);
      node.rotation.set(0.6, 0.8, 0.4);
      this.overpassGroup.add(node);
      this.overpassNodeMeshes.push(node);
    }

    this.root.add(this.overpassGroup);
  }

  private buildStarmanSkyAssembly(): void {
    const T = this.THREE;
    this.starmanGroup = new T.Group();
    const cherryMat = new T.MeshBasicMaterial({ color: 0xd8192b, toneMapped: false });
    const whiteMat = new T.MeshBasicMaterial({ color: 0xf4f7ff, toneMapped: false });
    const auraMat = new T.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.42,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    });

    const body = new T.Mesh(new T.BoxGeometry(4.4, 1.1, 2.1), cherryMat);
    const suit = new T.Mesh(new T.BoxGeometry(0.95, 1.2, 0.95), whiteMat);
    suit.position.set(-0.2, 0.9, 0);
    const ring = new T.Mesh(new T.RingGeometry(3.2, 3.85, 28), auraMat);
    this.starmanGroup.add(body, suit, ring);
    this.starmanGroup.visible = false;
    this.root.add(this.starmanGroup);
  }

  reset(): void {
    this.activeBooster = null;
    this.activeHyperloop = null;
    this.activeStarlink = null;
    this.activeOverpass = null;
    this.nextBoosterDist = 880;
    this.nextHyperloopDist = 1420;
    this.nextOverpassDist = 1140;
    this.nextStarlinkDist = 1780;
    this.boosterSkims = 0;
    this.hyperloopsCleared = 0;
    this.starlinkPods = 0;
    this.overpassNodes = 0;
    this.animT = 0;
    if (this.boosterGroup) this.boosterGroup.visible = false;
    if (this.tunnelGroup) this.tunnelGroup.visible = false;
    if (this.starlinkGroup) this.starlinkGroup.visible = false;
    if (this.overpassGroup) this.overpassGroup.visible = false;
    if (this.starmanGroup) this.starmanGroup.visible = false;
    if (typeof document !== 'undefined') {
      document.body.classList.remove('fx-hyperloop', 'fx-booster-skim');
    }
  }

  /** Returns elevated Solar Overpass surface height if the player is aligned on the express ramp/deck. */
  getDeckElevation(dist: number, playerX: number): number | null {
    const ov = this.activeOverpass;
    if (!ov || Math.abs(playerX) > 1.85 || dist < ov.startDist || dist > ov.endDist) return null;
    const base = roadY(dist);
    const progress = dist - ov.startDist;
    if (progress < ov.rampLen) {
      return base + (progress / ov.rampLen) * ov.deckH;
    }
    return base + ov.deckH;
  }

  isInHyperloop(dist: number): boolean {
    return Boolean(this.activeHyperloop && dist >= this.activeHyperloop.startDist && dist <= this.activeHyperloop.endDist);
  }

  /** Should oncoming/ordinary traffic be cleared in a safety window around set-piece zones? */
  getTrafficClearWindow(): { startDist: number; endDist: number } | null {
    if (this.activeHyperloop) {
      return {
        startDist: this.activeHyperloop.startDist - 28,
        endDist: this.activeHyperloop.endDist + 24,
      };
    }
    return null;
  }

  getSpeedMult(dist: number): number {
    return this.isInHyperloop(dist) ? 1.35 : 1;
  }

  getScoreMult(dist: number): number {
    return this.isInHyperloop(dist) ? 1.4 : 1;
  }

  getAirBurnMult(dist: number): number {
    return this.isInHyperloop(dist) ? 0.55 : 1;
  }

  update(
    dt: number,
    dist: number,
    playerX: number,
    playerY: number,
    invincible: boolean,
    onEvent?: (ev: SetPieceEvent) => void
  ): void {
    this.animT += dt;

    // 1. Spawn Falcon Booster Propulsive Drop if clear of Hyperloop
    if (!this.activeBooster && !this.activeHyperloop && dist + 240 >= this.nextBoosterDist) {
      const lanes = roadLanesFor(this.nextBoosterDist);
      const targetIdx = (Math.floor(this.nextBoosterDist / 100) + lanes.length) % lanes.length;
      const laneX = lanes[targetIdx];
      this.activeBooster = {
        dist: this.nextBoosterDist,
        laneX,
        laneIndex: targetIdx,
        laneCount: lanes.length,
        skimmed: false,
        hitChecked: false,
        landedT: 0,
      };
      this.nextBoosterDist += 1750;
      onEvent?.({ type: 'boosterIncoming', dist: this.activeBooster.dist });
    }

    // 2. Step Active Falcon Booster
    if (this.activeBooster) {
      const b = this.activeBooster;
      const relZ = -(b.dist - dist); // negative ahead, 0 at player
      const groundY = surfaceY(b.dist, b.laneX);

      // Descent progress: 0 at 240m ahead -> 1 at 16m ahead (touchdown hover-slam)
      const approach = Math.max(0, Math.min(1, (240 - Math.max(0, b.dist - dist)) / 224));
      const alt = Math.pow(1 - approach, 1.55) * 44;
      if (approach >= 1) b.landedT += dt;

      if (this.boosterGroup && this.padGroup && this.rocketBodyGroup) {
        const show = relZ < 24 && relZ > -260;
        this.boosterGroup.visible = show;
        if (show) {
          const pitch = Math.atan(roadSlope(b.dist));
          const bank = roadBank(b.dist);

          this.padGroup.position.set(b.laneX, groundY, relZ);
          this.padGroup.rotation.order = 'ZXY';
          this.padGroup.rotation.set(pitch, this.animT * 1.1, bank);
          if (this.padRingMat) {
            this.padRingMat.opacity = 0.56 + 0.28 * Math.sin(this.animT * 11);
          }

          this.rocketBodyGroup.position.set(b.laneX, groundY + alt, relZ);
          this.rocketBodyGroup.rotation.set(0, 0, Math.sin(this.animT * 2.2) * 0.018 * (1 - approach));

          // Deploy 4 landing legs smoothly during terminal 45% of descent
          const legOpen = Math.max(0, Math.min(1, (approach - 0.52) / 0.4));
          const legAngle = (1 - legOpen) * 0.08 + legOpen * 1.98;
          for (const pivot of this.legs) {
            pivot.rotation.z = -legAngle;
          }

          // Pulsate triple exhaust plume while airborne/hover-slamming
          const flameVisible = alt > 0.2 || b.landedT < 0.7;
          if (this.outerPlume && this.innerPlume) {
            this.outerPlume.visible = flameVisible;
            this.innerPlume.visible = flameVisible;
            if (flameVisible) {
              const flicker = 0.88 + 0.22 * Math.sin(this.animT * 46);
              const burnScale = Math.max(0.25, 1.15 - Math.max(0, b.landedT * 1.4));
              this.outerPlume.scale.set(1, flicker * burnScale, 1);
              this.innerPlume.scale.set(1, (flicker + 0.1) * burnScale, 1);
            }
          }
        }
      }

      // Collision vs Skim Stunt check near pad (|relZ| <= 2.3)
      if (Math.abs(relZ) <= 2.35) {
        const dx = Math.abs(playerX - b.laneX);
        if (!b.hitChecked && dx < 1.55 && playerY < groundY + alt + 5 && alt < 6.5) {
          b.hitChecked = true;
          if (!invincible) {
            onEvent?.({ type: 'boosterHit', dist: b.dist });
          } else {
            b.skimmed = true;
            this.boosterSkims++;
            onEvent?.({ type: 'boosterSkim', dist: b.dist });
          }
        } else if (!b.skimmed && !b.hitChecked && dx >= 1.55 && dx <= 6.8 && alt < 18) {
          b.skimmed = true;
          this.boosterSkims++;
          onEvent?.({ type: 'boosterSkim', dist: b.dist });
        }
      }

      if (relZ > 22) {
        this.activeBooster = null;
        if (this.boosterGroup) this.boosterGroup.visible = false;
      }
    }

    // 3. Spawn Boring Hyperloop Vacuum Tunnel
    if (!this.activeHyperloop && !this.activeBooster && dist + 220 >= this.nextHyperloopDist) {
      const startDist = this.nextHyperloopDist;
      const endDist = startDist + 204;
      this.activeHyperloop = {
        startDist,
        endDist,
        entered: false,
        exited: false,
      };
      this.nextHyperloopDist += 1850;
    }

    // 4. Step Active Hyperloop Tunnel
    const inTunnel = this.isInHyperloop(dist);
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('fx-hyperloop', inTunnel);
    }

    if (this.activeHyperloop) {
      const h = this.activeHyperloop;
      if (!h.entered && dist >= h.startDist) {
        h.entered = true;
        onEvent?.({ type: 'hyperloopEnter', dist: h.startDist });
      }
      if (!h.exited && dist > h.endDist) {
        h.exited = true;
        this.hyperloopsCleared++;
        onEvent?.({ type: 'hyperloopExit', dist: h.endDist });
      }

      if (this.chevronTex) {
        this.chevronTex.offset.y -= dt * 3.8;
      }

      if (this.tunnelGroup) {
        const show = dist + 240 >= h.startDist && dist - 28 <= h.endDist;
        this.tunnelGroup.visible = show;
        if (show) {
          for (const slice of this.tunnelSlices) {
            const worldD = h.startDist + slice.relOffset;
            const relZ = -(worldD - dist);
            const sliceShow = relZ < 24 && relZ > -260;
            slice.group.visible = sliceShow;
            if (sliceShow) {
              slice.group.position.set(0, roadY(worldD), relZ);
              slice.group.rotation.order = 'ZXY';
              slice.group.rotation.set(Math.atan(roadSlope(worldD)), 0, roadBank(worldD));
            }
          }
          if (this.portalGroup) {
            const relZ0 = -(h.startDist - dist);
            this.portalGroup.visible = relZ0 < 18 && relZ0 > -250;
            if (this.portalGroup.visible) {
              this.portalGroup.position.set(0, roadY(h.startDist), relZ0);
              this.portalGroup.rotation.order = 'ZXY';
              this.portalGroup.rotation.set(Math.atan(roadSlope(h.startDist)), 0, roadBank(h.startDist));
            }
          }
        }
      }

      if (dist > h.endDist + 28) {
        this.activeHyperloop = null;
        if (this.tunnelGroup) this.tunnelGroup.visible = false;
      }
    }

    // 5. Spawn Starlink Laser Grid + Orbital Megapack Drop Pod
    if (!this.activeStarlink && !this.activeHyperloop && !this.activeBooster && dist + 210 >= this.nextStarlinkDist) {
      const lanes = roadLanesFor(this.nextStarlinkDist);
      const safeIdx = Math.floor(this.nextStarlinkDist / 170) % lanes.length;
      const safeX = lanes[safeIdx];
      const beamXs = lanes.filter((_, idx) => idx !== safeIdx);
      this.activeStarlink = {
        dist: this.nextStarlinkDist,
        beamXs,
        safeX,
        safeIdx,
        laneCount: lanes.length,
        podGrabbed: false,
        zapped: false,
      };
      this.nextStarlinkDist += 1850;
    }

    if (this.activeStarlink) {
      const st = this.activeStarlink;
      const relZ = -(st.dist - dist);
      const gySafe = surfaceY(st.dist, st.safeX);

      if (Math.abs(relZ) <= 2.15) {
        if (!st.podGrabbed && Math.abs(playerX - st.safeX) <= 1.85 && playerY <= gySafe + 2.8) {
          st.podGrabbed = true;
          this.starlinkPods++;
          onEvent?.({ type: 'starlinkPod', dist: st.dist });
        } else if (!st.zapped && !invincible && playerY <= gySafe + 7.5) {
          const hitBeam = st.beamXs.some((bx) => Math.abs(playerX - bx) <= 1.32);
          if (hitBeam) {
            st.zapped = true;
            onEvent?.({ type: 'starlinkZap', dist: st.dist });
          }
        }
      }

      if (this.starlinkGroup) {
        const show = relZ < 20 && relZ > -220;
        this.starlinkGroup.visible = show;
        if (show) {
          const pitch = Math.atan(roadSlope(st.dist));
          const bank = roadBank(st.dist);
          for (let i = 0; i < this.starlinkBeams.length; i++) {
            const bm = this.starlinkBeams[i];
            if (i < st.beamXs.length) {
              const bx = st.beamXs[i];
              bm.visible = true;
              bm.position.set(bx, surfaceY(st.dist, bx), relZ);
              bm.rotation.order = 'ZXY';
              bm.rotation.set(pitch, this.animT * 3.2, bank);
            } else {
              bm.visible = false;
            }
          }
          if (this.podMesh) {
            this.podMesh.visible = !st.podGrabbed;
            if (!st.podGrabbed) {
              this.podMesh.position.set(st.safeX, gySafe + Math.sin(this.animT * 4) * 0.14, relZ);
              this.podMesh.rotation.y = this.animT * 2.1;
            }
          }
        }
      }

      if (relZ > 20) {
        this.activeStarlink = null;
        if (this.starlinkGroup) this.starlinkGroup.visible = false;
      }
    }

    // 6. Spawn Elevated Solar Express Overpass
    if (!this.activeOverpass && !this.activeHyperloop && !this.activeBooster && dist + 190 >= this.nextOverpassDist) {
      const startDist = this.nextOverpassDist;
      const rampLen = 24;
      const endDist = startDist + rampLen + 84;
      const nodes: Array<{ dist: number; taken: boolean }> = [];
      for (let i = 0; i < 6; i++) {
        nodes.push({ dist: startDist + rampLen + 10 + i * 12, taken: false });
      }
      this.activeOverpass = {
        startDist,
        endDist,
        rampLen,
        deckH: 3.1,
        nodes,
      };
      this.nextOverpassDist += 1750;
    }

    if (this.activeOverpass) {
      const ov = this.activeOverpass;
      const onDeckY = roadY(dist) + ov.deckH;
      for (const n of ov.nodes) {
        if (!n.taken && Math.abs(dist - n.dist) <= 2.4 && Math.abs(playerX) <= 1.8 && Math.abs(playerY - onDeckY) <= 1.8) {
          n.taken = true;
          this.overpassNodes++;
          onEvent?.({ type: 'overpassNode', dist: n.dist });
        }
      }

      if (this.overpassGroup) {
        const show = dist + 220 >= ov.startDist && dist - 28 <= ov.endDist;
        this.overpassGroup.visible = show;
        if (show) {
          if (this.overpassRampGroup) {
            const relR = -(ov.startDist - dist);
            this.overpassRampGroup.visible = relR < 26 && relR > -240;
            if (this.overpassRampGroup.visible) {
              this.overpassRampGroup.position.set(0, roadY(ov.startDist), relR);
              this.overpassRampGroup.rotation.order = 'ZXY';
              this.overpassRampGroup.rotation.set(Math.atan(roadSlope(ov.startDist)), 0, roadBank(ov.startDist));
            }
          }
          for (const sl of this.overpassSlices) {
            const wd = ov.startDist + sl.relOffset;
            const rz = -(wd - dist);
            sl.group.visible = rz < 24 && rz > -240;
            if (sl.group.visible) {
              sl.group.position.set(0, roadY(wd), rz);
              sl.group.rotation.order = 'ZXY';
              sl.group.rotation.set(Math.atan(roadSlope(wd)), 0, roadBank(wd));
            }
          }
          for (let i = 0; i < this.overpassNodeMeshes.length; i++) {
            const nd = ov.nodes[i];
            const mesh = this.overpassNodeMeshes[i];
            const rz = -(nd.dist - dist);
            mesh.visible = !nd.taken && rz < 22 && rz > -230;
            if (mesh.visible) {
              mesh.position.set(0, roadY(nd.dist) + ov.deckH + 1.05 + Math.sin(this.animT * 5 + i) * 0.14, rz);
              mesh.rotation.y += dt * 2.8;
            }
          }
        }
      }

      if (dist > ov.endDist + 24) {
        this.activeOverpass = null;
        if (this.overpassGroup) this.overpassGroup.visible = false;
      }
    }

    // 7. Phase C: Starman Cherry-Red Orbital Roadster horizon spectacle
    if (this.starmanGroup) {
      const showStarman = dist >= 2200 || Boolean(this.activeBooster);
      this.starmanGroup.visible = showStarman;
      if (showStarman) {
        const orbitX = Math.sin(this.animT * 0.14) * 95;
        const orbitY = 62 + Math.cos(this.animT * 0.21) * 5;
        this.starmanGroup.position.set(orbitX, orbitY, -175);
        this.starmanGroup.rotation.set(0.18, this.animT * 0.25, -0.22);
      }
    }
  }

  getHudState(dist: number): SetPieceHudState | null {
    if (this.activeBooster && !this.activeBooster.skimmed) {
      const b = this.activeBooster;
      const dLeft = Math.max(0, Math.round(b.dist - dist));
      if (dLeft <= 230) {
        return {
          kind: 'booster_drop',
          title: 'FALCON BOOSTER DROP',
          subtitle: dLeft < 35 ? 'HOLD LINE · SKIM THE PLUME!' : `DODGE CORE LANE · SKIM CLOSE (${dLeft}M)`,
          badge: 'LZ-42',
          progress: Math.max(0, Math.min(1, 1 - dLeft / 230)),
          distanceLeft: dLeft,
          accentColor: '#ff7a3d',
          targetLaneIndex: b.laneIndex,
          laneCount: b.laneCount,
          active: true,
        };
      }
    }

    if (this.activeStarlink && !this.activeStarlink.podGrabbed) {
      const st = this.activeStarlink;
      const dLeft = Math.max(0, Math.round(st.dist - dist));
      if (dLeft <= 210) {
        return {
          kind: 'starlink_grid',
          title: 'STARLINK ORBITAL DROP',
          subtitle: `WEAVE LASERS · GRAB MEGAPACK POD (${dLeft}M)`,
          badge: 'STARLINK',
          progress: Math.max(0, Math.min(1, 1 - dLeft / 210)),
          distanceLeft: dLeft,
          accentColor: '#ff2d55',
          targetLaneIndex: st.safeIdx,
          laneCount: st.laneCount,
          active: true,
        };
      }
    }

    if (this.activeOverpass) {
      const ov = this.activeOverpass;
      const onDeck = dist >= ov.startDist && dist <= ov.endDist;
      const dLeft = onDeck ? Math.max(0, Math.round(ov.endDist - dist)) : Math.max(0, Math.round(ov.startDist - dist));
      if (onDeck || dLeft <= 170) {
        return {
          kind: 'solar_overpass',
          title: onDeck ? 'SOLAR EXPRESS DECK' : 'SOLAR OVERPASS RAMP AHEAD',
          subtitle: onDeck ? 'GLIDE OVER TRAFFIC · COLLECT NODES' : `HIT CENTER RAMP (${dLeft}M)`,
          badge: 'SOLAR DECK',
          progress: onDeck ? Math.max(0, Math.min(1, (dist - ov.startDist) / (ov.endDist - ov.startDist))) : Math.max(0, Math.min(1, 1 - dLeft / 170)),
          distanceLeft: dLeft,
          accentColor: '#38bdf8',
          targetLaneIndex: 1,
          laneCount: 3,
          active: onDeck,
        };
      }
    }

    if (this.activeHyperloop) {
      const h = this.activeHyperloop;
      const inTube = dist >= h.startDist && dist <= h.endDist;
      const total = h.endDist - h.startDist;
      const dLeft = inTube ? Math.max(0, Math.round(h.endDist - dist)) : Math.max(0, Math.round(h.startDist - dist));
      if (inTube || dLeft <= 210) {
        return {
          kind: 'hyperloop_tunnel',
          title: inTube ? 'HYPERLOOP VACUUM ACTIVE' : 'HYPERLOOP PORTAL AHEAD',
          subtitle: inTube ? `1.35X MAGLEV SPEED · -45% AIR BURN` : `ENTER TUNNEL PORTAL (${dLeft}M)`,
          badge: 'BORING CO.',
          progress: inTube ? Math.max(0, Math.min(1, (dist - h.startDist) / total)) : Math.max(0, Math.min(1, 1 - dLeft / 210)),
          distanceLeft: dLeft,
          accentColor: '#00f0ff',
          targetLaneIndex: 1,
          laneCount: 3,
          active: inTube,
        };
      }
    }

    return null;
  }
}
