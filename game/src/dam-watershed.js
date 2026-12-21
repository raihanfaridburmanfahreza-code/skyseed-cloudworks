// Arch Dam: beveled concrete, 3 arch-tangent spillways, faceted plunge-pool ripples, and grounded rocks.

import * as THREE from '../vendor/three.min.js';

export function createDamWatershed(scene, dam, getTerrainHeight, rng) {
  const group = new THREE.Group(), BG = THREE.BoxGeometry, MStd = (o) => new THREE.MeshStandardMaterial(o);
  const cMat = MStd({ map: createConcreteTex(), color: 0xded9ce, roughness: 0.74, metalness: 0.06 });
  const bMat = MStd({ color: 0xa7a194, roughness: 0.8, flatShading: true }), sMat = MStd({ color: 0x324152, roughness: 0.42, metalness: 0.65 });
  const spillOffsets = [-30, 0, 30], segCount = 18, span = dam.halfWidth * 2;
  for (let i = 0; i < segCount; i++) {
    const t0 = i / segCount - 0.5, t1 = (i + 1) / segCount - 0.5, x0 = dam.x + t0 * span, x1 = dam.x + t1 * span;
    const z0 = dam.z + Math.cos(t0 * Math.PI) * dam.archBow, z1 = dam.z + Math.cos(t1 * Math.PI) * dam.archBow;
    const sl = Math.hypot(x1 - x0, z1 - z0) + 1.8, ang = Math.atan2(z1 - z0, x1 - x0), mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
    const w = new THREE.Mesh(new BG(sl, 66, 15), cMat); w.position.set(mx, dam.crestY - 33, mz); w.rotation.y = -ang; w.castShadow = w.receiveShadow = true; group.add(w);
    if (i % 2 === 1 && !spillOffsets.some((ox) => Math.abs(mx - (dam.x + ox)) < 14)) {
      const p = new THREE.Mesh(new BG(3.6, 62, 13.5), bMat); p.position.set(mx, dam.crestY - 35, mz + 8.4); p.rotation.set(0.14, -ang, 0); group.add(p);
    }
    const cr = new THREE.Mesh(new BG(sl + 0.4, 3.6, 19.5), bMat); cr.position.set(mx, dam.crestY + 1.4, mz); cr.rotation.y = -ang; group.add(cr);
    const rl = new THREE.Mesh(new BG(sl, 1.4, 0.8), sMat); rl.position.set(mx, dam.crestY + 3.8, mz + 9.2); rl.rotation.y = -ang; group.add(rl);
  }

  const wTex = createWaterTex();
  const res = new THREE.Mesh(new THREE.CircleGeometry(182, 36), new THREE.MeshPhysicalMaterial({ map: wTex, color: 0x34c4d0, roughness: 0.14, metalness: 0.1, clearcoat: 0.9, clearcoatRoughness: 0.1 }));
  res.rotation.x = -Math.PI / 2; res.scale.set(0.92, 1.02, 1); res.position.set(dam.x, dam.waterY, dam.z - 196); res.receiveShadow = true; group.add(res);

  const pTex = createWaterTex(); pTex.repeat.set(2, 2.5);
  const plunge = new THREE.Mesh(new THREE.CircleGeometry(106, 32), new THREE.MeshPhysicalMaterial({ map: pTex, color: 0x26aec2, roughness: 0.17, metalness: 0.08, clearcoat: 0.8 }));
  plunge.rotation.x = -Math.PI / 2; plunge.scale.set(0.92, 1.18, 1); plunge.position.set(dam.x, dam.plungeY, dam.z + 86); group.add(plunge);

  // Terrain-grounded granite shoreline boulders (strict height-snapped -> ZERO floating boulders!)
  const shoreRocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(5.0, 0), new THREE.MeshStandardMaterial({ color: 0x767067, roughness: 0.88, flatShading: true }), 38);
  const d = new THREE.Object3D(); let si = 0;
  for (let i = 0; i < 22; i++) {
    const a = -0.25 + (i / 21) * (Math.PI + 0.5), rx = dam.x + Math.cos(a) * (100 + rng() * 10), rz = dam.z + 84 + Math.sin(a) * (110 + rng() * 10);
    if (rz < dam.z + 28) continue;
    const ty = getTerrainHeight(rx, rz); if (Math.abs(ty - dam.plungeY) > 6.5) continue;
    d.position.set(rx, Math.min(ty, dam.plungeY) + 0.2, rz); d.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    d.scale.set(1.1 + rng() * 1.2, 0.6 + rng() * 0.65, 1.1 + rng() * 1.2); d.updateMatrix(); shoreRocks.setMatrixAt(si++, d.matrix);
  }
  for (let i = 0; i < 16 && si < 38; i++) {
    const side = i % 2 === 0 ? -1 : 1, rx = dam.x + side * (114 + rng() * 24), rz = dam.z - 32 - i * 14;
    const ty = getTerrainHeight(rx, rz); if (Math.abs(ty - dam.waterY) > 7.5) continue;
    d.position.set(rx, Math.min(ty, dam.waterY) - 0.3, rz); d.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    d.scale.set(1.3 + rng() * 1.3, 0.7 + rng() * 0.7, 1.3 + rng() * 1.3); d.updateMatrix(); shoreRocks.setMatrixAt(si++, d.matrix);
  }
  shoreRocks.count = si; shoreRocks.instanceMatrix.needsUpdate = true; group.add(shoreRocks);

  const spillTex = createSpillTex(), foamTex = createFoamTex();
  const spillMat = new THREE.MeshBasicMaterial({ map: spillTex, color: 0xf4fdff, transparent: true, opacity: 0.94, side: THREE.DoubleSide, depthWrite: false });
  const mistMat = new THREE.MeshBasicMaterial({ map: spillTex, color: 0xdff8ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  const foamPlumes = [];

  for (const ox of spillOffsets) {
    const tArch = (ox / dam.halfWidth) * Math.PI * 0.5, sx = dam.x + ox, zArch = dam.z + Math.cos(tArch) * dam.archBow;
    const bay = new THREE.Group(); bay.position.set(sx, 0, zArch);
    bay.rotation.y = -Math.atan(-(Math.PI * 0.5 / dam.halfWidth) * dam.archBow * Math.sin(tArch));
    for (const ws of [-7.2, 7.2]) { const wg = new THREE.Mesh(new THREE.BoxGeometry(2.4, 12.5, 8.5), bMat); wg.position.set(ws, dam.crestY - 3.5, 6.2); bay.add(wg); }
    const gt = new THREE.Mesh(new THREE.BoxGeometry(12.2, 8.5, 3.6), sMat); gt.position.set(0, dam.crestY - 3.2, 5.6); bay.add(gt);
    for (const [w, zOff, mat] of [[11.0, 7.6, spillMat], [13.8, 9.4, mistMat]]) {
      const wfGeo = new THREE.PlaneGeometry(w, 1, 2, 14), wfPos = wfGeo.attributes.position;
      for (let i = 0; i < wfPos.count; i++) { const u = 0.5 - wfPos.getY(i); wfPos.setY(i, dam.waterY - 0.6 - u * u * (dam.waterY - 0.6 - dam.plungeY)); wfPos.setZ(i, zOff + u * 25.0); }
      wfGeo.computeVertexNormals(); bay.add(new THREE.Mesh(wfGeo, mat));
    }
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: 0.94, side: THREE.DoubleSide, depthWrite: false }));
    fm.rotation.x = -Math.PI / 2; fm.position.set(0, dam.plungeY + 0.5, 33.0); bay.add(fm); foamPlumes.push(fm);
    for (const [rIn, rOut, op] of [[14, 18.5, 0.54], [23, 26.8, 0.36], [33, 36.2, 0.22]]) {
      const rip = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 10), new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false }));
      rip.rotation.x = -Math.PI / 2; rip.position.set(0, dam.plungeY + 0.35, 34.0); bay.add(rip); foamPlumes.push(rip);
    }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: foamTex, transparent: true, opacity: 0.62, depthWrite: false }));
    sp.position.set(0, dam.plungeY + 6.2, 32.5); sp.scale.set(22, 14, 1); bay.add(sp); foamPlumes.push(sp);
    group.add(bay);
  }
  for (let i = 0; i < 6; i++) {
    const bd = new THREE.Mesh(new THREE.RingGeometry(18 + i * 11, 20.5 + i * 11, 12, 1, 0.25, Math.PI - 0.5), new THREE.MeshBasicMaterial({ color: 0xdff9ff, transparent: true, opacity: Math.max(0.14, 0.36 - i * 0.04), side: THREE.DoubleSide, depthWrite: false }));
    bd.rotation.x = -Math.PI / 2; bd.position.set(dam.x, dam.plungeY + 0.28, dam.z + 52 + i * 14); group.add(bd); foamPlumes.push(bd);
  }
  scene.add(group);

  return {
    group,
    update(el) {
      wTex.offset.set((el * 0.014) % 1, (el * 0.02) % 1); pTex.offset.y = -(el * 0.065) % 1; spillTex.offset.y = (el * 0.95) % 1;
      foamPlumes.forEach((f, i) => { const s = 1 + Math.sin(el * 4.2 + i * 1.3) * 0.1; if (f.isSprite) f.scale.set(22 * s, 14 * s, 1); else f.scale.set(s, s, 1); });
    },
  };
}

