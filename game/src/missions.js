// Deterministic seeded PRNG, 24-sortie / 4-biome campaign catalog, 12 upgrades, and dry-land mission staging.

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
  { id: 'suncrest', name: 'Suncrest Valley', sorties: 6, wind: { x: 2.2, z: -1.1 }, damTargetPct: 48 },
  { id: 'cinder', name: 'Cinder Ridge', sorties: 6, wind: { x: -3.5, z: 1.8 }, damTargetPct: 55 },
  { id: 'monsoon', name: 'Monsoon Basin', sorties: 6, wind: { x: 4.1, z: -2.4 }, damTargetPct: 62 },
  { id: 'highland', name: 'Highland Arch', sorties: 6, wind: { x: -4.8, z: -2.9 }, damTargetPct: 70 },
];

export const UPGRADES = [
  { id: 'ag-rack', name: 'Dual AgI Flare Rack', effect: '+4 Silver-Iodide Flares' },
  { id: 'aux-tank', name: 'Wingtip Aux Tanks', effect: '+18% Fuel Range' },
  { id: 'titanium-gear', name: 'Reinforced Bush Gear', effect: '+25% Landing Tolerance' },
  { id: 'fowler-flaps', name: 'Slotted Fowler Flaps', effect: '-4 kt Approach Stall' },
  { id: 'vortex-tips', name: 'Wingtip Vortex Fins', effect: '+12% Roll Authority' },
  { id: 'storm-radar', name: 'Doppler Cloud Sight', effect: 'Faster Nucleation Lock' },
  { id: 'carb-eco', name: 'Lean-Burn Mixture', effect: '-14% Cruise Fuel Burn' },
  { id: 'hail-shield', name: 'Composite Hail Cowling', effect: '-35% Storm Turbulence' },
  { id: 'high-prop', name: 'Constant-Speed Prop', effect: '+10% Climb Rate' },
  { id: 'salvo-pod', name: 'Rapid Salvo Dispenser', effect: '0.35s Flare Cooldown' },
  { id: 'papi-link', name: 'Glideslope HUD Link', effect: 'PAPI Approach Assist' },
  { id: 'dam-telemetry', name: 'Watershed Sensor Array', effect: '+15% Dam Runoff Credit' },
];

export function getMissionSpec(sortieIndex = 0) {
  const biome = BIOMES[Math.floor(sortieIndex / 6) % BIOMES.length];
  return {
    sortieNumber: (sortieIndex % 24) + 1,
    totalSorties: 24,
    code: 'VALLEY-D4',
    name: `${biome.name} — Sortie ${(sortieIndex % 24) + 1}`,
    biome: biome.name,
    wind: biome.wind,
    damStartPct: 30,
    damTargetPct: biome.damTargetPct,
    damPosition: { x: 225, z: -260, basinRadius: 220 },
    runwayCenter: { x: -165, z: 185 },
    clouds: [
      { id: 'CLD-1', x: -34, y: 162, z: -65, radius: 64, initialStage: 'cumulus', driftX: 0.7, driftZ: 0.2 },
      { id: 'CLD-2', x: 68, y: 170, z: -135, radius: 74, initialStage: 'storm', rainTimer: 32, driftX: 0.5, driftZ: -0.2 },
      { id: 'CLD-3', x: 225, y: 188, z: -290, radius: 74, initialStage: 'cumulus', driftX: -0.5, driftZ: 0.3 },
      { id: 'CLD-4', x: -240, y: 186, z: -175, radius: 72, initialStage: 'cumulus', driftX: 0.9, driftZ: 0.2 },
      { id: 'CLD-5', x: 190, y: 184, z: 85, radius: 68, initialStage: 'cumulus', driftX: -0.6, driftZ: -0.4 },
      { id: 'CLD-6', x: -95, y: 196, z: -340, radius: 76, initialStage: 'cumulus', driftX: 0.4, driftZ: 0.4 },
    ],
    // Strictly placed on dry valley hillsides (completely clear of reservoir, plunge river, and runway!)
    fires: [
      { id: 'FIRE-1', label: 'VALLEY-D4', x: 64, z: -128, radius: 52, initialIntensity: 0.65, initialGreenness: 0.72 },
      { id: 'FIRE-2', label: 'PINE-W2', x: -35, z: -55, radius: 46, initialIntensity: 0.96, initialGreenness: 0.08 },
      { id: 'FIRE-3', label: 'RIDGE-E1', x: 28, z: 22, radius: 44, initialIntensity: 0.90, initialGreenness: 0.05 },
      { id: 'FIRE-4', label: 'TIMBER-N3', x: -165, z: -210, radius: 48, initialIntensity: 0.88, initialGreenness: 0.06 },
    ],
    spawn: {
      x: -112,
      y: 152,
      z: 62,
      headingRad: 0.44,
      speedKts: 86,
      throttle: 0.72,
      fuel: 74,
    },
  };
}
