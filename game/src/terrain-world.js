// Multi-octave valley terrain, seamless turquoise reservoir & curved Suncrest Arch Dam (3 clean spillways),
// RWY 09 airfield (solid gabled hangar, control tower, windsock, crimson/white PAPI), pines, and fuel-reach ring.

import * as THREE from '../vendor/three.min.js';

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function hash2D(ix, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
}

function fbm(x, z) {
  let v = 0, amp = 0.52, freq = 1;
  for (let i = 0; i < 4; i++) {
    v += amp * valueNoise2D(x * freq, z * freq);
    freq *= 2.04;
    amp *= 0.48;
  }
  return v;
}

export function createTerrainWorld(scene, rng) {
  const halfSize = 950;
  const runway = { x: -165, z: 185, length: 270, width: 28, elevation: 28.0, headingRad: Math.PI / 2 };
  const dam = { x: 225, z: -260, halfWidth: 94, archBow: 32, crestY: 84.0, waterY: 75.5, plungeY: 27.5 };

  function getTerrainHeight(x, z) {
    const base = fbm(x * 0.0022 + 11.4, z * 0.0022 - 7.8);
    const detail = fbm(x * 0.0068 - 3.1, z * 0.0068 + 5.2);
    let h = 25 + base * 76 + (detail - 0.5) * 18;

    const edgeDist = Math.max(Math.abs(x), Math.abs(z)) / halfSize;
    const rim = smoothstep(0.54, 0.98, edgeDist);
    h += rim * rim * 165;

    const valleyLine = Math.abs(x - 10 + z * 0.35);
    const valleyBlend = 1 - smoothstep(140, 390, valleyLine);
    h = h * (1 - valleyBlend * 0.36) + 34 * (valleyBlend * 0.36);

    // Flatten RWY 09 plateau cleanly
    const rDist = Math.max(Math.abs(x - runway.x) / 178, Math.abs(z - runway.z) / 86);
    const rFlat = 1 - smoothstep(0.68, 1.32, rDist);
    h = h * (1 - rFlat) + runway.elevation * rFlat;

    // Clear approach corridor west of RWY 09
    if (x < runway.x - 120 && x > runway.x - 560) {
      const appMask = (1 - smoothstep(55, 165, Math.abs(z - runway.z))) * (1 - smoothstep(120, 560, runway.x - x));
      h = Math.min(h, runway.elevation + 18 * (1 - appMask) + appMask * 4);
    }

    // Carve natural organic reservoir bowl behind Suncrest Arch Dam
    const dxDam = Math.abs(x - dam.x);
    if (z < dam.z + 30) {
      const bowlX = 1 - smoothstep(72, 168, dxDam);
      const bowlZ = smoothstep(dam.z + 24, dam.z - 18, z) * (1 - smoothstep(dam.z - 220, dam.z - 365, z));
      h = h * (1 - bowlX * bowlZ) + 28 * (bowlX * bowlZ);
      // Canyon rock abutments anchoring both sides of the curved arch
      const abutMask = (1 - smoothstep(0, 56, Math.abs(dxDam - 102))) * (1 - smoothstep(0, 88, Math.abs(z - dam.z)));
      h += abutMask * 62;
    }

    // Carve deep clean plunge basin & river valley downstream of spillways (zero dirt clipping!)
    const plungeX = 1 - smoothstep(56, 118, dxDam);
    const plungeZ = smoothstep(dam.z - 10, dam.z + 12, z) * (1 - smoothstep(dam.z + 108, dam.z + 185, z));
    h = h * (1 - plungeX * plungeZ) + 20.0 * (plungeX * plungeZ);

    return h;
  }

  function isWater(x, z) {
    const dx = Math.abs(x - dam.x);
    if (dx < 145 && z < dam.z + 26 && z > dam.z - 350 && getTerrainHeight(x, z) < dam.waterY + 1) return true;
    if (dx < 105 && z >= dam.z && z < dam.z + 180 && getTerrainHeight(x, z) < dam.plungeY + 1.5) return true;
    return false;
  }

  function isOnRunway(x, z) {
    return Math.abs(x - runway.x) <= runway.length * 0.52 && Math.abs(z - runway.z) <= runway.width * 0.62;
  }

  function getRunwayAlignmentDeg(headingRad) {
    const diff = ((headingRad - runway.headingRad + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return Math.abs((diff * 180) / Math.PI);
  }

  const detailTex = createTerrainDetailTexture();
  const segs = 160;
  const geo = new THREE.PlaneGeometry(halfSize * 2, halfSize * 2, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const baseColors = new Float32Array(pos.count * 3);
  const colors = new Float32Array(pos.count * 3);

  // Warm drought-ochre grass -> alpine pine slopes -> sculpted granite peaks
  const cDry = new THREE.Color(0x887c4e);
  const cGrass = new THREE.Color(0x5e7644);
  const cPine = new THREE.Color(0x3f5b3a);
  const cRock = new THREE.Color(0x7a7165);
  const cPeak = new THREE.Color(0xa69d91);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vz = pos.getZ(i);
    const vy = getTerrainHeight(vx, vz);
    pos.setY(i, vy);
    const n = fbm(vx * 0.0075 + 2.3, vz * 0.0075 - 4.1);
    if (vy < 44) tmp.copy(cDry).lerp(cGrass, n);
    else if (vy < 82) tmp.copy(cGrass).lerp(cPine, smoothstep(42, 82, vy));
    else if (vy < 140) tmp.copy(cPine).lerp(cRock, smoothstep(78, 132, vy));
    else tmp.copy(cRock).lerp(cPeak, smoothstep(134, 188, vy));
    baseColors[i * 3] = colors[i * 3] = tmp.r;
    baseColors[i * 3 + 1] = colors[i * 3 + 1] = tmp.g;
    baseColors[i * 3 + 2] = colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, map: detailTex, roughness: 0.92, metalness: 0.02 }),
  );
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // High-contrast organic scorched charcoal <-> vivid rain-fed emerald moss transition
  const cScorch = new THREE.Color(0x211c17);
  const cMoss = new THREE.Color(0x29a64c);
  function updateFireTerrainColors(fires) {
    const colAttr = geo.attributes.color;
    const arr = colAttr.array;
    for (let i = 0; i < pos.count; i++) {
      let r = baseColors[i * 3], g = baseColors[i * 3 + 1], b = baseColors[i * 3 + 2];
      const vx = pos.getX(i), vz = pos.getZ(i);
      for (let f = 0; f < fires.length; f++) {
        const fire = fires[f];
        const dx = vx - fire.x, dz = vz - fire.z;
        const rad = fire.radius * 1.75;
        const d2 = dx * dx + dz * dz;
        if (d2 < rad * rad) {
          const edgeNoise = (fbm(vx * 0.026 + f * 7.1, vz * 0.026 - f * 3.7) - 0.5) * 0.36;
          const falloff = 1 - smoothstep(0.14, 1.0, Math.sqrt(d2) / rad + edgeNoise);
          if (falloff > 0.005) {
            const scorchAmt = falloff * (1 - fire.greenness * 0.88) * 0.9;
            const mossAmt = falloff * fire.greenness * 0.94;
            r = r * (1 - scorchAmt) + cScorch.r * scorchAmt;
            g = g * (1 - scorchAmt) + cScorch.g * scorchAmt;
            b = b * (1 - scorchAmt) + cScorch.b * scorchAmt;
            r = r * (1 - mossAmt) + cMoss.r * mossAmt;
            g = g * (1 - mossAmt) + cMoss.g * mossAmt;
            b = b * (1 - mossAmt) + cMoss.b * mossAmt;
          }
        }
      }
      arr[i * 3] = r; arr[i * 3 + 1] = g; arr[i * 3 + 2] = b;
    }
    colAttr.needsUpdate = true;
  }

  const damRig = buildSuncrestArchDam(scene, dam);
  const airfield = buildRunwayAirfield(scene, runway);
  buildForestAndRocks(scene, getTerrainHeight, isWater, runway, rng);
  const rangeRing = buildFuelRangeRing(scene, getTerrainHeight);

  function update(dt, elapsed, flight, fuelRange, wind) {
    damRig.waterTex.offset.set((elapsed * 0.014) % 1, (elapsed * 0.022) % 1);
    damRig.plungeTex.offset.y = -(elapsed * 0.065) % 1;
    damRig.spillTex.offset.y = (elapsed * 0.95) % 1;
    for (let i = 0; i < damRig.foamRings.length; i++) {
      const s = 1 + Math.sin(elapsed * 4.2 + i * 1.7) * 0.14;
      damRig.foamRings[i].scale.set(s, s, 1);
    }

    airfield.windsockPivot.rotation.y = Math.atan2(wind.x, -wind.z) + Math.sin(elapsed * 5.2) * 0.08;
    airfield.windsockCone.rotation.z = Math.sin(elapsed * 8.4) * 0.06;

    const distApp = Math.max(25, runway.x - 86 - flight.x);
    const glideDeg = (Math.atan2(Math.max(0.5, flight.y - runway.elevation), distApp) * 180) / Math.PI;
    const th = [2.4, 2.8, 3.2, 3.6];
    for (let i = 0; i < 4; i++) setPapiLamp(airfield.papiLights[i], glideDeg >= th[i]);

    if (fuelRange) rangeRing.update(fuelRange, elapsed);
  }

  return {
    halfSize, runway, dam, getTerrainHeight, isWater, isOnRunway, getRunwayAlignmentDeg, updateFireTerrainColors,
    setPapiOverride(whiteCount) {
      for (let i = 0; i < 4; i++) setPapiLamp(airfield.papiLights[i], i < whiteCount);
    },
    setRangeRingVisible(v) { rangeRing.group.visible = v; },
    update,
  };
}

