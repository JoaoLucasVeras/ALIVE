# ALIVE settlement viewer: UI redesign record

Started 2026-11-09 on branch `ui/settlement-viewer-redesign`. Scope is
`src/alive/settlement_viewer.py` only. The engine (`settlements.py`), the action
contract `alive-settlements-v1-q1`, the export/load format and the controller
interfaces are not modified by this work.

Inspiration: Civilization VI and Age of Empires II for information hierarchy
(persistent status bar, one settlement panel, readable map). No combat and no
copied assets; everything is drawn with shapes and system fonts.

## Problems found in the 2.0.0rc1 viewer

1. Critical states invisible: a starving settlement (0 food, falling population)
   had no warning, no per-turn rates and no drought indicator beyond subtitle text.
2. Observing versus controlling was hidden behind one cycling button; any work
   button silently took manual control and the active assignment was not shown.
3. Settlements were a single house icon with a decimal population.
4. Map labels overlapped; deposits were coded dots; work lines carried no quantity.
5. Technologies were a flat button list without prerequisites, costs, effects or
   reasons for being unavailable.
6. Events were raw Python dictionaries; no goals and no end-of-run summary.
7. Restart, Next seed and Scarcity discarded the run without confirmation.
8. The whole frame was stretched to the window each frame (blurred, distorted).

## Staged plan

| Stage | Content | Status |
| --- | --- | --- |
| 0 | Rendering foundations: resolution-independent layout, caches, tooltips | Done |
| 1 | Information hierarchy: status bar, settlement panel, control switch, confirmations | Done |
| 2 | Living map: hut clusters by population, readable deposits, weighted work lines, drought tint, teaching arcs | Done |
| 3 | Technology tree and guided teaching flow | Next |
| 4 | Goals, timeline event markers, chronicle panel, end-of-run summary, richer Results | Planned |
| 5 | Accessibility cues, laptop frame-time check, handbook synchronization | Planned |

## Decisions

- **Viewer-only changes.** Explanations such as `research_block` and
  `teach_block` restate `World.legal` for display; a test asserts they agree with
  the engine for every technology and recipient over a 60-turn run.
- **Faithful numbers.** Per-turn changes come from each settlement's ledger
  (`after - before`); the workforce bar uses the engine's own labour fractions
  for the last executed action; "lasts about N turns" is stock divided by last
  turn's net loss and is an extrapolation, shown only when the net is negative.
- **Whole people on the map and headline, exact value in the tooltip.** The
  engine population is fractional; the panel tooltip shows one decimal.
- **Who decides** is four explicit buttons (Rules AI, Learned AI, Random AI,
  You). Switching logs the same `controller` event as before. Choosing a work
  plan, research or teaching still takes manual control and logs
  `human_assignment`, as in rc1. Switching to You keeps the last work plan
  (or Balanced if the last action was research or teaching).
- **Run-ending actions** (restart, next seed, switch scenario) moved into a Run
  menu and need a second click once the run has started.
- **Layout** is authored in 1280x850 logical units and drawn at window
  resolution with uniform scale and letterboxing. Fonts are created per pixel
  size and rendered text is cached. The map background is cached per window size.
- **History**: the restored world for the viewed frame is cached instead of being
  rebuilt every frame. A clickable bar scrubs to any recorded turn (read-only).
- **Notices** expire after eight seconds and fall back to a state hint.
- **Scarcity scenario** baseline (55%) is labelled "Scarce world", not "Drought".

## Stage 2 map decisions

- **Huts** show population: one hut per ten people (rounded), at least one while
  the settlement is alive, nine at the cap of 90. A collapsed settlement shows an
  empty outline. The first hut is drawn larger as the center.
- **Technology on the map**: four pips under each name follow the engine order
  Fire, Cooking, Tools, Storage. Green is active, a red outline is known but
  inactive (upkeep unpaid), a partial bar is research progress. An active Fire
  adds a campfire and an active Storage adds a storehouse. Cooking and Tools
  have pips only.
- **Deposits** are icons (field, trees, rocks) with a bar for amount/capacity and
  a numeric label; below 5% they are dimmed.
- **Deposit positions are adjusted for readability.** The engine places local
  deposits within about two map units of a center, which would put them under
  the huts. Icons inside the settlement footprint are pushed out to its edge in
  the same direction and kept at least 46 units apart. Distance still matters in
  the engine, so each deposit tooltip lists the true distance to every
  settlement, or "out of reach" beyond six units. The three shared deposits
  occupy one engine position and are drawn side by side, as in rc1.
- **Work lines**: width is workers assigned last turn (ledger `work`), capped at
  eight pixels; numbers are shown for the selected settlement. A line means
  assigned labour, not harvest: a depleted deposit can still have workers.
  Deposit tooltips list who worked it and note proportional sharing.
- **Drought**: the map ground turns dry brown while food regrowth is below 100%
  (green-tinted above 100%), with a caption. Wood and stone are unaffected and
  are not restyled.
- **Knowledge events**: a teaching arc from donor to recipient and a "Discovered"
  tag are shown for five turns after the event so they remain visible at 10x.
