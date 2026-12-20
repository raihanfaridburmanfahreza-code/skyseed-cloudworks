// Atmospheric sky dome, daylight lighting, soft painterly volumetric puff clouds (zero metallic outlines), and rain curtains.

import * as THREE from '../vendor/three.min.js';

export function createSkyAndClouds(scene, seeding) {
  const skyTex = createSkyGradientTexture();
  const skyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2100, 28, 18),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  scene.add(skyMesh);
  scene.fog = new THREE.FogExp2(0xc9dae8, 0.00042);

  const hemiLight = new THREE.HemisphereLight(0xa6d6ff, 0x74694f, 0.92);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.65);
  sunLight.position.set(290, 380, 210);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -460;
  sunLight.shadow.camera.right = 460;
  sunLight.shadow.camera.top = 460;
  sunLight.shadow.camera.bottom = -460;
  sunLight.shadow.camera.near = 60;
  sunLight.shadow.camera.far = 1150;
  sunLight.shadow.normalBias = 0.06;
  sunLight.shadow.bias = -0.0002;
  scene.add(sunLight);

  // Soft seamless radial cloud puff textures (ZERO hard edges or dark metallic outlines!)
  const softPuffTex = createSoftCloudPuffTexture();
  const rainCurtainTex = createRainCurtainTexture();

  const STAGE_PALETTE = {
    cumulus: { top: new THREE.Color(0xfffcf5), base: new THREE.Color(0xd2dfec), opacity: 0.88 },
    seeded: { top: new THREE.Color(0xe6f8ff), base: new THREE.Color(0x8bb6d9), opacity: 0.90 },
    storm: { top: new THREE.Color(0xd2e1ee), base: new THREE.Color(0x5b6f86), opacity: 0.92 },
  };

  const cloudVisuals = [];
  for (const cloud of seeding.clouds) {
    const group = new THREE.Group();
    group.position.set(cloud.x, cloud.y, cloud.z);

    const puffs = [];
    for (let i = 0; i < cloud.puffs.length; i++) {
      const p = cloud.puffs[i];
      const pal = STAGE_PALETTE[cloud.stage] || STAGE_PALETTE.cumulus;
      const heightMix = Math.max(0, Math.min(1, (p.oy + 18) / 36));
      const tint = pal.base.clone().lerp(pal.top, heightMix);
      const mat = new THREE.SpriteMaterial({
        map: softPuffTex,
        color: tint,
        transparent: true,
        opacity: pal.opacity,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(p.ox, p.oy, p.oz);
      sprite.scale.set(p.scale * 1.65, p.scale * 1.05, 1);
      group.add(sprite);
      puffs.push({ sprite, spec: p, heightMix });
    }

    // Translucent falling rain curtain beneath seeded storm clouds
    const curtainGroup = new THREE.Group();
    const curtainMat = new THREE.MeshBasicMaterial({
      map: rainCurtainTex,
      color: 0xd6f1ff,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const curtainH = 148;
    const curtainR = cloud.radius * 0.64;
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(curtainR * 0.82, curtainR * 1.08, curtainH, 16, 1, true),
      curtainMat,
    );
    cyl.position.y = -curtainH * 0.5 - 8;
    curtainGroup.add(cyl);

    for (let a = 0; a < 3; a++) {
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(curtainR * 1.75, curtainH), curtainMat);
      sheet.position.y = -curtainH * 0.5 - 8;
      sheet.rotation.y = (a * Math.PI) / 3;
      curtainGroup.add(sheet);
    }
    curtainGroup.visible = false;
    group.add(curtainGroup);

    scene.add(group);
    cloudVisuals.push({ cloud, group, puffs, curtainGroup, curtainMat, lastStage: cloud.stage });
  }

  let hideRainCurtains = false;

  function setHideRainCurtains(flag) {
    hideRainCurtains = flag;
  }

  function update(dt, elapsed) {
    rainCurtainTex.offset.y = (elapsed * 1.45) % 1;

    for (const cv of cloudVisuals) {
      const c = cv.cloud;
      cv.group.position.set(c.x, c.y, c.z);

      if (cv.lastStage !== c.stage) {
        const pal = STAGE_PALETTE[c.stage] || STAGE_PALETTE.cumulus;
        for (const p of cv.puffs) {
          p.sprite.material.color.copy(pal.base).lerp(pal.top, p.heightMix);
          p.sprite.material.opacity = pal.opacity;
        }
        cv.lastStage = c.stage;
      }

      for (const p of cv.puffs) {
        p.sprite.position.y = p.spec.oy + Math.sin(elapsed * 0.65 + p.spec.phase) * 1.8;
      }

      const showRain = !hideRainCurtains && c.stage === 'storm' && c.rainIntensity > 0.04;
      cv.curtainGroup.visible = showRain;
      if (showRain) {
        cv.curtainMat.opacity = Math.min(0.56, 0.24 + c.rainIntensity * 0.32);
      }
    }
  }

  return { skyMesh, sunLight, hemiLight, setHideRainCurtains, update };
}

function createSkyGradientTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#1a539c');
  g.addColorStop(0.28, '#4288ce');
  g.addColorStop(0.46, '#8ac0e8');
  g.addColorStop(0.54, '#f3dbb5');
  g.addColorStop(0.64, '#d9c8ae');
  g.addColorStop(1.0, '#7c887d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftCloudPuffTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  // Pure soft white alpha feathering — zero dark rings or hard circular borders!
  const lobes = [
    { x: 128, y: 126, r: 90, a: 0.72 },
    { x: 84, y: 138, r: 68, a: 0.62 },
    { x: 172, y: 138, r: 68, a: 0.62 },
    { x: 106, y: 98, r: 62, a: 0.64 },
    { x: 152, y: 100, r: 60, a: 0.64 },
  ];
  for (const l of lobes) {
    const g = ctx.createRadialGradient(l.x, l.y, l.r * 0.05, l.x, l.y, l.r);
    g.addColorStop(0.0, `rgba(255,255,255,${l.a})`);
    g.addColorStop(0.45, `rgba(255,255,255,${(l.a * 0.65).toFixed(2)})`);
    g.addColorStop(0.75, `rgba(255,255,255,${(l.a * 0.22).toFixed(2)})`);
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRainCurtainTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const veil = ctx.createLinearGradient(0, 0, 0, 256);
  veil.addColorStop(0.0, 'rgba(175,218,242,0.34)');
  veil.addColorStop(0.55, 'rgba(200,235,252,0.20)');
  veil.addColorStop(1.0, 'rgba(218,244,255,0.06)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const x = (i * 41 + 13) % 256;
    const y = (i * 79) % 256;
    ctx.strokeStyle = `rgba(235,250,255,${(0.24 + ((i * 17) % 45) / 100).toFixed(2)})`;
    ctx.lineWidth = i % 4 === 0 ? 1.8 : 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y + 18 + (i % 24));
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}
