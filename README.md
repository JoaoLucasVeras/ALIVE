# ALIVE

A real-time civilisation-building browser game. You guide one people from a Stone era camp towards
an empire: you set the priorities, give the orders and make the big decisions, and your
civilisation carries them out. It is in development.

## The mockups

These two approved mockups show how the game will look, and the game is built to match them. To try
one, download the repository and open the file in a browser.

### [Mockup 0.2: the larger world](docs/mockups/ALIVE-mockup-0.2.html)

Places that spread over several regions, five stages of a people from band to empire, and a world
of about 3,250 land regions. Its names and numbers are examples.

![Mockup 0.2: an empire and its neighbours on the world map](docs/approvals/011-larger-world/s4.jpg)

### [Mockup 0.1: the opening, the camp and the panels](docs/mockups/ALIVE-mockup-0.1.html)

The start of a game: the story, the first choices and the first camp by the river. The picture
shows the camp without its panels.

![Mockup 0.1: the Stone era camp](docs/approvals/011-larger-world/mockup-camp.jpg)

[More about the mockups](docs/mockups/README.md)

## Run the game

The game so far has the map, the panels with a sample game behind them, and the foundation of the
simulation. You need [Node.js 22](https://nodejs.org/) (22.11 or newer).

```
cd game
npm install
npm run dev
```

Then open http://localhost:5173. More in [the game's README](game/README.md).

## Find your way around

| What | Where |
| --- | --- |
| The newest version of everything | [docs/START_HERE.md](docs/START_HERE.md) |
| What is done and what is left | [docs/CHECKLIST.md](docs/CHECKLIST.md) |
| What the game is, and every design decision | [docs/GAME_VISION.md](docs/GAME_VISION.md) |
| How the game is built | [docs/ENGINE_DESIGN.md](docs/ENGINE_DESIGN.md) |
| How each step is made and approved | [docs/WORKFLOW.md](docs/WORKFLOW.md) and [the reports](docs/approvals) |
| Rules for AI coding agents | [AGENTS.md](AGENTS.md) |
| Meeting notes | [meetings](meetings/README.md) |

The earlier Python prototype is outdated and not part of the game; [its guide is here](docs/PROTOTYPE_README.md).
