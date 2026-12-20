# Instructions for AI coding agents

Read this file first. It tells you what this repository is, which documents
matter, what your job is, and the rules you must follow. Claude Code also
loads it through `CLAUDE.md`.

## 1. What this project is

ALIVE is becoming a **real-time civilization-building browser game**: the
player guides one civilisation (never micromanages), its AI carries out that
guidance, rivals are AI or other players, there is **no combat**, and the
game spans eras of history. Release target: **April 30, 2027**, with the
Stone, Bronze, Iron and Medieval eras.

The repository contains two things:

| Part | Where | Status | What you do with it |
| --- | --- | --- | --- |
| **The new game** | `game/` (workspace created by task A01), plus the design docs in `docs/` | Being built now | This is your work |
| **The old Python sandbox** | `src/alive/`, `tests/`, `Start_ALIVE_*.ps1`, root `.docx` and `.md` files | Finished prototype | Do not modify unless your human asks. Read only for ideas |

Files at the repository root such as `ALIVE_Agent_Design.md` describe the
old research sandbox ("agents" there means simulated villagers). They are
not instructions for you.

## 2. Read these, in this order

1. **This file.**
2. **Your role brief**, one of:
   - [docs/roles/A_SIMULATION.md](docs/roles/A_SIMULATION.md): person A,
     simulation.
   - [docs/roles/B_WORLD.md](docs/roles/B_WORLD.md): person B, world and
     visuals.
   - [docs/roles/C_PLAYER.md](docs/roles/C_PLAYER.md): person C, player
     experience and AI.
3. [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md): every task, its steps, what it
   needs first and its **Done when** test.
4. [docs/ENGINE_DESIGN.md](docs/ENGINE_DESIGN.md): architecture, packages,
   determinism rules, systems, multiplayer, rendering, budgets.
5. [docs/GAME_VISION.md](docs/GAME_VISION.md): what the game is and every
   design decision (the decision log at the end is the source of truth).
6. [docs/TECH_TREE.md](docs/TECH_TREE.md): eras, resources, goods, recipes,
   technologies and **default numbers**. Generated; see rule 4.
7. The target look: [docs/mockups/ALIVE-mockup-0.1.html](docs/mockups/ALIVE-mockup-0.1.html)
   (open it in a browser). Match its layout, colours and feel. Copy the art of
   its **Stone era start**, not its mid game view: see
   [which part to copy](docs/mockups/README.md).

[docs/START_HERE.md](docs/START_HERE.md) lists the newest version of everything.
Never use files in `docs/archive/`.

You do not need to read `docs/HANDOFF.md`, `docs/PROJECT_VISION.md` or
`docs/SETTLEMENT_RELEASE.md` for game work; they describe the old sandbox.

## 3. How to find your work

