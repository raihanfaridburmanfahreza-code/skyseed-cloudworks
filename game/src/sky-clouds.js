// Atmospheric sky dome, warm daylight lighting, stylized multi-lobe low-poly cloud clusters, and rain curtains.

import * as THREE from '../vendor/three.min.js';

export function createSkyAndClouds(scene, seeding) {
  const skyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2100, 28, 18),
    new THREE.MeshBasicMaterial({ map: createSkyTex(), side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  scene.add(skyMesh);
  scene.fog = new THREE.FogExp2(0xc9dae8, 0.00044);

  const hemiLight = new THREE.HemisphereLight(0xa8d8ff, 0x766c54, 0.96);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.65);
  sunLight.position.set(290, 380, 210); sunLight.castShadow = true; sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = sunLight.shadow.camera.bottom = -460;
  sunLight.shadow.camera.right = sunLight.shadow.camera.top = 460;
  sunLight.shadow.camera.near = 60; sunLight.shadow.camera.far = 1150;
  sunLight.shadow.normalBias = 0.06; sunLight.shadow.bias = -0.0002;
  scene.add(sunLight);

  const lobeGeo = new THREE.IcosahedronGeometry(1, 1), rainTex = createRainTex();
  const STG = {
    cumulus: { c: 0xfbf4e8, e: 0x3b352a, ei: 0.22 },
    seeded: { c: 0xbfe7fa, e: 0x265f7a, ei: 0.32 },
    storm: { c: 0x52657c, e: 0x162230, ei: 0.28 },
  };

  const visuals = seeding.clouds.map((cloud) => {
    const group = new THREE.Group(); group.position.set(cloud.x, cloud.y, cloud.z);
    const cfg = STG[cloud.stage] || STG.cumulus;
    const mat = new THREE.MeshStandardMaterial({ color: cfg.c, emissive: cfg.e, emissiveIntensity: cfg.ei, roughness: 0.92, metalness: 0, flatShading: true });
    const lobes = cloud.lobes.map((lb) => {
      const m = new THREE.Mesh(lobeGeo, mat);
      m.position.set(lb.ox, lb.oy, lb.oz); m.scale.set(lb.sx, lb.sy, lb.sz); m.rotation.set(lb.phase * 0.2, lb.phase, 0);
      group.add(m); return { m, s: lb };
    });

    const curGrp = new THREE.Group();
    const curMat = new THREE.MeshBasicMaterial({ map: rainTex, color: 0xdaf2ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const cH = 148, cR = cloud.radius * 0.62;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(cR * 0.8, cR * 1.08, cH, 16, 1, true), curMat);
    cyl.position.y = -cH * 0.5 - 6; curGrp.add(cyl);
    for (let a = 0; a < 3; a++) {
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(cR * 1.7, cH), curMat);
      sh.position.y = -cH * 0.5 - 6; sh.rotation.y = (a * Math.PI) / 3; curGrp.add(sh);
    }
    curGrp.visible = false; group.add(curGrp); scene.add(group);
    return { cloud, group, mat, lobes, curGrp, curMat, last: cloud.stage };
  });

  let hideRain = false, hideAll = false;
  return {
    skyMesh, sunLight, hemiLight,
    setHideRainCurtains: (f) => { hideRain = f; },
    setHideAllClouds: (f) => { hideAll = f; },
    update(dt, el) {
      rainTex.offset.y = (el * 1.45) % 1;
      for (const cv of visuals) {
        cv.group.visible = !hideAll; if (hideAll) continue;
        const c = cv.cloud; cv.group.position.set(c.x, c.y, c.z);
        if (cv.last !== c.stage) {
          const cfg = STG[c.stage] || STG.cumulus;
          cv.mat.color.setHex(cfg.c); cv.mat.emissive.setHex(cfg.e); cv.mat.emissiveIntensity = cfg.ei; cv.last = c.stage;
        }
        for (const lb of cv.lobes) lb.m.position.y = lb.s.oy + Math.sin(el * 0.65 + lb.s.phase) * 1.5;
        const show = !hideRain && c.stage === 'storm' && c.rainIntensity > 0.04;
        cv.curGrp.visible = show;
        if (show) cv.curMat.opacity = Math.min(0.54, 0.24 + c.rainIntensity * 0.3);
      }
    },
  };
}

function createSkyTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const ctx = c.getContext('2d'), g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#19529a'); g.addColorStop(0.28, '#4287ce'); g.addColorStop(0.46, '#8ac0e8');
  g.addColorStop(0.54, '#f3dbb5'); g.addColorStop(0.64, '#d9c8ae'); g.addColorStop(1, '#7c887d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function createRainTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const ctx = c.getContext('2d'), v = ctx.createLinearGradient(0, 0, 0, 256);
  v.addColorStop(0, 'rgba(175,218,242,.34)'); v.addColorStop(0.55, 'rgba(200,235,252,.2)'); v.addColorStop(1, 'rgba(218,244,255,.05)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 155; i++) {
    const x = (i * 41 + 13) % 256, y = (i * 79) % 256;
    ctx.strokeStyle = `rgba(235,250,255,${(0.22 + ((i * 17) % 45) / 100).toFixed(2)})`;
    ctx.lineWidth = i % 4 === 0 ? 1.8 : 1.1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 18 + (i % 24)); ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t;
}
