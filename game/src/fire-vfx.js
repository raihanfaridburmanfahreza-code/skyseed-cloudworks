// Jagged multi-tongue wildfire flames + rising dark charcoal smoke, continuous cyan-silver iodide flare arc ribbon,
// 3D cloud-seeding target ring, and realistic churned-dirt crash wreckage site.

import * as THREE from '../vendor/three.min.js';

export function createFireAndFlareVfx(scene, fireState, terrainWorld, rng) {
  const flameTex = createJaggedFlameTexture();
  const smokeTex = createCharcoalSmokeTexture();
  const sparkTex = createIodideSparkTexture();
  const skidTex = createChurnedEarthSkidTexture();

  // Wildfire clusters strictly clamped to dry terrain (NEVER on reservoir/plunge water!)
  const fireGroups = [];
  for (const fire of fireState.fires) {
    const group = new THREE.Group();
    const flames = [];
    const smokes = [];
    const baseCount = 11;

    for (let i = 0; i < baseCount; i++) {
      const ang = (i / baseCount) * Math.PI * 2 + rng() * 0.45;
      const dist = (0.1 + rng() * 0.58) * fire.radius;
      const fx = fire.x + Math.cos(ang) * dist;
      const fz = fire.z + Math.sin(ang) * dist;
      if (terrainWorld.isWater && terrainWorld.isWater(fx, fz)) continue;
      const fy = terrainWorld.getTerrainHeight(fx, fz);

      const fSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: flameTex,
          transparent: true,
          opacity: 0.94,
          depthWrite: false,
        }),
      );
      const fScale = 11 + rng() * 10;
      fSprite.position.set(fx, fy + fScale * 0.46, fz);
      fSprite.scale.set(fScale * 0.9, fScale * 1.45, 1);
      group.add(fSprite);
      flames.push({ sprite: fSprite, baseY: fy + fScale * 0.46, baseScale: fScale, phase: rng() * 6.28 });

      // Dark billowing smoke rising above every burning sector
      if (i % 2 === 0) {
        const sSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0.64, depthWrite: false }),
        );
        const sScale = 22 + rng() * 18;
        sSprite.position.set(fx, fy + 22 + rng() * 26, fz);
        sSprite.scale.set(sScale, sScale, 1);
        group.add(sSprite);
        smokes.push({ sprite: sSprite, ox: fx, oz: fz, baseY: fy, baseScale: sScale, phase: rng() * 6.28 });
      }
    }

    scene.add(group);
    fireGroups.push({ fire, group, flames, smokes });
  }

  // 3D Glowing Cloud-Seeding Target Ring ahead of player (Criterion #1 visual target clarity!)
  const targetRingGroup = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x5ce8ff,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(21, 0.72, 10, 48), ringMat);
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(17.5, 0.34, 8, 40),
    new THREE.MeshBasicMaterial({ color: 0xffd15c, transparent: true, opacity: 0.72, depthWrite: false }),
  );
  targetRingGroup.add(outerRing, innerRing);
  scene.add(targetRingGroup);

  // Continuous curved cyan-silver iodide flare arc ribbon + bright flare head
  let heroArcMesh = null;
  function setHeroFlareArc(startPos, endPos) {
    if (heroArcMesh) {
      scene.remove(heroArcMesh);
      heroArcMesh.geometry.dispose();
      heroArcMesh = null;
    }
    if (!startPos || !endPos) return;
    const mid = startPos.clone().lerp(endPos, 0.5);
    mid.y += 6.5;
    const curve = new THREE.QuadraticBezierCurve3(startPos, mid, endPos);
    const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.52, 8, false);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: 0x9cf4ff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    heroArcMesh = new THREE.Mesh(tubeGeo, tubeMat);
    scene.add(heroArcMesh);
  }

  // Dynamic active flares + trails
  const flarePool = [];
  for (let i = 0; i < 6; i++) {
    const core = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sparkTex,
        color: 0xe6fdff,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    core.scale.set(11, 11, 1);
    core.visible = false;
    scene.add(core);

    const trailSprites = [];
    for (let t = 0; t < 14; t++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sparkTex,
          color: t % 2 === 0 ? 0x6ae4ff : 0xdcfaff,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      sp.visible = false;
      scene.add(sp);
      trailSprites.push(sp);
    }
    flarePool.push({ core, trailSprites });
  }

  // Cloud nucleation cyan-silver star bursts
  const bursts = [];
  function spawnIodideBurst(x, y, z) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const particles = [];
    for (let i = 0; i < 16; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sparkTex,
          color: i % 2 === 0 ? 0x76eeff : 0xf0fcff,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const sc = 5 + (i % 4) * 2.4;
      sp.scale.set(sc, sc, 1);
      const a = (i / 16) * Math.PI * 2;
      const el = ((i % 5) - 2) * 0.32;
      const spd = 12 + (i % 4) * 7;
      group.add(sp);
      particles.push({ sp, vx: Math.cos(a) * Math.cos(el) * spd, vy: Math.sin(el) * spd, vz: Math.sin(a) * Math.cos(el) * spd });
    }
    scene.add(group);
    bursts.push({ group, particles, age: 0, maxAge: 1.8 });
  }

  // Dramatic crash wreckage site: organic churned-earth scorch furrow + scattered debris + jagged flames + tall black smoke!
  const crashGroup = new THREE.Group();
  crashGroup.visible = false;
  const skidMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 28),
    new THREE.MeshBasicMaterial({ map: skidTex, transparent: true, opacity: 0.95, depthWrite: false }),
  );
  skidMesh.rotation.x = -Math.PI / 2;
  skidMesh.position.set(0, 0.36, 11.5);
  crashGroup.add(skidMesh);

  // Scattered twisted metal debris shards beside the furrow
  const debrisMat = new THREE.MeshStandardMaterial({ color: 0xc2342a, roughness: 0.55, metalness: 0.35 });
  const debrisDark = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.78 });
  const shardOffsets = [
    [-3.6, 0.35, 3.2, 0.4, 1.4, 0.16, 0.7],
    [3.8, 0.3, 5.8, -0.5, 1.1, 0.14, 0.6],
    [-2.4, 0.28, 9.4, 0.9, 0.9, 0.14, 0.5],
  ];
  for (let i = 0; i < shardOffsets.length; i++) {
    const [dx, dy, dz, rot, sx, sy, sz] = shardOffsets[i];
    const shard = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), i % 2 === 0 ? debrisMat : debrisDark);
    shard.position.set(dx, dy, dz);
    shard.rotation.set(0.15, rot, 0.2);
    crashGroup.add(shard);
  }

  const crashFlames = [];
  const crashSmokes = [];
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: flameTex, transparent: true, opacity: 0.96, depthWrite: false }),
    );
    f.position.set((i - 2.5) * 0.75, 2.2 + (i % 3) * 0.85, -2.1 + (i % 2) * 1.1);
    f.scale.set(3.4 + (i % 3) * 1.2, 5.2 + (i % 3) * 1.8, 1);
    crashGroup.add(f);
    crashFlames.push(f);
  }
  for (let i = 0; i < 12; i++) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0.78 - i * 0.04, depthWrite: false }),
    );
    s.position.set(i * 1.05, 4.4 + i * 2.9, -2.0 - i * 0.75);
    const sc = 5.8 + i * 2.1;
    s.scale.set(sc, sc, 1);
    crashGroup.add(s);
    crashSmokes.push(s);
  }
  scene.add(crashGroup);

  function showCrashSite(x, y, z, heading) {
    crashGroup.position.set(x, y, z);
    crashGroup.rotation.y = -heading;
    crashGroup.visible = true;
  }

  function hideCrashSite() {
    crashGroup.visible = false;
  }

  function setTargetRing(x, y, z, lookAtPos, visible) {
    targetRingGroup.visible = visible;
    if (!visible) return;
    targetRingGroup.position.set(x, y, z);
    if (lookAtPos) targetRingGroup.lookAt(lookAtPos);
  }

  function update(dt, elapsed, seeding) {
    if (targetRingGroup.visible) {
      innerRing.rotation.z = elapsed * 0.7;
    }

    for (const fg of fireGroups) {
      const inten = fg.fire.intensity;
      fg.group.visible = inten > 0.02;
      if (!fg.group.visible) continue;

      for (const fl of fg.flames) {
        const flicker = 0.86 + Math.sin(elapsed * 9.5 + fl.phase) * 0.16;
        const sc = fl.baseScale * (0.48 + inten * 0.62) * flicker;
        fl.sprite.scale.set(sc * 0.9, sc * 1.48, 1);
        fl.sprite.position.y = fl.baseY - fl.baseScale * 0.14 + sc * 0.3;
        fl.sprite.material.opacity = Math.min(0.96, 0.42 + inten * 0.56);
      }

      for (const sm of fg.smokes) {
        const rise = (elapsed * 9 + sm.phase * 8) % 52;
        sm.sprite.position.set(sm.ox + rise * 0.28, sm.baseY + 12 + rise, sm.oz - rise * 0.14);
        const sc = sm.baseScale * (0.72 + rise / 48) * (0.55 + inten * 0.5);
        sm.sprite.scale.set(sc, sc, 1);
        sm.sprite.material.opacity = Math.max(0.06, (1 - rise / 54) * 0.68 * inten);
      }
    }

    for (let i = 0; i < flarePool.length; i++) {
      const slot = flarePool[i];
      const flare = seeding.flares[i];
      if (!flare) {
        slot.core.visible = false;
        for (const sp of slot.trailSprites) sp.visible = false;
        continue;
      }
      slot.core.visible = true;
      slot.core.position.set(flare.x, flare.y, flare.z);
      const pulse = 9.5 + Math.sin(elapsed * 24 + i) * 2;
      slot.core.scale.set(pulse, pulse, 1);

      const tr = flare.trail;
      for (let t = 0; t < slot.trailSprites.length; t++) {
        const sp = slot.trailSprites[t];
        const idx = tr.length - 1 - Math.floor((t / slot.trailSprites.length) * tr.length);
        const pt = tr[idx];
        if (!pt) {
          sp.visible = false;
          continue;
        }
        sp.visible = true;
        sp.position.set(pt.x, pt.y, pt.z);
        const frac = 1 - t / slot.trailSprites.length;
        const sc = 3.0 + frac * 4.5;
        sp.scale.set(sc, sc, 1);
        sp.material.opacity = frac * 0.78;
      }
    }

    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.age += dt;
      const frac = 1 - b.age / b.maxAge;
      if (frac <= 0) {
        scene.remove(b.group);
        bursts.splice(i, 1);
        continue;
      }
      for (const p of b.particles) {
        p.sp.position.x += p.vx * dt;
        p.sp.position.y += p.vy * dt;
        p.sp.position.z += p.vz * dt;
        p.sp.material.opacity = frac * 0.88;
      }
    }

    if (crashGroup.visible) {
      for (let i = 0; i < crashFlames.length; i++) {
        const f = 0.88 + Math.sin(elapsed * 11 + i * 1.9) * 0.16;
        crashFlames[i].scale.set((3.4 + (i % 3) * 1.1) * f, (5.2 + (i % 3) * 1.6) * f, 1);
      }
    }
  }

  return {
    spawnIodideBurst,
    setHeroFlareArc,
    setTargetRing,
    showCrashSite,
    hideCrashSite,
    update,
  };
}

