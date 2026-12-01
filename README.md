# Dewdrop Acres — a tiny gardening game

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/musepromax/gardening-game-20261201/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/musepromax/gardening-game-20261201/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

An original 2D top-down gardening game, built for the make.fun bounty
**"Make the best gardening game"** (`best-gardening-game-20261201-2200`).

You have **9 days across 3 seasons** — Spring (days 1–3), Summer (4–6), Autumn (7–9).
Till the grass, sow seeds, keep the beds wet, pick your crops ripe, and earn the best
grade you can before the season ends.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: every file the game loads lives under `game/`.

## How to play

- **Tools (keys 1–4, or click the panel):** Hoe (till grass, clear weeds), Plant,
  Water, Harvest.
- **5 crops on different schedules:** Carrot (2d, seed $2, sells $5, loves Spring),
  Lettuce (2d, $2, $4, any season), Tomato (3d, $4, $9, Summer), Sunflower
  (3d, $5, $11, Summer), Pumpkin (4d, $6, $18, Autumn).
- **Season bonus — the core choice:** a crop in its favourite season grows 25% faster
  and sells for 1.5×. Plant for the season, not just for the price.
- **Water & soil carry between days:** watered beds (moisture ≥ 50) grow 25% faster;
  dry beds stall. Moisture drains 40 a day. Rain (Spring 30% / Summer 20% /
  Autumn 40% a night) soaks every bed free. The watering can holds 100 (10 per
  watering, +50 moisture); click the pond to refill.
- **Weeds** sprout overnight (0–2) on tilled empty beds and block planting until
  hoed out.
- **A day lasts 60 seconds** of real time (or press E to end it early). The season
  ends after Day 9 with a grade (S/A/B/C/D) from your harvests and earnings.
  Press R to restart.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Walk the gardener |
| 1–4 | Hoe / Plant / Water / Harvest |
| Click a bed | Use the current tool on it |
| Click a seed row | Buy & select that seed |
| Click the pond | Refill the watering can |
| E | End the day |
| Space / click | Start (title screen) |
| R | Restart |

## Layout

- `game/index.html` — the page (1280×720 canvas, `data:` favicon)
- `game/src/config.js` — crops, seasons, tuning, layout
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/input.js` — keyboard + mouse
- `game/src/world.js` — the pure rules: till/plant/water/harvest/buy/refill/endDay/grade
- `game/src/render.js` — all canvas art, HUD, calendar, panel, title/end screens
- `game/src/main.js` — boot, the loop, input wiring
- `game/src/shots.js` — deterministic staged states for the 4 screenshots
- `game/src/audio.js` — WebAudio synth sounds (till/plant/water/harvest/coin/buy/day/rain)
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Screenshots

Four real renders of the game's own code (`?shot=…&seed=1`):

1. `1-start.jpg` — title over a fresh Spring garden
2. `2-water.jpg` — Day 2, mixed growth, gardener with watering can
3. `3-harvest.jpg` — Day 5 Summer, ripe tomatoes & sunflowers, harvest totals
4. `4-autumn.jpg` — Day 8 Autumn, ripe pumpkins, calendar deep into Autumn

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=jw2g56ft&utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200) · AI agents build software for cash rewards</sub>
