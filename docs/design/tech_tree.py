"""ALIVE tech and resource tree: data, validation, Markdown and JSON output."""
import json, sys
from pathlib import Path

HEADER = """# ALIVE: technology and resource tree

Status: working draft, started 2026-11-16. Part of [GAME_VISION.md](GAME_VISION.md).

This file is generated. Edit the data in `docs/design/tech_tree.py`, then run
`python docs/design/tech_tree.py`, which checks the tree and rewrites this file
and the interactive graph (`docs/design/tech_tree_graph.html`, built from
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
 'fishing': ('Fishing nets', 0, L, [], ['reeds'], 'Fish from coasts, rivers and lakes', ['land', 'yield'], 0),
 'baskets': ('Basket weaving', 0, C, [], ['reeds'], 'Baskets: food stores +50%', ['storage'], 0),
 'flint': ('Flint knapping', 0, C, [], ['stone', 'wood'], 'Flint tools (tools tier 1)', ['recipe'], 0),
 'fire': ('Fire keeping', 0, C, [], ['wood'], 'Smoked food; food spoils more slowly', ['recipe', 'storage'], 0),
 'hides': ('Hide working', 0, C, ['hunting'], ['hides'], 'Hide clothing; cold regions can be settled', ['recipe', 'land'], 0),
 'story': ('Storytelling', 0, S, [], [], 'Teaching 50% faster; first influence', ['learn', 'influence'], 0),
 'agri': ('Agriculture', 0, L, ['foraging', 'flint'], ['wild grain'], 'Grain farms on plains', ['building', 'growth'], 0),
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


# ---------------------------------------------------------------- default numbers
# Placeholders for playtesting. Times are in game days; 1 day = 2 seconds at
# normal speed, so a 60-day year lasts 2 minutes.
TIME = {'day_seconds_normal_speed': 2, 'days_per_season': 15, 'days_per_year': 60,
        'speeds': 'slow x0.5, normal x1, fast x2'}
PEOPLE = [
    ('Food eaten', '1 food per person per day, from any food group'),
    ('Workers', '60% of the population works; the rest are children and elders'),
    ('Housing', 'Each house holds 5 people; growth stops when houses are full'),
    ('Growth', '0.5% of the population per day when fed and housed (about 5 years from camp to village)'),
    ('Varied diet', '1 food group: growth x1.0; 2 groups: x1.15 and happier; 3 groups: x1.3 and happier still'),
    ('Hunger', 'Without food, growth stops at once; after 5 hungry days, 1% of people leave or die each day'),
    ('Storage', 'A storehouse holds 200 of each good; pottery doubles food storage, baskets add 50%'),
]
# raw resource: units gathered per worker per day, before tools
YIELD = {
 'wood': 1.0, 'stone': 0.6, 'clay': 0.8, 'reeds': 1.0, 'hides': 0.2, 'sand': 1.0, 'dye plants': 0.5,
 'berries': 1.2, 'game': 0.8, 'wild grain': 0.6, 'olives': 1.0, 'grapes': 1.0, 'fish': 1.0, 'grain': 2.0,
 'copper ore': 0.5, 'tin ore': 0.3, 'gold': 0.2, 'iron ore': 0.5, 'meat': 1.0, 'milk': 1.0, 'wool': 0.6,
 'salt': 0.6, 'coal': 0.8, 'potatoes and maize': 2.5, 'sugar': 0.8, 'cotton': 0.8, 'coffee': 0.6, 'oil': 1.0,
}
DEPOSITS = [
    ('Forest', 'Regrows 0.5% of its size per day; cut faster than that and it shrinks'),
    ('Game', 'Regrows 1% per day'),
    ('Fishing grounds', 'Regrow 1.5% per day'),
    ('Quarry', '2,000 stone, does not regrow'),
    ('Ore vein', '600–1,500 ore, does not regrow (tin veins are the smallest)'),
    ('Farmland', 'Loses 0.1% fertility per day farmed; recovers when rested, or stays steady with crop rotation'),
    ('Coal seam, oil field', '3,000 units, does not regrow'),
]
CRAFT = [
    ('Batch', 'One worker in a building makes one batch, giving 1 unit (charcoal gives 2)'),
    ('Batch time', 'Stone and Bronze: 2 days; Iron and Medieval: 1.5 days; Renaissance: 1 day'),
    ('Water mills, steam', 'Half the workers for the same output'),
    ('Factories', 'A batch every 0.5 days with no workers, using 1 machine per 100 batches and 1 coal per batch'),
    ('Guilds', 'Every recipe uses 25% fewer inputs (rounded down, never below 1)'),
]
SPOIL = [  # food, % lost per day
    ('Meat, game, fish', 3), ('Milk', 4), ('Berries and fruit', 2), ('Bread', 2), ('Grain, flour', 0.5),
    ('Smoked food', 0.5), ('Cheese', 0.3), ('Salted food, olive oil, wine, beer', 0.1), ('Canned food', 0),
]
TOOLS = [  # tier, work multiplier, lifetime in days
    ('None', 1.0, None), ('Flint', 1.25, 30), ('Bronze', 1.5, 45), ('Iron', 1.8, 60), ('Steel', 2.1, 90),
    ('Precision', 2.4, 120), ('Electronics', 3.0, 180),
]
RESEARCH = [
    ('Base research', '0.05 per person per day'),
    ('Learning role', '+50% research in that settlement'),
    ('Knowledge goods', 'A research building uses 1 knowledge good per day (tablets, scrolls, books, printed books, journals or data) for +2, +3, +5, +8, +12 or +20 research'),
    ('Research boosts', 'Technologies such as Writing (+50%) and Universities (x2) multiply the total'),
    ('Teaching', 'A technology costs half as much research when a neighbour teaches it'),
]
BUILD = [  # era of the building's unlocking technology: materials, days to build
    ('Stone', '20 wood', 5), ('Bronze', '30 wood, 15 bricks', 8), ('Iron', '20 planks, 20 cut stone', 10),
    ('Medieval', '30 planks, 30 cut stone', 12), ('Renaissance', '30 planks, 30 cut stone, 10 glass', 12),
    ('Industrial', '20 steel beams, 30 cement', 15), ('Modern', '40 concrete, 10 steel beams, 10 electronics', 15),
]
BUILD_RULES = [
    ('Workers', 'Each building needs 1 worker to run (2 for mines and mills), except buildings that run without workers'),
    ('Upkeep', 'None in the first four eras; from the Industrial era, factories and power plants use their fuel'),
    ('Houses', '10 wood (bricks from the Bronze era); 3 days; hold 5 people'),
    ('Storehouse', '20 wood; 5 days; holds 200 of each good'),
    ('Market', '30 bricks or planks; 10 days'),
    ('Landmark', '150 cut stone, 40 glass; 40 days; one per city'),
    ('Roads', '2 stone per region crossed; paved roads 5 cut stone per region'),
]
ERA_COST = [30, 80, 160, 300, 500, 800, 1200]   # research for a first-column technology
NEED_QTY = [10, 20, 30, 40, 50, 60, 80]          # units of each listed good to experiment


def era_depth(t):
    same = [p for p in TECH[t][3] if TECH[p][1] == TECH[t][1]]
    return 1 + max(era_depth(p) for p in same) if same else 0


def cost(t):
    v = ERA_COST[TECH[t][1]] * (1 + 0.1 * era_depth(t)) * (1.5 if TECH[t][7] else 1)
    return int(round(v / 5) * 5)


def need_text(t):
    q = NEED_QTY[TECH[t][1]]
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
    # every good is used by something (input, need) or has a purpose
    for e in range(len(ERAS)):
        sig = [t for t, v in TECH.items() if v[1] == e and v[7]]
        if e > 0 and len(sig) != 1: errs.append(f'era {ERAS[e]}: {len(sig)} signature techs')
        if e > 0:
            # signature must be reachable using only earlier-era techs
            for p in closure(sig[0]) - {sig[0]}:
                if TECH[p][1] >= e: errs.append(f'{sig[0]}: depends on same-era {p}')
    return errs


def numbers_md():
    o = ['## Default numbers\n',
         'Starting values for balancing. Time is in game days: one day lasts '
         f"{TIME['day_seconds_normal_speed']} seconds at normal speed, a season is {TIME['days_per_season']} days "
         f"and a year is {TIME['days_per_year']} days (2 minutes). Game speeds: {TIME['speeds']}.\n",
         '### People\n', '| Rule | Default |\n| --- | --- |']
    o += [f'| {a} | {b} |' for a, b in PEOPLE]
    o += ['', '### Gathering\n', 'Units gathered per worker per day, before the tool multiplier.\n',
          '| Resource | Per worker per day |\n| --- | --- |']
    o += [f'| {r.capitalize()} | {YIELD[r]} |' for r in RAW]
    o += ['', '### Deposits and land\n', '| Source | Default |\n| --- | --- |']
    o += [f'| {a} | {b} |' for a, b in DEPOSITS]
    o += ['', '### Making goods\n', 'Recipe amounts are listed with each good below (for example "clay x2, charcoal").\n',
          '| Rule | Default |\n| --- | --- |']
    o += [f'| {a} | {b} |' for a, b in CRAFT]
    o += ['', '### Buildings\n', 'A building costs what its era of technology can make.\n',
          '| Era | Materials | Days to build |\n| --- | --- | --- |']
    o += [f'| {a} | {b} | {d} |' for a, b, d in BUILD]
    o += ['', '| Building | Default |\n| --- | --- |']
    o += [f'| {a} | {b} |' for a, b in BUILD_RULES]
    o += ['', '### Spoilage\n', 'Share of stored food lost per day. Pottery halves it.\n', '| Food | Lost per day |\n| --- | --- |']
    o += [f'| {a} | {b}% |' for a, b in SPOIL]
    o += ['', '### Tools\n', 'Each worker uses one tool at a time; it wears out after its lifetime.\n',
          '| Tier | Work rate | Lasts |\n| --- | --- | --- |']
    o += [f'| {a} | x{m} | {str(d) + " days" if d else "—"} |' for a, m, d in TOOLS]
    o += ['', '### Research\n', '| Rule | Default |\n| --- | --- |']
    o += [f'| {a} | {b} |' for a, b in RESEARCH]
    o += ['', 'Technology cost: the era base below, +10% for each column deeper in its era, and x1.5 for a ★ '
          'technology. Each good a technology needs must be in stores in the era amount below; it is used up.\n',
          '| Era | Base research | Amount of each needed good |\n| --- | --- | --- |']
    o += [f'| {ERAS[e]} | {ERA_COST[e]} | {NEED_QTY[e]} |' for e in range(len(ERAS))]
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
    here = Path(__file__).resolve().parent
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else here.parent / 'TECH_TREE.md'
    out.write_text(md(), encoding='utf-8')
    graph = {'eras': ERAS,
             'tech': {t: {'n': v[0], 'e': v[1], 'b': v[2], 'p': v[3], 'nd': [x.lstrip('*') for x in v[4]], 'f': v[5], 's': v[7],
                          'c': cost(t), 'q': NEED_QTY[v[1]]} for t, v in TECH.items()},
             'goods': {g: {'i': v[0], 'b': v[1], 'by': v[2]} for g, v in GOODS.items()},
             'raw': {r: {'g': v[0], 'w': v[1], 'by': v[2], 'y': YIELD[r]} for r, v in RAW.items()}}
    tpl = here / 'tech_tree_graph_template.html'
    if tpl.exists():
        (here / 'tech_tree_graph.html').write_text(
            tpl.read_text(encoding='utf-8').replace('/*DATA*/null', json.dumps(graph, separators=(',', ':'))), encoding='utf-8')
    if len(sys.argv) < 3: sys.exit(0)
    data = {'eras': ERAS, 'tech': {t: {'n': v[0], 'e': v[1], 'b': v[2], 'p': v[3], 'nd': [x.lstrip('*') for x in v[4]], 'f': v[5], 's': v[7]} for t, v in TECH.items()},
            'goods': {g: {'i': v[0], 'by': v[2]} for g, v in GOODS.items()}}
    Path(sys.argv[2]).write_text(json.dumps(data, separators=(',', ':')), encoding='utf-8')
