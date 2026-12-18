// ============================================================================
// 08_vehicles_fleet.js — Real Ferrari 458 GLB, Armed Helicopter & AI Rivals
// ============================================================================

const VEHICLE_SPECS = {
  gt_supercar: {
    name: '法拉利 458 Italia 超跑',
    maxSpeed: 56, accel: 36, massTons: 1.5, color: 0xdc2626,
    seatOffset: [-0.36, 0.55, 0.05], cockpitOffset: [-0.36, 1.05, 0.12],
    // 超跑只开前照灯，不需要车内灯
    hasHeadlights: true, hasInteriorLight: false,
    headlight: { x: 0.71, y: 0.61, z: 1.862, size: [0.52, 0.34] },
    beam: { length: 10, radius: 1.6 }
  },
  luxury_suv: {
    name: '城市全地形 SUV',
    maxSpeed: 38, accel: 22, massTons: 2.5, color: 0x0284c7,
    seatOffset: [-0.38, 1.05, 0.15], cockpitOffset: [-0.38, 1.52, 0.18],
    hasHeadlights: true, hasInteriorLight: true,
    headlight: { x: 0.62, y: 0.66, z: 2.57, size: [0.5, 0.32] },
    beam: { length: 9, radius: 1.7 },
    interiorWindows: {
      side: { x: 1.06, y: 1.26, z: -0.35, w: 2.0, h: 0.38 },
      front: { y: 1.31, z: 1.154, w: 1.35, h: 0.66, rotX: -0.82 },
      rear: { y: 1.35, z: -1.99, w: 1.3, h: 0.56, rotX: -2.19 }
    }
  },
  heavy_truck: {
    name: '30t 重型工程卡车',
    maxSpeed: 26, accel: 13, massTons: 30, color: 0xf59e0b,
    seatOffset: [-0.45, 1.65, 1.6], cockpitOffset: [-0.45, 2.25, 1.75],
    hasHeadlights: true, hasInteriorLight: true,
    headlight: { x: 0.86, y: 1.28, z: 3.515, size: [0.58, 0.36] },
    beam: { length: 12, radius: 2.4 },
    interiorWindows: {
      side: { x: 1.21, y: 2.05, z: 2.35, w: 1.55, h: 0.58 },
      front: { y: 2.02, z: 3.516, w: 1.95, h: 0.64, rotX: 0 }
    }
  },
  police_car: {
    name: '桥境特警拦截车',
    maxSpeed: 48, accel: 28, massTons: 1.9, color: 0x0f172a,
    seatOffset: [-0.38, 0.88, 0.1], cockpitOffset: [-0.38, 1.32, 0.15], isPolice: true,
    hasHeadlights: true, hasInteriorLight: true,
    headlight: { x: 0.62, y: 0.66, z: 2.57, size: [0.5, 0.32] },
    beam: { length: 9, radius: 1.7 },
    interiorWindows: {
      side: { x: 1.06, y: 1.26, z: -0.35, w: 2.0, h: 0.38 },
      front: { y: 1.31, z: 1.154, w: 1.35, h: 0.66, rotX: -0.82 },
      rear: { y: 1.35, z: -1.99, w: 1.3, h: 0.56, rotX: -2.19 }
    }
  },
  patrol_boat: {
    name: '海事巡检快艇',
    maxSpeed: 36, accel: 19, massTons: 3.5, color: 0xf8fafc,
    seatOffset: [-0.35, 0.95, 0.35], cockpitOffset: [-0.35, 1.55, 0.55], isWatercraft: true,
    hasHeadlights: false, hasInteriorLight: false
  },
  helicopter: {
    name: '阿帕奇海空武装直升机',
    maxSpeed: 50, accel: 28, massTons: 4.5, color: 0x1e3a8a,
    seatOffset: [0, 1.05, 0.65], cockpitOffset: [0, 1.52, 0.95], isHelicopter: true,
    hasHeadlights: false, hasInteriorLight: false
  }
};

