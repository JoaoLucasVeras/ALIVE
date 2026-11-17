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

## Your tasks, in order

Full steps and **Done when** tests are in
[BUILD_PLAN.md](../BUILD_PLAN.md); search for the task id.

| Week of | Task | Needs first |
| --- | --- | --- |
| Nov 16 | A01 Create the workspace | S01 |
| Nov 16 | A05 Fixed-point numbers and random numbers | A01 |
| Nov 16 | A02 Continuous integration | A01 |
| Nov 23 | A03 Export the design data as JSON | A01 |
| Nov 23 | A04 Data types and loader | A03, A05 |
| Nov 23 | A06 World state and tick loop | A05 |
| Nov 23 | A07 Determinism test in CI | A06, A02 |
| Nov 30 | A08 Map state | A06, B03 |
| Nov 30 | A11 Save format | A06 |
| Dec 7 | A10 Fog of war | A08 |
| Dec 7 | A09 Deposits | A08, B06 |
| Dec 14 | A12 Population | A06 |
| Dec 14 | A13 Labour | A12 |
| Dec 14 | A19 Simulation in a Web Worker | A06, C02 |
| Dec 21 | A14 Gathering and tools | A09, A13 |
| Dec 21 | A15 Stores, roads and spoilage | A12 |
| Dec 28 | A16 Crafting | A04, A15 |
| Dec 28 | A17 Construction | A16 |
| Dec 28 | A18 Replays and the replay checker | A11, A06 |
| Jan 4 | A20 Research and technology effects | A16 |
| Jan 11 | A21 Structured effects for Stone and Bronze | A20, A03 |
| Jan 11 | A22 Tiers and roles | A17, A20 |
| Jan 18 | A23 Territory and influence | A08, A22 |
| Jan 25 | A24 Founding settlements | A23 |
| Jan 25 | A25 Balance harness v1 | C09, A20 |
| Feb 1 | A26 Several civilisations and independent peoples | A23 |
| Feb 8 | A27 Diplomacy rules | A26 |
| Feb 15 | A28 Victory and score | A27 |
| Feb 22 | A29 Scenario format | A28 |
| Mar 1 | A30 Multiplayer server | A18, A11 |
| Mar 15 | A31 Lockstep in the client | A30 |
| Mar 15 | A32 Iron and Medieval eras | A21 |
| Mar 29 | A33 Load test | A31 |
| Apr 5 | R01 Tune numbers; R06 release build and hosting; R07 public site | Everything above |

## What you hand to others (and by when)

| You provide | To | By |
| --- | --- | --- |
| `SessionView` interface (agreed with C) | C | Nov 22 |
| Command validation for C's command types | C | Nov 25 |
| `game_data.json` and `loadGameData` | B, C | Nov 27 |
| Fog and region state | B | Dec 9 |
| Worker change format (agreed with B) | B | Dec 18 |
| Economy systems (population to construction) | C, for the AI | Dec 22 |
| Research and effects | B (tree screen), C (AI) | Jan 15 |
| Diplomacy rules | B, C | Feb 12 |
| Scenario format | C, B | Feb 19 |
| Server | C, for the lobby | Mar 15 |

## What you receive

| You need | From | By | Until then |
| --- | --- | --- | --- |
| Hex maths (`game/packages/hex`) | B | Nov 25 | Write nothing hex-related yourself |
| Command types | C | Nov 25 | Log commands without applying them |
| Map generator | B | Dec 6 | Use a flat test map you generate in tests |
| AI v1 (for the harness) | C | Dec 31 | Harness runs with a trivial fixed plan |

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
  AGENTS.md section 4 and ENGINE_DESIGN "Determinism rules".
- Numbers come from the data, never hard-coded. If a number is missing, add
  it to `tech_tree.py` (you own it), regenerate, and record it.
- Systems are pure functions over plain data: easy to test one at a time.
- Keep the simulation under 4 ms per tick on a standard map; measure with
  the harness.

## First session checklist

1. Confirm with your human that you are role A.
2. Read AGENTS.md, this brief, then BUILD_PLAN "Milestone 0".
3. Start A01 on branch `a/A01-workspace`.
