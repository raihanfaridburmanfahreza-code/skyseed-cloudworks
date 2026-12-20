// Deterministic PRNG and genuine 24-sortie / 4-biome procedural campaign layouts (distinct dams, fires, clouds & wind).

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

// Curated dry-land hillside fire anchors (strictly clear of Suncrest reservoir, plunge pool, and RWY 09!)
const DRY_SECTOR_BANK = [
  { label: 'D4', x: 38, z: -124, r: 48 },
  { label: 'W2', x: -52, z: -56, r: 44 },
  { label: 'E1', x: 18, z: 28, r: 42 },
  { label: 'N3', x: -176, z: -215, r: 46 },
  { label: 'W5', x: -245, z: -65, r: 45 },
  { label: 'S2', x: 118, z: 132, r: 44 },
  { label: 'N6', x: -68, z: -285, r: 46 },
  { label: 'E4', x: 358, z: -48, r: 45 },
];

export function getMissionSpec(sortieIndex = 0) {
  const idx = ((sortieIndex % 24) + 24) % 24;
  const biomeIdx = Math.floor(idx / 6) % BIOMES.length;
  const subIdx = idx % 6;
  const biome = BIOMES[biomeIdx];
  const r = createRng(101 + idx * 37);

  // Sortie 1 keeps crisp signature composition; Sorties 2-24 vary fire clusters, cloud positions, & wind dynamically!
  const fires = [];
  const clouds = [];
  if (idx === 0) {
    fires.push(
      { id: 'FIRE-1', label: 'VALLEY-D4', x: 38, z: -124, radius: 48, initialIntensity: 0.65, initialGreenness: 0.72 },
      { id: 'FIRE-2', label: 'PINE-W2', x: -52, z: -56, radius: 44, initialIntensity: 0.96, initialGreenness: 0.08 },
      { id: 'FIRE-3', label: 'RIDGE-E1', x: 18, z: 28, radius: 42, initialIntensity: 0.90, initialGreenness: 0.05 },
      { id: 'FIRE-4', label: 'TIMBER-N3', x: -176, z: -215, radius: 46, initialIntensity: 0.88, initialGreenness: 0.06 },
    );
    clouds.push(
      { id: 'CLD-1', x: -38, y: 158, z: -62, radius: 58, initialStage: 'cumulus', driftX: 0.7, driftZ: 0.2 },
      { id: 'CLD-2', x: 42, y: 168, z: -128, radius: 68, initialStage: 'storm', rainTimer: 32, driftX: 0.5, driftZ: -0.2 },
      { id: 'CLD-3', x: 220, y: 188, z: -290, radius: 68, initialStage: 'cumulus', driftX: -0.5, driftZ: 0.3 },
      { id: 'CLD-4', x: -215, y: 176, z: 120, radius: 64, initialStage: 'cumulus', driftX: 0.8, driftZ: 0.4 },
      { id: 'CLD-5', x: 185, y: 184, z: 95, radius: 64, initialStage: 'cumulus', driftX: -0.6, driftZ: -0.4 },
      { id: 'CLD-6', x: -102, y: 194, z: -335, radius: 70, initialStage: 'cumulus', driftX: 0.4, driftZ: 0.4 },
    );
  } else {
    const count = biome.fireCount;
    for (let i = 0; i < count; i++) {
      const anchor = DRY_SECTOR_BANK[(i + subIdx + biomeIdx * 2) % DRY_SECTOR_BANK.length];
      const fx = anchor.x + Math.round((r() - 0.5) * 38);
      const fz = anchor.z + Math.round((r() - 0.5) * 38);
      fires.push({
        id: `FIRE-${i + 1}`, label: `${biome.codePrefix}-${anchor.label}`,
        x: fx, z: fz, radius: anchor.r, initialIntensity: 0.85 + r() * 0.15, initialGreenness: 0.04,
      });
      clouds.push({
        id: `CLD-${i + 1}`, x: fx + Math.round((r() - 0.5) * 55), y: 162 + Math.round(r() * 28),
        z: fz + Math.round((r() - 0.5) * 55), radius: 60 + Math.round(r() * 14),
        initialStage: i === 0 ? 'storm' : 'cumulus', rainTimer: i === 0 ? 28 : 0,
        driftX: biome.wind.x * 0.25 + (r() - 0.5) * 0.6, driftZ: biome.wind.z * 0.25 + (r() - 0.5) * 0.6,
      });
    }
    clouds.push({ id: 'CLD-DAM', x: 225, y: 188, z: -270, radius: 68, initialStage: 'cumulus', driftX: -0.4, driftZ: 0.3 });
  }

  return {
    sortieNumber: idx + 1,
    totalSorties: 24,
    code: fires[0].label,
    name: `${biome.name} — Sortie ${idx + 1}`,
    biome: biome.name,
    damName: biome.damName,
    wind: { x: biome.wind.x * (1 + subIdx * 0.06), z: biome.wind.z * (1 + subIdx * 0.06) },
    damStartPct: Math.max(18, 30 - biomeIdx * 3),
    damTargetPct: Math.min(82, biome.damTargetPct + subIdx * 2),
    initialRunwayWetness: biomeIdx >= 2 ? 0.52 : 0.28,
    damPosition: { x: 225, z: -260, basinRadius: 220 },
    runwayCenter: { x: -165, z: 185 },
    clouds,
    fires,
    spawn: { x: -112, y: 152, z: 62, headingRad: 0.44, speedKts: 86, throttle: 0.72, fuel: 74 },
  };
}
