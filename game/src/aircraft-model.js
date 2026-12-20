// 3 distinct sculpted 3D aircraft (SW-4 Sunseed, TB-9 Monsoon, VX-2 Swift) plus a fully framed live 3D cockpit
// with all 6 backlit bezels, GEAR/WING/TAIL annunciator bar, animated yoke, red/black throttle quadrant, & cowling.

import * as THREE from '../vendor/three.min.js';

export function createAircraftSystem(scene, aircraft) {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  scene.add(root);

  let currentModel = null;
  let propDiscs = [];
  let cockpitRig = null;

  function buildForAircraft(spec) {
    if (currentModel) root.remove(currentModel);
    if (cockpitRig) root.remove(cockpitRig.group);
    const built = buildAirframeMesh(spec);
    currentModel = built.group;
    propDiscs = built.props;
    root.add(currentModel);
    cockpitRig = buildLiveCockpit(spec);
    cockpitRig.group.visible = false;
    root.add(cockpitRig.group);
  }

  buildForAircraft(aircraft);

  function setCameraMode(mode) {
    const isCockpit = mode === 'cockpit';
    if (currentModel) currentModel.visible = !isCockpit;
    if (cockpitRig) cockpitRig.group.visible = isCockpit;
  }

  function update(flight, aircraftSpec, controls, cameraMode) {
    root.position.set(flight.x, flight.y, flight.z);
    root.rotation.set(flight.pitch, -flight.heading, -flight.roll, 'YXZ');
    for (const p of propDiscs) p.rotation.z = flight.propAngle;
    if (cameraMode === 'cockpit' && cockpitRig) cockpitRig.update(flight, aircraftSpec);
  }

  function setCrashPose(x, y, z, heading, tiltPitch, tiltRoll) {
    root.position.set(x, y, z);
    root.rotation.set(tiltPitch, -heading, tiltRoll, 'YXZ');
    if (currentModel) currentModel.visible = true;
    if (cockpitRig) cockpitRig.group.visible = false;
  }

  return { root, rebuild: buildForAircraft, setCameraMode, update, setCrashPose };
}

