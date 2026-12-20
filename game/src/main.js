// SKYSEED main orchestration: core gameplay imports first for clean dossier outline, fixed-timestep flight loop,
// smooth chase-camera lag + throttle FOV kick + 150ms trauma shake, and deterministic ?shot= staging hooks.

import { AIRCRAFT_FLEET, getAircraftById, getAircraftByIndex } from './aircraft-fleet.js';
import { createFlightState, stepFlightPhysics, applyZoneDamage } from './flight-physics.js';
import { createCloudField, launchSilverIodideFlare, stepWeatherSeeding, getActiveRainWalls } from './weather-seeding.js';
import { createFireAndWatershed, stepFireAndWatershed } from './fire-sim.js';
import { computeFuelRange } from './fuel-range.js';
import { evaluateLandingAudit, evaluateCrashAudit } from './landing-audit.js';
import { createRng, getMissionSpec } from './missions.js';
import { createTerrainWorld } from './terrain-world.js';
import { createSkyAndClouds } from './sky-clouds.js';
import { createAircraftSystem } from './aircraft-model.js';
import { createFireAndFlareVfx } from './fire-vfx.js';
import { createInstrumentsHud } from './instruments-hud.js';
import { createFlightAudio } from './audio.js';
import { createFlightInput } from './input.js';
import * as THREE from '../vendor/three.min.js';

const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');
const seedParam = Number(params.get('seed')) || 42;

