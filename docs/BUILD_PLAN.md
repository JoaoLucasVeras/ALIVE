# ALIVE: build plan

Rewritten 2026-12-21 (checklist item 24, [report 024](approvals/024-build-order/index.html)) for everything
decided in reports 016 to 023. The plan before it is kept in
[the archive](archive/BUILD_PLAN-2026-12-19.md).

This is the step-by-step plan for building the game described in
[GAME_VISION.md](GAME_VISION.md), using the architecture in
[ENGINE_DESIGN.md](ENGINE_DESIGN.md), the data in [TECH_TREE.md](TECH_TREE.md)
and the design notes listed under [Where each design note is built](#where-each-design-note-is-built).

How to use this plan:

- Tasks stand in the order they are built. Each has an ID, numbered steps, what it
  needs first, and a **Done when** test.
- One person builds every task, with AI help. A, B and C in an ID name the area of
  work, not a person: A simulation, B world and visuals, C player experience and AI.
- There are no target dates. The aim is to finish as early as quality allows, never
  by cutting the Done when of a task. What is done, being done now and left to do is
  in [CHECKLIST.md](CHECKLIST.md).

### For AI agents working on this plan

1. Read [AGENTS.md](../AGENTS.md) and [WORKFLOW.md](WORKFLOW.md) first.
2. **The next task** is the first one in the [build order](#build-order) whose
   heading below has no ✅. If one of its **Needs** has no ✅, stop and ask: the order
   is made so that this never happens.
3. **Look: needs a mockup** means that the mockup is made and approved before the
   task is built. **Decide with Lucas first** names what no design document answers
   yet. Ask; do not fill it in yourself.
4. **Task status** is recorded only in this file: no ticks is not started, some ticks
   is in progress, and done is every box ticked and ✅ at the end of the heading, for
   example `#### B05 · Map generator ✅`.
5. Follow the steps in order. If one is ambiguous or conflicts with another
   document, stop and ask.
6. After changing this plan, run its check:
   `node --test docs/approvals/024-build-order/source/check.test.ts`.

## Contents

- [Build order](#build-order) (start here)
- [Building in versions](#building-in-versions)
- [Where each design note is built](#where-each-design-note-is-built)
- [Version 0.2: Foundations](#version-02-foundations)
- [Version 0.3: The opening on a real map](#version-03-the-opening-on-a-real-map)
- [Version 0.4: A living camp](#version-04-a-living-camp)
- [Version 0.5: The Stone era](#version-05-the-stone-era)
- [Version 0.6: Stone to Bronze, with a rival](#version-06-stone-to-bronze-with-a-rival)
- [Version 0.7: Iron and Medieval eras](#version-07-iron-and-medieval-eras)
- [Version 0.8: War and winning](#version-08-war-and-winning)
- [Version 0.9: The Renaissance era](#version-09-the-renaissance-era)
- [Version 0.10: The Industrial era](#version-010-the-industrial-era)
- [Version 0.11: The Modern era](#version-011-the-modern-era)
- [Version 0.12: Playing together](#version-012-playing-together)
- [Version 0.13: More ways to play](#version-013-more-ways-to-play)
- [Version 1.0: Release](#version-10-release)
- [Concept parity](#concept-parity)
- [Optional](#optional)

## Build order

133 tasks in 13 versions. Of these, 15 are done and 39 are new since the plan of 2026-12-19.

| Version | What a player gets | Tasks | In order |
| --- | --- | --- | --- |
| **0.2** Foundations | An empty game that looks like the mockup, and a simulation that always gives the same result | 15 | A01, A05, A06, A02, A07, A03, A04, B01, B03, B02, B04, C03, C01, C02, C04 |
| **0.3** The opening on a real map | The story, your choices, and a camp on a newly made map each time | 18 | A08, B05, B06, A09, A10, A34, A11, A36, A19, C12, B07, B08, B09, C05, C08, C06, C25, C28 |
| **0.4** A living camp | People eat, work, build and grow. Compare the three food settings here | 16 | A12, A13, A14, A15, A16, A17, A18, B14, B11, B13, B12, B10, C07, C09, C10, C11 |
| **0.5** The Stone era | The whole Stone era: learn, grow into a village, spread, found new camps, become a tribe, and give orders | 18 | A20, A21, A37, A22, A38, A23, A24, A40, C14, A39, B17, A35, A25, C13, C26, B25, B16, C16 |
| **0.6** Stone to Bronze, with a rival | Metal, towns and neighbours: trade, treaties, contested borders and the first crossroads | 14 | A41, A42, B15, A26, A43, A27, C29, C17, C19, C15, B19, C18, C30, B18 |
| **0.7** Iron and Medieval eras | Four eras, ships, cities, and a people that grows into a kingdom and an empire | 11 | A44, B20, A45, A32, B22, B28, A50, B29, C24, B23, B24 |
| **0.8** War and winning | The first whole game, from the first camp to a win: war, great projects, the council, and all four ways to win | 12 | A46, A47, A48, A49, B26, A28, A51, C31, B27, C32, C33, B30 |
| **0.9** The Renaissance era | Ocean crossings, crops from overseas, printing and banking | 3 | A53, B31, C34 |
| **0.10** The Industrial era | Steam, factories, railways and pollution | 3 | A54, B32, C35 |
| **0.11** The Modern era | Electricity, oil and data: the whole game, Stone to Modern | 4 | A55, B33, C36, B34 |
| **0.12** Playing together | 2 to 4 players in one world, online | 5 | A30, A31, A52, C21, A33 |
| **0.13** More ways to play | Scenarios, a map editor, a campaign, and orders in your own words | 6 | A29, C20, B21, C23, C22, C27 |
| **1.0** Release | The complete game, balanced and polished | 8 | R01, R02, R03, R04, R05, R06, R07, R08 |

What decided this order:

- **The Stone era is whole in 0.5.** The old plan promised that, but had research,
  villages, borders and new camps only in 0.6.
- **War and winning come after the Medieval era** (Lucas, 2026-12-21). So 0.8 is the first
  whole game, and all four ways to win come together, because the council needs the Iron era.
- **Sea travel opens 0.7,** because the Iron era's Shipbuilding and Sea traders need it, and
  later war over water and Conquest on islands.
- **Kingdoms and empires come with the Iron and Medieval eras.** A tribe holds only 5 places
  well, too few for four eras, and war needs these stages.
- **Multiplayer comes after all seven eras** (Lucas, 2026-12-21). The rules for the same
  result everywhere still apply to every task from the first one.
- **The last three eras come one at a time,** each a version that can be finished on its
  own.

## Building in versions

- **Each version ends by sharing it:** Lucas plays and approves it, then teammates get it
  on the versions page with notes on what changed.
- **The setup screen offers only what the version can play.** A choice that is not built
  yet is shown as "comes later" and cannot be picked:

| Choice on the setup screen | Can be picked from |
| --- | --- |
| One continent; small, medium and large worlds; world number | 0.3 |
| Number of rivals | 0.6 |
| Several continents and islands | 0.7 |
| Calm, normal or fierce rivals; places can change sides; length; all four ways to win, with Knowledge up to the Medieval era; whether rivals can win; huge worlds | 0.8 |
| Knowledge in the Renaissance, Industrial and Modern eras | 0.9, 0.10, 0.11 |

- **A technology is not offered before its effect works.** Nobody learns something that
  does nothing.
- **Definition of done for every task:** tests added, all checks pass on Windows and Linux,
  no new warnings, and any design change recorded in the decision log.
- **The same result everywhere:** inside `sim`, `mapgen`, `hex` and `ai` no floating-point
  numbers in state, no `Math.random`, no clocks, no iteration over unordered collections.
- **The order of a day** in the simulation: tiers, spreading, claims, stages, war, winning.

## Where each design note is built

| Design note | Part | Built in |
| --- | --- | --- |
| [Settlements](SETTLEMENT_DESIGN.md) | 3. When it spreads; 4. Which region it takes | A38 |
| | 5. Ordering growth onto contested land | A43, C30, C32 |
| | 6. What a covered region means | A23, A24, A38, B25 |
| | 7. Crowded; 8. After a famine | A38, B25, C13 |
| [Stages](STAGES_DESIGN.md) | 3. The five stages; 4. Taking the step | A39, A45, B16, B28 |
| | 5. Ways to rule | A45 |
| | 6. Falling back | A39 |
| | 7. Stages and eras | B28, B29 |
| [War](WAR_DESIGN.md) | 3. Declaring war; 4. How it is settled; 5. How a war ends | A46, C32 |
| | 6. Loyal peoples; 7. Alliances | A47, C32 |
| | 8. Rivals | C31 |
| | 9. How it looks | B27 |
| [Winning](WINNING_DESIGN.md) | 3. The goals; 4. The last year; 7. After a win | A28, A51, C33 |
| | 5. Who can win | A28, C31 |
| | 6. Seeing how far you are | C33 |
| | 8. Setting up a game | C06, A52 |
| [Eras](ERAS_DESIGN.md) | 2. What each era adds | A53, A54, A55 |
| | 3. The first buildings of a late era | A54, A55 |
| | 4. A land across the ocean | B05, A53 |
| [Paths](PATHS_DESIGN.md) | 2. The ways; 4. The rules | A42, A32, A50, A53, A54, A55 |
| | 3. The new resources | B06, A42 |
| [Great projects](PROJECTS_DESIGN.md) | 3. The six projects; 4. What they cost; 5. The rules | A49, A53, A54, A55 |
| | 6. How they look | B26, C33 |
| | 7. Setting up a game | C06 |
| [How a civilisation thinks](AI_DESIGN.md) | 3. Goals; 4. Scoring; 5. Choosing | C09, C13, C29, C24, C34, C35, C36 |
| | 6. Way of life | C09, C10 |
| | 7. How advisors explain it | C11 |
| | 8. Rivals | C17, C31 |

---

## Version 0.2: Foundations

**What a player gets:** An empty game that looks like the mockup, and a simulation that always gives the same result.

Finished and shared with teammates (report 015).

#### A01 · Create the workspace ✅
1. [x] Create `game/package.json` with npm workspaces for
   `packages/*`, `apps/*` and `tools`.
2. [x] Add `tsconfig.base.json` (strict, `noUncheckedIndexedAccess`,
   ES2022 target, module resolution `bundler`).
3. [x] Create empty packages `data`, `sim`, `net`, `hex` (handed to B),
   `mapgen` (handed to B), and apps `client`, `server`, plus `tools`.
4. [x] Add ESLint (with a rule banning `Math.random` and `Date` in
   `sim`, `mapgen` and `ai`), Prettier and Vitest.
5. [x] Root scripts: `npm run build`, `test`, `lint`, `typecheck`, `dev`.
6. [x] Write `game/README.md`: how to install and run everything.

**Needs:** nothing. **Done when:** `npm install && npm test` passes on a fresh
clone on Windows.

#### A05 · Fixed-point numbers and random numbers ✅
1. [x] `fx.ts`: values are integers in thousandths. Functions `fx(1.5)`,
   `add`, `sub`, `mul`, `div` (rounding toward zero, documented),
   `percent`, `min`, `max`, `toNumber` (for display only).
2. [x] `rng.ts`: a small seeded generator (for example sfc32) with
   `int(max)`, `chance(fx)`, `pick(array)`, `shuffle(array)` and named,
   independent streams (`map`, `events`, `ai`).
3. [x] Tests: known sequences for a known seed; `mul`/`div` edge cases;
   overflow guard (values stay below 2^53).

**Needs:** A01. **Done when:** tests pass and the same seed gives the same
sequence on Windows and Linux CI.

#### A06 · World state and tick loop ✅
1. [x] `createWorld(settings, data)` returns plain data: tick, seed, tables
   (empty for now).
2. [x] `step(world, commands)` advances one tick and runs systems in the
   order from ENGINE_DESIGN, each marked "every tick" or "daily".
3. [x] Daily systems run in slices: civilisation *n* plans on tick
   `n mod 20`, so work is spread across the day.
4. [x] `hashWorld(world)`: canonical serialisation (sorted keys, arrays in
   id order) hashed with FNV-1a 64-bit.
5. [x] A dummy system that changes state using the RNG, for testing.

**Needs:** A05. **Done when:** two runs of 10,000 ticks with the same seed
give the same hash, and a different seed gives a different one.

#### A02 · Continuous integration ✅
1. [x] Add `.github/workflows/game.yml` running on pushes and pull requests
   that touch `game/**` or `docs/design/**`.
2. [x] Matrix: `ubuntu-latest` and `windows-latest`, Node 22.
3. [x] Steps: install, lint, type check, test, data freshness check (A03),
   determinism test (A07).
4. [x] Protect `main`: require the workflow to pass before merging. The
   workflow starts on every pull request, and skips its steps when no game
   or design files changed.

**Needs:** A01. **Done when:** a pull request shows green checks on both
operating systems.

#### A07 · Determinism test in CI ✅
1. [x] `tools/determinism.ts`: create a world, apply a seeded random stream
   of commands for 2,000 ticks, print the hash.
2. [x] Commit the expected hash as a golden file.
3. [x] Run it on both operating systems in CI; fail on any difference.
4. [x] Document how to update the golden hash on purpose.

**Needs:** A06, A02. **Done when:** CI runs it on Windows and Linux and
both match.

#### A03 · Export the design data as JSON ✅
1. [x] Extend `docs/design/tech_tree.py` to write
   `game/packages/data/game_data.json` with a `schemaVersion` field.
2. [x] Turn recipe text into structure: `"copper ore x2, tin ore, charcoal"`
   becomes `[{good: "copper ore", qty: 2}, {good: "tin ore", qty: 1},
   {good: "charcoal", qty: 1}]`; support "or" alternatives and "(wear)".
3. [x] Give every good, resource, building and technology a stable id
   (`copper_ore`, `bronze_working`).
4. [x] Add buildings as their own table (name, era, cost from the default
   building table, workers, recipes it runs).
5. [x] Export all default numbers (time, people, yields, deposits,
   spoilage, tools, research, building costs).
6. [x] Add `--check`: exit with an error if the committed JSON differs from
   a fresh export. Run it in CI.

**Needs:** A01. **Done when:** the JSON is committed, CI fails if someone
edits the tree without regenerating, and every recipe parses.

#### A04 · Data types and loader ✅
1. [x] Write TypeScript types for every table in `game_data.json`.
2. [x] Write `loadGameData(json)`: checks every id reference, that
   prerequisites have no cycles, that every era has one signature technology,
   and converts numbers to fixed point.
3. [x] Add tests with a valid fixture and several broken ones (missing id,
   cycle, bad quantity).

**Needs:** A03, A05. **Done when:** the real data loads and every broken
fixture is rejected with a clear message.

#### B01 · Client app ✅
1. [x] Create `apps/client` with Vite and TypeScript; install PixiJS (pin
   an exact version).
2. [x] Full-screen canvas that resizes with the window and handles device
   pixel ratio.
3. [x] `theme.ts`: copy the colour tokens from the concept mockup (light and
   dark), follow `prefers-color-scheme`, expose a change event.
4. [x] A frame-time overlay (toggle with F3): fps, frame ms, draw calls.

**Needs:** A01. **Done when:** `npm run dev` opens a themed, full-screen
canvas that switches with the system theme.

#### B03 · Hex maths ✅
1. [x] `packages/hex`: offset (odd-row), axial and cube coordinates and
   conversions.
2. [x] Neighbours, distance, rings, spirals, lines, region-to-pixel and
   pixel-to-region, corners and edges (edge index to neighbour direction).
3. [x] Integer-only so the simulation can use it.
4. [x] Tests for every function, including wrap-free map edges.

**Needs:** A01. **Done when:** 100% of functions are tested and A has
reviewed it for use inside the simulation.

#### B02 · Camera ✅
1. [x] Pan by drag, zoom by wheel (around the cursor), pinch on touch,
   and keyboard (arrows, + and −).
2. [x] Limits: zoom 0.3–2.6; keep the map partly on screen.
3. [x] Semantic zoom levels: Strategic below 0.6, Regional 0.6–1.35, Close
   above 1.35 (as in the concept); emit an event when the level changes.
4. [x] Smooth zoom (ease over 150 ms) that respects reduced motion.

**Needs:** B01. **Done when:** panning and zooming a test grid of 450 hexes
holds 60 fps on the target laptop.

#### B04 · Sprite atlas drawn by code ✅
1. [x] Draw each sprite with Canvas 2D in the clean illustrated style of the
   concept: 4 tree variants, hills, mountains with snow, waves, reeds,
   fields, houses for each tier (camp hut, village house, town house, city
   house), storehouse, market, kiln, smithy, mill, dock, landmark, cart,
   boat, villager, smoke puff, resource icons (one per raw resource), tier
   and role icons.
2. [x] Pack into a texture atlas at load; one atlas per theme.
3. [x] A sprite gallery page (`/gallery.html`) showing all sprites in both
   themes.

**Needs:** B01. **Done when:** the gallery matches the concept's look in
both themes and loads in under 300 ms.

#### C03 · Command types ✅
1. [x] Write `packages/sim/src/commands.ts`: `SetFocus`, `GiveOrder`,
   `CancelOrder`, `SetWayOfLife`, `AnswerDecision`, `ProposeDeal`,
   `RespondDeal`, `SetSpeed`.
2. [x] For each, list the validation rules (for example, at most two High
   focus areas; an order about a place needs a known region).
3. [x] A reviews and owns the validation code; C owns the list.

**Needs:** A06. **Done when:** types are merged and every rule is written
down.

#### C01 · Interface shell ✅
1. [x] Add Preact to the client; one root component with the concept's
   layout: top bar, guidance panel (left), settlement panel (right),
   advisors feed and decision card (bottom), minimap slot (bottom right).
2. [x] Share colour tokens with B's `theme.ts`.
3. [x] Responsive rules from the concept: panels become toggles under 860
   px wide; short screens shrink the feed.
4. [x] Keyboard focus styles, and every button reachable by keyboard.

**Needs:** B01. **Done when:** the shell over B's canvas looks like the
concept's panels at 1440×860 and at phone width.

#### C02 · Mock session ✅
1. [x] With A, define the `SessionView` interface the interface reads:
   `subscribe(listener)`, `getState()`, `send(command)`.
2. [x] Build `MockSession` that serves the concept's sample civilisation
   (Ashvale, Riverbend, Korran) and changes a little each second.
3. [x] Make every panel read only from `SessionView`.

**Needs:** C01. **Done when:** the shell runs fully on mock data and can be
switched to a real session by changing one line.

#### C04 · AI design note ✅
1. [x] Write `docs/AI_DESIGN.md`: the planning loop, candidate actions by
   category, the scoring formula (need × focus weight × personality),
   budgets, how reasons are recorded for advisors, and how personalities set
   guidance.
2. [x] Work through three examples from the concept (tools running out,
   expansion toward tin, trade with Korran).
3. [x] Review with A for determinism and cost.

**Needs:** nothing. **Done when:** A and B have reviewed and the note is merged.

---

## Version 0.3: The opening on a real map

**What a player gets:** The story, your choices, and a camp on a newly made map each time.

The first version with a world of its own. The camp stands on the map but does not live yet.

#### B05 · Map generator ✅`.
5. Follow the steps in order. If one is ambiguous or conflicts with another
   document, stop and ask.
6. After changing this plan, run its check:
   `node --test docs/approvals/024-build-order/source/check.test.ts`.

## Contents

- [Build order](#build-order) (start here)
- [Building in versions](#building-in-versions)
- [Where each design note is built](#where-each-design-note-is-built)
- [Version 0.2: Foundations](#version-02-foundations)
- [Version 0.3: The opening on a real map](#version-03-the-opening-on-a-real-map)
- [Version 0.4: A living camp](#version-04-a-living-camp)
- [Version 0.5: The Stone era](#version-05-the-stone-era)
- [Version 0.6: Stone to Bronze, with a rival](#version-06-stone-to-bronze-with-a-rival)
- [Version 0.7: Iron and Medieval eras](#version-07-iron-and-medieval-eras)
- [Version 0.8: War and winning](#version-08-war-and-winning)
- [Version 0.9: The Renaissance era](#version-09-the-renaissance-era)
- [Version 0.10: The Industrial era](#version-010-the-industrial-era)
- [Version 0.11: The Modern era](#version-011-the-modern-era)
- [Version 0.12: Playing together](#version-012-playing-together)
- [Version 0.13: More ways to play](#version-013-more-ways-to-play)
- [Version 1.0: Release](#version-10-release)
- [Concept parity](#concept-parity)
- [Optional](#optional)

## Build order

133 tasks in 13 versions. Of these, 15 are done and 39 are new since the plan of 2026-12-19.

| Version | What a player gets | Tasks | In order |
| --- | --- | --- | --- |
| **0.2** Foundations | An empty game that looks like the mockup, and a simulation that always gives the same result | 15 | A01, A05, A06, A02, A07, A03, A04, B01, B03, B02, B04, C03, C01, C02, C04 |
| **0.3** The opening on a real map | The story, your choices, and a camp on a newly made map each time | 18 | A08, B05, B06, A09, A10, A34, A11, A36, A19, C12, B07, B08, B09, C05, C08, C06, C25, C28 |
| **0.4** A living camp | People eat, work, build and grow. Compare the three food settings here | 16 | A12, A13, A14, A15, A16, A17, A18, B14, B11, B13, B12, B10, C07, C09, C10, C11 |
| **0.5** The Stone era | The whole Stone era: learn, grow into a village, spread, found new camps, become a tribe, and give orders | 18 | A20, A21, A37, A22, A38, A23, A24, A40, C14, A39, B17, A35, A25, C13, C26, B25, B16, C16 |
| **0.6** Stone to Bronze, with a rival | Metal, towns and neighbours: trade, treaties, contested borders and the first crossroads | 14 | A41, A42, B15, A26, A43, A27, C29, C17, C19, C15, B19, C18, C30, B18 |
| **0.7** Iron and Medieval eras | Four eras, ships, cities, and a people that grows into a kingdom and an empire | 11 | A44, B20, A45, A32, B22, B28, A50, B29, C24, B23, B24 |
| **0.8** War and winning | The first whole game, from the first camp to a win: war, great projects, the council, and all four ways to win | 12 | A46, A47, A48, A49, B26, A28, A51, C31, B27, C32, C33, B30 |
| **0.9** The Renaissance era | Ocean crossings, crops from overseas, printing and banking | 3 | A53, B31, C34 |
| **0.10** The Industrial era | Steam, factories, railways and pollution | 3 | A54, B32, C35 |
| **0.11** The Modern era | Electricity, oil and data: the whole game, Stone to Modern | 4 | A55, B33, C36, B34 |
| **0.12** Playing together | 2 to 4 players in one world, online | 5 | A30, A31, A52, C21, A33 |
| **0.13** More ways to play | Scenarios, a map editor, a campaign, and orders in your own words | 6 | A29, C20, B21, C23, C22, C27 |
| **1.0** Release | The complete game, balanced and polished | 8 | R01, R02, R03, R04, R05, R06, R07, R08 |

What decided this order:

- **The Stone era is whole in 0.5.** The old plan promised that, but had research,
  villages, borders and new camps only in 0.6.
- **War and winning come after the Medieval era** (Lucas, 2026-12-21). So 0.8 is the first
  whole game, and all four ways to win come together, because the council needs the Iron era.
- **Sea travel opens 0.7,** because the Iron era's Shipbuilding and Sea traders need it, and
  later war over water and Conquest on islands.
- **Kingdoms and empires come with the Iron and Medieval eras.** A tribe holds only 5 places
  well, too few for four eras, and war needs these stages.
- **Multiplayer comes after all seven eras** (Lucas, 2026-12-21). The rules for the same
  result everywhere still apply to every task from the first one.
- **The last three eras come one at a time,** each a version that can be finished on its
  own.

## Building in versions

- **Each version ends by sharing it:** Lucas plays and approves it, then teammates get it
  on the versions page with notes on what changed.
- **The setup screen offers only what the version can play.** A choice that is not built
  yet is shown as "comes later" and cannot be picked:

| Choice on the setup screen | Can be picked from |
| --- | --- |
| One continent; small, medium and large worlds; world number | 0.3 |
| Number of rivals | 0.6 |
| Several continents and islands | 0.7 |
| Calm, normal or fierce rivals; places can change sides; length; all four ways to win, with Knowledge up to the Medieval era; whether rivals can win; huge worlds | 0.8 |
| Knowledge in the Renaissance, Industrial and Modern eras | 0.9, 0.10, 0.11 |

- **A technology is not offered before its effect works.** Nobody learns something that
  does nothing.
- **Definition of done for every task:** tests added, all checks pass on Windows and Linux,
  no new warnings, and any design change recorded in the decision log.
- **The same result everywhere:** inside `sim`, `mapgen`, `hex` and `ai` no floating-point
  numbers in state, no `Math.random`, no clocks, no iteration over unordered collections.
- **The order of a day** in the simulation: tiers, spreading, claims, stages, war, winning.

## Where each design note is built

| Design note | Part | Built in |
| --- | --- | --- |
| [Settlements](SETTLEMENT_DESIGN.md) | 3. When it spreads; 4. Which region it takes | A38 |
| | 5. Ordering growth onto contested land | A43, C30, C32 |
| | 6. What a covered region means | A23, A24, A38, B25 |
| | 7. Crowded; 8. After a famine | A38, B25, C13 |
| [Stages](STAGES_DESIGN.md) | 3. The five stages; 4. Taking the step | A39, A45, B16, B28 |
| | 5. Ways to rule | A45 |
| | 6. Falling back | A39 |
| | 7. Stages and eras | B28, B29 |
| [War](WAR_DESIGN.md) | 3. Declaring war; 4. How it is settled; 5. How a war ends | A46, C32 |
| | 6. Loyal peoples; 7. Alliances | A47, C32 |
| | 8. Rivals | C31 |
| | 9. How it looks | B27 |
| [Winning](WINNING_DESIGN.md) | 3. The goals; 4. The last year; 7. After a win | A28, A51, C33 |
| | 5. Who can win | A28, C31 |
| | 6. Seeing how far you are | C33 |
| | 8. Setting up a game | C06, A52 |
| [Eras](ERAS_DESIGN.md) | 2. What each era adds | A53, A54, A55 |
| | 3. The first buildings of a late era | A54, A55 |
| | 4. A land across the ocean | B05, A53 |
| [Paths](PATHS_DESIGN.md) | 2. The ways; 4. The rules | A42, A32, A50, A53, A54, A55 |
| | 3. The new resources | B06, A42 |
| [Great projects](PROJECTS_DESIGN.md) | 3. The six projects; 4. What they cost; 5. The rules | A49, A53, A54, A55 |
| | 6. How they look | B26, C33 |
| | 7. Setting up a game | C06 |
| [How a civilisation thinks](AI_DESIGN.md) | 3. Goals; 4. Scoring; 5. Choosing | C09, C13, C29, C24, C34, C35, C36 |
| | 6. Way of life | C09, C10 |
| | 7. How advisors explain it | C11 |
| | 8. Rivals | C17, C31 |

---

## Version 0.2: Foundations

**What a player gets:** An empty game that looks like the mockup, and a simulation that always gives the same result.

Finished and shared with teammates (report 015).

#### A01 · Create the workspace ✅
1. [x] Create `game/package.json` with npm workspaces for
   `packages/*`, `apps/*` and `tools`.
2. [x] Add `tsconfig.base.json` (strict, `noUncheckedIndexedAccess`,
   ES2022 target, module resolution `bundler`).
3. [x] Create empty packages `data`, `sim`, `net`, `hex` (handed to B),
   `mapgen` (handed to B), and apps `client`, `server`, plus `tools`.
4. [x] Add ESLint (with a rule banning `Math.random` and `Date` in
   `sim`, `mapgen` and `ai`), Prettier and Vitest.
5. [x] Root scripts: `npm run build`, `test`, `lint`, `typecheck`, `dev`.
6. [x] Write `game/README.md`: how to install and run everything.

**Needs:** nothing. **Done when:** `npm install && npm test` passes on a fresh
clone on Windows.

#### A05 · Fixed-point numbers and random numbers ✅
1. [x] `fx.ts`: values are integers in thousandths. Functions `fx(1.5)`,
   `add`, `sub`, `mul`, `div` (rounding toward zero, documented),
   `percent`, `min`, `max`, `toNumber` (for display only).
2. [x] `rng.ts`: a small seeded generator (for example sfc32) with
   `int(max)`, `chance(fx)`, `pick(array)`, `shuffle(array)` and named,
   independent streams (`map`, `events`, `ai`).
3. [x] Tests: known sequences for a known seed; `mul`/`div` edge cases;
   overflow guard (values stay below 2^53).

**Needs:** A01. **Done when:** tests pass and the same seed gives the same
sequence on Windows and Linux CI.

#### A06 · World state and tick loop ✅
1. [x] `createWorld(settings, data)` returns plain data: tick, seed, tables
   (empty for now).
2. [x] `step(world, commands)` advances one tick and runs systems in the
   order from ENGINE_DESIGN, each marked "every tick" or "daily".
3. [x] Daily systems run in slices: civilisation *n* plans on tick
   `n mod 20`, so work is spread across the day.
4. [x] `hashWorld(world)`: canonical serialisation (sorted keys, arrays in
   id order) hashed with FNV-1a 64-bit.
5. [x] A dummy system that changes state using the RNG, for testing.

**Needs:** A05. **Done when:** two runs of 10,000 ticks with the same seed
give the same hash, and a different seed gives a different one.

#### A02 · Continuous integration ✅
1. [x] Add `.github/workflows/game.yml` running on pushes and pull requests
   that touch `game/**` or `docs/design/**`.
2. [x] Matrix: `ubuntu-latest` and `windows-latest`, Node 22.
3. [x] Steps: install, lint, type check, test, data freshness check (A03),
   determinism test (A07).
4. [x] Protect `main`: require the workflow to pass before merging. The
   workflow starts on every pull request, and skips its steps when no game
   or design files changed.

**Needs:** A01. **Done when:** a pull request shows green checks on both
operating systems.

#### A07 · Determinism test in CI ✅
1. [x] `tools/determinism.ts`: create a world, apply a seeded random stream
   of commands for 2,000 ticks, print the hash.
2. [x] Commit the expected hash as a golden file.
3. [x] Run it on both operating systems in CI; fail on any difference.
4. [x] Document how to update the golden hash on purpose.

**Needs:** A06, A02. **Done when:** CI runs it on Windows and Linux and
both match.

#### A03 · Export the design data as JSON ✅
1. [x] Extend `docs/design/tech_tree.py` to write
   `game/packages/data/game_data.json` with a `schemaVersion` field.
2. [x] Turn recipe text into structure: `"copper ore x2, tin ore, charcoal"`
   becomes `[{good: "copper ore", qty: 2}, {good: "tin ore", qty: 1},
   {good: "charcoal", qty: 1}]`; support "or" alternatives and "(wear)".
3. [x] Give every good, resource, building and technology a stable id
   (`copper_ore`, `bronze_working`).
4. [x] Add buildings as their own table (name, era, cost from the default
   building table, workers, recipes it runs).
5. [x] Export all default numbers (time, people, yields, deposits,
   spoilage, tools, research, building costs).
6. [x] Add `--check`: exit with an error if the committed JSON differs from
   a fresh export. Run it in CI.

**Needs:** A01. **Done when:** the JSON is committed, CI fails if someone
edits the tree without regenerating, and every recipe parses.

#### A04 · Data types and loader ✅
1. [x] Write TypeScript types for every table in `game_data.json`.
2. [x] Write `loadGameData(json)`: checks every id reference, that
   prerequisites have no cycles, that every era has one signature technology,
   and converts numbers to fixed point.
3. [x] Add tests with a valid fixture and several broken ones (missing id,
   cycle, bad quantity).

**Needs:** A03, A05. **Done when:** the real data loads and every broken
fixture is rejected with a clear message.

#### B01 · Client app ✅
1. [x] Create `apps/client` with Vite and TypeScript; install PixiJS (pin
   an exact version).
2. [x] Full-screen canvas that resizes with the window and handles device
   pixel ratio.
3. [x] `theme.ts`: copy the colour tokens from the concept mockup (light and
   dark), follow `prefers-color-scheme`, expose a change event.
4. [x] A frame-time overlay (toggle with F3): fps, frame ms, draw calls.

**Needs:** A01. **Done when:** `npm run dev` opens a themed, full-screen
canvas that switches with the system theme.

#### B03 · Hex maths ✅
1. [x] `packages/hex`: offset (odd-row), axial and cube coordinates and
   conversions.
2. [x] Neighbours, distance, rings, spirals, lines, region-to-pixel and
   pixel-to-region, corners and edges (edge index to neighbour direction).
3. [x] Integer-only so the simulation can use it.
4. [x] Tests for every function, including wrap-free map edges.

**Needs:** A01. **Done when:** 100% of functions are tested and A has
reviewed it for use inside the simulation.

#### B02 · Camera ✅
1. [x] Pan by drag, zoom by wheel (around the cursor), pinch on touch,
   and keyboard (arrows, + and −).
2. [x] Limits: zoom 0.3–2.6; keep the map partly on screen.
3. [x] Semantic zoom levels: Strategic below 0.6, Regional 0.6–1.35, Close
   above 1.35 (as in the concept); emit an event when the level changes.
4. [x] Smooth zoom (ease over 150 ms) that respects reduced motion.

**Needs:** B01. **Done when:** panning and zooming a test grid of 450 hexes
holds 60 fps on the target laptop.

#### B04 · Sprite atlas drawn by code ✅
1. [x] Draw each sprite with Canvas 2D in the clean illustrated style of the
   concept: 4 tree variants, hills, mountains with snow, waves, reeds,
   fields, houses for each tier (camp hut, village house, town house, city
   house), storehouse, market, kiln, smithy, mill, dock, landmark, cart,
   boat, villager, smoke puff, resource icons (one per raw resource), tier
   and role icons.
2. [x] Pack into a texture atlas at load; one atlas per theme.
3. [x] A sprite gallery page (`/gallery.html`) showing all sprites in both
   themes.

**Needs:** B01. **Done when:** the gallery matches the concept's look in
both themes and loads in under 300 ms.

#### C03 · Command types ✅
1. [x] Write `packages/sim/src/commands.ts`: `SetFocus`, `GiveOrder`,
   `CancelOrder`, `SetWayOfLife`, `AnswerDecision`, `ProposeDeal`,
   `RespondDeal`, `SetSpeed`.
2. [x] For each, list the validation rules (for example, at most two High
   focus areas; an order about a place needs a known region).
3. [x] A reviews and owns the validation code; C owns the list.

**Needs:** A06. **Done when:** types are merged and every rule is written
down.

#### C01 · Interface shell ✅
1. [x] Add Preact to the client; one root component with the concept's
   layout: top bar, guidance panel (left), settlement panel (right),
   advisors feed and decision card (bottom), minimap slot (bottom right).
2. [x] Share colour tokens with B's `theme.ts`.
3. [x] Responsive rules from the concept: panels become toggles under 860
   px wide; short screens shrink the feed.
4. [x] Keyboard focus styles, and every button reachable by keyboard.

**Needs:** B01. **Done when:** the shell over B's canvas looks like the
concept's panels at 1440×860 and at phone width.

#### C02 · Mock session ✅
1. [x] With A, define the `SessionView` interface the interface reads:
   `subscribe(listener)`, `getState()`, `send(command)`.
2. [x] Build `MockSession` that serves the concept's sample civilisation
   (Ashvale, Riverbend, Korran) and changes a little each second.
3. [x] Make every panel read only from `SessionView`.

**Needs:** C01. **Done when:** the shell runs fully on mock data and can be
switched to a real session by changing one line.

#### C04 · AI design note ✅
1. [x] Write `docs/AI_DESIGN.md`: the planning loop, candidate actions by
   category, the scoring formula (need × focus weight × personality),
   budgets, how reasons are recorded for advisors, and how personalities set
   guidance.
2. [x] Work through three examples from the concept (tools running out,
   expansion toward tin, trade with Korran).
3. [x] Review with A for determinism and cost.

**Needs:** nothing. **Done when:** A and B have reviewed and the note is merged.

---

## Version 0.3: The opening on a real map

**What a player gets:** The story, your choices, and a camp on a newly made map each time.

The first version with a world of its own. The camp stands on the map but does not live yet.

#### A08 · Map state
1. [ ] Region table: coordinates, terrain mix (fixed-point fractions),
   climate, river edges, coast flag, special site, owner, claim strength
   per civilisation, fog state per civilisation (unknown, seen, visible).
2. [ ] Civilisation and settlement tables with ids and empty fields for
   later systems.
3. [ ] `createWorld` takes a finished region table. Until B05 it is a small
   test map.

**Needs:** A06, B03. **Done when:** a world created from settings contains a
full region table and its hash is stable.

#### B05 · Map generator
1. [ ] `createWorld` calls the generator with the map stream of the RNG.
2. [ ] Fixed-point noise (value or simplex) using the map RNG stream.
3. [ ] Height and moisture fields; map types: one continent, several
   continents, islands (shape masks with tunable land share).
4. [ ] Climate bands from latitude and height; terrain mix per region
   (main terrain plus patches).
5. [ ] Rivers from high ground downhill along region edges to the sea or a
   lake; at least 2 rivers per 100 regions.
6. [ ] Map sizes: small (about 800 land regions), medium, the standard (about
   1,800), large (about 3,250) and the optional huge (about 8,000). Decided
   2026-12-21 in report 016.
7. [ ] On every world a small land across the ocean, with at least one warm
   region and no start on it, as in [ERAS_DESIGN.md](ERAS_DESIGN.md).

**Decide with Lucas first:** how large the land across the ocean is and what else is there.

**Needs:** B03, A05, A08. **Done when:** 100 seeds of each type and size
generate without errors in under 300 ms each, and the same seed always gives
the same map on both operating systems.

#### B06 · Resources and fair starts
1. [ ] Add the six new resources of [PATHS_DESIGN.md](PATHS_DESIGN.md) to the
   design data: horses, amber, marble, herbs, spices, silk.
2. [ ] Place deposits by terrain with densities from the data; tin and gold
   rare.
3. [ ] Choose start regions spaced evenly for the number of civilisations.
4. [ ] Fairness check: wood, stone, food and clay within 2 regions of each
   start; distance to the nearest tin equal within 1 region.
5. [ ] Retry with the next sub-seed if the check fails (at most 20 tries,
   then relax the rule and log it).
6. [ ] Special sites and independent peoples (1 per 25 regions).

**Needs:** B05. **Done when:** 300 test seeds of every size pass the fairness check, and each new
resource is found only where its row says.

#### A09 · Deposits
1. [ ] Deposit table per region: forest, game, fish, quarry, ore veins,
   farmland fertility, coal and oil (hidden until revealed), with amount,
   capacity and regrowth from the default numbers.
2. [ ] Daily regrowth system; depletion helper used later by gathering.
3. [ ] Tests: a forest cut faster than it regrows shrinks; a quarry never
   regrows.

**Decide with Lucas first:** how large forests, game herds and fishing grounds are (checklist item 105).

**Needs:** A08, B06. **Done when:** tests pass for every kind of deposit.

#### A10 · Fog of war
1. [ ] Visibility: owned regions see 1 region out, settlements 2, scouts 2;
   shared maps from allies.
2. [ ] Regions once seen stay "seen" (terrain known, current owner not).
3. [ ] Technologies that reveal (prospecting, cartography, geology) use a
   `reveal` helper.

**Needs:** A08. **Done when:** tests cover each source of visibility.

#### A34 · Opening choices
1. [ ] The chosen way of life and priorities are part of the new world's settings.

**Needs:** A08. **Done when:** the same choices and seed always start the same world.

#### A11 · Save format
1. [ ] `serialize(world)` and `deserialize(text)` using the canonical form
   from A06; include data and engine versions.
2. [ ] Compress saves (built-in `CompressionStream` in browsers, `zlib` in
   Node).
3. [ ] Round-trip test: save, load, keep simulating, same hash as never
   saving.

**Needs:** A06. **Done when:** the round-trip test passes after 5,000 ticks.

#### A36 · A faster fingerprint of the world
1. [ ] Measure the daily state hash on every world size with `npm run speed`.
2. [ ] Make it cheap: hash only what changed, or spread the work over the day.
3. [ ] Keep it exact: one changed number anywhere still changes the hash.

**Needs:** A06, A08. **Done when:** on a large world no tick takes more than 10 ms for the hash, and
the same-result check still passes on Windows and Linux.

#### A19 · Simulation in a Web Worker
1. [ ] `apps/client/src/session/worker.ts` runs the simulation loop at the
   chosen speed.
2. [ ] Messages: `init`, `command`, `speed`, `pause`, `save`, `load`; the
   worker replies with changes each tick (agree the change format with B).
3. [ ] `WorkerSession` implements C's `SessionView`.

**Needs:** A06, C02. **Done when:** C switches from `MockSession` to
`WorkerSession` with one line and the interface stays responsive at fast
speed.

#### C12 · Live state store
1. [ ] A small store fed by `WorkerSession`; selectors per panel so only
   changed panels redraw.
2. [ ] Replace `MockSession` everywhere.

**Needs:** A19. **Done when:** panels update every tick without dropping
frames.

#### B07 · Terrain rendering
1. [ ] Strategic layer: flat region fills by main terrain, coastlines.
2. [ ] Regional layer: terrain patches inside each hex from its mix, rivers
   as smooth curves, lakes.
3. [ ] Cache each region's terrain as a texture; redraw only when it changes
   (for example a forest shrinks).
4. [ ] Cull everything outside the screen.

**Needs:** B02, B04, B05. **Done when:** a large map renders at all zoom
levels at 60 fps on the target laptop.

#### B08 · Natural features
1. [ ] Trees, hills, mountains, reeds and waves placed inside each region
   from its seed (cosmetic, client-side randomness allowed here).
2. [ ] Density follows the terrain mix and deposit amounts (fewer trees as a
   forest is cut).
3. [ ] Level of detail: none at Strategic, simple at Regional, full at
   Close (tufts of grass, moving waves).

**Needs:** B07. **Done when:** zooming from Strategic to Close looks like
the concept at each level.

#### B09 · Borders, fog and minimap
1. [ ] Borders on edges between different owners in each civilisation's
   colour. Contested land comes with B19.
2. [ ] Fog: unknown regions covered; seen regions dimmed.
3. [ ] Minimap: owners, terrain, fog, the current view rectangle; click to
   move the camera.
4. [ ] Colour-blind-safe owner colours plus a pattern per civilisation.

**Look:** mockup 0.2.

**Needs:** B07, A10. **Done when:** borders, fog and minimap look like the
concept's, from real world state.

#### C05 · Map interaction
1. [ ] Click or tap a region to select it; hover shows a tooltip (terrain,
   known resources, owner, claim and influence).
2. [ ] Region panel on the right when no settlement is selected.
3. [ ] Keyboard: Tab cycles settlements, Esc clears selection.

**Needs:** B02, A08, A09, A10. **Done when:** every region shows correct information
from world state, its deposits included.

#### C08 · Top bar
1. [ ] Civilisation, era, date (day, season, year from the tick), speed and
   pause.
2. [ ] Resource chips with warnings (for example "Tools 22, 18 days").
3. [ ] Research chip (current technology and percent); clicking opens the
   tree once B17 is built.

**Needs:** C02. **Done when:** it matches the concept's top bar and
truncates gracefully on narrow screens.

#### C06 · New game screen
1. [ ] Two screens before the opening story (look:
   [mockup 0.5](mockups/ALIVE-mockup-0.5.html)): size, land, number and
   behaviour of rivals, optional rule "places can change sides" (off), world
   number (random by default); then length, the four ways to win with their
   numbers, and whether rivals can win.
2. [ ] Starts a world through `SessionView`; remembers the last settings
   locally.
3. [ ] "Quick start" with the usual settings.
4. [ ] A choice the version cannot play yet is shown as "comes later" and
   cannot be picked. See [Building in versions](#building-in-versions).

**Look:** mockup 0.5.

**Needs:** C02, A08. **Done when:** every open option reaches `createWorld`
settings and a game starts.

#### C25 · Opening story
1. [ ] Story, naming, way of life, priorities, Begin and Skip, after the new game screen.

**Look:** mockup 0.1.

**Needs:** C06, A34. **Done when:** it looks like the mockup, a new player starts in about a
minute, and Skip starts in two clicks.

#### C28 · The two fonts inside the game
1. [ ] Put Inter and Space Grotesk in the game's own files, so lettering works offline.

**Decide with Lucas first:** whether to add them (checklist item 102). It can be left out without blocking anything.

**Needs:** C01. **Done when:** the game shows the same letters with the network off.

---

## Version 0.4: A living camp

**What a player gets:** People eat, work, build and grow. Compare the three food settings here.

One camp that lives by itself. It stays on one region: spreading comes in 0.5.

#### A12 · Population
1. [ ] Population, housing capacity, growth (0.5% a day when fed and housed,
   in fixed point), hunger (growth stops, then 1% a day leave after 5 days).
2. [ ] Workers are 60% of the population.
3. [ ] Winter: how much less grows and is gathered.
4. [ ] The three food settings of the decision log, to compare by playing.
5. [ ] Diet groups eaten per day; growth multiplier for 1, 2 or 3 groups.

**Decide with Lucas first:** the winter numbers. After playing, which food setting stays.

**Needs:** A06. **Done when:** tests reproduce the default numbers (camp to
village in about 5 years when fed).

#### A13 · Labour
1. [ ] Jobs: gather (one per resource), craft (per building), build, haul,
   learn.
2. [ ] `assignLabour(settlement, plan)` turns the AI's shares into worker
   counts, never more than available.
3. [ ] Tests for rounding and shortages.

**Needs:** A12. **Done when:** shares always add up to the worker total.

#### A14 · Gathering and tools
1. [ ] Daily gathering: workers × yield × tool multiplier, limited by the
   deposit.
2. [ ] Tool wear: each worker uses up tools by their lifetime; running out
   drops the multiplier.
3. [ ] By-products (hides from game).
4. [ ] Report how much work tools really save. [AI_DESIGN.md](AI_DESIGN.md) found
   about 8% for flint, which may feel like too little.

**Needs:** A09, A13. **Done when:** tests match the default yield table and
tool lifetimes.

#### A15 · Stores, roads and spoilage
1. [ ] Road graph between regions; settlements connected by roads share one
   store (union-find); groups merge and split as roads change.
2. [ ] Storage capacity (storehouses, pottery, baskets).
3. [ ] Daily spoilage per food from the defaults.

**Needs:** A12. **Done when:** connecting two settlements by road merges
their stores, and cutting the road splits them correctly.

#### A16 · Crafting
1. [ ] Buildings with recipes from the data; batch time by era; inputs taken,
   outputs added.
2. [ ] Bricks, planks, cut stone and iron can be made by hand once known, four
   times slower.
3. [ ] A building without inputs idles and reports why (for advisors).

**Decide with Lucas first:** how many people can work in one building.

**Needs:** A04, A15. **Done when:** every Stone and Bronze recipe runs in a
test.

#### A17 · Construction
1. [ ] Build queue per settlement: materials reserved, days of work by
   builders.
2. [ ] What farms, pastures, plantations and coal mines cost goes into the data.
3. [ ] Houses, storehouse and the first production buildings.

**Decide with Lucas first:** what farms, pastures, plantations and coal mines cost (checklist item 105).

**Needs:** A16. **Done when:** a test settlement builds houses as it grows.

#### A18 · Replays and the replay checker
1. [ ] Record seed, settings, data version and every command with its tick.
2. [ ] `tools/replay.ts`: replays a file and prints the final hash.
3. [ ] Golden replay tests in CI (two short games).

**Needs:** A11, A06. **Done when:** a recorded game replays to the same
hash on both operating systems.

#### B14 · Rendering from worker changes
1. [ ] Apply each tick's changes to render objects instead of rebuilding.
2. [ ] Selection highlight, settlement labels with halo, tier icons at
   Strategic zoom.

**Needs:** A19. **Done when:** a 10-year game at fast speed renders without
stutter.

#### B11 · Settlement layouts
1. [ ] Inside a settlement's region, place houses around a centre, avoiding
   rivers and water; fields on neighbouring plains; each building at a
   sensible spot (sawmill by forest, dock on the coast).
2. [ ] Layout comes from the region seed plus the building list, so it
   stays stable as buildings are added.

**Look:** mockup 0.1, the Stone era camp.

**Needs:** B08, A17. **Done when:** a settlement grows visibly and stably as
its buildings change.

#### B13 · Roads
1. [ ] Draw roads from the road graph as smooth paths; paved roads look
   different.
2. [ ] Road under construction shown dashed.

**Needs:** A15. **Done when:** roads match the state at every zoom.

#### B12 · A living map
1. [ ] Villagers: count proportional to workers by job; they walk between
   homes and job sites.
2. [ ] Carts on roads between store groups; smoke from homes and kilns.
3. [ ] Seasonal tint; movement interpolated between ticks.
4. [ ] Only at Close zoom for villagers; carts from Regional.

**Needs:** B11, A19. **Done when:** the Close view looks like the concept's
Close view.

#### B10 · Performance pass 1
1. [ ] Measure on the target laptop (Ryzen 7 5825U, integrated graphics):
   frame time at each zoom on small, standard and large maps.
2. [ ] Fix the worst offenders (batching, fewer draw calls, texture caching).
3. [ ] Record results in `docs/PERFORMANCE.md`.

**Needs:** B07–B09. **Done when:** 60 fps on a standard map at every zoom,
results recorded.

#### C07 · Settlement panel
1. [ ] Name, tier, capital flag, people, regions spanned.
2. [ ] Next tier: progress bar and the missing requirements in words.
3. [ ] Roles, diet groups, workers by job, store amounts, who shares the
   store.
4. [ ] Rival settlements show only what is known.

**Needs:** C02, C12, A17. **Done when:** it matches the concept's panel using the real
game.

#### C09 · Civilisation AI v1
1. [ ] `sim/src/ai/assess.ts`: needs (days of food, housing room, tool days,
   materials for the next tier).
2. [ ] Candidate actions: labour shares, build (house, storehouse,
   production buildings), research choice (placeholder).
3. [ ] Score = need × focus weight × personality weight; take the best
   within the worker and goods budget.
4. [ ] Store a reason with every chosen action.
5. [ ] Read the way of life as in [AI_DESIGN.md](AI_DESIGN.md), section 6. A change
   takes one season to settle in.
6. [ ] Deterministic: fixed point, stable sort with id tie-breaks.

**Needs:** A13–A17, C04. **Done when:** a civilisation left alone survives
and grows for 10 years on 20 seeds, and changing focus changes its work.

#### C10 · Guidance panel
1. [ ] Focus priorities (Low, Normal, High; at most two High) sending
   `SetFocus`.
2. [ ] Orders list: up to three, with progress and cancel (the order box and
   cards come in C26).
3. [ ] Way of life: six areas, three choices each, as in the mockup.
4. [ ] Show that a change was received ("Workers will shift within 5 days").

**Needs:** C03, A19, C09. **Done when:** every control sends a valid command and
the world responds within 5 game days.

#### C11 · Advisors v1
1. [ ] Turn AI reasons and system warnings into messages from the Steward,
   Pathfinder, Scholar and Envoy.
2. [ ] Levels (note, warning, urgent) and rate limits (one per advisor per
   minute, urgent immediately).
3. [ ] Feed with newest first; click a message to jump to the place.

**Needs:** C09. **Done when:** a 10-year game produces readable messages
that explain what happened and why.

---

## Version 0.5: The Stone era

**What a player gets:** The whole Stone era: learn, grow into a village, spread, found new camps, become a tribe, and give orders.

The base game. Everything a single people does in the Stone era works here, up to the first step into the Bronze era.

#### A20 · Research and technology effects
1. [ ] Research per day from people, Learning role and knowledge goods; cost
   per technology from the data; needed goods used up.
2. [ ] One handler per effect type (yield, recipe, building, fewer inputs,
   storage, movement, reveal, land, growth, learning, influence,
   environment, victory).
3. [ ] Era advance: signature technology available after six of the previous
   era.

**Needs:** A16. **Done when:** every effect type has a test.

#### A21 · What the Stone technologies do
1. [ ] In `tech_tree.py`, add parameters to the 12 Stone technologies (for example
   `yield berries +50%`).
2. [ ] Regenerate the JSON; the loader checks parameters by effect type.

**Needs:** A20, A03. **Done when:** all 12 load and apply in tests.

#### A37 · Droughts and floods
1. [ ] Droughts and floods from the events stream: where, how long, and what they
   harm.
2. [ ] Data for warnings and for the hardship decision.

**Look:** a dry and a flooded region need a mockup.

**Decide with Lucas first:** how often they come and how hard they hit. The design names them but gives no numbers.

**Needs:** A09, A12. **Done when:** the same seed gives the same disasters, and a drought can be
seen in the harvest.

#### A22 · Tiers and roles
1. [ ] Tier check daily: population plus requirements from the data; upgrade when
   met; never demote.
2. [ ] Roles from village tier on; a second role at town; changing role takes time.

**Needs:** A17, A20. **Done when:** a camp becomes a village in play, and a test place goes on to
town with the right requirements.

#### A38 · Spreading over regions
1. [ ] A place keeps its regions, oldest first: 100 people each, up to its tier's most.
2. [ ] Which region is next, by points; an order adds 3.
3. [ ] Crowding; empty regions after a famine; half yield on covered land.

**Needs:** A22. **Done when:** the worked examples of [SETTLEMENT_DESIGN.md](SETTLEMENT_DESIGN.md)
are reproduced.

#### A23 · Claims and borders
1. [ ] Claims grow in worked regions; reach by tier, measured from every region a
   place covers. A band claims only the regions it stands on.
2. [ ] Regions a place covers never change hands by influence.
3. [ ] Claims grow toward where an order points.

**Needs:** A08, A22, A38. **Done when:** a village's border grows as designed, and nothing is claimed
through fog.

#### A24 · Founding settlements
1. [ ] Settlers (10 people) travel as a mover to a known, unclaimed region,
   at least 4 regions from the centre of the civilisation's other places.
2. [ ] On arrival they found a camp with starting stores.

**Needs:** A23. **Done when:** the AI can found a camp at least 4 regions away.

#### A40 · Scouts
1. [ ] A scout leaves as a mover, lifts fog 2 regions around it and comes home.
2. [ ] Exploration priority and orders send them.
3. [ ] What they find is reported to the Pathfinder and can open a decision.

**Needs:** A10, A13. **Done when:** a scout finds unknown land in play, and the workers it takes
are missing at home.

#### C14 · Decisions v1
1. [ ] Triggers (with A, in the simulation): hardship, discovery,
   newcomers, depletion, new era; one every 3–5 minutes.
2. [ ] Decision card: two or three options, consequences, the advisor's
   recommendation.
3. [ ] Pause in single player (setting to turn off).

**Look:** mockup 0.1, the decision card.

**Needs:** C11, A20, A37, A40. **Done when:** a 30-minute game shows 6–10 decisions,
each with a visible effect.

#### A39 · The first stages: band and tribe
1. [ ] The stage of a people: needs, the decision card with "Not yet", the season it
   takes, places held well, and falling back, as in
   [STAGES_DESIGN.md](STAGES_DESIGN.md).
2. [ ] All five stages are rows of data, but only band and tribe can be reached yet.

**Needs:** A23, A24, C14. **Done when:** a people becomes a tribe, its border appears, and a tribe that
stays too small for a year falls back.

#### B17 · Technology tree screen
1. [ ] Bring the existing graph view into the game.
2. [ ] Live states: known, available, researching (with percent), locked;
   costs and needs from the data.
3. [ ] Click a technology to see why the AI would or would not pick it.

**Look:** needs a mockup (checklist item 66).

**Needs:** A20. **Done when:** the tree reflects live research in a game.

#### A35 · Order rules
1. [ ] `GiveOrder` and `CancelOrder`, three slots.
2. [ ] Each kind of order has a cost, steps, an end and a cancel rule.
3. [ ] The first kinds: grow more food, expand or settle there, scout there, learn
   this, build this.

**Needs:** A06, A13, C03, A20, A24, A40. **Done when:** tests cover giving, finishing, cancelling midway and a full
list, and replays give the same result.

#### A25 · Balance harness v1
1. [ ] `tools/harness.ts`: run N AI-only games headless at maximum speed.
2. [ ] Report era times, population curves, shortages, idle buildings,
   stalls, and write a CSV plus a short summary.
3. [ ] Run 50 games in under 10 minutes.

**Needs:** C09, A20. **Done when:** the harness reports the time to the
Bronze era across 50 seeds.

#### C13 · The people's AI: the whole Stone era
1. [ ] Research choice by focus, needs and the way into the next era.
2. [ ] Spreading, founding, scouting and claims; big steps alone only when their
   area is High.
3. [ ] Village and first role; the step to a tribe is always the player's.
4. [ ] Follow orders; the three best suggestions fill the order box.

**Needs:** C09, A20–A24, A35, A38–A40, A25. **Done when:** the harness shows the way into the Bronze era in 15–25
minutes at normal speed on a medium game, with no stalls.

#### C26 · Order cards and the order box
1. [ ] The box pauses the game and shows three suggestions.
2. [ ] The card says what the order does; confirm or cancel.
3. [ ] Pointing at the map opens the same card.

**Look:** mockup 0.1.

**Needs:** A35, C09, C11, C13. **Done when:** it works like the mockup, with no model.

#### B25 · Places over several regions
1. [ ] Each region gets its own part of the place; bridges join both banks.
2. [ ] An empty region after a famine.
3. [ ] The layout stays stable as regions are added.

**Look:** mockup 0.2. An empty region needs a mockup (checklist item 109).

**Needs:** B11, A38. **Done when:** a place grows over its regions as in mockup 0.2.

#### B16 · Territory on the map
1. [ ] Claims grow smoothly.
2. [ ] Settlers and scouts walk to their region; a camp appears.
3. [ ] A band and a tribe have their own border, badge and seat.

**Look:** mockup 0.2.

**Needs:** B09, A23, A24, A39, A40. **Done when:** founding, border changes and the step to a tribe read clearly
without opening any panel.

#### C16 · First-time hints
1. [ ] Short hints for the first five minutes: focus panel, zooming,
   advisors, first decision.
2. [ ] Dismissible and never shown again.

**Needs:** C10, C14, C26. **Done when:** a new player can explain what focus
priorities do after five minutes.

---

## Version 0.6: Stone to Bronze, with a rival

**What a player gets:** Metal, towns and neighbours: trade, treaties, contested borders and the first crossroads.

The middle of mockup 0.1, for real: order tin from a rival, and see grain leave and tin arrive.

#### A41 · What the Bronze technologies do
1. [ ] Parameters for the 10 Bronze technologies.
2. [ ] Sailing is not offered until A44 is built, so nobody learns something that does
   nothing.

**Needs:** A21. **Done when:** the other 9 load and apply in tests, and a place can become a
town.

#### A42 · Crossroads and ways
1. [ ] The rows of [paths.json](design/paths.json) join the design data.
2. [ ] A crossroads opens, is answered on a decision card, costs research and one
   good, and can be changed after ten years.
3. [ ] Kinds make the next way cheaper; the right land makes a way half again as
   strong.
4. [ ] Only the Bronze crossroads can open yet. A later era's opens with that era.

**Decide with Lucas first:** how the six new resources are gathered, traded and used up.

**Needs:** A20, A41, C14, B06. **Done when:** both Bronze ways work, and no choice blocks a people in 100
test games.

#### B15 · Bronze era art
1. [ ] Building sprites for the Bronze era (brick houses, kilns, smelters, markets).
2. [ ] A town looks distinct at every zoom; roles add their features (fields, quarries,
   docks, kilns).
3. [ ] What each Bronze way adds to the map.
4. [ ] A short celebration when a place moves up a tier.

**Look:** needs a mockup (checklist item 64), in the Stone era camp's style. If each people
should build in its own way (optional item 25), that is decided here.

**Needs:** B25, A22, A41, A42. **Done when:** each tier and role is recognisable at a glance.

#### A26 · Several civilisations and independent peoples
1. [ ] Every system works per civilisation; fog per civilisation.
2. [ ] Independent peoples: trade with them or persuade them to join.

**Needs:** A23. **Done when:** a 6-civilisation game runs 30 minutes in the
harness without errors.

#### A43 · Contested land and influence
1. [ ] Where claims overlap: shared deposits at reduced yield.
2. [ ] Influence from distance, tier, work, culture and trade; regions tip slowly.
3. [ ] Culture: festivals, and what special sites give.
4. [ ] An order onto contested land waits until it is won, then steers the place there.

**Decide with Lucas first:** what festivals and special sites give.

**Needs:** A23, A26, A35. **Done when:** two test peoples contest a region and it tips to the one with
more influence.

#### A27 · Diplomacy rules
1. [ ] Trust matrix, events and drift from the vision's defaults; levels.
2. [ ] Deals: trade agreements (goods move by caravan), knowledge agreements,
   border treaties, alliances.
3. [ ] Pressure: embargo (routes blocked), border claim, outbidding,
   withholding knowledge.
4. [ ] Trade carries enough to matter: 10 tin are about 3 days of tools for a town.

**Needs:** A26, A43, A15. **Done when:** every trust event and deal type has a test.

#### C29 · The people's AI: the Bronze era
1. [ ] Chains of goods: tools from bronze, bronze from tin, tin from land or trade.
2. [ ] Towns, second roles, trade and diplomacy goals.
3. [ ] Contested land: culture and trade, never war.

**Needs:** C13, A41, A42, A27. **Done when:** in the harness peoples reach towns and bronze tools on 50
seeds with no stalls.

#### C17 · Rival personalities
1. [ ] Trader, scholar, expansionist, builder, isolationist.
2. [ ] Each sets its guidance every season and judges deals by value ×
   trust × personality.
3. [ ] Rivals propose deals to the player.
4. [ ] Easy, normal and hard rivals plan differently, with no secret help.

**Decide with Lucas first:** where the player chooses easy, normal or hard. The approved setup screens have no place for it.

**Needs:** C29, A27. **Done when:** in the harness, personalities produce
visibly different games.

#### C19 · Offers as decisions
1. [ ] Offers and events from rivals open decision cards: accept, counter or decline.

**Look:** mockup 0.1, the decision card.

**Needs:** C14, A27, C17. **Done when:** a rival's offer can be answered on its card, and each answer
has its effect.

#### C15 · Panels complete for Stone and Bronze
1. [ ] Settlement and region panels show every new system.
2. [ ] Research panel; "what the next tier needs" everywhere it matters.

**Needs:** C07, A22, B17, A41. **Done when:** every number in the concept's panels
comes from the real game.

#### B19 · Trade, treaties and contested land on the map
1. [ ] Trade routes with caravans, as lines when zoomed out; embargo markers; alliance
   borders; shared fog.
2. [ ] Contested regions striped in both colours; the influence meter moves.

**Look:** mockups 0.1 and 0.2 for caravans, stripes and the meter. Embargo markers and alliance
borders need a mockup, made with the one of C18.

**Needs:** A27, A43, B16. **Done when:** every deal, pressure tool and contested region is visible on the
map.

#### C18 · Diplomacy screen
1. [ ] Civilisation list with trust bars, levels and recent events.
2. [ ] Deal composer: offer and ask goods, agreements, treaties.
3. [ ] Incoming offers; pressure tools with their trust cost shown.

**Look:** needs a mockup (checklist item 76).

**Needs:** A27. **Done when:** every deal type can be made from the screen.

#### C30 · Ordering growth onto contested land
1. [ ] Selecting a striped region opens a card with the ways to win it: culture and
   trade, border claim, border treaty. War joins with C32.
2. [ ] A way that is not open says why. Nothing that costs trust starts by itself.

**Look:** needs a mockup (checklist item 110).

**Needs:** A43, A27, C26, B19. **Done when:** each way can be picked and wins the land, or ends with the
Envoy saying who has it.

#### B18 · Performance pass 2
1. [ ] Standard map, 4 civilisations, 6 settlements each, Close zoom over a
   town.
2. [ ] Fix problems; update `docs/PERFORMANCE.md`.

**Needs:** B15, B16, B19. **Done when:** 60 fps in that scene.

---

## Version 0.7: Iron and Medieval eras

**What a player gets:** Four eras, ships, cities, and a people that grows into a kingdom and an empire.

The world gets deeper: more to learn, more places to hold well, and the sea. Nobody can win or go to war yet.

#### A44 · Sea travel in the simulation
1. [ ] Boats as movers; harbours; routes along coasts and to nearby islands with
   Sailing, which is offered from now on.
2. [ ] Longer crossings between continents come with Shipbuilding, the ocean with
   Ocean navigation (0.9).
3. [ ] Trade, settlers and scouts by sea.

**Decide with Lucas first:** how far and how fast each kind of ship goes. The design gives no numbers.

**Needs:** A24, A27, A41. **Done when:** on an islands map peoples meet, trade and settle by sea.

#### B20 · Sea travel on the map
1. [ ] Boats on sea routes; harbours in coastal places.

**Look:** harbours and sea routes need a mockup.

**Needs:** A44, B25. **Done when:** island maps show sea trade.

#### A45 · Chiefdom, kingdom and empire
1. [ ] The last three stages with their needs and what each opens: tribute, royal
   roads, provinces.
2. [ ] Two ways to rule at each, changed at most once a year. What a war chief adds
   in war comes with A46.

**Needs:** A39, A41, A27. **Done when:** a test people climbs to empire and falls back one stage at a
time, as in [STAGES_DESIGN.md](STAGES_DESIGN.md).

#### A32 · The Iron era
1. [ ] Parameters for the 11 Iron technologies.
2. [ ] Its crossroads, and crossings between continents.
3. [ ] New choices in the way of life, if any.

**Decide with Lucas first:** which way of life choices a later era adds. The design says they do, but not which.

**Needs:** A41, A42, A44. **Done when:** a harness game reaches the end of the Iron era.

#### B22 · Iron era art
1. [ ] Buildings, and what its two ways look like.

**Look:** needs a mockup (checklist item 81).

**Needs:** A32, B15. **Done when:** an Iron era town reads clearly at every zoom.

#### B28 · The stages of a people on the map
1. [ ] Border, badge and seat of a chiefdom, kingdom and empire; provinces.
2. [ ] Seats in the style of the Bronze and the Iron era.

**Look:** mockup 0.2. A Bronze or Iron era seat of a kingdom or empire needs a mockup (checklist item 111).

**Needs:** A45, B16, B22. **Done when:** the stage of every people can be told from its border and seat.

#### A50 · The Medieval era
1. [ ] Parameters for the 12 Medieval technologies.
2. [ ] Guilds, water mills, landmarks and cities.
3. [ ] Its crossroads.

**Decide with Lucas first:** what "happier settlements" means. Furniture promises it, and no rule says what it does.

**Needs:** A32, A38. **Done when:** a harness game reaches the end of the Medieval era.

#### B29 · Medieval era art
1. [ ] Buildings, landmarks, town walls and its two ways.
2. [ ] Cities over 4 to 7 regions.

**Look:** needs a mockup (checklist item 81). Mockup 0.2 shows its homes and castle.

**Needs:** A50, B22, B28. **Done when:** a Medieval city reads clearly at every zoom.

#### C24 · Civilisation AI v3
1. [ ] Iron and Medieval: guilds, universities, cities, landmarks, ways and
   ships.
2. [ ] Rivals take each stage as soon as they can, and rule by their character.

**Needs:** C17, A32, A45, A50. **Done when:** AI rivals reach the Medieval era in
balanced games.

#### B23 · Polish
1. [ ] Transitions between zoom levels, weather and seasons, small
   animations (mills turning, boats rocking).

**Needs:** B12. **Done when:** a playtester describes the map as alive.

#### B24 · Performance pass 3
1. [ ] Large map, 8 civilisations, late game.

**Needs:** B22, B29, B23. **Done when:** 60 fps at Strategic and Regional zoom, 45+ at
Close.

---

## Version 0.8: War and winning

**What a player gets:** The first whole game, from the first camp to a win: war, great projects, the council, and all four ways to win.

After this version a game has a beginning, a middle and an end.

#### A46 · War
1. [ ] Declaring as an order, good reasons, trust, five goals, three pushes.
2. [ ] Gathering, clashes, strength, morale, sieges, raids and restless places.
3. [ ] The forecast, spread over several ticks.
4. [ ] Points, peace terms, truce, a new seat when it is lost, and losing the last
   home.
5. [ ] War over water: what a landing costs, and how far supplies reach.

**Decide with Lucas first:** the rules of war over water. They are not designed.

**Needs:** A43, A27, A44, A45, A35. **Done when:** the worked examples of [WAR_DESIGN.md](WAR_DESIGN.md) are
reproduced, and no war goes on for ever in 1,000 test wars.

#### A47 · Loyal peoples and allies in war
1. [ ] Swearing loyalty, what a loyal people sends, and trying to be free.
2. [ ] Allies are asked to join, and share the points.

**Needs:** A46. **Done when:** a people can swear loyalty, play on and win its freedom, also
when it is the player's.

#### A48 · Places that change sides
1. [ ] The optional setting: a town can vote to join a neighbour.

**Decide with Lucas first:** all of its rules. Only the switch on the setup screen is approved.

**Needs:** A43, A45. **Done when:** with the setting on a town can change sides, and with it off none
ever does.

#### A49 · Great projects
1. [ ] The rows of [projects.json](design/projects.json) join the design data. The
   World knowledge project stops being a technology.
2. [ ] Begin, use a little each day, wait, stop, lose, and the reward.
3. [ ] The first three can be built now, Bronze to Medieval. The others open with
   their eras.

**Needs:** A20, A41, A50, C14, A46. **Done when:** all six pass the checks of report 023 in the real simulation.

#### B26 · Great projects on the map
1. [ ] Port the six approved drawings, each rising in 20 steps behind its scaffold.

**Look:** report 023.

**Needs:** A49, B15, B29. **Done when:** each looks like report 023, half built, waiting and finished.

#### A28 · Winning
1. [ ] Prosperity, Knowledge and Conquest, any mix on, first one
   reached wins, with the last year before each, as in
   [WINNING_DESIGN.md](WINNING_DESIGN.md).
2. [ ] Goals from the setup; rivals can win or not. Influence comes with A51.
3. [ ] The early word and the last-year messages.
4. [ ] End-of-game summary data, and playing on after a win.

**Needs:** A27, A47, A49. **Done when:** each of the three can be reached in a test
scenario.

#### A51 · The council and winning by Influence
1. [ ] The council meets every 5 years from the Iron era.
2. [ ] Saying so a year ahead, who votes for whom, and the player's vote on a card.

**Needs:** A28, A32, A47. **Done when:** Influence can be won and lost in test games, as in
[WINNING_DESIGN.md](WINNING_DESIGN.md).

#### C31 · Rivals at war and in the race
1. [ ] When rivals start wars: calm, normal and fierce, with warnings.
2. [ ] What each character aims to win by, its great projects and votes, and how it
   answers somebody else's last year.

**Needs:** C17, C24, A28, A46, A47, A49, A51. **Done when:** in the harness every way that is on is won in some of 100
games, and calm rivals never attack.

#### B27 · War on the map
1. [ ] Fighters, banners, stakes, clashes, sieges, a taken place, peace and raids.
2. [ ] Fighters of the Iron and Medieval eras.

**Look:** [mockup 0.3](mockups/ALIVE-mockup-0.3.html). Fighters of later eras need a mockup (checklist item 116).

**Needs:** A46, A47, B19. **Done when:** every part of a war can be followed without opening a panel.

#### C32 · War cards
1. [ ] Declaring war with its goal, reason, push and forecast.
2. [ ] A siege, an offer of peace, an ally's call, the last home.
3. [ ] War joins the ways on the contested land card.

**Look:** needs a mockup (checklist item 112).

**Needs:** A46, A47, C18, C30. **Done when:** a whole war can be played from the cards.

#### C33 · Winning on the screen
1. [ ] How far you and the furthest others are, for each way that is on.
2. [ ] The messages of a last year, and the great project's card and panel.
3. [ ] The victory screen, and playing on.

**Look:** needs a mockup (checklist item 113).

**Needs:** A28, A49, A51. **Done when:** a player always knows who is close to winning and how to stop
them.

#### B30 · The huge world
1. [ ] Test drawing and playing 8,000 land regions with 15 rivals, war included.
2. [ ] Speed up what is too slow.
3. [ ] The setup says that it needs a fast computer.

**Needs:** B24, A36, C06, B27, C31. **Done when:** a huge world plays for an hour at normal speed on a fast
computer, and the results are written down.

---

## Version 0.9: The Renaissance era

**What a player gets:** Ocean crossings, crops from overseas, printing and banking.

Renaissance technologies, buildings and art, all in one version that can be finished on its own.

#### A53 · The Renaissance era in the simulation
1. [ ] Parameters for the 11 Renaissance technologies.
2. [ ] Ocean crossings, settling overseas and bringing crops back.
3. [ ] Influence that travels with books.
4. [ ] How fast coffee, sugar, and potatoes and maize spoil.
5. [ ] Its crossroads and the Great Observatory.

**Decide with Lucas first:** the new rules of this era (checklist item 114) and how fast its crops spoil (item 105).

**Needs:** A50, A44, A49. **Done when:** a harness game reaches the end of the Renaissance era.

#### B31 · Renaissance era art
1. [ ] The 5 new kinds of building, homes, seats, fighters and its two ways.

**Look:** needs a mockup (checklist items 86 and 116).

**Needs:** A53, B27, B29. **Done when:** a Renaissance city reads clearly at every zoom.

#### C34 · The people's AI: the Renaissance era
1. [ ] Its goods, its great project, its ways and the way into the next era.

**Needs:** C31, A53. **Done when:** AI peoples play through the Renaissance era in balanced games.

---

## Version 0.10: The Industrial era

**What a player gets:** Steam, factories, railways and pollution.

Industrial technologies, buildings and art, all in one version that can be finished on its own.

#### A54 · The Industrial era in the simulation
1. [ ] Parameters for the 9 Industrial technologies.
2. [ ] Pollution, factories, and railways that share stores.
3. [ ] Batch times, canned food, and the first buildings paid with the era before's
   goods, into the data.
4. [ ] Its crossroads and the Great Exhibition.

**Decide with Lucas first:** the new rules of this era (checklist item 114) and its numbers (item 105).

**Needs:** A53. **Done when:** a harness game reaches the end of the Industrial era.

#### B32 · Industrial era art
1. [ ] The 6 new kinds of building, homes, seats, fighters and its two ways.

**Look:** needs a mockup (checklist items 86 and 116).

**Needs:** A54, B31. **Done when:** a Industrial city reads clearly at every zoom.

#### C35 · The people's AI: the Industrial era
1. [ ] Its goods, its great project, its ways and the way into the next era.

**Needs:** C34, A54. **Done when:** AI peoples play through the Industrial era in balanced games.

---

## Version 0.11: The Modern era

**What a player gets:** Electricity, oil and data: the whole game, Stone to Modern.

Modern technologies, buildings and art, all in one version that can be finished on its own.

#### A55 · The Modern era in the simulation
1. [ ] Parameters for the 11 Modern technologies.
2. [ ] Power, oil, runoff, clean power, and cities that hold more people.
3. [ ] Batch times, and the first buildings paid with the era before's goods, into the
   data.
4. [ ] Its crossroads and the World knowledge project.

**Decide with Lucas first:** the new rules of this era (checklist item 114) and its numbers (item 105).

**Needs:** A54. **Done when:** a harness game reaches the end of the Modern era.

#### B33 · Modern era art
1. [ ] The 9 new kinds of building, homes, seats, fighters and its two ways.

**Look:** needs a mockup (checklist items 86 and 116).

**Needs:** A55, B32. **Done when:** a Modern city reads clearly at every zoom.

#### C36 · The people's AI: the Modern era
1. [ ] Its goods, its great project and its ways, to the end of the tree.

**Needs:** C35, A55. **Done when:** AI peoples play through the Modern era in balanced games.

#### B34 · Speed check with all seven eras
1. [ ] A large world late in the Modern era: simulation and drawing.
2. [ ] Fix the worst; update `docs/PERFORMANCE.md`.

**Needs:** B33, C36. **Done when:** the budgets of [ENGINE_DESIGN.md](ENGINE_DESIGN.md) are met on
the target laptop.

---

## Version 0.12: Playing together

**What a player gets:** 2 to 4 players in one world, online.

The complete game with friends.

#### A30 · Multiplayer server
1. [ ] Node.js server with `ws`: rooms, invite codes, up to 4 players.
2. [ ] Tick clock; commands stamped 3 ticks ahead; confirmations 10 times a
   second.
3. [ ] The server runs the simulation; snapshots for late joiners and
   reconnecting players.
4. [ ] Daily hash comparison; a client with a different hash reloads the
   server snapshot.

**Decide with Lucas first:** where the server runs.

**Needs:** A18, A11. **Done when:** two browsers play the same game and
stay in sync for an hour.

#### A31 · Lockstep in the client
1. [ ] The worker advances only to confirmed ticks; shows "waiting for
   players" if the server is slow.
2. [ ] Reconnect without losing the game.

**Needs:** A30. **Done when:** pulling a network cable for 30 seconds and
reconnecting resumes the game.

#### A52 · Rules for several players
1. [ ] Decisions do not pause; after 30 seconds the advisor's advice is taken, but a
   stage waits with "Not yet".
2. [ ] Only the host sets the speed and the goals.
3. [ ] War, votes, loyalty and deals between two players.
4. [ ] What happens to a people whose player leaves, or whose last home falls.

**Decide with Lucas first:** what happens to a people whose player leaves.

**Needs:** A31, A28, A46, A51, C19. **Done when:** every decision works without a pause, and two players can trade,
fight and make peace.

#### C21 · Lobby
1. [ ] Create or join a room by code; player list; choose civilisation and
   colour; settings; ready.
2. [ ] In game: player list, connection status, short preset messages.

**Look:** needs a mockup.

**Needs:** A30, C06. **Done when:** four friends can start a game in under a
minute.

#### A33 · Load test
1. [ ] 4 clients plus bots for 2 hours; record bandwidth and desyncs.

**Needs:** A31, A52. **Done when:** no desyncs and under 5 KB per second per
player.

---

## Version 0.13: More ways to play

**What a player gets:** Scenarios, a map editor, a campaign, and orders in your own words.

Everything around the main game.

#### A29 · Scenario format
1. [ ] JSON scenario: map (generated settings or hand-made file), civilisations,
   starting state, goals, scripted events, victory.
2. [ ] Loader and validation.

**Needs:** A28, A37. **Done when:** C can write a scenario without code changes.

#### C20 · First three scenarios
1. [ ] "Ten-year drought", "Trading capital", "The tin race".
2. [ ] Each with goals, briefing text and a score.

**Needs:** A29. **Done when:** each is playable start to finish.

#### B21 · Map editor
1. [ ] Paint terrain, rivers, resources, special sites and start positions.
2. [ ] Save and load hand-made maps in the scenario format.

**Look:** needs a mockup.

**Needs:** B05, A29. **Done when:** C builds a campaign map with it.

#### C23 · Scenarios four to six
1. [ ] For example "River kingdoms", "Island traders", "The great library
   race".

**Needs:** A29. **Done when:** six scenarios in total are playable.

#### C22 · Campaign
1. [ ] Seven chapters, one for each era, Stone to Modern. The first four teach focus
   and growth, founding and claims, trade and diplomacy, and cities and influence.
2. [ ] Progress saved locally.

**Look:** choosing a chapter needs a mockup.

**Decide with Lucas first:** what the last three chapters teach, and where war and winning come in.

**Needs:** A29, B21, C36. **Done when:** a new player completes chapter 1 without outside help, and every
chapter can be finished.

#### C27 · Orders typed in your own words
1. [ ] Test two or three small open-source models for quality, speed and cost.
2. [ ] The model turns words into one order the game knows, or says it did not
   understand. The player confirms the card.
3. [ ] The saved command is the order, not the words.

**Decide with Lucas first:** which model, and the score.

**Needs:** C26, A30. **Done when:** it passes a written list of 100 typed orders, at a score Lucas
sets, and the game still works when the model is off.

---

## Version 1.0: Release

**What a player gets:** The complete game, balanced and polished.

No new features: only better ones.

#### R01 · Tune the numbers
1. [ ] 50-game runs with the harness on every world size and length.
2. [ ] Known questions first: tools that hardly pay, a long goal hardly longer than a
   short one, all-out war always best, Industrial goods dearer than Modern.

**Decide with Lucas first:** how long a short, medium and long game should take. The old targets were for timed games.

**Needs:** A25, C36. **Done when:** 50-game runs hit the targets.

#### R02 · Playtest rounds with outside players
1. [ ] Three rounds; sort the feedback the next day.

**Needs:** R01. **Done when:** each round's top 5 problems are fixed.

#### R03 · Final art pass
1. [ ] Colour-blind check and contrast check in both themes.

**Needs:** B33. **Done when:** it passes on every screen.

#### R04 · Final speed check
1. [ ] On the target laptop, every world size it is meant for.

**Needs:** R03. **Done when:** the budgets in ENGINE_DESIGN are met.

#### R05 · Tutorial, advisor text and settings
1. [ ] Read every message again; settings for speed, decisions pause and theme.

**Look:** the settings screen needs a mockup.

**Needs:** R02. **Done when:** playtesters understand every message.

#### R06 · Saves, faults, release build and hosting
1. [ ] Older saves still load; a hunt for faults; the release build; the server.

**Needs:** R01, A30. **Done when:** a clean install plays alone and online.

#### R07 · The public site
1. [ ] A playable single-player build.

**Needs:** R06. **Done when:** the site is live.

#### R08 · Release
1. [ ] Release checklist and announcement.

**Needs:** R02–R07. **Done when:** released.

---

## Concept parity

Every feature in the concept mockup and the task that delivers it:

| Concept feature | Task |
| --- | --- |
| Hex map with clean illustrated terrain, forests, hills, mountains, rivers | B05, B07, B08 |
| Semantic zoom: Strategic, Regional, Close | B02, B08 |
| Settlements with houses, fields, smoke, villagers | B11, B12, B25 |
| Caravans on roads | B12, B13 |
| Borders | B09, A23, B16 |
| Contested hatching, influence meter | A43, B19 |
| Fog of war | A10, B09 |
| Minimap with view rectangle | B09 |
| Top bar: era, date, stores, tool warning, research, speed | C08 |
| Guidance: focus (two High), orders, way of life | C10, C26 |
| Settlement panel: tier progress, roles, diet, workers, stores | C07, C15 |
| Advisors feed | C11 |
| Decision card with recommendation and timer | C14, C19, A52 |
| Rival settlements with limited information | C07, A26 |
| Light and dark themes | B01, C01 |
| Phone layout | C01 |

## Optional

Not in the order. Nothing waits for these.

| What | When it could be done |
| --- | --- |
| Each people builds in its own way (checklist item 25) | Decided no later than the Bronze era art, B15 |
| A trained rival (checklist item 106) | After 0.6 |
| A fifth and sixth rival personality, more scenarios, an isometric view | After 1.0 |

## Change log

| Date | Change | By |
| --- | --- | --- |
| 2026-11-16 | First draft | — |
| 2026-12-19 | One builder instead of three; build order by version; orders replace directives; way of life replaces policies | A |
| 2026-12-21 | No target dates; the game goes past the Medieval era; progress tracked in CHECKLIST.md | Lucas |
| 2026-12-21 | Rewritten around reports 016 to 023: 13 versions, new tasks, tasks in build order, no team, hand-offs or milestones | Lucas |
