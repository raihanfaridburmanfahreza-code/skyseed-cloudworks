// Selectable 3-aircraft cloud-seeding fleet, aerodynamic statistics, livery palettes, and campaign metadata.

export const CAMPAIGN_META = {
  title: 'SKYSEED',
  tagline: 'Every storm you seed saves the valley — or floods the runway you must land on.',
  flightCount: 216, sortieCount: 24, biomeCount: 4, windCount: 3, aircraftCount: 3, upgradeCount: 12, damageZones: 3,
  footerLine: '216 FLIGHTS · 24 SORTIES · 4 BIOMES · 3 WINDS · 3 AIRCRAFT · 12 UPGRADES',
};

export const AIRCRAFT_FLEET = [
  { id: 'sunseed', code: 'SW-4', name: 'SW-4 Sunseed', shortClass: 'Balanced', wingConfig: 'high-wing', flaresMax: 12, fuelMax: 100, hullMax: 100, cruiseKts: 86, maxKts: 114, stallCleanKts: 44, stallFlapsKts: 35, maxThrust: 29.5, turnRate: 1.12, rollRate: 2.15, pitchRate: 1.45, fuelBurnBase: 0.72, fuelBurnFull: 2.35, armorFactor: 1.0, livery: { primary: 0xf4c430, secondary: 0xf7f1dc, accent: 0x263849, cowling: 0xe3ad1a, hudAccent: '#f4c430' } },
  { id: 'monsoon', code: 'TB-9', name: 'TB-9 Monsoon', shortClass: 'Heavy', wingConfig: 'twin-boom', flaresMax: 20, fuelMax: 135, hullMax: 140, cruiseKts: 78, maxKts: 102, stallCleanKts: 41, stallFlapsKts: 33, maxThrust: 27.0, turnRate: 0.86, rollRate: 1.62, pitchRate: 1.18, fuelBurnBase: 0.84, fuelBurnFull: 2.65, armorFactor: 1.42, livery: { primary: 0x2c6eb5, secondary: 0xdce4ee, accent: 0x162b44, cowling: 0x215999, hudAccent: '#4fa3f7' } },
  { id: 'swift', code: 'VX-2', name: 'VX-2 Swift', shortClass: 'Agile', wingConfig: 'low-wing', flaresMax: 8, fuelMax: 82, hullMax: 76, cruiseKts: 102, maxKts: 134, stallCleanKts: 48, stallFlapsKts: 39, maxThrust: 34.5, turnRate: 1.48, rollRate: 2.95, pitchRate: 1.85, fuelBurnBase: 0.68, fuelBurnFull: 2.55, armorFactor: 0.74, livery: { primary: 0xd63b2f, secondary: 0xf4f6f8, accent: 0x1f242c, cowling: 0xc22f24, hudAccent: '#ef5347' } },
];

export const getAircraftById = (id) => AIRCRAFT_FLEET.find((c) => c.id === id) || AIRCRAFT_FLEET[0];
export const getAircraftByIndex = (i) => AIRCRAFT_FLEET[((i % AIRCRAFT_FLEET.length) + AIRCRAFT_FLEET.length) % AIRCRAFT_FLEET.length];
