"""Shared, pygame-free logic for settlement front ends.

Holds the plain-language helpers used by both the pygame viewer and the web
interface, and Session, a headless controller that applies the same rules as
the pygame Sandbox. Nothing here changes engine behaviour.
"""
from datetime import datetime
import json
import math
from pathlib import Path
import random
import re
from .settlements import ACTIONS, COSTS, PREREQS, PROFILES, RESOURCES, TECHS, UPKEEP, World, rule_action
from .settlement_learning import DEFAULT_POLICY, LearnedPolicy

TECH_NAMES = dict(fire='Fire', cooking='Cooking', basic_tools='Tools', storage='Storage')
TECH_EFFECTS = dict(fire='Food feeds 10% more people.', cooking='Food feeds a further 25% more people.',
                    basic_tools='Gathering output +30%.', storage='Stockpile decay falls from 0.8% to 0.2% per turn.')
CONTROLLER_NAMES = dict(rules='Rules AI', learned='Learned AI', random='Random AI', manual='You')
CONTROLLER_TIPS = dict(
    rules='Scripted baseline: protects food, wood and stone reserves,\nthen teaches, then researches.',
    learned='Saved Q-learning policy. It runs without further training\nand can underperform the Rules AI.',
    random='Picks any legal action at random. A reference point, not a strategy.',
    manual='You decide. Your chosen assignment repeats every turn\nuntil you change it or hand control back to an AI.')
PLAN_NAMES = dict(balanced='Balanced', food='Food', wood='Wood', stone='Stone')


HUTS = [(0, 0), (-27, -5), (27, -3), (-14, 19), (15, 20), (-38, 15), (39, 17), (0, -27), (-28, -27)]


def hut_count(population):
    """Huts drawn for a population: one per ten people, at least one while alive."""
    return 0 if population <= 0 else max(1, min(len(HUTS), round(population/10)))


def deposit_spots(deposits, centers, map_point, spread=(88, 64)):
    """Screen positions for deposit icons, in logical units.

    The engine places local deposits within about two map units of a center,
    which would hide them under the huts. Icons are therefore pushed out to the
    edge of the settlement footprint and spread apart; the direction from the
    center is kept and the true distance is reported in the tooltip.
    """
    spots = []
    for j, d in enumerate(deposits):
        x, y = map_point(d['x'], d['y'])
        if j >= 9:  # the three shared deposits share one engine position
            x += (j-10)*66
        cx, cy = min(centers, key=lambda c: math.hypot(x-c[0], y-c[1]))
        rx, ry = spread
        dx, dy = (x-cx)/rx, (y-cy)/ry
        radius, angle = max(1., math.hypot(dx, dy)), math.atan2(dy, dx)
        for attempt in range(1, 73):
            x, y = cx+rx*radius*math.cos(angle), cy+ry*radius*math.sin(angle)
            if all(math.hypot(x-px, y-py) >= 46 for px, py in spots):
                break
            angle += .35
            radius += .35*(attempt % 18 == 0)
        spots.append((x, y))
    return spots


def work_split(action):
    """Workforce shares (food, wood, stone, knowledge) the engine uses for an action."""
    return PROFILES[action] + (0.,) if action in PROFILES else (.58, .14, .08, .2)


def cost_text(costs):
    return ', '.join(f'{v:g} {r}' for r, v in zip(RESOURCES, costs) if v) or 'nothing'


def action_label(world, action):
    if action in PROFILES:
        return f'{PLAN_NAMES[action]} work' if action == 'balanced' else f'{PLAN_NAMES[action]} focus'
    parts = action.split(':')
    if parts[0] == 'research':
        return f'Researching {TECH_NAMES[parts[1]]}'
    return f'Teaching {TECH_NAMES[parts[2]]} to {world.communities[int(parts[1])].name}'


def research_block(world, index, tech):
    """Why research is unavailable, or None. Mirrors World.legal without changing it."""
    c = world.communities[index]
    if c.population <= 0:
        return 'This settlement has collapsed.'
    if tech in c.knowledge:
        return 'Already known.'
    missing = [TECH_NAMES[p] for p in PREREQS[tech] if p not in c.knowledge]
    if missing:
        return f'Needs {missing[0]} first.'
    if tech not in c.progress:
        short = [f'{cost:g} {r} (has {c.stock[r]:.1f})' for r, cost in zip(RESOURCES, COSTS[tech]) if c.stock[r] < cost]
        if short:
            return 'Cannot afford the start cost: needs ' + ', '.join(short) + '.'
    return None