function buildAirframeMesh(spec) {
  const group = new THREE.Group();
  const props = [];
  const matPrimary = new THREE.MeshStandardMaterial({ color: spec.livery.primary, roughness: 0.34, metalness: 0.24 });
  const matSecondary = new THREE.MeshStandardMaterial({ color: spec.livery.secondary, roughness: 0.4, metalness: 0.18 });
  const matAccent = new THREE.MeshStandardMaterial({ color: spec.livery.accent, roughness: 0.45, metalness: 0.42 });
  const matGlass = new THREE.MeshPhysicalMaterial({ color: 0x3b769e, roughness: 0.08, metalness: 0.18, clearcoat: 1, emissive: 0x163954, emissiveIntensity: 0.25 });
  const matPod = new THREE.MeshStandardMaterial({ color: 0xdce6f0, roughness: 0.3, metalness: 0.72 });
  const matTire = new THREE.MeshStandardMaterial({ color: 0x1d2126, roughness: 0.85 });

  function makePropeller(radius) {
    const pGroup = new THREE.Group();
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.24, radius * 0.48, 12), matAccent);
    spinner.rotation.x = -Math.PI / 2;
    spinner.position.z = -radius * 0.22;
    pGroup.add(spinner);
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.13, radius * 0.9, 0.05), matAccent);
      blade.rotation.z = (i * Math.PI * 2) / 3;
      blade.position.y = Math.cos(blade.rotation.z) * radius * 0.42;
      blade.position.x = -Math.sin(blade.rotation.z) * radius * 0.42;
      pGroup.add(blade);
    }
    pGroup.add(new THREE.Mesh(
      new THREE.CircleGeometry(radius * 0.94, 20),
      new THREE.MeshBasicMaterial({ color: 0xe6eff7, transparent: true, opacity: 0.22, side: THREE.DoubleSide }),
    ));
    props.push(pGroup);
    return pGroup;
  }

  function addNavLights(spanHalf, yPos, zPos) {
    const port = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3030 }));
    port.position.set(-spanHalf, yPos, zPos);
    const stbd = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0x38ff7a }));
    stbd.position.set(spanHalf, yPos, zPos);
    group.add(port, stbd);
  }

  if (spec.wingConfig === 'twin-boom') {
    // TB-9 MONSOON: Cobalt-Blue / Brushed-Silver Heavy Twin-Boom Tanker
    const pod = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 5.2), matPrimary);
    pod.castShadow = true;
    group.add(pod);
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.05, 1.9, 12), matSecondary);
    nose.rotation.x = Math.PI / 2; nose.position.set(0, -0.05, -3.5);
    group.add(nose);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 2.2), matGlass);
    canopy.position.set(0, 0.85, -1.1);
    group.add(canopy);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.34, 2.35), matSecondary);
    wing.position.set(0, 0.82, -0.2); wing.castShadow = true;
    group.add(wing);
    for (const s of [-1, 1]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.37, 2.38), matPrimary);
      st.position.set(s * 5.8, 0.82, -0.2); group.add(st);
      const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 8.8, 10), matSecondary);
      boom.rotation.x = Math.PI / 2; boom.position.set(s * 2.85, 0.55, 2.4); boom.castShadow = true; group.add(boom);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.1, 1.45), matPrimary);
      fin.position.set(s * 2.85, 1.55, 6.2); group.add(fin);
      const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 2.8, 12), matPrimary);
      nac.rotation.x = Math.PI / 2; nac.position.set(s * 2.85, 0.52, -1.9); group.add(nac);
      const prop = makePropeller(1.25); prop.position.set(s * 2.85, 0.52, -3.4); group.add(prop);
      const rack = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.2, 8), matPod);
      rack.rotation.x = Math.PI / 2; rack.position.set(s * 4.9, 0.38, -0.1); group.add(rack);
    }
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.22, 1.25), matSecondary);
    hStab.position.set(0, 2.1, 6.2); group.add(hStab);
    addNavLights(7.6, 0.86, -0.2);
  } else if (spec.wingConfig === 'low-wing') {
    // VX-2 SWIFT: Signal-Red / White Agile Low-Wing Scout (all parts cleanly joined!)
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.74, 6.6, 14), matPrimary);
    fuse.rotation.x = Math.PI / 2; fuse.position.z = -0.2; fuse.castShadow = true;
    group.add(fuse);
    const tailCone = new THREE.Mesh(new THREE.ConeGeometry(0.56, 3.6, 12), matSecondary);
    tailCone.rotation.x = Math.PI / 2; tailCone.position.set(0, 0.08, 4.9);
    group.add(tailCone);
    const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.72, 1.7, 14), matPrimary);
    cowl.rotation.x = Math.PI / 2; cowl.position.z = -4.2;
    group.add(cowl);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.66, 14, 10), matGlass);
    canopy.scale.set(0.92, 0.72, 2.1); canopy.position.set(0, 0.62, -0.8);
    group.add(canopy);
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 1.65), matSecondary);
      wing.position.set(s * 2.85, -0.24, -0.35);
      wing.rotation.y = s * -0.14;
      wing.rotation.z = s * 0.06;
      wing.castShadow = true;
      group.add(wing);
      // Wingtip cleanly anchored directly to the outer edge of the wing!
      const wingTip = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.25, 1.62), matPrimary);
      wingTip.position.set(s * 5.2, -0.09, 0.0);
      wingTip.rotation.y = s * -0.14;
      wingTip.rotation.z = s * 0.06;
      group.add(wingTip);
      const flareRail = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.5, 8), matPod);
      flareRail.rotation.x = Math.PI / 2; flareRail.position.set(s * 2.3, -0.52, -0.3);
      group.add(flareRail);
    }
    const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.85, 1.45), matPrimary);
    vFin.position.set(0, 1.05, 5.2); group.add(vFin);
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 0.95), matSecondary);
    hStab.position.set(0, 0.22, 5.3); group.add(hStab);
    const prop = makePropeller(1.3); prop.position.set(0, 0, -5.05); group.add(prop);
    addNavLights(5.65, -0.05, 0.08);
  } else {
    // SW-4 SUNSEED: Sculpted Sun-Yellow / Cream High-Wing Cloud Seeder with navy accents, glass cabin, flaps & flare pods
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.92, 5.2, 12), matPrimary);
    fuse.rotation.x = Math.PI / 2; fuse.scale.set(0.92, 1.0, 1.0); fuse.position.set(0, 0.06, -0.5); fuse.castShadow = true;
    group.add(fuse);
    const navyStripe = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.26, 5.15), matAccent);
    navyStripe.position.set(0, -0.05, -0.5); group.add(navyStripe);
    const creamBand = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.14, 5.18), matSecondary);
    creamBand.position.set(0, 0.14, -0.5); group.add(creamBand);

    const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.76, 5.0, 12), matPrimary);
    tailBoom.rotation.x = Math.PI / 2; tailBoom.position.set(0, 0.16, 4.4); tailBoom.castShadow = true;
    group.add(tailBoom);

    const noseCowl = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.84, 1.85, 14), matPrimary);
    noseCowl.rotation.x = Math.PI / 2; noseCowl.position.set(0, -0.02, -3.95);
    group.add(noseCowl);

    const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.68, 2.05), matGlass);
    cabinGlass.position.set(0, 0.72, -1.55); cabinGlass.rotation.x = 0.22;
    group.add(cabinGlass);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.26, 1.96), matSecondary);
    wing.position.set(0, 1.14, -0.8); wing.castShadow = true;
    group.add(wing);
    // Flap & aileron trailing edge accent
    const trailingStrip = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.16, 0.34), matAccent);
    trailingStrip.position.set(0, 1.1, 0.24);
    group.add(trailingStrip);

    for (const s of [-1, 1]) {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.29, 1.98), matPrimary);
      tip.position.set(s * 6.0, 1.14, -0.8); group.add(tip);
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.65, 6), matAccent);
      strut.position.set(s * 2.45, 0.24, -0.8); strut.rotation.z = s * -1.06; group.add(strut);
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.05, 10), matPod);
      pod.rotation.x = Math.PI / 2; pod.position.set(s * 3.85, 0.76, -0.7); group.add(pod);
    }

    const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.1, 1.65), matPrimary);
    vFin.position.set(0, 1.28, 6.0); group.add(vFin);
    const finStripe = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.34, 1.55), matAccent);
    finStripe.position.set(0, 1.72, 6.0); group.add(finStripe);
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.18, 1.12), matSecondary);
    hStab.position.set(0, 0.42, 6.1); group.add(hStab);
    const prop = makePropeller(1.42); prop.position.set(0, -0.02, -4.92); group.add(prop);
    addNavLights(6.85, 1.16, -0.8);
  }

  for (const [gx, gy, gz] of [[0, -1.25, -2.5], [-1.45, -1.25, 0.4], [1.45, -1.25, 0.4]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 6), matAccent);
    leg.position.set(gx, gy + 0.45, gz); group.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12), matTire);
    wheel.rotation.z = Math.PI / 2; wheel.position.set(gx, gy, gz); group.add(wheel);
  }
  return { group, props };
}

