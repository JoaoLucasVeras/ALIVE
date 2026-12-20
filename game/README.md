# ALIVE, the game

The real-time civilization-building browser game. The design is in
[`docs/`](../docs/GAME_VISION.md); the tasks are in
[BUILD_PLAN.md](../docs/BUILD_PLAN.md).

## Install

You need [Node.js 22](https://nodejs.org/) (22.11 or newer).

```
cd game
npm install
```

## Commands

Run these inside `game/`.

| Command               | What it does                                                                        |
| --------------------- | ----------------------------------------------------------------------------------- |
| `npm test`            | Runs every test once                                                                |
| `npm run test:watch`  | Runs tests again as you edit                                                        |
| `npm run lint`        | Checks code rules and formatting                                                    |
| `npm run format`      | Fixes formatting                                                                    |
| `npm run typecheck`   | Checks types in every package                                                       |
| `npm run determinism` | Plays a fixed game and checks it ends exactly as expected                           |
| `npm run build`       | Builds every package that has a build step (none yet)                               |
| `npm run dev`         | Will open the game in a browser. Only prints a message until task B01 adds the page |

Lint, type check and tests must all pass before a task is done.

## Folders

| Folder            | What it holds                                    |
| ----------------- | ------------------------------------------------ |
| `packages/data`   | Design data, its types and its loader            |
| `packages/sim`    | The simulation and the civilisation AI           |
| `packages/hex`    | Hex grid maths                                   |
| `packages/mapgen` | Map generator                                    |
| `packages/net`    | Multiplayer messages                             |
| `apps/client`     | The map and interface, in the browser            |
| `apps/server`     | The multiplayer server                           |
| `tools`           | Headless runner, balance harness, replay checker |
| `test`            | Tests of the workspace itself                    |

Import a package by name, for example `import { ... } from '@alive/hex'`.

## Code that must repeat exactly

The same seed and commands must give the same game on every computer. In
`sim`, `mapgen` and `hex`, lint rejects `Math.random`, `Date`, timers and other
outside input. The full rules are in
[ENGINE_DESIGN.md](../docs/ENGINE_DESIGN.md#determinism-rules).

Amounts use fixed-point numbers (`fx(1.5)` is stored as 1500), and luck comes from the
seeded streams in `world.rng`. `hashWorld` gives a fingerprint of the whole state, and refuses
fractions and unsorted tables.

### The same-result test

`npm run determinism` plays a fixed game of 100 days and compares its fingerprint for every day
with `tools/determinism.golden.json`. GitHub runs it on Windows and Linux.

If it fails and you did not mean to change the simulation, you have found a bug: the message
names the first day that differs. If you did mean to change it:

1. Run `npm run determinism -- --update`.
2. Commit the new `determinism.golden.json` together with the change, and say in the commit
   message why the result changed.

## Versions

Versions are pinned exactly. Vite 6, Vitest 4 and ESLint 9 are used because the
next major versions need a newer Node.js than 22.11.
