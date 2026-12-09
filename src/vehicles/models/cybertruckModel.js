export function createCybertruckModel(THREE, kit) {
  const root = new THREE.Group();
  root.name = 'cybertruck-root';

  const RoundedBoxGeometry =
    (kit && kit.RoundedBoxGeometry) ||
    function (w, h, d, segs, r) {
      return new THREE.BoxGeometry(w, h, d, segs || 2, segs || 2, segs || 2);
    };

  // =========================================================================
  // 1. MATERIALS (Using measured palette & MeshPhysicalMaterial specifications)
  // =========================================================================
  // Palette: #060b0b 31%, #343c3e 21%, #ccd7d8 15%, #465c5e 13%, #1b2325 11%, #779496 9%
  const extMats = (kit && kit.materials) || null;
  const mats = {
    steelBright: (extMats && extMats.body) || new THREE.MeshPhysicalMaterial({
      name: 'steel-bright-ccd7d8',
      color: new THREE.Color('#eeeeea'),
      metalness: 0.05,
      roughness: 0.3,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07,
      side: THREE.DoubleSide
    }),
    steelMid: (extMats && extMats.wing) || new THREE.MeshPhysicalMaterial({
      name: 'steel-mid-779496',
      color: new THREE.Color('#d9d6d0'),
      metalness: 0.05,
      roughness: 0.3,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      side: THREE.DoubleSide
    }),
    steelCool: (extMats && extMats.wing) || new THREE.MeshPhysicalMaterial({
      name: 'steel-cool-465c5e',
      color: new THREE.Color('#d9d6d0'),
      metalness: 0.05,
      roughness: 0.3,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      side: THREE.DoubleSide
    }),
    trimSlate: new THREE.MeshPhysicalMaterial({
      name: 'trim-slate-343c3e',
      color: new THREE.Color('#343c3e'),
      metalness: 0.25,
      roughness: 0.45,
      clearcoat: 0.3,
      clearcoatRoughness: 0.4,
      side: THREE.DoubleSide
    }),
    trimCharcoal: new THREE.MeshPhysicalMaterial({
      name: 'trim-charcoal-1b2325',
      color: new THREE.Color('#1b2325'),
      metalness: 0.15,
      roughness: 0.78,
      side: THREE.DoubleSide
    }),
    brakeRotor: new THREE.MeshPhysicalMaterial({
      name: 'brake-rotor-metal',
      color: new THREE.Color('#727a7e'),
      metalness: 0.85,
      roughness: 0.32,
      side: THREE.DoubleSide
    }),
    brakeCaliper: new THREE.MeshPhysicalMaterial({
      name: 'brake-caliper-dark',
      color: new THREE.Color('#3e4649'),
      metalness: 0.45,
      roughness: 0.42,
      side: THREE.DoubleSide
    }),
    rubberBlack: new THREE.MeshPhysicalMaterial({
      name: 'rubber-black-060b0b',
      color: new THREE.Color('#060b0b'),
      metalness: 0.05,
      roughness: 0.82,
      side: THREE.DoubleSide
    }),
    glossBlack: new THREE.MeshPhysicalMaterial({
      name: 'gloss-black-060b0b',
      color: new THREE.Color('#060b0b'),
      metalness: 0.1,
      roughness: 0.3,
      clearcoat: 0.6,
      clearcoatRoughness: 0.15,
      side: THREE.DoubleSide
    }),
    armorGlass: (extMats && extMats.glass) || new THREE.MeshPhysicalMaterial({
      name: 'armor-glass',
      color: new THREE.Color('#514538'),
      metalness: 0.72,
      roughness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      side: THREE.DoubleSide
    }),
    clearLens: new THREE.MeshPhysicalMaterial({
      name: 'clear-lens',
      color: new THREE.Color('#ffffff'),
      metalness: 0.1,
      roughness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.32
    }),
    frontLed: new THREE.MeshPhysicalMaterial({
      name: 'front-led-emissive',
      color: new THREE.Color('#ffffff'),
      emissive: new THREE.Color('#e8fbff'),
      emissiveIntensity: 3.2,
      roughness: 0.15,
      clearcoat: 0.6
    }),
    rearLed: new THREE.MeshPhysicalMaterial({
      name: 'rear-led-emissive',
      color: new THREE.Color('#ff2222'),
      emissive: new THREE.Color('#ff1510'),
      emissiveIntensity: 3.6,
      roughness: 0.15,
      clearcoat: 0.6
    }),
    amberLed: new THREE.MeshPhysicalMaterial({
      name: 'amber-marker-emissive',
      color: new THREE.Color('#ffaa22'),
      emissive: new THREE.Color('#ff8800'),
      emissiveIntensity: 1.8,
      roughness: 0.25,
      clearcoat: 0.6
    }),
    screenGlow: new THREE.MeshPhysicalMaterial({
      name: 'screen-ui',
      color: new THREE.Color('#1b2325'),
      emissive: new THREE.Color('#465c5e'),
      emissiveIntensity: 0.85,
      roughness: 0.2,
      clearcoat: 0.6
    })
  };

  // =========================================================================
  // 2. ARCHITECTURAL COORDINATE FUNCTIONS & GEOMETRY HELPERS
  // =========================================================================
  // Length: 5.683m (z from -2.8415 to +2.8415), Width: 2.032m, Height: 1.796m
  // Width over Height along side profile silhouette inside 4.602 collage ratio:
  // Vehicle stands on y = 0, front faces +z.

  function getBeltY(z) {
    // Straight continuous tornado crease from z = +2.80 (y = 1.035) to z = -2.80 (y = 1.275)
    const t = (2.80 - z) / 5.60;
    return 1.035 + 0.240 * t;
  }

  function getRoofY(z) {
    // Apex at z = +0.35, y = 1.796
    if (z >= 0.35) {
      const t = (z - 0.35) / (2.80 - 0.35);
      return 1.796 - (1.796 - 1.035) * t;
    } else {
      const t = (0.35 - z) / (0.35 - -2.80);
      return 1.796 - (1.796 - 1.275) * t;
    }
  }

  function getBeltX(z) {
    // Subtle plan-view convexity: widest near cabin center (1.016m), tapering to nose (0.942m) & tail (0.962m)
    const norm = z / 2.80;
    if (norm >= 0) {
      return 1.016 - 0.074 * Math.pow(norm, 1.55);
    } else {
      return 1.016 - 0.054 * Math.pow(-norm, 1.45);
    }
  }

  function getRoofX(z) {
    // Upper cantrail / hood-edge half-width
    if (z >= 1.95) {
      const t = (z - 1.95) / (2.80 - 1.95);
      return 0.835 + (0.942 - 0.835) * t;
    } else if (z >= 0.35) {
      const t = (z - 0.35) / (1.95 - 0.35);
      return 0.745 + (0.835 - 0.745) * t;
    } else {
      const t = (0.35 - z) / (0.35 - -2.80);
      return 0.745 + (0.865 - 0.745) * t;
    }
  }

  function getSillX(z) {
    return getBeltX(z) - 0.072;
  }

  function getLowerArchY(z) {
    // Defines lower boundary of stainless steel side body including front & rear trapezoidal wheel cutouts
    // Front wheel center: z = +1.8175; Rear wheel center: z = -1.8175
    if (z > 2.45) return 0.515;
    if (z <= 2.45 && z > 2.15) {
      const t = (2.45 - z) / 0.30;
      return 0.515 + (0.955 - 0.515) * t;
    }
    if (z <= 2.15 && z >= 1.48) return 0.955;
    if (z < 1.48 && z >= 1.18) {
      const t = (1.48 - z) / 0.30;
      return 0.955 - (0.955 - 0.490) * t;
    }
    if (z < 1.18 && z > -1.18) return 0.490;
    if (z <= -1.18 && z >= -1.48) {
      const t = (-1.18 - z) / 0.30;
      return 0.490 + (0.975 - 0.490) * t;
    }
    if (z < -1.48 && z >= -2.15) return 0.975;
    if (z < -2.15 && z >= -2.45) {
      const t = (-2.15 - z) / 0.30;
      return 0.975 - (0.975 - 0.535) * t;
    }
    return 0.535 + (( -2.45 - z) / 0.35) * 0.025;
  }

  function getLowerArchX(z) {
    const y = getLowerArchY(z);
    const yBelt = getBeltY(z);
    const t = Math.max(0, Math.min(1, (y - 0.490) / Math.max(0.05, yBelt - 0.490)));
    const xSill = getSillX(z);
    const xBelt = getBeltX(z);
    return xSill + (xBelt - xSill) * t;
  }

  // Helper to build a faceted & micro-beveled quad strip between two 3D polylines
  function createBeveledStrip(lineA, lineB, bevelSteps, material, name) {
    const steps = bevelSteps || 4;
    const n = lineA.length;
    const positions = [];
    const indices = [];

    for (let i = 0; i < n; i++) {
      const pA = lineA[i];
      const pB = lineB[i];
      for (let s = 0; s <= steps; s++) {
        // Concentrate samples near 0 and 1 for crisp beveled panel edges
        let u = s / steps;
        if (steps === 4) {
          const map = [0.0, 0.025, 0.5, 0.975, 1.0];
          u = map[s];
        }
        positions.push(
          pA.x + (pB.x - pA.x) * u,
          pA.y + (pB.y - pA.y) * u,
          pA.z + (pB.z - pA.z) * u
        );
      }
    }

    const rowVerts = steps + 1;
    for (let i = 0; i < n - 1; i++) {
      for (let s = 0; s < steps; s++) {
        const a = i * rowVerts + s;
        const b = (i + 1) * rowVerts + s;
        const c = (i + 1) * rowVerts + (s + 1);
        const d = i * rowVerts + (s + 1);
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = name;
    return mesh;
  }

  // =========================================================================
  // 3. EXOSKELETON BODY GROUP
  // =========================================================================
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'exoskeleton-body-group';
  root.add(bodyGroup);

  // Longitudinal stations with tight pairs around creases for crisp beveled folds
  const zStations = [
    2.74, 2.72, 2.46, 2.44, 2.16, 2.14, 1.96, 1.94,
    1.49, 1.47, 1.19, 1.17, 0.36, 0.34, 0.13, 0.11,
    -0.84, -0.86, -1.04, -1.06, -1.17, -1.19,
    -1.47, -1.49, -2.14, -2.16, -2.44, -2.46, -2.78, -2.80
  ];

  // Build lower side stainless panels (between wheel arch/sill line and beltline) for Left (+x) & Right (-x)
  ['left', 'right'].forEach((side) => {
    const sign = side === 'left' ? 1 : -1;
    const lowerLine = [];
    const beltLine = [];
    const beltBevelUpper = [];

    for (let i = 0; i < zStations.length; i++) {
      const z = zStations[i];
      const yLow = getLowerArchY(z);
      const xLow = getLowerArchX(z) * sign;
      const yBelt = getBeltY(z);
      const xBelt = getBeltX(z) * sign;
      const yRoof = getRoofY(z);
      const xRoof = getRoofX(z) * sign;

      lowerLine.push(new THREE.Vector3(xLow, yLow, z));
      beltLine.push(new THREE.Vector3(xBelt, yBelt, z));

      // 14mm chamfer strip right above the beltline for the signature brushed highlight ridge
      const frac = 0.025;
      beltBevelUpper.push(
        new THREE.Vector3(
          xBelt + (xRoof - xBelt) * frac,
          yBelt + (yRoof - yBelt) * frac,
          z
        )
      );
    }

    const lowerPanel = createBeveledStrip(
      lowerLine,
      beltLine,
      4,
      mats.steelCool,
      `body-side-lower-${side}`
    );
    bodyGroup.add(lowerPanel);

    const beltCreaseStrip = createBeveledStrip(
      beltLine,
      beltBevelUpper,
      2,
      mats.steelBright,
      `body-beltline-bevel-${side}`
    );
    bodyGroup.add(beltCreaseStrip);

    // Upper side structure around the side window opening (DLO):
    // 1) Front nose-to-A-pillar upper fender strip (z = 2.74 down to 1.72)
    const zFrontUpper = [2.74, 2.72, 2.40, 2.15, 1.95, 1.74, 1.72];
    const fBelt = [];
    const fRoof = [];
    zFrontUpper.forEach((z) => {
      fBelt.push(new THREE.Vector3(getBeltX(z) * sign, getBeltY(z), z));
      fRoof.push(new THREE.Vector3(getRoofX(z) * sign, getRoofY(z), z));
    });
    bodyGroup.add(
      createBeveledStrip(fBelt, fRoof, 4, mats.steelBright, `fender-upper-front-${side}`)
    );

    // 2) Window section (z = 1.72 to -0.92):
    //    - Lower window sill strip (from beltline up 58mm to window bottom edge)
    //    - Upper roof cantrail strip (from window top edge up 68mm to roof ridge)
    const zWinStations = [1.72, 1.70, 1.18, 0.36, 0.34, 0.12, -0.76, -0.78, -0.90, -0.92];
    const wBelt = [];
    const wBot = [];
    const wTop = [];
    const wRoof = [];

    zWinStations.forEach((z) => {
      const xb = getBeltX(z) * sign;
      const yb = getBeltY(z);
      const xr = getRoofX(z) * sign;
      const yr = getRoofY(z);

      const uBot = 0.11; // Bottom edge of window opening
      // At ends of window (z=1.72 and z=-0.92), window tapers neatly
      let uTop = 0.84;
      if (z > 1.55) {
        const t = (1.72 - z) / (1.72 - 1.55);
        uTop = 0.14 + (0.84 - 0.14) * t;
      } else if (z < -0.76) {
        const t = (z - -0.92) / (-0.76 - -0.92);
        uTop = 0.14 + (0.84 - 0.14) * t;
      }

      wBelt.push(new THREE.Vector3(xb, yb, z));
      wBot.push(new THREE.Vector3(xb + (xr - xb) * uBot, yb + (yr - yb) * uBot, z));
      wTop.push(new THREE.Vector3(xb + (xr - xb) * uTop, yb + (yr - yb) * uTop, z));
      wRoof.push(new THREE.Vector3(xr, yr, z));
    });

    bodyGroup.add(
      createBeveledStrip(wBelt, wBot, 3, mats.steelBright, `cabin-window-sill-${side}`)
    );
    bodyGroup.add(
      createBeveledStrip(wTop, wRoof, 3, mats.steelBright, `cabin-roof-cantrail-${side}`)
    );

    // 3) Rear triangular bed sail panel / buttress (z = -0.92 to -2.80)
    const zSail = [-0.92, -0.94, -1.18, -1.48, -2.15, -2.45, -2.78, -2.80];
    const sBelt = [];
    const sRoof = [];
    zSail.forEach((z) => {
      sBelt.push(new THREE.Vector3(getBeltX(z) * sign, getBeltY(z), z));
      sRoof.push(new THREE.Vector3(getRoofX(z) * sign, getRoofY(z), z));
    });
    bodyGroup.add(
      createBeveledStrip(sBelt, sRoof, 4, mats.steelBright, `bed-sail-panel-${side}`)
    );

    // Inner bed wall lining the inside of the sail panel down to the tonneau cover
    const sRoofInner = [];
    const sTonneau = [];
    zSail.forEach((z) => {
      const xr = getRoofX(z) * sign;
      const yr = getRoofY(z);
      sRoofInner.push(new THREE.Vector3(xr - 0.045 * sign, yr, z));
      sTonneau.push(new THREE.Vector3(xr - 0.065 * sign, Math.max(1.27, yr - 0.095), z));
    });
    bodyGroup.add(
      createBeveledStrip(sRoofInner, sTonneau, 2, mats.steelMid, `bed-sail-inner-wall-${side}`)
    );

    // Recessed Side Window Assembly (Armor Glass + Matte Black Frame + B-Pillar + Quarter Pillar)
    const winGlassBelow = [];
    const winGlassAbove = [];
    const inset = -0.022 * sign;
    zWinStations.forEach((z, idx) => {
      const pB = wBot[idx].clone();
      const pT = wTop[idx].clone();
      pB.x += inset;
      pT.x += inset;
      winGlassBelow.push(pB);
      winGlassAbove.push(pT);
    });
    const sideGlass = createBeveledStrip(
      winGlassBelow,
      winGlassAbove,
      2,
      mats.armorGlass,
      `cabin-side-glass-${side}`
    );
    bodyGroup.add(sideGlass);

    // Window recess perimeter weatherstripping lip
    bodyGroup.add(
      createBeveledStrip(wBot, winGlassBelow, 1, mats.rubberBlack, `window-seal-lower-${side}`)
    );
    bodyGroup.add(
      createBeveledStrip(winGlassAbove, wTop, 1, mats.rubberBlack, `window-seal-upper-${side}`)
    );

    // B-pillar between front and rear doors (z = +0.12) & Quarter-glass pillar (z = +1.18)
    [
      { name: 'b-pillar-appliqué', zP: 0.12, wP: 0.075 },
      { name: 'a-quarter-divider', zP: 1.18, wP: 0.028 }
    ].forEach((pil) => {
      const z1 = pil.zP + pil.wP * 0.5;
      const z2 = pil.zP - pil.wP * 0.5;
      const pBot = [];
      const pTop = [];
      [z1, z2].forEach((zp) => {
        const xb = getBeltX(zp) * sign;
        const yb = getBeltY(zp);
        const xr = getRoofX(zp) * sign;
        const yr = getRoofY(zp);
        pBot.push(
          new THREE.Vector3(xb + (xr - xb) * 0.11 + inset * 0.65, yb + (yr - yb) * 0.11, zp)
        );
        pTop.push(
          new THREE.Vector3(xb + (xr - xb) * 0.84 + inset * 0.65, yb + (yr - yb) * 0.84, zp)
        );
      });
      bodyGroup.add(
        createBeveledStrip(pBot, pTop, 2, mats.glossBlack, `${pil.name}-${side}`)
      );
    });
  });

  // =========================================================================
  // 4. FRONT FASCIA, FRENK HOOD, LIGHTBAR & BUMPER
  // =========================================================================
  const frontGroup = new THREE.Group();
  frontGroup.name = 'front-assembly-group';
  bodyGroup.add(frontGroup);

  // V-swept front fascia: center projects forward by +65mm relative to corners
  const xFasciaCols = [-0.942, -0.82, -0.45, -0.02, 0.0, 0.02, 0.45, 0.82, 0.942];
  function getFrontZ(x) {
    const t = Math.abs(x) / 0.942;
    return 2.815 - 0.075 * Math.pow(t, 1.35);
  }

  // Stainless steel front fascia slab below the LED lightbar (y = 0.535 up to y = 0.995)
  const fasciaBotLine = [];
  const fasciaMidLine = [];
  const fasciaTopLine = [];
  xFasciaCols.forEach((x) => {
    const zTop = getFrontZ(x);
    const zMid = zTop + 0.026; // slight crisp forward crease in middle of front nose
    const zBot = zTop - 0.022;
    fasciaBotLine.push(new THREE.Vector3(x * 0.97, 0.535, zBot));
    fasciaMidLine.push(new THREE.Vector3(x * 0.99, 0.785, zMid));
    fasciaTopLine.push(new THREE.Vector3(x, 0.995, zTop));
  });

  frontGroup.add(
    createBeveledStrip(fasciaBotLine, fasciaMidLine, 3, mats.steelCool, 'front-fascia-lower-panel')
  );
  frontGroup.add(
    createBeveledStrip(fasciaMidLine, fasciaTopLine, 3, mats.steelMid, 'front-fascia-upper-panel')
  );

  // Frunk Hood Panel (z = +2.80 back to z = +1.955) with subtle center crease
  const zHoodRows = [2.74, 2.72, 2.55, 2.35, 2.15, 1.97, 1.955];
  const hoodLeftEdge = [];
  const hoodRightEdge = [];
  zHoodRows.forEach((z, idx) => {
    const xEdge = (getRoofX(z) - 0.035);
    const yEdge = getRoofY(z) + 0.004;
    const zFwd = idx <= 1 ? z + 0.055 : z;
    hoodLeftEdge.push(new THREE.Vector3(xEdge, yEdge, z));
    hoodRightEdge.push(new THREE.Vector3(-xEdge, yEdge, z));
  });
  // Build hood with slight center crown
  const hoodCenterLine = zHoodRows.map((z) => {
    const zCenter = z >= 2.70 ? z + 0.065 : z + 0.065 * ((z - 1.955) / (2.74 - 1.955));
    return new THREE.Vector3(0, getRoofY(z) + 0.012, zCenter);
  });
  frontGroup.add(
    createBeveledStrip(hoodRightEdge, hoodCenterLine, 4, mats.steelBright, 'frunk-hood-right')
  );
  frontGroup.add(
    createBeveledStrip(hoodCenterLine, hoodLeftEdge, 4, mats.steelBright, 'frunk-hood-left')
  );

  // Continuous Horizontal Front LED Lightbar (TubeGeometry core + clear lens cover + wraparound tips)
  const frontLightPoints = [
    new THREE.Vector3(-0.955, 1.032, 2.62),
    new THREE.Vector3(-0.942, 1.018, 2.74),
    new THREE.Vector3(-0.55, 1.016, 2.785),
    new THREE.Vector3(0.0, 1.015, 2.818),
    new THREE.Vector3(0.55, 1.016, 2.785),
    new THREE.Vector3(0.942, 1.018, 2.74),
    new THREE.Vector3(0.955, 1.032, 2.62)
  ];
  const frontLedCurve = new THREE.CatmullRomCurve3(frontLightPoints);
  const frontLedCoreGeo = new THREE.TubeGeometry(frontLedCurve, 64, 0.012, 16, false);
  const frontLedCore = new THREE.Mesh(frontLedCoreGeo, mats.frontLed);
  frontLedCore.name = 'front-lightbar-led-core';
  frontGroup.add(frontLedCore);

  const frontLedLensGeo = new THREE.TubeGeometry(frontLedCurve, 64, 0.017, 18, false);
  const frontLedLens = new THREE.Mesh(frontLedLensGeo, mats.clearLens);
  frontLedLens.name = 'front-lightbar-glass-lens';
  frontGroup.add(frontLedLens);

  // Dark housing channel behind the front LED bar
  const frontChannelBot = xFasciaCols.map((x) => new THREE.Vector3(x, 0.995, getFrontZ(x) - 0.008));
  const frontChannelTop = xFasciaCols.map((x) => new THREE.Vector3(x, 1.035, getFrontZ(x) - 0.008));
  frontGroup.add(
    createBeveledStrip(frontChannelBot, frontChannelTop, 2, mats.rubberBlack, 'front-lightbar-housing')
  );

  // Heavy-Duty Lower Front Bumper & Skid Plate
  const frontBumperGeo = new RoundedBoxGeometry(1.94, 0.145, 0.24, 4, 0.025);
  const frontBumper = new THREE.Mesh(frontBumperGeo, mats.trimCharcoal);
  frontBumper.name = 'front-bumper-beam';
  frontBumper.position.set(0, 0.455, 2.735);
  frontGroup.add(frontBumper);

  // Angled lower skid plate under front bumper
  const skidShape = new THREE.Shape();
  skidShape.moveTo(-0.78, 0);
  skidShape.lineTo(0.78, 0);
  skidShape.lineTo(0.68, 0.42);
  skidShape.lineTo(-0.68, 0.42);
  skidShape.closePath();
  const skidGeo = new THREE.ExtrudeGeometry(skidShape, {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 3
  });
  const frontSkid = new THREE.Mesh(skidGeo, mats.trimSlate);
  frontSkid.name = 'front-underbody-skidplate';
  frontSkid.rotation.x = Math.PI * 0.42;
  frontSkid.position.set(0, 0.405, 2.76);
  frontGroup.add(frontSkid);

  // Recessed Lower Headlight Projectors (Left & Right above bumper)
  const projectorHousingGeo = new RoundedBoxGeometry(0.21, 0.048, 0.06, 3, 0.008);
  const projectorLensGeo = new RoundedBoxGeometry(0.18, 0.032, 0.02, 3, 0.005);
  ['left', 'right'].forEach((side) => {
    const s = side === 'left' ? 1 : -1;
    const housing = new THREE.Mesh(projectorHousingGeo, mats.rubberBlack);
    housing.name = `front-projector-housing-${side}`;
    housing.position.set(0.74 * s, 0.545, 2.74);
    housing.rotation.y = -0.14 * s;
    frontGroup.add(housing);

    const lens = new THREE.Mesh(projectorLensGeo, mats.frontLed);
    lens.name = `front-projector-lamp-${side}`;
    lens.position.set(0.74 * s, 0.545, 2.762);
    lens.rotation.y = -0.14 * s;
    frontGroup.add(lens);
  });

  // =========================================================================
  // 5. WINDSHIELD, PANORAMIC GLASS ROOF, WIPER & TONNEAU VAULT
  // =========================================================================
  const roofGroup = new THREE.Group();
  roofGroup.name = 'greenhouse-and-vault-group';
  bodyGroup.add(roofGroup);

  // Panoramic Acoustic Armor Glass Windshield (z = +1.955 to +0.355)
  const zWindshield = [1.955, 1.60, 1.15, 0.75, 0.355];
  const wsLeft = [];
  const wsRight = [];
  zWindshield.forEach((z) => {
    const xw = getRoofX(z) - 0.042;
    const yw = getRoofY(z) - 0.008;
    wsLeft.push(new THREE.Vector3(xw, yw, z));
    wsRight.push(new THREE.Vector3(-xw, yw, z));
  });
  roofGroup.add(
    createBeveledStrip(wsRight, wsLeft, 3, mats.armorGlass, 'panoramic-windshield-glass')
  );

  // Single 1,000 mm Aerodynamic Wiper Assembly in pivot group at base of left A-pillar
  const wiperPivot = new THREE.Group();
  wiperPivot.name = 'wiper-pivot-group';
  wiperPivot.position.set(0.74, getRoofY(1.90), 1.90);
  roofGroup.add(wiperPivot);

  const wiperArmGeo = new RoundedBoxGeometry(0.032, 0.022, 1.08, 3, 0.005);
  const wiperArm = new THREE.Mesh(wiperArmGeo, mats.trimSlate);
  wiperArm.name = 'cyber-wiper-blade';
  wiperArm.position.set(-0.04, 0.24, -0.48);
  wiperArm.rotation.x = -0.44;
  wiperArm.rotation.z = 0.06;
  wiperPivot.add(wiperArm);

  // Structural Roof Apex Crossbar & Rear Header
  [
    { name: 'roof-apex-crossbar', z: 0.35 },
    { name: 'roof-rear-crossbar', z: -0.92 }
  ].forEach((bar) => {
    const xr = getRoofX(bar.z) - 0.038;
    const yr = getRoofY(bar.z) - 0.012;
    const barGeo = new RoundedBoxGeometry(xr * 2, 0.028, 0.065, 3, 0.006);
    const barMesh = new THREE.Mesh(barGeo, mats.glossBlack);
    barMesh.name = bar.name;
    barMesh.position.set(0, yr, bar.z);
    roofGroup.add(barMesh);
  });

  // Panoramic Cabin Glass Roof (z = +0.345 to -0.915)
  const zRoofGlass = [0.345, 0.0, -0.45, -0.915];
  const rgLeft = [];
  const rgRight = [];
  zRoofGlass.forEach((z) => {
    const xr = getRoofX(z) - 0.042;
    const yr = getRoofY(z) - 0.010;
    rgLeft.push(new THREE.Vector3(xr, yr, z));
    rgRight.push(new THREE.Vector3(-xr, yr, z));
  });
  roofGroup.add(
    createBeveledStrip(rgRight, rgLeft, 3, mats.armorGlass, 'panoramic-roof-glass')
  );

  // Motorized Roll-Top Tonneau Cover ("The Vault", z = -0.94 to -2.78) using InstancedMesh slats
  const slatCount = 26;
  const slatGeo = new RoundedBoxGeometry(1.52, 0.018, 0.066, 2, 0.004);
  const tonneauInstanced = new THREE.InstancedMesh(slatGeo, mats.trimSlate, slatCount);
  tonneauInstanced.name = 'tonneau-cover-slats-instanced';
  const dummy = new THREE.Object3D();
  const slopeAngle = Math.atan2(getRoofY(0.35) - getRoofY(-2.80), 0.35 - -2.80);

  for (let i = 0; i < slatCount; i++) {
    const t = (i + 0.5) / slatCount;
    const zSlat = -0.95 - t * (2.78 - 0.95);
    const ySlat = getRoofY(zSlat) - 0.055;
    const xWidthScale = (getRoofX(zSlat) - 0.062) / 0.76;
    dummy.position.set(0, ySlat, zSlat);
    dummy.rotation.set(slopeAngle, 0, 0);
    dummy.scale.set(xWidthScale, 1, 1);
    dummy.updateMatrix();
    tonneauInstanced.setMatrixAt(i, dummy.matrix);
  }
  tonneauInstanced.instanceMatrix.needsUpdate = true;
  roofGroup.add(tonneauInstanced);

  // =========================================================================
  // 6. REAR TAILGATE, SOLID LED BLADE LIGHTBAR & REAR BUMPER
  // =========================================================================
  const rearGroup = new THREE.Group();
  rearGroup.name = 'rear-tailgate-and-bumper-group';
  bodyGroup.add(rearGroup);

  // Tailgate Pivot Group at bottom hinge (y = 0.58, z = -2.81)
  const tailgatePivot = new THREE.Group();
  tailgatePivot.name = 'tailgate-pivot-group';
  tailgatePivot.position.set(0, 0.58, -2.81);
  rearGroup.add(tailgatePivot);

  const tgCols = [-0.955, -0.86, -0.45, 0.0, 0.45, 0.86, 0.955];
  const tgBot = [];
  const tgMid = [];
  const tgTop = [];
  tgCols.forEach((x) => {
    const zOffset = -0.012 * (1 - Math.pow(Math.abs(x) / 0.955, 1.5));
    tgBot.push(new THREE.Vector3(x * 0.97, 0.0, zOffset - 0.01));
    tgMid.push(new THREE.Vector3(x, 0.58, zOffset));
    tgTop.push(new THREE.Vector3(x * 0.94, 0.695, zOffset + 0.01));
  });
  tailgatePivot.add(
    createBeveledStrip(tgBot, tgMid, 4, mats.steelCool, 'tailgate-main-panel')
  );
  tailgatePivot.add(
    createBeveledStrip(tgMid, tgTop, 3, mats.steelBright, 'tailgate-upper-cap')
  );

  // Solid LED Blade Lightbar recessed across upper tailgate (y = 1.185 to 1.228, z = -2.825)
  const rearLightHousingGeo = new RoundedBoxGeometry(1.88, 0.052, 0.035, 3, 0.006);
  const rearLightHousing = new THREE.Mesh(rearLightHousingGeo, mats.rubberBlack);
  rearLightHousing.name = 'rear-lightbar-housing';
  rearLightHousing.position.set(0, 0.625, -0.008);
  tailgatePivot.add(rearLightHousing);

  const rearBladeGeo = new RoundedBoxGeometry(1.84, 0.032, 0.022, 3, 0.005);
  const rearBlade = new THREE.Mesh(rearBladeGeo, mats.rearLed);
  rearBlade.name = 'rear-solid-led-blade';
  rearBlade.position.set(0, 0.625, -0.018);
  tailgatePivot.add(rearBlade);

  // Rear Bumper Step, Diffuser & Tow Hitch Receiver
  const rearBumperGeo = new RoundedBoxGeometry(1.92, 0.165, 0.22, 4, 0.025);
  const rearBumper = new THREE.Mesh(rearBumperGeo, mats.trimCharcoal);
  rearBumper.name = 'rear-bumper-step';
  rearBumper.position.set(0, 0.475, -2.755);
  rearGroup.add(rearBumper);

  const towCoverGeo = new RoundedBoxGeometry(0.32, 0.095, 0.04, 3, 0.01);
  const towCover = new THREE.Mesh(towCoverGeo, mats.trimSlate);
  towCover.name = 'rear-tow-hitch-cover';
  towCover.position.set(0, 0.455, -2.858);
  rearGroup.add(towCover);

  // Rear Bumper Red Reflectors (Left & Right)
  const reflectorGeo = new RoundedBoxGeometry(0.19, 0.022, 0.015, 2, 0.004);
  ['left', 'right'].forEach((side) => {
    const s = side === 'left' ? 1 : -1;
    const ref = new THREE.Mesh(reflectorGeo, mats.rearLed);
    ref.name = `rear-bumper-reflector-${side}`;
    ref.position.set(0.74 * s, 0.44, -2.858);
    rearGroup.add(ref);
  });

  // =========================================================================
  // 7. TRAPEZOIDAL FENDER FLARES, ROCKER SILLS, CHASSIS & PANEL SEAMS
  // =========================================================================
  const trimGroup = new THREE.Group();
  trimGroup.name = 'fender-flares-and-rockers-group';
  bodyGroup.add(trimGroup);

  // Underbody flat battery skateboard floor & wheel house enclosures (keeps model 100% solid)
  const underbodyGeo = new RoundedBoxGeometry(1.68, 0.14, 5.15, 3, 0.02);
  const underbody = new THREE.Mesh(underbodyGeo, mats.rubberBlack);
  underbody.name = 'chassis-battery-pack-floor';
  underbody.position.set(0, 0.45, 0.0);
  trimGroup.add(underbody);

  // Molded Trapezoidal Fender Flares (ExtrudeGeometry with smooth bevels)
  function createFenderFlareShape(isRear) {
    const topY = isRear ? 0.985 : 0.965;
    const botY = 0.395;
    const innerTopY = topY - 0.088;
    const shape = new THREE.Shape();
    // Outer trapezoidal perimeter
    shape.moveTo(-0.65, botY);
    shape.lineTo(-0.36, topY);
    shape.lineTo(0.36, topY);
    shape.lineTo(0.65, botY);
    // Inner wheel arch opening
    shape.lineTo(0.54, botY);
    shape.lineTo(0.29, innerTopY);
    shape.lineTo(-0.29, innerTopY);
    shape.lineTo(-0.54, botY);
    shape.closePath();
    return shape;
  }

  // Deep inner wheel-well splash liner shell
  function createWheelWellLinerShape(isRear) {
    const topY = isRear ? 0.96 : 0.94;
    const botY = 0.41;
    const shape = new THREE.Shape();
    shape.moveTo(-0.58, botY);
    shape.lineTo(-0.32, topY);
    shape.lineTo(0.32, topY);
    shape.lineTo(0.58, botY);
    shape.closePath();
    return shape;
  }

  const frontFlareGeo = new THREE.ExtrudeGeometry(createFenderFlareShape(false), {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 4
  });
  const rearFlareGeo = new THREE.ExtrudeGeometry(createFenderFlareShape(true), {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 4
  });
  const wellLinerGeo = new THREE.ExtrudeGeometry(createWheelWellLinerShape(false), {
    depth: 0.42,
    bevelEnabled: false
  });

  // Upper control arm + coilover strut inside each wheel well
  const strutSpringCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.52, 0),
    new THREE.Vector3(0, 0.88, 0)
  ]);
  const strutGeo = new THREE.TubeGeometry(strutSpringCurve, 16, 0.038, 16, false);

  ['left', 'right'].forEach((side) => {
    const s = side === 'left' ? 1 : -1;

    // Rocker sill cladding between front and rear flares (z = +1.18 to -1.18)
    const rockerGeo = new RoundedBoxGeometry(0.12, 0.105, 2.38, 3, 0.015);
    const rocker = new THREE.Mesh(rockerGeo, mats.trimCharcoal);
    rocker.name = `rocker-panel-cladding-${side}`;
    rocker.position.set(0.925 * s, 0.445, 0.0);
    trimGroup.add(rocker);

    // Side step accent strip on rocker
    const stepAccentGeo = new RoundedBoxGeometry(0.035, 0.028, 2.28, 2, 0.006);
    const stepAccent = new THREE.Mesh(stepAccentGeo, mats.trimSlate);
    stepAccent.name = `rocker-step-trim-${side}`;
    stepAccent.position.set(0.975 * s, 0.425, 0.0);
    trimGroup.add(stepAccent);

    [
      { pos: 'front', zAxle: 1.8175, geo: frontFlareGeo },
      { pos: 'rear', zAxle: -1.8175, geo: rearFlareGeo }
    ].forEach((arch) => {
      const flare = new THREE.Mesh(arch.geo, mats.trimCharcoal);
      flare.name = `fender-flare-${arch.pos}-${side}`;
      flare.rotation.y = Math.PI * 0.5;
      const xBase = getBeltX(arch.zAxle) - 0.095;
      flare.position.set(s > 0 ? xBase : -xBase - 0.16, 0, arch.zAxle);
      trimGroup.add(flare);

      // Side marker LED integrated on leading edge of flare
      const markerGeo = new RoundedBoxGeometry(0.014, 0.065, 0.018, 2, 0.003);
      const marker = new THREE.Mesh(
        markerGeo,
        arch.pos === 'front' ? mats.amberLed : mats.rearLed
      );
      marker.name = `fender-side-marker-${arch.pos}-${side}`;
      marker.position.set((xBase + 0.155) * s, 0.72, arch.zAxle + (arch.pos === 'front' ? 0.46 : -0.46));
      marker.rotation.x = arch.pos === 'front' ? -0.52 : 0.52;
      trimGroup.add(marker);

      // Deep dark wheel well liner
      const liner = new THREE.Mesh(wellLinerGeo, mats.rubberBlack);
      liner.name = `wheel-well-liner-${arch.pos}-${side}`;
      liner.rotation.y = Math.PI * 0.5;
      liner.position.set(s > 0 ? 0.54 : -0.96, 0, arch.zAxle);
      trimGroup.add(liner);

      // Visible suspension coilover strut
      const strut = new THREE.Mesh(strutGeo, mats.trimSlate);
      strut.name = `suspension-strut-${arch.pos}-${side}`;
      strut.position.set(0.68 * s, 0, arch.zAxle);
      trimGroup.add(strut);
    });
  });

  // =========================================================================
  // 8. FLUSH DOOR HANDLES (InstancedMesh), SIDE MIRRORS & PANEL SEAM GROOVES
  // =========================================================================
  const hardwareGroup = new THREE.Group();
  hardwareGroup.name = 'exterior-hardware-and-seams-group';
  bodyGroup.add(hardwareGroup);

  // 4 Flush Door Handles + 4 Recessed Bezels using InstancedMesh (≥4 identical parts)
  const handleBezelGeo = new RoundedBoxGeometry(0.012, 0.042, 0.178, 3, 0.004);
  const handleBarGeo = new RoundedBoxGeometry(0.014, 0.028, 0.162, 3, 0.004);
  const handleBezelsInst = new THREE.InstancedMesh(handleBezelGeo, mats.rubberBlack, 4);
  handleBezelsInst.name = 'door-handle-bezels-instanced';
  const handleBarsInst = new THREE.InstancedMesh(handleBarGeo, mats.trimSlate, 4);
  handleBarsInst.name = 'door-handles-instanced';

  const handleCoords = [
    { side: 1, z: 0.34 },
    { side: -1, z: 0.34 },
    { side: 1, z: -0.78 },
    { side: -1, z: -0.78 }
  ];
  handleCoords.forEach((h, idx) => {
    const yH = getBeltY(h.z) - 0.055;
    const xH = (getBeltX(h.z) - 0.004) * h.side;
    dummy.position.set(xH, yH, h.z);
    dummy.rotation.set(-0.042, 0, -0.095 * h.side);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    handleBezelsInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(xH + 0.003 * h.side, yH, h.z);
    dummy.updateMatrix();
    handleBarsInst.setMatrixAt(idx, dummy.matrix);
  });
  handleBezelsInst.instanceMatrix.needsUpdate = true;
  handleBarsInst.instanceMatrix.needsUpdate = true;
  hardwareGroup.add(handleBezelsInst);
  hardwareGroup.add(handleBarsInst);

  // Vertical Door & Cab-to-Bed Panel Seam Grooves (8 seams via InstancedMesh)
  const seamGrooveGeo = new RoundedBoxGeometry(0.008, 0.62, 0.006, 2, 0.002);
  const doorSeamsInst = new THREE.InstancedMesh(seamGrooveGeo, mats.rubberBlack, 8);
  doorSeamsInst.name = 'body-panel-seams-instanced';
  const seamStations = [1.16, 0.12, -0.94, -1.16];
  let seamIdx = 0;
  ['left', 'right'].forEach((side) => {
    const s = side === 'left' ? 1 : -1;
    seamStations.forEach((zs) => {
      const yTop = getBeltY(zs);
      const yBot = getLowerArchY(zs);
      const hLen = yTop - yBot;
      const xMid = ((getBeltX(zs) + getLowerArchX(zs)) * 0.5 + 0.002) * s;
      dummy.position.set(xMid, (yTop + yBot) * 0.5, zs);
      dummy.rotation.set(0, 0, -0.11 * s);
      dummy.scale.set(1, hLen / 0.62, 1);
      dummy.updateMatrix();
      doorSeamsInst.setMatrixAt(seamIdx++, dummy.matrix);
    });
  });
  doorSeamsInst.instanceMatrix.needsUpdate = true;
  hardwareGroup.add(doorSeamsInst);

  // Geometric Triangular Side Mirrors in Pivot Groups
  const mirrorShape = new THREE.Shape();
  mirrorShape.moveTo(0, 0);
  mirrorShape.lineTo(0.21, 0.025);
  mirrorShape.lineTo(0.17, 0.088);
  mirrorShape.lineTo(0.02, 0.068);
  mirrorShape.closePath();
  const mirrorBodyGeo = new THREE.ExtrudeGeometry(mirrorShape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 3
  });

  ['left', 'right'].forEach((side) => {
    const s = side === 'left' ? 1 : -1;
    const mirrorPivot = new THREE.Group();
    mirrorPivot.name = `side-mirror-pivot-${side}`;
    mirrorPivot.position.set(getBeltX(1.32) * s, getBeltY(1.32) + 0.045, 1.32);
    hardwareGroup.add(mirrorPivot);

    const mirrorHousing = new THREE.Mesh(mirrorBodyGeo, mats.trimSlate);
    mirrorHousing.name = `side-mirror-housing-${side}`;
    mirrorHousing.scale.x = s;
    mirrorHousing.rotation.y = -0.22 * s;
    mirrorPivot.add(mirrorHousing);
  });

  // =========================================================================
  // 9. CABIN INTERIOR (Visible through Panoramic Windshield, Roof & Side Glass)
  // =========================================================================
  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'cabin-interior-group';
  bodyGroup.add(interiorGroup);

  // Dashboard Slab (z = +1.42 to +1.02)
  const dashGeo = new RoundedBoxGeometry(1.62, 0.14, 0.44, 3, 0.02);
  const dash = new THREE.Mesh(dashGeo, mats.trimSlate);
  dash.name = 'interior-dashboard';
  dash.position.set(0, 1.08, 1.22);
  interiorGroup.add(dash);

  // 18.5-inch (470 mm) Center Touchscreen + 9.4-inch (240 mm) Rear Touchscreen
  const frontScreenBezelGeo = new RoundedBoxGeometry(0.47, 0.27, 0.022, 3, 0.008);
  const frontScreenBezel = new THREE.Mesh(frontScreenBezelGeo, mats.glossBlack);
  frontScreenBezel.name = 'center-touchscreen-18-5in';
  frontScreenBezel.position.set(0, 1.16, 0.99);
  frontScreenBezel.rotation.x = -0.22;
  interiorGroup.add(frontScreenBezel);

  const frontScreenDisplayGeo = new RoundedBoxGeometry(0.445, 0.245, 0.006, 2, 0.004);
  const frontScreenDisplay = new THREE.Mesh(frontScreenDisplayGeo, mats.screenGlow);
  frontScreenDisplay.name = 'center-touchscreen-display';
  frontScreenDisplay.position.set(0, 1.16, 0.978);
  frontScreenDisplay.rotation.x = -0.22;
  interiorGroup.add(frontScreenDisplay);

  const rearScreenGeo = new RoundedBoxGeometry(0.24, 0.145, 0.02, 3, 0.006);
  const rearScreen = new THREE.Mesh(rearScreenGeo, mats.screenGlow);
  rearScreen.name = 'rear-touchscreen-9-4in';
  rearScreen.position.set(0, 0.92, -0.02);
  rearScreen.rotation.x = -0.32;
  interiorGroup.add(rearScreen);

  // Center Console between front seats
  const consoleGeo = new RoundedBoxGeometry(0.36, 0.34, 0.92, 3, 0.025);
  const centerConsole = new THREE.Mesh(consoleGeo, mats.trimCharcoal);
  centerConsole.name = 'interior-center-console';
  centerConsole.position.set(0, 0.82, 0.46);
  interiorGroup.add(centerConsole);

  // Squircle Steering Wheel in Pivot Group on Left (Driver) Side
  const steeringPivot = new THREE.Group();
  steeringPivot.name = 'steering-wheel-pivot-group';
  steeringPivot.position.set(0.42, 1.14, 0.88);
  steeringPivot.rotation.x = -0.38;
  interiorGroup.add(steeringPivot);

  const squirclePts = [
    new THREE.Vector3(-0.14, 0.11, 0),
    new THREE.Vector3(0.14, 0.11, 0),
    new THREE.Vector3(0.175, 0.0, 0),
    new THREE.Vector3(0.14, -0.11, 0),
    new THREE.Vector3(-0.14, -0.11, 0),
    new THREE.Vector3(-0.175, 0.0, 0)
  ];
  const squircleCurve = new THREE.CatmullRomCurve3(squirclePts, true);
  const steeringRimGeo = new THREE.TubeGeometry(squircleCurve, 48, 0.018, 16, true);
  const steeringRim = new THREE.Mesh(steeringRimGeo, mats.trimCharcoal);
  steeringRim.name = 'steering-wheel-squircle-rim';
  steeringPivot.add(steeringRim);

  const airbagHubGeo = new RoundedBoxGeometry(0.16, 0.11, 0.045, 3, 0.012);
  const airbagHub = new THREE.Mesh(airbagHubGeo, mats.trimSlate);
  airbagHub.name = 'steering-wheel-hub';
  steeringPivot.add(airbagHub);

  // 5 Angular Cyber Seats (2 front + 3 rear bench sections) via InstancedMesh
  const seatBackGeo = new RoundedBoxGeometry(0.46, 0.68, 0.11, 3, 0.022);
  const seatCushionGeo = new RoundedBoxGeometry(0.46, 0.12, 0.46, 3, 0.022);
  const seatBacksInst = new THREE.InstancedMesh(seatBackGeo, mats.trimCharcoal, 5);
  seatBacksInst.name = 'cabin-seat-backs-instanced';
  const seatCushionsInst = new THREE.InstancedMesh(seatCushionGeo, mats.trimSlate, 5);
  seatCushionsInst.name = 'cabin-seat-cushions-instanced';

  const seatLocations = [
    { x: 0.44, z: 0.36, scaleX: 1.0 },
    { x: -0.44, z: 0.36, scaleX: 1.0 },
    { x: 0.48, z: -0.52, scaleX: 0.92 },
    { x: 0.0, z: -0.52, scaleX: 0.82 },
    { x: -0.48, z: -0.52, scaleX: 0.92 }
  ];
  seatLocations.forEach((st, idx) => {
    dummy.position.set(st.x, 1.06, st.z);
    dummy.rotation.set(-0.22, 0, 0);
    dummy.scale.set(st.scaleX, 1, 1);
    dummy.updateMatrix();
    seatBacksInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(st.x, 0.76, st.z + 0.18);
    dummy.rotation.set(0.06, 0, 0);
    dummy.scale.set(st.scaleX, 1, 1);
    dummy.updateMatrix();
    seatCushionsInst.setMatrixAt(idx, dummy.matrix);
  });
  seatBacksInst.instanceMatrix.needsUpdate = true;
  seatCushionsInst.instanceMatrix.needsUpdate = true;
  interiorGroup.add(seatBacksInst);
  interiorGroup.add(seatCushionsInst);

  // =========================================================================
  // 10. AGGRESSIVE CYBER WHEELS & 35-INCH ALL-TERRAIN TIRES (×4)
  // =========================================================================
  // LatheGeometry with 56 radial segments (≥48 required) + InstancedMesh for lugs & aero spokes
  const R_TIRE = 0.4445; // 889mm diameter, stands exactly on y = 0 when axle is at y = 0.4445
  const R_RIM = 0.262;
  const TIRE_HALF_W = 0.158;

  // Smooth, detailed tire carcass profile for LatheGeometry (revolved around Y axis, then rotated)
  const tireProfilePts = [
    new THREE.Vector2(R_RIM, -TIRE_HALF_W * 0.82),
    new THREE.Vector2(R_RIM + 0.015, -TIRE_HALF_W * 0.92),
    new THREE.Vector2(R_RIM + 0.065, -TIRE_HALF_W),
    new THREE.Vector2(R_TIRE - 0.055, -TIRE_HALF_W * 0.98),
    new THREE.Vector2(R_TIRE - 0.018, -TIRE_HALF_W * 0.86),
    new THREE.Vector2(R_TIRE - 0.008, -TIRE_HALF_W * 0.62),
    new THREE.Vector2(R_TIRE - 0.006, 0.0),
    new THREE.Vector2(R_TIRE - 0.008, TIRE_HALF_W * 0.62),
    new THREE.Vector2(R_TIRE - 0.018, TIRE_HALF_W * 0.86),
    new THREE.Vector2(R_TIRE - 0.055, TIRE_HALF_W * 0.98),
    new THREE.Vector2(R_RIM + 0.065, TIRE_HALF_W),
    new THREE.Vector2(R_RIM + 0.015, TIRE_HALF_W * 0.92),
    new THREE.Vector2(R_RIM, TIRE_HALF_W * 0.82)
  ];
  const tireCarcassGeo = new THREE.LatheGeometry(tireProfilePts, 56);
  tireCarcassGeo.rotateZ(Math.PI * 0.5);

  // Alloy Rim Barrel & Recessed Hub Profile (LatheGeometry, 56 segments)
  const rimProfilePts = [
    new THREE.Vector2(0.04, -0.08),
    new THREE.Vector2(R_RIM, -0.13),
    new THREE.Vector2(R_RIM + 0.008, -0.145),
    new THREE.Vector2(R_RIM + 0.008, 0.145),
    new THREE.Vector2(R_RIM - 0.018, 0.135),
    new THREE.Vector2(0.11, 0.115),
    new THREE.Vector2(0.095, 0.132),
    new THREE.Vector2(0.0, 0.132)
  ];
  const rimBarrelGeo = new THREE.LatheGeometry(rimProfilePts, 56);
  rimBarrelGeo.rotateZ(Math.PI * 0.5);

  // Vented Brake Disc Rotor Profile (LatheGeometry, 48 segments)
  const rotorProfilePts = [
    new THREE.Vector2(0.07, -0.018),
    new THREE.Vector2(0.195, -0.018),
    new THREE.Vector2(0.195, 0.018),
    new THREE.Vector2(0.07, 0.018)
  ];
  const brakeRotorGeo = new THREE.LatheGeometry(rotorProfilePts, 48);
  brakeRotorGeo.rotateZ(Math.PI * 0.5);

  // Shared Geometries for InstancedMesh Tire Lugs & 7-Spoke Aero Cover Plates
  const shoulderLugGeo = new RoundedBoxGeometry(0.095, 0.024, 0.052, 2, 0.005);
  const centerTreadGeo = new RoundedBoxGeometry(0.135, 0.016, 0.046, 2, 0.004);

  // Heptagonal Aero Spoke Plate Shape (ExtrudeGeometry with bevel)
  const spokeShape = new THREE.Shape();
  spokeShape.moveTo(-0.036, 0.085);
  spokeShape.lineTo(0.036, 0.085);
  spokeShape.lineTo(0.068, 0.245);
  spokeShape.lineTo(0.042, 0.282);
  spokeShape.lineTo(-0.042, 0.282);
  spokeShape.lineTo(-0.068, 0.245);
  spokeShape.closePath();
  const aeroSpokeGeo = new THREE.ExtrudeGeometry(spokeShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 3
  });

  // Central Heptagonal Wheel Cap
  const capShape = new THREE.Shape();
  for (let k = 0; k < 7; k++) {
    const ang = (k / 7) * Math.PI * 2;
    const rx = Math.cos(ang) * 0.092;
    const ry = Math.sin(ang) * 0.092;
    if (k === 0) capShape.moveTo(rx, ry);
    else capShape.lineTo(rx, ry);
  }
  capShape.closePath();
  const hubCapGeo = new THREE.ExtrudeGeometry(capShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 3
  });

  const caliperGeo = new RoundedBoxGeometry(0.085, 0.165, 0.095, 3, 0.012);

  const wheelConfigs = [
    { name: 'wheel-front-left', x: 0.905, z: 1.8175, side: 1 },
    { name: 'wheel-front-right', x: -0.905, z: 1.8175, side: -1 },
    { name: 'wheel-rear-left', x: 0.905, z: -1.8175, side: 1 },
    { name: 'wheel-rear-right', x: -0.905, z: -1.8175, side: -1 }
  ];

  wheelConfigs.forEach((wc) => {
    // Pivot Group at exact wheel axle center (y = R_TIRE = 0.4445m so bottom touches y = 0.000)
    const wheelPivot = new THREE.Group();
    wheelPivot.name = wc.name;
    wheelPivot.position.set(wc.x, R_TIRE, wc.z);
    root.add(wheelPivot);

    const tireMesh = new THREE.Mesh(tireCarcassGeo, mats.rubberBlack);
    tireMesh.name = `${wc.name}-tire-carcass`;
    wheelPivot.add(tireMesh);

    const rimMesh = new THREE.Mesh(rimBarrelGeo, (extMats && extMats.wheelDark) || mats.trimCharcoal);
    rimMesh.name = `${wc.name}-rim-barrel`;
    rimMesh.scale.x = wc.side;
    wheelPivot.add(rimMesh);

    const rotorMesh = new THREE.Mesh(brakeRotorGeo, mats.brakeRotor);
    rotorMesh.name = `${wc.name}-brake-rotor`;
    rotorMesh.position.x = -0.045 * wc.side;
    wheelPivot.add(rotorMesh);

    const caliperMesh = new THREE.Mesh(caliperGeo, mats.brakeCaliper);
    caliperMesh.name = `${wc.name}-brake-caliper`;
    caliperMesh.position.set(-0.045 * wc.side, 0.06, -0.135);
    wheelPivot.add(caliperMesh);

    const hubCap = new THREE.Mesh(hubCapGeo, (extMats && extMats.wheelInsert) || mats.trimSlate);
    hubCap.name = `${wc.name}-heptagon-cap`;
    hubCap.rotation.y = wc.side * Math.PI * 0.5;
    hubCap.position.x = 0.132 * wc.side;
    wheelPivot.add(hubCap);

    // 7 Interlocking Cyber Aero Spoke Plates (InstancedMesh per wheel)
    const spokesInst = new THREE.InstancedMesh(aeroSpokeGeo, (extMats && extMats.wheelSpoke) || mats.trimCharcoal, 7);
    spokesInst.name = `${wc.name}-aero-spokes-instanced`;
    for (let k = 0; k < 7; k++) {
      const ang = (k / 7) * Math.PI * 2;
      dummy.position.set(0.13 * wc.side, 0, 0);
      dummy.rotation.set(ang, wc.side * Math.PI * 0.5, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      spokesInst.setMatrixAt(k, dummy.matrix);
    }
    spokesInst.instanceMatrix.needsUpdate = true;
    wheelPivot.add(spokesInst);

    // 35 Radial All-Terrain Shoulder & Crown Tread Lugs (InstancedMesh per wheel)
    const numLugs = 28;
    const shoulderInst = new THREE.InstancedMesh(shoulderLugGeo, mats.rubberBlack, numLugs * 2);
    shoulderInst.name = `${wc.name}-shoulder-lugs-instanced`;
    const crownInst = new THREE.InstancedMesh(centerTreadGeo, mats.rubberBlack, numLugs);
    crownInst.name = `${wc.name}-crown-tread-instanced`;

    let sIdx = 0;
    for (let i = 0; i < numLugs; i++) {
      const ang = (i / numLugs) * Math.PI * 2;
      const rCrown = R_TIRE - 0.008;
      const yPos = Math.cos(ang) * rCrown;
      const zPos = Math.sin(ang) * rCrown;

      // Center alternating chevron tread block
      dummy.position.set((i % 2 === 0 ? 0.018 : -0.018), yPos, zPos);
      dummy.rotation.set(ang, (i % 2 === 0 ? 0.18 : -0.18), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);

      // Left & right aggressive shoulder blocks
      [-1, 1].forEach((lat) => {
        const rSh = R_TIRE - 0.018;
        dummy.position.set(lat * (TIRE_HALF_W - 0.038), Math.cos(ang) * rSh, Math.sin(ang) * rSh);
        dummy.rotation.set(ang, 0, lat * -0.22);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        shoulderInst.setMatrixAt(sIdx++, dummy.matrix);
      });
    }
    shoulderInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    wheelPivot.add(shoulderInst);
    wheelPivot.add(crownInst);
  });

  return root;
}