def teach_block(world, donor, recipient, tech):
    """Why teaching is unavailable, or None. Mirrors World.legal without changing it."""
    c, other = world.communities[donor], world.communities[recipient]
    if c.population <= 0:
        return 'This settlement has collapsed.'
    if tech not in c.knowledge:
        return f'{c.name} does not know {TECH_NAMES[tech]} yet.'
    if other.population <= 0:
        return f'{other.name} has collapsed.'
    if tech in other.knowledge:
        return f'{other.name} already knows {TECH_NAMES[tech]}.'
    missing = [TECH_NAMES[p] for p in PREREQS[tech] if p not in other.knowledge]
    if missing:
        return f'{other.name} needs {missing[0]} first.'
    if not other.accepts:
        return f'{other.name} is not accepting teaching.'
    if c.stock['wood'] < 2:
        return f'Teaching costs 2 wood ({c.name} has {c.stock["wood"]:.1f}).'
    return None


def describe_event(world, e):
    """Plain-language line for one recorded engine event."""
    name = lambda key: world.communities[e[key]].name
    kind = e['kind']
    if kind == 'discovery':
        text = f"{name('community')} discovered {TECH_NAMES[e['technology']]}"
    elif kind == 'exchange':
        text = f"{name('donor')} taught {TECH_NAMES[e['technology']]} to {name('recipient')}"
    elif kind == 'collapse':
        text = f"{name('community')} collapsed"
    elif kind == 'controller':
        who = CONTROLLER_NAMES.get(e['controller'], e['controller'])
        text = f"You took control of {name('community')}" if e['controller'] == 'manual' else f"{name('community')} handed to {who}"
    elif kind == 'human_assignment':
        text = f"You assigned {name('community')}: {action_label(world, e['action'])}"
    elif kind == 'consent':
        text = f"{name('community')} {'now accepts' if e['accepts'] else 'now refuses'} teaching"
    elif kind == 'environment':
        by = 'scheduled' if e.get('source') == 'scheduled' else 'set by you'
        f = e['food_factor']
        text = f"{'Drought began' if f < 1 else 'Food regrowth restored' if f == 1 else 'Abundance began'}: food regrows at {f:.0%} ({by})"
    elif kind == 'schedule':
        text = f"You scheduled food regrowth {e['food_factor']:.0%} for turn {e['scheduled_turn']}"
    else:
        text = kind
    return f"Turn {e['turn']}: {text}"


MAP_SCALE = (90, 52, 60, 46)  # x offset, x scale, y offset, y scale of the 1000x680 web map


