// ============================================================================
// 09_weapons_fx.js — Katana Slash & [Q] Dash-Slash, Guns, Heli Missiles & Loot
// ============================================================================

function buildWeaponModel(id) {
  const g = new THREE.Group();
  const matMetal = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.35, metalness: 0.78 });
  const matSteel = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.88 });
  const matKatanaEdge = new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 0.7, metalness: 0.9, roughness: 0.15 });
  const matWood = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 });
  const matOlive = new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.6 });

  if (id === 'katana') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.26, 8), matMetal);
    hilt.rotation.x = Math.PI * 0.5; hilt.position.z = -0.05;
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.018, 10), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8 }));
    guard.rotation.x = Math.PI * 0.5; guard.position.z = -0.18;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.045, 0.96), matKatanaEdge);
    blade.position.z = -0.68;
    g.add(hilt, guard, blade);
  } else if (id === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, 0.26), matMetal); slide.position.set(0, 0.04, -0.10);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.14, 0.07), matMetal); grip.position.set(0, -0.04, 0); grip.rotation.x = 0.22;
    g.add(slide, grip);
  } else if (id === 'shotgun') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.09, 0.56), matMetal); body.position.set(0, 0.04, -0.22);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.48, 8), matSteel); barrel.rotation.x = Math.PI * 0.5; barrel.position.set(0, 0.06, -0.58);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.28), matWood); stock.position.set(0, 0.0, 0.14);
    g.add(body, barrel, stock);
  } else if (id === 'smg') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.09, 0.42), matMetal); body.position.set(0, 0.04, -0.15);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.18, 0.05), matMetal); mag.position.set(0, -0.08, -0.18); mag.rotation.x = -0.18;
    g.add(body, mag);
  } else if (id === 'rifle') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.095, 0.62), matMetal); body.position.set(0, 0.04, -0.22);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 8), matSteel); barrel.rotation.x = Math.PI * 0.5; barrel.position.set(0, 0.05, -0.64);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.07), matMetal); mag.position.set(0, -0.07, -0.22); mag.rotation.x = -0.2;
    g.add(body, barrel, mag);
  } else if (id === 'sniper') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.75), matOlive); body.position.set(0, 0.03, -0.25);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.55, 8), matMetal); barrel.rotation.x = Math.PI * 0.5; barrel.position.set(0, 0.05, -0.85);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.30, 10), matMetal); scope.rotation.x = Math.PI * 0.5; scope.position.set(0, 0.11, -0.26);
    g.add(body, barrel, scope);
  } else if (id === 'rpg') {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.15, 12), matOlive); tube.rotation.x = Math.PI * 0.5; tube.position.set(0, 0.06, -0.25);
    const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.28, 10), matWood); warhead.rotation.x = -Math.PI * 0.5; warhead.position.set(0, 0.06, -0.92);
    g.add(tube, warhead);
  }
  return g;
}

