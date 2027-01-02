# Completion checklist

Updated 2027-01-02. Everything needed to complete ALIVE, in three groups: **Done**, **Now** and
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

Count on 2027-01-02: 75 done, 0 now, 63 left to do (138 items).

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
- [x] **24. The build order rewritten for items 17 to 23 and 117:** 13 versions, new tasks, the tasks that change, and
  where each fits. [BUILD_PLAN.md](BUILD_PLAN.md#build-order), report 024, approved 2026-12-21.
- [x] **26. Map state:** what every region holds, who owns, claims and has seen it, the lists of peoples and
  settlements, a check for broken maps and a small test map. Report 025, approved 2026-12-21. (A08)
- [x] **27. The map generator:** a new map for each game, with one continent, several continents or islands, in
  the four sizes, and a small warm land across the ocean on every world (item 115). Report 026, approved 2026-12-21.
  (B05)
- [x] **28. Resources and fair starts:** where every resource lies, with the six new ones of item 117, a fair start
  for each people, special sites, and one independent people for every 50 regions. Report 027, approved 2026-12-22.
  (B06)
- [x] **29. Deposits** that run down as they are worked: how much each region holds, what grows back, tired soil, and
  ore, coal and oil hidden until a people can find them. Report 028, approved 2026-12-22. (A09)
- [x] **30. Fog of war:** what each people sees from its land, settlements and scouts, what it remembers, shared maps,
  and land put on a map by a discovery. Report 029, approved 2026-12-22. (A10)
- [x] **31. Opening choices:** the priorities and way of life chosen before a game are part of the new world, rivals start
  balanced, and choices that break the rules are refused. Report 030, approved 2026-12-22. (A34)
- [x] **32. Saved games:** a whole world as a small file, and back exactly as it was. Damaged files and saves from
  another version are refused with the reason. Report 031, approved 2026-12-22. (A11)
- [x] **107. A faster fingerprint of the world:** the short code that proves two computers agree is made a twentieth at
  a time, so it no longer stops the game. Report 032, approved 2026-12-23. (A36)
- [x] **33. The simulation in its own thread in the browser,** so that a heavy moment in the world never freezes the
  screen. It pauses while another browser tab is showing. Report 033, approved with changes 2026-12-24. (A19)
- [x] **34. Live game data for the panels:** the game starts a new generated world with a first camp of ten, and the panels
  show what that people knows. What the world does not have yet is left out. Report 034, approved 2026-12-24. (C12)
- [x] **35. Terrain drawn from the generated map:** main ground and coastlines from far away, mixed ground, rivers and
  lakes from nearer. A large map runs at 60 pictures a second on Lucas's laptop. Report 035, approved 2026-12-25. (B07)
- [x] **36. Forests, hills, mountains and rivers:** new artwork at every zoom, everything on its own ground and clear of
  rivers, and forests that thin out with their wood. Report 036, approved 2026-12-25. (B08)
- [x] **37. Borders, fog and the small map:** a colour and a shape for each people that colour-blind players can tell
  apart, covered and pale land, and a small map that moves the view. Report 037, approved 2026-12-25. (B09)
- [x] **38. Clicking and pointing on the map:** a small card beside the mouse, a panel with bars about any region, and
  Tab to go round the settlements. Only what the people knows is shown. Report 038, approved 2026-12-25. (C05)
- [x] **39. The top bar with real numbers:** people, era, date, speed, and boxes for stores and research that appear once
  the world has them. A box warns 15 days before a store runs out, and a button opens the boxes that do not fit.
  Report 039, approved 2026-12-25. (C08)
- [x] **40. The new game screen:** two screens before a game, for the world and for how it is won, and a quick start.
  The last choices are remembered, and what cannot be played yet is grey and says "comes later".
  Report 040, approved 2026-12-25. (C06)
- [x] **41. The opening story:** the walk to the valley, naming your people, way of life, priorities, Begin and Skip.
  The game begins with those choices. Report 041, approved 2026-12-26. (C25)
- [x] **102. The two fonts inside the game,** Inter and Space Grotesk, so that it looks the same without internet.
  Report 042, approved 2026-12-27. (C28)
- [x] **42. People: births, deaths, food and growth,** and winter. Each person eats 0.4 food a day. Camps in the game
  start to eat once they have a store, items 43 to 47. Report 043, approved 2026-12-27. (A12)
- [x] **137. Version 0.3 for teammates,** on the [versions page](https://claude.ai/artifact/WtBCQvU3D3bktpzKqZUv1j),
  with notes on what changed. This finishes version 0.3. Report 044, approved 2026-12-28.
- [x] **43. Work: who does which job.** A plan with shares becomes whole workers each morning. Nobody works in the game
  until its AI makes the plans, item 55. Report 045, approved 2026-12-28. (A13)
- [x] **44. Gathering and tools.** Wood, food and stone from the land, never more than it has left, hides with game, and tools
  that make work faster and wear out. Flint really saves 9% of all work. Report 046, approved 2026-12-29. (A14)
- [x] **45. Stores, roads and spoilage.** Places joined by road share one store, a store has only so much room, and food
  goes bad. No camp in the game has a store until its AI is built, item 55. Report 047, approved 2026-12-30. (A15)
- [x] **46. Crafting.** People turn materials into goods in batches, up to five in one building, and a building that runs out
  says what is missing. Nobody crafts in the game until its AI is built, item 55. Report 048, approved 2026-12-30. (A16)
- [x] **47. Building.** Each place has a list of what to build. Materials are set aside when a building starts, and up to
  five builders work on it until it stands. Farms, pastures, plantations and coal mines have a price. Nobody builds in
  the game until its AI is built, item 55. Report 049, approved 2026-12-30. (A17)
- [x] **48. Replays and the replay checker.** The game records how a world was started and every command. A tool plays
  it again and compares every day, and GitHub does so with two recorded games. Recordings from an older version are
  refused. Report 050, approved 2026-12-30. (A18)
- [x] **49. Drawing from the simulation's changes.** When a place appears or grows, or land is discovered, only that part
  of the map is drawn again. Names show the real number of people, and places have a mark from far away. Report 051,
  approved 2026-12-30. (B14)
- [x] **50. Settlement layouts** generated from the simulation, on one region. Every real house is one hut, workshops stand
  on ground that suits them, fields lie next door, and two people build each one step by step. Nothing that stands ever
  moves. Report 052, approved 2026-12-31. Several regions are item 109. (B11)
- [x] **51. Roads on the map.** Dirt and paved roads from the world's own roads, around houses and over rivers on bridges. A
  new road is laid bit by bit, and a cut one fades. Report 053, approved 2026-12-31. How many days of work a road takes stays
  open until before item 63. (B13)
- [x] **52. A living map.** People walk to their real jobs and bring home what they found, carriers go from store to store,
  homes and kilns smoke, and the land goes through four seasons. Report 054, approved 2026-12-31. People at jobs show in the
  real game with item 55, carriers with item 63. (B12)
- [x] **54. The settlement panel with real data.** What a place needs to grow, its food, homes, buildings and work, and
  everything in store in three groups. Report 055, approved 2027-01-01. Work and goods fill it in the real game with item 55,
  roles come with item 61, and the places of other peoples with item 72. (C07)
- [x] **55. The civilisation's AI, first version:** once a day the people look at food, homes, tools and storage, decide
  who works where and what to build, and keep the reason. They gather up to two regions away. Report 056, approved
  2027-01-01. (C09)

- [x] **56. The guidance panel:** it says what people will do after a change and when, and marks what counts later. Phones
  start closer to the camp. Report 057, approved 2027-01-01. (C10)
- [x] **57. Advisors, first version:** the Steward says what your people do and why, urgent news stays on top until the
  danger is over, and a click leads to the place. The other three say what they wait for. Report 058, approved
  2027-01-01. (C11)
- [x] **136. The save and load screen:** buttons to save and load, a list of saves, automatic saving, files to download, and a
  button that saves a recording. A loaded game keeps its messages and its recording. Report 059, approved 2027-01-01.
  (C37)
- [x] **138. Version 0.4 for teammates,** on the [versions page](https://claude.ai/artifact/WtBCQvU3D3bktpzKqZUv1j), with
  notes on what changed, how to send a recording of a bug, and a question about speed, as item 53 is postponed.
  Report 060, approved 2027-01-01.
- [x] **60. Research, and what the Stone technologies do:** people learn by themselves, farms, and the Scholar. Flint
  knapping stays known from the start. Four technologies wait for the steps that use them. Report 061, approved
  2027-01-01. (A20, A21)
- [x] **118. Droughts and floods:** a place has a bad year about every 5 years. A drought takes all food for one season, in
  autumn; a flood takes half for 8 days and leaves richer soil. The Steward warns five days before, and people gather more.
  Report 062, approved 2027-01-01. (A37)
- [x] **61. Villages, towns and roles:** a camp becomes a village with 50 people, a storehouse and food for a season, and
  is then good at farming, timber, mining or learning. The rule for towns is built and tested, and a town can be reached in
  play from item 122. Report 063, approved 2027-01-01. (A22)
- [x] **119. Places spread over regions,** by the rules of item 18. A village with more than 100 people takes the best
  free region beside it. Until item 62 builds borders, that is any land nobody owns. Report 064, approved
  2027-01-01. (A38)
- [x] **66. The technology tree screen:** all seven eras, with what your people know and learn, live. Press a technology to
  see whether they would pick it, and why. The Research box in the top bar opens it. Report 065, approved 2027-01-01.
  (B17)
- [x] **62. Claims and borders:** the land around the places of a tribe slowly becomes its own, and a tribe's places spread
  only inside it. A band holds only the land it stands on. Nobody can become a tribe before item 121, and contested land
  is item 124. Report 067, approved 2027-01-01. (A23)
- [x] **109. Places drawn over several regions:** houses fill the second region, a street joins both parts, with a bridge
  over a river, and land that a famine left empty looks left behind. Report 066, approved 2027-01-01. (B25)
- [x] **120. Scouts:** one of your people walks out, lifts the fog two regions around them and comes home, as Exploration
  says. The Pathfinder tells what they found. Lucas moved it before item 63, so that new camps have known land to go to.
  Sending one yourself is item 58. Report 068, approved 2027-01-01. (A40)
- [x] **68. The balance harness:** the computer plays 50 games by itself in one to two minutes, and charts show how fast
  peoples grow, when they go hungry and where they get stuck. Report 070, approved 2027-01-02. (A25)
- [x] **63. Founding new settlements:** ten people leave a village for good free land when Expansion is High or the village
  is full, found a camp, and get a road home once it feeds itself. Hide working opened here, for cold land. Report 069,
  approved 2027-01-02. (A24)

## Now

Nothing in the game's rules. Item 71 or item 121 can come next. Each needs a breakdown and Lucas's go-ahead first.

## Left to do

In the [build order](BUILD_PLAN.md#build-order), version by version.

### Version 0.4, A living camp

- [ ] **53. First speed check.** Postponed, with no date: on 2026-12-31 Lucas said "We will push the speed check for
  later". Later items do not wait for it. (B10)

### Version 0.5, The Stone era

- [ ] **71. Decisions, first version.** (C14)
- [ ] **121. From band to tribe,** the first step of item 19. (A39)
- [ ] **58. Order rules:** three slots, progress, finishing, cancelling. (A35)
- [ ] **67. The civilisation's AI, second version,** for the whole Stone era. The six priorities change what people
  do from here on, as agreed with item 55. Technology does since item 60. Slash-and-burn opens here, for places without
  plains. (C13)
- [ ] **59. Order cards and the order box,** working with suggestions only. (C26)
- [ ] **65. Territory on the map,** with the border of a tribe. Look: mockup 0.2. (B16)
- [ ] **73. First-time hints.** (C16)

### Version 0.6, Stone to Bronze, with a rival

- [ ] **122. What the Bronze technologies do.** Charcoal burning opens here, as bronze needs charcoal. (A41)
- [ ] **123. Crossroads and ways,** by the rules of item 117, with the Bronze crossroads. (A42)
- [ ] **25. Optional: each people builds in its own way,** instead of differing only in colour.
  A mockup, if Lucas wants it. Decided no later than item 64.
- [ ] **64. Bronze era art:** buildings and places in the Stone era camp's style. Needs a mockup.
  (B15)
- [ ] **69. Rival civilisations and independent peoples.** (A26)
- [ ] **124. Contested land and influence.** Storytelling opens here. (A43)
- [ ] **70. Diplomacy rules:** trust, deals and pressure. War is item 127. (A27)
- [ ] **125. The civilisation's AI in the Bronze era.** (C29)
- [ ] **74. Rival personalities.** (C17)
- [ ] **79. Decisions, second version:** offers from rivals. (C19)
- [ ] **72. Every panel complete for the Stone and Bronze eras.** Also shows what you know of the places of other peoples,
  moved here from item 54. (C15)
- [ ] **75. Diplomacy on the map.** Embargoes and alliances need a mockup. (B19)
- [ ] **76. The diplomacy screen.** Needs a mockup. (C18)
- [ ] **110. Ordering growth onto contested land:** selecting a striped region opens an order card with
  the ways to win it that are open, such as a border claim or a treaty. Once the land is won, the
  place spreads there. Needs a mockup of the card. Added 2026-12-21, in
  Lucas's words: "i like that change. lets put it down in the design plans/checklist". (C30)
- [ ] **77. Second speed check.** (B18)

### After version 0.6, optional

- [ ] **106. Optional: a trained rival.** An experiment: a model learns by playing many games (reinforcement
  learning) and sets a rival's priorities and orders, while the rule-based AI carries them out. It
  joins the game only if it is better and more fun than the rule-based rivals. Needs items 68, 69
  and 74. Added 2026-12-21, in Lucas's words: "yes add it".

### Version 0.7, Iron and Medieval eras

- [ ] **88. Sea travel.** Harbours and sea routes need a mockup. (A44, B20)
- [ ] **126. Chiefdom, kingdom and empire,** the later steps of item 19. (A45)
- [ ] **80. The Iron and Medieval eras:** guilds, water mills, landmarks, cities
  over several regions. The council is item 133. (A32, A50)
- [ ] **81. Iron and Medieval art.** Needs a mockup. (B22, B29)
- [ ] **111. The stages of a people on the map,** and how the seat looks in each era: a Bronze or Iron era kingdom and
  empire have no approved look, because mockup 0.2 shows a castle. Needs a mockup. (B28)
- [ ] **82. The civilisation's AI, third version,** reaching the Medieval era. (C24)
- [ ] **84. Polish and third speed check.** (B23, B24)

### Version 0.8, War and winning

- [ ] **127. War,** by the rules of item 20. War over water needs rules decided with Lucas. (A46)
- [ ] **128. Loyal peoples, and allies in war.** (A47)
- [ ] **129. Places that can change sides,** the optional setting. Its rules are decided with Lucas first. (A48)
- [ ] **130. Great projects,** by the rules of item 23, with the six approved drawings. (A49, B26)
- [ ] **78. Winning** by Prosperity, Knowledge and Conquest, as designed in item 21. Influence is item 133. (A28)
- [ ] **133. The council, and winning by Influence.** (A51)
- [ ] **131. Rivals at war and in the race to win.** (C31)
- [ ] **132. War on the map.** Look: [mockup 0.3](mockups/ALIVE-mockup-0.3.html). (B27)
- [ ] **116. How fighters look in the later eras,** from the Iron era on. Needs a mockup. With
  items 132 and 86.
- [ ] **112. The war cards:** declaring war with its goal, reason, push and forecast; a siege; the offer
  of peace; the last home. Needs a mockup. (C32)
- [ ] **113. Winning on the screen:** how far you and the others are, the messages of a last
  year, great projects, and the victory screen. Needs a mockup. (C33)
- [ ] **108. The huge world runs well enough to offer:** 8,000 land regions with 15 rivals. Test
  drawing it, speed up the simulation, and tell the player it needs a fast computer when they choose
  it. Added 2026-12-21, in Lucas's words: "i want to keep the option for players to have
  the too large world as well". (B30)

### Versions 0.9, 0.10 and 0.11: Renaissance, Industrial and Modern

One version for each era, as in [ERAS_DESIGN.md](ERAS_DESIGN.md) (item 22). Each can be finished on its own.

- [ ] **114. The new rules of the later eras:** ocean crossings and overseas crops for the Renaissance;
  pollution, factories and railways for the Industrial era; power, oil, runoff and dense cities for the Modern
  era. Designed with Lucas, one era at a time, each before its part of item 85.
- [ ] **85. The later eras in the simulation:** what each of the 31 technologies does, and the new rules
  of item 114. Renaissance, then Industrial, then Modern. (A53, A54, A55)
- [ ] **86. The later eras' art:** 20 kinds of building. Needs a mockup for each era. (B31, B32, B33)
- [ ] **87. The AI plays the later eras** and a test game reaches the end of the Modern era. (C34, C35, C36)
- [ ] **135. Speed check with all seven eras.** (B34)

### Version 0.12, Playing together

- [ ] **83. Multiplayer:** the server, keeping every browser in step, the lobby and a load test.
  The lobby needs a mockup. (A30, A31, C21, A33)
- [ ] **134. Rules for several players:** decisions without a pause, war and votes between players, and what
  happens when somebody leaves. (A52)

### Version 0.13, More ways to play

- [ ] **89. Scenarios:** the scenario format and six scenarios. (A29, C20, C23)
- [ ] **90. The map editor.** Needs a mockup. (B21)
- [ ] **91. The campaign,** seven chapters, one for each era. (C22)
- [ ] **92. Orders typed in your own words,** read by an open-source model; the game still works
  without it. (C27)

### Version 1.0, Complete

- [ ] **93. Tune the numbers** with the balance harness. Report 070: with a village's crowding, "Full
  meals always" now costs lives but brings no faster growth, and a farming village grows to nearly twice as many people. (R01)
- [ ] **94. Playtest rounds with outside players,** fixing each round's top problems. (R02)
- [ ] **95. Final art, colour-blind and contrast checks** in both themes. (R03)
- [ ] **96. Final speed check** on the target laptop. (R04)
- [ ] **97. Tutorial, advisor text and settings.** (R05)
- [ ] **98. Saves that still load, bug fixing, the release build and server hosting.** (R06)
- [ ] **99. The public site** with a playable build. (R07)
- [ ] **100. Release checklist and announcement.** (R08)

### Across several versions

- [ ] **105. Numbers the design does not give yet:** whether bread should feed more people than the grain in
  it, because four grain make one bread now (before farms and milling); how fast coffee, sugar, and potatoes and maize spoil
  (with the Renaissance); how long a road can be for places to share a store before the wheel (before item
  122); the food group of canned food, how long a batch takes in the Industrial and Modern eras, and how
  their first buildings are paid for, decided in item 22 and still to go into the data (with those eras). The
  size of forests, game herds and fishing grounds was decided on 2026-12-22, for item 29. What fire keeping and
  baskets do was decided on 2027-01-01, for item 60. That each region of a road takes 50 days of work was decided on
  2027-01-01, for item 63.
