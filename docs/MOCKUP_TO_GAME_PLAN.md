# From mockup to game: the complete plan

Status: decided 2026-12-19. The order of work, versions and dates are now in
[BUILD_PLAN.md](BUILD_PLAN.md#build-order), which replaces the phases, people
and dates below. Still in use here: what the player experiences, and how we stay
close to the mockup. Since 2026-12-21 the new tasks are in BUILD_PLAN too.

Since 2026-12-21 there is no fixed release date and the game goes past the
Medieval era, so the April dates and cuts below are a record only. Progress is
in [CHECKLIST.md](CHECKLIST.md).

**The idea:** build the game in the order a player meets it, and compare every
step with the [mockup](mockups/ALIVE-mockup-0.1.html). The task IDs are the
ones in BUILD_PLAN, where each has its own steps and "Done when" test. Tasks
marked **new** are described [below](#new-tasks).

## Where we are

- The design documents and the mockup exist. No game code exists yet.
- No BUILD_PLAN task is ticked. Its Foundations and Map milestones were due
  on December 13.
- The original calendar needs about 24 weeks of work. 19 weeks are left until
  April 30, so about 5 weeks must come from reordering or cutting scope.

## What the player experiences

This is what we are building, in order:

1. **Story.** A few lines over a map covered in fog.
2. **Your people's way.** Six areas of daily life, three choices each (Way of life).
3. **What matters first.** Six priorities, at most two on High, with sensible
   defaults.
4. **Begin.** Fog lifts around one camp of ten people. An advisor suggests a
   first order.
5. **Play.** The civilisation runs itself. The player gives up to three orders
   at a time, changes priorities and way of life, and answers decisions.
6. **Grow.** Camp, village, town; Stone era to Bronze era; rivals and trade.
   This is where today's mockup starts.

## The phases

Dates are proposed targets for the team to confirm. Person A is simulation, B
is the map and visuals, C is the interface and AI.

### Phase 0 · Finish and agree the target (Dec 18 – 22)

| Step | What | Who |
| --- | --- | --- |
| 0.1 | Add the opening to the mockup: story, naming, way of life, priorities, Begin | A, with C's agreement |
| 0.2 | Add the Stone era start: one camp, fog, only the goods a camp has | A |
| 0.3 | Keep the Bronze era map behind a "Jump to mid game" button | A |
| 0.4 | Make orders take longer, without slowing the rest of the game | A |
| 0.5 | Team plays it, answers the [questions](#decisions-the-team-needs-to-make) and records the answers in the decision log | All |
| 0.6 | Merge the design documents and mockup to `main`, so everyone builds from the same target | All |

**Done when:** the team has played the mockup from story to first order and
agreed that this is the target.

### Phase 1 · Foundations (Dec 19 – Jan 3)

| Who | Tasks, in order |
| --- | --- |
| A | A01 workspace → A05 numbers and randomness → A06 world and tick loop → A02 automatic checks → A07 same-result test → A03 design data as JSON → A04 data loader |
| B | B01 client app with the mockup's colours → B03 hex maths → B02 camera → B04 sprites drawn in the mockup's style |
| C | C01 interface with the mockup's layout → C02 sample data → C03 command types, now including orders → C04 AI design note |

A01 comes first: B and C cannot start their code without it. Phase 0 and A01
can run at the same time.

**Done when:** the empty game opens in a browser, looks like the mockup's
panels, pans and zooms, and the simulation gives the same result on Windows
and Linux.

### Phase 2 · The opening, for real (Jan 4 – 17)

| Who | Tasks |
| --- | --- |
| A | A08 map state, A10 fog, A09 deposits, A11 saves, A19 simulation in the browser, **new A34** opening choices |
| B | B05 map generator, B06 fair starts, B07 terrain, B08 trees and hills, B09 borders, fog and minimap |
| C | C06 new game screen, **new C25** opening story, C08 top bar, C05 map interaction, C12 live data |

**Done when:** a player goes through the story, picks a way of life and priorities,
presses Begin, and sees a camp on a generated map that looks like the mockup.

### Phase 3 · A living camp (Jan 18 – Feb 7)

| Who | Tasks |
| --- | --- |
| A | A12 population, A13 labour, A14 gathering, A15 stores and roads, A16 crafting, A17 construction, A18 replays |
| B | B11 settlement layouts, B13 roads, B12 villagers, carts and smoke, B14 smooth updates, B10 speed check |
| C | C09 the rules AI, C10 priorities and way of life panel, C07 settlement panel, C11 advisors |

**Done when:** the camp feeds itself and grows with no help, and changing a
priority visibly changes what people do within 10 seconds.

### Phase 4 · Orders (Feb 1 – 21, overlapping phase 3)

| Who | Tasks |
| --- | --- |
| A | **New A35** order rules: three slots, progress, finishing, cancelling |
| C | **New C26** order cards and order box, working with suggestions only |
| C | **New C27** the model that turns typed words into an order |
| B | Orders shown on the map |

Suggestions come before the model on purpose. The game must be fully playable
without it.

**Done when:** a player can give, follow and cancel orders exactly as in the
mockup, and a typed order becomes the right card.

### Phase 5 · Stone to Bronze, with a rival (Feb 22 – Mar 21)

| Who | Tasks |
| --- | --- |
| A | A20 research, A21 technology effects, A22 tiers and roles, A23 territory, A24 new settlements, A26 several civilisations, A27 trade and trust, A25 balance test |
| B | B15 era visuals, B16 territory visuals, B17 technology tree, B19 trade on the map, B18 speed check |
| C | C13 AI v2, C14 decisions, C15 complete panels, C16 first hints, C17 rival personalities, C18 diplomacy screen |

**Done when: the mockup is real.** Starting from the opening, a player reaches
a Bronze era map like the mockup's and orders tin from a rival: grain leaves,
the caravan travels, tin arrives, trust rises.

### Phase 6 · Multiplayer and more eras (Mar 22 – Apr 11)

| Who | Tasks |
| --- | --- |
| A | A30 server, A31 browsers in step, A28 victory, A32 Iron and Medieval, A33 load test |
| B | B22 Iron and Medieval visuals, B23 polish, B24 speed check |
| C | C21 lobby, C19 timed decisions, C24 AI v3, multiplayer order rules |

**Done when:** 2–4 players finish a game online without getting out of step.

### Phase 7 · Release (Apr 12 – 30)

R01 to R08 from BUILD_PLAN: balance, three playtest rounds, art and speed
checks, tutorial text, release build, public site.

## How we stay close to the mockup

1. **Copy, do not recreate.** Colours, fonts, spacing, panel sizes and wording
   come straight from the mockup file.
2. **Compare side by side.** Every visual task shows a screenshot of the game
   next to the mockup at 1440×860 and 375×812, in light and dark.
3. **Change the mockup first.** If we want something different, we change the
   mockup, agree on it, then change the game. The two never drift apart.
4. **Check the list every Friday** (below, plus "Concept parity" in
   BUILD_PLAN).

| In the mockup | Built by | Phase |
| --- | --- | --- |
| Story, naming, way of life, priorities, Begin | C25, A34 | 2 |
| Map, fog, borders, minimap, zoom levels | B05–B09, A08, A10 | 2 |
| Top bar with date, speed and stores | C08 | 2 |
| Priorities and way of life panel | C10 | 3 |
| Settlement panel and advisors | C07, C11 | 3 |
| Houses, fields, villagers, carts, smoke | B11–B13 | 3 |
| Three order slots, progress, cancelling | A35, C26 | 4 |
| Order box that pauses, suggests and confirms | C26 | 4 |
| Orders typed in your own words | C27 | 4 |
| Decision cards | C14 | 5 |
| Contested regions and influence | A23, B16 | 5 |
| Tin trade with a rival, caravan and trust | A27, B19 | 5 |

**What will differ on purpose:** maps are generated, so no game has exactly
the mockup's map; and costs, times and stores come from the design data, not
from the mockup's example numbers.

## New tasks

These are now in [BUILD_PLAN.md](BUILD_PLAN.md), which wins where the two differ.

| ID | Task | Needs | Done when |
| --- | --- | --- | --- |
| A34 | Opening choices: the chosen way of life and priorities are part of the new world's settings | A08 | The same choices and seed always start the same world |
| A35 | Order rules: `GiveOrder` and `CancelOrder` commands; three slots; each kind of order has a cost, steps, an end and a cancel rule | A06, A13, C03 | Tests cover giving, finishing, cancelling midway and a full list; replays give the same result |
| C25 | Opening: story, naming, way of life, priorities, Begin, Skip | C06 | Looks like the mockup; a new player starts in about a minute; Skip starts in two clicks |
| C26 | Order cards and order box: pause, three suggestions from advisors, confirm card, cancel | A35, C09, C11 | Works like the mockup, with no model |
| C27 | Typed orders: an open-source model turns words into one order the game knows, or says it did not understand | C26 | Passes a written list of 100 typed orders, at a score the team sets; the game still works when the model is off |

**How C27 fits the rest:** the model only fills in the order card. The player
confirms it, the game checks it, and the saved command is the order, not the
model's words. So replays and multiplayer stay exact. Before building it, C
runs a short test of two or three small models, in the browser and on a
server, to compare quality, speed and cost.

## Decisions

All answered on 2026-12-19. The answers are in the
[decision log](GAME_VISION.md#decision-log). Nothing is cut. The table below
is kept as a record of the questions.

| # | Question | Recommendation |
| --- | --- | --- |
| 1 | Do three orders replace the three map directives? | Yes. One limit is easier to understand |
| 2 | Can a player still point at the map? | Yes, as another way to start an order |
| 3 | Can an order move workers? GAME_VISION says players never do | No. Offer the bigger goal, such as "Grow more food". Remove it from the mockup |
| 4 | Do the six Way of life areas replace the two policy slots (plus one per era), and what does each choice give and cost? | Yes; start from the table in approval report 002 |
| 5 | Where does the model run: the player's browser or our server? | Decide after the short test in C27 |
| 6 | What do we cut to recover five weeks? | In this order: sea travel (B20), the map editor (B21), scenarios four to six (C23), the campaign (C22, replaced by the opening and hints), all other scenarios (A29, C20), then the Medieval era |
| 7 | Is multiplayer still in the April release? | Decide by February 28, once orders work in single player |

This plan already leaves out the first five cuts in question 6. The Medieval era
and multiplayer are still in, and they are the biggest risk to the date.

## Risks

| Risk | What we do |
| --- | --- |
| Person A's work blocks everyone | Build A01, A05 and A06 first; B and C use sample data meanwhile |
| Phase 5 is the fullest phase | If it slips, keep one rival and trade, and move the diplomacy screen later |
| The model is slow, costly or wrong | Suggestions and the confirm card work without it |
| The game drifts from the mockup | The four rules above |
| Two people edit the same files | File ownership in BUILD_PLAN |

## The first five steps (original)

1. Add the opening to the mockup (0.1 to 0.4).
2. Share the mockup and this plan with the team, and settle questions 1 to 4
   and 6.
3. Merge the design documents and mockup to `main`.
4. Build A01, the workspace, on branch `a/A01-workspace`.
5. Build A05 and A06 while B starts B01 and B03, and C starts C04, then C01.
