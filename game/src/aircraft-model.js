// 3 sculpted airframes and brushed-slate 3D cockpit with 2x dials, counter-trim yoke, and 3-lever throttle.

import * as THREE from '../vendor/three.min.js';

export function createAircraftSystem(scene, aircraft) {
  const root = new THREE.Group(); root.rotation.order = 'YXZ'; scene.add(root);
  let cur = null, props = [], portWing = null, noseCowl = null, rig = null;

  function buildForAircraft(spec) {
    if (cur) root.remove(cur); if (rig) root.remove(rig.group);
    const b = buildAirframeMesh(spec);
    cur = b.group; props = b.props; portWing = b.portWing; noseCowl = b.noseCowl; root.add(cur);
    rig = buildLiveCockpit(spec); rig.group.visible = false; root.add(rig.group);
  }
  buildForAircraft(aircraft);

  return {
    root, rebuild: buildForAircraft,
    setCameraMode(m) { const c = m === 'cockpit'; if (cur) cur.visible = !c; if (rig) rig.group.visible = c; },
    update(flight, spec, controls, mode) {
      root.position.set(flight.x, flight.y, flight.z); root.rotation.set(flight.pitch, -flight.heading, -flight.roll, 'YXZ');
      for (const p of props) p.rotation.z = flight.propAngle;
      if (mode === 'cockpit' && rig) rig.update(flight, spec);
    },
    setCrashPose(x, y, z, h, tp, tr) {
      root.position.set(x, y, z); root.rotation.set(tp, -h, tr, 'YXZ');
      if (cur) cur.visible = true; if (rig) rig.group.visible = false;
      if (portWing) { portWing.rotation.set(0, 0.24, -0.34); portWing.position.y -= 0.25; portWing.material = MStd({ color: 0x3b3532, roughness: 0.9, flatShading: true }); }
      if (noseCowl) noseCowl.material = MStd({ color: 0x262322, roughness: 0.92 });
    },
  };
}

