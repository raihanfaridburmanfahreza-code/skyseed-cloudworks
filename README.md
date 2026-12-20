# SKYSEED — Seed the Monsoon, Then Land on the Wet Runway

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![make.fun rank](https://make.fun/badge/best-flight-game-20261220-1200/raihanfaridburmanfahreza-code/skyseed-cloudworks/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![make.fun reward](https://make.fun/badge/best-flight-game-20261220-1200/raihanfaridburmanfahreza-code/skyseed-cloudworks/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200)

An original 100% offline 3D desktop browser flight game built for the [make.fun Best Flight Game](https://make.fun/bounty/best-flight-game-20261220-1200) bounty.

> **Fly 3 distinct cloud-seeding aircraft, fire silver-iodide flares into cumulus clouds to trigger live rain walls that extinguish wildfires and fill Arch Dams — while soaking `RWY 09` (+45% braking distance), managing `WING/TAIL/GEAR` aerodynamic damage, and flying inside your live terrain-projected `RWY 09 RANGE` fuel contour ring.**

## Champion Edition Features (V2)
- **Two-Way World-as-a-Weapon (`WET RUNWAY GRIP`):** Rain walls you seed extinguish valley fires and refill the reservoir, **and** saturate `RWY 09` (`WET 0% → 100%`), visibly glistening the asphalt, kicking up wheel spray, and extending rollout braking distance up to `+45%`.
- **Damage Actively Alters Flight (`GEAR / WING / TAIL`):** Wing damage creates real roll-trim drift you must counter-steer; tail damage injects yaw oscillation; damaged gear adds parasitic fuel-burning drag and bounces hard landings.
- **True G-Load Accelerated Stall Physics:** `V_s_eff = V_s_base * sqrt(max(1, 1 / cos(roll)))` computed live and forensically audited on crash with Clean vs Flaps 50% stall comparison and actionable tactical `Fix:`.
- **Brushed-Slate Live 3D Cockpit (`C`):** Authentic 6-pack aviation dials (ASI color arcs, Attitude pitch ladder, 0–9 Altimeter synced strictly to `AGL 0 FT` on touchdown, Fuel, Directional Gyro, VSI), integrated `GEAR | WING | TAIL` aero-trim annunciator bar, moving 3D yoke, 3-lever notched throttle quadrant, and `2W / 2R` PAPI lights on steel frames.
- **3-Aircraft Fleet & 24 Varied Sorties across 4 Biomes (`1` / `2` / `3`):** `SW-4 Sunseed` (Balanced), `TB-9 Monsoon` (Heavy Twin-Boom), `VX-2 Swift` (Agile Low-Wing), with distinct dam names, dry-land fire layouts, clouds, and escalating wind across 24 sorties and 12 upgrades.
- **Clean Single-Job ES Modules:** `aircraft-fleet.js`, `flight-physics.js`, `weather-seeding.js`, `fire-sim.js`, `fuel-range.js`, `landing-audit.js`, `missions.js`, `terrain-mesh.js`, `dam-watershed.js`, `runway-airfield.js`, `sky-clouds.js`, `aircraft-model.js`, `fire-vfx.js`, `instruments-hud.js`, `audio.js`, `input.js`, `main.js` — `0` lines truncated in `dossier.json`.

## Controls
- `W/S` or `Up/Down`: Pitch · `A/D` or `Left/Right`: Bank / Roll · `Q/E`: Rudder
- `Shift/Ctrl` or Wheel: Throttle · `F`: Flaps (`0%`/`50%`) · `Space`/Click: AgI Flare
- `C`: Chase / Live 3D Cockpit · `1`/`2`/`3`: Switch Aircraft · `R`: Restart · `P`/`Esc`: Pause · `M`: Mute · `V`: Shake

## Local Run & Packaging
```bash
node serve.ts
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
