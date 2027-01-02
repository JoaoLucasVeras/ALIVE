"""ALIVE tech and resource tree: data, validation, Markdown and JSON output.

Run it to check the data and rewrite every generated file. Run it with --check to
change nothing and fail if a generated file is out of date."""
import json, re, sys
from pathlib import Path

HEADER = """# ALIVE: technology and resource tree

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

"""

ERAS = ['Stone', 'Bronze', 'Iron', 'Medieval', 'Renaissance', 'Industrial', 'Modern']

# name: (group, where found, available from tech or None)
RAW = {
 'wood': ('Material', 'Forest', None), 'stone': ('Material', 'Hills, mountains', None),
 'clay': ('Material', 'Rivers, wetlands', None), 'reeds': ('Material', 'Wetlands, rivers', None),
 'hides': ('Material', 'By-product of game and livestock', None),
 'sand': ('Material', 'Coasts, deserts', None), 'dye plants': ('Material', 'Forest, warm lands', None),
 'berries': ('Food: extras', 'Forest, plains', None), 'game': ('Food: protein', 'Forest, hills', None),
 'wild grain': ('Food: staple', 'Plains', None),
 'olives': ('Food: extras', 'Warm hills', None), 'grapes': ('Food: extras', 'Warm hills', None),
 'fish': ('Food: protein', 'Coasts, rivers, lakes', 'fishing'),
 'grain': ('Food: staple', 'Farms on plains', 'agri'),
 'copper ore': ('Material', 'Hills', 'prospect'), 'tin ore': ('Material', 'Mountains (rare)', 'prospect'),
 'gold': ('Luxury', 'Mountains, rivers', 'prospect'), 'iron ore': ('Material', 'Hills', 'prospect'),
 'meat': ('Food: protein', 'Pastures', 'domestic'), 'milk': ('Food: protein', 'Pastures', 'domestic'),
 'wool': ('Material', 'Pastures', 'domestic'), 'salt': ('Material', 'Coasts, deserts', 'salt'),
 'coal': ('Fuel', 'Hills (hidden until Geology)', 'coal'),
 'potatoes and maize': ('Food: staple', 'Poor land, once brought from abroad', 'newcrops'),
 'sugar': ('Food: extras', 'Tropical lands', 'plantations'),
 'cotton': ('Material', 'Warm plains', 'plantations'), 'coffee': ('Food: extras', 'Tropical hills', 'plantations'),
 'oil': ('Fuel', 'Deserts, seabeds (hidden until Oil drilling)', 'oil'),
 # From docs/design/paths.json. How these are gathered and used is not designed yet, so they have no yield.
 'horses': ('Material', 'Plains', None), 'amber': ('Luxury', 'Cold coasts', None),
 'marble': ('Material', 'Hills, mountains', None), 'herbs': ('Material', 'Forest, hills', None),
 'spices': ('Luxury', 'Tropical lands', None), 'silk': ('Luxury', 'Warm forest', None),
}

# good: (inputs, building, unlocked by, purpose)
GOODS = {
 'flint tools': ('stone, wood', "Knapper's hut", 'flint', 'Tools tier 1 (x1.25 work)'),
 'baskets': ('reeds', 'Weaver hut', 'baskets', 'More food storage; foragers carry more'),
 'hide clothing': ('hides', 'Tannery', 'hides', 'Settling cold regions'),
 'smoked food': ('game or fish, wood', 'Smokehouse', 'fire', 'Protein that keeps'),
 'charcoal': ('wood x3', 'Charcoal kiln', 'charcoal', 'Fuel for kilns and smelting'),
 'bronze': ('copper ore x2, tin ore, charcoal', 'Smelter', 'bronze', 'Tools, jewellery, coins'),
 'bronze tools': ('bronze, wood', 'Smithy', 'bronze', 'Tools tier 2 (x1.5 work)'),
 'pottery': ('clay x2, charcoal', 'Kiln', 'pottery', 'Food stores x2, spoilage halved'),
 'bricks': ('clay x2, charcoal', 'Brickworks', 'bricks', 'Town buildings'),
 'flour': ('grain x2', 'Quern, later mill', 'milling', 'Bread'),
 'bread': ('flour x2, wood', 'Bakery', 'milling', 'Better staple'),
 'jewellery': ('gold, bronze', 'Goldsmith', 'goldsmith', 'Luxury, trade, influence'),
 'clay tablets': ('clay', 'Scribe house', 'writing', 'Research'),
 'iron': ('iron ore x2, charcoal x2', 'Bloomery', 'iron', 'Tools, ploughs, steel'),
 'iron tools': ('iron, wood', 'Smithy', 'iron', 'Tools tier 3 (x1.8 work)'),
 'planks': ('wood x2', 'Sawmill', 'sawmill', 'Buildings, ships, furniture'),
 'cut stone': ('stone x2', "Mason's yard", 'masonry', 'Buildings, paved roads'),
 'cloth': ('wool x2', 'Weaver', 'weaving', 'Comfort, trade, paper'),
 'dye': ('dye plants x2', 'Dyer', 'dyeing', 'Dyed cloth, books, art'),
 'dyed cloth': ('cloth, dye', 'Dyer', 'dyeing', 'Luxury'),
 'olive oil': ('olives x3, pottery', 'Press', 'presses', 'Food extra, trade'),
 'wine': ('grapes x3, pottery', 'Press', 'presses', 'Food extra, trade'),
 'salted food': ('meat or fish x2, salt', 'Curing house', 'salt', 'Protein that keeps a year'),
 'coins': ('gold, or bronze x2', 'Mint', 'coinage', 'Trade, influence, guilds'),
 'scrolls': ('reeds x2', 'School', 'scholarship', 'Research'),
 'steel': ('iron x2, charcoal x2', 'Furnace', 'steel', 'Steel tools, printing presses'),
 'steel tools': ('steel, wood', 'Smithy', 'steel', 'Tools tier 4 (x2.1 work)'),
 'ploughs': ('iron, planks', 'Smithy', 'plough', 'Grain yield x2 on plains'),
 'glass': ('sand x2, charcoal', 'Glassworks', 'glass', 'City landmarks, lenses'),
 'cheese': ('milk x2, salt', 'Dairy', 'dairy', 'Food variety'),
 'beer': ('grain x2', 'Brewery', 'dairy', 'Food variety'),
 'furniture': ('planks x2, cloth', 'Carpenter', 'carpentry', 'Comfort: happier settlements'),
 'parchment': ('hides x2', 'Parchment maker', 'bookmaking', 'Books'),
 'books': ('parchment x2, dye', 'Scriptorium', 'bookmaking', 'Research, teaching'),
 'paper': ('wood x2, cloth', 'Paper mill', 'papermaking', 'Printed books, journals'),
 'printed books': ('paper x2, dye', 'Printing press', 'printing', 'Research, influence'),
 'lenses': ('glass', 'Lens grinder', 'optics', 'Precision tools, navigation'),
 'precision tools': ('steel, lenses', 'Instrument maker', 'precision', 'Tools tier 5 (x2.4 work)'),
 'art': ('dyed cloth, coins', 'Studio', 'patronage', 'Culture, influence'),
 'coke': ('coal x2', 'Coke oven', 'coke', 'Replaces charcoal; spares forests'),
 'machines': ('steel x2, precision tools', 'Machine shop', 'machinetools', 'Factories, mills, mines'),
 'textiles': ('cotton or wool x2, machines (wear)', 'Textile mill', 'textile', 'Comfort, trade'),
 'cement': ('stone x2, coal', 'Cement works', 'construction', 'City growth, sanitation'),
 'steel beams': ('steel x2, coke', 'Steel mill', 'construction', 'Railways, large buildings'),
 'canned food': ('any food x2, tin ore', 'Cannery', 'canning', 'Food that never spoils'),
 'journals': ('paper, printed books', 'Print works', 'journals', 'Research, influence'),
 'copper wire': ('copper ore x2', 'Wire mill', 'electricity', 'Electricity, electronics'),
 'electricity': ('coal or oil, or none with renewables', 'Power plant', 'electricity', 'Powers factories and cities'),
 'fuel': ('oil x2', 'Refinery', 'oil', 'Power, transport'),
 'plastics': ('oil x2', 'Chemical plant', 'plastics', 'Electronics, consumer goods'),
 'fertiliser': ('oil', 'Chemical plant', 'fertiliser', 'Farm yields x2'),
 'silicon': ('sand x2, electricity', 'Silicon works', 'electronics', 'Electronics'),
 'electronics': ('copper wire, plastics, silicon', 'Electronics factory', 'electronics', 'Tools tier 6 (x3 work), networks'),
 'concrete': ('cement x2, sand', 'Concrete plant', 'concrete', 'Dense cities'),
 'consumer goods': ('plastics, electronics', 'Factory', 'massmedia', 'Comfort, influence'),
 'data': ('electronics, electricity', 'Data centre', 'datacentres', 'Research'),
}

