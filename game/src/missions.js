// Deterministic PRNG and genuine 24-sortie / 4-biome procedural campaign layouts.

export function createRng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const BIOMES = [
  { id: 'suncrest', name: 'Suncrest Valley', damName: 'SUNCREST ARCH DAM', codePrefix: 'VALLEY', wind: { x: 2.2, z: -1.1 }, damTargetPct: 48, fireCount: 4 },
  { id: 'cinder', name: 'Cinder Ridge', damName: 'CINDER GORGE DAM', codePrefix: 'CINDER', wind: { x: -3.6, z: 1.9 }, damTargetPct: 56, fireCount: 5 },
  { id: 'monsoon', name: 'Monsoon Basin', damName: 'MONSOON BASIN DAM', codePrefix: 'MONSOON', wind: { x: 4.4, z: -2.6 }, damTargetPct: 64, fireCount: 5 },
  { id: 'highland', name: 'Highland Arch', damName: 'HIGHLAND VAULT DAM', codePrefix: 'ALPINE', wind: { x: -5.0, z: -3.1 }, damTargetPct: 72, fireCount: 6 },
];

export const UPGRADES = [
  { id: 'ag-rack', short: 'Flare Rack', effect: '+4 Flares' }, { id: 'aux-tank', short: 'Aux Tanks', effect: '+18% Fuel' },
  { id: 'titanium-gear', short: 'Bush Gear', effect: '+25% Armor' }, { id: 'fowler-flaps', short: 'Fowler Flaps', effect: '-4 kt Stall' },
  { id: 'vortex-tips', short: 'Vortex Fins', effect: '+12% Roll' }, { id: 'storm-radar', short: 'Cloud Sight', effect: 'Fast Lock' },
  { id: 'carb-eco', short: 'Lean Burn', effect: '-14% Burn' }, { id: 'hail-shield', short: 'Hail Cowl', effect: '-35% Turb' },
  { id: 'high-prop', short: 'CS Prop', effect: '+10% Climb' }, { id: 'salvo-pod', short: 'Salvo Pod', effect: 'Fast Fire' },
  { id: 'papi-link', short: 'PAPI Link', effect: 'Glide Aid' }, { id: 'dam-telemetry', short: 'Dam Array', effect: '+15% Runoff' },
];

const DRY_SECTOR_BANK = [
  { label: 'D4', x: 38, z: -124, r: 46 }, { label: 'W2', x: -18, z: -188, r: 40 },
  { label: 'E1', x: 102, z: -48, r: 40 }, { label: 'N3', x: -176, z: -215, r: 44 },
  { label: 'W5', x: -245, z: -65, r: 44 }, { label: 'S2', x: 118, z: 132, r: 42 },
  { label: 'N6', x: -68, z: -285, r: 44 }, { label: 'E4', x: 358, z: -48, r: 44 },
];

