# Ember Labyrinth

[![make.fun · best-maze-game](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/mhmdrizzzki/maze-game-bigmok/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/mhmdrizzzki/maze-game-bigmok/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

An entry for make.fun's **best maze game** bounty — [bounty page](https://make.fun/bounty/best-maze-game-20261212-1200).

**Ember Labyrinth** is a lantern-lit maze you play in a desktop browser. Walk with
`W A S D` or the arrow keys, or click a tile to send the explorer there. The map
fills in as you go, the trail glows behind you, and the run is timed and counted:
each stage asks you to gather every **ember key** before the burning gate will open.

Play it:

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Hand it in (writes `out/dossier.json` beside the copied game):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/` — the whole static game, no build step. `game/index.html` and the ES
  modules under `game/src/` (`maze.js`, `fog.js`, `player.js`, `render.js`,
  `hud.js`, `input.js`, `config.js`, `rng.js`, `main.js`).
- `screenshots/` — four real renders of the game (the first is the cover).
- `main.ts` — the program that hands the game in, using the kit's
  `vendor/makefun-game.ts`.

MIT licensed. See `LICENSE`.
