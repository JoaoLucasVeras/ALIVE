# ALIVE: the seven eras

Status: approved with changes by Lucas on 2026-12-21 in
[approval report 021](approvals/021-seven-eras/index.html). Checklist item 22.

The complete game goes from the Stone era to the **Modern era**. This note says what the three eras after
Medieval add, what they change in rules that are already approved, and what still has to be designed. The
technologies, goods and buildings themselves are in [TECH_TREE.md](TECH_TREE.md).

Lucas chose the last era and the land across the ocean on 2026-12-21, on decision cards. The one rule marked **(new)**
first appeared here and was approved with the report.

## 1. In short

1. **All seven eras are in the complete game:** Stone, Bronze, Iron, Medieval, Renaissance, Industrial, Modern.
2. The last three add 31 technologies, 20 kinds of building and 21 goods to the 45, 34 and 35 before them.
3. They hold 81% of all research, and the Modern era alone 43%.
4. A long Knowledge game now ends with the Modern era's great project.
5. Two things in the design data stop a people from getting there. Section 3 solves the first and section 4 the second.

## 2. What each era adds

| | Renaissance | Industrial | Modern |
| --- | --- | --- | --- |
| Opened by | Printing | Steam power | Electricity |
| Technologies | 11 | 9 | 11 |
| Kinds of building | 5 | 6 | 9 |
| Goods | 5 | 6 | 10 |
| New in play | Printed books spread influence, banking, ocean crossings, crops from overseas, coal | Steam, factories without workers, railways, canned food, pollution | Electricity, oil, plastics, electronics, clean power, data |
| **Still to design** (new item 114) | Crossing an ocean and settling on the other side; bringing crops back; how influence travels with books | Where pollution spreads and what it harms; factories; railways that share stores | How power reaches a place; oil at sea; runoff and clean power; how many more people a dense city holds |

## 3. The first buildings of a late era

Industrial buildings cost steel beams and cement. Modern ones cost concrete, steel beams and electronics. Only buildings
of the same era make these, so the first one can never be paid for. A people alone stops at 5 of 9 Industrial
technologies, and never enters the Modern era.

**The rule (new):** as long as a people cannot make all the building materials of the Industrial or Modern era, that era's
buildings cost what the era before paid.

| Era | The first buildings cost | Later ones cost |
| --- | --- | --- |
| Industrial | 30 planks, 30 cut stone, 10 glass | 20 steel beams, 30 cement |
| Modern | 20 steel beams, 30 cement | 40 concrete, 10 steel beams, 10 electronics |

- With it, a people alone can reach all 76 technologies and all 54 kinds of building.
- Making them by hand, as with bricks and iron, is not enough here. Cement and steel beams by hand open the Industrial
  era, but electronics need plastics, copper wire and silicon, each from its own Modern building.
- It goes into the design data with item 105.

## 4. A land across the ocean

New crops and Plantations ask for a region on another continent, and Textile mills need Plantations. On a world with one
continent, the usual setting, these 3 of 76 technologies could never be learned.

**Every world has a small land across the ocean,** also one with a single large continent. Lucas chose this on 2026-12-21.

- It has at least one warm region, because Plantations ask for one.
- Nobody starts there. The setup screen promises that on one continent "everybody can be reached on foot".
- It is reached with Ocean navigation, in the Renaissance.
- It is about 5% of the world's land: 40 regions on a small world, 90 on a medium one, 163 on a large one and 400 on a
  huge one. That is room for a few places, not for a second home.
- All of it is warm or tropical, and the overseas crops grow there.
- Nobody lives there, not even independent peoples. Lucas agreed to these three points on 2026-12-21 (item 27).

## 5. What it changes elsewhere

| Where | What changes |
| --- | --- |
| **Winning** | "Last era" in [WINNING_DESIGN.md](WINNING_DESIGN.md) means Modern. Its project is the World knowledge project, which costs 3,600 (report 023) |
| **Knowledge goals** | The setup screen offers all six eras from Bronze to Modern, each with its own project: [PROJECTS_DESIGN.md](PROJECTS_DESIGN.md) |
| **War** | Strength counts tools, so it works in every era. Fighters with spears do not fit the later ones: their look is new item 116 |
| **Cities** | A region has room for 100 people. Sanitation and Concrete change that, by how much is part of item 114 |
| **Stages of a people** | Nothing. Band to empire does not ask for an era |
| **Order of work** | Ocean crossings build on sea travel (item 88), which comes in version 0.7. The Renaissance is 0.9, the Industrial era 0.10 and the Modern era 0.11 (report 024) |
| **Speed** | The speed test of report 016 used stand-ins and none of the later eras' rules. Items 77, 84 and 96 test again |
| **Campaign** | Seven chapters, one for each era. Lucas chose this on 2026-12-21 (report 024) |

## 6. How soon

With the growth of report 018, no rivals and always enough goods, a Knowledge win in the Modern era takes at least 21.3
years, 43 minutes at normal speed. With the Renaissance as the last era it would be 35 minutes, and with the Industrial 39. This is
**the fastest possible**, not a forecast.

The check behind sections 3 and 4 is in `docs/approvals/021-seven-eras/source/`.
