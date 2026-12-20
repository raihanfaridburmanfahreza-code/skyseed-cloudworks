// Stylized valley terrain: smooth radial mountain rim, slope-based rock/grass shading, clustered pines,
// scorch <-> emerald moss coloring, and translucent amber RWY 09 RANGE fuel-reach contour.

import * as THREE from '../vendor/three.min.js';

const smoothstep = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const hash2D = (ix, iz) => { let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263); n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const vNoise = (x, z) => {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  return (hash2D(ix, iz) * (1 - ux) + hash2D(ix + 1, iz) * ux) * (1 - uz) + (hash2D(ix, iz + 1) * (1 - ux) + hash2D(ix + 1, iz + 1) * ux) * uz;
};
export function fbm(x, z) {
  let v = 0, a = 0.52, f = 1;
  for (let i = 0; i < 4; i++) { v += a * vNoise(x * f, z * f); f *= 2.04; a *= 0.48; }
  return v;
}

export function createTerrainMesh(scene, rng) {
  const halfSize = 950;
  const runway = { x: -165, z: 185, length: 270, width: 28, elevation: 28.0, headingRad: Math.PI / 2 };
  const dam = { x: 225, z: -260, halfWidth: 94, archBow: 32, crestY: 84.0, waterY: 75.5, plungeY: 27.5 };

  function getTerrainHeight(x, z) {
    let h = 25 + fbm(x * 0.0022 + 11.4, z * 0.0022 - 7.8) * 76 + (fbm(x * 0.0068 - 3.1, z * 0.0068 + 5.2) - 0.5) * 18;
    // Smooth radial mountain basin (eliminates diagonal corner staircase artifact!)
    const rim = smoothstep(0.52, 0.98, Math.hypot(x, z) / (halfSize * 1.08));
    h += rim * rim * 175;
    const vb = 1 - smoothstep(140, 390, Math.abs(x - 10 + z * 0.35));
    h = h * (1 - vb * 0.36) + 34 * (vb * 0.36);
    const rFlat = 1 - smoothstep(0.68, 1.32, Math.max(Math.abs(x - runway.x) / 178, Math.abs(z - runway.z) / 86));
    h = h * (1 - rFlat) + runway.elevation * rFlat;
    if (x < runway.x - 120 && x > runway.x - 560) {
      const am = (1 - smoothstep(55, 165, Math.abs(z - runway.z))) * (1 - smoothstep(120, 560, runway.x - x));
      h = Math.min(h, runway.elevation + 18 * (1 - am) + am * 4);
    }
    const dxD = Math.abs(x - dam.x);
    if (z < dam.z + 30) {
      const bm = (1 - smoothstep(72, 168, dxD)) * smoothstep(dam.z + 24, dam.z - 18, z) * (1 - smoothstep(dam.z - 220, dam.z - 365, z));
      h = h * (1 - bm) + 28 * bm;
      h += (1 - smoothstep(0, 56, Math.abs(dxD - 102))) * (1 - smoothstep(0, 88, Math.abs(z - dam.z))) * 64;
    }
    const pm = (1 - smoothstep(56, 118, dxD)) * smoothstep(dam.z - 10, dam.z + 12, z) * (1 - smoothstep(dam.z + 108, dam.z + 185, z));
    return h * (1 - pm) + 20 * pm;
  }

  function isWater(x, z) {
    const dx = Math.abs(x - dam.x);
    if (dx < 152 && z < dam.z + 24 && z > dam.z - 360 && getTerrainHeight(x, z) < dam.waterY + 1.5) return true;
    return dx < 108 && z >= dam.z && z < dam.z + 185 && getTerrainHeight(x, z) < dam.plungeY + 2;
  }
  const isOnRunway = (x, z) => Math.abs(x - runway.x) <= runway.length * 0.52 && Math.abs(z - runway.z) <= runway.width * 0.62;
  const getRunwayAlignmentDeg = (h) => Math.abs((((h - runway.headingRad + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * 180 / Math.PI);

  const geo = new THREE.PlaneGeometry(halfSize * 2, halfSize * 2, 148, 148);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, baseColors = new Float32Array(pos.count * 3), colors = new Float32Array(pos.count * 3);
  const cDry = new THREE.Color(0x8c804f), cMeadow = new THREE.Color(0x5b7843), cPine = new THREE.Color(0x3a5837);
  const cSlope = new THREE.Color(0x6e6961), cRock = new THREE.Color(0x8b847a), cSnow = new THREE.Color(0xd0d6dc), tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vz = pos.getZ(i), vy = getTerrainHeight(vx, vz);
    pos.setY(i, vy);
    const slope = Math.hypot(getTerrainHeight(vx + 10, vz) - vy, getTerrainHeight(vx, vz + 10) - vy) / 10;
    const n = fbm(vx * 0.008 + 2.3, vz * 0.008 - 4.1);
    if (vy < 44) tmp.copy(cDry).lerp(cMeadow, n);
    else if (vy < 84) tmp.copy(cMeadow).lerp(cPine, smoothstep(42, 84, vy));
    else if (vy < 145) tmp.copy(cPine).lerp(cRock, smoothstep(80, 140, vy));
    else tmp.copy(cRock).lerp(cSnow, smoothstep(148, 205, vy));
    tmp.lerp(cSlope, smoothstep(0.28, 0.72, slope) * 0.8);
    baseColors[i * 3] = colors[i * 3] = tmp.r; baseColors[i * 3 + 1] = colors[i * 3 + 1] = tmp.g; baseColors[i * 3 + 2] = colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, flatShading: true }));
  mesh.receiveShadow = true; scene.add(mesh);

  const cScorch = new THREE.Color(0x211b16), cMoss = new THREE.Color(0x28a44a);
  function updateFireTerrainColors(fires) {
    const attr = geo.attributes.color, arr = attr.array;
    for (let i = 0; i < pos.count; i++) {
      let r = baseColors[i * 3], g = baseColors[i * 3 + 1], b = baseColors[i * 3 + 2];
      const vx = pos.getX(i), vz = pos.getZ(i);
      for (let f = 0; f < fires.length; f++) {
        const fire = fires[f], dx = vx - fire.x, dz = vz - fire.z, rad = fire.radius * 1.75, d2 = dx * dx + dz * dz;
        if (d2 < rad * rad) {
          const fl = 1 - smoothstep(0.14, 1, Math.sqrt(d2) / rad + (fbm(vx * 0.026 + f * 7.1, vz * 0.026 - f * 3.7) - 0.5) * 0.36);
          if (fl > 0.005) {
            const sc = fl * (1 - fire.greenness * 0.88) * 0.9, ms = fl * fire.greenness * 0.94;
            r = r * (1 - sc) + cScorch.r * sc; g = g * (1 - sc) + cScorch.g * sc; b = b * (1 - sc) + cScorch.b * sc;
            r = r * (1 - ms) + cMoss.r * ms; g = g * (1 - ms) + cMoss.g * ms; b = b * (1 - ms) + cMoss.b * ms;
          }
        }
      }
      arr[i * 3] = r; arr[i * 3 + 1] = g; arr[i * 3 + 2] = b;
    }
    attr.needsUpdate = true;
  }

  buildClusteredForest(scene, getTerrainHeight, isWater, runway, rng);
  const ring = buildFuelRangeContour(scene, getTerrainHeight);
  return {
    halfSize, runway, dam, getTerrainHeight, isWater, isOnRunway, getRunwayAlignmentDeg, updateFireTerrainColors,
    updateRangeRing: (fr, el) => ring.update(fr, el),
    setRangeRingVisible: (v) => { ring.group.visible = v; },
    getRangeLabelWorldPos: () => ring.labelPos,
  };
}

