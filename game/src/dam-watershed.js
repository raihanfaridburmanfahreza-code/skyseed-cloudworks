// Monumental beveled Arch Dam: arch-tangent-aligned spillway bays (zero pier clipping!),
// layered frothy waterfalls, sunlit turquoise reservoir & plunge pool, and granite shoreline boulders.

import * as THREE from '../vendor/three.min.js';

export function createDamWatershed(scene, dam, getTerrainHeight, rng) {
  const group = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ map: createConcreteTex(), color: 0xded9ce, roughness: 0.74, metalness: 0.06 });
  const bevelMat = new THREE.MeshStandardMaterial({ color: 0xa7a194, roughness: 0.8, flatShading: true });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x324152, roughness: 0.42, metalness: 0.65 });
  const spillOffsets = [-30, 0, 30];

  const segCount = 18, span = dam.halfWidth * 2;
  for (let i = 0; i < segCount; i++) {
    const t0 = i / segCount - 0.5, t1 = (i + 1) / segCount - 0.5;
    const x0 = dam.x + t0 * span, x1 = dam.x + t1 * span;
    const z0 = dam.z + Math.cos(t0 * Math.PI) * dam.archBow, z1 = dam.z + Math.cos(t1 * Math.PI) * dam.archBow;
    const segLen = Math.hypot(x1 - x0, z1 - z0) + 1.8, angle = Math.atan2(z1 - z0, x1 - x0);
    const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;

    const wall = new THREE.Mesh(new THREE.BoxGeometry(segLen, 66, 15), concreteMat);
    wall.position.set(mx, dam.crestY - 33, mz); wall.rotation.y = -angle; wall.castShadow = wall.receiveShadow = true;
    group.add(wall);

    // Strictly skip structural piers near the 3 spillway openings so ZERO concrete piers clip any gate/waterfall!
    const nearSpill = spillOffsets.some((ox) => Math.abs(mx - (dam.x + ox)) < 14);
    if (i % 2 === 1 && !nearSpill) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(3.6, 62, 13.5), bevelMat);
      pier.position.set(mx, dam.crestY - 35, mz + 8.4); pier.rotation.y = -angle; pier.rotation.x = 0.14;
      group.add(pier);
    }
    const crest = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.4, 3.6, 19.5), bevelMat);
    crest.position.set(mx, dam.crestY + 1.4, mz); crest.rotation.y = -angle; group.add(crest);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(segLen, 1.4, 0.8), steelMat);
    rail.position.set(mx, dam.crestY + 3.8, mz + 9.2); rail.rotation.y = -angle; group.add(rail);
  }

  const waterTex = createWaterTex();
  const res = new THREE.Mesh(new THREE.CircleGeometry(182, 36), new THREE.MeshPhysicalMaterial({ map: waterTex, color: 0x34c4d0, roughness: 0.14, metalness: 0.1, clearcoat: 0.9, clearcoatRoughness: 0.1 }));
  res.rotation.x = -Math.PI / 2; res.scale.set(0.92, 1.02, 1); res.position.set(dam.x, dam.waterY, dam.z - 196); res.receiveShadow = true;
  group.add(res);

  const plungeTex = createWaterTex(); plungeTex.repeat.set(2, 2.5);
  const plunge = new THREE.Mesh(new THREE.CircleGeometry(106, 32), new THREE.MeshPhysicalMaterial({ map: plungeTex, color: 0x26aec2, roughness: 0.17, metalness: 0.08, clearcoat: 0.8 }));
  plunge.rotation.x = -Math.PI / 2; plunge.scale.set(0.92, 1.18, 1); plunge.position.set(dam.x, dam.plungeY, dam.z + 86);
  group.add(plunge);

  // Granite shoreline boulders framing reservoir & plunge pool edges
  const shoreRocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(5.2, 0), new THREE.MeshStandardMaterial({ color: 0x767067, roughness: 0.88, flatShading: true }), 44);
  const d = new THREE.Object3D(); let si = 0;
  for (let i = 0; i < 24; i++) {
    const a = -0.35 + (i / 23) * (Math.PI + 0.7), rx = dam.x + Math.cos(a) * (104 + rng() * 14), rz = dam.z + 84 + Math.sin(a) * (114 + rng() * 14);
    if (rz < dam.z + 24) continue;
    d.position.set(rx, dam.plungeY + 1.2, rz); d.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    d.scale.set(1.2 + rng() * 1.5, 0.7 + rng() * 0.9, 1.2 + rng() * 1.5); d.updateMatrix(); shoreRocks.setMatrixAt(si++, d.matrix);
  }
  for (let i = 0; i < 20 && si < 44; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    d.position.set(dam.x + side * (112 + rng() * 36), dam.waterY + 1.5, dam.z - 25 - i * 13);
    d.rotation.set(rng() * 3, rng() * 3, rng() * 3); d.scale.set(1.5 + rng() * 1.8, 0.9 + rng() * 1.1, 1.4 + rng() * 1.8);
    d.updateMatrix(); shoreRocks.setMatrixAt(si++, d.matrix);
  }
  shoreRocks.count = si; shoreRocks.instanceMatrix.needsUpdate = true; group.add(shoreRocks);

  // 3 Arch-tangent-aligned spillway bays + layered frothy waterfalls + splash plumes
  const spillTex = createSpillTex(), foamTex = createFoamTex();
  const spillMat = new THREE.MeshBasicMaterial({ map: spillTex, color: 0xf4fdff, transparent: true, opacity: 0.94, side: THREE.DoubleSide, depthWrite: false });
  const mistMat = new THREE.MeshBasicMaterial({ map: spillTex, color: 0xdff8ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  const foamPlumes = [];

  for (const ox of spillOffsets) {
    const tArch = (ox / dam.halfWidth) * Math.PI * 0.5;
    const sx = dam.x + ox, zArch = dam.z + Math.cos(tArch) * dam.archBow;
    const dzdx = -(Math.PI * 0.5 / dam.halfWidth) * dam.archBow * Math.sin(tArch);
    const tangentRotY = -Math.atan(dzdx);

    // Local bay group rotated flush to the curved concrete arch tangent!
    const bay = new THREE.Group();
    bay.position.set(sx, 0, zArch);
    bay.rotation.y = tangentRotY;

    for (const ws of [-7.2, 7.2]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 12.5, 8.5), bevelMat);
      wing.position.set(ws, dam.crestY - 3.5, 6.2); bay.add(wing);
    }
    const gate = new THREE.Mesh(new THREE.BoxGeometry(12.2, 8.5, 3.6), steelMat);
    gate.position.set(0, dam.crestY - 3.2, 5.6); bay.add(gate);

    for (const [w, zOff, mat] of [[11.0, 7.6, spillMat], [13.8, 9.4, mistMat]]) {
      const wfGeo = new THREE.PlaneGeometry(w, 1, 2, 14), wfPos = wfGeo.attributes.position;
      for (let i = 0; i < wfPos.count; i++) {
        const u = 0.5 - wfPos.getY(i);
        wfPos.setY(i, dam.waterY - 0.6 - u * u * (dam.waterY - 0.6 - dam.plungeY));
        wfPos.setZ(i, zOff + u * 25.0);
      }
      wfGeo.computeVertexNormals();
      bay.add(new THREE.Mesh(wfGeo, mat));
    }

    const foam = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: 0.94, side: THREE.DoubleSide, depthWrite: false }));
    foam.rotation.x = -Math.PI / 2; foam.position.set(0, dam.plungeY + 0.5, 33.0); bay.add(foam); foamPlumes.push(foam);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: foamTex, transparent: true, opacity: 0.62, depthWrite: false }));
    sp.position.set(0, dam.plungeY + 6.2, 32.5); sp.scale.set(22, 14, 1); bay.add(sp); foamPlumes.push(sp);
    group.add(bay);
  }
  scene.add(group);

  return {
    group,
    update(el) {
      waterTex.offset.set((el * 0.014) % 1, (el * 0.02) % 1);
      plungeTex.offset.y = -(el * 0.065) % 1;
      spillTex.offset.y = (el * 0.95) % 1;
      for (let i = 0; i < foamPlumes.length; i++) {
        const s = 1 + Math.sin(el * 4.2 + i * 1.3) * 0.1;
        if (foamPlumes[i].isSprite) foamPlumes[i].scale.set(22 * s, 14 * s, 1);
        else foamPlumes[i].scale.set(s, s, 1);
      }
    },
  };
}

