# ALIVE: technology and resource tree

Status: working draft, started 2026-11-16. Part of [GAME_VISION.md](GAME_VISION.md).

This file is generated. Edit the data in `docs/design/tech_tree.py`, then run
`python docs/design/tech_tree.py`, which checks the tree and rewrites this file,
the data the game loads (`game/packages/data/game_data.json`) and the
interactive graph (`docs/design/tech_tree_graph.html`, built from
`tech_tree_graph_template.html`). All numbers are placeholders for playtesting.

## How it works

- **Research plus goods.** Every technology costs research and needs the listed
  goods in your stores to experiment with. If your land lacks them, find them,
  trade for them or expand toward them.
- **Eras open with a signature technology** (marked ★ below), such as bronze
  working. It becomes available once six technologies of the previous era are
  known, and researching it moves your civilisation into the new era.
- **Three branches per era:** Land (food, gathering, environment), Craft
  (materials, tools, buildings) and Society (knowledge, trade, culture, travel).
  Focus priorities steer which branch your civilisation researches first.
- **Every technology is felt.** Each uses one or two effect types from the list
  in [GAME_VISION.md](GAME_VISION.md#what-technology-can-do).
- **Made goods are used up.** Goods that are not inputs to anything else are
  consumed by settlements as food, comfort, luxury, research or building
  material.

## Threads through history

| Thread | Stone | Bronze | Iron | Medieval | Renaissance | Industrial | Modern |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Tools | Flint (x1.25) | Bronze (x1.5) | Iron (x1.8) | Steel (x2.1) | Precision (x2.4) | Machines replace workers | Electronics (x3) |
| Fuel | Wood | Charcoal | Charcoal | Charcoal | Coal, coke | Coal | Oil, electricity, renewables |
| Knowledge | Storytelling | Clay tablets | Scrolls | Books | Printed books | Journals | Data |
| Food | Foraging, first grain | Bread, livestock | Oil, wine, salted food | Cheese, beer, ploughs | New crops, sugar | Canned food | Fertiliser |
| Building | Wood | Bricks | Planks, cut stone | Glass | | Cement, steel beams | Concrete |
| Travel | Paths | Carts, coastal boats | Paved roads, ships | Cartography | Ocean navigation | Railways | Global networks |

## Pressures built into the tree

- **Forests:** charcoal fuels every metal from bronze to steel, and forests
  regrow slowly. Coking in the Renaissance finally spares them.
- **Rare tin:** bronze needs tin, which is rare, so many civilisations must
  trade for it or expand toward it.
- **Distant lands:** new crops and plantations need a region on another
  continent, so ocean navigation is a race.
- **Pollution:** steam, factories and fertiliser bring pollution that harms
  farms and neighbours; renewable power removes it.
- **Old resources return:** copper, sand and tin matter again in the
  Industrial and Modern eras (wire, silicon, cans).

## Checks

Running the script checks that:

- every technology's needs can be made from its own prerequisites;
- no technology requires one from a later era;
- each era's signature technology is reachable from earlier eras only;
- every good and resource is unlocked by a real technology.


## Raw resources

| Resource | Group | Where | Available from |
| --- | --- | --- | --- |
| Wood | Material | Forest | Start |
| Stone | Material | Hills, mountains | Start |
| Clay | Material | Rivers, wetlands | Start |
| Reeds | Material | Wetlands, rivers | Start |
| Hides | Material | By-product of game and livestock | Start |
| Sand | Material | Coasts, deserts | Start |
| Dye plants | Material | Forest, warm lands | Start |
| Berries | Food: extras | Forest, plains | Start |
| Game | Food: protein | Forest, hills | Start |
| Wild grain | Food: staple | Plains | Start |
| Olives | Food: extras | Warm hills | Start |
| Grapes | Food: extras | Warm hills | Start |
| Fish | Food: protein | Coasts, rivers, lakes | Fishing nets |
| Grain | Food: staple | Farms on plains | Agriculture |
| Copper ore | Material | Hills | Prospecting |
| Tin ore | Material | Mountains (rare) | Prospecting |
| Gold | Luxury | Mountains, rivers | Prospecting |
| Iron ore | Material | Hills | Prospecting |
| Meat | Food: protein | Pastures | Animal domestication |
| Milk | Food: protein | Pastures | Animal domestication |
| Wool | Material | Pastures | Animal domestication |
| Salt | Material | Coasts, deserts | Salt panning |
| Coal | Fuel | Hills (hidden until Geology) | Coal mining |
| Potatoes and maize | Food: staple | Poor land, once brought from abroad | New crops |
| Sugar | Food: extras | Tropical lands | Plantations |
| Cotton | Material | Warm plains | Plantations |
| Coffee | Food: extras | Tropical hills | Plantations |
| Oil | Fuel | Deserts, seabeds (hidden until Oil drilling) | Oil drilling |
| Horses | Material | Plains | Start |
| Amber | Luxury | Cold coasts | Start |
| Marble | Material | Hills, mountains | Start |
| Herbs | Material | Forest, hills | Start |
| Spices | Luxury | Tropical lands | Start |
| Silk | Luxury | Warm forest | Start |

## Goods by era

### Stone

| Good | Made from | Building | Unlocked by | Used for |
| --- | --- | --- | --- | --- |
| Flint tools | stone, wood | Knapper's hut | Flint knapping | Tools tier 1 (x1.25 work) |
| Baskets | reeds | Weaver hut | Basket weaving | More food storage; foragers carry more |
| Hide clothing | hides | Tannery | Hide working | Settling cold regions |
| Smoked food | game or fish, wood | Smokehouse | Fire keeping | Protein that keeps |
| Charcoal | wood x3 | Charcoal kiln | Charcoal burning | Fuel for kilns and smelting |

### Bronze

| Good | Made from | Building | Unlocked by | Used for |
| --- | --- | --- | --- | --- |
| Bronze | copper ore x2, tin ore, charcoal | Smelter | Bronze working | Tools, jewellery, coins |
| Bronze tools | bronze, wood | Smithy | Bronze working | Tools tier 2 (x1.5 work) |
| Pottery | clay x2, charcoal | Kiln | Pottery | Food stores x2, spoilage halved |
| Bricks | clay x2, charcoal | Brickworks | Brickmaking | Town buildings |
| Flour | grain x2 | Quern, later mill | Milling | Bread |
| Bread | flour x2, wood | Bakery | Milling | Better staple |
| Jewellery | gold, bronze | Goldsmith | Goldsmithing | Luxury, trade, influence |
| Clay tablets | clay | Scribe house | Writing | Research |

### Iron

| Good | Made from | Building | Unlocked by | Used for |
| --- | --- | --- | --- | --- |
| Iron | iron ore x2, charcoal x2 | Bloomery | Iron working | Tools, ploughs, steel |
| Iron tools | iron, wood | Smithy | Iron working | Tools tier 3 (x1.8 work) |
| Planks | wood x2 | Sawmill | Sawmills | Buildings, ships, furniture |
| Cut stone | stone x2 | Mason's yard | Masonry | Buildings, paved roads |
| Cloth | wool x2 | Weaver | Weaving | Comfort, trade, paper |
| Dye | dye plants x2 | Dyer | Dyeing | Dyed cloth, books, art |
| Dyed cloth | cloth, dye | Dyer | Dyeing | Luxury |
| Olive oil | olives x3, pottery | Press | Presses | Food extra, trade |
| Wine | grapes x3, pottery | Press | Presses | Food extra, trade |
| Salted food | meat or fish x2, salt | Curing house | Salt panning | Protein that keeps a year |
| Coins | gold, or bronze x2 | Mint | Coinage | Trade, influence, guilds |
| Scrolls | reeds x2 | School | Scholarship | Research |

### Medieval

| Good | Made from | Building | Unlocked by | Used for |
| --- | --- | --- | --- | --- |
| Steel | iron x2, charcoal x2 | Furnace | Steelmaking | Steel tools, printing presses |
| Steel tools | steel, wood | Smithy | Steelmaking | Tools tier 4 (x2.1 work) |
| Ploughs | iron, planks | Smithy | Heavy plough | Grain yield x2 on plains |
| Glass | sand x2, charcoal | Glassworks | Glassmaking | City landmarks, lenses |
| Cheese | milk x2, salt | Dairy | Dairy and brewing | Food variety |
| Beer | grain x2 | Brewery | Dairy and brewing | Food variety |
| Furniture | planks x2, cloth | Carpenter | Carpentry | Comfort: happier settlements |
| Parchment | hides x2 | Parchment maker | Bookmaking | Books |
| Books | parchment x2, dye | Scriptorium | Bookmaking | Research, teaching |
| Paper | wood x2, cloth | Paper mill | Papermaking | Printed books, journals |

### Renaissance

| Good | Made from | Building | Unlocked by | Used for |
| --- | --- | --- | --- | --- |
| Printed books | paper x2, dye | Printing press | Printing | Research, influence |
| Lenses | glass | Lens grinder | Optics | Precision tools, navigation |
| Precision tools | steel, lenses | Instrument maker | Precision tools | Tools tier 5 (x2.4 work) |
| Art | dyed cloth, coins | Studio | Patronage | Culture, influence |
| Coke | coal x2 | Coke oven | Coking | Replaces charcoal; spares forests |

### Industrial

| Good | Made from | Building | Unlocked by | Used for |
| --- | --- | --- | --- | --- |
| Machines | steel x2, precision tools | Machine shop | Machine tools | Factories, mills, mines |
| Textiles | cotton or wool x2, machines (wear) | Textile mill | Textile mills | Comfort, trade |
| Cement | stone x2, coal | Cement works | Modern construction | City growth, sanitation |
| Steel beams | steel x2, coke | Steel mill | Modern construction | Railways, large buildings |
| Canned food | any food x2, tin ore | Cannery | Canning | Food that never spoils |
| Journals | paper, printed books | Print works | Journals | Research, influence |

### Modern

| Good | Made from | Building | Unlocked by | Used for |
| --- | --- | --- | --- | --- |
| Copper wire | copper ore x2 | Wire mill | Electricity | Electricity, electronics |
| Electricity | coal or oil, or none with renewables | Power plant | Electricity | Powers factories and cities |
| Fuel | oil x2 | Refinery | Oil drilling | Power, transport |
| Plastics | oil x2 | Chemical plant | Plastics | Electronics, consumer goods |
| Fertiliser | oil | Chemical plant | Fertiliser | Farm yields x2 |
| Silicon | sand x2, electricity | Silicon works | Electronics | Electronics |
| Electronics | copper wire, plastics, silicon | Electronics factory | Electronics | Tools tier 6 (x3 work), networks |
| Concrete | cement x2, sand | Concrete plant | Concrete | Dense cities |
| Consumer goods | plastics, electronics | Factory | Mass media | Comfort, influence |
| Data | electronics, electricity | Data centre | Data centres | Research |

## Default numbers

Starting values for balancing. Time is in game days: one day lasts 2 seconds at normal speed, a season is 15 days and a year is 60 days (2 minutes). Game speeds: slow x0.5, normal x1, fast x2.

### People

| Rule | Default |
| --- | --- |
| Food eaten | 0.4 food per person per day, from any food group. Also compared in report 043: eat 0.5; eat 1 and all food work brings 2.5 times as much |
| Workers | 60% of the population works; the rest are children and elders |
| Housing | Each house holds 5 people, and the tents of a new camp 10; growth stops when they are full |
| Growth | 0.5% of the population per day when fed and housed (about 5 years from camp to village) |
| Varied diet | 1 food group: growth x1.0; 2 groups: x1.15 and happier; 3 groups: x1.3 and happier still |
| Hunger | Without food, growth stops at once; after 5 hungry days, 1% of people leave or die each day |
| Winter | The last season. Berries, grain and fruit bring 25%, hunting, fishing and herds 50%, and deposits regrow at 50%. Other work is the same all year |
| Storage | A storehouse holds 200 of each good, a place without one 50; pottery doubles food storage, baskets add 50% |
| Drought | Strikes about 50 regions at once, on the first day of autumn, for 15 days. The land gives no food |
| Flood | Strikes about 10 regions along a river in spring, for 8 days. The land gives half the food, and afterwards its farms have 25% more fertility, which fades over 60 days |
| How often | In a year, droughts hit about 10% of the land and floods 8% of the land beside rivers, so a place has a bad year about every 5 years. None comes in the first 60 days, and land that was hit is spared for 2 years |
| Warning | People can tell 5 days before |

### Gathering

Units gathered per worker per day, before the tool multiplier.

| Resource | Per worker per day |
| --- | --- |
| Wood | 1.0 |
| Stone | 0.6 |
| Clay | 0.8 |
| Reeds | 1.0 |
| Hides | 0.2, brought along by whoever gathers game |
| Sand | 1.0 |
| Dye plants | 0.5 |
| Berries | 1.2 |
| Game | 0.8 |
| Wild grain | 0.6 |
| Olives | 1.0 |
| Grapes | 1.0 |
| Fish | 1.0 |
| Grain | 2.0 |
| Copper ore | 0.5 |
| Tin ore | 0.3 |
| Gold | 0.2 |
| Iron ore | 0.5 |
| Meat | 1.0 |
| Milk | 1.0 |
| Wool | 0.6 |
| Salt | 0.6 |
| Coal | 0.8 |
| Potatoes and maize | 2.5 |
| Sugar | 0.8 |
| Cotton | 0.8 |
| Coffee | 0.6 |
| Oil | 1.0 |
| Horses | not decided |
| Amber | not decided |
| Marble | not decided |
| Herbs | not decided |
| Spices | not decided |
| Silk | not decided |

People gather on the regions their place covers and on land up to 2 regions around it, as long as no other people or place holds it.

### Where resources lie

How many of the regions that fit have the resource. Patches count where it says so; otherwise the main ground of the region decides.

| Resource | Regions |
| --- | --- |
| Wood | 100% of forest (also as a patch) |
| Stone | 100% of hills or mountain (also as a patch) |
| Clay | 80% of wetland; 50% of land beside a river |
| Reeds | 100% of wetland; 30% of land beside a river |
| Sand | 100% of desert; 40% of land beside a coast |
| Dye plants | 10% of forest; 10% of warm or tropical plains |
| Berries | 40% of forest or plains (also as a patch) |
| Game | 50% of forest or hills (also as a patch) |
| Wild grain | 50% of plains (also as a patch) |
| Olives | 50% of warm hills |
| Grapes | 50% of warm hills |
| Fish | 80% of land beside a coast or lake; 40% of land beside a river |
| Copper ore | 20% of hills |
| Iron ore | 25% of hills |
| Coal | 15% of hills |
| Tin ore | 12% of mountain, at least 3 regions apart |
| Gold | 6% of mountain, at least 3 regions apart; 1% of land beside a river, at least 3 regions apart |
| Salt | 10% of land beside a coast; 20% of desert |
| Oil | 8% of desert; 0.5% of sea |
| Horses | 10% of plains |
| Amber | 20% of cold land beside a coast |
| Marble | 10% of hills or mountain |
| Herbs | 8% of forest or hills |
| Spices | 12% of tropical plains or forest or wetland |
| Silk | 30% of warm forest |
| Potatoes and maize | 50% of plains or forest or hills or wetland across the ocean |
| Sugar | 40% of warm or tropical plains or forest or wetland across the ocean |
| Cotton | 50% of warm or tropical plains (also as a patch) across the ocean |
| Coffee | 50% of warm or tropical hills across the ocean |
| Grain, meat, milk, wool, hides | Made by people, so nowhere on a new map |

### Deposits and land

How much one region holds.

| Source | Default |
| --- | --- |
| Forest | 1,000 wood. Regrows 0.5% of its size per day; cut faster than that and it shrinks |
| Game | 400 game. Regrows 1% per day |
| Fishing grounds | 400 fish. Regrow 1.5% per day |
| Quarry | 2,000 stone, does not regrow |
| Ore vein | 600–1,500 ore, does not regrow. Tin veins are the smallest: always 600. Hidden until Prospecting |
| Farmland | Loses 0.1% fertility per day farmed; recovers 0.1% per day when rested, or stays steady with crop rotation |
| Coal seam, oil field | 3,000 units, does not regrow. Coal is hidden until Geology, oil until Oil drilling |

### Sight

How far a people sees. What it no longer sees stays on its map, without who holds it now.

| From | Default |
| --- | --- |
| Land a people holds | 1 region past its border |
| A settlement | 2 regions around every region it covers |
| A scout | 2 regions around it |

With Exploration on Normal a scout sets off every 60 days, on High every 30 days, and on Low never. The first one goes after 20 days. Scouts go only from a place with at least 10 people where nothing is in danger, and a people has one on the way at a time. They cross a region in 2 days and a mountain in 4, go only over land, and are home again within 30 days. Until then their home has one worker fewer.

### Making goods

Recipe amounts are listed with each good below (for example "clay x2, charcoal").

| Rule | Default |
| --- | --- |
| Batch | One worker in a building makes one batch, giving 1 unit (charcoal gives 2) |
| Batch time | Stone and Bronze: 2 days; Iron and Medieval: 1.5 days; Renaissance: 1 day |
| By hand | Once their technology is known, bricks, planks, cut stone and iron can also be made without the building, from the same materials, but a batch takes 4 times as long |
| Water mills, steam | Half the workers for the same output |
| Factories | A batch every 0.5 days with no workers, using 1 machine per 100 batches and 1 coal per batch |
| Guilds | Every recipe uses 25% fewer inputs (rounded down, never below 1) |

### Buildings

A building costs what its era of technology can make.

| Era | Materials | Days to build |
| --- | --- | --- |
| Stone | 20 wood | 5 |
| Bronze | 30 wood, 15 bricks | 8 |
| Iron | 20 planks, 20 cut stone | 10 |
| Medieval | 30 planks, 30 cut stone | 12 |
| Renaissance | 30 planks, 30 cut stone, 10 glass | 12 |
| Industrial | 20 steel beams, 30 cement | 15 |
| Modern | 40 concrete, 10 steel beams, 10 electronics | 15 |

| Building | Default |
| --- | --- |
| Workers | Each building needs 1 worker to run (2 for mines and mills), except buildings that run without workers. Up to 5 can work in one, farms too |
| Builders | Days to build are days of one person's work, before tools. Up to 5 people build one building together, so five finish a storehouse in a day. The materials are set aside when the work begins |
| Upkeep | None in the first four eras; from the Industrial era, factories and power plants use their fuel |
| Houses | 10 wood (bricks from the Bronze era); 3 days; hold 5 people |
| Storehouse | 20 wood; 5 days; holds 200 of each good |
| Market | 30 bricks or planks; 10 days |
| Landmark | 150 cut stone, 40 glass; 40 days; one per city |
| Farm | 20 wood; 5 days |
| Pasture | 30 wood; 8 days |
| Plantation | 30 planks; 12 days |
| Coal mine | 30 planks, 30 cut stone; 12 days |
| Roads | 2 stone and 50 days of one person's work per region crossed; paved roads 5 cut stone per region |

### Spoilage

Share of stored food lost per day. Pottery halves it.

| Food | Lost per day |
| --- | --- |
| Meat, game, fish | 3% |
| Milk | 4% |
| Berries and fruit | 2% |
| Bread | 2% |
| Grain, flour | 0.5% |
| Smoked food | 0.5% |
| Cheese | 0.3% |
| Salted food, olive oil, wine, beer | 0.1% |
| Canned food | 0% |

### Tools

Each worker uses one tool at a time; it wears out after its lifetime.

| Tier | Work rate | Lasts |
| --- | --- | --- |
| None | x1.0 | — |
| Flint | x1.25 | 30 days |
| Bronze | x1.5 | 45 days |
| Iron | x1.8 | 60 days |
| Steel | x2.1 | 90 days |
| Precision | x2.4 | 120 days |
| Electronics | x3.0 | 180 days |

### Research

| Rule | Default |
| --- | --- |
| Base research | 0.05 per person per day |
| Learning role | +50% research in that settlement |
| Knowledge goods | A research building uses 1 knowledge good per day (tablets, scrolls, books, printed books, journals or data) for +2, +3, +5, +8, +12 or +20 research |
| Research boosts | Technologies such as Writing (+50%) and Universities (x2) multiply the total |
| Teaching | A technology costs half as much research when a neighbour teaches it |

Technology cost: the era base below, +10% for each column deeper in its era, and x1.5 for a ★ technology. Each good a technology needs must be in stores in the era amount below; it is used up. The World knowledge project is a great project: it costs 3 times the base and the amount of its era.

| Era | Base research | Amount of each needed good |
| --- | --- | --- |
| Stone | 30 | 10 |
| Bronze | 80 | 20 |
| Iron | 160 | 30 |
| Medieval | 300 | 40 |
| Renaissance | 500 | 50 |
| Industrial | 800 | 60 |
| Modern | 1200 | 80 |

### Tiers and roles

What a place needs to become larger. It never drops a tier. A city joins this table once landmarks are built.

| Tier | People | Also needs | Regions at most | Claims around it | Roles |
| --- | --- | --- | --- | --- | --- |
| Camp | 10 | — | 1 | — | 0 |
| Village | 50 | a storehouse, food for 15 days | 2 | 1 | 1 |
| Town | 150 | a market, 1 claimed region beside it, a technology of the Bronze era or later | 4 | 2 | 2 |

One region has room for 100 people. A place with more takes the best free region beside it in 10 days, at most 2 regions from its centre and never water or mountains. Points: plains 2, forest 1, wetland 1, desert 1, tundra 1; a river or the coast 1; 1 for each region of the place it touches; 3 toward an order; 1 less for a step further out; 1 less where people farm or cut wood. With nowhere to go it is crowded and grows 0.5 times as fast. Fields and forest it covers give 0.5 times as much.

A band holds only the regions it stands on. From the tribe on, the land in reach of its places becomes its own: after 15 days where its people gather or farm, and after 30 days elsewhere, 2 times as fast toward an order. Never water, land it does not see, or land that somebody holds. Where two peoples claim the same land, it is nobody's until that is settled.

10 people leave a village to found a new place, with food for the way and 15 days more: with Expansion on High as soon as 50 stay behind, and otherwise when the village is crowded. Nobody leaves while food is in danger, and a people sends one group in 60 days at most. They go to known, free land within 20 days on foot, at least 4 regions from the centre of their people's other places, where they can gather at least 2 kinds of food. Never to mountains, and to cold land only with Hide working. Points: enough food 2, wood 1, a river or the coast 1, toward an order 3, and 1 less for each region further away. Once the new place feeds itself and has food for 8 days, people lay a road to it: 50 days of one person's work for each region.

Each stage of a people holds so many places well: band 2, tribe 5, chiefdom 10, kingdom 20, empire 20. The places beyond that, furthest from the first home, grow 0.5 times as fast, and only High makes people found them by themselves.

A place takes a role from the land around it, or Learning when Technology is High. Changing it takes 60 days.

| Role | What it gives | Land that speaks for it |
| --- | --- | --- |
| Farming | +25% food from the same work, +25% births | plains x1, rivers x0.1 |
| Learning | +50% research | Any |
| Mining | +25% stone and ores from the same work | hills x3, mountain x3 |
| Timber | +25% wood from the same work, +25% building speed | forest x2 |

## Technologies by era

"Needs" are goods that must be in your stores to research it, on top of research. The era's signature technology (marked ★) opens that era and becomes available once six technologies of the previous era are known.

### Stone era

| Technology | Branch | Requires | Research | Needs | Effect |
| --- | --- | --- | --- | --- | --- |
| Foraging lore | Land | — | 30 | — | Fruit and berry yield +50% |
| Hunting traps | Land | — | 30 | wood 10 | Game yield +50% |
| Fishing nets | Land | — | 30 | reeds 10 | Fish from coasts, rivers and lakes |
| Basket weaving | Craft | — | 30 | reeds 10 | Baskets: food stores +50%; foragers carry more |
| Flint knapping | Craft | — | 30 | stone 10, wood 10 | Flint tools (tools tier 1) |
| Fire keeping | Craft | — | 30 | wood 10 | Smoked food; food spoils more slowly |
| Hide working | Craft | Hunting traps | 35 | hides 10 | Hide clothing; cold regions can be settled |
| Storytelling | Society | — | 30 | — | Teaching 50% faster; first influence |
| Agriculture | Land | Foraging lore, Flint knapping | 35 | wild grain 10 | Grain farms on plains |
| Slash-and-burn | Land | Agriculture | 35 | flint tools 10 | Forest cleared into farmland quickly; the forest is lost |
| Prospecting | Craft | Flint knapping | 35 | flint tools 10 | Copper, tin, gold and iron ore appear on the map |
| Charcoal burning | Craft | Fire keeping | 35 | wood 10 | Charcoal kilns |

### Bronze era

| Technology | Branch | Requires | Research | Needs | Effect |
| --- | --- | --- | --- | --- | --- |
| ★ Bronze working | Craft | Prospecting, Charcoal burning | 120 | copper ore 20, tin ore 20, charcoal 20 | Bronze and bronze tools (tools tier 2) |
| Pottery | Craft | Charcoal burning | 80 | clay 20, charcoal 20 | Food stores x2, spoilage halved |
| Brickmaking | Craft | Pottery | 90 | clay 20, charcoal 20 | Bricks; town markets can be built |
| Milling | Land | Agriculture | 80 | grain 20 | Flour and bread |
| Animal domestication | Land | Agriculture, Hunting traps | 80 | grain 20 | Pastures: meat, milk, wool and hides |
| Irrigation | Land | Agriculture | 80 | grain 20, flint tools 20 | Farms on dry land; droughts hurt less |
| Goldsmithing | Society | Bronze working | 90 | gold 20, bronze 20 | Jewellery: luxury, trade and influence |
| The wheel | Society | Bronze working | 90 | wood 20, bronze 20 | Carts: roads 50% faster; stores shared over longer roads |
| Writing | Society | Storytelling, Pottery | 90 | clay 20 | Clay tablets; research +50% |
| Sailing | Society | Fishing nets | 80 | wood 20, reeds 20 | Coastal travel; nearby islands can be settled |

### Iron era

| Technology | Branch | Requires | Research | Needs | Effect |
| --- | --- | --- | --- | --- | --- |
| ★ Iron working | Craft | Bronze working | 240 | iron ore 30, bronze tools 30, charcoal 30 | Iron and iron tools (tools tier 3) |
| Sawmills | Craft | Iron working | 175 | iron tools 30 | Planks |
| Masonry | Craft | Iron working, Brickmaking | 175 | stone 30, iron tools 30 | Cut stone |
| Weaving | Craft | Animal domestication | 160 | wool 30 | Cloth |
| Dyeing | Craft | Weaving | 175 | dye plants 30 | Dye and dyed cloth |
| Presses | Land | Pottery | 160 | olives 30, grapes 30, pottery 30 | Olive oil and wine |
| Salt panning | Land | Pottery, Fire keeping | 160 | pottery 30 | Salt from coasts and deserts; salted food |
| Coinage | Society | Goldsmithing | 160 | gold 30 | Coins; trade earns influence in contested regions |
| Paved roads | Society | Masonry, The wheel | 190 | cut stone 30 | Roads twice as fast; stores shared further |
| Scholarship | Society | Writing | 160 | reeds 30, clay tablets 30 | Scrolls and schools; Learning role +50% |
| Shipbuilding | Society | Sailing, Sawmills | 190 | planks 30 | Sea crossings between continents |

### Medieval era

| Technology | Branch | Requires | Research | Needs | Effect |
| --- | --- | --- | --- | --- | --- |
| ★ Steelmaking | Craft | Iron working | 450 | iron 40, charcoal 40 | Steel and steel tools (tools tier 4) |
| Heavy plough | Land | Iron working, Sawmills | 300 | iron 40, planks 40 | Ploughs: grain yield x2 on plains |
| Crop rotation | Land | Animal domestication, Heavy plough | 330 | grain 40, meat 40 | Farmland recovers instead of wearing out |
| Water mills | Land | Milling, Masonry, Sawmills | 300 | planks 40, cut stone 40 | Milling and sawing on rivers without workers |
| Dairy and brewing | Land | Animal domestication, Salt panning | 300 | milk 40, salt 40, grain 40 | Cheese and beer |
| Glassmaking | Craft | Brickmaking | 300 | sand 40, charcoal 40 | Glass; city landmarks |
| Carpentry | Craft | Sawmills, Weaving | 300 | planks 40, cloth 40 | Furniture: happier settlements |
| Guilds | Craft | Coinage | 300 | coins 40 | Made goods need 25% fewer inputs |
| Bookmaking | Society | Scholarship, Dyeing | 300 | hides 40, dye 40 | Parchment and books |
| Papermaking | Craft | Water mills, Weaving | 330 | wood 40, cloth 40 | Paper |
| Universities | Society | Bookmaking, Glassmaking | 330 | books 40, glass 40 | Research x2; teaching between civilisations faster |
| Cartography | Society | Bookmaking, Shipbuilding | 330 | books 40 | Reveals regions along trade routes and coasts |

### Renaissance era

| Technology | Branch | Requires | Research | Needs | Effect |
| --- | --- | --- | --- | --- | --- |
| ★ Printing | Society | Papermaking, Universities, Steelmaking | 750 | paper 50, dye 50, steel 50 | Printed books; research x2; influence travels with books |
| Banking | Society | Guilds | 500 | coins 50 | Trade earns 50% more; treaties cost less |
| Optics | Craft | Glassmaking, Universities | 500 | glass 50 | Lenses |
| Ocean navigation | Society | Cartography, Optics | 550 | planks 50, lenses 50 | Ocean crossings to distant continents |
| New crops | Land | Ocean navigation | 600 | a region on another continent | Potatoes and maize: staples that grow on poor land |
| Plantations | Land | Ocean navigation | 600 | a warm region on another continent | Sugar, cotton and coffee |
| Precision tools | Craft | Optics, Steelmaking | 550 | steel 50, lenses 50 | Precision tools (tools tier 5) |
| Patronage | Society | Banking, Dyeing | 550 | dyed cloth 50, coins 50 | Art; Culture role +50%; landmarks give more influence |
| Geology | Craft | Universities, Masonry | 500 | books 50 | Coal appears on the map |
| Coal mining | Craft | Geology, Steelmaking | 550 | steel tools 50 | Coal mines |
| Coking | Craft | Coal mining | 600 | coal 50 | Coke replaces charcoal; forests are spared |

### Industrial era

| Technology | Branch | Requires | Research | Needs | Effect |
| --- | --- | --- | --- | --- | --- |
| ★ Steam power | Craft | Coking, Precision tools | 1200 | steel 60, coal 60, precision tools 60 | Steam engines: mines and mills need half the workers; pollution begins |
| Machine tools | Craft | Steam power | 880 | steel 60, precision tools 60 | Machines |
| Factories | Craft | Machine tools | 960 | machines 60, coal 60 | Chosen recipes run without workers; pollution |
| Textile mills | Craft | Factories, Plantations | 1040 | cotton 60, machines 60 | Mass textiles |
| Modern construction | Craft | Coking | 800 | stone 60, coal 60, steel 60 | Cement and steel beams |
| Railways | Society | Steam power, Modern construction, Paved roads | 880 | steel beams 60, coal 60 | Stores shared across the whole connected map |
| Canning | Land | Steam power | 880 | tin ore 60, steel 60 | Canned food that never spoils |
| Sanitation | Society | Modern construction | 880 | cement 60 | Cities grow faster; crowding harms less |
| Journals | Society | Printing, Steam power | 880 | paper 60, printed books 60 | Research +50%; influence spreads faster |

### Modern era

| Technology | Branch | Requires | Research | Needs | Effect |
| --- | --- | --- | --- | --- | --- |
| ★ Electricity | Craft | Factories | 1800 | copper ore 80, coal 80, machines 80 | Power plants and copper wire |
| Oil drilling | Craft | Geology, Machine tools | 1200 | steel 80, machines 80 | Oil appears on the map; fuel |
| Plastics | Craft | Oil drilling | 1320 | oil 80 | Plastics |
| Fertiliser | Land | Oil drilling, Crop rotation | 1320 | oil 80 | Farm yields x2; runoff harms rivers |
| Electronics | Craft | Electricity, Plastics | 1440 | copper wire 80, plastics 80 | Silicon and electronics (tools tier 6) |
| Concrete | Craft | Modern construction | 1200 | cement 80, sand 80 | Dense cities hold more people per region |
| Renewable power | Land | Electricity | 1320 | steel 80, glass 80 | Wind, water and solar power without fuel or pollution |
| Mass media | Society | Electronics, Journals | 1560 | electronics 80, paper 80 | Consumer goods; influence x2 |
| Global networks | Society | Electronics | 1560 | electronics 80, copper wire 80 | Teaching is instant between connected civilisations |
| Data centres | Society | Global networks | 1680 | electronics 80, electricity 80 | Data; research x2 |
| World knowledge project | Society | Data centres, Concrete | 3600 | data 240, electronics 240, concrete 240 | Completing it wins the Knowledge victory |