function buildClusteredForest(scene, getY, isWater, rwy, rng) {
  const groves = Array.from({ length: 40 }, () => ({ x: (rng() - 0.5) * 1280, z: (rng() - 0.5) * 1280, r: 45 + rng() * 85 }));
  const N = 660, leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, flatShading: true });
  const tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.45, 0.72, 4.2, 6), new THREE.MeshStandardMaterial({ color: 0x523b28, roughness: 0.92 }), N);
  const t1 = new THREE.InstancedMesh(new THREE.ConeGeometry(3.8, 6.4, 7), leafMat, N);
  const t2 = new THREE.InstancedMesh(new THREE.ConeGeometry(2.9, 5.4, 7), leafMat, N);
  const t3 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.9, 4.4, 7), leafMat, N);
  const d = new THREE.Object3D(), col = new THREE.Color();
  let n = 0;
  for (let a = 0; a < 3400 && n < N; a++) {
    const g = groves[a % groves.length], ang = rng() * Math.PI * 2, dist = Math.sqrt(rng()) * g.r;
    const x = g.x + Math.cos(ang) * dist, z = g.z + Math.sin(ang) * dist;
    if ((Math.abs(x - rwy.x) < 178 && Math.abs(z - rwy.z) < 78) || isWater(x, z)) continue;
    // Clear open valley meadow around Shot 3 crash site & camera corridor
    if (Math.hypot(x - (-100), z - 2) < 58) continue;
    const y = getY(x, z);
    if (y < 29 || y > 108 || Math.abs(getY(x + 8, z) - y) + Math.abs(getY(x, z + 8) - y) > 7.5) continue;
    const s = 0.72 + rng() * 0.78;
    d.rotation.set(0, rng() * Math.PI * 2, 0); d.scale.set(s, s, s);
    d.position.set(x, y + 2 * s, z); d.updateMatrix(); tr.setMatrixAt(n, d.matrix);
    d.position.set(x, y + 5.8 * s, z); d.updateMatrix(); t1.setMatrixAt(n, d.matrix);
    d.position.set(x, y + 9.2 * s, z); d.updateMatrix(); t2.setMatrixAt(n, d.matrix);
    d.position.set(x, y + 12.2 * s, z); d.updateMatrix(); t3.setMatrixAt(n, d.matrix);
    const gs = rng(); col.setRGB(0.13 + gs * 0.08, 0.28 + gs * 0.16, 0.14 + gs * 0.05);
    t1.setColorAt(n, col); col.offsetHSL(0, 0.03, 0.04); t2.setColorAt(n, col); col.offsetHSL(0, 0.03, 0.04); t3.setColorAt(n, col);
    n++;
  }
  for (const im of [tr, t1, t2, t3]) { im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
  scene.add(tr, t1, t2, t3);

  const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(4.2, 0), new THREE.MeshStandardMaterial({ color: 0x7b746a, roughness: 0.9, flatShading: true }), 100);
  let rn = 0;
  for (let i = 0; i < 600 && rn < 100; i++) {
    const x = (rng() - 0.5) * 1420, z = (rng() - 0.5) * 1420;
    if ((Math.abs(x - rwy.x) < 185 && Math.abs(z - rwy.z) < 82) || isWater(x, z)) continue;
    if (Math.hypot(x - (-100), z - 2) < 58) continue;
    const y = getY(x, z); if (y < 40) continue;
    d.position.set(x, y - 0.8, z); d.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    d.scale.set(0.8 + rng() * 1.9, 0.55 + rng() * 1, 0.8 + rng() * 1.9); d.updateMatrix(); rocks.setMatrixAt(rn++, d.matrix);
  }
  rocks.count = rn; rocks.instanceMatrix.needsUpdate = true; scene.add(rocks);
}

