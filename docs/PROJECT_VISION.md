# ALIVE: release vision and long-term component catalog

> **2026-11-16:** the team is turning ALIVE into a real-time civilization-building
> game. Where this document and [GAME_VISION.md](GAME_VISION.md) disagree, the game
> vision takes precedence.

Implementation update: the first-release settlement sandbox is available for
acceptance testing via `python -m alive.settlement_viewer`. See
[release guide and measured limitations](SETTLEMENT_RELEASE.md). Functional
coverage is implemented; consistent learned superiority and rich development
divergence remain unproven. The mature component catalog remains future scope.

Status: first-release direction agreed in project discussion; long-term catalog
is a proposed destination, not a commitment to implement every feature.

## Vision

ALIVE is an interactive AI civilization sandbox where people can observe,
control, and experiment with how settlements survive, develop technologies,
and exchange knowledge in a changing world. Anyone should be able to launch
a prepared simulation; advanced users can configure experiments and train agents.

Three outcomes define the project: settlements develop differently, agents learn
useful strategies through reinforcement learning, and knowledge spreads through
discovery, adoption, and exchange. Differences must be traceable to conditions,
actions, and interactions rather than assumed to be evidence of intelligence.

Settlements have persistent centers, populations, workforces, inventories, and
knowledge. A community controller allocates work and makes development decisions.
Individual autonomous villagers are a possible later abstraction.

The user can switch between observation and direct control, alter environmental
conditions, and inspect consequences. Training and running a saved policy are
separate modes. Record interventions so assisted runs are distinguishable from
independent AI results. Use original visuals inspired by readable civilization
and resource-management games; combat is outside the agreed vision.

## First complete release: active product target

| Component | Bounded release scope | Completion evidence |
| --- | --- | --- |
| World | Small seeded map; configurable resource conditions | Same configuration and seed reproduce a run |
| Settlements | Three fixed centers, each with separate population, inventory, workforce, and knowledge | No accidental shared state; readable settlement inspection |
| Economy | Food, wood, stone; local gathering, access costs, consumption, regeneration, decay, births/deaths | Resource and population ledgers reconcile; controlled survival tests |
| Work | Community-level labor allocation between gathering and research | Labor cannot be assigned twice; assignments visibly affect output |
| Technology | Small branching graph with useful alternatives and prerequisites | Costs, maintenance, benefits, and environmental relevance measured |
| Exchange | One explicit knowledge-transfer mechanism with eligibility, cost, and acceptance rules | Transfer history identifies source, recipient, and consequences |
| Controllers | Rule and Random references, trained RL, manual control | Same legal actions and information boundaries; fair comparisons |
| Interaction | Pause, speed, settlement selection, manual takeover and return to AI | Controller switches preserve world state and are logged |
| Environment controls | Researcher changes to resource availability, including scheduled changes | Changes are recorded and reproducible |
| Viewer | Visible centers, worked deposits, resource flows, research and population status | A new user can explain what happened using the interface |
| Results | Event history, replay, exports and paired comparisons | Outcomes trace back to configuration, actions, and interventions |
| Delivery | Straightforward installation, prepared scenarios, example trained policy, help and documentation | Another person can run and reproduce the demo |

Exact graph size, exchange rules, working-area rules, and numerical acceptance
thresholds need an implementation specification. The existing single-community
prototype does not yet satisfy this release target.

## Optimal mature version: component catalog for later

This catalog describes a cohesive destination. Each component needs its own
design, value assessment, and performance budget before entering active scope.

