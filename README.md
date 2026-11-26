# elang-ridge-run

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/ariefkurniax/elang-ridge-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/ariefkurniax/elang-ridge-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

Elang Ridge Run is an original flight game: fly a small mail plane in chase view
over a volcanic island chain, thread the gold rings, mind your fuel, and bring
her home onto the lit coastal runway. Three missions, a live HUD with a working
attitude indicator, throttle and turn discipline that actually matters, and
synthesised engine audio — all offline, no network, no libraries.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. Or open `game/index.html`
directly — the game loads nothing from the network.

To build the judged artifact the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

## How to fly

- **Arrow keys** — pitch and bank (bank to turn)
- **W / S** or **Q / E** — throttle up / down
- **G** — landing gear down / up (land with it down)
- **P** — pause, **R** — restart, **M** — mute
- **Mouse** — move to steer, click to start / confirm
- **1 / 2 / 3** — pick a mission on the title screen

## Missions

1. **Ring Run** — thread 8 gold rings over the ridge, then land on the coastal strip.
2. **Island Courier** — pick up the parcel ring at Pulau Api, deliver it to Pulau
   Karang, then land. Tighter fuel, so throttle discipline pays.
3. **Storm Rescue** — 6 rings in gusting wind and rain, against the clock.

Score: 500 per ring, a soft-landing bonus up to 2,000, and a time bonus.
Crash into a ridge, ditch in the sea, run dry, or slam the runway and the
sortie is over.

## Layout

- `main.ts` — the entrypoint: stages `game/` and `screenshots/` and seals the dossier.
- `vendor/makefun-game.ts` — make.fun's dossier library, vendored from the kit.
- `game/` — the playable game as static files: `index.html` plus `src/` modules.
- `game/src/config.js` — constants, palette and the three missions.
- `game/src/random.js` — the seeded random generator.
- `game/src/terrain.js` — ridges, islands, sea and ring layout.
- `game/src/physics.js` — the flight model, collisions and landings.
- `game/src/render.js` — sky, terrain, aircraft, rings, runway and HUD.
- `game/src/audio.js` — synthesised engine, wind and chime audio.
- `game/src/input.js` — keyboard and mouse.
- `game/src/shots.js` — deterministic scenes for the screenshots.
- `game/src/main.js` — the loop, screens and mission flow.
- `screenshots/` — three real renders of the game's own code.
- `shots.json` — which `?shot=` scene each screenshot is.

---

<sub>Entered on [make.fun](https://make.fun/?ref=328ceq62&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