function createWaterTex() {
  const s = 256, c = document.createElement('canvas'); c.width = c.height = s;
  const ctx = c.getContext('2d'), img = ctx.createImageData(s, s), d = img.data, tp = Math.PI * 2;
  for (let y = 0; y < s; y++) {
    const ny = (y / s) * tp;
    for (let x = 0; x < s; x++) {
      const nx = (x / s) * tp, w1 = Math.sin(nx * 2 + ny + Math.cos(ny * 2) * 0.6);
      const gl = Math.max(0, (w1 * 0.45 + Math.cos(nx * 3 - ny * 2 + w1 * 0.5) * 0.5 + 0.5) * 0.5);
      const i = (y * s + x) * 4;
      d[i] = Math.min(255, Math.round(20 + gl * 26)); d[i + 1] = Math.min(255, Math.round(146 + gl * 28));
      d[i + 2] = Math.min(255, Math.round(168 + gl * 22)); d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.5, 2.5);
  return t;
}

function createSpillTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const ctx = c.getContext('2d'), bg = ctx.createLinearGradient(0, 0, 128, 0);
  bg.addColorStop(0, 'rgba(200,242,252,0.06)'); bg.addColorStop(0.22, 'rgba(232,250,255,0.9)');
  bg.addColorStop(0.5, 'rgba(255,255,255,0.98)'); bg.addColorStop(0.78, 'rgba(232,250,255,0.9)'); bg.addColorStop(1, 'rgba(200,242,252,0.06)');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 64; i++) { ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.75)' : 'rgba(155,228,242,0.42)'; ctx.fillRect(18 + ((i * 23) % 92), (i * 37) % 256, 3, 28); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2.2);
  return t;
}

function createFoamTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  for (const [x, y, r, a] of [[64, 64, 52, 0.92], [46, 58, 34, 0.72], [82, 62, 34, 0.72], [62, 78, 36, 0.75]]) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.55, `rgba(225,248,255,${(a * 0.58).toFixed(2)})`); g.addColorStop(1, 'rgba(215,244,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function createConcreteTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#cfc9be'; ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) { ctx.fillStyle = 'rgba(70,66,58,0.22)'; ctx.fillRect(x, 0, 2, 256); }
  for (let y = 0; y < 256; y += 64) { ctx.fillStyle = 'rgba(60,56,50,0.16)'; ctx.fillRect(0, y, 256, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2); return t;
}
