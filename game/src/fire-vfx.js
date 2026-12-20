// Jagged wildfire flames + charcoal smoke, high-contrast target ring, AgI flare ribbon,
// and feathered continuous scorched crash furrow with dense black smoke & twisted debris.

import * as THREE from '../vendor/three.min.js';

export function createFireAndFlareVfx(scene, fireState, terrainMesh, rng) {
  const flameTex = createFlameTex(), smokeTex = createSmokeTex(34, 0.84), blackSmokeTex = createSmokeTex(16, 0.92);
  const sparkTex = createSparkTex(), trenchTex = createTrenchTex();

  const fireGroups = fireState.fires.map((fire) => {
    const group = new THREE.Group(), flames = [], smokes = [];
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + rng() * 0.45, dist = (0.1 + rng() * 0.56) * fire.radius;
      const fx = fire.x + Math.cos(a) * dist, fz = fire.z + Math.sin(a) * dist;
      if (terrainMesh.isWater(fx, fz)) continue;
      const fy = terrainMesh.getTerrainHeight(fx, fz), fs = 10 + rng() * 9;
      const fSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, transparent: true, opacity: 0.94, depthWrite: false }));
      fSp.position.set(fx, fy + fs * 0.46, fz); fSp.scale.set(fs * 0.9, fs * 1.45, 1); group.add(fSp);
      flames.push({ sprite: fSp, baseY: fy + fs * 0.46, baseScale: fs, phase: rng() * 6.28 });
      if (i % 2 === 0) {
        const ss = 22 + rng() * 16, sSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0.66, depthWrite: false }));
        sSp.position.set(fx, fy + 22 + rng() * 24, fz); sSp.scale.set(ss, ss, 1); group.add(sSp);
        smokes.push({ sprite: sSp, ox: fx, oz: fz, baseY: fy, baseScale: ss, phase: rng() * 6.28 });
      }
    }
    scene.add(group); return { fire, group, flames, smokes };
  });

  // Unbroken 360-deg cyan-gold target ring (depthTest:false prevents cloud mesh slicing!)
  const ringGrp = new THREE.Group();
  const oRing = new THREE.Mesh(new THREE.TorusGeometry(13.8, 0.56, 10, 44), new THREE.MeshBasicMaterial({ color: 0x00e8ff, transparent: true, opacity: 0.94, depthWrite: false, depthTest: false }));
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(11.4, 0.34, 8, 36), new THREE.MeshBasicMaterial({ color: 0xffbe28, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false }));
  oRing.renderOrder = innerRing.renderOrder = 12;
  ringGrp.add(oRing, innerRing); scene.add(ringGrp);

  let heroArc = null;
  function setHeroFlareArc(s, e) {
    if (heroArc) { scene.remove(heroArc); heroArc.geometry.dispose(); heroArc = null; }
    if (!s || !e) return;
    const mid = s.clone().lerp(e, 0.5); mid.y += 5.5;
    heroArc = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(s, mid, e), 24, 0.44, 8, false), new THREE.MeshBasicMaterial({ color: 0x9cf4ff, transparent: true, opacity: 0.9, depthWrite: false }));
    scene.add(heroArc);
  }

  const flarePool = Array.from({ length: 6 }, () => {
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, color: 0xe6fdff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    core.scale.set(10, 10, 1); core.visible = false; scene.add(core);
    const trail = Array.from({ length: 12 }, (_, t) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, color: t % 2 === 0 ? 0x6ae4ff : 0xdcfaff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.visible = false; scene.add(sp); return sp;
    });
    return { core, trail };
  });

  const bursts = [];
  function spawnIodideBurst(x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const p = Array.from({ length: 16 }, (_, i) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, color: i % 2 === 0 ? 0x76eeff : 0xf0fcff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      const sc = 4.8 + (i % 4) * 2.2; sp.scale.set(sc, sc, 1); g.add(sp);
      const a = (i / 16) * Math.PI * 2, el = ((i % 5) - 2) * 0.32, spd = 11 + (i % 4) * 6;
      return { sp, vx: Math.cos(a) * Math.cos(el) * spd, vy: Math.sin(el) * spd, vz: Math.sin(a) * Math.cos(el) * spd };
    });
    scene.add(g); bursts.push({ g, p, age: 0 });
  }

  const crashGrp = new THREE.Group(); crashGrp.visible = false;
  const trench = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 32), new THREE.MeshBasicMaterial({ map: trenchTex, transparent: true, opacity: 0.96, depthWrite: false }));
  trench.rotation.x = -Math.PI / 2; trench.position.set(0, 0.38, 12.5); crashGrp.add(trench);
  const rDeb = new THREE.MeshStandardMaterial({ color: 0xb82f26, roughness: 0.62, metalness: 0.3, flatShading: true });
  const cDeb = new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.85, flatShading: true });
  for (const [dx, dy, dz, ry, rz, sx, sy, sz, ir] of [[-4.2, 0.42, 2.4, 0.35, 0.5, 2.1, 0.14, 1.05, 1], [3.9, 0.34, 5.2, -0.6, 0.25, 1.4, 0.16, 0.72, 0], [-2.6, 0.32, 9.6, 1.1, -0.2, 1.1, 0.15, 0.64, 1], [2.1, 0.28, 13.8, -0.85, 0.18, 0.85, 0.12, 0.48, 0], [-1.4, 0.35, -4.6, 0.22, 0.3, 1.3, 0.12, 0.45, 0]]) {
    const sh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), ir ? rDeb : cDeb);
    sh.position.set(dx, dy, dz); sh.rotation.set(0.2, ry, rz); sh.scale.set(sx, sy, sz); crashGrp.add(sh);
  }
  const crashFlames = Array.from({ length: 6 }, (_, i) => {
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, transparent: true, opacity: 0.96, depthWrite: false }));
    f.position.set((i - 2.5) * 0.7, 2.1 + (i % 3) * 0.8, -2.2 + (i % 2) * 1.1); f.scale.set(3.2 + (i % 3) * 1.1, 5 + (i % 3) * 1.7, 1);
    crashGrp.add(f); return f;
  });
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: blackSmokeTex, transparent: true, opacity: 0.86 - i * 0.04, depthWrite: false }));
    s.position.set(i * 0.95, 3.8 + i * 2.75, -2.2 - i * 0.72); const sc = 5.2 + i * 2.15; s.scale.set(sc, sc, 1); crashGrp.add(s);
  }
  scene.add(crashGrp);

  function update(dt, el, seeding) {
    if (ringGrp.visible) innerRing.rotation.z = el * 0.7;
    for (const fg of fireGroups) {
      const inten = fg.fire.intensity; fg.group.visible = inten > 0.02; if (!fg.group.visible) continue;
      for (const fl of fg.flames) {
        const sc = fl.baseScale * (0.48 + inten * 0.62) * (0.86 + Math.sin(el * 9.5 + fl.phase) * 0.16);
        fl.sprite.scale.set(sc * 0.9, sc * 1.48, 1); fl.sprite.position.y = fl.baseY - fl.baseScale * 0.14 + sc * 0.3; fl.sprite.material.opacity = Math.min(0.96, 0.42 + inten * 0.56);
      }
      for (const sm of fg.smokes) {
        const rise = (el * 9 + sm.phase * 8) % 52;
        sm.sprite.position.set(sm.ox + rise * 0.28, sm.baseY + 12 + rise, sm.oz - rise * 0.14);
        const sc = sm.baseScale * (0.72 + rise / 48) * (0.55 + inten * 0.5); sm.sprite.scale.set(sc, sc, 1); sm.sprite.material.opacity = Math.max(0.06, (1 - rise / 54) * 0.68 * inten);
      }
    }
    for (let i = 0; i < flarePool.length; i++) {
      const slot = flarePool[i], fl = seeding.flares[i];
      if (!fl) { slot.core.visible = false; slot.trail.forEach((s) => { s.visible = false; }); continue; }
      slot.core.visible = true; slot.core.position.set(fl.x, fl.y, fl.z);
      slot.trail.forEach((sp, t) => {
        const pt = fl.trail[fl.trail.length - 1 - Math.floor((t / slot.trail.length) * fl.trail.length)];
        if (!pt) { sp.visible = false; return; }
        sp.visible = true; sp.position.set(pt.x, pt.y, pt.z);
        const fr = 1 - t / slot.trail.length; sp.scale.set(2.8 + fr * 4.2, 2.8 + fr * 4.2, 1); sp.material.opacity = fr * 0.78;
      });
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i]; b.age += dt; const fr = 1 - b.age / 1.8;
      if (fr <= 0) { scene.remove(b.g); bursts.splice(i, 1); continue; }
      for (const q of b.p) { q.sp.position.x += q.vx * dt; q.sp.position.y += q.vy * dt; q.sp.position.z += q.vz * dt; q.sp.material.opacity = fr * 0.88; }
    }
    if (crashGrp.visible) crashFlames.forEach((f, i) => { const k = 0.88 + Math.sin(el * 11 + i * 1.9) * 0.16; f.scale.set((3.2 + (i % 3)) * k, (5 + (i % 3) * 1.5) * k, 1); });
  }

  return {
    spawnIodideBurst, setHeroFlareArc, update,
    setTargetRing: (x, y, z, look, vis) => { ringGrp.visible = vis; if (vis) { ringGrp.position.set(x, y, z); if (look) ringGrp.lookAt(look); } },
    showCrashSite: (x, y, z, h) => { crashGrp.position.set(x, y, z); crashGrp.rotation.y = -h; crashGrp.visible = true; },
    hideCrashSite: () => { crashGrp.visible = false; },
  };
}

function createFlameTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const ctx = c.getContext('2d');
  const tg = (cx, by, w, h, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(cx - w, by); ctx.quadraticCurveTo(cx - w * 1.05, by - h * 0.45, cx - w * 0.25, by - h * 0.75); ctx.lineTo(cx, by - h); ctx.quadraticCurveTo(cx + w * 0.45, by - h * 0.62, cx + w, by); ctx.closePath(); ctx.fill(); };
  tg(40, 118, 22, 74, 'rgba(220,52,12,.88)'); tg(88, 118, 22, 68, 'rgba(225,58,14,.86)'); tg(64, 120, 32, 108, 'rgba(242,86,16,.94)');
  tg(52, 118, 16, 72, 'rgba(255,164,24,.94)'); tg(76, 118, 16, 66, 'rgba(255,174,28,.92)'); tg(64, 118, 20, 82, 'rgba(255,198,46,.96)'); tg(64, 118, 11, 46, 'rgba(255,252,205,.98)');
  ctx.fillStyle = '#ffe680'; for (const [x, y, r] of [[32, 34, 3], [92, 42, 2.5], [52, 18, 2.5], [78, 24, 3]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function createSmokeTex(v, a) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const ctx = c.getContext('2d');
  for (const [x, y, r] of [[64, 64, 46], [45, 72, 34], [83, 67, 34], [59, 45, 32]]) {
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, `rgba(${v},${v - 2},${v - 3},${a})`); g.addColorStop(0.55, `rgba(${v + 18},${v + 15},${v + 13},${(a * 0.6).toFixed(2)})`); g.addColorStop(1, `rgba(${v + 30},${v + 26},${v + 24},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function createSparkTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 52);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.28, 'rgba(138,242,255,.92)'); g.addColorStop(0.62, 'rgba(42,192,255,.34)'); g.addColorStop(1, 'rgba(20,140,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(230,252,255,.92)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(64, 18); ctx.lineTo(64, 110); ctx.moveTo(18, 64); ctx.lineTo(110, 64); ctx.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function createTrenchTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const ctx = c.getContext('2d');
  const og = ctx.createLinearGradient(0, 14, 0, 248);
  og.addColorStop(0, 'rgba(66,46,28,.88)'); og.addColorStop(0.65, 'rgba(84,58,36,.65)'); og.addColorStop(1, 'rgba(92,70,46,0)');
  ctx.fillStyle = og; ctx.beginPath(); ctx.moveTo(38, 18); ctx.bezierCurveTo(24, 88, 34, 165, 52, 244); ctx.lineTo(76, 244); ctx.bezierCurveTo(94, 165, 104, 88, 90, 18); ctx.closePath(); ctx.fill();
  const ig = ctx.createLinearGradient(0, 18, 0, 232);
  ig.addColorStop(0, 'rgba(22,17,14,.94)'); ig.addColorStop(0.6, 'rgba(38,28,22,.72)'); ig.addColorStop(1, 'rgba(48,36,26,0)');
  ctx.fillStyle = ig; ctx.beginPath(); ctx.moveTo(50, 20); ctx.bezierCurveTo(44, 96, 52, 162, 58, 232); ctx.lineTo(70, 232); ctx.bezierCurveTo(76, 162, 84, 96, 78, 20); ctx.closePath(); ctx.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