function getVehicleLightResources() {
  if (!window.__BRIDGE_VEHICLE_LIGHTS__) {
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 128; glowCanvas.height = 128;
    const gctx = glowCanvas.getContext('2d');
    const glow = gctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, 'rgba(255,255,244,1)');
    glow.addColorStop(0.16, 'rgba(255,247,214,0.96)');
    glow.addColorStop(0.36, 'rgba(255,224,146,0.5)');
    glow.addColorStop(0.68, 'rgba(255,198,96,0.12)');
    glow.addColorStop(1, 'rgba(255,180,60,0)');
    gctx.fillStyle = glow; gctx.fillRect(0, 0, 128, 128);
    gctx.fillStyle = 'rgba(255,253,240,0.95)';
    gctx.beginPath(); gctx.ellipse(64, 64, 19, 9, 0, 0, Math.PI * 2); gctx.fill();

    const glowTex = new THREE.CanvasTexture(glowCanvas);
    glowTex.colorSpace = THREE.SRGBColorSpace;

    const windowCanvas = document.createElement('canvas');
    windowCanvas.width = 512; windowCanvas.height = 128;
    const wctx = windowCanvas.getContext('2d');
    const roundRect = (x, y, w, h, r) => {
      wctx.beginPath();
      wctx.moveTo(x + r, y);
      wctx.lineTo(x + w - r, y); wctx.quadraticCurveTo(x + w, y, x + w, y + r);
      wctx.lineTo(x + w, y + h - r); wctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      wctx.lineTo(x + r, y + h); wctx.quadraticCurveTo(x, y + h, x, y + h - r);
      wctx.lineTo(x, y + r); wctx.quadraticCurveTo(x, y, x + r, y);
      wctx.closePath();
    };
    const paintPane = (x, y, w, h) => {
      const grad = wctx.createLinearGradient(0, y, 0, y + h);
      grad.addColorStop(0, 'rgba(255,240,198,0.94)');
      grad.addColorStop(0.55, 'rgba(250,208,120,0.74)');
      grad.addColorStop(1, 'rgba(240,160,60,0.36)');
      wctx.save();
      wctx.shadowColor = 'rgba(255,206,110,0.85)';
      wctx.shadowBlur = 16;
      wctx.fillStyle = grad;
      roundRect(x, y, w, h, 12); wctx.fill();
      wctx.restore();
      // 座椅头枕剪影：让暖光更像从车厢内部透出来的
      wctx.fillStyle = 'rgba(52,29,8,0.30)';
      roundRect(x + w * 0.28, y + h * 0.48, w * 0.44, h * 0.48, 10); wctx.fill();
    };
    // 左半张图集：车身两侧双车窗；右半张：前/后挡风玻璃
    paintPane(14, 18, 106, 92);
    paintPane(136, 18, 106, 92);
    paintPane(276, 14, 220, 100);

    const windowTex = new THREE.CanvasTexture(windowCanvas);
    windowTex.colorSpace = THREE.SRGBColorSpace;

    window.__BRIDGE_VEHICLE_LIGHTS__ = {
      headlightMat: new THREE.MeshBasicMaterial({
        map: glowTex, transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false
      }),
      beamMat: new THREE.MeshBasicMaterial({
        color: 0xffe0a0, transparent: true, opacity: 0.065, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false
      }),
      windowMat: new THREE.MeshBasicMaterial({
        map: windowTex, transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false
      })
    };
  }
  return window.__BRIDGE_VEHICLE_LIGHTS__;
}

function remapPlaneUV(geom, u0, u1) {
  const uv = geom.attributes.uv;
  if (!uv) return geom;
  for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + (u1 - u0) * uv.getX(i));
  uv.needsUpdate = true;
  return geom;
}

function buildHeadlightGlowGeometry(hl) {
  const { mergeGeometries } = window.BridgeEngine;
  const parts = [];
  const w = (hl.size && hl.size[0]) || 0.5;
  const h = (hl.size && hl.size[1]) || 0.32;
  for (const sx of [-1, 1]) {
    const g = new THREE.PlaneGeometry(w, h);
    g.translate(sx * hl.x, hl.y, hl.z);
    parts.push(g);
  }
  return mergeGeometries(parts);
}

function buildHeadlightBeamGeometry(hl, beamCfg) {
  const { mergeGeometries } = window.BridgeEngine;
  const len = (beamCfg && beamCfg.length) || 9;
  const radius = (beamCfg && beamCfg.radius) || 1.7;
  const parts = [];
  for (const sx of [-1, 1]) {
    const g = new THREE.CylinderGeometry(radius, 0.12, len, 8, 1, true);
    g.rotateX(Math.PI / 2);
    g.translate(sx * hl.x, hl.y - 0.03, hl.z + len * 0.5);
    parts.push(g);
  }
  return mergeGeometries(parts);
}

