// ============================================================================
// 01_core.js — Offline GLB/Texture Loader, Geometry Merger, PBR Materials & SFX
// ============================================================================

function b64ToArrayBuffer(b64) {
  const bin = atob(b64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

async function loadOfflineAssets(onStatus) {
  const assets = window.__GAME_ASSETS__ || {};
  const gltfLoader = new THREE.GLTFLoader();
  const dracoLoader = new THREE.DRACOLoader();
  dracoLoader.setDecoderConfig({ type: 'js' });
  dracoLoader.setDecoderPath('');
  gltfLoader.setDRACOLoader(dracoLoader);

  const parseGLB = (b64) => new Promise((resolve, reject) => {
    const buf = b64ToArrayBuffer(b64);
    gltfLoader.parse(buf, '', resolve, reject);
  });

  if (onStatus) onStatus('正在离线解析高精度 3D 人物骨架 (Soldier.glb)...', 22);
  const soldier = await parseGLB(assets.soldierB64);

  if (onStatus) onStatus('正在离线解析市民与海滩角色 (Michelle.glb)...', 46);
  const michelle = await parseGLB(assets.michelleB64);

  if (onStatus) onStatus('正在离线解码法拉利 458 超跑 (ferrari.glb)...', 70);
  const ferrari = await parseGLB(assets.ferrariB64);

  if (onStatus) onStatus('正在加载法线海浪贴图与 PBR 环境反射...', 86);
  const waterNormals = await new Promise((resolve) => {
    const tex = new THREE.TextureLoader().load(assets.waterNormalsDataUri, () => resolve(tex), undefined, () => resolve(tex));
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(36, 36);
  });

  return { soldier, michelle, ferrari, waterNormals };
}

const MathUtilsEx = {
  clamp: (v, min, max) => (v < min ? min : (v > max ? max : v)),
  lerp: (a, b, t) => a + (b - a) * t,
  cosineEase: (a, b, t) => {
    const ct = MathUtilsEx.clamp(t, 0, 1);
    return a + (b - a) * (1 - Math.cos(Math.PI * ct)) * 0.5;
  },
  wrapAngle: (a) => {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  },
  hash2D: (ix, iz) => {
    const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  },
  noise2D: (x, z) => {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
    const a = MathUtilsEx.hash2D(ix, iz), b = MathUtilsEx.hash2D(ix + 1, iz);
    const c = MathUtilsEx.hash2D(ix, iz + 1), d = MathUtilsEx.hash2D(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  },
  fbm2D: (x, z, octaves = 4) => {
    let val = 0, amp = 0.5, freq = 1.0, norm = 0;
    for (let i = 0; i < octaves; i++) {
      val += amp * MathUtilsEx.noise2D(x * freq, z * freq);
      norm += amp; amp *= 0.5; freq *= 2.04;
    }
    return val / norm;
  }
};

function mergeGeometries(geometries) {
  const valid = [];
  for (let i = 0; i < geometries.length; i++) {
    const g = geometries[i];
    if (!g || !g.attributes || !g.attributes.position) continue;
    const nonIdx = g.index ? g.toNonIndexed() : g;
    if (!nonIdx.attributes.normal) nonIdx.computeVertexNormals();
    valid.push(nonIdx);
  }
  if (valid.length === 0) return new THREE.BufferGeometry();

  let totalVerts = 0, hasUV = true, anyColor = false;
  for (let i = 0; i < valid.length; i++) {
    totalVerts += valid[i].attributes.position.count;
    if (!valid[i].attributes.uv) hasUV = false;
    if (valid[i].attributes.color) anyColor = true;
  }

  const posArr = new Float32Array(totalVerts * 3);
  const normArr = new Float32Array(totalVerts * 3);
  const uvArr = hasUV ? new Float32Array(totalVerts * 2) : null;
  const colArr = anyColor ? new Float32Array(totalVerts * 3) : null;

  let vOffset = 0;
  for (let i = 0; i < valid.length; i++) {
    const g = valid[i];
    const count = g.attributes.position.count;
    posArr.set(g.attributes.position.array, vOffset * 3);
    normArr.set(g.attributes.normal.array, vOffset * 3);
    if (uvArr && g.attributes.uv) uvArr.set(g.attributes.uv.array, vOffset * 2);
    if (colArr) {
      if (g.attributes.color) colArr.set(g.attributes.color.array, vOffset * 3);
      else colArr.fill(1, vOffset * 3, (vOffset + count) * 3);
    }
    vOffset += count;
    if (g !== geometries[i]) g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  if (uvArr) merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  if (colArr) merged.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  merged.computeBoundingSphere();
  merged.computeBoundingBox();

  for (let i = 0; i < geometries.length; i++) {
    if (geometries[i] && geometries[i].dispose) geometries[i].dispose();
  }
  return merged;
}

let _scratch = null;
function getScratch() {
  if (!_scratch) {
    _scratch = {
      mat4: new THREE.Matrix4(), quat: new THREE.Quaternion(), euler: new THREE.Euler(),
      pos: new THREE.Vector3(), scale: new THREE.Vector3(1, 1, 1),
      upAxis: new THREE.Vector3(0, 1, 0), dir: new THREE.Vector3()
    };
  }
  return _scratch;
}

function transformGeom(geom, px, py, pz, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const s = getScratch();
  s.euler.set(rx, ry, rz);
  s.quat.setFromEuler(s.euler);
  s.pos.set(px, py, pz);
  s.scale.set(sx, sy, sz);
  s.mat4.compose(s.pos, s.quat, s.scale);
  geom.applyMatrix4(s.mat4);
  return geom;
}

function addBoxPart(list, w, h, d, px, py, pz, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  transformGeom(g, px, py, pz, rx, ry, rz);
  list.push(g);
  return g;
}

function addCylinderPart(list, rt, rb, h, segs, px, py, pz, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs);
  transformGeom(g, px, py, pz, rx, ry, rz);
  list.push(g);
  return g;
}

function addBeamBetween(list, x1, y1, z1, x2, y2, z2, width, depth, radial = false, segs = 8) {
  const s = getScratch();
  s.dir.set(x2 - x1, y2 - y1, z2 - z1);
  const len = s.dir.length();
  if (len < 0.001) return null;
  s.dir.normalize();
  const g = radial
    ? new THREE.CylinderGeometry(width * 0.5, width * 0.5, len, segs)
    : new THREE.BoxGeometry(width, len, depth);
  s.quat.setFromUnitVectors(s.upAxis, s.dir);
  s.pos.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
  s.scale.set(1, 1, 1);
  s.mat4.compose(s.pos, s.quat, s.scale);
  g.applyMatrix4(s.mat4);
  list.push(g);
  return g;
}

function createRoundedExtrude(points2D, depth, bevelSize = 0.14) {
  const shape = new THREE.Shape();
  shape.moveTo(points2D[0][0], points2D[0][1]);
  for (let i = 1; i < points2D.length; i++) shape.lineTo(points2D[i][0], points2D[i][1]);
  shape.closePath();
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevelSize > 0, bevelThickness: bevelSize, bevelSize, bevelSegments: 2, curveSegments: 6
  });
  geom.translate(0, 0, -depth * 0.5);
  return geom;
}

// Web Audio SFX Synthesizer
class AudioSynth {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.lastStepTime = 0;
    this.lastSirenTime = 0;
  }
  ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }
  playTone(freq, dur = 0.14, type = 'sine', vol = 0.1, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(now); osc.stop(now + dur + 0.02);
  }
  playNoiseBurst(dur = 0.16, cutoff = 1400, vol = 0.14) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const n = Math.max(256, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.4));
    const src = ctx.createBufferSource(); src.buffer = buf;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = cutoff;
    const gain = ctx.createGain(); gain.gain.value = vol;
    src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    src.start();
  }
  playFootstep(sprint = false) {
    const nowMs = performance.now();
    if (nowMs - this.lastStepTime < (sprint ? 250 : 390)) return;
    this.lastStepTime = nowMs;
    this.playTone(sprint ? 112 : 88, 0.05, 'triangle', 0.035);
  }
  playKatanaSlash() {
    this.playNoiseBurst(0.14, 3400, 0.16);
    this.playTone(540, 0.09, 'sawtooth', 0.06, 0);
    this.playTone(320, 0.10, 'triangle', 0.05, 0.04);
  }
  playDashSlash() {
    this.playNoiseBurst(0.24, 4200, 0.22);
    this.playTone(880, 0.14, 'sawtooth', 0.10, 0);
    this.playTone(440, 0.18, 'triangle', 0.09, 0.06);
  }
  playGunshot(kind) {
    if (kind === 'katana') { this.playKatanaSlash(); return; }
    if (kind === 'shotgun') { this.playNoiseBurst(0.24, 1800, 0.24); this.playTone(110, 0.14, 'sawtooth', 0.12); return; }
    if (kind === 'rpg' || kind === 'missile') { this.playNoiseBurst(0.32, 700, 0.20); this.playTone(95, 0.25, 'sawtooth', 0.12); return; }
    if (kind === 'sniper') { this.playNoiseBurst(0.22, 2600, 0.22); this.playTone(130, 0.16, 'square', 0.11); return; }
    if (kind === 'smg') { this.playNoiseBurst(0.07, 2400, 0.11); return; }
    if (kind === 'rifle') { this.playNoiseBurst(0.11, 2000, 0.15); this.playTone(150, 0.07, 'sawtooth', 0.06); return; }
    this.playNoiseBurst(0.10, 2200, 0.14); this.playTone(185, 0.06, 'triangle', 0.07);
  }
  playExplosion() {
    this.playNoiseBurst(0.65, 420, 0.32);
    this.playTone(62, 0.48, 'sawtooth', 0.18, 0);
    this.playTone(44, 0.55, 'sine', 0.20, 0.05);
  }
  playKillCombo(combo) {
    const f = 440 + Math.min(8, combo) * 65;
    this.playTone(f, 0.12, 'triangle', 0.11, 0);
    this.playTone(f * 1.25, 0.16, 'sine', 0.11, 0.06);
  }
  playCash() {
    this.playTone(880, 0.09, 'sine', 0.10, 0);
    this.playTone(1318.5, 0.18, 'triangle', 0.12, 0.07);
  }
  playSirenTick() {
    const nowMs = performance.now();
    if (nowMs - this.lastSirenTime < 900) return;
    this.lastSirenTime = nowMs;
    this.playTone(720, 0.26, 'sine', 0.04, 0);
    this.playTone(540, 0.26, 'sine', 0.04, 0.28);
  }
  playSuccess() {
    this.playTone(587.33, 0.12, 'triangle', 0.11, 0);
    this.playTone(783.99, 0.14, 'triangle', 0.11, 0.1);
    this.playTone(1046.5, 0.28, 'sine', 0.12, 0.2);
  }
  playError() { this.playTone(220, 0.18, 'sawtooth', 0.09, 0); }
  playHorn(heavy = false) {
    this.playTone(heavy ? 165 : 340, 0.25, 'sawtooth', 0.07, 0);
    this.playTone(heavy ? 208 : 425, 0.25, 'sawtooth', 0.06, 0);
  }
  playBasculeBell() {
    this.playTone(880, 0.18, 'sine', 0.08, 0);
    this.playTone(880, 0.18, 'sine', 0.08, 0.28);
  }
  playRaceGate() {
    this.playTone(740, 0.08, 'sine', 0.11, 0);
    this.playTone(987.77, 0.15, 'triangle', 0.12, 0.07);
  }
  updateEngine(active, speedKmh, isHeli = false) {
    if (this.muted || !active) {
      if (this.engineGain && this.ctx) this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      return;
    }
    const ctx = this.ensureCtx();
    if (!ctx) return;
    if (!this.engineOsc) {
      this.engineOsc = ctx.createOscillator();
      this.engineGain = ctx.createGain();
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 340;
      this.engineOsc.type = 'sawtooth'; this.engineOsc.frequency.value = 55;
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter); filter.connect(this.engineGain); this.engineGain.connect(ctx.destination);
      this.engineOsc.start();
    }
    const rpm = isHeli ? 42 + Math.min(28, Math.abs(speedKmh) * 0.2) : 52 + Math.min(135, Math.abs(speedKmh) * 1.15);
    this.engineOsc.frequency.setTargetAtTime(rpm, ctx.currentTime, 0.06);
    this.engineGain.gain.setTargetAtTime(0.028 + Math.min(0.032, Math.abs(speedKmh) * 0.00035), ctx.currentTime, 0.08);
  }
}

