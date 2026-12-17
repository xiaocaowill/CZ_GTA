// ============================================================================
// 05_bridges.js — 10 Detailed Engineering Bridges + Stress X-Ray + Bascule
// ============================================================================

function buildAllBridges(scene, textures, sharedMats) {
  const { BRIDGE_DEFS, cosineHeight, WorldState } = window.BridgeTopology;
  const { mergeGeometries, transformGeom, addBoxPart, addCylinderPart, addBeamBetween } = window.BridgeEngine;

  const normalMats = sharedMats.normal;
  const stressMats = sharedMats.stress;
  const bridgesRoot = new THREE.Group();
  bridgesRoot.name = 'BridgesRoot';

  const bridgeObjects = {};
  const stressSwapEntries = [];

  const toWorld = (b, s, lat, y) => (b.axis === 'z' ? [b.coord + lat, y, s] : [s, y, b.coord + lat]);
  const addAlignedBox = (b, list, lenAlong, h, wLat, s, y, lat, rotPitch = 0, rotRoll = 0) => {
    if (b.axis === 'z') addBoxPart(list, wLat, h, lenAlong, b.coord + lat, y, s, rotPitch, 0, rotRoll);
    else addBoxPart(list, lenAlong, h, wLat, s, y, b.coord + lat, rotRoll, 0, -rotPitch);
  };
  const addAlignedBeam = (b, list, s1, lat1, y1, s2, lat2, y2, w, d, radial = false, segs = 8) => {
    const [x1, wy1, z1] = toWorld(b, s1, lat1, y1);
    const [x2, wy2, z2] = toWorld(b, s2, lat2, y2);
    addBeamBetween(list, x1, wy1, z1, x2, wy2, z2, w, d, radial, segs);
  };
  const addAlignedCylinder = (b, list, rt, rb, h, segs, s, y, lat) => {
    const [wx, wy, wz] = toWorld(b, s, lat, y);
    addCylinderPart(list, rt, rb, h, segs, wx, wy, wz);
  };

  const registerMesh = (parent, geoms, normalMat, stressRole, bridgeId, castShadow = true) => {
    if (!geoms || geoms.length === 0) return null;
    const mesh = new THREE.Mesh(mergeGeometries(geoms), normalMat);
    mesh.castShadow = castShadow; mesh.receiveShadow = true;
    parent.add(mesh);
    stressSwapEntries.push({ mesh, normalMat, stressRole, bridgeId });
    return mesh;
  };

  const buildDeckAndRamps = (b, parent, opts = {}) => {
    const skipStart = opts.skipSpanStart ?? null, skipEnd = opts.skipSpanEnd ?? null;
    const asphaltParts = [], sidewalkParts = [], railParts = [], abutmentParts = [], lampParts = [];

    const addAsphaltStrip = (s0, s1, y0, y1) => {
      const ds = s1 - s0, dy = y1 - y0, len = Math.hypot(ds, dy) + 0.16, pitch = Math.atan2(dy, ds);
      const sm = (s0 + s1) * 0.5, ym = (y0 + y1) * 0.5 - 0.12;
      if (b.axis === 'z') {
        const g = new THREE.BoxGeometry(15.2, 0.28, len);
        const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (len / 28));
        transformGeom(g, b.coord, ym, sm, -pitch, 0, 0);
        asphaltParts.push(g);
      } else {
        const g2 = new THREE.BoxGeometry(len, 0.28, 15.2);
        const uv2 = g2.attributes.uv; for (let i = 0; i < uv2.count; i++) uv2.setXY(i, uv2.getY(i), uv2.getX(i) * (len / 28));
        transformGeom(g2, sm, ym, b.coord, 0, 0, pitch);
        asphaltParts.push(g2);
      }
    };

    const addSidewalkStrip = (s0, s1, y0, y1) => {
      const ds = s1 - s0, dy = y1 - y0, len = Math.hypot(ds, dy) + 0.15, pitch = Math.atan2(dy, ds);
      const sm = (s0 + s1) * 0.5, ym = (y0 + y1) * 0.5 - 0.04;
      addAlignedBox(b, sidewalkParts, len, 0.36, 1.9, sm, ym, -8.55, -pitch, 0);
      addAlignedBox(b, sidewalkParts, len, 0.36, 1.9, sm, ym, 8.55, -pitch, 0);
      addAlignedBox(b, railParts, len, 0.42, 0.28, sm, ym + 0.28, -7.58, -pitch, 0);
      addAlignedBox(b, railParts, len, 0.42, 0.28, sm, ym + 0.28, 7.58, -pitch, 0);
      addAlignedBox(b, railParts, len, 0.14, 0.16, sm, ym + 1.05, -9.4, -pitch, 0);
      addAlignedBox(b, railParts, len, 0.14, 0.16, sm, ym + 1.05, 9.4, -pitch, 0);
    };

    const buildRamp = (sA, sB, yA, yB) => {
      const steps = 10, ds = (sB - sA) / steps;
      for (let i = 0; i < steps; i++) {
        const sa = sA + i * ds, sb = sa + ds, ya = cosineHeight(yA, yB, i / steps), yb = cosineHeight(yA, yB, (i + 1) / steps);
        addAsphaltStrip(sa, sb, ya, yb);
        addSidewalkStrip(sa, sb, ya, yb);
        const ym = (ya + yb) * 0.5 - 1.35, wallH = Math.max(0.4, ym - b.baseY + 1.5);
        addAlignedBox(b, abutmentParts, ds + 0.2, wallH, 18.2, (sa + sb) * 0.5, b.baseY + wallH * 0.5 - 1.5, 0);
      }
    };

    buildRamp(b.rampStart, b.spanStart, b.baseY, b.deckY);
    buildRamp(b.spanEnd, b.rampEnd, b.deckY, b.baseY);

    if (skipStart !== null && skipEnd !== null) {
      addAsphaltStrip(b.spanStart, skipStart, b.deckY, b.deckY); addSidewalkStrip(b.spanStart, skipStart, b.deckY, b.deckY);
      addAsphaltStrip(skipEnd, b.spanEnd, b.deckY, b.deckY); addSidewalkStrip(skipEnd, b.spanEnd, b.deckY, b.deckY);
    } else {
      addAsphaltStrip(b.spanStart, b.spanEnd, b.deckY, b.deckY); addSidewalkStrip(b.spanStart, b.spanEnd, b.deckY, b.deckY);
    }

    const jointParts = [];
    addAlignedBox(b, jointParts, 0.55, 0.34, 18.8, b.spanStart, b.deckY - 0.12, 0);
    addAlignedBox(b, jointParts, 0.55, 0.34, 18.8, b.spanEnd, b.deckY - 0.12, 0);

    for (let s = b.spanStart + 10; s <= b.spanEnd - 10; s += 10) {
      if (skipStart !== null && s > skipStart - 2 && s < skipEnd + 2) continue;
      for (const side of [-9.4, 9.4]) addAlignedBox(b, railParts, 0.1, 0.9, 0.1, s, b.deckY + 0.52, side);
    }
    for (let s = b.spanStart + 16; s <= b.spanEnd - 16; s += 34) {
      if (skipStart !== null && s > skipStart - 4 && s < skipEnd + 4) continue;
      for (const side of [-9.2, 9.2]) {
        addAlignedBox(b, lampParts, 0.22, 5.2, 0.22, s, b.deckY + 2.6, side);
        addAlignedBox(b, lampParts, 0.32, 0.18, 1.5, s, b.deckY + 5.2, side > 0 ? side - 0.65 : side + 0.65);
      }
    }

    // Overhead Bridge Plaque
    const portalS = b.spanStart + 2.5;
    addAlignedBox(b, lampParts, 0.35, 6.8, 0.35, portalS, b.deckY + 3.4, -9.3);
    addAlignedBox(b, lampParts, 0.35, 6.8, 0.35, portalS, b.deckY + 3.4, 9.3);
    addAlignedBox(b, lampParts, 0.45, 0.45, 19.2, portalS, b.deckY + 6.7, 0);
    const pCanvas = document.createElement('canvas'); pCanvas.width = 512; pCanvas.height = 112;
    const pctx = pCanvas.getContext('2d');
    pctx.fillStyle = '#0f172a'; pctx.fillRect(0, 0, 512, 112);
    pctx.strokeStyle = b.color; pctx.lineWidth = 6; pctx.strokeRect(5, 5, 502, 102);
    pctx.fillStyle = '#f8fafc'; pctx.font = 'bold 34px "Microsoft YaHei", sans-serif'; pctx.textAlign = 'center';
    pctx.fillText(`${b.id} · ${b.name}`, 256, 52);
    pctx.fillStyle = '#fbbf24'; pctx.font = 'bold 20px "Microsoft YaHei", sans-serif';
    pctx.fillText(`${b.type} | ${b.spanText}`, 256, 88);
    const pTex = new THREE.CanvasTexture(pCanvas); pTex.colorSpace = THREE.SRGBColorSpace;
    const pMat = new THREE.MeshBasicMaterial({ map: pTex });
    const [pxP, pyP, pzP] = toWorld(b, portalS, 0, b.deckY + 6.1);
    const pF = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 2.4), pMat);
    const pB = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 2.4), pMat);
    if (b.axis === 'z') { pF.position.set(pxP, pyP, pzP + 0.16); pB.position.set(pxP, pyP, pzP - 0.16); pB.rotation.y = Math.PI; }
    else { pF.position.set(pxP + 0.16, pyP, pzP); pF.rotation.y = Math.PI * 0.5; pB.position.set(pxP - 0.16, pyP, pzP); pB.rotation.y = -Math.PI * 0.5; }
    parent.add(pF, pB);

    const [px, py, pz] = b.pavilionPos;
    addBoxPart(abutmentParts, 4.4, 0.25, 4.4, px, py + 0.12, pz);
    for (const dx of [-1.8, 1.8]) for (const dz of [-1.8, 1.8]) addCylinderPart(lampParts, 0.14, 0.14, 3.2, 8, px + dx, py + 1.6, pz + dz);
    addBoxPart(railParts, 4.6, 0.3, 4.6, px, py + 3.25, pz);

    registerMesh(parent, asphaltParts, normalMats.asphalt, 'neutral', b.id, false);
    registerMesh(parent, sidewalkParts, normalMats.sidewalk, 'neutral', b.id, true);
    registerMesh(parent, railParts, normalMats.steelBright, 'neutral', b.id, true);
    registerMesh(parent, abutmentParts, normalMats.concreteDark, 'support', b.id, true);
    registerMesh(parent, jointParts, normalMats.steel, 'support', b.id, false);
    registerMesh(parent, lampParts, normalMats.steel, 'neutral', b.id, false);
  };

  // B1: 简支 T 梁桥
  {
    const b = BRIDGE_DEFS[0], g = new THREE.Group(); buildDeckAndRamps(b, g);
    const tBeamParts = [], pierParts = [], bearingParts = [], diaParts = [];
    for (let k = 0; k < 6; k++) {
      const s0 = b.spanStart + k * 40 + 0.2, s1 = b.spanStart + (k + 1) * 40 - 0.2, sm = (s0 + s1) * 0.5;
      for (const lat of [-6, -3, 0, 3, 6]) {
        addAlignedBox(b, tBeamParts, s1 - s0, 1.75, 0.48, sm, b.deckY - 1.15, lat);
        addAlignedBox(b, tBeamParts, s1 - s0, 0.42, 0.92, sm, b.deckY - 1.92, lat);
      }
      for (let d = 5; d <= 35; d += 10) addAlignedBox(b, diaParts, 0.35, 1.35, 13.0, s0 + d, b.deckY - 1.0, 0);
    }
    for (let p = 0; p <= 6; p++) {
      const sp = b.spanStart + p * 40, ph = b.deckY - 3.5;
      addAlignedBox(b, pierParts, 1.8, 1.35, 15.8, sp, b.deckY - 3.05, 0);
      addAlignedCylinder(b, pierParts, 0.95, 1.05, ph, 10, sp, ph * 0.5, -4.6);
      addAlignedCylinder(b, pierParts, 0.95, 1.05, ph, 10, sp, ph * 0.5, 4.6);
      addAlignedBox(b, pierParts, 3.6, 1.6, 13.5, sp, 0.2, 0);
      for (const lat of [-6, -3, 0, 3, 6]) addAlignedBox(b, bearingParts, 0.9, 0.26, 0.75, sp, b.deckY - 2.25, lat);
    }
    registerMesh(g, tBeamParts, normalMats.concrete, 'tension', b.id);
    registerMesh(g, diaParts, normalMats.concreteDark, 'bending', b.id);
    registerMesh(g, pierParts, normalMats.concreteDark, 'compression', b.id);
    registerMesh(g, bearingParts, normalMats.bearingRubber, 'support', b.id);
    bridgesRoot.add(g); bridgeObjects[b.id] = { def: b, group: g };
  }

  // B2: 变截面连续箱梁 + 黄色挂篮
  {
    const b = BRIDGE_DEFS[1], g = new THREE.Group(); buildDeckAndRamps(b, g);
    const boxTop = [], boxBot = [], pierP = [], bearP = [], travP = [];
    const mainPiers = [b.spanStart + 65, b.spanEnd - 65], segs = 36, ds = 240 / segs;
    for (let i = 0; i < segs; i++) {
      const s = b.spanStart + (i + 0.5) * ds, d = Math.min(Math.abs(s - mainPiers[0]), Math.abs(s - mainPiers[1]));
      const h = 6.4 - 3.9 * Math.sin(Math.min(1, d / 55) * Math.PI * 0.5);
      addAlignedBox(b, boxTop, ds + 0.15, 0.7, 17.6, s, b.deckY - 0.55, 0);
      addAlignedBox(b, boxBot, ds + 0.15, h - 0.7, 8.6, s, b.deckY - 0.9 - (h - 0.7) * 0.5, 0);
    }
    for (const sp of mainPiers) {
      const pt = b.deckY - 6.6, h = pt + 1.0;
      addAlignedBox(b, pierP, 3.2, h, 7.6, sp, h * 0.5 - 1.0, 0);
      addAlignedBox(b, pierP, 7.5, 2.0, 12.5, sp, 0.3, 0);
      addAlignedBox(b, bearP, 1.6, 0.45, 2.2, sp, pt + 0.2, -2.5); addAlignedBox(b, bearP, 1.6, 0.45, 2.2, sp, pt + 0.2, 2.5);
    }
    const st = -512;
    addAlignedBox(b, travP, 7.2, 0.45, 19.2, st, b.deckY + 2.4, 0);
    addAlignedBeam(b, travP, st - 2.4, -8.8, b.deckY + 3.1, st + 3.2, -8.8, b.deckY + 0.2, 0.32, 0.32);
    addAlignedBeam(b, travP, st - 2.4, 8.8, b.deckY + 3.1, st + 3.2, 8.8, b.deckY + 0.2, 0.32, 0.32);
    registerMesh(g, boxTop, normalMats.concrete, 'bending', b.id);
    registerMesh(g, boxBot, normalMats.concreteDark, 'compression', b.id);
    registerMesh(g, pierP, normalMats.concreteDark, 'compression', b.id);
    registerMesh(g, bearP, normalMats.bearingRubber, 'support', b.id);
    registerMesh(g, travP, normalMats.travelerYellow, 'tension', b.id);
    bridgesRoot.add(g); bridgeObjects[b.id] = { def: b, group: g };
  }

  // B3: 峡谷上承式拱桥
  {
    const b = BRIDGE_DEFS[2], g = new THREE.Group(); buildDeckAndRamps(b, g);
    const archP = [], colP = [], deckP = [], abutP = [];
    addAlignedBox(b, deckP, 180, 1.15, 16.4, 0, b.deckY - 0.78, 0);
    const archY = (s) => 19.6 - 17.6 * (s / 75) * (s / 75);
    for (let i = 0; i < 28; i++) {
      const s0 = -75 + (150 * i) / 28, s1 = -75 + (150 * (i + 1)) / 28, y0 = archY(s0), y1 = archY(s1);
      for (const lat of [-5.4, 5.4]) addAlignedBeam(b, archP, s0, lat, y0, s1, lat, y1, 2.2, 1.9);
      if (i % 2 === 0 && i > 0) addAlignedBox(b, archP, 0.9, 1.1, 10.8, s0, y0, 0);
    }
    for (let s = -75; s <= 75; s += 12.5) {
      const ay = archY(s), colH = b.deckY - 1.1 - ay;
      if (colH > 0.6) {
        for (const lat of [-5.4, 5.4]) addAlignedBox(b, colP, 0.95, colH, 0.95, s, ay + colH * 0.5, lat);
        addAlignedBox(b, colP, 0.85, 0.85, 12.2, s, b.deckY - 1.5, 0);
      }
    }
    addAlignedBox(b, abutP, 14, 18, 18, -81, 10, 0); addAlignedBox(b, abutP, 14, 18, 18, 81, 10, 0);
    registerMesh(g, archP, normalMats.concrete, 'compression', b.id);
    registerMesh(g, colP, normalMats.concreteDark, 'compression', b.id);
    registerMesh(g, deckP, normalMats.concrete, 'bending', b.id);
    registerMesh(g, abutP, normalMats.rock, 'support', b.id);
    bridgesRoot.add(g); bridgeObjects[b.id] = { def: b, group: g };
  }

  // B4: 虹湾提篮式 CFST 系杆拱
  {
    const b = BRIDGE_DEFS[3], g = new THREE.Group(); buildDeckAndRamps(b, g);
    const archP = [], hangP = [], tieP = [], pierP = [], mid = -440;
    addAlignedBox(b, tieP, 240, 1.5, 1.35, mid, b.deckY - 0.55, -8.5);
    addAlignedBox(b, tieP, 240, 1.5, 1.35, mid, b.deckY - 0.55, 8.5);
    addAlignedBox(b, tieP, 240, 0.8, 15.6, mid, b.deckY - 0.7, 0);
    const ribY = (ds) => b.deckY + 29.0 * (1 - (ds / 75) * (ds / 75));
    const ribLat = (ds, side) => side * (8.5 - 3.6 * (1 - (ds / 75) * (ds / 75)));
    for (let i = 0; i < 24; i++) {
      const ds0 = -75 + (150 * i) / 24, ds1 = -75 + (150 * (i + 1)) / 24, y0 = ribY(ds0), y1 = ribY(ds1);
      for (const side of [-1, 1]) addAlignedBeam(b, archP, mid + ds0, ribLat(ds0, side), y0, mid + ds1, ribLat(ds1, side), y1, 1.45, 1.45, true, 10);
      if (i > 3 && i < 21 && i % 2 === 0) addAlignedBeam(b, archP, mid + ds0, ribLat(ds0, -1), y0, mid + ds0, ribLat(ds0, 1), y0, 0.72, 0.72, true, 8);
    }
    for (let ds = -65; ds <= 65; ds += 10) {
      const yTop = ribY(ds);
      for (const side of [-1, 1]) addAlignedBeam(b, hangP, mid + ds, ribLat(ds, side), yTop, mid + ds, side * 8.4, b.deckY + 0.1, 0.2, 0.2, true, 6);
    }
    for (const sp of [b.spanStart, mid - 75, mid + 75, b.spanEnd]) addAlignedBox(b, pierP, 3.0, b.deckY - 0.8, 16.5, sp, (b.deckY - 0.8) * 0.5, 0);
    registerMesh(g, archP, normalMats.archBlue, 'compression', b.id);
    registerMesh(g, hangP, normalMats.cableWhite, 'tension', b.id);
    registerMesh(g, tieP, normalMats.concrete, 'tension', b.id);
    registerMesh(g, pierP, normalMats.concreteDark, 'support', b.id);
    bridgesRoot.add(g); bridgeObjects[b.id] = { def: b, group: g };
  }

  // B5: 下承式华伦钢桁架
  {
    const b = BRIDGE_DEFS[4], g = new THREE.Group(); buildDeckAndRamps(b, g);
    const chordP = [], diagP = [], portP = [], pierP = [], trussH = 10.5;
    for (let span = 0; span < 3; span++) {
      const sStart = b.spanStart + span * 80, sEnd = sStart + 80;
      for (const side of [-9.2, 9.2]) {
        addAlignedBox(b, chordP, 80, 0.72, 0.72, (sStart + sEnd) * 0.5, b.deckY - 0.4, side);
        addAlignedBox(b, chordP, 64, 0.72, 0.72, (sStart + sEnd) * 0.5, b.deckY + trussH, side);
      }
      for (let p = 0; p < 8; p++) {
        const s0 = sStart + p * 10, s1 = s0 + 10, top0 = p === 0 ? b.deckY - 0.4 : b.deckY + trussH, top1 = p === 7 ? b.deckY - 0.4 : b.deckY + trussH;
        for (const side of [-9.2, 9.2]) {
          addAlignedBeam(b, diagP, s0, side, p % 2 === 0 ? b.deckY - 0.4 : top0, s1, side, p % 2 === 0 ? top1 : b.deckY - 0.4, 0.52, 0.52);
          if (p > 0) {
            addAlignedBox(b, diagP, 0.42, trussH, 0.42, s0, b.deckY + trussH * 0.5 - 0.2, side);
            addAlignedBox(b, chordP, 1.85, 1.45, 0.88, s0, b.deckY - 0.35, side);
            addAlignedBox(b, chordP, 1.85, 1.45, 0.88, s0, b.deckY + trussH, side);
          }
        }
        if (p >= 1 && p <= 6) {
          addAlignedBeam(b, portP, s0, -9.2, b.deckY + trussH, s1, 9.2, b.deckY + trussH, 0.34, 0.34);
          addAlignedBeam(b, portP, s0, 9.2, b.deckY + trussH, s1, -9.2, b.deckY + trussH, 0.34, 0.34);
        }
        addAlignedBox(b, chordP, 0.5, 0.9, 18.6, s0, b.deckY - 0.85, 0);
      }
      for (const pe of [sStart + 10, sEnd - 10]) addAlignedBox(b, portP, 0.8, 1.4, 18.8, pe, b.deckY + trussH - 0.5, 0);
    }
    for (let i = 0; i <= 3; i++) addAlignedBox(b, pierP, 3.0, b.deckY - 0.6, 18.8, b.spanStart + i * 80, (b.deckY - 0.6) * 0.5, 0);
    registerMesh(g, chordP, normalMats.steel, 'compression', b.id);
    registerMesh(g, diagP, normalMats.steelBright, 'tension', b.id);
    registerMesh(g, portP, normalMats.towerOrange, 'bending', b.id);
    registerMesh(g, pierP, normalMats.concreteDark, 'support', b.id);
    bridgesRoot.add(g); bridgeObjects[b.id] = { def: b, group: g };
  }

  // B6: 连续刚构双薄壁高墩
  {
    const b = BRIDGE_DEFS[5], g = new THREE.Group(); buildDeckAndRamps(b, g);
    const boxP = [], pierP = [], capP = [], piers = [b.spanStart + 55, b.spanEnd - 55], ds = 220 / 32;
    for (let i = 0; i < 32; i++) {
      const s = b.spanStart + (i + 0.5) * ds, d = Math.min(Math.abs(s - piers[0]), Math.abs(s - piers[1]));
      const h = 6.2 - 3.7 * Math.sin(Math.min(1, d / 55) * Math.PI * 0.5);
      addAlignedBox(b, boxP, ds + 0.15, 0.65, 17.6, s, b.deckY - 0.5, 0);
      addAlignedBox(b, boxP, ds + 0.15, h - 0.65, 8.8, s, b.deckY - 0.85 - (h - 0.65) * 0.5, 0);
    }
    for (const sp of piers) {
      const h = b.deckY - 5.2;
      addAlignedBox(b, pierP, 1.35, h, 8.4, sp - 2.3, h * 0.5, 0);
      addAlignedBox(b, pierP, 1.35, h, 8.4, sp + 2.3, h * 0.5, 0);
      addAlignedBox(b, pierP, 4.6, 1.1, 7.6, sp, h * 0.52, 0);
      addAlignedBox(b, capP, 9.5, 2.2, 12.0, sp, 0.2, 0);
    }
    for (const sp of [b.spanStart, b.spanEnd]) addAlignedBox(b, capP, 2.8, b.deckY - 1.0, 14.0, sp, (b.deckY - 1.0) * 0.5, 0);
    registerMesh(g, boxP, normalMats.concrete, 'bending', b.id);
    registerMesh(g, pierP, normalMats.concreteDark, 'compression', b.id);
    registerMesh(g, capP, normalMats.concreteDark, 'support', b.id);
    bridgesRoot.add(g); bridgeObjects[b.id] = { def: b, group: g };
  }

  // B7: 双塔双索面斜拉桥
  {
    const b = BRIDGE_DEFS[6], g = new THREE.Group(); buildDeckAndRamps(b, g);
    const towP = [], boxP = [], cabP = [], pierP = [];
    addAlignedBox(b, boxP, 240, 2.2, 16.0, 440, b.deckY - 1.3, 0);
    addAlignedBox(b, boxP, 240, 0.95, 2.4, 440, b.deckY - 0.9, -9.0, 0, 0.36);
    addAlignedBox(b, boxP, 240, 0.95, 2.4, 440, b.deckY - 0.9, 9.0, 0, -0.36);
    for (const sp of [380, 500]) {
      addAlignedBox(b, pierP, 9.5, 3.0, 26.0, sp, 0.5, 0);
      addAlignedBox(b, pierP, 4.5, b.deckY - 1.0, 22.0, sp, (b.deckY - 1.0) * 0.5, 0);
      addAlignedBox(b, towP, 3.8, 2.4, 21.0, sp, b.deckY - 2.6, 0);
      addAlignedBeam(b, towP, sp, -10.8, 1.0, sp, -8.5, b.deckY + 24, 2.8, 3.8);
      addAlignedBeam(b, towP, sp, 10.8, 1.0, sp, 8.5, b.deckY + 24, 2.8, 3.8);
      addAlignedBeam(b, towP, sp, -8.5, b.deckY + 24, sp, -1.6, b.deckY + 72, 2.4, 3.2);
      addAlignedBeam(b, towP, sp, 8.5, b.deckY + 24, sp, 1.6, b.deckY + 72, 2.4, 3.2);
      addAlignedBox(b, towP, 3.4, 10, 5.2, sp, b.deckY + 74, 0);
      addAlignedBox(b, towP, 2.6, 2.2, 16.5, sp, b.deckY + 24, 0);
      for (let c = 1; c <= 8; c++) {
        const ay = b.deckY + 42 + c * 3.8, doff = 10 + c * 5.8;
        for (const side of [-1, 1]) {
          const tl = side * (8.5 - (ay - (b.deckY + 24)) * 0.14);
          addAlignedBeam(b, cabP, sp, tl, ay, sp - doff, side * 9.5, b.deckY + 0.1, 0.16, 0.16, true, 6);
          addAlignedBeam(b, cabP, sp, tl, ay, sp + doff, side * 9.5, b.deckY + 0.1, 0.16, 0.16, true, 6);
        }
      }
    }
    registerMesh(g, towP, normalMats.concrete, 'compression', b.id);
    registerMesh(g, boxP, normalMats.steel, 'bending', b.id);
    registerMesh(g, cabP, normalMats.cableWhite, 'tension', b.id);
    registerMesh(g, pierP, normalMats.concreteDark, 'support', b.id);
    bridgesRoot.add(g); bridgeObjects[b.id] = { def: b, group: g };
  }

  // B8: 跨海金门式悬索大桥
  {
    const b = BRIDGE_DEFS[7], g = new THREE.Group(); buildDeckAndRamps(b, g);
    const towP = [], mcP = [], hgP = [], trP = [], anP = [];
    const t1 = 20, t2 = 220, topY = 104.0, midS = 120, sag = 23.0, aN = -72, aS = 312;
    addAlignedBox(b, trP, 360, 0.6, 17.8, midS, b.deckY - 3.6, 0);
    for (let s = b.spanStart; s <= b.spanEnd; s += 12) {
      for (const side of [-9.2, 9.2]) {
        addAlignedBox(b, trP, 0.4, 3.4, 0.4, s, b.deckY - 1.9, side);
        if (s + 12 <= b.spanEnd) addAlignedBeam(b, trP, s, side, b.deckY - 0.3, s + 12, side, b.deckY - 3.5, 0.35, 0.35);
      }
    }
    for (const sp of [t1, t2]) {
      addAlignedBox(b, anP, 11, 4.0, 28, sp, 0.5, 0);
      for (const side of [-10.4, 10.4]) addAlignedBox(b, towP, 4.2, topY, 3.8, sp, topY * 0.5, side);
      addAlignedBox(b, towP, 3.2, 3.6, 21.0, sp, b.deckY - 2.6, 0);
      addAlignedBox(b, towP, 3.0, 3.4, 21.0, sp, 58, 0);
      addAlignedBox(b, towP, 3.4, 4.0, 22.0, sp, topY - 2.0, 0);
      addAlignedBox(b, anP, 4.6, 2.2, 2.8, sp, topY + 1.0, -10.4);
      addAlignedBox(b, anP, 4.6, 2.2, 2.8, sp, topY + 1.0, 10.4);
    }
    for (const sa of [aN, aS]) {
      addAlignedBox(b, anP, 22, 16, 27, sa, 9.0, 0); addAlignedBox(b, anP, 14, 7, 25, sa, 18.5, 0);
    }
    const cableY = (s) => {
      if (s <= t1) return 17.5 + (topY + 0.5 - 17.5) * Math.pow((s - aN) / (t1 - aN), 1.35);
      if (s >= t2) return 17.5 + (topY + 0.5 - 17.5) * Math.pow((aS - s) / (aS - t2), 1.35);
      const r = (s - midS) / 100; return (topY + 0.5 - sag) + sag * (r * r);
    };
    const ds = (aS - aN) / 44;
    for (let i = 0; i < 44; i++) {
      const s0 = aN + i * ds, s1 = s0 + ds, y0 = cableY(s0), y1 = cableY(s1);
      for (const side of [-10.4, 10.4]) addAlignedBeam(b, mcP, s0, side, y0, s1, side, y1, 0.92, 0.92, true, 8);
    }
    for (let s = b.spanStart + 10; s <= b.spanEnd - 10; s += 12.5) {
      if (Math.abs(s - t1) < 5 || Math.abs(s - t2) < 5) continue;
      const yc = cableY(s);
      for (const side of [-10.4, 10.4]) {
        addAlignedBeam(b, hgP, s, side, yc, s, side, b.deckY - 0.4, 0.22, 0.22, true, 6);
        addAlignedBox(b, anP, 1.3, 1.3, 1.3, s, yc, side);
      }
    }
    registerMesh(g, towP, normalMats.towerOrange, 'compression', b.id);
    registerMesh(g, mcP, normalMats.towerOrange, 'tension', b.id);
    registerMesh(g, hgP, normalMats.cableWhite, 'tension', b.id);
    registerMesh(g, trP, normalMats.steel, 'bending', b.id);
    registerMesh(g, anP, normalMats.concreteDark, 'support', b.id);
    bridgesRoot.add(g); bridgeObjects[b.id] = { def: b, group: g };
  }

  // B9: 独塔空间景观桥
  {
    const b = BRIDGE_DEFS[8], g = new THREE.Group(); buildDeckAndRamps(b, g);
    const pyP = [], dkP = [], cbP = [], prP = [], mid = 440;
    addAlignedBox(b, dkP, 240, 1.8, 18.2, mid, b.deckY - 1.1, 0);
    addAlignedBox(b, dkP, 46, 0.5, 6.2, mid, b.deckY - 0.2, 11.2);
    addAlignedBox(b, prP, 10, 3.0, 24, mid, 0.5, -2);
    addAlignedBox(b, prP, 3.8, b.deckY - 0.8, 22, mid, (b.deckY - 0.8) * 0.5, 0);
    addAlignedBeam(b, pyP, mid, -7.5, 1.5, mid, -17.5, b.deckY + 64, 3.8, 4.4);
    addAlignedBeam(b, pyP, mid, 7.5, 1.5, mid, -12.5, b.deckY + 64, 3.0, 3.6);
    addAlignedBox(b, pyP, 4.2, 6.5, 8.2, mid, b.deckY + 64, -15.0);
    for (let i = 1; i <= 10; i++) {
      const cy = b.deckY + 26 + i * 3.6, cLat = -12.0 - (i / 10) * 3.5, off = i * 10.5;
      addAlignedBeam(b, cbP, mid, cLat, cy, mid - off, -9.4, b.deckY + 0.1, 0.16, 0.16, true, 6);
      addAlignedBeam(b, cbP, mid, cLat, cy, mid + off, -9.4, b.deckY + 0.1, 0.16, 0.16, true, 6);
      addAlignedBeam(b, cbP, mid, cLat, cy, mid - off, 9.4, b.deckY + 0.1, 0.16, 0.16, true, 6);
      addAlignedBeam(b, cbP, mid, cLat, cy, mid + off, 9.4, b.deckY + 0.1, 0.16, 0.16, true, 6);
    }
    registerMesh(g, pyP, normalMats.cableWhite, 'compression', b.id);
    registerMesh(g, dkP, normalMats.concrete, 'bending', b.id);
    registerMesh(g, cbP, normalMats.accentGold, 'tension', b.id);
    registerMesh(g, prP, normalMats.concreteDark, 'support', b.id);
    bridgesRoot.add(g); bridgeObjects[b.id] = { def: b, group: g };
  }

  // B10: 海港双叶立转开启桥
  let basculeAnim = null;
  {
    const b = BRIDGE_DEFS[9], g = new THREE.Group(); buildDeckAndRamps(b, g, { skipSpanStart: 406, skipSpanEnd: 474 });
    const fgP = [], prP = [], trP = [];
    addAlignedBox(b, fgP, 86, 1.8, 16.5, 363, b.deckY - 1.1, 0);
    addAlignedBox(b, fgP, 86, 1.8, 16.5, 517, b.deckY - 1.1, 0);
    for (const sp of [320, 406, 474, 560]) {
      const isTr = sp === 406 || sp === 474, pw = isTr ? 9.5 : 3.2;
      addAlignedBox(b, prP, pw, b.deckY - 0.6, 20.5, sp, (b.deckY - 0.6) * 0.5, 0);
      addAlignedBox(b, prP, pw + 3.0, 2.0, 23.0, sp, 0.3, 0);
      if (isTr) addAlignedBox(b, trP, 5.2, 9.5, 4.2, sp, b.deckY + 3.5, 11.6);
    }
    registerMesh(g, fgP, normalMats.concrete, 'bending', b.id);
    registerMesh(g, prP, normalMats.concreteDark, 'support', b.id);
    registerMesh(g, trP, normalMats.steel, 'support', b.id);

    const buildLeaf = (pivotZ, dirSign) => {
      const pivot = new THREE.Group(); pivot.position.set(b.coord, b.deckY - 0.1, pivotZ);
      const ld = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.32, 33.9), normalMats.asphalt);
      ld.position.set(0, -0.04, dirSign * 16.95); pivot.add(ld);
      const ls = [];
      addBoxPart(ls, 1.2, 2.2, 33.8, -8.2, -0.5, dirSign * 16.9);
      addBoxPart(ls, 1.2, 2.2, 33.8, 8.2, -0.5, dirSign * 16.9);
      addBoxPart(ls, 18.2, 0.35, 33.8, 0, -0.25, dirSign * 16.9);
      addBoxPart(ls, 14.0, 3.2, 6.5, 0, -2.0, -dirSign * 4.5);
      addCylinderPart(ls, 2.2, 2.2, 0.8, 12, -8.2, -1.6, -dirSign * 1.8, 0, 0, Math.PI * 0.5);
      addCylinderPart(ls, 2.2, 2.2, 0.8, 12, 8.2, -1.6, -dirSign * 1.8, 0, 0, Math.PI * 0.5);
      registerMesh(pivot, ls, normalMats.travelerYellow, 'tension', b.id);
      g.add(pivot);
      return pivot;
    };
    const northLeaf = buildLeaf(406, 1), southLeaf = buildLeaf(474, -1);

    const buildGate = (gz) => {
      const gp = new THREE.Group(); gp.position.set(b.coord - 8.6, b.deckY, gz);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.24, 0.24), normalMats.barrierGate);
      arm.position.set(8.3, 1.05, 0); gp.add(arm); g.add(gp); return gp;
    };
    const northGate = buildGate(398), southGate = buildGate(482);
    northGate.rotation.z = Math.PI * 0.48; southGate.rotation.z = Math.PI * 0.48;

    const navLightMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 });
    const navLight = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), navLightMat);
    navLight.position.set(b.coord + 11.6, b.deckY + 8.8, 406); g.add(navLight);

    bridgesRoot.add(g); bridgeObjects[b.id] = { def: b, group: g };
    basculeAnim = {
      targetOpen: false, progress: 0,
      update(dt) {
        const target = this.targetOpen ? 1.0 : 0.0;
        if (Math.abs(this.progress - target) > 0.001) {
          this.progress += Math.sign(target - this.progress) * Math.min(Math.abs(target - this.progress), 0.35 * dt);
        } else this.progress = target;
        WorldState.basculeOpenFraction = this.progress;
        const angle = Math.max(0, (this.progress - 0.12) / 0.88) * (65 * Math.PI / 180);
        northLeaf.rotation.x = -angle; southLeaf.rotation.x = angle;
        const gateAngle = (1 - Math.min(1, this.progress / 0.18)) * Math.PI * 0.48;
        northGate.rotation.z = gateAngle; southGate.rotation.z = gateAngle;
        navLightMat.color.setHex(this.progress > 0.82 ? 0x10b981 : 0xef4444);
        navLightMat.emissive.setHex(this.progress > 0.82 ? 0x10b981 : 0xef4444);
      },
      setTarget(open) { this.targetOpen = !!open; }
    };
  }

  scene.add(bridgesRoot);

  let stressMode = false;
  return {
    bridgeObjects, basculeAnim,
    setStressMode: (enabled) => {
      stressMode = !!enabled;
      for (const e of stressSwapEntries) e.mesh.material = stressMode ? stressMats[e.stressRole] : e.normalMat;
    },
    isStressMode: () => stressMode
  };
}

window.BridgeModels = { buildAllBridges };
