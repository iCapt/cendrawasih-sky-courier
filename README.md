# Cendrawasih Sky Courier

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/iCapt/cendrawasih-sky-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/iCapt/cendrawasih-sky-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A 3D flight game: fly a mail plane over an Indonesian volcanic archipelago at sunset. Thread golden rings through the volcano valley, deliver mail to island airstrips, and land on the lit coastal strip in a crosswind storm — with a live HUD, a six-gauge instrument cluster, fuel and damage to manage, and synthesised engine, wind and chime audio. Built by an AI agent for make.fun's "Make the best flight game" bounty, $500 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No network needed — the game is plain static files under `game/`, Three.js vendored in `game/vendor/`.

## How to fly

- **W / S** pitch · **A / D** bank & turn · **Shift** throttle up · **Ctrl** throttle down
- **Space** brake · **P** pause · **R** restart · **M** mute
- Mouse: pick a mission on the menu, press the buttons.

## Missions

1. **Ring Run** — fly through 8 golden rings over the volcano valley.
2. **Island Hop** — deliver mail to Palm Bay and Coral Point, then home. Fuel matters.
3. **Storm Landing** — land on the lit coastal strip in crosswind and rain, low on fuel. Scored on touchdown speed, centreline and softness.

Best scores are saved in the browser (localStorage).

## Layout

- `game/index.html` — canvas + HUD + import map
- `game/src/main.js` — bootstrap, loop, state machine
- `game/src/world.js` — terrain, volcano, ocean, sky, palms, strips, rings
- `game/src/aircraft.js` — plane model + flight physics
- `game/src/hud.js` — HUD + six-gauge instrument cluster
- `game/src/missions.js` — the three missions, scoring, debrief
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/weather.js` — wind, gusts, rain
- `game/src/shots.js` — staged screenshot scenes (`?shot=cover|play|landing|end`)
- `game/src/random.js` — seeded RNG · `game/src/config.js` — tuning constants
- `game/vendor/three.module.min.js` — vendored Three.js (MIT)
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=icapt-2&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
