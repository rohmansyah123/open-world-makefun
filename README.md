# Senja Archipelago

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/rohmansyah123/open-world-makefun/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/rohmansyah123/open-world-makefun/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Five island villages. One bicycle. One little boat. Eight parcels due before dark.**

Senja Archipelago is an original top-down open-world courier game that runs
entirely in the browser. You are the evening courier for a chain of island
villages — Laras Bay, Tanjung Market, Karang Light, Bukit Pines and Senja
Port — connected by plank bridges, a stone causeway and open water. Collect
parcels from named villagers (smoked fish, lamp oil, a tide chart, a kite
shaped like a gull…), carry them across the archipelago however you like,
and hand them over before the speed bonus fades. The sun sets as you ride:
golden hour gives way to lamplit dusk, the lighthouse beam starts sweeping,
fireflies come out, and now and then rain rolls in off the strait.

## How to play

Open `game/index.html` through any static file server, for example:

```sh
python3 -m http.server --directory game 8080
# then visit http://localhost:8080
```

Press **Enter** (or click) to start the evening round in Laras Bay. Follow
the golden compass arrow and the dashed route on the minimap to the person
with your next parcel, press **E** to collect it, then cross the islands —
on foot, by bicycle over the bridges, or by boat from the docks — and press
**E** again to deliver. Faster deliveries earn a speed bonus; reputation
adds a tip. Finish all eight deliveries for the completion screen and your
courier rank.

### Controls

| Input | Action |
| --- | --- |
| **WASD / Arrow keys** | Walk, ride and sail |
| **E** | Collect / deliver a parcel · mount the bicycle · board or dock the boat · chat |
| **Shift** | Sprint (drains stamina) |
| **B** | Ring the bicycle / harbour bell — villagers wave back |
| **Q** | Courier's ledger (quest log) |
| **Tab** | Big map — click it to set a waypoint |
| **Mouse** | Click the minimap to set a waypoint; click villagers and landmarks for info |
| **M** | Mute / unmute |
| **P** | Pause |
| **Shift+R** | Restart the evening |

## Features

- **A real open world** — a 4800×3600 scrolling archipelago with five named
  villages, two uninhabited islets, forests, a snow-capped mountain ridge,
  a waterfall, roads, bridges, docks, market stalls and a working
  lighthouse. Everything is drawn with canvas shapes; there are no image,
  font or audio files and the game makes no network requests.
- **Three ways to travel** — walk and sprint with a stamina bar, ride the
  bicycle (fastest on roads and bridges), or sail the boat (water only —
  bridges block it, docks are where you land). Terrain rules are real:
  feet and wheels need land, the boat needs open water.
- **A chained delivery story** — eight parcels link twelve named villagers
  across all five villages, each with a note, a par time, a fading speed
  bonus and a reputation tip. A quest tracker, compass and minimap route
  keep the next objective clear without removing the joy of shortcuts.
- **Living villages** — villagers wander their greens, face you as you
  pass, and gossip in speech bubbles; houses light their windows at dusk,
  chimneys smoke, market awnings stripe the square, and discovering a
  village or landmark earns reputation.
- **Day-night cycle and weather** — the clock runs from late afternoon
  through golden hour into lamplit night, with a sunset grade, lighthouse
  beam, fireflies and drifting leaves; rain arrives with thunder and
  splash rings, then passes.
- **Collectibles** — 48 shells along the shorelines and 24 fallen stars
  hidden inland pay coins and reputation.
- **Synthesised sound** — a soft pentatonic pad with harbour echo, bicycle
  bell, splashes, pickup chimes and delivery fanfares, all from WebAudio
  oscillators. **M** mutes.
- **Deterministic worlds and screenshots** — `?seed=N` rebuilds the same
  archipelago every time, and `?shot=start|play|end&seed=1` stages the
  title, a mid-delivery golden-hour scene, and the completion screen for
  reproducible screenshots (see `shots.json`).

## Project layout

- `game/index.html` — page shell and styles
- `game/src/util.js` — seeded RNG, math, colour ramps, canvas helpers
- `game/src/world.js` — islands, villages, bridges, docks, terrain rules, generation
- `game/src/audio.js` — WebAudio music and sound effects
- `game/src/quests.js` — villagers, the eight deliveries, scoring
- `game/src/entities.js` — player movement, NPCs, particles, clock, weather
- `game/src/render.js` — the whole scene, drawn with canvas shapes
- `game/src/hud.js` — minimap, compass, tracker, overlays and screens
- `game/src/main.js` — game loop, input, interactions, screenshot staging
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`

## Licence

MIT — see `LICENSE`. The name, villages, villagers, parcels, art and music
are original to this game.