L, C, S = 'Land', 'Craft', 'Society'
# id: (name, era, branch, prereqs, needs, effect, effect types, signature)
TECH = {
 # Stone
 'foraging': ('Foraging lore', 0, L, [], [], 'Fruit and berry yield +50%', ['yield'], 0),
 'hunting': ('Hunting traps', 0, L, [], ['wood'], 'Game yield +50%', ['yield'], 0),
 'fishing': ('Fishing nets', 0, L, [], ['reeds'], 'Fish from coasts, rivers and lakes', ['land'], 0),
 'baskets': ('Basket weaving', 0, C, [], ['reeds'], 'Baskets: food stores +50%; foragers carry more', ['storage', 'yield'], 0),
 'flint': ('Flint knapping', 0, C, [], ['stone', 'wood'], 'Flint tools (tools tier 1)', ['recipe'], 0),
 'fire': ('Fire keeping', 0, C, [], ['wood'], 'Smoked food; food spoils more slowly', ['recipe', 'storage'], 0),
 'hides': ('Hide working', 0, C, ['hunting'], ['hides'], 'Hide clothing; cold regions can be settled', ['recipe', 'land'], 0),
 'story': ('Storytelling', 0, S, [], [], 'Teaching 50% faster; first influence', ['learn', 'influence'], 0),
 'agri': ('Agriculture', 0, L, ['foraging', 'flint'], ['wild grain'], 'Grain farms on plains', ['building', 'land'], 0),
 'slash': ('Slash-and-burn', 0, L, ['agri'], ['flint tools'], 'Forest cleared into farmland quickly; the forest is lost', ['environment'], 0),
 'prospect': ('Prospecting', 0, C, ['flint'], ['flint tools'], 'Copper, tin, gold and iron ore appear on the map', ['reveal'], 0),
 'charcoal': ('Charcoal burning', 0, C, ['fire'], ['wood'], 'Charcoal kilns', ['recipe'], 0),
 # Bronze
 'bronze': ('Bronze working', 1, C, ['prospect', 'charcoal'], ['copper ore', 'tin ore', 'charcoal'], 'Bronze and bronze tools (tools tier 2)', ['recipe'], 1),
 'pottery': ('Pottery', 1, C, ['charcoal'], ['clay', 'charcoal'], 'Food stores x2, spoilage halved', ['storage', 'recipe'], 0),
 'bricks': ('Brickmaking', 1, C, ['pottery'], ['clay', 'charcoal'], 'Bricks; town markets can be built', ['recipe', 'building'], 0),
 'milling': ('Milling', 1, L, ['agri'], ['grain'], 'Flour and bread', ['recipe', 'building'], 0),
 'domestic': ('Animal domestication', 1, L, ['agri', 'hunting'], ['grain'], 'Pastures: meat, milk, wool and hides', ['building', 'growth'], 0),
 'irrig': ('Irrigation', 1, L, ['agri'], ['grain', 'flint tools'], 'Farms on dry land; droughts hurt less', ['land', 'growth'], 0),
 'goldsmith': ('Goldsmithing', 1, S, ['bronze'], ['gold', 'bronze'], 'Jewellery: luxury, trade and influence', ['recipe', 'influence'], 0),
 'wheel': ('The wheel', 1, S, ['bronze'], ['wood', 'bronze'], 'Carts: roads 50% faster; stores shared over longer roads', ['move'], 0),
 'writing': ('Writing', 1, S, ['story', 'pottery'], ['clay'], 'Clay tablets; research +50%', ['learn', 'recipe'], 0),
 'sailing': ('Sailing', 1, S, ['fishing'], ['wood', 'reeds'], 'Coastal travel; nearby islands can be settled', ['land', 'move'], 0),
 # Iron
 'iron': ('Iron working', 2, C, ['bronze'], ['iron ore', 'bronze tools', 'charcoal'], 'Iron and iron tools (tools tier 3)', ['recipe'], 1),
 'sawmill': ('Sawmills', 2, C, ['iron'], ['iron tools'], 'Planks', ['recipe', 'building'], 0),
 'masonry': ('Masonry', 2, C, ['iron', 'bricks'], ['stone', 'iron tools'], 'Cut stone', ['recipe'], 0),
 'weaving': ('Weaving', 2, C, ['domestic'], ['wool'], 'Cloth', ['recipe'], 0),
 'dyeing': ('Dyeing', 2, C, ['weaving'], ['dye plants'], 'Dye and dyed cloth', ['recipe'], 0),
 'presses': ('Presses', 2, L, ['pottery'], ['olives', 'grapes', 'pottery'], 'Olive oil and wine', ['recipe'], 0),
 'salt': ('Salt panning', 2, L, ['pottery', 'fire'], ['pottery'], 'Salt from coasts and deserts; salted food', ['reveal', 'recipe', 'storage'], 0),
 'coinage': ('Coinage', 2, S, ['goldsmith'], ['gold'], 'Coins; trade earns influence in contested regions', ['recipe', 'influence'], 0),
 'roads': ('Paved roads', 2, S, ['masonry', 'wheel'], ['cut stone'], 'Roads twice as fast; stores shared further', ['move'], 0),
 'scholarship': ('Scholarship', 2, S, ['writing'], ['reeds', 'clay tablets'], 'Scrolls and schools; Learning role +50%', ['learn', 'recipe'], 0),
 'ship': ('Shipbuilding', 2, S, ['sailing', 'sawmill'], ['planks'], 'Sea crossings between continents', ['land', 'move'], 0),
 # Medieval
 'steel': ('Steelmaking', 3, C, ['iron'], ['iron', 'charcoal'], 'Steel and steel tools (tools tier 4)', ['recipe'], 1),
 'plough': ('Heavy plough', 3, L, ['iron', 'sawmill'], ['iron', 'planks'], 'Ploughs: grain yield x2 on plains', ['yield', 'recipe'], 0),
 'rotation': ('Crop rotation', 3, L, ['domestic', 'plough'], ['grain', 'meat'], 'Farmland recovers instead of wearing out', ['environment', 'yield'], 0),
 'watermill': ('Water mills', 3, L, ['milling', 'masonry', 'sawmill'], ['planks', 'cut stone'], 'Milling and sawing on rivers without workers', ['fewer'], 0),
 'dairy': ('Dairy and brewing', 3, L, ['domestic', 'salt'], ['milk', 'salt', 'grain'], 'Cheese and beer', ['recipe', 'growth'], 0),
 'glass': ('Glassmaking', 3, C, ['bricks'], ['sand', 'charcoal'], 'Glass; city landmarks', ['recipe', 'building'], 0),
 'carpentry': ('Carpentry', 3, C, ['sawmill', 'weaving'], ['planks', 'cloth'], 'Furniture: happier settlements', ['recipe', 'growth'], 0),
 'guilds': ('Guilds', 3, C, ['coinage'], ['coins'], 'Made goods need 25% fewer inputs', ['fewer'], 0),
 'bookmaking': ('Bookmaking', 3, S, ['scholarship', 'dyeing'], ['hides', 'dye'], 'Parchment and books', ['recipe', 'learn'], 0),
 'papermaking': ('Papermaking', 3, C, ['watermill', 'weaving'], ['wood', 'cloth'], 'Paper', ['recipe'], 0),
 'univ': ('Universities', 3, S, ['bookmaking', 'glass'], ['books', 'glass'], 'Research x2; teaching between civilisations faster', ['learn'], 0),
 'carto': ('Cartography', 3, S, ['bookmaking', 'ship'], ['books'], 'Reveals regions along trade routes and coasts', ['reveal'], 0),
 # Renaissance
 'printing': ('Printing', 4, S, ['papermaking', 'univ', 'steel'], ['paper', 'dye', 'steel'], 'Printed books; research x2; influence travels with books', ['learn', 'influence'], 1),
 'banking': ('Banking', 4, S, ['guilds'], ['coins'], 'Trade earns 50% more; treaties cost less', ['influence'], 0),
 'optics': ('Optics', 4, C, ['glass', 'univ'], ['glass'], 'Lenses', ['recipe'], 0),
 'navigation': ('Ocean navigation', 4, S, ['carto', 'optics'], ['planks', 'lenses'], 'Ocean crossings to distant continents', ['land', 'move'], 0),
 'newcrops': ('New crops', 4, L, ['navigation'], ['*a region on another continent'], 'Potatoes and maize: staples that grow on poor land', ['growth', 'land'], 0),
 'plantations': ('Plantations', 4, L, ['navigation'], ['*a warm region on another continent'], 'Sugar, cotton and coffee', ['building'], 0),
 'precision': ('Precision tools', 4, C, ['optics', 'steel'], ['steel', 'lenses'], 'Precision tools (tools tier 5)', ['recipe'], 0),
 'patronage': ('Patronage', 4, S, ['banking', 'dyeing'], ['dyed cloth', 'coins'], 'Art; Culture role +50%; landmarks give more influence', ['influence', 'recipe'], 0),
 'geology': ('Geology', 4, C, ['univ', 'masonry'], ['books'], 'Coal appears on the map', ['reveal'], 0),
 'coal': ('Coal mining', 4, C, ['geology', 'steel'], ['steel tools'], 'Coal mines', ['building'], 0),
 'coke': ('Coking', 4, C, ['coal'], ['coal'], 'Coke replaces charcoal; forests are spared', ['fewer', 'environment'], 0),
 # Industrial
 'steam': ('Steam power', 5, C, ['coke', 'precision'], ['steel', 'coal', 'precision tools'], 'Steam engines: mines and mills need half the workers; pollution begins', ['fewer', 'environment'], 1),
 'machinetools': ('Machine tools', 5, C, ['steam'], ['steel', 'precision tools'], 'Machines', ['recipe'], 0),
 'factories': ('Factories', 5, C, ['machinetools'], ['machines', 'coal'], 'Chosen recipes run without workers; pollution', ['fewer', 'environment'], 0),
 'textile': ('Textile mills', 5, C, ['factories', 'plantations'], ['cotton', 'machines'], 'Mass textiles', ['recipe'], 0),
 'construction': ('Modern construction', 5, C, ['coke'], ['stone', 'coal', 'steel'], 'Cement and steel beams', ['recipe', 'building'], 0),
 'railways': ('Railways', 5, S, ['steam', 'construction', 'roads'], ['steel beams', 'coal'], 'Stores shared across the whole connected map', ['move'], 0),
 'canning': ('Canning', 5, L, ['steam'], ['tin ore', 'steel'], 'Canned food that never spoils', ['storage', 'recipe'], 0),
 'sanitation': ('Sanitation', 5, S, ['construction'], ['cement'], 'Cities grow faster; crowding harms less', ['growth'], 0),
 'journals': ('Journals', 5, S, ['printing', 'steam'], ['paper', 'printed books'], 'Research +50%; influence spreads faster', ['learn', 'influence'], 0),
 # Modern
 'electricity': ('Electricity', 6, C, ['factories'], ['copper ore', 'coal', 'machines'], 'Power plants and copper wire', ['building', 'recipe'], 1),
 'oil': ('Oil drilling', 6, C, ['geology', 'machinetools'], ['steel', 'machines'], 'Oil appears on the map; fuel', ['reveal', 'recipe'], 0),
 'plastics': ('Plastics', 6, C, ['oil'], ['oil'], 'Plastics', ['recipe'], 0),
 'fertiliser': ('Fertiliser', 6, L, ['oil', 'rotation'], ['oil'], 'Farm yields x2; runoff harms rivers', ['yield', 'environment'], 0),
 'electronics': ('Electronics', 6, C, ['electricity', 'plastics'], ['copper wire', 'plastics'], 'Silicon and electronics (tools tier 6)', ['recipe'], 0),
 'concrete': ('Concrete', 6, C, ['construction'], ['cement', 'sand'], 'Dense cities hold more people per region', ['growth', 'building'], 0),
 'renewables': ('Renewable power', 6, L, ['electricity'], ['steel', 'glass'], 'Wind, water and solar power without fuel or pollution', ['environment'], 0),
 'massmedia': ('Mass media', 6, S, ['electronics', 'journals'], ['electronics', 'paper'], 'Consumer goods; influence x2', ['influence', 'recipe'], 0),
 'networks': ('Global networks', 6, S, ['electronics'], ['electronics', 'copper wire'], 'Teaching is instant between connected civilisations', ['learn'], 0),
 'datacentres': ('Data centres', 6, S, ['networks'], ['electronics', 'electricity'], 'Data; research x2', ['learn', 'recipe'], 0),
 'worldproject': ('World knowledge project', 6, S, ['datacentres', 'concrete'], ['data', 'electronics', 'concrete'], 'Completing it wins the Knowledge victory', ['victory'], 0),
}

