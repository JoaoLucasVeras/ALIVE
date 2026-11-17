# ALIVE handoff — old sandbox notes

> **Working on the new game?** Start with [AGENTS.md](../AGENTS.md) at the
> repository root and your role brief in `docs/roles/`. This handoff mainly
> records the history and state of the old Python sandbox.

Updated 2026-11-09. The user is switching models after receiving the settlement
release for testing. No further expansion has been requested. Continue from
user testing feedback, not by repeating completed implementation or training.

## UI redesign in progress (2026-11-09)

The user's current priority is the viewer UI. Work is on branch
`ui/settlement-viewer-redesign` (created from the uncommitted tree; nothing is
committed or pushed). Stages 0-1 of `docs/UI_REDESIGN.md` are done: crisp
resolution-independent rendering, top status bar, settlement panel with rates
and warnings, explicit "Who decides" switch, Run menu with confirmations,
tooltips, plain-language events. Stage 2 is also done: hut clusters by population, deposit
icons with fill bars, work lines weighted by workers, drought tint, teaching arcs
and discovery tags. Stage 3 (technology tree, teaching flow) is next. Engine, contract and export format are untouched.
The rc1 viewer source survives only inside the rc1 wheel in
`tmp/settlement_wheels/`, because the file was never committed. Full suite:
53 tests, 50 passed, 3 optional legacy tests skipped. The handbook has not yet
been updated for the new interface.

## Web interface (2026-11-09, later the same day)

The user disliked the pygame interface and approved a browser interface from a
mockup. It is built: `python -m alive.settlement_web` (or `Start_ALIVE_Web.ps1`)
serves a local page at http://127.0.0.1:8765/. Files: `src/alive/settlement_session.py`
(shared helpers + headless `Session`), `src/alive/settlement_web.py` (stdlib
server), `src/alive/web/index.html` (page), `tests/test_settlement_web.py`,
`.claude/launch.json` (preview config). This is now the primary front end; the
pygame viewer is the fallback and its remaining stages are on hold. On 2026-11-16 the
page was changed to present time continuously ("days", smooth clock; engine still
discrete) and map overlaps were fixed. The user next wants a separate version
where the simulation itself is real-time; that is an engine change and has not
been started or designed. Decisions
are in `docs/UI_REDESIGN.md`. Still uncommitted and not pushed.

## Public site (2026-11-16)

GitHub Pages is enabled (build type: workflow) at
https://joaolucasveras.github.io/ALIVE/. `.github/workflows/pages.yml` runs
`docs/site/build_site.py`, which publishes a landing page (`docs/site/index.html`),
the handbook (`docs/handbook/dist`) and a replay demo: the real web page with its
server replaced by a recording of one engine run. The `github-pages` environment
allows deployments from `main` and `ui/settlement-viewer-redesign`. Work was
pushed to `origin/ui/settlement-viewer-redesign`; `main` is unchanged. The first
CI run failed on one legacy test, `test_defaults_and_legacy_switch_preserve_complete_traces`,
whose golden trace hash differs on Linux; it passes on Windows and is not yet fixed.

## New direction (2026-11-16)

ALIVE is becoming a real-time civilization-building game: one player-led
civilisation, AI and human neighbours, eras of history, no combat, campaign,
scenarios and multiplayer, targeting the end of April 2027. Read
`docs/GAME_VISION.md` first; it supersedes the product direction in
`docs/PROJECT_VISION.md`. The full technology and resource tree is in
`docs/TECH_TREE.md`, generated and checked by `python docs/design/tech_tree.py`
(edit the data there, not the Markdown). These documents are local only; the
user is still fine-tuning and has asked not to push them yet. Settled technical
direction: TypeScript engine shared by browser and server, WebSockets,
browser only, clean illustrated art. The engine design is in `docs/ENGINE_DESIGN.md`
(lockstep multiplayer, Web Worker single player, fixed-point determinism,
PixiJS + Preact, new code in a `game/` folder). The target look is
`docs/mockups/alive_game_concept.html` (published privately as an artifact).
`docs/BUILD_PLAN.md` splits the work into tasks for three people (A simulation,
B world and visuals, C player experience and AI). Next step: Milestone 0 in
that plan.

## Reading order

1. `docs/PROJECT_VISION.md`: agreed first release and long-term component catalog.
2. `docs/SETTLEMENT_RELEASE.md`: actual mechanics, commands, controls, evidence,
   and limitations.
3. This handoff: workspace state and continuation details.
4. `docs/handbook/dist/content.js`: canonical handbook source. Build with
   `node docs/handbook/build.mjs` to generate `docs/PROJECT_HANDBOOK.md` and
   `docs/handbook/ALIVE_Handbook.html`.

`docs/FINALIZATION_PLAN.md` is superseded. Its single-community scope and schedule
are historical. The handbook has a current settlement-release overlay above old
entries, not a complete rewrite of every historical task. Do not use old metrics
or PPO results as evidence for the new sandbox. README retains legacy commands.