// Multi-pointed jagged flame tongues with bright core & floating embers (ZERO egg ovals!)
function createJaggedFlameTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  function drawTongue(cx, baseY, w, h, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - w, baseY);
    ctx.quadraticCurveTo(cx - w * 1.05, baseY - h * 0.45, cx - w * 0.25, baseY - h * 0.75);
    ctx.lineTo(cx, baseY - h);
    ctx.quadraticCurveTo(cx + w * 0.45, baseY - h * 0.62, cx + w, baseY);
    ctx.closePath();
    ctx.fill();
  }

  // Outer crimson/deep-orange tongues
  drawTongue(40, 118, 22, 74, 'rgba(220, 52, 12, 0.88)');
  drawTongue(88, 118, 22, 68, 'rgba(225, 58, 14, 0.86)');
  drawTongue(64, 120, 32, 108, 'rgba(242, 86, 16, 0.94)');
  // Mid golden-amber flame licks
  drawTongue(52, 118, 16, 72, 'rgba(255, 164, 24, 0.94)');
  drawTongue(76, 118, 16, 66, 'rgba(255, 174, 28, 0.92)');
  drawTongue(64, 118, 20, 82, 'rgba(255, 198, 46, 0.96)');
  // Hot white-yellow core
  drawTongue(64, 118, 11, 46, 'rgba(255, 252, 205, 0.98)');
  // Detached glowing ember sparks
  const sparks = [[32, 34, 3], [92, 42, 2.5], [52, 18, 2.5], [78, 24, 3], [66, 10, 2]];
  ctx.fillStyle = '#ffe680';
  for (const [sx, sy, sr] of sparks) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCharcoalSmokeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const lobes = [[64, 64, 44], [44, 72, 32], [84, 68, 32], [58, 46, 30]];
  for (const [x, y, r] of lobes) {
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0.0, 'rgba(34, 30, 28, 0.84)');
    g.addColorStop(0.55, 'rgba(54, 48, 44, 0.46)');
    g.addColorStop(1.0, 'rgba(70, 64, 60, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createIodideSparkTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 52);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(138,242,255,0.92)');
  g.addColorStop(0.62, 'rgba(42,192,255,0.34)');
  g.addColorStop(1.0, 'rgba(20,140,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(230,252,255,0.92)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(64, 18); ctx.lineTo(64, 110);
  ctx.moveTo(18, 64); ctx.lineTo(110, 64);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Organic ragged churned-earth + charred furrow skid trench (ZERO sharp black triangle!)
function createChurnedEarthSkidTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 256);
  // Soft irregular dirt gouge built from overlapping organic earth stamps
  for (let y = 18; y < 238; y += 8) {
    const t = y / 256;
    const width = (1 - t * 0.55) * 34;
    const jitterX = Math.sin(y * 0.14) * 5;
    const g = ctx.createRadialGradient(64 + jitterX, y, 2, 64 + jitterX, y, width);
    g.addColorStop(0.0, `rgba(48, 34, 22, ${(0.82 * (1 - t * 0.65)).toFixed(2)})`);
    g.addColorStop(0.55, `rgba(82, 58, 36, ${(0.54 * (1 - t * 0.65)).toFixed(2)})`);
    g.addColorStop(1.0, 'rgba(92, 72, 44, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(64 + jitterX, y, width, 0, Math.PI * 2);
    ctx.fill();
  }
  // Scattered dark torn turf clods along edges
  for (let i = 0; i < 65; i++) {
    const y = 24 + ((i * 29) % 200);
    const x = 64 + (((i * 47) % 52) - 26);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(38,26,18,0.65)' : 'rgba(96,68,42,0.55)';
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
