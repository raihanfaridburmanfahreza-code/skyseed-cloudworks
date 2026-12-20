// 3 sculpted airframes with tapered wings, struts, prop blur, crash-bent wing state, and a well-lit brushed-slate
// 3D cockpit with unclipped GEAR/WING/TAIL bar, authentic aviation dials, visible moving yoke, & 3-lever notched throttle.

import * as THREE from '../vendor/three.min.js';

export function createAircraftSystem(scene, aircraft) {
  const root = new THREE.Group(); root.rotation.order = 'YXZ'; scene.add(root);
  let currentModel = null, propDiscs = [], portWingRef = null, noseCowlRef = null, cockpitRig = null;

  function buildForAircraft(spec) {
    if (currentModel) root.remove(currentModel);
    if (cockpitRig) root.remove(cockpitRig.group);
    const b = buildAirframeMesh(spec);
    currentModel = b.group; propDiscs = b.props; portWingRef = b.portWing; noseCowlRef = b.noseCowl;
    root.add(currentModel);
    cockpitRig = buildLiveCockpit(spec); cockpitRig.group.visible = false; root.add(cockpitRig.group);
  }
  buildForAircraft(aircraft);

  return {
    root, rebuild: buildForAircraft,
    setCameraMode(mode) { const c = mode === 'cockpit'; if (currentModel) currentModel.visible = !c; if (cockpitRig) cockpitRig.group.visible = c; },
    update(flight, spec, controls, mode) {
      root.position.set(flight.x, flight.y, flight.z);
      root.rotation.set(flight.pitch, -flight.heading, -flight.roll, 'YXZ');
      for (const p of propDiscs) p.rotation.z = flight.propAngle;
      if (mode === 'cockpit' && cockpitRig) cockpitRig.update(flight, spec);
    },
    setCrashPose(x, y, z, heading, tp, tr) {
      root.position.set(x, y, z); root.rotation.set(tp, -heading, tr, 'YXZ');
      if (currentModel) currentModel.visible = true;
      if (cockpitRig) cockpitRig.group.visible = false;
      if (portWingRef) {
        portWingRef.rotation.set(0, 0.24, -0.34); portWingRef.position.y -= 0.25;
        portWingRef.material = new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.9, flatShading: true });
      }
      if (noseCowlRef) noseCowlRef.material = new THREE.MeshStandardMaterial({ color: 0x262322, roughness: 0.92 });
    },
  };
}

