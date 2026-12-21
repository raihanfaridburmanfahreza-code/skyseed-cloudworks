# SKYSEED — Every storm you seed saves the valley or floods your runway: land wet or let it burn · 216 flights, 24 sorties, 4 biomes, 3 winds, 3 aircraft, 12 upgrades

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![make.fun rank](https://make.fun/badge/best-flight-game-20261220-1200/raihanfaridburmanfahreza-code/skyseed-cloudworks/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![make.fun reward](https://make.fun/badge/best-flight-game-20261220-1200/raihanfaridburmanfahreza-code/skyseed-cloudworks/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200)

An original 100% offline 3D desktop browser flight game built for the [make.fun Best Flight Game](https://make.fun/bounty/best-flight-game-20261220-1200) bounty.

> **Every storm you seed saves the valley — or floods the runway you must land on.**

## Core Loop & Systems
- **Two-Way World-as-a-Weapon (`SEED FORECAST` Dilemma):** Before firing each silver-iodide flare, the live `SEED FORECAST` predicts both sides of the trade-off — e.g. `GAIN: DAM +18% · FIRE -6` vs `COST: RWY 09 WET +26% (+12% BRAKE)` — forcing a real decision between dry runway grip and saving the valley.
- **216 Real Flights (`24 Sorties × 3 Winds × 3 Aircraft`) + 12 Active Upgrades:**
  - **24 Sorties across 4 Biomes:** Suncrest Valley, Cinder Ridge, Monsoon Basin, and Highland Arch, each with distinct Arch Dams, dry-land wildfire placements, cloud fields, and targets.
  - **3 Real Wind Modes:** `CALM` (`0.5×` wind), `CROSSWIND` (`1.0×` angled drift), and `DRY SQUALL` (`1.6×` gust + turbulence + faster fire spread), directly altering wind vectors, terrain fuel-reach contours, and landings.
  - **3 Selectable Aircraft (`1`/`2`/`3`):** `SW-4 Sunseed` (Balanced High-Wing), `TB-9 Monsoon` (Heavy Twin-Boom Tanker), and `VX-2 Swift` (Agile Low-Wing Scout).
  - **12 Active Airframe Upgrades:** Every upgrade (`Flare Rack`, `Aux Tanks`, `Bush Gear`, `Fowler Flaps`, `Vortex Fins`, `Cloud Sight`, `Lean Burn`, `Hail Cowl`, `CS Prop`, `Salvo Pod`, `PAPI Link`, `Dam Array`) actively modifies flight, nucleation, turbulence, or watershed stats.
- **Damage Actively Alters Flight (`GEAR / WING / TAIL`):** Wing damage induces roll-trim drift requiring visible counter-aileron yoke deflection; tail damage causes yaw oscillation; damaged gear adds drag and bounces firm landings.
- **Brushed-Slate Live 3D Cockpit (`C`) & G-Load Stall Audit:** 6 backlit aviation dials (`ASI`, `AI`, `Altimeter` locked to `AGL 0 FT` on touchdown, `Fuel`, `DG`, `VSI`), exterior windshield rain streaks when `WET > 55%`, moving counter-trim yoke, 3-lever notched throttle quadrant (`THR/MIX/FLP`), `2W/2R` PAPI lights, and physics-exact accelerated stall `Crash Audit`.
- **20 Clean Single-Job ES Modules (`0` lines truncated in `dossier.json`):** `aircraft-fleet.js`, `flight-physics.js`, `weather-seeding.js`, `fire-sim.js`, `fuel-range.js`, `landing-audit.js`, `sortie-atlas.js`, `missions.js`, `terrain-mesh.js`, `dam-watershed.js`, `runway-airfield.js`, `sky-clouds.js`, `aircraft-model.js`, `fire-vfx.js`, `instruments-hud.js`, `audio.js`, `input.js`, `main.js`.

## Controls
- `Enter`: Launch Sortie · `T`: Open 216-Flight Sortie Atlas
- `W/S` or `Up/Down`: Pitch · `A/D` or `Left/Right`: Bank / Roll · `Q/E`: Rudder
- `Shift/Ctrl` or Wheel: Throttle · `F`: Flaps (`0%`/`50%`) · `Space`/Click: Silver-Iodide Flare
- `C`: Chase / Live 3D Cockpit · `1`/`2`/`3`: Switch Aircraft · `R`: Restart · `P`/`Esc`: Pause · `M`: Mute · `V`: Shake

## Local Run & Packaging
```bash
node serve.ts
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