const BridgeSpeech = {
  enabled: true,
  speak(text) {
    if (!this.enabled || typeof window.speechSynthesis === 'undefined') return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'zh-CN'; u.rate = 1.06;
      window.speechSynthesis.speak(u);
    } catch (_) {}
  },
  stop() {
    if (typeof window.speechSynthesis !== 'undefined') {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }
};

// PMREM Sky Reflections & Procedural PBR Textures (NO expensive transmission materials!)
function createSkyEnvMap(renderer, mode = 'day') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  if (mode === 'day') {
    grad.addColorStop(0.0, '#1d4ed8'); grad.addColorStop(0.4, '#60a5fa');
    grad.addColorStop(0.5, '#e0f2fe'); grad.addColorStop(0.55, '#64748b'); grad.addColorStop(1.0, '#1e3a5f');
  } else if (mode === 'sunset') {
    grad.addColorStop(0.0, '#1e1b4b'); grad.addColorStop(0.38, '#be185d');
    grad.addColorStop(0.5, '#fdba74'); grad.addColorStop(0.56, '#475569'); grad.addColorStop(1.0, '#0f172a');
  } else {
    grad.addColorStop(0.0, '#020617'); grad.addColorStop(0.42, '#0f172a');
    grad.addColorStop(0.52, '#334155'); grad.addColorStop(1.0, '#020617');
  }
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 512, 256);
  const equirect = new THREE.CanvasTexture(c);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(equirect);
  equirect.dispose(); pmrem.dispose();
  return rt.texture;
}

