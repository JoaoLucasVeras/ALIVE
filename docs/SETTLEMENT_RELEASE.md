# ALIVE settlement sandbox: first-release test guide

Status: 2.0.0rc1, ready for hands-on acceptance testing. The functional sandbox
is implemented; strong learned performance and rich specialization are not yet
demonstrated. Do not interpret the release label as scientific validation.

## Run

From the repository folder:

```powershell
.\.venv-viewer\Scripts\python.exe -m alive.settlement_viewer
```

The browser interface is the recommended way to use the sandbox and needs no
extra packages: run `Start_ALIVE_Web.ps1` or `python -m alive.settlement_web`,
which opens http://127.0.0.1:8765/ (see `docs/UI_REDESIGN.md`). The command
above opens the older pygame window.

Or run `Start_ALIVE_Settlements.ps1`. For a clean installation, use Python 3.11+
and `python -m pip install ".[viewer]"` in a virtual environment. Then run
`python -m alive.settlement_viewer`. The bundled learned policy uses only Python's
standard library; PyTorch is not needed. The original `alive.viewer` remains the
historical moving-community prototype.

## First walkthrough

The interface was reorganized on 2026-11-09 (stages 0-1 of `docs/UI_REDESIGN.md`);
mechanics are unchanged. Hover any control, stockpile row or deposit for details.

1. Open the sandbox; it starts paused on seed 42 in a stable world.
2. Select Alder, Brook or Cedar by clicking its center or pressing 1/2/3.
3. Press Play or Space. The top bar shows the turn and food regrowth; the right
   panel shows people, workers, stockpile changes per turn and warnings.
4. Open Results to see population curves, the ledger and plain-language events.
5. Under "Who decides", choose You, or click a work plan or legal research action
   to take control. The assignment repeats each turn. Choose Rules AI, Learned AI
   or Random AI to hand control back.
6. To teach, select a knowledgeable donor, choose a recipient and click a legal
   technology. The recipient must accept knowledge and possess prerequisites;
   the tooltip states what is missing.
7. Schedule drought: food renewal falls after 20 turns and returns after 60.
8. Inspect history with the arrow buttons, Left/Right keys or by clicking the
   history bar. Return to Live to resume.
9. Run menu: save the run; Load last saved run restores the world and history.
   Restart, next seed and scenario switch ask for a second click mid-run.

Load an earlier file with `python -m alive.settlement_viewer --load PATH`.
Loading is paused and uses Rules controllers; it does not restore a random
controller's RNG or manual assignment. Historical frames are read-only.

## Economic specification

Turns are abstract decision intervals, not literal years. Each center begins
with 30 people; 60% form its workforce. Centers do not move. Deposits within six
map units are accessible. Output is 0.48 units per worker, divided by
`1 + 0.12 * distance`; Tools multiplies it by 1.3. The community picks the highest
immediate-yield accessible deposit per resource. Shared claims split available
resources proportionally. There are no independently simulated workers.

Allocation presets (food/wood/stone): balanced 65/22/13%, food 90/6/4%, wood
40/55/5%, stone 40/5/55%. Research and teaching use 58/14/8%, reserving the
remaining 20% for knowledge work. They cannot use the same labor twice.

Turn order: scheduled events; maintenance; research commitments and progress;
gathering requests; proportional extraction; accepted teaching; consumption;
deaths; births; stockpile decay; deposit renewal. Requests use pre-turn state.
New knowledge becomes operational at the next maintenance phase.

Food demand is 0.075 per person. Fire and Cooking multiply food value by 1.1 and
1.25. Natural deaths are 0.1% per turn; shortage adds 0.8 deaths per missing food
unit. Births are limited by a six-turn food reserve, 0.8% population growth, and
a population cap of 90. Each birth costs one food. Below 0.1 population, the
settlement collapses. Decay is 0.8% per turn, reduced to 0.2% by active Storage.

Research costs (food/wood/stone): Fire 0/6/0; Cooking 3/4/0; Tools 0/4/5;
Storage 0/8/4. Costs are paid once. Work adds workforce * 20% / 28 progress per
research turn, capped at 25%. Prerequisites are Fire -> Cooking and Tools ->
Storage. Technology upkeep is recorded separately from other spending.

