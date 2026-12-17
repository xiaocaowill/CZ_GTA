// ============================================================================
// 07_characters_combat.js — Real GLB Soldier/Michelle Player & Killable NPCs
// ============================================================================

function findBoneEndsWith(root, suffix) {
  let found = null;
  root.traverse((o) => {
    if (!found && o.name && o.name.endsWith(suffix)) found = o;
  });
  return found;
}

function createPlayerGLBRig(assets) {
  const root = new THREE.Group();
  const model = THREE.SkeletonUtils.clone(assets.soldier.scene);
  // Soldier.glb faces -Z in Mixamo space; rotate PI so local +Z is forward
  model.rotation.y = Math.PI;
  model.scale.setScalar(1.0);

  let bodyMat = null;
  model.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
      if (o.material && o.material.name === 'VanguardBodyMat') {
        o.material = o.material.clone();
        bodyMat = o.material;
      }
    }
  });
  root.add(model);

  // Attach right-hand weapon anchor directly to Soldier's skeletal RightHand bone!
  const rightHandBone = findBoneEndsWith(model, 'RightHand');
  const weaponAnchor = new THREE.Group();
  if (rightHandBone) {
    weaponAnchor.position.set(0, 0.06, 0.04);
    weaponAnchor.rotation.set(Math.PI * 0.5, 0, 0);
    rightHandBone.add(weaponAnchor);
  } else {
    weaponAnchor.position.set(0.28, 1.15, 0.25);
    root.add(weaponAnchor);
  }

  // Deployable Parachute Canopy
  const parachuteGroup = new THREE.Group();
  const chuteDome = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65, side: THREE.DoubleSide })
  );
  chuteDome.scale.set(1.2, 0.7, 0.85);
  chuteDome.position.set(0, 3.6, 0);
  parachuteGroup.add(chuteDome);
  parachuteGroup.visible = false;
  root.add(parachuteGroup);

  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of assets.soldier.animations) {
    actions[clip.name] = mixer.clipAction(clip);
  }
  let activeAction = actions.Idle || Object.values(actions)[0];
  if (activeAction) activeAction.play();

  const fadeTo = (name, dur = 0.16) => {
    const next = actions[name];
    if (!next || next === activeAction) return;
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (activeAction) activeAction.crossFadeTo(next, dur, true);
    activeAction = next;
  };

  return {
    root,
    model,
    weaponAnchor,
    parachuteGroup,
    applyOutfit(spec) {
      if (bodyMat) bodyMat.color.setHex(spec.tint || 0xffffff);
    },
    animate(speed, isAirborne, isSeated, dt, parachuteOpen = false) {
      parachuteGroup.visible = parachuteOpen;
      if (isSeated) {
        model.position.y = -0.35;
        fadeTo('Idle', 0.12);
      } else {
        model.position.y = 0;
        if (speed > 7.2) fadeTo('Run', 0.14);
        else if (speed > 0.35) fadeTo('Walk', 0.14);
        else fadeTo('Idle', 0.18);
      }
      mixer.update(dt);
    }
  };
}

function createFirstPersonRig() {
  const group = new THREE.Group();
  const matSleeve = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
  const matGlove = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65 });
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.28, 6, 10), matSleeve);
  armR.rotation.set(Math.PI * 0.5 - 0.18, 0, 0.18);
  armR.position.set(0.24, -0.22, -0.30);
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), matGlove);
  handR.position.set(0.21, -0.17, -0.45);
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.21, -0.15, -0.50);
  group.add(armR, handR, weaponMount);
  return { group, weaponMount, setSleeveColor: (hex) => matSleeve.color.setHex(hex === 0xffffff ? 0x1e293b : hex) };
}