EFFECTS = {'yield': 'Raise a yield', 'recipe': 'Unlock a recipe', 'building': 'Unlock a building',
           'fewer': 'Use fewer inputs or workers', 'storage': 'Store more, waste less', 'move': 'Move faster',
           'reveal': 'Reveal resources', 'land': 'Open new land', 'growth': 'Grow faster', 'learn': 'Learn faster',
           'influence': 'Spread influence', 'environment': 'Change the environment', 'victory': 'Win the game'}

# What the effects do in numbers, for the technologies whose step is built. Recipes, buildings, deposits and
# new things to gather are added from the tables that name the technology, so they are not repeated here.
FORAGED = ['berries', 'grapes', 'olives']
PARAMS = {
    'foraging': {'yield': {'resources': FORAGED, 'multiplier': 1.5}},
    'hunting': {'yield': {'resources': ['game'], 'multiplier': 1.5}},
    'baskets': {'storage': {'foodRoomMultiplier': 1.5, 'spoilageMultiplier': 1},
                'yield': {'resources': FORAGED + ['wild grain'], 'multiplier': 1.1}},
    'fire': {'storage': {'foodRoomMultiplier': 1, 'spoilageMultiplier': 0.75}},
    'hides': {'land': {'temperatures': ['cold']}},
    'story': {'learn': {'researchMultiplier': 1, 'teachingMultiplier': 1.5}, 'influence': {'multiplier': 1}},
    'slash': {'environment': {'steadySoil': False, 'clears': ['forest']}},
    'pottery': {'storage': {'foodRoomMultiplier': 2, 'spoilageMultiplier': 0.5}},
}
# "A technology is not offered before its effect works" (BUILD_PLAN.md). Steps add theirs.
OFFERED = ['foraging', 'hunting', 'fishing', 'baskets', 'flint', 'fire', 'hides', 'agri', 'prospect']


# ---------------------------------------------------------------- default numbers
# Placeholders for playtesting. Times are in game days; 1 day = 2 seconds at
# normal speed, so a 60-day year lasts 2 minutes.
#
# DEFAULTS holds the numbers, exactly as the game gets them. The sentences below
# are built from it, so TECH_TREE.md and the game can never disagree.
DEFAULTS = {
    'time': {'secondsPerDay': 2, 'daysPerSeason': 15, 'daysPerYear': 60,
             'speeds': {'slow': 0.5, 'normal': 1, 'fast': 2}},
    'people': {'foodPerDay': 0.4, 'foodWorkMultiplier': 1, 'workersPercent': 60, 'peoplePerHouse': 5, 'peopleInTents': 10,
               'growthPercentPerDay': 0.5,
               'growthByFoodGroups': [1.0, 1.15, 1.3], 'hungryDaysBeforeLoss': 5, 'hungerLossPercentPerDay': 1},
    # Compared in report 043. The first stays (decision of 2026-12-27), and `people` has it.
    'foodSettings': [{'id': 'eat_less', 'foodPerDay': 0.4, 'foodWorkMultiplier': 1},
                     {'id': 'eat_half', 'foodPerDay': 0.5, 'foodWorkMultiplier': 1},
                     {'id': 'gather_more', 'foodPerDay': 1, 'foodWorkMultiplier': 2.5}],
    # What is left of a day's work, and of what grows back, in the last season of the year.
    'winter': {'plantFoodMultiplier': 0.25, 'animalFoodMultiplier': 0.5, 'regrowthMultiplier': 0.5},
    'storage': {'storehouseHoldsOfEachGood': 200, 'placeHoldsOfEachGood': 50},
    'farmland': {'fertilityLossPercentPerDay': 0.1, 'fertilityRestPercentPerDay': 0.1},
    # Each `regions` large, hitting about so much of the land it can hit in a year. Days count from the first day
    # of the year; it strikes on one from `firstDay` to `lastDay`.
    'disasters': {
        'quietYears': 1, 'restYears': 2, 'warningDays': 5,
        'drought': {'percentPerYear': 10, 'regions': 50, 'firstDay': 30, 'lastDay': 30, 'days': 15, 'foodMultiplier': 0},
        'flood': {'percentPerYear': 8, 'regions': 10, 'firstDay': 5, 'lastDay': 11, 'days': 8, 'foodMultiplier': 0.5},
        'floodSoil': {'fertility': 1.25, 'days': 60}},
    'crafting': {'workersPerBuilding': 5, 'byHandTimeMultiplier': 4, 'halvedWorkersMultiplier': 0.5, 'guildInputsMultiplier': 0.75,
                 'factory': {'batchDays': 0.5, 'batchesPerMachine': 100, 'coalPerBatch': 1}},
    'construction': {'buildersPerBuilding': 5},
    'research': {'perPersonPerDay': 0.05, 'knowledgeGoodsPerDay': 1,
                 'taughtCostMultiplier': 0.5, 'signatureAfterTechnologies': 6},
    # `workPerRegion` is days of one person's work, and up to five work on a road. People lay one to a new place once food
    # there lasts `foodDaysFirst` days, as from then on both places share one store.
    'roads': {'stonePerRegion': 2, 'pavedCutStonePerRegion': 5, 'workPerRegion': 50, 'foodDaysFirst': 8},
    'gathering': {'regionsAround': 2},   # in steps on land from the regions a place covers
    # A place with more people than room takes one more region beside it (docs/SETTLEMENT_DESIGN.md). TIERS has how many
    # each tier can cover. The best region has the most `points`; the last two of them are taken off.
    'spreading': {
        'peoplePerRegion': 100, 'days': 10, 'regionsFromCentre': 2, 'crowdedGrowthMultiplier': 0.5, 'coveredLandMultiplier': 0.5,
        'points': {'ground': [{'terrain': t, 'points': p} for t, p in [('plains', 2), ('forest', 1), ('wetland', 1), ('desert', 1), ('tundra', 1)]],
                   'water': 1, 'touching': 1, 'ordered': 3, 'stepOut': 1, 'worked': 1}},
    # From the tribe on, a people claims the land in reach of its places. A claim grows by so much a day, and the land is
    # its own once it is `full`, so after 15 days where people work and after 30 elsewhere.
    'claims': {'full': 30, 'perDay': 1, 'workedPerDay': 2, 'orderedMultiplier': 2},
    'sight': {'ownedRegion': 1, 'settlement': 2, 'scout': 2},   # regions around it
    # One scout of a people is out at a time, and is home again within `tripDays`. `everyDays` counts from the day one sets
    # off to the day the next may. On Low nobody goes.
    'scouts': {'daysPerRegion': 2, 'daysPerMountain': 4, 'tripDays': 30, 'firstDay': 20, 'peopleAtHome': 10,
               'everyDays': {'normal': 60, 'high': 30}},
    # Who leaves to found a new place. They carry food for so many days after the way there, and walk as fast as scouts. With
    # Expansion on High they leave as soon as `peopleAtHome` stay behind, and otherwise once their village is crowded.
    # The next ones leave `everyDays` later at the earliest. A place is worth its `points` (docs/AI_DESIGN.md, section 9), and one point less for each region further away.
    'settlers': {'people': 10, 'peopleAtHome': 50, 'regionsApart': 4, 'mostDays': 20, 'everyDays': 60, 'foodDays': 15, 'foodKinds': 2,
                 'points': {'food': 2, 'wood': 1, 'water': 1, 'ordered': 3, 'farther': 1}},
    # How many places each stage of a people holds well (docs/STAGES_DESIGN.md). Those beyond it grow slower.
    'places': {'heldWell': {'band': 2, 'tribe': 5, 'chiefdom': 10, 'kingdom': 20, 'empire': 20}, 'farGrowthMultiplier': 0.5},
    'landmarksPerCity': 1,
}
# What people raise in a building instead of finding it, and the ground that building needs. Meat, wool, coal and
# the others come with the steps of their technologies.
RAISED_IN = {'grain': ('Farm', ['plains'])}
# deposit: (resources, % regrown per day, (smallest, largest) size in one region, the technology in TECH
# that shows it on the map). None: everybody sees it from the start.
DEPOSIT = {
    'Forest': (['wood'], 0.5, (1000, 1000), None), 'Game': (['game'], 1, (400, 400), None),
    'Fishing grounds': (['fish'], 1.5, (400, 400), None), 'Quarry': (['stone'], 0, (2000, 2000), None),
    'Ore vein': (['copper ore', 'gold', 'iron ore'], 0, (600, 1500), 'prospect'),
    'Tin vein': (['tin ore'], 0, (600, 600), 'prospect'),
    'Coal seam': (['coal'], 0, (3000, 3000), 'geology'), 'Oil field': (['oil'], 0, (3000, 3000), 'oil'),
}