function setPapiLamp(mesh, isWhite) {
  mesh.material.color.setHex(isWhite ? 0xffffff : 0xff1c1c);
  mesh.material.emissive.setHex(isWhite ? 0xfff8df : 0xff1010);
  mesh.material.emissiveIntensity = isWhite ? 2.6 : 3.2;
}

function createTerrainDetailTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#dcdcdc';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const shade = 202 + ((i * 29) % 40);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect((i * 73) % 256, (i * 151) % 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(32, 32);
  return tex;
}

function createSeamlessWaterTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const twoPi = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const ny = (y / size) * twoPi;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * twoPi;
      const w1 = Math.sin(nx * 2 + ny * 1 + Math.cos(ny * 2) * 0.6);
      const w2 = Math.cos(nx * 3 - ny * 2 + w1 * 0.5) * 0.5;
      const w3 = Math.sin(nx * 5 + ny * 3) * 0.2;
      const glint = Math.max(0, (w1 * 0.45 + w2 + w3 + 0.5) * 0.5);
      const idx = (y * size + x) * 4;
      d[idx] = Math.min(255, Math.round(22 + glint * 24));
      d[idx + 1] = Math.min(255, Math.round(146 + glint * 26));
      d[idx + 2] = Math.min(255, Math.round(166 + glint * 22));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  return tex;
}

function createFoamSplashTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const lobes = [[64, 64, 52, 0.92], [46, 58, 34, 0.72], [82, 62, 34, 0.72], [62, 78, 36, 0.75]];
  for (const [x, y, r, a] of lobes) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0.0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.55, `rgba(225,248,255,${(a * 0.58).toFixed(2)})`);
    g.addColorStop(1.0, 'rgba(215,244,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSpillwayTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 128, 0);
  bg.addColorStop(0, 'rgba(200,242,252,0.08)');
  bg.addColorStop(0.2, 'rgba(232,250,255,0.90)');
  bg.addColorStop(0.5, 'rgba(255,255,255,0.98)');
  bg.addColorStop(0.8, 'rgba(232,250,255,0.90)');
  bg.addColorStop(1, 'rgba(200,242,252,0.08)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 72; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.72)' : 'rgba(148,225,240,0.42)';
    ctx.fillRect(18 + ((i * 23) % 92), (i * 37) % 256, 3, 28);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2.2);
  return tex;
}

function createConcreteTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ccc7bc';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) {
    ctx.fillStyle = 'rgba(72,68,60,0.22)';
    ctx.fillRect(x, 0, 2, 256);
  }
  for (let y = 0; y < 256; y += 64) {
    ctx.fillStyle = 'rgba(62,58,52,0.16)';
    ctx.fillRect(0, y, 256, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

function buildSuncrestArchDam(scene, dam) {
  const group = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ map: createConcreteTexture(), color: 0xddd8cd, roughness: 0.76, metalness: 0.06 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x8d887c, roughness: 0.84 });

  const segCount = 18;
  const span = dam.halfWidth * 2;
  for (let i = 0; i < segCount; i++) {
    const t0 = i / segCount - 0.5, t1 = (i + 1) / segCount - 0.5;
    const x0 = dam.x + t0 * span, x1 = dam.x + t1 * span;
    const z0 = dam.z + Math.cos(t0 * Math.PI) * dam.archBow;
    const z1 = dam.z + Math.cos(t1 * Math.PI) * dam.archBow;
    const segLen = Math.hypot(x1 - x0, z1 - z0) + 1.8;
    const angle = Math.atan2(z1 - z0, x1 - x0);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(segLen, 66, 15), concreteMat);
    wall.position.set((x0 + x1) * 0.5, dam.crestY - 33, (z0 + z1) * 0.5);
    wall.rotation.y = -angle;
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    if (i % 2 === 1) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(3.2, 60, 12), trimMat);
      rib.position.set((x0 + x1) * 0.5, dam.crestY - 36, (z0 + z1) * 0.5 + 8.2);
      rib.rotation.y = -angle;
      rib.rotation.x = 0.14;
      group.add(rib);
    }

    const crest = new THREE.Mesh(new THREE.BoxGeometry(segLen, 3.4, 18.5), trimMat);
    crest.position.set((x0 + x1) * 0.5, dam.crestY + 1.3, (z0 + z1) * 0.5);
    crest.rotation.y = -angle;
    group.add(crest);
  }

  // Reservoir tucked strictly behind the curved concrete arch (ZERO water clipping through dam face!)
  const waterTex = createSeamlessWaterTexture();
  const resMat = new THREE.MeshPhysicalMaterial({
    map: waterTex, color: 0x38c2cf, roughness: 0.15, metalness: 0.1, clearcoat: 0.88, clearcoatRoughness: 0.12,
  });
  const reservoir = new THREE.Mesh(new THREE.CircleGeometry(182, 36), resMat);
  reservoir.rotation.x = -Math.PI / 2;
  reservoir.scale.set(0.92, 1.02, 1);
  reservoir.position.set(dam.x, dam.waterY, dam.z - 196);
  reservoir.receiveShadow = true;
  group.add(reservoir);

  const plungeTex = createSeamlessWaterTexture();
  plungeTex.repeat.set(2, 2.5);
  const plungePool = new THREE.Mesh(
    new THREE.CircleGeometry(108, 32),
    new THREE.MeshPhysicalMaterial({ map: plungeTex, color: 0x2aadc0, roughness: 0.18, metalness: 0.08, clearcoat: 0.78 }),
  );
  plungePool.rotation.x = -Math.PI / 2;
  plungePool.scale.set(0.92, 1.18, 1);
  plungePool.position.set(dam.x, dam.plungeY, dam.z + 86);
  group.add(plungePool);

  // 3 Clean arched spillway waterfalls + frothy solid radial splash plumes (zero hollow washer rings!)
  const spillTex = createSpillwayTexture();
  const foamTex = createFoamSplashTexture();
  const spillMat = new THREE.MeshBasicMaterial({ map: spillTex, color: 0xf4fdff, transparent: true, opacity: 0.94, side: THREE.DoubleSide, depthWrite: false });
  const gateMat = new THREE.MeshStandardMaterial({ color: 0x334252, roughness: 0.45, metalness: 0.6 });
  const foamRings = [];

  for (const ox of [-30, 0, 30]) {
    const sx = dam.x + ox;
    const zArch = dam.z + Math.cos((ox / dam.halfWidth) * Math.PI * 0.5) * dam.archBow;
    const gate = new THREE.Mesh(new THREE.BoxGeometry(13.5, 9, 4.5), gateMat);
    gate.position.set(sx, dam.crestY - 3.6, zArch + 6.8);
    group.add(gate);

    const wfGeo = new THREE.PlaneGeometry(11.2, 1, 2, 14);
    const wfPos = wfGeo.attributes.position;
    for (let i = 0; i < wfPos.count; i++) {
      const u = 0.5 - wfPos.getY(i);
      wfPos.setY(i, dam.waterY - 0.6 - u * u * (dam.waterY - 0.6 - dam.plungeY));
      wfPos.setZ(i, zArch + 7.8 + u * 25.0);
    }
    wfGeo.computeVertexNormals();
    const wf = new THREE.Mesh(wfGeo, spillMat);
    wf.position.set(sx, 0, 0);
    group.add(wf);

    const foam = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false }),
    );
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(sx, dam.plungeY + 0.45, zArch + 33.0);
    group.add(foam);
    foamRings.push(foam);
  }

  scene.add(group);
  return { group, waterTex, plungeTex, spillTex, foamRings };
}

function createRunwayTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#333840';
  ctx.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 4800; i++) {
    const g = 45 + ((i * 19) % 22);
    ctx.fillStyle = `rgb(${g},${g + 3},${g + 6})`;
    ctx.fillRect((i * 97) % 1024, (i * 53) % 128, 2, 2);
  }
  ctx.fillStyle = '#eaeff4';
  ctx.fillRect(8, 6, 1008, 4);
  ctx.fillRect(8, 118, 1008, 4);
  for (let k = 0; k < 6; k++) {
    ctx.fillRect(18, 16 + k * 17, 36, 9);
    ctx.fillRect(970, 16 + k * 17, 36, 9);
  }
  ctx.save();
  ctx.translate(92, 64);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#f4f7fa';
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('09', 0, 0);
  ctx.restore();
  ctx.fillRect(160, 22, 48, 14);
  ctx.fillRect(160, 92, 48, 14);
  for (let x = 148; x < 910; x += 56) ctx.fillRect(x, 61, 30, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHangarWallTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d6dce2';
  ctx.fillRect(0, 0, 512, 256);
  for (let x = 0; x < 512; x += 10) {
    ctx.fillStyle = x % 20 === 0 ? 'rgba(55,68,84,0.12)' : 'rgba(255,255,255,0.16)';
    ctx.fillRect(x, 0, 5, 256);
  }
  ctx.fillStyle = '#18314b';
  ctx.fillRect(0, 0, 512, 74);
  ctx.fillStyle = '#f4c430';
  ctx.fillRect(0, 68, 512, 7);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 38px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RWY 09 · SKYSEED', 256, 36);
  ctx.fillStyle = '#16202b';
  ctx.fillRect(116, 96, 280, 160);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRunwayAirfield(scene, runway) {
  const group = new THREE.Group();
  const y = runway.elevation;

  const rwyMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(runway.length, runway.width),
    new THREE.MeshStandardMaterial({ map: createRunwayTexture(), roughness: 0.85 }),
  );
  rwyMesh.rotation.x = -Math.PI / 2;
  rwyMesh.position.set(runway.x, y + 0.16, runway.z);
  rwyMesh.receiveShadow = true;
  group.add(rwyMesh);

  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(118, 36),
    new THREE.MeshStandardMaterial({ color: 0x4b5159, roughness: 0.88 }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(runway.x + 12, y + 0.13, runway.z - 32);
  apron.receiveShadow = true;
  group.add(apron);

  // Solid gabled hangar (ZERO backface semicircle bug!) facing the approach & runway
  const hangarTex = createHangarWallTexture();
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xc8cfd6, roughness: 0.72 });
  const frontMat = new THREE.MeshStandardMaterial({ map: hangarTex, roughness: 0.65 });
  const hangarBody = new THREE.Mesh(
    new THREE.BoxGeometry(36, 13, 22),
    [sideMat, frontMat, sideMat, sideMat, frontMat, sideMat], // Front (+Z) & West (-X) face both display crisp RWY 09 SKYSEED signage!
  );
  hangarBody.position.set(runway.x - 10, y + 6.5, runway.z - 46);
  hangarBody.castShadow = true;
  hangarBody.receiveShadow = true;
  group.add(hangarBody);

  // Clean pitched gabled metal roof (ExtrudeGeometry triangle prism — 100% solid!)
  const gable = new THREE.Shape();
  gable.moveTo(-12.2, 0);
  gable.lineTo(0, 5.2);
  gable.lineTo(12.2, 0);
  gable.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(gable, { depth: 37.6, bevelEnabled: false });
  roofGeo.rotateY(Math.PI / 2);
  const roof = new THREE.Mesh(
    roofGeo,
    new THREE.MeshStandardMaterial({ color: 0x3b4e63, roughness: 0.56, metalness: 0.3 }),
  );
  roof.position.set(runway.x - 28.8, y + 13.0, runway.z - 46);
  roof.castShadow = true;
  group.add(roof);

  // Glass Control Tower
  const towerShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 4.4, 19, 8),
    new THREE.MeshStandardMaterial({ color: 0xd9d6ce, roughness: 0.76 }),
  );
  towerShaft.position.set(runway.x + 36, y + 9.5, runway.z - 42);
  group.add(towerShaft);

  const towerCab = new THREE.Mesh(
    new THREE.CylinderGeometry(5.6, 4.1, 4.6, 8),
    new THREE.MeshPhysicalMaterial({ color: 0x76c7e2, roughness: 0.12, metalness: 0.25, clearcoat: 1, emissive: 0x164459, emissiveIntensity: 0.35 }),
  );
  towerCab.position.set(runway.x + 36, y + 20.8, runway.z - 42);
  group.add(towerCab);

  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0x2c3b4a, roughness: 0.5 }));
  towerRoof.position.set(runway.x + 36, y + 24.1, runway.z - 42);
  group.add(towerRoof);

  // Animated Windsock
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 8.5, 8), new THREE.MeshStandardMaterial({ color: 0xdfe4e8, roughness: 0.5 }));
  pole.position.set(runway.x - 74, y + 4.25, runway.z - 26);
  group.add(pole);

  const windsockPivot = new THREE.Group();
  windsockPivot.position.set(runway.x - 74, y + 8.1, runway.z - 26);
  const windsockCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.82, 4.4, 10, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xf46524, roughness: 0.7, side: THREE.DoubleSide }),
  );
  windsockCone.rotation.x = Math.PI / 2;
  windsockCone.position.z = 2.2;
  windsockPivot.add(windsockCone);
  group.add(windsockPivot);

  // 4 Real PAPI Lights (2 White / 2 Crimson Red) seated on concrete apron pads beside RWY 09
  const papiLights = [];
  const papiPad = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.25, 16.5),
    new THREE.MeshStandardMaterial({ color: 0x4a5058, roughness: 0.88 }),
  );
  papiPad.position.set(runway.x - 94, y + 0.15, runway.z - 23.2);
  group.add(papiPad);

  const papiBaseMat = new THREE.MeshStandardMaterial({ color: 0x1a1f26, roughness: 0.65 });
  for (let i = 0; i < 4; i++) {
    const px = runway.x - 94;
    const pz = runway.z - 17.8 - i * 3.6;
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 2.0), papiBaseMat);
    box.position.set(px, y + 0.65, pz);
    group.add(box);
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 2.8, roughness: 0.15 }),
    );
    lamp.position.set(px - 0.75, y + 0.75, pz);
    setPapiLamp(lamp, i < 2);
    group.add(lamp);
    papiLights.push(lamp);
  }

  scene.add(group);
  return { group, windsockPivot, windsockCone, papiLights };
}

