// Wildfire suppression simulation, scorched-to-moss terrain recovery, and watershed dam reservoir fill.

export function createFireAndWatershed(mission) {
  const fires = mission.fires.map((f, idx) => ({
    id: f.id || `FIRE-${idx + 1}`, label: f.label || `VALLEY-D${idx + 1}`,
    x: f.x, z: f.z, radius: f.radius || 58,
    intensity: f.initialIntensity ?? 1, greenness: f.initialGreenness ?? 0,
    extinguished: (f.initialIntensity ?? 1) <= 0.02, heat: f.initialIntensity ?? 1,
  }));
  return {
    fires, damLevelPct: mission.damStartPct ?? 26, damTargetPct: mission.damTargetPct ?? 48,
    damPosition: mission.damPosition || { x: 185, z: -260, basinRadius: 210 },
    extinguishedCount: fires.filter((f) => f.extinguished).length, totalFires: fires.length,
    combo: 0, comboTimer: 0, score: 0,
  };
}

export function stepFireAndWatershed(fs, rainWalls, dt, fireSpreadMul = 1, damMul = 1) {
  const events = [];
  if (fs.comboTimer > 0) { fs.comboTimer = Math.max(0, fs.comboTimer - dt); if (fs.comboTimer === 0) fs.combo = 0; }
  let inflow = 0;

  for (const w of rainWalls) {
    const dDam = Math.hypot(w.x - fs.damPosition.x, w.z - fs.damPosition.z);
    inflow += w.rainIntensity * (dDam < fs.damPosition.basinRadius + w.radius ? 2.15 : 0.55) * damMul;
    for (const f of fs.fires) {
      const dist = Math.hypot(w.x - f.x, w.z - f.z), reach = w.radius * 1.25 + f.radius * 0.72;
      if (dist <= reach) {
        const ov = 1 - Math.max(0, dist / reach) * 0.55;
        if (!f.extinguished) {
          f.intensity = f.heat = Math.max(0, f.intensity - dt * 0.28 * w.rainIntensity * ov);
          if (f.intensity <= 0.02) {
            f.intensity = f.heat = 0; f.extinguished = true; fs.extinguishedCount++; fs.combo++; fs.comboTimer = 18;
            const points = 150 + (fs.combo > 1 ? (fs.combo - 1) * 75 : 0); fs.score += points;
            events.push({ type: 'fire_extinguished', fireId: f.id, label: f.label, points, combo: fs.combo });
          }
        }
        f.greenness = Math.min(1, f.greenness + dt * 0.24 * w.rainIntensity * ov);
      }
    }
  }
  for (const f of fs.fires) {
    if (f.extinguished) f.greenness = Math.min(1, f.greenness + dt * 0.04);
    else if (f.intensity < 0.98) f.intensity = f.heat = Math.min(1, f.intensity + dt * 0.012 * fireSpreadMul);
  }
  if (inflow > 0) {
    const prev = fs.damLevelPct; fs.damLevelPct = Math.min(100, fs.damLevelPct + inflow * dt);
    if (prev < fs.damTargetPct && fs.damLevelPct >= fs.damTargetPct) { fs.score += 350; events.push({ type: 'dam_target_reached', damLevelPct: fs.damLevelPct }); }
  }
  return events;
}

export function getActivePriorityFire(fs, x, z) {
  let best = null, bd = Infinity;
  for (const f of fs.fires) if (!f.extinguished) { const d = Math.hypot(f.x - x, f.z - z); if (d < bd) { bd = d; best = f; } }
  return best || fs.fires[0] || null;
}