function buildInteriorWindowGeometry(cfg) {
  const { mergeGeometries } = window.BridgeEngine;
  const parts = [];
  const s = cfg.side;
  for (const sx of [-1, 1]) {
    const g = new THREE.PlaneGeometry(s.w, s.h);
    remapPlaneUV(g, 0, 0.5);
    g.rotateY(sx * Math.PI * 0.5);
    g.translate(sx * s.x, s.y, s.z);
    parts.push(g);
  }
  if (cfg.front) {
    const f = cfg.front, g = new THREE.PlaneGeometry(f.w, f.h);
    remapPlaneUV(g, 0.5, 1);
    g.rotateX(f.rotX || 0);
    g.translate(0, f.y, f.z);
    parts.push(g);
  }
  if (cfg.rear) {
    const r = cfg.rear, g = new THREE.PlaneGeometry(r.w, r.h);
    remapPlaneUV(g, 0.5, 1);
    g.rotateX(r.rotX || 0);
    g.translate(0, r.y, r.z);
    parts.push(g);
  }
  return mergeGeometries(parts);
}

function createVehicleLighting(bodyGroup, spec, ferrariLampMaterials = null) {
  const res = getVehicleLightResources();
  let headlightGroup = null, interiorGroup = null;

  if (spec.hasHeadlights && spec.headlight) {
    headlightGroup = new THREE.Group();
    headlightGroup.name = 'Headlights';
    const glowMesh = new THREE.Mesh(buildHeadlightGlowGeometry(spec.headlight), res.headlightMat);
    glowMesh.renderOrder = 4;
    const beamMesh = new THREE.Mesh(buildHeadlightBeamGeometry(spec.headlight, spec.beam), res.beamMat);
    beamMesh.renderOrder = 3;
    headlightGroup.add(glowMesh, beamMesh);
    bodyGroup.add(headlightGroup);
  }

  if (spec.hasInteriorLight && spec.interiorWindows) {
    interiorGroup = new THREE.Group();
    interiorGroup.name = 'InteriorLights';
    const windowMesh = new THREE.Mesh(buildInteriorWindowGeometry(spec.interiorWindows), res.windowMat);
    windowMesh.renderOrder = 2;
    interiorGroup.add(windowMesh);
    bodyGroup.add(interiorGroup);
  }

  const setNightLights = (on) => {
    const active = !!on;
    if (headlightGroup) headlightGroup.visible = active;
    if (interiorGroup) interiorGroup.visible = active;
    if (ferrariLampMaterials) {
      for (const mat of ferrariLampMaterials) {
        if (!mat.emissive) continue;
        mat.emissive.setHex(0xfff4d6);
        mat.emissiveIntensity = active ? 3.8 : 0;
      }
    }
  };
  setNightLights(false);
  return { headlightGroup, interiorGroup, setNightLights };
}

