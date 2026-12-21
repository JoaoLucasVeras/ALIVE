"""Deterministic three-settlement sandbox; no graphics or ML dependencies."""
from dataclasses import asdict, dataclass, field
from copy import deepcopy
import json
import math
from pathlib import Path
import random

RESOURCES = ('food', 'wood', 'stone')
TECHS = ('fire', 'cooking', 'basic_tools', 'storage')
PREREQS = {'fire': (), 'cooking': ('fire',), 'basic_tools': (), 'storage': ('basic_tools',)}
COSTS = {'fire': (0, 6, 0), 'cooking': (3, 4, 0), 'basic_tools': (0, 4, 5), 'storage': (0, 8, 4)}
UPKEEP = {'fire': (0, .08, 0), 'cooking': (0, .05, 0), 'basic_tools': (0, .04, .03), 'storage': (0, .08, 0)}
# Labor fractions sum to one; research/teaching reserve 20% for knowledge work.
PROFILES = {'balanced': (.65, .22, .13), 'food': (.9, .06, .04),
            'wood': (.4, .55, .05), 'stone': (.4, .05, .55)}
ACTIONS = tuple(PROFILES) + tuple('research:' + t for t in TECHS) + tuple(
    f'teach:{recipient}:{tech}' for recipient in range(3) for tech in TECHS)
CONTRACT = 'alive-settlements-v1-q1'


@dataclass
class Settlement:
    name: str
    x: float
    y: float
    population: float = 30.0
    stock: dict = field(default_factory=lambda: dict(food=35., wood=10., stone=8.))
    knowledge: list = field(default_factory=list)
    progress: dict = field(default_factory=dict)
    accepts: bool = True
    active: list = field(default_factory=list)
    last_action: str = 'balanced'
    ledger: dict = field(default_factory=dict)


