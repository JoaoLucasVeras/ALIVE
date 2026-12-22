# Role B: world and visuals

Read [AGENTS.md](../../AGENTS.md) first. This brief tells person B (and
their AI agent) exactly what B builds.

## Your job in one paragraph

You build everything the player sees on the map: hex maths, the map
generator (terrain, climate, rivers, resources, fair starts), the renderer
with semantic zoom (Strategic, Regional, Close), sprites drawn by code in the
clean illustrated style, settlement layouts, villagers, carts and boats,
borders, fog, the minimap, the technology tree screen and the map editor.
The map must look like the [concept mockup](../mockups/ALIVE-mockup-0.1.html)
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

## Your tasks

The tasks, their order and what each needs first are in the
[build order](../BUILD_PLAN.md#build-order). One person builds all of them, so there are no
hand-offs or dates (changed 2026-12-21).

## The documents you need most

- [ENGINE_DESIGN.md](../ENGINE_DESIGN.md): "The map" (region defaults,
  generation steps, inside a region), "The renderer", "Performance budget".
- [GAME_VISION.md](../GAME_VISION.md): "The world" (one living map, layers,
  map types, fog, view), "How settlements grow" (tiers and how they look),
  "How territory spreads".
- The [concept mockup](../mockups/ALIVE-mockup-0.1.html): open it in a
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
