# ALIVE: war that is decided, not fought

Status: approved by Lucas on 2026-12-21 in
[approval report 019](approvals/019-war/index.html). Checklist item 20.

The player decides on war like on diplomacy: whether, why, for what, and how hard. The simulation settles
it. No units are ever moved. This note says how a war starts, runs and ends, and what it leaves behind. It
is built with items 62 (territory), 69 and 74 (rivals), 70 (diplomacy), 71 (decisions) and 75 (diplomacy on the map) of the
[checklist](CHECKLIST.md). Winning the game by war is in [WINNING_DESIGN.md](WINNING_DESIGN.md).

The six decisions in section 2 are Lucas's. The other rules and every number were approved with the report,
as starting values for playtesting.

## 1. In short

1. You declare war, choose **one of five goals** and **how hard to push**. A forecast shows how it would likely go.
2. Fighters gather for a season, where everybody can see them. Then there is a clash every 5 days.
3. The stronger side slowly wins ground, region by region. Places are shut in or stormed.
4. At big moments a card asks you what to do. You can change your push at any time.
5. Winning earns **points**. Peace terms can never cost more than the points earned.
6. A people can lose everything. You always get a last way out before that happens.

## 2. The six decisions

Lucas chose these on 2026-12-21, on decision cards.

| # | Question | Decision |
| --- | --- | --- |
| 1 | How much can a people lose in war? | Everything. When its last home falls it is gone, and if it is yours, the game is over |
| 2 | When can a people declare war? | Any time, but a good reason costs less |
| 3 | What does the player do while a war goes on? | Set the push, and answer turning points |
| 4 | How sure can you be of how a war will go? | Mostly: strength decides, with small luck |
| 5 | How does a war end? | Peace terms, limited by what was won |
| 6 | Can rivals start wars against you? | Yes, with warnings, and a calm setting turns it off |

## 3. Declaring war

**War is only ever started by the player's own choice,** as an order. It takes one of the three order slots.
The people's own AI never starts one and never suggests one without a good reason.

**A good reason** is any of these:

- both claim the same land;
- they broke a deal with you, or embargoed you, in the last five years;
- they hold a place that was yours;
- they attacked your ally, or a people loyal to you;
- you are loyal to them and want to be free.

| | With a good reason | Without |
| --- | --- | --- |
| Trust with the people you attack | −40 | −60 |
| Trust with everyone else who knows you both | No change | −20 |
| Your people's morale at the start | 100 | 80 |

- **A raid** costs 15 trust with a good reason and 30 without. Others do not mind it.
- Deals with the other side end at once. Each one costs 25 trust more, as breaking a deal already does. An
  ally has to be told a year before: the alliance ends first.
- **Every place taken** costs 5 trust with everyone who knows you both. Taking much makes you feared.
- One war at a time can be started by the same people. It can be attacked by several.

### The five goals

| Goal | What it is | From stage |
| --- | --- | --- |
| **Raid** | Win one region or camp for a moment, carry off food, go home. No land changes hands | Band |
| **Land** | The contested land between you, or up to 5 regions across the border | Tribe |
| **A place** | One village, town or city, with its people and its land | Tribe |
| **Loyalty** | They keep their places but answer to you | Chiefdom |
| **Everything** | Every place they have | Kingdom |

The goal says where your fighters go. They stop when they have it. It is public, so the other side knows
what is at stake.

A raid brings 5 food for each fighter, but never more than 10 for each person who lives there, or 100 from open land.

### How hard to push

| Push | People who go | Morale lost to tiredness, each clash |
| --- | --- | --- |
| Careful | 5 in 100 | 0.5 |
| Steady | 10 in 100 | 1 |
| All-out | 20 in 100 | 2 |

- Six in ten people work, so all-out takes **a third of all workers** away from fields and workshops.
- Fighters eat twice as much and wear out tools twice as fast.
- If food or tools are in danger at home, the Steward warns at once. War does not wait for survival, so
  this is the player's risk to take.

### The forecast

Before declaring, and at any time during a war, the game plays the war forward five times: once as it
looks, twice with the attacker weaker (by a tenth and a fifth) and twice stronger (by a tenth and a quarter).

| Times won | Word shown |
| --- | --- |
| 0 | Very unlikely |
| 1 | Unlikely |
| 2 or 3 | Could go either way |
| 4 | Likely |
| 5 | Very likely |

It also shows how long it would last and how many people it would cost. **For a people you have not scouted this year** the
spread is about twice as wide, so the word is vaguer. The forecast cannot know what others will do, such as an ally joining.

## 4. How it is settled

### Strength

```
strength = fighters × tools × morale × supplies × ground × walls
```

