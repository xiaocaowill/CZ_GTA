// ============================================================================
// 11_main.js — Adaptive Classroom 60-FPS Loop, Missions, Combat & Test API
// ============================================================================

(async function bootBridgeGTAOffline() {
  const SAVE_KEY = 'bridge_gta_offline_v5';
  const { loadOfflineAssets, AudioSynth, BridgeSpeech, MathUtilsEx, createSkyEnvMap, createProceduralTextures, createSharedMaterials } = window.BridgeEngine;
  const { BRIDGE_DEFS, WorldSurface, WorldState, LAND_Y } = window.BridgeTopology;
  const { BRIDGE_LORE, STORY_MISSIONS, PROPERTIES_DATA, WEAPONS_DATA, OUTFITS_DATA, RACE_GATES } = window.BridgeLore;

  const defaultSave = () => ({
    cash: 35000,
    ownedProperties: {},
    ownedWeapons: { katana: true, pistol: true },
    activeWeaponId: 'katana',
    outfitId: 'specops',
    completedMissions: {},
    bestRaceTime: null
  });

  let saveData = defaultSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) saveData = Object.assign(defaultSave(), JSON.parse(raw));
  } catch (_) {}
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(saveData)); } catch (_) {} };

  const audio = new AudioSynth();
  let gameStarted = false, wantedStars = 0, timeMode = 'day';
  let qualityIdx = 1; // 0: 教室极速, 1: 高清平衡 (Default!), 2: 旗舰画质
  const qualityNames = ['教室极速', '高清平衡', '旗舰画质'];

  let playerHP = 100, playerArmor = 100, killCount = 0, comboCount = 0, comboDecay = 0;
  let tourState = { active: false, bridgeId: 'B1', shotIdx: 0, camPos: null, lookTarget: null };
  let activeMission = null; // { mission, stageIdx, timer, progressKills }
  let rampage = { active: false, timeLeft: 0, kills: 0 };

  const callbacks = {
    onStart: () => {},
    onResetSave: () => { saveData = defaultSave(); persist(); ui.enableStartButtons(null); ui.showToast('存档已重置'); },
    onCycleQuality: () => {},
    onToggleStress: () => {},
    onCycleTime: () => {},
    onClearWanted: () => { wantedStars = 0; ui.showToast('已清除通缉警星'); },
    onToggleMute: () => {
      const m = audio.toggleMute(); BridgeSpeech.enabled = !m; if (m) BridgeSpeech.stop();
      ui.showToast(m ? '已静音' : '音效已开启');
    },
    onCycleCamera: () => {},
    onTeleportPos: () => {},
    onTeleportBridge: () => {},
    onSummonVehicle: () => {},
    onEnterVehicleType: () => {},
    onStartBridgeTour: () => {},
    onSelectTourShot: () => {},
    onNextTourShot: () => {},
    onSpeakCurrentTour: () => {},
    onExitTour: () => {},
    onToggleBascule: () => {},
    onToggleRace: () => {},
    onStartMission: () => {},
    onAbortMission: () => { activeMission = null; waypointBeacon.visible = false; ui.showToast('已放弃当前剧情行动'); },
    onStartRampage: () => {},
    onBuyProperty: () => false,
    onBuyOrEquipWeapon: () => {},
    onEquipWeapon: () => {},
    onGaragePaint: () => {},
    onGarageNitro: () => {},
    onChangeOutfit: () => {},
    onModalChange: () => {},
    getProgress: () => saveData,
    getPlayerPos: () => ({ x: 0, z: 26 })
  };

  const ui = window.BridgeUI.createInterfaceManager(callbacks);

  // 1. Load Offline GLB Models & Normal Texture
  let assets;
  try {
    assets = await loadOfflineAssets((msg, pct) => ui.setLoadProgress(msg, pct));
  } catch (err) {
    ui.setLoadProgress('离线资源解析失败: ' + err.message, 100);
    console.error(err);
    return;
  }

  // 2. Renderer & Scene Setup (Optimized for Classroom PCs)
  const canvas = document.getElementById('game-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const qualityShadowSizes = [1024, 2048, 4096];
  const applyQuality = (idx) => {
    qualityIdx = idx;
    const dpr = window.devicePixelRatio || 1;
    if (idx === 0) {
      renderer.setPixelRatio(1.0);
    } else if (idx === 1) {
      renderer.setPixelRatio(Math.min(1.25, dpr));
    } else {
      renderer.setPixelRatio(Math.min(2.0, dpr));
    }
    // 所有画质档都保留实时阴影，仅调整阴影贴图分辨率
    const shadowSize = qualityShadowSizes[idx];
    if (sunLight.shadow.mapSize.x !== shadowSize) {
      sunLight.shadow.mapSize.set(shadowSize, shadowSize);
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
    }
  };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x60a5fa);
  scene.fog = new THREE.FogExp2(0x93c5fd, 0.00038);

  const envMaps = {
    day: createSkyEnvMap(renderer, 'day'),
    sunset: createSkyEnvMap(renderer, 'sunset'),
    night: createSkyEnvMap(renderer, 'night')
  };
  scene.environment = envMaps.day;

  const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.15, 2400);
  scene.add(camera);

  const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 0.88);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.65);
  sunLight.position.set(140, 200, -120);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 10; sunLight.shadow.camera.far = 420;
  sunLight.shadow.camera.left = -85; sunLight.shadow.camera.right = 85;
  sunLight.shadow.camera.top = 85; sunLight.shadow.camera.bottom = -85;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.2;
  scene.add(sunLight); scene.add(sunLight.target);
  applyQuality(1);

  // 3. Build World, Merged Interiors, 10 Bridges, GLB NPCs & Ferrari Fleet
  const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
  const sharedMats = createSharedMaterials(textures);
  const env = window.BridgeEnvironment.buildEnvironment(scene, textures, sharedMats.normal, assets.waterNormals);
  const bridgeSys = window.BridgeModels.buildAllBridges(scene, textures, sharedMats);
  const interiors = window.BridgeInteriors.buildWalkInInteriors(scene, sharedMats.normal);

  const addCash = (amt, reason) => {
    saveData.cash += amt; persist(); audio.playCash();
    if (reason) ui.showToast(reason);
  };

  let npcSys;
  const onPlayerHit = (dmg) => {
    if (playerArmor > 0) { const abs = Math.min(playerArmor, dmg); playerArmor -= abs; dmg -= abs; }
    playerHP -= dmg;
    if (playerHP <= 0) {
      playerHP = 100; playerArmor = 100; wantedStars = 0;
      teleportToPos(0, 26, 0);
      ui.showToast('伤势过重已送回中心医院复苏！通缉已清除', 'rgba(239, 68, 68, 0.92)');
    }
  };

  let weaponsSys;
  const onKillEvent = (npc) => {
    killCount++;
    comboCount++; comboDecay = 4.5;
    audio.playKillCombo(comboCount);
    const bonus = comboCount >= 2 ? comboCount * 100 : 0;
    if (bonus > 0) addCash(bonus);
    ui.showCombo(comboCount, npc.name);
    if (rampage.active) rampage.kills++;
    if (activeMission) {
      const st = activeMission.mission.stages[activeMission.stageIdx];
      if (st && st.type === 'eliminate') {
        activeMission.progressKills++;
        if (activeMission.progressKills >= st.count) advanceMissionStage();
      }
    }
  };

  npcSys = window.BridgeCharacters.createNPCSystem(
    scene, assets, BRIDGE_DEFS, BRIDGE_LORE, WorldSurface,
    onPlayerHit,
    (pos, val, heal) => weaponsSys && weaponsSys.spawnPickup(pos, val, heal),
    onKillEvent
  );
  const vehMgr = window.BridgeVehicles.createVehicleManager(scene, assets, WorldSurface);
  weaponsSys = window.BridgeWeapons.createWeaponsSystem(
    scene, audio, WorldSurface, npcSys, interiors.indoorTargets,
    addCash, (d) => { wantedStars = Math.min(5, wantedStars + d); },
    (h) => { playerHP = Math.min(100, playerHP + h); playerArmor = Math.min(100, playerArmor + 15); ui.showToast('生命与护甲已恢复'); },
    () => {
      if (activeMission) {
        const st = activeMission.mission.stages[activeMission.stageIdx];
        if (st && st.type === 'heli_strike') {
          activeMission.progressKills++;
          if (activeMission.progressKills >= st.count) advanceMissionStage();
        }
      }
    }
  );

  for (const pid of Object.keys(saveData.ownedProperties)) {
    if (saveData.ownedProperties[pid]) interiors.updatePropertySign(pid, true);
  }

  // 4. Real Soldier.glb Player + 1P Rig + 7 Weapons
  const playerRig = window.BridgeCharacters.createPlayerGLBRig(assets);
  const initOut = OUTFITS_DATA.find((o) => o.id === saveData.outfitId) || OUTFITS_DATA[0];
  playerRig.applyOutfit(initOut);
  playerRig.root.position.set(0, LAND_Y, 26);
  scene.add(playerRig.root);

  const fpRig = window.BridgeCharacters.createFirstPersonRig();
  fpRig.setSleeveColor(initOut.tint);
  camera.add(fpRig.group);

  const weaponMeshes3P = {}, weaponMeshes1P = {};
  for (const w of WEAPONS_DATA) {
    const m3 = window.BridgeWeapons.buildWeaponModel(w.id);
    playerRig.weaponAnchor.add(m3); weaponMeshes3P[w.id] = m3;
    const m1 = window.BridgeWeapons.buildWeaponModel(w.id);
    fpRig.weaponMount.add(m1); weaponMeshes1P[w.id] = m1;
  }
  const syncWeaponModels = () => {
    for (const w of WEAPONS_DATA) {
      const act = w.id === saveData.activeWeaponId;
      weaponMeshes3P[w.id].visible = act; weaponMeshes1P[w.id].visible = act;
    }
  };
  syncWeaponModels();

  // Waypoint Sky Pillar & Race Ring
  const waypointBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 1.6, 120, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.36, side: THREE.DoubleSide })
  );
  waypointBeacon.visible = false;
  scene.add(waypointBeacon);

  const raceRingMesh = new THREE.Mesh(
    new THREE.TorusGeometry(6.5, 0.48, 10, 24),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee })
  );
  raceRingMesh.visible = false;
  scene.add(raceRingMesh);

  const playerState = {
    pos: playerRig.root.position, velY: 0, yaw: 0, pitch: -0.04,
    onGround: true, parachuteOpen: false, cameraMode: '3P',
    aiming: false, firing: false, vehicle: null,
    raceActive: false, raceGateIdx: 0, raceTimer: 0
  };

  function advanceMissionStage() {
    if (!activeMission) return;
    activeMission.stageIdx++;
    activeMission.progressKills = 0;
    activeMission.timer = 0;
    if (activeMission.stageIdx >= activeMission.mission.stages.length) {
      const rew = activeMission.mission.reward;
      saveData.completedMissions[activeMission.mission.id] = true;
      addCash(rew, `任务【${activeMission.mission.chapter}】大成功！赏金 +$${rew.toLocaleString()}`);
      activeMission = null;
      waypointBeacon.visible = false;
      return;
    }
    const nextSt = activeMission.mission.stages[activeMission.stageIdx];
    ui.showToast(`下一目标：${nextSt.label}`);
  }

  const keys = {};
  let isDragging = false, lastMouseX = 0, lastMouseY = 0;

  const setTimeMode = (mode) => {
    timeMode = mode; env.setTimeMode(mode); scene.environment = envMaps[mode];
    if (mode === 'day') { scene.fog.color.setHex(0x93c5fd); sunLight.intensity = 1.65; hemiLight.intensity = 0.88; }
    else if (mode === 'sunset') { scene.fog.color.setHex(0xfb923c); sunLight.intensity = 1.35; hemiLight.intensity = 0.62; }
    else { scene.fog.color.setHex(0x0f172a); sunLight.intensity = 0.62; hemiLight.intensity = 0.36; }
  };

  function teleportToPos(x, z, yaw = 0, explicitY = null) {
    if (tourState.active) callbacks.onExitTour();
    if (playerState.vehicle) { playerState.vehicle.driver = null; playerState.vehicle = null; }
    const h = explicitY !== null ? explicitY : WorldSurface.sample(x, z, null).height;
    playerState.pos.set(x, h, z); playerState.velY = 0; playerState.parachuteOpen = false;
    playerState.yaw = yaw; playerState.pitch = -0.05;
  }

  const teleportToBridge = (bridgeId) => {
    const b = BRIDGE_DEFS.find((x) => x.id === bridgeId); if (!b) return;
    const [px, , pz] = b.pavilionPos, tx = b.axis === 'z' ? b.coord : px, tz = b.axis === 'z' ? pz : b.coord;
    const midX = b.axis === 'z' ? b.coord : (b.spanStart + b.spanEnd) * 0.5, midZ = b.axis === 'z' ? (b.spanStart + b.spanEnd) * 0.5 : b.coord;
    teleportToPos(tx, tz, Math.atan2(-(midX - tx), -(midZ - tz)));
    ui.showToast(`已传送至 ${b.id} · ${b.name}`);
  };

  const enterVehicle = (v) => {
    if (!v) return;
    if (tourState.active) callbacks.onExitTour();
    if (playerState.vehicle) {
      playerState.vehicle.driver = null;
      if (playerState.vehicle.model.driverHelmet) playerState.vehicle.model.driverHelmet.visible = false;
    }
    v.driver = 'player'; playerState.vehicle = v; playerState.parachuteOpen = false;
    if (v.model.driverHelmet) v.model.driverHelmet.visible = true;
    audio.playHorn(v.type === 'heavy_truck'); ui.showToast(`已登上 ${v.name}`);
  };

  const exitVehicle = () => {
    const v = playerState.vehicle; if (!v) return;
    v.driver = null;
    if (v.model.driverHelmet) v.model.driverHelmet.visible = false;
    playerState.vehicle = null;
    const ex = v.pos.x + Math.cos(v.yaw) * 2.8, ez = v.pos.z - Math.sin(v.yaw) * 2.8;
    const s = WorldSurface.sample(ex, ez, v.pos.y + 1.5);
    playerState.pos.set(s.isWater ? v.pos.x : ex, v.pos.y > s.height + 2 ? v.pos.y : s.height, s.isWater ? v.pos.z : ez);
    playerState.velY = 0; audio.updateEngine(false, 0);
  };

  const applyTourShot = () => {
    const b = BRIDGE_DEFS.find((x) => x.id === tourState.bridgeId), lore = BRIDGE_LORE.find((l) => l.id === tourState.bridgeId);
    if (!b || !lore) return;
    const shot = lore.shots[tourState.shotIdx];
    const toW = (s, lat, yOff) => (b.axis === 'z' ? new THREE.Vector3(b.coord + lat, b.deckY + yOff, s) : new THREE.Vector3(s, b.deckY + yOff, b.coord + lat));
    tourState.targetCam = toW(shot.s, shot.lat, shot.yOff);
    tourState.targetLook = toW(shot.lookS, shot.lookLat, shot.lookYOff);
    bridgeSys.setStressMode(!!shot.stress);
    ui.showTourOverlay(b, lore, tourState.shotIdx);
    BridgeSpeech.speak(`${b.name}，${shot.title}。${shot.text}`);
  };

  // Wire Callbacks
  callbacks.onStart = () => {
    gameStarted = true; ui.hideLaunchShowHud();
    ui.showToast('欢迎！按 [1] 拔出龙牙太刀 · [Q] 居合突进斩 · [J] 接取剧情任务');
  };
  callbacks.onCycleQuality = () => { applyQuality((qualityIdx + 1) % 3); ui.showToast(`画质模式：${qualityNames[qualityIdx]}`); };
  callbacks.onToggleStress = () => { const n = !bridgeSys.isStressMode(); bridgeSys.setStressMode(n); };
  callbacks.onCycleTime = () => { const o = ['day', 'sunset', 'night']; setTimeMode(o[(o.indexOf(timeMode) + 1) % 3]); };
  callbacks.onCycleCamera = () => { playerState.cameraMode = playerState.cameraMode === '3P' ? '1P' : '3P'; };
  callbacks.onTeleportPos = teleportToPos;
  callbacks.onTeleportBridge = teleportToBridge;
  callbacks.onSummonVehicle = (t) => enterVehicle(vehMgr.summonVehicleNear(playerState.pos.x, playerState.pos.z, t));
  callbacks.onEnterVehicleType = (t) => { const v = vehMgr.drivableVehicles.find((x) => x.type === t); if (v) enterVehicle(v); };
  callbacks.onStartBridgeTour = (bId) => {
    tourState = { active: true, bridgeId: bId, shotIdx: 0, camPos: camera.position.clone(), lookTarget: playerState.pos.clone() };
    applyTourShot();
  };
  callbacks.onSelectTourShot = (i) => { tourState.shotIdx = i; applyTourShot(); };
  callbacks.onNextTourShot = () => {
    const l = BRIDGE_LORE.find((x) => x.id === tourState.bridgeId); if (!l) return;
    tourState.shotIdx = (tourState.shotIdx + 1) % l.shots.length; applyTourShot();
  };
  callbacks.onSpeakCurrentTour = () => {
    const l = BRIDGE_LORE.find((x) => x.id === tourState.bridgeId); if (!l) return;
    BridgeSpeech.speak(l.shots[tourState.shotIdx].text);
  };
  callbacks.onExitTour = () => { tourState.active = false; BridgeSpeech.stop(); bridgeSys.setStressMode(false); ui.showTourOverlay(null, null, 0); };
  callbacks.onToggleBascule = () => {
    const next = !(WorldState.basculeOpenFraction > 0.3); bridgeSys.basculeAnim.setTarget(next); audio.playBasculeBell();
  };
  callbacks.onToggleRace = (start) => {
    playerState.raceActive = !!start;
    if (start) {
      playerState.raceGateIdx = 0; playerState.raceTimer = 0; vehMgr.resetRivals();
      const car = vehMgr.drivableVehicles.find((x) => x.type === 'gt_supercar');
      if (car) { car.pos.set(-180, WorldSurface.sample(-180, -230).height, -230); car.yaw = Math.PI; car.speed = 0; enterVehicle(car); }
      ui.showToast('十桥法拉利争霸赛发车！');
    } else raceRingMesh.visible = false;
  };
  callbacks.onStartMission = (mId) => {
    const m = STORY_MISSIONS.find((x) => x.id === mId); if (!m) return;
    activeMission = { mission: m, stageIdx: 0, timer: 0, progressKills: 0 };
    const st = m.stages[0];
    if (m.id === 'M1') teleportToPos(-362, 580, 0.7);
    else if (m.id === 'M2') { bridgeSys.basculeAnim.setTarget(true); teleportToPos(180, 340, 0); enterVehicle(vehMgr.summonVehicleNear(180, 340, 'gt_supercar')); }
    else if (m.id === 'M3') { weaponsSys.strikeTargets.forEach((s) => { s.visible = true; }); callbacks.onEnterVehicleType('helicopter'); }
    else if (m.id === 'M4') { if (!saveData.ownedWeapons.sniper) saveData.ownedWeapons.sniper = true; saveData.activeWeaponId = 'sniper'; syncWeaponModels(); callbacks.onEnterVehicleType('helicopter'); }
    else if (m.id === 'M5') { wantedStars = 5; teleportToPos(0, 12, 0); }
    ui.showToast(`行动开始【${m.chapter}】：${st.label}`);
  };
  callbacks.onStartRampage = () => {
    rampage = { active: true, timeLeft: 60, kills: 0 };
    saveData.activeWeaponId = 'katana'; syncWeaponModels();
    ui.showToast('60 秒街头无双开启！挥舞太刀按 [左键] 与 [Q] 斩杀！');
  };
  callbacks.onBuyProperty = (pid) => {
    const p = PROPERTIES_DATA.find((x) => x.id === pid); if (!p || saveData.ownedProperties[pid]) return false;
    if (saveData.cash < p.price) { audio.playError(); ui.showToast('现金不足！', 'rgba(239,68,68,0.92)'); return false; }
    saveData.cash -= p.price; saveData.ownedProperties[pid] = true; persist();
    interiors.updatePropertySign(pid, true); addCash(0, `成功购入【${p.name}】！`);
    return true;
  };
  callbacks.onBuyOrEquipWeapon = (wid) => {
    const w = WEAPONS_DATA.find((x) => x.id === wid); if (!w) return;
    if (saveData.ownedWeapons[wid]) { saveData.activeWeaponId = wid; syncWeaponModels(); persist(); return; }
    if (saveData.cash < w.price) { audio.playError(); ui.showToast('现金不足', 'rgba(239,68,68,0.92)'); return; }
    saveData.cash -= w.price; saveData.ownedWeapons[wid] = true; saveData.activeWeaponId = wid; syncWeaponModels(); persist();
    audio.playCash(); ui.showToast(`已购买 ${w.name}`);
  };
  callbacks.onEquipWeapon = (wid) => {
    if (!saveData.ownedWeapons[wid]) { ui.showToast('尚未购买，请前往枪店解锁！', 'rgba(245,158,11,0.92)'); return; }
    saveData.activeWeaponId = wid; syncWeaponModels(); persist();
  };
  callbacks.onGaragePaint = (col) => {
    if (saveData.cash < 500) return; saveData.cash -= 500; persist();
    vehMgr.recolorVehicle(playerState.vehicle || vehMgr.drivableVehicles[0], col); wantedStars = 0;
    audio.playCash(); ui.showToast('法拉利烤漆改色完成，通缉消除！');
  };
  callbacks.onGarageNitro = () => {
    if (saveData.cash < 2500) return; saveData.cash -= 2500; persist();
    const tv = playerState.vehicle || vehMgr.drivableVehicles[0]; tv.hasTurboUpgrade = true; tv.nitroLevel = 1.0;
    audio.playCash(); ui.showToast('氮气双涡轮升级完成！');
  };
  callbacks.onChangeOutfit = (oid) => {
    const o = OUTFITS_DATA.find((x) => x.id === oid); if (!o) return;
    saveData.outfitId = oid; persist(); playerRig.applyOutfit(o); fpRig.setSleeveColor(o.tint); ui.showToast(`已换装：${o.name}`);
  };
  callbacks.onModalChange = (open) => { if (open && document.pointerLockElement) document.exitPointerLock(); if (open) { playerState.firing = false; playerState.aiming = false; } };
  callbacks.getPlayerPos = () => (playerState.vehicle ? playerState.vehicle.pos : playerState.pos);

  ui.enableStartButtons(saveData.cash !== 35000 ? `存档现金 $${saveData.cash.toLocaleString()}` : null);
  ui.setLoadProgress('全离线 3D 资源加载完毕！点击立即畅玩', 100);

  // Input Listeners
  window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => {
    if (!gameStarted || ui.isModalOpen() || tourState.active) return;
    if (e.button === 0) {
      isDragging = true; lastMouseX = e.clientX; lastMouseY = e.clientY; playerState.firing = true;
      if (canvas.requestPointerLock && document.pointerLockElement !== canvas) { try { canvas.requestPointerLock(); } catch (_) {} }
    } else if (e.button === 2) playerState.aiming = true;
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) { isDragging = false; playerState.firing = false; } if (e.button === 2) playerState.aiming = false; });
  window.addEventListener('mousemove', (e) => {
    if (!gameStarted || ui.isModalOpen() || tourState.active) return;
    let dx = 0, dy = 0;
    if (document.pointerLockElement === canvas) { dx = e.movementX; dy = e.movementY; }
    else if (isDragging) { dx = e.clientX - lastMouseX; dy = e.clientY - lastMouseY; lastMouseX = e.clientX; lastMouseY = e.clientY; }
    if (dx !== 0 || dy !== 0) { playerState.yaw -= dx * 0.0024; playerState.pitch = MathUtilsEx.clamp(playerState.pitch - dy * 0.0022, -1.25, 1.15); }
  });

  let nearestInteractAction = null, elapsedTime = 0;
  window.addEventListener('keydown', (e) => {
    const k = e.code; keys[k] = true;
    if (!gameStarted) return;
    if (k === 'Escape') { if (tourState.active) callbacks.onExitTour(); else if (ui.isModalOpen()) ui.closeAllModals(); return; }
    if (ui.isModalOpen()) return;
    if (tourState.active) { if (k === 'KeyX') callbacks.onToggleStress(); else if (k === 'Space' || k === 'ArrowRight') callbacks.onNextTourShot(); return; }

    const wMap = { Digit1: 'katana', Digit2: 'pistol', Digit3: 'shotgun', Digit4: 'smg', Digit5: 'rifle', Digit6: 'sniper', Digit7: 'rpg' };
    if (wMap[k]) callbacks.onEquipWeapon(wMap[k]);
    else if (k === 'KeyQ' && !playerState.vehicle) {
      if (weaponsSys.performKatanaSlash(playerState.pos, playerState.yaw, true, elapsedTime)) {
        const nx = playerState.pos.x - Math.sin(playerState.yaw) * 8.5, nz = playerState.pos.z - Math.cos(playerState.yaw) * 8.5;
        const res = WorldSurface.resolveWallCollision(playerState.pos.x, playerState.pos.z, nx, nz, playerState.pos.y, 0.45);
        const s = WorldSurface.sample(res.x, res.z, playerState.pos.y);
        if (!s.isWater) playerState.pos.set(res.x, s.height, res.z);
      }
    }
    else if (k === 'KeyV') callbacks.onCycleCamera();
    else if (k === 'KeyX') callbacks.onToggleStress();
    else if (k === 'KeyJ') ui.openMissionsModal();
    else if (k === 'KeyM') ui.openMapModal();
    else if (k === 'KeyB') ui.openCodexModal();
    else if (k === 'KeyG') ui.openModesModal();
    else if (k === 'KeyN') callbacks.onCycleTime();
    else if (k === 'KeyP') callbacks.onClearWanted();
    else if (k === 'KeyU') callbacks.onToggleMute();
    else if (k === 'KeyH') audio.playHorn(playerState.vehicle && playerState.vehicle.type === 'heavy_truck');
    else if (k === 'KeyF') {
      if (playerState.vehicle) exitVehicle();
      else { const nv = vehMgr.getNearestVehicle(playerState.pos, 6.8); if (nv) enterVehicle(nv); }
    } else if (k === 'KeyE' && nearestInteractAction) nearestInteractAction();
    else if (k === 'Space' && !playerState.vehicle && !playerState.onGround && playerState.pos.y > WorldSurface.sample(playerState.pos.x, playerState.pos.z, playerState.pos.y).height + 6.0) {
      playerState.parachuteOpen = !playerState.parachuteOpen;
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  // Main 60 FPS Loop
  let lastTime = performance.now(), fpsCounter = 0, fpsTimer = 0, displayFps = 60, lowFpsTicks = 0;
  const aimDirTmp = new THREE.Vector3();

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now; elapsedTime += dt;

    fpsCounter++; fpsTimer += dt;
    if (fpsTimer >= 0.5) {
      displayFps = Math.round(fpsCounter / fpsTimer); fpsCounter = 0; fpsTimer = 0;
      if (gameStarted && qualityIdx > 0 && displayFps < 28) {
        lowFpsTicks++;
        if (lowFpsTicks >= 6) { applyQuality(0); ui.showToast('检测到帧率偏低，已自动切换【教室极速】模式提升流畅度'); }
      } else lowFpsTicks = 0;
    }

    if (comboDecay > 0) { comboDecay -= dt; if (comboDecay <= 0) comboCount = 0; }
    if (bridgeSys.basculeAnim) bridgeSys.basculeAnim.update(dt);
    env.update(dt, elapsedTime, WorldState.basculeOpenFraction, (open) => { if (bridgeSys.basculeAnim && !activeMission) bridgeSys.basculeAnim.setTarget(open); });
    interiors.update(elapsedTime);

    const refPos = callbacks.getPlayerPos();
    vehMgr.updateAIAndPolice(dt, elapsedTime, refPos, wantedStars, playerState.raceActive);
    if (wantedStars > 0 && gameStarted) audio.playSirenTick();
    npcSys.update(dt, elapsedTime, refPos, wantedStars);
    weaponsSys.update(dt, elapsedTime, refPos, playerState.vehicle);

    if (!gameStarted) {
      const oa = Math.sin(elapsedTime * 0.25) * 0.22;
      camera.position.set(Math.sin(oa) * 18, 12, 36); camera.lookAt(0, 8, -22);
      renderer.render(scene, camera); return;
    }

    if (tourState.active) {
      fpRig.group.visible = false; playerRig.root.visible = true;
      tourState.camPos.lerp(tourState.targetCam, Math.min(1, 3.2 * dt));
      tourState.lookTarget.lerp(tourState.targetLook, Math.min(1, 4.0 * dt));
      camera.fov = 64; camera.updateProjectionMatrix();
      camera.position.copy(tourState.camPos); camera.lookAt(tourState.lookTarget);
      renderer.render(scene, camera); return;
    }

    const curWep = WEAPONS_DATA.find((w) => w.id === saveData.activeWeaponId);
    const isSniperScoped = !playerState.vehicle && playerState.aiming && curWep && curWep.type === 'sniper';
    const targetFov = isSniperScoped ? 16 : (playerState.aiming ? 48 : 64);
    if (Math.abs(camera.fov - targetFov) > 0.2) { camera.fov += (targetFov - camera.fov) * Math.min(1, 14 * dt); camera.updateProjectionMatrix(); }

    if (!ui.isModalOpen()) {
      if (keys['ArrowLeft']) playerState.yaw += 1.9 * dt; if (keys['ArrowRight']) playerState.yaw -= 1.9 * dt;
      if (keys['ArrowUp']) playerState.pitch = Math.min(1.1, playerState.pitch + 1.2 * dt);
      if (keys['ArrowDown']) playerState.pitch = Math.max(-1.1, playerState.pitch - 1.2 * dt);
    }

    const inputState = ui.isModalOpen()
      ? { forward: false, backward: false, left: false, right: false, sprint: false, jump: false, brake: true }
      : { forward: !!keys['KeyW'], backward: !!keys['KeyS'], left: !!keys['KeyA'], right: !!keys['KeyD'], sprint: !!(keys['ShiftLeft'] || keys['ShiftRight']), jump: !!keys['Space'], brake: !!keys['Space'] };

    // Weapons Fire (On Foot OR Armed Helicopter!)
    if (!ui.isModalOpen()) {
      if (playerState.vehicle && playerState.vehicle.spec.isHelicopter && (playerState.firing || playerState.aiming)) {
        camera.getWorldDirection(aimDirTmp);
        weaponsSys.fireHeliWeapon(playerState.aiming, playerState.vehicle.pos.clone().add(new THREE.Vector3(0, 0.7, 0)), aimDirTmp, elapsedTime);
      } else if (playerState.firing && !playerState.vehicle) {
        camera.getWorldDirection(aimDirTmp);
        weaponsSys.fire(saveData.activeWeaponId, camera.position.clone().addScaledVector(aimDirTmp, 0.8), aimDirTmp, elapsedTime, playerState.pos, playerState.yaw);
      }
    }

    let speedKmh = 0;
    if (playerState.vehicle) {
      const v = playerState.vehicle;
      vehMgr.updatePlayerVehicle(v, inputState, dt, elapsedTime);
      speedKmh = Math.abs(v.speed) * 3.6;
      audio.updateEngine(true, speedKmh, v.spec.isHelicopter);
      const [sx, sy, sz] = v.spec.seatOffset;
      playerRig.root.position.set(v.pos.x + Math.sin(v.yaw) * sz + Math.cos(v.yaw) * sx, v.pos.y + sy, v.pos.z + Math.cos(v.yaw) * sz - Math.sin(v.yaw) * sx);
      playerRig.root.rotation.set(0, v.yaw, 0);
      playerRig.animate(0, false, true, dt, false);
      fpRig.group.visible = false;

      if (playerState.cameraMode === '1P') {
        playerRig.root.visible = false;
        if (v.model.driverHelmet) v.model.driverHelmet.visible = false;
        const [cx, cy, cz] = v.spec.cockpitOffset;
        const camX = v.pos.x + Math.sin(v.yaw) * cz + Math.cos(v.yaw) * cx, camZ = v.pos.z + Math.cos(v.yaw) * cz - Math.sin(v.yaw) * cx;
        camera.position.set(camX, v.pos.y + cy, camZ);
        camera.lookAt(camX + Math.sin(v.yaw) * 16, v.pos.y + cy - 0.35 + Math.sin(playerState.pitch) * 6, camZ + Math.cos(v.yaw) * 16);
      } else {
        // Hide standing Soldier inside closed/low cabins so limbs never clip through roofs; Ferrari uses fitted driverHelmet!
        playerRig.root.visible = false;
        if (v.model.driverHelmet) v.model.driverHelmet.visible = true;
        const dist = v.spec.isHelicopter ? 14.5 : (v.spec.isWatercraft ? 11.5 : 8.5);
        camera.position.set(v.pos.x - Math.sin(v.yaw) * dist, v.pos.y + (v.spec.isHelicopter ? 4.8 : 3.3), v.pos.z - Math.cos(v.yaw) * dist);
        camera.lookAt(v.pos.x, v.pos.y + 1.4, v.pos.z);
      }
    } else {
      audio.updateEngine(false, 0);
      const moveSpeed = playerState.parachuteOpen ? 14.5 : (inputState.sprint ? 10.6 : 5.8);
      const fx = -Math.sin(playerState.yaw), fz = -Math.cos(playerState.yaw), rx = Math.cos(playerState.yaw), rz = -Math.sin(playerState.yaw);
      let mx = 0, mz = 0;
      if (inputState.forward) { mx += fx; mz += fz; } if (inputState.backward) { mx -= fx; mz -= fz; }
      if (inputState.right) { mx += rx; mz += rz; } if (inputState.left) { mx -= rx; mz -= rz; }
      const mLen = Math.hypot(mx, mz);
      let actualSpd = 0;
      if (mLen > 0.01) {
        const rawX = MathUtilsEx.clamp(playerState.pos.x + (mx / mLen) * moveSpeed * dt, -935, 935);
        const rawZ = MathUtilsEx.clamp(playerState.pos.z + (mz / mLen) * moveSpeed * dt, -915, 915);
        const res = WorldSurface.resolveWallCollision(playerState.pos.x, playerState.pos.z, rawX, rawZ, playerState.pos.y, 0.45);
        const ns = WorldSurface.sample(res.x, res.z, playerState.pos.y);
        if (!ns.isWater && !ns.blockedByBascule) {
          playerState.pos.x = res.x; playerState.pos.z = res.z; actualSpd = moveSpeed;
          if (playerState.onGround) audio.playFootstep(inputState.sprint);
        }
      }
      speedKmh = actualSpd * 3.6;

      if (playerState.aiming || playerState.firing) playerRig.root.rotation.y = playerState.yaw + Math.PI;
      else if (mLen > 0.01) {
        let diff = Math.atan2(mx, mz) - playerRig.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
        playerRig.root.rotation.y += diff * Math.min(1, 14 * dt);
      }

      const surf = WorldSurface.sample(playerState.pos.x, playerState.pos.z, playerState.pos.y);
      if (inputState.jump && playerState.onGround) { playerState.velY = 7.4; playerState.onGround = false; }
      playerState.velY = playerState.parachuteOpen ? Math.max(-4.2, playerState.velY - 6.0 * dt) : playerState.velY - 20.0 * dt;
      playerState.pos.y += playerState.velY * dt;
      if (playerState.pos.y <= surf.height) { playerState.pos.y = surf.height; playerState.velY = 0; playerState.onGround = true; playerState.parachuteOpen = false; }
      else playerState.onGround = false;

      playerRig.animate(actualSpd, !playerState.onGround, false, dt, playerState.parachuteOpen);

      if (playerState.cameraMode === '1P' || isSniperScoped) {
        playerRig.root.visible = false; fpRig.group.visible = !isSniperScoped;
        camera.position.set(playerState.pos.x, playerState.pos.y + 1.66, playerState.pos.z);
        camera.rotation.set(playerState.pitch, playerState.yaw, 0, 'YXZ');
      } else {
        playerRig.root.visible = true; fpRig.group.visible = false;
        const camDist = playerState.aiming ? 2.6 : 4.5, sideShift = playerState.aiming ? 0.55 : 0;
        const cx = playerState.pos.x + Math.sin(playerState.yaw) * camDist * Math.cos(playerState.pitch * 0.4) + Math.cos(playerState.yaw) * sideShift;
        const cz = playerState.pos.z + Math.cos(playerState.yaw) * camDist * Math.cos(playerState.pitch * 0.4) - Math.sin(playerState.yaw) * sideShift;
        const cy = Math.max(WorldSurface.sample(cx, cz, playerState.pos.y).height + 0.6, playerState.pos.y + 1.95 - Math.sin(playerState.pitch) * 3.0);
        camera.position.set(cx, cy, cz);
        camera.lookAt(playerState.pos.x - Math.sin(playerState.yaw) * 6, playerState.pos.y + 1.4 + Math.sin(playerState.pitch) * 4, playerState.pos.z - Math.cos(playerState.yaw) * 6);
      }
    }

    sunLight.position.set(refPos.x + 110, refPos.y + 160, refPos.z - 100);
    sunLight.target.position.copy(refPos);

    // Story Mission & Rampage Progression
    let missionHud = null;
    if (rampage.active) {
      rampage.timeLeft -= dt;
      missionHud = { title: '街头无双狂暴挑战', obj: `剩余时间 ${Math.max(0, rampage.timeLeft).toFixed(1)}s`, sub: `当前斩杀：${rampage.kills} 名目标` };
      if (rampage.timeLeft <= 0) {
        const reward = rampage.kills * 500;
        rampage.active = false;
        addCash(reward, `街头无双结束！斩杀 ${rampage.kills} 人，赢得赏金 +$${reward.toLocaleString()}`);
      }
    } else if (activeMission) {
      const st = activeMission.mission.stages[activeMission.stageIdx];
      waypointBeacon.visible = true;
      waypointBeacon.position.set(st.targetPos[0], st.targetPos[1] + 55, st.targetPos[2]);
      const d = Math.hypot(refPos.x - st.targetPos[0], refPos.y - st.targetPos[1], refPos.z - st.targetPos[2]);
      if (st.type === 'reach' && d < (st.radius || 10) && (!st.requireCar || (playerState.vehicle && playerState.vehicle.type === 'gt_supercar'))) advanceMissionStage();
      else if (st.type === 'bascule_jump' && d < st.radius) advanceMissionStage();
      else if (st.type === 'parachute_land' && d < st.radius && playerState.onGround && !playerState.vehicle) advanceMissionStage();
      else if (st.type === 'survive_wanted') {
        activeMission.timer += dt;
        if (activeMission.timer >= st.duration) advanceMissionStage();
      }
      missionHud = {
        title: activeMission.mission.chapter,
        obj: st.label,
        sub: st.type === 'survive_wanted' ? `生存倒计时 ${Math.max(0, st.duration - activeMission.timer).toFixed(1)}s` : `距目标光柱 ${d.toFixed(0)} m`
      };
    }

    // Street Race
    let raceHud = null;
    if (playerState.raceActive) {
      playerState.raceTimer += dt;
      const g = RACE_GATES[playerState.raceGateIdx];
      raceRingMesh.visible = true; raceRingMesh.position.set(g.x, g.y + 3.2, g.z); raceRingMesh.rotation.y = elapsedTime * 1.6;
      if (Math.hypot(refPos.x - g.x, refPos.z - g.z) < 11.5) {
        audio.playRaceGate(); playerState.raceGateIdx++;
        if (playerState.raceGateIdx >= RACE_GATES.length) {
          const ft = playerState.raceTimer;
          if (!saveData.bestRaceTime || ft < saveData.bestRaceTime) saveData.bestRaceTime = ft;
          playerState.raceActive = false; raceRingMesh.visible = false;
          addCash(5000, `十桥争霸赛完赛 (${ft.toFixed(1)}s)！奖金 +$5,000`);
        }
      }
      if (playerState.raceActive) raceHud = { time: playerState.raceTimer, gateIdx: playerState.raceGateIdx, total: RACE_GATES.length, nextLabel: RACE_GATES[playerState.raceGateIdx].label };
    }

    // Prompts
    nearestInteractAction = null;
    let promptText = null;
    for (const iz of interiors.interactZones) {
      if (Math.hypot(iz.x - refPos.x, iz.y - refPos.y, iz.z - refPos.z) < iz.radius) {
        promptText = `[E] ${iz.label}`;
        nearestInteractAction = () => {
          if (iz.type === 'elevator') { teleportToPos(iz.targetPos[0], iz.targetPos[2], playerState.yaw, iz.targetPos[1]); ui.showToast('已抵达目标楼层'); }
          else if (iz.type === 'bridgeEncyclopedia') ui.openCodexModal();
          else ui.openShopModal(iz.type, iz);
        };
        break;
      }
    }
    if (!promptText && !playerState.vehicle) {
      const g = npcSys.getNearbyGuide(refPos, 5.5);
      if (g) { promptText = `[E] 开启 ${g.id} 大桥 3D 实景导览 (${g.name})`; nearestInteractAction = () => callbacks.onStartBridgeTour(g.id); }
    }
    if (!promptText && !playerState.vehicle) {
      const nv = vehMgr.getNearestVehicle(refPos, 6.2);
      if (nv) promptText = `[F] 驾驶 ${nv.name}`;
    }

    const curSurf = WorldSurface.sample(refPos.x, refPos.z, refPos.y);
    let locT = curSurf.regionName || '桥境中心都会广场', locS = '按 [J] 接取剧情任务 · [1] 龙牙太刀 · [B] 桥梁导览';
    if (curSurf.bridge) { locT = `${curSurf.bridge.id} · ${curSurf.bridge.name} (${curSurf.bridge.type})`; locS = `跨径 ${curSurf.bridge.spanText} | 按 [B] 查看结构原理或开启 3D 导览`; }

    ui.updateHUD({
      cash: saveData.cash, kills: killCount, hp: playerHP, armor: playerArmor, wantedStars,
      activeWeaponId: saveData.activeWeaponId, ownedWeapons: saveData.ownedWeapons,
      dashCd: weaponsSys.getDashCooldownLeft(elapsedTime),
      isSniperScoped, showCrosshair: !playerState.vehicle && (playerState.cameraMode === '1P' || playerState.aiming),
      fps: displayFps, locationTitle: locT, locationSub: locS,
      modeLabel: playerState.vehicle ? `${playerState.vehicle.name} (${playerState.cameraMode})` : (playerState.parachuteOpen ? '高空跳伞' : `步行模式 (${playerState.cameraMode})`),
      speedKmh, coords: refPos, promptText, qualityLabel: qualityNames[qualityIdx],
      stressActive: bridgeSys.isStressMode(), timeLabel: { day: '白昼', sunset: '黄昏', night: '夜景' }[timeMode],
      muted: audio.muted, missionHud, raceHud,
      playerPos: refPos, playerYaw: playerState.yaw, vehicles: vehMgr.drivableVehicles, timeNow: elapsedTime
    });

    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  window.__BRIDGE_WORLD__ = {
    getStats: () => {
      const p = callbacks.getPlayerPos();
      return {
        fps: displayFps, drawCalls: renderer.info.render.calls, cash: saveData.cash, kills: killCount,
        hp: playerHP, armor: playerArmor, wantedStars, activeWeapon: saveData.activeWeaponId,
        ownedProperties: Object.keys(saveData.ownedProperties).filter((k) => saveData.ownedProperties[k]),
        inVehicle: playerState.vehicle ? playerState.vehicle.name : null,
        stressMode: bridgeSys.isStressMode(), tourActive: tourState.active,
        basculeOpenFraction: WorldState.basculeOpenFraction,
        activeMissionId: activeMission ? activeMission.mission.id : null,
        loadedModels: ['soldier', 'michelle', 'ferrari'],
        pos: { x: p.x, y: p.y, z: p.z }
      };
    },
    teleportToPos, teleportToBridge, setCameraMode: (m) => { playerState.cameraMode = m === '1P' ? '1P' : '3P'; },
    toggleStressView: () => callbacks.onToggleStress(), triggerBascule: (o) => { bridgeSys.basculeAnim.setTarget(o); },
    startBridgeTour: (id) => callbacks.onStartBridgeTour(id), nextTourShot: () => callbacks.onNextTourShot(), exitTour: () => callbacks.onExitTour(),
    buyProperty: (pid) => callbacks.onBuyProperty(pid), buyOrEquipWeapon: (wid) => callbacks.onBuyOrEquipWeapon(wid),
    slashNearNPCs: () => weaponsSys.performKatanaSlash(playerState.pos, playerState.yaw, true, elapsedTime + 5),
    startMission: (id) => callbacks.onStartMission(id),
    enterVehicleByType: (t) => callbacks.onEnterVehicleType(t),
    openCodex: () => ui.openCodexModal()
  };
})();