export function getMissionSpec(sortieIndex = 0, windMode = null) {
  const idx = ((sortieIndex % 24) + 24) % 24;
  const biomeIdx = Math.floor(idx / 6) % BIOMES.length, subIdx = idx % 6, biome = BIOMES[biomeIdx];
  const r = createRng(101 + idx * 37), wm = windMode || { name: 'CROSSWIND', windMul: 1.0, angleRad: 0.62, fireSpreadMul: 1.0, turbBonus: 0.18, wetBase: 0.56 };
  const cA = Math.cos(wm.angleRad || 0), sA = Math.sin(wm.angleRad || 0), sc = wm.windMul * (1 + subIdx * 0.06);
  const wx = (biome.wind.x * cA - biome.wind.z * sA) * sc, wz = (biome.wind.x * sA + biome.wind.z * cA) * sc;
  const fires = [], clouds = [];

  if (idx === 0) {
    fires.push(
      { id: 'FIRE-1', label: 'VALLEY-D4', x: 38, z: -124, radius: 46, initialIntensity: 0.72, initialGreenness: 0.74 },
      { id: 'FIRE-2', label: 'PINE-W2', x: -18, z: -188, radius: 38, initialIntensity: 0.90, initialGreenness: 0.08 },
      { id: 'FIRE-3', label: 'RIDGE-E1', x: 102, z: -48, radius: 38, initialIntensity: 0.88, initialGreenness: 0.06 },
      { id: 'FIRE-4', label: 'TIMBER-N3', x: -176, z: -215, radius: 44, initialIntensity: 0.88, initialGreenness: 0.06 },
    );
    clouds.push(
      { id: 'CLD-1', x: -58, y: 162, z: -46, radius: 54, initialStage: 'cumulus', driftX: 0.7, driftZ: 0.2 },
      { id: 'CLD-2', x: 38, y: 168, z: -126, radius: 66, initialStage: 'storm', rainTimer: 32, driftX: 0.5, driftZ: -0.2 },
      { id: 'CLD-3', x: 255, y: 204, z: -380, radius: 64, initialStage: 'cumulus', driftX: -0.5, driftZ: 0.3 },
      { id: 'CLD-4', x: -215, y: 176, z: 120, radius: 62, initialStage: 'cumulus', driftX: 0.8, driftZ: 0.4 },
      { id: 'CLD-5', x: 210, y: 192, z: 115, radius: 60, initialStage: 'cumulus', driftX: -0.6, driftZ: -0.4 },
      { id: 'CLD-6', x: -35, y: 212, z: -440, radius: 64, initialStage: 'cumulus', driftX: 0.4, driftZ: 0.4 },
    );
  } else {
    for (let i = 0; i < biome.fireCount; i++) {
      const a = DRY_SECTOR_BANK[(i + subIdx + biomeIdx * 2) % DRY_SECTOR_BANK.length];
      const fx = a.x + Math.round((r() - 0.5) * 34), fz = a.z + Math.round((r() - 0.5) * 34);
      fires.push({ id: `FIRE-${i + 1}`, label: `${biome.codePrefix}-${a.label}`, x: fx, z: fz, radius: a.r, initialIntensity: 0.85 + r() * 0.15, initialGreenness: 0.04 });
      clouds.push({ id: `CLD-${i + 1}`, x: fx + Math.round((r() - 0.5) * 55), y: 162 + Math.round(r() * 28), z: fz + Math.round((r() - 0.5) * 55), radius: 60 + Math.round(r() * 14), initialStage: i === 0 ? 'storm' : 'cumulus', rainTimer: i === 0 ? 28 : 0, driftX: wx * 0.25 + (r() - 0.5) * 0.6, driftZ: wz * 0.25 + (r() - 0.5) * 0.6 });
    }
    clouds.push({ id: 'CLD-DAM', x: 255, y: 204, z: -380, radius: 64, initialStage: 'cumulus', driftX: -0.4, driftZ: 0.3 });
  }

  return {
    sortieNumber: idx + 1, sortieCode: `GV-${String(idx + 1).padStart(2, '0')}`, totalSorties: 24, code: fires[0].label, name: `${biome.name} — Sortie ${idx + 1}`,
    biome: biome.name, biomeId: biome.id, damName: biome.damName, windName: wm.name, fireSpreadMul: wm.fireSpreadMul ?? 1,
    wind: { x: wx, z: wz, turbBonus: wm.turbBonus ?? 0 },
    damStartPct: Math.max(18, 30 - biomeIdx * 3), damTargetPct: Math.min(82, biome.damTargetPct + subIdx * 2),
    initialRunwayWetness: wm.wetBase ?? (biomeIdx >= 2 ? 0.52 : 0.28),
    damPosition: { x: 225, z: -260, basinRadius: 220 }, runwayCenter: { x: -165, z: 185 },
    clouds, fires,
    spawn: { x: -112, y: 152, z: 62, headingRad: 0.44, speedKts: 86, throttle: 0.72, fuel: 74 },
  };
}