// ============================================================================
// Killable GLB NPC System (36 Civilians, Dancers, Guides, Gangsters & Police)
// ============================================================================
function createNPCSystem(scene, assets, bridgeDefs, bridgeLore, worldSurface, onPlayerHit, onSpawnLoot, onKillEvent) {
  const npcRoot = new THREE.Group();
  npcRoot.name = 'NPCSystem';

  const guides = [];
  const allNPCs = []; // Every killable NPC (civilians, gangsters, police)
  const enemyTracers = [];

  const soldierAnims = assets.soldier.animations;
  const michelleAnims = assets.michelle.animations;

  const spawnGLBNPC = (cfg) => {
    const useMichelle = cfg.modelType === 'michelle';
    const src = useMichelle ? assets.michelle : assets.soldier;
    const meshRoot = THREE.SkeletonUtils.clone(src.scene);
    // Both Soldier.glb & Michelle.glb use Mixamo 0.01 root scale (~1.76m tall at scale 1.0)
    meshRoot.rotation.y = useMichelle ? 0 : Math.PI;
    meshRoot.scale.setScalar(1.0);

    meshRoot.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false; // huge FPS boost on classroom GPUs!
        o.receiveShadow = true;
        o.frustumCulled = true;
        if (cfg.tint && o.material && (o.material.name === 'VanguardBodyMat' || o.material.name === 'Ch03_Body')) {
          o.material = o.material.clone();
          o.material.color.setHex(cfg.tint);
        }
      }
    });

    const holder = new THREE.Group();
    const fallPivot = new THREE.Group();
    fallPivot.add(meshRoot);
    holder.add(fallPivot);

    const wy = worldSurface.sample(cfg.x, cfg.z).height;
    holder.position.set(cfg.x, wy, cfg.z);

    // Invisible capsule hitbox for fast raycasting & melee cleave
    const hitbox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 1.85, 6),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.y = 0.92;
    holder.add(hitbox);

    // Optional weapon in right hand for Gang/Police
    if (cfg.kind === 'gang' || cfg.kind === 'police') {
      const rh = findBoneEndsWith(meshRoot, 'RightHand');
      if (rh) {
        const gun = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.42), new THREE.MeshStandardMaterial({ color: 0x111827 }));
        gun.position.set(0, 0.06, 0.14);
        rh.add(gun);
      }
    }

    const mixer = new THREE.AnimationMixer(meshRoot);
    const actions = {};
    // Bind Walk/Idle/Run from Soldier (shared mixamorig skeleton!) or Michelle's SambaDance
    const clipPool = useMichelle ? [...michelleAnims, ...soldierAnims] : soldierAnims;
    for (const clip of clipPool) {
      if (!actions[clip.name]) actions[clip.name] = mixer.clipAction(clip);
    }

    const startClip = cfg.dance ? (actions.SambaDance || actions.Idle) : (actions.Walk || actions.Idle);
    if (startClip) startClip.play();

    npcRoot.add(holder);

    const npc = {
      id: cfg.id,
      name: cfg.name || '城市行人',
      kind: cfg.kind, // 'civilian' | 'gang' | 'police'
      missionTag: cfg.missionTag || null,
      holder,
      fallPivot,
      hitbox,
      mixer,
      actions,
      currentClip: startClip,
      hp: cfg.hp || 100,
      maxHp: cfg.hp || 100,
      alive: true,
      deathTimer: 0,
      respawnDelay: cfg.respawnDelay || 18,
      fallAngle: 0,
      knockVel: new THREE.Vector3(),
      waypoints: cfg.waypoints || [[cfg.x, cfg.z], [cfg.x + 14, cfg.z + 10]],
      wpIdx: 1,
      home: [cfg.x, wy, cfg.z],
      speed: cfg.speed || 1.85,
      panicTimer: 0,
      fireCooldown: 0.8 + Math.random(),
      dance: !!cfg.dance,
      animAcc: Math.random() * 0.04
    };
    hitbox.userData = { npc };
    allNPCs.push(npc);
    return npc;
  };

  // 1. 10 Bridge Tour Guides at Bridgeheads (friendly, indestructible guides)
  bridgeLore.forEach((bl, idx) => {
    const bDef = bridgeDefs.find((b) => b.id === bl.id);
    if (!bDef) return;
    const gRoot = new THREE.Group();
    const model = THREE.SkeletonUtils.clone(assets.soldier.scene);
    model.rotation.y = Math.PI;
    model.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    const [px, py, pz] = bDef.pavilionPos;
    gRoot.position.set(px, py, pz);
    gRoot.rotation.y = Math.atan2(-px, -pz);
    gRoot.add(model);

    // Floating Nameplate
    const c = document.createElement('canvas'); c.width = 320; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(15,23,42,0.88)'; ctx.fillRect(4, 4, 312, 56);
    ctx.strokeStyle = bl.mentorColor; ctx.lineWidth = 3; ctx.strokeRect(4, 4, 312, 56);
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 21px "Microsoft YaHei",sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`${bl.mentorName} · ${bDef.id} 导览`, 160, 40);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
    sp.scale.set(2.9, 0.58, 1); sp.position.y = 2.25;
    gRoot.add(sp);

    const mixer = new THREE.AnimationMixer(model);
    const idle = assets.soldier.animations.find((a) => a.name === 'Idle');
    if (idle) mixer.clipAction(idle).play();

    npcRoot.add(gRoot);
    guides.push({ id: bl.id, name: bl.mentorName, root: gRoot, pos: gRoot.position, mixer });
  });

  // 2. 24 Killable City/Beach/Plaza Civilians (Michelle & Soldier models at real 1.76m scale!)
  const civLoops = [
    [[-6, 17], [6, 17], [6, 10], [-6, 10]],
    [[-16, 14], [16, 14], [16, -12], [-16, -12]],
    [[-26, -24], [26, -24], [26, 24], [-26, 24]],
    [[-85, 312], [85, 312], [85, 295], [-85, 295]]
  ];
  const civTints = [0xffffff, 0x38bdf8, 0xf43f5e, 0xfbbf24, 0x34d399, 0xa855f7];
  for (let i = 0; i < 24; i++) {
    const loop = civLoops[i % civLoops.length];
    const p0 = loop[i % loop.length];
    spawnGLBNPC({
      id: `civ_${i}`,
      name: i % 2 === 0 ? '都市市民' : '桥梁研学学生',
      kind: 'civilian',
      modelType: i % 2 === 0 ? 'michelle' : 'soldier',
      tint: civTints[i % civTints.length],
      x: i < 4 ? (i - 1.5) * 2.2 : p0[0] + (i % 3) * 1.4,
      z: i < 4 ? 17 - (i % 2) * 2.5 : p0[1] + (i % 2) * 1.4,
      waypoints: loop,
      hp: 80,
      speed: 1.7 + (i % 3) * 0.25,
      dance: i >= 20 // 4 beach dancers!
    });
  }

  // 3. 10 Armed Syndicate Gangsters at Docks, Quarry & B8 Anchorage
  const gangSpots = [
    { tag: 'M1', x: -345, z: 595, count: 4 },
    { tag: 'M4', x: 780, z: -72, count: 3 },
    { tag: 'BZ2', x: -640, z: -560, count: 3 }
  ];
  gangSpots.forEach((gs) => {
    for (let i = 0; i < gs.count; i++) {
      const ang = (i / gs.count) * Math.PI * 2;
      const gx = gs.x + Math.cos(ang) * 7.5;
      const gz = gs.z + Math.sin(ang) * 7.5;
      spawnGLBNPC({
        id: `gang_${gs.tag}_${i}`,
        name: '武装团伙成员',
        kind: 'gang',
        missionTag: gs.tag,
        modelType: 'soldier',
        tint: 0xb91c1c,
        x: gx, z: gz,
        waypoints: [[gx, gz], [gx + 4, gz - 4]],
        hp: 130,
        speed: 3.4,
        respawnDelay: 30
      });
    }
  });

  // 4. 4 SWAT/Police Combat Officers (activate & chase when wantedStars >= 1!)
  for (let i = 0; i < 4; i++) {
    const px = (i % 2 === 0 ? -1 : 1) * 45;
    const pz = (i < 2 ? -1 : 1) * 45;
    spawnGLBNPC({
      id: `pol_${i}`,
      name: '特警战斗员',
      kind: 'police',
      modelType: 'soldier',
      tint: 0x1d4ed8,
      x: px, z: pz,
      hp: 140,
      speed: 5.2,
      respawnDelay: 14
    });
  }

  scene.add(npcRoot);

  const playClip = (npc, clipName) => {
    const c = npc.actions[clipName];
    if (!c || c === npc.currentClip) return;
    c.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (npc.currentClip) npc.currentClip.crossFadeTo(c, 0.15, true);
    npc.currentClip = c;
  };

  const damageNPC = (npc, dmg, knockDir, isBlade = false) => {
    if (!npc || !npc.alive) return false;
    npc.hp -= dmg;
    if (npc.kind === 'civilian') npc.panicTimer = 6.0;
    if (knockDir) {
      npc.knockVel.copy(knockDir).multiplyScalar(isBlade ? 9.5 : 6.0);
      npc.knockVel.y = isBlade ? 4.2 : 2.6;
    }

    if (npc.hp <= 0) {
      npc.alive = false;
      npc.deathTimer = npc.respawnDelay;
      npc.hitbox.visible = false;
      if (npc.currentClip) npc.currentClip.stop();
      if (onSpawnLoot) {
        onSpawnLoot(npc.holder.position.clone(), npc.kind === 'civilian' ? 350 : 850, Math.random() < 0.45);
      }
      if (onKillEvent) onKillEvent(npc);
      return true;
    }
    return false;
  };

  const spawnEnemyTracer = (p0, p1) => {
    const geo = new THREE.BufferGeometry().setFromPoints([p0, p1]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xf43f5e }));
    npcRoot.add(line);
    enemyTracers.push({ line, life: 0.08 });
  };

  const update = (dt, time, playerPos, wantedStars) => {
    for (let i = enemyTracers.length - 1; i >= 0; i--) {
      enemyTracers[i].life -= dt;
      if (enemyTracers[i].life <= 0) {
        npcRoot.remove(enemyTracers[i].line);
        enemyTracers[i].line.geometry.dispose();
        enemyTracers.splice(i, 1);
      }
    }

    for (const g of guides) {
      const d = Math.hypot(g.pos.x - playerPos.x, g.pos.z - playerPos.z);
      g.root.visible = d < 95;
      if (g.root.visible) {
        if (d < 12) g.root.rotation.y = Math.atan2(playerPos.x - g.pos.x, playerPos.z - g.pos.z);
        g.mixer.update(dt);
      }
    }

    for (const n of allNPCs) {
      if (!n.alive) {
        // Knockback & collapse animation
        if (n.fallAngle > -Math.PI * 0.48) {
          n.fallAngle = Math.max(-Math.PI * 0.5, n.fallAngle - 6.8 * dt);
          n.fallPivot.rotation.x = n.fallAngle;
        }
        if (n.knockVel.lengthSq() > 0.05) {
          n.holder.position.addScaledVector(n.knockVel, dt);
          n.knockVel.multiplyScalar(Math.max(0, 1 - 6.0 * dt));
          const gh = worldSurface.sample(n.holder.position.x, n.holder.position.z).height;
          if (n.holder.position.y < gh) { n.holder.position.y = gh; n.knockVel.y = 0; }
        }
        n.deathTimer -= dt;
        if (n.deathTimer <= 0) {
          n.alive = true; n.hp = n.maxHp; n.fallAngle = 0; n.fallPivot.rotation.x = 0;
          n.hitbox.visible = true; n.knockVel.set(0, 0, 0);
          n.holder.position.set(n.home[0], n.home[1], n.home[2]);
          playClip(n, n.dance ? 'SambaDance' : 'Walk');
        }
        continue;
      }

      const pos = n.holder.position;
      const dist = Math.hypot(pos.x - playerPos.x, pos.z - playerPos.z);
      // Police only pursue & render when wantedStars > 0
      if (n.kind === 'police' && wantedStars <= 0) {
        n.holder.visible = false;
        continue;
      }
      n.holder.visible = dist < 95;

      // Police & Gangster Combat AI
      if ((n.kind === 'gang' || (n.kind === 'police' && wantedStars > 0)) && dist < 52) {
        const dx = playerPos.x - pos.x, dz = playerPos.z - pos.z;
        n.holder.rotation.y = Math.atan2(dx, dz);
        if (dist > 14) {
          const nx = pos.x + (dx / dist) * n.speed * dt;
          const nz = pos.z + (dz / dist) * n.speed * dt;
          const surf = worldSurface.sample(nx, nz);
          if (!surf.isWater) pos.set(nx, surf.height, nz);
          playClip(n, 'Run');
        } else {
          playClip(n, 'Idle');
        }
        n.fireCooldown -= dt;
        if (n.fireCooldown <= 0 && dist < 44) {
          n.fireCooldown = n.kind === 'police' ? Math.max(0.45, 1.3 - wantedStars * 0.15) : 1.15;
          spawnEnemyTracer(new THREE.Vector3(pos.x, pos.y + 1.4, pos.z), new THREE.Vector3(playerPos.x, playerPos.y + 1.1, playerPos.z));
          if (onPlayerHit && Math.random() < 0.55) onPlayerHit(n.kind === 'police' ? 7 : 6);
        }
      } else if (!n.dance) {
        // Civilian Patrol / Panic Flee
        if (n.panicTimer > 0) n.panicTimer -= dt;
        const target = n.waypoints[n.wpIdx];
        const dx = target[0] - pos.x, dz = target[1] - pos.z, dWp = Math.hypot(dx, dz);
        const spd = n.panicTimer > 0 ? n.speed * 2.5 : n.speed;
        if (dWp < 1.2) {
          n.wpIdx = (n.wpIdx + 1) % n.waypoints.length;
        } else {
          const nx = pos.x + (dx / dWp) * spd * dt;
          const nz = pos.z + (dz / dWp) * spd * dt;
          const surf = worldSurface.sample(nx, nz);
          if (!surf.isWater) pos.set(nx, surf.height, nz);
          n.holder.rotation.y = Math.atan2(dx, dz);
        }
        if (n.holder.visible) playClip(n, n.panicTimer > 0 ? 'Run' : 'Walk');
      }

      if (n.holder.visible) {
        n.animAcc += dt;
        if (dist < 45 || n.animAcc >= 0.05) {
          n.mixer.update(dist < 45 ? dt : n.animAcc);
          n.animAcc = 0;
        }
      }
    }
  };

  return {
    guides,
    allNPCs,
    damageNPC,
    triggerPanic(pos, rad = 45) {
      for (const n of allNPCs) {
        if (n.alive && n.kind === 'civilian' && Math.hypot(n.holder.position.x - pos.x, n.holder.position.z - pos.z) < rad) {
          n.panicTimer = 6.0;
        }
      }
    },
    getNearbyGuide(pos, maxDist = 5.5) {
      let best = null, bestD = maxDist;
      for (const g of guides) {
        const d = Math.hypot(g.pos.x - pos.x, g.pos.z - pos.z);
        if (d < bestD) { bestD = d; best = g; }
      }
      return best;
    },
    update
  };
}

window.BridgeCharacters = {
  createPlayerGLBRig,
  createFirstPersonRig,
  createNPCSystem
};