function createVehicleMesh(type, assets, overrideColor = null) {
  const { createRoundedExtrude } = window.BridgeEngine;
  const spec = VEHICLE_SPECS[type] || VEHICLE_SPECS.luxury_suv;
  const bodyColor = overrideColor !== null ? overrideColor : spec.color;

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const wheels = [];
  let mainRotor = null, tailRotor = null, sirenRed = null, sirenBlue = null;
  let nitroFlames = [], customPaintMat = null;

  // Real GLB Ferrari 458 Italia!
  if (type === 'gt_supercar' && assets && assets.ferrari) {
    const car = assets.ferrari.scene.clone(true);
    car.rotation.y = Math.PI; // align Ferrari nose (-Z in glb) to +Z forward
    const ferrariLampMats = [];
    car.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material && o.material.name === 'Body_Color') {
          o.material = o.material.clone();
          o.material.color.setHex(bodyColor);
          customPaintMat = o.material;
        } else if (o.material && o.material.name === 'Projector_Glass') {
          // 每辆法拉利独占一份大灯材质，夜间点亮时不会影响其他车辆
          o.material = o.material.clone();
          ferrariLampMats.push(o.material);
        }
      }
      if (o.name === 'wheel_fl' || o.name === 'wheel_fr' || o.name === 'wheel_rl' || o.name === 'wheel_rr') {
        wheels.push(o);
      }
    });
    // Ensure tires sit flush at y=0
    const box = new THREE.Box3().setFromObject(car);
    car.position.y -= box.min.y;
    bodyGroup.add(car);

    // Compact seated racing driver helmet + shoulders inside Ferrari cockpit
    const driverHelmet = new THREE.Group();
    const hMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.5 });
    const vMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.8 });
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), hMat); helm.position.set(0, 0.22, 0);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.12), vMat); visor.position.set(0, 0.23, 0.09);
    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.22), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }));
    driverHelmet.add(helm, visor, shoulders);
    driverHelmet.position.set(-0.36, 0.72, -0.05);
    driverHelmet.visible = false;
    bodyGroup.add(driverHelmet);

    for (const sx of [-0.45, 0.45]) {
      const fl = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.85, 8),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88 })
      );
      fl.rotation.x = -Math.PI * 0.5;
      fl.position.set(sx, 0.36, -2.55);
      fl.visible = false;
      bodyGroup.add(fl);
      nitroFlames.push(fl);
    }
    const lighting = createVehicleLighting(bodyGroup, spec, ferrariLampMats);
    root.traverse((o) => {
      if (o.isMesh) { o.castShadow = !(o.material && o.material.transparent); o.receiveShadow = true; }
    });
    return { root, bodyGroup, wheels, mainRotor, tailRotor, sirenRed, sirenBlue, nitroFlames, driverHelmet, matPaint: customPaintMat, spec, setNightLights: lighting.setNightLights };
  }

  const matPaint = new THREE.MeshPhysicalMaterial({
    color: bodyColor, roughness: 0.2, metalness: 0.35, clearcoat: 1.0, clearcoatRoughness: 0.08, envMapIntensity: 1.4
  });
  customPaintMat = matPaint;
  const matDark = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55, metalness: 0.4 });
  const matGlass = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.1, metalness: 0.7, transparent: true, opacity: 0.48, envMapIntensity: 1.4 });
  const matTire = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.88 });
  const matRim = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.85 });

  const addWheel = (wx, wy, wz, r = 0.40, w = 0.28) => {
    const wg = new THREE.Group(); wg.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14), matTire); tire.rotation.z = Math.PI * 0.5;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, w + 0.02, 10), matRim); rim.rotation.z = Math.PI * 0.5;
    wg.add(tire, rim); root.add(wg); wheels.push(wg);
  };

  if (type === 'helicopter') {
    const cabin = new THREE.Mesh(new THREE.SphereGeometry(1.18, 16, 12), matPaint);
    cabin.scale.set(0.95, 0.88, 1.9); cabin.position.set(0, 1.45, 0.2);
    const glassNose = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), matGlass);
    glassNose.rotation.x = Math.PI * 0.48; glassNose.scale.set(0.92, 1.1, 0.82); glassNose.position.set(0, 1.52, 0.72);
    const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 4.4, 10), matPaint);
    tailBoom.rotation.x = Math.PI * 0.5; tailBoom.position.set(0, 1.65, -2.6);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 0.65), matPaint);
    tailFin.position.set(0, 2.05, -4.6);

    // Side Stub Wings + Rocket Pods & Nose 30mm Autocannon!
    const wings = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 0.75), matDark);
    wings.position.set(0, 1.25, 0.2);
    for (const sx of [-1.65, 1.65]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.35, 10), matDark);
      pod.rotation.x = Math.PI * 0.5; pod.position.set(sx, 1.06, 0.3);
      bodyGroup.add(pod);
    }
    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.1, 8), matDark);
    cannon.rotation.x = Math.PI * 0.5; cannon.position.set(0, 0.72, 1.95);
    bodyGroup.add(wings, cannon);

    for (const sx of [-0.95, 0.95]) {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.8, 8), matDark);
      skid.rotation.x = Math.PI * 0.5; skid.position.set(sx, 0.12, 0.2);
      bodyGroup.add(skid);
    }
    mainRotor = new THREE.Group(); mainRotor.position.set(0, 2.55, 0.1);
    mainRotor.add(new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.04, 0.24), matDark), new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 8.8), matDark));
    tailRotor = new THREE.Group(); tailRotor.position.set(0.22, 2.05, -4.65);
    tailRotor.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.4, 0.14), matDark));
    bodyGroup.add(cabin, glassNose, tailBoom, tailFin, mainRotor, tailRotor);
  } else if (type === 'patrol_boat') {
    const hull = new THREE.Mesh(createRoundedExtrude([[-0.9, 0], [0.9, 0], [1.2, 0.72], [-1.2, 0.72]], 6.8, 0.12), matPaint);
    hull.position.y = 0.28;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.2, 6.4), new THREE.MeshStandardMaterial({ color: 0x0284c7 })); stripe.position.y = 0.72;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.95, 2.3), matGlass); cabin.position.set(0, 1.38, 0.45);
    bodyGroup.add(hull, stripe, cabin);
  } else if (type === 'heavy_truck') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.45, 7.2), matDark); chassis.position.y = 0.65;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.75, 2.2), matPaint); cab.position.set(0, 1.75, 2.35);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.78, 0.1), matGlass); wind.position.set(0, 2.02, 3.46);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.35, 4.6), matDark); bed.position.set(0, 1.05, -1.25);
    bodyGroup.add(chassis, cab, wind, bed);
    for (const wz of [2.45, -1.1, -2.35]) { addWheel(-1.18, 0.48, wz, 0.48, 0.34); addWheel(1.18, 0.48, wz, 0.48, 0.34); }
  } else {
    const isPol = type === 'police_car';
    const profile = [[-2.35, 0.34], [2.32, 0.30], [2.40, 0.74], [1.35, 0.92], [0.75, 1.48], [-1.55, 1.48], [-2.25, 0.98], [-2.35, 0.65]];
    const cGeo = createRoundedExtrude(profile, 1.82, 0.14); cGeo.rotateY(-Math.PI * 0.5);
    bodyGroup.add(new THREE.Mesh(cGeo, matPaint));
    if (isPol) {
      const doorW = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.54, 1.85), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
      doorW.position.set(0, 0.68, -0.05);
      sirenRed = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.24), new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 }));
      sirenRed.position.set(-0.28, 1.56, -0.15);
      sirenBlue = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.24), new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 1.5 }));
      sirenBlue.position.set(0.28, 1.56, -0.15);
      bodyGroup.add(doorW, sirenRed, sirenBlue);
    }
    const gl = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.46, 2.3), matGlass); gl.position.set(0, 1.24, -0.2);
    bodyGroup.add(gl);
    for (const wz of [1.48, -1.48]) { addWheel(-0.98, 0.42, wz, 0.42, 0.28); addWheel(0.98, 0.42, wz, 0.42, 0.28); }
  }

  const lighting = createVehicleLighting(bodyGroup, spec);
  root.traverse((o) => {
    if (o.isMesh) { o.castShadow = !(o.material && o.material.transparent); o.receiveShadow = true; }
  });
  return { root, bodyGroup, wheels, mainRotor, tailRotor, sirenRed, sirenBlue, nitroFlames, matPaint: customPaintMat, spec, setNightLights: lighting.setNightLights };
}

