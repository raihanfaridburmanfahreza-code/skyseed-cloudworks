// RWY 09 Airfield: Wet Runway glossy sheen & tire water spray, unobstructed "RWY 09 · SKYSEED" gabled hangar,
// glass tower, windsock clear of signage, and real-order 2W/2R PAPI lights on dark steel post frames.

import * as THREE from '../vendor/three.min.js';

export function createRunwayAirfield(scene, runway) {
  const group = new THREE.Group(), y = runway.elevation;
  const rwyMat = new THREE.MeshPhysicalMaterial({ map: createRunwayTex(), roughness: 0.84, metalness: 0.06, clearcoat: 0, clearcoatRoughness: 0.14 });
  const rwyMesh = new THREE.Mesh(new THREE.PlaneGeometry(runway.length, runway.width), rwyMat);
  rwyMesh.rotation.x = -Math.PI / 2; rwyMesh.position.set(runway.x, y + 0.16, runway.z); rwyMesh.receiveShadow = true;
  group.add(rwyMesh);

  const wetSheenMat = new THREE.MeshPhysicalMaterial({ map: createWetMaskTex(), color: 0x7cb8d8, roughness: 0.08, metalness: 0.24, clearcoat: 1, transparent: true, opacity: 0, depthWrite: false });
  const wetSheen = new THREE.Mesh(new THREE.PlaneGeometry(runway.length - 8, runway.width - 3), wetSheenMat);
  wetSheen.rotation.x = -Math.PI / 2; wetSheen.position.set(runway.x, y + 0.21, runway.z); group.add(wetSheen);

  const apron = new THREE.Mesh(new THREE.PlaneGeometry(118, 36), new THREE.MeshStandardMaterial({ color: 0x4b5159, roughness: 0.86 }));
  apron.rotation.x = -Math.PI / 2; apron.position.set(runway.x + 12, y + 0.13, runway.z - 32); apron.receiveShadow = true; group.add(apron);

  const hangarTex = createHangarTex();
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xd0d7de, roughness: 0.68 });
  const frontMat = new THREE.MeshStandardMaterial({ map: hangarTex, roughness: 0.56, emissive: 0x1b2b3d, emissiveMap: hangarTex, emissiveIntensity: 0.44 });
  const hangar = new THREE.Mesh(new THREE.BoxGeometry(38, 13.5, 22), [sideMat, frontMat, sideMat, sideMat, frontMat, sideMat]);
  hangar.position.set(runway.x - 6, y + 6.75, runway.z - 46); hangar.castShadow = hangar.receiveShadow = true; group.add(hangar);

  const gable = new THREE.Shape(); gable.moveTo(-12.2, 0); gable.lineTo(0, 5.2); gable.lineTo(12.2, 0); gable.closePath();
  const rGeo = new THREE.ExtrudeGeometry(gable, { depth: 39.6, bevelEnabled: false }); rGeo.rotateY(Math.PI / 2);
  const roof = new THREE.Mesh(rGeo, new THREE.MeshStandardMaterial({ color: 0x3b4f64, roughness: 0.54, metalness: 0.3 }));
  roof.position.set(runway.x - 25.8, y + 13.5, runway.z - 46); roof.castShadow = true; group.add(roof);

  const tShaft = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.4, 19, 8), new THREE.MeshStandardMaterial({ color: 0xd9d6ce, roughness: 0.74 }));
  tShaft.position.set(runway.x + 42, y + 9.5, runway.z - 42); group.add(tShaft);
  const tCab = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 4.1, 4.6, 8), new THREE.MeshPhysicalMaterial({ color: 0x76c7e2, roughness: 0.12, metalness: 0.25, clearcoat: 1, emissive: 0x164459, emissiveIntensity: 0.38 }));
  tCab.position.set(runway.x + 42, y + 20.8, runway.z - 42); group.add(tCab);
  const tRoof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0x2c3b4a, roughness: 0.5 }));
  tRoof.position.set(runway.x + 42, y + 24.1, runway.z - 42); group.add(tRoof);

  // Windsock positioned east of hangar (completely clear of "RWY 09 · SKYSEED" hangar sign sightline!)
  const wsX = runway.x + 22, wsZ = runway.z - 25;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 8.5, 8), new THREE.MeshStandardMaterial({ color: 0xdfe4e8, roughness: 0.5 }));
  pole.position.set(wsX, y + 4.25, wsZ); group.add(pole);
  const wsPivot = new THREE.Group(); wsPivot.position.set(wsX, y + 8.1, wsZ);
  const wsCone = new THREE.Mesh(new THREE.ConeGeometry(0.84, 4.5, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0xf46524, roughness: 0.68, side: THREE.DoubleSide }));
  wsCone.rotation.x = Math.PI / 2; wsCone.position.z = 2.25; wsPivot.add(wsCone); group.add(wsPivot);

  // 4 PAPI Lights on dark steel frame posts — real aviation order: LEFT 2 WHITE / RIGHT 2 RED (2W / 2R)!
  const papiLights = [], ironMat = new THREE.MeshStandardMaterial({ color: 0x222830, roughness: 0.5, metalness: 0.72 });
  const papiX = runway.x - 42;
  const pad = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 15.8), new THREE.MeshStandardMaterial({ color: 0x4a5058, roughness: 0.86 }));
  pad.position.set(papiX, y + 0.14, runway.z - 22.4); group.add(pad);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 13.5), ironMat);
  bar.position.set(papiX, y + 1.15, runway.z - 22.4); group.add(bar);

  for (let i = 0; i < 4; i++) {
    // i=0 is leftmost (-Z = runway.z - 27.5), i=3 is rightmost closest to runway (-17.3) -> i < 2 = 2W left, 2R right!
    const pz = runway.z - 27.5 + i * 3.4;
    for (const lz of [-0.55, 0.55]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.35, 6), ironMat);
      post.position.set(papiX, y + 0.78, pz + lz); group.add(post);
    }
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.96, 1.85), ironMat);
    hood.position.set(papiX, y + 1.55, pz); group.add(hood);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 3, roughness: 0.15 }));
    lamp.position.set(papiX - 0.72, y + 1.55, pz);
    setPapiLamp(lamp, i < 2);
    group.add(lamp); papiLights.push(lamp);
  }

  const sprayTex = createSprayTex();
  const sprays = Array.from({ length: 6 }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprayTex, transparent: true, opacity: 0, depthWrite: false }));
    sp.visible = false; group.add(sp); return sp;
  });
  scene.add(group);

  return {
    group,
    setPapiOverride(whiteCount) { for (let i = 0; i < 4; i++) setPapiLamp(papiLights[i], i < whiteCount); },
    update(el, flight, wet, wind) {
      const w = Math.max(0, Math.min(1, wet || 0));
      rwyMat.roughness = 0.85 - w * 0.68; rwyMat.clearcoat = w * 0.92; wetSheenMat.opacity = w * 0.52;
      wsPivot.rotation.y = Math.atan2(wind.x, -wind.z) + Math.sin(el * 5.2) * 0.08;
      wsCone.rotation.z = Math.sin(el * 8.4) * 0.06;
      const gDeg = (Math.atan2(Math.max(0.5, flight.y - y), Math.max(20, papiX - flight.x)) * 180) / Math.PI;
      const th = [2.4, 2.8, 3.2, 3.6];
      for (let i = 0; i < 4; i++) setPapiLamp(papiLights[i], gDeg >= th[i]);
      const spraying = flight.onGround && w > 0.25 && flight.iasKts > 16;
      for (let i = 0; i < sprays.length; i++) {
        sprays[i].visible = spraying;
        if (!spraying) continue;
        const trail = Math.floor(i / 2) * 2.8 + ((el * 14 + i) % 3.5);
        sprays[i].position.set(flight.x - trail, y + 1.1 + trail * 0.14, flight.z + (i % 2 === 0 ? -1.8 : 1.8));
        const sc = 2.6 + trail * 0.35; sprays[i].scale.set(sc, sc * 0.75, 1);
        sprays[i].material.opacity = Math.min(0.65, w * 0.65 * (1 - trail / 12));
      }
    },
  };
}

