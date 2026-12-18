// ============================================================================
// 11_main.js — Adaptive Classroom 60-FPS Loop, Missions, Combat & Test API
// ============================================================================

(async function bootBridgeGTAOffline() {
  const SAVE_KEY = 'bridge_gta_offline_v5';
  const SAVE_SLOTS_KEY = 'bridge_gta_slots_v1';
  const SAVE_FORMAT = 'bridge-gta-save';
  const SAVE_VERSION = 2;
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
  let loadedRuntime = null;
  let loadedFromSave = false;
  let slotStore = loadSlotStore();
  const initialSlot = slotStore.slots.find((s) => s.id === slotStore.activeSlotId) || slotStore.slots[0] || null;
  if (initialSlot) {
    slotStore.activeSlotId = initialSlot.id;
    const parsed = normalizeSavePayload(initialSlot.data);
    if (parsed) {
      saveData = Object.assign(defaultSave(), parsed.progress || {});
      loadedRuntime = parsed.runtime || null;
      loadedFromSave = true;
    }
  }
  const persist = () => { saveGameToStorage(false); };

  const audio = new AudioSynth();
  let gameStarted = false, wantedStars = 0;
  let worldHours = 10, timeLocked = false, lastTimeVisualHour = -1;
  let autoQuality = true;
  let qualityIdx = 1; // 0: 教室极速, 1: 高清平衡 (Default!), 2: 旗舰画质
  const qualityNames = ['教室极速', '高清平衡', '旗舰画质'];

  let playerHP = 100, playerArmor = 100, killCount = 0, comboCount = 0, comboDecay = 0;
  let tourState = { active: false, bridgeId: 'B1', shotIdx: 0, camPos: null, lookTarget: null };
  let activeMission = null; // { mission, stageIdx, timer, progressKills }
  let rampage = { active: false, timeLeft: 0, kills: 0 };

  const callbacks = {
    onStart: () => {},
    onResetSave: () => {
      saveData = defaultSave();
      loadedRuntime = null;
      loadedFromSave = false;
      slotStore = { version: 1, activeSlotId: null, slots: [] };
      saveSlotStore(slotStore);
      try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(SAVE_SLOTS_KEY); } catch (_) {}
      playerHP = 100; playerArmor = 100; wantedStars = 0;
      activeMission = null; waypointBeacon.visible = false; rampage.active = false;
      playerState.raceActive = false; raceRingMesh.visible = false;
      teleportToPos(0, 26, 0);
      applyProgress(saveData);
      timeLocked = false;
      setWorldTime(10, true);
      ui.enableStartButtons(null);
      ui.showToast('存档已重置');
    },
    onCycleQuality: () => {},
    onSetQuality: () => {},
    onToggleAutoQuality: () => {},
    onToggleStress: () => {},
    onSetTime: () => {},
    onAdjustTime: () => {},
    onToggleTimeLock: () => {},
    onClearWanted: () => { wantedStars = 0; ui.showToast('已清除通缉警星'); },
    onToggleMute: () => {
      const m = audio.toggleMute(); BridgeSpeech.enabled = !m; if (m) BridgeSpeech.stop();
      ui.showToast(m ? '已静音' : '音效已开启');
    },
    onCycleCamera: () => {},
    onSaveGame: () => false,
    onLoadGame: () => false,
    onSaveToSlot: () => false,
    onLoadSlot: () => false,
    onCreateSaveSlot: () => null,
    onDeleteSaveSlot: () => false,
    onGetSaveSlots: () => null,
    onExportSave: () => '',
    onImportSave: () => false,
    onGetSaveInfo: () => null,
    onMpOpen: () => {},
    onMpGetState: () => null,
    onMpCreateRoom: () => {},
    onMpJoinRoom: () => {},
    onMpLeaveRoom: () => {},
    onMpRefreshRooms: () => {},
    onMpSetName: () => {},
    onMpSendChat: () => {},
    onSuicide: () => {},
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
  const respawnAfterDeath = (message) => {
    playerHP = 100; playerArmor = 100; wantedStars = 0;
    teleportToPos(0, 26, 0);
    ui.showToast(message, 'rgba(239, 68, 68, 0.92)');
  };
  const onPlayerHit = (dmg) => {
    if (playerArmor > 0) { const abs = Math.min(playerArmor, dmg); playerArmor -= abs; dmg -= abs; }
    playerHP -= dmg;
    if (playerHP <= 0) {
      playerHP = 0;
      respawnAfterDeath('伤势过重已送回中心医院复苏！通缉已清除');
    }
  };
  callbacks.onSuicide = () => {
    if (!gameStarted) return;
    playerHP = 0;
    respawnAfterDeath('已触发自我了断，已送回中心医院复苏！通缉已清除');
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

  const formatWorldTime = (hours) => {
    const v = ((Number(hours) % 24) + 24) % 24;
    const hh = Math.floor(v), mm = Math.floor((v - hh) * 60);
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  };
  const applyTimeVisuals = (hours) => {
    const h = ((Number(hours) % 24) + 24) % 24;
    const t = env.setTimeOfDay(h);
    scene.environment = envMaps[t.envMode];
    scene.fog.color.copy(t.fogColor);
    sunLight.intensity = t.sunIntensity;
    hemiLight.intensity = t.hemiIntensity;
    vehMgr.setNightMode(t.isNight);
    lastTimeVisualHour = h;
  };
  const setWorldTime = (hours, silent = false) => {
    worldHours = ((Number(hours) % 24) + 24) % 24;
    applyTimeVisuals(worldHours);
    if (!silent) ui.showToast(`游戏时间：${formatWorldTime(worldHours)}`);
  };
  applyTimeVisuals(worldHours);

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
  callbacks.onSetQuality = (idx) => {
    const next = Number(idx);
    if (!Number.isInteger(next) || next < 0 || next > 2) return;
    applyQuality(next);
    ui.showToast(`画质模式：${qualityNames[qualityIdx]}`);
  };
  callbacks.onToggleAutoQuality = () => {
    autoQuality = !autoQuality;
    ui.showToast(autoQuality ? '自动画质调节：已开启' : '自动画质调节：已关闭，当前画质将保持不变');
  };
  callbacks.onToggleStress = () => { const n = !bridgeSys.isStressMode(); bridgeSys.setStressMode(n); };
  callbacks.onSetTime = (hours, silent = false) => {
    const h = Number(hours);
    if (!Number.isFinite(h)) return;
    setWorldTime(h, !!silent);
  };
  callbacks.onAdjustTime = (delta) => {
    const d = Number(delta);
    if (!Number.isFinite(d)) return;
    setWorldTime(worldHours + d);
  };
  callbacks.onToggleTimeLock = () => {
    timeLocked = !timeLocked;
    ui.showToast(timeLocked ? `时间已锁定在 ${formatWorldTime(worldHours)}` : '时间锁定已解除，时间将自动流逝');
  };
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

  // ===== 多存档系统：支持多个存档位、指定写入/读取、新建/删除、JSON 文件导入导出 =====
  function cleanSlotName(name, fallback) {
    const clean = String(name == null ? '' : name).replace(/[\r\n\t]/g, ' ').trim().slice(0, 30);
    return clean || fallback;
  }

  function createSlotRecord(name, data) {
    const now = new Date().toISOString();
    return {
      id: 'slot_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7),
      name: cleanSlotName(name, '新存档'),
      createdAt: now,
      updatedAt: (data && data.savedAt) || now,
      data: data || null
    };
  }

  function saveSlotStore(store) {
    try {
      localStorage.setItem(SAVE_SLOTS_KEY, JSON.stringify(store));
      return true;
    } catch (err) {
      console.error('写入多存档索引失败', err);
      return false;
    }
  }

  function loadSlotStore() {
    try {
      const raw = localStorage.getItem(SAVE_SLOTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.slots)) {
          const slots = parsed.slots.filter((s) => s && typeof s === 'object' && s.id && s.data);
          if (!slots.some((s) => s.id === parsed.activeSlotId)) parsed.activeSlotId = slots[0] ? slots[0].id : null;
          return { version: 1, activeSlotId: parsed.activeSlotId || null, slots };
        }
      }
    } catch (err) {
      console.error('读取多存档索引失败', err);
    }
    // 首次升级时把原来的单存档迁移为“存档 1”
    try {
      const legacyRaw = localStorage.getItem(SAVE_KEY);
      if (legacyRaw) {
        const payload = normalizeSavePayload(JSON.parse(legacyRaw));
        if (payload) {
          const slot = createSlotRecord('存档 1', payload);
          if (payload.savedAt) slot.createdAt = payload.savedAt;
          const store = { version: 1, activeSlotId: slot.id, slots: [slot] };
          saveSlotStore(store);
          return store;
        }
      }
    } catch (err) {
      console.error('迁移旧存档失败', err);
    }
    return { version: 1, activeSlotId: null, slots: [] };
  }

  function mirrorLegacySave(payload) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(payload)); } catch (_) {}
  }

  function normalizeSavePayload(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (raw.format === SAVE_FORMAT) {
      return {
        format: SAVE_FORMAT,
        version: SAVE_VERSION,
        savedAt: raw.savedAt || null,
        progress: raw.progress && typeof raw.progress === 'object' ? raw.progress : defaultSave(),
        runtime: raw.runtime && typeof raw.runtime === 'object' ? raw.runtime : null
      };
    }
    // 兼容旧版平面格式存档（只有进度数据，没有玩家位置）
    if (typeof raw.cash === 'number' || raw.ownedWeapons || raw.completedMissions) {
      return { format: SAVE_FORMAT, version: 1, savedAt: null, progress: raw, runtime: null };
    }
    return null;
  }

  // 生成完整存档：进度 + 当前运行时状态（位置、血量、护甲、通缉、时间、载具、任务）
  function buildSavePayload() {
    const pos = playerState.vehicle ? playerState.vehicle.pos : playerState.pos;
    return {
      format: SAVE_FORMAT,
      version: SAVE_VERSION,
      game: '桥境 · 桥梁工程开放世界',
      savedAt: new Date().toISOString(),
      progress: JSON.parse(JSON.stringify(saveData)),
      runtime: {
        player: {
          x: pos.x, y: pos.y, z: pos.z,
          yaw: playerState.yaw, pitch: playerState.pitch,
          cameraMode: playerState.cameraMode,
          onGround: playerState.onGround,
          parachuteOpen: playerState.parachuteOpen
        },
        hp: playerHP, armor: playerArmor, wantedStars, worldHours, timeLocked, qualityIdx, autoQuality,
        muted: audio.muted, stressMode: bridgeSys.isStressMode(),
        vehicleType: playerState.vehicle ? playerState.vehicle.type : null,
        vehicleYaw: playerState.vehicle ? playerState.vehicle.yaw : null,
        activeMission: activeMission ? {
          id: activeMission.mission.id,
          stageIdx: activeMission.stageIdx,
          timer: activeMission.timer,
          progressKills: activeMission.progressKills
        } : null
      }
    };
  }

  function applyProgress(progress) {
    const p = progress && typeof progress === 'object' ? progress : {};
    saveData = defaultSave();
    if (Number.isFinite(Number(p.cash))) saveData.cash = Number(p.cash);
    saveData.ownedProperties = Object.assign({}, p.ownedProperties || {});
    saveData.ownedWeapons = Object.assign({ katana: true, pistol: true }, p.ownedWeapons || {});
    saveData.activeWeaponId = typeof p.activeWeaponId === 'string' ? p.activeWeaponId : saveData.activeWeaponId;
    saveData.outfitId = typeof p.outfitId === 'string' ? p.outfitId : saveData.outfitId;
    saveData.completedMissions = Object.assign({}, p.completedMissions || {});
    saveData.bestRaceTime = (p.bestRaceTime !== null && p.bestRaceTime !== undefined && Number.isFinite(Number(p.bestRaceTime)))
      ? Number(p.bestRaceTime) : null;
    if (!saveData.ownedWeapons[saveData.activeWeaponId]) saveData.activeWeaponId = 'katana';
    const outfit = OUTFITS_DATA.find((o) => o.id === saveData.outfitId) || OUTFITS_DATA[0];
    saveData.outfitId = outfit.id;
    playerRig.applyOutfit(outfit);
    fpRig.setSleeveColor(outfit.tint);
    syncWeaponModels();
    for (const prop of PROPERTIES_DATA) interiors.updatePropertySign(prop.id, !!saveData.ownedProperties[prop.id]);
  }

  function applyRuntime(rt) {
    if (!rt || typeof rt !== 'object') return;
    const pl = rt.player || {};
    const px = Number(pl.x), py = Number(pl.y), pz = Number(pl.z);
    if (Number.isFinite(px) && Number.isFinite(pz)) {
      teleportToPos(px, pz, Number.isFinite(Number(pl.yaw)) ? Number(pl.yaw) : 0, Number.isFinite(py) ? py : null);
      if (Number.isFinite(Number(pl.pitch))) playerState.pitch = Number(pl.pitch);
      if (pl.cameraMode === '1P' || pl.cameraMode === '3P') playerState.cameraMode = pl.cameraMode;
      if (typeof pl.onGround === 'boolean') playerState.onGround = pl.onGround;
      if (typeof pl.parachuteOpen === 'boolean') playerState.parachuteOpen = pl.parachuteOpen;
    }
    if (Number.isFinite(Number(rt.hp))) playerHP = Math.max(1, Math.min(100, Number(rt.hp)));
    if (Number.isFinite(Number(rt.armor))) playerArmor = Math.max(0, Math.min(100, Number(rt.armor)));
    if (Number.isFinite(Number(rt.wantedStars))) wantedStars = Math.max(0, Math.min(5, Math.round(Number(rt.wantedStars))));
    if (typeof rt.timeLocked === 'boolean') timeLocked = rt.timeLocked;
    if (Number.isFinite(Number(rt.worldHours))) setWorldTime(Number(rt.worldHours), true);
    else if (rt.timeMode && ['day', 'sunset', 'night'].includes(rt.timeMode)) {
      setWorldTime(rt.timeMode === 'day' ? 10 : rt.timeMode === 'sunset' ? 18 : 22, true);
    }
    if (Number.isInteger(rt.qualityIdx) && rt.qualityIdx >= 0 && rt.qualityIdx <= 2) applyQuality(rt.qualityIdx);
    if (typeof rt.autoQuality === 'boolean') autoQuality = rt.autoQuality;
    if (typeof rt.muted === 'boolean' && rt.muted !== audio.muted) {
      audio.toggleMute();
      BridgeSpeech.enabled = !audio.muted;
      if (audio.muted) BridgeSpeech.stop();
    }
    if (typeof rt.stressMode === 'boolean') bridgeSys.setStressMode(rt.stressMode);
    if (rt.activeMission && rt.activeMission.id) {
      const m = STORY_MISSIONS.find((x) => x.id === rt.activeMission.id);
      if (m) {
        activeMission = {
          mission: m,
          stageIdx: Math.max(0, Math.min(m.stages.length - 1, Math.floor(Number(rt.activeMission.stageIdx) || 0))),
          timer: Math.max(0, Number(rt.activeMission.timer) || 0),
          progressKills: Math.max(0, Number(rt.activeMission.progressKills) || 0)
        };
      }
    } else {
      activeMission = null;
      waypointBeacon.visible = false;
    }
    if (rt.vehicleType) {
      const candidates = vehMgr.drivableVehicles.filter((v) => v.type === rt.vehicleType);
      const v = candidates.find((x) => !x.driver || x.driver === 'player') || candidates[0];
      if (v) {
        if (Number.isFinite(px) && Number.isFinite(pz)) v.pos.set(px, Number.isFinite(py) ? py : v.pos.y, pz);
        if (Number.isFinite(Number(rt.vehicleYaw))) v.yaw = Number(rt.vehicleYaw);
        v.speed = 0;
        enterVehicle(v);
      }
    }
  }

  function writeCurrentToSlot(slot, showToast = true) {
    const payload = buildSavePayload();
    slot.data = payload;
    slot.updatedAt = payload.savedAt;
    if (!slot.createdAt) slot.createdAt = payload.savedAt;
    slotStore.activeSlotId = slot.id;
    saveSlotStore(slotStore);
    mirrorLegacySave(payload);
    if (showToast) {
      ui.showToast(`已写入存档【${slot.name}】 · 现金 $${saveData.cash.toLocaleString()} · ${new Date(payload.savedAt).toLocaleTimeString()}`);
    }
    return payload;
  }

  // 保存：把当前完整进度写入当前存档位（没有存档位时自动创建“存档 1”）
  function saveGameToStorage(showToast = true) {
    try {
      let slot = slotStore.slots.find((s) => s.id === slotStore.activeSlotId);
      if (!slot && slotStore.slots.length > 0) slot = slotStore.slots[0];
      if (!slot) {
        slot = createSlotRecord('存档 1', null);
        slotStore.slots.push(slot);
        slotStore.activeSlotId = slot.id;
      }
      return writeCurrentToSlot(slot, showToast);
    } catch (err) {
      console.error(err);
      if (showToast) ui.showToast('保存失败：浏览器本地存储不可用', 'rgba(239,68,68,0.94)');
      return null;
    }
  }

  function saveGameToSlot(slotId, showToast = true) {
    try {
      const slot = slotStore.slots.find((s) => s.id === slotId);
      if (!slot) {
        if (showToast) ui.showToast('未找到目标存档', 'rgba(245,158,11,0.94)');
        return false;
      }
      writeCurrentToSlot(slot, showToast);
      return true;
    } catch (err) {
      console.error(err);
      if (showToast) ui.showToast('保存失败：浏览器本地存储不可用', 'rgba(239,68,68,0.94)');
      return false;
    }
  }

  function createSaveSlot(name) {
    try {
      const payload = buildSavePayload();
      const slot = createSlotRecord(cleanSlotName(name, `存档 ${slotStore.slots.length + 1}`), payload);
      slotStore.slots.push(slot);
      slotStore.activeSlotId = slot.id;
      saveSlotStore(slotStore);
      mirrorLegacySave(payload);
      ui.showToast(`已新建存档【${slot.name}】并写入当前进度`);
      return slot.id;
    } catch (err) {
      console.error(err);
      ui.showToast('新建存档失败：' + err.message, 'rgba(239,68,68,0.94)');
      return null;
    }
  }

  function loadSaveSlot(slotId, showToast = true) {
    try {
      const slot = slotStore.slots.find((s) => s.id === slotId);
      if (!slot) {
        if (showToast) ui.showToast('未找到该存档', 'rgba(245,158,11,0.94)');
        return false;
      }
      const payload = normalizeSavePayload(slot.data);
      if (!payload) throw new Error('存档格式无效');
      applyProgress(payload.progress);
      applyRuntime(payload.runtime);
      slotStore.activeSlotId = slot.id;
      saveSlotStore(slotStore);
      mirrorLegacySave(payload);
      if (showToast) ui.showToast(`已读取存档【${slot.name}】 · 现金 $${saveData.cash.toLocaleString()}`);
      return true;
    } catch (err) {
      console.error(err);
      if (showToast) ui.showToast('读取存档失败：' + err.message, 'rgba(239,68,68,0.94)');
      return false;
    }
  }

  function loadGameFromStorage(showToast = true) {
    const slot = slotStore.slots.find((s) => s.id === slotStore.activeSlotId) || slotStore.slots[0] || null;
    if (!slot) {
      if (showToast) ui.showToast('没有可读取的存档', 'rgba(245,158,11,0.94)');
      return false;
    }
    return loadSaveSlot(slot.id, showToast);
  }

  function deleteSaveSlot(slotId) {
    const idx = slotStore.slots.findIndex((s) => s.id === slotId);
    if (idx < 0) return false;
    const removed = slotStore.slots.splice(idx, 1)[0];
    let switchedTo = null;
    if (slotStore.activeSlotId === slotId) {
      slotStore.activeSlotId = slotStore.slots[0] ? slotStore.slots[0].id : null;
      if (!slotStore.activeSlotId) {
        try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
      } else {
        switchedTo = slotStore.slots[0].name;
      }
    }
    saveSlotStore(slotStore);
    ui.showToast(`已删除存档【${removed.name}】${switchedTo ? `，自动保存目标切换为【${switchedTo}】` : ''}`);
    return true;
  }

  // 读取外部文件：解析 .json 存档内容，作为新存档导入并立即读取
  function importSaveText(text, name) {
    try {
      const payload = normalizeSavePayload(JSON.parse(String(text).replace(/^\uFEFF/, '')));
      if (!payload) throw new Error('不是有效的桥境存档文件');
      const slot = createSlotRecord(cleanSlotName(name, `导入存档 ${slotStore.slots.length + 1}`), payload);
      slot.createdAt = payload.savedAt || slot.createdAt;
      slotStore.slots.push(slot);
      slotStore.activeSlotId = slot.id;
      saveSlotStore(slotStore);
      applyProgress(payload.progress);
      applyRuntime(payload.runtime);
      mirrorLegacySave(payload);
      ui.showToast(`已导入并读取存档【${slot.name}】 · 现金 $${saveData.cash.toLocaleString()}`);
      return true;
    } catch (err) {
      console.error(err);
      ui.showToast('读取存档文件失败：' + err.message, 'rgba(239,68,68,0.94)');
      return false;
    }
  }

  function exportSaveText(slotId) {
    if (slotId) {
      const slot = slotStore.slots.find((s) => s.id === slotId);
      if (!slot) return '';
      const payload = normalizeSavePayload(slot.data);
      return payload ? JSON.stringify(payload, null, 2) : '';
    }
    return JSON.stringify(buildSavePayload(), null, 2);
  }

  function getSaveSlots() {
    return {
      activeSlotId: slotStore.activeSlotId,
      slots: slotStore.slots.map((slot) => {
        const parsed = normalizeSavePayload(slot.data) || {};
        const prog = parsed.progress || {};
        const rt = parsed.runtime || {};
        const pl = rt.player || {};
        return {
          id: slot.id,
          name: slot.name,
          isActive: slot.id === slotStore.activeSlotId,
          savedAt: parsed.savedAt || slot.updatedAt || slot.createdAt || null,
          cash: typeof prog.cash === 'number' ? prog.cash : 35000,
          completedMissions: prog.completedMissions ? Object.keys(prog.completedMissions).filter((k) => prog.completedMissions[k]).length : 0,
          totalMissions: STORY_MISSIONS.length,
          hp: Number.isFinite(Number(rt.hp)) ? Number(rt.hp) : 100,
          armor: Number.isFinite(Number(rt.armor)) ? Number(rt.armor) : 100,
          x: Number.isFinite(Number(pl.x)) ? Number(pl.x) : 0,
          z: Number.isFinite(Number(pl.z)) ? Number(pl.z) : 26,
          vehicle: rt.vehicleType || null
        };
      })
    };
  }

  function getSaveInfo() {
    const active = slotStore.slots.find((s) => s.id === slotStore.activeSlotId) || slotStore.slots[0] || null;
    let savedAt = active ? (active.data && active.data.savedAt) || active.updatedAt || null : null;
    const pos = playerState.vehicle ? playerState.vehicle.pos : playerState.pos;
    return {
      hasSave: !!active, savedAt,
      activeSlotName: active ? active.name : null,
      slotCount: slotStore.slots.length,
      cash: saveData.cash, kills: killCount,
      hp: playerHP, armor: playerArmor, wantedStars,
      ownedProperties: PROPERTIES_DATA.filter((p) => saveData.ownedProperties[p.id]).length,
      ownedWeapons: WEAPONS_DATA.filter((w) => saveData.ownedWeapons[w.id]).length,
      completedMissions: STORY_MISSIONS.filter((m) => saveData.completedMissions[m.id]).length,
      totalMissions: STORY_MISSIONS.length,
      bestRaceTime: saveData.bestRaceTime,
      pos: { x: pos.x, y: pos.y, z: pos.z },
      mode: playerState.vehicle ? playerState.vehicle.name : '步行'
    };
  }

  callbacks.onSaveGame = () => !!saveGameToStorage(true);
  callbacks.onLoadGame = () => loadGameFromStorage(true);
  callbacks.onSaveToSlot = (slotId) => saveGameToSlot(slotId, true);
  callbacks.onLoadSlot = (slotId) => loadSaveSlot(slotId, true);
  callbacks.onCreateSaveSlot = (name) => createSaveSlot(name);
  callbacks.onDeleteSaveSlot = (slotId) => deleteSaveSlot(slotId);
  callbacks.onGetSaveSlots = () => getSaveSlots();
  callbacks.onExportSave = (slotId) => exportSaveText(slotId);
  callbacks.onImportSave = (text, name) => importSaveText(text, name);
  callbacks.onGetSaveInfo = () => getSaveInfo();

  // ===== 局域网联机（第一版）：房间、玩家角色与玩家驾驶载具同步 =====
  const MP_NAME_KEY = 'bridge_gta_mp_name_v1';
  const mpSupported = location.protocol === 'http:' || location.protocol === 'https:';
  const mpWsUrl = mpSupported ? `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws` : '';
  const mpAutoRoom = mpSupported ? (new URLSearchParams(location.search).get('room') || '') : '';
  let mpSocket = null, mpConnected = false, mpConnecting = false, mpPlayerId = null;
  let mpRoom = null, mpRooms = [], mpError = '', mpServerInfo = null;
  let mpName = '';
  try { mpName = localStorage.getItem(MP_NAME_KEY) || ''; } catch (_) {}
  if (!mpName) mpName = `玩家${Math.floor(1000 + Math.random() * 9000)}`;
  let mpLastSendAt = 0, mpLocalSpeed = 0, mpAutoJoinTried = false;
  const mpRemotePlayers = new Map();
  const mpChatLog = [];

  function mpSanitizeName(name) {
    return String(name == null ? '' : name).replace(/[\r\n\t<>]/g, ' ').trim().slice(0, 16) || mpName || '玩家';
  }
  function mpRefreshUi() { if (ui.refreshMultiplayerModal) ui.refreshMultiplayerModal(); }
  function mpSend(obj) {
    if (!mpSocket || mpSocket.readyState !== WebSocket.OPEN) return false;
    try { mpSocket.send(JSON.stringify(obj)); return true; } catch (_) { return false; }
  }
  function mpPushChat(message) {
    if (!message || typeof message.text !== 'string') return;
    mpChatLog.push({
      id: message.id || '',
      name: String(message.name || '玩家').slice(0, 20),
      text: String(message.text).slice(0, 200),
      at: Number(message.at) || Date.now()
    });
    if (mpChatLog.length > 50) mpChatLog.shift();
  }
  function mpSyncChatUi() {
    if (ui.updateMultiplayerChat) ui.updateMultiplayerChat(mpChatLog, !!mpRoom);
  }
  function mpLerpAngle(from, to, t) {
    let diff = to - from;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return from + diff * t;
  }
  function mpCreateNameSprite(name, yPos) {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = 'rgba(15,23,42,0.78)';
    ctx.fillRect(8, 12, 240, 40);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(name || '玩家').slice(0, 14), 128, 33);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: true, depthWrite: false }));
    sprite.scale.set(2.8, 0.7, 1);
    sprite.position.set(0, yPos || 2.35, 0);
    return sprite;
  }
  function mpCreateRemoteRig(entry) {
    const rig = window.BridgeCharacters.createPlayerGLBRig(assets);
    rig.root.visible = false;
    rig.root.add(mpCreateNameSprite(entry.name, 2.35));
    scene.add(rig.root);
    entry.rig = rig;
    entry.rigOutfitId = null;
  }
  function mpRemoveRemoteVehicle(entry) {
    if (entry.ghost) {
      if (entry.ghost.root.parent) scene.remove(entry.ghost.root);
      entry.ghost = null;
    }
    entry.vehicleType = null;
  }
  function mpRemoveRemotePlayer(entry) {
    if (entry.rig && entry.rig.root.parent) scene.remove(entry.rig.root);
    if (entry.ghost && entry.ghost.root.parent) scene.remove(entry.ghost.root);
    entry.rig = null; entry.ghost = null;
  }
  function mpClearRemotePlayers() {
    for (const entry of mpRemotePlayers.values()) mpRemoveRemotePlayer(entry);
    mpRemotePlayers.clear();
  }
  function mpSyncRemotePlayers() {
    if (!mpRoom) { mpClearRemotePlayers(); return; }
    const present = new Set();
    for (const p of mpRoom.players || []) {
      if (p.id === mpPlayerId) continue;
      present.add(p.id);
      if (!mpRemotePlayers.has(p.id)) {
        mpRemotePlayers.set(p.id, {
          id: p.id, name: p.name, rig: null, ghost: null, vehicleType: null,
          pos: new THREE.Vector3(), tmp: new THREE.Vector3(),
          yaw: 0, vehicleYaw: 0, target: null, synced: false, initialized: false,
          rigOutfitId: null
        });
      }
    }
    for (const [id, entry] of mpRemotePlayers) {
      if (!present.has(id)) { mpRemoveRemotePlayer(entry); mpRemotePlayers.delete(id); }
    }
  }
  function mpHandleRemoteState(id, state) {
    const entry = mpRemotePlayers.get(id);
    if (!entry || !state || typeof state !== 'object') return;
    const x = Number(state.x), y = Number(state.y), z = Number(state.z);
    if (![x, y, z].every(Number.isFinite)) return;
    entry.target = {
      x, y, z,
      modelYaw: Number.isFinite(Number(state.modelYaw)) ? Number(state.modelYaw) : 0,
      speed: Math.max(0, Number(state.speed) || 0),
      onGround: state.onGround !== false,
      parachute: !!state.parachute,
      outfitId: typeof state.outfitId === 'string' ? state.outfitId : 'specops',
      vehicleType: typeof state.vehicleType === 'string' && state.vehicleType ? state.vehicleType : null,
      vehicleYaw: Number.isFinite(Number(state.vehicleYaw)) ? Number(state.vehicleYaw) : 0
    };
    if (!entry.initialized) {
      entry.pos.set(x, y, z);
      entry.yaw = entry.target.modelYaw;
      entry.vehicleYaw = entry.target.vehicleYaw;
      entry.initialized = true;
    }
    entry.synced = true;
  }
  function mpUpdateRemote(entry, dt) {
    if (!entry.synced || !entry.target) return;
    const t = entry.target;
    const k = Math.min(1, dt * 14);
    entry.tmp.set(t.x, t.y, t.z);
    entry.pos.lerp(entry.tmp, k);
    entry.yaw = mpLerpAngle(entry.yaw, t.modelYaw, k);
    entry.vehicleYaw = mpLerpAngle(entry.vehicleYaw, t.vehicleYaw, k);
    if (!entry.rig) mpCreateRemoteRig(entry);
    if (entry.rigOutfitId !== t.outfitId) {
      const outfit = OUTFITS_DATA.find((o) => o.id === t.outfitId) || OUTFITS_DATA[0];
      entry.rig.applyOutfit(outfit);
      entry.rigOutfitId = t.outfitId;
    }
    if (t.vehicleType) {
      if (!entry.ghost || entry.vehicleType !== t.vehicleType) {
        mpRemoveRemoteVehicle(entry);
        const model = window.BridgeVehicles.createVehicleMesh(t.vehicleType, assets);
        if (model.driverHelmet) model.driverHelmet.visible = false;
        model.root.add(mpCreateNameSprite(entry.name, 2.9));
        scene.add(model.root);
        entry.ghost = model;
        entry.vehicleType = t.vehicleType;
      }
      entry.rig.root.visible = false;
      entry.ghost.root.visible = true;
      if (entry.ghost.setNightLights) entry.ghost.setNightLights(vehMgr.isNightMode());
      entry.ghost.root.position.copy(entry.pos);
      entry.ghost.root.rotation.set(0, entry.vehicleYaw, 0);
      if (entry.ghost.mainRotor) entry.ghost.mainRotor.rotation.y += dt * 26;
      if (entry.ghost.tailRotor) entry.ghost.tailRotor.rotation.x += dt * 34;
    } else {
      if (entry.ghost) mpRemoveRemoteVehicle(entry);
      entry.rig.root.visible = true;
      entry.rig.root.position.copy(entry.pos);
      entry.rig.root.rotation.y = entry.yaw;
      entry.rig.animate(t.speed, !t.onGround, false, dt, t.parachute);
    }
  }
  function mpBuildLocalState() {
    const inVehicle = !!playerState.vehicle;
    const pos = inVehicle ? playerState.vehicle.pos : playerState.pos;
    return {
      x: +pos.x.toFixed(2), y: +pos.y.toFixed(2), z: +pos.z.toFixed(2),
      yaw: +playerState.yaw.toFixed(3),
      modelYaw: +playerRig.root.rotation.y.toFixed(3),
      speed: +mpLocalSpeed.toFixed(1),
      onGround: !!playerState.onGround,
      parachute: !!playerState.parachuteOpen,
      outfitId: saveData.outfitId,
      vehicleType: inVehicle ? playerState.vehicle.type : null,
      vehicleYaw: inVehicle ? +playerState.vehicle.yaw.toFixed(3) : 0
    };
  }
  function mpUpdate(dt) {
    if (mpConnected && mpRoom) {
      const nowMs = performance.now();
      if (nowMs - mpLastSendAt >= 50) {
        mpLastSendAt = nowMs;
        mpSend({ type: 'state', state: mpBuildLocalState() });
      }
    }
    for (const entry of mpRemotePlayers.values()) mpUpdateRemote(entry, dt);
  }
  function mpHandleServerMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'hello') {
      mpPlayerId = msg.id;
      mpConnected = true; mpConnecting = false; mpError = '';
      mpServerInfo = msg.server && Array.isArray(msg.server.urls) ? msg.server : { urls: [location.origin], port: location.port };
      mpSend({ type: 'list' });
      if (mpAutoRoom && !mpAutoJoinTried) {
        mpAutoJoinTried = true;
        callbacks.onMpJoinRoom(mpAutoRoom, mpName);
      }
      mpRefreshUi();
    } else if (msg.type === 'rooms') {
      mpRooms = Array.isArray(msg.rooms) ? msg.rooms : [];
      mpRefreshUi();
    } else if (msg.type === 'joined') {
      mpRoom = msg.room || null;
      if (msg.you && msg.you.name) mpName = msg.you.name;
      mpChatLog.length = 0;
      mpClearRemotePlayers();
      mpSyncRemotePlayers();
      mpError = '';
      mpSyncChatUi();
      ui.showToast(`已加入房间【${mpRoom ? mpRoom.name : ''}】`);
      mpRefreshUi();
    } else if (msg.type === 'room') {
      mpRoom = msg.room || null;
      mpSyncRemotePlayers();
      mpRefreshUi();
    } else if (msg.type === 'left') {
      mpRoom = null;
      mpChatLog.length = 0;
      mpClearRemotePlayers();
      mpSyncChatUi();
      ui.showToast('已离开房间');
      mpRefreshUi();
    } else if (msg.type === 'state') {
      mpHandleRemoteState(msg.id, msg.state);
    } else if (msg.type === 'chat-history') {
      mpChatLog.length = 0;
      if (Array.isArray(msg.messages)) for (const m of msg.messages) mpPushChat(m);
      mpSyncChatUi();
    } else if (msg.type === 'chat') {
      mpPushChat(msg.message);
      mpSyncChatUi();
    } else if (msg.type === 'error') {
      mpError = String(msg.message || '服务器错误');
      ui.showToast(mpError, 'rgba(239,68,68,0.92)');
      mpRefreshUi();
    }
  }
  function mpConnect() {
    if (!mpSupported) {
      mpError = '请通过局域网服务器地址打开游戏后再使用联机';
      mpRefreshUi();
      return;
    }
    if (mpSocket && (mpSocket.readyState === WebSocket.OPEN || mpSocket.readyState === WebSocket.CONNECTING)) return;
    mpConnecting = true; mpError = '';
    mpRefreshUi();
    let ws;
    try {
      ws = new WebSocket(mpWsUrl);
    } catch (err) {
      mpConnecting = false; mpError = '无法创建联机连接';
      mpRefreshUi();
      return;
    }
    mpSocket = ws;
    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch (_) { return; }
      mpHandleServerMessage(msg);
    };
    ws.onerror = () => {
      if (!mpConnected) mpError = '连接局域网服务器失败，请确认服务器已启动';
    };
    ws.onclose = () => {
      if (mpSocket !== ws) return;
      const wasConnected = mpConnected;
      mpSocket = null; mpConnected = false; mpConnecting = false; mpPlayerId = null;
      mpRoom = null; mpRooms = []; mpChatLog.length = 0; mpClearRemotePlayers(); mpSyncChatUi();
      if (!mpError) mpError = wasConnected ? '与局域网服务器断开连接' : '无法连接局域网服务器';
      mpRefreshUi();
    };
  }
  function mpGetSnapshot() {
    const urls = mpServerInfo && Array.isArray(mpServerInfo.urls) && mpServerInfo.urls.length
      ? mpServerInfo.urls
      : (mpSupported ? [location.origin] : []);
    const room = mpRoom ? {
      code: mpRoom.code, name: mpRoom.name, hostId: mpRoom.hostId,
      players: (mpRoom.players || []).map((p) => ({ id: p.id, name: p.name, isHost: p.id === mpRoom.hostId, isSelf: p.id === mpPlayerId }))
    } : null;
    const inviteUrl = room && urls[0] ? `${String(urls[0]).replace(/\/$/, '')}/?room=${encodeURIComponent(room.code)}` : '';
    return {
      supported: mpSupported, connected: mpConnected, connecting: mpConnecting,
      serverUrls: urls, name: mpName, room, rooms: mpRooms.slice(), inviteUrl,
      error: mpError, selfId: mpPlayerId, autoRoom: mpAutoRoom,
      remotePlayers: [...mpRemotePlayers.values()].map((e) => ({ id: e.id, name: e.name, synced: e.synced, x: e.pos.x, y: e.pos.y, z: e.pos.z, vehicleType: e.vehicleType }))
    };
  }
  function mpRememberName(name) {
    mpName = mpSanitizeName(name);
    try { localStorage.setItem(MP_NAME_KEY, mpName); } catch (_) {}
    return mpName;
  }
  callbacks.onMpOpen = () => {
    if (!mpSupported) { mpError = '请通过局域网服务器地址打开游戏后再使用联机'; mpRefreshUi(); return; }
    if (!mpSocket) mpConnect();
    else if (mpConnected) { mpSend({ type: 'list' }); mpRefreshUi(); }
  };
  callbacks.onMpGetState = () => mpGetSnapshot();
  callbacks.onMpSetName = (name) => { mpRememberName(name); mpRefreshUi(); };
  callbacks.onMpRefreshRooms = () => { if (mpConnected) mpSend({ type: 'list' }); };
  callbacks.onMpCreateRoom = (name) => {
    if (!mpConnected) { mpError = '尚未连接局域网服务器'; mpRefreshUi(); return; }
    mpRememberName(name);
    mpError = '';
    mpSend({ type: 'create', name: mpName, roomName: `${mpName}的房间` });
  };
  callbacks.onMpJoinRoom = (code, name) => {
    if (!mpConnected) { mpError = '尚未连接局域网服务器'; mpRefreshUi(); return; }
    const roomCode = String(code || '').trim().toUpperCase();
    if (!roomCode) { mpError = '请输入房间码'; mpRefreshUi(); return; }
    mpRememberName(name);
    mpError = '';
    mpSend({ type: 'join', code: roomCode, name: mpName });
  };
  callbacks.onMpLeaveRoom = () => {
    if (mpConnected && mpRoom) mpSend({ type: 'leave' });
  };
  callbacks.onMpSendChat = (text) => {
    if (!mpConnected || !mpRoom) {
      ui.showToast('请先加入房间再聊天', 'rgba(245,158,11,0.94)');
      return;
    }
    const clean = String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!clean) return;
    mpSend({ type: 'chat', text: clean });
  };

  // 启动时自动恢复上次保存的运行时状态（旧版存档无 runtime 时保持默认出生点）
  if (loadedRuntime) applyRuntime(loadedRuntime);

  const bootSlot = slotStore.slots.find((s) => s.id === slotStore.activeSlotId) || null;
  ui.enableStartButtons(loadedFromSave ? `已读取存档${bootSlot ? '【' + bootSlot.name + '】' : ''} · 现金 $${saveData.cash.toLocaleString()}` : null);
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
  let lastWKeyDownAt = -Infinity, wDoubleTapSprint = false;
  window.addEventListener('keydown', (e) => {
    if (ui.isChatInputFocused && ui.isChatInputFocused()) return;
    const k = e.code; keys[k] = true;
    if (!gameStarted) return;
    if (k === 'Escape') { if (tourState.active) callbacks.onExitTour(); else if (ui.isModalOpen()) ui.closeAllModals(); return; }
    if (ui.isModalOpen()) return;
    if (tourState.active) { if (k === 'KeyX') callbacks.onToggleStress(); else if (k === 'Space' || k === 'ArrowRight') callbacks.onNextTourShot(); return; }
    if (k === 'Enter' && mpRoom) {
      e.preventDefault();
      for (const key of Object.keys(keys)) keys[key] = false;
      ui.focusChatInput();
      return;
    }
    if (k === 'KeyW' && !e.repeat) {
      const nowMs = performance.now();
      if (nowMs - lastWKeyDownAt <= 300) wDoubleTapSprint = true;
      lastWKeyDownAt = nowMs;
    }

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
    else if (k === 'KeyK') ui.openSaveModal();
    else if (k === 'KeyT') ui.openSettingsModal();
    else if (k === 'KeyY') ui.openMultiplayerModal();
    else if (k === 'KeyM') ui.openMapModal();
    else if (k === 'KeyB') ui.openCodexModal();
    else if (k === 'KeyG') ui.openModesModal();
    else if (k === 'KeyN') callbacks.onAdjustTime(1);
    else if (k === 'KeyP') callbacks.onClearWanted();
    else if (k === 'KeyU') callbacks.onToggleMute();
    else if (k === 'KeyO') callbacks.onToggleAutoQuality();
    else if (k === 'KeyR' && !e.repeat) callbacks.onSuicide();
    else if (k === 'KeyH') audio.playHorn(playerState.vehicle && playerState.vehicle.type === 'heavy_truck');
    else if (k === 'KeyF') {
      if (playerState.vehicle) exitVehicle();
      else { const nv = vehMgr.getNearestVehicle(playerState.pos, 6.8); if (nv) enterVehicle(nv); }
    } else if (k === 'KeyE' && nearestInteractAction) nearestInteractAction();
    else if (k === 'Space' && !playerState.vehicle && !playerState.onGround && playerState.pos.y > WorldSurface.sample(playerState.pos.x, playerState.pos.z, playerState.pos.y).height + 6.0) {
      playerState.parachuteOpen = !playerState.parachuteOpen;
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'KeyW') wDoubleTapSprint = false;
  });
  window.addEventListener('blur', () => { for (const k of Object.keys(keys)) keys[k] = false; wDoubleTapSprint = false; });
  window.addEventListener('beforeunload', () => { if (gameStarted) persist(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && gameStarted) persist();
    else if (!document.hidden) lastTime = performance.now();
  });

  // Main 60 FPS Loop
  let lastTime = performance.now(), fpsCounter = 0, fpsTimer = 0, displayFps = 60, lowFpsTicks = 0, lastAutoSaveAt = performance.now();
  const aimDirTmp = new THREE.Vector3();

  function frame(now) {
    requestAnimationFrame(frame);
    const rawDt = Math.max(0, (now - lastTime) / 1000);
    const dt = Math.min(0.05, rawDt);
    lastTime = now; elapsedTime += dt;
    mpLocalSpeed = 0;
    if (gameStarted && now - lastAutoSaveAt >= 20000) { lastAutoSaveAt = now; persist(); }
    if (gameStarted && !timeLocked) {
      worldHours = (worldHours + rawDt / 60) % 24;
      if (Math.abs(worldHours - lastTimeVisualHour) >= 0.02) applyTimeVisuals(worldHours);
    }

    fpsCounter++; fpsTimer += dt;
    if (fpsTimer >= 0.5) {
      displayFps = Math.round(fpsCounter / fpsTimer); fpsCounter = 0; fpsTimer = 0;
      if (gameStarted && autoQuality && qualityIdx > 0 && displayFps < 28) {
        lowFpsTicks++;
        if (lowFpsTicks >= 6) { applyQuality(0); ui.showToast('检测到帧率偏低，已自动切换【教室极速】模式提升流畅度'); }
      } else lowFpsTicks = 0;
    }

    if (comboDecay > 0) { comboDecay -= dt; if (comboDecay <= 0) comboCount = 0; }
    if (bridgeSys.basculeAnim) bridgeSys.basculeAnim.update(dt);
    env.update(dt, elapsedTime, WorldState.basculeOpenFraction, (open) => { if (bridgeSys.basculeAnim && !activeMission) bridgeSys.basculeAnim.setTarget(open); });
    interiors.update(elapsedTime);
    mpUpdate(dt);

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
      : { forward: !!keys['KeyW'], backward: !!keys['KeyS'], left: !!keys['KeyA'], right: !!keys['KeyD'], sprint: !!(keys['ShiftLeft'] || keys['ShiftRight'] || (wDoubleTapSprint && !playerState.vehicle)), jump: !!keys['Space'], brake: !!keys['Space'] };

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
      mpLocalSpeed = Math.abs(v.speed);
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
      mpLocalSpeed = actualSpd;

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
      speedKmh, coords: refPos, promptText, qualityLabel: qualityNames[qualityIdx], qualityIdx, autoQuality,
      cameraMode: playerState.cameraMode,
      stressActive: bridgeSys.isStressMode(), worldHours, timeLocked,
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
        qualityIdx, autoQuality, worldHours, timeLocked,
        mpConnected, mpRoomCode: mpRoom ? mpRoom.code : null, mpRemotePlayers: mpRemotePlayers.size,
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
    openCodex: () => ui.openCodexModal(),
    saveGame: () => callbacks.onSaveGame(),
    loadGame: () => callbacks.onLoadGame(),
    saveToSlot: (slotId) => callbacks.onSaveToSlot(slotId),
    loadSlot: (slotId) => callbacks.onLoadSlot(slotId),
    createSaveSlot: (name) => callbacks.onCreateSaveSlot(name),
    deleteSaveSlot: (slotId) => callbacks.onDeleteSaveSlot(slotId),
    getSaveSlots: () => callbacks.onGetSaveSlots(),
    exportSave: (slotId) => callbacks.onExportSave(slotId),
    importSave: (text, name) => callbacks.onImportSave(text, name),
    getSaveInfo: () => callbacks.onGetSaveInfo(),
    suicide: () => callbacks.onSuicide(),
    setQuality: (idx) => { if (Number.isInteger(idx) && idx >= 0 && idx <= 2) applyQuality(idx); },
    setAutoQuality: (on) => { autoQuality = !!on; },
    setTime: (hours) => callbacks.onSetTime(hours),
    adjustTime: (delta) => callbacks.onAdjustTime(delta),
    setTimeLocked: (locked) => { if (!!locked !== timeLocked) callbacks.onToggleTimeLock(); },
    getMultiplayerState: () => mpGetSnapshot(),
    mpConnect: () => callbacks.onMpOpen(),
    mpCreateRoom: (name) => callbacks.onMpCreateRoom(name),
    mpJoinRoom: (code, name) => callbacks.onMpJoinRoom(code, name),
    mpLeaveRoom: () => callbacks.onMpLeaveRoom(),
    mpRefreshRooms: () => callbacks.onMpRefreshRooms(),
    mpSendChat: (text) => callbacks.onMpSendChat(text),
    mpGetChat: () => mpChatLog.map((m) => ({ id: m.id, name: m.name, text: m.text, at: m.at }))
  };
})();