def lies(percent, ground=None, climate=None, beside=None, patches=False, apart=0, overseas=False):
    """One kind of place where a resource lies: `percent` of the regions that fit have it.

    ground: the region's main ground is one of these; with `patches`, a small patch is enough.
    climate, beside: its temperature is one of these, and it touches one of these.
    apart: two regions with it are at least this many steps from each other, for rare ones.
    overseas: only on the land across the ocean."""
    words = lambda text: text.split(', ') if text else None
    return {'percent': percent, 'ground': words(ground), 'temperatures': words(climate), 'beside': words(beside),
            'patches': patches, 'apart': apart, 'overseas': overseas}


# Where the map generator puts each resource. The first way that fits and has luck counts.
PLACES = {
    'wood': [lies(100, 'forest', patches=True)], 'stone': [lies(100, 'hills, mountain', patches=True)],
    'clay': [lies(80, 'wetland'), lies(50, beside='river')], 'reeds': [lies(100, 'wetland'), lies(30, beside='river')],
    'sand': [lies(100, 'desert'), lies(40, beside='coast')],
    'dye plants': [lies(10, 'forest'), lies(10, 'plains', 'warm, tropical')],
    'berries': [lies(40, 'forest, plains', patches=True)], 'game': [lies(50, 'forest, hills', patches=True)],
    'wild grain': [lies(50, 'plains', patches=True)],
    'olives': [lies(50, 'hills', 'warm')], 'grapes': [lies(50, 'hills', 'warm')],
    'fish': [lies(80, beside='coast, lake'), lies(40, beside='river')],
    'copper ore': [lies(20, 'hills')], 'iron ore': [lies(25, 'hills')], 'coal': [lies(15, 'hills')],
    'tin ore': [lies(12, 'mountain', apart=3)], 'gold': [lies(6, 'mountain', apart=3), lies(1, beside='river', apart=3)],
    'salt': [lies(10, beside='coast'), lies(20, 'desert')], 'oil': [lies(8, 'desert'), lies(0.5, 'sea')],
    'horses': [lies(10, 'plains')], 'amber': [lies(20, climate='cold', beside='coast')],
    'marble': [lies(10, 'hills, mountain')], 'herbs': [lies(8, 'forest, hills')],
    'spices': [lies(12, 'plains, forest, wetland', 'tropical')], 'silk': [lies(30, 'forest', 'warm')],
    'potatoes and maize': [lies(50, 'plains, forest, hills, wetland', overseas=True)],
    'sugar': [lies(40, 'plains, forest, wetland', 'warm, tropical', overseas=True)],
    'cotton': [lies(50, 'plains', 'warm, tropical', patches=True, overseas=True)],
    'coffee': [lies(50, 'hills', 'warm, tropical', overseas=True)],
}
# These come from farms, pastures and hunting, so they lie nowhere.
MADE_BY_PEOPLE = ['grain', 'meat', 'milk', 'wool', 'hides']
LAND_WORDS = {'ground': ['plains', 'forest', 'hills', 'mountain', 'desert', 'wetland', 'tundra', 'sea'],
              'temperatures': ['cold', 'mild', 'warm', 'tropical'], 'beside': ['coast', 'river', 'lake']}

BATCH_OUTPUT = {'charcoal': 2}                      # every other recipe makes 1
# Can also be made without their building, slowly, once their technology is known. Without this
# the first buildings of an era could never be paid for: a brickworks costs bricks.
BY_HAND = ['bricks', 'planks', 'cut stone', 'iron']
BATCH_DAYS = [2, 2, 1.5, 1.5, 1, None, None]        # per era; None: no number decided
KNOWLEDGE = {'clay tablets': 2, 'scrolls': 3, 'books': 5, 'printed books': 8, 'journals': 12, 'data': 20}
MILL_WORKERS, OTHER_WORKERS = 2, 1

_P, _S, _C, _R, _W = (DEFAULTS[k] for k in ('people', 'storage', 'crafting', 'research', 'winter'))
_D = DEFAULTS['disasters']
_SEASONS = ('spring', 'summer', 'autumn', 'winter')
_LEFT = {0: 'no', 0.5: 'half the'}
TIME = DEFAULTS['time']
_FOOD_SETTINGS = '; '.join(f"eat {s['foodPerDay']}" + (f" and all food work brings {s['foodWorkMultiplier']} times as much" if s['foodWorkMultiplier'] != 1 else '')
                          for s in DEFAULTS['foodSettings'][1:])
