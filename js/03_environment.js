// ============================================================================
// 03_environment.js — Normal-Mapped Ocean, FBM Mountains, Palms & Skyline
// ============================================================================

function buildEnvironment(scene, textures, materials, waterNormalsTex) {
  const { LAND_Y, CLIFF_Y, LAND_RECTS, ROAD_SEGMENTS, WALKABLE_SLABS, cosineHeight } = window.BridgeTopology;
  const { mergeGeometries, addBoxPart, addCylinderPart, MathUtilsEx, transformGeom } = window.BridgeEngine;

  const envGroup = new THREE.Group();
  envGroup.name = 'Environment';

  // 1. Normal-Mapped Reflective Ocean Surface (1 draw call, crisp wave sheen!)
  const waterGeo = new THREE.PlaneGeometry(4200, 4200, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    normalMap: waterNormalsTex,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.14,
    metalness: 0.65,
    envMapIntensity: 1.55
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.receiveShadow = true;
  envGroup.add(waterMesh);

  // Sky Dome & Sun Disc
  const skyCanvas = document.createElement('canvas'); skyCanvas.width = 16; skyCanvas.height = 256;
  const skyCtx = skyCanvas.getContext('2d');
  const skyTex = new THREE.CanvasTexture(skyCanvas); skyTex.colorSpace = THREE.SRGBColorSpace;
  const paintSky = (topCol, midCol, botCol) => {
    const g = skyCtx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, topCol); g.addColorStop(0.47, midCol); g.addColorStop(0.60, botCol); g.addColorStop(1, botCol);
    skyCtx.fillStyle = g; skyCtx.fillRect(0, 0, 16, 256);
    skyTex.needsUpdate = true;
  };
  paintSky('#1d4ed8', '#60a5fa', '#e0f2fe');
  envGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1950, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })));

  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(48, 14, 10), new THREE.MeshBasicMaterial({ color: 0xfffbeb, fog: false }));
  sunDisc.position.set(620, 760, -720);
  envGroup.add(sunDisc);

  // 24 小时连续昼夜色板：现实 24 分钟 = 游戏 1 天（1 分钟 = 1 小时）
  const timeKeyframes = [
    { h: 0, top: 0x020617, mid: 0x0f172a, bot: 0x1e293b, sun: 0xe2e8f0, sunPos: [420, 680, 620], water: 0x07243b, fog: 0x0f172a, sunI: 0.62, hemiI: 0.36, env: 'night' },
    { h: 5, top: 0x020617, mid: 0x0f172a, bot: 0x1e293b, sun: 0xe2e8f0, sunPos: [420, 680, 620], water: 0x07243b, fog: 0x0f172a, sunI: 0.62, hemiI: 0.36, env: 'night' },
    { h: 6, top: 0x312e81, mid: 0xdb2777, bot: 0xfdba74, sun: 0xfb923c, sunPos: [-780, 220, -780], water: 0x1e4e6e, fog: 0xfb923c, sunI: 1.05, hemiI: 0.55, env: 'sunset' },
    { h: 8, top: 0x1d4ed8, mid: 0x60a5fa, bot: 0xe0f2fe, sun: 0xfffbeb, sunPos: [620, 760, -720], water: 0x0284c7, fog: 0x93c5fd, sunI: 1.65, hemiI: 0.88, env: 'day' },
    { h: 12, top: 0x1d4ed8, mid: 0x60a5fa, bot: 0xe0f2fe, sun: 0xfffbeb, sunPos: [0, 900, -400], water: 0x0284c7, fog: 0x93c5fd, sunI: 1.85, hemiI: 0.96, env: 'day' },
    { h: 16, top: 0x1d4ed8, mid: 0x60a5fa, bot: 0xe0f2fe, sun: 0xfffbeb, sunPos: [-300, 700, -700], water: 0x0284c7, fog: 0x93c5fd, sunI: 1.65, hemiI: 0.88, env: 'day' },
    { h: 18, top: 0x1e1b4b, mid: 0xdb2777, bot: 0xfdba74, sun: 0xfb923c, sunPos: [-780, 220, -780], water: 0x1e4e6e, fog: 0xfb923c, sunI: 1.35, hemiI: 0.62, env: 'sunset' },
    { h: 20, top: 0x020617, mid: 0x0f172a, bot: 0x1e293b, sun: 0xe2e8f0, sunPos: [420, 680, 620], water: 0x07243b, fog: 0x0f172a, sunI: 0.62, hemiI: 0.36, env: 'night' },
    { h: 24, top: 0x020617, mid: 0x0f172a, bot: 0x1e293b, sun: 0xe2e8f0, sunPos: [420, 680, 620], water: 0x07243b, fog: 0x0f172a, sunI: 0.62, hemiI: 0.36, env: 'night' }
  ];
  const isNightHour = (hours) => {
    const h = ((Number(hours) % 24) + 24) % 24;
    return h < 6 || h >= 19;
  };
  const setTimeOfDay = (hours) => {
    const h = ((Number(hours) % 24) + 24) % 24;
    let k0 = timeKeyframes[0], k1 = timeKeyframes[timeKeyframes.length - 1];
    for (let i = 0; i < timeKeyframes.length - 1; i++) {
      if (h >= timeKeyframes[i].h && h <= timeKeyframes[i + 1].h) { k0 = timeKeyframes[i]; k1 = timeKeyframes[i + 1]; break; }
    }
    const t = Math.min(1, Math.max(0, (h - k0.h) / Math.max(1e-6, k1.h - k0.h)));
    const mix = (a, b) => new THREE.Color(a).lerp(new THREE.Color(b), t);
    paintSky('#' + mix(k0.top, k1.top).getHexString(), '#' + mix(k0.mid, k1.mid).getHexString(), '#' + mix(k0.bot, k1.bot).getHexString());
    sunDisc.material.color.copy(mix(k0.sun, k1.sun));
    sunDisc.position.set(
      k0.sunPos[0] + (k1.sunPos[0] - k0.sunPos[0]) * t,
      k0.sunPos[1] + (k1.sunPos[1] - k0.sunPos[1]) * t,
      k0.sunPos[2] + (k1.sunPos[2] - k0.sunPos[2]) * t
    );
    waterMat.color.copy(mix(k0.water, k1.water));
    updateStreetLights(h);
    return {
      sunIntensity: k0.sunI + (k1.sunI - k0.sunI) * t,
      hemiIntensity: k0.hemiI + (k1.hemiI - k0.hemiI) * t,
      fogColor: mix(k0.fog, k1.fog),
      envMode: t < 0.5 ? k0.env : k1.env,
      isNight: isNightHour(h)
    };
  };

  // 2. Sculpted Continuous FBM Distant Mountain Range Ring
  {
    const radialSegs = 128, ringSteps = 6;
    const positions = [], colors = [], indices = [];
    const innerR = 1180, outerR = 1780, colorTmp = new THREE.Color();
    for (let r = 0; r <= ringSteps; r++) {
      const t = r / ringSteps, rad = innerR + (outerR - innerR) * t, ridgeEnv = Math.sin(t * Math.PI);
      for (let a = 0; a <= radialSegs; a++) {
        const ang = (a / radialSegs) * Math.PI * 2;
        const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
        const n1 = MathUtilsEx.fbm2D(x * 0.0022 + 3.1, z * 0.0022 - 1.7, 4);
        const n2 = MathUtilsEx.fbm2D(x * 0.0075 - 5.2, z * 0.0075 + 4.4, 3);
        const h = r === 0 ? -4 : (ridgeEnv * (70 + n1 * 210 + n2 * 65) - 3);
        positions.push(x, h, z);
        if (h < 12) colorTmp.setHex(0xd6c79c);
        else if (h < 58) colorTmp.setHex(0x3f6e49);
        else if (h < 145) colorTmp.setHex(0x5d6773);
        else colorTmp.setHex(0xcbd5e1);
        colors.push(colorTmp.r, colorTmp.g, colorTmp.b);
      }
    }
    const stride = radialSegs + 1;
    for (let r = 0; r < ringSteps; r++) {
      for (let a = 0; a < radialSegs; a++) {
        const i0 = r * stride + a, i1 = i0 + 1, i2 = i0 + stride, i3 = i2 + 1;
        indices.push(i0, i2, i1, i1, i2, i3);
      }
    }
    const mtnGeo = new THREE.BufferGeometry();
    mtnGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    mtnGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    mtnGeo.setIndex(indices);
    mtnGeo.computeVertexNormals();
    envGroup.add(new THREE.Mesh(mtnGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })));
  }

  // 3. Islands, Beaches & Canyon Cliffs
  const landParts = [], seawallParts = [], cliffParts = [], beachParts = [];
  for (const r of LAND_RECTS) {
    const w = r.xMax - r.xMin, cx = (r.xMin + r.xMax) * 0.5;
    if (!r.cliffNorth && !r.cliffSouth) {
      const d = r.zMax - r.zMin, cz = (r.zMin + r.zMax) * 0.5;
      addBoxPart(landParts, w, LAND_Y + 2, d, cx, (LAND_Y - 2) * 0.5, cz);
      addBoxPart(seawallParts, w + 2.4, 2.2, 2.4, cx, LAND_Y - 0.9, r.zMin + 1.0);
      addBoxPart(seawallParts, w + 2.4, 2.2, 2.4, cx, LAND_Y - 0.9, r.zMax - 1.0);
      addBoxPart(seawallParts, 2.4, 2.2, d, r.xMin + 1.0, LAND_Y - 0.9, cz);
      addBoxPart(seawallParts, 2.4, 2.2, d, r.xMax - 1.0, LAND_Y - 0.9, cz);
    } else if (r.cliffNorth) {
      addBoxPart(landParts, w, LAND_Y + 2, -225 - r.zMin, cx, (LAND_Y - 2) * 0.5, (r.zMin - 225) * 0.5);
      const steps = 16, z0 = -225, dz = 105 / steps;
      for (let s = 0; s < steps; s++) {
        const za = z0 + s * dz, ym = cosineHeight(LAND_Y, CLIFF_Y, (s + 0.5) / steps);
        addBoxPart(cliffParts, 26, ym + 2, dz + 0.6, -780, (ym - 2) * 0.5, za + dz * 0.5);
        addBoxPart(cliffParts, w, ym * 0.98 + 2, dz + 0.5, cx, (ym - 2) * 0.5 - 0.25, za + dz * 0.5);
      }
      addBoxPart(cliffParts, w, CLIFF_Y + 2, 30, cx, (CLIFF_Y - 2) * 0.5, -105);
      addBoxPart(seawallParts, w + 2, 6, 3, cx, 3, -91);
    } else if (r.cliffSouth) {
      addBoxPart(cliffParts, w, CLIFF_Y + 2, 30, cx, (CLIFF_Y - 2) * 0.5, 105);
      const steps = 16, z0 = 120, dz = 105 / steps;
      for (let s = 0; s < steps; s++) {
        const za = z0 + s * dz, ym = cosineHeight(CLIFF_Y, LAND_Y, (s + 0.5) / steps);
        addBoxPart(cliffParts, 26, ym + 2, dz + 0.6, -780, (ym - 2) * 0.5, za + dz * 0.5);
        addBoxPart(cliffParts, w, ym * 0.98 + 2, dz + 0.5, cx, (ym - 2) * 0.5 - 0.25, za + dz * 0.5);
      }
      addBoxPart(landParts, w, LAND_Y + 2, r.zMax - 225, cx, (LAND_Y - 2) * 0.5, (225 + r.zMax) * 0.5);
      addBoxPart(seawallParts, w + 2, 6, 3, cx, 3, 91);
    }
  }
  addBoxPart(beachParts, 110, 1.4, 24, -75, 0.8, 330, 0.08, 0, 0);
  addBoxPart(beachParts, 110, 1.4, 24, 75, 0.8, 330, 0.08, 0, 0);
  addBoxPart(beachParts, 24, 1.4, 180, 550, 0.8, -320, 0, 0, -0.08);
  addBoxPart(beachParts, 24, 1.4, 180, 550, 0.8, 430, 0, 0, -0.08);

  const landM = new THREE.Mesh(mergeGeometries(landParts), materials.grass); landM.receiveShadow = true; envGroup.add(landM);
  const seaM = new THREE.Mesh(mergeGeometries(seawallParts), materials.concreteDark); seaM.receiveShadow = true; envGroup.add(seaM);
  const clM = new THREE.Mesh(mergeGeometries(cliffParts), materials.rock); clM.receiveShadow = true; envGroup.add(clM);
  envGroup.add(new THREE.Mesh(mergeGeometries(beachParts), materials.sand));

  // 4. Roads & Stunt Ramps
  const roadPartsZ = [], roadPartsX = [], sidewalkParts = [];
  for (const seg of ROAD_SEGMENTS) {
    const len = seg.max - seg.min, mid = (seg.min + seg.max) * 0.5;
    if (seg.axis === 'z') {
      const g = new THREE.BoxGeometry(seg.halfW * 2, 0.14, len);
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (len / 28));
      transformGeom(g, seg.coord, LAND_Y + 0.04, mid);
      roadPartsZ.push(g);
      addBoxPart(sidewalkParts, 2.2, 0.22, len, seg.coord - seg.halfW - 1.1, LAND_Y + 0.09, mid);
      addBoxPart(sidewalkParts, 2.2, 0.22, len, seg.coord + seg.halfW + 1.1, LAND_Y + 0.09, mid);
    } else {
      const g = new THREE.BoxGeometry(seg.halfW * 2, 0.14, len);
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (len / 28));
      transformGeom(g, mid, LAND_Y + 0.04, seg.coord, 0, Math.PI * 0.5, 0);
      roadPartsX.push(g);
      addBoxPart(sidewalkParts, len, 0.22, 2.2, mid, LAND_Y + 0.09, seg.coord - seg.halfW - 1.1);
      addBoxPart(sidewalkParts, len, 0.22, 2.2, mid, LAND_Y + 0.09, seg.coord + seg.halfW + 1.1);
    }
  }
  const buildSlopeRoad = (zStart, zEnd, yStart, yEnd) => {
    const steps = 16, dz = (zEnd - zStart) / steps;
    for (let s = 0; s < steps; s++) {
      const z0 = zStart + s * dz, y0 = cosineHeight(yStart, yEnd, s / steps), y1 = cosineHeight(yStart, yEnd, (s + 1) / steps);
      const g = new THREE.BoxGeometry(17, 0.18, Math.hypot(dz, y1 - y0) + 0.25);
      transformGeom(g, -780, (y0 + y1) * 0.5 + 0.06, z0 + dz * 0.5, -Math.atan2(y1 - y0, dz), 0, 0);
      roadPartsZ.push(g);
    }
  };
  buildSlopeRoad(-225, -120, LAND_Y, CLIFF_Y);
  buildSlopeRoad(120, 225, CLIFF_Y, LAND_Y);
  const rzM = new THREE.Mesh(mergeGeometries(roadPartsZ), materials.asphalt); rzM.receiveShadow = true; envGroup.add(rzM);
  const rxM = new THREE.Mesh(mergeGeometries(roadPartsX), materials.asphalt); rxM.receiveShadow = true; envGroup.add(rxM);
  const swM = new THREE.Mesh(mergeGeometries(sidewalkParts), materials.sidewalk); swM.receiveShadow = true; envGroup.add(swM);

  // Street Lamps: simple square-base tall cuboids, gray by day and glowing warm at night
  const streetLampPositions = [];
  const lampSeen = new Set();
  const addLamp = (x, z) => {
    const key = `${Math.round(x)},${Math.round(z)}`;
    if (lampSeen.has(key)) return;
    lampSeen.add(key);
    streetLampPositions.push([x, z]);
  };
  for (const seg of ROAD_SEGMENTS) {
    const len = seg.max - seg.min;
    const count = Math.max(1, Math.floor(len / 38));
    for (let i = 0; i <= count; i++) {
      const along = seg.min + (len * i) / count;
      const lateral = seg.halfW + 1.45;
      for (const side of [-1, 1]) {
        if (seg.axis === 'z') addLamp(seg.coord + side * lateral, along);
        else addLamp(along, seg.coord + side * lateral);
      }
    }
  }
  const STREET_LAMP_HEIGHT = 5.4;
  const streetLampMat = new THREE.MeshStandardMaterial({
    color: 0x8b95a1,
    emissive: 0xffd27a,
    emissiveIntensity: 0,
    roughness: 0.72,
    metalness: 0.12
  });
  let streetLampNight = false;
  function updateStreetLights(hours) {
    const on = isNightHour(hours);
    if (on === streetLampNight) return;
    streetLampNight = on;
    streetLampMat.emissiveIntensity = on ? 2.6 : 0;
    streetLampMat.color.setHex(on ? 0xfff1c2 : 0x8b95a1);
    materials.facade.emissiveIntensity = on ? 1.9 : 0;
    towerGlassMat.emissiveIntensity = on ? 2.4 : 0;
  }
  const streetLampMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.44, STREET_LAMP_HEIGHT, 0.44), streetLampMat, streetLampPositions.length);
  const lampDummy = new THREE.Object3D();
  streetLampPositions.forEach(([x, z], idx) => {
    lampDummy.position.set(x, LAND_Y + 0.2 + STREET_LAMP_HEIGHT * 0.5, z);
    lampDummy.rotation.set(0, 0, 0);
    lampDummy.scale.set(1, 1, 1);
    lampDummy.updateMatrix();
    streetLampMesh.setMatrixAt(idx, lampDummy.matrix);
  });
  streetLampMesh.instanceMatrix.needsUpdate = true;
  streetLampMesh.castShadow = true;
  streetLampMesh.receiveShadow = true;
  streetLampMesh.name = 'StreetLamps';
  envGroup.add(streetLampMesh);

  const stuntParts = [];
  for (const sl of WALKABLE_SLABS) {
    if (!sl.rampAxis || sl.isStair) continue;
    const len = sl.rampAxis === 'z' ? (sl.zMax - sl.zMin) : (sl.xMax - sl.xMin);
    const w = sl.rampAxis === 'z' ? (sl.xMax - sl.xMin) : (sl.zMax - sl.zMin);
    const dy = sl.y1 - sl.y0;
    addBoxPart(stuntParts, w, 0.4, Math.hypot(len, dy), (sl.xMin + sl.xMax) * 0.5, (sl.y0 + sl.y1) * 0.5 - 0.1, (sl.zMin + sl.zMax) * 0.5, -Math.atan2(dy, len), 0, 0);
  }
  envGroup.add(new THREE.Mesh(mergeGeometries(stuntParts), materials.travelerYellow));

  // 5. Central Plaza, Helipad & Docks
  const plazaParts = [];
  addBoxPart(plazaParts, 78, 0.24, 78, 0, LAND_Y + 0.08, 0);
  addCylinderPart(plazaParts, 8.2, 8.6, 0.25, 24, -34, LAND_Y + 0.12, -18);
  const buildDock = (dx, dz, dirZ) => {
    addBoxPart(plazaParts, 10, 1.4, 16, dx, 0.9, dz);
    for (const px of [dx - 4.4, dx + 4.4]) for (const pz of [dz - 6.5, dz + 6.5]) addCylinderPart(plazaParts, 0.35, 0.35, 4.2, 8, px, 0.8, pz);
    addBoxPart(plazaParts, 5.5, 0.6, 12, dx, 3.6, dz + dirZ * 10, dirZ * 0.45, 0, 0);
  };
  buildDock(48, -326, 1); buildDock(65, 554, 1);
  const plM = new THREE.Mesh(mergeGeometries(plazaParts), materials.marble); plM.receiveShadow = true; envGroup.add(plM);

  const hRing = new THREE.Mesh(new THREE.RingGeometry(5.5, 6.4, 24), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }));
  hRing.rotation.x = -Math.PI / 2; hRing.position.set(-34, LAND_Y + 0.27, -18); envGroup.add(hRing);

  // 6. Dense Instanced Skyscrapers (solid floor frames, gray cores/columns & transparent glass)
  const buildingSpecs = [
    [-260, -840, 38, 95, 38], [-110, -845, 32, 118, 34], [60, -840, 42, 136, 38], [260, -835, 36, 108, 36],
    [420, -840, 44, 152, 42], [580, -830, 38, 125, 38], [710, -845, 34, 92, 34], [860, -840, 40, 114, 38],
    [-265, -630, 36, 74, 34], [-90, -645, 30, 88, 32], [75, -635, 34, 96, 36], [280, -640, 40, 82, 36],
    [440, -645, 38, 112, 38], [620, -635, 34, 78, 34], [860, -640, 38, 86, 36],
    [-35, -845, 34, 144, 34], [150, -850, 36, 128, 36], [340, -845, 38, 165, 36], [510, -845, 32, 132, 32],
    [660, -340, 36, 68, 36], [860, -340, 40, 82, 38], [680, -140, 34, 54, 34], [865, -140, 38, 66, 36],
    [-125, -125, 42, 44, 36], [125, -125, 42, 48, 36], [-125, 125, 44, 38, 36], [125, 125, 44, 42, 36],
    [-275, -90, 34, 56, 40], [275, -90, 34, 52, 40], [-275, 110, 36, 46, 42], [275, 110, 36, 60, 42],
    [-440, 845, 72, 24, 44], [-280, 845, 64, 22, 44], [320, 845, 68, 28, 44], [520, 845, 76, 32, 44],
    [-855, -830, 42, 46, 38], [-660, -835, 36, 38, 34], [-855, 835, 44, 50, 40], [-660, 835, 38, 40, 36],
    // 补充楼群：在道路、桥梁、任务点、广场与地标之外加密城区（x, z, 宽, 高, 深）
    [-743, -870, 32, 42, 28], [-701, -876, 32, 54, 28], [98, -878, 28, 80, 26], [229, -876, 38, 170, 34],
    [273, -874, 34, 130, 30], [618.5, -871, 36, 60, 32], [753, -871, 42, 62, 38], [800.5, -872, 42, 60, 38],
    [-919, -832, 28, 44, 24], [-696, -826, 26, 40, 24], [-299, -829, 30, 172, 28], [-171.5, -829, 42, 70, 38],
    [2.5, -828.5, 30, 108, 28], [619, -830.5, 30, 62, 28], [795, -828, 42, 96, 38], [-877, -784, 32, 36, 28],
    [-785.5, -785, 32, 24, 28], [-740.5, -788.5, 32, 52, 28], [-300, -783, 42, 150, 38], [-130, -789, 38, 124, 34],
    [-79.5, -786.5, 42, 106, 38], [5.5, -788.5, 42, 112, 38], [52, -782.5, 42, 86, 38], [96, -786, 38, 62, 34],
    [401.5, -782.5, 42, 88, 38], [667, -786.5, 42, 78, 38], [752, -787.5, 40, 82, 36], [799, -788.5, 38, 178, 34],
    [-834, -746, 32, 32, 28], [887.5, -740, 42, 68, 38], [-35, -695.5, 42, 126, 38], [95, -696.5, 42, 150, 38],
    [226, -702, 42, 64, 38], [268, -701, 36, 84, 32], [361, -696, 42, 172, 38], [449, -698.5, 42, 116, 38],
    [489, -700, 32, 74, 30], [581.5, -700, 42, 138, 38], [620, -700, 28, 62, 26], [709, -694.5, 42, 140, 38],
    [883.5, -695.5, 42, 132, 38], [-917.5, -654, 32, 20, 28], [-302.5, -651, 28, 118, 26], [-213.5, -653, 34, 60, 30],
    [-124.5, -653.5, 28, 62, 26], [-39.5, -657, 36, 94, 32], [140.5, -654.5, 42, 104, 38], [356.5, -658, 34, 130, 30],
    [667.5, -654, 40, 114, 36], [714, -657, 34, 94, 30], [751, -651.5, 28, 68, 26], [-739.5, -612.5, 32, 18, 28],
    [-305, -610, 34, 162, 30], [-211.5, -612.5, 28, 164, 26], [-127.5, -607.5, 36, 152, 32], [136.5, -612.5, 42, 176, 38],
    [399.5, -607, 32, 132, 30], [579, -608.5, 38, 84, 34], [664, -612, 42, 60, 38], [707.5, -613.5, 38, 146, 34],
    [-918, -567, 30, 50, 26], [-829, -563, 32, 18, 28], [-921, -521, 26, 44, 24], [580, -519, 28, 98, 26],
    [618.5, -524, 36, 114, 32], [883, -522.5, 36, 84, 32], [-743.5, -476, 32, 18, 28], [-608, -479.5, 32, 34, 28],
    [623.5, -482, 36, 72, 32], [890, -480.5, 36, 52, 32], [-831, -431.5, 32, 20, 28], [-653, -433, 32, 42, 28],
    [-609.5, -430.5, 32, 48, 28], [662.5, -435.5, 36, 58, 32], [711.5, -435.5, 36, 80, 32], [882.5, -433.5, 36, 102, 32],
    [-875.5, -390.5, 32, 24, 28], [-697.5, -388, 32, 34, 28], [623.5, -392.5, 36, 48, 32], [710.5, -391.5, 36, 72, 32],
    [-650.5, -342.5, 32, 20, 28], [707, -347, 36, 50, 32], [753, -348.5, 26, 116, 24], [-740.5, -298.5, 32, 22, 28],
    [580.5, -302, 28, 100, 26], [667, -299, 36, 42, 32], [712.5, -301.5, 36, 98, 32], [885, -302, 28, 76, 26],
    [-920, -258.5, 26, 34, 24], [272.5, -211, 28, 58, 24], [714, -213.5, 26, 42, 24], [839.5, -211.5, 30, 120, 28],
    [-122.5, -172, 34, 34, 28], [270.5, -170.5, 34, 44, 28], [227.5, -129.5, 34, 62, 28], [579, -125, 26, 58, 24],
    [622, -126, 36, 44, 32], [-215.5, -79.5, 34, 28, 28], [579, -78.5, 26, 66, 24], [623.5, -84, 36, 52, 32],
    [709, -79.5, 28, 80, 26], [889.5, -83, 36, 82, 32], [-256.5, 9.5, 34, 34, 28], [-210, 4.5, 32, 50, 28],
    [266.5, 8.5, 34, 24, 28], [-126.5, 47.5, 34, 28, 28], [273.5, 46.5, 34, 48, 28], [-128.5, 92, 22, 44, 20],
    [-35.5, 139, 22, 24, 20], [-215.5, 184, 34, 28, 28], [-36, 180.5, 34, 38, 28], [94, 178, 34, 32, 28],
    [-877, 267.5, 32, 20, 28], [-300, 271.5, 28, 62, 24], [-257, 270.5, 30, 54, 26], [-128, 266.5, 28, 40, 24],
    [50, 272.5, 34, 24, 28], [-915, 315, 32, 18, 28], [-877, 316, 32, 36, 28], [-834, 310.5, 32, 32, 28],
    [-613, 317.5, 32, 50, 28], [-740, 356.5, 32, 54, 28], [-831, 403, 32, 20, 28], [-743.5, 401, 32, 30, 28],
    [886.5, 398.5, 36, 84, 32], [-920, 447.5, 26, 32, 24], [-745.5, 450, 32, 20, 28], [-653, 444, 32, 18, 28],
    [709, 448.5, 36, 74, 32], [843, 450, 36, 42, 32], [884.5, 445.5, 36, 84, 32], [-698.5, 488, 32, 20, 28],
    [-656.5, 486.5, 32, 20, 28], [667.5, 492.5, 36, 76, 32], [706.5, 492, 34, 52, 30], [843, 491.5, 36, 58, 32],
    [-875, 536.5, 32, 44, 28], [580, 534, 28, 76, 26], [620.5, 533.5, 36, 70, 32], [706, 534.5, 36, 52, 32],
    [841, 537.5, 36, 66, 32], [-652, 574, 32, 20, 28], [-613, 581.5, 32, 48, 28], [-519, 578.5, 26, 28, 24],
    [-476.5, 579.5, 28, 24, 26], [-41.5, 582, 34, 58, 30], [6.5, 581, 30, 22, 28], [228, 579.5, 28, 52, 26],
    [274, 579, 26, 64, 24], [312, 579, 26, 26, 24], [-916.5, 620.5, 32, 18, 28], [-258, 623.5, 36, 42, 32],
    [-216, 621.5, 36, 20, 32], [-82, 623.5, 36, 36, 32], [52, 623.5, 36, 66, 32], [222, 625, 36, 80, 32],
    [448, 625, 36, 68, 32], [581, 625, 36, 50, 32], [618.5, 618, 32, 60, 28], [668.5, 623.5, 36, 46, 32],
    [843, 626, 36, 94, 32], [-609, 667.5, 32, 34, 28], [-521, 665, 36, 54, 32], [-474, 664, 36, 72, 32],
    [-349, 668, 36, 58, 32], [-84.5, 664, 36, 70, 32], [50, 664, 36, 20, 32], [134.5, 666, 36, 22, 32],
    [399, 669.5, 36, 82, 32], [618, 663, 36, 106, 32], [-917, 713, 32, 56, 28], [-523.5, 712, 28, 68, 26],
    [-393.5, 711.5, 30, 26, 28], [-342.5, 714, 26, 80, 24], [-305.5, 713.5, 26, 78, 24], [-255, 706.5, 36, 22, 32],
    [-79, 710.5, 34, 70, 30], [-40, 706.5, 36, 78, 32], [273.5, 708.5, 36, 34, 32], [581.5, 713, 28, 60, 26],
    [839, 707, 36, 58, 32], [887, 751, 36, 72, 32], [-613, 797, 32, 50, 28], [-525, 795, 36, 22, 32],
    [-388, 795, 36, 50, 32], [-255.5, 800, 36, 30, 32], [-174, 798, 36, 24, 32], [-81.5, 801, 36, 74, 32],
    [4, 800.5, 36, 30, 32], [227, 801.5, 36, 48, 32], [446.5, 795, 36, 58, 32], [537, 799, 36, 20, 32],
    [757, 802, 36, 42, 32], [841.5, 797.5, 36, 102, 32], [885.5, 797.5, 36, 38, 32], [-919, 840, 28, 40, 24],
    [-342.5, 844.5, 36, 24, 32], [-213.5, 846, 36, 32, 32], [-173, 840, 36, 26, 32], [-127, 844.5, 36, 60, 32],
    [136, 845, 36, 20, 32], [442.5, 846, 36, 58, 32], [662, 840.5, 36, 94, 32], [712, 845.5, 36, 52, 32],
    [796.5, 843.5, 36, 108, 32], [-650.5, 889.5, 32, 54, 28], [-610, 889, 32, 50, 28], [-520.5, 884, 36, 30, 32],
    [-394, 888.5, 36, 30, 32], [-344.5, 887, 36, 42, 32], [-258, 886, 28, 26, 26], [-170.5, 885.5, 36, 50, 32],
    [7.5, 887, 36, 68, 32], [46.5, 889.5, 36, 22, 32], [135, 883.5, 36, 76, 32], [226, 884.5, 36, 48, 32],
    [311.5, 885, 26, 80, 24], [713, 888.5, 36, 108, 32], [753.5, 885.5, 36, 66, 32], [840, 882, 36, 52, 32]
  ];
  // 实体建模楼群：淡彩色逐层楼板 + 灰色核心筒/角柱 + 透明玻璃幕墙
  // 每栋楼一件淡彩：明度接近、色相略有区别（暖米/沙色/雾粉/薰衣草/钢蓝/天青/薄荷/鼠尾草等）
  const buildingTints = [
    0xead9c4, 0xecd3cc, 0xe6d0d4, 0xd9d2e9, 0xcfd9ec,
    0xc9dfee, 0xc6e3e2, 0xc9e5d2, 0xd8e6c9, 0xe6e0cd
  ];
  const FLOOR_SPACING = 3.6;
  const towerFrameMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.16, envMapIntensity: 0.9 });
  const towerGlassMat = new THREE.MeshStandardMaterial({
    color: 0xa9d3e8, roughness: 0.06, metalness: 0.42, transparent: true, opacity: 0.32,
    depthWrite: false, envMapIntensity: 1.35,
    emissive: 0xffffff, emissiveMap: textures.windowLights, emissiveIntensity: 0
  });
  const EXTERIOR_BAY = 6.0, INTERIOR_GRID = 8.0;
  const towerFloors = buildingSpecs.map((spec) => Math.max(2, Math.round(spec[3] / FLOOR_SPACING)));
  // 预计算每栋楼的外立面柱与室内柱位置（相对楼心）
  const towerColumns = buildingSpecs.map(([, , bw, , bd]) => {
    const exterior = [], interior = [];
    const nx = Math.max(0, Math.round(bw / EXTERIOR_BAY) - 1);
    const nz = Math.max(0, Math.round(bd / EXTERIOR_BAY) - 1);
    for (let i = 0; i < nx; i++) {
      const px = -bw * 0.5 + (i + 1) * (bw / (nx + 1));
      exterior.push([px, bd * 0.5 - 0.19], [px, -(bd * 0.5 - 0.19)]);
    }
    for (let j = 0; j < nz; j++) {
      const pz = -bd * 0.5 + (j + 1) * (bd / (nz + 1));
      exterior.push([bw * 0.5 - 0.19, pz], [-(bw * 0.5 - 0.19), pz]);
    }
    const gx = Math.max(1, Math.round(bw / INTERIOR_GRID));
    const gz = Math.max(1, Math.round(bd / INTERIOR_GRID));
    const coreW = Math.max(4, bw * 0.36), coreD = Math.max(4, bd * 0.36);
    for (let i = 0; i < gx; i++) for (let j = 0; j < gz; j++) {
      const px = -bw * 0.5 + (i + 0.5) * (bw / gx);
      const pz = -bd * 0.5 + (j + 0.5) * (bd / gz);
      if (Math.abs(px) < coreW * 0.5 + 0.7 && Math.abs(pz) < coreD * 0.5 + 0.7) continue;
      interior.push([px, pz]);
    }
    return { exterior, interior };
  });
  const exteriorColumnCount = towerColumns.reduce((sum, c) => sum + c.exterior.length, 0);
  const interiorColumnCount = towerColumns.reduce((sum, c) => sum + c.interior.length, 0);
  const frameInstanceCount = towerFloors.reduce((sum, n) => sum + n + 7, 0) + exteriorColumnCount + interiorColumnCount;
  const frameInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), towerFrameMat, frameInstanceCount);
  const glassInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), towerGlassMat, buildingSpecs.length);
  frameInst.castShadow = true; frameInst.receiveShadow = true;
  glassInst.castShadow = false; glassInst.receiveShadow = false;
  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();
  const frameGray = new THREE.Color(0x94a0ad);
  const interiorGray = new THREE.Color(0xa6b0bb);
  const coreGray = new THREE.Color(0x77828f);
  let frameIdx = 0;
  const placeBox = (inst, index, x, y, z, w, h, d) => {
    dummy.position.set(x, y, z); dummy.scale.set(w, h, d); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
    inst.setMatrixAt(index, dummy.matrix);
  };
  const addFrame = (x, y, z, w, h, d, color) => {
    placeBox(frameInst, frameIdx, x, y, z, w, h, d);
    frameInst.setColorAt(frameIdx, color);
    frameIdx++;
  };
  buildingSpecs.forEach(([bx, bz, bw, bh, bd], idx) => {
    const floors = towerFloors[idx], floorH = bh / floors;
    tintColor.setHex(buildingTints[(idx * 7) % buildingTints.length]);
    // 整栋透明玻璃幕墙
    placeBox(glassInst, idx, bx, LAND_Y + bh * 0.5, bz, bw - 0.35, bh, bd - 0.35);
    // 基座
    addFrame(bx, LAND_Y + 0.17, bz, bw + 0.45, 0.34, bd + 0.45, coreGray);
    // 逐层楼板（含顶层）
    for (let f = 1; f <= floors; f++) addFrame(bx, LAND_Y + f * floorH, bz, bw + 0.26, 0.22, bd + 0.26, tintColor);
    // 四角结构柱
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addFrame(bx + sx * (bw * 0.5 - 0.24), LAND_Y + bh * 0.5, bz + sz * (bd * 0.5 - 0.24), 0.56, bh, 0.56, frameGray);
    }
    // 中央核心筒
    addFrame(bx, LAND_Y + bh * 0.5, bz, Math.max(4, bw * 0.36), bh * 0.94, Math.max(4, bd * 0.36), coreGray);
    // 外立面竖向柱网（略微出挑于玻璃之外）
    for (const [px, pz] of towerColumns[idx].exterior) {
      addFrame(bx + px, LAND_Y + bh * 0.5, bz + pz, 0.44, bh, 0.44, frameGray);
    }
    // 室内柱网（透过玻璃可见，避开中央核心筒）
    for (const [px, pz] of towerColumns[idx].interior) {
      addFrame(bx + px, LAND_Y + bh * 0.5, bz + pz, 0.42, bh, 0.42, interiorGray);
    }
    // 顶部收分屋顶
    const crownH = Math.max(1.6, bh * 0.09);
    addFrame(bx, LAND_Y + bh + crownH * 0.5, bz, bw * 0.66, crownH, bd * 0.66, tintColor);
  });
  frameInst.instanceMatrix.needsUpdate = true;
  if (frameInst.instanceColor) frameInst.instanceColor.needsUpdate = true;
  glassInst.instanceMatrix.needsUpdate = true;
  envGroup.add(frameInst, glassInst);

  // Highway Gantries
  const makeGantry = (gx, gz, rotY, line1, line2) => {
    const gGroup = new THREE.Group(); gGroup.position.set(gx, LAND_Y, gz); gGroup.rotation.y = rotY;
    const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 7.2, 8), materials.steelBright); pL.position.set(-9.5, 3.6, 0);
    const pR = pL.clone(); pR.position.x = 9.5;
    const bm = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.45, 0.45), materials.steelBright); bm.position.set(0, 7.1, 0);
    const sc = document.createElement('canvas'); sc.width = 512; sc.height = 140;
    const sctx = sc.getContext('2d');
    sctx.fillStyle = '#065f46'; sctx.fillRect(0, 0, 512, 140);
    sctx.strokeStyle = '#f8fafc'; sctx.lineWidth = 6; sctx.strokeRect(6, 6, 500, 128);
    sctx.fillStyle = '#f8fafc'; sctx.font = 'bold 34px "Microsoft YaHei", sans-serif'; sctx.textAlign = 'center';
    sctx.fillText(line1, 256, 58);
    sctx.fillStyle = '#fde047'; sctx.font = 'bold 22px "Microsoft YaHei", sans-serif';
    sctx.fillText(line2, 256, 105);
    const stex = new THREE.CanvasTexture(sc); stex.colorSpace = THREE.SRGBColorSpace;
    const pMat = new THREE.MeshBasicMaterial({ map: stex });
    const pF = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 2.8), pMat); pF.position.set(0, 6.2, 0.14);
    const pB = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 2.8), pMat); pB.rotation.y = Math.PI; pB.position.set(0, 6.2, -0.14);
    gGroup.add(pL, pR, bm, pF, pB);
    envGroup.add(gGroup);
  };
  makeGantry(-180, -210, 0, '前方 B1 清河简支T梁桥 ↑', '6×40m 跨河通道');
  makeGantry(180, -210, 0, '前方 B2 镜湖连续箱梁桥 ↑', '65+110+65m · 挂篮施工');
  makeGantry(-180, 210, Math.PI, '前方 B7 沧澜双塔斜拉桥 ↑', '88m 钻石主塔 · 64 根拉索');
  makeGantry(180, 210, Math.PI, '前方 B10 海港开启桥 ↑', '可氮气飞越升起桥叶');

  // 7. Curved Coconut Palms & Broadleaf Trees (InstancedMesh)
  const palmCoords = [];
  for (let i = -150; i <= 150; i += 24) { if (Math.abs(i) >= 34) palmCoords.push([i, -16], [i, 16], [-16, i], [16, i]); }
  for (let i = -280; i <= 280; i += 44) palmCoords.push([i, -298], [i, 298]);
  palmCoords.push([-52, 260], [-52, 286], [-94, 260], [-94, 286], [52, -260], [94, -260]);

  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5838, roughness: 0.9 });
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x2e8b47, roughness: 0.72, side: THREE.DoubleSide });
  const palmSegs = 5, frondsPerPalm = 8;
  const pTrunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 1.8, 7), palmTrunkMat, palmCoords.length * palmSegs);
  const pLeafInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.85, 3.6, 1, 3), palmLeafMat, palmCoords.length * frondsPerPalm);
  const lPos = pLeafInst.geometry.attributes.position;
  for (let i = 0; i < lPos.count; i++) {
    const vy = lPos.getY(i) + 1.8, u = vy / 3.6;
    lPos.setY(i, Math.sin(u * Math.PI * 0.65) * 0.75 - u * u * 0.9);
    lPos.setZ(i, vy);
  }
  pLeafInst.geometry.computeVertexNormals();
  palmCoords.forEach(([px, pz], idx) => {
    const leanAng = (idx * 1.3) % (Math.PI * 2), scale = 0.85 + ((idx * 19) % 10) * 0.035;
    let curX = px, curY = LAND_Y, curZ = pz;
    for (let s = 0; s < palmSegs; s++) {
      const lean = (s + 0.5) * 0.06, dx = Math.cos(leanAng) * lean * scale, dz = Math.sin(leanAng) * lean * scale;
      dummy.position.set(curX + dx * 0.5, curY + 0.8 * scale, curZ + dz * 0.5);
      dummy.rotation.set(Math.sin(leanAng) * lean * 2, 0, -Math.cos(leanAng) * lean * 2);
      dummy.scale.set(scale * (1 - s * 0.08), scale, scale * (1 - s * 0.08));
      dummy.updateMatrix();
      pTrunkInst.setMatrixAt(idx * palmSegs + s, dummy.matrix);
      curX += dx * 2.2; curY += 1.55 * scale; curZ += dz * 2.2;
    }
    for (let f = 0; f < frondsPerPalm; f++) {
      dummy.position.set(curX, curY, curZ); dummy.rotation.set(0.15, (f / frondsPerPalm) * Math.PI * 2 + idx * 0.5, 0);
      dummy.scale.set(scale, scale, scale); dummy.updateMatrix();
      pLeafInst.setMatrixAt(idx * frondsPerPalm + f, dummy.matrix);
    }
  });
  pTrunkInst.instanceMatrix.needsUpdate = true; pLeafInst.instanceMatrix.needsUpdate = true;
  pTrunkInst.castShadow = true; pTrunkInst.receiveShadow = true;
  pLeafInst.castShadow = true; pLeafInst.receiveShadow = true;
  envGroup.add(pTrunkInst, pLeafInst);

  // Port Cranes, Lighthouse & Ships
  const craneParts = [];
  for (const [cx, cz] of [[-360, 576], [-80, 576], [340, 576], [460, 576]]) {
    addBoxPart(craneParts, 2.2, 34, 2.2, cx - 5, LAND_Y + 17, cz);
    addBoxPart(craneParts, 2.2, 34, 2.2, cx + 5, LAND_Y + 17, cz);
    addBoxPart(craneParts, 14, 2.4, 36, cx, LAND_Y + 26, cz - 8);
    addBoxPart(craneParts, 12, 3.0, 6, cx, LAND_Y + 34, cz + 2);
  }
  envGroup.add(new THREE.Mesh(mergeGeometries(craneParts), materials.towerOrange));

  const ships = [];
  const createCargoShip = (colorHex, scale = 1.0) => {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(11 * scale, 4.2 * scale, 42 * scale), new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.6 }));
    hull.position.y = 1.8 * scale;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(9 * scale, 7.5 * scale, 9 * scale), materials.cableWhite);
    deck.position.set(0, 6.8 * scale, -13 * scale);
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(7.5 * scale, 3.6 * scale, 10 * scale), materials.towerOrange);
    c1.position.set(0, 5.4 * scale, 2 * scale);
    g.add(hull, deck, c1);
    return g;
  };
  const harborShip = createCargoShip(0x1e3a5f, 1.0);
  harborShip.rotation.y = Math.PI * 0.5; harborShip.position.set(-40, 0, 440); envGroup.add(harborShip);
  ships.push({ mesh: harborShip, pos: -40, dir: 1, min: -110, max: 490, speed: 12, channel: 'B10' });

  const oceanShip = createCargoShip(0x7c2d12, 1.35);
  oceanShip.rotation.y = Math.PI * 0.5; oceanShip.position.set(420, 0, 120); envGroup.add(oceanShip);
  ships.push({ mesh: oceanShip, pos: 420, dir: 1, min: 380, max: 1120, speed: 15, channel: 'B8' });

  scene.add(envGroup);

  return {
    waterMat,
    ships,
    setTimeOfDay,
    setTimeMode(mode) {
      return setTimeOfDay(mode === 'day' ? 10 : mode === 'sunset' ? 18 : 22);
    },
    update(dt, time, basculeOpenFrac, onRequestBascule) {
      waterNormalsTex.offset.x = (time * 0.014) % 1;
      waterNormalsTex.offset.y = (time * 0.010) % 1;
      for (const s of ships) {
        if (s.channel === 'B10') {
          const distToBridge = (180 - s.pos) * s.dir;
          if (distToBridge > 28 && distToBridge < 95 && basculeOpenFrac < 0.75) { if (onRequestBascule) onRequestBascule(true); continue; }
          if (distToBridge < -65 && distToBridge > -85 && basculeOpenFrac > 0.5) { if (onRequestBascule) onRequestBascule(false); }
        }
        s.pos += s.dir * s.speed * dt;
        if (s.pos > s.max) s.dir = -1; if (s.pos < s.min) s.dir = 1;
        s.mesh.position.x = s.pos;
        s.mesh.rotation.y = s.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        s.mesh.position.y = Math.sin(time * 1.6 + s.pos * 0.05) * 0.2;
      }
    }
  };
}

window.BridgeEnvironment = { buildEnvironment };
