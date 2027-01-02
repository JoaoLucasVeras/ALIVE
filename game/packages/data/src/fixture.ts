/**
 * A tiny, valid copy of `game_data.json` for tests: two eras, one resource of each kind needed,
 * and a tool made from them. Each call returns a new copy that a test may break.
 */
export function smallGameData() {
  const technology = {
    needsRegion: null,
    effectTypes: ['recipe'],
    effect: 'Something new',
    offered: true,
  };
  const place = {
    ...{ percent: 50, ground: ['forest'] as string[] | null, patches: true, apart: 0 },
    ...{ temperatures: null, beside: null, overseas: false },
  };
  const building = { days: 5, workers: 1 };
  return {
    schemaVersion: 13,
    eras: [
      {
        ...{ id: 'stone', name: 'Stone', order: 0, signature: null as string | null },
        ...{ researchCost: 30, neededGoodQty: 10, batchDays: 2 as number | null },
      },
      {
        ...{ id: 'bronze', name: 'Bronze', order: 1, signature: 'bronze_working' },
        ...{ researchCost: 80, neededGoodQty: 20, batchDays: null },
      },
    ],
    resources: [
      {
        ...{ id: 'berries', name: 'Berries', group: 'food', food: 'extras', found: 'Forest' },
        ...{ technology: null, perWorkerPerDay: 1.2, spoilsPercentPerDay: 2 },
        ...{ comesWith: null as string | null, raisedIn: null },
        places: [{ ...place }],
      },
      {
        ...{ id: 'stone', name: 'Stone', group: 'material', food: null, found: 'Hills' },
        ...{ technology: null, perWorkerPerDay: 0.6, spoilsPercentPerDay: null },
        ...{ comesWith: null as string | null, raisedIn: null },
        places: [{ ...place, ground: ['hills'] }],
      },
      {
        ...{ id: 'wood', name: 'Wood', group: 'material', food: null, found: 'Forest' },
        ...{ technology: null, perWorkerPerDay: 1 as number | null, spoilsPercentPerDay: null },
        ...{ comesWith: null, raisedIn: null },
        places: [{ ...place, percent: 100 }],
      },
    ],
    goods: [
      { id: 'bronze', name: 'Bronze', food: null, purpose: 'Tools', spoilsPercentPerDay: null },
      { id: 'flint', name: 'Flint', food: null, purpose: 'Tools', spoilsPercentPerDay: null },
    ],
    recipes: [
      {
        ...{ id: 'bronze', makes: 'bronze', qty: 1, building: 'smelter' },
        ...{ technology: 'bronze_working', byHand: true },
        ways: [{ technology: null, inputs: [{ goods: ['stone'], qty: 2, wears: false }] }],
      },
      {
        ...{ id: 'flint', makes: 'flint', qty: 1, building: 'hut', technology: 'knapping' },
        byHand: false,
        ways: [
          {
            technology: null,
            inputs: [
              { goods: ['stone', 'wood'], qty: 2, wears: false },
              { goods: ['wood'], qty: 1, wears: true },
            ],
          },
        ],
      },
    ],
    buildings: [
      {
        ...{ ...building, id: 'hut', name: 'Hut', era: 'stone', technology: 'knapping' },
        costs: [{ fromEra: 'stone', materials: [{ goods: ['wood'], qty: 20 }] }],
        recipes: ['flint'],
      },
      {
        ...{ ...building, id: 'smelter', name: 'Smelter', era: 'bronze' },
        technology: 'bronze_working',
        costs: [{ fromEra: 'bronze', materials: [{ goods: ['wood'], qty: 30 }] }],
        recipes: ['bronze'],
      },
    ],
    technologies: [
      {
        ...{ ...technology, id: 'bronze_working', name: 'Bronze working', era: 'bronze' },
        ...{ branch: 'craft', signature: true, requires: ['knapping'], research: 120 },
        needs: [{ good: 'flint', qty: 20 }],
        effects: [{ type: 'recipe', recipes: ['bronze'] }],
      },
      {
        ...{ ...technology, id: 'knapping', name: 'Knapping', era: 'stone' },
        ...{ branch: 'craft', signature: false, requires: [] as string[], research: 30 },
        needs: [{ good: 'stone', qty: 10 }],
        effects: [{ type: 'recipe', recipes: ['flint'] }],
      },
    ],
    effectTypes: [{ id: 'recipe', name: 'Unlock a recipe' }],
    deposits: [
      {
        ...{ id: 'forest', name: 'Forest', resources: ['wood'], regrowsPercentPerDay: 0.5 },
        size: { min: 1000, max: 1000 },
        revealedBy: null as string | null,
      },
    ],
    tools: [
      { id: 'none', good: null, workMultiplier: 1, lifetimeDays: null },
      { id: 'flint', good: 'flint', workMultiplier: 1.25, lifetimeDays: 30 },
    ],
    tiers: [
      {
        ...{
          id: 'camp',
          name: 'Camp',
          people: 10,
          regions: 1,
          claimReach: 0,
          buildings: [] as string[],
          foodDays: 0,
        },
        ...{ besideOwned: 0, era: null as string | null, roles: 0 },
      },
    ],
    roles: [
      {
        ...{ id: 'timber', name: 'Timber', gathers: ['wood'], work: 1.25, building: 1.25 },
        ...{ growth: 1, research: 1, land: [{ terrain: 'forest', counts: 2 }], rivers: 0 },
        technology: null as string | null,
      },
    ],
    knowledgeGoods: [{ id: 'flint', researchPerDay: 2 }],
    defaults: {
      time: {
        ...{ secondsPerDay: 2, daysPerSeason: 15, daysPerYear: 60 },
        speeds: { slow: 0.5, normal: 1, fast: 2 },
      },
      people: {
        ...{ foodPerDay: 0.4, foodWorkMultiplier: 1, workersPercent: 60 },
        ...{ peoplePerHouse: 5, peopleInTents: 10, growthPercentPerDay: 0.5 },
        ...{ growthByFoodGroups: [1, 1.15, 1.3], hungryDaysBeforeLoss: 5 },
        hungerLossPercentPerDay: 1,
      },
      foodSettings: [{ id: 'eat_less', foodPerDay: 0.4, foodWorkMultiplier: 1 }],
      winter: { plantFoodMultiplier: 0.25, animalFoodMultiplier: 0.5, regrowthMultiplier: 0.5 },
      storage: {
        ...{ storehouseHoldsOfEachGood: 200, placeHoldsOfEachGood: 50 },
      },
      farmland: { fertilityLossPercentPerDay: 0.1, fertilityRestPercentPerDay: 0.1 },
      disasters: {
        ...{ quietYears: 1, restYears: 2, warningDays: 5 },
        drought: {
          ...{ percentPerYear: 16, regions: 24, firstDay: 15, lastDay: 15 },
          ...{ days: 15, foodMultiplier: 0.5 },
        },
        flood: {
          ...{ percentPerYear: 8, regions: 10, firstDay: 5, lastDay: 11 },
          ...{ days: 8, foodMultiplier: 0.5 },
        },
        floodSoil: { fertility: 1.25, days: 60 },
      },
      crafting: {
        ...{ workersPerBuilding: 5, byHandTimeMultiplier: 4 },
        ...{ halvedWorkersMultiplier: 0.5, guildInputsMultiplier: 0.75 },
        factory: { batchDays: 0.5, batchesPerMachine: 100, coalPerBatch: 1 },
      },
      construction: { buildersPerBuilding: 5 },
      research: {
        ...{ perPersonPerDay: 0.05, knowledgeGoodsPerDay: 1 },
        ...{ taughtCostMultiplier: 0.5, signatureAfterTechnologies: 6 },
      },
      roads: {
        ...{ stonePerRegion: 2, pavedCutStonePerRegion: 5 },
        ...{ workPerRegion: 10, foodDaysFirst: 8 },
      },
      gathering: { regionsAround: 2 },
      claims: { full: 30, perDay: 1, workedPerDay: 2, orderedMultiplier: 2 },
      spreading: {
        ...{ peoplePerRegion: 100, days: 10, regionsFromCentre: 2 },
        ...{ crowdedGrowthMultiplier: 0.5, coveredLandMultiplier: 0.5 },
        points: {
          ground: [{ terrain: 'plains', points: 2 }],
          ...{ water: 1, touching: 1, ordered: 3, stepOut: 1, worked: 1 },
        },
      },
      sight: { ownedRegion: 1, settlement: 2, scout: 2 },
      scouts: {
        ...{ daysPerRegion: 2, daysPerMountain: 4, tripDays: 30, firstDay: 20, peopleAtHome: 10 },
        everyDays: { normal: 60, high: 30 },
      },
      settlers: {
        ...{ people: 10, peopleAtHome: 50, regionsApart: 4, mostDays: 20 },
        ...{ everyDays: 60, foodDays: 10, foodKinds: 2 },
        points: { food: 2, wood: 1, water: 1, ordered: 3, farther: 1 },
      },
      places: {
        heldWell: { band: 2, tribe: 5, chiefdom: 10, kingdom: 20, empire: 20 },
        farGrowthMultiplier: 0.5,
      },
      landmarksPerCity: 1,
      roleChangeDays: 60,
    },
  };
}