function setPapiLamp(mesh, isWhite) {
  mesh.material.color.setHex(isWhite ? 0xffffff : 0xff1c1c);
  mesh.material.emissive.setHex(isWhite ? 0xfff8df : 0xff1010);
  mesh.material.emissiveIntensity = isWhite ? 2.8 : 3.4;
}

function createRunwayTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#30363e'; ctx.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 3800; i++) { const g = 42 + ((i * 19) % 20); ctx.fillStyle = `rgb(${g},${g + 3},${g + 6})`; ctx.fillRect((i * 97) % 1024, (i * 53) % 128, 2, 2); }
  ctx.fillStyle = '#eef3f8'; ctx.fillRect(8, 6, 1008, 4); ctx.fillRect(8, 118, 1008, 4);
  for (let k = 0; k < 6; k++) { ctx.fillRect(18, 16 + k * 17, 36, 9); ctx.fillRect(970, 16 + k * 17, 36, 9); }
  ctx.save(); ctx.translate(92, 64); ctx.rotate(Math.PI / 2); ctx.fillStyle = '#f5f8fb'; ctx.font = 'bold 42px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('09', 0, 0); ctx.restore();
  ctx.fillRect(160, 22, 48, 14); ctx.fillRect(160, 92, 48, 14);
  for (let x = 148; x < 910; x += 54) ctx.fillRect(x, 61, 30, 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function createWetMaskTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 24; i++) {
    const x = 30 + ((i * 67) % 452), y = 26 + ((i * 31) % 76), rx = 28 + (i % 4) * 16, ry = 10 + (i % 3) * 7;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, 'rgba(205,238,255,0.88)'); g.addColorStop(0.65, 'rgba(155,212,245,0.42)'); g.addColorStop(1, 'rgba(155,212,245,0)');
    ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function createHangarTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#dde3ea'; ctx.fillRect(0, 0, 512, 256);
  for (let x = 0; x < 512; x += 10) { ctx.fillStyle = x % 20 === 0 ? 'rgba(50,64,80,0.12)' : 'rgba(255,255,255,0.22)'; ctx.fillRect(x, 0, 5, 256); }
  ctx.fillStyle = '#143354'; ctx.fillRect(0, 0, 512, 78); ctx.fillStyle = '#ffca38'; ctx.fillRect(0, 72, 512, 7);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 42px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('RWY 09 · SKYSEED', 256, 38);
  ctx.fillStyle = '#18222e'; ctx.fillRect(116, 98, 280, 158);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function createSprayTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d'), g = ctx.createRadialGradient(64, 64, 4, 64, 64, 58);
  g.addColorStop(0, 'rgba(240,250,255,0.85)'); g.addColorStop(0.55, 'rgba(205,232,248,0.38)'); g.addColorStop(1, 'rgba(205,232,248,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
