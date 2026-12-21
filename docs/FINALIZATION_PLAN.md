# ALIVE completion plan

> Superseded product scope: see [Project vision and component catalog](PROJECT_VISION.md).
> The agreed first complete release now targets three fixed settlements with
> knowledge exchange and manual/AI control. Environment completion precedes serious
> RL training. The plan below preserves the earlier single-community milestone
> and implementation history; its schedule is not an estimate for the new scope.

Updated: 2026-11-03. Baseline: version-1.3-population-dynamics, c92eda9.

## Release objective

Deliver a reproducible single-community RL simulation with four technologies,
stable/scarcity environments, optional population dynamics, and an understandable
viewer. This milestone precedes the wider advisor vision of communities sharing
technology. Confirm assessment requirements before declaring the entire project done.

## Implementation sequence

1. **Scope agreement:** reconcile handbook requirements (two versus three
   communities, optional versus required RL); agree on an acceptance checklist.
2. **Population/RL integration (current work):** expose growth above starting
   population; use matching resolver settings in training, evaluation and playback;
   version checkpoint interfaces and reject incompatible configurations.
3. **Economy validation:** isolate each technology with unavailable, normal,
   granted and maintenance-free granted conditions. Hold prerequisites and world
   seeds constant. Begin with Basic Tools. Measure survival, shortages, research
   costs, maintenance and gathering. Investigate growth-related collapse.
4. **Learning evidence:** first smoke-test training and checkpoint playback, then
   train multiple independent runs and evaluate on unseen seeds against Random,
   Rules and growth-aware Rules. Report uncertainty and failures, not just reward.
5. **Viewer completion:** make controller, scenario, research strategy and growth
   settings understandable; explain discoveries, births/deaths and costs; verify
   replay and export consistency.
6. **Release:** add automated checks, test a clean installation, synchronize the
   handbook, include a tested checkpoint and demo instructions, review and tag.

## Completion gates

- Same settings produce matching engine, evaluation and viewer behavior.
- Growth is observable and checkpoint mismatches fail explicitly.
- Resource and population accounting reconcile; runs are reproducible.
- Technology trade-offs are measured across held-out seeds.
- Learning is demonstrated against Random and compared honestly against Rules.
- A teammate can install and reproduce the demonstration from documentation.

Planning allowance: 4–7 focused developer-weeks for the single-community release;
this is an estimate, dependent on availability and training results.

## Broader project milestone

After the first release, implement two communities with discovery, adoption and
costly knowledge sharing, followed by researcher-controlled environmental changes.
Expand to three communities / 8–12 technologies if required by the agreed rubric.
Individual agents, large graphs, LLM assistance and major visual changes remain
later work.

## Current implementation record

Growth observations now add bounded population/workforce features without changing
legacy fields. Training accepts `--population-dynamics`; evaluation and viewer
accept growth-trained checkpoints with matching settings. Growth uses checkpoint
contract version 2; fixed-population mode retains version 1. Gym supports the same
growth preset. Existing checkpoints are accepted only when their complete contract
matches, including resolver settings.

Validation results and remaining dependency limitations are reported in the chat;
the optional RL smoke test is included in the test suite for environments with
PyTorch installed. Successful smoke training does not establish learning quality.

Example workflow (install `.[rl,viewer]` first):

```powershell
python -m alive.train --population-dynamics --updates 2 --episodes-per-update 2 --epochs 2 --output results/growth_smoke
python -m alive.evaluate --population-dynamics --checkpoint results/growth_smoke/policy.pt --episodes 5 --seed-start 10000 --output results/growth_eval
python -m alive.viewer --population-dynamics --controller rl --checkpoint results/growth_smoke/policy.pt
```
