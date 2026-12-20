// Core World-as-a-Weapon system: silver-iodide flare deployment, cloud nucleation, and live rain-wall curtains.

export function createCloudField(mission, rng) {
  const clouds = [];
  for (let i = 0; i < mission.clouds.length; i++) {
    const spec = mission.clouds[i];
    clouds.push({
      id: spec.id || `CLD-${i + 1}`,
      x: spec.x,
      y: spec.y,
      z: spec.z,
      radius: spec.radius || 76,
      stage: spec.initialStage || 'cumulus', // cumulus -> seeded -> storm
      nucleation: spec.initialStage === 'storm' ? 1.0 : spec.initialStage === 'seeded' ? 0.52 : 0.0,
      rainTimer: spec.initialStage === 'storm' ? (spec.rainTimer ?? 24) : 0,
      rainIntensity: spec.initialStage === 'storm' ? 1.0 : 0.0,
      driftX: spec.driftX ?? (rng() - 0.5) * 2.2,
      driftZ: spec.driftZ ?? (rng() - 0.5) * 1.8,
      puffs: buildPuffLayout(spec.radius || 76, rng),
    });
  }
  return {
    clouds,
    flares: [],
    rainWallsSpawned: clouds.filter((c) => c.stage === 'storm').length,
    flaresHit: 0,
  };
}

function buildPuffLayout(radius, rng) {
  const puffs = [];
  const count = 9;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + rng() * 0.45;
    const dist = i === 0 ? 0 : radius * (0.28 + rng() * 0.42);
    const yOff = i === 0 ? 14 : (rng() - 0.35) * 22;
    const scale = i === 0 ? radius * 1.08 : radius * (0.62 + rng() * 0.42);
    puffs.push({
      ox: Math.cos(angle) * dist,
      oy: yOff,
      oz: Math.sin(angle) * dist,
      scale,
      phase: rng() * Math.PI * 2,
    });
  }
  return puffs;
}

export function launchSilverIodideFlare(seeding, flight) {
  if (flight.flares <= 0 || flight.crashed) return null;
  flight.flares -= 1;
  const fwdX = Math.sin(flight.heading) * Math.cos(flight.pitch);
  const fwdY = Math.sin(flight.pitch);
  const fwdZ = -Math.cos(flight.heading) * Math.cos(flight.pitch);
  const launchSpeed = Math.max(76, flight.speedMps + 44);
  const flare = {
    x: flight.x + fwdX * 7,
    y: flight.y + fwdY * 7 - 0.6,
    z: flight.z + fwdZ * 7,
    vx: fwdX * launchSpeed,
    vy: fwdY * launchSpeed + 4.5,
    vz: fwdZ * launchSpeed,
    life: 4.2,
    maxLife: 4.2,
    alive: true,
    trail: [],
    burstCloudId: null,
  };
  seeding.flares.push(flare);
  return flare;
}

export function stepWeatherSeeding(seeding, flight, dt) {
  const events = [];

  // Advance flares & check cloud nucleation hits
  for (const flare of seeding.flares) {
    if (!flare.alive) continue;
    flare.life -= dt;
    flare.vy -= 5.2 * dt;
    flare.x += flare.vx * dt;
    flare.y += flare.vy * dt;
    flare.z += flare.vz * dt;
    flare.trail.push({ x: flare.x, y: flare.y, z: flare.z });
    if (flare.trail.length > 22) flare.trail.shift();

    for (const cloud of seeding.clouds) {
      const dx = flare.x - cloud.x;
      const dy = (flare.y - cloud.y) * 1.45;
      const dz = flare.z - cloud.z;
      const hitRadius = cloud.radius * 1.15;
      if (dx * dx + dy * dy + dz * dz <= hitRadius * hitRadius) {
        flare.alive = false;
        flare.burstCloudId = cloud.id;
        seeding.flaresHit += 1;
        const wasStorm = cloud.stage === 'storm';
        cloud.nucleation = Math.min(1.0, cloud.nucleation + 0.56);
        if (cloud.nucleation >= 1.0) {
          cloud.stage = 'storm';
          cloud.rainTimer = Math.max(cloud.rainTimer, 28);
          cloud.rainIntensity = 1.0;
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

  // Update cloud drift, rain walls, and aircraft turbulence inside rain cores
  let inTurbulence = false;
  for (const cloud of seeding.clouds) {
    cloud.x += cloud.driftX * dt;
    cloud.z += cloud.driftZ * dt;

    if (cloud.stage === 'storm') {
      cloud.rainTimer = Math.max(0, cloud.rainTimer - dt);
      cloud.rainIntensity = Math.min(1, cloud.rainTimer / 5);
      if (cloud.rainTimer <= 0) {
        cloud.stage = 'cumulus';
        cloud.nucleation = 0.15;
        cloud.rainIntensity = 0;
      }
      const dx = flight.x - cloud.x;
      const dz = flight.z - cloud.z;
      if (dx * dx + dz * dz < (cloud.radius * 0.82) ** 2 && flight.y < cloud.y + 18) {
        inTurbulence = true;
      }
    }
  }
  flight.inRainTurbulence = inTurbulence;
  return events;
}

export function getActiveRainWalls(seeding) {
  return seeding.clouds.filter((c) => c.stage === 'storm' && c.rainIntensity > 0.05);
}