function buildAirframeMesh(spec) {
  const g = new THREE.Group(), props = [];
  let portWing = null, noseCowl = null;
  const matP = new THREE.MeshStandardMaterial({ color: spec.livery.primary, roughness: 0.34, metalness: 0.22 });
  const matS = new THREE.MeshStandardMaterial({ color: spec.livery.secondary, roughness: 0.4, metalness: 0.16 });
  const matA = new THREE.MeshStandardMaterial({ color: spec.livery.accent, roughness: 0.44, metalness: 0.4 });
  const matG = new THREE.MeshPhysicalMaterial({ color: 0x3a769e, roughness: 0.08, metalness: 0.18, clearcoat: 1, emissive: 0x163954, emissiveIntensity: 0.28 });
  const matPod = new THREE.MeshStandardMaterial({ color: 0xdce6f0, roughness: 0.28, metalness: 0.7 });
  const matTire = new THREE.MeshStandardMaterial({ color: 0x1d2126, roughness: 0.85 });

  const makeWing = (hs, rc, tc, th, s, mat) => {
    const sh = new THREE.Shape();
    sh.moveTo(0, -rc * 0.45); sh.lineTo(s * hs, -tc * 0.35); sh.lineTo(s * hs, tc * 0.65); sh.lineTo(0, rc * 0.55); sh.closePath();
    const eg = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false }); eg.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(eg, mat); m.castShadow = true; return m;
  };
  const makeProp = (r) => {
    const pg = new THREE.Group();
    const sp = new THREE.Mesh(new THREE.ConeGeometry(r * 0.24, r * 0.5, 12), matA); sp.rotation.x = -Math.PI / 2; sp.position.z = -r * 0.24; pg.add(sp);
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(r * 0.12, r * 0.9, 0.05), matA);
      b.rotation.z = (i * Math.PI * 2) / 3; b.position.set(-Math.sin(b.rotation.z) * r * 0.42, Math.cos(b.rotation.z) * r * 0.42, 0); pg.add(b);
    }
    pg.add(new THREE.Mesh(new THREE.CircleGeometry(r * 0.98, 22), new THREE.MeshBasicMaterial({ color: 0xeaf2f9, transparent: true, opacity: 0.26, side: THREE.DoubleSide })));
    props.push(pg); return pg;
  };
  const nav = (hs, y, z) => {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3030 })); l.position.set(-hs, y, z);
    const r = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0x38ff7a })); r.position.set(hs, y, z);
    g.add(l, r);
  };

  if (spec.wingConfig === 'twin-boom') {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 5.2), matP); pod.castShadow = true; g.add(pod);
    noseCowl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.05, 1.9, 12), matS); noseCowl.rotation.x = Math.PI / 2; noseCowl.position.set(0, -0.05, -3.5); g.add(noseCowl);
    const can = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 2.2), matG); can.position.set(0, 0.85, -1.1); g.add(can);
    for (const s of [-1, 1]) {
      const w = makeWing(7.6, 2.5, 1.5, 0.28, s, matS); w.position.set(0, 0.96, -0.2); g.add(w); if (s === -1) portWing = w;
      const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 8.8, 10), matS); bm.rotation.x = Math.PI / 2; bm.position.set(s * 2.85, 0.55, 2.4); g.add(bm);
      const fn = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.1, 1.45), matP); fn.position.set(s * 2.85, 1.55, 6.2); g.add(fn);
      const nc = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 2.8, 12), matP); nc.rotation.x = Math.PI / 2; nc.position.set(s * 2.85, 0.52, -1.9); g.add(nc);
      const pr = makeProp(1.25); pr.position.set(s * 2.85, 0.52, -3.4); g.add(pr);
      const rk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.2, 8), matPod); rk.rotation.x = Math.PI / 2; rk.position.set(s * 4.9, 0.38, -0.1); g.add(rk);
    }
    const hs = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.22, 1.25), matS); hs.position.set(0, 2.1, 6.2); g.add(hs);
    nav(7.6, 0.86, -0.2);
  } else if (spec.wingConfig === 'low-wing') {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.74, 6.6, 14), matP); f.rotation.x = Math.PI / 2; f.position.z = -0.2; f.castShadow = true; g.add(f);
    const tc = new THREE.Mesh(new THREE.ConeGeometry(0.56, 3.6, 12), matS); tc.rotation.x = Math.PI / 2; tc.position.set(0, 0.08, 4.9); g.add(tc);
    noseCowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.72, 1.7, 14), matP); noseCowl.rotation.x = Math.PI / 2; noseCowl.position.z = -4.2; g.add(noseCowl);
    const can = new THREE.Mesh(new THREE.SphereGeometry(0.66, 14, 10), matG); can.scale.set(0.92, 0.72, 2.1); can.position.set(0, 0.62, -0.8); g.add(can);
    for (const s of [-1, 1]) {
      const w = makeWing(5.8, 1.95, 1.05, 0.22, s, matS); w.position.set(0, -0.18, -0.35); w.rotation.z = s * 0.06; g.add(w); if (s === -1) portWing = w;
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.24, 1.06), matP); tip.position.set(s * 5.3, 0.14, -0.2); g.add(tip);
      const rl = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.5, 8), matPod); rl.rotation.x = Math.PI / 2; rl.position.set(s * 2.3, -0.48, -0.3); g.add(rl);
    }
    const vf = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.85, 1.45), matP); vf.position.set(0, 1.05, 5.2); g.add(vf);
    const hs = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 0.95), matS); hs.position.set(0, 0.22, 5.3); g.add(hs);
    const pr = makeProp(1.3); pr.position.set(0, 0, -5.05); g.add(pr); nav(5.75, 0.14, -0.2);
  } else {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.92, 5.2, 12), matP); f.rotation.x = Math.PI / 2; f.scale.set(0.92, 1, 1); f.position.set(0, 0.06, -0.5); f.castShadow = true; g.add(f);
    const st = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.24, 5.15), matA); st.position.set(0, -0.04, -0.5); g.add(st);
    const bd = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.14, 5.18), matS); bd.position.set(0, 0.14, -0.5); g.add(bd);
    const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.76, 5, 12), matP); tb.rotation.x = Math.PI / 2; tb.position.set(0, 0.16, 4.4); g.add(tb);
    noseCowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.84, 1.9, 14), matP); noseCowl.rotation.x = Math.PI / 2; noseCowl.position.set(0, -0.02, -3.95); g.add(noseCowl);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.68, 2.05), matG); gl.position.set(0, 0.72, -1.55); gl.rotation.x = 0.22; g.add(gl);
    for (const s of [-1, 1]) {
      const w = makeWing(6.9, 2.25, 1.32, 0.26, s, matS); w.position.set(0, 1.24, -0.8); g.add(w); if (s === -1) portWing = w;
      const tip = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.28, 1.38), matP); tip.position.set(s * 6.2, 1.12, -0.72); g.add(tip);
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.75, 6), matA); str.position.set(s * 2.55, 0.24, -0.8); str.rotation.z = s * -1.06; g.add(str);
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.05, 10), matPod); pod.rotation.x = Math.PI / 2; pod.position.set(s * 3.85, 0.76, -0.7); g.add(pod);
    }
    const vf = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.1, 1.65), matP); vf.position.set(0, 1.28, 6); g.add(vf);
    const fs = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.34, 1.55), matA); fs.position.set(0, 1.72, 6); g.add(fs);
    const hs = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.18, 1.12), matS); hs.position.set(0, 0.42, 6.1); g.add(hs);
    const pr = makeProp(1.42); pr.position.set(0, -0.02, -4.92); g.add(pr); nav(6.95, 1.14, -0.75);
  }
  for (const [gx, gy, gz] of [[0, -1.25, -2.5], [-1.45, -1.25, 0.4], [1.45, -1.25, 0.4]]) {
    const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 6), matA); lg.position.set(gx, gy + 0.45, gz); g.add(lg);
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12), matTire); wh.rotation.z = Math.PI / 2; wh.position.set(gx, gy, gz); g.add(wh);
  }
  return { group: g, props, portWing, noseCowl };
}