| Area | Mature capability | Priority / dependency |
| --- | --- | --- |
| World generation | Configurable terrain, biomes, resource distributions and reproducible map presets | Core expansion after small-world validation |
| Environmental systems | Seasons, resource shocks, recovery, and configurable scenario events | Extend the first intervention system; avoid realism without purpose |
| Scenario editor | Create, save, share and validate worlds and event schedules | Builds on stable configuration formats |
| Settlement identity | Persistent names, histories, centers and distinguishable development paths | Core expansion |
| Settlement territory | Working areas, deposit access, distance costs and explicit resource contention | Required foundations start in first release |
| Infrastructure | Storage, workshops and other buildings with measurable functions and costs | Add only when they create useful decisions |
| Logistics | Resource transport, routes, travel delays and bottlenecks | Later; requires explicit spatial economy |
| Population | Sustainable growth, labor supply, migration and settlement capacity | Basic growth first; migration requires multiple settlements |
| Production | Additional resources and production chains supporting specialization | Later; preserve inspectable accounting |
| Technology graph | Deep, extensible branches with alternative paths and dependencies | Expand after small graph demonstrates trade-offs |
| Adoption | Distinguish knowing a technology from paying to deploy and maintain it | Mature knowledge/economy integration |
| Knowledge provenance | Track discovery, teaching, adoption and diffusion through time | Basic transfer provenance begins in first release |
| Exchange networks | Repeated exchange, resource trade, knowledge agreements and transaction costs | After simple bilateral exchange works |
| Cooperation | Incentives to share, specialize, reciprocate or withhold knowledge | Desired behavior to investigate, not scripted proof of emergence |
| Expansion | Found additional settlements or relocate when conditions justify it | Later; introduces major new planning decisions |
| RL training | Configurable training, checkpoints, multiple runs and learning dashboards | Core capability; train after mechanics stabilize |
| Learned adaptation | Evaluate policies across new maps, conditions and interventions | Claims require held-out evidence |
| Agent variety | Compare shared and distinct policies and inspect different learned strategies | After multi-community training is reliable |
| Human control | Smooth takeover, manual assignments, observer mode and intervention history | Core capability |
| Experiment workspace | Batch runs, paired conditions, seed management and uncertainty reporting | Expand existing evaluation tooling |
| Replay and branching | Save/load complete state, replay decisions and branch from a saved point | Requires world, policy memory and RNG state persistence |
| Visual world | Clear inhabited settlements, worker activity, construction and resource movement | Visuals must correspond to modeled activity |
| Inspection | Map overlays for resources, work, knowledge, exchange and population pressure | Prioritize explanation over decoration |
| Accessibility | Readable scaling, keyboard controls, color-independent cues and onboarding | Incorporate progressively, not only at final polish |
| Extensibility | Validated definitions for technologies, resources, buildings and scenarios | Stable schemas and version migration first |
| Reliability | Automated tests, deterministic accounting, compatibility checks and useful errors | Continuous requirement |
| Performance | Headless batch simulation, profiling and efficient execution for larger worlds | Benchmark before choosing scale targets |
| Distribution | Packaged local application, examples, documentation and versioned releases | First release starts this; broader platforms need separate validation |
| Project record | Current roadmap, decision log, architecture, evidence and contribution history | Continuous requirement |

## Optional branches, not requirements for the mature core

- **Individual agents:** personal positions, inventories, knowledge, memory, and
  actions within communities. Evaluate with a small shared-policy pilot first.
- **Novel technologies:** agents propose new combinations within a constrained,
  testable representation. A deep authored graph is the core; unlimited useful
  invention is not a promised capability.
- **LLM assistance:** optional grounded explanations, scenario assistance or
  bounded planning experiments. Not required for simulation control.
- **Multiplayer or hosted services:** only after demand and operating costs are
  understood; public accessibility initially means approachable local use.
- **New renderer or detailed 3D:** revisit when the current presentation limits
  understanding or measured scale; engine portability is preferable to an early rewrite.

Combat, a full historical recreation, real-world societal prediction, and
guaranteed emergent cooperation are not delivery promises.

## Development order

1. Specify the fixed-settlement model and labor/resource access rules.
2. Finish and validate the survival economy for that model.
3. Validate the small technology graph and its trade-offs.
4. Implement multiple communities, contention and knowledge exchange.
5. Add reproducible environmental interventions and verify the full loop.
6. Integrate and train RL against the stable action/observation contracts.
7. Complete manual takeover, inspection, reporting and release packaging.

Build the minimum viewer needed to inspect each stage throughout development.
Keep RL interfaces in mind throughout, while deferring serious training until
the environment's core decisions are stable.

## Definition of success

A user launches a world, watches settlements take different development paths,
inspects the role of resources and knowledge exchange, changes conditions or
takes control, and reviews an accurate history of the consequences. Separate
evaluation demonstrates what the trained policies learned and where they fail.

Do not require every seed to produce specialization or cooperation. Validate
mechanics directly and report observed behavior without selecting only attractive
runs. A mature release is complete when its agreed scope is dependable and usable;
the catalog remains a source of future possibilities rather than an endless gate.

## Planning decisions to settle next

- Working radius, travel abstraction and labor allocation granularity.
- Shared-deposit contention and order of simultaneous community decisions.
- Knowledge-transfer eligibility, costs, acceptance and adoption rules.
- First graph contents and quantitative acceptance criteria.
- Hardware targets, team responsibilities and delivery schedule.

The earlier single-community completion plan is historical engineering context.
This document takes precedence for product vision and release sequencing.
