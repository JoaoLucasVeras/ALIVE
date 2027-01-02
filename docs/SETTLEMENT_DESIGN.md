# ALIVE: how a settlement spreads

Status: approved by Lucas on 2026-12-21, with the change in section 5, in
[approval report 017](approvals/017-settlement-spread/index.html). Checklist item 18.

A place covers more regions as it grows: a camp 1, a village 1 to 2, a town 2 to 4, a city 4 to 7.
This note says when it spreads, where to, and what stops it. It adds to "How settlements grow" and
"How territory spreads" in [GAME_VISION.md](GAME_VISION.md) and is built in items 61 (tiers),
62 (claims), 63 (founding), 109 (how it looks) and 119 (spreading) of the [checklist](CHECKLIST.md).

Numbers and rules marked **(new)** first appeared in this note. All are starting values for playtesting.

## 1. In short

1. One region has room for **100 people**. A place with more people than room spreads to one more
   region, up to the most its tier allows.
2. It takes the **best free region beside it**, by a short list of points. An order from the player
   counts most.
3. It never takes water, mountains, another place's land, or land a rival owns or also claims. The player
   can order it to win land that both claim.
4. **Full with nowhere to go,** it gets crowded and grows half as fast.
5. **After a famine** it keeps its land. The newest regions stand empty and fill again first.

## 2. The four decisions

Lucas chose these on 2026-12-21, on decision cards.

| # | Question | Decision |
| --- | --- | --- |
| 1 | What makes a place spread to one more region? | Its people: one region per 100 |
| 2 | Can a place shrink after a famine? | It keeps its land, and the edges stand empty |
| 3 | What happens when a full place has nowhere left to spread? | It gets crowded and grows half as fast |
| 4 | What happens to fields and forest it builds over? | They give half as much |

## 3. When it spreads

| Tier | People, as decided on 2026-11-16 | Regions |
| --- | --- | --- |
| Camp | from 10 | 1 |
| Village | from 50 | 1, and 2 from 101 people |
| Town | from 150 | 2, 3 from 201, 4 from 301 |
| City | from 400 | 4, 5 from 401, 6 from 501, 7 from 601 |

- **Once a day** the place compares its people with its room.
- **Spreading takes 10 days (new)**, 20 seconds at normal speed, one region at a time. It is not
  crowded while the new region is on its way. If it stops being full, the work stops too.
- **It costs nothing extra.** Homes and buildings already cost materials.
- **The tier is a ceiling.** A village of 230 people without a market stays on 2 regions, and is
  crowded, until it becomes a town. Tiers need the same things as before.
- **A city of more than 700 people** is as large as it gets, so it is crowded too. The way to go on
  is a new settlement.

## 4. Which region it takes

Only a region that touches the place and is **all** of these:

- land that is not mountain;
- inside your border, and not contested. A band has no border, so its village takes any land nobody owns
  or claims, until its people become a tribe (Lucas, 2027-01-01);
- not covered by another place, your own included. Places can touch but **never merge (new)**;
- at most **2 regions from the first one (new)**, so a place stays round and never becomes a long
  string.

Rivers are no obstacle: a bridge joins both banks, as in mockup 0.2. A place never crosses the sea.

Each such region gets points **(all new)**, and the highest is taken. Equal points go to the lower
region number, so every computer picks the same one.

| Points | For |
| --- | --- |
| +2, +1 or 0 | Easy ground: plains 2; forest, wetland, desert, tundra 1; hills 0 |
| +1 | A river or the coast |
| +1 each | Every region of the place that it touches, which keeps the place compact |
| −1 | One step further out than the regions around the centre |
| −1 | It has fields, or forest where people cut wood |
| +3 | It lies in the direction you ordered |

**An order steers, it does not force.** The player points at the map or picks a suggestion, as with
every other order, and the place turns that way when it next spreads. It does not spread sooner. The
order is done when that region is covered, and is dropped if the region goes to somebody else.
Contested land is in section 5.

**Spreading is daily work, not a big step.** It happens inside your own border, so it needs no order
and no High priority ([AI_DESIGN.md](AI_DESIGN.md), section 5).

## 5. Ordering growth onto contested land

Added with Lucas's approval: "i like that change. lets put it down in the design plans/checklist".

A place cannot build on contested land, shown striped, but the player can select it for an order:

1. The order card says who else claims it and offers **the ways to win it that are open now**:
   - **Culture and trade:** the influence there grows over time, at no cost in trust;
   - **Border claim:** influence there grows twice as fast for a season, for 5 trust;
   - **Border treaty,** once the two are Partners;
   - **War** for that land, as in [WAR_DESIGN.md](WAR_DESIGN.md).
