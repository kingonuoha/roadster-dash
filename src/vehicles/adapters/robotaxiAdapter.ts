/* eslint-disable @typescript-eslint/no-explicit-any */
import type { VehicleRig } from '../../types/game';
import { createRobotaxiModel } from '../models/robotaxiModel.js';
import type { VehicleBuildOptions, VehicleEngineKit } from './vehicleKit';

const ROBO_ROTATING_SUFFIXES = [
  '-tire',
  '-aero-disc-cover',
  '-aero-accent-ring',
  '-aero-louvers-instanced',
  '-brake-rotor'
];

const ROBO_AERO_SUFFIXES = ['-aero-disc-cover', '-aero-accent-ring', '-aero-louvers-instanced'];

const ROBO_NEON_BARS: number[][] = [
  [0.022, 0.018, 1.52, -0.7, 0.175, 0],
  [0.022, 0.018, 1.52, 0.7, 0.175, 0],
  [1.04, 0.016, 0.022, 0, 0.155, -2.12],
  [1.02, 0.016, 0.022, 0, 0.185, 2.08]
];

export function buildRobotaxiRig(
  kit: VehicleEngineKit,
  { plateText = 'ROBOTXI', neonGround = true }: VehicleBuildOptions = {}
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
  n.wheelSpoke.side = THREE.DoubleSide;
  n.wheelInsert.side = THREE.DoubleSide;
  n.wheelLip.side = THREE.DoubleSide;

  const rootGroup = new THREE.Group();
  const bodyGroup = new THREE.Group();
  rootGroup.add(bodyGroup);

  const cybercabRoot = createRobotaxiModel(THREE, { materials: n });
  cybercabRoot.name = 'robotaxi-model';
  cybercabRoot.rotation.y = Math.PI;
  bodyGroup.add(cybercabRoot);

  const wheels: any[] = [];
  const wheelHooks: any[] = [];
  const shieldSurfaces: any[] = [];
  const emptyHubGeo = new THREE.BufferGeometry();
  emptyHubGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(0), 3));

  const wheelNames = [
    'wheel-front-left',
    'wheel-front-right',
    'wheel-rear-left',
    'wheel-rear-right'
  ];

  for (const wcName of wheelNames) {
    const wheelPivot = cybercabRoot.getObjectByName(wcName);
    if (!wheelPivot) continue;

    const { rTire, rRim, rHub, w, side, front } = wheelPivot.userData;
    const hubRad = rHub || rRim;
    const halfW = w * 0.5;
    const spinGroup = new THREE.Group();
    spinGroup.name = `${wcName}-spin`;

    const toMove = wheelPivot.children.filter((c: any) =>
      ROBO_ROTATING_SUFFIXES.some((sub) => c.name && c.name.endsWith(sub))
    );
    for (const c of toMove) {
      wheelPivot.remove(c);
      spinGroup.add(c);
    }

    const aeroGroup = new THREE.Group();
    aeroGroup.name = `${wcName}-aero-group`;
    const toAero = spinGroup.children.filter((c: any) =>
      ROBO_AERO_SUFFIXES.some((sub) => c.name && c.name.endsWith(sub))
    );
    for (const c of toAero) {
      spinGroup.remove(c);
      aeroGroup.add(c);
    }
    spinGroup.add(aeroGroup);

    const customHubGroup = new THREE.Group();
    customHubGroup.name = `${wcName}-custom-hub`;
    customHubGroup.visible = false;

    const barrelGeo = new THREE.CylinderGeometry(hubRad * 0.99, hubRad * 0.99, halfW * 1.72, 32);
    barrelGeo.rotateZ(Math.PI / 2);
    const barrelMesh = new THREE.Mesh(barrelGeo, n.wheelDark);
    barrelMesh.name = `${wcName}-custom-barrel`;
    barrelMesh.castShadow = false;
    barrelMesh.receiveShadow = true;
    customHubGroup.add(barrelMesh);

    const scaledHub = new THREE.Group();
    scaledHub.name = `${wcName}-scaled-hub`;
    scaledHub.position.x = side * (halfW * 0.9 - kit.wheelHubOffset);
    const hubScale = hubRad / 0.258;
    scaledHub.scale.set(1, hubScale, hubScale);

    const spokeMesh = new THREE.Mesh(emptyHubGeo, n.wheelSpoke);
    const insertMesh = new THREE.Mesh(emptyHubGeo, n.wheelInsert);
    const lipMesh = new THREE.Mesh(emptyHubGeo, n.wheelLip);
    spokeMesh.receiveShadow = insertMesh.receiveShadow = lipMesh.receiveShadow = true;
    spokeMesh.castShadow = insertMesh.castShadow = lipMesh.castShadow = false;
    scaledHub.add(insertMesh, spokeMesh, lipMesh);
    customHubGroup.add(scaledHub);
    spinGroup.add(customHubGroup);

    wheelPivot.add(spinGroup);
    wheels.push({ wheel: wheelPivot, spin: spinGroup, front: !!front, radius: rTire });
    wheelHooks.push({ side, aeroGroup, customHubGroup, spokeMesh, insertMesh, lipMesh });
  }

  const interiorGroup = cybercabRoot.getObjectByName('cabin-interior-and-trunk-group');
  const isDescendantOf = (node: any, ancestor: any): boolean => {
    for (let p = node; p && p !== cybercabRoot; p = p.parent) {
      if (p === ancestor) return true;
    }
    return false;
  };

  let rearLedMat: any = null;
  cybercabRoot.traverse((obj: any) => {
    if (obj.material) {
      const matsArr = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of matsArr) {
        if (m.name === 'rear-led-blade-red') rearLedMat = m;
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
      if (wheelHooks.some((w) => isDescendantOf(obj, w.customHubGroup) || isDescendantOf(obj, w.aeroGroup))) {
        return;
      }
      const nm = obj.name || '';
      if (
        nm.startsWith('door-interior-') ||
        nm.startsWith('door-emergency-') ||
        nm.startsWith('door-butterfly-') ||
        nm.startsWith('door-ambient-') ||
        nm.startsWith('door-bottom-edge-seal-') ||
        nm.startsWith('door-inner-shell-') ||
        nm.startsWith('door-window-belt-seal-') ||
        nm.startsWith('door-shutface-') ||
        nm.startsWith('door-step-in-') ||
        nm.startsWith('door-sill-') ||
        nm.startsWith('sill-scuff-plate-') ||
        nm.includes('-door-jamb-') ||
        nm.startsWith('underbody-') ||
        nm.startsWith('wireless-inductive-') ||
        nm.startsWith('wheel-well-') ||
        nm.endsWith('-brake-rotor') ||
        nm.includes('-aero-') ||
        nm.includes('-custom-hub') ||
        nm.includes('plate')
      ) {
        return;
      }
      shieldSurfaces.push(obj);
    }
  });

  const hatchPivot = cybercabRoot.getObjectByName('rear-hatch-pivot');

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

  // Rear venturi boost vents (no underside rocket hardware or hover plumes)
  [-0.28, -0.095, 0.095, 0.28].forEach((pos, idx) =>
    addNozzle(`R${idx + 1}`, new THREE.Vector3(pos, 0.42, 2.16), new THREE.Vector3(0, 0, 1), 0.08, true)
  );
  addNozzle('L1', new THREE.Vector3(-0.56, 0.11, -1.36), new THREE.Vector3(0, -1, 0), 0, false);
  addNozzle('L2', new THREE.Vector3(0.56, 0.11, -1.36), new THREE.Vector3(0, -1, 0), 0, false);
  addNozzle('L3', new THREE.Vector3(-0.58, 0.11, 1.36), new THREE.Vector3(0, -1, 0), 0, false);
  addNozzle('L4', new THREE.Vector3(0.58, 0.11, 1.36), new THREE.Vector3(0, -1, 0), 0, false);
  addNozzle('S1', new THREE.Vector3(-0.84, 0.48, 0), new THREE.Vector3(-1, 0, 0), 0, false);
  addNozzle('S2', new THREE.Vector3(0.84, 0.48, 0), new THREE.Vector3(1, 0, 0), 0, false);

  Object.assign(nozzleColors, kit.bindNozzleUniforms(nozzleCavities, bodyGroup));

  let wingVal = 0;
  let neonRig: ReturnType<VehicleEngineKit['createNeon']> | null = null;
  let frontNeonVisible = true;
  let curWheelStyle = 'aero';
  const initPlate = !plateText || plateText === kit.plateFallback ? 'ROBOTXI' : plateText;
  let currentPlate = initPlate;

  const plateBacking = kit.createBoxMesh(
    0.32,
    0.15,
    0.012,
    new THREE.MeshPhysicalMaterial({ color: '#1b2325', roughness: 0.65, metalness: 0.2 }),
    0,
    0.65,
    -2.15
  );
  plateBacking.name = 'rear-plate-backing';
  const uPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.135),
    new THREE.MeshStandardMaterial({ map: kit.createPlateTexture(initPlate), roughness: 0.48, metalness: 0.25 })
  );
  uPlate.name = 'rear-license-plate';
  uPlate.position.set(0, 0.65, -2.158);
  uPlate.rotation.y = Math.PI;
  cybercabRoot.add(plateBacking);
  cybercabRoot.add(uPlate);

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

  return {
    group: rootGroup,
    body: bodyGroup,
    wheels,
    nozzles,
    materials: n,
    shieldSurfaces,
    plumes,
    __vehicleType: 'robotaxi',
    setWing(val: number) {
      wingVal = val;
      if (hatchPivot) {
        hatchPivot.rotation.x = val * 0.045;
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
      const resolved = !txt || txt === kit.plateFallback ? 'ROBOTXI' : txt;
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
            bars: ROBO_NEON_BARS,
            groundPos: [0, 0.035, 0],
            groundSize: [2.5, 4.9]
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
