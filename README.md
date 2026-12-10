# Five 3D worlds, one browser

Five original games in five genres, built with [three.js](https://threejs.org/) and an AI coding agent. No game engine and no installs.

## ▶ [Play them now](https://mynameisbbb.github.io/all-threejs-game/)

Works with a keyboard or touch.

| | |
|---|---|
| **[Neon Rush](https://mynameisbbb.github.io/all-threejs-game/games/neon-rush/)** · Endless runner<br>![Neon Rush](docs/screenshots/neon-rush.png)<br>Dodge through a tunnel of light and swap phase colour to pass the gates. | **[Crystal Keep](https://mynameisbbb.github.io/all-threejs-game/games/crystal-keep/)** · Tower defense<br>![Crystal Keep](docs/screenshots/crystal-keep.png)<br>Your towers are the maze. Combine elements to survive 10 waves. |
| **[Pocket Drift](https://mynameisbbb.github.io/all-threejs-game/games/pocket-drift/)** · Racing<br>![Pocket Drift](docs/screenshots/pocket-drift.png)<br>Drift toy cars around a giant desk and release to boost. | **[Sky Isles](https://mynameisbbb.github.io/all-threejs-game/games/sky-isles/)** · 3D platformer<br>![Sky Isles](docs/screenshots/sky-isles.png)<br>Jump and glide across floating isles to wake a lighthouse. |
| **[Glow Cave](https://mynameisbbb.github.io/all-threejs-game/games/glow-cave/)** · Light puzzle<br>![Glow Cave](docs/screenshots/glow-cave.png)<br>The colour of your light changes what you can walk on. | |

## Under the hood

- **One shared core** (`packages/core`) handles menus, HUD, pause, restart, input, synthesised audio and error screens for all five games.
- **Rules are separate from rendering.** Each game's `sim/` runs without a browser, on a fixed timestep with seeded randomness.
- **The games are checked by playing them.** Bots finish the runner, tower defense, race and platformer, and a solver proves every puzzle level can be solved.
- **Automated browser tests** cover desktop and phone viewports, screenshot comparison, draw-call budgets and restart memory leaks.
- **Small downloads:** about 155 KB of gzipped JavaScript per game. All models and sounds are made in code.

## How AI was used

The code was written by an AI coding agent (Claude) from my direction. The process is in the repo: a [plan](docs/PLAN.md), a requirements document and milestones for each game, and the [test strategy](docs/TESTING.md). Those documents are in Thai.

This is a first playable release. Each game has more content planned.

## Run locally

```bash
npm install
npm run dev                       # then open the printed URL
npm run check                     # type check, unit and simulation tests
npx playwright install chromium   # once, before the browser tests
npm run test:e2e
```

## Documents

[Architecture](docs/ARCHITECTURE.md) · [Credits](CREDITS.md) · PRDs: [Neon Rush](games/neon-rush/PRD.md), [Crystal Keep](games/crystal-keep/PRD.md), [Pocket Drift](games/pocket-drift/PRD.md), [Sky Isles](games/sky-isles/PRD.md), [Glow Cave](games/glow-cave/PRD.md)