PEOPLE = [
    ('Food eaten', f"{_P['foodPerDay']} food per person per day, from any food group. Also compared in report 043: {_FOOD_SETTINGS}"),
    ('Workers', f"{_P['workersPercent']}% of the population works; the rest are children and elders"),
    ('Housing', f"Each house holds {_P['peoplePerHouse']} people, and the tents of a new camp {_P['peopleInTents']}; growth stops when they are full"),
    ('Growth', f"{_P['growthPercentPerDay']}% of the population per day when fed and housed (about 5 years from camp to village)"),
    ('Varied diet', '1 food group: growth x{}; 2 groups: x{} and happier; 3 groups: x{} and happier still'.format(*_P['growthByFoodGroups'])),
    ('Hunger', f"Without food, growth stops at once; after {_P['hungryDaysBeforeLoss']} hungry days, {_P['hungerLossPercentPerDay']}% of people leave or die each day"),
    ('Winter', f"The last season. Berries, grain and fruit bring {_W['plantFoodMultiplier']:.0%}, hunting, fishing and herds {_W['animalFoodMultiplier']:.0%}, and deposits regrow at {_W['regrowthMultiplier']:.0%}. Other work is the same all year"),
    ('Storage', f"A storehouse holds {_S['storehouseHoldsOfEachGood']} of each good, a place without one {_S['placeHoldsOfEachGood']}; pottery doubles food storage, baskets add {PARAMS['baskets']['storage']['foodRoomMultiplier'] - 1:.0%}"),
    ('Drought', f"Strikes about {_D['drought']['regions']} regions at once, on the first day of {_SEASONS[_D['drought']['firstDay'] // 15]}, for {_D['drought']['days']} days. The land gives {_LEFT[_D['drought']['foodMultiplier']]} food"),
    ('Flood', f"Strikes about {_D['flood']['regions']} regions along a river in {_SEASONS[_D['flood']['firstDay'] // 15]}, for {_D['flood']['days']} days. The land gives {_LEFT[_D['flood']['foodMultiplier']]} food, and afterwards its farms have {_D['floodSoil']['fertility'] - 1:.0%} more fertility, which fades over {_D['floodSoil']['days']} days"),
    ('How often', f"In a year, droughts hit about {_D['drought']['percentPerYear']}% of the land and floods {_D['flood']['percentPerYear']}% of the land beside rivers, so a place has a bad year about every 5 years. None comes in the first {_D['quietYears'] * 60} days, and land that was hit is spared for {_D['restYears']} years"),
    ('Warning', f"People can tell {_D['warningDays']} days before"),
]
# raw resource: units gathered per worker per day, before tools
YIELD = {
 'wood': 1.0, 'stone': 0.6, 'clay': 0.8, 'reeds': 1.0, 'hides': 0.2, 'sand': 1.0, 'dye plants': 0.5,
 'berries': 1.2, 'game': 0.8, 'wild grain': 0.6, 'olives': 1.0, 'grapes': 1.0, 'fish': 1.0, 'grain': 2.0,
 'copper ore': 0.5, 'tin ore': 0.3, 'gold': 0.2, 'iron ore': 0.5, 'meat': 1.0, 'milk': 1.0, 'wool': 0.6,
 'salt': 0.6, 'coal': 0.8, 'potatoes and maize': 2.5, 'sugar': 0.8, 'cotton': 0.8, 'coffee': 0.6, 'oil': 1.0,
 'horses': None, 'amber': None, 'marble': None, 'herbs': None, 'spices': None, 'silk': None,   # not decided
}
# What comes along with something else, in the proportion of their two yields: 0.2 hides for every 0.8 game.
COMES_WITH = {'hides': 'game'}
DEPOSITS = [
    ('Forest', f"{DEPOSIT['Forest'][2][0]:,} wood. Regrows {DEPOSIT['Forest'][1]}% of its size per day; cut faster than that and it shrinks"),
    ('Game', f"{DEPOSIT['Game'][2][0]:,} game. Regrows {DEPOSIT['Game'][1]}% per day"),
    ('Fishing grounds', f"{DEPOSIT['Fishing grounds'][2][0]:,} fish. Regrow {DEPOSIT['Fishing grounds'][1]}% per day"),
    ('Quarry', f"{DEPOSIT['Quarry'][2][0]:,} stone, does not regrow"),
    ('Ore vein', '{:,}–{:,} ore, does not regrow. Tin veins are the smallest: always {:,}. Hidden until Prospecting'.format(*DEPOSIT['Ore vein'][2], DEPOSIT['Tin vein'][2][0])),
    ('Farmland', f"Loses {DEFAULTS['farmland']['fertilityLossPercentPerDay']}% fertility per day farmed; recovers {DEFAULTS['farmland']['fertilityRestPercentPerDay']}% per day when rested, or stays steady with crop rotation"),
    ('Coal seam, oil field', f"{DEPOSIT['Coal seam'][2][0]:,} units, does not regrow. Coal is hidden until Geology, oil until Oil drilling"),
]
SIGHT = [
    ('Land a people holds', f"{DEFAULTS['sight']['ownedRegion']} region past its border"),
    ('A settlement', f"{DEFAULTS['sight']['settlement']} regions around every region it covers"),
    ('A scout', f"{DEFAULTS['sight']['scout']} regions around it"),
]
CRAFT = [
    ('Batch', f"One worker in a building makes one batch, giving 1 unit (charcoal gives {BATCH_OUTPUT['charcoal']})"),
    ('Batch time', f'Stone and Bronze: {BATCH_DAYS[0]} days; Iron and Medieval: {BATCH_DAYS[2]} days; Renaissance: {BATCH_DAYS[4]} day'),
    ('By hand', f"Once their technology is known, {', '.join(BY_HAND[:-1])} and {BY_HAND[-1]} can also be made without the building, from the same materials, but a batch takes {_C['byHandTimeMultiplier']} times as long"),
    ('Water mills, steam', 'Half the workers for the same output'),
    ('Factories', 'A batch every {batchDays} days with no workers, using 1 machine per {batchesPerMachine} batches and {coalPerBatch} coal per batch'.format(**_C['factory'])),
    ('Guilds', f"Every recipe uses {1 - _C['guildInputsMultiplier']:.0%} fewer inputs (rounded down, never below 1)"),
]
SPOIL = [  # food, % lost per day, the goods it covers
    ('Meat, game, fish', 3, ['meat', 'game', 'fish']), ('Milk', 4, ['milk']),
    ('Berries and fruit', 2, ['berries', 'olives', 'grapes']), ('Bread', 2, ['bread']),
    ('Grain, flour', 0.5, ['wild grain', 'grain', 'flour']), ('Smoked food', 0.5, ['smoked food']),
    ('Cheese', 0.3, ['cheese']), ('Salted food, olive oil, wine, beer', 0.1, ['salted food', 'olive oil', 'wine', 'beer']),
    ('Canned food', 0, ['canned food']),
]
# Made goods that people eat, in the food groups of GAME_VISION.md ("Resources").
FOOD_GOODS = {
    'flour': 'staple', 'bread': 'staple', 'smoked food': 'protein', 'cheese': 'protein', 'salted food': 'protein',
    'olive oil': 'extras', 'wine': 'extras', 'beer': 'extras',
}
TOOLS = [  # tier, work multiplier, lifetime in days
    ('None', 1.0, None), ('Flint', 1.25, 30), ('Bronze', 1.5, 45), ('Iron', 1.8, 60), ('Steel', 2.1, 90),
    ('Precision', 2.4, 120), ('Electronics', 3.0, 180),
]
TOOL_GOODS = [None, 'flint tools', 'bronze tools', 'iron tools', 'steel tools', 'precision tools', 'electronics']
LEARNING_ROLE = 1.5
RESEARCH = [
    ('Base research', f"{_R['perPersonPerDay']} per person per day"),
    ('Learning role', f'+{LEARNING_ROLE - 1:.0%} research in that settlement'),
    ('Knowledge goods', 'A research building uses {} knowledge good per day (tablets, scrolls, books, printed books, journals or data) for +{}, +{}, +{}, +{}, +{} or +{} research'.format(_R['knowledgeGoodsPerDay'], *KNOWLEDGE.values())),
    ('Research boosts', 'Technologies such as Writing (+50%) and Universities (x2) multiply the total'),
    ('Teaching', 'A technology costs half as much research when a neighbour teaches it'),
]
BUILD = [  # era of the building's unlocking technology: materials, days of one person's work
    ('Stone', '20 wood', 5), ('Bronze', '30 wood, 15 bricks', 8), ('Iron', '20 planks, 20 cut stone', 10),
    ('Medieval', '30 planks, 30 cut stone', 12), ('Renaissance', '30 planks, 30 cut stone, 10 glass', 12),
    ('Industrial', '20 steel beams, 30 cement', 15), ('Modern', '40 concrete, 10 steel beams, 10 electronics', 15),
]
# building: (unlocked by, era it can first be built, [(from era, materials)], days of one person's work)
GENERAL_BUILDINGS = {
    'House': (None, 0, [(0, '10 wood'), (1, '10 bricks')], 3),
    'Storehouse': (None, 0, [(0, '20 wood')], 5),
    'Market': ('bricks', 1, [(1, '30 bricks or planks')], 10),
    'Landmark': ('glass', 3, [(3, '150 cut stone, 40 glass')], 40),
}
# Where food and materials are raised or dug: (unlocked by, materials, days, workers). Decided 2026-12-30.
LAND_BUILDINGS = {
    'Farm': ('agri', '20 wood', 5, OTHER_WORKERS),
    'Pasture': ('domestic', '30 wood', 8, OTHER_WORKERS),
    'Plantation': ('plantations', '30 planks', 12, OTHER_WORKERS),
    'Coal mine': ('coal', '30 planks, 30 cut stone', 12, MILL_WORKERS),
}
_G = GENERAL_BUILDINGS
BUILD_RULES = [
    ('Workers', f"Each building needs {OTHER_WORKERS} worker to run ({MILL_WORKERS} for mines and mills), except buildings that run without workers. Up to {DEFAULTS['crafting']['workersPerBuilding']} can work in one, farms too"),
    ('Builders', f"Days to build are days of one person's work, before tools. Up to {DEFAULTS['construction']['buildersPerBuilding']} people build one building together, so five finish a storehouse in a day. The materials are set aside when the work begins"),
    ('Upkeep', 'None in the first four eras; from the Industrial era, factories and power plants use their fuel'),
    ('Houses', f"{_G['House'][2][0][1]} (bricks from the Bronze era); {_G['House'][3]} days; hold {_P['peoplePerHouse']} people"),
    ('Storehouse', f"{_G['Storehouse'][2][0][1]}; {_G['Storehouse'][3]} days; holds {_S['storehouseHoldsOfEachGood']} of each good"),
    ('Market', f"{_G['Market'][2][0][1]}; {_G['Market'][3]} days"),
    ('Landmark', f"{_G['Landmark'][2][0][1]}; {_G['Landmark'][3]} days; one per city"),
    *[(name, f"{cost}; {days} days") for name, (_, cost, days, _) in LAND_BUILDINGS.items()],
    ('Roads', f"{DEFAULTS['roads']['stonePerRegion']} stone and {DEFAULTS['roads']['workPerRegion']} days of one person's work per region crossed; paved roads {DEFAULTS['roads']['pavedCutStonePerRegion']} cut stone per region"),
]
ERA_COST = [30, 80, 160, 300, 500, 800, 1200]   # research for a first-column technology
NEED_QTY = [10, 20, 30, 40, 50, 60, 80]          # units of each listed good to experiment
PROJECT_TIMES = 3                                # a great project costs this many times its era's base and goods


