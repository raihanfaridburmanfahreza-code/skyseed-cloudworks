// RWY 09 Airfield: wet dark-slate asphalt, tire spray, hangar, control tower, windsock, and 2W/2R PAPI.

import * as THREE from '../vendor/three.min.js';

export function createRunwayAirfield(scene, rwy) {
  const MStd = (o) => new THREE.MeshStandardMaterial(o), BG = THREE.BoxGeometry, CG = THREE.CylinderGeometry, PG = THREE.PlaneGeometry;
  const addM = (p, g, m, x, y, z, rx = 0, ry = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); if (rx || ry) o.rotation.set(rx, ry, 0); p.add(o); return o; };
  const g = new THREE.Group(), y = rwy.elevation;
  const rwyMat = new THREE.MeshPhysicalMaterial({ map: createRunwayTex(), roughness: 0.84, metalness: 0.06, clearcoat: 0, clearcoatRoughness: 0.14 });
  addM(g, new PG(rwy.length, rwy.width), rwyMat, rwy.x, y + 0.16, rwy.z, -Math.PI / 2).receiveShadow = true;
  const wetMat = new THREE.MeshPhysicalMaterial({ map: createWetMaskTex(), color: 0x7cb8d8, roughness: 0.08, metalness: 0.24, clearcoat: 1, transparent: true, opacity: 0, depthWrite: false });
  addM(g, new PG(rwy.length - 8, rwy.width - 3), wetMat, rwy.x, y + 0.21, rwy.z, -Math.PI / 2);
  addM(g, new PG(126, 36), MStd({ color: 0x4b5159, roughness: 0.86 }), rwy.x + 22, y + 0.13, rwy.z - 32, -Math.PI / 2).receiveShadow = true;
  const hTex = createHangarTex(), sideMat = MStd({ color: 0xd0d7de, roughness: 0.68 }), frontMat = MStd({ map: hTex, roughness: 0.56, emissive: 0x1b2b3d, emissiveMap: hTex, emissiveIntensity: 0.44 }), hX = rwy.x + 12;
  const hangar = addM(g, new BG(38, 13.5, 22), [sideMat, frontMat, sideMat, sideMat, frontMat, sideMat], hX, y + 6.75, rwy.z - 46);
  hangar.castShadow = hangar.receiveShadow = true;
  const gb = new THREE.Shape(); gb.moveTo(-12.2, 0); gb.lineTo(0, 5.2); gb.lineTo(12.2, 0); gb.closePath();
  const rGeo = new THREE.ExtrudeGeometry(gb, { depth: 39.6, bevelEnabled: false }); rGeo.rotateY(Math.PI / 2);
  addM(g, rGeo, MStd({ color: 0x3b4f64, roughness: 0.54, metalness: 0.3 }), hX - 19.8, y + 13.5, rwy.z - 46).castShadow = true;
  const tX = rwy.x + 54;
  addM(g, new CG(3.2, 4.4, 19, 8), MStd({ color: 0xd9d6ce, roughness: 0.74 }), tX, y + 9.5, rwy.z - 42);
  addM(g, new CG(5.6, 4.1, 4.6, 8), new THREE.MeshPhysicalMaterial({ color: 0x76c7e2, roughness: 0.12, metalness: 0.25, clearcoat: 1, emissive: 0x164459, emissiveIntensity: 0.38 }), tX, y + 20.8, rwy.z - 42);
  addM(g, new THREE.ConeGeometry(6.2, 2.2, 8), MStd({ color: 0x2c3b4a, roughness: 0.5 }), tX, y + 24.1, rwy.z - 42);
  const wsX = rwy.x + 36, wsZ = rwy.z - 25;
  addM(g, new CG(0.16, 0.22, 8.5, 8), MStd({ color: 0xdfe4e8, roughness: 0.5 }), wsX, y + 4.25, wsZ);
  const wsPivot = new THREE.Group(); wsPivot.position.set(wsX, y + 8.1, wsZ);
  const wsCone = addM(wsPivot, new THREE.ConeGeometry(0.84, 4.5, 10, 1, true), MStd({ color: 0xf46524, roughness: 0.68, side: THREE.DoubleSide }), 0, 0, 2.25, Math.PI / 2);
  g.add(wsPivot);
  const papiLights = [], ironMat = MStd({ color: 0x222830, roughness: 0.5, metalness: 0.72 }), papiX = rwy.x - 46;
  addM(g, new BG(2.4, 0.22, 9.6), MStd({ color: 0x565e68, roughness: 0.86 }), papiX, y + 0.13, rwy.z - 19.35);
  addM(g, new BG(0.22, 0.2, 8.2), ironMat, papiX, y + 0.95, rwy.z - 19.35);
  for (let i = 0; i < 4; i++) {
    const pz = rwy.z - 22.2 + i * 1.9;
    for (const lz of [-0.38, 0.38]) addM(g, new CG(0.08, 0.1, 1.15, 6), ironMat, papiX, y + 0.62, pz + lz);
    addM(g, new BG(1.05, 0.72, 1.32), ironMat, papiX, y + 1.25, pz);
    const lamp = addM(g, new THREE.SphereGeometry(0.36, 12, 10), MStd({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 3, roughness: 0.15 }), papiX - 0.54, y + 1.25, pz);
    setPapiLamp(lamp, i < 2); papiLights.push(lamp);
  }

  const sprayTex = createSprayTex();
  const sprays = Array.from({ length: 6 }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprayTex, transparent: true, opacity: 0, depthWrite: false })); sp.visible = false; g.add(sp); return sp; });
  scene.add(g);

  return {
    group: g,
    setPapiOverride: (wc) => { for (let i = 0; i < 4; i++) setPapiLamp(papiLights[i], i < wc); },
    update(el, flight, wet, wind) {
      const w = Math.max(0, Math.min(1, wet || 0));
      rwyMat.roughness = 0.85 - w * 0.68; rwyMat.clearcoat = w * 0.92; wetMat.opacity = w * 0.52;
      wsPivot.rotation.y = Math.atan2(wind.x, -wind.z) + Math.sin(el * 5.2) * 0.08; wsCone.rotation.z = Math.sin(el * 8.4) * 0.06;
      const gDeg = (Math.atan2(Math.max(0.5, flight.y - y), Math.max(20, papiX - flight.x)) * 180) / Math.PI;
      [2.4, 2.8, 3.2, 3.6].forEach((t, i) => setPapiLamp(papiLights[i], gDeg >= t));
      const spraying = flight.onGround && w > 0.25 && flight.iasKts > 16;
      sprays.forEach((sp, i) => {
        sp.visible = spraying; if (!spraying) return;
        const tr = Math.floor(i / 2) * 2.8 + ((el * 14 + i) % 3.5), sc = 2.6 + tr * 0.35;
        sp.position.set(flight.x - tr, y + 1.1 + tr * 0.14, flight.z + (i % 2 === 0 ? -1.8 : 1.8));
        sp.scale.set(sc, sc * 0.75, 1); sp.material.opacity = Math.min(0.65, w * 0.65 * (1 - tr / 12));
      });
    },
  };
}

