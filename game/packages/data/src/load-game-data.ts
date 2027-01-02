import { checkRules } from './check-rules.ts';
import { GameDataError, Reader } from './reader.ts';
import { TEMPERATURES, TERRAINS, WATERSIDES } from './ground.ts';
import type * as T from './types.ts';
import { BRANCHES, EFFECTS, FOOD_GROUPS, RESOURCE_GROUPS } from './types.ts';

/** The version of `game_data.json` this loader reads. It changes when the shape of the file does. */
export const SCHEMA_VERSION = 13;

/**
 * Checks the design data and turns it into what the game uses, with amounts in fixed point.
 * Throws a `GameDataError` that lists every problem.
 */
export function loadGameData(json: unknown): T.GameData {
  const problems: string[] = [];
  const file = new Reader(json, '', problems);
  const version = file.field('schemaVersion');
  if (version.value !== SCHEMA_VERSION) {
    version.problem(`is ${JSON.stringify(version.value)}, but this game reads ${SCHEMA_VERSION}`);
    // Every other message would only follow from this one.
    throw new GameDataError(problems);
  }
  const data = readTables(file);
  checkRules(data, problems);
  if (problems.length > 0) throw new GameDataError(problems);
  return data;
}

function readTables(file: Reader): T.GameData {
  const rows = (table: string) => file.field(table).list();
  const ids = (...tables: string[]): ReadonlySet<string> =>
    new Set(tables.flatMap((table) => rowIds(file, table)));
  const resources = ids('resources');
  const eras = ids('eras');
  const storable = ids('resources', 'goods');
  const recipes = ids('recipes');
  const buildings = ids('buildings');
  const technologies = ids('technologies');
  const effectTypes = ids('effectTypes');
  const deposits = ids('deposits');

  const technology = (at: Reader) => at.ref(technologies, 'a technology');
  const good = (at: Reader) => at.ref(storable, 'a good');
  const era = (at: Reader) => at.ref(eras, 'an era');
  const named = (row: Reader) => ({ id: row.field('id').text(), name: row.field('name').text() });
  const refs = (at: Reader, known: ReadonlySet<string>, what: string): string[] =>
    at.list().map((each) => each.ref(known, what));
  const effect = (at: Reader): T.Effect => {
    const type = at.field('type').oneOf(EFFECTS);
    const multiplier = (name = 'multiplier') => at.field(name).positive();
    switch (type) {
      case 'yield':
        return {
          type,
          resources: refs(at.field('resources'), resources, 'a resource'),
          multiplier: multiplier(),
        };
      case 'recipe':
        return { type, recipes: refs(at.field('recipes'), recipes, 'a recipe') };
      case 'building':
        return { type, buildings: refs(at.field('buildings'), buildings, 'a building') };
      case 'reveal':
        return { type, deposits: refs(at.field('deposits'), deposits, 'a deposit') };
      case 'land':
        return {
          type,
          resources: refs(at.field('resources'), resources, 'a resource'),
          temperatures: at
            .field('temperatures')
            .list()
            .map((word) => word.oneOf(TEMPERATURES)),
        };
      case 'storage':
        return {
          type,
          foodRoomMultiplier: multiplier('foodRoomMultiplier'),
          spoilageMultiplier: multiplier('spoilageMultiplier'),
        };
      case 'learn':
        return {
          type,
          researchMultiplier: multiplier('researchMultiplier'),
          teachingMultiplier: multiplier('teachingMultiplier'),
        };
      case 'environment':
        return {
          type,
          steadySoil: at.field('steadySoil').flag(),
          clears: at
            .field('clears')
            .list()
            .map((word) => word.oneOf(TERRAINS)),
        };
      case 'victory':
        return { type };
      default:
        return { type, multiplier: multiplier() };
    }
  };
  const ingredient = (at: Reader): T.Ingredient => ({
    goods: at.field('goods').list().map(good),
    qty: at.field('qty').positive(),
  });
  const storableFields = (row: Reader) => ({
    ...named(row),
    food: row.field('food').orNull((at) => at.oneOf(FOOD_GROUPS)),
    spoilsPercentPerDay: row.field('spoilsPercentPerDay').orNull((at) => at.amount()),
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    eras: rows('eras').map((row) => ({
      ...named(row),
      order: row.field('order').whole(),
      signature: row.field('signature').orNull(technology),
      researchCost: row.field('researchCost').positive(),
      neededGoodQty: row.field('neededGoodQty').positive(),
      batchDays: row.field('batchDays').orNull((at) => at.positive()),
    })),
    resources: rows('resources').map((row) => ({
      ...storableFields(row),
      group: row.field('group').oneOf(RESOURCE_GROUPS),
      found: row.field('found').text(),
      technology: row.field('technology').orNull(technology),
      perWorkerPerDay: row.field('perWorkerPerDay').orNull((at) => at.positive()),
      comesWith: row.field('comesWith').orNull((at) => at.ref(resources, 'a resource')),
      raisedIn: row.field('raisedIn').orNull((at) => ({
        building: at.field('building').ref(buildings, 'a building'),
        ground: at
          .field('ground')
          .list()
          .map((word) => word.oneOf(TERRAINS)),
      })),
      places: row.field('places').list().map(readPlace),
    })),
    goods: rows('goods').map((row) => ({
      ...storableFields(row),
      purpose: row.field('purpose').text(),
    })),
    recipes: rows('recipes').map((row) => ({
      id: row.field('id').text(),
      makes: good(row.field('makes')),
      qty: row.field('qty').positive(),
      building: row.field('building').ref(buildings, 'a building'),
      technology: technology(row.field('technology')),
      byHand: row.field('byHand').flag(),
      ways: row
        .field('ways')
        .list()
        .map((way) => ({
          technology: way.field('technology').orNull(technology),
          inputs: way
            .field('inputs')
            .list()
            .map((at) => ({ ...ingredient(at), wears: at.field('wears').flag() })),
        })),
    })),
    buildings: rows('buildings').map((row) => ({
      ...named(row),
      era: era(row.field('era')),
      technology: row.field('technology').orNull(technology),
      costs: row
        .field('costs')
        .list()
        .map((cost) => ({
          fromEra: era(cost.field('fromEra')),
          materials: cost.field('materials').list().map(ingredient),
        })),
      days: row.field('days').positive(),
      workers: row.field('workers').orNull((at) => at.whole()),
      recipes: row
        .field('recipes')
        .list()
        .map((at) => at.ref(recipes, 'a recipe')),
    })),
    technologies: rows('technologies').map((row) => ({
      ...named(row),
      era: era(row.field('era')),
      branch: row.field('branch').oneOf(BRANCHES),
      signature: row.field('signature').flag(),
      requires: row.field('requires').list().map(technology),
      research: row.field('research').positive(),
      needs: row
        .field('needs')
        .list()
        .map((at) => ({ good: good(at.field('good')), qty: at.field('qty').positive() })),
      needsRegion: row.field('needsRegion').orNull((at) => ({
        continent: at.field('continent').oneOf(['another']),
        climate: at.field('climate').orNull((climate) => climate.oneOf(['warm'])),
      })),
      effectTypes: row
        .field('effectTypes')
        .list()
        .map((at) => at.ref(effectTypes, 'an effect type')),
      effect: row.field('effect').text(),
      effects: row.field('effects').list().map(effect),
      offered: row.field('offered').flag(),
    })),
    effectTypes: rows('effectTypes').map(named),
    deposits: rows('deposits').map((row) => ({
      ...named(row),
      resources: row
        .field('resources')
        .list()
        .map((at) => at.ref(resources, 'a resource')),
      regrowsPercentPerDay: row.field('regrowsPercentPerDay').amount(),
      size: {
        min: row.field('size').field('min').positive(),
        max: row.field('size').field('max').positive(),
      },
      revealedBy: row.field('revealedBy').orNull(technology),
    })),
    tools: rows('tools').map((row) => ({
      id: row.field('id').text(),
      good: row.field('good').orNull(good),
      workMultiplier: row.field('workMultiplier').positive(),
      lifetimeDays: row.field('lifetimeDays').orNull((at) => at.positive()),
    })),
    tiers: rows('tiers').map((row) => ({
      ...named(row),
      people: row.field('people').whole(),
      regions: row.field('regions').whole(),
      claimReach: row.field('claimReach').whole(),
      buildings: refs(row.field('buildings'), buildings, 'a building'),
      foodDays: row.field('foodDays').whole(),
      besideOwned: row.field('besideOwned').whole(),
      era: row.field('era').orNull(era),
      roles: row.field('roles').whole(),
    })),
    roles: rows('roles').map((row) => ({
      ...named(row),
      gathers: refs(row.field('gathers'), resources, 'a resource'),
      work: row.field('work').positive(),
      building: row.field('building').positive(),
      growth: row.field('growth').positive(),
      research: row.field('research').positive(),
      land: row
        .field('land')
        .list()
        .map((part) => ({
          terrain: part.field('terrain').oneOf(TERRAINS),
          counts: part.field('counts').positive(),
        })),
      rivers: row.field('rivers').amount(),
      technology: row.field('technology').orNull(technology),
    })),
    knowledgeGoods: rows('knowledgeGoods').map((row) => ({
      id: good(row.field('id')),
      researchPerDay: row.field('researchPerDay').positive(),
    })),
    defaults: readDefaults(file.field('defaults')),
  };
}

function readPlace(place: Reader): T.ResourcePlace {
  const words = <W extends string>(name: string, known: readonly W[]): W[] | null =>
    place.field(name).orNull((at) => at.list().map((word) => word.oneOf(known)));
  return {
    percent: place.field('percent').positive(),
    ground: words('ground', TERRAINS),
    patches: place.field('patches').flag(),
    temperatures: words('temperatures', TEMPERATURES),
    beside: words('beside', WATERSIDES),
    apart: place.field('apart').whole(),
    overseas: place.field('overseas').flag(),
  };
}

/** Only collects the ids. A table that is not a list is reported when its rows are read. */
function rowIds(file: Reader, table: string): string[] {
  return new Reader(file.field(table).value, table, [])
    .list()
    .map((row) => row.field('id').value)
    .filter((id) => typeof id === 'string');
}

function readDefaults(defaults: Reader): T.Defaults {
  const section = (name: string) => {
    const at = defaults.field(name);
    return {
      at,
      amount: (field: string) => at.field(field).positive(),
      whole: (field: string) => at.field(field).whole(),
    };
  };
  const time = section('time');
  const speeds = time.at.field('speeds');
  const people = section('people');
  const winter = section('winter');
  const storage = section('storage');
  const crafting = section('crafting');
  const disasters = section('disasters');
  const disaster = (kind: string): T.DisasterRules => {
    const at = disasters.at.field(kind);
    return {
      percentPerYear: at.field('percentPerYear').positive(),
      regions: at.field('regions').whole(),
      firstDay: at.field('firstDay').whole(),
      lastDay: at.field('lastDay').whole(),
      days: at.field('days').whole(),
      foodMultiplier: at.field('foodMultiplier').amount(),
    };
  };
  const floodSoil = disasters.at.field('floodSoil');
  const factory = crafting.at.field('factory');
  const research = section('research');
  const roads = section('roads');
  const claims = section('claims');
  const spreading = section('spreading');
  const scouts = section('scouts');
  const points = spreading.at.field('points');
  const settlers = section('settlers');
  const worth = settlers.at.field('points');
  const places = section('places');
  const held = places.at.field('heldWell');
  return {
    time: {
      secondsPerDay: time.whole('secondsPerDay'),
      daysPerSeason: time.whole('daysPerSeason'),
      daysPerYear: time.whole('daysPerYear'),
      speeds: {
        slow: speeds.field('slow').positive(),
        normal: speeds.field('normal').positive(),
        fast: speeds.field('fast').positive(),
      },
    },
    people: {
      foodPerDay: people.amount('foodPerDay'),
      foodWorkMultiplier: people.amount('foodWorkMultiplier'),
      workersPercent: people.amount('workersPercent'),
      peoplePerHouse: people.whole('peoplePerHouse'),
      peopleInTents: people.whole('peopleInTents'),
      growthPercentPerDay: people.amount('growthPercentPerDay'),
      growthByFoodGroups: people.at
        .field('growthByFoodGroups')
        .list()
        .map((at) => at.positive()),
      hungryDaysBeforeLoss: people.whole('hungryDaysBeforeLoss'),
      hungerLossPercentPerDay: people.amount('hungerLossPercentPerDay'),
    },
    foodSettings: defaults
      .field('foodSettings')
      .list()
      .map((row) => ({
        id: row.field('id').text(),
        foodPerDay: row.field('foodPerDay').positive(),
        foodWorkMultiplier: row.field('foodWorkMultiplier').positive(),
      })),
    winter: {
      plantFoodMultiplier: winter.at.field('plantFoodMultiplier').amount(),
      animalFoodMultiplier: winter.at.field('animalFoodMultiplier').amount(),
      regrowthMultiplier: winter.at.field('regrowthMultiplier').amount(),
    },
    storage: {
      storehouseHoldsOfEachGood: storage.amount('storehouseHoldsOfEachGood'),
      placeHoldsOfEachGood: storage.amount('placeHoldsOfEachGood'),
    },
    farmland: {
      fertilityLossPercentPerDay: section('farmland').amount('fertilityLossPercentPerDay'),
      fertilityRestPercentPerDay: section('farmland').amount('fertilityRestPercentPerDay'),
    },
    disasters: {
      quietYears: disasters.whole('quietYears'),
      restYears: disasters.whole('restYears'),
      warningDays: disasters.whole('warningDays'),
      drought: disaster('drought'),
      flood: disaster('flood'),
      floodSoil: {
        fertility: floodSoil.field('fertility').positive(),
        days: floodSoil.field('days').whole(),
      },
    },
    crafting: {
      workersPerBuilding: crafting.whole('workersPerBuilding'),
      byHandTimeMultiplier: crafting.amount('byHandTimeMultiplier'),
      halvedWorkersMultiplier: crafting.amount('halvedWorkersMultiplier'),
      guildInputsMultiplier: crafting.amount('guildInputsMultiplier'),
      factory: {
        batchDays: factory.field('batchDays').positive(),
        batchesPerMachine: factory.field('batchesPerMachine').whole(),
        coalPerBatch: factory.field('coalPerBatch').positive(),
      },
    },
    construction: {
      buildersPerBuilding: section('construction').whole('buildersPerBuilding'),
    },
    research: {
      perPersonPerDay: research.amount('perPersonPerDay'),
      knowledgeGoodsPerDay: research.amount('knowledgeGoodsPerDay'),
      taughtCostMultiplier: research.amount('taughtCostMultiplier'),
      signatureAfterTechnologies: research.whole('signatureAfterTechnologies'),
    },
    roads: {
      stonePerRegion: roads.amount('stonePerRegion'),
      pavedCutStonePerRegion: roads.amount('pavedCutStonePerRegion'),
      workPerRegion: roads.amount('workPerRegion'),
      foodDaysFirst: roads.whole('foodDaysFirst'),
    },
    gathering: { regionsAround: section('gathering').whole('regionsAround') },
    claims: {
      full: claims.amount('full'),
      perDay: claims.amount('perDay'),
      workedPerDay: claims.amount('workedPerDay'),
      orderedMultiplier: claims.amount('orderedMultiplier'),
    },
    spreading: {
      peoplePerRegion: spreading.whole('peoplePerRegion'),
      days: spreading.whole('days'),
      regionsFromCentre: spreading.whole('regionsFromCentre'),
      crowdedGrowthMultiplier: spreading.amount('crowdedGrowthMultiplier'),
      coveredLandMultiplier: spreading.amount('coveredLandMultiplier'),
      points: {
        ground: points
          .field('ground')
          .list()
          .map((row) => ({
            terrain: row.field('terrain').oneOf(TERRAINS),
            points: row.field('points').whole(),
          })),
        water: points.field('water').whole(),
        touching: points.field('touching').whole(),
        ordered: points.field('ordered').whole(),
        stepOut: points.field('stepOut').whole(),
        worked: points.field('worked').whole(),
      },
    },
    sight: {
      ownedRegion: section('sight').whole('ownedRegion'),
      settlement: section('sight').whole('settlement'),
      scout: section('sight').whole('scout'),
    },
    scouts: {
      daysPerRegion: scouts.whole('daysPerRegion'),
      daysPerMountain: scouts.whole('daysPerMountain'),
      tripDays: scouts.whole('tripDays'),
      firstDay: scouts.whole('firstDay'),
      peopleAtHome: scouts.whole('peopleAtHome'),
      everyDays: {
        normal: scouts.at.field('everyDays').field('normal').whole(),
        high: scouts.at.field('everyDays').field('high').whole(),
      },
    },
    settlers: {
      people: settlers.whole('people'),
      peopleAtHome: settlers.whole('peopleAtHome'),
      regionsApart: settlers.whole('regionsApart'),
      mostDays: settlers.whole('mostDays'),
      everyDays: settlers.whole('everyDays'),
      foodDays: settlers.whole('foodDays'),
      foodKinds: settlers.whole('foodKinds'),
      points: {
        food: worth.field('food').whole(),
        wood: worth.field('wood').whole(),
        water: worth.field('water').whole(),
        ordered: worth.field('ordered').whole(),
        farther: worth.field('farther').whole(),
      },
    },
    places: {
      heldWell: {
        band: held.field('band').whole(),
        tribe: held.field('tribe').whole(),
        chiefdom: held.field('chiefdom').whole(),
        kingdom: held.field('kingdom').whole(),
        empire: held.field('empire').whole(),
      },
      farGrowthMultiplier: places.amount('farGrowthMultiplier'),
    },
    landmarksPerCity: defaults.field('landmarksPerCity').whole(),
    roleChangeDays: defaults.field('roleChangeDays').whole(),
  };
}