# What a place needs to become each tier, and how many roles it has from then on. A city needs landmarks, so it
# joins with the step that builds them. `regions` are the most it can cover, and `claimReach`
# is how far around them its claims reach. `foodDays` is one season. `besideOwned` are
# regions next to it.
TIERS = {
    'Camp': {'people': 10, 'regions': 1, 'claimReach': 0, 'buildings': [], 'foodDays': 0, 'besideOwned': 0, 'era': None, 'roles': 0},
    'Village': {'people': 50, 'regions': 2, 'claimReach': 1, 'buildings': ['Storehouse'], 'foodDays': TIME['daysPerSeason'], 'besideOwned': 0, 'era': None, 'roles': 1},
    'Town': {'people': 150, 'regions': 4, 'claimReach': 2, 'buildings': ['Market'], 'foodDays': 0, 'besideOwned': 1, 'era': 1, 'roles': 2},
}
# What a place is good at. `work` is how much more its people bring home of `gathers`. `land`: how much each kind of
# ground near it speaks for the role, next to the others. Plains lie around almost every start, and the others count
# for more, so that not every place farms.
ROLE_CHANGE_DAYS = TIME['daysPerYear']
ROLES = {
    'Farming': {'gathers': [r for r, v in RAW.items() if v[0].startswith('Food')], 'work': 1.25, 'building': 1, 'growth': 1.25, 'research': 1,
                'land': {'plains': 1}, 'rivers': 0.1, 'technology': 'agri'},
    'Learning': {'gathers': [], 'work': 1, 'building': 1, 'growth': 1, 'research': LEARNING_ROLE,
                 'land': {}, 'rivers': 0, 'technology': None},
    'Mining': {'gathers': ['stone', 'copper ore', 'tin ore', 'iron ore', 'gold'], 'work': 1.25, 'building': 1, 'growth': 1, 'research': 1,
               'land': {'hills': 3, 'mountain': 3}, 'rivers': 0, 'technology': None},
    'Timber': {'gathers': ['wood'], 'work': 1.25, 'building': 1.25, 'growth': 1, 'research': 1,
               'land': {'forest': 2}, 'rivers': 0, 'technology': None},
}


def era_depth(t):
    same = [p for p in TECH[t][3] if TECH[p][1] == TECH[t][1]]
    return 1 + max(era_depth(p) for p in same) if same else 0


def is_project(t):
    return 'victory' in TECH[t][6]


def cost(t):
    if is_project(t): return PROJECT_TIMES * ERA_COST[TECH[t][1]]
    v = ERA_COST[TECH[t][1]] * (1 + 0.1 * era_depth(t)) * (1.5 if TECH[t][7] else 1)
    return int(round(v / 5) * 5)


def need_qty(t):
    return NEED_QTY[TECH[t][1]] * (PROJECT_TIMES if is_project(t) else 1)


def need_text(t):
    q = need_qty(t)
    return ', '.join(n.lstrip('*') if n.startswith('*') else f'{n} {q}' for n in TECH[t][4]) or '—'


def closure(t):
    out, todo = set(), [t]
    while todo:
        x = todo.pop()
        if x not in out:
            out.add(x); todo += TECH[x][3]
    return out


def available(techs):
    have = {r for r, v in RAW.items() if v[2] is None or v[2] in techs}
    have |= {g for g, v in GOODS.items() if v[2] in techs}
    return have


def validate():
    errs = []
    for t, (name, era, br, pre, needs, eff, types, sig) in TECH.items():
        for p in pre:
            if p not in TECH: errs.append(f'{t}: unknown prereq {p}')
            elif TECH[p][1] > era: errs.append(f'{t}: prereq {p} is in a later era')
        for ty in types:
            if ty not in EFFECTS: errs.append(f'{t}: unknown effect {ty}')
        before = closure(t) - {t}
        have = available(before)
        for n in needs:
            if n.startswith('*'): continue
            if n not in RAW and n not in GOODS: errs.append(f'{t}: unknown need {n}')
            elif n not in have: errs.append(f'{t}: needs {n}, not available from its prerequisites')
    for g, (inp, b, by, _) in GOODS.items():
        if by not in TECH: errs.append(f'good {g}: unknown tech {by}')
    for r, v in RAW.items():
        if r not in YIELD: errs.append(f'raw {r}: no default yield')
        if v[2] and v[2] not in TECH: errs.append(f'raw {r}: unknown tech {v[2]}')
    for r in RAW:
        if r in COMES_WITH and COMES_WITH[r] not in RAW: errs.append(f'raw {r}: comes with unknown {COMES_WITH[r]}')
        if (r in PLACES) == (r in MADE_BY_PEOPLE): errs.append(f'raw {r}: must be in PLACES or in MADE_BY_PEOPLE')
    for r, ways in PLACES.items():
        if r not in RAW: errs.append(f'places: unknown resource {r}')
        for way in ways:
            for field, known in LAND_WORDS.items():
                errs += [f'places of {r}: unknown word {w}' for w in way[field] or [] if w not in known]
    paths = json.loads((Path(__file__).resolve().parent / 'paths.json').read_text(encoding='utf-8'))
    for row in paths['resources']:
        if RAW.get(row['name'].lower(), (None, None))[1] != row['found']:
            errs.append(f"paths.json: {row['name']} is not here, or is found somewhere else")
    for t, params in PARAMS.items():
        errs += [f'{t}: numbers for {ty}, which is not one of its effects' for ty in params if t not in TECH or ty not in TECH[t][6]]
    errs += [f'offered: unknown technology {t}' for t in OFFERED if t not in TECH]
    for g in BY_HAND:
        if g not in GOODS: errs.append(f'by hand: unknown good {g}')
    # every good is used by something (input, need) or has a purpose
    for e in range(len(ERAS)):
        sig = [t for t, v in TECH.items() if v[1] == e and v[7]]
        if e > 0 and len(sig) != 1: errs.append(f'era {ERAS[e]}: {len(sig)} signature techs')
        if e > 0:
            # signature must be reachable using only earlier-era techs
            for p in closure(sig[0]) - {sig[0]}:
                if TECH[p][1] >= e: errs.append(f'{sig[0]}: depends on same-era {p}')
    return errs


# ---------------------------------------------------------------- data for the game
SCHEMA_VERSION = 13
# Needs that are a place, not a good.
LAND_NEEDS = {'*a region on another continent': None, '*a warm region on another continent': 'warm'}


def slug(name):
    """The id of a name: "Knapper's hut" is knappers_hut. Renaming something changes its id."""
    return re.sub(r'[^a-z0-9]+', '_', name.lower().replace("'", '')).strip('_')


def building_id(name):
    return slug(name.split(',')[0])


def foods():
    return [r for r, v in RAW.items() if v[0].startswith('Food')] + list(FOOD_GOODS)


def material(name):
    if name not in RAW and name not in GOODS:
        raise ValueError(f'unknown good "{name}"')
    return slug(name)


def parse_ingredient(text):
    """'cotton or wool x2' is 2 of either; 'machines (wear)' is used up slowly."""
    m = re.fullmatch(r'(.+?)(?: x([1-9]\d*))?( \(wear\))?', text.strip())
    if not m: raise ValueError(f'cannot read "{text}"')
    names = foods() if m[1] == 'any food' else m[1].split(' or ')
    return {'goods': sorted(material(n) for n in names), 'qty': int(m[2] or 1), 'wears': bool(m[3])}


def parse_recipe(text):
    """The ways to make one batch. ', or ' starts another way; 'none with X' needs no goods once X is known."""
    ways = []
    for part in text.split(', or '):
        free = re.fullmatch(r'none with (\w+)', part)
        if free:
            if free[1] not in TECH: raise ValueError(f'unknown technology "{free[1]}"')
            ways.append({'technology': slug(TECH[free[1]][0]), 'inputs': []})
        else:
            ways.append({'technology': None, 'inputs': [parse_ingredient(i) for i in part.split(',')]})
    return ways


def parse_cost(text):
    """'30 wood, 15 bricks', or '30 bricks or planks' for 30 of either."""
    out = []
    for part in text.split(', '):
        m = re.fullmatch(r'([1-9]\d*) (.+)', part)
        if not m: raise ValueError(f'cannot read "{part}"')
        out.append({'goods': sorted(material(n) for n in m[2].split(' or ')), 'qty': int(m[1])})
    return out


def by_id(rows):
    rows = sorted(rows, key=lambda r: r['id'])
    for a, b in zip(rows, rows[1:]):
        if a['id'] == b['id']: raise ValueError(f"two rows share the id {a['id']}")
    return rows


def export_buildings(era_ids):
    rows = []
    for name in dict.fromkeys(v[1] for v in GOODS.values()):
        made = [g for g, v in GOODS.items() if v[1] == name]
        first = min((GOODS[g][2] for g in made), key=lambda t: TECH[t][1])
        era = TECH[first][1]
        _, cost_text, days = BUILD[era]
        rows.append({'id': building_id(name), 'name': name, 'era': era_ids[era], 'technology': slug(TECH[first][0]),
                     'costs': [{'fromEra': era_ids[era], 'materials': parse_cost(cost_text)}], 'days': days,
                     'workers': MILL_WORKERS if re.search(r'mill\b', name.lower()) else OTHER_WORKERS,
                     'recipes': sorted(slug(g) for g in made)})
    for name, (tech, era, costs, days) in GENERAL_BUILDINGS.items():
        rows.append({'id': building_id(name), 'name': name, 'era': era_ids[era],
                     'technology': slug(TECH[tech][0]) if tech else None,
                     'costs': [{'fromEra': era_ids[e], 'materials': parse_cost(c)} for e, c in costs], 'days': days,
                     'workers': None, 'recipes': []})
    for name, (tech, cost_text, days, workers) in LAND_BUILDINGS.items():
        era = era_ids[TECH[tech][1]]
        rows.append({'id': building_id(name), 'name': name, 'era': era, 'technology': slug(TECH[tech][0]),
                     'costs': [{'fromEra': era, 'materials': parse_cost(cost_text)}], 'days': days,
                     'workers': workers, 'recipes': []})
    return by_id(rows)


