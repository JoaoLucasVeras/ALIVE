# Role B: world and visuals

Read [AGENTS.md](../../AGENTS.md) first. This brief tells person B (and
their AI agent) exactly what B builds.

## Your job in one paragraph

You build everything the player sees on the map: hex maths, the map
generator (terrain, climate, rivers, resources, fair starts), the renderer
with semantic zoom (Strategic, Regional, Close), sprites drawn by code in the
clean illustrated style, settlement layouts, villagers, carts and boats,
borders, fog, the minimap, the technology tree screen and the map editor.
The map must look like the [concept mockup](../mockups/alive_game_concept.html)
and run at 60 frames per second on a Ryzen 7 5825U laptop with integrated
graphics. The map generator runs inside the simulation, so it must be
deterministic; everything else you draw is cosmetic and may use its own
randomness.

## You own

- `game/packages/hex`
- `game/packages/mapgen`
- `game/apps/client` app setup (Vite config, `index.html`, `theme.ts`)
- `game/apps/client/src/render` (renderer, camera, sprites, layouts,
  animation, minimap, tree screen)
- `game/tools/map-editor` (B21)
- `docs/PERFORMANCE.md`

## Not yours (ask the owner)

- `game/packages/sim`, `game/packages/data`, `game/apps/client/src/session`,
  the server → person A
- `game/apps/client/src/ui`, `game/packages/sim/src/ai`, `game/content` →
  person C (you help C with the minimap and tree screen placement)
- The old Python sandbox in `src/alive/` → nobody changes it

## Your tasks, in order

Full steps and **Done when** tests are in
[BUILD_PLAN.md](../BUILD_PLAN.md); search for the task id.

| Week of | Task | Needs first |
| --- | --- | --- |
| Nov 16 | B01 Client app | A01 |
| Nov 16 | B03 Hex maths | A01 |
| Nov 23 | B02 Camera | B01 |
| Nov 23 | B04 Sprite atlas drawn by code | B01 |
| Nov 30 | B05 Map generator | B03, A05 |
| Dec 7 | B06 Resources and fair starts | B05 |
| Dec 7 | B07 Terrain rendering | B02, B04, B05 |
| Dec 7 | B08 Natural features | B07 |
| Dec 7 | B09 Borders, fog and minimap | B07, A10 |
| Dec 7 | B10 Performance pass 1 | B07–B09 |
| Dec 14 | B13 Roads | A15 |
| Dec 14 | B11 Settlement layouts | B08, A17 |
| Dec 21 | B14 Rendering from worker changes | A19 |
| Dec 28 | B12 A living map | B11, A19 |
| Jan 4 | B15 Era, tier and role visuals | B11, A22 |
| Jan 18 | B17 Technology tree screen | A20 |
| Jan 18 | B16 Territory visuals | B09, A23, A24 |
| Jan 25 | B18 Performance pass 2 | B15, B16 |
| Feb 1 | B21 Map editor | B05, A29 |
| Feb 8 | B19 Diplomacy on the map | A27 |
| Feb 15 | B20 Sea travel | A27 |
| Mar 1 | B23 Polish | B12 |
| Mar 15 | B22 Iron and Medieval visuals | A32 |
| Mar 29 | B24 Performance pass 3 | B22 |
| Apr 5 | R03 Final art pass; R04 final performance check | Everything above |

If you are waiting on A, build against the mocks in the
[hand-offs table](../BUILD_PLAN.md#hand-offs-between-people): render from a
fixture world (a hand-written JSON world in your tests) until A's state is
ready.

## What you hand to others (and by when)

| You provide | To | By |
| --- | --- | --- |
| Hex maths | A, C | Nov 25 |
| Theme tokens (`theme.ts`) | C | Nov 22 |
| Map generator (`generateMap(settings, rng)`) | A | Dec 6 |
| Map editor | C, for campaign maps | Feb 28 |

## What you receive

| You need | From | By | Until then |
| --- | --- | --- | --- |
| Fixed-point and RNG helpers | A | Nov 22 | Do not start B05 |
| `game_data.json` (terrain, resources) | A | Nov 27 | A hand-written fixture |
| Fog and region state | A | Dec 9 | Fixture world |
| Worker change format | A | Dec 18 | Render from full state each tick |
| Buildings and settlements in state | A | Dec 28 | Fixture settlements |
| Scenario format | A | Feb 19 | — |

## The documents you need most

- [ENGINE_DESIGN.md](../ENGINE_DESIGN.md): "The map" (region defaults,
  generation steps, inside a region), "The renderer", "Performance budget".
- [GAME_VISION.md](../GAME_VISION.md): "The world" (one living map, layers,
  map types, fog, view), "How settlements grow" (tiers and how they look),
  "How territory spreads".
- The [concept mockup](../mockups/alive_game_concept.html): open it in a
  browser and read its source for colours (CSS variables at the top), zoom
  thresholds (0.6 and 1.35) and drawing order.
- [TECH_TREE.md](../TECH_TREE.md): which buildings exist in which era.

## Rules that matter most for you

- `hex` and `mapgen` are inside the deterministic boundary: integers and
  fixed point only, the seeded RNG only, no `Math.random`.
- Rendering never changes game state; it only reads it.
- Draw sprites by code (no image files needed for April), one atlas per
  theme, in the concept's clean illustrated style.
- Measure performance on the target laptop. If you cannot run it yourself
  (for example as an AI agent), ask your human to run the F3 overlay and
  report frame times.

## First session checklist

1. Confirm with your human that you are role B.
2. Read AGENTS.md, this brief, then BUILD_PLAN "Milestone 0".
3. If A01 is not merged yet, start B03 (hex maths) in a temporary folder and
   move it into `game/packages/hex` once A01 lands.
4. Then B01 on branch `b/B01-client-app`.
