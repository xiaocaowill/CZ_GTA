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

  // 6. Instanced Bright Skyscrapers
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
    [-855, -830, 42, 46, 38], [-660, -835, 36, 38, 34], [-855, 835, 44, 50, 40], [-660, 835, 38, 40, 36]
  ];
  const bInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), materials.facade, buildingSpecs.length * 2);
  bInst.castShadow = true; bInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  buildingSpecs.forEach(([bx, bz, bw, bh, bd], idx) => {
    dummy.position.set(bx, LAND_Y + bh * 0.5, bz); dummy.scale.set(bw, bh, bd); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
    bInst.setMatrixAt(idx * 2, dummy.matrix);
    dummy.position.set(bx, LAND_Y + bh + bh * 0.08, bz); dummy.scale.set(bw * 0.65, bh * 0.16, bd * 0.65); dummy.updateMatrix();
    bInst.setMatrixAt(idx * 2 + 1, dummy.matrix);
  });
  bInst.instanceMatrix.needsUpdate = true;
  envGroup.add(bInst);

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
    setTimeMode(mode) {
      if (mode === 'day') { paintSky('#1d4ed8', '#60a5fa', '#e0f2fe'); sunDisc.material.color.setHex(0xfffbeb); sunDisc.position.set(620, 760, -720); waterMat.color.setHex(0x0284c7); }
      else if (mode === 'sunset') { paintSky('#1e1b4b', '#db2777', '#fdba74'); sunDisc.material.color.setHex(0xfb923c); sunDisc.position.set(-780, 220, -780); waterMat.color.setHex(0x1e4e6e); }
      else { paintSky('#020617', '#0f172a', '#1e293b'); sunDisc.material.color.setHex(0xe2e8f0); sunDisc.position.set(420, 680, 620); waterMat.color.setHex(0x07243b); }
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