| Part | Value |
| --- | --- |
| **Fighters** | The push, times the people. Places taken within the last year send nobody |
| **Tools** | The work rate they already have: none 1, flint 1.25, bronze 1.5, iron 1.8, steel 2.1. There are no separate weapons to make |
| **Morale** | From 0.5 at morale 0 to 1 at morale 100 |
| **Supplies** | 1 up to 4 regions from your nearest village or larger place, then a tenth less for each region, never below 0.4 |
| **Ground,** defender only | Plains, desert, tundra 1; forest, wetland 1.1; hills 1.25; mountains 1.5 |
| **Walls,** defender only | Camp 1, village 1.25, town 1.5, city 2 |
| **War chief** | 1.1 for a chiefdom ruled by one. This is what the way to rule adds in war |

Allies who join add half of their own strength, at the push they choose. A people loyal to you adds its fighters at Careful.

### Clashes

- After **15 days** of gathering there is a clash **every 5 days**, in one region at a time.
- Each clash moves a meter by `60 × (yours − theirs) ÷ (yours + theirs)`. Equal sides do not move it.
- **Small luck:** the attacker's strength in a clash is changed by up to a tenth either way, from the seeded random numbers.
- The meter has to reach **40** for a region, **60** for a camp, **80** village, **120** town, **200** city.
  When it does, the region or place changes hands and the fight moves on.
- **Beaten back:** if the meter goes as far the other way, the other side comes forward. It first wins back
  what it lost, then takes up to 5 regions of yours.
- **A goal has to be held.** While there is no peace yet, the other side comes forward again: the attacker
  whenever it can, the defender when it is the stronger one there.
- **People die.** Each side loses 3 people for every 100 of the other side's strength, divided by its own
  tools, and never more than a fifth of its fighters in one clash.

### Morale

| What happens | Morale |
| --- | --- |
| A clash won, or lost | +2, −2 |
| A region lost | −2 |
| A camp, village, town or city lost | −5, −10, −15, −20 |
| Taking any of these | Half as much, upward |
| Tiredness, each clash | By the push. **Half for those who were attacked** |

At morale 0 a side cannot go forward any more, only defend itself.

### Sieges

When your fighters reach a village or larger place, a card asks:

- **Shut it in.** After 30 days its stores run low, and its walls count for 0.1 less with every clash, down to 0.5.
- **Storm it.** The meter moves twice as fast, and you lose twice as many people.

### When a place changes hands

- Its people, buildings and tier stay, and **its land comes with it:** every region nearer to it than to
  another place of its people.
- It is **restless for a year:** it works half as much, does not grow, and sends no fighters. If its old
  people come back in that time, its walls do not count.
- It counts for what your stage holds well, like any other place. A people that loses its seat rules from its largest place.
- Losing places can cost a stage, slowly, as in [STAGES_DESIGN.md](STAGES_DESIGN.md).
- This is the only way a region with a settlement changes hands. Influence still never does it.

## 5. How a war ends

### Points

| What | Points |
| --- | --- |
| Each clash won, less each one lost | 1 |
| Each region held | 3 |
| Each camp, village, town, city held | 5, 10, 25, 40, with its land |

What the other side took from you counts against you.

### Terms

| Term | Costs |
| --- | --- |
| **Keep what you hold** | What it is worth above. Whoever is ahead can always keep it |
| **Tribute:** a tenth of their food for five years | 15 |
| **A payment in goods,** once: up to 100 of what they have most of | 5 |
| **Loyalty** | As much as all the places they still have |
| **Give back** | Nothing. All goes back to how it was |

- Either side can offer peace at any time after the first clash.
- **A rival agrees** when the terms are within the points, and either its morale is below 50, or the goal is reached
  and its strength is under 80% of yours. Otherwise it says which of the two is missing.
- A rival that is winning offers its own terms once it has what it came for, or once its morale is below 50. You
  can always refuse and fight on.
- **Nobody ahead:** if neither side has points and both are below 50 morale, or one is after three years,
  everything goes back to how it was.
- **Nobody will fight on:** if both sides have no morale left, the war dies out by itself. Whoever has more points
  keeps what it holds, and the other side's gains go back. So no war can go on for ever, even if you refuse every peace.
- After peace there is a **truce of two years** between the two.

### Losing everything

- When the last home of a people falls, it is gone. Its people and land belong to the winner.
- **Before your last home is attacked** an urgent card says so in plain words. The three choices are: everyone fights, hold as you
  are, or **swear loyalty**. A rival always accepts loyalty, so you never have to lose the game.
- Rivals only choose the goal "everything" against a player when the game is set to **fierce**.

## 6. Loyal peoples

A people that swears loyalty keeps its places, its AI or player, and its colour, under the winner's
stripes from mockup 0.2.

- It sends **a tenth of its food** each season and its fighters, at Careful, in your wars.
- It cannot declare war, except to be free. An attack on it is an attack on you.
- Trust between the two starts at 0 and drifts as usual.
- **It may try to be free** when its trust is below 0 and its strength is at least half of yours. A rival then needs a
  forecast of "could go either way" or better. Being free is always a good reason.
- **If the player swears loyalty, the game goes on** with the same rules, and a way back.

