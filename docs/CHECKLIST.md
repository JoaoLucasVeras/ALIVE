# Completion checklist

Updated 2026-12-21. Everything needed to complete ALIVE, in three groups: **Done**, **Now** and
**Left to do**. There is no fixed release date: the aim is to finish as early as quality allows.

How this list is kept (rules in [WORKFLOW.md](WORKFLOW.md), section 3):

- Every item has a number that never changes. A new item gets the next free number, so numbers
  are not always in order within a group.
- **Every breakdown and every approval report says where its step sits on this list** (the item
  numbers and their group) and shows what changed on the list.
- The list is updated whenever a step is approved (it moves to Done, with the report and date),
  started (it moves to Now) or added (it joins Left to do, or Now).
- Only Lucas approves an item as done. Items move to Done only with an approved report or Lucas's
  own words.
- The task codes in brackets point to [BUILD_PLAN.md](BUILD_PLAN.md), which keeps each task's steps
  and its "Done when" test. In chat, items are named in plain words and by number.
- "Needs a mockup" means the look is not approved yet: it gets a mockup that Lucas approves
  before it is built ([WORKFLOW.md](WORKFLOW.md), section 5).

Count on 2026-12-21: 28 done, 0 now, 89 left to do (117 items).

## Done

- [x] **1. The game's design.** What the game is, how the engine is built, and the eras, goods,
  recipes and technologies of all seven eras as data. 2026-11-16, in
  [GAME_VISION.md](GAME_VISION.md), [ENGINE_DESIGN.md](ENGINE_DESIGN.md) and
  [TECH_TREE.md](TECH_TREE.md).
- [x] **2. Mockup 0.1: the opening, the Stone era camp and the panels.** Reports 001 to 004,
  approved 2026-12-18. [Mockup 0.1](mockups/ALIVE-mockup-0.1.html).
