# Role A: simulation

Read [AGENTS.md](../../AGENTS.md) first. This brief tells person A (and
their AI agent) exactly what A builds.

## Your job in one paragraph

You build the part of the game that decides what happens: the design data
pipeline, the deterministic simulation (world state, tick loop, economy,
population, research, territory, diplomacy, victory), saves and replays, the
Web Worker that runs the simulation in the browser, the multiplayer server,
and the balance harness that tunes the numbers. Your code must give exactly
the same result on every machine. Everyone else depends on you, so protect
the critical path first.

## You own

- `docs/design/tech_tree.py` and everything it generates
- `game/package.json`, `game/tsconfig.base.json`, lint and test config,
  `.github/workflows/game.yml`
- `game/packages/data`
- `game/packages/sim` **except** `game/packages/sim/src/ai` (person C)
- `game/packages/net`, `game/apps/server`
- `game/apps/client/src/session` (the worker host and state feed)
- `game/tools`

## Not yours (ask the owner)

- `game/packages/hex`, `game/packages/mapgen`, `game/apps/client/src/render`
  → person B
- `game/packages/sim/src/ai`, `game/apps/client/src/ui`, `game/content` →
  person C
- The old Python sandbox in `src/alive/` → nobody changes it

## Your tasks

The tasks, their order and what each needs first are in the
[build order](../BUILD_PLAN.md#build-order). One person builds all of them, so there are no
hand-offs or dates (changed 2026-12-21).

## The documents you need most

- [ENGINE_DESIGN.md](../ENGINE_DESIGN.md): "The simulation" (time,
  determinism rules, world state, systems in order, technology effects),
  "Commands", "Multiplayer", "Saves and replays", "Performance budget",
  "Testing".
- [TECH_TREE.md](../TECH_TREE.md): "Default numbers" (every rate your
  systems use) and the goods and technology tables.
- [GAME_VISION.md](../GAME_VISION.md): "How settlements grow", "How
  territory spreads", "Diplomacy and pressure", "Ways to win".

## Rules that matter most for you

- Determinism is your responsibility above all. Follow the rules in
  AGENTS.md section 5 and ENGINE_DESIGN "Determinism rules".
- Numbers come from the data, never hard-coded. If a number is missing, add
  it to `tech_tree.py` (you own it), regenerate, and record it.
- Systems are pure functions over plain data: easy to test one at a time.
- Keep the simulation under 4 ms per tick on a standard map; measure with
  the harness.