## 7. Alliances

- **When an ally is attacked** a card asks the other to join. Joining gives 10 trust. Refusing costs 25 and ends
  the alliance.
- When an ally attacks, it may ask. Refusing costs nothing.
- Allies share the points by the strength they brought, and each asks for its own terms.
- Partners and allies can send food and tools to either side. The other side loses 10 trust with them.

## 8. Rivals

| Setting, chosen with the game | Rivals attack you | Goals they choose |
| --- | --- | --- |
| **Calm** | Never. They still defend themselves, and fight each other | |
| **Normal** | With a good reason, when their forecast is "likely" or better | Raid, land, a place, loyalty |
| **Fierce** | Also without a reason, when it "could go either way" | All five |

- A rival looks at war **once a season,** as a big step, and never during a truce or while its own food is in danger. An expansionist needs one step less in
  the forecast, a trader or a scholar one step more.
- **Warnings:** the Envoy speaks up when trust falls below −30 and that people has a good reason. Then its fighters
  gather on the border for the 15 days, in sight of everyone. Nobody is attacked without a season's notice.
- No rival attacks a people that is still a band.
- They follow the same rules as you, with no secret help.
- A rival pushes steadily for land, and all-out when its villages, towns or cities are at stake.

## 9. How it looks

The land, places, people and borders are mockup 0.2's. The look of the war was approved with report 019, and is
[mockup 0.3](mockups/ALIVE-mockup-0.3.html):

| What | Look |
| --- | --- |
| **Fighters** | The people of the Stone era camp with a spear and a round shield in their people's colour. One is drawn for about four |
| **Gathering** | Groups walk from their villages behind a banner and set up tents and a fire |
| **The border at war** | Sharpened stakes. From far away, a dotted dark line |
| **What the war is for** | A dashed outline in the attacker's colour around the land it wants |
| **A fight** | Two lines facing each other. They move with the meter. The region has both colours in stripes |
| **A siege** | Tents, fires and woven screens all around, smoke, and defenders inside. Stormed: they move in with spears lowered |
| **The mark and meter** | Two crossed spears, and the bar already used for contested land |
| **A place taken** | Its flags change colour. Its old colour runs around it in dashes and fades over the year |
| **Peace** | Both banners and a white flag around one fire |
| **A raid** | Fighters walk home with full baskets |

There is no blood, and nobody is shown dying. Later eras get their own look for fighters, with their own mockups.
**The war cards and panel** in the report only explain the rules. Their look needs a mockup, new item 112.

## 10. Worked examples

On the map of mockup 0.2, both with bronze tools and a good reason. One year is 60 days, 2 minutes at normal speed.

**Evenly matched:** 393 people against 432.

| Goal | Careful | Steady | All-out |
| --- | --- | --- | --- |
| The contested land | Very unlikely | Unlikely: lost on day 175, 56 people | **Very likely: won on day 85, 26 people** |
| Their town | Very unlikely | Very unlikely | Unlikely: lost on day 160, 78 people |

A people fights harder for a town than for a border, so an equal's town is out of reach.

**Four times larger:** 1,676 people against 432.

| Goal | Careful | Steady | All-out |
| --- | --- | --- | --- |
| Their town | Either way: won on day 185, 86 people | Very likely: day 75, 41 people | Very likely: day 45, 22 people |
| Everything | Likely: day 250, 84 people | Very likely: day 155, 51 people | Very likely: day 115, 36 people |

**Attacked by an equal with iron tools,** for the contested land: it wins if you defend carefully or steadily, and fails if
everyone fights.

Storming their town took 55 days and 44 people, against 75 days and 41 people for shutting it in.

The model is in `docs/approvals/019-war/source/`.

## 11. Rules for the build

- **State:** for each war its goal, two sides (push, morale, losses, clashes won), who is ahead, the present fight (region,
  meter, days, stormed) and who owned what before it. Strength, points and forecasts are worked out, never stored.
- **Same result everywhere:** whole numbers, luck from the seeded random numbers, ties to the lower number.
- **Order of the day:** tiers, spreading, claims, stage, then war.
- **Cheap:** at most one clash per war every 5 days. A forecast plays up to five whole wars, so the build must
  spread it over several ticks. Rivals only make one each season.

## 12. Found while writing this

| What | Why it matters | Where it belongs |
| --- | --- | --- |
| **All-out looks best whenever you can win.** It is faster and costs fewer lives. Its price is the work left undone, which the model does not have | Without that price there is no real choice | Items 68 and 93 |
| **Luck rarely changes who wins.** Only wars called "could go either way" went both ways: 111 of 160 were won | It may feel too safe | Item 93 |
| **Wars are short:** 1 to 4 years is 2 to 8 minutes at normal speed | Fits the pace, but several at once may ask too much | Item 93 |
| **Rivers, seas and roads do not matter yet** in a fight | War over water needs sailing | Item 88, sea travel |