function buildFuelRangeContour(scene, getY) {
  const group = new THREE.Group(), segs = 64, fillPos = new Float32Array((segs + 1) * 6), idx = [];
  for (let i = 0; i < segs; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const fillGeo = new THREE.BufferGeometry();
  fillGeo.setAttribute('position', new THREE.BufferAttribute(fillPos, 3)); fillGeo.setIndex(idx);
  const fillMat = new THREE.MeshBasicMaterial({ color: 0xffb830, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false });
  const band = new THREE.Mesh(fillGeo, fillMat); band.renderOrder = 3; group.add(band);

  const dashN = 48, dashGeo = new THREE.PlaneGeometry(1, 3.6); dashGeo.rotateX(-Math.PI / 2);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xffcf4a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  const dashes = Array.from({ length: dashN }, () => { const m = new THREE.Mesh(dashGeo, dashMat); m.renderOrder = 4; group.add(m); return m; });
  scene.add(group);
  const labelPos = new THREE.Vector3();

  function update(range, el) {
    const r = Math.max(115, Math.min(720, range.radiusMeters)), ir = Math.max(60, r - 26);
    const col = range.severity === 'danger' ? 0xff5238 : range.severity === 'warn' ? 0xffbe30 : 0x4ee696;
    fillMat.color.setHex(col); dashMat.color.setHex(col); dashMat.opacity = 0.8 + Math.sin(el * 3) * 0.12;
    const p = fillGeo.attributes.position;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const ox = range.centerX + ca * r, oz = range.centerZ + sa * r, ix = range.centerX + ca * ir, iz = range.centerZ + sa * ir;
      p.setXYZ(i * 2, ix, getY(ix, iz) + 2.6, iz); p.setXYZ(i * 2 + 1, ox, getY(ox, oz) + 2.8, oz);
    }
    p.needsUpdate = true; fillGeo.computeBoundingSphere();
    const dLen = Math.max(10, (2 * Math.PI * r) / (dashN * 1.9));
    for (let i = 0; i < dashN; i++) {
      const a = (i / dashN) * Math.PI * 2 + el * 0.03, wx = range.centerX + Math.cos(a) * r, wz = range.centerZ + Math.sin(a) * r;
      dashes[i].position.set(wx, getY(wx, wz) + 3.1, wz); dashes[i].scale.set(dLen, 1, 1); dashes[i].rotation.y = -a + Math.PI / 2;
    }
    const lx = range.centerX + Math.cos(-Math.PI * 0.42) * r, lz = range.centerZ + Math.sin(-Math.PI * 0.42) * r;
    labelPos.set(lx, getY(lx, lz) + 12, lz);
  }
  return { group, update, labelPos };
}
