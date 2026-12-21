// Quantified 216-flight campaign matrix (24 sorties x 3 aircraft x 3 real wind modes),
// 12 stat-modifying upgrades, and pre-commitment SEED FORECAST dilemma engine.

import { AIRCRAFT_FLEET } from './aircraft-fleet.js';
import { BIOMES, UPGRADES } from './missions.js';

export const WIND_MODES = [
  { id: 'calm', name: 'CALM', short: 'CALM 0.5x', windMul: 0.5, angleRad: 0.0, fireSpreadMul: 0.72, turbBonus: 0.0, wetBase: 0.24 },
  { id: 'crosswind', name: 'CROSSWIND', short: 'CROSSWIND 1.0x', windMul: 1.0, angleRad: 0.62, fireSpreadMul: 1.0, turbBonus: 0.18, wetBase: 0.56 },
  { id: 'squall', name: 'DRY SQUALL', short: 'DRY SQUALL 1.6x', windMul: 1.6, angleRad: -0.45, fireSpreadMul: 1.48, turbBonus: 0.65, wetBase: 0.34 },
];

export const FLIGHT_MATRIX = {
  sorties: 24, biomes: BIOMES.length, winds: WIND_MODES.length,
  aircraft: AIRCRAFT_FLEET.length, upgrades: UPGRADES.length, damageZones: 3,
  totalFlights: 24 * AIRCRAFT_FLEET.length * WIND_MODES.length,
};

export const getWindMode = (i = 1) => WIND_MODES[((i % WIND_MODES.length) + WIND_MODES.length) % WIND_MODES.length];

export function applyUpgradeToAircraft(base, u) {
  const c = { ...base, livery: { ...base.livery }, upgradeId: u, nucMul: 1, turbMul: 1, damMul: 1, glideTol: 1 };
  if (u === 'ag-rack') c.flaresMax += 4;
  else if (u === 'aux-tank') c.fuelMax = Math.round(c.fuelMax * 1.18);
  else if (u === 'titanium-gear') c.armorFactor = Number((c.armorFactor * 1.25).toFixed(2));
  else if (u === 'fowler-flaps') c.stallFlapsKts = Math.max(28, c.stallFlapsKts - 4);
  else if (u === 'vortex-tips') c.rollRate = Number((c.rollRate * 1.12).toFixed(2));
  else if (u === 'storm-radar') c.nucMul = 1.45;
  else if (u === 'carb-eco') { c.fuelBurnBase *= 0.86; c.fuelBurnFull *= 0.86; }
  else if (u === 'hail-shield') c.turbMul = 0.65;
  else if (u === 'high-prop') c.maxThrust = Number((c.maxThrust * 1.1).toFixed(2));
  else if (u === 'salvo-pod') c.flaresMax += 2;
  else if (u === 'papi-link') c.glideTol = 1.2;
  else if (u === 'dam-telemetry') c.damMul = 1.15;
  return c;
}

export function computeSeedingForecast(seeding, fireState, flight, mission) {
  const tf = fireState.fires.find((f) => !f.extinguished) || fireState.fires[0];
  const tc = seeding.clouds.find((c) => c.stage !== 'storm') || seeding.clouds[0];
  const rwy = mission.runwayCenter || { x: -165, z: 185 }, dam = mission.damPosition || { x: 225, z: -260, basinRadius: 220 };
  const tx = tf ? tf.x : 38, tz = tf ? tf.z : -124, cx = tc ? tc.x : tx, cz = tc ? tc.z : tz;
  const damGainPct = Math.round(Math.hypot(tx - dam.x, tz - dam.z) < dam.basinRadius + 90 ? 18 : 12);
  const fireFronts = tf ? Math.max(2, Math.round(tf.intensity * 8)) : 6;
  const wetGainPct = Math.round(Math.hypot(cx - rwy.x, cz - rwy.z) < 280 ? 26 : 16);
  const brakeAddPct = Math.round(wetGainPct * 0.45);
  const projectedWetPct = Math.min(100, Math.round((seeding.runwayWetness || 0) * 100) + wetGainPct);
  return { sector: tf ? tf.label : 'VALLEY-D4', damGainPct, fireFronts, wetGainPct, brakeAddPct, projectedWetPct, dilemma: projectedWetPct >= 75 ? 'SLICK FINAL RISK' : 'DRY GRIP MARGIN' };
}
