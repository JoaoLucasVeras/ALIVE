# Instructions for AI coding agents

Read this file first. It tells you what this repository is, how the work is
organised, which documents matter and the rules you must follow. Claude Code
loads it through `CLAUDE.md`, together with the builder's rule book
[docs/WORKFLOW.md](docs/WORKFLOW.md).

## 1. What this project is

ALIVE is becoming a **real-time civilisation-building browser game**. The
player guides one civilisation and never micromanages; its AI carries out that
guidance. Rivals are AI or other players. The world is large, settlements
spread over several regions as they grow, and civilisations grow the way real
ones did, from bands to empires. Conflict is **decided, not fought**: the
player chooses war and its goal, the simulation settles it, and no units are
moved. A game has no time limit and ends when a win condition the player chose
is met. There is **no fixed release date**: the aim is to finish as early as
quality allows. The game has **seven eras, Stone to Modern**
(see [docs/ERAS_DESIGN.md](docs/ERAS_DESIGN.md)).

The repository contains two things:

| Part | Where | Status | What you do with it |
| --- | --- | --- | --- |
| **The new game** | `game/`, plus the design documents in `docs/` | Being built now | This is the work |
| **The old Python sandbox** | `src/alive/`, `tests/`, `Start_ALIVE_*.ps1`, root `.docx` and `.md` files | Finished prototype | Do not modify unless your human asks. Read only for ideas |

Files at the repository root such as `ALIVE_Agent_Design.md` describe the
old research sandbox ("agents" there means simulated villagers). They are
not instructions for you.

## 2. Who does what

Decided on 2026-12-19:

- **Joao Lucas Veras builds the base game alone, with AI help**, and makes
  every design decision and approval.
- **Teammates playtest** numbered versions (0.1, 0.2, …) and send feedback.
  They do not build.
- The letters A, B and C in task IDs now name an **area of work**
  (simulation, world and visuals, player experience and AI), not a person.

If your human is Joao, follow [docs/WORKFLOW.md](docs/WORKFLOW.md): every step
goes through a breakdown, a build, an approval report and Joao's decision.
If your human is anyone else, ask them before changing game code or design
documents, and send ideas to Joao instead of building them.

## 3. Read these, in this order

1. **This file.**
2. [docs/START_HERE.md](docs/START_HERE.md): the newest version of
   everything, and the status of every approval report.
3. [docs/CHECKLIST.md](docs/CHECKLIST.md): everything needed to complete the
   game, in three groups: Done, Now and Left to do.
4. [docs/WORKFLOW.md](docs/WORKFLOW.md): how each step is built, reported and
   approved, the fixed report format and the art rules.
