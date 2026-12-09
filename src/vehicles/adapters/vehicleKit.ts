/* eslint-disable @typescript-eslint/no-explicit-any */
import type { VehicleRig } from '../../types/game';

export interface ThreeFacade {
  Group: new () => any;
  Mesh: new (geo?: any, mat?: any) => any;
  Color: new (color?: any, g?: number, b?: number) => any;
  Vector3: new (x?: number, y?: number, z?: number) => any;
  Vector2: new (x?: number, y?: number) => any;
  BufferGeometry: new () => any;
  BoxGeometry: new (w?: number, h?: number, d?: number, ws?: number, hs?: number, ds?: number) => any;
  PlaneGeometry: new (w?: number, h?: number, ws?: number, hs?: number) => any;
  CylinderGeometry: new (rt?: number, rb?: number, h?: number, rs?: number, hs?: number, open?: boolean) => any;
  TorusGeometry: new (r?: number, tube?: number, rs?: number, ts?: number) => any;
  CircleGeometry: new (r?: number, segs?: number) => any;
  ExtrudeGeometry: new (shapes?: any, options?: any) => any;
  Shape: new (points?: any[]) => any;
  MeshPhysicalMaterial: new (params?: Record<string, any>) => any;
  MeshStandardMaterial: new (params?: Record<string, any>) => any;
  TubeGeometry: new (path?: any, tubularSegments?: number, radius?: number, radialSegments?: number, closed?: boolean) => any;
  CatmullRomCurve3: new (points?: any[], closed?: boolean, curveType?: string, tension?: number) => any;
  LatheGeometry: new (points?: any[], segments?: number, phiStart?: number, phiLength?: number) => any;
  InstancedMesh: new (geo?: any, mat?: any, count?: number) => any;
  Object3D: new () => any;
  DoubleSide: number;
  Float32BufferAttribute: new (array: ArrayLike<number>, itemSize: number) => any;
}

export interface VehicleEngineKit {
  THREE: ThreeFacade;
  createMaterials(): any;
  applyPearlFlake(mat: any, opts: Record<string, any>): void;
  applyPaintShader(mat: any, tag: string): void;
  applyRimLight(mat: any, opts: Record<string, any>): void;
  wheelHubOffset: number;
  createWheelGeo(style: string, side: number): { spoke: any; insert: any; lip: any } | null;
  createNeon(opts: {
    ground: boolean;
    bars: number[][];
    groundPos: [number, number, number];
    groundSize: [number, number];
  }): { group: any; front: { visible: boolean }; set(color: string): void };
  createPlateTexture(text: string): any;
  createPlume(id: string, pos: any, dir: any, tintUniform: { value: any }): { mesh: any; set(level: number): void; tipWorld(out: any): any };
  bindNozzleUniforms(cavities: Array<{ id: string; mesh: any }>, parent: any): Record<string, any>;
  createBoxMesh(w: number, h: number, d: number, mat: any, x: number, y: number, z: number): any;
  plateFallback: string;
}

export interface VehicleBuildOptions {
  plateText?: string;
  neonGround?: boolean;
}

export type VehicleFactory = (kit: VehicleEngineKit, options?: VehicleBuildOptions) => VehicleRig;