function buildForestAndRocks(scene, getTerrainHeight, isWater, runway, rng) {
  const treeCount = 620;
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x573f2c, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.45, 0.72, 4.2, 6), trunkMat, treeCount);
  const t1 = new THREE.InstancedMesh(new THREE.ConeGeometry(3.8, 6.4, 7), leafMat, treeCount);
  const t2 = new THREE.InstancedMesh(new THREE.ConeGeometry(2.9, 5.4, 7), leafMat, treeCount);
  const t3 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.9, 4.4, 7), leafMat, treeCount);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let placed = 0;

  for (let a = 0; a < 3200 && placed < treeCount; a++) {
    const x = (rng() - 0.5) * 1420, z = (rng() - 0.5) * 1420;
    if (Math.abs(x - runway.x) < 175 && Math.abs(z - runway.z) < 76) continue;
    if (isWater(x, z)) continue;
    const y = getTerrainHeight(x, z);
    if (y < 29 || y > 106) continue;
    if (Math.abs(getTerrainHeight(x + 8, z) - y) + Math.abs(getTerrainHeight(x, z + 8) - y) > 7.8) continue;

    const s = 0.78 + rng() * 0.72;
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.position.set(x, y + 2 * s, z); dummy.updateMatrix(); trunks.setMatrixAt(placed, dummy.matrix);
    dummy.position.set(x, y + 5.8 * s, z); dummy.updateMatrix(); t1.setMatrixAt(placed, dummy.matrix);
    dummy.position.set(x, y + 9.2 * s, z); dummy.updateMatrix(); t2.setMatrixAt(placed, dummy.matrix);
    dummy.position.set(x, y + 12.2 * s, z); dummy.updateMatrix(); t3.setMatrixAt(placed, dummy.matrix);
    const gShift = rng();
    color.setRGB(0.14 + gShift * 0.08, 0.30 + gShift * 0.14, 0.15 + gShift * 0.05);
    t1.setColorAt(placed, color);
    color.offsetHSL(0, 0.03, 0.04); t2.setColorAt(placed, color);
    color.offsetHSL(0, 0.03, 0.04); t3.setColorAt(placed, color);
    placed++;
  }
  for (const im of [trunks, t1, t2, t3]) {
    im.count = placed;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }
  scene.add(trunks, t1, t2, t3);

  const rockCount = 100;
  const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(4.2, 0), new THREE.MeshStandardMaterial({ color: 0x7c756c, roughness: 0.9, flatShading: true }), rockCount);
  let rPlaced = 0;
  for (let i = 0; i < 600 && rPlaced < rockCount; i++) {
    const x = (rng() - 0.5) * 1450, z = (rng() - 0.5) * 1450;
    if (Math.abs(x - runway.x) < 185 && Math.abs(z - runway.z) < 82) continue;
    if (isWater(x, z)) continue;
    const y = getTerrainHeight(x, z);
    if (y < 42) continue;
    dummy.position.set(x, y - 0.8, z);
    dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    dummy.scale.set(0.8 + rng() * 1.8, 0.55 + rng() * 1.0, 0.8 + rng() * 1.8);
    dummy.updateMatrix();
    rocks.setMatrixAt(rPlaced++, dummy.matrix);
  }
  rocks.count = rPlaced;
  rocks.instanceMatrix.needsUpdate = true;
  scene.add(rocks);
}