class Session:
    """Headless sandbox control for front ends without pygame.

    Follows the same rules as the pygame Sandbox: identical controller
    dispatch, event logging, drought presets and save format.
    """
    def __init__(self, seed=42, scenario='stable', policy=DEFAULT_POLICY, load=None, save_dir='results/settlement_runs'):
        self.policy = LearnedPolicy(policy) if policy and Path(policy).exists() else None
        self.save_dir = Path(save_dir)
        self.run = 0
        self.controllers, self.manual = ['rules']*3, [0]*3
        self._start(World(seed, scenario))
        if load:
            self.load(load)

    def _start(self, world):
        self.world = world
        self.rng = random.Random(world.seed)
        self.run += 1
        self._frames = []

    def tick(self):
        if self.world.done:
            return
        actions = []
        for i, mode in enumerate(self.controllers):
            legal = self.world.legal(i)
            a = (rule_action(self.world, i) if mode == 'rules' else
                 self.rng.choice(legal) if mode == 'random' else
                 self.policy.act(self.world, i) if mode == 'learned' else self.manual[i])
            actions.append(a if a in legal else 0)
        self.world.step(actions, self.controllers)

    def step(self, turns=1):
        for _ in range(max(1, min(64, int(turns)))):
            self.tick()

    def assign(self, index, action):
        if action not in ACTIONS or index not in (0, 1, 2):
            raise ValueError('unknown action or settlement')
        a = ACTIONS.index(action)
        if self.world.done or a not in self.world.legal(index):
            raise ValueError('That is not available right now.')
        self.controllers[index], self.manual[index] = 'manual', a
        self.world.event('human_assignment', community=index, action=action)

    def set_controller(self, index, mode):
        if mode not in CONTROLLER_NAMES or index not in (0, 1, 2) or (mode == 'learned' and not self.policy):
            raise ValueError('unknown controller or settlement')
        if mode == self.controllers[index]:
            return
        if mode == 'manual':
            last = self.world.communities[index].last_action
            self.manual[index] = ACTIONS.index(last) if last in PROFILES else 0
        self.controllers[index] = mode
        self.world.event('controller', community=index, controller=mode)

    def consent(self, index, accepts):
        self.world.consent(index, accepts)

    def drought(self, scheduled=False):
        if self.world.done:
            raise ValueError('The run is over.')
        if scheduled:
            self.world.schedule_food(self.world.turn+20, .35)
            self.world.schedule_food(self.world.turn+60, 1.)
        else:
            self.world.set_food_factor(1. if self.world.food_factor < 1 else .35)

    def restart(self, next_seed=False, scenario=None):
        if scenario not in (None, 'stable', 'scarcity'):
            raise ValueError('unknown scenario')
        # Unlike the pygame viewer, a new run starts with every village back under the Rules AI.
        self.controllers, self.manual = ['rules']*3, [0]*3
        self._start(World(self.world.seed+int(bool(next_seed)), scenario or self.world.scenario))

    def save(self):
        path = self.save_dir / (datetime.now().strftime('%Y%m%d-%H%M%S-%f')+'.json')
        self.world.export(path)
        return path.name

    def saves(self):
        return sorted((p.name for p in self.save_dir.glob('*.json')), reverse=True)[:20] if self.save_dir.is_dir() else []

    def load_saved(self, name):
        if not re.fullmatch(r'[\w.-]+\.json', name or ''):
            raise ValueError('invalid save name')
        self.load(self.save_dir/name)

    def load(self, path):
        data = json.loads(Path(path).read_text(encoding='utf-8'))
        world = World.restore(data['final'])
        world.initial, world.history = data['initial'], data['history']
        self.controllers, self.manual = ['rules']*3, [0]*3
        self._start(world)

    # ---- presentation payload ----

    def _frame(self, state, controllers):
        out = dict(ff=state['food_factor'], d=[round(d['amount']) for d in state['deposits']], c=[])
        for c, controller in zip(state['communities'], controllers):
            l = c['ledger'] if 'after' in c['ledger'] else None
            out['c'].append(dict(
                p=round(c['population'], 1), s=[round(c['stock'][r], 1) for r in RESOURCES],
                n=[round(l['after'][r]-l['before'][r], 2) for r in RESOURCES] if l else None,
                a=action_label(self.world, c['last_action']), sp=list(work_split(c['last_action'])),
                k=[TECHS.index(t) for t in c['knowledge']], ac=[TECHS.index(t) for t in c['active']],
                pr={str(TECHS.index(t)): round(v, 2) for t, v in c['progress'].items()},
                sh=round(l['shortage'], 2) if l else 0, dp=round(l['births']-l['deaths'], 2) if l else None,
                w=[[w['deposit'], round(w['workers'], 1)] for w in c['ledger'].get('work', [])],
                ctl=controller, acc=c['accepts']))
        return out

    def frames(self):
        history = self.world.history
        if not self._frames:
            self._frames.append(self._frame(self.world.initial, ['rules']*3))
        for record in history[len(self._frames)-1:]:
            self._frames.append(self._frame(record['state'], record['controllers']))
        return self._frames

    def payload(self, since=0, run=None):
        """State for a front end; `since` skips frames the client already holds for this run."""
        world, frames = self.world, self.frames()
        since = max(0, min(int(since or 0), len(frames))) if run == self.run else 0
        x0, xs, y0, ys = MAP_SCALE
        point = lambda x, y: (x0+x*xs, y0+y*ys)
        centers = [point(c.x, c.y) for c in world.communities]
        spots = deposit_spots(world.deposits, centers, point, spread=(108, 78))
        events = []
        for e in world.events:
            events.append(dict(t=e['turn'], kind=e['kind'], text=describe_event(world, e).split(': ', 1)[1],
                               who=[e[k] for k in ('community', 'donor', 'recipient') if k in e],
                               donor=e.get('donor'), recipient=e.get('recipient'),
                               tech=TECHS.index(e['technology']) if 'technology' in e else None))
        return {
            'run': self.run, 'from': since, 'frames': frames[since:], 'events': events,
            'static': dict(
                seed=world.seed, scenario=world.scenario, horizon=world.horizon, policy=self.policy is not None,
                names=[c.name for c in world.communities], centers=[[round(a), round(b)] for a, b in centers],
                deposits=[dict(r=d['resource'], x=round(sx), y=round(sy), cap=d['capacity'], regen=round(d['regen'], 2),
                               dist=[round(math.hypot(c.x-d['x'], c.y-d['y']), 1) for c in world.communities])
                          for d, (sx, sy) in zip(world.deposits, spots)],
                techs=[dict(key=t, name=TECH_NAMES[t], effect=TECH_EFFECTS[t], cost=list(COSTS[t]), costText=cost_text(COSTS[t]),
                            upkeep=cost_text(UPKEEP[t]), pre=[TECHS.index(p) for p in PREREQS[t]]) for t in TECHS],
                huts=HUTS),
            'live': dict(
                done=world.done, turn=world.turn, food_factor=world.food_factor,
                controllers=list(self.controllers), manual=[ACTIONS[a] for a in self.manual],
                legal=[[ACTIONS[a] for a in world.legal(i)] for i in range(3)],
                why=[[research_block(world, i, t) for t in TECHS] for i in range(3)],
                schedule=sorted([e['turn'], e['factor']] for e in world.schedule if e['turn'] >= world.turn)),
        }