def export_effects(t):
    """The effects of a technology with their numbers. Those of a step that is not built yet have none."""
    own = {
        'recipe': {'recipes': sorted(slug(g) for g, v in GOODS.items() if v[2] == t)},
        'building': {'buildings': sorted({building_id(v[1]) for v in GOODS.values() if v[2] == t}
                                         | {building_id(b) for b, v in [*GENERAL_BUILDINGS.items(), *LAND_BUILDINGS.items()] if v[0] == t})},
        'reveal': {'deposits': sorted(slug(d) for d, v in DEPOSIT.items() if v[3] == t)},
        'land': {'resources': sorted(slug(r) for r, v in RAW.items() if v[2] == t), 'temperatures': []},
    }
    if t not in PARAMS and TECH[t][1] > 0: return []
    rows = []
    for ty in TECH[t][6]:
        row = {**own.get(ty, {}), **PARAMS.get(t, {}).get(ty, {})}
        if 'resources' in row: row['resources'] = sorted(slug(r) for r in row['resources'])
        rows.append({'type': ty, **row})
    return rows


def export_technologies(era_ids):
    rows = []
    for t, (name, era, branch, pre, needs, effect, types, sig) in TECH.items():
        land = [n for n in needs if n.startswith('*')]
        rows.append({'id': slug(name), 'name': name, 'era': era_ids[era], 'branch': slug(branch), 'signature': bool(sig),
                     'requires': sorted(slug(TECH[p][0]) for p in pre), 'research': cost(t),
                     'needs': [{'good': material(n), 'qty': need_qty(t)} for n in needs if n not in land],
                     'needsRegion': {'continent': 'another', 'climate': LAND_NEEDS[land[0]]} if land else None,
                     'effectTypes': types, 'effect': effect, 'effects': export_effects(t), 'offered': t in OFFERED})
    return by_id(rows)


def game_data():
    """Everything the game loads. Tables are sorted by id, except eras and tools, which keep their order."""
    era_ids = [slug(e) for e in ERAS]
    spoils = {g: pct for _, pct, goods in SPOIL for g in goods}
    kind = lambda group: slug(group.split(':')[0])
    food = lambda group: slug(group.split(':')[1]) if ':' in group else None
    signature = lambda e: next((slug(v[0]) for v in TECH.values() if v[1] == e and v[7]), None)
    return {
        'schemaVersion': SCHEMA_VERSION,
        'eras': [{'id': era_ids[e], 'name': name, 'order': e, 'signature': signature(e), 'researchCost': ERA_COST[e],
                  'neededGoodQty': NEED_QTY[e], 'batchDays': BATCH_DAYS[e]} for e, name in enumerate(ERAS)],
        'resources': by_id({'id': slug(r), 'name': r.capitalize(), 'group': kind(g), 'food': food(g), 'found': where,
                            'technology': slug(TECH[by][0]) if by else None, 'perWorkerPerDay': YIELD[r],
                            'spoilsPercentPerDay': spoils.get(r),
                            'comesWith': material(COMES_WITH[r]) if r in COMES_WITH else None,
                            'raisedIn': {'building': building_id(RAISED_IN[r][0]), 'ground': RAISED_IN[r][1]} if r in RAISED_IN else None, 'places': PLACES.get(r, [])} for r, (g, where, by) in RAW.items()),
        'goods': by_id({'id': slug(g), 'name': g.capitalize(), 'food': FOOD_GOODS.get(g), 'purpose': v[3],
                        'spoilsPercentPerDay': spoils.get(g)} for g, v in GOODS.items()),
        'recipes': by_id({'id': slug(g), 'makes': slug(g), 'qty': BATCH_OUTPUT.get(g, 1), 'building': building_id(b),
                          'technology': slug(TECH[by][0]), 'byHand': g in BY_HAND, 'ways': parse_recipe(inp)} for g, (inp, b, by, _) in GOODS.items()),
        'buildings': export_buildings(era_ids),
        'technologies': export_technologies(era_ids),
        'effectTypes': by_id({'id': e, 'name': name} for e, name in EFFECTS.items()),
        'deposits': by_id({'id': slug(d), 'name': d, 'resources': sorted(material(r) for r in res), 'regrowsPercentPerDay': grow,
                           'size': {'min': size[0], 'max': size[1]}, 'revealedBy': slug(TECH[by][0]) if by else None}
                          for d, (res, grow, size, by) in DEPOSIT.items()),
        'tools': [{'id': slug(tier), 'good': slug(good) if good else None, 'workMultiplier': mult, 'lifetimeDays': days}
                  for (tier, mult, days), good in zip(TOOLS, TOOL_GOODS, strict=True)],
        'knowledgeGoods': by_id({'id': material(g), 'researchPerDay': r} for g, r in KNOWLEDGE.items()),
        'tiers': [{**row, 'id': slug(name), 'name': name, 'buildings': [building_id(b) for b in row['buildings']],
                   'era': None if row['era'] is None else era_ids[row['era']]} for name, row in TIERS.items()],
        'roles': by_id({**row, 'id': slug(name), 'name': name, 'gathers': sorted(slug(r) for r in row['gathers']),
                        'land': [{'terrain': t, 'counts': c} for t, c in sorted(row['land'].items())],
                        'technology': slug(TECH[row['technology']][0]) if row['technology'] else None} for name, row in ROLES.items()),
        'defaults': {**DEFAULTS, 'roleChangeDays': ROLE_CHANGE_DAYS},
    }


def place_text(way):
    """One way of PLACES in words, such as "50% beside a river"."""
    either = lambda words: ' or '.join(words)
    parts = [f"{way['percent']}% of {' '.join([either(way['temperatures'])] if way['temperatures'] else [])}".rstrip()]
    parts.append(either(way['ground']) if way['ground'] else 'land')
    if way['patches']: parts.append('(also as a patch)')
    if way['beside']: parts.append(f"beside a {either(way['beside'])}")
    if way['overseas']: parts.append('across the ocean')
    text = ' '.join(parts)
    return text + (f", at least {way['apart']} regions apart" if way['apart'] else '')


def tier_text(t):
    parts = [f'a {b.lower()}' for b in t['buildings']]
    if t['foodDays']: parts.append(f"food for {t['foodDays']} days")
    if t['besideOwned']: parts.append(f"{t['besideOwned']} claimed region beside it")
    if t['era'] is not None: parts.append(f"a technology of the {ERAS[t['era']]} era or later")
    return ', '.join(parts) or '—'


def spread_text():
    s = DEFAULTS['spreading']
    p = s['points']
    ground = ', '.join(f"{g['terrain']} {g['points']}" for g in p['ground'])
    return (f"One region has room for {s['peoplePerRegion']} people. A place with more takes the best free region beside it in {s['days']} days, "
            f"at most {s['regionsFromCentre']} regions from its centre and never water or mountains. Points: {ground}; a river or the coast {p['water']}; "
            f"{p['touching']} for each region of the place it touches; {p['ordered']} toward an order; {p['stepOut']} less for a step further out; "
            f"{p['worked']} less where people farm or cut wood. With nowhere to go it is crowded and grows {s['crowdedGrowthMultiplier']} times as fast. "
            f"Fields and forest it covers give {s['coveredLandMultiplier']} times as much.")


def claim_text():
    c = DEFAULTS['claims']
    return ('A band holds only the regions it stands on. From the tribe on, the land in reach of its places becomes its own: '
            f"after {c['full'] // c['workedPerDay']} days where its people gather or farm, and after {c['full'] // c['perDay']} days elsewhere, "
            f"{c['orderedMultiplier']} times as fast toward an order. Never water, land it does not see, or land that somebody holds. "
            'Where two peoples claim the same land, it is nobody\'s until that is settled.')


def scout_text():
    s = DEFAULTS['scouts']
    return (f"With Exploration on Normal a scout sets off every {s['everyDays']['normal']} days, on High every {s['everyDays']['high']} days, and on Low never. "
            f"The first one goes after {s['firstDay']} days. Scouts go only from a place with at least {s['peopleAtHome']} people where nothing is in danger, "
            f"and a people has one on the way at a time. They cross a region in {s['daysPerRegion']} days and a mountain in {s['daysPerMountain']}, go only over land, "
            f"and are home again within {s['tripDays']} days. Until then their home has one worker fewer.")


def settler_text():
    s, r, p, h = DEFAULTS['settlers'], DEFAULTS['roads'], DEFAULTS['settlers']['points'], DEFAULTS['places']
    return (f"{s['people']} people leave a village to found a new place, with food for the way and {s['foodDays']} days more: with Expansion on High as soon as "
            f"{s['peopleAtHome']} stay behind, and otherwise when the village is crowded. Nobody leaves while food is in danger, and a people sends "
            f"one group in {s['everyDays']} days at most. They go to known, free land within {s['mostDays']} days on foot, at least {s['regionsApart']} regions from the centre "
            f"of their people's other places, where they can gather at least {s['foodKinds']} kinds of food. Never to mountains, and to cold land only with Hide working. "
            f"Points: enough food {p['food']}, wood {p['wood']}, a river or the coast {p['water']}, toward an order {p['ordered']}, and {p['farther']} less for each region "
            f"further away. Once the new place feeds itself and has food for {r['foodDaysFirst']} days, people lay a road to it: {r['workPerRegion']} days of one person's work for each region.\n\n"
            'Each stage of a people holds so many places well: ' + ', '.join(f'{k} {v}' for k, v in h['heldWell'].items()) + '. '
            f"The places beyond that, furthest from the first home, grow {h['farGrowthMultiplier']} times as fast, and only High makes people found them by themselves.")