// Well-lit Brushed-Slate 3D Cockpit (interior fill light -> ZERO black voids, 100% unclipped annunciator, visible yoke & 3-lever throttle!)
function buildLiveCockpit(spec) {
  const group = new THREE.Group();
  // Dedicated cockpit interior cabin light so pilot-facing brushed metal & beveled pillars NEVER go black in sun back-shadow!
  const cabinLight = new THREE.PointLight(0xdceaff, 16, 6.5, 1.4);
  cabinLight.position.set(0, 0.56, -0.35);
  group.add(cabinLight);

  const panelTex = createSlatePanelTex(), glareTex = createGlareTex();
  const matPanel = new THREE.MeshStandardMaterial({ map: panelTex, color: 0x5c6b7c, emissive: 0x222c38, emissiveIntensity: 0.55, roughness: 0.62, metalness: 0.18 });
  const matGlare = new THREE.MeshStandardMaterial({ map: glareTex, color: 0x3b4654, emissive: 0x1a222c, emissiveIntensity: 0.5, roughness: 0.82, metalness: 0.12 });
  const matFrame = new THREE.MeshStandardMaterial({ color: 0x4b5b6e, emissive: 0x1d2633, emissiveIntensity: 0.52, roughness: 0.54, metalness: 0.22 });
  const matBevel = new THREE.MeshStandardMaterial({ color: 0x8ea2b8, emissive: 0x2b3644, emissiveIntensity: 0.4, roughness: 0.38, metalness: 0.35 });
  const matCowl = new THREE.MeshStandardMaterial({ color: spec.livery.cowling, emissive: spec.livery.cowling, emissiveIntensity: 0.22, roughness: 0.34, metalness: 0.18 });
  const matTrim = new THREE.MeshStandardMaterial({ color: spec.livery.secondary, roughness: 0.38 });

  // Livery-colored nose cowling sloping cleanly below runway horizon
  const cowling = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.58, 1.62, 16, 1, false, -Math.PI * 0.5, Math.PI), matCowl);
  cowling.rotation.x = Math.PI / 2 - 0.12; cowling.scale.set(1.18, 0.42, 1); cowling.position.set(0, 0.17, -2.06); group.add(cowling);
  const cNose = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), matTrim); cNose.scale.set(1.1, 0.4, 0.6); cNose.position.set(0, 0.08, -2.86); group.add(cNose);

  // Recessed short glareshield (z=-1.30, depth 0.22 -> NEVER clips the annunciator strip below it!)
  const glare = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.05, 0.24), matGlare); glare.position.set(0, 0.29, -1.30); group.add(glare);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.018, 0.03), matBevel); lip.position.set(0, 0.268, -1.18); group.add(lip);

  const mainPanel = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.96, 0.1), matPanel);
  mainPanel.position.set(0, -0.20, -1.26); mainPanel.rotation.x = -0.05; group.add(mainPanel);

  for (const s of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 1.45), matFrame); sw.position.set(s * 1.12, -0.18, -0.68); group.add(sw);
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.96, 0.07), matFrame); pil.position.set(s * 0.80, 0.68, -1.16); pil.rotation.set(0.12, 0, s * 0.16); group.add(pil);
    const bev = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.94, 0.025), matBevel); bev.position.set(s * 0.764, 0.68, -1.125); bev.rotation.set(0.12, 0, s * 0.16); group.add(bev);
  }
  const bow = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.065, 0.075), matFrame); bow.position.set(0, 1.12, -1.06); group.add(bow);

  // 100% UNCLIPPED integrated GEAR | WING | TAIL + aero-trim LED bar cleanly recessed at y=0.175!
  const lampCanvas = document.createElement('canvas'); lampCanvas.width = 512; lampCanvas.height = 56;
  const lCtx = lampCanvas.getContext('2d'), lampTex = new THREE.CanvasTexture(lampCanvas); lampTex.colorSpace = THREE.SRGBColorSpace;
  const lampFace = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.072), new THREE.MeshBasicMaterial({ map: lampTex }));
  lampFace.position.set(-0.01, 0.185, -1.198); lampFace.rotation.x = -0.05; group.add(lampFace);

  // 6 authentic backlit aviation dials cleanly positioned beneath the LED bar (y=-0.032)
  const gCanvas = document.createElement('canvas'); gCanvas.width = 768; gCanvas.height = 256;
  const gCtx = gCanvas.getContext('2d'), gTex = new THREE.CanvasTexture(gCanvas); gTex.colorSpace = THREE.SRGBColorSpace;
  const gFace = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.34), new THREE.MeshBasicMaterial({ map: gTex }));
  gFace.position.set(-0.01, -0.032, -1.198); gFace.rotation.x = -0.05; group.add(gFace);

  const bGeo = new THREE.TorusGeometry(0.075, 0.009, 8, 22);
  for (const gy of [0.050, -0.112]) {
    for (const gx of [-0.36, -0.01, 0.34]) {
      const bz = new THREE.Mesh(bGeo, matBevel); bz.position.set(gx, gy, -1.188); bz.rotation.x = -0.05; group.add(bz);
    }
  }

  // Clearly Visible Sculpted 3D Control Yoke (lower-left x=-0.56, y=-0.045 — BOTH horns + cobalt hub 100% in frame, clear of dials!)
  const yokeCol = new THREE.Group(); yokeCol.position.set(-0.56, -0.045, -0.96);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.32, 10), matBevel);
  shaft.rotation.x = Math.PI / 2; shaft.position.z = -0.14; yokeCol.add(shaft);
  const yokeWheel = new THREE.Group();
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x455260, emissive: 0x1c242e, emissiveIntensity: 0.45, roughness: 0.48, metalness: 0.2 });
  yokeWheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.04), gripMat));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.048, 12), matCowl); hub.rotation.x = Math.PI / 2; yokeWheel.add(hub);
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.155, 10), gripMat);
    horn.position.set(s * 0.135, 0.065, 0); horn.rotation.z = s * -0.14; yokeWheel.add(horn);
  }
  yokeCol.add(yokeWheel); group.add(yokeCol);

  // Raised & Tilted 3-Lever Notched Throttle Quadrant (lower-right x=+0.58, y=-0.095 — all 3 levers + notch plate 100% visible!)
  const quadGroup = new THREE.Group(); quadGroup.position.set(0.58, -0.095, -0.95); quadGroup.rotation.x = 0.24;
  quadGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.22), matFrame));
  const notchFace = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.20), new THREE.MeshBasicMaterial({ map: createNotchTex() }));
  notchFace.rotation.x = -Math.PI / 2; notchFace.position.set(0, 0.072, 0); quadGroup.add(notchFace);

  const makeLever = (lx, h, knobMesh) => {
    const p = new THREE.Group(); p.position.set(lx, 0.04, 0);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, h, 8), matBevel); st.position.y = h * 0.5;
    knobMesh.position.y = h; p.add(st, knobMesh); quadGroup.add(p); return p;
  };
  const thrKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.062, 12), gripMat); thrKnob.rotation.z = Math.PI / 2;
  const thrPivot = makeLever(-0.085, 0.18, thrKnob);
  const mixPivot = makeLever(0.0, 0.19, new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), new THREE.MeshStandardMaterial({ color: 0xe62e26, emissive: 0x551010, emissiveIntensity: 0.35, roughness: 0.28 })));
  const flapPivot = makeLever(0.085, 0.165, new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.024, 0.03), matTrim));
  group.add(quadGroup);

  return {
    group,
    update(flight, spec) {
      yokeWheel.rotation.z = -flight.roll * 1.15; yokeCol.position.z = -0.95 - flight.pitch * 0.08;
      // Distinct staggered angles so all 3 levers read clearly from pilot camera!
      thrPivot.rotation.x = 0.36 - flight.throttle * 0.8;
      mixPivot.rotation.x = -0.08;
      flapPivot.rotation.x = flight.flaps >= 0.25 ? -0.44 : 0.26;
      drawAviationDials(gCtx, gCanvas.width, gCanvas.height, flight, spec); gTex.needsUpdate = true;
      drawAnnunciator(lCtx, lampCanvas.width, lampCanvas.height, flight, spec.code); lampTex.needsUpdate = true;
    },
  };
}

function createSlatePanelTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#4e5b6b'; ctx.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 2) { ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'; ctx.fillRect(0, y, 512, 1); }
  for (let x = 18; x < 512; x += 38) for (const y of [14, 242]) { ctx.fillStyle = '#9aa8b8'; ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function createGlareTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#38424f'; ctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 1800; i++) { const s = 48 + ((i * 19) % 24); ctx.fillStyle = `rgb(${s},${s + 6},${s + 12})`; ctx.fillRect((i * 53) % 256, (i * 97) % 128, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function createNotchTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#435060'; ctx.fillRect(0, 0, 128, 128);
  for (const sx of [26, 64, 102]) {
    ctx.fillStyle = '#141920'; ctx.fillRect(sx - 5, 14, 10, 100);
    ctx.fillStyle = '#d4e2f0'; for (let y = 20; y <= 108; y += 22) ctx.fillRect(sx - 12, y, 6, 2.5);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function drawAviationDials(ctx, w, h, flight, spec) {
  ctx.fillStyle = '#3e4a58'; ctx.fillRect(0, 0, w, h);
  const pos = [[128, 66], [384, 66], [640, 66], [128, 190], [384, 190], [640, 190]], r = 55;
  const bg = (cx, cy) => { ctx.fillStyle = '#0e151d'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#708499'; ctx.lineWidth = 3; ctx.stroke(); };
  const arc = (cx, cy, rr, a0, a1, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(cx, cy, rr, a0, a1); ctx.stroke(); };
  const ndl = (cx, cy, len, a, col) => { ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); ctx.stroke(); ctx.fillStyle = '#dce4ec'; ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill(); };

  // 1. ASI: color arcs cleanly above 6-o'clock + crisp digital inset box (ZERO "52 KT" vs "100" collision!)
  const [ax, ay] = pos[0]; bg(ax, ay);
  const aOf = (kt) => -Math.PI * 0.85 + Math.min(1, kt / 120) * Math.PI * 1.15;
  arc(ax, ay, r - 6, aOf(spec.stallFlapsKts), aOf(66), '#e8f4ff', 4);
  arc(ax, ay, r - 11, aOf(spec.stallCleanKts), aOf(spec.cruiseKts + 16), '#38d97c', 5);
  arc(ax, ay, r - 11, aOf(spec.cruiseKts + 16), aOf(spec.maxKts), '#f7c234', 5);
  arc(ax, ay, r - 9, aOf(spec.maxKts), aOf(spec.maxKts + 4), '#ff3b30', 7);
  ctx.fillStyle = '#c8daec'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
  ctx.fillText('ASI', ax, ay - 16);
  for (const k of [40, 60, 80, 100]) { const a = aOf(k); ctx.fillText(String(k), ax + Math.cos(a) * (r - 22), ay + Math.sin(a) * (r - 22) + 3); }
  ctx.fillStyle = '#182430'; ctx.fillRect(ax - 27, ay + 14, 54, 18); ctx.strokeStyle = '#ffdf6b'; ctx.lineWidth = 1; ctx.strokeRect(ax - 27, ay + 14, 54, 18);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px monospace'; ctx.fillText(`${Math.round(flight.iasKts)} KT`, ax, ay + 27);
  ndl(ax, ay, r - 12, aOf(flight.iasKts), '#ffe066');

  // 2. Attitude Indicator with pitch ladder
  const [hx, hy] = pos[1];
  ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, r - 2, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(flight.roll);
  const pOff = flight.pitch * 90;
  ctx.fillStyle = '#2576c4'; ctx.fillRect(-70, -70 + pOff, 140, 70);
  ctx.fillStyle = '#754f2d'; ctx.fillRect(-70, pOff, 140, 70);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-58, pOff); ctx.lineTo(58, pOff); ctx.stroke();
  ctx.lineWidth = 1.4;
  for (const deg of [-10, -5, 5, 10]) { const ly = pOff - deg * 2.8, lw = Math.abs(deg) === 10 ? 18 : 10; ctx.beginPath(); ctx.moveTo(-lw, ly); ctx.lineTo(lw, ly); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = '#708499'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffbe30'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(hx - 24, hy); ctx.lineTo(hx - 7, hy); ctx.lineTo(hx, hy + 5); ctx.lineTo(hx + 7, hy); ctx.lineTo(hx + 24, hy); ctx.stroke();

  // 3. Altimeter (0-9 clock ticks + dual hands + AGL 0 FT inset)
  const [lx, ly] = pos[2]; bg(lx, ly);
  ctx.fillStyle = '#d4e4f2'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2; ctx.fillText(String(i), lx + Math.cos(a) * (r - 15), ly + Math.sin(a) * (r - 15) + 3); }
  const aglR = Math.round(flight.aglFeet);
  ctx.fillStyle = '#182430'; ctx.fillRect(lx - 26, ly + 13, 52, 18); ctx.strokeStyle = '#57daf7'; ctx.lineWidth = 1; ctx.strokeRect(lx - 26, ly + 13, 52, 18);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px monospace'; ctx.fillText(`${aglR} FT`, lx, ly + 26);
  ndl(lx, ly, r - 24, -Math.PI / 2 + ((aglR % 10000) / 10000) * Math.PI * 2, '#9ec4e6');
  ndl(lx, ly, r - 12, -Math.PI / 2 + ((aglR % 1000) / 1000) * Math.PI * 2, '#fff');

  // 4. Fuel Gauge
  const [fx, fy] = pos[3]; bg(fx, fy);
  const fPct = Math.round((flight.fuel / Math.max(1, flight.fuelMax)) * 100);
  arc(fx, fy, r - 8, -Math.PI * 0.78, -Math.PI * 0.45, '#ff453a', 5);
  arc(fx, fy, r - 8, -Math.PI * 0.45, Math.PI * 0.28, '#4ee393', 5);
  ctx.fillStyle = '#9db5ce'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.fillText('FUEL', fx, fy - 16);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 16px monospace'; ctx.fillText(`${fPct}%`, fx, fy + 26);
  ndl(fx, fy, r - 13, -Math.PI * 0.78 + (fPct / 100) * Math.PI * 1.06, fPct < 25 ? '#ff5946' : '#57e39c');

  // 5. Directional Gyro / Compass
  const [cx, cy] = pos[4]; bg(cx, cy);
  const hdg = Math.round(((flight.heading * 180) / Math.PI + 360) % 360);
  ctx.fillStyle = '#d4e6f7'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
  for (const [deg, lbl] of [[0, 'N'], [90, 'E'], [180, 'S'], [270, 'W']]) { const a = ((deg - hdg) * Math.PI) / 180 - Math.PI / 2; ctx.fillText(lbl, cx + Math.cos(a) * (r - 15), cy + Math.sin(a) * (r - 15) + 3); }
  ctx.fillStyle = '#ffbe30'; ctx.beginPath(); ctx.moveTo(cx, cy - 15); ctx.lineTo(cx - 5, cy - 6); ctx.lineTo(cx + 5, cy - 6); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 15px monospace'; ctx.fillText(String(hdg).padStart(3, '0') + '°', cx, cy + 28);

  // 6. VSI
  const [vx, vy] = pos[5]; bg(vx, vy);
  ctx.fillStyle = '#9db5ce'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
  ctx.fillText('VSI', vx, vy - 18); ctx.fillText('0', vx - r + 15, vy + 3); ctx.fillText('+5', vx, vy - r + 16); ctx.fillText('-5', vx, vy + r - 9);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 14px monospace'; ctx.fillText(`${flight.vsiMps >= 0 ? '+' : ''}${flight.vsiMps.toFixed(1)}`, vx + 8, vy + 24);
  ndl(vx, vy, r - 12, Math.PI + Math.max(-1.6, Math.min(1.6, flight.vsiMps * 0.22)), '#fff');
}

function drawAnnunciator(ctx, w, h, flight, code) {
  ctx.fillStyle = '#202934'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#708499'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, w - 2, h - 2);
  const items = [['GEAR', flight.zones.gear.status], ['WING', flight.zones.wing.status], ['TAIL', flight.zones.tail.status]];
  for (let i = 0; i < 3; i++) {
    const x = 10 + i * 86, st = items[i][1];
    const bg = st === 'OK' ? '#17593a' : st === 'WARN' ? '#855810' : '#7a1919';
    const fg = st === 'OK' ? '#6dffb3' : st === 'WARN' ? '#ffd866' : '#ff6b6b';
    ctx.fillStyle = bg; ctx.fillRect(x, 8, 78, 40); ctx.strokeStyle = fg; ctx.lineWidth = 2; ctx.strokeRect(x, 8, 78, 40);
    ctx.fillStyle = fg; ctx.font = 'bold 17px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(items[i][0], x + 39, 29);
  }
  const wetPct = Math.round((flight.runwayWetness || 0) * 100);
  const txt = flight.aeroEffects?.label !== 'NOMINAL TRIM'
    ? flight.aeroEffects.label
    : wetPct >= 30 ? `RWY WET ${wetPct}% · +${Math.round(wetPct * 0.45)}% BRAKE` : `${code} · NOMINAL TRIM`;
  ctx.fillStyle = flight.aeroEffects?.label !== 'NOMINAL TRIM' ? '#ffd866' : '#7ce8ff';
  ctx.font = 'bold 16px monospace'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(txt, w - 12, 29);
}
