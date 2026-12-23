# The world size speed test

Answers one question: how large a world, with how many civilisations, can the simulation run?

Most rules of the game do not exist yet. **Every rule in this folder is a stand-in.** It does about
as much work as the design says the real rule will do, with the real design data, and the real tick
loop, number helpers and hex maths. It is not the game's rule, and nothing here is a design decision.

The test world is a hard case on purpose: a late game in which the land is nearly full, every people
is an empire, everybody has seen the whole map, and a quarter of the neighbours are at war.

- `npm run speed` measures every size. `npm run speed -- 1800x9` measures one: land regions x
  civilisations.
- When a real rule is built, replace its stand-in and measure again.

The regions, claims and fog are the game's own since 2026-12-21 (report 025); peoples, places and
every rule are still stand-ins. The regions hold more now, which costs time. Before and after, on
one cloud computer with Node.js 22, in milliseconds (averages of two runs; 8,000 x 16 ran once):

| Land regions | Civilisations | Average tick | `hashWorld`, once a day |
| ------------ | ------------- | ------------ | ----------------------- |
| 800          | 3             | 0.26 to 0.29 | 19 to 29                |
| 1,800        | 5             | 0.66 to 0.75 | 44 to 63                |
| 3,250        | 7             | 1.4 to 1.7   | 80 to 124               |
| 8,000        | 16            | 5.5 to 7.2   | 220 to 306              |

The target laptop was not measured again. The table below is from before the change.

## Results, 2026-12-21

Ryzen 7 5825U (the target laptop), Node.js 22 in a Linux virtual machine, one game year. Milliseconds.
The design's limits are 4 for an average tick and 10 for the worst; at fast speed a tick has 50.

| Land regions | Civilisations | Average tick | Slowest 1 in 100 | Worst tick  | `hashWorld`, once a day |
| ------------ | ------------- | ------------ | ---------------- | ----------- | ----------------------- |
| 80           | 3             | 0.1          | 0.9              | 2.1         | 8                       |
| 450          | 3             | 0.3          | 1.4              | 2.5         | 32                      |
| 800          | 3             | 0.5 to 0.6   | 1.9 to 5.3       | 4.4 to 9.5  | 49 to 53                |
| 800          | 6             | 0.6          | 2.4              | 3.1         | 51                      |
| 1,200        | 5             | 0.8          | 2.5              | 3.2         | 74                      |
| 1,800        | 5             | 1.1          | 3.0 to 3.5       | 4.3 to 5.5  | 110 to 113              |
| 1,800        | 8             | 1.3          | 3.6              | 5.1         | 114                     |
| 2,400        | 7             | 1.7          | 4.7              | 6.5         | 147                     |
| 3,250        | 7             | 2.4 to 2.5   | 6.3 to 6.8       | 7.7 to 10.0 | 196 to 206              |
| 3,250        | 10            | 3.4          | 8.1              | 16.9        | 203                     |
| 3,250        | 16            | 4.2          | 8.2              | 16.3        | 217                     |
| 5,000        | 8             | 4.1          | 10.1             | 25.8        | 341                     |
| 5,000        | 10            | 4.6          | 12.1             | 23.6        | 341                     |
| 5,000        | 16            | 5.7          | 10.9             | 20.2        | 330                     |
| 8,000        | 16            | 11.7         | 22.6             | 39.6        | 539                     |

800 x 3 and 1,800 x 5 ran three times and 3,250 x 7 four times; the others once. The last column is the
fingerprint of that time.

## The fingerprint, 2026-12-23

It now reads the numbers directly, and a twentieth of the world in each tick (report 032). One cloud computer (Xeon at
2.6 GHz) with Node.js 22, two runs of 20 days in a new world and two in a late game. Milliseconds. The target laptop was
switched off, so it was not measured.

| Land regions | Civilisations | Before, in one tick once a day | Now, longest tick | Now, a whole day |
| ------------ | ------------- | ------------------------------ | ----------------- | ---------------- |
| 800          | 3             | 32 to 75                       | 3.1               | 2 to 5           |
| 1,800        | 5             | 71 to 83                       | 4.6               | 5 to 6           |
| 3,250        | 7             | 118 to 155                     | 1.6               | 10 to 12         |
| 8,000        | 16            | 345 to 557                     | 7.5               | 35 to 59         |

`npm run speed` gives `fingerprint` and `worstFingerprint` for each tick, and `wholeFingerprint` for `hashWorld`.