function createWeaponsSystem(scene, audio, worldSurface, npcSys, indoorTargets, onCashGain, onWantedDelta, onPlayerHeal, onTargetDestroyed) {
  const { WEAPONS_DATA } = window.BridgeLore;
  const root = new THREE.Group();
  root.name = 'WeaponsFX';
  scene.add(root);

  const raycaster = new THREE.Raycaster();
  const tracers = [], rockets = [], explosions = [], slashWaves = [], pickups = [];

  // 25 Destructible Red Explosive Barrels
  const barrels = [];
  const barrelGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.35, 12);
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.35 });
  const barrelCoords = [
    [-36, 4], [36, 4], [-36, -34], [36, -34], [-192, -260], [192, -260], [-192, 260], [192, 260],
    [-340, 588], [-352, 592], [-348, 604], [-635, -552], [514, -604], [168, 392], [192, 392],
    [765, 110], [795, 130], [775, 155] // 3 barrels/targets around B8 Strait for Heli Strike Mission!
  ];
  barrelCoords.forEach(([bx, bz], idx) => {
    const by = worldSurface.sample(bx, bz).height;
    const m = new THREE.Mesh(barrelGeo, barrelMat.clone());
    m.position.set(bx, by + 0.68, bz);
    m.userData = { isBarrel: true, hp: 40, idx };
    root.add(m);
    barrels.push(m);
  });

  // 3 Smuggler Target Boats/Trucks near B8 Strait for Chapter 3 Heli Strike
  const strikeTargets = [];
  [[730, 0, 100], [825, 0, 145], [780, 19.5, 120]].forEach(([tx, ty, tz], idx) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(6.5, 3.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.6 })
    );
    m.position.set(tx, ty + 1.6, tz);
    m.userData = { isStrikeTarget: true, idx };
    root.add(m);
    strikeTargets.push(m);
  });

  const spawnPickup = (pos, cashVal, isHealOrb) => {
    const m = new THREE.Mesh(
      isHealOrb ? new THREE.OctahedronGeometry(0.38, 0) : new THREE.BoxGeometry(0.45, 0.22, 0.28),
      new THREE.MeshBasicMaterial({ color: isHealOrb ? 0x38bdf8 : 0x22c55e })
    );
    m.position.set(pos.x, pos.y + 0.55, pos.z);
    root.add(m);
    pickups.push({ mesh: m, cashVal, isHealOrb, life: 35 });
  };

  const spawnTracer = (p0, p1, colorHex = 0xfef08a) => {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([p0, p1]), new THREE.LineBasicMaterial({ color: colorHex }));
    root.add(line);
    tracers.push({ line, life: 0.08 });
  };

  const spawnSlashWave = (pos, yaw, radius = 3.8, colorHex = 0x22d3ee) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.45, radius, 16, 1, -Math.PI * 0.45, Math.PI * 0.9),
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI * 0.5;
    ring.rotation.z = yaw - Math.PI * 0.5;
    ring.position.set(pos.x, pos.y + 1.1, pos.z);
    root.add(ring);
    slashWaves.push({ mesh: ring, life: 0.22, maxLife: 0.22 });
  };

  const triggerExplosion = (pos, radius = 15) => {
    audio.playExplosion();
    npcSys.triggerPanic(pos, 55);
    if (onWantedDelta) onWantedDelta(1);

    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 })
    );
    sphere.position.copy(pos);
    root.add(sphere);
    explosions.push({ mesh: sphere, life: 0.45, maxR: radius * 0.78 });

    for (const b of barrels) {
      if (b.visible && b.position.distanceTo(pos) < radius) {
        b.visible = false;
        setTimeout(() => { b.visible = true; b.userData.hp = 40; }, 22000);
        if (onCashGain) onCashGain(250, '引爆油桶 (+$250)');
      }
    }
    for (const st of strikeTargets) {
      if (st.visible && st.position.distanceTo(pos) < radius + 4) {
        st.visible = false;
        if (onTargetDestroyed) onTargetDestroyed(st);
        if (onCashGain) onCashGain(1200, '摧毁走私目标 (+$1,200)');
      }
    }
    for (const n of npcSys.allNPCs) {
      if (!n.alive) continue;
      const d = n.holder.position.distanceTo(pos);
      if (d < radius) {
        const dir = n.holder.position.clone().sub(pos).normalize();
        npcSys.damageNPC(n, 260, dir, true);
      }
    }
  };

  let lastFireTime = 0, lastDashTime = -10;

  const performKatanaSlash = (playerPos, yaw, isDash = false, nowTime = 0) => {
    if (isDash) {
      if (nowTime - lastDashTime < 3.0) return false;
      lastDashTime = nowTime;
      audio.playDashSlash();
    } else {
      audio.playKatanaSlash();
    }
    const range = isDash ? 9.5 : 4.2;
    const dmg = isDash ? 220 : 120;
    spawnSlashWave(playerPos, yaw, isDash ? 5.2 : 3.8, isDash ? 0x38bdf8 : 0x67e8f9);
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);

    let hitAny = false;
    for (const n of npcSys.allNPCs) {
      if (!n.alive) continue;
      const dx = n.holder.position.x - playerPos.x, dz = n.holder.position.z - playerPos.z;
      const d = Math.hypot(dx, dz);
      if (d <= range) {
        const dot = (dx * fx + dz * fz) / Math.max(0.01, d);
        if (d < 2.2 || dot > 0.15) {
          npcSys.damageNPC(n, dmg, new THREE.Vector3(fx, 0, fz), true);
          hitAny = true;
        }
      }
    }
    for (const b of barrels) {
      if (b.visible && b.position.distanceTo(playerPos) < range) {
        b.visible = false;
        triggerExplosion(b.position.clone(), 12);
      }
    }
    if (hitAny && onWantedDelta && Math.random() < 0.4) onWantedDelta(1);
    return true;
  };

  const fire = (weaponId, originPos, aimDir, nowTime, playerPos, playerYaw) => {
    const wSpec = WEAPONS_DATA.find((w) => w.id === weaponId);
    if (!wSpec) return false;
    if (nowTime - lastFireTime < wSpec.rate) return false;
    lastFireTime = nowTime;

    if (wSpec.type === 'katana') {
      return performKatanaSlash(playerPos, playerYaw, false, nowTime);
    }

    audio.playGunshot(wSpec.type);

    if (wSpec.type === 'rpg') {
      const rMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.55, 8),
        new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.2 })
      );
      rMesh.position.copy(originPos).addScaledVector(aimDir, 1.4);
      rMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aimDir);
      root.add(rMesh);
      rockets.push({ mesh: rMesh, dir: aimDir.clone(), speed: 72, life: 4.5 });
      return true;
    }

    const shootables = [...barrels, ...indoorTargets, ...strikeTargets];
    for (const n of npcSys.allNPCs) { if (n.alive) shootables.push(n.hitbox); }

    const pellets = wSpec.type === 'shotgun' ? 6 : 1;
    for (let p = 0; p < pellets; p++) {
      const dir = aimDir.clone();
      if (pellets > 1) {
        dir.x += (Math.random() - 0.5) * 0.14;
        dir.y += (Math.random() - 0.5) * 0.10;
        dir.z += (Math.random() - 0.5) * 0.14;
        dir.normalize();
      }
      raycaster.set(originPos, dir);
      raycaster.far = wSpec.range;
      const hits = raycaster.intersectObjects(shootables, false);
      const endPt = hits.length > 0 ? hits[0].point : originPos.clone().addScaledVector(dir, Math.min(95, wSpec.range));
      spawnTracer(originPos.clone().addScaledVector(dir, 0.8).add(new THREE.Vector3(0, -0.1, 0)), endPt);

      if (hits.length > 0) {
        const obj = hits[0].object;
        if (obj.userData.isRangeTarget) {
          audio.playCash();
          if (onCashGain) onCashGain(150, '室内靶场十环！(+$150)');
        } else if (obj.userData.isBarrel && obj.visible) {
          obj.userData.hp -= wSpec.damage;
          if (obj.userData.hp <= 0) {
            obj.visible = false;
            triggerExplosion(obj.position.clone(), 12);
            setTimeout(() => { obj.visible = true; obj.userData.hp = 40; }, 22000);
          }
        } else if (obj.userData.npc) {
          npcSys.damageNPC(obj.userData.npc, wSpec.damage, dir, false);
          if (obj.userData.npc.kind === 'civilian' && onWantedDelta && Math.random() < 0.45) onWantedDelta(1);
        }
      }
    }
    npcSys.triggerPanic(originPos, 35);
    return true;
  };

  const fireHeliWeapon = (isMissile, originPos, aimDir, nowTime) => {
    if (nowTime - lastFireTime < (isMissile ? 0.55 : 0.11)) return;
    lastFireTime = nowTime;
    audio.playGunshot(isMissile ? 'missile' : 'rifle');
    if (isMissile) {
      const rMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 0.8, 8),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 1.4 })
      );
      rMesh.position.copy(originPos).addScaledVector(aimDir, 2.0);
      rMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aimDir);
      root.add(rMesh);
      rockets.push({ mesh: rMesh, dir: aimDir.clone(), speed: 95, life: 4.5 });
    } else {
      const shootables = [...barrels, ...strikeTargets];
      for (const n of npcSys.allNPCs) { if (n.alive) shootables.push(n.hitbox); }
      raycaster.set(originPos, aimDir); raycaster.far = 360;
      const hits = raycaster.intersectObjects(shootables, false);
      const endPt = hits.length > 0 ? hits[0].point : originPos.clone().addScaledVector(aimDir, 150);
      spawnTracer(originPos, endPt, 0xfbbf24);
      if (hits.length > 0) triggerExplosion(hits[0].point, 9);
    }
  };

  const update = (dt, time, playerPos, vehicle) => {
    for (let i = tracers.length - 1; i >= 0; i--) {
      tracers[i].life -= dt;
      if (tracers[i].life <= 0) { root.remove(tracers[i].line); tracers[i].line.geometry.dispose(); tracers.splice(i, 1); }
    }
    for (let i = slashWaves.length - 1; i >= 0; i--) {
      const sw = slashWaves[i]; sw.life -= dt;
      const p = 1 - sw.life / sw.maxLife;
      sw.mesh.scale.setScalar(0.7 + p * 0.7);
      sw.mesh.material.opacity = Math.max(0, 1 - p);
      if (sw.life <= 0) { root.remove(sw.mesh); sw.mesh.geometry.dispose(); slashWaves.splice(i, 1); }
    }
    for (let i = explosions.length - 1; i >= 0; i--) {
      const ex = explosions[i]; ex.life -= dt;
      const p = 1 - ex.life / 0.45;
      ex.mesh.scale.setScalar(1 + p * ex.maxR);
      ex.mesh.material.opacity = Math.max(0, 1 - p);
      if (ex.life <= 0) { root.remove(ex.mesh); explosions.splice(i, 1); }
    }
    for (let i = rockets.length - 1; i >= 0; i--) {
      const rk = rockets[i]; rk.life -= dt;
      rk.mesh.position.addScaledVector(rk.dir, rk.speed * dt);
      const surf = worldSurface.sample(rk.mesh.position.x, rk.mesh.position.z);
      let hitTarget = false;
      for (const st of strikeTargets) { if (st.visible && st.position.distanceTo(rk.mesh.position) < 6.5) hitTarget = true; }
      if (hitTarget || rk.mesh.position.y <= surf.height + 0.5 || rk.life <= 0) {
        const imp = rk.mesh.position.clone();
        root.remove(rk.mesh); rockets.splice(i, 1);
        triggerExplosion(imp, 16);
      }
    }

    // Magnetic Pickups (Cash & Heal/Armor Orbs)
    for (let i = pickups.length - 1; i >= 0; i--) {
      const pk = pickups[i];
      pk.life -= dt;
      pk.mesh.rotation.y = time * 3.0;
      const d = pk.mesh.position.distanceTo(playerPos);
      if (d < 4.5) {
        if (pk.isHealOrb && onPlayerHeal) onPlayerHeal(25);
        else if (onCashGain) onCashGain(pk.cashVal, `拾取战利品 +$${pk.cashVal}`);
        root.remove(pk.mesh); pickups.splice(i, 1);
        continue;
      }
      if (pk.life <= 0) { root.remove(pk.mesh); pickups.splice(i, 1); }
    }

    // High-Speed Vehicle Roadkill Check!
    if (vehicle && Math.abs(vehicle.speed) > 8.5 && !vehicle.spec.isHelicopter) {
      const dir = new THREE.Vector3(Math.sin(vehicle.yaw), 0, Math.cos(vehicle.yaw));
      for (const n of npcSys.allNPCs) {
        if (!n.alive) continue;
        if (Math.hypot(n.holder.position.x - vehicle.pos.x, n.holder.position.z - vehicle.pos.z) < 2.6 && Math.abs(n.holder.position.y - vehicle.pos.y) < 2.2) {
          npcSys.damageNPC(n, 200, dir, true);
          if (onWantedDelta) onWantedDelta(1);
        }
      }
    }
  };

  return {
    fire, performKatanaSlash, fireHeliWeapon, spawnPickup, update, strikeTargets,
    getDashCooldownLeft: (nowTime) => Math.max(0, 3.0 - (nowTime - lastDashTime))
  };
}

window.BridgeWeapons = { buildWeaponModel, createWeaponsSystem };
