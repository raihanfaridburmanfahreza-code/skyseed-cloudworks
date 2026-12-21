// SKYSEED: Poster, SEED FORECAST dilemma, 3 real Wind modes, Wet Runway Grip, Damage-Alters-Flight, & 216-flight Atlas.

import { AIRCRAFT_FLEET, getAircraftById, getAircraftByIndex } from './aircraft-fleet.js';
import { createFlightState, stepFlightPhysics, applyZoneDamage, computeAeroDamageEffects } from './flight-physics.js';
import { createCloudField, launchSilverIodideFlare, stepWeatherSeeding, getActiveRainWalls } from './weather-seeding.js';
import { createFireAndWatershed, stepFireAndWatershed } from './fire-sim.js';
import { computeFuelRange } from './fuel-range.js';
import { evaluateLandingAudit, evaluateCrashAudit } from './landing-audit.js';
import { getWindMode, applyUpgradeToAircraft, computeSeedingForecast } from './sortie-atlas.js';
import { createRng, getMissionSpec } from './missions.js';
import { createTerrainMesh } from './terrain-mesh.js';
import { createDamWatershed } from './dam-watershed.js';
import { createRunwayAirfield } from './runway-airfield.js';
import { createSkyAndClouds } from './sky-clouds.js';
import { createAircraftSystem } from './aircraft-model.js';
import { createFireAndFlareVfx } from './fire-vfx.js';
import { createInstrumentsHud } from './instruments-hud.js';
import { createFlightAudio } from './audio.js';
import { createFlightInput } from './input.js';
import * as THREE from '../vendor/three.min.js';

