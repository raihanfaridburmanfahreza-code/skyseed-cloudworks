// Two-way World-as-a-Weapon weather seeding: AgI flares nucleate clouds into storm rain walls
// that extinguish fires, fill the dam, AND soak RWY 09 (increasing landing braking distance up to +45%).

export function createCloudField(mission, rng) {
  const clouds = mission.clouds.map((spec, i) => ({
    id: spec.id || `CLD-${i + 1}`,
    x: spec.x, y: spec.y, z: spec.z,
    radius: spec.radius || 72,
    stage: spec.initialStage || 'cumulus',
    nucleation: spec.initialStage === 'storm' ? 1.0 : spec.initialStage === 'seeded' ? 0.52 : 0.0,
    rainTimer: spec.initialStage === 'storm' ? (spec.rainTimer ?? 26) : 0,
    rainIntensity: spec.initialStage === 'storm' ? 1.0 : 0.0,
    driftX: spec.driftX ?? (rng() - 0.5) * 2.0,
    driftZ: spec.driftZ ?? (rng() - 0.5) * 1.6,
    lobes: buildCloudLobes(spec.radius || 72, rng),
  }));
  return {
    clouds,
    flares: [],
    rainWallsSpawned: clouds.filter((c) => c.stage === 'storm').length,
    flaresHit: 0,
    runwayWetness: mission.initialRunwayWetness ?? 0.32,
  };
}

function buildCloudLobes(radius, rng) {
  const lobes = [];
  const count = 8;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rng() * 0.4;
    const dist = i === 0 ? 0 : radius * (0.26 + rng() * 0.34);
    const oy = i === 0 ? 11 : (rng() - 0.35) * 14;
    const sx = i === 0 ? radius * 0.56 : radius * (0.34 + rng() * 0.2);
    const sy = sx * (0.58 + rng() * 0.22);
    lobes.push({ ox: Math.cos(a) * dist, oy, oz: Math.sin(a) * dist, sx, sy, sz: sx * 0.9, phase: rng() * 6.28 });
  }
  return lobes;
}

export function launchSilverIodideFlare(seeding, flight) {
  if (flight.flares <= 0 || flight.crashed) return null;
  flight.flares -= 1;
  const fwdX = Math.sin(flight.heading) * Math.cos(flight.pitch);
  const fwdY = Math.sin(flight.pitch);
  const fwdZ = -Math.cos(flight.heading) * Math.cos(flight.pitch);
  const spd = Math.max(76, flight.speedMps + 44);
  const flare = {
    x: flight.x + fwdX * 7, y: flight.y + fwdY * 7 - 0.5, z: flight.z + fwdZ * 7,
    vx: fwdX * spd, vy: fwdY * spd + 4.5, vz: fwdZ * spd,
    life: 4.2, alive: true, trail: [],
  };
  seeding.flares.push(flare);
  return flare;
}

export function stepWeatherSeeding(seeding, flight, runwayCenter, dt) {
  const events = [];

  for (const flare of seeding.flares) {
    if (!flare.alive) continue;
    flare.life -= dt;
    flare.vy -= 5.2 * dt;
    flare.x += flare.vx * dt;
    flare.y += flare.vy * dt;
    flare.z += flare.vz * dt;
    flare.trail.push({ x: flare.x, y: flare.y, z: flare.z });
    if (flare.trail.length > 20) flare.trail.shift();

    for (const cloud of seeding.clouds) {
      const dx = flare.x - cloud.x, dy = (flare.y - cloud.y) * 1.45, dz = flare.z - cloud.z;
      const hitR = cloud.radius * 1.15;
      if (dx * dx + dy * dy + dz * dz <= hitR * hitR) {
        flare.alive = false;
        seeding.flaresHit += 1;
        const wasStorm = cloud.stage === 'storm';
        cloud.nucleation = Math.min(1, cloud.nucleation + 0.56);
        if (cloud.nucleation >= 1) {
          cloud.stage = 'storm';
          cloud.rainTimer = Math.max(cloud.rainTimer, 28);
          cloud.rainIntensity = 1;
          if (!wasStorm) {
            seeding.rainWallsSpawned += 1;
            events.push({ type: 'rain_wall', cloudId: cloud.id, x: cloud.x, y: cloud.y, z: cloud.z });
          } else {
            events.push({ type: 'storm_boost', cloudId: cloud.id, x: cloud.x, y: cloud.y, z: cloud.z });
          }
        } else {
          cloud.stage = 'seeded';
          events.push({ type: 'cloud_seeded', cloudId: cloud.id, x: cloud.x, y: cloud.y, z: cloud.z });
        }
        break;
      }
    }
    if (flare.life <= 0) flare.alive = false;
  }
  seeding.flares = seeding.flares.filter((f) => f.alive);

  // Track rain-wall turbulence, hail risk, and live RWY 09 Wet Runway saturation!
  let inTurbulence = false;
  let rwyRainRate = 0;
  for (const c of seeding.clouds) {
    c.x += c.driftX * dt;
    c.z += c.driftZ * dt;
    if (c.stage === 'storm') {
      c.rainTimer = Math.max(0, c.rainTimer - dt);
      c.rainIntensity = Math.min(1, c.rainTimer / 5);
      if (c.rainTimer <= 0) { c.stage = 'cumulus'; c.nucleation = 0.15; c.rainIntensity = 0; }
      const dfx = flight.x - c.x, dfz = flight.z - c.z;
      if (dfx * dfx + dfz * dfz < (c.radius * 0.82) ** 2 && flight.y < c.y + 18) inTurbulence = true;

      if (runwayCenter) {
        const dRwy = Math.hypot(c.x - runwayCenter.x, c.z - runwayCenter.z);
        if (dRwy < c.radius + 175) {
          rwyRainRate += c.rainIntensity * (0.095 * (1 - dRwy / (c.radius + 260)));
        } else {
          rwyRainRate += c.rainIntensity * 0.012; // valley monsoon drift
        }
      }
    }
  }
  if (rwyRainRate > 0) seeding.runwayWetness = Math.min(1, seeding.runwayWetness + rwyRainRate * dt);
  else seeding.runwayWetness = Math.max(0, seeding.runwayWetness - 0.012 * dt);

  flight.inRainTurbulence = inTurbulence;
  return events;
}

export function getActiveRainWalls(seeding) {
  return seeding.clouds.filter((c) => c.stage === 'storm' && c.rainIntensity > 0.05);
}

export function getWetBrakingPenaltyPct(runwayWetness) {
  return Math.round(Math.max(0, Math.min(1, runwayWetness)) * 45);
}