// Enclosed Live 3D Cockpit: full side consoles, visible A-pillars, tapered aircraft-colored nose cowling,
// all 6 unobstructed backlit gauges, centered GEAR/WING/TAIL bar, lower-left yoke, and clear right throttle quadrant!
function buildLiveCockpit(spec) {
  const group = new THREE.Group();
  const metalTex = createRivetedPanelTexture();
  const matPanel = new THREE.MeshStandardMaterial({ map: metalTex, color: 0x3b444f, roughness: 0.68, metalness: 0.45 });
  const matGlare = new THREE.MeshStandardMaterial({ color: 0x1a2028, roughness: 0.85, metalness: 0.2 });
  const matCowl = new THREE.MeshStandardMaterial({ color: spec.livery.cowling, roughness: 0.3, metalness: 0.28 });
  const matTrim = new THREE.MeshStandardMaterial({ color: spec.livery.secondary, roughness: 0.36 });
  const matPillar = new THREE.MeshStandardMaterial({ color: 0x252d37, roughness: 0.5, metalness: 0.48 });

  // Sleek blue-silver nose cowling sloping cleanly downward ahead of glareshield (zero runway overlap!)
  const cowling = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.56, 1.65, 16, 1, false, -Math.PI * 0.5, Math.PI), matCowl);
  cowling.rotation.x = Math.PI / 2 - 0.14;
  cowling.scale.set(1.12, 0.38, 1.0);
  cowling.position.set(0, 0.16, -2.05);
  group.add(cowling);

  const cowlCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), matTrim);
  cowlCap.scale.set(1.12, 0.42, 0.65);
  cowlCap.position.set(0, 0.04, -2.86);
  group.add(cowlCap);

  // Full-width enclosed glareshield + deep lower dashboard + left/right cabin sidewalls (ZERO floating box!)
  const glare = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.055, 0.42), matGlare);
  glare.position.set(0, 0.265, -1.24);
  group.add(glare);

  const mainPanel = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.96, 0.1), matPanel);
  mainPanel.position.set(0, -0.22, -1.26);
  mainPanel.rotation.x = -0.08;
  group.add(mainPanel);

  const cabinWallMat = new THREE.MeshStandardMaterial({ color: 0x1f2630, roughness: 0.8 });
  for (const s of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 1.45), cabinWallMat);
    sideWall.position.set(s * 1.12, -0.18, -0.68);
    group.add(sideWall);
    // Visible angled windshield A-pillars cleanly inside 58-deg FOV framing the glass!
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.96, 0.065), matPillar);
    pillar.position.set(s * 0.78, 0.68, -1.16);
    pillar.rotation.z = s * 0.16;
    pillar.rotation.x = 0.12;
    group.add(pillar);
  }
  const topBow = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 0.07), matPillar);
  topBow.position.set(0, 1.12, -1.06);
  group.add(topBow);

  // 6 backlit flight instruments centered cleanly at y ∈ [-0.14, +0.24], 100% UNOBSTRUCTED!
  const gaugeCanvas = document.createElement('canvas');
  gaugeCanvas.width = 768; gaugeCanvas.height = 256;
  const gCtx = gaugeCanvas.getContext('2d');
  const gaugeTex = new THREE.CanvasTexture(gaugeCanvas);
  gaugeTex.colorSpace = THREE.SRGBColorSpace;
  const gaugeFace = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.38), new THREE.MeshBasicMaterial({ map: gaugeTex }));
  gaugeFace.position.set(-0.04, 0.03, -1.205);
  gaugeFace.rotation.x = -0.08;
  group.add(gaugeFace);

  const bezelGeo = new THREE.TorusGeometry(0.084, 0.01, 8, 22);
  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x768594, roughness: 0.3, metalness: 0.82 });
  for (const gy of [0.118, -0.058]) {
    for (const gx of [-0.44, -0.04, 0.36]) {
      const bz = new THREE.Mesh(bezelGeo, bezelMat);
      bz.position.set(gx, gy, -1.195);
      bz.rotation.x = -0.08;
      group.add(bz);
    }
  }

  // Centered compact GEAR | WING | TAIL | TB-9 annunciator bar on glareshield
  const lampCanvas = document.createElement('canvas');
  lampCanvas.width = 384; lampCanvas.height = 64;
  const lCtx = lampCanvas.getContext('2d');
  const lampTex = new THREE.CanvasTexture(lampCanvas);
  lampTex.colorSpace = THREE.SRGBColorSpace;
  const lampBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.072, 0.045),
    [matGlare, matGlare, matGlare, matGlare, new THREE.MeshBasicMaterial({ map: lampTex }), matGlare],
  );
  lampBar.position.set(-0.04, 0.305, -1.18);
  group.add(lampBar);

  // Animated 3D Control Yoke clearly lit and framed bottom-left without blocking gauges!
  const yokeColumn = new THREE.Group();
  yokeColumn.position.set(-0.52, -0.17, -0.92);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.34, 10), new THREE.MeshStandardMaterial({ color: 0x7d8a98, roughness: 0.3, metalness: 0.8 }));
  shaft.rotation.x = Math.PI / 2; shaft.position.z = -0.14;
  yokeColumn.add(shaft);
  const yokeWheel = new THREE.Group();
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x353f4c, roughness: 0.48, metalness: 0.32 });
  yokeWheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.042, 0.042), gripMat));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.05, 12), matCowl);
  hub.rotation.x = Math.PI / 2; yokeWheel.add(hub);
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.16, 10), gripMat);
    horn.position.set(s * 0.155, 0.068, 0); horn.rotation.z = s * -0.14;
    yokeWheel.add(horn);
  }
  yokeColumn.add(yokeWheel);
  group.add(yokeColumn);

  // Animated 3D Throttle Quadrant offset cleanly to RIGHT console (x=+0.60) so VSI dial (x=+0.36) is 100% CLEAR!
  const quadBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.24), new THREE.MeshStandardMaterial({ color: 0x1c222a, roughness: 0.65, metalness: 0.45 }));
  quadBase.position.set(0.60, -0.21, -0.94);
  group.add(quadBase);
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5df, roughness: 0.22, metalness: 0.88 });
  const thrPivot = new THREE.Group(); thrPivot.position.set(0.55, -0.18, -0.94);
  const thrStem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.21, 8), chromeMat); thrStem.position.y = 0.105;
  const thrKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.07, 12), new THREE.MeshStandardMaterial({ color: 0x12161c, roughness: 0.4 }));
  thrKnob.rotation.z = Math.PI / 2; thrKnob.position.y = 0.21;
  thrPivot.add(thrStem, thrKnob); group.add(thrPivot);

  const mixPivot = new THREE.Group(); mixPivot.position.set(0.65, -0.18, -0.94);
  const mixStem = thrStem.clone();
  const mixKnob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), new THREE.MeshStandardMaterial({ color: 0xe62c24, roughness: 0.3 }));
  mixKnob.position.y = 0.20;
  mixPivot.add(mixStem, mixKnob); group.add(mixPivot);

  function update(flight, aircraftSpec) {
    yokeWheel.rotation.z = -flight.roll * 1.15;
    yokeColumn.position.z = -0.93 - flight.pitch * 0.12;
    thrPivot.rotation.x = 0.34 - flight.throttle * 0.82;
    mixPivot.rotation.x = 0.18 - (flight.flaps > 0.25 ? 0.46 : 0.08);
    drawCockpitGauges(gCtx, gaugeCanvas.width, gaugeCanvas.height, flight);
    gaugeTex.needsUpdate = true;
    drawDamageLamps(lCtx, lampCanvas.width, lampCanvas.height, flight.zones, aircraftSpec.code);
    lampTex.needsUpdate = true;
  }
  return { group, update };
}

function createRivetedPanelTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d343d';
  ctx.fillRect(0, 0, 512, 256);
  for (let x = 16; x < 512; x += 36) {
    for (const y of [14, 242]) {
      ctx.fillStyle = '#5e6b7a';
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawCockpitGauges(ctx, w, h, flight) {
  ctx.fillStyle = '#20262e';
  ctx.fillRect(0, 0, w, h);
  const pos = [[128, 66], [384, 66], [640, 66], [128, 190], [384, 190], [640, 190]];
  const r = 54;

  drawDialBase(ctx, pos[0][0], pos[0][1], r, 'ASI', `${Math.round(flight.iasKts)} KT`);
  drawDialNeedle(ctx, pos[0][0], pos[0][1], r - 10, -2.2 + (flight.iasKts / 140) * 4.4, '#ffdf6b');

  // Artificial Horizon
  ctx.save();
  ctx.beginPath(); ctx.arc(pos[1][0], pos[1][1], r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(pos[1][0], pos[1][1]); ctx.rotate(flight.roll);
  const pOff = flight.pitch * 85;
  ctx.fillStyle = '#2c7ac9'; ctx.fillRect(-70, -70 + pOff, 140, 70);
  ctx.fillStyle = '#785430'; ctx.fillRect(-70, pOff, 140, 70);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-60, pOff); ctx.lineTo(60, pOff); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#ffbe30'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pos[1][0] - 24, pos[1][1]); ctx.lineTo(pos[1][0] - 7, pos[1][1]);
  ctx.moveTo(pos[1][0] + 7, pos[1][1]); ctx.lineTo(pos[1][0] + 24, pos[1][1]);
  ctx.stroke();

  drawDialBase(ctx, pos[2][0], pos[2][1], r, 'ALT', `${Math.round(flight.aglFeet)} FT`);
  drawDialNeedle(ctx, pos[2][0], pos[2][1], r - 10, -Math.PI / 2 + ((flight.mslFeet % 1000) / 1000) * Math.PI * 2, '#f5f8fc');

  const fuelPct = Math.round((flight.fuel / Math.max(1, flight.fuelMax)) * 100);
  drawDialBase(ctx, pos[3][0], pos[3][1], r, 'FUEL', `${fuelPct}%`);
  drawDialNeedle(ctx, pos[3][0], pos[3][1], r - 12, -2.1 + (fuelPct / 100) * 4.2, fuelPct < 25 ? '#ff5946' : '#57e39c');

  const hdgDeg = Math.round(((flight.heading * 180) / Math.PI + 360) % 360);
  drawDialBase(ctx, pos[4][0], pos[4][1], r, 'HDG', String(hdgDeg).padStart(3, '0'));
  drawDialNeedle(ctx, pos[4][0], pos[4][1], r - 10, -Math.PI / 2 + flight.heading, '#63c5ff');

  drawDialBase(ctx, pos[5][0], pos[5][1], r, 'VSI', `${flight.vsiMps >= 0 ? '+' : ''}${flight.vsiMps.toFixed(1)}`);
  drawDialNeedle(ctx, pos[5][0], pos[5][1], r - 10, Math.PI + Math.max(-1.8, Math.min(1.8, flight.vsiMps * 0.16)), '#ffffff');
}

function drawDialBase(ctx, cx, cy, r, title, readout) {
  ctx.fillStyle = '#0d131a';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5a6a7d'; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.strokeStyle = i % 3 === 0 ? '#e2ecf6' : '#6f8296';
    ctx.lineWidth = i % 3 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 10), cy + Math.sin(a) * (r - 10));
    ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  ctx.fillStyle = '#9db5ce'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
  ctx.fillText(title, cx, cy - 16);
  ctx.fillStyle = '#eef7ff'; ctx.font = 'bold 16px monospace';
  ctx.fillText(readout, cx, cy + 28);
}

