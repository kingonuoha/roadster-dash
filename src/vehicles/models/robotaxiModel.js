// Parametric Cybercab (Tesla Robotaxi) 3D procedural sculpture.
// Smooth multi-station spline lofting with rounded front fender haunches,
// seamless flush butterfly doors, teardrop dark glass canopy, solid windowless
// fastback deck, wraparound front/rear LED lightbars, dual lower rear corner
// bumper lamps, and smooth 64-segment full-face convex champagne-gold aero discs.

export function createRobotaxiModel(THREE, kit = {}) {
  const root = new THREE.Group();
  root.name = 'cybercab-robotaxi-root';

  const extMats = kit.materials || null;
  const col = (hex) => new THREE.Color(hex);

  // ---------------------------------------------------------------------------
  // 1. PBR Materials
  // ---------------------------------------------------------------------------
  const mats = {
    cyberGoldSilver:
      (extMats && extMats.body) ||
      new THREE.MeshPhysicalMaterial({
        color: col('#cfa86e'),
        metalness: 0.90,
        roughness: 0.24,
        clearcoat: 0.72,
        clearcoatRoughness: 0.11,
        envMapIntensity: 1.55
      }),

    cyberSteelMid:
      (extMats && extMats.wing) ||
      new THREE.MeshPhysicalMaterial({
        color: col('#2d2924'),
        metalness: 0.72,
        roughness: 0.36,
        clearcoat: 0.45,
        clearcoatRoughness: 0.18,
        envMapIntensity: 1.25
      }),

    cyberDarkArmor: new THREE.MeshPhysicalMaterial({
      color: col('#121317'),
      metalness: 0.22,
      roughness: 0.62
    }),

    glossBlackTrim: new THREE.MeshPhysicalMaterial({
      color: col('#08090c'),
      metalness: 0.30,
      roughness: 0.18,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08
    }),

    armorGlass:
      (extMats && extMats.glass) ||
      new THREE.MeshPhysicalMaterial({
        color: col('#0a0d14'),
        metalness: 0.16,
        roughness: 0.04,
        envMapIntensity: 1.85,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03
      }),

    frontLed: new THREE.MeshPhysicalMaterial({
      color: col('#ffffff'),
      emissive: col('#f4f9ff'),
      emissiveIntensity: 3.1,
      roughness: 0.10,
      metalness: 0.0
    }),

    rearLed: new THREE.MeshPhysicalMaterial({
      name: 'rear-led-blade-red',
      color: col('#ff2e0d'),
      emissive: col('#ff2608'),
      emissiveIntensity: 3.6,
      roughness: 0.14,
      metalness: 0.0
    }),

    rearLowerMarkerLed: new THREE.MeshPhysicalMaterial({
      color: col('#ff4212'),
      emissive: col('#ff3508'),
      emissiveIntensity: 2.75,
      roughness: 0.16,
      metalness: 0.0
    }),

    tireRubber: new THREE.MeshPhysicalMaterial({
      color: col('#14161b'),
      metalness: 0.06,
      roughness: 0.82
    }),

    aeroLipMetallic: new THREE.MeshPhysicalMaterial({
      color: col('#dfc08e'),
      metalness: 0.90,
      roughness: 0.18,
      clearcoat: 0.70,
      clearcoatRoughness: 0.10
    }),

    interiorCharcoal: new THREE.MeshPhysicalMaterial({
      color: col('#1b1c20'),
      metalness: 0.08,
      roughness: 0.82
    }),

    seatWarmSand: new THREE.MeshPhysicalMaterial({
      color: col('#cbbba6'),
      metalness: 0.04,
      roughness: 0.72
    }),

    infotainmentGlow: new THREE.MeshPhysicalMaterial({
      color: col('#141c24'),
      emissive: col('#38bdf8'),
      emissiveIntensity: 0.65,
      roughness: 0.18
    }),

    brakeRotorSteel: new THREE.MeshPhysicalMaterial({
      color: col('#808690'),
      metalness: 0.86,
      roughness: 0.30
    })
  };

  // ---------------------------------------------------------------------------
  // 2. Smooth Parametric Spline & Indexed Mesh Helpers
  // ---------------------------------------------------------------------------
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  /** Evaluates a smooth C1 Catmull-Rom curve over sorted [z, val] control knots. */
  function sampleSpline(knots, z) {
    if (z >= knots[0][0]) return knots[0][1];
    const last = knots.length - 1;
    if (z <= knots[last][0]) return knots[last][1];

    let i = 0;
    while (i < last - 1 && z < knots[i + 1][0]) i++;

    const p1 = knots[i];
    const p2 = knots[i + 1];
    const p0 = knots[Math.max(0, i - 1)];
    const p3 = knots[Math.min(last, i + 2)];

    const span = p1[0] - p2[0];
    const t = span > 1e-6 ? clamp((p1[0] - z) / span, 0, 1) : 0;
    const t2 = t * t;
    const t3 = t2 * t;

    const m1 =
      i === 0
        ? p2[1] - p1[1]
        : ((p2[1] - p0[1]) / Math.max(1e-5, p0[0] - p2[0])) * span;
    const m2 =
      i + 1 === last
        ? p2[1] - p1[1]
        : ((p3[1] - p1[1]) / Math.max(1e-5, p1[0] - p3[0])) * span;

    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;

    return h00 * p1[1] + h10 * m1 + h01 * p2[1] + h11 * m2;
  }

  /**
   * Builds a shared-vertex indexed grid surface so vertex normals interpolate
   * smoothly across all stations without flat Cybertruck creases.
   */
  function createLoftedGrid(uSteps, vSteps, evalFn, material, opts = {}) {
    const {
      flipWinding = false,
      name = '',
      castShadow = true,
      receiveShadow = true
    } = opts;

    const cols = vSteps + 1;
    const positions = [];
    const indices = [];

    for (let iu = 0; iu <= uSteps; iu++) {
      const u = iu / uSteps;
      for (let iv = 0; iv <= vSteps; iv++) {
        const v = iv / vSteps;
        const p = evalFn(u, v);
        positions.push(p[0], p[1], p[2]);
      }
    }

    for (let iu = 0; iu < uSteps; iu++) {
      for (let iv = 0; iv < vSteps; iv++) {
        const a = iu * cols + iv;
        const b = (iu + 1) * cols + iv;
        const c = (iu + 1) * cols + (iv + 1);
        const d = iu * cols + (iv + 1);

        if (flipWinding) {
          indices.push(a, d, b, b, d, c);
        } else {
          indices.push(a, b, d, b, c, d);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, material);
    if (name) mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    return mesh;
  }

  /**
   * Revolves a 2D wheel profile [(xAxial, radius), ...] directly around the X-axis.
   * Because axial X is explicit (no LatheGeometry rotateZ sign ambiguity), left/right
   * outward normals remain smooth, cylindrical (64 segments), and verifiable.
   */
  function createRevolvedXMesh(segments, profilePts, material, opts = {}) {
    return createLoftedGrid(
      segments,
      profilePts.length - 1,
      (u, v) => {
        const idx = v * (profilePts.length - 1);
        const i0 = Math.min(profilePts.length - 2, Math.floor(idx));
        const frac = idx - i0;
        const x = lerp(profilePts[i0][0], profilePts[i0 + 1][0], frac);
        const r = lerp(profilePts[i0][1], profilePts[i0 + 1][1], frac);
        const theta = u * Math.PI * 2;
        return [x, Math.sin(theta) * r, Math.cos(theta) * r];
      },
      material,
      opts
    );
  }

  // ---------------------------------------------------------------------------
  // 3. Vehicle Proportions & Watertight Greenhouse + Body Functions
  // ---------------------------------------------------------------------------
  const Z_NOSE_TIP = 2.155;
  const Z_TAIL_TIP = -2.135;

  const Z_FRONT_AXLE = 1.36;
  const R_FRONT_TIRE = 0.375;
  const R_FRONT_ARCH = 0.398;
  const Y_FRONT_WHEEL = R_FRONT_TIRE;

  const Z_REAR_AXLE = -1.36;
  const R_REAR_TIRE = 0.395;
  const R_REAR_ARCH = 0.418;
  const Y_REAR_WHEEL = R_REAR_TIRE;

  // Seamless door & greenhouse stations:
  // Hood ends at Z_COWL_FRONT (+0.88) matching fenderSide & door front edge cleanly.
  // Greenhouse canopy runs Z_CANOPY_FRONT (+1.04) back to teardrop tip Z_CANOPY_REAR (-0.78).
  const Z_DOOR_FRONT = 0.88;
  const Z_DOOR_REAR = -0.36;
  const Z_CANOPY_FRONT = 1.04;
  const Z_CANOPY_REAR = -0.78;

  const zFrontAt = (xFrac) => Z_NOSE_TIP - 0.195 * Math.pow(clamp(xFrac, 0, 1), 2.15);
  const zRearAt = (xFrac) => Z_TAIL_TIP + 0.115 * Math.pow(clamp(xFrac, 0, 1), 2.25);

  const HALF_W_KNOTS = [
    [2.16, 0.815],
    [1.82, 0.885],
    [1.36, 0.920],
    [0.88, 0.912],
    [0.25, 0.904],
    [-0.36, 0.920],
    [-0.95, 0.942],
    [-1.36, 0.948],
    [-1.78, 0.908],
    [-2.14, 0.822]
  ];

  // Top center spline (hood center -> raked windshield -> teardrop roof -> fastback Kamm tail)
  const CENTER_TOP_KNOTS = [
    [2.16, 0.592],
    [1.92, 0.668],
    [1.50, 0.760],
    [1.04, 0.840],
    [0.56, 1.135],
    [0.16, 1.340],
    [-0.08, 1.374],
    [-0.48, 1.326],
    [-0.78, 1.252],
    [-1.12, 1.160],
    [-1.48, 1.052],
    [-1.82, 0.942],
    [-2.14, 0.855]
  ];

  // Outer beltline / shoulder crease along side body
  const BELT_Y_KNOTS = [
    [2.16, 0.614],
    [1.82, 0.692],
    [1.36, 0.826],
    [0.88, 0.844],
    [0.22, 0.892],
    [-0.36, 0.952],
    [-0.78, 0.992],
    [-1.02, 1.002],
    [-1.36, 0.985],
    [-1.80, 0.918],
    [-2.14, 0.852]
  ];

  // Glass canopy half-width from windshield base (+1.04) back to rear deck teardrop point (-0.78)
  const CANOPY_W_KNOTS = [
    [1.04, 0.720],
    [0.88, 0.708],
    [0.55, 0.680],
    [0.16, 0.625],
    [-0.12, 0.600],
    [-0.36, 0.542],
    [-0.58, 0.360],
    [-0.78, 0.018]
  ];

  const getMaxHalfW = (z) => sampleSpline(HALF_W_KNOTS, z);
  const getCenterTopY = (z) => sampleSpline(CENTER_TOP_KNOTS, z);
  const getBeltY = (z) => sampleSpline(BELT_Y_KNOTS, z);
  const getCanopyHalfW = (z) => (z < Z_CANOPY_REAR || z > Z_CANOPY_FRONT ? 0 : sampleSpline(CANOPY_W_KNOTS, z));

  // Circular wheel arch cutoff curve with continuous rocker floor before/after arches
  function getLowerSideY(z, frontFloorY = 0.280, rearTailFloorY = null) {
    const df = Math.abs(z - Z_FRONT_AXLE);
    if (df < R_FRONT_ARCH) {
      const archY = Y_FRONT_WHEEL + Math.sqrt(Math.max(0, R_FRONT_ARCH * R_FRONT_ARCH - df * df));
      return Math.max(frontFloorY, archY);
    }
    const dr = Math.abs(z - Z_REAR_AXLE);
    const baseFloor = rearTailFloorY !== null && z < Z_REAR_AXLE ? rearTailFloorY : frontFloorY;
    if (dr < R_REAR_ARCH) {
      const archY = Y_REAR_WHEEL + Math.sqrt(Math.max(0, R_REAR_ARCH * R_REAR_ARCH - dr * dr));
      return Math.max(baseFloor, archY);
    }
    return baseFloor;
  }

  function getHoodSurfacePoint(z, absXFrac) {
    const maxW = getMaxHalfW(z);
    const baseY = getCenterTopY(z);
    const beltY = getBeltY(z);

    const zWeight = smoothstep(0.86, 1.28, z) * smoothstep(2.14, 1.80, z);
    const fenderPeak = Math.exp(-Math.pow((absXFrac - 0.78) / 0.24, 2));
    const centerDip = Math.exp(-Math.pow(absXFrac / 0.42, 2)) * 0.012 * zWeight;

    const shoulderRoll = smoothstep(0.76, 1.0, absXFrac);
    const targetOuterY = lerp(baseY, beltY, shoulderRoll);

    const y = targetOuterY + 0.048 * zWeight * fenderPeak - centerDip;
    const x = maxW * absXFrac * (1 - 0.015 * Math.pow(absXFrac, 4));
    return [x, y, z];
  }

  /**
   * Exact shared side-body cross-section evaluated identically by front fender,
   * butterfly doors, and rear quarter flanks so shut-lines meet cleanly with zero steps.
   */
  function getSideBodyPoint(side, z, t, bottomYOverride = null) {
    const maxW = getMaxHalfW(z);
    const yBot = bottomYOverride !== null ? bottomYOverride : getLowerSideY(z, 0.280);
    const yTop = getBeltY(z);
    const y = lerp(yBot, yTop, t);

    const lowerTuck = (1 - smoothstep(0.0, 0.22, t)) * 0.036;
    const upperRoll = smoothstep(0.74, 1.0, t) * 0.042;
    const barrel = Math.sin(t * Math.PI) * 0.022;
    const x = side * (maxW + barrel - lowerTuck - upperRoll);
    return [x, y, z];
  }

  /**
   * Shared greenhouse coordinates along z in [-0.78, +1.04]:
   * - canopyEdge: outer boundary of dark glass canopy
   * - railOuter: lower/outer border of slim champagne-gold roof halo above side window
   * - beltTop: upper outer beltline of side body
   */
  function getGreenhouseCrossSection(side, z) {
    const canopyW = getCanopyHalfW(z);
    const topCenterY = getCenterTopY(z);
    // Outer canopy glass sits 3.4cm below center crown along lateral tumblehome
    const canopyEdgeX = side * canopyW;
    const canopyEdgeY = topCenterY - 0.036 * smoothstep(-0.78, 0.15, z);

    const beltPt = getSideBodyPoint(side, z, 1.0, 0.280);
    const beltX = beltPt[0];
    const beltY = beltPt[1];

    // Slim 4.4cm gold halo rail bordering glass canopy from cowl (+1.04) back to door rear (-0.36),
    // then widening smoothly across C-pillar quarter [-0.36 -> -0.78] straight onto beltline!
    const qtrT = smoothstep(-0.36, -0.78, z);
    const railBaseX = lerp(side * (canopyW + 0.044), beltX, qtrT);
    const railBaseY = lerp(canopyEdgeY - 0.018, beltY, qtrT);

    return {
      canopyEdge: [canopyEdgeX, canopyEdgeY, z],
      railOuter: [railBaseX, railBaseY, z],
      beltTop: beltPt
    };
  }

  // ---------------------------------------------------------------------------
  // 4. Sculpted Smooth Bodywork (Front Clamshell, Rear Haunches & Fastback Deck)
  // ---------------------------------------------------------------------------

  // A. Hood & Front Fender Clamshell
  const frontClamshell = new THREE.Group();
  frontClamshell.name = 'front-hood-fenders-smooth';

  for (const side of [1, -1]) {
    // Hood top surface up to cowl Z_CANOPY_FRONT / Z_DOOR_FRONT
    const hoodHalf = createLoftedGrid(
      30,
      20,
      (u, v) => {
        const zEdge = zFrontAt(v);
        // Inner hood stretches cleanly to windshield base (+1.04); outer fender continues smoothly to +0.88!
        const zEnd = lerp(Z_CANOPY_FRONT, Z_DOOR_FRONT, smoothstep(0.78, 1.0, v));
        const z = lerp(zEdge, zEnd, u);
        const p = getHoodSurfacePoint(z, v);
        const noseLipDrop = (1 - smoothstep(0.0, 0.12, u)) * 0.006;
        return [side * p[0], p[1] - noseLipDrop, p[2]];
      },
      mats.cyberGoldSilver,
      { flipWinding: side > 0 }
    );
    frontClamshell.add(hoodHalf);

    // Front Fender Cheek (zFront corner back to door front edge z = +0.88)
    const fenderSide = createLoftedGrid(
      34,
      14,
      (u, v) => {
        const zLead = zFrontAt(1.0);
        const z = lerp(zLead, Z_DOOR_FRONT, u);
        const pt = getSideBodyPoint(side, z, v, getLowerSideY(z, 0.280));
        const cornerBlend = 1 - smoothstep(0.0, 0.14, u);
        pt[0] *= 1 - cornerBlend * 0.085;
        return pt;
      },
      mats.cyberGoldSilver,
      { flipWinding: side < 0 }
    );
    frontClamshell.add(fenderSide);

    // Fixed Forward A-Pillar Transition (z = +1.04 cowl to +0.88 door leading edge)
    const fwdPillarBridge = createLoftedGrid(
      10,
      6,
      (u, v) => {
        const z = lerp(Z_CANOPY_FRONT, Z_DOOR_FRONT, u);
        const cs = getGreenhouseCrossSection(side, z);
        return [
          lerp(cs.canopyEdge[0], cs.railOuter[0], v),
          lerp(cs.canopyEdge[1], cs.railOuter[1], v),
          z
        ];
      },
      mats.cyberGoldSilver,
      { flipWinding: side > 0 }
    );
    frontClamshell.add(fwdPillarBridge);

    // Fixed Forward Corner Glass Triangle (bridges windshield base to door glass leading edge at +0.88)
    const fwdCornerGlass = createLoftedGrid(
      10,
      6,
      (u, v) => {
        const z = lerp(Z_CANOPY_FRONT, Z_DOOR_FRONT, u);
        const cs = getGreenhouseCrossSection(side, z);
        const x = lerp(cs.beltTop[0] - side * 0.004, cs.railOuter[0], v);
        const y = lerp(cs.beltTop[1], cs.railOuter[1], v);
        return [x, y, z];
      },
      mats.armorGlass,
      { flipWinding: side < 0 }
    );
    frontClamshell.add(fwdCornerGlass);
  }

  // Smooth Rounded Front Bumper Apron
  const frontBumperApron = createLoftedGrid(
    28,
    12,
    (u, v) => {
      const s = u * 2 - 1;
      const xFrac = Math.abs(s);
      const maxW = getMaxHalfW(zFrontAt(xFrac));
      const x = s * maxW * 0.96;

      const vConvex = Math.sin(v * Math.PI * 0.85) * 0.022;
      const z = zFrontAt(xFrac) - 0.012 + vConvex - (1 - smoothstep(0.0, 0.35, v)) * 0.042;
      const cornerLift = Math.pow(xFrac, 2) * 0.035;
      const y = lerp(0.276, 0.552, v) + cornerLift * (1 - v * 0.45);
      return [x, y, z];
    },
    mats.cyberGoldSilver,
    { flipWinding: false, name: 'front-smooth-bumper' }
  );
  frontClamshell.add(frontBumperApron);

  // Matte-Black Lower Front Chin Splitter & Recessed Grille Intake
  const frontLowerSplitter = createLoftedGrid(
    26,
    10,
    (u, v) => {
      const s = u * 2 - 1;
      const xFrac = Math.abs(s);
      const maxW = getMaxHalfW(zFrontAt(xFrac));
      const x = s * maxW * 0.935;
      const z = zFrontAt(xFrac) - 0.032 - (1 - v) * 0.095;
      const y = lerp(0.165, 0.282, v);
      return [x, y, z];
    },
    mats.cyberDarkArmor,
    { flipWinding: false, name: 'front-lower-splitter-intake' }
  );
  frontClamshell.add(frontLowerSplitter);
  root.add(frontClamshell);

  // ---------------------------------------------------------------------------
  // B. Front Recessed Visor Channel + Wraparound White LED Blade
  // ---------------------------------------------------------------------------
  const frontVisorSlot = createLoftedGrid(
    28,
    4,
    (u, v) => {
      const s = u * 2 - 1;
      const xFrac = Math.abs(s);
      const maxW = getMaxHalfW(zFrontAt(xFrac));
      const x = s * maxW * 0.972;
      const z = zFrontAt(xFrac) - 0.010;
      const y = lerp(0.550, 0.585, v) + Math.pow(xFrac, 2) * 0.028;
      return [x, y, z];
    },
    mats.glossBlackTrim,
    { flipWinding: false }
  );
  root.add(frontVisorSlot);

  const frontLedBlade = createLoftedGrid(
    32,
    4,
    (u, v) => {
      const s = u * 2 - 1;
      const xFrac = Math.abs(s);
      const maxW = getMaxHalfW(zFrontAt(xFrac));
      const x = s * maxW * 0.978;
      const z = zFrontAt(xFrac) + 0.002;
      const cornerFlare = smoothstep(0.62, 0.96, xFrac) * 0.009;
      const halfThick = 0.0065 + cornerFlare;
      const yMid = 0.568 + Math.pow(xFrac, 2) * 0.028;
      const y = lerp(yMid - halfThick, yMid + halfThick, v);
      return [x, y, z];
    },
    mats.frontLed,
    { flipWinding: false, name: 'front-matrix-lightbar-led', castShadow: false }
  );
  root.add(frontLedBlade);

  // ---------------------------------------------------------------------------
  // C. Flush Matte-Black Lower Side Rocker Skirts & Clean Wheelhouse Liners
  // ---------------------------------------------------------------------------
  for (const side of [1, -1]) {
    // Matches getSideBodyPoint(..., t=0) top edge seamlessly at y=0.280!
    const rockerSkirt = createLoftedGrid(
      18,
      6,
      (u, v) => {
        const z = lerp(0.95, -0.95, u);
        const topEdgeX = getSideBodyPoint(side, z, 0.0, 0.280)[0];
        const y = lerp(0.165, 0.280, v);
        const tuckIn = (1 - v) * 0.030;
        return [topEdgeX - side * tuckIn, y, z];
      },
      mats.cyberDarkArmor,
      { flipWinding: side < 0, name: `rocker-skirt-${side > 0 ? 'left' : 'right'}` }
    );
    root.add(rockerSkirt);
  }

  const underbodyFloor = new THREE.Mesh(
    new THREE.BoxGeometry(1.56, 0.035, 3.62),
    mats.cyberDarkArmor
  );
  underbodyFloor.position.set(0, 0.165, 0.0);
  root.add(underbodyFloor);

  // Clean recessed dark wheelhouse liners + inward-returned circular arch flange (NO floating hoops!)
  for (const [zAxle, yWheel, rWell] of [
    [Z_FRONT_AXLE, Y_FRONT_WHEEL, R_FRONT_ARCH - 0.004],
    [Z_REAR_AXLE, Y_REAR_WHEEL, R_REAR_ARCH - 0.004]
  ]) {
    for (const side of [1, -1]) {
      const tub = new THREE.Mesh(
        new THREE.CylinderGeometry(rWell, rWell, 0.30, 36, 1, false),
        mats.cyberDarkArmor
      );
      tub.rotation.z = Math.PI / 2;
      tub.position.set(side * 0.72, yWheel, zAxle);
      root.add(tub);

      // Inward-folded sheetmetal fender return flange lining the exact lower arch contour
      const archReturnFlange = createLoftedGrid(
        28,
        3,
        (u, v) => {
          const ang = lerp(0.12, Math.PI - 0.12, u);
          const r = rWell + 0.002;
          const z = zAxle + Math.cos(ang) * r;
          const y = yWheel + Math.sin(ang) * r;
          const bodyX = getSideBodyPoint(side, z, 0.0, y)[0];
          const x = bodyX - side * lerp(0.002, 0.048, v);
          return [x, y, z];
        },
        mats.cyberDarkArmor,
        { flipWinding: side > 0, name: `arch-return-${side > 0 ? 'left' : 'right'}` }
      );
      root.add(archReturnFlange);
    }
  }

  // ---------------------------------------------------------------------------
  // D. Rear Quarter Haunches, C-Pillar Sail, Solid Fastback Deck & Rear Bumper
  // ---------------------------------------------------------------------------
  const rearQuarterBody = new THREE.Group();
  rearQuarterBody.name = 'rear-haunches-and-fastback';

  for (const side of [1, -1]) {
    // 1. Rear quarter side flank (seamless y=0.280 matching door & rocker in front of rear wheel!)
    const rearSide = createLoftedGrid(
      38,
      14,
      (u, v) => {
        const z = lerp(Z_DOOR_REAR, zRearAt(1.0), u);
        const tailFloorY = lerp(0.280, 0.425, smoothstep(Z_REAR_AXLE - 0.32, zRearAt(1.0), z));
        const botY = getLowerSideY(z, 0.280, tailFloorY);
        const pt = getSideBodyPoint(side, z, v, botY);
        const cornerCurve = smoothstep(0.86, 1.0, u);
        pt[0] *= 1 - cornerCurve * 0.068;
        return pt;
      },
      mats.cyberGoldSilver,
      { flipWinding: side < 0 }
    );
    rearQuarterBody.add(rearSide);

    // 2. C-Pillar Sail Rail (z = -0.36 to teardrop tip z = -0.78):
    //    Continuously bridges the door roof rail cleanly above rear quarter glass,
    //    widening seamlessly into the fastback rear deck at z = -0.78!
    const cPillarSail = createLoftedGrid(
      18,
      8,
      (u, v) => {
        const z = lerp(Z_DOOR_REAR, Z_CANOPY_REAR, u);
        const cs = getGreenhouseCrossSection(side, z);
        return [
          lerp(cs.canopyEdge[0], cs.railOuter[0], v),
          lerp(cs.canopyEdge[1], cs.railOuter[1], v),
          z
        ];
      },
      mats.cyberGoldSilver,
      { flipWinding: side > 0 }
    );
    rearQuarterBody.add(cPillarSail);

    // 3. Windowless Solid Fastback Rear Deck (z = -0.78 down to curved Kamm-tail edge):
    //    Meets cPillarSail at z = -0.78 cleanly edge-to-edge with zero vertical cliff!
    const fastbackDeck = createLoftedGrid(
      32,
      18,
      (u, v) => {
        const zEnd = zRearAt(v);
        const z = lerp(Z_CANOPY_REAR, zEnd, u);
        const beltOuterX = Math.abs(getSideBodyPoint(side, z, 1.0, 0.280)[0]);
        const startCanopy = u < 0.001 ? getCanopyHalfW(Z_CANOPY_REAR) : 0;
        const xAbs = lerp(startCanopy, beltOuterX, v);
        const xFrac = clamp(xAbs / Math.max(0.01, beltOuterX), 0, 1);

        const topCenterY = getCenterTopY(z);
        const beltY = getBeltY(z);
        const deckCrown = Math.sin(xFrac * Math.PI * 0.5) * 0.010 * smoothstep(-0.78, -1.65, z);
        const y = lerp(topCenterY, beltY, Math.pow(xFrac, 1.35)) - deckCrown;
        return [side * xAbs, y, z];
      },
      mats.cyberGoldSilver,
      { flipWinding: side > 0 }
    );
    rearQuarterBody.add(fastbackDeck);
  }

  // Smooth Rear Fascia (gold mid-bumper panel between red upper LED blade and black lower diffuser)
  const rearMidFascia = createLoftedGrid(
    28,
    12,
    (u, v) => {
      const s = u * 2 - 1;
      const xFrac = Math.abs(s);
      const maxW = getMaxHalfW(zRearAt(xFrac));
      const x = s * maxW * 0.955;
      const y = lerp(0.425, 0.818, v);
      const z = zRearAt(xFrac) - 0.003 + (1 - v) * 0.032 - Math.sin(v * Math.PI) * 0.008;
      return [x, y, z];
    },
    mats.cyberGoldSilver,
    { flipWinding: true, name: 'rear-smooth-fascia' }
  );
  rearQuarterBody.add(rearMidFascia);

  // Sleek Matte-Black Lower Rear Bumper & Diffuser Apron
  const rearLowerDiffuser = createLoftedGrid(
    26,
    10,
    (u, v) => {
      const s = u * 2 - 1;
      const xFrac = Math.abs(s);
      const maxW = getMaxHalfW(zRearAt(xFrac));
      const x = s * maxW * 0.945;
      const y = lerp(0.172, 0.428, v);
      const z = zRearAt(xFrac) + 0.028 + (1 - v) * 0.088;
      return [x, y, z];
    },
    mats.cyberDarkArmor,
    { flipWinding: true, name: 'rear-lower-diffuser-bumper' }
  );
  rearQuarterBody.add(rearLowerDiffuser);
  root.add(rearQuarterBody);

  // Rear Hatch Pivot (compatible with robotaxiAdapter air-brake actuation)
  const rearHatchPivot = new THREE.Group();
  rearHatchPivot.name = 'rear-hatch-pivot';
  rearHatchPivot.position.set(0, 1.24, -0.78);
  const hatchWingTrim = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.012, 0.045),
    mats.glossBlackTrim
  );
  hatchWingTrim.position.set(0, -0.375, -1.32);
  rearHatchPivot.add(hatchWingTrim);
  root.add(rearHatchPivot);

  // ---------------------------------------------------------------------------
  // E. Rear Full-Width Wraparound Red LED Lightbar + Dual Lower Corner Accents
  // ---------------------------------------------------------------------------
  const rearVisorChannel = createLoftedGrid(
    28,
    4,
    (u, v) => {
      const s = u * 2 - 1;
      const xFrac = Math.abs(s);
      const maxW = getMaxHalfW(zRearAt(xFrac));
      const x = s * maxW * 0.962;
      const z = zRearAt(xFrac) + 0.004;
      const y = lerp(0.816, 0.854, v);
      return [x, y, z];
    },
    mats.glossBlackTrim,
    { flipWinding: true }
  );
  root.add(rearVisorChannel);

  const rearLedBlade = createLoftedGrid(
    34,
    4,
    (u, v) => {
      const s = u * 2 - 1;
      const xFrac = Math.abs(s);
      const maxW = getMaxHalfW(zRearAt(xFrac));
      const x = s * maxW * 0.968;
      const z = zRearAt(xFrac) - 0.006;
      const y = lerp(0.822, 0.848, v);
      return [x, y, z];
    },
    mats.rearLed,
    { flipWinding: true, name: 'rear-solid-red-lightbar', castShadow: false }
  );
  root.add(rearLedBlade);

  for (const side of [1, -1]) {
    const cornerLowerLed = createLoftedGrid(
      14,
      3,
      (u, v) => {
        const xFrac = lerp(0.66, 0.985, u);
        const maxW = getMaxHalfW(zRearAt(xFrac));
        const x = side * xFrac * maxW * 0.955;
        const y = lerp(0.352, 0.374, v);
        const z = zRearAt(xFrac) + 0.036;
        return [x, y, z];
      },
      mats.rearLowerMarkerLed,
      {
        flipWinding: side > 0,
        name: `rear-lower-corner-led-${side > 0 ? 'left' : 'right'}`,
        castShadow: false
      }
    );
    root.add(cornerLowerLed);
  }

  // ---------------------------------------------------------------------------
  // F. Panoramic Teardrop Glass Canopy & Flush Rear Quarter Glass
  // ---------------------------------------------------------------------------
  const glassCanopy = createLoftedGrid(
    36,
    24,
    (u, v) => {
      const z = lerp(Z_CANOPY_FRONT, Z_CANOPY_REAR, u);
      const halfW = getCanopyHalfW(z);
      const s = v * 2 - 1;
      const x = s * halfW;

      const centerRoofY = getCenterTopY(z);
      const edgeDrop = 0.036 * Math.pow(Math.abs(s), 1.65) * smoothstep(-0.78, 0.15, z);
      const archCrown = Math.cos(s * Math.PI * 0.5) * 0.014 * smoothstep(1.04, 0.35, z);
      const y = centerRoofY - edgeDrop + archCrown;
      return [x, y, z];
    },
    mats.armorGlass,
    { flipWinding: true, name: 'teardrop-panoramic-canopy-glass' }
  );
  root.add(glassCanopy);

  // Rear Quarter Glass Sail Triangles (now unobstructed between z = -0.36 and z = -0.78!)
  for (const side of [1, -1]) {
    const qtrGlass = createLoftedGrid(
      16,
      8,
      (u, v) => {
        const z = lerp(Z_DOOR_REAR, Z_CANOPY_REAR, u);
        const cs = getGreenhouseCrossSection(side, z);
        const x = lerp(cs.beltTop[0] - side * 0.004, cs.railOuter[0], v);
        const y = lerp(cs.beltTop[1], cs.railOuter[1], v);
        const glassBulge = Math.sin(v * Math.PI) * 0.012 * (1 - smoothstep(0.4, 1.0, u));
        return [x + side * glassBulge, y, z];
      },
      mats.armorGlass,
      { flipWinding: side < 0, name: `rear-quarter-glass-${side > 0 ? 'left' : 'right'}` }
    );
    root.add(qtrGlass);
  }

  // ---------------------------------------------------------------------------
  // G. Watertight Butterfly Doors (Exact Cross-Section Continuation at Shut-Lines)
  // ---------------------------------------------------------------------------
  function buildButterflyDoor(side) {
    const isLeft = side > 0;
    const pivot = new THREE.Group();
    pivot.name = isLeft ? 'door-left-pivot' : 'door-right-pivot';
    const hingePos = new THREE.Vector3(side * 0.72, 0.88, Z_DOOR_FRONT);
    pivot.position.copy(hingePos);

    const doorContent = new THREE.Group();
    doorContent.position.set(-hingePos.x, -hingePos.y, -hingePos.z);

    // 1. Sculpted Door Skin (exact shut-line match to fenderSide & rearSide!)
    const doorSkin = createLoftedGrid(
      28,
      14,
      (u, v) => {
        const z = lerp(Z_DOOR_FRONT - 0.001, Z_DOOR_REAR + 0.001, u);
        return getSideBodyPoint(side, z, v, 0.280);
      },
      mats.cyberGoldSilver,
      { flipWinding: side < 0, name: `door-skin-${isLeft ? 'left' : 'right'}` }
    );
    doorContent.add(doorSkin);

    // 2. Slim Sculpted Gold Door Roof Halo Rail (exact match to fwdPillarBridge & cPillarSail!)
    const pillarRail = createLoftedGrid(
      24,
      6,
      (u, v) => {
        const z = lerp(Z_DOOR_FRONT - 0.001, Z_DOOR_REAR + 0.001, u);
        const cs = getGreenhouseCrossSection(side, z);
        return [
          lerp(cs.canopyEdge[0], cs.railOuter[0], v),
          lerp(cs.canopyEdge[1], cs.railOuter[1], v),
          z
        ];
      },
      mats.cyberGoldSilver,
      { flipWinding: side > 0 }
    );
    doorContent.add(pillarRail);

    // 3. Flush Dark Door Window Glass (exact match to fwdCornerGlass & qtrGlass!)
    const doorGlass = createLoftedGrid(
      24,
      10,
      (u, v) => {
        const z = lerp(Z_DOOR_FRONT - 0.002, Z_DOOR_REAR + 0.002, u);
        const cs = getGreenhouseCrossSection(side, z);
        const x = lerp(cs.beltTop[0] - side * 0.004, cs.railOuter[0], v);
        const y = lerp(cs.beltTop[1], cs.railOuter[1], v);
        const glassBulge = Math.sin(v * Math.PI) * 0.012;
        return [x + side * glassBulge, y, z];
      },
      mats.armorGlass,
      { flipWinding: side < 0 }
    );
    doorContent.add(doorGlass);

    // 4. Clean Interior Door Card (tucked cleanly inside outer skin)
    const doorCard = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.40, 1.08),
      mats.interiorCharcoal
    );
    doorCard.position.set(side * 0.755, 0.61, (Z_DOOR_FRONT + Z_DOOR_REAR) * 0.5);
    doorContent.add(doorCard);

    pivot.add(doorContent);
    return pivot;
  }

  const leftDoorPivot = buildButterflyDoor(1);
  const rightDoorPivot = buildButterflyDoor(-1);
  root.add(leftDoorPivot, rightDoorPivot);

  // ---------------------------------------------------------------------------
  // 5. Autonomous Cabin Interior (Steering-Wheel-Free Dual Lounge + Display)
  // ---------------------------------------------------------------------------
  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'cabin-interior-and-trunk-group';

  const cabinTub = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.075, 1.48),
    mats.interiorCharcoal
  );
  cabinTub.position.set(0, 0.25, 0.14);
  interiorGroup.add(cabinTub);

  const centerArmrest = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.25, 1.04),
    mats.interiorCharcoal
  );
  centerArmrest.position.set(0, 0.46, 0.14);
  interiorGroup.add(centerArmrest);

  for (const sx of [-0.36, 0.36]) {
    const cushion = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.13, 0.52),
      mats.seatWarmSand
    );
    cushion.position.set(sx, 0.41, 0.04);
    interiorGroup.add(cushion);

    const backrest = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.62, 0.13),
      mats.seatWarmSand
    );
    backrest.position.set(sx, 0.72, -0.22);
    backrest.rotation.x = -0.24;
    interiorGroup.add(backrest);

    const headrest = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.19, 0.10),
      mats.seatWarmSand
    );
    headrest.position.set(sx, 1.07, -0.29);
    headrest.rotation.x = -0.18;
    interiorGroup.add(headrest);
  }

  const dashBeam = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 0.15, 0.34),
    mats.interiorCharcoal
  );
  dashBeam.position.set(0, 0.76, 0.64);
  dashBeam.rotation.x = -0.18;
  interiorGroup.add(dashBeam);

  const centralDisplay = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.26, 0.025),
    mats.infotainmentGlow
  );
  centralDisplay.position.set(0, 0.85, 0.48);
  centralDisplay.rotation.x = -0.24;
  interiorGroup.add(centralDisplay);

  root.add(interiorGroup);

  // ---------------------------------------------------------------------------
  // 6. Smooth 64-Segment Tire Carcass + Convex Champagne-Gold Full-Face Aero Discs
  // ---------------------------------------------------------------------------
  function buildAeroWheelGroup(name, rTire, rDisc, rHub, width, side, zAxle, isFront) {
    const wheelGroup = new THREE.Group();
    wheelGroup.name = name;
    const xPos = side * (isFront ? 0.785 : 0.798);
    wheelGroup.position.set(xPos, rTire, zAxle);
    wheelGroup.userData = { rTire, rRim: rDisc, rHub, w: width, side, front: isFront };

    const halfW = width * 0.5;
    const shoulder = Math.min(0.020, (rTire - rDisc) * 0.58);

    // A. Smooth 64-segment Tire Carcass (profile ordered -X -> +X along outer tread, flipWinding: false -> outward!)
    // At theta=0: +Z. u goes 0..2PI around +X right-hand -> dP/du = +Y. v goes -X..+X -> dP/dv = +X.
    // Wait: at theta=0 (point at (x, 0, +r)): dP/du = (+Y), dP/dv on outer tread = (+X)? No: (-X -> +X) gives +X!
    // (+Y) x (+X) = -Z (inward!), whereas (+X) x (+Y) = +Z (OUTWARD!) -> flipWinding: true!
    const tireProfile = [
      [-halfW * 0.86, rDisc - 0.012],
      [-halfW * 0.96, rTire - shoulder * 1.4],
      [-halfW, rTire - shoulder * 0.7],
      [-halfW * 0.92, rTire - shoulder * 0.15],
      [-halfW * 0.74, rTire],
      [0, rTire + 0.002],
      [halfW * 0.74, rTire],
      [halfW * 0.92, rTire - shoulder * 0.15],
      [halfW, rTire - shoulder * 0.7],
      [halfW * 0.96, rTire - shoulder * 1.4],
      [halfW * 0.86, rDisc - 0.012]
    ];
    const tireMesh = createRevolvedXMesh(64, tireProfile, mats.tireRubber, {
      flipWinding: true,
      name: `${name}-tire`
    });
    wheelGroup.add(tireMesh);

    // B. Internal Brake Rotor (visible when user equips aftermarket open-spoke wheels in Garage)
    const rotorGeo = new THREE.CylinderGeometry(rHub * 0.86, rHub * 0.86, 0.030, 32);
    rotorGeo.rotateZ(Math.PI / 2);
    const rotorMesh = new THREE.Mesh(rotorGeo, mats.brakeRotorSteel);
    rotorMesh.name = `${name}-brake-rotor`;
    rotorMesh.position.x = side * (halfW * 0.35);
    wheelGroup.add(rotorMesh);

    // C. Smooth Convex Saucer Full-Face Champagne-Gold Aero Disc (facing OUTWARD on +side * X!)
    // On Left (side=+1), v goes center r=0 -> outer rim r=rDisc (dP/dv ≈ +Z at theta=0);
    // dP/du at theta=0 is +Y. (+Y) x (+Z) = +X (OUTWARD on Left!) -> flipWinding: false for side=+1!
    // On Right (side=-1), we want outward -X -> flipWinding: true for side=-1!
    const discProfile = [];
    const domePeak = 0.034;
    const baseFaceX = halfW * 0.84;
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const r = t * (rDisc - 0.003);
      const dome = Math.cos(t * Math.PI * 0.5) * domePeak;
      const centerCapGroove = Math.exp(-Math.pow((t - 0.14) / 0.025, 2)) * 0.0035;
      const outerChamfer = smoothstep(0.88, 1.0, t) * 0.015;
      const xAxial = side * (baseFaceX + dome - centerCapGroove - outerChamfer);
      discProfile.push([xAxial, r]);
    }
    discProfile.push([side * (baseFaceX - 0.022), rDisc]);

    const discMesh = createRevolvedXMesh(64, discProfile, mats.cyberGoldSilver, {
      flipWinding: side < 0,
      name: `${name}-aero-disc-cover`
    });
    wheelGroup.add(discMesh);

    // D. Crisp Metallic Chamfer Ring bordering Aero Disc & Tire Sidewall
    const lipProfile = [
      [side * (baseFaceX - 0.014), rDisc - 0.018],
      [side * (baseFaceX - 0.011), rDisc - 0.003],
      [side * (baseFaceX - 0.024), rDisc]
    ];
    const lipMesh = createRevolvedXMesh(64, lipProfile, mats.aeroLipMetallic, {
      flipWinding: side < 0,
      name: `${name}-aero-accent-ring`,
      castShadow: false
    });
    wheelGroup.add(lipMesh);

    return wheelGroup;
  }

  const wheelSpecs = [
    ['wheel-front-left', R_FRONT_TIRE, R_FRONT_TIRE * 0.925, 0.245, 0.255, 1, Z_FRONT_AXLE, true],
    ['wheel-front-right', R_FRONT_TIRE, R_FRONT_TIRE * 0.925, 0.245, 0.255, -1, Z_FRONT_AXLE, true],
    ['wheel-rear-left', R_REAR_TIRE, R_REAR_TIRE * 0.925, 0.260, 0.285, 1, Z_REAR_AXLE, false],
    ['wheel-rear-right', R_REAR_TIRE, R_REAR_TIRE * 0.925, 0.260, 0.285, -1, Z_REAR_AXLE, false]
  ];
  for (const args of wheelSpecs) {
    root.add(buildAeroWheelGroup(...args));
  }

  // ---------------------------------------------------------------------------
  // 7. Interactive Butterfly Door Animation Hook
  // ---------------------------------------------------------------------------
  root.userData.setDoorOpen = (openAmount = 0) => {
    const t = clamp(openAmount, 0, 1);
    leftDoorPivot.rotation.set(t * 0.28, -t * 0.14, -t * 0.78);
    rightDoorPivot.rotation.set(t * 0.28, t * 0.14, t * 0.78);
    rearHatchPivot.rotation.x = t * 0.36;
  };
  root.userData.setDoorOpen(0);

  return root;
}
