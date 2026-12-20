// Wildfire suppression simulation, scorched-to-moss terrain recovery, and Suncrest Arch Dam reservoir watershed fill.

export function createFireAndWatershed(mission) {
  const fires = mission.fires.map((f, idx) => ({
    id: f.id || `FIRE-${idx + 1}`,
    label: f.label || `VALLEY-D${idx + 1}`,
    x: f.x,
    z: f.z,
    radius: f.radius || 58,
    intensity: f.initialIntensity ?? 1.0, // 1 = roaring wildfire, 0 = extinguished
    greenness: f.initialGreenness ?? 0.0, // 0 = scorched, 1 = lush emerald moss recovery
    extinguished: (f.initialIntensity ?? 1.0) <= 0.02,
    heat: f.initialIntensity ?? 1.0,
  }));

  return {
    fires,
    damLevelPct: mission.damStartPct ?? 26,
    damTargetPct: mission.damTargetPct ?? 48,
    damPosition: mission.damPosition || { x: 185, z: -260, basinRadius: 210 },
    extinguishedCount: fires.filter((f) => f.extinguished).length,
    totalFires: fires.length,
    combo: 0,
    comboTimer: 0,
    score: 0,
  };
}

export function stepFireAndWatershed(fireState, rainWalls, dt) {
  const events = [];

  if (fireState.comboTimer > 0) {
    fireState.comboTimer = Math.max(0, fireState.comboTimer - dt);
    if (fireState.comboTimer === 0) fireState.combo = 0;
  }

  let watershedInflow = 0;

  for (const wall of rainWalls) {
    // Check watershed overlap with Suncrest Dam basin
    const dDam = Math.hypot(wall.x - fireState.damPosition.x, wall.z - fireState.damPosition.z);
    if (dDam < fireState.damPosition.basinRadius + wall.radius) {
      watershedInflow += wall.rainIntensity * 2.15;
    } else {
      // Valley runoff still feeds tributary creeks moderately
      watershedInflow += wall.rainIntensity * 0.55;
    }

    // Check overlap with each wildfire cluster
    for (const fire of fireState.fires) {
      const dist = Math.hypot(wall.x - fire.x, wall.z - fire.z);
      const reach = wall.radius * 1.25 + fire.radius * 0.72;
      if (dist <= reach) {
        const overlap = 1 - Math.max(0, dist / reach) * 0.55;
        if (!fire.extinguished) {
          fire.intensity = Math.max(0, fire.intensity - dt * 0.28 * wall.rainIntensity * overlap);
          fire.heat = fire.intensity;
          if (fire.intensity <= 0.02) {
            fire.intensity = 0;
            fire.heat = 0;
            fire.extinguished = true;
            fireState.extinguishedCount += 1;
            fireState.combo += 1;
            fireState.comboTimer = 18;
            const points = 150 + (fireState.combo > 1 ? (fireState.combo - 1) * 75 : 0);
            fireState.score += points;
            events.push({
              type: 'fire_extinguished',
              fireId: fire.id,
              label: fire.label,
              points,
              combo: fireState.combo,
            });
          }
        }
        // Rain walls regrow scorched earth into lush emerald moss
        fire.greenness = Math.min(1, fire.greenness + dt * 0.24 * wall.rainIntensity * overlap);
      }
    }
  }

  // Natural slow moss regrowth after extinguishment & mild re-flare risk if left half-doused
  for (const fire of fireState.fires) {
    if (fire.extinguished) {
      fire.greenness = Math.min(1, fire.greenness + dt * 0.04);
    } else if (fire.intensity < 0.98) {
      fire.intensity = Math.min(1, fire.intensity + dt * 0.012);
      fire.heat = fire.intensity;
    }
  }

  if (watershedInflow > 0) {
    const prev = fireState.damLevelPct;
    fireState.damLevelPct = Math.min(100, fireState.damLevelPct + watershedInflow * dt);
    if (prev < fireState.damTargetPct && fireState.damLevelPct >= fireState.damTargetPct) {
      fireState.score += 350;
      events.push({ type: 'dam_target_reached', damLevelPct: fireState.damLevelPct });
    }
  }

  return events;
}

export function getActivePriorityFire(fireState, x, z) {
  let best = null;
  let bestDist = Infinity;
  for (const f of fireState.fires) {
    if (f.extinguished) continue;
    const d = Math.hypot(f.x - x, f.z - z);
    if (d < bestDist) {
      bestDist = d;
      best = f;
    }
  }
  return best || fireState.fires[0] || null;
}