5. [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md): the
   [build order](docs/BUILD_PLAN.md#build-order), every task, its steps and
   its **Done when** test.
6. [docs/GAME_VISION.md](docs/GAME_VISION.md): what the game is. The
   decision log at its end is the source of truth and wins over older text.
7. [docs/BRAINSTORM.md](docs/BRAINSTORM.md): ideas Joao has agreed in chat
   and their open questions.
8. [docs/ENGINE_DESIGN.md](docs/ENGINE_DESIGN.md): architecture, packages,
   determinism, systems, multiplayer, rendering and speed budgets.
9. [docs/TECH_TREE.md](docs/TECH_TREE.md): eras, resources, goods, recipes,
   technologies and **default numbers**. Generated; see section 5.
10. The target look: [docs/mockups/ALIVE-mockup-0.1.html](docs/mockups/ALIVE-mockup-0.1.html),
   opened in a browser. Copy the art of its **Stone era camp**, not its mid
   game view: see [which part to copy](docs/mockups/README.md).

The role briefs in `docs/roles/` describe each area of work in detail. Never
build from `docs/archive/` or from the copies inside `docs/approvals/`. You do
not need `docs/HANDOFF.md`, `docs/PROJECT_VISION.md` or
`docs/SETTLEMENT_RELEASE.md`; they describe the old sandbox.

Some older text still says "no combat", "cities span 2–3 regions" or gives
timed games. The decisions of 2026-12-20 in the GAME_VISION decision log
replace those; their details are still being designed.

## 4. How to find the next step

1. Open [docs/START_HERE.md](docs/START_HERE.md). If a report is waiting for
   Joao's decision, nothing new starts until they answer.
2. Otherwise open [docs/CHECKLIST.md](docs/CHECKLIST.md). The next step is
   the item in its **Now** group. If Now is empty, it is the first item in
   **Left to do** that can start; for build tasks, that is the first one in the
   [build order](docs/BUILD_PLAN.md#build-order) whose heading in BUILD_PLAN
   has no ✅ and whose **Needs** tasks all have ✅.
3. Give Joao a short breakdown of the step (what it is, why the game needs
   it, what they will see, and **where it sits on the checklist**: its item
   numbers and group) and wait for the go-ahead before writing code.

## 5. Rules

### Design
- **Do not change design decisions.** If a document does not answer a
  question, or a decision seems wrong, stop and ask. Do not invent new game
  rules, numbers, eras or features.
- New decisions go into the GAME_VISION decision log only with Joao's
  agreement. Ideas not yet confirmed go into BRAINSTORM.md.
- **Do not edit generated files:** `docs/TECH_TREE.md`,
  `docs/design/tech_tree_graph.html` and `game/packages/data/game_data.json`
  are generated. Edit `docs/design/tech_tree.py` and run
  `python docs/design/tech_tree.py`.

### Art and feel
- The look must match the approved mockup exactly: its own shapes, places,
  colours and motion, compared pixel by pixel. No variants of your own.
- Anything the mockup does not show first gets a mockup that Joao approves.
  Only then is it built. Details in [docs/WORKFLOW.md](docs/WORKFLOW.md).

### Determinism (inside `game/packages/sim`, `game/packages/mapgen`, `game/packages/hex` and `sim/src/ai`)
- No floating-point numbers in game state. Use the fixed-point helpers
  (integers in thousandths).
- No `Math.random`, `Date`, `performance.now` or any other outside input.
  Use the seeded random streams.
- No iteration over unordered collections; keep arrays sorted by id and
  break ties by id.
- Same seed and same commands must give the same state hash on Windows,
  Linux, Node.js and browsers.

### Code
- TypeScript in strict mode. Node.js 22 LTS. npm workspaces.
- Libraries are fixed by ENGINE_DESIGN: PixiJS (map), Preact (panels), `ws`
  (server), Vite (build), Vitest (tests). Do not add other runtime
  dependencies without Joao's agreement. Pin exact versions.
- Every task adds tests. `npm run lint`, `npm run typecheck` and
  `npm test` must pass before a task is called done.
- Small files, one main concept per file, `kebab-case.ts` file names.

### Git
- One branch per step, named `<letter>/<task id>-<short-name>`, for example
  `b/B01-visible-map`.
- Commit only files that belong to the step. Never commit files under
  `output/` (Joao's personal files), `tmp/`, `results/` or virtual
  environments. No attribution lines in commits or pull requests.
- **When Joao approves a step's report, commit it, push it and merge it to
  `main` without asking again,** once GitHub's checks pass (decided 2026-12-21).
- **Do not push or merge anything not approved, force-push, delete branches or
  change repository settings unless Joao asks.**

## 6. Finishing a step

A step is done only when **every** item is true:

1. The **Done when** test of each of its tasks in BUILD_PLAN is met.
2. Lint, type check and tests pass.
3. The approval report is made in the fixed format of
   [docs/WORKFLOW.md](docs/WORKFLOW.md), with real evidence: clip, the
   playable thing, comparison with the approved look, test results and
   known problems.
4. Joao has approved it, and their exact words, the date and the commit are in
   the report's decision table and in START_HERE.md.
5. In BUILD_PLAN the task's step boxes are ticked and ✅ is added to the end
   of its heading, for example `#### B05 · Map generator ✅`.
6. In [docs/CHECKLIST.md](docs/CHECKLIST.md) the step's items move to Done,
   with the report number and date, and the report shows that change.

## 7. Stop and ask when

- a step's tasks or Done when are unclear or contradict another document;
- you would need a new dependency, a new game rule or a different number;
- something new to look at has no approved mockup yet;
- a test fails and you did not change that code;
- anything would push or merge work that is not approved, delete, publish or share;
- after a chat was compressed and you are not sure what was decided. Read
  WORKFLOW.md, START_HERE.md and the newest report first, then ask.

## 8. Commands

Run the `npm` commands inside `game/`. Details: [game/README.md](game/README.md).

| Command | What it does |
| --- | --- |
| `python docs/design/tech_tree.py` | Checks the design data and regenerates TECH_TREE.md and the tree graph |
| `cd game && npm install` | Installs the game workspace |
| `npm run dev` | Runs the map in a browser; add `?towns` for villages and towns |
| `npm test` | Runs all tests |
| `npm run lint` / `npm run typecheck` | Style and type checks |

## 9. Glossary

| Term | Meaning |
| --- | --- |
| Version | A numbered build teammates can play, such as 0.1 or 0.2. Listed on the versions page |
| Approval report | The page Joao approves a step from, numbered 001, 002, …, in `docs/approvals/` |
| Region | One hex on the map, about 15 km across. Unit for territory, resources and fog |
| Settlement | A place that grows through tiers: camp, village, town, city. It spreads over more regions as it grows (camp 1, village 1–2, town 2–4, city 4–7; see docs/SETTLEMENT_DESIGN.md) |
| Stage | How a whole civilisation is organised: band, tribe, chiefdom, kingdom, empire. See docs/STAGES_DESIGN.md |
| War | Conflict the player decides and the simulation settles; no units are moved. See docs/WAR_DESIGN.md |
| Role | A settlement's speciality: Farming, Timber, Mining, Trade port, Learning, Culture |
| Guidance | What the player controls: focus priorities, orders, way of life, decisions |
| Focus priorities | Six areas (expansion, exploration, trade, diplomacy, technology, culture), each Low/Normal/High, at most two High |
| Order | A goal the civilisation carries out over time ("expand toward this valley"); picked, typed or started on the map; up to 3 at once |
| Way of life | Six areas of daily life with three choices each; replaces policies |
| Decision | An event card with 2–3 options; about one every 3–5 minutes |
| Advisor | Steward (economy), Pathfinder (expansion), Scholar (technology), Envoy (trade, diplomacy, culture); explains what the AI did and why |
| Claim, contested, influence | How territory spreads; overlapping claims are contested and influence decides the owner |
| Ways to win | Prosperity, Knowledge, Influence, Conquest: any mix on, first one reached wins, no time limit. See docs/WINNING_DESIGN.md |
| Great project | One building for each era from Bronze on. The goal era's wins by Knowledge, the others give a lasting reward. See docs/PROJECTS_DESIGN.md |
| Trust | Score between two civilisations, −100 to +100; levels Rivals, Strangers, Contacts, Partners, Allies |
| Tick | 1/20 of a game day; 10 ticks per second at normal speed |
| Game day | 2 seconds at normal speed; 60 days make a year |
| Fixed point | Integers in thousandths used for all game quantities (1.5 is stored as 1500) |
| Lockstep | Multiplayer model: players send commands, every machine runs the same simulation |
| Signature technology | The ★ technology that opens an era, available after six technologies of the previous era |
