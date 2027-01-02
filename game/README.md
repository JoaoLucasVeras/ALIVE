# ALIVE, the game

The real-time civilization-building browser game. The design is in
[`docs/`](../docs/GAME_VISION.md); the tasks are in
[BUILD_PLAN.md](../docs/BUILD_PLAN.md).

## Install

You need [Node.js 22](https://nodejs.org/) (22.11 or newer).

```
cd game
npm install
```

## Commands

Run these inside `game/`.

| Command               | What it does                                              |
| --------------------- | --------------------------------------------------------- |
| `npm test`            | Runs every test once                                      |
| `npm run test:watch`  | Runs tests again as you edit                              |
| `npm run lint`        | Checks code rules and formatting                          |
| `npm run format`      | Fixes formatting                                          |
| `npm run typecheck`   | Checks types in every package                             |
| `npm run determinism` | Plays a fixed game and checks it ends exactly as expected |
| `npm run replay`      | Plays recorded games again and compares the results       |
| `npm run maps`        | Makes 1,200 maps, checks and times them                   |
| `npm run speed`       | Times the simulation on worlds of different sizes         |
| `npm run harness`     | Plays 50 games by itself and reports how the peoples do   |
| `npm run build`       | Builds the client into `apps/client/dist`                 |
| `npm run dev`         | Runs the game at http://localhost:5173                    |

Lint, type check and tests must all pass before a task is done.

## Folders

| Folder            | What it holds                                              |
| ----------------- | ---------------------------------------------------------- |
| `packages/data`   | Design data and its loader, fixed point, seeded luck, hash |
| `packages/sim`    | The simulation and the civilisation AI                     |
| `packages/hex`    | Hex grid maths                                             |
| `packages/mapgen` | The map generator, what a map is, its check and a test map |
| `packages/net`    | Multiplayer messages                                       |
| `apps/client`     | The map and interface, in the browser                      |
| `apps/server`     | The multiplayer server                                     |
| `tools`           | Replay checker, fixed game, map and speed tests, harness   |
| `test`            | Tests of the workspace itself                              |

Import a package by name, for example `import { ... } from '@alive/hex'`.

## The map

`npm run dev` shows the map. Drag, pinch, use the wheel, the arrow keys or + and - to move. Click a region to read about
it, press Tab for the next settlement, Shift and Tab for the panels, and Esc to clear. F3
shows frames per second, time per frame, draw calls and the world number.

| Address        | What it opens                                                                                                                                                                                                                                            |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`            | The screens that set up a new game, the opening story, then its world, with only your people in it                                                                                                                                                       |
| `/?world=7`    | The usual world with that number, without those screens                                                                                                                                                                                                  |
| `/?land=7`     | All the land of world 7, without fog or a game. Also with `&size=large`, `&shape=islands`, or `&wood=40` for forests with 40% of their wood left. `&peoples` gives every people some made-up land, and `&fog` covers what the first of them does not see |
| `/?sample`     | The mockup's camp, with the made-up game of `MockSession`                                                                                                                                                                                                |
| `/?towns`      | The mockup's villages and towns, only as a picture                                                                                                                                                                                                       |
| `/?grid=25x18` | A larger map like it, for speed tests                                                                                                                                                                                                                    |

Every picture is drawn by code in `apps/client/src/render/sprites`; `/gallery.html` shows them
all in both themes. Colours are in `apps/client/src/theme.ts`.

The look comes from the Stone era camp of [mockup 0.1](../docs/mockups/README.md): shapes in
`sprites/mockup.ts` and `sprites/people.ts`, the living camp in `camp-view.ts`, places on the land
in `decoration.ts`, contested land in `overlay.ts`, names of land in `labels.ts`. Homes for villages and
towns, in `sprites/towns.ts`, are new. The mockup's two fonts, Inter and Space Grotesk, are
files in `apps/client/src/fonts`, so the game needs no internet. A browser reads only the groups of letters it needs, and
the names on the map are drawn again when more of them arrive.

`known-map.ts` turns what the player's people knows into a map to draw. `terrain.ts` draws its land: ground, coasts,
patches, rivers and roads, in pieces, and draws a piece again only when its land changes. `patches.ts` shapes the smaller
patches of ground in a region, and `rivers.ts` turns the river edges of regions into smooth lines. `fog.ts` draws the fog in pieces and shows only those on the screen. `borders.ts` finds where a
people's land ends, `territory.ts` draws it, and `peoples.ts` gives each people its colour and shape. `small-map.ts` draws
the small map. `pointing.ts` tells which region is clicked or under the mouse, and `outline.ts` draws the lines around it.
`sample-map.ts` holds the
mockup's two maps.

The map follows the world without drawing everything again. With every change, `KnownMap` in `known-map.ts` gives a new
map in which whatever looks the same is still the same object. Each layer compares the two, marks its pieces that differ,
and `map-view.ts` draws those a few milliseconds per picture, those on the screen first. The small map does the same with
boxes. A new layer should work this way too: `update` only marks, `redrawNext` draws one piece.

`homes-view.ts` draws where people live: the first camp from `camp-view.ts`, and `small-camp.ts` for every other place.
`settlement-layout.ts` gives each of a home's buildings its spot, from the land and the order of the buildings alone, so what
stands never moves. `building-looks.ts` says which drawing a building has and which ground it leans to, and `built.ts` puts
them on the map. It lets a building rise in the steps of `sprites/going-up.ts`, never faster than somebody can follow, and
`builders.ts` sends two people there. `building-order.ts` keeps the order in which work was begun. `home-labels.ts` writes their names with tier and people, and draws their marks from
far away, by the rules of [mockup 0.2](../docs/mockups/README.md).

`roads-view.ts` draws the roads. `road-chains.ts` joins the links between regions into lines from place to place, and
`road-course.ts` finds each line's way: around buildings, over rivers, never along them (`road-detour.ts`). That takes a few
milliseconds, so `map-news.ts` works it out over several pictures before it hands a changed map on. `road-look.ts` draws dirt,
slabs, dashes and bridges, `road-work.ts` lets a road be laid bit by bit, and `road-crew.ts` draws the three who lay it. Which
roads a player sees is decided by `known-roads.ts` in the simulation package.

## Setting up a game

`panels/new-game.tsx` shows the two screens of mockup 0.5: `world-form.tsx` for the world and `goal-form.tsx` for how it is
won. Their words are in `setup-words.ts`. `opening-scene.ts` draws the people in the snow behind them, and `stage.ts` holds
the canvas that the scene and the map share.

`session/new-game.ts` holds what can be chosen. `OPEN_NOW` says what this version can play: everything else is grey, says
"comes later", and never reaches the world. A step that makes a choice work opens it there, and passes it on in
`worldSettings`. The goals and their sizes are in `packages/sim/src/goals.ts`; nobody can win yet.

`last-game.ts` keeps the last choices in the browser, without the world number, which is new each time. A quick start uses
the usual settings and leaves the kept choices alone.

## The opening story

After the setup screens the story of mockup 0.1 tells itself. The player names their people, picks a way of life and sets
priorities. "Begin" makes the world with those choices. "Skip story" leads to the name, and its Begin starts the game.
Quick start and `?world=7` tell no story.

`session/story.ts` knows how far the story is and what was chosen, and draws nothing. `render/opening-scene.ts` draws the
valley, the walk, the mist, the snow and the smoke, and lifts the fog from the real land. `render/camp-life.ts` says who
does what in the camp for each way of life. The camp in the game uses it too, so a change in the panel shows there.
`panels/story.tsx` holds the words and screens, with `life-form.tsx` and `priorities-form.tsx`.

The valley is always the same picture. The world is made at Begin, waits without passing time, and takes the valley's
place under the mist, with its camp where the valley's was.

## The world's regions

`createWorld(settings, data)` in `@alive/sim` starts a game. The settings are the world number
(`seed`), how many peoples play, the `size` of the world and the `shape` of its land. It makes a new
map with the map stream of the seed. A map made by hand can be given as a third value: tests use
`testMap()`, 14 by 10 regions.

A region is what nature made (`Land`, in `mapgen/src/land.ts`) plus what people did with it
(`Region`, in `sim/src/region.ts`):

| Field                     | What it holds                                                         |
| ------------------------- | --------------------------------------------------------------------- |
| `id`, `col`, `row`        | Its place. The id counts the map row by row                           |
| `mix`                     | Kinds of ground and their shares, the largest first, adding up to 1   |
| `temperature`, `rainfall` | Its climate                                                           |
| `rivers`                  | Edges a river runs along. The region across lists the same river      |
| `coast`                   | Land that touches the sea. A lake shore does not count                |
| `site`                    | A special site, or `null`                                             |
| `resources`               | Ids of the resources that lie here, sorted                            |
| `owner`                   | The civilisation that holds it, or `null`                             |
| `claims`                  | How far each claim is, up to `claims.full`. Change it with `setClaim` |
| `fog`                     | For each civilisation: unknown, seen before or in sight (`FOG`)       |
| `fertility`               | How good the soil is, from 0 to 1. Water has 0                        |
| `farmed`                  | Whether it was farmed today                                           |

`checkMap` refuses a map whose regions do not agree with each other, and lists every problem.

### The choices made before a game

`openings` in the settings holds what each people chose before the game began: its `name` of at most 24 letters, its
priorities (`focus`) and its `wayOfLife`. The list is in the order of the peoples, and the choices become part of the new world. What is left out
starts at Normal, at the middle choice, or without a name, and rivals start that way too. `tidyName(typed)` takes the
spaces out that do not belong in a name. `checkOpening(choices)` says why choices are not
allowed, such as a third High priority, and `createWorld` refuses them.

### The first camps

`placeFirstCamps(world, data)` gives every people a camp of ten where it begins, on land of its own, and a first look
around. `GameHost` calls it for every new world. `createWorld` alone gives an empty one.

### What runs down

`world.deposits` has one row for each forest, game herd, fishing ground, quarry, vein, coal seam and oil field: its
region, its resource, what is `left` and its full `size`. How much each holds and regrows is `DEPOSIT` in
`docs/design/tech_tree.py`. Clay, reeds, sand, berries and the other resources without a deposit never run out.

| Function                    | What it does                                                                      |
| --------------------------- | --------------------------------------------------------------------------------- |
| `depositsIn(world, region)` | What one region holds                                                             |
| `takeFrom(deposit, wanted)` | Takes from it, and returns how much there was to take                             |
| `farm(region, data)`        | Farms a region today and tires its soil. Add `true` to keep it steady             |
| `canFind(people, id, data)` | Whether a people can see a resource. `region.resources` lists the hidden ones too |

The environment system runs once a day, after gathering: living deposits regrow, and soil that was not farmed recovers.

### Tiers and roles

`sim/src/tiers.ts` says what a place needs to become larger, from the tables `tiers` and `roles` of the design data. The
simulation and the settlement panel both ask it. `systems/tiers.ts` runs once a day after births: it makes a place larger,
never smaller, and gives it a role. `roles.ts` weighs the land around a place and says what its roles give. Only the
Technology priority changes a role later, over a year, and `settlement.newRole` keeps count. Once food is all that is
missing for the next tier, people save up for it.

### Spreading over regions

`sim/src/spreading.ts` holds the rules of [SETTLEMENT_DESIGN.md](../docs/SETTLEMENT_DESIGN.md), and `systems/spreading.ts`
runs them once a day after tiers. `spreadState` says how a place stands: it has room, is spreading, or is crowded because of
its tier, the land or its size. `spreadChoices` lists the regions it could take with their points, best first, and adds
points for a direction once orders exist. `coverLand` makes a region part of a place and halves its forest. `emptyRegions`
counts the newest regions that nobody lives on. The numbers are `spreading` in `DEFAULTS` and `regions` in `TIERS` of
`docs/design/tech_tree.py`.

### Claims and borders

`stage` of a people says whether it is still a band. A band holds only the regions it covers. From the tribe on (`hasBorder`),
`growClaims` in `sim/src/claims.ts` adds to its claim on every region in `claimReach` once a day, more in `landAtWork`, and
the land is its own when the claim is full. `systems/territory.ts` runs it after spreading and research. Land that two
peoples claim (`isContested`) stays nobody's. Nothing makes a people a tribe yet: only tests and reports set `stage`. The
numbers are `claims` in `DEFAULTS` and `claimReach` in `TIERS` of `docs/design/tech_tree.py`.

### Droughts and floods

On the last day of a year the environment system settles the droughts and floods of the next one, in `sim/src/disasters.ts`.
They use the `events` random stream, which no choice of a player touches, so the same world always has the same ones. Nobody knows of them until the warning:
`hardshipsOn` gives what people can tell of the land today, and `viewRegion` passes it on as `hardship`. The numbers are
`disasters` in `DEFAULTS` of `docs/design/tech_tree.py`. Tests of other things use `withoutDisasters` of `test-people.ts`.

On the map, `render/hard-land.ts` draws them, and `render/hard-times.ts` says how dry or wet the land is on each day. What the
Steward says is in `session/hardship-news.ts`.
`step(world, data)` gives every system the design data.

### People, food and winter

A settlement with a `store` eats once a day (`systems/eating.ts`), and then grows or shrinks (`systems/population.ts`). One
without a store does neither. The AI opens a store on the first day. `world.stores` has a row
for each store, with its `goods` sorted by id. Change it with `putIn` and `takeOut`.

| Function                       | What it does                                                              |
| ------------------------------ | ------------------------------------------------------------------------- |
| `roomFor(settlement, data)`    | How many people have a home: the tents and the houses                     |
| `workersOf(settlement, data)`  | How many can work, as whole people                                        |
| `yieldOn(day, resource, data)` | What one worker brings home that day, before tools. Less food in winter   |
| `isWinter(day, data)`          | Whether a day is in the last season of the year                           |
| `withFoodSetting(data, id)`    | The design data with another way to balance food, to compare them by play |

`foodGroups` of a settlement says how many food groups it ate from today, and `hungryDays` how many days in a row it had
too little. The numbers are `people`, `foodSettings` and `winter` in `DEFAULTS` of `docs/design/tech_tree.py`.

### Who does which job

Every settlement has a `plan`: what its people want done, with a share for each job, the most important first. The AI fills
it in once a day. Each morning `systems/labour.ts` turns
the plan into `jobs`, with whole workers, before anything else of the day happens. There are five kinds of job: `gather` one
`resource`, `craft` one `recipe`, `build`, `haul` and `learn`.

`shareWorkers(workers, plan)` in `jobs.ts` does the sharing. All workers get a job, never more than there are. Only the size
of a share next to the others counts. With too few workers the largest shares come first, and then the earliest in the plan.
One more worker never takes somebody away from another job.

### Gathering and tools

Once the jobs are given out, `systems/tools.ts` hands out tools and `systems/gathering.ts` brings things home. Both leave a
settlement without a `store` alone.

- **Tools.** Everyone with a job wears out a part of a tool, so that it lasts its `lifetimeDays`. The best kind in the store
  goes first. `workRate` of a settlement says how fast it works that day: 1 by hand, 1.25 with flint for everybody, and
  something between when there are too few. Crafting and building use it too. Tools in the store are new ones: those in
  people's hands are not counted, so one flint tool keeps six workers going for five days.
- **Gathering.** Workers times `yieldOn` times `workRate`, from the land in `workedLand`, and never more than the
  store has room for. That is the land the settlement covers, and land up to `regionsAround` away that its people see and
  nobody else holds. What runs down never gives more than it has left, and the fullest region is used first. A people needs the resource's `technology` first.
- **What comes along.** A resource with `comesWith` comes home with another, in the proportion of the two yields: one of
  `hides` for every four of `game`. It is `COMES_WITH` in `docs/design/tech_tree.py`.

### Research and farms

`systems/research.ts` adds what a people finds out in a day to what it is learning: 0.05 for each person, more in a place
with the role Learning and with tablets or books. The AI chooses in `ai/learning.ts`, and `beginLearning` uses up the goods.

- **What a technology does** is data: `effects` in the design data, with the numbers from `PARAMS` in `docs/design/tech_tree.py`.
  `knowledgeOf(known, data)` in `knowledge.ts` adds up everything a people knows, with one handler for each type of effect.
  Ask it instead of asking for one technology.
- **Only what is `offered` can be learned.** A technology whose effect is not in the game yet stays out, so nobody learns
  something that does nothing. A step that builds the effect adds the technology to `OFFERED`, and words to
  `session/scholar-says.ts` in the client; a test checks that none is missing.
- **Farms.** A resource with `raisedIn` is not gathered but grown, in that building and on that ground. Up to five people
  work on a farm, and the harvest goes with the fertility of its region (`farms.ts`), which falls with use.

### Crafting

After gathering, `systems/crafting.ts` lets everyone with a `craft` job turn materials into goods. Recipes are in the design
data, and each belongs to one kind of building. A settlement without a `store` does not craft.

- **Batches.** `workPerBatch(recipe, data)` is the work in one batch: `batchDays` of the era of the recipe's technology, twice
  that in a mill, which needs two people. All who make the same good work on one batch after another, so five people finish
  five batches in two days. The materials are taken when a batch begins, and the goods are there when its work is done.
- **Places.** `workersPerBuilding` people can work in one building. Goods made in the same kind of building share its places,
  and the first in the plan gets them first.
- **By hand.** Recipes with `byHand` need no building. Whoever finds no place works `byHandTimeMultiplier` times slower.
- **Stopping.** `settlement.making` has a row for each good that is made, or that has a batch waiting. `stopped` says why
  somebody had nothing to do that day: the technology, the building, the `missing` materials, or a full store. Advisors will
  read it. A finished batch waits until the store has room, so nothing is lost.
- **Not yet.** Industrial and Modern recipes have no batch time in the design, so they cannot be made. Water mills, steam,
  guilds and factories come with their technologies.

### Building

After crafting, `systems/construction.ts` lets everyone with a `build` job work through the list of their settlement, `sites`,
the most important first. `planBuilding(home, id)` adds one. The AI keeps the list, and a
settlement without a `store` does not build.

- **Work.** `days` of a building are days of one person's work, before tools. Up to `buildersPerBuilding` people build one
  together, and the others go on to the next. What is left of a day when a building is done goes into the next one too.
- **Materials.** All of them are taken when the first work is done, so a building that has begun always gets finished. When
  some are missing, `stopped` names them. What is there already is then kept from the buildings behind it, also those of
  places that share the store, so that many small ones never hold up a large one. Crafting may still use it.
- **Price.** `costOf(building, technologies, data)` is the price of the latest era the people has reached. It stays the
  earlier one until the people knows how to make the new materials, so nobody needs bricks before `brickmaking`.
- **Done.** The building moves to `buildings` and helps the same day: a house gives room, a storehouse space.
- **Not yet.** Nothing checks the land, the settlement's tier or `landmarksPerCity`. Farms, pastures, plantations and coal
  mines can be built, but nobody works in them before their technologies do something. Roads still cost nothing.

### Stores, roads and spoiling

`openStore(world, settlement)` gives a settlement a store, and from then on its people eat. The AI does this
on its first day.

- **Roads.** `buildRoad(world, a, b)` lays a road between two land regions that touch, and `cutRoad` takes it away. A long
  road is several of these, one row each in `world.roads`. `roadNetworks(world)` says what can be reached from where.
- **Sharing.** Once a day, after gathering, `systems/stores.ts` gives the places of one people that a road joins one store.
  When they are no longer joined, each side gets its part by how many people live there. What does not fit on one side goes
  to the other, so cutting a road loses nothing. A store has the id of the first settlement that shares it.
- **Room.** `roomOf(world, homes, data)` in `storage.ts` says how much of each good fits: 200 for each storehouse, and
  `placeHoldsOfEachGood` for a place without one. `basket_weaving` and `pottery` make more room for food, 1.5 and 2 times,
  so 3 times together. Gatherers leave on the land what does not fit. Use `spaceFor` before anything else is put in: what is over the
  room is lost the same day.
- **Spoiling.** After the meal `systems/spoilage.ts` takes `spoilsPercentPerDay` of each food, half of it with pottery.

### The civilisation's AI

Once a day `planDay` (`sim/src/ai/plan-day.ts`) plans the work of every place, for your people and for rivals alike. The
design is [docs/AI_DESIGN.md](../docs/AI_DESIGN.md). So far it knows the basics: food, homes, tools and storage.

| File             | What it does                                                                                       |
| ---------------- | -------------------------------------------------------------------------------------------------- |
| `look.ts`        | What a place has and needs today: people, stores, land, rates                                      |
| `goals.ts`       | The goals with their need from 0 to 1, and whether food or tools are in danger                     |
| `supplies.ts`    | Works backward from a good or a building to what can be done today                                 |
| `work-day.ts`    | Hands out the workers of the day                                                                   |
| `plan-day.ts`    | Food for today, then danger, then the goals by score, then daily work. Fills `plan` and `sites`    |
| `way-of-life.ts` | What each way of life asks for. A change settles in over one season, kept in `civilisation.habits` |
| `exploring.ts`   | Whether a scout leaves today                                                                       |
| `founding.ts`    | Whether ten people leave today to found a new place, and if not, why                               |
| `reason.ts`      | Why, as data: `settlement.reasons`. The advisors will turn it into words                           |

Tests that plan by hand give `step` the systems `WITHOUT_AI`, as the AI would replace their plans. Until research is built,
`start-game.ts` lets every people know `flint_knapping`.

### What each people sees

`updateSight` runs once a day, after diplomacy, and fills in `region.fog` for every people. How far each sees is `sight` in
`DEFAULTS` of `docs/design/tech_tree.py`: 1 region past the land it holds, 2 around its settlements and its scouts. A
people with others in `mapsFrom` also sees what their own eyes see, and learns every region they knew the day before.
What is no longer in sight stays seen for good.

| Function                                  | What it does                                                                     |
| ----------------------------------------- | -------------------------------------------------------------------------------- |
| `viewRegion(world, people, region, data)` | What a people may be told: nothing, the land, or the land and who holds it today |
| `lookAround(world, people, region, 2)`    | Lets it see at once, until the next day. For scouts who move during the day      |
| `reveal(world, people, regions)`          | Puts land on its map without going there, as cartography will                    |

Panels, the map and the AI use `viewRegion` and never read a region directly, so hidden ore and distant borders stay
hidden.

### Scouts

A scout is a `Mover` of its people. `exploreFarther` (`sim/src/ai/exploring.ts`) decides once a day whether one leaves, and
`sendScout` (`sim/src/scouts.ts`) sets them going. Each step goes to the next region: `nextStep` picks the one with the most
unseen land per day of walking, and always leaves enough days to walk home. It uses only land the people knows. With
`toward` it goes to a region first, for orders later. `systems/movers.ts` runs every tick. While a scout is out, `away` of
their home is 1, and `workersOf` counts one fewer. The numbers are `scouts` in `DEFAULTS` of `docs/design/tech_tree.py`.

On the map `scouts-view.ts` draws them, as the people who carry goods, and `footpath` in `road-course.ts` finds their way
between two regions. `scout-says.ts` holds what the Pathfinder says about them.

### Settlers and the roads to new camps

Settlers are the other kind of `Mover`. `foundFarther` (`sim/src/ai/founding.ts`) decides once a day whether ten people leave,
and keeps in `settling` of their people what holds them back. `newPlaces` (`sim/src/settling.ts`) lists the land where they
could live, the best first, and `sendSettlers` takes them and their food out of their home. `goOnToSettle` brings them on, and
founds the camp. When the land is taken meanwhile they look for other land, or go home. `walking.ts` finds ways for them,
for scouts and for roads. `places.ts` says how many places a people holds well, and `place-names.ts` names new ones.

`planRoads` (`sim/src/road-plan.ts`) begins a road when a new place can feed itself. It is `road` of the place that lays it:
the regions it runs through, how many are laid and the work on the next. `layRoads` does the work of each day, for the job
`road`. The numbers are `settlers`, `places` and `roads` in `DEFAULTS` of `docs/design/tech_tree.py`.

`scouts-view.ts` draws settlers too, as the ten of the opening (`ten-walkers.ts`). `known-map.ts` hands a road that is being
laid to `roads-view.ts`, and `settler-says.ts` holds what the Pathfinder says.

### Saved games

`saveWorld(world, data)` turns a whole world into a small compressed file, as bytes. `loadWorld(file, data)` brings it back
exactly as it was, so a game goes on as if it had never stopped. Both work in browsers and in Node.js, in
`sim/src/save`. A world that breaks the rules, such as one with a fraction in it, is not saved.

`loadWorld` throws a `SaveError` when a file cannot be used. Its `message` is written for the player:

| `problem`       | When                                                                |
| --------------- | ------------------------------------------------------------------- |
| `not a save`    | The file does not begin like a save                                 |
| `damaged`       | Anything in it changed since it was made                            |
| `older version` | An older version of the game made it                                |
| `newer version` | A newer version made it                                             |
| `other build`   | The same version made it, but with other numbers in `packages/data` |

`saveWorld` takes a third part, `beside`: plain data that is no part of the world and does not change it. `GameHost` puts the
recording so far in it, and what the screen wants to have again. `loadSave` gives both back.

The version is `GAME_VERSION` in `game-version.ts`. A test keeps it equal to `package.json`, so change both together. Raise
it for every version that teammates get: a changed rule is not noticed any other way.

### Replays

A recording says how a game was started and every command it was given, with its tick. The rules make the rest again, so a
whole game is a small file. The code is in `sim/src/replay`.

| Function                              | What it does                                                               |
| ------------------------------------- | -------------------------------------------------------------------------- |
| `new Recorder(settings)`              | Keeps the recording while a game is played. `GameHost` has one             |
| `writeRecording(recording, data)`     | Turns it into a file: three lines like those of a save, then plain JSON    |
| `readRecording(file, data)`           | Reads it, or throws a `RecordingError` for the same reasons as `loadWorld` |
| `playRecording(recording, data)`      | Plays the whole game again and records it anew. `Replay` does it by ticks  |
| `replayDifference(recording, replay)` | Says from which day on the two differ, or nothing when they are the same   |

`WorkerSession.recording()` gives the recording of the game that is being played. After a fault in the rules it still does,
and its replay meets the same fault. The button is in the saved games, and on the card of a game that has stopped.

- **Older versions.** A recording from another version is refused, like a save, because other rules would play it out
  differently.
- **From a teammate.** Play it with the code of the version they had, because the rules change before the version number
  does: 0.4 is the commit that added `docs/versions/0.4`. If they sent text instead of a file,
  `docs/approvals/060-version-0-4/source/recording.mjs` makes the file.
- **Speed and pauses** are not in it. They never change the world.
- **A game that was loaded** keeps its recording since the first day, because the save holds it.
- **The day that is named** can be one too late: a fingerprint is read in twenty parts during the day.

`npm run replay` plays the two recorded games in `tools/replays` again. GitHub does it on Windows and Linux with every
change. `npm run replay -- <file>` checks any other recording. To keep a game as a test, put its file into the folder. If the
check fails and you meant to change the simulation, run `npm run replay -- --update` and commit the new files with the
change, as with the same-result test below.

### The world beside the screen

In the browser the world runs in a thread of its own, so a heavy moment never holds up the screen. The code is in
`apps/client/src/session`. `LiveSession` turns it into what the panels show.

```ts
const session = await WorkerSession.start({ seed: 7, civilisations: 3, size: 'small' });
session.subscribe((changes) => draw(session.getState(), changes));
session.send({ type: 'SetSpeed', speed: 2 });
const file = await session.save();
```

| File                     | What it does                                                                                 |
| ------------------------ | -------------------------------------------------------------------------------------------- |
| `worker-session.ts`      | The screen's side. `start` and `load` make a session, and `close` ends it with its thread    |
| `live-session.ts`        | The real game for the panels. It calls them only when something they show is different       |
| `design-data.ts`         | The design data for the screen: names, eras and prices                                       |
| `describe-game.ts`       | What the panels show of the world. What the world does not have yet is left out              |
| `advisor-news.ts`        | Picks what the advisors say: urgent at once, the rest at most one a minute                   |
| `steward-says.ts`        | What the Steward could say today, and about what is in danger                                |
| `hardship-news.ts`       | What the Steward says of a drought or flood, on the day it happens                           |
| `place-news.ts`          | What the Steward says when a place becomes larger or turns to another role                   |
| `role-words.ts`          | What a role gives and why a place has it, for the panel                                      |
| `land-words.ts`          | How much room a place has and where it spreads, for the panel and the Pathfinder             |
| `advisor-words.ts`       | Small words for the advisors: numbers, names, who does what                                  |
| `supplies-left.ts`       | How many days food and tools last                                                            |
| `describe-settlement.ts` | What the settlement panel shows: next tier, food, homes, buildings, work and stores          |
| `game-keeper.ts`         | Saves one game: when asked, after every five minutes of play, and when it is left            |
| `save-shelf.ts`          | All saves in this browser, for the screens that show them                                    |
| `save-store.ts`          | Keeps them in the browser's database                                                         |
| `left-behind.ts`         | Holds the last save of a page that is being closed, until the game is opened again           |
| `save-list.ts`           | What the list knows of a save, and which automatic ones go when a new one comes              |
| `save-words.ts`          | Small words for saves: when, how large, and the name of a file                               |
| `messages.ts`            | Everything the two sides can say to each other                                               |
| `worker.ts`              | The thread itself: only a clock, the design data and a `GameHost`                            |
| `game-host.ts`           | Runs one world: ticks, commands, saves, and what to do after a fault                         |
| `pace.ts`                | When the next tick comes, at 10 or 20 ticks a second                                         |
| `player-view.ts`         | What the screen gets: what one people knows. Add a table here when a later step needs it     |
| `view-feed.ts`           | Finds what changed since the last tick, by comparing the world with what the screen was told |

**When a page closes** there is no time left to pack a world or to wait for a database. So the keeper makes a save ready every
five seconds of play, and writes it to `localStorage` at that moment. The next time the game opens, `SaveShelf.look` moves it
into the list. `panels/saves-screen.tsx` shows the list, and `panels/welcome-back.tsx` the card for somebody who comes back.

While the page is out of sight, as when another browser tab is shown, the world stands still. The speed that is set stays
the same, so the game goes on by itself afterwards.

Rules never report their changes. If you add something to `PlayerView`, compare it in `ViewFeed` too, and stir it in
`view-feed.test.ts`, which checks after every tick that nothing was missed. A session never changes its world:
to load another game, make a new session and close the old one.

### The map generator

`generateMap({ size, shape, civilisations }, luck, data.resources)` in `@alive/mapgen` makes a `GameMap`, in this order:

| Step        | File              | What it does                                                        |
| ----------- | ----------------- | ------------------------------------------------------------------- |
| Land        | `shape-land.ts`   | Grows each land from one region, then digs lakes                    |
| Height      | `heights.ts`      | Mountains in ranges, hills around them, lower toward the sea        |
| Rivers      | `rivers.ts`       | From high corners down to the sea, a lake or another river          |
| Climate     | `climate.ts`      | Temperature from north to south and height, rain from noise and sea |
| Ground      | `ground.ts`       | The main ground of each region and up to two patches                |
| Resources   | `resources.ts`    | What lies in each region, from the `places` of the design data      |
| Starts      | `starts.ts`       | Fair places for every people, spread evenly by `spread.ts`          |
| Sites       | `sites.ts`        | Fertile deltas, mountain passes and sacred groves                   |
| Others      | `independents.ts` | Homes of the small independent peoples                              |
| Smooth luck | `noise.ts`        | Random numbers that change little from one region to the next       |

How much land, sea and rivers a map has is in `settings.ts`. The land regions of a size are exact.
`map.overseas` lists the land across the ocean, where nobody starts or lives. `map.starts` has the region
where each people begins, and `map.independents` those of the small independent peoples. What makes a
start fair, and how many independent peoples there are (`LAND_PER_INDEPENDENT`), is in `settings.ts` too.

If a map has no fair starts, the next one is made. After 20 the last is used, and `map.unfair` says so.
Where each resource lies is `PLACES` in `docs/design/tech_tree.py`. Each has luck of its own, so a new
resource moves none of the others.

`npm run maps` makes 100 maps of each of the twelve kinds, checks them, times them, and compares them
with `tools/maps.golden.json`. If you change the generator on purpose, run
`npm run maps -- --update` and commit the new file.

### Many games at once

`npm run harness` plays 50 medium worlds for 20 years each, with the AI leading every people, and says how fast they grow,
when they go hungry and where they get stuck. It takes one to two minutes. Use it before and after changing a number.

| Option                       | What it changes                                                                  |
| ---------------------------- | -------------------------------------------------------------------------------- |
| `--games 50 --first 1`       | How many worlds, and the number of the first. Same worlds, same results          |
| `--years 20`                 | How long each game is                                                            |
| `--size medium`              | The size of the worlds. `--shape continent` is their kind of land                |
| `--peoples 5`                | How many peoples in each, if not the usual number for the size                   |
| `--choose food=0,trade=high` | What every people chooses: a priority, or a way of life by its place in the list |
| `--name latest`              | The folder in `tools/results` for the files. Git leaves that folder alone        |

The files are `charts.html`, `summary.txt`, `games.json` with everything, and three tables for a spreadsheet: `peoples.csv`,
`years.csv` and `work.csv`. The code is in `tools/src/harness`.

- **A new step to measure** is one row in `milestones.ts`. Those with a `waitsFor` can't be reached until that item of the
  checklist is built. Take the word away then.
- **A new thing that holds people back** is one word in `HOLDS`, a line in `PeopleWatcher` and its name in `words.ts`.
- **"The middle people"** is the one with as many peoples above it as below.
- **A game that meets a fault** is kept up to that day, the others go on, and the harness ends with an error.
- It only looks at the world after each day and never changes it, which a test checks.

## The design data

`packages/data/game_data.json` holds every era, resource, good, recipe, building, technology and
default number. It is generated, so never edit it. Edit `docs/design/tech_tree.py`, then run
these from the root of the repository:

| Command                                   | What it does                                               |
| ----------------------------------------- | ---------------------------------------------------------- |
| `python docs/design/tech_tree.py`         | Checks the design and rewrites every generated file        |
| `python docs/design/tech_tree.py --check` | Changes nothing, and fails if a generated file is outdated |

`loadGameData(json)` from `@alive/data` checks the file and returns it with amounts in fixed
point. If anything is wrong it throws a `GameDataError` that lists every problem and its place.
An id comes from the name (`Copper ore` is `copper_ore`), so renaming something changes its id.
`null` means none or not decided yet; `types.ts` says which.

## Code that must repeat exactly

The same seed and commands must give the same game on every computer. In
`data`, `sim`, `mapgen` and `hex`, lint rejects `Math.random`, `Date`, timers and other
outside input. The full rules are in
[ENGINE_DESIGN.md](../docs/ENGINE_DESIGN.md#determinism-rules).

Amounts use fixed-point numbers (`fx(1.5)` is stored as 1500), and luck comes from the
seeded streams in `world.rng`.

### The fingerprint

A fingerprint is a short code of the whole state. Two computers with the same code have the same game. One changed
number anywhere always changes it, and it refuses fractions and unsorted tables.

| Use                | For                                                                                            |
| ------------------ | ---------------------------------------------------------------------------------------------- |
| `DailyFingerprint` | While a game is played. Reads a twentieth of the world after each tick, and gives a code a day |
| `hashWorld`        | Tests and tools. Reads the whole world at once, which is too slow for a tick of a large world  |

Make a `DailyFingerprint` when a world is started or loaded, and call `afterStep(world)` after every `step`. A day that
it did not follow from the first tick has no code. The two kinds of code are different and are never compared.

### The same-result test

`npm run determinism` plays a fixed game of 100 days and compares its fingerprint for every day
with `tools/determinism.golden.json`. GitHub runs it on Windows and Linux.

If it fails and you did not mean to change the simulation, you have found a bug: the message
names the first day that differs. If you did mean to change it:

1. Run `npm run determinism -- --update`.
2. Commit the new `determinism.golden.json` together with the change, and say in the commit
   message why the result changed.

## Versions

Versions are pinned exactly. Vite 6, Vitest 4 and ESLint 9 are used because the
next major versions need a newer Node.js than 22.11.

## The panels

The panels of mockup 0.1 are small Preact components in `apps/client/src/panels`. They read the
game only through `SessionView`, in `session/session-view.ts`, and change it only by sending
commands. `LiveSession` stands behind it, or `MockSession` for the sample game. `useGame(session, pick)` gives a panel its
part of the game and draws it again only when that part is different.

The top bar shows `stores` and `research` of the game as boxes, in `store-box.tsx`, and leaves them out while the world has
none. `describe-stores.ts` fills the boxes: food, wood, stone and tools. `box-row.tsx` shows the boxes that fit, by the
rules of `fit-boxes.ts`, and puts the rest behind a button.

The settlement panel, `settlement-panel.tsx` with `settlement.css`, shows one place of your own, as in the mockup of report 055. `describe-settlement.ts` turns the world into its words and numbers, and a part without anything to say is left out.
Goods come in three groups: food, tools and goods, and materials. A good counts as a material when a recipe or a building
uses it, so a new good in the design data finds its group by itself. Places of other peoples are not sent to the screen yet.

The commands are in `packages/sim/src/commands.ts`, each with its rules, and `check-command.ts`
checks them. The panels and the simulation use the same check.
