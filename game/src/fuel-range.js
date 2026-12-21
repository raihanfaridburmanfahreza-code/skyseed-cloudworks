// Real world-scale fuel-reach contour solver projected directly onto the valley floor around RWY 09.

export const WORLD_KM_PER_METER = 0.005;

export function computeFuelRange(flight, craft, rwy, wind = { x: 0, z: 0 }) {
  const thr = Math.max(0.18, flight.throttle), gTax = 1 + (flight.aeroEffects?.gearDrag || 0) * 0.025;
  const burn = (craft.fuelBurnBase + (craft.fuelBurnFull - craft.fuelBurnBase) * (0.35 * thr + 0.65 * thr * thr)) * gTax;
  const ecoBurn = (craft.fuelBurnBase + (craft.fuelBurnFull - craft.fuelBurnBase) * (0.35 * 0.48 + 0.65 * 0.2304)) * gTax;
  const endS = flight.fuel / Math.max(0.15, burn), ecoS = flight.fuel / Math.max(0.15, ecoBurn);
  const curM = Math.min(920, Math.max(85, endS * Math.max(26, flight.speedMps) * 0.19));
  const ecoM = Math.min(1150, Math.max(105, ecoS * craft.cruiseKts * 0.46 * 0.19));
  const dx = rwy.x - flight.x, dz = rwy.z - flight.z, distM = Math.hypot(dx, dz);
  const wx = wind.x * endS * 0.12, wz = wind.z * endS * 0.12;
  const marginM = curM - Math.hypot(dx - wx, dz - wz), inReach = marginM >= 0;
  const rangeKm = curM * WORLD_KM_PER_METER, distRwyKm = distM * WORLD_KM_PER_METER, gainKm = Math.max(0.2, (ecoM - curM) * WORLD_KM_PER_METER);
  let statusTag = 'RWY 09 IN REACH', severity = 'ok';
  if (!inReach) { statusTag = `RWY 09 · THROTTLE BACK +${gainKm.toFixed(1)} KM`; severity = 'danger'; }
  else if (marginM < 140 || flight.throttle > 0.84) { statusTag = `RWY 09 · THROTTLE BACK +${gainKm.toFixed(1)} KM`; severity = 'warn'; }
  return { centerX: flight.x + wx, centerZ: flight.z + wz, radiusMeters: curM, ecoRadiusMeters: ecoM, distToRunwayMeters: distM, marginMeters: marginM, inReach, rangeKm, distRwyKm, gainKm, statusTag, severity };
}
