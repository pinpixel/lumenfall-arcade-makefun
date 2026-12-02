# lumenfall-arcade-makefun

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/pinpixel/lumenfall-arcade-makefun/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/pinpixel/lumenfall-arcade-makefun/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

LUMENFALL is an original arcade shooter: pilot the last lightship against the shardstorm. Shatter crystal shards, weavers, splitters and bulwarks across escalating waves, catch golden motes and chain kills into a combo multiplier up to ×9, grab Tri-Blaster, Rapid Fire, Aegis Shield and spare-hull power-ups, and every fourth wave break the Hollow Star — a boss that answers with radial ember barrages and aimed shots. Score at the top, hull lives in the corner, wave counter, boss gauge, pause, synthesized WebAudio music and effects, and a game-over screen with the final score. The game is plain static files under `game/` (canvas, no library, no network), played with WASD/arrows/mouse and Space; `main.ts` hands it in by copying `game/` and `screenshots/` to the output directory and writing the dossier.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. To hand the entry in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=70ch7zys&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