function createProceduralTextures(maxAniso = 4) {
  const makeTex = (w, h, drawFn, repX = 1, repY = 1) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    drawFn(c.getContext('2d'), w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY); tex.anisotropy = maxAniso;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const asphalt = makeTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#2d333c'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 4500; i++) {
      const v = 40 + Math.floor(Math.random() * 24);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    ctx.fillStyle = '#f1f5f9'; ctx.fillRect(14, 0, 8, h); ctx.fillRect(w - 22, 0, 8, h);
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(w * 0.5 - 9, 0, 5, h); ctx.fillRect(w * 0.5 + 4, 0, 5, h);
    ctx.fillStyle = '#f1f5f9';
    for (let y = 16; y < h; y += 96) { ctx.fillRect(w * 0.26 - 3, y, 6, 48); ctx.fillRect(w * 0.74 - 3, y, 6, 48); }
  });

  const concrete = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#cbd5e1'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(100,116,139,0.28)'; ctx.lineWidth = 2;
    for (let x = 0; x <= w; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y <= h; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  }, 2, 2);

  const steel = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#5c7894'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(20,32,46,0.28)'; ctx.lineWidth = 2;
    for (let y = 0; y <= h; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  }, 2, 2);

  const grass = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#43824c'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3200; i++) {
      const g = 105 + Math.floor(Math.random() * 48);
      ctx.fillStyle = `rgb(${Math.floor(g * 0.52)},${g},${Math.floor(g * 0.56)})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 3);
    }
  }, 20, 20);

  const facade = makeTex(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#dce4ec'; ctx.fillRect(0, 0, w, h);
    const cols = 6, rows = 14, cw = w / cols, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const g = ctx.createLinearGradient(0, r * rh + 4, 0, (r + 1) * rh - 5);
        const warm = Math.random() > 0.72;
        g.addColorStop(0, warm ? '#fde68a' : '#7dd3fc');
        g.addColorStop(1, warm ? '#93c5fd' : '#2563eb');
        ctx.fillStyle = g;
        ctx.fillRect(c * cw + 4, r * rh + 5, cw - 8, rh - 10);
      }
    }
  });

  // Emissive window mask used at night: black walls, most windows lit warm/cool
  const windowLights = makeTex(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, w, h);
    const cols = 6, rows = 14, cw = w / cols, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (Math.random() > 0.48) continue; // roughly 48% lit, 52% dark
        const warm = Math.random() > 0.35;
        const g = ctx.createLinearGradient(0, r * rh + 4, 0, (r + 1) * rh - 5);
        g.addColorStop(0, warm ? '#fff1b8' : '#d7ecff');
        g.addColorStop(1, warm ? '#ffb347' : '#6fb3e8');
        ctx.fillStyle = g;
        ctx.fillRect(c * cw + 8, r * rh + 9, cw - 16, rh - 18);
      }
    }
  });

  const marble = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(148,163,184,0.32)'; ctx.lineWidth = 2;
    for (let x = 0; x <= w; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y <= h; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  }, 3, 3);

  const woodFloor = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#9a6b42'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      ctx.fillStyle = (y / 32) % 2 === 0 ? '#a8764b' : '#8d5f38';
      ctx.fillRect(0, y + 1, w, 30);
    }
  }, 2, 2);

  const sidewalk = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#cbd5e1'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(100,116,139,0.28)'; ctx.lineWidth = 2;
    for (let x = 0; x <= w; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y <= h; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  }, 4, 4);

  return { asphalt, concrete, steel, grass, facade, windowLights, marble, woodFloor, sidewalk };
}

function createSharedMaterials(textures) {
  const normal = {
    asphalt: new THREE.MeshStandardMaterial({ map: textures.asphalt, roughness: 0.88, metalness: 0.04 }),
    concrete: new THREE.MeshStandardMaterial({ map: textures.concrete, roughness: 0.78, metalness: 0.06 }),
    concreteDark: new THREE.MeshStandardMaterial({ map: textures.concrete, color: 0x94a3b8, roughness: 0.82, metalness: 0.08 }),
    steel: new THREE.MeshStandardMaterial({ map: textures.steel, color: 0x7694b0, roughness: 0.34, metalness: 0.68, envMapIntensity: 1.15 }),
    steelBright: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.78, envMapIntensity: 1.2 }),
    archBlue: new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.3, metalness: 0.55, envMapIntensity: 1.1 }),
    towerOrange: new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35, metalness: 0.42, envMapIntensity: 1.0 }),
    cableWhite: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.35 }),
    bearingRubber: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88, metalness: 0.1 }),
    travelerYellow: new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.48 }),
    sidewalk: new THREE.MeshStandardMaterial({ map: textures.sidewalk, roughness: 0.85, metalness: 0.05 }),
    barrierGate: new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4, metalness: 0.25 }),
    accentGold: new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.28, metalness: 0.68, envMapIntensity: 1.1 }),
    grass: new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 0.92, metalness: 0.0 }),
    sand: new THREE.MeshStandardMaterial({ color: 0xe7d2a7, roughness: 0.95, metalness: 0.0 }),
    rock: new THREE.MeshStandardMaterial({ color: 0x78736a, roughness: 0.92, metalness: 0.04 }),
    facade: new THREE.MeshStandardMaterial({ map: textures.facade, emissive: 0xffffff, emissiveMap: textures.windowLights, emissiveIntensity: 0, roughness: 0.24, metalness: 0.42, envMapIntensity: 1.2 }),
    marble: new THREE.MeshStandardMaterial({ map: textures.marble, roughness: 0.18, metalness: 0.12, envMapIntensity: 1.0 }),
    woodFloor: new THREE.MeshStandardMaterial({ map: textures.woodFloor, roughness: 0.62, metalness: 0.04 }),
    // Fast single-pass reflective architectural glass (zero multi-pass transmission cost!)
    glassFast: new THREE.MeshStandardMaterial({
      color: 0x93c5fd, roughness: 0.08, metalness: 0.72, transparent: true, opacity: 0.46, envMapIntensity: 1.5
    })
  };

  const stress = {
    tension: new THREE.MeshStandardMaterial({ color: 0xff2e4c, emissive: 0xd90429, emissiveIntensity: 0.65, roughness: 0.35, metalness: 0.25 }),
    compression: new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.6, roughness: 0.35, metalness: 0.25 }),
    bending: new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.62, roughness: 0.35, metalness: 0.25 }),
    support: new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.65, roughness: 0.35, metalness: 0.25 }),
    neutral: new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x0f172a, emissiveIntensity: 0.25, roughness: 0.65, metalness: 0.2 })
  };

  return { normal, stress };
}

window.BridgeEngine = {
  loadOfflineAssets,
  MathUtilsEx,
  mergeGeometries,
  transformGeom,
  addBoxPart,
  addCylinderPart,
  addBeamBetween,
  createRoundedExtrude,
  AudioSynth,
  BridgeSpeech,
  createSkyEnvMap,
  createProceduralTextures,
  createSharedMaterials
};
