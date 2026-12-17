// ============================================================================
// 04_interiors.js — 6 Walk-In 3D Buildings (Merged by Material -> ~10 Draw Calls!)
// ============================================================================

function buildWalkInInteriors(scene, materials) {
  const { LAND_Y, CLIFF_Y } = window.BridgeTopology;
  const { mergeGeometries, addBoxPart } = window.BridgeEngine;

  const root = new THREE.Group();
  root.name = 'WalkInInteriors';

  const interactZones = [];
  const propertySigns = {};
  const indoorTargets = [];

  // Material buckets to merge static parts across all 6 buildings into ~10 draw calls!
  const buckets = {
    marble: [],
    woodFloor: [],
    concreteDark: [],
    facade: [],
    rock: [],
    glassFast: [],
    wallBright: [],
    wallGarage: [],
    sofaTeal: [],
    woodDark: [],
    roofDark: [],
    neonCyan: [],
    neonAmber: [],
    neonRed: []
  };

  const addWallBox = (bucket, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => {
    addBoxPart(buckets[bucket], w, h, d, x, y, z, rx, ry, rz);
  };

  const buildWallsWithDoor = (bucket, xMin, xMax, zMin, zMax, yBase, wallH, doors = []) => {
    const t = 0.45, midY = yBase + wallH * 0.5;
    const splitX = (zPos, dList) => {
      const sorted = dList.slice().sort((a, b) => a.min - b.min);
      let cur = xMin;
      for (const d of sorted) {
        if (d.min > cur + 0.1) addWallBox(bucket, d.min - cur, wallH, t, (cur + d.min) * 0.5, midY, zPos);
        addWallBox(bucket, d.max - d.min, Math.max(0.4, wallH - 3.4), t, (d.min + d.max) * 0.5, yBase + 3.4 + Math.max(0.2, (wallH - 3.4) * 0.5), zPos);
        cur = Math.max(cur, d.max);
      }
      if (xMax > cur + 0.1) addWallBox(bucket, xMax - cur, wallH, t, (cur + xMax) * 0.5, midY, zPos);
    };
    const splitZ = (xPos, dList) => {
      const sorted = dList.slice().sort((a, b) => a.min - b.min);
      let cur = zMin;
      for (const d of sorted) {
        if (d.min > cur + 0.1) addWallBox(bucket, t, wallH, d.min - cur, xPos, midY, (cur + d.min) * 0.5);
        addWallBox(bucket, t, Math.max(0.4, wallH - 3.4), d.max - d.min, xPos, yBase + 3.4 + Math.max(0.2, (wallH - 3.4) * 0.5), (d.min + d.max) * 0.5);
        cur = Math.max(cur, d.max);
      }
      if (zMax > cur + 0.1) addWallBox(bucket, t, wallH, zMax - cur, xPos, midY, (cur + zMax) * 0.5);
    };
    splitX(zMin, doors.filter((d) => d.side === 'N'));
    splitX(zMax, doors.filter((d) => d.side === 'S'));
    splitZ(xMin, doors.filter((d) => d.side === 'W'));
    splitZ(xMax, doors.filter((d) => d.side === 'E'));
  };

  const makePropertySign = (propId, title, priceText, x, y, z, rotY) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 160;
    const ctx = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const updateLabel = (owned) => {
      ctx.fillStyle = owned ? '#064e3b' : '#0f172a'; ctx.fillRect(0, 0, 512, 160);
      ctx.strokeStyle = owned ? '#34d399' : '#fbbf24'; ctx.lineWidth = 8; ctx.strokeRect(6, 6, 500, 148);
      ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 34px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(title, 256, 62);
      ctx.fillStyle = owned ? '#34d399' : '#fbbf24'; ctx.font = 'bold 26px "Microsoft YaHei", sans-serif';
      ctx.fillText(owned ? '✓ 已购入 · 私人产业 (可进屋)' : `待售房产 ${priceText} · 门前按 [E] 购买`, 256, 118);
      tex.needsUpdate = true;
    };
    updateLabel(false);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.2), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    mesh.position.set(x, y, z); mesh.rotation.y = rotY;
    root.add(mesh);
    propertySigns[propId] = { mesh, updateLabel };
  };

  // 1. 海景壹号双层私人别墅 (-90..-66, 263..287)
  addWallBox('marble', 25, 0.2, 25, -78, LAND_Y + 0.08, 275);
  buildWallsWithDoor('wallBright', -90, -66, 263, 287, LAND_Y, 8.8, [{ side: 'E', min: 271.5, max: 278.5 }]);
  // Panoramic ocean window & warm architectural trim on North wall
  addWallBox('glassFast', 14.5, 4.2, 0.25, -77, LAND_Y + 2.4, 263.35);
  addWallBox('woodDark', 15.2, 0.28, 0.38, -77, LAND_Y + 4.45, 263.35);
  // Multi-step wooden staircase treads up to 2nd floor
  for (let st = 0; st < 12; st++) {
    addWallBox('woodDark', 1.15, 0.22, 3.2, -87.5 + st * 0.92, LAND_Y + 0.22 + st * 0.34, 266.2);
  }
  // Marble kitchen island + stools + framed wall art + ceiling cove LED
  addWallBox('woodDark', 5.2, 1.05, 1.4, -73, LAND_Y + 0.55, 268.2);
  addWallBox('marble', 5.4, 0.14, 1.6, -73, LAND_Y + 1.12, 268.2);
  for (const sx of [-74.6, -73.0, -71.4]) addWallBox('sofaTeal', 0.55, 0.72, 0.55, sx, LAND_Y + 0.38, 269.6);
  addWallBox('neonAmber', 4.4, 0.14, 0.22, -76, LAND_Y + 4.05, 269.5);
  addWallBox('neonCyan', 10.0, 0.12, 0.18, -78, LAND_Y + 8.5, 275);
  addWallBox('woodFloor', 24, 0.3, 15, -78, LAND_Y + 4.25, 279.5);
  addWallBox('marble', 5.2, 0.3, 15, -63.4, LAND_Y + 4.25, 279.5);
  addWallBox('glassFast', 0.16, 1.0, 15, -60.9, LAND_Y + 4.9, 279.5);
  addWallBox('roofDark', 26, 0.45, 26, -78, LAND_Y + 8.9, 275);
  addWallBox('sofaTeal', 5.2, 0.85, 1.8, -81, LAND_Y + 0.5, 282);
  addWallBox('sofaTeal', 1.8, 0.85, 4.2, -84.5, LAND_Y + 0.5, 280);
  addWallBox('glassFast', 2.8, 0.45, 1.6, -81, LAND_Y + 0.3, 278.5);
  addWallBox('roofDark', 4.2, 2.2, 0.25, -81, LAND_Y + 2.1, 274.5);
  addWallBox('neonCyan', 3.9, 1.9, 0.08, -81, LAND_Y + 2.1, 274.65);
  addWallBox('neonCyan', 11, 0.18, 16, -57, LAND_Y + 0.12, 275); // Pool glow
  addWallBox('wallBright', 3.4, 0.65, 4.2, -83, LAND_Y + 4.7, 282);
  addWallBox('sofaTeal', 3.4, 0.2, 2.8, -83, LAND_Y + 5.05, 282.6);
  addWallBox('woodDark', 1.2, 2.6, 3.6, -88.5, LAND_Y + 5.7, 279);
  makePropertySign('villa', '海景壹号双层别墅 (可进屋上二楼)', '$25,000', -65.2, LAND_Y + 5.6, 275, Math.PI * 0.5);
  interactZones.push({ id: 'villa_buy', type: 'property', propId: 'villa', x: -64, y: LAND_Y, z: 275, radius: 5.0, label: '海景壹号双层私人别墅 ($25,000)' });
  interactZones.push({ id: 'villa_wardrobe', type: 'wardrobe', x: -87.5, y: LAND_Y + 4.4, z: 279, radius: 3.8, label: '私人衣帽间 (更换角色穿搭)' });

  // 2. 滨江云端顶层豪宅与停机坪 (68..88, -285..-265 + Sky Penthouse 48m)
  addWallBox('marble', 20, 0.2, 20, 78, LAND_Y + 0.08, -275);
  buildWallsWithDoor('glassFast', 68, 88, -285, -265, LAND_Y, 6.0, [{ side: 'W', min: -278.5, max: -271.5 }]);
  addWallBox('woodDark', 4.5, 1.1, 1.8, 82, LAND_Y + 0.6, -275);
  addWallBox('facade', 8, 42, 8, 82, LAND_Y + 21, -275);
  addWallBox('neonCyan', 3.2, 0.16, 3.2, 78, LAND_Y + 0.16, -275);
  addWallBox('marble', 24, 0.5, 24, 78, 47.75, -275);
  addWallBox('glassFast', 24, 5.5, 0.25, 78, 50.75, -286.8);
  addWallBox('glassFast', 24, 5.5, 0.25, 78, 50.75, -263.2);
  addWallBox('glassFast', 0.25, 5.5, 24, 66.2, 50.75, -275);
  addWallBox('glassFast', 0.25, 5.5, 24, 89.8, 50.75, -275);
  addWallBox('sofaTeal', 6.0, 0.85, 2.2, 74, 48.4, -272);
  addWallBox('neonAmber', 3.2, 0.16, 3.2, 78, 48.08, -275);
  addWallBox('concreteDark', 25, 0.6, 25, 78, 53.7, -275);
  const roofRing = new THREE.Mesh(new THREE.RingGeometry(5.5, 6.4, 24), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }));
  roofRing.rotation.x = -Math.PI / 2; roofRing.position.set(78, 54.05, -275); root.add(roofRing);
  makePropertySign('penthouse', '云端天际顶层豪宅 (含停机坪)', '$55,000', 67.2, LAND_Y + 4.8, -275, -Math.PI * 0.5);
  interactZones.push({ id: 'pent_buy', type: 'property', propId: 'penthouse', x: 66, y: LAND_Y, z: -275, radius: 5.0, label: '云端顶层豪宅 ($55,000)' });
  interactZones.push({ id: 'pent_elev_up', type: 'elevator', targetPos: [74, 48.1, -275], x: 78, y: LAND_Y, z: -275, radius: 2.8, label: '搭乘高速电梯登 48m 云端豪宅' });
  interactZones.push({ id: 'pent_elev_down', type: 'elevator', targetPos: [74, LAND_Y, -275], x: 78, y: 48.0, z: -275, radius: 2.8, label: '搭乘电梯返回一层大厅' });
  interactZones.push({ id: 'pent_elev_roof', type: 'elevator', targetPos: [70, 54.1, -275], x: 84, y: 48.0, z: -275, radius: 3.2, label: '直达 54m 屋顶私人停机坪' });

  // 3. 云谷悬崖观桥木屋庄园 (-752..-732, -114..-94, y=20m)
  addWallBox('woodFloor', 20, 0.25, 20, -742, CLIFF_Y + 0.08, -104);
  buildWallsWithDoor('woodDark', -752, -732, -114, -94, CLIFF_Y, 4.8, [{ side: 'W', min: -107.5, max: -100.5 }]);
  addWallBox('roofDark', 21.6, 0.5, 21.6, -742, CLIFF_Y + 5.0, -104);
  addWallBox('rock', 2.2, 3.2, 3.2, -734, CLIFF_Y + 1.6, -104);
  addWallBox('neonAmber', 0.8, 0.8, 1.4, -735, CLIFF_Y + 0.6, -104);
  addWallBox('sofaTeal', 3.6, 0.8, 1.6, -741, CLIFF_Y + 0.5, -104);
  makePropertySign('chalet', '云谷悬崖观桥木屋庄园', '$32,000', -752.8, CLIFF_Y + 4.2, -104, -Math.PI * 0.5);
  interactZones.push({ id: 'chalet_buy', type: 'property', propId: 'chalet', x: -754, y: CLIFF_Y, z: -104, radius: 5.0, label: '云谷悬崖观桥庄园 ($32,000)' });

  // 4. 极速改装车行与私人车库 (-72..-44, -67..-43)
  addWallBox('concreteDark', 28, 0.2, 24, -58, LAND_Y + 0.08, -55);
  buildWallsWithDoor('wallGarage', -72, -44, -67, -43, LAND_Y, 5.8, [{ side: 'S', min: -63.0, max: -53.0 }]);
  addWallBox('roofDark', 29, 0.4, 25, -58, LAND_Y + 6.0, -55);
  addWallBox('neonRed', 0.45, 3.8, 0.45, -62, LAND_Y + 1.9, -57);
  addWallBox('neonRed', 0.45, 3.8, 0.45, -54, LAND_Y + 1.9, -57);
  addWallBox('neonRed', 2.8, 1.2, 1.0, -69, LAND_Y + 0.6, -63);
  addWallBox('neonCyan', 8.0, 0.16, 0.25, -58, LAND_Y + 5.5, -55);
  makePropertySign('garage', '极速改装车行 & 消星喷漆房', '$18,000', -58, LAND_Y + 4.8, -42.2, 0);
  interactZones.push({ id: 'garage_buy', type: 'property', propId: 'garage', x: -51, y: LAND_Y, z: -41, radius: 4.5, label: '极速改装车行 ($18,000)' });
  interactZones.push({ id: 'garage_mod', type: 'carMod', x: -58, y: LAND_Y, z: -55, radius: 6.5, label: '车辆改装台 (改色 · 氮气升级 · 消星)' });

  // 5. 武装国度战术枪店与室内靶场 (44..72, -67..-43)
  addWallBox('concreteDark', 28, 0.2, 24, 58, LAND_Y + 0.08, -55);
  buildWallsWithDoor('wallGarage', 44, 72, -67, -43, LAND_Y, 5.0, [{ side: 'S', min: 54.5, max: 61.5 }]);
  addWallBox('roofDark', 29, 0.4, 25, 58, LAND_Y + 5.2, -55);
  addWallBox('woodDark', 6.0, 1.1, 1.2, 50, LAND_Y + 0.55, -52);
  addWallBox('neonAmber', 0.2, 2.4, 8.0, 45.2, LAND_Y + 2.1, -55);
  for (const tx of [54, 60, 66]) {
    const targetMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, 0.14, 18),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.9 })
    );
    targetMesh.rotation.x = Math.PI * 0.5; targetMesh.position.set(tx, LAND_Y + 1.85, -64.5);
    targetMesh.userData = { isRangeTarget: true, baseX: tx };
    const ringW = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.56, 18), new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide }));
    ringW.rotation.x = -Math.PI * 0.5; ringW.position.y = 0.09;
    targetMesh.add(ringW);
    root.add(targetMesh);
    indoorTargets.push(targetMesh);
  }
  makePropertySign('armory', '武装国度战术枪店 & 室内靶场', '免费入内购枪 / 靶场赢赏金', 58, LAND_Y + 4.4, -42.2, 0);
  interactZones.push({ id: 'armory_shop', type: 'armoryShop', x: 50, y: LAND_Y, z: -50, radius: 4.5, label: '武器军火库 (太刀 / 霰弹 / 狙击 / RPG)' });

  // 6. 桥境全景博物馆与海景咖啡厅 (-18..18, -66..-38)
  addWallBox('marble', 36, 0.22, 28, 0, LAND_Y + 0.1, -52);
  buildWallsWithDoor('glassFast', -18, 18, -66, -38, LAND_Y, 6.2, [{ side: 'S', min: -5.5, max: 5.5 }]);
  addWallBox('roofDark', 38, 0.45, 30, 0, LAND_Y + 6.4, -52);
  addWallBox('woodDark', 8.0, 1.1, 1.6, -10, LAND_Y + 0.6, -54);
  for (const px of [-6, 0, 6]) {
    addWallBox('wallBright', 2.2, 1.1, 2.2, px, LAND_Y + 0.6, -58);
    addWallBox('neonCyan', 2.0, 0.5, 0.4, px, LAND_Y + 1.45, -58);
  }
  makePropertySign('museum', '桥境全景博物馆 & 咖啡厅', '十大桥梁实景导览中心 (免费入内)', 0, LAND_Y + 5.2, -37.2, 0);
  interactZones.push({ id: 'museum_tour', type: 'bridgeEncyclopedia', x: 0, y: LAND_Y, z: -56, radius: 5.5, label: '打开十大桥梁实景环绕讲解终端 [B]' });

  // Merge all static interior parts by material bucket!
  const matMap = {
    marble: materials.marble,
    woodFloor: materials.woodFloor,
    concreteDark: materials.concreteDark,
    facade: materials.facade,
    rock: materials.rock,
    glassFast: materials.glassFast,
    wallBright: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65, emissive: 0x1e293b, emissiveIntensity: 0.16 }),
    wallGarage: new THREE.MeshStandardMaterial({ color: 0x3b495e, roughness: 0.62, emissive: 0x0f172a, emissiveIntensity: 0.2 }),
    sofaTeal: new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.72 }),
    woodDark: new THREE.MeshStandardMaterial({ color: 0x7c4d2b, roughness: 0.65 }),
    roofDark: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.3 }),
    neonCyan: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    neonAmber: new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
    neonRed: new THREE.MeshBasicMaterial({ color: 0xf43f5e })
  };

  for (const key in buckets) {
    if (buckets[key].length === 0) continue;
    const mesh = new THREE.Mesh(mergeGeometries(buckets[key]), matMap[key]);
    mesh.receiveShadow = true;
    mesh.castShadow = key !== 'glassFast' && key !== 'marble';
    root.add(mesh);
  }

  scene.add(root);

  return {
    interactZones,
    indoorTargets,
    updatePropertySign(propId, owned) { if (propertySigns[propId]) propertySigns[propId].updateLabel(owned); },
    update(time) {
      for (let i = 0; i < indoorTargets.length; i++) {
        indoorTargets[i].position.x = indoorTargets[i].userData.baseX + Math.sin(time * 2.2 + i * 1.4) * 1.1;
      }
    }
  };
}

window.BridgeInteriors = { buildWalkInInteriors };
