# ALIVE: how a civilisation thinks

Status: approved by Lucas on 2026-12-21 in
[approval report 014](approvals/014-ai-design/index.html). Checklist item 15.

One AI carries out the player's guidance and runs every rival. This note says how it plans, scores
its choices and explains itself. It follows [GAME_VISION.md](GAME_VISION.md) and
[ENGINE_DESIGN.md](ENGINE_DESIGN.md#the-civilisation-ai). It is built in steps: items 55 (camp),
57 (advisors), 58 (orders), 67 (Stone), 125 (Bronze), 74 and 131 (rivals), 82 (Medieval) and 87 (later eras) of the
[checklist](CHECKLIST.md).

**Built so far:** the basics, meaning food, homes, tools, storage and what a village needs, with the reasons of section 7
as data (item 55, report 056). Technology and learning, with farms (item 60, report 061). Orders, the other five
priorities, newcomers and neighbours come with their own steps.

Numbers marked **(new)** are proposals of this note. All are starting values for playtesting.

## 1. In short

Once a game day (2 seconds at normal speed) each civilisation:

1. **Looks** at what it knows: stores, people, land, neighbours.
2. **Keeps things running:** enough food workers to match what is eaten, and carriers.
3. **Lists its goals,** such as "fill the food stores" or "claim the Tin Hills".
4. **Scores** each goal: how much it is needed, times how much you care about it.
5. **Shares out** the free workers and goods by score.
6. **Writes down why,** for the advisors.

## 2. The five decisions

Decided 2026-12-21, in Lucas's words: "lets just go with the recommended that you provided and we can
make changes later onn". They are in the [decision log](GAME_VISION.md#decision-log).

| # | Question | Decision |
| --- | --- | --- |
| 1 | Does survival come before priorities and orders? | Survival first, then the player's wishes. An order in the way waits, then goes on |
| 2 | How strongly does High count? | High counts double, Low half |
| 3 | What may the people start without an order? | Daily work always. Big steps only where the area is High; otherwise they suggest it |
| 4 | Do rivals play by the same rules? | Yes, with no secret help. Harder rivals plan better |
| 5 | How predictable are rivals? | True to character, with small surprises |

## 3. Goals

A goal is something worth having. A task is work done today for a goal. Six groups of goals follow
the six focus areas. A seventh, **the basics**, has no priority setting, because people always care
about it.

| Group | Goals | Reported by |
| --- | --- | --- |
| The basics | Fill the food stores; homes; tools; room in the storehouse; what the next settlement tier needs | Steward |
| Expansion | Claim a region; found a settlement | Pathfinder |
| Exploration | Send scouts toward the unknown | Pathfinder |
| Trade | A one-off swap; a lasting trade agreement; a road or caravan for it | Envoy |
| Diplomacy | Visit; settle a border; a knowledge agreement; an alliance | Envoy |
| Technology | Research; making the goods a technology needs; teaching | Scholar |
| Culture | Festivals, landmarks, influence in a contested region | Envoy |

### Working backward from a goal

Planning ahead means asking "what is missing for this?" until the answer is something that can be
done today. Bronze tools need bronze and wood; bronze needs copper, tin and charcoal; tin needs a
tin vein or a neighbour who has some. The recipes in the game data give every step, and their check
already proves that no chain is endless.

- **A missing step takes on the need of the goal it serves.** If tools are needed, so is tin.
- **Several ways to the same thing** are compared by
  `area weight × share of the need it covers ÷ days until it helps`.
- The best way starts first. If it does not cover the whole need, the next best starts too.
- **Stopgap:** if every way arrives after the store runs out, a simpler replacement is made
  meanwhile, such as flint tools.

### When scouts leave

Scouting is not planned with the day's work, because one person is away for weeks. Each morning, before the work is
handed out, a people sends a scout when Exploration allows it, no scout is out, enough days have passed since the last
one left, and a place has enough people and nothing in danger (report 068). The scout goes where a day of walking shows
the most unseen land. The numbers are in [TECH_TREE.md](TECH_TREE.md#sight).

### What to learn next

People choose what to learn by themselves (report 061). First comes what is of use where they live: nobody makes nets
where no fish lies near. Among those comes what they can begin with the least work, and they stay with that choice. What
a technology needs is gathered like the goods of any other goal, and used up on the day they begin. Food that they need
for it is only eaten when nothing else is left.

### How far ahead

The AI looks **one season (15 days)** ahead **(new)**, by carrying today's gains and losses
forward. That is enough to see hunger or worn-out tools coming.

## 4. Scoring

```
score = need × area weight × favourite × keep going
```

| Part | Value | Why |
| --- | --- | --- |
| **Need** | 0 to 1 | See below |
| **Area weight** | Low 0.5, Normal 1, High 2 | Your priorities |
| The basics' weight | 2, the same as High **(new)** | Priorities compete with daily life but never bury it |
| **Favourite** | 1.25 for a rival's favourite area, otherwise 1 **(new)** | Character. Always 1 for the player's people |
| **Keep going** | 1.25 for work already begun **(new)** | Stops people from switching back and forth |
| **An order** | The score is 4, whatever the rest says **(new)** | The most any other goal can reach is 3.125, so an order always comes before them |

**Need, when it can be counted,** is how far a store is below its target:
`1 − days left ÷ target days`. Tools aim for 15 days. Food depends on the way of life (section 6).

**Need, when it cannot be counted,** is one of three steps **(new)**: some (0.3), nobody is waiting
for it; clear (0.6), something would clearly improve; strong (1), another goal is stuck without it.

## 5. Choosing

1. **Danger first.** A basic is in danger when, at today's pace, food or tools run out within 5
   days **(new)**, or people have no home. It takes the workers it asks for before anyone else. Five
   days, because people begin to leave or die after 5 hungry days.
2. **Then orders,** oldest first. While there is danger, an order waits and keeps its slot. It goes
   on by itself once the store has stopped shrinking and holds 5 days again.
3. **Then the other goals share the remaining workers by score.** A goal with double the score gets
   double the workers, up to what it can use. What is over is shared again.
4. **Not too much at once:** one of these goals, plus one more for every 10 free workers **(new)**,
   so a camp does one thing well and a town does many.
5. **Goods follow the same line.** If two goals want the same bronze, the higher score gets it. No
   food is traded away while food is in danger.
6. **Left-over workers** do daily work, following the way of life.

### Big steps

Big steps are hard to undo: founding a settlement, claiming land another civilisation also claims,
a lasting trade agreement, a treaty, changing a settlement's role. They start alone only when their
area is High. Otherwise an advisor suggests them, and the three best suggestions fill the order box.
One exception, decided by Lucas on 2027-01-01: settlers also leave by themselves when their village is full.

**Settlers, as built (report 069).** Once a day, before work is handed out, `foundFarther` looks at the villages with at
least 60 people. Ten leave on High as soon as good land is known. On Low and Normal they leave only when the village is
crowded, and only while the people hold fewer places than their stage holds well. At most one group leaves a year, food
must not be in danger, and enough has to stay in store for those at home. When something holds them back, the people keep
what it is, and the Pathfinder says it. They look for free land they know, at least 4 regions from their other places and
at most 20 days on foot, with at least two kinds of food. Food, wood, water and a short way make land better.

**Roads, as built (report 069).** People lay a road to a new place by themselves, once it has food for 8 days and
gathers what it eats. It is clearly needed work, weighed by the Expansion priority, for at most five people at a time.
Each region takes 2 stone and 50 days of one person's work, so a road takes about 23 days (chosen by Lucas). Only one road
is laid at a time.

**War is never started by the player's own people.** It is always the player's decision. How rivals
decide on war is in [WAR_DESIGN.md](WAR_DESIGN.md).

**A settlement's role, as built (report 063):** a new village takes a role by itself. Later only the Technology
priority changes it: High turns it to Learning, and anything else turns it back to what the land suits. That takes a year.

### When you change something

New guidance is used the next time the civilisation plans, at most one game day later. Workers
change jobs at once and the map shows it within 5 days, as the vision asks.

## 6. Way of life

What each choice gives and costs is still a proposal in the mockup. This is how the AI would read
it, all **(new)**:

| Area | First choice | Middle | Last |
| --- | --- | --- | --- |
| Daily work | Left-over workers gather food | Half and half | Left-over workers build and craft |
| Food: days in store to aim for | 15 | 8 | 4 |
| Land: wood cut each day | No more than regrows | Up to twice what regrows | No limit |
| Learning | Learns 0.75 times as fast, and keeps thinking while the goods are missing | Works 1.1 times as fast | Learns 1.5 times as fast, and works 0.9 times as fast |
| Newcomers | Advises to welcome | Welcomes those with a skill we lack | Advises to decline |
| Neighbours | Offers knowledge freely | Offers it for something back | Never offers it |

A storehouse holds 200 of each good, so a large town cannot store 15 days of food without more
storehouses or pottery. When the target does not fit, "room in the storehouse" becomes a goal.

## 7. How advisors explain it

Every choice is saved with its reason as data, not as a sentence: the goal, the cause, the numbers
and the place. The advisor's sentence is made from that, so an advisor cannot say something that did
not happen.

| Cause | Said when | Example |
| --- | --- | --- |
| Danger | A basic is in danger, or something waits because of it | "The harvest failed and food lasts 4 days. The settlers wait until our stores are safe." |
| Order | You ordered it | "As you ordered, ten settlers left for the Tin Hills." |
| Priority | **Only if it would have gone differently at Normal** | "Because expansion is High, settlers left Riverbend for the Tin Hills." |
| Way of life | The way of life decided it | "We save for winter, so more of us are in the fields." |
| Need | Anything else | "Tools run out in 7 days, so the smithy is making 12 more." |

The rule for priorities matters. The AI plans the same day again with that area at Normal and
compares. If nothing changes, the advisor gives the real reason instead.

- **What is not happening is explained too:** "The wheel waits for 20 bronze."
- Danger is urgent and shown at once. A store that runs out within the season is a warning.
  Everything else is a note, at most one a minute from each advisor.
- The same news is not repeated until something changes.

## 8. Rivals

A rival is the same AI with a character that sets its guidance, as a player would, at the start of
each season. It sees only what it has discovered, pays the same costs and gets nothing for free.

| Character | High | Low | Way of life leans to | In deals |
| --- | --- | --- | --- | --- |
| Trader | Trade, diplomacy | Culture | Trade knowledge; welcome all | Goods count 1.25 |
| Scholar | Technology, diplomacy | Expansion | New ideas; share what we know | Knowledge counts 1.25 |
| Expansionist | Expansion, exploration | Diplomacy | Full meals; take all we can | Land counts 1.25 |
| Builder | Culture, technology | Exploration | Mostly build and craft | Building materials count 1.25 |
| Isolationist | Culture | Trade, diplomacy | Keep to ourselves; keep it secret | Asks a quarter more |

All **(new)**. The first area named is the favourite of section 4.

- **It adapts like a player.** If a basic was in danger last season, or a neighbour claims its land,
  it may move one priority by one level.
- **Small surprises:** when its two best choices score within a tenth of each other, the seeded
  random numbers decide **(new)**. The same game replayed gives the same surprise. The player's own
  people never do this.
- **Harder rivals plan better:** an easy rival plans every 5 days and looks 5 days ahead; a normal
  one plans like your own people; a hard one also resets its guidance as soon as its situation
  changes **(new)**.

- **Room for a trained rival (optional, item 106):** a character only sets guidance, so a model
  trained by playing could take its place later. The rules here would still carry its guidance out.

### Judging a deal

```
worth = amount × work days to make one × want
want  = 0.25 when it has plenty, up to 2 when it is desperate
```

It accepts when what it gets is worth at least what it gives, times a margin for trust: Strangers
1.25, Contacts 1.1, Partners 1, Allies 0.9 **(new)**. Rivals make no deals. If it refuses, it names
the smallest change that would make it say yes, if there is one.

## 9. Three examples

People, stores, trust and priorities come from the mid game of [mockup 0.1](mockups/ALIVE-mockup-0.1.html)
(Expansion and Trade High, Technology Low); rates come from the game data. A small model calculated
every number: `docs/approvals/014-ai-design/source/`. How many workers each goal can use, and the
"some, clear, strong" needs, were chosen for the examples.

Ashvale has 234 people, so 140 workers. 14 fish, 25 farm and 11 carry goods, which keeps food level.
**90 are free.**

### Example 1: tools are running out

**Looks.** 140 workers wear out 3.1 tools a day. 22 are left: 7 days. Not danger yet (5 days), but
well under 15. Need: 1 − 7.1 ÷ 15 = **0.53**.

**Works backward.** Tools need bronze. 12 bronze are in store, enough for 12 tools, or 4 days. More
bronze needs tin, and there is none. Until the season ends about 25 more tools are needed.

| Way to get tin | Weight | Covers | Days | Result |
| --- | --- | --- | --- | --- |
| Claim the Tin Hills | High, 2 | All | 30 | **6.7**, first |
| Swap 20 grain with Korran for 10 tin | High, 2 | 41% | 18 | **4.5**, also started |

Both arrive after the tools run out, so the knapper makes flint tools meanwhile.

**Scores and workers:**

| Goal | Need × weight | Score | Workers |
| --- | --- | --- | --- |
| Claim the Tin Hills | 1 × 2 | 2.00 | 10 |
| Swap grain for tin | 1 × 2 | 2.00 | 2 |
| Make tools | 0.53 × 2 | 1.06 | 7 |
| Fill the food stores | 0.45 × 2 | 0.90 | 27 |
| Build homes | 0.3 × 2 | 0.60 | 19 |
| Settle the river crossing | 0.6 × 1 | 0.60 | 5 |
| Festival | 0.3 × 1 | 0.30 | 9 |
| Scout the north | 0.3 × 1 | 0.30 | 6 |
| Learning | 0.3 × 0.5 | 0.15 | 5 |
| The wheel | 0.6 × 0.5 | 0.30 | 0, waits for 20 bronze |

**The advisors say:**

- Steward: "Tools run out in 7 days. The smithy is making 12 more, and then we need tin."
- Pathfinder: "Because expansion is High, settlers left Riverbend for the Tin Hills."
- Envoy: "We need tin, so I sent a caravan to Korran with 20 grain."

The Envoy does not say "because trade is High": at Normal the caravan would have left too.

### Example 2: expanding toward the tin

Expansion is now **Normal**. Claiming the hills is a big step, so nobody leaves. The Pathfinder
suggests it: "There is tin in those hills, and nobody owns it yet."

**You order it.** Its score becomes 4, and ten settlers get ready. They come mostly from the extra
food work, which goes from 33 people to 27, and the festival, from 12 to 10. When they go, the
Pathfinder says: "As you ordered, ten settlers left for the Tin Hills."

**The AI picks the exact place.** You choose the direction. Each known, free region nearby gets
points **(new)**: 3 for what you want there, 2 for enough food, 1 for wood, 1 for water, minus 1 for
each region of distance after the first, minus 2 if another civilisation claims it.

**Then the harvest fails,** before the settlers have left. Only fish is left, so stores shrink by 73
food a day. After one day 339 food are left: 4.7 days. That is danger.

- 60 people forage: the 25 farmers and 35 of the 90 free workers. Stores grow by 35 a day.
- The order waits and keeps its slot. The Pathfinder: "The harvest failed and food lasts 4 days. The
  settlers wait until our stores are safe."
- After 4 days there is food for 5 days again, and the settlers leave by themselves.

People already on the road are not called back.

### Example 3: trading with Korran

Korran would give 10 tin for 20 grain. Trust is 24, so they are Contacts and the margin is 1.1. A tin
takes 3.33 work days to mine, a grain 0.5.

| | Gets | Gives, with margin | Answer |
| --- | --- | --- | --- |
| **Ashvale**, which badly needs tin | 10 tin, worth 39.2 | 20 grain, worth 11.4 | Yes |
| **Korran**, with 4 days of food | 20 grain, worth 11.3 | 10 tin, worth 9.2 | **Yes** |
| **Korran**, with full stores | 20 grain, worth 2.5 | 10 tin, worth 9.2 | **No** |

The deal works because each side has what the other lacks. With full stores, Korran would want 75
grain, more than the tin is worth to Ashvale, so there is no deal. The Envoy: "Korran has plenty of
grain. They might want something else, or we can ask again after winter."

Korran is an expansionist, so claiming land it also claims (trust −5) hurts it more than a bad
price does.

## 10. Rules for the build

What the first version (item 55) filled in where this note was silent:

- People work the land up to two regions from home, where nobody else holds it. Lucas's choice, 2027-01-01.
- Each morning, those who gather today's food come first. Then danger, then the goals, then daily work.
- Food in danger is filled back up within 5 days. Tools are in danger only once a people has had some.
- No homes are planned beyond 100 people for each region a place covers.
- A change in the way of life settles in over 15 days, in even steps.


- **Same result everywhere:** fixed-point numbers, lists sorted by id, ties to the lower id. Only
  rivals' surprises use random numbers, from the AI's own seeded stream.
- **Only what it knows.** The AI reads the world through its civilisation's own fog.
- **Cheap:** one civilisation per tick, at most 40 goals each and 5 ways per goal **(new)**. Aim for
  under 2 ms per plan **(new)**, inside the 10 ms allowed for the worst daily slice.
- **Small parts in `game/packages/sim/src/ai/`:** look, goals, ways, score, choose, reasons,
  character. Each is a plain function with its own tests.
- **Room for later:** a new era adds goals and recipes, not a new way of thinking. The stages of a
  people (item 19) and war (item 20) add goals and big steps.

## 11. Found while writing this

These are not decided here.

| What | Why it matters | Where it belongs |
| --- | --- | --- |
| **Tools hardly pay for themselves.** Making them takes about 14% of all work for flint and 26% for bronze, so the real gain is about 8% and 11%, not 25% and 50% | Better tools should feel like a leap | Items 44 and 93 |
| **One trade is small.** 10 tin make 10 tools, about 3 days' wear for 140 workers | The mockup's deal cannot supply a town | Item 70 |
| **Mockup 0.1 says 22 tools last 18 days.** With the game's numbers they last 7 | The mockup is only a sample; this note uses the game's numbers | None needed |
| **Winter had no numbers.** Decided 2026-12-27: plants bring a quarter, animals and regrowth half | 15 days of food last the winter, 8 are a little short, 4 cost people | Done, item 42 |
| **How many people can work in one building** was not stated. Now five | The smithy's speed depends on it | Item 46, report 048 |
| **Food eaten was 1 a day in the data,** while the decision of 2026-12-19 is to start with 0.4 | The data now has 0.4, as this note | Done, item 42 |
