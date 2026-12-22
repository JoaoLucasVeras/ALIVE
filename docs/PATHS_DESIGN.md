# ALIVE: different paths for nations

Status: approved by Lucas on 2026-12-21 in
[approval report 022](approvals/022-paths/index.html). Checklist item 117.

Today nothing a people learns ever closes another way, so given time every nation knows the same 76 technologies. This
note gives nations different paths. Everything here was new with that report, and all numbers are starting values for playtesting.

It is a **small first set that is meant to grow**: the content is a list of rows in
[paths.json](design/paths.json), and section 6 says how to add more.

## 1. In short

1. From the Bronze era on, **each era has a crossroads:** a question with two answers, called ways.
2. **You follow one.** The other closes. You can change after ten years, for three times the price.
3. **The land helps:** each way has one resource that makes it half again as strong. It is never needed.
4. Ways come in **three kinds:** Reach, Roots and Mind. Staying with a kind makes the next way cheaper.
5. No technology ever asks for a way, so **no choice can block a nation.**

## 2. The ways

| Era | Way | Kind | What it does | Requires | Best with |
| --- | --- | --- | --- | --- | --- |
| Bronze | **Horse riders** | Reach | Settlers, scouts and caravans travel 40% faster | Animal domestication | Horses (new) |
| Bronze | **River builders** | Roots | Farms beside a river give 40% more | Irrigation | Reeds |
| Iron | **Sea traders** | Reach | Goods sold over the sea earn 40% more influence | Shipbuilding | Amber (new) |
| Iron | **Temple builders** | Mind | Every town spreads 40% more influence | Masonry | Marble (new) |
| Medieval | **Craft towns** | Roots | Workshops make 20% more from the same goods | Guilds | Wool |
| Medieval | **Healers and scholars** | Mind | Research is 20% faster | Bookmaking | Herbs (new) |
| Renaissance | **Merchant companies** | Reach | Your people hold 4 more places well | Banking | Spices (new) |
| Renaissance | **Court of arts** | Mind | Landmarks give 60% more influence | Patronage | Silk (new) |
| Industrial | **Railway nation** | Reach | Orders are done 20% sooner | Railways | Iron ore |
| Industrial | **Workshop of the world** | Roots | Factories burn 30% less coal | Factories | Coal |
| Modern | **Green nation** | Roots | Land heals from pollution 100% faster | Renewable power | Sand |
| Modern | **Open networks** | Mind | Books, journals and mass media spread 40% more influence | Global networks | Copper ore |

What each would look like on the map is in paths.json, as an idea only. **Each look needs a mockup** before it is built.

## 3. The new resources

| Resource | Found | Helps |
| --- | --- | --- |
| **Horses** | Plains | Horse riders |
| **Amber** | Cold coasts | Sea traders |
| **Marble** | Hills, mountains | Temple builders |
| **Herbs** | Forest, hills | Healers and scholars |
| **Spices** | Tropical lands | Merchant companies |
| **Silk** | Warm forest | Court of arts |

The other six ways use resources the game already has. How the new ones are gathered, traded and used up is not designed yet.

## 4. The rules

- **A crossroads opens** when you know the technology that one of its ways requires. A decision card then shows both.
  Choosing one whose technology you lack makes that your people's next research goal. "Not yet" is always there.
- **A way costs** the base research of its era, and one good in that era's amount, like a technology.
- **Kinds:** each earlier way of the same kind takes a quarter off the research, up to half.
- **The right land:** with its resource in your territory, or arriving by trade, a way is half again as strong. Without it
  again, the way falls back to normal.
- **Changing:** after ten years, 20 minutes at normal speed, for three times the price. The old way ends.
- **A way is not a technology.** It does not count towards the six that open the next era, and cannot be taught.

### Beside what is already approved

- **The ways to rule** of [STAGES_DESIGN.md](STAGES_DESIGN.md) are a separate choice: they come from size, paths from knowledge.
- **Winning** does not change. No way is needed to win.
- **Rivals** choose by character: traders and expansionists prefer Reach, builders and isolationists Roots, scholars Mind. If
  a crossroads lacks that kind, they take the way their land helps, then the first in the list.

## 5. What it adds up to

- 6 crossroads with 2 ways each make **64 different nations**, before land and ways to rule.
- A whole path costs 1,840 to 2,575 research, about 5 to 7% on top of all technologies.
- That it is **balanced is not known.** Whether 20% faster research is worth 20% more goods can only be found by playing (items 68 and 93).

## 6. How to add more

| To add | Do this in paths.json |
| --- | --- |
| A third way at a crossroads | One row in `ways`, of a kind that crossroads does not have yet |
| A resource | One row in `resources`, and name it in the `land` of a way. The same row in `RAW`, `PLACES` and `YIELD` of [tech_tree.py](design/tech_tree.py) puts it on the map |
| A crossroads, for example in the Stone era | One row in `crossroads` and at least two in `ways` |
| Different numbers | `amount` in a way, or `rules` at the top |

The checks find mistakes, such as an unknown technology or two ways of one kind, and the tech tree shows new rows
by itself. A new **effect** that the game does not know yet needs code as well. Run:

```
node docs/approvals/022-paths/source/build.mjs
node --test docs/approvals/022-paths/source/check.test.ts
```

Two checks compare the size of today's set, 12 ways and 64 nations, so they are updated with it.

## 7. Where it goes in the plan

The rows join the game's own design data with item 123, in version 0.6. Later crossroads open with their eras. The six new resources are in the
design data since item 28, which places them on the map. Where they lie is in [TECH_TREE.md](TECH_TREE.md#where-resources-lie). The art goes with each era's mockup (items 64, 81 and 86).