function buildAirframeMesh(spec) {
  const BG = THREE.BoxGeometry, CG = THREE.CylinderGeometry, SG = THREE.SphereGeometry;
  const g = new THREE.Group(), props = [];
  let portWing = null, noseCowl = null;
  const matP = MStd({ color: spec.livery.primary, roughness: 0.34, metalness: 0.22 });
  const matS = MStd({ color: spec.livery.secondary, roughness: 0.4, metalness: 0.16 });
  const matA = MStd({ color: spec.livery.accent, roughness: 0.44, metalness: 0.4 });
  const matG = new THREE.MeshPhysicalMaterial({ color: 0x3a769e, roughness: 0.08, metalness: 0.18, clearcoat: 1, emissive: 0x163954, emissiveIntensity: 0.28 });
  const matPod = MStd({ color: 0xdce6f0, roughness: 0.28, metalness: 0.7 }), matTire = MStd({ color: 0x1d2126, roughness: 0.85 });

  const makeWing = (hs, rc, tc, th, s, mat) => {
    const sh = new THREE.Shape(); sh.moveTo(0, -rc * 0.45); sh.lineTo(s * hs, -tc * 0.35); sh.lineTo(s * hs, tc * 0.65); sh.lineTo(0, rc * 0.55); sh.closePath();
    const eg = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false }); eg.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(eg, mat); m.castShadow = true; return m;
  };
  const makeProp = (r) => {
    const pg = new THREE.Group(); addM(pg, new THREE.ConeGeometry(r * 0.24, r * 0.5, 12), matA, 0, 0, -r * 0.24, -Math.PI / 2);
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3; addM(pg, new BG(r * 0.12, r * 0.9, 0.05), matA, -Math.sin(a) * r * 0.42, Math.cos(a) * r * 0.42, 0, 0, 0, a); }
    pg.add(new THREE.Mesh(new THREE.CircleGeometry(r * 0.98, 22), new THREE.MeshBasicMaterial({ color: 0xeaf2f9, transparent: true, opacity: 0.26, side: THREE.DoubleSide })));
    props.push(pg); return pg;
  };
  const nav = (hs, y, z) => {
    addM(g, new SG(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3030 }), -hs, y, z);
    addM(g, new SG(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0x38ff7a }), hs, y, z);
  };

  if (spec.wingConfig === 'twin-boom') {
    addM(g, new BG(2.1, 1.5, 5.2), matP).castShadow = true;
    noseCowl = addM(g, new CG(0.55, 1.05, 1.9, 12), matS, 0, -0.05, -3.5, Math.PI / 2);
    addM(g, new BG(1.75, 0.72, 2.2), matG, 0, 0.85, -1.1);
    for (const s of [-1, 1]) {
      const w = makeWing(7.6, 2.5, 1.5, 0.28, s, matS); w.position.set(0, 0.96, -0.2); g.add(w); if (s === -1) portWing = w;
      addM(g, new CG(0.28, 0.42, 8.8, 10), matS, s * 2.85, 0.55, 2.4, Math.PI / 2);
      addM(g, new BG(0.22, 2.1, 1.45), matP, s * 2.85, 1.55, 6.2);
      addM(g, new CG(0.55, 0.62, 2.8, 12), matP, s * 2.85, 0.52, -1.9, Math.PI / 2);
      const pr = makeProp(1.25); pr.position.set(s * 2.85, 0.52, -3.4); g.add(pr);
      addM(g, new CG(0.22, 0.22, 2.2, 8), matPod, s * 4.9, 0.38, -0.1, Math.PI / 2);
    }
    addM(g, new BG(6.2, 0.22, 1.25), matS, 0, 2.1, 6.2); nav(7.6, 0.86, -0.2);
  } else if (spec.wingConfig === 'low-wing') {
    addM(g, new CG(0.56, 0.74, 6.6, 14), matP, 0, 0, -0.2, Math.PI / 2).castShadow = true;
    addM(g, new THREE.ConeGeometry(0.56, 3.6, 12), matS, 0, 0.08, 4.9, Math.PI / 2);
    noseCowl = addM(g, new CG(0.42, 0.72, 1.7, 14), matP, 0, 0, -4.2, Math.PI / 2);
    addM(g, new SG(0.66, 14, 10), matG, 0, 0.62, -0.8).scale.set(0.92, 0.72, 2.1);
    for (const s of [-1, 1]) {
      const w = makeWing(5.8, 1.95, 1.05, 0.22, s, matS); w.position.set(0, -0.18, -0.35); w.rotation.z = s * 0.06; g.add(w); if (s === -1) portWing = w;
      addM(g, new BG(0.9, 0.24, 1.06), matP, s * 5.3, 0.14, -0.2);
      addM(g, new CG(0.15, 0.15, 1.5, 8), matPod, s * 2.3, -0.48, -0.3, Math.PI / 2);
    }
    addM(g, new BG(0.18, 1.85, 1.45), matP, 0, 1.05, 5.2); addM(g, new BG(3.8, 0.16, 0.95), matS, 0, 0.22, 5.3);
    const pr = makeProp(1.3); pr.position.set(0, 0, -5.05); g.add(pr); nav(5.75, 0.14, -0.2);
  } else {
    const f = addM(g, new CG(0.82, 0.92, 5.2, 12), matP, 0, 0.06, -0.5, Math.PI / 2); f.scale.set(0.92, 1, 1); f.castShadow = true;
    addM(g, new BG(1.56, 0.24, 5.15), matA, 0, -0.04, -0.5); addM(g, new BG(1.58, 0.14, 5.18), matS, 0, 0.14, -0.5);
    addM(g, new CG(0.3, 0.76, 5, 12), matP, 0, 0.16, 4.4, Math.PI / 2);
    noseCowl = addM(g, new CG(0.46, 0.84, 1.9, 14), matP, 0, -0.02, -3.95, Math.PI / 2);
    addM(g, new BG(1.36, 0.68, 2.05), matG, 0, 0.72, -1.55, 0.22);
    for (const s of [-1, 1]) {
      const w = makeWing(6.9, 2.25, 1.32, 0.26, s, matS); w.position.set(0, 1.24, -0.8); g.add(w); if (s === -1) portWing = w;
      addM(g, new BG(1.4, 0.28, 1.38), matP, s * 6.2, 1.12, -0.72);
      addM(g, new CG(0.055, 0.055, 3.75, 6), matA, s * 2.55, 0.24, -0.8, 0, 0, s * -1.06);
      addM(g, new CG(0.22, 0.22, 2.05, 10), matPod, s * 3.85, 0.76, -0.7, Math.PI / 2);
    }
    addM(g, new BG(0.2, 2.1, 1.65), matP, 0, 1.28, 6); addM(g, new BG(0.23, 0.34, 1.55), matA, 0, 1.72, 6);
    addM(g, new BG(4.5, 0.18, 1.12), matS, 0, 0.42, 6.1);
    const pr = makeProp(1.42); pr.position.set(0, -0.02, -4.92); g.add(pr); nav(6.95, 1.14, -0.75);
  }
  for (const [gx, gy, gz] of [[0, -1.25, -2.5], [-1.45, -1.25, 0.4], [1.45, -1.25, 0.4]]) {
    addM(g, new CG(0.07, 0.07, 1.1, 6), matA, gx, gy + 0.45, gz); addM(g, new CG(0.34, 0.34, 0.24, 12), matTire, gx, gy, gz, 0, 0, Math.PI / 2);
  }
  return { group: g, props, portWing, noseCowl };
}