function createWaterTex() {
  const s = 256, c = document.createElement('canvas'); c.width = c.height = s;
  const ctx = c.getContext('2d'), img = ctx.createImageData(s, s), d = img.data, tp = Math.PI * 2;
  for (let y = 0; y < s; y++) {
    const ny = (y / s) * tp;
    for (let x = 0; x < s; x++) {
      const nx = (x / s) * tp, w1 = Math.sin(nx * 2 + ny + Math.cos(ny * 2) * 0.6), gl = Math.max(0, (w1 * 0.45 + Math.cos(nx * 3 - ny * 2 + w1 * 0.5) * 0.5 + 0.5) * 0.5), i = (y * s + x) * 4;
      d[i] = Math.min(255, Math.round(20 + gl * 26)); d[i + 1] = Math.min(255, Math.round(146 + gl * 28)); d[i + 2] = Math.min(255, Math.round(168 + gl * 22)); d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.5, 2.5); return t;
}

function createSpillTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 128, 0);
  bg.addColorStop(0, 'rgba(200,242,252,.06)'); bg.addColorStop(0.22, 'rgba(232,250,255,.9)'); bg.addColorStop(0.5, 'rgba(255,255,255,.98)'); bg.addColorStop(0.78, 'rgba(232,250,255,.9)'); bg.addColorStop(1, 'rgba(200,242,252,.06)');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 64; i++) { ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,.75)' : 'rgba(155,228,242,.42)'; ctx.fillRect(18 + ((i * 23) % 92), (i * 37) % 256, 3, 28); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2.2); return t;
}

function createFoamTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const ctx = c.getContext('2d');
  [[64, 64, 52, 0.92], [46, 58, 34, 0.72], [82, 62, 34, 0.72], [62, 78, 36, 0.75]].forEach(([x, y, r, a]) => {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.55, `rgba(225,248,255,${(a * 0.58).toFixed(2)})`); g.addColorStop(1, 'rgba(215,244,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function createConcreteTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const ctx = c.getContext('2d');
  ctx.fillStyle = '#cfc9be'; ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) { ctx.fillStyle = 'rgba(70,66,58,.22)'; ctx.fillRect(x, 0, 2, 256); }
  for (let y = 0; y < 256; y += 64) { ctx.fillStyle = 'rgba(60,56,50,.16)'; ctx.fillRect(0, y, 256, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2); return t;
}