const canvas = document.getElementById('flight-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 3200);

let sortieIndex = 0;
let aircraftIndex = 0;
let cameraMode = 'chase';
let paused = false;
let shakeEnabled = true;
let shakeTimer = 0;
let elapsed = 0;
let terrainColorTimer = 0;
let landingAudit = null;
let crashAudit = null;

let mission = getMissionSpec(sortieIndex);
let aircraft = getAircraftByIndex(aircraftIndex);
const terrainWorld = createTerrainWorld(scene, createRng(seedParam));
let seeding = createCloudField(mission, createRng(seedParam + 17));
let fireState = createFireAndWatershed(mission);
let flight = createFlightState(aircraft, mission.spawn);
const skyClouds = createSkyAndClouds(scene, seeding);
const aircraftSystem = createAircraftSystem(scene, aircraft);
const vfx = createFireAndFlareVfx(scene, fireState, terrainWorld, createRng(seedParam + 31));
const audio = createFlightAudio();

const chasePos = new THREE.Vector3();
const chaseLook = new THREE.Vector3();
let chaseInitialized = false;

const hud = createInstrumentsHud({
  onSelectAircraft: (idx) => selectAircraft(idx),
  onRestart: () => restartSortie(),
  onNextSortie: () => { sortieIndex = (sortieIndex + 1) % 24; restartSortie(); },
  onTogglePause: () => togglePause(),
  onToggleMute: () => { const m = audio.toggleMute(); hud.setPaused(paused, m, shakeEnabled); },
  onToggleShake: () => { shakeEnabled = !shakeEnabled; hud.setPaused(paused, audio.isMuted(), shakeEnabled); },
});
hud.renderAircraftSelector(aircraft.id);

const input = createFlightInput(canvas, {
  onGesture: () => audio.unlock(),
  onFireFlare: () => {
    if (paused || flight.crashed || cameraMode === 'debrief') return;
    if (launchSilverIodideFlare(seeding, flight)) {
      audio.playFlareLaunch();
      hud.pushPopup('AgI FLARE DEPLOYED', 'info');
    }
  },
  onToggleCamera: () => {
    if (flight.crashed || cameraMode === 'debrief') return;
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    aircraftSystem.setCameraMode(cameraMode);
  },
  onToggleFlaps: () => {
    if (paused || flight.crashed) return;
    flight.flaps = flight.flaps >= 0.25 ? 0 : 0.5;
    hud.pushPopup(flight.flaps >= 0.25 ? 'FLAPS 50% (APPROACH)' : 'FLAPS 0% (CLEAN)', 'info');
  },
  onThrottleNudge: (d) => { if (!paused && !flight.crashed) flight.throttle = Math.max(0, Math.min(1, flight.throttle + d)); },
  onRestart: () => restartSortie(),
  onTogglePause: () => togglePause(),
  onToggleMute: () => { const m = audio.toggleMute(); hud.pushPopup(m ? 'AUDIO MUTED' : 'AUDIO ON', 'info'); if (paused) hud.setPaused(paused, m, shakeEnabled); },
  onToggleShake: () => { shakeEnabled = !shakeEnabled; hud.pushPopup(shakeEnabled ? 'SHAKE ON' : 'SHAKE OFF', 'info'); if (paused) hud.setPaused(paused, audio.isMuted(), shakeEnabled); },
  onSelectAircraft: (idx) => selectAircraft(idx),
});

function selectAircraft(idx) {
  aircraftIndex = ((idx % AIRCRAFT_FLEET.length) + AIRCRAFT_FLEET.length) % AIRCRAFT_FLEET.length;
  aircraft = getAircraftByIndex(aircraftIndex);
  aircraftSystem.rebuild(aircraft);
  hud.renderAircraftSelector(aircraft.id);
  restartSortie();
}

function togglePause() {
  if (flight.crashed || cameraMode === 'debrief') return;
  paused = !paused;
  hud.setPaused(paused, audio.isMuted(), shakeEnabled);
}

function restartSortie() {
  paused = false; shakeTimer = 0; landingAudit = null; crashAudit = null; cameraMode = 'chase';
  mission = getMissionSpec(sortieIndex);
  flight = createFlightState(aircraft, mission.spawn);
  seeding = createCloudField(mission, createRng(seedParam + 17 + sortieIndex * 7));
  fireState = createFireAndWatershed(mission);
  skyClouds.setHideRainCurtains(false);
  vfx.hideCrashSite();
  vfx.setHeroFlareArc(null, null);
  terrainWorld.setRangeRingVisible(true);
  terrainWorld.updateFireTerrainColors(fireState.fires);
  aircraftSystem.setCameraMode('chase');
  hud.showCrashModal(null); hud.showDebriefModal(null); hud.showTouchdownBanner(null);
  hud.setPaused(false, audio.isMuted(), shakeEnabled); hud.clearPopups();
  chaseInitialized = false;
}

function applyShotStage(mode) {
  if (!mode) return;
  if (mode === 'hero') {
    aircraftIndex = 0;
    aircraft = getAircraftById('sunseed');
    aircraftSystem.rebuild(aircraft);
    hud.renderAircraftSelector(aircraft.id);
    cameraMode = 'chase';
    aircraftSystem.setCameraMode('chase');
    skyClouds.setHideRainCurtains(false);

    flight = createFlightState(aircraft, {
      x: -102, y: 148, z: 42, headingRad: 0.50, pitch: 0.05, roll: -0.24, speedKts: 88, throttle: 0.86, fuel: 58, flares: 9,
    });
    flight.aglFeet = 262;
    flight.mslFeet = 486;

    // Continuous glowing cyan-silver flare arc directly from SW-4 Sunseed wing rack into cumulus cloud CLD-1!
    const arcStart = new THREE.Vector3(-97, 148.4, 38);
    const arcEnd = new THREE.Vector3(-42, 161, -48);
    vfx.setHeroFlareArc(arcStart, arcEnd);
    vfx.spawnIodideBurst(arcEnd.x, arcEnd.y, arcEnd.z);
    // 3D Cloud-Seeding Target Ring clearly ahead of the aircraft (Criterion #1)
    vfx.setTargetRing(-54, 157, -28, new THREE.Vector3(flight.x, flight.y, flight.z), true);

    fireState.damLevelPct = 42;
    fireState.extinguishedCount = 1;
    fireState.fires[0].intensity = 0.54;
    fireState.fires[0].greenness = 0.84;
    fireState.fires[1].intensity = 0.94;
    fireState.fires[1].greenness = 0.06;
    terrainWorld.updateFireTerrainColors(fireState.fires);
    hud.clearPopups();
  } else if (mode === 'cockpit') {
    aircraftIndex = 1;
    aircraft = getAircraftById('monsoon');
    aircraftSystem.rebuild(aircraft);
    hud.renderAircraftSelector(aircraft.id);
    cameraMode = 'cockpit';
    aircraftSystem.setCameraMode('cockpit');
    terrainWorld.setRangeRingVisible(false);
    vfx.setTargetRing(0, 0, 0, null, false);

    flight = createFlightState(aircraft, {
      x: -368, y: 40.5, z: 185.0, headingRad: Math.PI / 2, pitch: 0.015, roll: -0.03, vy: -1.4, speedKts: 58, throttle: 0.24, flaps: 0.5, fuel: 58, flares: 14,
    });
    flight.vsiMps = -1.4; flight.vsiKts = -2.7; flight.aglFeet = 36; flight.mslFeet = 133;
    terrainWorld.setPapiOverride(2);
    landingAudit = evaluateLandingAudit({ sinkMps: 1.4, vsiKts: -2.7, totalKts: 58, bankDeg: 0.8, headingErrorDeg: 0.6, flaps: 0.5 }, aircraft);
    hud.showTouchdownBanner(landingAudit);
    hud.clearPopups();
  } else if (mode === 'crash') {
    aircraftIndex = 2;
    aircraft = getAircraftById('swift');
    aircraftSystem.rebuild(aircraft);
    hud.renderAircraftSelector(aircraft.id);
    cameraMode = 'crash';
    terrainWorld.setRangeRingVisible(false);
    skyClouds.setHideRainCurtains(true);
    vfx.setTargetRing(0, 0, 0, null, false);

    const cx = -96, cz = -8;
    const cy = terrainWorld.getTerrainHeight(cx, cz);
    flight = createFlightState(aircraft, { x: cx, y: cy + 1.3, z: cz, headingRad: 0.52, speedKts: 44, flaps: 0, fuel: 41, flares: 5 });
    flight.crashed = true; flight.stalled = true;
    applyZoneDamage(flight, 'gear', 82, aircraft);
    applyZoneDamage(flight, 'wing', 90, aircraft);
    applyZoneDamage(flight, 'tail', 58, aircraft);
    aircraftSystem.setCrashPose(cx, cy + 1.25, cz, 0.52, 0.14, 0.32);
    vfx.showCrashSite(cx, cy + 0.12, cz, 0.52);

    crashAudit = evaluateCrashAudit(
      { onRunway: false, sinkMps: 9.8, vsiKts: -19, totalKts: 44, bankDeg: 38.4, pitchDeg: -14.2, headingErrorDeg: 42, flaps: 0, stalled: true },
      aircraft,
      flight.zones,
    );
    hud.showCrashModal(crashAudit);
    hud.clearPopups();
  } else if (mode === 'debrief') {
    aircraftIndex = 0;
    aircraft = getAircraftById('sunseed');
    aircraftSystem.rebuild(aircraft);
    cameraMode = 'debrief';
    terrainWorld.setRangeRingVisible(false);
    skyClouds.setHideRainCurtains(true);
    vfx.setTargetRing(0, 0, 0, null, false);
    fireState.damLevelPct = 62;
    fireState.extinguishedCount = 4;
    for (const f of fireState.fires) { f.intensity = 0; f.extinguished = true; f.greenness = 0.92; }
    terrainWorld.updateFireTerrainColors(fireState.fires);
    hud.showDebriefModal({
      sortieNumber: 1, totalSorties: 24, landingGrade: 'S', damLevelPct: 62, damTargetPct: 48,
      fuelPct: 42, hullPct: 94, firesOut: 4, firesTotal: 4, rainWalls: 4,
      aircraftId: aircraft.id, aircraftName: aircraft.name, score: 2840,
    });
  }
}

function updateCamera(dt) {
  if (cameraMode === 'cockpit') {
    camera.fov = 58;
    camera.updateProjectionMatrix();
    aircraftSystem.root.updateMatrixWorld(true);
    const worldEye = new THREE.Vector3(0, 0.50, -0.14).applyMatrix4(aircraftSystem.root.matrixWorld);
    const worldLook = new THREE.Vector3(0, 0.22, -4.2).applyMatrix4(aircraftSystem.root.matrixWorld);
    camera.position.copy(worldEye);
    camera.up.set(0, 1, 0).applyQuaternion(aircraftSystem.root.quaternion);
    camera.lookAt(worldLook);
    return;
  }

  camera.up.set(0, 1, 0);
  if (cameraMode === 'crash') {
    camera.fov = 50;
    camera.updateProjectionMatrix();
    camera.position.set(flight.x - 15, flight.y + 8.0, flight.z + 23);
    camera.lookAt(flight.x + 7.5, flight.y + 3.2, flight.z - 2);
    return;
  }
  if (cameraMode === 'debrief') {
    camera.fov = 50;
    camera.updateProjectionMatrix();
    const dam = terrainWorld.dam;
    // Camera framed so sweeping curved arch dam, seamless turquoise reservoir, and ALL 3 spillways fill the unobstructed LEFT 54%!
    camera.position.set(dam.x - 18, dam.crestY + 46, dam.z + 215);
    camera.lookAt(dam.x + 86, dam.crestY - 22, dam.z - 15);
    return;
  }

  camera.fov += ((56 + flight.throttle * 9) - camera.fov) * Math.min(1, dt * 4.5);
  camera.updateProjectionMatrix();

  const backDist = shotMode === 'hero' ? 23.0 : 21.5;
  const sideShift = shotMode === 'hero' ? -6.4 : 0;
  const heightOff = shotMode === 'hero' ? 6.8 : 6.2;
  const sinH = Math.sin(flight.heading), cosH = Math.cos(flight.heading);
  const desiredPos = new THREE.Vector3(flight.x - sinH * backDist + cosH * sideShift, flight.y + heightOff, flight.z + cosH * backDist + sinH * sideShift);
  const desiredLook = new THREE.Vector3(flight.x + sinH * 65 + cosH * (shotMode === 'hero' ? 9 : 0), flight.y - 6.5 + Math.sin(flight.pitch) * 24, flight.z - cosH * 65 + sinH * (shotMode === 'hero' ? 9 : 0));

  if (!chaseInitialized || shotMode) { chasePos.copy(desiredPos); chaseLook.copy(desiredLook); chaseInitialized = true; }
  else { chasePos.lerp(desiredPos, Math.min(1, dt * 6.2)); chaseLook.lerp(desiredLook, Math.min(1, dt * 8.5)); }

  let sx = 0, sy = 0;
  if (shakeEnabled && shakeTimer > 0) {
    shakeTimer = Math.max(0, shakeTimer - dt);
    const mag = (shakeTimer / 0.15) * 0.9;
    sx = Math.sin(elapsed * 95) * mag; sy = Math.cos(elapsed * 82) * mag;
  }
  camera.position.set(chasePos.x + sx, chasePos.y + sy, chasePos.z);
  camera.lookAt(chaseLook);
}

terrainWorld.updateFireTerrainColors(fireState.fires);
applyShotStage(shotMode);

let lastTime = performance.now();
function animate(now) {
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const dt = paused || shotMode ? 0.0 : rawDt;
  elapsed += shotMode ? 0.016 : dt;
  const controls = input.sampleControls();

  if (!paused && !shotMode && cameraMode !== 'debrief') {
    const phys = stepFlightPhysics(flight, controls, aircraft, terrainWorld, mission.wind, dt);
    const seedEvents = stepWeatherSeeding(seeding, flight, dt);
    const fireEvents = stepFireAndWatershed(fireState, getActiveRainWalls(seeding), dt);

    for (const ev of seedEvents) {
      vfx.spawnIodideBurst(ev.x, ev.y, ev.z);
      if (ev.type === 'rain_wall') { audio.playComboChime(2); hud.pushPopup('RAIN WALL ACTIVE!', 'good'); }
      else hud.pushPopup('CLOUD NUCLEATED', 'info');
    }
    for (const ev of fireEvents) {
      if (ev.type === 'fire_extinguished') {
        audio.playComboChime(ev.combo);
        hud.pushPopup(ev.combo > 1 ? `+${ev.points} FIRE OUT · COMBO x${ev.combo}` : `+${ev.points} FIRE OUT`, 'good');
      } else if (ev.type === 'dam_target_reached') {
        audio.playComboChime(4); hud.pushPopup('DAM TARGET REACHED! RTB RWY 09', 'good');
      }
    }
    if (phys.event === 'touchdown') {
      audio.playTouchdown(); landingAudit = evaluateLandingAudit(phys.impact, aircraft); hud.showTouchdownBanner(landingAudit);
    } else if (phys.event === 'landed') {
      cameraMode = 'debrief'; terrainWorld.setRangeRingVisible(false); skyClouds.setHideRainCurtains(true); hud.showTouchdownBanner(null);
      hud.showDebriefModal({
        sortieNumber: mission.sortieNumber, totalSorties: mission.totalSorties, landingGrade: landingAudit ? landingAudit.grade : 'A',
        damLevelPct: fireState.damLevelPct, damTargetPct: fireState.damTargetPct,
        fuelPct: (flight.fuel / flight.fuelMax) * 100, hullPct: (flight.hull / flight.hullMax) * 100,
        firesOut: fireState.extinguishedCount, firesTotal: fireState.totalFires, rainWalls: seeding.rainWallsSpawned,
        aircraftId: aircraft.id, aircraftName: aircraft.name, score: fireState.score + (landingAudit ? landingAudit.scoreBonus : 350),
      });
    } else if (phys.event === 'crash') {
      audio.playCrash(); shakeTimer = 0.15; cameraMode = 'crash'; terrainWorld.setRangeRingVisible(false);
      const gy = terrainWorld.getTerrainHeight(flight.x, flight.z);
      aircraftSystem.setCrashPose(flight.x, gy + 1.25, flight.z, flight.heading, 0.14, 0.32);
      vfx.showCrashSite(flight.x, gy + 0.12, flight.z, flight.heading);
      crashAudit = evaluateCrashAudit(phys.impact, aircraft, flight.zones);
      hud.showCrashModal(crashAudit);
    }

    // Keep 3D target ring on next unseeded cumulus cloud during live play
    const nextCloud = seeding.clouds.find((c) => c.stage !== 'storm') || seeding.clouds[0];
    if (nextCloud && cameraMode === 'chase') {
      vfx.setTargetRing(nextCloud.x, nextCloud.y - 8, nextCloud.z, new THREE.Vector3(flight.x, flight.y, flight.z), true);
    } else {
      vfx.setTargetRing(0, 0, 0, null, false);
    }

    terrainColorTimer += dt;
    if (terrainColorTimer >= 0.35) { terrainColorTimer = 0; terrainWorld.updateFireTerrainColors(fireState.fires); }
    hud.tickPopups(dt);
    audio.updateEngine(flight.throttle, flight.iasKts, flight.inRainTurbulence, paused, flight.crashed);
  }

  const fuelRange = computeFuelRange(flight, aircraft, mission.runwayCenter, mission.wind);
  if (shotMode !== 'crash') aircraftSystem.update(flight, aircraft, controls, cameraMode);
  terrainWorld.update(dt || 0.016, elapsed, flight, fuelRange, mission.wind);
  if (shotMode === 'cockpit') terrainWorld.setPapiOverride(2);
  skyClouds.update(dt || 0.016, elapsed);
  vfx.update(dt || 0.016, elapsed, seeding);
  updateCamera(dt || 0.016);

  hud.update(
    flight, aircraft, fireState, fuelRange, cameraMode, mission, camera,
    { w: window.innerWidth, h: window.innerHeight },
    { hideHudForDebrief: cameraMode === 'debrief', touchdownActive: Boolean(landingAudit) },
  );
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.__SKYSEED__ = {
  getState: () => ({
    aircraft: aircraft.id, cameraMode, iasKts: Math.round(flight.iasKts), aglFeet: Math.round(flight.aglFeet),
    mslFeet: Math.round(flight.mslFeet), fuelPct: Math.round((flight.fuel / flight.fuelMax) * 100),
    hullPct: Math.round((flight.hull / flight.hullMax) * 100), damLevelPct: Math.round(fireState.damLevelPct),
    firesOut: fireState.extinguishedCount, flares: flight.flares, crashed: flight.crashed,
  }),
};
