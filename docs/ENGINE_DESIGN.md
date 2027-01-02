# ALIVE: engine design

Status: first draft for the team to edit. Started 2026-11-16.
Follows [GAME_VISION.md](GAME_VISION.md) (what the game is) and
[TECH_TREE.md](TECH_TREE.md) (eras, goods, technologies, default numbers).
This document covers how the game is built.

How to edit: change anything, but record settled choices in the
[decision log](#decision-log) and move answered items out of
[open questions](#open-questions).

## Goals

1. **One simulation everywhere.** The same TypeScript code runs the game in a
   player's browser (single player) and on the server (multiplayer).
2. **Deterministic.** The same starting world plus the same player commands
   always gives the same result, on every machine. This makes multiplayer
   cheap, replays tiny and bugs reproducible.
3. **Real time with pause,** at slow, normal and fast speeds.
4. **Data-driven.** Eras, goods, recipes, technologies and numbers come from
   the design data, not code.
5. **Smooth on modest hardware.** 60 frames per second on a standard map on a
   Ryzen 7 5825U laptop with integrated graphics.
6. **The view is separate from the simulation,** so the drawing can change
   (or become isometric or 3D later) without touching game rules.

## Architecture

```mermaid
flowchart LR
  data["Design data<br/>tech_tree.py → game_data.json"] --> sim
  subgraph Browser
    ui["Interface<br/>panels, advisors, decisions"] -->|guidance commands| worker
    subgraph worker["Web Worker"]
      sim["Simulation<br/>world state + systems + AI"]
    end
    worker -->|state each tick| render["Map renderer<br/>WebGL 2D"]
    worker -->|state each tick| ui
  end
  subgraph Server["Server (multiplayer only)"]
    lobby["Lobby and rooms"] --> relay["Command relay<br/>and tick clock"]
    relay --> ssim["Same simulation<br/>(authority, saves)"]
  end
  worker <-->|WebSocket: commands and tick confirmations| relay
```

| Package | What it holds | Runs in |
| --- | --- | --- |
| `game/packages/data` | The exported design data, its TypeScript types and a loader that checks it | Everywhere |
| `game/packages/sim` | World state, systems, commands, the civilisation AI, save and replay | Browser worker, server, tests |
| `game/packages/hex` | Hex grid maths (coordinates, neighbours, distance), integers only | Everywhere |
| `game/packages/mapgen` | Deterministic map generator, called when a world is created | Browser worker, server, tests |
| `game/packages/net` | Message types and encoding for the WebSocket protocol | Browser, server |
| `game/apps/client` | Map renderer, interface, single-player loop, connection to the server | Browser |
| `game/apps/server` | Rooms, command relay, the authoritative simulation, saves | Node.js |
| `game/tools` | Headless runner, balance harness, replay checker | Node.js |

The new game lives in a `game/` folder in this repository, so the current
Python sandbox stays untouched and runnable.

**Tooling:** TypeScript in strict mode, Node.js 22 LTS, npm workspaces, Vite
for the client build, Vitest for tests, the `ws` library for WebSockets,
PixiJS for the map, Preact for the interface panels.

## The simulation

### Time

| Unit | Default |
| --- | --- |
| Tick | 1/20 of a game day; 10 ticks per second at normal speed |
| Game day | 2 seconds at normal speed (20 ticks) |
| Speeds | Slow 5, normal 10, fast 20 ticks per second |

Most economy runs once per game day; only movement (caravans, scouts,
settlers) and timers run every tick. Daily work is spread across the 20 ticks
of a day (one slice of civilisations or regions per tick) so no single tick
is slow.

### Determinism rules

These rules exist because the current sandbox's own CI test fails on Linux:
a hash of a run differs between Windows and Linux. The new engine must not
repeat that.

- **No floating-point numbers in game state.** Quantities are integers in
  thousandths (1.5 wood is stored as 1500). Rates and multipliers use the
  same fixed-point scale.
- **One seeded random number generator** per world (a small, fast,
  well-known algorithm), with separate streams for map generation, events
  and AI so adding a feature does not reshuffle everything else.
- **Stable order.** Everything is stored in arrays sorted by id; no
  iteration over unordered collections.
- **No outside input.** The simulation never reads the clock, the screen or
  `Math.random`.
- **A state hash** is computed every game day, a twentieth of the world in each
  tick (`DailyFingerprint`). Tests and multiplayer compare hashes. A difference
  shows in the hash of the same day or of the next one.

### World state

Plain data, easy to save and compare:

| Table | Holds |
| --- | --- |
| Map | Hex regions (axial coordinates): terrain mix, climate, rivers, special sites, owner, claim strengths, fog per civilisation |
| Deposits | Per region: forests, game, fish, quarries, ore and tin veins, coal and oil, with what is left and the full size. Farmland fertility is kept in the region itself |
| Civilisations | Guidance (focus, orders, way of life), how far a changed way of life has settled in, known technologies, research progress, trust with others, who shares maps with it, when the last scout and the last settlers left and what holds the next ones back, advisor messages |
| Settlements | Region(s), tier, population, role(s) and the one it changes to, buildings, people who are away, workers by job, goods being made and why one stopped, buildings wanted and the work done on them, the AI's reasons of the day, stores link |
| Roads | One row for each pair of neighbouring regions with a road between them |
| Stores | One store per road-connected group of settlements: amounts of every good. Named after the first settlement in it |
| Movers | Caravans, settlers, scouts: home, the step they are on, when it ends, cargo or what they found. Scouts choose their way step by step, and settlers the shortest way to their goal |
| Deals | Trade agreements, knowledge agreements, treaties, alliances |
| Events | Pending decisions; droughts and floods of this year and of the last two: kind, regions, first and last day |

Villagers and carts drawn on the map are **not** in the state. The client
derives them from the state (workers by job, routes) so the map looks alive
without simulating individuals.

### Systems, in order

| # | System | How often |
| --- | --- | --- |
| 1 | Apply commands scheduled for this tick | Every tick |
| 2 | Movers advance; arrivals deliver goods or found settlements | Every tick |
| 3 | Civilisation AI plans (one civilisation per tick, in turn) | Daily per civilisation |
| 4 | Labour: assign workers to jobs from the AI's plan | Daily |
| 5 | Tools: the day's wear, and how fast each place works; then gathering from deposits at that rate | Daily |
| 6 | Crafting in buildings, and by hand where that is possible; then building, the most important first | Daily |
| 7 | Stores: merge or split road-connected groups; what is over the room is lost | Daily |
| 8 | Eating and diet groups, then spoilage | Daily |
| 9 | Population growth, hunger, housing; then tiers and roles; then spreading | Daily |
| 10 | Research and teaching | Daily |
| 11 | Territory: claims, contested regions, influence | Daily |
| 12 | Diplomacy: deals run, trust changes and drift | Daily |
| 13 | Sight: what each people sees, and what it remembers | Daily |
| 14 | Environment: regrowth, depletion, events such as droughts | Daily |
| 15 | Decisions: create, time out | Daily |
| 16 | Winning check | Daily |

Since then the design notes added more daily work. In order, after spreading: claims, stages, war, winning.

Each system is a pure function of the state and the design data, so it can be tested alone.

### Technology effects

The tree in `tech_tree.py` currently describes effects in words plus a type
(`yield`, `recipe`, `storage` and so on). The engine needs them as
parameters, for example `{type: "yield", resource: "berries", percent: 50}`.
Adding these parameters to the data is the first data task. The simulation
keeps one handler per effect type (about a dozen), so new technologies need
no new code unless they introduce a new kind of effect.

## Commands: how guidance enters the game

Every player action is a command. Commands are the only way to change the
world, which keeps single player, multiplayer and replays identical.

| Command | Example |
| --- | --- |
| Set focus | Trade to High, technology to Low |
| Give or cancel an order | Expand toward region 4,7 |
| Change the way of life | Food: save for winter |
| Answer a decision | Ration food |
| Propose, accept or reject a deal | 10 tin a season for 20 grain |
| Set speed or pause | Fast (host only in multiplayer) |

Whoever receives a command adds which people it is for, so a player can only command their own.
The simulation checks every command and ignores illegal ones, as today's
sandbox already does with its list of legal actions.

## The civilisation AI

The full design is in [AI_DESIGN.md](AI_DESIGN.md) (2026-12-21); this is the short version.
The basics (food, homes, tools, storage) are built since report 056, in `sim/src/ai`. `planDay` plans one place a day.

One AI carries out guidance for every civilisation; rival civilisations add
a personality layer that sets their guidance the way a player would.

- **Planning, once a game day per civilisation:** list candidate actions
  (build, assign workers, research, send settlers or scouts, propose deals),
  score each from needs (shortages, growth, tier requirements) × focus
  priorities × personality, then take the best ones within a budget of
  workers and goods.
- **Orders** add a large bonus to actions that serve them.
- **Every chosen action keeps its reason,** which is what advisors show
  ("Because trade is High, I sent a caravan to the Reed People").
- **Personalities** (trader, scholar, expansionist and others) set rivals'
  focus each season and weight how they judge deals.
- **Deterministic and cheap:** no learning inside the game loop. The
  reinforcement-learning work stays a separate Python experiment that can
  drive the headless runner.

## Single player

The simulation runs in a Web Worker so the interface never stutters. Each
tick the worker sends the renderer only what changed, and only what the
player's people knows. Commands are carried out between two ticks, also while
the game is paused. In single player the world stands still while the page is
hidden, as when another browser tab is shown. The code is in `apps/client/src/session`. The renderer
interpolates between ticks so movement is smooth at any frame rate, as the
current web interface already does.

## Multiplayer

**Model: deterministic lockstep through the server.** Players send commands,
not state; every browser runs the same simulation.

1. A player's command goes to the server.
2. The server stamps it to run 3 ticks ahead (0.3 seconds at normal speed)
   and sends it to everyone.
3. The server sends a tick confirmation 10 times a second, with any commands
   for that tick. Browsers only advance to ticks the server has confirmed.
4. Browsers send their state hash once a game day; a mismatch means a bug,
   and that browser reloads from the server's snapshot.
5. The server also runs the simulation, so it holds the true state for
   saves, reconnecting and late joiners (snapshot plus commands since).

Why lockstep: guidance is infrequent and the world is large, so sending a
few commands is far cheaper than sending the world's state.

**Known trade-off:** every browser holds the whole world, so a determined
player could read past the fog of war. For a non-combat game of 2–4 players
this is acceptable for the first release; hiding state per player would need a different
model later.

**Rooms:** a host creates a room and shares an invite code. No accounts in
the first release. The host controls speed and pause; decisions do not pause the game
(30-second timer, as in the vision).

## Saves and replays

- **Save:** a compressed snapshot of the state plus the data and engine
  version. Until release only the version that made a save can load it. The layout of the file is in
  `packages/sim/src/save/save-file.ts`. Beside the world it holds the recording so far and what the
  screen wants back: the advisors' messages, the trends, the speed and the view of the map.
- **Where saves are kept:** in the browser's database (IndexedDB), and as a file when the player downloads one. A game
  saves by itself after every five minutes of play and when it is left.
- **Replay:** the seed, the map settings, the opening choices and the list of commands. Because
  the simulation is deterministic, that is enough to replay a whole game, and
  it is only a few kilobytes. The current sandbox's recorded runs and the
  public replay demo carry over this way. Until release only the version that made a recording plays
  it. The code is in `packages/sim/src/replay`.

## The map

### Regions (defaults)

| Setting | Default |
| --- | --- |
| One region | Roughly a valley, a forest or a stretch of coast, about 15 km across |
| Small map | About 800 land regions, 2 rivals (up to 5) |
| Medium map, the standard | About 1,800 land regions, 4 rivals (up to 7) |
| Large map | About 3,250 land regions, 6 rivals (up to 9) |
| Huge map, optional | About 8,000 land regions, 15 rivals. For fast computers: the game says so when it is chosen |

Decided 2026-12-21 from the speed test in
[approval report 016](approvals/016-world-size/index.html). The test used stand-ins for rules that
are not built, so measure again (`npm run speed`) as each one is. On the target laptop the huge map
took 11.7 ms an average tick, over the budget below, but under the 50 ms a tick has at fast speed.

### Generation

1. Height and moisture from seeded noise, shaped by the map type (one
   continent, several continents, islands).
2. Climate bands from latitude and height; terrain mix per region.
3. Rivers flow downhill along region edges to the sea or lakes.
4. Resources by terrain, with rare ones (tin, gold) placed sparingly.
5. Fair starts: each start has wood, stone, food and clay within 2 regions,
   and the same distance to the nearest tin, within 1 region. All are counted in steps on foot.
6. Special sites, and one small independent people for every 50 land regions. None lives across the ocean.

A map without fair starts is thrown away and the next one is made, at most 20 times.

Hand-made maps are data files in the same format.

### Inside a region

The landscape inside each hex (where buildings, fields and trees sit) is
generated by the client from the region's seed and its current buildings. It
is cosmetic, so it lives in the renderer, not the simulation.

## The renderer

- **PixiJS** (WebGL) draws the map, with batched sprites so thousands of
  trees, houses and villagers stay fast on integrated graphics.
- **Clean illustrated sprites are drawn by code** from simple shapes into a
  texture atlas when the game loads. No artist is needed for the first release, and light
  and dark themes come from the same shapes.
- **Layers:** terrain, rivers and roads, fields and forests, buildings,
  villagers and carts, borders and claims, fog of war, labels and icons.
- **Semantic zoom:**

| Zoom | Shows |
| --- | --- |
| Strategic | Region colours, borders, settlement icons and tiers, key numbers, trade routes |
| Regional | Buildings, fields, forests, roads, contested regions |
| Close | Villagers at work, carts, smoke, small detail |

- **Only what is on screen is drawn.** Terrain is kept in the graphics card's
  memory as shapes, in pieces of 18 by 12 regions, until it changes. Shapes stay
  sharp at every zoom and need less memory than textures.

## The interface

Panels are built with Preact and the light and dark colour tokens from the
current web interface:

- **Top bar:** era, date, speed, pause.
- **Guidance panel:** focus priorities, orders, way of life.
- **Advisors feed** and **decision cards**.
- **Settlement panel:** tier and what the next tier needs, roles, stores,
  workers.
- **Diplomacy screen:** trust levels, deals, pressure tools.
- **Technology tree:** the graph view already built, fed by live progress.
- **Minimap.**

## Performance budget

| Part | Budget on the target laptop |
| --- | --- |
| Simulation, average per tick | Under 4 ms on a medium map. A huge map may go over |
| Simulation, worst daily slice | Under 10 ms |
| Rendering a frame | Under 8 ms (60 frames per second) |
| Memory | Under 500 MB in the browser |
| Network | Under 5 KB per second per player |

The headless runner measures the simulation budget in CI on every change.

## Testing

- **Unit tests** for each system.
- **Determinism tests:** the same seed and commands give the same hash in
  Node.js and in a browser, on Windows and on Linux.
- **Golden replays:** a few recorded games must replay to the same final
  hash; a deliberate rule change updates them on purpose.
- **Data checks:** the loader rejects data that fails the tree checks.
- **Balance harness:** runs many AI-only games headless and reports how long
  each era takes, which victories happen and where economies stall. This is
  how the default numbers get tuned.

## Order of work

The detailed tasks, owners and hand-offs are in [BUILD_PLAN.md](BUILD_PLAN.md).
The months below are from the first draft and are no longer targets
(changed 2026-12-21); progress is in [CHECKLIST.md](CHECKLIST.md).

| When | Milestone | Done when |
| --- | --- | --- |
| Late Nov 2026 | Foundations | `game/` workspace, data export to JSON, simulation tick loop, determinism test passing on Windows and Linux CI |
| Dec, first half | Map | Generated hex maps of all four types, drawn with semantic zoom, fog of war, pan and zoom at 60 fps |
| Dec, second half | First economy | One civilisation gathers, crafts, stores, eats and grows; focus priorities steer the AI; runs in a worker; saves and replays |
| Jan 2027 | Stone and Bronze | Buildings, tiers, roles, founding, claims and influence; Stone and Bronze technologies with structured effects; advisors |
| Feb 2027 | Rivals and diplomacy | Rival personalities, trust, deals, pressure tools, decisions, scenarios |
| Mar 2027 | Multiplayer and more eras | Server, rooms, lockstep, reconnecting; Iron and Medieval; campaign |
| Apr 2027 | Release | Balancing with the harness and playtests, performance, polish |

## Risks

| Risk | Mitigation |
| --- | --- |
| Determinism bugs | Fixed-point state, daily hashes, determinism tests in CI from the first week |
| The AI makes poor choices | Scored actions with visible reasons; the balance harness catches stalls early |
| Rendering slows with many sprites | Batching, culling and cached terrain, measured from the map milestone on |
| Scope | Eras are data, so the eras after Medieval are added as data and art |
| Team new to TypeScript | Strict types and small packages; the simulation is plain functions over plain data |

## Open questions

- **Hosting:** where the multiplayer server runs.
- **Data generator:** keep `tech_tree.py` as the design tool, or move it to
  TypeScript once the engine exists.
- **Region size:** confirm about 15 km for one region in the first playable map.
- **Fog of war and cheating:** whether lockstep's trade-off is acceptable
  after the first release.

## Decision log

| Date | Decision | Notes |
| --- | --- | --- |
| 2026-11-16 | Deterministic simulation in TypeScript, shared by browser and server | Fixed-point state, seeded randomness, daily state hash |
| 2026-11-16 | Multiplayer by lockstep through the server | Commands, not state; server also simulates for saves and late joiners |
| 2026-11-16 | Single player runs in a Web Worker | No install, no server |
| 2026-11-16 | PixiJS for the map, Preact for panels, `ws` for WebSockets, Vite and Vitest | |
| 2026-11-16 | New game in a `game/` folder of this repository | Python sandbox kept |
| 2026-11-16 | Default region size and map sizes | About 15 km regions; 80 / 200 / 450 land regions |
| 2026-12-21 | Map sizes: 800, 1,800, 3,250 and an optional 8,000 land regions | Replaces 80 / 200 / 450. After the speed test of report 016 |
