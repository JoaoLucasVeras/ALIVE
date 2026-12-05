# ALIVE Team Hub ideas

Feedback on the [Team Hub artifact](https://claude.ai/artifact/9EgDFRhScbV7tNptEXyeXw) and a few ideas for the mockup and first playable demo.

## What works well

- **Guiding the AI creates meaningful tradeoffs.** In the Ashvale example, the player wants to expand toward tin, but the AI sends workers to make tools and staff a caravan first. It can try expansion again when workers are available.
- **Advisors make the AI’s decisions understandable.** The Steward explaining that four workers moved to toolmaking because supplies were running low gives the player a reason to revisit their guidance.
- **Same-seed replay makes decisions testable.** Start from the same world, change a single policy at the same point in the run, and see how the civilization develops in each case.

## Ideas to try

### Show what happens after the tin trade decision

Continue the Ashvale discovery card already in the mockup. The player accepts Korran’s offer, the Envoy explains how the trade fits the settlement’s needs, and a caravan leaves with grain. Show the grain leaving the stores when the shipment goes out and the tin entering the stores when the caravan returns. This gives the player a clear chain from their choice to the AI’s action to the change in resources.

### Make food rationing the first playable replay example

Start with one settlement and a scheduled drought. Run the same seed twice with the same settings, enabling food rationing at the start of the drought in one run. Compare how long food lasts, how many days the settlement faces shortages, and what happens to the population. For the same one-settlement demo, check that changing a focus priority affects the work the AI assigns within about 10 seconds at normal speed.

### Reveal more about neighbors through diplomacy

A player might see that Korran has tin after exploring the region. Sending an envoy could reveal how much Korran is willing to trade and what they want in return. Building trust could unlock more information over time. This would give players a reason to scout, make contact, and build relationships before committing to a trade.