// High-visibility glowing amber dashed RWY 09 RANGE fuel-reach contour ring on valley floor
function buildFuelRangeRing(scene, getTerrainHeight) {
  const group = new THREE.Group();
  const dashCount = 48;
  const dashes = [];
  const dashGeo = new THREE.PlaneGeometry(1, 6.8);
  dashGeo.rotateX(-Math.PI / 2);
  const dashMat = new THREE.MeshBasicMaterial({
    color: 0xffc02e, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false,
  });
  for (let i = 0; i < dashCount; i++) {
    const m = new THREE.Mesh(dashGeo, dashMat);
    m.renderOrder = 4;
    group.add(m);
    dashes.push(m);
  }
  scene.add(group);

  function update(range, elapsed) {
    const radius = Math.max(120, Math.min(780, range.radiusMeters));
    const dashLen = Math.max(12, (2 * Math.PI * radius) / (dashCount * 1.65));
    dashMat.color.setHex(range.severity === 'danger' ? 0xff4f38 : 0xffbe2e);
    dashMat.opacity = 0.84 + Math.sin(elapsed * 3.0) * 0.1;
    const phase = elapsed * 0.035;
    for (let i = 0; i < dashCount; i++) {
      const a = (i / dashCount) * Math.PI * 2 + phase;
      const wx = range.centerX + Math.cos(a) * radius;
      const wz = range.centerZ + Math.sin(a) * radius;
      const m = dashes[i];
      m.position.set(wx, getTerrainHeight(wx, wz) + 3.4, wz);
      m.scale.set(dashLen, 1, 1);
      m.rotation.y = -a + Math.PI / 2;
    }
  }
  return { group, update };
}