function buildLiveCockpit(spec) {
  const BG = THREE.BoxGeometry, CG = THREE.CylinderGeometry, SG = THREE.SphereGeometry, PG = THREE.PlaneGeometry;
  const group = new THREE.Group();
  const cabinLight = new THREE.PointLight(0xdceaff, 16, 6.5, 1.4); cabinLight.position.set(0, 0.56, -0.35); group.add(cabinLight);

  const matPanel = MStd({ map: createSlatePanelTex(), color: 0x5c6b7c, emissive: 0x222c38, emissiveIntensity: 0.55, roughness: 0.62, metalness: 0.18 });
  const matGlare = MStd({ map: createGlareTex(), color: 0x3b4654, emissive: 0x1a222c, emissiveIntensity: 0.5, roughness: 0.82, metalness: 0.12 });
  const matFrame = MStd({ color: 0x4b5b6e, emissive: 0x1d2633, emissiveIntensity: 0.52, roughness: 0.54, metalness: 0.22 });
  const matBevel = MStd({ color: 0x8ea2b8, emissive: 0x2b3644, emissiveIntensity: 0.4, roughness: 0.38, metalness: 0.35 });
  const matCowl = MStd({ color: spec.livery.cowling, emissive: spec.livery.cowling, emissiveIntensity: 0.22, roughness: 0.34, metalness: 0.18 });
  const matTrim = MStd({ color: spec.livery.secondary, roughness: 0.38 });
  const gripMat = MStd({ color: 0x2d3742, emissive: 0x121820, emissiveIntensity: 0.4, roughness: 0.68, metalness: 0.1 });

  addM(group, new CG(0.24, 0.58, 1.62, 16, 1, false, -Math.PI * 0.5, Math.PI), matCowl, 0, 0.17, -2.06, Math.PI / 2 - 0.12).scale.set(1.18, 0.42, 1);
  addM(group, new SG(0.22, 12, 10), matTrim, 0, 0.08, -2.86).scale.set(1.1, 0.4, 0.6);
  addM(group, new BG(2.8, 0.05, 0.24), matGlare, 0, 0.29, -1.30);
  addM(group, new BG(2.8, 0.018, 0.03), matBevel, 0, 0.268, -1.18);
  addM(group, new BG(2.78, 0.96, 0.1), matPanel, 0, -0.20, -1.26, -0.05);

  for (const s of [-1, 1]) {
    addM(group, new BG(0.14, 0.95, 1.45), matFrame, s * 1.12, -0.18, -0.68);
    addM(group, new BG(0.064, 0.84, 0.068), matFrame, s * 0.83, 0.73, -1.17, 0.11, 0, s * 0.15);
    addM(group, new BG(0.016, 0.82, 0.022), matBevel, s * 0.795, 0.73, -1.138, 0.11, 0, s * 0.15);
  }
  addM(group, new BG(1.78, 0.065, 0.075), matFrame, 0, 1.12, -1.06);

  // 2x High-Res Annunciator & 6-Dial Flight Instrument Panel
  const lCan = document.createElement('canvas'); lCan.width = 1024; lCan.height = 112;
  const lCtx = lCan.getContext('2d'), lTex = new THREE.CanvasTexture(lCan); lTex.colorSpace = THREE.SRGBColorSpace;
  addM(group, new PG(1.12, 0.072), new THREE.MeshBasicMaterial({ map: lTex }), -0.01, 0.185, -1.198, -0.05);

  const gCan = document.createElement('canvas'); gCan.width = 1024; gCan.height = 342;
  const gCtx = gCan.getContext('2d'), gTex = new THREE.CanvasTexture(gCan); gTex.colorSpace = THREE.SRGBColorSpace;
  addM(group, new PG(1.06, 0.34), new THREE.MeshBasicMaterial({ map: gTex }), -0.01, -0.032, -1.198, -0.05);

  const bGeo = new THREE.TorusGeometry(0.075, 0.009, 8, 22);
  for (const gy of [0.050, -0.112]) for (const gx of [-0.36, -0.01, 0.34]) addM(group, bGeo, matBevel, gx, gy, -1.188, -0.05);
  const yokeCol = new THREE.Group(); yokeCol.position.set(-0.56, -0.048, -0.96);
  addM(yokeCol, new CG(0.02, 0.024, 0.32, 10), matBevel, 0, 0, -0.14, Math.PI / 2);
  const yokeWheel = new THREE.Group();
  addM(yokeWheel, new CG(0.018, 0.018, 0.25, 12), gripMat, 0, 0, 0, 0, 0, Math.PI / 2);
  addM(yokeWheel, new CG(0.046, 0.046, 0.044, 16), matBevel, 0, 0, 0, Math.PI / 2);
  addM(yokeWheel, new CG(0.036, 0.036, 0.05, 14), matCowl, 0, 0, 0.002, Math.PI / 2);
  for (const s of [-1, 1]) {
    addM(yokeWheel, new CG(0.019, 0.022, 0.14, 14), gripMat, s * 0.132, 0.06, 0, 0, 0, s * -0.15);
    addM(yokeWheel, new CG(0.016, 0.019, 0.014, 14), gripMat, s * 0.143, 0.132, 0, 0, 0, s * -0.15);
    addM(yokeWheel, new CG(0.022, 0.022, 0.014, 12), matBevel, s * 0.122, 0.002, 0, 0, 0, s * -0.15);
  }
  yokeCol.add(yokeWheel); group.add(yokeCol);
  const quad = new THREE.Group(); quad.position.set(0.58, -0.068, -0.95); quad.rotation.x = 0.30;
  addM(quad, new BG(0.29, 0.135, 0.23), matFrame);
  addM(quad, new PG(0.27, 0.21), new THREE.MeshBasicMaterial({ map: createNotchTex() }), 0, 0.07, 0, -Math.PI / 2);
  const mkLev = (lx, h, kn) => {
    const p = new THREE.Group(); p.position.set(lx, 0.04, 0);
    addM(p, new CG(0.008, 0.01, h, 8), matBevel, 0, h * 0.5, 0); kn.position.y = h; p.add(kn); quad.add(p); return p;
  };
  const thrKn = new THREE.Mesh(new CG(0.02, 0.02, 0.066, 14), gripMat); thrKn.rotation.z = Math.PI / 2;
  const thrP = mkLev(-0.085, 0.175, thrKn);
  const mixGrp = new THREE.Group(), mixMat = MStd({ color: 0xb81f1e, emissive: 0x350808, emissiveIntensity: 0.26, roughness: 0.42, metalness: 0.18 });
  addM(mixGrp, new CG(0.019, 0.019, 0.052, 14), mixMat, 0, 0, 0, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) addM(mixGrp, new CG(0.02, 0.02, 0.008, 12), matBevel, s * 0.028, 0, 0, 0, 0, Math.PI / 2);
  const mixP = mkLev(0.0, 0.182, mixGrp);
  const flpP = mkLev(0.085, 0.16, new THREE.Mesh(new BG(0.048, 0.016, 0.036), matTrim));
  group.add(quad);

  return {
    group,
    update(flight, spec) {
      const trimBias = flight.aeroEffects?.rollDrift > 0.02 ? -0.28 : 0;
      yokeWheel.rotation.z = -flight.roll * 1.15 + trimBias; yokeCol.position.z = -0.95 - flight.pitch * 0.08;
      thrP.rotation.x = 0.36 - flight.throttle * 0.8; mixP.rotation.x = -0.02; flpP.rotation.x = flight.flaps >= 0.25 ? -0.38 : 0.24;
      drawAviationDials(gCtx, gCan.width, gCan.height, flight, spec); gTex.needsUpdate = true;
      drawAnnunciator(lCtx, lCan.width, lCan.height, flight, spec.code); lTex.needsUpdate = true;
    },
  };
}

function createSlatePanelTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const ctx = c.getContext('2d');
  ctx.fillStyle = '#4e5b6b'; ctx.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 2) { ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.05)'; ctx.fillRect(0, y, 512, 1); }
  for (let x = 66; x <= 446; x += 38) for (const y of [22, 234]) { ctx.fillStyle = '#9aa8b8'; ctx.beginPath(); ctx.arc(x, y, 2.8, 0, Math.PI * 2); ctx.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function createGlareTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const ctx = c.getContext('2d');
  ctx.fillStyle = '#38424f'; ctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 1400; i++) { const s = 48 + ((i * 19) % 24); ctx.fillStyle = `rgb(${s},${s + 6},${s + 12})`; ctx.fillRect((i * 53) % 256, (i * 97) % 128, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function createNotchTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const ctx = c.getContext('2d');
  ctx.fillStyle = '#435060'; ctx.fillRect(0, 0, 256, 256);
  ['THR', 'MIX', 'FLP'].forEach((lbl, idx) => {
    const sx = [52, 128, 204][idx];
    ctx.fillStyle = '#141920'; ctx.fillRect(sx - 9, 20, 18, 160);
    ctx.fillStyle = '#d4e2f0'; for (let y = 30; y <= 170; y += 35) ctx.fillRect(sx - 21, y, 10, 4);
    ctx.font = 'bold 24px monospace'; ctx.textAlign = 'center'; ctx.fillText(lbl, sx, 212);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function drawAviationDials(ctx, w, h, flight, spec) {
  ctx.save(); ctx.scale(w / 768, h / 256);
  ctx.fillStyle = '#3e4a58'; ctx.fillRect(0, 0, 768, 256);
  const pos = [[128, 66], [384, 66], [640, 66], [128, 190], [384, 190], [640, 190]], r = 55;
  const bg = (cx, cy) => { ctx.fillStyle = '#0e151d'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#708499'; ctx.lineWidth = 3; ctx.stroke(); };
  const arc = (cx, cy, rr, a0, a1, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(cx, cy, rr, a0, a1); ctx.stroke(); };
  const ndl = (cx, cy, len, a, col, lw = 3) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); ctx.stroke(); ctx.fillStyle = '#dce4ec'; ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill(); };

  const f = (t, sz, y) => { ctx.font = `bold ${sz}px monospace`; ctx.textAlign = 'center'; return (s, x, yy = y) => ctx.fillText(s, x, yy); };
  const [ax, ay] = pos[0]; bg(ax, ay);
  const aOf = (kt) => -Math.PI * 0.90 + Math.min(1, kt / 120) * Math.PI * 1.18;
  arc(ax, ay, r - 6, aOf(spec.stallFlapsKts), aOf(66), '#e8f4ff', 4); arc(ax, ay, r - 11, aOf(spec.stallCleanKts), aOf(spec.cruiseKts + 16), '#38d97c', 5);
  arc(ax, ay, r - 11, aOf(spec.cruiseKts + 16), aOf(spec.maxKts), '#f7c234', 5); arc(ax, ay, r - 9, aOf(spec.maxKts), aOf(spec.maxKts + 4), '#ff3b30', 7);
  ctx.fillStyle = '#c8daec'; const f10 = f(0, 10); f10('ASI', ax, ay - 12);
  for (const k of [40, 60, 80, 100]) { const a = aOf(k); f10(String(k), ax + Math.cos(a) * (r - 22), ay + Math.sin(a) * (r - 22) + 3); }
  ctx.fillStyle = '#182430'; ctx.fillRect(ax - 27, ay + 14, 54, 18); ctx.strokeStyle = '#ffdf6b'; ctx.lineWidth = 1; ctx.strokeRect(ax - 27, ay + 14, 54, 18);
  ctx.fillStyle = '#fff'; f(0, 13)(`${Math.round(flight.iasKts)} KT`, ax, ay + 27); ndl(ax, ay, r - 12, aOf(flight.iasKts), '#ffe066');

  const [hx, hy] = pos[1];
  ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, r - 2, 0, Math.PI * 2); ctx.clip(); ctx.translate(hx, hy); ctx.rotate(flight.roll);
  const pOff = flight.pitch * 90; ctx.fillStyle = '#2576c4'; ctx.fillRect(-70, -70 + pOff, 140, 70); ctx.fillStyle = '#754f2d'; ctx.fillRect(-70, pOff, 140, 70);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-58, pOff); ctx.lineTo(58, pOff); ctx.stroke();
  ctx.lineWidth = 1.4; for (const deg of [-10, -5, 5, 10]) { const ly = pOff - deg * 2.8, lw = Math.abs(deg) === 10 ? 18 : 10; ctx.beginPath(); ctx.moveTo(-lw, ly); ctx.lineTo(lw, ly); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = '#708499'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffbe30'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hx - 24, hy); ctx.lineTo(hx - 7, hy); ctx.lineTo(hx, hy + 5); ctx.lineTo(hx + 7, hy); ctx.lineTo(hx + 24, hy); ctx.stroke();

  const [lx, ly] = pos[2]; bg(lx, ly); ctx.fillStyle = '#d4e4f2'; const l10 = f(0, 10);
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, rad = (i >= 4 && i <= 6) ? r - 9 : r - 12; l10(String(i), lx + Math.cos(a) * rad, ly + Math.sin(a) * rad + 3); }
  const aglR = Math.round(flight.aglFeet);
  ctx.fillStyle = '#182430'; ctx.fillRect(lx - 22, ly + 6, 44, 15); ctx.strokeStyle = '#57daf7'; ctx.lineWidth = 1; ctx.strokeRect(lx - 22, ly + 6, 44, 15);
  ctx.fillStyle = '#fff'; f(0, 11.5)(`${aglR} FT`, lx, ly + 17);
  ndl(lx, ly, r - 24, -Math.PI / 2 + ((aglR % 10000) / 10000) * Math.PI * 2, '#9ec4e6'); ndl(lx, ly, r - 13, -Math.PI / 2 + ((aglR % 1000) / 1000) * Math.PI * 2, '#fff');

  const [fx, fy] = pos[3]; bg(fx, fy);
  const fPct = Math.round((flight.fuel / Math.max(1, flight.fuelMax)) * 100), fAng = -Math.PI * 0.78 + (fPct / 100) * Math.PI * 1.06;
  arc(fx, fy, r - 8, -Math.PI * 0.78, -Math.PI * 0.45, '#ff453a', 5); arc(fx, fy, r - 8, -Math.PI * 0.45, Math.PI * 0.28, '#2eb872', 5);
  ctx.fillStyle = '#b4cae0'; f(0, 11)('FUEL', fx, fy - 17); ctx.fillStyle = '#fff'; f(0, 16)(`${fPct}%`, fx, fy + 28);
  ndl(fx, fy, r - 11, fAng, '#fff4b8', 3.8); ctx.fillStyle = '#ff8c2e'; ctx.beginPath(); ctx.arc(fx + Math.cos(fAng) * (r - 12), fy + Math.sin(fAng) * (r - 12), 3, 0, Math.PI * 2); ctx.fill();

  const [cx, cy] = pos[4]; bg(cx, cy); const hdg = Math.round(((flight.heading * 180) / Math.PI + 360) % 360);
  ctx.fillStyle = '#d4e6f7'; const c10 = f(0, 10);
  for (const [deg, lbl] of [[0, 'N'], [90, 'E'], [180, 'S'], [270, 'W']]) { const a = ((deg - hdg) * Math.PI) / 180 - Math.PI / 2; c10(lbl, cx + Math.cos(a) * (r - 15), cy + Math.sin(a) * (r - 15) + 3); }
  ctx.fillStyle = '#ffbe30'; ctx.beginPath(); ctx.moveTo(cx, cy - 15); ctx.lineTo(cx - 5, cy - 6); ctx.lineTo(cx + 5, cy - 6); ctx.fill();
  ctx.fillStyle = '#fff'; f(0, 15)(String(hdg).padStart(3, '0') + '°', cx, cy + 28);

  const [vx, vy] = pos[5]; bg(vx, vy); ctx.fillStyle = '#9db5ce'; const v10 = f(0, 10);
  v10('VSI', vx, vy - 18); v10('0', vx - r + 15, vy + 3); v10('+5', vx, vy - r + 16); v10('-5', vx, vy + r - 9);
  ctx.fillStyle = '#fff'; f(0, 14)(`${flight.vsiMps >= 0 ? '+' : ''}${flight.vsiMps.toFixed(1)}`, vx + 8, vy + 24);
  ndl(vx, vy, r - 12, Math.PI + Math.max(-1.6, Math.min(1.6, flight.vsiMps * 0.22)), '#fff');
  ctx.restore();
}

function drawAnnunciator(ctx, w, h, flight, code) {
  ctx.save(); ctx.scale(w / 512, h / 56);
  ctx.fillStyle = '#202934'; ctx.fillRect(0, 0, 512, 56); ctx.strokeStyle = '#708499'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, 510, 54);
  [['GEAR', flight.zones.gear.status], ['WING', flight.zones.wing.status], ['TAIL', flight.zones.tail.status]].forEach(([nm, st], i) => {
    const x = 10 + i * 86, bg = st === 'OK' ? '#17593a' : st === 'WARN' ? '#855810' : '#7a1919', fg = st === 'OK' ? '#6dffb3' : st === 'WARN' ? '#ffd866' : '#ff6b6b';
    ctx.fillStyle = bg; ctx.fillRect(x, 8, 78, 40); ctx.strokeStyle = fg; ctx.lineWidth = 2; ctx.strokeRect(x, 8, 78, 40);
    ctx.fillStyle = fg; ctx.font = 'bold 17px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(nm, x + 39, 29);
  });
  const wetPct = Math.round((flight.runwayWetness || 0) * 100);
  const txt = flight.aeroEffects?.label !== 'NOMINAL TRIM' ? flight.aeroEffects.label : wetPct >= 30 ? `RWY WET ${wetPct}% · +${Math.round(wetPct * 0.45)}% BRAKE` : `${code} · NOMINAL TRIM`;
  ctx.fillStyle = flight.aeroEffects?.label !== 'NOMINAL TRIM' ? '#ffd866' : '#7ce8ff';
  ctx.font = 'bold 16px monospace'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 500, 29);
  ctx.restore();
}
function MStd(o) { return new THREE.MeshStandardMaterial(o); }
function addM(p, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rx || ry || rz) m.rotation.set(rx, ry, rz); p.add(m); return m; }