Teaching costs two wood plus reserved work time. It instantly conveys one known
technology to an eligible, living, consenting recipient. Knowledge is public;
stockpiles stay private to each community's controller. Acceptance is a user-set
standing policy, not an independently learned bargaining decision. Exchange is
global in this small prototype; trade routes and resource barter are deferred.

## Learned controller and limits

The new controller uses tabular Q-learning, shared across the three communities.
Its discretized observation includes food reserves, wood/stone thresholds,
knowledge, local food availability and population scale. Legal action masks
expose eligible research and teaching. Unseen states choose the first legal
action (balanced work); there is no scripted-rule fallback.

Reward includes population change, survival, shortage penalties, discovery and
successful teaching. Therefore exchanges alone do not prove spontaneous altruism.
Training curves are diagnostics; held-out outcomes establish performance. Manual
interventions are logged and should not be pooled with independent AI evaluation.

```powershell
python -m alive.settlement_learning train --episodes 300 --seed 0 --policy results/my_policy.json
python -m alive.settlement_learning evaluate --episodes 20 --policy results/my_policy.json --output results/my_evaluation.json
python -m alive.settlement_viewer --policy results/my_policy.json
```

The existing recurrent PPO belongs to the old single-community engine. This
settlement policy is a separate, smaller RL implementation with a versioned
environment/action contract. It is not evidence that the previous PPO learned.

## Scope and release checks

Implemented: three centers, separate economies and knowledge, population dynamics,
resource contention, branching technology, consent-based teaching, Rules/Random/
Learned/Manual, takeover, environmental changes, schedules, inspection, replay
history, state loading, full JSON export and headless paired evaluation.

Deferred: individual people, buildings, city founding, resource trading, learned
acceptance negotiations, larger graphs and polished commercial-game artwork.
The world is public within working radius; this release does not implement fog
of war or historical realism. Fixed centers and aggregate workers are intentional.

Correctness checks cover conservation, labor limits, contention, illegal action
rejection, prerequisites, consent, knowledge costs, deterministic traces, state
restoration, learned-policy loading and viewer control transitions. Findings from
the initial policy evaluation are recorded alongside the release evidence.

## Measured release evidence

Three independent Q-learning runs (seeds 1, 2, 3) trained for 500 episodes each,
256 turns, alternating stable and scarcity worlds. Evaluation uses world seeds
950000–950019, disjoint from all training seeds. The first trained policy is
bundled, chosen before inspecting these final results.

| Environment | Rules population | Random population | Bundled learned population | Learned shortage / Random shortage |
| --- | --- | --- | --- | --- |
| Stable | 135.56 | 132.27 | 132.24 | 15.40 / 22.83 |
| Scarcity | 71.04 | 70.68 | 69.43 | 55.39 / 53.31 |

Population is the final total across three settlements, starting at 90. Across
the three training runs, learned stable population ranged 131.80–133.08 and
scarcity population 66.02–70.22. These runs do not demonstrate a consistent
population advantage over Random or Rules. The bundled policy reduces stable
shortages, discovers/adopts all four technologies in both scenarios, and makes
1.6 / 1.7 exchanges on average. These are observed behaviors, not claims of
optimal strategy, generalization beyond tested scenarios, or emergent altruism.

The rule baseline now teaches when eligible after protecting its resource
reserves. It produces six successful transfers per run in these scenarios.
That behavior is explicitly scripted. Technology completion is currently easy
for all controllers; deeper specialization remains a design limitation to review.

Evidence: `docs/handbook/evidence/settlement-policy1-evaluation.json` through
`settlement-policy3-evaluation.json`. The earlier `settlement-release-evaluation.json`
is a preserved diagnostic for the initial 128-turn training run and earlier rule
policy, not the final benchmark. The Compare tab displays the packaged policy's
independent benchmark, not an intervention-adjusted comparison to the live run.

Verification: 45 tests ran, 42 passed, 3 optional old-engine RL tests skipped.
The new dependency-free learner's smoke test passed. Automated conservation,
technology effects, drought/recovery, shared deposits, transfer consent, replay,
and manual controls passed. Windows visual inspection covered World and Results;
the package build passed. A fresh isolated virtual environment installed the
2.0.0rc1 wheel with Pygame, loaded its packaged learned policy, completed a full
256-turn learned run, and rendered Compare successfully. All 47 handbook browser
checks passed. The new CI workflow has been added but has not run on GitHub.
