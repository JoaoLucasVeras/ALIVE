# Role C: player experience and AI

Read [AGENTS.md](../../AGENTS.md) first. This brief tells person C (and
their AI agent) exactly what C builds.

## Your job in one paragraph

You build everything that lets a player steer the game and understand it:
the civilisation AI that turns the player's guidance into actions (and runs
rivals with personalities), the guidance controls (focus priorities,
orders, way of life), every interface panel, the advisors, decisions, the
diplomacy screen, the new game screen, onboarding hints, scenarios, the
campaign and the multiplayer lobby. The interface must look like the
[concept mockup](../mockups/ALIVE-mockup-0.1.html). The AI lives inside the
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

## Your tasks

The tasks, their order and what each needs first are in the
[build order](../BUILD_PLAN.md#build-order). One person builds all of them, so there are no
hand-offs or dates (changed 2026-12-21).

## The documents you need most

- [GAME_VISION.md](../GAME_VISION.md): "How you play" (guidance tools and
  limits, advisors, decisions), "Diplomacy and pressure", "Ways to win",
  "Modes", "The AI's role".
- [ENGINE_DESIGN.md](../ENGINE_DESIGN.md): "Commands", "The civilisation
  AI", "The interface", "Multiplayer" (rooms, decisions do not pause).
- The [concept mockup](../mockups/ALIVE-mockup-0.1.html): the layout,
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