function setPapiLamp(m, w) { m.material.color.setHex(w ? 0xffffff : 0xff1c1c); m.material.emissive.setHex(w ? 0xfff8df : 0xff1010); m.material.emissiveIntensity = w ? 2.8 : 3.4; }

function createRunwayTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const ctx = c.getContext('2d');
  ctx.fillStyle = '#5a6573'; ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = '#414b57'; ctx.fillRect(0, 6, 1024, 116);
  for (let i = 0; i < 3600; i++) { const g = 58 + ((i * 19) % 22); ctx.fillStyle = `rgb(${g},${g + 5},${g + 10})`; ctx.fillRect((i * 97) % 1024, 6 + ((i * 53) % 116), 2, 2); }
  ctx.fillStyle = '#eef3f8'; ctx.fillRect(8, 7, 1008, 4); ctx.fillRect(8, 117, 1008, 4);
  for (let k = 0; k < 6; k++) { ctx.fillRect(18, 16 + k * 17, 36, 9); ctx.fillRect(970, 16 + k * 17, 36, 9); }
  ctx.save(); ctx.translate(92, 64); ctx.rotate(Math.PI / 2); ctx.fillStyle = '#f5f8fb'; ctx.font = 'bold 42px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('09', 0, 0); ctx.restore();
  ctx.fillRect(160, 22, 48, 14); ctx.fillRect(160, 92, 48, 14);
  for (let x = 148; x < 910; x += 54) ctx.fillRect(x, 61, 30, 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function createWetMaskTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const ctx = c.getContext('2d');
  for (let i = 0; i < 24; i++) {
    const x = 30 + ((i * 67) % 452), y = 26 + ((i * 31) % 76), rx = 28 + (i % 4) * 16, ry = 10 + (i % 3) * 7;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, 'rgba(205,238,255,.88)'); g.addColorStop(0.65, 'rgba(155,212,245,.42)'); g.addColorStop(1, 'rgba(155,212,245,0)');
    ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function createHangarTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const ctx = c.getContext('2d');
  ctx.fillStyle = '#dde3ea'; ctx.fillRect(0, 0, 512, 256);
  for (let x = 0; x < 512; x += 10) { ctx.fillStyle = x % 20 === 0 ? 'rgba(50,64,80,.12)' : 'rgba(255,255,255,.22)'; ctx.fillRect(x, 0, 5, 256); }
  ctx.fillStyle = '#143354'; ctx.fillRect(0, 0, 512, 78); ctx.fillStyle = '#ffca38'; ctx.fillRect(0, 72, 512, 7);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 42px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('RWY 09 · SKYSEED', 256, 38);
  ctx.fillStyle = '#18222e'; ctx.fillRect(116, 98, 280, 158);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function createSprayTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 58);
  g.addColorStop(0, 'rgba(240,250,255,.85)'); g.addColorStop(0.55, 'rgba(205,232,248,.38)'); g.addColorStop(1, 'rgba(205,232,248,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