def role_text(r):
    more = lambda x: f'+{x - 1:.0%}'
    what = 'food' if 'berries' in r['gathers'] else 'wood' if r['gathers'] == ['wood'] else 'stone and ores'
    parts = [f"{more(r['work'])} {what} from the same work"] if r['gathers'] else []
    parts += [f'{more(r[key])} {word}' for key, word in [('building', 'building speed'), ('growth', 'births'), ('research', 'research')] if r[key] != 1]
    return ', '.join(parts)


def role_land(r):
    parts = [f'{t} x{c}' for t, c in r['land'].items()] + ([f"rivers x{r['rivers']}"] if r['rivers'] else [])
    return ', '.join(parts) or 'Any'


def numbers_md():
    o = ['## Default numbers\n',
         'Starting values for balancing. Time is in game days: one day lasts '
         f"{TIME['secondsPerDay']} seconds at normal speed, a season is {TIME['daysPerSeason']} days "
         f"and a year is {TIME['daysPerYear']} days (2 minutes). Game speeds: {', '.join(f'{k} x{v}' for k, v in TIME['speeds'].items())}.\n",
         '### People\n', '| Rule | Default |\n| --- | --- |']
    o += [f'| {a} | {b} |' for a, b in PEOPLE]
    o += ['', '### Gathering\n', 'Units gathered per worker per day, before the tool multiplier.\n',
          '| Resource | Per worker per day |\n| --- | --- |']
    o += [f"| {r.capitalize()} | {'not decided' if YIELD[r] is None else YIELD[r]}{f', brought along by whoever gathers {COMES_WITH[r]}' if r in COMES_WITH else ''} |" for r in RAW]
    o += ['', f"People gather on the regions their place covers and on land up to {DEFAULTS['gathering']['regionsAround']} regions around it, as long as no other people or place holds it."]
    o += ['', '### Where resources lie\n', 'How many of the regions that fit have the resource. Patches count where it says so; '
          'otherwise the main ground of the region decides.\n', '| Resource | Regions |\n| --- | --- |']
    o += [f"| {r.capitalize()} | {'; '.join(map(place_text, ways))} |" for r, ways in PLACES.items()]
    o += [f"| {', '.join(MADE_BY_PEOPLE).capitalize()} | Made by people, so nowhere on a new map |"]
    o += ['', '### Deposits and land\n', 'How much one region holds.\n', '| Source | Default |\n| --- | --- |']
    o += [f'| {a} | {b} |' for a, b in DEPOSITS]
    o += ['', '### Sight\n', 'How far a people sees. What it no longer sees stays on its map, without who holds it now.\n', '| From | Default |\n| --- | --- |']
    o += [f'| {a} | {b} |' for a, b in SIGHT]
    o += ['', scout_text()]
    o += ['', '### Making goods\n', 'Recipe amounts are listed with each good below (for example "clay x2, charcoal").\n',
          '| Rule | Default |\n| --- | --- |']
    o += [f'| {a} | {b} |' for a, b in CRAFT]
    o += ['', '### Buildings\n', 'A building costs what its era of technology can make.\n',
          '| Era | Materials | Days to build |\n| --- | --- | --- |']
    o += [f'| {a} | {b} | {d} |' for a, b, d in BUILD]
    o += ['', '| Building | Default |\n| --- | --- |']
    o += [f'| {a} | {b} |' for a, b in BUILD_RULES]
    o += ['', '### Spoilage\n', 'Share of stored food lost per day. Pottery halves it.\n', '| Food | Lost per day |\n| --- | --- |']
    o += [f'| {a} | {b}% |' for a, b, _ in SPOIL]
    o += ['', '### Tools\n', 'Each worker uses one tool at a time; it wears out after its lifetime.\n',
          '| Tier | Work rate | Lasts |\n| --- | --- | --- |']
    o += [f'| {a} | x{m} | {str(d) + " days" if d else "—"} |' for a, m, d in TOOLS]
    o += ['', '### Research\n', '| Rule | Default |\n| --- | --- |']
    o += [f'| {a} | {b} |' for a, b in RESEARCH]
    o += ['', 'Technology cost: the era base below, +10% for each column deeper in its era, and x1.5 for a ★ '
          'technology. Each good a technology needs must be in stores in the era amount below; it is used up. '
          f'The World knowledge project is a great project: it costs {PROJECT_TIMES} times the base and the amount of its era.\n',
          '| Era | Base research | Amount of each needed good |\n| --- | --- | --- |']
    o += [f'| {ERAS[e]} | {ERA_COST[e]} | {NEED_QTY[e]} |' for e in range(len(ERAS))]
    o += ['', '### Tiers and roles\n', 'What a place needs to become larger. It never drops a tier. A city joins this table once landmarks are built.\n',
          '| Tier | People | Also needs | Regions at most | Claims around it | Roles |\n| --- | --- | --- | --- | --- | --- |']
    o += [f"| {name} | {t['people']} | {tier_text(t)} | {t['regions']} | {t['claimReach'] or '—'} | {t['roles']} |" for name, t in TIERS.items()]
    o += ['', spread_text(), '', claim_text(), '', settler_text()]
    o += ['', f'A place takes a role from the land around it, or Learning when Technology is High. Changing it takes {ROLE_CHANGE_DAYS} days.\n',
          '| Role | What it gives | Land that speaks for it |\n| --- | --- | --- |']
    o += [f'| {name} | {role_text(r)} | {role_land(r)} |' for name, r in ROLES.items()]
    o.append('')
    return '\n'.join(o)


def md():
    o = [HEADER]
    o.append('## Raw resources\n')
    o.append('| Resource | Group | Where | Available from |\n| --- | --- | --- | --- |')
    for r, (g, w, by) in RAW.items():
        o.append(f'| {r.capitalize()} | {g} | {w} | {TECH[by][0] if by else "Start"} |')
    o.append('\n## Goods by era\n')
    for e, era in enumerate(ERAS):
        rows = [(g, v) for g, v in GOODS.items() if TECH[v[2]][1] == e]
        if not rows: continue
        o.append(f'### {era}\n')
        o.append('| Good | Made from | Building | Unlocked by | Used for |\n| --- | --- | --- | --- | --- |')
        for g, (inp, b, by, use) in rows:
            o.append(f'| {g.capitalize()} | {inp} | {b} | {TECH[by][0]} | {use} |')
        o.append('')
    o.append(numbers_md())
    o.append('## Technologies by era\n')
    o.append('"Needs" are goods that must be in your stores to research it, on top of research. '
             'The era\'s signature technology (marked ★) opens that era and becomes available once six '
             'technologies of the previous era are known.\n')
    for e, era in enumerate(ERAS):
        o.append(f'### {era} era\n')
        o.append('| Technology | Branch | Requires | Research | Needs | Effect |\n| --- | --- | --- | --- | --- | --- |')
        for t, (name, te, br, pre, needs, eff, types, sig) in TECH.items():
            if te != e: continue
            req = ', '.join(TECH[p][0] for p in pre) or '—'
            o.append(f'| {"★ " if sig else ""}{name} | {br} | {req} | {cost(t)} | {need_text(t)} | {eff} |')
        o.append('')
    return '\n'.join(o)


if __name__ == '__main__':
    errs = validate()
    for e in errs: print('ERROR', e)
    counts = [sum(1 for v in TECH.values() if v[1] == e) for e in range(7)]
    print('techs per era', dict(zip(ERAS, counts)), 'total', len(TECH), 'goods', len(GOODS), 'raw', len(RAW))
    unused = [g for g in GOODS if not any(g in v[0] for v in GOODS.values()) and not any(g in v[4] for v in TECH.values())]
    print('goods not used as input or need (end products):', unused)
    if errs: sys.exit(1)
    unknown = [a for a in sys.argv[1:] if a != '--check']
    if unknown: sys.exit(f"unknown option {' '.join(unknown)}; the only one is --check")
    here = Path(__file__).resolve().parent
    graph = {'eras': ERAS,
             'tech': {t: {'n': v[0], 'e': v[1], 'b': v[2], 'p': v[3], 'nd': [x.lstrip('*') for x in v[4]], 'f': v[5], 's': v[7],
                          'c': cost(t), 'q': need_qty(t)} for t, v in TECH.items()},
             'goods': {g: {'i': v[0], 'b': v[1], 'by': v[2]} for g, v in GOODS.items()},
             'raw': {r: {'g': v[0], 'w': v[1], 'by': v[2], 'y': YIELD[r]} for r, v in RAW.items()}}
    try: data = game_data()
    except ValueError as e: sys.exit(f'ERROR {e}')
    template = (here / 'tech_tree_graph_template.html').read_text(encoding='utf-8')
    files = {
        here.parent / 'TECH_TREE.md': md(),
        here / 'tech_tree_graph.html': template.replace('/*DATA*/null', json.dumps(graph, separators=(',', ':'))),
        here.parent.parent / 'game/packages/data/game_data.json': json.dumps(data, indent=2, ensure_ascii=False) + '\n',
    }
    if '--check' in sys.argv:
        old = [f.name for f, text in files.items() if not f.exists() or f.read_text(encoding='utf-8') != text]
        if old: sys.exit(f"OUT OF DATE: {', '.join(old)}. Run python docs/design/tech_tree.py and commit the result.")
        print('every generated file is up to date')
    else:
        for f, text in files.items(): f.write_text(text, encoding='utf-8', newline='\n')