- [x] **3. The build order by version, with one builder.** Orders replace map directives, way of
  life replaces policies. 2026-12-19, in [BUILD_PLAN.md](BUILD_PLAN.md#build-order) and the
  decision log.
- [x] **4. Project setup: the game workspace.** Report 007, approved 2026-12-19. (A01)
- [x] **5. The simulation's foundation:** fixed-point numbers, seeded random numbers, the world
  state and tick loop, and the same-result test on Windows and Linux. Report 008, approved
  2026-12-19. (A05, A06, A07, and steps 1 and 2 of A02)
- [x] **6. The visible map:** the game window, camera, hex maths and the Stone era camp's art
  drawn by code. Report 009, approved 2026-12-20 (revision 3). (B01, B02, B03, B04)
- [x] **7. The panels:** the top bar, orders and priorities, the camp, advisors, decisions and the
  small map around the map, with a sample game behind them. Report 010, approved 2026-12-20.
  (C01, C02, C03)
- [x] **8. The rule book and brainstorm notes.** [WORKFLOW.md](WORKFLOW.md) and
  [BRAINSTORM.md](BRAINSTORM.md), 2026-12-20.
- [x] **9. The decisions of 2026-12-20:** large worlds with settlements over several regions,
  band to empire, war that is decided not fought, no time limit, art and feel first. In the
  [decision log](GAME_VISION.md#decision-log).
- [x] **10. Mockup 0.2: the larger world.** About 3,250 land regions, places over several regions,
  the five stages of a people. Report 011, approved 2026-12-20.
  [Mockup 0.2](mockups/ALIVE-mockup-0.2.html). Approves the look only, not the size or any rule.
- [x] **11. Version 0.1 for teammates.** The [versions page](https://claude.ai/artifact/WtBCQvU3D3bktpzKqZUv1j).
- [x] **101. The work is on GitHub.** Everything that was only on Lucas's computer, including reports
  009 to 011, is in `main`, and the README opens with the mockups. 2026-12-21, in Lucas's words:
  "you can just merge to main", then "you can leave the reports on github, add everything needed".
- [x] **12. This checklist, and the documents brought up to date** for the decisions of
  2026-12-21: the game goes past the Medieval era, and there is no fixed release date. Approved
  2026-12-21, in Lucas's words: "the checklist looks good, it can be adjusted later as we go".
- [x] **103. The old prototype's check on GitHub is red** (report 008). It stays as it is: the red
  mark does not concern the new game. Decided 2026-12-21, in Lucas's words: "leave it as is".

- [x] **13. The design data in the game:** the resources, goods, recipes, buildings, technologies
  and default numbers, and a loader that checks every reference. Report 012, approved with
  changes 2026-12-21. (A03, A04)
- [x] **104. Building costs that could never be paid.** Lucas's rule: once a people knows how, it
  can make bricks, planks, cut stone and iron by hand, four times slower, to pay for the first
  buildings. Decided 2026-12-21, in the data with report 012. The Industrial and Modern eras are
  part of item 105.
- [x] **14. The full automatic checks on GitHub:** the design data check runs there on Windows and
  Linux, and `main` is protected, so a change that fails the game checks cannot be merged.
  Changes to documents only pass without running the tests. Report 013, approved 2026-12-21.
  (A02, steps 3 and 4)
- [x] **15. The AI design note:** how the civilisation's AI plans, scores its choices and gives
  advisors their reasons, worked through three examples. [AI_DESIGN.md](AI_DESIGN.md),
  report 014, approved 2026-12-21. (C04)
- [x] **16. Version 0.2 for teammates,** on the [versions page](https://claude.ai/artifact/WtBCQvU3D3bktpzKqZUv1j),
  with notes on what changed. This finishes version 0.2. Report 015, approved 2026-12-21.
- [x] **17. How large the world is:** small 800 land regions with 2 rivals, medium 1,800 with 4,
  large 3,250 with 6, and an optional huge 8,000 with 15, after a speed test with stand-ins for the
  rules. Report 016, approved with changes 2026-12-21.
- [x] **18. Settlements over several regions:** one region per 100 people, camp 1, village 1 to 2,
  town 2 to 4, city 4 to 7, and what happens when a place is full, starving or beside a rival.
  [SETTLEMENT_DESIGN.md](SETTLEMENT_DESIGN.md), report 017, approved with changes 2026-12-21.
- [x] **19. The stages of a people:** band, tribe, chiefdom, kingdom, empire: what each stage gives,
  how the next is reached, two ways to rule, falling back, and stages apart from eras.
  [STAGES_DESIGN.md](STAGES_DESIGN.md), report 018, approved 2026-12-21.
- [x] **20. War, decided not fought:** declaring war, its goal as an order, how hard to push,
  how the simulation settles it, raids, sieges, moving borders, peace terms, tribute, loyal peoples
  and alliances, and how it shows on the map. [WAR_DESIGN.md](WAR_DESIGN.md) and
  [mockup 0.3](mockups/ALIVE-mockup-0.3.html), report 019, approved 2026-12-21.
- [x] **21. Winning with no time limit:** four ways to win (Prosperity, Knowledge, Influence, Conquest),
  any mix of them on, short, medium or long goals that can be fine-tuned, and the look of the two screens
  that set up a game. Replaces the timed Score victory and the timed short game.
  [WINNING_DESIGN.md](WINNING_DESIGN.md) and [mockup 0.4](archive/mockups/ALIVE-mockup-0.4.html), report 020,
  approved 2026-12-21.
- [x] **22. Which eras after Medieval are in the complete game:** all seven, up to Modern, and a rule for paying for
  the first Industrial and Modern buildings. [ERAS_DESIGN.md](ERAS_DESIGN.md), report 021, approved with changes
  2026-12-21.
- [x] **115. Overseas crops on a world with one continent:** every world gets a small land across the ocean. Decided
  2026-12-21 with report 021. It is made with the map generator, item 27.
- [x] **117. Different paths for nations:** a crossroads in each era from Bronze on with two ways, and six new
  resources that make some ways stronger. Built as rows, so more can be added. [PATHS_DESIGN.md](PATHS_DESIGN.md),
  report 022, approved 2026-12-21. Added the same day, in Lucas's words: "it would be more interesting if there
  were different paths a nation could take".
- [x] **23. A knowledge project for every era:** six great projects, Bronze to Modern, each with a price, a reward and
  a drawing. Any of the six can be the Knowledge goal, and the others can be built for their reward.
  [PROJECTS_DESIGN.md](PROJECTS_DESIGN.md) and [mockup 0.5](mockups/ALIVE-mockup-0.5.html), report 023, approved
  2026-12-21.

## Now

Nothing. The next step waits for Lucas's go-ahead.

## Left to do

### Design the decisions of 2026-12-20, then fit them into the build order

Each is designed with Lucas step by step, and anything visible gets a mockup first.

- [ ] **24. Rewrite the build order for items 17 to 23:** new tasks, the tasks they change
  (territory, diplomacy, victory, the Iron and Medieval eras), and where each fits among the
  versions below.
- [ ] **25. Optional: each people builds in its own way,** instead of differing only in colour.
  A mockup, if Lucas wants it.

### Version 0.3, The opening on a real map

- [ ] **26. Map state:** regions, terrain and what each holds. (A08)
- [ ] **27. The map generator,** a new map each game, with a small land across the ocean on every world
  (item 115). Must follow item 17. (B05)
- [ ] **28. Resources and fair starts,** with the six new resources of item 117. (B06)
- [ ] **29. Deposits** that run down as they are worked. (A09)
- [ ] **30. Fog of war.** (A10)
- [ ] **31. Opening choices** (way of life and priorities) become part of the new world's
  settings. (A34)
- [ ] **32. Saved games.** (A11)
- [ ] **33. The simulation in its own thread in the browser.** (A19)
- [ ] **34. Live game data for the panels,** replacing the sample game of report 010. (C12)
- [ ] **35. Terrain drawn from the generated map.** Look: mockups 0.1 and 0.2. (B07)
- [ ] **36. Forests, hills, mountains and rivers.** (B08)
- [ ] **37. Borders, fog and the small map.** Look: mockup 0.2. (B09)
- [ ] **38. Clicking and pointing on the map.** (C05)
- [ ] **39. The top bar with real numbers.** (C08)
- [ ] **40. The new game screen.** Look: [mockup 0.5](mockups/ALIVE-mockup-0.5.html). (C06)
- [ ] **41. The opening story:** story, naming, way of life, priorities, Begin, Skip. Look:
  mockup 0.1. (C25)

### Version 0.4, A living camp

- [ ] **42. People: births, deaths, food and growth.** Compare the three food settings here. (A12)
- [ ] **43. Work: who does which job.** (A13)
- [ ] **44. Gathering and tools.** (A14)
- [ ] **45. Stores, roads and spoilage.** (A15)
- [ ] **46. Crafting.** (A16)
- [ ] **47. Building.** (A17)
- [ ] **48. Replays and the replay checker.** (A18)
- [ ] **49. Drawing from the simulation's changes.** (B14)
- [ ] **50. Settlement layouts** generated from the simulation, over several regions (item 18).
  (B11)
- [ ] **51. Roads on the map.** (B13)
- [ ] **52. A living map:** people, smoke and caravans that show real work. (B12)
- [ ] **53. First speed check.** (B10)
- [ ] **54. The settlement panel with real data.** (C07)
- [ ] **55. The civilisation's AI, first version.** (C09)
- [ ] **56. The guidance panel.** (C10)
- [ ] **57. Advisors, first version.** (C11)

### Version 0.5, Orders: the base game

- [ ] **58. Order rules:** three slots, progress, finishing, cancelling. (A35)
- [ ] **59. Order cards and the order box,** working with suggestions only. The Stone era is
  playable from start to end. (C26)

### Version 0.6, Stone to Bronze, with a rival

- [ ] **60. Research and what technologies do,** with the crossroads and ways of item 117. (A20, A21)
- [ ] **61. Settlement tiers and roles.** (A22)
- [ ] **62. Territory and influence,** changed by items 18 and 19. (A23)
- [ ] **63. Founding new settlements.** (A24)
- [ ] **64. Bronze era art:** buildings and places in the Stone era camp's style. Needs a mockup.
  (B15)
- [ ] **65. Territory on the map,** including the stages of a people. Look: mockup 0.2. (B16)
- [ ] **66. The technology tree screen.** Needs a mockup. (B17)
- [ ] **67. The civilisation's AI, second version.** (C13)
- [ ] **68. The balance harness,** many games run by the computer to test the numbers. (A25)
- [ ] **69. Rival civilisations and independent peoples.** (A26)
- [ ] **70. Diplomacy rules,** with war as in [WAR_DESIGN.md](WAR_DESIGN.md). (A27)
- [ ] **71. Decisions, first version.** (C14)
- [ ] **72. Every panel complete for the Stone and Bronze eras.** (C15)
- [ ] **73. First-time hints.** (C16)
- [ ] **74. Rival personalities.** (C17)
- [ ] **75. Diplomacy on the map.** (B19)
- [ ] **76. The diplomacy screen.** Needs a mockup. (C18)
- [ ] **77. Second speed check.** (B18)

### After version 0.6, optional

- [ ] **106. Optional: a trained rival.** An experiment: a model learns by playing many games (reinforcement
  learning) and sets a rival's priorities and orders, while the rule-based AI carries them out. It
  joins the game only if it is better and more fun than the rule-based rivals. Needs items 68, 69
  and 74. Added 2026-12-21, in Lucas's words: "yes add it".

### Version 0.7, Iron and Medieval eras, winning, multiplayer

- [ ] **78. Winning,** as designed in item 21. (A28)
- [ ] **79. Decisions, second version.** (C19)
- [ ] **80. The Iron and Medieval eras:** guilds, water mills, council votes, landmarks, cities
  over several regions. (A32)
- [ ] **81. Iron and Medieval art.** Needs a mockup. (B22)
- [ ] **82. The civilisation's AI, third version,** reaching the Medieval era. (C24)
- [ ] **83. Multiplayer:** the server, keeping every browser in step, the lobby and a load test.
  The lobby needs a mockup. (A30, A31, C21, A33)
- [ ] **84. Polish and third speed check.** (B23, B24)

### The eras after Medieval

Renaissance, Industrial and Modern, as in [ERAS_DESIGN.md](ERAS_DESIGN.md) (item 22). Item 24 decides
where each fits among the versions. Each era can be finished on its own.

- [ ] **85. The later eras in the simulation:** what each of the 31 technologies does, and the new rules
  of item 114. Renaissance, then Industrial, then Modern.
- [ ] **86. The later eras' art:** 20 kinds of building. Needs a mockup for each era.
- [ ] **87. The AI plays the later eras** and a test game reaches the end of the Modern era.

### Version 0.8, More ways to play

- [ ] **88. Sea travel.** (B20)
- [ ] **89. Scenarios:** the scenario format and six scenarios. (A29, C20, C23)
- [ ] **90. The map editor.** Needs a mockup. (B21)
- [ ] **91. The campaign.** (C22)
- [ ] **92. Orders typed in your own words,** read by an open-source model; the game still works
  without it. (C27)

### Version 1.0, Complete

- [ ] **93. Tune the numbers** with the balance harness. (R01)
- [ ] **94. Playtest rounds with outside players,** fixing each round's top problems. (R02)
- [ ] **95. Final art, colour-blind and contrast checks** in both themes. (R03)
- [ ] **96. Final speed check** on the target laptop. (R04)
- [ ] **97. Tutorial, advisor text and settings.** (R05)
- [ ] **98. Saves that still load, bug fixing, the release build and server hosting.** (R06)
- [ ] **99. The public site** with a playable build. (R07)
- [ ] **100. Release checklist and announcement.** (R08)

### Open items from earlier reports

- [ ] **102. Put the two fonts inside the game,** so lettering works offline (reports 009 to 011).
  Needs Lucas's OK.

### Open items from report 012

- [ ] **105. Numbers the design does not give yet:** how long a batch takes in the Industrial and
  Modern eras; how large forests, game herds and fishing grounds are (before item 29); how fast
  coffee, sugar, and potatoes and maize spoil; the food group of canned food; and what farms,
  pastures, plantations and coal mines cost (before item 47); and how the first buildings of the
  Industrial and Modern eras are paid for: decided in item 22, still to go into the data.

### Open items from report 016

- [ ] **107. A faster fingerprint of the world.** Once a game day the game makes a short code of the
  whole world, to prove that two computers agree. On a large world it takes about 200 ms, a visible
  hitch. Before item 33.
- [ ] **108. The huge world runs well enough to offer:** 8,000 land regions with 15 rivals. Test
  drawing it, speed up the simulation, and tell the player it needs a fast computer when they choose
  it (item 40). Added 2026-12-21, in Lucas's words: "i want to keep the option for players to have
  the too large world as well".

### Open items from report 017

- [ ] **109. What an empty region of a place looks like,** after a famine. Needs a mockup. Before
  item 50.
- [ ] **110. Ordering growth onto contested land:** selecting a striped region opens an order card with
  the ways to win it that are open, such as a border claim or a treaty. Once the land is won, the
  place spreads there. Needs a mockup of the card. With items 62, 70 and 75. Added 2026-12-21, in
  Lucas's words: "i like that change. lets put it down in the design plans/checklist".

### Open items from report 018

- [ ] **111. How the seat of a people looks in each era:** a Bronze or Iron era kingdom and empire have no
  approved look, because mockup 0.2 shows a castle. Needs a mockup. With items 64, 65 and 81.

### Open items from report 019

- [ ] **112. The look of the war cards:** declaring war with its goal, reason, push and forecast; a siege; the offer
  of peace; the last home. Needs a mockup. With items 71, 75 and 76.

### Open items from report 020

- [ ] **113. The look of winning during a game:** how far you and the others are, the messages of a last
  year, and the victory screen. Needs a mockup. With item 78.

### Open items from report 021

- [ ] **114. The new rules of the later eras:** ocean crossings and overseas crops for the Renaissance;
  pollution, factories and railways for the Industrial era; power, oil, runoff and dense cities for the Modern
  era. Designed with Lucas, one era at a time. Before item 85.
- [ ] **116. How fighters look in the later eras,** and perhaps in the Iron and Medieval eras. Needs a mockup. With
  items 81 and 86.