const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot'), seedParam = Number(params.get('seed')) || 42;
const canvas = document.getElementById('flight-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 3200);
let sortieIndex = 0, aircraftIndex = 0, windIndex = 1, upgradeId = 'ag-rack';
let cameraMode = shotMode ? 'chase' : 'poster';
let paused = false, atlasOpen = false, shakeEnabled = true, shakeTimer = 0, elapsed = 0, terrainColorTimer = 0;
let landingAudit = null, crashAudit = null;

let windMode = getWindMode(windIndex);
let mission = getMissionSpec(sortieIndex, windMode);
let aircraft = applyUpgradeToAircraft(getAircraftByIndex(aircraftIndex), upgradeId);

const terrainMesh = createTerrainMesh(scene, createRng(seedParam));
const damWatershed = createDamWatershed(scene, terrainMesh.dam, terrainMesh.getTerrainHeight, createRng(seedParam + 9));
const runwayAirfield = createRunwayAirfield(scene, terrainMesh.runway);
let seeding = createCloudField(mission, createRng(seedParam + 17));
let fireState = createFireAndWatershed(mission);
let flight = createFlightState(aircraft, mission.spawn);
const skyClouds = createSkyAndClouds(scene, seeding);
const aircraftSystem = createAircraftSystem(scene, aircraft);
const vfx = createFireAndFlareVfx(scene, fireState, terrainMesh, createRng(seedParam + 31));
const audio = createFlightAudio();
const chasePos = new THREE.Vector3(), chaseLook = new THREE.Vector3(); let chaseInit = false;

const syncCraft = () => { aircraft = applyUpgradeToAircraft(getAircraftByIndex(aircraftIndex), upgradeId); aircraftSystem.rebuild(aircraft); hud.renderAircraftSelector(aircraft.id); };
const toggleAtlas = () => { atlasOpen = !atlasOpen; hud.showAtlasModal(atlasOpen, { sortieIndex, aircraftIndex, windIndex, upgradeId }); };

const hud = createInstrumentsHud({
  onStartSortie: () => { atlasOpen = false; hud.showAtlasModal(false); restartSortie(); }, onToggleAtlas: toggleAtlas,
  onPickAtlas: (p) => {
    if (p.sortieIndex !== undefined) sortieIndex = p.sortieIndex; if (p.aircraftIndex !== undefined) aircraftIndex = p.aircraftIndex;
    if (p.windIndex !== undefined) windIndex = p.windIndex; if (p.upgradeId !== undefined) upgradeId = p.upgradeId;
    windMode = getWindMode(windIndex); syncCraft();
    if (cameraMode === 'poster') hud.showPoster(true, aircraft, windMode, sortieIndex + 1);
    hud.showAtlasModal(true, { sortieIndex, aircraftIndex, windIndex, upgradeId });
  },
  onCycleAircraft: () => { aircraftIndex = (aircraftIndex + 1) % AIRCRAFT_FLEET.length; syncCraft(); hud.showPoster(true, aircraft, windMode, sortieIndex + 1); },
  onCycleWind: () => { windIndex = (windIndex + 1) % 3; windMode = getWindMode(windIndex); hud.showPoster(true, aircraft, windMode, sortieIndex + 1); },
  onSelectAircraft: selectAircraft, onRestart: restartSortie, onNextSortie: () => { sortieIndex = (sortieIndex + 1) % 24; restartSortie(); },
  onTogglePause: togglePause, onToggleMute: () => hud.setPaused(paused, audio.toggleMute(), shakeEnabled),
  onToggleShake: () => { shakeEnabled = !shakeEnabled; hud.setPaused(paused, audio.isMuted(), shakeEnabled); },
});
hud.renderAircraftSelector(aircraft.id);

const input = createFlightInput(canvas, {
  onGesture: () => audio.unlock(), onToggleAtlas: toggleAtlas, onRestart: restartSortie, onTogglePause: togglePause, onSelectAircraft: selectAircraft,
  onStartSortie: () => { if (cameraMode === 'poster' || atlasOpen) { atlasOpen = false; hud.showAtlasModal(false); restartSortie(); } },
  onFireFlare: () => { if (!paused && !atlasOpen && cameraMode !== 'poster' && !flight.crashed && cameraMode !== 'debrief' && launchSilverIodideFlare(seeding, flight)) { audio.playFlareLaunch(); hud.pushPopup('FLARE FIRED', 'info'); } },
  onToggleCamera: () => { if (cameraMode !== 'poster' && !flight.crashed && cameraMode !== 'debrief') { cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase'; aircraftSystem.setCameraMode(cameraMode); } },
  onToggleFlaps: () => { if (!paused && cameraMode !== 'poster' && !flight.crashed) { flight.flaps = flight.flaps >= 0.25 ? 0 : 0.5; hud.pushPopup(flight.flaps >= 0.25 ? 'FLAPS 50%' : 'FLAPS 0%', 'info'); } },
  onThrottleNudge: (d) => { if (!paused && cameraMode !== 'poster' && !flight.crashed) flight.throttle = Math.max(0, Math.min(1, flight.throttle + d)); },
  onToggleMute: () => { const m = audio.toggleMute(); hud.pushPopup(m ? 'AUDIO MUTED' : 'AUDIO ON', 'info'); if (paused) hud.setPaused(paused, m, shakeEnabled); },
  onToggleShake: () => { shakeEnabled = !shakeEnabled; hud.pushPopup(shakeEnabled ? 'SHAKE ON' : 'SHAKE OFF', 'info'); if (paused) hud.setPaused(paused, audio.isMuted(), shakeEnabled); },
});

function selectAircraft(idx) {
  aircraftIndex = ((idx % AIRCRAFT_FLEET.length) + AIRCRAFT_FLEET.length) % AIRCRAFT_FLEET.length; syncCraft();
  if (cameraMode === 'poster') hud.showPoster(true, aircraft, windMode, sortieIndex + 1); else restartSortie();
}

function togglePause() { if (cameraMode !== 'poster' && !flight.crashed && cameraMode !== 'debrief') { paused = !paused; hud.setPaused(paused, audio.isMuted(), shakeEnabled); } }

function setupPosterScene() {
  cameraMode = 'poster'; scene.fog.density = 0.00014;
  aircraft = applyUpgradeToAircraft(getAircraftById('sunseed'), upgradeId);
  aircraftSystem.rebuild(aircraft); aircraftSystem.setCameraMode('chase');
  skyClouds.setHideRainCurtains(false); skyClouds.setHideAllClouds(false);
  terrainMesh.setRangeRingVisible(false); vfx.hideCrashSite(); vfx.setHeroFlareArc(null, null);
  seeding.runwayWetness = 0.85;
  if (seeding.clouds[1]) Object.assign(seeding.clouds[1], { x: -38, y: 180, z: -140, stage: 'storm', rainIntensity: 1 });
  if (seeding.clouds[4]) Object.assign(seeding.clouds[4], { x: -380, y: 190, z: 360 });
  if (seeding.clouds[0]) Object.assign(seeding.clouds[0], { x: -215, y: 185, z: -250 });
  if (fireState.fires[0]) fireState.fires[0].intensity = 0.25;
  if (fireState.fires[2]) fireState.fires[2].intensity = 0;
  flight = createFlightState(aircraft, { x: -185.2, y: 129.8, z: 288.5, headingRad: 0.52, pitch: -0.03, roll: -0.24, speedKts: 86, throttle: 0.82, fuel: 74, runwayWetness: 0.85 });
  flight.aglFeet = 262;
  vfx.setTargetRing(18, 152, -96, new THREE.Vector3(-205, 128, 305), true);
  hud.showPoster(true, aircraft, windMode, sortieIndex + 1);
  hud.showCrashModal(null); hud.showDebriefModal(null); hud.showTouchdownBanner(null, flight);
}

function restartSortie() {
  paused = atlasOpen = false; shakeTimer = 0; landingAudit = crashAudit = null; cameraMode = 'chase'; scene.fog.density = 0.00044;
  windMode = getWindMode(windIndex); mission = getMissionSpec(sortieIndex, windMode); syncCraft();
  flight = createFlightState(aircraft, mission.spawn);
  seeding = createCloudField(mission, createRng(seedParam + 17 + sortieIndex * 7));
  fireState = createFireAndWatershed(mission);
  skyClouds.setHideRainCurtains(false); skyClouds.setHideAllClouds(false);
  vfx.hideCrashSite(); vfx.setHeroFlareArc(null, null);
  terrainMesh.setRangeRingVisible(true); terrainMesh.updateFireTerrainColors(fireState.fires);
  aircraftSystem.setCameraMode('chase'); hud.showPoster(false); hud.showAtlasModal(false);
  hud.showCrashModal(null); hud.showDebriefModal(null); hud.showTouchdownBanner(null, flight);
  hud.setPaused(false, audio.isMuted(), shakeEnabled); hud.clearPopups(); chaseInit = false;
}

function applyShotStage(mode) {
  if (!mode || mode === 'poster') { setupPosterScene(); return; }
  hud.showPoster(false); scene.fog.density = 0.00038;
  if (mode === 'hero') {
    aircraftIndex = 0; aircraft = getAircraftById('sunseed'); aircraftSystem.rebuild(aircraft); hud.renderAircraftSelector(aircraft.id);
    cameraMode = 'chase'; aircraftSystem.setCameraMode('chase'); skyClouds.setHideRainCurtains(false); skyClouds.setHideAllClouds(false);
    seeding.runwayWetness = 0.62;
    flight = createFlightState(aircraft, { x: -102, y: 148, z: 42, headingRad: 0.5, pitch: 0.05, roll: -0.22, speedKts: 88, throttle: 0.86, fuel: 58, flares: 9, runwayWetness: 0.62 });
    flight.aglFeet = 262; flight.mslFeet = 486;
    const arcS = new THREE.Vector3(-99, 148.5, 36), arcE = new THREE.Vector3(-58, 161, -40);
    vfx.setHeroFlareArc(arcS, arcE); vfx.spawnIodideBurst(arcE.x, arcE.y, arcE.z);
    vfx.setTargetRing(16, 152, -98, new THREE.Vector3(flight.x, flight.y, flight.z), true);
    fireState.damLevelPct = 42; fireState.extinguishedCount = 1;
    fireState.fires[0].intensity = 0.72; fireState.fires[0].greenness = 0.84;
    terrainMesh.updateFireTerrainColors(fireState.fires); hud.clearPopups();
  } else if (mode === 'cockpit') {
    aircraftIndex = 1; aircraft = getAircraftById('monsoon'); aircraftSystem.rebuild(aircraft); hud.renderAircraftSelector(aircraft.id);
    cameraMode = 'cockpit'; aircraftSystem.setCameraMode('cockpit'); terrainMesh.setRangeRingVisible(false); vfx.setTargetRing(0, 0, 0, null, false);
    seeding.runwayWetness = 0.88;
    flight = createFlightState(aircraft, { x: -268, y: terrainMesh.runway.elevation + 1.95, z: 185, headingRad: Math.PI / 2, pitch: 0.015, roll: 0.042, vy: 0, speedKts: 52, throttle: 0.14, flaps: 0.5, fuel: 58, flares: 14, onGround: true, runwayWetness: 0.88 });
    flight.zones.wing = { health: 68, status: 'WARN' }; flight.aeroEffects = computeAeroDamageEffects(flight.zones, 1);
    flight.onGround = true; flight.aglMeters = flight.aglFeet = flight.vsiMps = flight.vsiKts = 0; flight.mslFeet = Math.round(flight.y * 3.28084);
    runwayAirfield.setPapiOverride(2);
    landingAudit = evaluateLandingAudit({ sinkMps: 1.2, vsiKts: -2.3, totalKts: 52, bankDeg: 2.4, headingErrorDeg: 0.5, flaps: 0.5, runwayWetness: 0.88 }, aircraft);
    hud.showTouchdownBanner(landingAudit, flight); hud.clearPopups();
  } else if (mode === 'crash') {
    aircraftIndex = 2; aircraft = getAircraftById('swift'); aircraftSystem.rebuild(aircraft); hud.renderAircraftSelector(aircraft.id);
    cameraMode = 'crash'; terrainMesh.setRangeRingVisible(false); skyClouds.setHideRainCurtains(true); vfx.setTargetRing(0, 0, 0, null, false);
    const cx = -96, cz = -8, cy = terrainMesh.getTerrainHeight(cx, cz);
    flight = createFlightState(aircraft, { x: cx, y: cy + 1.3, z: cz, headingRad: 0.52, speedKts: 44, flaps: 0, fuel: 41, flares: 5 });
    flight.crashed = flight.stalled = true; flight.aglFeet = 0;
    applyZoneDamage(flight, 'gear', 82, aircraft); applyZoneDamage(flight, 'wing', 90, aircraft); applyZoneDamage(flight, 'tail', 58, aircraft);
    aircraftSystem.setCrashPose(cx, cy + 1.22, cz, 0.52, 0.14, 0.34); vfx.showCrashSite(cx, cy + 0.12, cz, 0.52);
    crashAudit = evaluateCrashAudit({ onRunway: false, sinkMps: 9.8, vsiKts: -19, totalKts: 44, bankDeg: 38.4, pitchDeg: -14.2, headingErrorDeg: 42, flaps: 0, stalled: true }, aircraft, flight.zones);
    hud.showCrashModal(crashAudit); hud.clearPopups();
  } else if (mode === 'debrief') {
    aircraftIndex = 1; aircraft = getAircraftById('monsoon'); aircraftSystem.rebuild(aircraft); cameraMode = 'debrief';
    terrainMesh.setRangeRingVisible(false); skyClouds.setHideAllClouds(true); vfx.setTargetRing(0, 0, 0, null, false);
    seeding.runwayWetness = 0.88; fireState.damLevelPct = 62; fireState.extinguishedCount = 4;
    for (const f of fireState.fires) { f.intensity = 0; f.extinguished = true; f.greenness = 0.92; }
    terrainMesh.updateFireTerrainColors(fireState.fires);
    hud.showDebriefModal({ sortieNumber: 1, totalSorties: 24, damName: mission.damName, windName: windMode.name, upgradeId, landingGrade: 'S', damLevelPct: 62, damTargetPct: 48, fuelPct: 43, hullPct: 90, runwayWetness: 0.88, aeroTrim: 'WING ROLL DRIFT', firesOut: 4, firesTotal: 4, rainWalls: 4, aircraftId: aircraft.id, aircraftName: aircraft.name, score: 2990 });
  }
}

function updateCamera(dt) {
  if (cameraMode === 'poster') {
    camera.fov = 52; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0);
    camera.position.set(-205, 128 + Math.sin(elapsed * 0.7) * 0.5, 305); camera.lookAt(25, 58, -135); return;
  }
  if (cameraMode === 'cockpit') {
    camera.fov = 58; camera.updateProjectionMatrix(); aircraftSystem.root.updateMatrixWorld(true);
    camera.position.copy(new THREE.Vector3(0, 0.43, -0.1).applyMatrix4(aircraftSystem.root.matrixWorld));
    camera.up.set(0, 1, 0).applyQuaternion(aircraftSystem.root.quaternion);
    camera.lookAt(new THREE.Vector3(0, 0.21, -4.2).applyMatrix4(aircraftSystem.root.matrixWorld)); return;
  }
  camera.up.set(0, 1, 0);
  if (cameraMode === 'crash') { camera.fov = 50; camera.updateProjectionMatrix(); camera.position.set(flight.x - 15, flight.y + 8, flight.z + 23); camera.lookAt(flight.x + 7.5, flight.y + 3.2, flight.z - 2); return; }
  if (cameraMode === 'debrief') { camera.fov = 50; camera.updateProjectionMatrix(); const d = terrainMesh.dam; camera.position.set(d.x - 24, d.crestY + 42, d.z + 212); camera.lookAt(d.x + 88, d.crestY - 22, d.z - 14); return; }

  camera.fov += ((56 + flight.throttle * 9) - camera.fov) * Math.min(1, dt * 4.5); camera.updateProjectionMatrix();
  const bd = shotMode === 'hero' ? 23 : 21.5, ss = shotMode === 'hero' ? -6.4 : 0, ho = shotMode === 'hero' ? 6.8 : 6.2;
  const sH = Math.sin(flight.heading), cH = Math.cos(flight.heading);
  const dp = new THREE.Vector3(flight.x - sH * bd + cH * ss, flight.y + ho, flight.z + cH * bd + sH * ss);
  const dl = new THREE.Vector3(flight.x + sH * 65 + cH * (shotMode === 'hero' ? 9 : 0), flight.y - 6.5 + Math.sin(flight.pitch) * 24, flight.z - cH * 65 + sH * (shotMode === 'hero' ? 9 : 0));
  if (!chaseInit || shotMode) { chasePos.copy(dp); chaseLook.copy(dl); chaseInit = true; }
  else { chasePos.lerp(dp, Math.min(1, dt * 6.2)); chaseLook.lerp(dl, Math.min(1, dt * 8.5)); }
  let sx = 0, sy = 0;
  if (shakeEnabled && shakeTimer > 0) { shakeTimer = Math.max(0, shakeTimer - dt); const m = (shakeTimer / 0.15) * 0.9; sx = Math.sin(elapsed * 95) * m; sy = Math.cos(elapsed * 82) * m; }
  camera.position.set(chasePos.x + sx, chasePos.y + sy, chasePos.z); camera.lookAt(chaseLook);
}

terrainMesh.updateFireTerrainColors(fireState.fires);
applyShotStage(shotMode);

let lastTime = performance.now();
function animate(now) {
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000)); lastTime = now;
  const dt = paused || atlasOpen || shotMode || cameraMode === 'poster' ? 0 : rawDt;
  elapsed += shotMode ? 0.016 : rawDt;
  const controls = input.sampleControls();

  if (cameraMode === 'poster') flight.propAngle = (flight.propAngle + rawDt * 45) % (Math.PI * 2);
  else if (!paused && !atlasOpen && !shotMode && cameraMode !== 'debrief') {
    const phys = stepFlightPhysics(flight, controls, aircraft, terrainMesh, mission.wind, seeding.runwayWetness, elapsed, dt);
    for (const ev of stepWeatherSeeding(seeding, flight, mission.runwayCenter, dt, aircraft.nucMul)) {
      vfx.spawnIodideBurst(ev.x, ev.y, ev.z);
      if (ev.type === 'rain_wall') { audio.playComboChime(2); hud.pushPopup('RAIN WALL ACTIVE!', 'good'); } else hud.pushPopup('CLOUD NUCLEATED', 'info');
    }
    for (const ev of stepFireAndWatershed(fireState, getActiveRainWalls(seeding), dt, mission.fireSpreadMul, aircraft.damMul)) {
      if (ev.type === 'fire_extinguished') { audio.playComboChime(ev.combo); hud.pushPopup(ev.combo > 1 ? `+${ev.points} FIRE OUT · COMBO x${ev.combo}` : `+${ev.points} FIRE OUT`, 'good'); }
      else if (ev.type === 'dam_target_reached') { audio.playComboChime(4); hud.pushPopup('DAM TARGET REACHED! RTB RWY 09', 'good'); }
    }
    if (phys.event === 'gear_bounce') { audio.playTouchdown(); shakeTimer = 0.12; hud.pushPopup('DAMAGED GEAR BOUNCE!', 'info'); }
    else if (phys.event === 'touchdown') { audio.playTouchdown(); landingAudit = evaluateLandingAudit(phys.impact, aircraft); hud.showTouchdownBanner(landingAudit, flight); }
    else if (phys.event === 'landed') {
      cameraMode = 'debrief'; terrainMesh.setRangeRingVisible(false); skyClouds.setHideAllClouds(true); hud.showTouchdownBanner(null, flight);
      hud.showDebriefModal({ sortieNumber: mission.sortieNumber, totalSorties: mission.totalSorties, damName: mission.damName, windName: windMode.name, upgradeId, landingGrade: landingAudit ? landingAudit.grade : 'A', damLevelPct: fireState.damLevelPct, damTargetPct: fireState.damTargetPct, fuelPct: (flight.fuel / flight.fuelMax) * 100, hullPct: (flight.hull / flight.hullMax) * 100, runwayWetness: seeding.runwayWetness, aeroTrim: flight.aeroEffects.label, firesOut: fireState.extinguishedCount, firesTotal: fireState.totalFires, rainWalls: seeding.rainWallsSpawned, aircraftId: aircraft.id, aircraftName: aircraft.name, score: fireState.score + (landingAudit ? landingAudit.scoreBonus : 350) });
    } else if (phys.event === 'crash') {
      audio.playCrash(); shakeTimer = 0.15; cameraMode = 'crash'; terrainMesh.setRangeRingVisible(false);
      const gy = terrainMesh.getTerrainHeight(flight.x, flight.z);
      aircraftSystem.setCrashPose(flight.x, gy + 1.22, flight.z, flight.heading, 0.14, 0.34); vfx.showCrashSite(flight.x, gy + 0.12, flight.z, flight.heading);
      crashAudit = evaluateCrashAudit(phys.impact, aircraft, flight.zones); hud.showCrashModal(crashAudit);
    }
    const nc = seeding.clouds.find((c) => c.stage !== 'storm') || seeding.clouds[0];
    if (nc && cameraMode === 'chase') vfx.setTargetRing(nc.x, nc.y - 8, nc.z, new THREE.Vector3(flight.x, flight.y, flight.z), true); else vfx.setTargetRing(0, 0, 0, null, false);
    terrainColorTimer += dt; if (terrainColorTimer >= 0.35) { terrainColorTimer = 0; terrainMesh.updateFireTerrainColors(fireState.fires); }
    hud.tickPopups(dt); audio.updateEngine(flight.throttle, flight.iasKts, flight.inRainTurbulence, paused, flight.crashed);
  }

  const fr = computeFuelRange(flight, aircraft, mission.runwayCenter, mission.wind);
  const fc = computeSeedingForecast(seeding, fireState, flight, mission);
  if (shotMode !== 'crash') aircraftSystem.update(flight, aircraft, controls, cameraMode);
  terrainMesh.updateRangeRing(fr, elapsed); damWatershed.update(elapsed);
  runwayAirfield.update(elapsed, flight, seeding.runwayWetness, mission.wind);
  if (shotMode === 'cockpit') runwayAirfield.setPapiOverride(2);
  skyClouds.update(dt || 0.016, elapsed); vfx.update(dt || 0.016, elapsed, seeding); updateCamera(dt || 0.016);
  hud.update(flight, aircraft, fireState, fr, fc, cameraMode, mission, camera, { w: window.innerWidth, h: window.innerHeight }, { hideHudForDebrief: cameraMode === 'debrief', rangeLabelWorldPos: terrainMesh.getRangeLabelWorldPos() });
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);
window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
window.__SKYSEED__ = {
  getState: () => ({ aircraft: aircraft.id, wind: windMode.name, upgradeId, cameraMode, atlasOpen, iasKts: Math.round(flight.iasKts), aglFeet: Math.round(flight.aglFeet), mslFeet: Math.round(flight.mslFeet), onGround: flight.onGround, runwayWetness: Number(seeding.runwayWetness.toFixed(2)), gLoad: Number(flight.gLoad.toFixed(2)), aeroTrim: flight.aeroEffects.label, fuelPct: Math.round((flight.fuel / flight.fuelMax) * 100), hullPct: Math.round((flight.hull / flight.hullMax) * 100), damLevelPct: Math.round(fireState.damLevelPct), firesOut: fireState.extinguishedCount, flares: flight.flares, crashed: flight.crashed }),
};