## User direction

An approachable AI civilization sandbox for anyone to observe, control and test.
The first release has three fixed centers, separate populations, inventories,
workforces and knowledge. Desired outcomes are different development paths,
useful learned behavior, and technology diffusion. Users switch between manual
and AI control and change environmental conditions. No combat. Visible settlements
and a readable civilization-style presentation matter to the user.

Individual people, deeper graphs, buildings/logistics and LLM assistance are later
possibilities. The user prioritized a sound environment before serious training.
The small learner delivered here does not establish all the research ambitions.

## Current code

- `src/alive/settlements.py`: new deterministic engine; three fixed centers,
  workforce presets, proportional shared-deposit allocation, four technologies,
  consent-based teaching, population dynamics, ledgers, interventions and exports.
- `src/alive/settlement_learning.py`: shared tabular Q-learning and paired
  evaluation, using the standard library. Separate from legacy recurrent PPO.
- `src/alive/settlement_viewer.py`: World/Results/Compare/Guide, manual takeover,
  controller cycling, teaching, drought/recovery, history and save/load.
- `src/alive/data/`: bundled learned policy, training curve and benchmark.
- `Start_ALIVE_Settlements.ps1`: launcher. Package version: `2.0.0rc1`.
- `tests/test_settlements.py`, `tests/test_settlement_viewer.py`: new regressions.
- `.github/workflows/tests.yml`: CI added, not yet run on GitHub.

Launch the NEW simulation from the repository:

```powershell
.\.venv-viewer\Scripts\python.exe -m alive.settlement_viewer
```

`python -m alive.viewer` still opens the historical moving-community prototype.
New viewer starts paused: Space plays, N steps, 1/2/3 select centers. Selecting
work/research takes manual control; Control cycles Rules/Random/Manual/Learned.
Human interventions are logged. Recipient acceptance is a standing user-set
policy, not learned bargaining. Load restores the world/history and starts with
Rules; it does not restore controller RNG or manual assignments.

## Verification and limitations

- Full suite: 45 tests run, 42 passed, 3 optional legacy PyTorch/Gym tests skipped.
- 2026-11-09: all 9 settlement-specific tests passed again.
- Handbook: all 47 browser checks passed; HTML and Markdown synchronized.
- Final wheel rebuilt after benchmark-header alignment fix on 2026-11-09.
- Fresh isolated environment `tmp/settlement_clean` installed the final wheel,
  completed 256 learned turns and rendered Compare. Bundled data loaded from the
  installed package, not an editable checkout.
- QA screenshots in `tmp/settlement_qa/` were visually inspected; some predate
  final label alignment. They are not canonical source.
- GUI launch succeeded on 2026-11-09. Shell window-title queries were blank;
  inspect again before claiming anything about the currently visible UI.

Three independent Q-learning runs trained 500 episodes of 256 turns. Evaluation
world seeds: 950000–950019. Bundled policy uses training seed 1, chosen before
final evaluation. Evidence: `docs/handbook/evidence/settlement-policy1-evaluation.json`
through `settlement-policy3-evaluation.json`.

Bundled mean total final population: stable 132.24 vs Rules 135.56 and Random
132.27; scarcity 69.43 vs Rules 71.04 and Random 70.68. Stable shortages improve,
but consistent population superiority is NOT demonstrated. Teaching has an
explicit reward; do not claim emergent altruism. Technology completion is easy;
rich specialization remains unproven. `settlement-release-evaluation.json` is an
earlier diagnostic, not final evidence. Functional coverage is ready for acceptance
testing; the broader research/product outcomes are not all validated.

## Workspace and publication

- Repository: `C:\Users\Joaol\Documents\ChatGPT\ALIVE`.
- Branch: `version-1.3-population-dynamics`; pulled base `c92eda9`.
- Many modified/untracked files are intentional conversation work. Settlement
  release and earlier growth/RL integration changes are uncommitted and NOT pushed.
- Untracked user documents in `output/documents` and `output/pdf` predate this work.
  Preserve them; do not indiscriminately include them in commits.
- Earlier legacy integration edits remain in observations, episode, Gym adapter,
  train, evaluate, rl_policy and the old viewer, with `test_growth_rl.py`.
- Wheel: `tmp/settlement_wheels/alive_simulation-2.0.0rc1-py3-none-any.whl`.
  Temporary files, raw results, virtual environments and build outputs are ignored.
- Do not push, merge, reset or clean the working tree without user direction.

## Next steps after user testing

1. Address concrete usability and simulation issues reported by the user.
2. Review whether aggregate workforce presets and global teaching match the vision.
3. Improve meaningful technology choices and validate learning; current policies
   do not reliably outperform baselines and technology progression is easy.
4. Keep vision, release guide, evidence and handbook synchronized.

The earlier interruption was an automatic-approval workspace-credit failure.
The final build and launch subsequently succeeded. Do not repeat all work because
of the model switch.