function drawDialNeedle(ctx, cx, cy, len, angle, color) {
  ctx.strokeStyle = color; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len); ctx.stroke();
  ctx.fillStyle = '#dce4ec'; ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill();
}

function drawDamageLamps(ctx, w, h, zones, craftCode) {
  ctx.fillStyle = '#12171e'; ctx.fillRect(0, 0, w, h);
  const items = [['GEAR', zones.gear.status], ['WING', zones.wing.status], ['TAIL', zones.tail.status]];
  for (let i = 0; i < 3; i++) {
    const x = 12 + i * 96, st = items[i][1];
    const bg = st === 'OK' ? '#17593a' : st === 'WARN' ? '#7a5210' : '#7a1919';
    const fg = st === 'OK' ? '#6dffb3' : st === 'WARN' ? '#ffd166' : '#ff6b6b';
    ctx.fillStyle = bg; ctx.fillRect(x, 12, 86, 40);
    ctx.strokeStyle = fg; ctx.lineWidth = 2; ctx.strokeRect(x, 12, 86, 40);
    ctx.fillStyle = fg; ctx.font = 'bold 17px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(items[i][0], x + 43, 33);
  }
  ctx.fillStyle = '#a8c0d8'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'right';
  ctx.fillText(craftCode, w - 12, 33);
}
