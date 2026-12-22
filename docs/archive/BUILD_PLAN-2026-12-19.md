# ALIVE: build plan

> **Archived on 2026-12-21.** The current plan is [BUILD_PLAN.md](../BUILD_PLAN.md). Do not build from this one.

Status: first draft for the team to edit. Started 2026-11-16.

This is the step-by-step plan for building the game described in
[GAME_VISION.md](../GAME_VISION.md), using the architecture in
[ENGINE_DESIGN.md](../ENGINE_DESIGN.md) and the data in
[TECH_TREE.md](../TECH_TREE.md). It was first written for three people working
at the same time; one person now builds it, in the [build order](#build-order).

**The target:** the [concept mockup](../mockups/ALIVE-mockup-0.1.html)
(also on the [versions page](https://claude.ai/artifact/WtBCQvU3D3bktpzKqZUv1j))
shows what the finished game should look and feel like. Every Friday demo is
compared against it; see [Concept parity](#concept-parity).
The art style comes from its Stone era start, not its mid game view: see
[which part to copy](../mockups/README.md).

How to use this plan:

- Each task has an ID (A01, B07, C12…), an owner, numbered steps, what it
  needs first, and a **Done when** test. A task is finished only when its
  Done when is true and merged.
- Tick the boxes as you go. Move a task to another person by changing its
  letter and noting it in the [change log](#change-log).
- There are no target dates (changed 2026-12-21). The aim is to finish as
  early as quality allows, never by cutting the Done when of a task. What is
  done, being done now and left to do is in [CHECKLIST.md](../CHECKLIST.md).

### For AI agents working on this plan

1. Read [AGENTS.md](../../AGENTS.md) and your role brief first:
   [A](../roles/A_SIMULATION.md), [B](../roles/B_WORLD.md) or
   [C](../roles/C_PLAYER.md). If you do not know your role letter, ask your
   human.
2. **Your next task** is the first task in the [build order](#build-order)
   whose heading below has no ✅ and whose **Needs** tasks all have ✅.
3. **Task status** is recorded only in this file:
   - not started: no ticks;
   - in progress: some step boxes ticked;
   - done: every box ticked and ✅ at the end of the heading, for example
     `#### B05 · Map generator ✅`.
4. If a **Needs** task is not done, do that task first.
5. Follow each task's steps in order. If a step is ambiguous or conflicts
   with another document, stop and ask your human; do not guess.
6. When the **Done when** test passes, show your human the evidence, tick
   the boxes, add ✅, and give your human the check-in note from AGENTS.md.

## Contents

- [Build order](#build-order) (start here)
- [The team](#the-team)
- [Who owns which files](#who-owns-which-files)
- [Ways of working](#ways-of-working)
- [Calendar](#calendar)
- [Milestone 0: Foundations](#milestone-0-foundations)
- [Milestone 1: Map](#milestone-1-map)
- [Milestone 2: First economy](#milestone-2-first-economy)
- [Milestone 3: Stone and Bronze](#milestone-3-stone-and-bronze)
- [Milestone 4: Rivals and diplomacy](#milestone-4-rivals-and-diplomacy)
- [Milestone 5: Multiplayer and more eras](#milestone-5-multiplayer-and-more-eras)
- [Milestone 6: Release](#milestone-6-release)
- [Hand-offs between people](#hand-offs-between-people)
- [Concept parity](#concept-parity)
- [Extras](#extras)

## Build order

Decided 2026-12-19. **This section replaces the calendar, the milestone dates and the
hand-off dates below.** One person builds every task, with AI help. Teammates
playtest each version and send feedback. The task steps and their "Done when"
tests have not changed. A, B and C in a task ID now name the area of work, not
a person.

Nothing is cut. The work is delivered as versions, in this order:

| Version | What a player gets | Tasks | In order |
| --- | --- | --- | --- |
| **0.2** Foundations | An empty game that looks like the mockup, and a simulation that always gives the same result | 15 | A01, A05, A06, A02, A07, A03, A04, B01, B03, B02, B04, C03, C01, C02, C04 |
| **0.3** The opening on a real map | The story, your choices, and a camp on a newly generated map each time | 16 | A08, B05, B06, A09, A10, A34, A11, A19, C12, B07, B08, B09, C05, C08, C06, C25 |
| **0.4** A living camp | People eat, work, build and grow. Compare the three food settings here | 16 | A12, A13, A14, A15, A16, A17, A18, B14, B11, B13, B12, B10, C07, C09, C10, C11 |
| **0.5** Orders: the base game | Give, follow and cancel orders. The Stone era is playable from start to end | 2 | A35, C26 |
| **0.6** Stone to Bronze, with a rival | The whole mockup, for real | 19 | A20, A21, A22, A23, A24, B15, B16, B17, C13, A25, A26, A27, C14, C15, C16, C17, B19, C18, B18 |
| **0.7** More eras and multiplayer | Iron and Medieval eras, victory, and 2–4 players online | 11 | A28, C19, A32, B22, C24, A30, A31, C21, A33, B23, B24 |
| **0.8** More ways to play | Sea travel, map editor, scenarios, campaign, and the model that reads typed orders | 7 | A29, B20, B21, C20, C23, C22, C27 |
| **1.0** Release | Balanced, polished and released | 8 | R01–R08 |

- **No target dates** (changed 2026-12-21). The aim is to finish as early as
  quality allows. Progress is tracked in [CHECKLIST.md](../CHECKLIST.md): Done,
  Now and Left to do.
- **All seven eras** (decided 2026-12-21, [ERAS_DESIGN.md](../ERAS_DESIGN.md)): the game goes
  on to the Modern era. The tasks and versions of the last three are written with checklist
  items 24 and 85 to 87. Sea travel comes before the Renaissance.
- **The decisions of 2026-12-20** (large worlds, stages of a people, war,
  no time limit) change some tasks below; their new tasks are still to be
  written (checklist items 17 to 24).
- **Each version** is played and approved by the builder first, then shared
  with notes on what changed.
- **Multiplayer rules from day one:** the determinism rules apply to every
  task, although multiplayer arrives in 0.7.
- **New tasks** A34, A35, C25, C26 and C27 are described in
  [MOCKUP_TO_GAME_PLAN.md](../MOCKUP_TO_GAME_PLAN.md#new-tasks).

## The team

The work splits along the engine's seams, so each person mostly works in
their own files and the three meet at a few agreed interfaces.

| Person | Role | Owns | In short |
| --- | --- | --- | --- |
| **A** | Simulation lead | Data pipeline, simulation core, economy, territory, diplomacy rules, saves and replays, multiplayer server, balance harness | Makes the world behave correctly and identically everywhere |
| **B** | World and visuals lead | Hex maths, map generation, renderer, sprites, settlement layouts, animation, minimap, map editor, rendering performance | Makes the world look alive and run at 60 fps |
| **C** | Player experience and AI lead | Civilisation AI, guidance, interface panels, advisors, decisions, diplomacy screen, scenarios, campaign, lobby | Makes the game understandable and fun to steer |

Each person reviews one other person's pull requests: A reviews C, C reviews
B, B reviews A. Interfaces between two people are reviewed by both.

## Who owns which files

| Path | Owner | Others may |
| --- | --- | --- |
| `docs/design/tech_tree.py` and its generated files, `game/packages/data` | A | Propose changes by pull request |
| `game/package.json`, `game/tsconfig.base.json`, lint and test config, `.github/workflows/game.yml` | A | Propose changes by pull request |
| `game/packages/sim` (except `src/ai` and the types in `src/commands.ts`) | A | Read; C adds decision triggers with A's review |
| `game/packages/sim/src/ai` | C | A reviews determinism |
| `game/packages/sim/src/commands.ts` types | C | A owns the validation code |
| `game/packages/hex` | B | Read |
| `game/packages/mapgen` | B | A reviews determinism |
| `game/packages/net`, `game/apps/server` | A | C builds lobby screens against it |
| `game/apps/client` setup (Vite config, `index.html`, `theme.ts`) | B | C imports `theme.ts` |
| `game/apps/client/src/render` | B | Read |
| `game/apps/client/src/ui` | C | B helps with the minimap and tree screen |
| `game/apps/client/src/session` (worker host, state store) | A | B and C read state through it |
| `game/content` (scenarios, campaign, maps) | C | B builds the map editor that writes maps |
| `game/tools/map-editor` | B | Read |
| `game/tools` (everything else) | A | Anyone adds tools |
| `docs/AI_DESIGN.md` | C | Comment |
| `docs/PERFORMANCE.md` | B | Comment |
| This plan | Everyone | Tick your own tasks only |

## Ways of working

- **Branches:** one branch per task, named `a/A07-determinism-test`. Small
  pull requests, merged at least every two days.
- **Main is always green:** CI (lint, type check, tests, determinism) must
  pass on Windows and Linux before merging.
- **Daily:** a short written check-in (yesterday, today, blocked by).
- **Friday:** merge everything, play the build together for 30 minutes,
  compare with the concept mockup, update this plan.
- **Definition of done for every task:** code merged, tests added, no new
  warnings, any design change recorded in the right document's decision log.
- **Determinism rule for A, B and C:** inside `sim`, `mapgen` and `ai`, no
  floating-point numbers in state, no `Math.random`, no clocks, no iteration
  over unordered collections.

## Calendar

Removed on 2026-12-21: there are no target dates. The order of work is the
[build order](#build-order), and progress is in [CHECKLIST.md](../CHECKLIST.md).

---

## Milestone 0: Foundations

Goal: a workspace everyone can build in, the design
data loading into a deterministic tick loop, an empty map that pans and
zooms, and the interface shell with sample data.

### Shared

#### S01 · Kick-off
1. [ ] Everyone reads GAME_VISION, ENGINE_DESIGN, TECH_TREE and this plan,
   and plays with the concept mockup and the tech tree graph.
2. [ ] Confirm roles, file ownership and review pairs; edit this plan if
   anything changes.
3. [ ] Install Node.js 22 LTS, Git, VS Code (with ESLint and Prettier
   extensions) and Python 3 (for the data generator).
4. [ ] Agree naming: files in `kebab-case.ts`, types in `PascalCase`,
   functions in `camelCase`; one exported concept per file.

**Done when:** everyone can clone the repository and run the Python sandbox
and the tree generator.

### A · Simulation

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

**Needs:** S01. **Done when:** `npm install && npm test` passes on a fresh
clone on Windows.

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

#### A07 · Determinism test in CI ✅
1. [x] `tools/determinism.ts`: create a world, apply a seeded random stream
   of commands for 2,000 ticks, print the hash.
2. [x] Commit the expected hash as a golden file.
3. [x] Run it on both operating systems in CI; fail on any difference.
4. [x] Document how to update the golden hash on purpose.

**Needs:** A06, A02. **Done when:** CI runs it on Windows and Linux and
both match.

### B · World and visuals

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

#### B02 · Camera ✅
1. [x] Pan by drag, zoom by wheel (around the cursor), pinch on touch,
   and keyboard (arrows, + and −).
2. [x] Limits: zoom 0.3–2.6; keep the map partly on screen.
3. [x] Semantic zoom levels: Strategic below 0.6, Regional 0.6–1.35, Close
   above 1.35 (as in the concept); emit an event when the level changes.
4. [x] Smooth zoom (ease over 150 ms) that respects reduced motion.

**Needs:** B01. **Done when:** panning and zooming a test grid of 450 hexes
holds 60 fps on the target laptop.

#### B03 · Hex maths ✅
1. [x] `packages/hex`: offset (odd-row), axial and cube coordinates and
   conversions.
2. [x] Neighbours, distance, rings, spirals, lines, region-to-pixel and
   pixel-to-region, corners and edges (edge index to neighbour direction).
3. [x] Integer-only so the simulation can use it.
4. [x] Tests for every function, including wrap-free map edges.

**Needs:** A01. **Done when:** 100% of functions are tested and A has
reviewed it for use inside the simulation.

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

### C · Player experience and AI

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

#### C03 · Command types ✅
1. [x] Write `packages/sim/src/commands.ts`: `SetFocus`, `GiveOrder`,
   `CancelOrder`, `SetWayOfLife`, `AnswerDecision`, `ProposeDeal`,
   `RespondDeal`, `SetSpeed`.
2. [x] For each, list the validation rules (for example, at most two High
   focus areas; an order about a place needs a known region).
3. [x] A reviews and owns the validation code; C owns the list.

**Needs:** A06. **Done when:** types are merged and every rule is written
down.

#### C04 · AI design note ✅
1. [x] Write `docs/AI_DESIGN.md`: the planning loop, candidate actions by
   category, the scoring formula (need × focus weight × personality),
   budgets, how reasons are recorded for advisors, and how personalities set
   guidance.
2. [x] Work through three examples from the concept (tools running out,
   expansion toward tin, trade with Korran).
3. [x] Review with A for determinism and cost.

**Needs:** S01. **Done when:** A and B have reviewed and the note is merged.

**Milestone 0 exit:** CI is green on Windows and Linux; the data loads into
a deterministic tick loop; an empty themed map pans and zooms at 60 fps; the
interface shell shows sample data like the concept.

---

## Milestone 1: Map

Goal: generated maps of every type and size, drawn
with semantic zoom and fog of war, and a setup screen that starts a game.

### A · Simulation

#### A08 · Map state
1. [ ] Region table: coordinates, terrain mix (fixed-point fractions),
   climate, river edges, coast flag, special site, owner, claim strength
   per civilisation, fog state per civilisation (unknown, seen, visible).
2. [ ] Civilisation and settlement tables with ids and empty fields for
   later systems.
3. [ ] `createWorld` calls B's map generator (B05) with the map stream of
   the RNG.

**Needs:** A06, B03. **Done when:** a world created from settings contains a
full region table and its hash is stable.

#### A09 · Deposits
1. [ ] Deposit table per region: forest, game, fish, quarry, ore veins,
   farmland fertility, coal and oil (hidden until revealed), with amount,
   capacity and regrowth from the default numbers.
2. [ ] Daily regrowth system; depletion helper used later by gathering.
3. [ ] Tests: a forest cut faster than it regrows shrinks; a quarry never
   regrows.

**Needs:** A08, B06. **Done when:** tests pass and deposits show in the
region tooltip (C05).

#### A10 · Fog of war
1. [ ] Visibility: owned regions see 1 region out, settlements 2, scouts 2;
   shared maps from allies.
2. [ ] Regions once seen stay "seen" (terrain known, current owner not).
3. [ ] Technologies that reveal (prospecting, cartography, geology) use a
   `reveal` helper.

**Needs:** A08. **Done when:** tests cover each source of visibility.

#### A11 · Save format
1. [ ] `serialize(world)` and `deserialize(text)` using the canonical form
   from A06; include data and engine versions.
2. [ ] Compress saves (built-in `CompressionStream` in browsers, `zlib` in
   Node).
3. [ ] Round-trip test: save, load, keep simulating, same hash as never
   saving.

**Needs:** A06. **Done when:** the round-trip test passes after 5,000 ticks.

### B · World and visuals

#### B05 · Map generator
1. [ ] Fixed-point noise (value or simplex) using the map RNG stream.
2. [ ] Height and moisture fields; map types: one continent, several
   continents, islands (shape masks with tunable land share).
3. [ ] Climate bands from latitude and height; terrain mix per region
   (main terrain plus patches).
4. [ ] Rivers from high ground downhill along region edges to the sea or a
   lake; at least 2 rivers per 100 regions.
5. [ ] Map sizes: small (about 800 land regions), medium, the standard (about
   1,800), large (about 3,250) and the optional huge (about 8,000). Decided
   2026-12-21 in report 016.

**Needs:** B03, A05. **Done when:** 100 seeds of each type and size
generate without errors in under 300 ms each, and the same seed always gives
the same map on both operating systems.

#### B06 · Resources and fair starts
1. [ ] Place deposits by terrain with densities from the data; tin and gold
   rare.
2. [ ] Choose start regions spaced evenly for the number of civilisations.
3. [ ] Fairness check: wood, stone, food and clay within 2 regions of each
   start; distance to the nearest tin equal within 1 region.
4. [ ] Retry with the next sub-seed if the check fails (at most 20 tries,
   then relax the rule and log it).
5. [ ] Special sites and independent peoples (1 per 25 regions).

**Needs:** B05. **Done when:** all 300 test seeds pass the fairness check.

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
   colour; contested regions hatched in both colours; influence meter.
2. [ ] Fog: unknown regions covered; seen regions dimmed.
3. [ ] Minimap: owners, terrain, fog, the current view rectangle; click to
   move the camera.
4. [ ] Colour-blind-safe owner colours plus a pattern per civilisation.

**Needs:** B07, A10. **Done when:** the concept's borders, contested
hatching, fog and minimap are reproduced from real world state.

#### B10 · Performance pass 1
1. [ ] Measure on the target laptop (Ryzen 7 5825U, integrated graphics):
   frame time at each zoom on small, standard and large maps.
2. [ ] Fix the worst offenders (batching, fewer draw calls, texture caching).
3. [ ] Record results in `docs/PERFORMANCE.md`.

**Needs:** B07–B09. **Done when:** 60 fps on a standard map at every zoom,
results recorded.

### C · Player experience and AI

#### C05 · Map interaction
1. [ ] Click or tap a region to select it; hover shows a tooltip (terrain,
   known resources, owner, claim and influence).
2. [ ] Region panel on the right when no settlement is selected.
3. [ ] Keyboard: Tab cycles settlements, Esc clears selection.

**Needs:** B02, A08. **Done when:** every region shows correct information
from world state.

#### C06 · New game screen
1. [ ] Two screens before the opening story (look:
   [mockup 0.5](../mockups/ALIVE-mockup-0.5.html)): size, land, number and
   behaviour of rivals, optional rule "places can change sides" (off), world
   number (random by default); then length, the four ways to win with their
   numbers, and whether rivals can win.
2. [ ] Starts a world through `SessionView`; remembers the last settings
   locally.
3. [ ] "Quick start" with the usual settings.

**Needs:** C02, A08. **Done when:** every option reaches `createWorld`
settings and a game starts.

#### C07 · Settlement panel
1. [ ] Name, tier, capital flag, people, regions spanned.
2. [ ] Next tier: progress bar and the missing requirements in words.
3. [ ] Roles, diet groups, workers by job, store amounts, who shares the
   store.
4. [ ] Rival settlements show only what is known.

**Needs:** C02. **Done when:** it matches the concept's panel using mock
data.

#### C08 · Top bar
1. [ ] Civilisation, era, date (day, season, year from the tick), speed and
   pause.
2. [ ] Resource chips with warnings (for example "Tools 22, 18 days").
3. [ ] Research chip (current technology and percent); clicking opens the
   tree (B17 later).

**Needs:** C02. **Done when:** it matches the concept's top bar and
truncates gracefully on narrow screens.

**Milestone 1 exit:** maps of all four types and three sizes generate fairly
and render with semantic zoom, borders, fog and minimap at 60 fps; the new
game screen starts a world; selecting regions shows correct information.

---

## Milestone 2: First economy

Goal: one civilisation
gathers, crafts, builds, eats and grows; focus priorities visibly steer it;
the simulation runs in a worker; saves and replays work.

### A · Simulation

#### A12 · Population
1. [ ] Population, housing capacity, growth (0.5% a day when fed and housed,
   in fixed point), hunger (growth stops, then 1% a day leave after 5 days).
2. [ ] Workers are 60% of the population.
3. [ ] Diet groups eaten per day; growth multiplier for 1, 2 or 3 groups.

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
2. [ ] A building without inputs idles and reports why (for advisors).

**Needs:** A04, A15. **Done when:** every Stone and Bronze recipe runs in a
test.

#### A17 · Construction
1. [ ] Build queue per settlement: materials reserved, days of work by
   builders.
2. [ ] Houses, storehouse and the first production buildings.

**Needs:** A16. **Done when:** a test settlement builds houses as it grows.

#### A18 · Replays and the replay checker
1. [ ] Record seed, settings, data version and every command with its tick.
2. [ ] `tools/replay.ts`: replays a file and prints the final hash.
3. [ ] Golden replay tests in CI (two short games).

**Needs:** A11, A06. **Done when:** a recorded game replays to the same
hash on both operating systems.

#### A19 · Simulation in a Web Worker
1. [ ] `apps/client/src/session/worker.ts` runs the simulation loop at the
   chosen speed.
2. [ ] Messages: `init`, `command`, `speed`, `pause`, `save`, `load`; the
   worker replies with changes each tick (agree the change format with B).
3. [ ] `WorkerSession` implements C's `SessionView`.

**Needs:** A06, C02. **Done when:** C switches from `MockSession` to
`WorkerSession` with one line and the interface stays responsive at fast
speed.

### B · World and visuals

#### B11 · Settlement layouts
1. [ ] Inside a settlement's region, place houses around a centre, avoiding
   rivers and water; fields on neighbouring plains; each building at a
   sensible spot (sawmill by forest, dock on the coast).
2. [ ] Layout comes from the region seed plus the building list, so it
   stays stable as buildings are added.
3. [ ] Places spread over 1 to 7 regions, each with its own part, and empty
   regions after a famine (look: item 109 of the checklist).

**Needs:** B08, A17. **Done when:** a settlement grows visibly and stably as
its buildings change.

#### B12 · A living map
1. [ ] Villagers: count proportional to workers by job; they walk between
   homes and job sites.
2. [ ] Carts on roads between store groups; smoke from homes and kilns.
3. [ ] Seasonal tint; movement interpolated between ticks.
4. [ ] Only at Close zoom for villagers; carts from Regional.

**Needs:** B11, A19. **Done when:** the Close view looks like the concept's
Close view.

#### B13 · Roads
1. [ ] Draw roads from the road graph as smooth paths; paved roads look
   different.
2. [ ] Road under construction shown dashed.

**Needs:** A15. **Done when:** roads match the state at every zoom.

#### B14 · Rendering from worker changes
1. [ ] Apply each tick's changes to render objects instead of rebuilding.
2. [ ] Selection highlight, settlement labels with halo, tier icons at
   Strategic zoom.

**Needs:** A19. **Done when:** a 10-year game at fast speed renders without
stutter.

### C · Player experience and AI

#### C09 · Civilisation AI v1
1. [ ] `sim/src/ai/assess.ts`: needs (days of food, housing room, tool days,
   materials for the next tier).
2. [ ] Candidate actions: labour shares, build (house, storehouse,
   production buildings), research choice (placeholder).
3. [ ] Score = need × focus weight × personality weight; take the best
   within the worker and goods budget.
4. [ ] Store a reason with every chosen action.
5. [ ] Deterministic: fixed point, stable sort with id tie-breaks.

**Needs:** A13–A17, C04. **Done when:** a civilisation left alone survives
and grows for 10 years on 20 seeds, and changing focus changes its work.

#### C10 · Guidance panel
1. [ ] Focus priorities (Low, Normal, High; at most two High) sending
   `SetFocus`.
2. [ ] Orders list: up to three, with progress and cancel (the order box and
   cards come in C26).
3. [ ] Way of life: six areas, three choices each, as in the mockup.
4. [ ] Show that a change was received ("Workers will shift within 5 days").

**Needs:** C03, A19. **Done when:** every control sends a valid command and
the world responds within 5 game days.

#### C11 · Advisors v1
1. [ ] Turn AI reasons and system warnings into messages from the Steward,
   Pathfinder, Scholar and Envoy.
2. [ ] Levels (note, warning, urgent) and rate limits (one per advisor per
   minute, urgent immediately).
3. [ ] Feed with newest first; click a message to jump to the place.

**Needs:** C09. **Done when:** a 10-year game produces readable messages
that explain what happened and why.

#### C12 · Live state store
1. [ ] A small store fed by `WorkerSession`; selectors per panel so only
   changed panels redraw.
2. [ ] Replace `MockSession` everywhere.

**Needs:** A19. **Done when:** panels update every tick without dropping
frames.

**Milestone 2 exit:** one civilisation on a generated map gathers, crafts,
builds, eats and grows for 10 years; changing focus visibly changes its work
within 10 seconds; saves and replays reproduce the same hash; the map looks
like the concept's Regional and Close views.

---

## Milestone 3: Stone and Bronze

Goal: play from the Stone era into the Bronze era with
research, tiers, roles, claims, founding, decisions and advisors.

### A · Simulation

#### A20 · Research and technology effects
1. [ ] Research per day from people, Learning role and knowledge goods; cost
   per technology from the data; needed goods used up.
2. [ ] One handler per effect type (yield, recipe, building, fewer inputs,
   storage, movement, reveal, land, growth, learning, influence,
   environment, victory).
3. [ ] Era advance: signature technology available after six of the previous
   era.

**Needs:** A16. **Done when:** every effect type has a test.

#### A21 · Structured effects for Stone and Bronze
1. [ ] In `tech_tree.py`, add parameters to all 22 Stone and Bronze
   technologies (for example `yield berries +50%`).
2. [ ] Regenerate the JSON; the loader checks parameters by effect type.

**Needs:** A20, A03. **Done when:** all 22 load and apply in tests.

#### A22 · Tiers and roles
1. [ ] Tier check daily: population plus requirements from the data;
   upgrade when met; never demote.
2. [ ] Spreading: 100 people a region, the points, crowding and empty
   regions, as in [SETTLEMENT_DESIGN.md](../SETTLEMENT_DESIGN.md).
3. [ ] Roles from village tier on; a second role at town; changing role
   takes time.

**Needs:** A17, A20. **Done when:** a test settlement goes from camp to
town with the right requirements.

#### A23 · Territory and influence
1. [ ] Claims grow in worked regions; reach by tier, measured from every
   region a place covers.
2. [ ] Contested regions: shared deposits at reduced yield; influence from
   distance, tier, work, culture and trade; regions tip slowly.
3. [ ] Regions a settlement covers never change hands (unless the optional
   setting is on).
4. [ ] An order on a contested region waits until the land is won, then steers
   the place there.
5. [ ] The stages of a people: needs, the step and its decision card, ways to
   rule, places held well and falling back, as in
   [STAGES_DESIGN.md](../STAGES_DESIGN.md). Item 24 may make this its own task.

**Needs:** A08, A22. **Done when:** two test civilisations contest a region
and it tips to the one with more influence.

#### A24 · Founding settlements
1. [ ] Settlers (10 people) travel as a mover to a known, unclaimed region,
   at least 4 regions from the centre of the civilisation's other places.
2. [ ] On arrival they found a camp with starting stores.

**Needs:** A23. **Done when:** the AI can found a camp 3 regions away.

#### A25 · Balance harness v1
1. [ ] `tools/harness.ts`: run N AI-only games headless at maximum speed.
2. [ ] Report era times, population curves, shortages, idle buildings,
   stalls, and write a CSV plus a short summary.
3. [ ] Run 50 games in under 10 minutes.

**Needs:** C09, A20. **Done when:** the harness reports the time to the
Bronze era across 50 seeds.

### B · World and visuals

#### B15 · Era, tier and role visuals
1. [ ] Building sprites for Stone and Bronze (huts, brick houses, kilns,
   smelters, markets).
2. [ ] Tiers look distinct at every zoom; roles add their features (fields,
   quarries, docks, kilns).
3. [ ] A short celebration effect when a settlement moves up a tier.

**Needs:** B11, A22. **Done when:** each tier and role is recognisable at a
glance.

#### B16 · Territory visuals
1. [ ] Claims grow smoothly; contested hatching; influence meter moves.
2. [ ] Settlers walk to their new region; a camp appears.
3. [ ] Each stage of a people has its own border, badge and seat (look: mockup
   0.2, and item 111 of the checklist for earlier eras).

**Needs:** B09, A23, A24. **Done when:** founding and border changes read
clearly without opening any panel.

#### B17 · Technology tree screen
1. [ ] Bring the existing graph view into the game.
2. [ ] Live states: known, available, researching (with percent), locked;
   costs and needs from the data.
3. [ ] Click a technology to see why the AI would or would not pick it.

**Needs:** A20. **Done when:** the tree reflects live research in a game.

#### B18 · Performance pass 2
1. [ ] Standard map, 4 civilisations, 6 settlements each, Close zoom over a
   town.
2. [ ] Fix problems; update `docs/PERFORMANCE.md`.

**Needs:** B15, B16. **Done when:** 60 fps in that scene.

### C · Player experience and AI

#### C13 · Civilisation AI v2
1. [ ] Research choice by focus, needs and era gateway.
2. [ ] Expansion: follow orders, send settlers, choose camp sites.
3. [ ] Roles and tier pursuit.

**Needs:** C09, A20–A24. **Done when:** the harness shows the Bronze era in
15–25 minutes at normal speed on a medium game, with no stalls.

#### C14 · Decisions v1
1. [ ] Triggers (with A, in the simulation): hardship, discovery,
   newcomers, depletion, new era; one every 3–5 minutes.
2. [ ] Decision card: two or three options, consequences, the advisor's
   recommendation.
3. [ ] Pause in single player (setting to turn off).

**Needs:** C11, A20. **Done when:** a 30-minute game shows 6–10 decisions,
each with a visible effect.

#### C15 · Panels complete for Stone and Bronze
1. [ ] Settlement and region panels show every new system.
2. [ ] Research panel; "what the next tier needs" everywhere it matters.

**Needs:** C07, A22. **Done when:** every number in the concept's panels
comes from the real game.

#### C16 · First-time hints
1. [ ] Short hints for the first five minutes: focus panel, zooming,
   advisors, first decision.
2. [ ] Dismissible and never shown again.

**Needs:** C10. **Done when:** a new player can explain what focus
priorities do after five minutes.

**Milestone 3 exit:** a player can go from the Stone era into the Bronze era
with founding, claims, tiers, roles, research, decisions and advisors; the
harness shows healthy pacing.

---

## Milestone 4: Rivals and diplomacy

Goal: AI rivals with personalities that trade, teach,
contest borders and apply pressure; a diplomacy screen; scenarios; victory.

### A · Simulation

#### A26 · Several civilisations and independent peoples
1. [ ] Every system works per civilisation; fog per civilisation.
2. [ ] Independent peoples: trade with them or persuade them to join.

**Needs:** A23. **Done when:** a 6-civilisation game runs 30 minutes in the
harness without errors.

#### A27 · Diplomacy rules
1. [ ] Trust matrix, events and drift from the vision's defaults; levels.
2. [ ] Deals: trade agreements (goods move by caravan), knowledge agreements,
   border treaties, alliances.
3. [ ] Pressure: embargo (routes blocked), border claim, outbidding,
   withholding knowledge.
4. [ ] War: declaring, the five goals, strength, clashes, sieges, points, peace
   terms, loyal peoples and allies, as in [WAR_DESIGN.md](../WAR_DESIGN.md). Item 24
   may make this its own task.

**Needs:** A26. **Done when:** every trust event and deal type has a test.

#### A28 · Winning
1. [ ] Prosperity, Knowledge, Influence and Conquest, any mix on, first one
   reached wins, with the last year before each, as in
   [WINNING_DESIGN.md](../WINNING_DESIGN.md).
2. [ ] The council and its votes; goals from the setup; rivals can win or not.
3. [ ] What rivals aim for; the early word and the last-year messages.
4. [ ] End-of-game summary data, and playing on after a win.

**Needs:** A27. **Done when:** each victory can be reached in a test
scenario.

#### A29 · Scenario format
1. [ ] JSON scenario: map (generated settings or hand-made file), civilisations,
   starting state, goals, scripted events, victory.
2. [ ] Loader and validation.

**Needs:** A28. **Done when:** C can write a scenario without code changes.

### B · World and visuals

#### B19 · Diplomacy on the map
1. [ ] Trade routes with caravans; embargo markers; alliance borders; shared
   fog.
2. [ ] Strategic zoom shows trade routes as lines.
3. [ ] War on the map: fighters, banners, stakes, sieges and peace (look:
   [mockup 0.3](../mockups/ALIVE-mockup-0.3.html)).

**Needs:** A27. **Done when:** every deal and pressure tool is visible on
the map.

#### B20 · Sea travel
1. [ ] Boats on sea routes; docks on coastal settlements.

**Needs:** A27. **Done when:** island maps show sea trade.

#### B21 · Map editor
1. [ ] Paint terrain, rivers, resources, special sites and start positions.
2. [ ] Save and load hand-made maps in the scenario format.

**Needs:** B05, A29. **Done when:** C builds a campaign map with it.

### C · Player experience and AI

#### C17 · Rival personalities
1. [ ] Trader, scholar, expansionist, builder, isolationist.
2. [ ] Each sets its guidance every season and judges deals by value ×
   trust × personality.
3. [ ] Rivals propose deals to the player.
4. [ ] When rivals start wars: calm, normal and fierce, with warnings, as in
   [WAR_DESIGN.md](../WAR_DESIGN.md).

**Needs:** C13, A27. **Done when:** in the harness, personalities produce
visibly different games.

#### C18 · Diplomacy screen
1. [ ] Civilisation list with trust bars, levels and recent events.
2. [ ] Deal composer: offer and ask goods, agreements, treaties.
3. [ ] Incoming offers; pressure tools with their trust cost shown.

**Needs:** A27. **Done when:** every deal type can be made from the screen.

#### C19 · Decisions v2
1. [ ] Offers and rival events as decisions; 30-second timer mode for
   multiplayer.

**Needs:** C14, A27. **Done when:** timer mode picks the recommendation on
time-out.

#### C20 · First three scenarios
1. [ ] "Ten-year drought", "Trading capital", "The tin race".
2. [ ] Each with goals, briefing text and a score.

**Needs:** A29. **Done when:** each is playable start to finish.

**Milestone 4 exit:** four-civilisation games with rivals that trade, teach,
contest borders and embargo; a working diplomacy screen; three scenarios;
a victory screen.

---

## Milestone 5: Multiplayer and more eras

Goal: 2–4 players online without desync; Iron and
Medieval eras; campaign and six scenarios.

### A · Simulation

#### A30 · Multiplayer server
1. [ ] Node.js server with `ws`: rooms, invite codes, up to 4 players.
2. [ ] Tick clock; commands stamped 3 ticks ahead; confirmations 10 times a
   second.
3. [ ] The server runs the simulation; snapshots for late joiners and
   reconnecting players.
4. [ ] Daily hash comparison; a client with a different hash reloads the
   server snapshot.

**Needs:** A18, A11. **Done when:** two browsers play the same game and
stay in sync for an hour.

#### A31 · Lockstep in the client
1. [ ] The worker advances only to confirmed ticks; shows "waiting for
   players" if the server is slow.
2. [ ] Reconnect without losing the game.

**Needs:** A30. **Done when:** pulling a network cable for 30 seconds and
reconnecting resumes the game.

#### A32 · Iron and Medieval eras
1. [ ] Structured effects for all 23 technologies.
2. [ ] New mechanics: guilds (fewer inputs), water mills (no workers),
   council votes, city landmarks, cities spanning regions.

**Needs:** A21. **Done when:** a harness game reaches the end of the
Medieval era.

#### A33 · Load test
1. [ ] 4 clients plus bots for 2 hours; record bandwidth and desyncs.

**Needs:** A31. **Done when:** no desyncs and under 5 KB per second per
player.

### B · World and visuals

#### B22 · Iron and Medieval visuals
1. [ ] Buildings, landmarks, walls of towns, cities across regions.

**Needs:** A32. **Done when:** a Medieval city reads clearly at every zoom.

#### B23 · Polish
1. [ ] Transitions between zoom levels, weather and seasons, small
   animations (mills turning, boats rocking).

**Needs:** B12. **Done when:** a playtester describes the map as alive.

#### B24 · Performance pass 3
1. [ ] Large map, 8 civilisations, late game.

**Needs:** B22. **Done when:** 60 fps at Strategic and Regional zoom, 45+ at
Close.

### C · Player experience and AI

#### C21 · Lobby
1. [ ] Create or join a room by code; player list; choose civilisation and
   colour; settings; ready.
2. [ ] In game: player list, connection status, short preset messages.

**Needs:** A30. **Done when:** four friends can start a game in under a
minute.

#### C22 · Campaign
1. [ ] Four chapters, one per era, each teaching one system (focus and
   growth; founding and claims; trade and diplomacy; cities and influence).
2. [ ] Progress saved locally.

**Needs:** A29, B21. **Done when:** a new player completes chapter 1
without outside help.

#### C23 · Scenarios four to six
1. [ ] For example "River kingdoms", "Island traders", "The great library
   race".

**Needs:** A29. **Done when:** six scenarios in total are playable.

#### C24 · Civilisation AI v3
1. [ ] Iron and Medieval: guilds, universities, cities, landmarks, council
   votes.

**Needs:** C17, A32. **Done when:** AI rivals reach the Medieval era in
balanced games.

**Milestone 5 exit:** 2–4 players finish a medium game online without
desync; the Stone to Medieval eras are complete; the campaign and six
scenarios are playable.

---

## Milestone 6: Release

Goal: balanced, polished and released.

| ID | Owner | Task | Done when |
| --- | --- | --- | --- |
| R01 | A | Tune default numbers with the harness: short 20–40 min, medium 1–2 h | 50-game runs hit the targets |
| R02 | All | Three playtest rounds with outside players; triage feedback the next day | Each round's top 5 issues fixed |
| R03 | B | Final art pass, colour-blind check, contrast check in both themes | Passes on every screen |
| R04 | B | Final performance check on the target laptop | Budgets in ENGINE_DESIGN met |
| R05 | C | Tutorial and advisor text pass; settings (speed, decisions pause, theme) | Playtesters understand every message |
| R06 | A | Save compatibility, bug bash, release build, server hosting | A clean install plays single and multiplayer |
| R07 | A | Update the public site with a playable single-player build | Site live |
| R08 | All | Release checklist and announcement | Released |

---

## Hand-offs between people

These are the points where one person waits for another. Agree them early
and build against mocks until they land.

| Hand-off | From → to | Needed by | Mock until then |
| --- | --- | --- | --- |
| `SessionView` interface | C and A | Nov 22 | C's `MockSession` |
| Fixed-point and RNG helpers | A → B | Nov 22 | B waits to start B05 |
| Client app and theme tokens | B → C | Nov 22 | Plain page with the concept's CSS variables |
| Command types | C → A | Nov 25 | Commands logged, not applied |
| Hex maths | B → A, C | Nov 25 | — |
| Data JSON and loader | A → B, C | Nov 27 | Hand-written fixture |
| AI design note | C → A, B | Nov 29 | — |
| Map generator | B → A | Dec 6 | A's flat test map |
| Fog and region state | A → B | Dec 9 | Fixture world |
| Worker change format | A and B | Dec 18 | B renders from full state |
| Economy systems | A → C (AI) | Dec 22 | C plans against fake numbers |
| AI reasons | C → C (advisors) | Dec 29 | Scripted messages |
| AI v1 for the harness | C → A | Dec 31 | Harness runs a trivial fixed plan |
| Research and effects | A → B (tree), C (AI) | Jan 15 | Static tree |
| Diplomacy rules | A → B, C | Feb 12 | Mock deals |
| Scenario format | A → C, B | Feb 19 | — |
| Map editor | B → C | Feb 28 | Generated maps for scenarios |
| Server | A → C (lobby) | Mar 15 | Local fake room |

**Critical path:** A05 → A06 → A12–A17 → C09 → C13 → A25 balance → A30 →
release. A protects this path first; B and C pick up any A task that blocks
them if A is behind.

## Concept parity

Every feature in the concept mockup and the task that delivers it:

| Concept feature | Task |
| --- | --- |
| Hex map with clean illustrated terrain, forests, hills, mountains, rivers | B05, B07, B08 |
| Semantic zoom: Strategic, Regional, Close | B02, B08 |
| Settlements with houses, fields, smoke, villagers | B11, B12 |
| Caravans on roads | B12, B13 |
| Borders, contested hatching, influence meter | B09, B16, A23 |
| Fog of war | A10, B09 |
| Minimap with view rectangle | B09 |
| Top bar: era, date, stores, tool warning, research, speed | C08 |
| Guidance: focus (two High), orders, way of life | C10, C26 |
| Settlement panel: tier progress, roles, diet, workers, stores | C07, C15 |
| Advisors feed | C11 |
| Decision card with recommendation and timer | C14, C19 |
| Rival settlements with limited information | C07, A10 |
| Light and dark themes | B01, C01 |
| Phone layout | C01 |

## Extras

Not yet planned as tasks: the great projects of each era, designed in
[PROJECTS_DESIGN.md](../PROJECTS_DESIGN.md) (checklist item 24 places them), a fifth and sixth rival personality, more scenarios, an isometric view
prototype. The eras after Medieval are now part of the game (decided
2026-12-21): all seven, up to Modern.

## Change log

| Date | Change | By |
| --- | --- | --- |
| 2026-11-16 | First draft | — |
| 2026-12-19 | One builder instead of three; build order by version; orders replace directives; way of life replaces policies | A |
| 2026-12-21 | No target dates; the game goes past the Medieval era; progress tracked in CHECKLIST.md | Lucas |