- **Label placement** tries below, above, right and left of a settlement and
  takes the first spot clear of deposit icons.

## Web interface (2026-11-09)

After trying stages 0-2 the user found the pygame interface cluttered and dated,
and approved a browser interface from a clickable mockup
(`docs/archive/mockups/2026-11-09-web-mockup.html`, which replays a recorded run). The web
interface is now the primary front end; the pygame viewer remains as a fallback
and stages 3-5 of the pygame plan are on hold.

Run: `python -m alive.settlement_web` or `Start_ALIVE_Web.ps1`. It serves
`http://127.0.0.1:8765/` and opens the browser. Standard library only.

- **Structure.** `settlement_session.py` holds the pygame-free helpers (moved out
  of the viewer, which re-imports them) and `Session`, a headless controller with
  the same controller dispatch, event logging, drought presets and save format
  as the pygame `Sandbox`. `settlement_web.py` is a small JSON server over one
  `Session`. `web/index.html` is the whole page (no build step, no JS libraries).
- **The engine decides everything.** The page never simulates. Every action is a
  request; the response carries new frames, all events, and the engine's own
  list of legal actions, which is what the page offers.
- **Local only.** The server binds to 127.0.0.1 and refuses requests whose Host
  or Origin is not this computer. Saved runs are opened by file name from
  `results/settlement_runs` only.
- **Plain language first.** The village card leads with a sentence, whole
  numbers and a trend word; decimals, per-turn changes and the work split are
  under "Exact numbers". Technologies are called skills in the page. The trend
  words come from the last turn's ledger; "runs out in about N turns" is stock
  divided by last turn's net loss, shown only when that is under 100 turns.
- **Fewer controls.** Play, speed, Goals, light/dark and one menu. A village
  shows only "Take control" until the user takes over; work plans and the
  learn/teach list appear after that, listing only currently legal actions.
- **Goals** are computed in the page from recorded frames and events; they do
  not affect rewards or the engine.
- **Light and dark** follow the system setting until the user picks one; the
  choice is remembered in the browser.
- **Difference from pygame:** starting over or opening a new world puts every
  village back under the Rules AI.
- **Not in the web interface yet:** the Compare benchmark table and the in-app
  guide text. Fonts load from Google Fonts and fall back to system fonts offline.

### Continuous time and overlap fixes (2026-11-16)

- **Presentation only.** The engine still advances in discrete steps. The page
  calls each step a "day", runs a smooth clock at the chosen days per second,
  and blends village size, deposit levels and work lines between the two
  surrounding steps. The engine is asked for steps slightly ahead of the clock
  (about one step at 1-2x, up to four at 10x), so an instruction given while
  playing takes effect on the next step the engine computes. Pausing snaps the
  display to the engine's latest step.
- **Blending is display only.** Interpolated values exist only on the map while
  playing. The village card, goals, events and "Exact numbers" always show a
  real recorded step.
- **Overlaps removed.** Event pop-ups moved from the map to a one-line news
  strip above the timeline; the intro is a centred overlay; teaching is an arc
  and a discovery is a ring, both without text on the map; village labels avoid
  deposits, other villages and each other; deposits sit further from the huts
  on the web map (footprint 108x78). A CSS class clash that drew a block under
  each deposit was fixed.
- **Actions on press.** Because the card redraws while time flows, buttons act
  on pointer press; keyboard activation still works.
- **Server.** Two copies can no longer share one port on Windows; a second copy
  moves to the next free port.
- A fully real-time simulation (engine change) is a separate, later version.

## Measured frame cost

Off-screen render at 1280x850 on the development machine, 2026-11-09 (average
draw time, not a laptop measurement):

| Screen | rc1 | After stages 0-1 |
| --- | --- | --- |
| World | 6.4 ms | 3.6 ms (5.2 ms after stage 2) |
| Results | 7.0 ms | 4.7 ms |
| Compare | 8.2 ms | 1.8 ms |
| History frame | 8.0 ms | 5.0 ms |

The 30 FPS budget is 33 ms. A check on the target Ryzen 7 5825U laptop in a real
window is still outstanding (stage 5).

## Compatibility

- `Sandbox` keeps `tick`, `assign`, `controller`, `history`, `intervention`,
  `export`, `load`, `restart`, `draw`, and the `controllers`, `manual`, `frame`,
  `tab`, `selected` attributes. New: `set_controller`, `scrub`, `click`,
  `menu_action`.
- `Sandbox.canvas` is now the window surface rather than a separate 1280x850
  surface.
- Keyboard: Space, N, 1/2/3, Esc as before; Left/Right step through history; Esc
  closes the Run menu first.
- Exports written by rc1 load unchanged.

## Known gaps after stage 2

- Transient map tags (teaching, discovery) can briefly cover a deposit icon.
- Art is drawn shapes only; a more illustrated style has not been attempted.
- Technology rows show status and reasons but not yet a prerequisite tree (stage 3).
- No goals, event markers on the history bar or end-of-run summary yet (stage 4).
- The handbook (`docs/handbook`) has not been updated for the new interface.
