# Role C: player experience and AI

Read [AGENTS.md](../../AGENTS.md) first. This brief tells person C (and
their AI agent) exactly what C builds.

## Your job in one paragraph

You build everything that lets a player steer the game and understand it:
the civilisation AI that turns the player's guidance into actions (and runs
rivals with personalities), the guidance controls (focus priorities,
directives, policies), every interface panel, the advisors, decisions, the
diplomacy screen, the new game screen, onboarding hints, scenarios, the
campaign and the multiplayer lobby. The interface must look like the
[concept mockup](../mockups/alive_game_concept.html). The AI lives inside the
simulation, so it must be deterministic; the interface is ordinary web code.

## You own

- `game/packages/sim/src/ai` (deterministic; A reviews)
- `game/packages/sim/src/commands.ts` command types (A owns the validation
  code)
- `game/apps/client/src/ui` (all panels, screens, the mock session)
- `game/content` (scenarios, campaign chapters, hand-made map files)
- `docs/AI_DESIGN.md` (task C04)

## Not yours (ask the owner)

- The rest of `game/packages/sim`, `game/packages/data`,
  `game/apps/client/src/session`, the server → person A
- `game/apps/client/src/render`, `game/packages/hex`, `game/packages/mapgen`
  → person B
- Decision triggers inside the simulation: you write them, A reviews them
- The old Python sandbox in `src/alive/` → nobody changes it

## Your tasks, in order

Full steps and **Done when** tests are in
[BUILD_PLAN.md](../BUILD_PLAN.md); search for the task id.

| Week of | Task | Needs first |
| --- | --- | --- |
| Nov 16 | C04 AI design note | S01 |
| Nov 16 | C01 Interface shell | B01 |
| Nov 23 | C02 Mock session | C01 |
| Nov 23 | C03 Command types | A06 |
| Nov 30 | C07 Settlement panel | C02 |
| Nov 30 | C08 Top bar | C02 |
| Dec 7 | C05 Map interaction | B02, A08 |
| Dec 7 | C06 New game screen | C02, A08 |
| Dec 21 | C12 Live state store | A19 |
| Dec 21 | C09 Civilisation AI v1 | A13–A17, C04 |
| Dec 28 | C10 Guidance panel | C03, A19 |
| Dec 28 | C11 Advisors v1 | C09 |
| Jan 4 | C13 Civilisation AI v2 | C09, A20–A24 |
| Jan 18 | C14 Decisions v1 | C11, A20 |
| Jan 18 | C15 Panels complete for Stone and Bronze | C07, A22 |
| Jan 25 | C16 First-time hints | C10 |
| Feb 1 | C17 Rival personalities | C13, A27 |
| Feb 8 | C18 Diplomacy screen | A27 |
| Feb 15 | C19 Decisions v2 | C14, A27 |
| Feb 22 | C20 First three scenarios | A29 |
| Mar 1 | C23 Scenarios four to six | A29 |
| Mar 8 | C24 Civilisation AI v3 | C17, A32 |
| Mar 15 | C21 Lobby | A30 |
| Mar 15 | C22 Campaign | A29, B21 |
| Apr 5 | R05 Tutorial and advisor text pass; settings | Everything above |

Until A's simulation is ready, build every panel against `MockSession`
(task C02), which serves the concept mockup's sample data (Ashvale,
Riverbend, Oakridge, Korran). Until A's economy is ready, write the AI
against fake numbers in tests.

## What you hand to others (and by when)

| You provide | To | By |
| --- | --- | --- |
| `SessionView` interface draft (agreed with A) | A | Nov 22 |
| Command types and validation rules | A | Nov 25 |
| AI design note | A, B | Nov 29 |
| AI v1 with reasons for every action | A (harness), you (advisors) | Dec 31 |
| Scenarios and campaign content | Everyone, for testing | From Feb 28 |

## What you receive

| You need | From | By | Until then |
| --- | --- | --- | --- |
| Client app and theme tokens | B | Nov 22 | Plain HTML page with the concept's CSS variables |
| Map camera and selection events | B | Nov 29 | Click handler on a placeholder canvas |
| Economy systems | A | Dec 22 | AI unit tests with fake numbers |
| Worker session | A | Dec 18 | `MockSession` |
| Research and effects | A | Jan 15 | Fixed research order |
| Diplomacy rules | A | Feb 12 | Mock deals |
| Scenario format | A | Feb 19 | — |
| Map editor | B | Feb 28 | Generated maps for scenarios |
| Server | A | Mar 15 | A local fake room |

## The documents you need most

- [GAME_VISION.md](../GAME_VISION.md): "How you play" (guidance tools and
  limits, advisors, decisions), "Diplomacy and pressure", "Ways to win",
  "Modes", "The AI's role".
- [ENGINE_DESIGN.md](../ENGINE_DESIGN.md): "Commands", "The civilisation
  AI", "The interface", "Multiplayer" (rooms, decisions do not pause).
- The [concept mockup](../mockups/alive_game_concept.html): the layout,
  panel contents, wording style of advisors and decisions, and responsive
  behaviour. Reuse its CSS variables.
- [TECH_TREE.md](../TECH_TREE.md): what the AI can build and research.

## Rules that matter most for you

- The AI is inside the deterministic boundary: fixed point, seeded RNG only,
  stable sort with id tie-breaks, no clocks.
- The same AI serves the player and rivals. The player's guidance and a
  rival's personality are both just inputs to it.
- Every AI action stores a plain-language reason. Advisors only say true
  things the AI actually did.
- Writing style for all player-facing text: short, plain, active sentences,
  sentence case, no jargon (see the concept's advisor and decision texts).
- The interface reads only through `SessionView` and changes the game only
  by sending commands.

## First session checklist

1. Confirm with your human that you are role C.
2. Read AGENTS.md, this brief, then BUILD_PLAN "Milestone 0".
3. Start C04 (AI design note) on branch `c/C04-ai-design`; it needs no code
   from anyone.
4. Then C01 once B01 is merged.