class World:
    """All requests use pre-turn state; shared deposits split proportionally.

    Deposits are public within working radius six. Settlement knowledge and
    acceptance are public. Centers do not move; distance discounts production.
    """
    def __init__(self, seed=42, scenario='stable', horizon=256):
        if scenario not in ('stable', 'scarcity') or horizon < 1:
            raise ValueError('invalid scenario or horizon')
        self.seed, self.scenario, self.horizon = seed, scenario, horizon
        self.turn = 0
        self.communities = [Settlement(n, x, y) for n, x, y in
                            [('Alder', 4, 4), ('Brook', 12, 4), ('Cedar', 8, 11)]]
        rng = random.Random(seed)
        self.deposits = []
        for c in self.communities:
            for r in RESOURCES:
                self.deposits.append(dict(resource=r, x=c.x+rng.uniform(-2, 2),
                    y=c.y+rng.uniform(-2, 2), amount=55., capacity=90.,
                    regen=rng.uniform(1.9, 2.6) if r == 'food' else .65))
        for r in RESOURCES:
            self.deposits.append(dict(resource=r, x=8., y=6., amount=80., capacity=100., regen=1.))
        self.food_factor = 1. if scenario == 'stable' else .55
        self.events, self.schedule = [], []
        self.initial = self.snapshot()
        self.history = []

    @property
    def done(self):
        return self.turn >= self.horizon or all(c.population <= 0 for c in self.communities)

    def event(self, kind, **details):
        self.events.append(dict(turn=self.turn, kind=kind, **details))

    def set_food_factor(self, factor, source='human'):
        if not math.isfinite(factor) or not 0 <= factor <= 3:
            raise ValueError('food factor must be between 0 and 3')
        self.food_factor = factor
        self.event('environment', food_factor=factor, source=source)

    def schedule_food(self, turn, factor):
        if turn < self.turn or not 0 <= factor <= 3:
            raise ValueError('invalid scheduled change')
        self.schedule.append(dict(turn=turn, factor=factor))
        self.event('schedule', scheduled_turn=turn, food_factor=factor)

    def consent(self, index, accepts):
        self.communities[index].accepts = bool(accepts)
        self.event('consent', community=index, accepts=bool(accepts))

    def legal(self, index):
        c = self.communities[index]
        if c.population <= 0:
            return (0,)
        allowed = list(range(4))
        for t in TECHS:
            if t not in c.knowledge and set(PREREQS[t]) <= set(c.knowledge):
                if t in c.progress or all(c.stock[r] >= cost for r, cost in zip(RESOURCES, COSTS[t])):
                    allowed.append(ACTIONS.index('research:' + t))
        for j, other in enumerate(self.communities):
            if j == index or not other.accepts or other.population <= 0:
                continue
            for t in c.knowledge:
                if t not in other.knowledge and set(PREREQS[t]) <= set(other.knowledge) and c.stock['wood'] >= 2:
                    allowed.append(ACTIONS.index(f'teach:{j}:{t}'))
        return tuple(allowed)

    def accessible(self, c, resource):
        return [(j, math.hypot(c.x-d['x'], c.y-d['y'])) for j, d in enumerate(self.deposits)
                if d['resource'] == resource and math.hypot(c.x-d['x'], c.y-d['y']) <= 6]

    def state_key(self, index):
        """Discrete public observation, shared across settlement controllers."""
        c = self.communities[index]
        food_days = c.stock['food'] / max(.1, c.population*.075)
        food_bin = sum(food_days >= v for v in (2, 5, 12))
        wood_bin = sum(c.stock['wood'] >= v for v in (5, 15))
        stone_bin = sum(c.stock['stone'] >= v for v in (5, 12))
        mask = sum(1 << TECHS.index(t) for t in c.knowledge)
        supply = sum(self.deposits[j]['amount'] for j, _ in self.accessible(c, 'food'))
        return f'{food_bin},{wood_bin},{stone_bin},{mask},{int(supply >= 15)},{int(c.population >= 40)}'

    def step(self, actions, sources=None, *, record=True):
        if self.done:
            raise ValueError('run complete')
        if len(actions) != 3 or any(a not in self.legal(i) for i, a in enumerate(actions)):
            raise ValueError('three legal actions required')
        sources = list(sources or ['unknown']*3)
        if len(sources) != 3:
            raise ValueError('three controller labels required')
        for e in self.schedule:
            if e['turn'] == self.turn:
                self.set_food_factor(e['factor'], source='scheduled')
        before = deepcopy(self.communities)
        requests = {j: [] for j in range(len(self.deposits))}
        rewards = [0.]*3
        transfers = []
        for i, c in enumerate(self.communities):
            c.last_action = ACTIONS[actions[i]]
            c.ledger = dict(before=dict(c.stock), gathered=dict.fromkeys(RESOURCES, 0.),
                research=dict.fromkeys(RESOURCES, 0.), maintenance=dict.fromkeys(RESOURCES, 0.),
                teaching=dict.fromkeys(RESOURCES, 0.), decay=dict.fromkeys(RESOURCES, 0.),
                consumed=0., birth_food=0., births=0., deaths=0., shortage=0., work=[])
            if c.population <= 0:
                continue
            c.active = []
            for t in TECHS:
                if t in c.knowledge and set(PREREQS[t]) <= set(c.active) and all(c.stock[r] >= v for r, v in zip(RESOURCES, UPKEEP[t])):
                    c.active.append(t)
                    for r, v in zip(RESOURCES, UPKEEP[t]):
                        c.stock[r] -= v
                        c.ledger['maintenance'][r] += v
            action = c.last_action
            fractions = PROFILES.get(action, (.58, .14, .08))
            if action.startswith('research:'):
                t = action.split(':')[1]
                # Legality was checked before upkeep; defer if upkeep consumed the funds.
                if t not in c.progress and all(c.stock[r] >= v for r, v in zip(RESOURCES, COSTS[t])):
                    c.progress[t] = 0.
                    for r, v in zip(RESOURCES, COSTS[t]):
                        c.stock[r] -= v
                        c.ledger['research'][r] += v
                if t in c.progress:
                    c.progress[t] += min(.25, c.population*.6*.2/28)
                    if c.progress[t] >= 1:
                        c.knowledge.append(t)
                        del c.progress[t]
                        rewards[i] += .3
                        self.event('discovery', community=i, technology=t)
            elif action.startswith('teach:') and c.stock['wood'] >= 2:
                _, target, t = action.split(':')
                transfers.append((i, int(target), t))
            for r, fraction in zip(RESOURCES, fractions):
                sites = self.accessible(c, r)
                if not sites:
                    continue
                j, distance = max(sites, key=lambda p: min(self.deposits[p[0]]['amount'],
                    c.population*.6*fraction*.48/(1+.12*p[1])))
                amount = c.population*.6*fraction*.48/(1+.12*distance)
                if 'basic_tools' in c.active:
                    amount *= 1.3
                requests[j].append((i, amount))
                c.ledger['work'].append(dict(deposit=j, workers=c.population*.6*fraction))
        # Proportional allocation removes settlement iteration-order advantage.
        for j, claims in requests.items():
            d = self.deposits[j]
            total = sum(v for _, v in claims)
            scale = min(1., d['amount']/total) if total else 0.
            for i, v in claims:
                gathered = v*scale
                self.communities[i].stock[d['resource']] += gathered
                self.communities[i].ledger['gathered'][d['resource']] += gathered
                d['amount'] -= gathered
            d['amount'] = max(0., d['amount'])
        for donor, recipient, t in transfers:
            c, other = self.communities[donor], self.communities[recipient]
            if t not in other.knowledge:
                c.stock['wood'] -= 2
                c.ledger['teaching']['wood'] = 2.
                other.knowledge.append(t)
                other.progress.pop(t, None)
                rewards[donor] += .12
                self.event('exchange', donor=donor, recipient=recipient, technology=t, wood_cost=2)
        for i, c in enumerate(self.communities):
            if c.population <= 0:
                continue
            value = (1.1 if 'fire' in c.active else 1.) * (1.25 if 'cooking' in c.active else 1.)
            needed = c.population*.075/value
            eaten = min(c.stock['food'], needed)
            c.stock['food'] -= eaten
            shortage = needed-eaten
            deaths = min(c.population, c.population*.001 + shortage*.8)
            c.population -= deaths
            # Births cannot spend a six-turn food reserve; capped at 90 people.
            births = min(max(0., 90-c.population), c.population*.008,
                         max(0., c.stock['food']-c.population*.075*6)) if shortage < 1e-9 else 0.
            c.population += births
            c.stock['food'] -= births
            c.ledger.update(consumed=eaten, shortage=shortage, deaths=deaths,
                            births=births, birth_food=births)
            if c.population < .1:
                c.ledger['deaths'] += c.population
                c.population = 0.
                self.event('collapse', community=i)
            for r in RESOURCES:
                decay = c.stock[r]*(.002 if 'storage' in c.active else .008)
                c.stock[r] -= decay
                c.ledger['decay'][r] = decay
            c.ledger['after'] = dict(c.stock)
            rewards[i] += (c.population-before[i].population)/3 + .02 - shortage*.12
        for d in self.deposits:
            d['amount'] = min(d['capacity'], d['amount']+d['regen']*(self.food_factor if d['resource']=='food' else 1.))
        self.turn += 1
        if record:
            self.history.append(dict(actions=list(actions), controllers=sources,
                                     rewards=rewards, state=self.snapshot()))
        return rewards

    def snapshot(self):
        return deepcopy(dict(contract=CONTRACT, seed=self.seed, scenario=self.scenario,
            horizon=self.horizon, turn=self.turn, food_factor=self.food_factor,
            communities=[asdict(c) for c in self.communities], deposits=self.deposits,
            events=self.events, schedule=self.schedule))

    @classmethod
    def restore(cls, state):
        if state['contract'] != CONTRACT:
            raise ValueError('incompatible settlement save')
        world = cls(state['seed'], state['scenario'], state['horizon'])
        for key in ('turn', 'food_factor', 'deposits', 'events', 'schedule'):
            setattr(world, key, deepcopy(state[key]))
        world.communities = [Settlement(**deepcopy(c)) for c in state['communities']]
        world.initial = world.snapshot()
        return world

    def export(self, path):
        path = Path(path)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(dict(contract=CONTRACT, initial=self.initial,
            history=self.history, final=self.snapshot()), indent=2), encoding='utf-8')


def rule_action(world, index):
    c, legal = world.communities[index], world.legal(index)
    if c.population <= 0:
        return 0
    if c.stock['food'] < c.population*.075*7:
        return ACTIONS.index('food')
    if c.stock['wood'] < 8:
        return ACTIONS.index('wood')
    if c.stock['stone'] < 6:
        return ACTIONS.index('stone')
    teaching = [a for a in legal if ACTIONS[a].startswith('teach:')]
    if teaching:
        return teaching[0]
    order = ('fire', 'cooking', 'basic_tools', 'storage') if index != 1 else ('basic_tools', 'storage', 'fire', 'cooking')
    for t in order:
        a = ACTIONS.index('research:'+t)
        if a in legal:
            return a
    return 0
