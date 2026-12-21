// Weather seeding: Silver-Iodide flares nucleate clouds into storm rain walls that soak RWY 09 (+45% braking).

export function createCloudField(mission, rng) {
  const clouds = mission.clouds.map((s, i) => ({
    id: s.id || `CLD-${i + 1}`, x: s.x, y: s.y, z: s.z, radius: s.radius || 72,
    stage: s.initialStage || 'cumulus',
    nucleation: s.initialStage === 'storm' ? 1 : s.initialStage === 'seeded' ? 0.52 : 0,
    rainTimer: s.initialStage === 'storm' ? (s.rainTimer ?? 26) : 0,
    rainIntensity: s.initialStage === 'storm' ? 1 : 0,
    driftX: s.driftX ?? (rng() - 0.5) * 2, driftZ: s.driftZ ?? (rng() - 0.5) * 1.6,
    lobes: buildCloudLobes(s.radius || 72, rng),
  }));
  return { clouds, flares: [], rainWallsSpawned: clouds.filter((c) => c.stage === 'storm').length, flaresHit: 0, runwayWetness: mission.initialRunwayWetness ?? 0.32 };
}

function buildCloudLobes(radius, rng) {
  return Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + rng() * 0.4, dist = i === 0 ? 0 : radius * (0.26 + rng() * 0.34);
    const sx = i === 0 ? radius * 0.56 : radius * (0.34 + rng() * 0.2);
    return { ox: Math.cos(a) * dist, oy: i === 0 ? 11 : (rng() - 0.35) * 14, oz: Math.sin(a) * dist, sx, sy: sx * (0.58 + rng() * 0.22), sz: sx * 0.9, phase: rng() * 6.28 };
  });
}

export function launchSilverIodideFlare(seeding, flight) {
  if (flight.flares <= 0 || flight.crashed) return null;
  flight.flares--;
  const fx = Math.sin(flight.heading) * Math.cos(flight.pitch), fy = Math.sin(flight.pitch), fz = -Math.cos(flight.heading) * Math.cos(flight.pitch);
  const spd = Math.max(76, flight.speedMps + 44);
  const flare = { x: flight.x + fx * 7, y: flight.y + fy * 7 - 0.5, z: flight.z + fz * 7, vx: fx * spd, vy: fy * spd + 4.5, vz: fz * spd, life: 4.2, alive: true, trail: [] };
  seeding.flares.push(flare); return flare;
}

export function stepWeatherSeeding(seeding, flight, rwyCenter, dt, nucMul = 1) {
  const events = [];
  for (const fl of seeding.flares) {
    if (!fl.alive) continue;
    fl.life -= dt; fl.vy -= 5.2 * dt; fl.x += fl.vx * dt; fl.y += fl.vy * dt; fl.z += fl.vz * dt;
    fl.trail.push({ x: fl.x, y: fl.y, z: fl.z }); if (fl.trail.length > 20) fl.trail.shift();
    for (const c of seeding.clouds) {
      const dx = fl.x - c.x, dy = (fl.y - c.y) * 1.45, dz = fl.z - c.z, hr = c.radius * 1.15;
      if (dx * dx + dy * dy + dz * dz <= hr * hr) {
        fl.alive = false; seeding.flaresHit++; const was = c.stage === 'storm';
        c.nucleation = Math.min(1, c.nucleation + 0.56 * nucMul);
        if (c.nucleation >= 1) {
          c.stage = 'storm'; c.rainTimer = Math.max(c.rainTimer, 28); c.rainIntensity = 1;
          if (!was) { seeding.rainWallsSpawned++; events.push({ type: 'rain_wall', cloudId: c.id, x: c.x, y: c.y, z: c.z }); }
          else events.push({ type: 'storm_boost', cloudId: c.id, x: c.x, y: c.y, z: c.z });
        } else { c.stage = 'seeded'; events.push({ type: 'cloud_seeded', cloudId: c.id, x: c.x, y: c.y, z: c.z }); }
        break;
      }
    }
    if (fl.life <= 0) fl.alive = false;
  }
  seeding.flares = seeding.flares.filter((f) => f.alive);

  let inTurb = false, rwyRain = 0;
  for (const c of seeding.clouds) {
    c.x += c.driftX * dt; c.z += c.driftZ * dt;
    if (c.stage === 'storm') {
      c.rainTimer = Math.max(0, c.rainTimer - dt); c.rainIntensity = Math.min(1, c.rainTimer / 5);
      if (c.rainTimer <= 0) { c.stage = 'cumulus'; c.nucleation = 0.15; c.rainIntensity = 0; }
      if ((flight.x - c.x) ** 2 + (flight.z - c.z) ** 2 < (c.radius * 0.82) ** 2 && flight.y < c.y + 18) inTurb = true;
      if (rwyCenter) {
        const d = Math.hypot(c.x - rwyCenter.x, c.z - rwyCenter.z);
        rwyRain += c.rainIntensity * (d < c.radius + 175 ? 0.095 * (1 - d / (c.radius + 260)) : 0.012);
      }
    }
  }
  seeding.runwayWetness = rwyRain > 0 ? Math.min(1, seeding.runwayWetness + rwyRain * dt) : Math.max(0, seeding.runwayWetness - 0.012 * dt);
  flight.inRainTurbulence = inTurb; return events;
}

export const getActiveRainWalls = (seeding) => seeding.clouds.filter((c) => c.stage === 'storm' && c.rainIntensity > 0.05);
export const getWetBrakingPenaltyPct = (wet) => Math.round(Math.max(0, Math.min(1, wet)) * 45);
