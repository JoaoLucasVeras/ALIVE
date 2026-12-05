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


### Add ruins and discoveries that reward exploring

Scattered across the map, a few places hold something a village could not make for itself: an abandoned settlement, a buried cache, an old caravan wreck. When a village sends workers there, they bring back a find. A find might be a skill the village has not researched yet, a rare resource, or a clue that points to a second site. Each map would hide a different set, so no two runs explore the same way.

How it could play out in Ashvale: a scouting party reports ruins in the hills to the east. The Steward warns that sending four workers means less grain gathered for about ten days. The player decides whether to go now or wait for a better harvest. If they go, the party returns with half of a toolmaking technique, and a carved marker pointing toward a second ruin near Korran's territory. The player now has a reason to explore further and to talk to Korran.

Ways to make it interesting:

- **Some finds need a skill first.** A sealed cave might open only with Tools, or a long trek needs Storage. This gives players a concrete reason to research something.
- **Ruins can give research a head start.** A recovered toolmaking technique could give a one-time boost to a related technology once its prerequisites are met. The usual era requirements still apply.
- **Expeditions cost something.** The workers sent out are not gathering, so exploring competes with feeding the village.
- **Clues instead of markers.** Fog hides most of the map, so villages share vague hints ("the old people say there is tin past the red hills") and the player decides which to check.
- **Finds feed the existing systems.** A discovered skill can be taught to neighbours, and a rare resource can be traded, so a single find can change the whole valley.
- **A collection page.** A list of everything found across runs, with a few silhouettes still unknown, gives players a reason to replay with new seeds.

This would depend on fog of war and regions (task A10) and on the map generator placing sites (B05, B06). A good first version is one ruin type that gives one skill, so we can check the loop (scout, pay the cost, return, benefit) before adding clues and chains.
