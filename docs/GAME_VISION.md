# ALIVE: game vision

Status: working draft for the team to edit. Started 2026-11-16.
Target: no fixed release date; finish as early as quality allows (changed 2026-12-21).

This document describes where ALIVE is going next: from an AI settlement
sandbox to a real-time civilization-building game. It supersedes the product
direction in [PROJECT_VISION.md](PROJECT_VISION.md) where the two disagree
(see [What changed](#what-changed-from-the-original-vision)). The current
sandbox is documented in [SETTLEMENT_RELEASE.md](SETTLEMENT_RELEASE.md).

How to edit: change anything, but record settled choices in the
[decision log](#decision-log) and move answered items out of
[open questions](#open-questions).

## Pitch

A real-time civilization-building game where you guide a people rather than
micromanage it. You set your civilisation's direction from the stone age
through the eras of history; its own AI carries that direction out in a living
world shared with AI-run and human-led neighbours. You win by out-building,
out-trading, out-learning and out-influencing them, never by fighting.

## Pillars

1. **Guide one people.** You decide where your civilisation is heading:
   expansion, exploration, trade, diplomacy, technology, culture. It works out
   how to get there.
2. **A world that keeps moving.** Time flows in real time and can be paused.
   Rivals act in parallel; seasons and events reshape conditions.
3. **Many paths to prosperity.** Terrain, technology and trade push each
   civilisation toward its own specialisation.
4. **Conflict decided, not fought.** Rivalry plays out through land, trade,
   knowledge, influence and war. The player decides on war like diplomacy; the
   simulation settles it, and no units are moved (changed 2026-12-20, see the decision log).

## The world

### One living map

The world is a single map that combines the structure of Civilization with the
life of Age of Empires:

- **Structure: hexagon regions.** The world is divided into hex regions, such
  as a river valley, a forest or a stretch of coast. Regions are the unit for
  territory, borders, resources, fog of war and the simulation itself.
- **Life: a continuous landscape inside each hex.** Fields, forests, rivers,
  buildings, roads and villagers are drawn freely within each region. As a
  civilisation grows, its AI places buildings in sensible spots (sawmills by
  the forest, farms on the plains), villagers carry goods along roads, and
  forests shrink where they are cut.
- **Zoom changes detail, not screens.** Zoomed out, the map becomes a
  strategic view with borders, region icons, key numbers and trade routes.
  Zoomed in, it shows the living detail of the same place.

Everything drawn reflects the simulation. Buildings exist because the region
has them; villagers are shown in proportion to the workforce but are not
simulated one by one.

### Layers

| Layer | What it covers |
| --- | --- |
| Geography | Land, water, terrain (plains, forest, hills, mountains, desert, wetlands, tundra), rivers, coasts |
| Climate | Temperature and rainfall zones that decide what grows where; seasons |
| Resources | Food, wood, stone, ores, clay, luxury goods; some only become visible with the right technology |
| Living world | Regrowth, droughts, floods, depletion from overuse, other natural events |
| Human layer | Settlements, borders, roads, trade routes, worked and claimed land |
| Knowledge | Fog of war: what each civilisation has discovered |

### What a region holds

Each region has:

- **A terrain mix:** a main terrain plus patches of others, for example a
  plains region with a small forest and a river.
- **Resource deposits:** forests, quarries, ore veins, fishing grounds. Some
  regrow and some run out, as deposits do in today's sandbox.
- **Special sites:** rare features such as a fertile delta, a sacred grove or a
  mountain pass, with unique bonuses or wonders.
- **Wildlife and independent peoples:** animals to hunt or tame, and small
  groups that can be traded with or persuaded to join.

### How settlements grow

Settlement growth combines three ideas: **tiers** set a settlement's size and
what it can do, **steady growth** inside each tier keeps the map changing, and
**specialised roles** give each settlement a character.

#### Tiers

| Tier | Roughly | Unlocks | Looks like |
| --- | --- | --- | --- |
| Camp | Just founded, 1 region | Gathering, huts, a fire pit | A few huts around a fire |
| Village | ~50 people, 1–2 regions | Farms, storehouse, settlers, a first role | Houses, fields, a well |
| Town | ~150 people, 2–4 regions | Market, workshops, trade routes, a second role | A market square, workshops, edge of a wall |
| City | ~400 people, 4–7 regions | Landmarks and wonders, strong influence | A dense centre spreading into neighbouring regions |

Moving up a tier needs more than people. This ties settlement growth to the
economy and the technology eras. Each settlement shows what it still needs
("Town: 30 more people and a market").

**Default values** (a starting point for balancing):

| Tier | Population | Also needs | Claim reach | Can send settlers |
| --- | --- | --- | --- | --- |
| Camp | Starts with 10 | Founded by settlers | Its own region. Its people gather up to 2 regions away | No |
| Village | 50 | A storehouse; food stores for one season | Neighbouring regions (1 ring) | Yes, 10 people each |
| Town | 150 | A market; one claimed neighbouring region; a technology from the second era | 2 rings | Yes |
| City | 400 | A landmark; buildings for two roles; a technology from the fourth era | 2 rings | Yes |

Default rules:

- **Same thresholds for every game length.** Short games are faster through
  game speed and growth rates, not lower thresholds.
- **Fewer eras:** in a game with fewer eras than a tier needs, that tier uses
  the latest era available.
- **No demotion:** a settlement never drops a tier. If its population falls,
  its buildings stand partly unused and it stops growing until it recovers.

#### Spreading over regions

One region has room for 100 people. A place with more spreads to the best free region beside it, up
to the most its tier allows. Full with nowhere to go, it is crowded and grows half as fast. After a
famine it keeps its land and the edges stand empty. Fields and forest it builds over give half as
much. Claims are measured from every region it covers. All the rules are in
[SETTLEMENT_DESIGN.md](SETTLEMENT_DESIGN.md).

#### The stages of a people

Beside the tiers of its places, the people as a whole grows from band to tribe, chiefdom, kingdom and
empire. When it has enough people and places, a decision card asks whether to take the step. Each stage
holds more places well and opens something new, and from chiefdom on the player picks one of two ways to
rule. A people far too small for its stage for a whole year falls back one stage. Stages never ask for an
era. All the rules are in [STAGES_DESIGN.md](STAGES_DESIGN.md).

#### Steady growth inside a tier

Between tiers, buildings and houses keep appearing as population and stores
grow, so something is always changing on the map. A progress bar shows how
close the settlement is to its next tier.

#### Specialised roles

From the village tier on, a settlement takes a role; towns and cities can take
a second. Its civilisation's AI picks the role from the player's focus
priorities and the land around it. The player can steer it with an order
("make this a mining town").

| Role | Strength | Prefers |
| --- | --- | --- |
| Farming | Food, faster population growth | Plains, rivers |
| Timber | Wood, building speed | Forest |
| Mining | Stone and ores | Hills, mountains |
| Trade port | Trade routes, wealth | Coasts, rivers, crossroads |
| Learning | Research and teaching | Settled, well-fed towns |
| Culture | Influence | Special sites such as a sacred grove |

Roles show on the map (fields, quarries, docks, schools) and change slowly:
switching role takes a year, so it is a commitment, not a toggle. Until then the
old role counts. A village turns to Learning where Technology is High, and
otherwise to what the land around it suits best. Trade port and Culture wait
for trade and influence. The numbers are in [TECH_TREE.md](TECH_TREE.md#tiers-and-roles).

### How territory spreads

Territory combines two ideas: **claiming and founding** for growth, and
**influence** for settling disputes. Every region goes through the same
stages:

1. **Hidden:** under fog of war.
2. **Known:** scouted, seen from a border, or shared by a trade partner.
3. **Worked:** villagers gather or farm there. Working a region builds a claim
   over time.
4. **Claimed:** inside the border. Its resources count fully for its owner.
5. **Contested:** two civilisations' claims overlap.

#### Claiming

A band claims only the regions it stands on. From the tribe on, a settlement's
reach grows with its tier: a camp claims only its own region, a village
reaches neighbouring regions, a town and a city reach further. People also gather
on land up to two regions away that nobody else holds, without claiming it.

Land in reach where its people gather or farm becomes a tribe's own after 15 days, and other land after 30.
Water, land it does not see and land that somebody holds are never claimed. Land that two peoples claim is
nobody's until that is settled. Claims grow twice as fast toward wherever the player's orders point ("expand toward this valley").

#### Founding

Villages and larger settlements can send settlers to found a camp in a known,
unclaimed region beyond the border. The player chooses the direction; the AI
picks the exact spot. Founding is how a civilisation jumps forward, and each
new settlement starts its own growth. Settlers also leave by themselves when
Expansion is High or their village is full, and people lay a road to the new
camp once it can feed itself (report 069).

#### Contested regions and influence

Where claims overlap, both sides can use the region but at reduced yield,
sharing its deposits the way today's sandbox splits shared deposits.
Each side's influence over the region builds from:

- Its nearest settlement's distance and tier.
- How much it works the region.
- Culture: culture-role settlements, landmarks, special sites.
- Trade: routes through the region and deals with its neighbours.

The region slowly tips to whoever has more influence, shown as a meter on the
map. Non-violent pressure acts here: trade deals, cultural projects, border
claims and embargoes all push the meter. Two civilisations can also settle a
border by treaty at any time.

The player can select a contested region for an order. The order card then offers the ways to win it
that are open, and the place spreads there once the land is theirs alone.

**Protected core:** by default, a region covered by a settlement never
changes hands this way, so players cannot lose their towns. Only the land
between settlements moves.

**Optional setting: settlements can change sides.** A game setup option,
off by default, lets a town vote to join a more influential neighbour. Its
details are still to be designed.

### Map types

- One continent: shared land, so border pressure and overland trade dominate.
  A small empty land lies across the ocean (see [ERAS_DESIGN.md](ERAS_DESIGN.md)).
- Several continents: separated by sea, so sea travel is a technology to unlock.
- Islands: sea trade and exploration matter from the start.
- Hand-made maps: designed for the campaign and scenarios.

### Fog of war

Unexplored regions are hidden. They are revealed by your own territory, your
scouts, trade partners, allies who share their maps, and technologies such as
cartography.

Scouts leave by themselves, as the Exploration priority says: now and then on Normal, more often on High,
never on Low. A scout walks over land, sees two regions around, always turns back in time, and is missing at
home meanwhile. Nobody leaves while food or tools are in danger. The Pathfinder tells what they found. The
numbers are in [TECH_TREE.md](TECH_TREE.md#sight).

### View

Top-down 2D for now, in a clean illustrated style: flat, softly shaded shapes
like today's web interface, readable when zoomed out, working in light and
dark mode, and drawable without a dedicated artist. Drawing is kept
completely separate from the simulation so an isometric or 3D view can
replace it later if time allows.

## How you play

### You guide; your civilisation acts

You never place a building or move a worker. Your civilisation's own AI turns
your guidance into action: where to build, who works where, when to send
scouts, settlers or caravans. The same AI runs rival civilisations; the only
difference between you and an AI rival is who sets the direction. In
multiplayer this means players compete on strategy, not click speed.

### Four ways to give guidance

| Tool | What it does | Example |
| --- | --- | --- |
| Focus priorities | Split your civilisation's attention across areas | More expansion and trade, less technology for now |
| Orders | Pick a suggestion, type your own, or point at the map; the civilisation carries it out over time | Expand toward this valley; gather food for winter; open trade with this civilisation |
| Way of life | How your people live each day, until you change it | Save food for winter; let forests regrow; share what we know |
| Decisions at key moments | Events pause for your call | The harvest failed: ration food, or trade timber for grain? |

### Following what happens

- **Advisors** for areas such as the economy, diplomacy and science report what
  they are doing and why, in plain language.
- **The living map** shows the result: scouts heading out, fields being dug,
  caravans on the road, borders growing.

### Making indirect control feel like playing

Indirect-control games succeed or fail on three things, so they are design
requirements:

1. **Fast, visible response.** A change of guidance is acted on within seconds
   and can be seen on the map.
2. **Meaningful decisions.** Regular moments where the player's call clearly
   changes the outcome.
3. **Clear cause and effect.** Advisors explain what they did because of the
   player's guidance.

### Guidance limits (defaults)

| Tool | Default limit |
| --- | --- |
| Focus priorities | Six areas: expansion, exploration, trade, diplomacy, technology, culture. Each is Low, Normal or High; at most two can be High |
| Orders | Up to 3 active at once, 4 under a strong crown; each lasts until done or cancelled. An order sets a goal and never moves individual workers |
| Way of life | Six areas (daily work, food, land, learning, newcomers, neighbours) with three choices each, all from the start; later eras add choices. A change takes one season (15 days) to settle in |
| Decisions at key moments | See [Decisions](#decisions) |

A change of guidance shows on the map within 5 game days (10 seconds at
normal speed), and the relevant advisor says what changed.

### Advisors

Four advisors cover the six focus areas:

| Advisor | Covers | Reports on |
| --- | --- | --- |
| Steward | Economy | Food and diet, stores, tools, buildings, shortages |
| Pathfinder | Expansion and exploration | Claims, settlers, scouts, new regions and resources |
| Scholar | Technology | Research, knowledge goods, teaching |
| Envoy | Trade, diplomacy and culture | Trust, deals, influence, contested regions |

- Each advisor shows a one-line status ("Food is steady; tools run out in 12
  days").
- Advisors explain actions as consequences of the player's guidance
  ("Because trade is High, I sent a caravan to the Reed People").
- Warnings have three levels (note, warning, urgent). Urgent ones appear at
  once; others are limited to one message per advisor per minute so the feed
  stays readable.
- Advisors suggest; they never act beyond the player's guidance.

### Decisions

- **How often:** about one every 3–5 minutes, more often around era changes
  and disasters.
- **What they look like:** two or three options, each with its consequence
  stated plainly, and the relevant advisor's recommendation marked.
- **Pausing:** in single player the game pauses for a decision (this can be
  turned off). In multiplayer it does not pause; a 30-second timer runs, and
  if no choice is made the advisor's recommendation is taken.
- **What triggers them:**

| Trigger | Example |
| --- | --- |
| Hardship | The harvest failed: ration food, or trade timber for grain? |
| Discovery | Scouts found tin in the hills: claim it now, or open trade with its neighbours? |
| Offer | The river people offer 10 tin a season for 20 grain: accept, counter, or decline? |
| Newcomers | An independent group wants to join: welcome them, or ask them to settle nearby as partners? |
| Depletion | The quarry is nearly empty: open a new one further out, or switch to bricks? |
| New era | The Bronze era begins: favour metalwork or writing first? |

## Core systems

| System | What it includes |
| --- | --- |
| World | Generated maps with terrain and climate, exploration, founding new settlements, borders, migration |
| Economy | More resources, production chains (for example wood to planks to houses), buildings, storage, trade routes that take time to travel |
| Technology | A branching tree spread across historical eras, with real trade-offs so players take different routes |
| Diplomacy | Trade deals, alliances, knowledge agreements, trust and reputation |
| Non-violent pressure | Embargoes, border claims, competing for shared resources, cultural and economic influence, disrupting rivals' trade |

## Diplomacy and pressure

### Trust between civilisations

Each pair of civilisations has a trust score from −100 to +100, starting at
0 when they first meet. Trust sets what they can agree:

| Level | Trust | Deals available |
| --- | --- | --- |
| Rivals | Below −30 | None; embargoes likely |
| Strangers | −30 to 9 | One-off trades |
| Contacts | 10 to 39 | Trade agreements, knowledge agreements |
| Partners | 40 to 69 | Border treaties, open borders, shared maps |
| Allies | 70 and above | Alliances: joint embargoes, shared fog of war, council votes |

**What changes trust (defaults):**

| Event | Trust |
| --- | --- |
| Each season a trade agreement runs | +1 |
| Teaching a technology | +5 |
| A gift (per 20 units of goods) | +1 |
| Each year a treaty is kept | +3 |
| Joining their embargo of a third civilisation | +5 |
| Taking a contested region from them by influence | −3 |
| Claiming a region they also claim | −5 |
| Embargoing them | −15 |
| Breaking a deal | −25 |

Trust drifts 1 point per year toward each AI's personality baseline (a trader
starts warmer than an expansionist).

### Deals

| Deal | What it does | Needs |
| --- | --- | --- |
| Trade agreement | A one-off exchange, or a standing route such as 10 tin a season for 20 grain. Goods travel by road or sea and take time to arrive | Strangers (one-off) or Contacts (standing) |
| Knowledge agreement | Each side teaches technologies the other lacks, at half the research cost | Contacts |
| Border treaty | Settles who owns contested regions; the influence contest there stops | Partners |
| Alliance | Shared maps and fog of war, joint embargoes, and support in council votes | Allies |

AI civilisations judge a deal by its value to them, their trust in you and
their personality: a trader values goods, a scholar values knowledge, an
expansionist values land.

### War

The player can declare war at any time, and never moves a unit. They choose one of five goals (raid, land,
a place, loyalty, everything) and how hard to push, after a forecast. Without a good reason it costs much
more trust. Fighters gather for 15 days, and then the simulation settles one region at a time from people,
tools, morale, supplies, ground and walls, with small luck. Cards ask what to do at sieges and other turning
points. Winning earns points, and peace terms can never cost more than those. A people that loses its last
home is gone, but it can always swear loyalty first and play on. Rivals can attack too, with warnings, and a
calm setting turns that off. All the rules are in [WAR_DESIGN.md](WAR_DESIGN.md).

### Non-violent pressure

| Tool | Effect | Trust cost |
| --- | --- | --- |
| Embargo | Their trade routes cannot cross your land or reach your partners | −15 |
| Border claim | Your influence grows twice as fast in one contested region for a season | −5 |
| Cultural projects | Landmarks, art and Culture-role settlements raise your influence in nearby regions | None |
| Outbidding | Offer their trade partner a better deal and win the route | −3 if they lose a route |
| Withholding knowledge | Refuse to teach, slowing a rival's research | None |

## Eras, economy and technology

This is the heart of the game. Resources are combined into better goods,
better goods unlock technology, and technology makes gathering and making
better, which opens the next resources. Each turn of that loop pushes a
civilisation forward.

### Design rules

1. **Combination drives progress.** Better goods are made by combining
   simpler ones (copper and tin make bronze; bronze and wood make bronze
   tools).
2. **Technology needs goods, not only research.** A technology costs research
   and needs certain goods in your stores to experiment with. You cannot
   discover bronze working without copper and tin. Where your land lacks
   something, you must find it, trade for it or expand toward it.
3. **Every technology is felt.** Each one changes something you can see on the
   map or in a number that matters: a bigger yield, a new recipe, new land, a
   new building. No technology is a small hidden percentage.
4. **Choices diverge.** Research cannot cover everything quickly, so focus
   priorities and the land a civilisation has make each one take its own route.
5. **Some technologies have costs.** A few bring a downside alongside their
   benefit, such as faster farmland that clears forest.

### Eras

All seven eras are designed now, and they are built in order. The complete
game has all seven (decided 2026-12-21, see [ERAS_DESIGN.md](ERAS_DESIGN.md)). Each era after Stone opens with a
signature technology, which becomes available once six technologies of the
previous era are known.

| Era | Theme | Settlements reach | Opened by |
| --- | --- | --- | --- |
| Stone | Gathering, hunting, first farming | Camp, village | The start |
| Bronze | Metal, pottery, writing | Village, town | Bronze working |
| Iron | Iron tools, crafts, coinage | Town | Iron working |
| Medieval | Mills, guilds, steel, learning | City | Steelmaking |
| Renaissance | Printing, banking, ocean trade | City | Printing |
| Industrial | Coal, steam, factories, railways | City | Steam power |
| Modern | Electricity, oil, electronics, data | City | Electricity |

Each era has 9–12 technologies in three branches:

- **Land:** food, gathering and the environment.
- **Craft:** materials, tools and buildings.
- **Society:** knowledge, trade, culture and travel.

### Resources

**Several foods.** Foods come in three groups. A settlement eating from more
groups grows faster and is happier, which rewards farming different land and
trading for what you lack.

| Food group | Foods (first four eras) |
| --- | --- |
| Staples | Grain, flour, bread |
| Protein | Game, fish, livestock, cheese, salted meat and fish |
| Extras | Fruit and berries, olive oil, wine, beer |

**Raw resources:** 34 across all eras, from wood, stone and clay at the start
to coal and oil later. Some only appear on the map once a technology such as
prospecting or geology reveals them. The full list is in
[TECH_TREE.md](TECH_TREE.md#raw-resources).

**Stores shared by roads.** Settlements joined by roads share one store; a
settlement with no road connection keeps its own until it is connected. The
civilisation's AI builds roads as part of carrying out guidance, and carts on
them show goods moving.

### Goods and recipes

56 goods across all seven eras, 35 of them in the first four. Each is
made from simpler goods in a building, for example bronze from copper ore, tin
ore and charcoal in a smelter. The full list, with buildings and what unlocks
each good, is in [TECH_TREE.md](TECH_TREE.md#goods-by-era).

Charcoal is a deliberate pressure: metal needs fuel, fuel needs forest, and
forest regrows slowly, until coking spares the forests in the Renaissance.

### Tools: one good that multiplies every job

Tools are the clearest way technology improves gathering. Workers with tools
gather and make more; tools wear out, so a civilisation keeps making them.

| Tool tier | Unlocked by | Work rate (default) |
| --- | --- | --- |
| No tools | Start | ×1.0 |
| Flint | Flint knapping | ×1.25 |
| Bronze | Bronze working | ×1.5 |
| Iron | Iron working | ×1.8 |
| Steel | Steelmaking | ×2.1 |
| Precision | Precision tools (Renaissance) | ×2.4 |
| Machines | Factories (Industrial) | Recipes run without workers |
| Electronics | Electronics (Modern) | ×3 |

Running out of tools is visible and serious: work slows across the whole
settlement, and the economy advisor says why.

### Building materials tie tiers to goods

Settlement tiers need buildings, and buildings need goods, so growth depends
on the economy:

- Village storehouse: wood.
- Town market: bricks or planks.
- City landmark: cut stone and glass.

### What technology can do

Every technology uses one or two of these effects. Keeping the list short
makes technologies easy to define as data and easy to explain.

| Effect | Example |
| --- | --- |
| Raise a yield | Fishing nets: more fish from coasts and rivers |
| Unlock a recipe | Bronze working: bronze and bronze tools |
| Unlock a building | Milling: the mill |
| Use fewer inputs | Better kilns: less charcoal per brick |
| Store more, waste less | Pottery: larger food stores, slower spoilage |
| Move faster | The wheel: carts; stores shared over longer roads |
| Reveal resources | Prospecting: hidden ores appear on the map |
| Open new land | Hide working: tundra; sailing: coasts and islands |
| Grow faster | Irrigation: farms on dry land |
| Learn faster | Writing: more research and faster teaching |
| Spread influence | Coinage: trade adds influence in contested regions |
| Change the environment | Crop rotation: farmland recovers; slash-and-burn: quick fields, lost forest |

### The technology tree

76 technologies across seven eras, each with its prerequisites, the goods it
needs and its effect, are in [TECH_TREE.md](TECH_TREE.md). That file is
generated from `docs/design/tech_tree.py`, which also checks that every
technology can actually be reached with the goods available at that point.

### Built as data

Goods, recipes, buildings, technologies and their effects are defined in data
files, not code. The engine only needs to understand the dozen effect types
above. Adding a later era then means adding data and art, not rewriting the
engine, which is what makes eras past the Medieval era realistic.

## Ways to win

There is no time limit. There are four ways to win, any mix of them can be on, and the first people to reach one
wins. All the rules are in [WINNING_DESIGN.md](WINNING_DESIGN.md). Scenarios set their own goals.

| Way | What it needs (defaults) | Short | Medium | Long |
| --- | --- | --- | --- | --- |
| Prosperity | This many people, with every settlement eating from all three food groups, held for one year | 600 | 1,500 | 4,000 |
| Knowledge | Finish the great project of this era; it costs 3x that era's base research and takes at least a year | Iron | Medieval | Modern |
| Influence | Win this share of the votes in the council, which meets every 5 years from the Iron era | 50% | 60% | 66% |
| Conquest | Every rival is gone or loyal to you | Same | Same | Same |

Each number can be changed when the game is set up. Every win is known a year before it happens. Rivals race for the
same goals, unless that is switched off. After a win the player can keep playing, with nothing left to win.

## Modes

- **Campaign:** progresses era by era. Each chapter teaches one system and
  unlocks the next, so the campaign is also the tutorial.
- **Scenarios and challenges:** standalone scored missions with set goals and
  conditions, for example "survive a ten-year drought" or "become the region's
  trading capital".
- **Multiplayer:** several players, each guiding their own people, alongside
  AI settlements on one shared world, testing strategies against each other.

## Flexible game length

One game, configured at setup (like Civilization's game settings). The length only sets how large the goals
are. The world's size and the speed are chosen apart from it, and there is no time limit (changed 2026-12-21).
How long each length takes is not known until playtesting.

## The AI's role

One AI system does two jobs:

- **It carries out the player's guidance** for the player's own civilisation.
- **It runs rival civilisations,** each with a distinct personality (for
  example a trader, a scholar, an expansionist) that sets its direction the
  way a player would.

Building it once serves both. Its job is to make the world feel alive and to
be interesting to play with and against.

Scripted, personality-driven decision-making comes first because it is
predictable and tunable. Reinforcement learning is used where it helps, as an
experiment for one role, not as the main point.

## What carries over from today's ALIVE

- Settlements with their own people, resources and knowledge.
- Knowledge spreading between settlements through teaching.
- AI-run settlements, now acting on guidance instead of fixed scripts.
- Today's work plans (balanced, food, wood, stone), which become focus priorities.
- The browser interface and its visual style.
- The game design data (technology tree, recipes, default numbers) in
  `docs/design/tech_tree.py`, which the new engine loads.
- Recorded runs and replays, useful for sharing and debugging.
- The reinforcement-learning work, kept in Python as an offline experiment
  that can drive the new engine from outside.

## What changed from the original vision

| Topic | Original ([PROJECT_VISION.md](PROJECT_VISION.md)) | Now |
| --- | --- | --- |
| Purpose | Research sandbox; claims about AI behaviour must be validated | Game first; fun, clarity and pacing come before research claims |
| Player | Observer who can take over any settlement and give it orders | Guides one civilisation through priorities, orders, way of life and decisions; never micromanages |
| Map | Fixed points on a plain grid | Hex regions with a living, continuous landscape inside |
| Time | Discrete turns | Real time with pause |
| Conflict | No combat | War decided by the player and settled by the simulation, with no units to move (changed 2026-12-20, see the decision log) |
| Scale | Three fixed settlements, three resources, four technologies | Generated world, expansion, production chains, multi-era technology |
| Players | Single user | Single player and multiplayer |
| AI | Reinforcement learning is a core outcome | Personality-driven AI first; reinforcement learning is optional |

## Technical direction

| Part | Choice | Why |
| --- | --- | --- |
| Language | TypeScript, client and server | One simulation runs on the multiplayer server and in the browser, so single player needs no install and there is one set of rules |
| Simulation | One deterministic simulation, shared by client and server | The server is the authority in multiplayer; browsers run ahead to feel instant |
| Networking | WebSockets | The server sends changes about 10 times a second; guidance is sent instantly |
| Drawing | Fast 2D rendering in the browser, separate from the simulation | Smooth on integrated graphics; the view can be replaced later |
| Art | Clean illustrated | Readable, theme-aware and producible without a dedicated artist |
| Platform | Browser only for the first release | A desktop app can wrap it later |
| Design data | Generated from `docs/design/tech_tree.py` | Eras, goods and technologies are data, not code |

Today's Python engine is replaced rather than ported line by line; its ideas
(settlements, teaching, shared deposits, replays) carry over. How the engine
is built is in [ENGINE_DESIGN.md](ENGINE_DESIGN.md).
The step-by-step plan, built by one person and tested by the team, is in
[BUILD_PLAN.md](BUILD_PLAN.md), and the target look is the
[concept mockup](mockups/ALIVE-mockup-0.1.html).

## Scope of the first release

Everything above is several years of work for a commercial studio, so the
first release is a focused, polished core built to grow. It has no fixed date
(changed 2026-12-21): the aim is to finish as early as quality allows.
Everything needed is listed in [CHECKLIST.md](CHECKLIST.md).

- **Eras:** all seven eras are designed, then built in order. The game goes
  past the Medieval era: Stone, Bronze, Iron and Medieval, then later eras.
  All seven are in, up to the Modern era.
- **Multiplayer:** designed in from the start, because it decides how the
  engine is built (one shared simulation on a server that players connect to),
  but shipped as a small version for 2–4 players late in the schedule.
- **AI:** scripted personalities first; reinforcement learning stays an
  experiment. Training a learner to play a game this large well is unlikely
  in this project, and today's learner does not yet beat the simple rules.
- **Content:** a campaign of seven chapters, one for each era, and about 6 scenarios.
- **Living map:** building layouts inside regions are generated automatically
  from the simulation, so there is no placement interface to build. Villagers
  are illustrated, not simulated individually.

### Not in the first release

- Large multiplayer games or matchmaking.
- Playing as an individual villager.
- Battles with units the player moves.

## Roadmap

There are no target dates (changed 2026-12-21). The order of work is the
[build order](BUILD_PLAN.md#build-order), and what is done, being done now and
left to do is in [CHECKLIST.md](CHECKLIST.md). The month-by-month roadmap of
2026-11-16 is no longer used.

## Open questions

To settle in the design document:

- **Beyond top-down 2D:** whether to move to an isometric or 3D view after
  the first release.
- **Guidance and diplomacy balance:** tuning the default limits, trust
  values and decision frequency through playtesting.
- **Region size:** confirm about 15 km for one region in the first playable map.
- **Tier balance:** tuning the default tier values through playtesting.
- **Settlements changing sides:** the details of the optional setting below
  (what makes a town vote to join, and how it links to the Influence victory).
- **Economy numbers:** tuning the default numbers in
  [TECH_TREE.md](TECH_TREE.md#default-numbers) through playtesting.
- **Victory balance:** tuning the default thresholds so each victory is
  fair across short, medium and long games.

## Decision log

| Date | Decision | Notes |
| --- | --- | --- |
| 2026-11-16 | ALIVE becomes a game first | Research claims become secondary |
| 2026-11-16 | Player guides one civilisation | Other settlements are AI-run or other players |
| 2026-11-16 | Add world and expansion, economy and buildings, deep technology, diplomacy | All four systems in scope |
| 2026-11-16 | Conflict through non-violent pressure only | No combat |
| 2026-11-16 | Setting spans the eras of history | April release covers the first 3–4 eras |
| 2026-11-16 | Scenarios and challenges plus a campaign | Campaign doubles as the tutorial |
| 2026-11-16 | Multiplayer on a shared world | Small version shipped late; engine designed for it from the start |
| 2026-11-16 | Flexible game length: short, medium or long | Chosen at setup |
| 2026-11-16 | Target the end of April 2027 | |
| 2026-11-16 | One living map: hex regions with a continuous landscape inside | Civilization structure, Age of Empires feel; zoom changes detail |
| 2026-11-16 | Top-down 2D view for now | Revisit isometric or 3D if time allows; drawing kept separate from simulation |
| 2026-11-16 | Fog of war | Lifted by territory, scouts, trade, allies and technology |
| 2026-11-16 | Map types: one continent, several continents, islands, hand-made | |
| 2026-11-16 | Pure management: player guides, civilisation's AI acts | No building placement or unit control |
| 2026-11-16 | Guidance through focus priorities, map directives, standing policies and decisions | |
| 2026-11-16 | Feedback through advisors and the living map | |
| 2026-11-16 | Large settlements can span two or three regions | |
| 2026-11-16 | Regions hold a terrain mix, resource deposits, special sites, wildlife and independent peoples | |
| 2026-11-16 | Settlement growth: tiers, steady growth within a tier, and specialised roles | Camp, village, town, city; roles from focus priorities and terrain |
| 2026-11-16 | Territory: claim worked land and found settlements; influence settles contested regions | Regions with a settlement are protected; treaties can settle borders |
| 2026-11-16 | Default tier values set (10 / 50 / 150 / 400 people plus requirements) | To be tuned in playtesting; no demotion; same thresholds for every game length |
| 2026-11-16 | Six settlement roles: Farming, Timber, Mining, Trade port, Learning, Culture | |
| 2026-11-16 | Settlements changing sides is an optional setup setting, off by default | Details later |
| 2026-11-16 | Several foods, with a varied-diet bonus | |
| 2026-11-16 | Settlements joined by roads share one store | Unconnected settlements keep their own |
| 2026-11-16 | Seven eras planned, Stone to Modern; built in order, aiming for four by April | More if time permits |
| 2026-11-16 | Better goods come from combining resources; technologies need goods as well as research | Missing resources must be found, traded for or reached |
| 2026-11-16 | Every technology has a visible effect, drawn from a short list of effect types | Tools as a multiplier good with four tiers |
| 2026-11-16 | Economy and technology defined as data | Later eras added as data and art |
| 2026-11-16 | Full tree for all seven eras: 76 technologies, 56 goods, 28 raw resources | In TECH_TREE.md, generated and checked by docs/design/tech_tree.py |
| 2026-11-16 | Each era opens with a signature technology after six technologies of the previous era | |
| 2026-11-16 | Default numbers set for time, people, gathering, deposits, buildings, spoilage, tools and research | In TECH_TREE.md; 1 game day = 2 seconds at normal speed |
| 2026-11-16 | Trust between each pair of civilisations, with levels Rivals, Strangers, Contacts, Partners, Allies | Levels unlock deals; default trust values set |
| 2026-11-16 | Deals: trade agreements, knowledge agreements, border treaties, alliances | |
| 2026-11-16 | Four advisors: Steward, Pathfinder, Scholar, Envoy | Explain actions as results of guidance |
| 2026-11-16 | A decision about every 3–5 minutes | Pauses in single player; 30-second timer in multiplayer |
| 2026-11-16 | The host chooses which victory counts at setup | Default thresholds per game length |
| 2026-11-16 | Default guidance limits: six focus areas (two High at most), 3 directives, policy slots by era | |
| 2026-11-16 | Browsers connect to the shared game over WebSockets | The server sends changes about 10 times a second; guidance is sent instantly |
| 2026-11-16 | Browser only for April | A desktop app can wrap it later |
| 2026-11-16 | The new engine is written in TypeScript for client and server | Today's Python engine is replaced; reinforcement learning stays a Python experiment |
| 2026-11-16 | Clean illustrated art style | Flat, softly shaded, theme-aware |
| 2026-12-19 | The release stays a complete version: nothing is cut | Four eras, multiplayer, sea travel, map editor, scenarios and campaign all stay. Built in versions, so each one is playable |
| 2026-12-19 | One person builds the game; teammates playtest each version and give feedback | Replaces three people building in parallel. See the build order in BUILD_PLAN.md |
| 2026-12-19 | Food numbers are chosen by playtesting | The first default starves a new camp: 10 people eat 10 a day and 6 workers gather 7.2. Compare three settings: each person eats 0.4, each eats 0.5, or all food work brings in 2.5 times as much. Start with 0.4 |
| 2026-12-19 | Orders replace map directives: up to three at once | Picked from suggestions, typed, or started by pointing at the map. Details are worked out as we build |
| 2026-12-19 | Pointing at the map is a shortcut to start an order | Opens the same order card |
| 2026-12-19 | Orders do not move individual workers, for now | A request such as “move 3 workers to farming” is answered with a goal, “Grow more food”. May change after playtesting |
| 2026-12-20 | Large worlds, with settlements that spread over several regions as they grow | Proposed: camp 1 region, village 1–2, town 2–4, city 4–7. Map sizes to be set after a speed test. Replaces "cities span 2–3 regions" and the 450-region large map. Details in BRAINSTORM.md |
| 2026-12-20 | Civilisations grow like real ones: band, tribe, chiefdom, kingdom, empire | A layer beside settlement tiers, each stage with its own way of ruling, shown on the map. To be designed in detail, stage by stage |
| 2026-12-20 | Conflict is decided, not fought | Replaces "non-violent pressure only". The player declares war and sets its goal as an order; the simulation settles it from strength, supplies, terrain and morale. Raids, sieges, moving borders, peace terms, tribute, vassals. No units to move. Details and April scope to be designed |
| 2026-12-20 | No time limit: a game ends when a win condition is met | The player customises the win conditions. Replaces the timed Score victory and the timed short game. Conditions to be designed |
| 2026-12-20 | Art and feel come first | Every new look is approved as a mockup before it is built. See WORKFLOW.md |
| 2026-12-19 | Way of life replaces policy slots | Six areas, three choices each, all from the start; later eras add choices. A change takes one season to settle in. Open borders and embargoes become part of diplomacy |
| 2026-12-19 | Typed orders will be read by an open-source model on our server | After the base game works. Until then, suggestions and key words. The game must always work without the model |
| 2026-12-19 | Multiplayer comes after the base game | The same-start, same-result rule applies from the first task, so it can be added |
| 2026-12-21 | The game goes past the Medieval era | Which later eras was decided the same day, see below. Replaces "aiming for four eras by April" |
| 2026-12-21 | No fixed release date: finish as early as quality allows | Replaces "Target the end of April 2027" and the target dates in BUILD_PLAN |
| 2026-12-21 | A completion checklist tracks the work: Done, Now, Left to do | In CHECKLIST.md. Every breakdown and approval report says where its step sits on it, and the list is updated whenever a step is approved, started or added. See WORKFLOW.md |
| 2026-12-21 | Bricks, planks, cut stone and iron can be made by hand once their technology is known, four times slower | Lets a people pay for the first buildings of an era, which cost what only they make. How the Industrial and Modern eras do this is open |
| 2026-12-21 | Survival first, then the player's wishes | Hunger, missing homes and worn-out tools come before priorities and orders. An order in the way waits and goes on by itself. This and the next four rows: details in [AI_DESIGN.md](AI_DESIGN.md); may change after playtesting |
| 2026-12-21 | A High priority counts double, a Low one half | |
| 2026-12-21 | Big steps start without an order only where that area is High | Such as a new settlement or a lasting trade agreement. Otherwise advisors suggest them. Daily work always runs itself |
| 2026-12-21 | Rivals play by the same rules, with no secret help | They see only what they have discovered. Harder rivals plan better |
| 2026-12-21 | Rivals are true to character, with small surprises | Only close choices can go either way |
| 2026-12-21 | A trained rival is an optional experiment after version 0.6 | Reinforcement learning sets a rival's guidance; the rule-based AI carries it out. Checklist item 106 |
| 2026-12-21 | Four world sizes: small 800 land regions with 2 rivals, medium 1,800 with 4, large 3,250 with 6, and an optional huge 8,000 with 15 | Replaces 80, 200 and 450. The huge world is a choice for players with fast computers. Report 016. Can be adjusted once the real rules run |
| 2026-12-21 | A place spreads to one more region for every 100 people | Camp 1 region, village 1–2, town 2–4, city 4–7. This and the next four rows: details in [SETTLEMENT_DESIGN.md](SETTLEMENT_DESIGN.md), report 017. Replaces "Large settlements can span two or three regions". May change after playtesting |
| 2026-12-21 | After a famine a place keeps its land, and its edges stand empty | They fill again first |
| 2026-12-21 | A full place with nowhere to spread is crowded and grows half as fast | |
| 2026-12-21 | Fields and forest that a place builds over give half as much | Mines and quarries keep working |
| 2026-12-21 | The player can order growth onto contested land | The order card offers the ways to win it, and the place spreads there once it is theirs. Nothing that costs trust starts unless the player picks it. Checklist item 110 |
| 2026-12-21 | A people moves up a stage when it is large enough and the player decides to | A decision card asks, and "Not yet" is always there. This and the next four rows: details and starting numbers in [STAGES_DESIGN.md](STAGES_DESIGN.md), report 018. May change after playtesting |
| 2026-12-21 | A higher stage holds more places well and opens something new | A border, tribute, royal roads, provinces. Places past the limit grow half as fast |
| 2026-12-21 | From chiefdom on, the player picks one of two ways to rule at each stage | Each has a strength and a price |
| 2026-12-21 | A people can fall back a stage, slowly and with warnings | One stage, after a whole year far too small. Places keep their tier |
| 2026-12-21 | Stages and eras are separate | Stages come from people and places, eras from technology. A Bronze era kingdom is possible and needs its own look, checklist item 111 |
| 2026-12-21 | A people can lose everything in war | When its last home falls it is gone. A warning comes first, and swearing loyalty is always a way out. This and the next five rows: details and starting numbers in [WAR_DESIGN.md](WAR_DESIGN.md), report 019. May change after playtesting |
| 2026-12-21 | War can be declared at any time, but a good reason costs less | Trust with that people falls by 40 with a reason. Without one it falls by 60, and by 20 with everyone else |
| 2026-12-21 | In a war the player sets the push and answers turning points | Careful, steady or all-out. Nobody moves units |
| 2026-12-21 | Strength decides a war, with small luck | A forecast is shown before the war and during it |
| 2026-12-21 | Peace terms are limited by what was won | Keep what you hold, tribute, goods or loyalty, paid with points. Then a truce of two years |
| 2026-12-21 | Rivals can start wars against the player | Always with 15 days of warning. A calm setting turns it off |
| 2026-12-21 | The look of war on the map | Fighters, banners, stakes, sieges and the peace fire of report 019, now [mockup 0.3](mockups/ALIVE-mockup-0.3.html). The war cards still need a mockup, checklist item 112 |
| 2026-12-21 | Four ways to win: Prosperity, Knowledge, Influence and Conquest | Replaces the Score victory. This and the next five rows: details and starting numbers in [WINNING_DESIGN.md](WINNING_DESIGN.md), report 020. May change after playtesting |
| 2026-12-21 | Conquest means every rival is gone or loyal to you | Allies count as rivals |
| 2026-12-21 | Any mix of ways can be on, and the first one reached wins | Replaces "The host chooses which victory counts". At least one stays on. Every win is known a year before |
| 2026-12-21 | Short, medium or long sets the goals, and each number can be changed | Never a time limit |
| 2026-12-21 | A switch at setup decides if rivals can win | On at first |
| 2026-12-21 | After a win the player can keep playing | With nothing left to win |
| 2026-12-21 | The look of setting up a game | Two screens before the opening story, first [mockup 0.4](archive/mockups/ALIVE-mockup-0.4.html). The look of progress and the victory screen needs a mockup, checklist item 113 |
| 2026-12-21 | The complete game has all seven eras, Stone to Modern | This and the next two rows: details in [ERAS_DESIGN.md](ERAS_DESIGN.md), report 021 |
| 2026-12-21 | The first Industrial and Modern buildings cost what the era before paid | As long as a people cannot make all of that era's building materials. Goes into the data with checklist item 105 |
| 2026-12-21 | Every world has a small land across the ocean | So overseas crops can be learned on a world with one continent too |
| 2026-12-21 | Nations take different paths: a crossroads in each era from Bronze on | The player follows one of two ways and the other closes. It can be changed after ten years for three times the price. This and the next two rows: details and starting numbers in [PATHS_DESIGN.md](PATHS_DESIGN.md), report 022. May change after playtesting |
| 2026-12-21 | The land makes a way stronger, and is never needed | Each way has one resource. New: horses, amber, marble, herbs, spices, silk |
| 2026-12-21 | Ways come in three kinds: Reach, Roots and Mind | Staying with a kind makes the next way cheaper. No technology or win needs a way. The list is built to grow |
| 2026-12-21 | Every era from Bronze on has a great project, and any of the six can be the Knowledge goal | House of Tablets, Great Academy, Great Library, Great Observatory, Great Exhibition, World knowledge project. This and the next four rows: details and starting numbers in [PROJECTS_DESIGN.md](PROJECTS_DESIGN.md), report 023. May change after playtesting |
| 2026-12-21 | A great project uses its goods a little every day of the year | If one runs out, the project waits for it. It costs three times its era's base research and goods, so the World knowledge project costs 3,600, not 1,800 |
| 2026-12-21 | Great projects that are not the goal can be built for a lasting reward | The reward goes with the place, to whoever holds it |
| 2026-12-21 | Every people can build its own | A rival's Great Library never stops yours |
| 2026-12-21 | The look of the six great projects | The drawings of report 023. The setup screens with all six eras are now [mockup 0.5](mockups/ALIVE-mockup-0.5.html) |
| 2026-12-21 | War and winning are built after the Medieval era | Version 0.7 brings the Iron and Medieval eras, 0.8 war and all four ways to win. This and the next two rows: [BUILD_PLAN.md](BUILD_PLAN.md#build-order), report 024 |
| 2026-12-21 | Online play is built after all seven eras | Replaces its place beside the Iron and Medieval eras. The same-start, same-result rule still applies from the first task |
| 2026-12-21 | The campaign has seven chapters, one for each era | Replaces "a short campaign of 3–4 chapters" |
| 2026-12-21 | The land across the ocean is about 5% of the world's land, warm, and nobody lives there | The overseas crops grow there. Details in [ERAS_DESIGN.md](ERAS_DESIGN.md), section 4 |
| 2026-12-22 | One small independent people for every 50 regions of land, as a first try | About 16, 36, 65 and 160 by size. Replaces the 25 of the build plan. One number, `LAND_PER_INDEPENDENT`, easy to change after playtesting |
| 2026-12-22 | One region holds 1,000 wood, 400 game or 400 fish | Enough for 5, 5 and 6 workers without shrinking. Starting numbers, to be tuned once the game can be played |
| 2026-12-22 | A save from an older version of the game does not load, until release | The game says plainly which version made it. The rules change with every version. Saves that last come before 1.0, checklist item 98 |
| 2026-12-24 | In single player the game pauses while another browser tab is showing | It goes on by itself, at the speed that was set. For now, in Lucas's words: "let's do the pause for now". Report 033 |
| 2026-12-24 | The panels leave out what the world does not have yet | No made-up numbers: food, workers and orders come back with the steps that build them. Report 034 |
| 2026-12-25 | Mixed ground grows over the borders of regions | Chosen by Lucas from three looks: a forest reaches a little into the plains beside it. Each patch covers its share of the region. Report 035 |
| 2026-12-25 | Trees, hills and mountains show at every zoom, with new artwork | In Lucas's words: "I like them visible but with better artwork maybe", then "Yes, at every zoom" on a card. Zoomed out, forests are groves (look 3 of three). It replaces the trees, hills, mountains and berry bushes of mockups 0.1 and 0.2. Report 036 |
| 2026-12-25 | Each people has a colour that is safe for colour-blind players, and a shape along its border | Chosen by Lucas from three looks. Green, orange and purple stay as in mockup 0.2; blue, wine, yellow and black replace the other four. A band has no shapes, as it has no border yet. Report 037 |
| 2026-12-25 | The panel about a region shows bars | Chosen by Lucas from three looks: bars for its ground, for what is left of each resource, and for each claim. Report 038 |
| 2026-12-25 | A store warns 15 days before it runs out | Chosen by Lucas: one season, the same as the advisors. Its box in the top bar turns orange. When the bar has too little room, warnings keep their place and a button opens the rest. Report 039 |
| 2026-12-25 | On the setup screens, what cannot be played yet stays in its place, in grey, with "comes later" in small words | Chosen by Lucas from three looks. Mockup 0.5 did not show this. Report 040 |
| 2026-12-27 | Winter is the last 15 days of the year. Berries, grain and fruit bring a quarter, hunting, fishing and herds half, and forests, game and fish grow back half as fast | Chosen by Lucas from three: gentle, middle and hard. Wood, stone and clay are the same all year. With the way of life, 15 days of food last the winter, 8 are a little short and 4 cost people. Report 043. May change after playtesting |
| 2026-12-27 | The tents of a new camp keep room for ten people, also once houses stand | Chosen by Lucas. The first house lets a camp grow to 15 |
| 2026-12-27 | Each person eats 0.4 food a day | Lucas's choice after report 043, from the three settings of 2026-12-19. May change after playtesting. Varied food does not pay with wild grain yet: looked at again with tools and farms |
| 2026-12-29 | Flint tools stay at ×1.25 for 30 days for now | Their real gain is 9% of all work, and bronze's 17%. Stronger flint would need stronger bronze, looked at when the numbers are tuned, checklist item 93. Report 046 |
| 2026-12-29 | Tools in the store count as spare ones | Those in people's hands are not counted, so one new flint tool keeps six workers going for five days. Report 046 |
| 2026-12-30 | A place without a storehouse keeps 50 of each good | A quarter of a storehouse. With 25, small camps go hungry even with a road, and with 100 a storehouse is hardly worth building. Report 047 |
| 2026-12-30 | When a road is cut, goods are split by how many people live on each side | What does not fit on one side goes to the other, so nothing is lost. Report 047 |
| 2026-12-30 | Roads that share a store can have any length for now | The limit before the wheel is decided before checklist item 122. Report 047 |
| 2026-12-30 | Up to five people work in one building | One full hut keeps about 155 people in flint tools, so a village needs one and a larger town a second. Report 048 |
| 2026-12-30 | One person alone in a mill works half as fast | Mills need two people for the normal speed. A small village can still mill a little. Report 048 |
| 2026-12-30 | Whether bread should feed more people than its grain is decided before farms and milling | Four grain make one bread now, so baking loses three quarters of the food. Checklist item 105. Report 048 |
| 2026-12-30 | A farm costs 20 wood and 5 days, a pasture 30 wood and 8 days, a plantation 30 planks and 12 days, a coal mine 30 planks, 30 cut stone and 12 days | Close to other buildings of the same era. Up to five people work in each, as in workshops, so a full farm feeds about 25 people without tools. Report 049 |
| 2026-12-30 | Days to build are days of one person's work, shared by up to five builders | Five people finish a storehouse in a day. Report 049 |
| 2026-12-30 | A house costs bricks once a people has reached the Bronze era and knows Brickmaking | Until then it costs wood. A brick house takes about 73 days of work against 13. The price stays for now and is looked at when the numbers are tuned, checklist item 93. Report 049 |
| 2026-12-30 | A building that waits for materials keeps what is there from those behind it on the list | So small houses never hold up a storehouse. Report 049 |
| 2026-12-30 | Until release, a recording from an older version of the game is refused with a plain message | Other rules would play it out differently. Saved games work the same way. Report 050 |
| 2026-12-30 | The save and load screen also gets a button that saves a recording of the game | So a teammate who finds a bug can send it. Checklist item 136. Report 050 |
| 2026-12-30 | From far away the map shows a mark for each place, and names only for cities from farthest away | As in mockup 0.2. Report 051 |
| 2026-12-31 | The map draws one hut for each real house. The first two of the first camp stay as large as in mockup 0.1, and houses may stand a little outside their region | So you see what your people really built. Report 052 |
| 2026-12-31 | Buildings are seen going up in steps, with two people at work. The drawing takes longer than the fastest real work: 7 seconds for a house, 10 for a workshop, 12 for a farm | Lucas: "I think it would look better rather than them popping up". The rules stay the same. Report 052 |
| 2026-12-31 | Dashes on the map mean only that a road is being laid, and paved roads have slabs of stone | Replaces the dashes of a tribe and the light middle line of an empire in mockup 0.2. The drawing takes about 9 seconds for each region, the rules stay the same. Report 053 |
| 2026-12-31 | A player sees the roads that join their own places, and others only where they can see them today | So the map does not give away what rivals build out of sight. Report 053 |
| 2026-12-31 | The map draws everybody up to 30 people, and above that one more for every five, at most 60, with the same mix of jobs. Goods go in baskets and bundles until the wheel is known, then by cart | So a village looks busy and the game stays fast. Only the picture, the rules stay the same. Report 054 |
| 2026-12-31 | The land shows the four seasons. Each comes in over its first 5 days, summer has the colours of mockup 0.1, and warm and tropical land gets no snow. More homes smoke in the cold, all of them in winter | So you feel winter coming. Only the picture, the rules stay the same. Report 054 |
| 2027-01-01 | The settlement panel shows everything in store in three groups, food, materials, and tools and goods, the largest amount first. What a place lacks is hidden | The full store in one place, without empty boxes. A good is a material when a recipe or a building uses it. Report 055 |
| 2027-01-01 | People gather food, wood and stone up to two regions away, on land that nobody else holds. Borders do not change | Chosen by Lucas from a card. Of 450 first camps, 353 have no stone and 271 lack food or wood in their own region, while all have the three within two. Replaces "a camp works only its own region". Report 056 |
| 2027-01-01 | Every people can make flint tools from the start, until research is built | Chosen by Lucas from a card. Without tools the first camps go hungry in some winters. Looked at again with research, checklist item 60. Report 056 |
| 2027-01-01 | Foragers with baskets bring a tenth more, and with fire keeping food spoils a quarter slower | Chosen by Lucas from a card, so that farming stays a step forward. Growth over ten years was nearly the same with larger numbers. Report 061 |
| 2027-01-01 | Flint tools stay known from the start, also now that research is built | Lucas's "Yes" to the breakdown. People learn the other Stone technologies. Report 061 |
| 2027-01-01 | Learning: elders learn a quarter slower and keep thinking while the goods are missing; learn by doing works a tenth faster; everyone tries new ideas learns half as fast again and works a tenth slower | "Clear differences", chosen by Lucas from a card after test games with three sets of numbers. Report 061 |
| 2027-01-01 | Charcoal burning, Hide working, Slash-and-burn and Storytelling cannot be learned until they do something | "Yes, hold them back", chosen by Lucas from a card. Nobody learns something that does nothing. The steps that use them open them. Report 061 |
| 2027-01-01 | A drought takes all food of its land for one season, in autumn, right before winter | "No food for one season, in autumn", chosen by Lucas from a card. With half the food, as first agreed, nobody went hungry in 30 test games. Report 062 |
| 2027-01-01 | A place has a bad year about every 5 years, and the Steward warns 5 days before. A flood takes half the food for 8 days and leaves richer soil for a year. None comes in the first year, and land that was hit has two quiet years | Lucas's "Yes" to the breakdown; the details were settled by tests and approved with report 062 |
| 2027-01-01 | Every people saves food for a season once that is all a camp needs to become a village | Lucas's "Yes" to the breakdown. So any way of life can reach a village. Report 063 |
| 2027-01-01 | Farming, Timber, Mining and Learning come first. Trade port and Culture wait until trade and influence are built | Lucas's "Yes" to the breakdown. Nobody takes a role that does nothing. Report 063 |
| 2027-01-01 | Changing a role takes one year | Lucas's "Yes" to the breakdown. It is a real commitment. Report 063 |
| 2027-01-01 | A role gives a quarter more: Farming on food and births, Timber on wood and building speed, Mining on stone and ores. Learning keeps its half more research | "A quarter more", chosen by Lucas from a card. Report 063 |
| 2027-01-01 | Until borders are built, a place spreads onto any free land beside it that nobody owns. The region it covers becomes its people's land | Lucas's "Yes" to the breakdown. Borders are checklist item 62. Report 064 |
| 2027-01-01 | A band's village may keep spreading onto free land nobody owns until its people become a tribe. From the tribe on, a place spreads only inside its border, and never onto contested land | Lucas's "Yes" to the breakdown. A band has no border, so its village could never spread otherwise. Settles the row on spreading before borders. Report 067 |
| 2027-01-01 | All land in reach of a tribe's places becomes its own: after 15 days where its people gather or farm, after 30 elsewhere | "All of it, worked land sooner", chosen by Lucas from a card. Work builds a claim, and the border is still one whole. Report 067 |
| 2027-01-01 | Drawing places over several regions comes right after spreading | Lucas's "Yes" to the breakdown. Otherwise the second region would look empty for a long time. Checklist item 109. Report 064 |
| 2027-01-01 | Houses that a famine left empty look left behind: pale roofs with moss, boards across the doors, weeds and flowers between them | "Left behind", chosen by Lucas from a card. The houses still stand and people can move back at once. Report 066 |
| 2027-01-01 | When a village has more houses than fit, as many as fit are drawn, and the panel shows the real number | Lucas's "Yes" to the breakdown. Report 066 |
| 2027-01-01 | Scouts come before new settlements. They leave by themselves as Exploration says: now and then on Normal, more often on High, never on Low. Each uncovers land two regions around and comes back, and home has one worker fewer meanwhile | Lucas's "Yes" to the breakdown. New camps need known land to go to. Report 068 |
| 2027-01-01 | Settlers leave by themselves when Expansion is High, or when their village is full. Otherwise the Pathfinder suggests it | Lucas's "Yes" to the breakdown. Widens the row of 2026-12-21 on big steps, for settlers only. Report 069 |
| 2027-01-01 | People lay the road to a new camp by themselves, once the camp has enough food | Lucas's "Yes" to the breakdown. Report 069 |
| 2027-01-01 | Laying a road takes 50 days of one person's work for each region, so a road to a new camp takes about 23 days | "About 23 days", chosen by Lucas from a card. Answers the open number in checklist item 105. Report 069 |