0. **Since 2026-12-19 one person builds every task** and teammates playtest. If
   your human is the builder, follow the
   [build order](docs/BUILD_PLAN.md#build-order): you may edit files of every
   role, and steps 1 to 3 below do not apply. Anyone else: ask your human
   before changing game code.
1. **Know your role letter (A, B or C).** If your human has not told you,
   ask them before doing anything else.
2. Open [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md) and find the **first task
   with your letter whose heading has no ✅** and whose **Needs** tasks all
   have ✅. Your role brief lists your tasks in order.
3. If a task you need from someone else is not done, check the
   [hand-offs table](docs/BUILD_PLAN.md#hand-offs-between-people): it says
   what mock to build against meanwhile. Build against the mock; do not do
   the other person's task.
4. Tell your human which task you are starting before writing code.

## 4. Rules

### Scope and ownership
- **Only edit files your role owns** (see
  [Who owns which files](docs/BUILD_PLAN.md#who-owns-which-files)). If you
  need a change in someone else's files, describe it to your human so they
  can ask the owner, or open a pull request clearly marked for the owner's
  review.
- **Do one task at a time.** Do not start the next task in the same branch.
- **Do not change design decisions.** If a document does not answer a
  question, or a decision seems wrong, stop and ask your human. Do not
  invent new game rules, numbers, eras or features.
- **Do not edit generated files:** `docs/TECH_TREE.md`,
  `docs/design/tech_tree_graph.html` and `game/packages/data/game_data.json`
  are generated. Edit `docs/design/tech_tree.py` (person A owns it) and run
  `python docs/design/tech_tree.py`.

### Determinism (applies inside `game/packages/sim`, `game/packages/mapgen`, `game/packages/hex` and `sim/src/ai`)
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
  dependencies without your human's agreement. Pin exact versions.
- Every task adds tests. `npm run lint`, `npm run typecheck` and
  `npm test` must pass before you call a task done.
- Small files, one main concept per file, `kebab-case.ts` file names.

### Git
- One branch per task, named `<letter>/<task id>-<short-name>`, for example
  `b/B05-map-generator`.
- Commit only files that belong to the task. Never commit files under
  `output/`, `tmp/`, `results/` or virtual environments.
- **Do not push, merge, force-push or delete branches unless your human
  asks.** Pull requests are reviewed by another person (A reviews C, C
  reviews B, B reviews A).

## 5. Finishing a task

A task is done only when **every** item is true:

1. Its **Done when** test in BUILD_PLAN is met, and you have shown your
   human the evidence (test output, screenshot, timing).
2. Lint, type check and tests pass.
3. In BUILD_PLAN, tick the task's step boxes and add ✅ to the end of its
   heading, for example `#### B05 · Map generator ✅`.
4. If you made or found a design decision, it is recorded in the decision
   log of the right document (with your human's agreement).
5. Your human has your check-in note (below).

## 6. Check-in note

End each working session with this, for your human to post to the team:

```
Role: <A/B/C>   Task: <id and name>   Status: <in progress / done / blocked>
Done: <what changed, in one or two lines>
Evidence: <tests run, results, screenshots>
Next: <next step or next task>
Blocked by: <task id or question, or "nothing">
```

## 7. Stop and ask your human when

- you do not know your role letter;
- a task's steps or Done when are unclear or contradict another document;
- you need to change a file another role owns;
- you would need a new dependency, a new game rule or a different number;
- a test from another role fails and you did not change their code;
- anything would push, merge, delete or publish.

## 8. Commands

Run the `npm` commands inside `game/`. Details: [game/README.md](game/README.md).

| Command | What it does |
| --- | --- |
| `python docs/design/tech_tree.py` | Checks the design data and regenerates TECH_TREE.md and the tree graph |
| `cd game && npm install` | Installs the game workspace |
| `npm run dev` | Runs the client in a browser (after B01) |
| `npm test` | Runs all tests |
| `npm run lint` / `npm run typecheck` | Style and type checks |

## 9. Glossary

| Term | Meaning |
| --- | --- |
| Region | One hex on the map, about 15 km across. Unit for territory, resources and fog |
| Settlement | A town that grows through tiers: camp, village, town, city. A city can span 2–3 regions |
| Role | A settlement's speciality: Farming, Timber, Mining, Trade port, Learning, Culture |
| Guidance | What the player controls: focus priorities, orders, way of life, decisions |
| Focus priorities | Six areas (expansion, exploration, trade, diplomacy, technology, culture), each Low/Normal/High, at most two High |
| Order | A goal the civilisation carries out over time ("expand toward this valley"); picked, typed or started on the map; up to 3 at once |
| Way of life | Six areas of daily life with three choices each; replaces policies |
| Decision | An event card with 2–3 options; about one every 3–5 minutes |
| Advisor | Steward (economy), Pathfinder (expansion), Scholar (technology), Envoy (trade, diplomacy, culture); explains what the AI did and why |
| Claim, contested, influence | How territory spreads; overlapping claims are contested and influence decides the owner |
| Trust | Score between two civilisations, −100 to +100; levels Rivals, Strangers, Contacts, Partners, Allies |
| Tick | 1/20 of a game day; 10 ticks per second at normal speed |
| Game day | 2 seconds at normal speed; 60 days make a year |
| Fixed point | Integers in thousandths used for all game quantities (1.5 is stored as 1500) |
| Lockstep | Multiplayer model: players send commands, every machine runs the same simulation |
| Signature technology | The ★ technology that opens an era, available after six technologies of the previous era |