function createVehicleManager(scene, assets, worldSurface) {
  const { WorldState } = window.BridgeTopology;
  const { RACE_GATES } = window.BridgeLore;
  const fleetRoot = new THREE.Group();
  fleetRoot.name = 'VehicleFleet';

  const drivableVehicles = [];
  const aiTraffic = [];
  const policeUnits = [];
  const rivalRacers = [];
  let nightMode = false;

  const setNightMode = (on) => {
    const active = !!on;
    if (active === nightMode) return;
    nightMode = active;
    for (const v of drivableVehicles) {
      if (v.model && v.model.setNightLights) v.model.setNightLights(active);
    }
  };

  const spawnVeh = (type, x, z, yaw, labelSuffix = '', colorOverride = null) => {
    const model = createVehicleMesh(type, assets, colorOverride);
    const y = worldSurface.sample(x, z, 65).height;
    model.root.position.set(x, y, z);
    model.root.rotation.y = yaw;
    fleetRoot.add(model.root);
    const v = {
      id: `veh_${drivableVehicles.length}`, type, name: model.spec.name + labelSuffix,
      model, spec: model.spec, pos: model.root.position, yaw,
      speed: 0, velY: 0, steerAngle: 0, pitch: 0, roll: 0,
      nitroLevel: 1.0, hasTurboUpgrade: false, driver: null
    };
    drivableVehicles.push(v);
    return v;
  };

  // Hero Spawn Fleet
  spawnVeh('gt_supercar', -14, -10, Math.PI, '', 0xdc2626);
  spawnVeh('luxury_suv', 14, -10, Math.PI, '', 0x0284c7);
  spawnVeh('heavy_truck', 24, -16, Math.PI);
  spawnVeh('helicopter', -34, -18, 0, ' (中心广场停机坪)');
  spawnVeh('helicopter', 78, -275, Math.PI, ' (云端豪宅停机坪)');
  // Chapter 1 Gold Ferrari at South Harbor Dock!
  spawnVeh('gt_supercar', -328, 595, 0, ' (南港夺车目标)', 0xf59e0b);
  spawnVeh('patrol_boat', 48, -342, Math.PI * 0.5, ' (北港码头)');
  spawnVeh('patrol_boat', 65, 535, Math.PI * 0.5, ' (南港码头)');

  // 14 Autonomous AI Traffic Vehicles (kept light for classroom FPS!)
  const loops = [
    [[-186, -734], [774, -734], [774, 734], [-774, 734], [-774, -734], [-186, -734]],
    [[-186, -246], [-186, -734], [174, -734], [174, -246]],
    [[-186, 246], [-186, 734], [174, 734], [174, 246]]
  ];
  const aiTypes = ['luxury_suv', 'heavy_truck', 'gt_supercar'];
  const aiCols = [0xf8fafc, 0x38bdf8, 0x94a3b8, 0x34d399, 0xfbbf24];
  for (let i = 0; i < 14; i++) {
    const loop = loops[i % loops.length], seg = (i * 2) % loop.length, pA = loop[seg], pB = loop[(seg + 1) % loop.length];
    const t = ((i * 0.37) % 0.8) + 0.1;
    const x = pA[0] + (pB[0] - pA[0]) * t, z = pA[1] + (pB[1] - pA[1]) * t;
    const v = spawnVeh(aiTypes[i % aiTypes.length], x, z, Math.atan2(pB[0] - pA[0], pB[1] - pA[1]), '', aiCols[i % aiCols.length]);
    v.driver = 'ai'; v.loop = loop; v.wpIdx = (seg + 1) % loop.length; v.targetSpeed = 14 + (i % 3) * 3; v.speed = v.targetSpeed;
    aiTraffic.push(v);
  }

  // 3 Police Pursuit Cruisers
  [[-180, -160], [180, 160], [0, 260]].forEach(([px, pz], idx) => {
    const pv = spawnVeh('police_car', px, pz, 0, ` #${idx + 1}`);
    pv.driver = 'police';
    policeUnits.push(pv);
  });

  // 3 AI Rival Ferraris for Street Race
  [0x38bdf8, 0x10b981, 0xfbbf24].forEach((col, idx) => {
    const rv = spawnVeh('gt_supercar', -184 + idx * 4, -220, Math.PI, ` 对手#${idx + 1}`, col);
    rv.driver = 'rival'; rv.model.root.visible = false; rv.gateIdx = 0; rv.topSpd = 38 + idx * 3;
    rivalRacers.push(rv);
  });

  scene.add(fleetRoot);

  const summonVehicleNear = (px, pz, type = 'gt_supercar') => {
    const v = drivableVehicles.find((x) => x.type === type && x.driver !== 'police' && x.driver !== 'rival') || drivableVehicles[0];
    const tx = px + 6, tz = pz + 6, s = worldSurface.sample(tx, tz, 65);
    const ux = s.isWater && !v.spec.isHelicopter ? px : tx, uz = s.isWater && !v.spec.isHelicopter ? pz : tz;
    v.pos.set(ux, worldSurface.sample(ux, uz, 65).height, uz);
    v.speed = 0; v.velY = 0;
    return v;
  };

  const updatePlayerVehicle = (v, input, dt, time) => {
    const throttle = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);

    if (v.spec.isHelicopter) {
      if (input.jump) v.velY += 18 * dt; else if (input.sprint) v.velY -= 18 * dt; else v.velY *= Math.max(0, 1 - 3.5 * dt);
      v.velY = Math.max(-16, Math.min(20, v.velY));
      v.speed += throttle * v.spec.accel * dt; v.speed *= Math.max(0, 1 - 1.2 * dt);
      v.speed = Math.max(-22, Math.min(v.spec.maxSpeed, v.speed));
      v.yaw += steerInput * 1.8 * dt;
      const nx = Math.max(-1050, Math.min(1050, v.pos.x + Math.sin(v.yaw) * v.speed * dt));
      const nz = Math.max(-1050, Math.min(1050, v.pos.z + Math.cos(v.yaw) * v.speed * dt));
      const gh = worldSurface.sample(nx, nz, v.pos.y + 1.0).height;
      let ny = v.pos.y + v.velY * dt;
      if (ny < gh) { ny = gh; v.velY = 0; v.speed *= 0.85; }
      v.pos.set(nx, Math.min(240, ny), nz);
      v.pitch += ((v.speed / v.spec.maxSpeed) * 0.26 - v.pitch) * Math.min(1, 6 * dt);
      v.roll += (-steerInput * 0.26 - v.roll) * Math.min(1, 6 * dt);
      v.model.root.rotation.set(v.pitch, v.yaw, v.roll, 'YXZ');
      if (v.model.mainRotor) v.model.mainRotor.rotation.y += 26 * dt;
      if (v.model.tailRotor) v.model.tailRotor.rotation.x += 34 * dt;
      return;
    }

    const nitroActive = input.sprint && throttle > 0 && !v.spec.isWatercraft && v.nitroLevel > 0.05;
    if (nitroActive) v.nitroLevel = Math.max(0, v.nitroLevel - 0.24 * dt);
    else v.nitroLevel = Math.min(1, v.nitroLevel + 0.14 * dt);
    const boost = nitroActive ? (v.hasTurboUpgrade ? 1.55 : 1.35) : 1.0;
    for (const fl of v.model.nitroFlames) fl.visible = nitroActive;

    if (input.brake && !v.spec.isWatercraft) v.speed *= Math.max(0, 1 - 6.8 * dt);
    else if (throttle !== 0) v.speed += throttle * (throttle > 0 ? v.spec.accel : v.spec.accel * 0.65) * boost * dt;
    else v.speed *= Math.max(0, 1 - 1.5 * dt);
    v.speed = Math.max(-v.spec.maxSpeed * 0.42, Math.min(v.spec.maxSpeed * boost, v.speed));

    v.steerAngle += (steerInput * 0.65 - v.steerAngle) * Math.min(1, 10 * dt);
    if (Math.abs(v.speed) > 0.15) v.yaw += v.steerAngle * (v.speed >= 0 ? 1 : -1) * Math.min(1, Math.abs(v.speed) / 8) * 2.15 * dt;

    let nx = v.pos.x + Math.sin(v.yaw) * v.speed * dt, nz = v.pos.z + Math.cos(v.yaw) * v.speed * dt;
    const sNext = worldSurface.sample(nx, nz, v.pos.y + 1.0);

    if (v.spec.isWatercraft) {
      if (sNext.surfaceType === 'land' || sNext.surfaceType === 'road' || sNext.surfaceType === 'bridge_ramp') {
        v.speed = -v.speed * 0.3; nx = v.pos.x; nz = v.pos.z;
      }
      v.pos.set(Math.max(-1080, Math.min(1080, nx)), Math.sin(time * 2.4 + nx * 0.04) * 0.14, Math.max(-1080, Math.min(1080, nz)));
      v.model.root.rotation.set(-v.speed * 0.0035, v.yaw, -v.steerAngle * 0.15, 'YXZ');
      return;
    }

    const wasAir = v.pos.y > sNext.height + 0.45;
    if (!wasAir && (sNext.isWater || sNext.blockedByBascule)) {
      if (Math.abs(v.speed) > 20 && sNext.blockedByBascule) v.velY = Math.max(v.velY, 9.5);
      else { v.speed = -v.speed * 0.25; nx = v.pos.x; nz = v.pos.z; }
    } else if (!wasAir && sNext.bridge && sNext.lateral > sNext.lateralLimit - 0.8) {
      const b = sNext.bridge, maxLat = sNext.lateralLimit - 0.85;
      if (b.axis === 'z') nx = b.coord + Math.sign(nx - b.coord) * maxLat;
      else nz = b.coord + Math.sign(nz - b.coord) * maxLat;
      v.speed *= 0.94;
    }

    nx = Math.max(-930, Math.min(930, nx)); nz = Math.max(-910, Math.min(910, nz));
    const surf = worldSurface.sample(nx, nz, v.pos.y + 1.0), prevY = v.pos.y;
    v.velY -= 20.0 * dt;
    let ny = v.pos.y + v.velY * dt;
    if (ny <= surf.height) {
      ny = surf.height;
      v.velY = Math.max(0, Math.min(16, ((surf.height - prevY) / Math.max(0.008, dt)) * 0.85));
    }
    const fwdH = worldSurface.sample(nx + Math.sin(v.yaw) * 2.0, nz + Math.cos(v.yaw) * 2.0, ny + 1.0);
    const backH = worldSurface.sample(nx - Math.sin(v.yaw) * 2.0, nz - Math.cos(v.yaw) * 2.0, ny + 1.0);
    const targetPitch = (ny <= surf.height + 0.3 && !fwdH.isWater && !backH.isWater) ? -Math.atan2(fwdH.height - backH.height, 4.0) : -v.velY * 0.025;
    v.pos.set(nx, ny, nz);
    v.pitch += (targetPitch - v.pitch) * Math.min(1, 10 * dt);
    v.roll += (-v.steerAngle * Math.min(1, Math.abs(v.speed) / 24) * 0.08 - v.roll) * Math.min(1, 8 * dt);
    v.model.root.rotation.set(v.pitch, v.yaw, v.roll, 'YXZ');
    for (const w of v.model.wheels) w.rotation.x += (v.speed * dt) / 0.38;
  };

  const updateAIAndPolice = (dt, time, playerPos, wantedStars, raceActive) => {
    for (const v of aiTraffic) {
      if (v.driver !== 'ai') continue;
      const t = v.loop[v.wpIdx], dx = t[0] - v.pos.x, dz = t[1] - v.pos.z;
      if (Math.hypot(dx, dz) < 4.5) v.wpIdx = (v.wpIdx + 1) % v.loop.length;
      let dYaw = Math.atan2(dx, dz) - v.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2; while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      v.yaw += Math.max(-2.5 * dt, Math.min(2.5 * dt, dYaw));
      const stop = WorldState.basculeOpenFraction > 0.02 && Math.abs(v.pos.x - 180) < 14 && ((v.pos.z > 372 && v.pos.z < 398) || (v.pos.z > 482 && v.pos.z < 508));
      v.speed += ((stop ? 0 : v.targetSpeed) - v.speed) * Math.min(1, 3.5 * dt);
      const nx = v.pos.x + Math.sin(v.yaw) * v.speed * dt, nz = v.pos.z + Math.cos(v.yaw) * v.speed * dt;
      const surf = worldSurface.sample(nx, nz);
      if (!surf.isWater && !surf.blockedByBascule) v.pos.set(nx, surf.height, nz);
      v.model.root.visible = Math.hypot(v.pos.x - playerPos.x, v.pos.z - playerPos.z) < 340;
      v.model.root.rotation.set(0, v.yaw, 0);
      if (v.model.root.visible) for (const w of v.model.wheels) w.rotation.x += (v.speed * dt) / 0.38;
    }

    const flash = Math.floor(time * 8) % 2 === 0;
    for (const p of policeUnits) {
      if (p.driver !== 'police') continue;
      if (p.model.sirenRed && p.model.sirenBlue) {
        p.model.sirenRed.material.emissiveIntensity = wantedStars > 0 && flash ? 2.5 : 0.2;
        p.model.sirenBlue.material.emissiveIntensity = wantedStars > 0 && !flash ? 2.5 : 0.2;
      }
      if (wantedStars <= 0) { p.speed = 0; continue; }
      const dx = playerPos.x - p.pos.x, dz = playerPos.z - p.pos.z, dist = Math.hypot(dx, dz);
      let dYaw = Math.atan2(dx, dz) - p.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2; while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      p.yaw += Math.max(-2.8 * dt, Math.min(2.8 * dt, dYaw));
      p.speed += ((dist > 14 ? 24 + wantedStars * 3.5 : 0) - p.speed) * Math.min(1, 4.0 * dt);
      const nx = p.pos.x + Math.sin(p.yaw) * p.speed * dt, nz = p.pos.z + Math.cos(p.yaw) * p.speed * dt;
      const surf = worldSurface.sample(nx, nz);
      if (!surf.isWater && !surf.blockedByBascule) p.pos.set(nx, surf.height, nz);
      p.model.root.rotation.set(0, p.yaw, 0);
      for (const w of p.model.wheels) w.rotation.x += (p.speed * dt) / 0.38;
    }

    for (const rv of rivalRacers) {
      rv.model.root.visible = !!raceActive;
      if (!raceActive) continue;
      const g = RACE_GATES[rv.gateIdx];
      const dx = g.x - rv.pos.x, dz = g.z - rv.pos.z;
      if (Math.hypot(dx, dz) < 12) rv.gateIdx = (rv.gateIdx + 1) % RACE_GATES.length;
      let dYaw = Math.atan2(dx, dz) - rv.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2; while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      rv.yaw += Math.max(-3.0 * dt, Math.min(3.0 * dt, dYaw));
      rv.speed += (rv.topSpd - rv.speed) * Math.min(1, 2.5 * dt);
      const nx = rv.pos.x + Math.sin(rv.yaw) * rv.speed * dt, nz = rv.pos.z + Math.cos(rv.yaw) * rv.speed * dt;
      const surf = worldSurface.sample(nx, nz);
      if (!surf.isWater) rv.pos.set(nx, surf.height, nz);
      rv.model.root.rotation.set(0, rv.yaw, 0);
    }
  };

  return {
    drivableVehicles, policeUnits, rivalRacers,
    updatePlayerVehicle, updateAIAndPolice, summonVehicleNear,
    setNightMode, isNightMode: () => nightMode,
    resetRivals() {
      rivalRacers.forEach((rv, idx) => {
        rv.gateIdx = 0; rv.speed = 0;
        rv.pos.set(-184 + idx * 4, worldSurface.sample(-184, -220).height, -220);
        rv.yaw = Math.PI;
      });
    },
    recolorVehicle(v, colorHex) {
      if (v && v.model && v.model.matPaint) v.model.matPaint.color.setHex(colorHex);
    },
    getNearestVehicle(pos, maxDist = 6.8) {
      let best = null, bestD = maxDist;
      for (const v of drivableVehicles) {
        if (v.driver === 'rival') continue;
        const d = Math.hypot(v.pos.x - pos.x, v.pos.y - pos.y, v.pos.z - pos.z);
        if (d < bestD) { bestD = d; best = v; }
      }
      return best;
    }
  };
}

window.BridgeVehicles = { VEHICLE_SPECS, createVehicleMesh, createVehicleManager };
