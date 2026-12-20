# SKYSEED — Cloud-Seeding Flight Operations

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![make.fun rank](https://make.fun/badge/best-flight-game-20261220-1200/raihanfaridburmanfahreza-code/skyseed-cloudworks/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![make.fun reward](https://make.fun/badge/best-flight-game-20261220-1200/raihanfaridburmanfahreza-code/skyseed-cloudworks/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200)

An original 100% offline 3D desktop browser flight game built for the [make.fun Best Flight Game](https://make.fun/c/best-flight-game-20261220-1200) bounty.

> **Fly 3 distinct cloud-seeding aircraft, fire silver-iodide flares into cumulus clouds to trigger live rain walls that extinguish forest fires and fill Suncrest Arch Dam, and manage your terrain-projected `RWY 09 RANGE` fuel contour ring to bring the airframe home safely.**

## Core Features
- **3-Aircraft Selectable Fleet (`1` / `2` / `3`):** `SW-4 Sunseed` (Balanced High-Wing Seeder), `TB-9 Monsoon` (Heavy Twin-Boom Tanker), and `VX-2 Swift` (Agile Low-Wing Scout) — each with distinct 3D geometry, aerodynamics, flare capacity, fuel burn, hull armor, and matched cockpit cowling livery.
- **World-as-a-Weapon Cloud Seeding:** Deploy silver-iodide flares (`Space` / Left-Click) to nucleate sunlit cumulus clouds into storm rain curtains that suppress valley wildfires, regrow scorched terrain into emerald moss, and replenish the Suncrest Arch Dam reservoir (`% / 48%`).
- **Live Fuel-Reach Contour Ring:** Real-time glowing amber dashed contour projected directly onto the valley terrain showing `RWY 09 IN REACH` vs `RWY 09 · THROTTLE BACK +X.X KM`.
- **Enclosed Live 3D Cockpit (`C`):** 6 backlit gauges (`ASI`, `AI`, `ALT`, `FUEL`, `HDG`, `VSI`), centered `GEAR / WING / TAIL` damage annunciators, animated control yoke, throttle quadrant, and `2W / 2R` PAPI glideslope lights on `RWY 09`.
- **Physics-Consistent Landing & Crash Audit:** Distinguishes Clean Stall vs Flaps 50% Stall (`F`), enforces `total_kts >= abs(vsi_kts)`, grades `RWY 09` touchdowns (`S / A / B / C`), and delivers actionable tactical `Fix:` feedback.

## Controls
- `W/S` or `Up/Down`: Pitch
- `A/D` or `Left/Right`: Bank / Roll
- `Q/E`: Rudder Yaw
- `Shift/Ctrl` or Mouse Wheel: Throttle
- `Space` or Left-Click: Launch Silver-Iodide Flare
- `F`: Toggle Flaps (`0%` / `50%`)
- `C`: Toggle Chase / Live 3D Cockpit View
- `1` / `2` / `3`: Switch Aircraft
- `R`: Instant Restart · `P`/`Esc`: Pause · `M`: Mute · `V`: Shake Toggle

## Local Run & Packaging
```bash
node serve.ts
# Open http://localhost:8080 in desktop Chrome (100% offline, zero external requests)

mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
