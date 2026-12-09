/* eslint-disable @typescript-eslint/no-explicit-any */
import type { VehicleRig } from '../../types/game';
import { createCybertruckModel } from '../models/cybertruckModel.js';
import type { VehicleBuildOptions, VehicleEngineKit } from './vehicleKit';

const CYBER_ROTATING_NAMES = [
  'tire-carcass',
  'rim-barrel',
  'brake-rotor',
  'shoulder-lugs-instanced',
  'crown-tread-instanced'
];

const CYBER_AERO_NAMES = ['heptagon-cap', 'aero-spokes-instanced'];

const CYBER_NEON_BARS: number[][] = [
  [0.024, 0.02, 1.92, -0.785, 0.32, 0],
  [0.024, 0.02, 1.92, 0.785, 0.32, 0],
  [1.22, 0.018, 0.024, 0, 0.29, -2.28],
  [1.22, 0.018, 0.024, 0, 0.31, 2.33]
];

export function buildCybertruckRig(
  kit: VehicleEngineKit,
  { plateText = 'CYBRTRK', neonGround = true }: VehicleBuildOptions = {}
): VehicleRig {
  const { THREE } = kit;
  const n = kit.createMaterials();
  n.body.side = THREE.DoubleSide;
  n.glass.side = THREE.DoubleSide;
  n.wing = new THREE.MeshPhysicalMaterial({
    color: 14276304,
    roughness: 0.32,
    metalness: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1,
    side: THREE.DoubleSide
  });
  kit.applyPearlFlake(n.wing, {
    scale: 34,
    density: 0.45,
    size: 0.26,
    on: 0.35,
    lobe: 30,
    strength: 0.5,
    sky: 0.08,
    tag: 'pearl'
  });
  kit.applyPaintShader(n.wing, 'paint');
  kit.applyRimLight(n.wing, { strength: 1.1 });

  const rootGroup = new THREE.Group();
  const bodyGroup = new THREE.Group();
  rootGroup.add(bodyGroup);

  const cyberRoot = createCybertruckModel(THREE, { materials: n });
  cyberRoot.name = 'cybertruck-model';
  cyberRoot.rotation.y = Math.PI;
  const scale = 0.84;
  cyberRoot.scale.set(scale, scale, scale);
  bodyGroup.add(cyberRoot);

  const wheels: any[] = [];
  const wheelHooks: any[] = [];
  const shieldSurfaces: any[] = [];
  const emptyHubGeo = new THREE.BufferGeometry();
  emptyHubGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(0), 3));

  const wheelMap = [
    { name: 'wheel-front-left', front: true },
    { name: 'wheel-front-right', front: true },
    { name: 'wheel-rear-left', front: false },
    { name: 'wheel-rear-right', front: false }
  ];

  for (const wc of wheelMap) {
    const wheelPivot = cyberRoot.getObjectByName(wc.name);
    if (!wheelPivot) continue;

    const side = wheelPivot.position.x >= 0 ? 1 : -1;
    const spinGroup = new THREE.Group();
    spinGroup.name = `${wc.name}-spin`;

    const toMove = wheelPivot.children.filter((c: any) =>
      CYBER_ROTATING_NAMES.some((sub) => c.name && c.name.includes(sub))
    );
    for (const c of toMove) {
      wheelPivot.remove(c);
      spinGroup.add(c);
    }

    const aeroGroup = new THREE.Group();
    aeroGroup.name = `${wc.name}-aero-group`;
    const toAero = wheelPivot.children.filter((c: any) =>
      CYBER_AERO_NAMES.some((sub) => c.name && c.name.includes(sub))
    );
    for (const c of toAero) {
      wheelPivot.remove(c);
      aeroGroup.add(c);
    }
    spinGroup.add(aeroGroup);

    const customHubGroup = new THREE.Group();
    customHubGroup.name = `${wc.name}-custom-hub`;
    customHubGroup.position.x = side * (0.142 - kit.wheelHubOffset);
    customHubGroup.visible = false;

    const spokeMesh = new THREE.Mesh(emptyHubGeo, n.wheelSpoke);
    const insertMesh = new THREE.Mesh(emptyHubGeo, n.wheelInsert);
    const lipMesh = new THREE.Mesh(emptyHubGeo, n.wheelLip);
    spokeMesh.receiveShadow = insertMesh.receiveShadow = lipMesh.receiveShadow = true;
    spokeMesh.castShadow = insertMesh.castShadow = lipMesh.castShadow = false;
    customHubGroup.add(insertMesh, spokeMesh, lipMesh);
    spinGroup.add(customHubGroup);

    wheelPivot.add(spinGroup);
    wheels.push({ wheel: wheelPivot, spin: spinGroup, front: wc.front });
    wheelHooks.push({ side, aeroGroup, customHubGroup, spokeMesh, insertMesh, lipMesh });
  }

  const interiorGroup = cyberRoot.getObjectByName('cabin-interior-group');
  const isDescendantOf = (node: any, ancestor: any): boolean => {
    for (let p = node; p && p !== cyberRoot; p = p.parent) {
      if (p === ancestor) return true;
    }
    return false;
  };

  let rearLedMat: any = null;
  cyberRoot.traverse((obj: any) => {
    if (obj.material) {
      const matsArr = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of matsArr) {
        if (m.name === 'rear-led-emissive') rearLedMat = m;
        if (
          m !== n.body &&
          m !== n.wing &&
          m !== n.glass &&
          m !== n.wheelSpoke &&
          m !== n.wheelInsert &&
          m !== n.wheelLip &&
          m !== n.wheelDark
        ) {
          m.envMapIntensity = 1.1;
        }
      }
    }
    if (obj.isMesh && !obj.isInstancedMesh) {
      if (interiorGroup && isDescendantOf(obj, interiorGroup)) return;
      if (wheelHooks.some((w) => isDescendantOf(obj, w.customHubGroup))) return;
      if (
        obj.name &&
        (obj.name.includes('wheel-well-liner') ||
          obj.name.includes('suspension-strut') ||
          obj.name.includes('brake-') ||
          obj.name.includes('heptagon-cap') ||
          obj.name.includes('rim-barrel'))
      ) {
        return;
      }
      shieldSurfaces.push(obj);
    }
  });

  const tailgatePivot = cyberRoot.getObjectByName('tailgate-pivot-group');

  const nozzles: Record<string, any> = {};
  const nozzleColors: Record<string, any> = {};
  const nozzleCavities: Array<{ id: string; mesh: any }> = [];
  const plumes: Record<string, any> = {};
  const boostTint = { value: new THREE.Color(1, 1, 1) };
  const ringGeo = new THREE.TorusGeometry(0.04, 0.011, 8, 20);
  const cavityGeo = new THREE.CircleGeometry(0.036, 16);
  const barrelGeo = new THREE.CylinderGeometry(0.044, 0.034, 1, 16);

  const addNozzle = (id: string, pos: any, dir: any, depth = 0, withPlume = true) => {
    const oMesh = new THREE.Object3D();
    oMesh.position.copy(pos);
    oMesh.userData.dir = dir.clone().normalize();
    bodyGroup.add(oMesh);
    nozzleColors[id] = new THREE.Color(2762272);
    if (depth > 0) {
      const bGroup = new THREE.Group();
      const sMesh = new THREE.Mesh(ringGeo, n.gold);
      const cMesh = new THREE.Mesh(cavityGeo, n.cavity);
      nozzleCavities.push({ id, mesh: cMesh });
      cMesh.position.z = -0.006;
      const lMesh = new THREE.Mesh(barrelGeo, n.gold);
      lMesh.scale.y = depth;
      lMesh.rotation.x = Math.PI / 2;
      lMesh.position.z = -depth / 2;
      bGroup.add(sMesh, cMesh, lMesh);
      bGroup.position.copy(pos);
      bGroup.lookAt(pos.clone().add(dir));
      bodyGroup.add(bGroup);
    }
    nozzles[id] = oMesh;
    if (withPlume) {
      plumes[id] = kit.createPlume(id, pos, dir, boostTint);
      bodyGroup.add(plumes[id].mesh);
    }
  };

  // Rear boost diffusers at tailgate (tailgate is at z = +2.38)
  [-0.32, -0.11, 0.11, 0.32].forEach((pos, idx) =>
    addNozzle(`R${idx + 1}`, new THREE.Vector3(pos, 0.58, 2.38), new THREE.Vector3(0, 0, 1), 0.08, true)
  );
  // Invisible anchor-only points for ground rings / side air-jets (no underside rocket hardware or plumes)
  addNozzle('L1', new THREE.Vector3(-0.68, 0.12, -1.52), new THREE.Vector3(0, -1, 0), 0, false);
  addNozzle('L2', new THREE.Vector3(0.68, 0.12, -1.52), new THREE.Vector3(0, -1, 0), 0, false);
  addNozzle('L3', new THREE.Vector3(-0.72, 0.12, 1.52), new THREE.Vector3(0, -1, 0), 0, false);
  addNozzle('L4', new THREE.Vector3(0.72, 0.12, 1.52), new THREE.Vector3(0, -1, 0), 0, false);
  addNozzle('S1', new THREE.Vector3(-0.88, 0.6, 0), new THREE.Vector3(-1, 0, 0), 0, false);
  addNozzle('S2', new THREE.Vector3(0.88, 0.6, 0), new THREE.Vector3(1, 0, 0), 0, false);

  Object.assign(nozzleColors, kit.bindNozzleUniforms(nozzleCavities, bodyGroup));
  rootGroup.traverse((mesh: any) => {
    if (mesh.isMesh) {
      const isCustomHub = wheelHooks.some((w) => isDescendantOf(mesh, w.customHubGroup));
      mesh.castShadow = !isCustomHub;
      mesh.receiveShadow = true;
    }
  });
  for (const plume of Object.values(plumes)) {
    plume.mesh.castShadow = plume.mesh.receiveShadow = false;
  }

  let wingVal = 0;
  let neonRig: ReturnType<VehicleEngineKit['createNeon']> | null = null;
  let frontNeonVisible = true;
  let curWheelStyle = 'aero';
  const initPlate = !plateText || plateText === kit.plateFallback ? 'CYBRTRK' : plateText;
  let currentPlate = initPlate;

  const plateBacking = kit.createBoxMesh(
    0.35,
    0.16,
    0.012,
    new THREE.MeshPhysicalMaterial({ color: '#1b2325', roughness: 0.65, metalness: 0.2 }),
    0,
    0.29,
    -0.024
  );
  plateBacking.name = 'rear-plate-backing';
  const uPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.14),
    new THREE.MeshStandardMaterial({ map: kit.createPlateTexture(initPlate), roughness: 0.48, metalness: 0.25 })
  );
  uPlate.name = 'rear-license-plate';
  if (tailgatePivot) {
    uPlate.position.set(0, 0.29, -0.032);
    uPlate.rotation.y = Math.PI;
    tailgatePivot.add(plateBacking);
    tailgatePivot.add(uPlate);
  } else {
    uPlate.position.set(0, 0.62, 2.38);
    bodyGroup.add(uPlate);
  }

  return {
    group: rootGroup,
    body: bodyGroup,
    wheels,
    nozzles,
    materials: n,
    shieldSurfaces,
    plumes,
    __vehicleType: 'cybertruck',
    setWing(val: number) {
      wingVal = val;
      if (tailgatePivot) {
        tailgatePivot.rotation.x = -val * 0.25;
      }
    },
    get wingT() {
      return wingVal;
    },
    setPaint(paintObj: { metalness: number; roughness: number }) {
      if (!paintObj) return;
      n.wing.metalness = paintObj.metalness;
      n.wing.roughness = paintObj.roughness;
    },
    setTaillight(val: number) {
      if (rearLedMat) {
        rearLedMat.emissiveIntensity = 3.6 * val;
      }
    },
    setNozzleGlow(id: string, val: number) {
      const col = nozzleColors[id];
      if (!col) return;
      const lev = Math.min(1, val);
      const tint = boostTint.value;
      col.setRGB(
        0.16 + lev * 2.2 * tint.r,
        0.15 + lev * 2.3 * tint.g,
        0.13 + lev * 2.5 * tint.b
      );
      plumes[id]?.set(lev);
    },
    setPlate(txt: string) {
      const resolved = !txt || txt === kit.plateFallback ? 'CYBRTRK' : txt;
      if (resolved !== currentPlate) {
        currentPlate = resolved;
        uPlate.material.map?.dispose();
        uPlate.material.map = kit.createPlateTexture(resolved);
        uPlate.material.needsUpdate = true;
      }
    },
    setWheel({ style, spoke, insert, lip, metalness, roughness }) {
      if (style !== curWheelStyle) {
        curWheelStyle = style;
        const isAero = !style || style === 'aero';
        for (const w of wheelHooks) {
          const geo = isAero ? null : kit.createWheelGeo(style, w.side);
          if (geo) {
            w.spokeMesh.geometry = geo.spoke;
            w.insertMesh.geometry = geo.insert;
            w.lipMesh.geometry = geo.lip;
            w.aeroGroup.visible = false;
            w.customHubGroup.visible = true;
          } else {
            w.aeroGroup.visible = true;
            w.customHubGroup.visible = false;
          }
        }
      }
      n.wheelSpoke.color.set(spoke);
      n.wheelSpoke.metalness = metalness;
      n.wheelSpoke.roughness = roughness;
      n.wheelInsert.color.set(insert);
      n.wheelLip.color.set(lip || spoke);
      n.wheelLip.metalness = lip ? 1 : metalness;
      n.wheelLip.roughness = lip ? 0.1 : roughness;
    },
    setTint({ color, metalness }) {
      n.glass.color.set(color);
      n.glass.metalness = metalness;
    },
    setBoostColor(col: string) {
      boostTint.value.set(col);
    },
    setNeon(col?: string | null) {
      if (col) {
        if (!neonRig) {
          neonRig = kit.createNeon({
            ground: neonGround,
            bars: CYBER_NEON_BARS,
            groundPos: [0, 0.035, 0],
            groundSize: [2.9, 6.0]
          });
          rootGroup.add(neonRig.group);
          neonRig.front.visible = frontNeonVisible;
        }
        neonRig.group.visible = true;
        neonRig.set(col);
      } else if (neonRig) {
        neonRig.group.visible = false;
      }
    },
    setFrontNeon(visible: boolean) {
      frontNeonVisible = visible;
      if (neonRig) neonRig.front.visible = visible;
    }
  } as VehicleRig & { setPaint(paintObj: { metalness: number; roughness: number }): void };
}