2. A way that is not open yet is shown with the reason, such as "You must be Partners first".
3. The order takes one of the three slots and waits while the land is contested. **Nothing that costs
   trust starts unless the player picks it.**
4. When the land is the player's alone, the order goes on as in section 4: 3 points in that direction,
   the next time the place needs room.
5. If the rival wins the land, the order ends and the Envoy says so.

The costs and effects are those in [GAME_VISION.md](GAME_VISION.md); nothing about them changes. The
order card gets its own mockup before it is built (item 110). The report's demo is simplified: there
the player always wins, after 15 or 30 days.

## 6. What a covered region means

- **It is protected (new).** The rule that a region with a settlement never changes hands by influence
  now counts for every region a place covers. War can still
  take it, as in [WAR_DESIGN.md](WAR_DESIGN.md).
- **Claims are measured from every region the place covers (new),** not only from the first. The
  rings stay as they are: a village one, a town and a city two. Growing pushes your border out.
  How claims grow is in [GAME_VISION.md](GAME_VISION.md#claiming).
- **Fields and forest there give half as much:** half the harvest, and half the forest's size. Mines
  and quarries keep working. This counts for the first region too, and people farm other land first.
- **Each region gets its own part of the place,** such as the market or the workshops, as in mockup
  0.2. Item 109 builds this.

**New settlements start at least 4 regions from the centre of your other places (new),** as in mockup
0.2, so both have room to grow. Settlers keep to this since report 069, also on land they pick on the way.

## 7. Crowded

A place is crowded when it has more people than room and no new region is on its way: its tier allows
no more, nothing around it is free, or it is a city on 7 regions. Then:

- it grows **half as fast**. Nothing else changes, except that ten people may leave to found a new place (report 069). This also counts while a
  tribe's place waits for the land beside it to become its own;
- the Steward or the Pathfinder says why and what would help. Examples: "Cliffside is full. The sea
  and the mountains leave no room. Settlers could start a new place", or "Riverbend is full. It needs
  a market to become a town."

It ends as soon as there is room again. A place that cannot spread can still reach every tier.

## 8. After a famine

- The place keeps every region and its tier. Its people fill the oldest regions first, so the
  **newest ones stand empty**.
- An empty region stays yours and protected. Its land still gives half.
- When people come back, empty regions fill first. No new region is taken until all are full.

What an empty region looks like is not in mockup 0.2. **It needs a mockup** before it is built (new
item 109).

## 9. Worked examples

On the map of mockup 0.2, with the game's growth of 0.5% a day, enough food and homes, and every
tier's needs met. One year is 60 days, 2 minutes at normal speed.

| | Open valley | Between cliffs | Beside a rival |
| --- | --- | --- | --- |
| Around it | River, plains, a farmed south | Sea to the west, mountains to the east | A rival town 3 regions away |
| 50 people, village | Year 6 | Year 6 | Year 6 |
| 2 regions | Year 9 | Year 9 | Year 9 |
| 150 people, town | Year 10 | Year 10 | Year 10 |
| 4 regions | Year 12 | Year 12 | Year 12 |
| 400 people, city | Year 13 | Year 13 | Year 13 |
| Most regions | 7, in year 15 | **5**, then crowded from year 14 | 7, in year 15, all away from the rival |
| 900 people | Year 17 | Year 18 | Year 17 |

**A year without food** takes the open valley's city from 720 people to 414. It keeps 7 regions and
stays a city, 2 regions stand empty, and about 2 years after the food is back it has 720 people again.

The model behind these numbers is in `docs/approvals/017-settlement-spread/source/`.

## 10. Rules for the build

- **State:** a place keeps its list of regions, oldest first, and the days spent on the next one.
  Room, crowding and empty regions are worked out from these, never stored.
- **Same result everywhere:** whole numbers, no random numbers, ties to the lower region number.
- **Cheap:** each place looks at no more than its neighbours, about 18 regions, and only when full.
- **Order of the day:** tiers first, then spreading, then claims. Two places that want the same
  region: the one with the lower number goes first.

## 11. Found while writing this

| What | Why it matters | Where it belongs |
| --- | --- | --- |
| **Growing starts slowly and then rushes.** Camp to village takes 11 minutes at normal speed. From 4 regions to 7 takes about 5 | The early game may feel still, and the best part may pass too quickly | Items 42 and 93 |
| **Mockup 0.2 shows a village of 62 people on 2 regions and a town of 174 on 3.** With these rules they cover 1 and 2 | The mockup's numbers are samples; its look does not change | None needed |
| **What a city offers past 700 people** is only half as much growth | It may need a reason to grow on, such as higher buildings in later eras | Item 22 |
