"""Interactive settlement sandbox. Run: python -m alive.settlement_viewer.

The viewer only reads engine state and calls the public World methods; it never
changes simulation rules. Layout is authored in a 1280x850 logical space and
drawn directly at window resolution (see docs/UI_REDESIGN.md).
"""
import argparse
from datetime import datetime
import json
import math
from pathlib import Path
import random
import pygame
from .settlements import ACTIONS, COSTS, PREREQS, PROFILES, RESOURCES, TECHS, UPKEEP, World, rule_action
from .settlement_learning import DEFAULT_POLICY, LearnedPolicy
from .settlement_session import (
    CONTROLLER_NAMES, CONTROLLER_TIPS, HUTS, PLAN_NAMES, TECH_EFFECTS, TECH_NAMES, action_label, cost_text,
    deposit_spots, describe_event, hut_count, research_block, teach_block, work_split)

BG, PANEL, RAISED, TEXT, MUTED = (12, 20, 29), (23, 35, 47), (40, 55, 68), (230, 238, 235), (158, 178, 187)
ACTIVE, DISABLED, WARN, GOOD = (46, 87, 101), (27, 37, 45), (236, 120, 104), (126, 204, 146)
WARN_BG, GOOD_BG = (92, 42, 40), (34, 78, 56)
COLORS = [(91, 196, 225), (243, 185, 92), (184, 143, 230)]
RESOURCE_COLORS = dict(food=(218, 173, 93), wood=(88, 176, 112), stone=(166, 183, 195))
KNOWLEDGE_COLOR = (150, 160, 240)
WIDTH, HEIGHT = 1280, 850

# Plain-language helpers live in settlement_session so the web interface can share them.
class Sandbox:
    def __init__(self, seed=42, scenario='stable', policy=DEFAULT_POLICY, load=None):
        pygame.init()
        self.window = pygame.display.set_mode((WIDTH, HEIGHT), pygame.RESIZABLE)
        pygame.display.set_caption('ALIVE | Settlement Sandbox')
        self.canvas = self.window
        self._size = None
        self.layout()
        self.world = World(seed, scenario)
        self.policy = LearnedPolicy(policy) if Path(policy).exists() else None
        self.controllers = ['rules']*3
        self.manual = [0]*3
        self.rng = random.Random(seed)
        self.selected, self.target = 0, 1
        self.playing, self.speed, self.elapsed = False, 2, 0.
        self.tab, self.frame = 'World', None
        self.buttons, self.notice = [], 'Paused. Select a settlement on the map, then press Play.'
        self.last_export = None
        self.menu, self.confirm, self.mouse, self._menu_was_open = False, None, (0, 0), False
        self._frame_cache = (None, None, None)
        path = Path(__file__).with_name('data')/'settlement_benchmark.json'
        self.benchmark = json.loads(path.read_text(encoding='utf-8'))['summary'] if path.exists() else None
        if load:
            self.load(load)

    @property
    def notice(self):
        if pygame.time.get_ticks()-self._notice_at < 8000:
            return self._notice
        if self.world.done:
            return 'Run finished. Review Results, inspect history, or save this run from the Run menu.'
        if self.frame is not None:
            return 'Viewing a recorded turn. Press Live to continue the run.'
        return 'Running. Click a settlement to inspect it.' if self.playing else 'Paused. Press Play or Space to continue.'

    @notice.setter
    def notice(self, value):
        self._notice, self._notice_at = value, pygame.time.get_ticks()

    # ---- simulation control (behaviour unchanged from 2.0.0rc1) ----

    def load(self, path):
        data = json.loads(Path(path).read_text(encoding='utf-8'))
        self.world = World.restore(data['final'])
        self.world.initial, self.world.history = data['initial'], data['history']
        self.controllers, self.manual = ['rules']*3, [0]*3
        self.rng = random.Random(self.world.seed)
        self.playing, self.frame = False, None
        self.notice = 'Loaded recording. History is inspectable; every settlement starts under the Rules AI.'

    def displayed(self):
        if self.frame is None:
            return self.world
        key = (self.frame, len(self.world.history))
        if self._frame_cache[:2] != key:
            state = self.world.initial if self.frame == 0 else self.world.history[self.frame-1]['state']
            self._frame_cache = key + (World.restore(state),)
        return self._frame_cache[2]

    def export(self):
        path = Path('results/settlement_runs') / (datetime.now().strftime('%Y%m%d-%H%M%S-%f')+'.json')
        self.world.export(path)
        self.last_export = path
        self.notice = f'Saved {path.name} in results/settlement_runs'

    def tick(self):
        if self.world.done or self.frame is not None:
            self.playing = False
            return
        actions = []
        for i, mode in enumerate(self.controllers):
            legal = self.world.legal(i)
            a = (rule_action(self.world, i) if mode == 'rules' else
                 self.rng.choice(legal) if mode == 'random' else
                 self.policy.act(self.world, i) if mode == 'learned' else self.manual[i])
            if a not in legal:
                self.notice = f'{self.world.communities[i].name}: assignment unavailable; balanced work used.'
                a = 0
            actions.append(a)
        self.world.step(actions, self.controllers)
        if self.world.done:
            self.playing = False
            self.notice = 'Run finished. Review Results, inspect history, or save this run from the Run menu.'

    def assign(self, action):
        if self.frame is not None or self.world.done:
            return
        if action not in self.world.legal(self.selected):
            self.notice = 'Unavailable: hover the button to see what is missing.'
            return
        self.controllers[self.selected] = 'manual'
        self.manual[self.selected] = action
        self.world.event('human_assignment', community=self.selected, action=ACTIONS[action])
        name = self.world.communities[self.selected].name
        self.notice = f'You control {name}: {action_label(self.world, ACTIONS[action])}. It repeats every turn until changed.'

    def set_controller(self, mode):
        """Choose who decides for the selected settlement; logged like any switch."""
        i = self.selected
        if self.frame is not None or mode == self.controllers[i] or (mode == 'learned' and not self.policy):
            return
        if mode == 'manual':
            last = self.world.communities[i].last_action
            self.manual[i] = ACTIONS.index(last) if last in PROFILES else 0
        self.controllers[i] = mode
        self.world.event('controller', community=i, controller=mode)
        name = self.world.communities[i].name
        self.notice = (f'You control {name}. Pick a work plan, research or teaching.' if mode == 'manual'
                       else f'{name} is now run by the {CONTROLLER_NAMES[mode]}. You are observing.')

    def controller(self):
        choices = ['rules', 'random', 'manual'] + (['learned'] if self.policy else [])
        self.set_controller(choices[(choices.index(self.controllers[self.selected])+1) % len(choices)])

    def restart(self, next_seed=False, scenario=None):
        self.world = World(self.world.seed+int(next_seed), scenario or self.world.scenario)
        self.rng = random.Random(self.world.seed)
        self.playing, self.frame = False, None
        self.notice = 'New run. Settlements and stockpiles reset; controller choices retained.'

    def history(self, delta):
        self.playing = False
        current = len(self.world.history) if self.frame is None else self.frame
        self.frame = max(0, min(len(self.world.history), current+delta))

    def scrub(self, fraction):
        self.playing = False
        frame = round(max(0., min(1., fraction))*len(self.world.history))
        self.frame = None if frame == len(self.world.history) else frame

    def intervention(self, scheduled=False):
        if self.frame is not None or self.world.done:
            return
        if scheduled:
            self.world.schedule_food(self.world.turn+20, .35)
            self.world.schedule_food(self.world.turn+60, 1.)
            self.notice = 'Scheduled drought in 20 turns; recovery in 60. Only food regeneration changes.'
        else:
            value = 1. if self.world.food_factor < 1 else .35
            self.world.set_food_factor(value)
            self.notice = f'Food regeneration now {value:.0%}; existing deposits are retained.'

    def menu_action(self, key, action, destructive):
        if destructive and self.world.turn > 0 and self.confirm != key:
            self.confirm, self.menu = key, True
            return
        self.confirm = None
        action()

    # ---- drawing primitives: logical 1280x850 units, crisp at any window size ----

    def layout(self):
        w, h = self.window.get_size()
        self._size = (w, h)
        self.s = max(.4, min(w/WIDTH, h/HEIGHT))
        self.ox, self.oy = (w-WIDTH*self.s)/2, (h-HEIGHT*self.s)/2
        self._fonts, self._text, self._map_bg = {}, {}, None

    def pt(self, x, y):
        return round(self.ox+x*self.s), round(self.oy+y*self.s)

    def px(self, v):
        return max(1, round(v*self.s))

    def rect(self, x, y, w, h):
        return pygame.Rect(*self.pt(x, y), self.px(w), self.px(h))

    def box(self, color, x, y, w, h, radius=6, width=0):
        pygame.draw.rect(self.canvas, color, self.rect(x, y, w, h), width and self.px(width), border_radius=self.px(radius) if radius else 0)

    def render(self, value, size, color):
        key = (value, size, color)
        surface = self._text.get(key)
        if surface is None:
            if len(self._text) > 1500:
                self._text.clear()
            pixels = max(8, round(size*self.s))
            if pixels not in self._fonts:
                self._fonts[pixels] = pygame.font.SysFont('Segoe UI', pixels)
            surface = self._text[key] = self._fonts[pixels].render(value, True, color)
        return surface

    def text(self, value, x, y, size=16, color=TEXT, align='left'):
        surface = self.render(str(value), size, color)
        px, py = self.pt(x, y)
        px -= surface.get_width()//2 if align == 'center' else surface.get_width() if align == 'right' else 0
        self.canvas.blit(surface, (px, py))
        return surface.get_width()/self.s

    def button(self, label, x, y, width, callback, enabled=True, active=False, tip=None, color=None):
        # Accent colours are darkened so the white label stays readable.
        fill = (tuple(int(v*.5) for v in color) if color and color != WARN_BG else color or ACTIVE) if active else RAISED if enabled else DISABLED
        self.box(fill, x, y, width, 31)
        self.text(label, x+width/2, y+6, 14, TEXT if enabled else MUTED, 'center')
        self.buttons.append((self.rect(x, y, width, 31), callback if enabled else None, tip))

    def chip(self, label, x, y, width, fill, color=TEXT, tip=None):
        self.box(fill, x, y, width, 28, radius=14)
        self.text(label, x+width/2, y+5, 14, color, 'center')
        self.buttons.append((self.rect(x, y, width, 28), None, tip))

    def click(self, pos):
        """Topmost control under the pointer wins; disabled controls absorb the click."""
        self.mouse = pos
        was_open, self.menu = self.menu, False
        self._menu_was_open = was_open
        for rect, callback, _ in reversed(self.buttons):
            if rect.collidepoint(pos):
                if callback:
                    callback()
                break
        if not self.menu:
            self.confirm = None

    # ---- screens ----

    def draw(self):
        if self.window.get_size() != self._size:
            self.layout()
        self.buttons = []
        self.canvas.fill(BG)
        world = self.displayed()
        live = self.frame is None
        self.draw_topbar(world, live)
        for j, tab in enumerate(('World', 'Results', 'Compare', 'Guide')):
            self.button(tab, 20+j*102, 62, 96, lambda tab=tab: setattr(self, 'tab', tab), active=self.tab == tab)
        if self.tab == 'World':
            self.draw_map(world)
            self.draw_panel(world, live)
        elif self.tab == 'Results':
            self.draw_results(world)
            self.draw_panel(world, live)
        elif self.tab == 'Compare':
            self.draw_comparison()
        else:
            self.draw_guide()
        self.draw_bottom(world, live)
        if self.menu:
            self.draw_menu()
        self.draw_tooltip()
        pygame.display.flip()

    def draw_topbar(self, world, live):
        pygame.draw.rect(self.canvas, PANEL, (0, 0, self.window.get_width(), self.pt(0, 52)[1]))
        self.text('ALIVE', 20, 10, 22)
        self.text(f'Turn {world.turn} / {world.horizon}', 104, 14, 18)
        self.box(RAISED, 238, 23, 110, 8, radius=4)
        if world.turn:
            self.box(COLORS[0], 238, 23, max(4, 110*world.turn/world.horizon), 8, radius=4)
        pending = sorted((e['turn'], e['factor']) for e in world.schedule if e['turn'] >= world.turn)
        tip = 'Researcher-controlled condition. Only food deposits are affected;\nwood and stone always regrow at their normal rate.'
        tip += ''.join(f'\nScheduled: turn {t} -> food regrows at {f:.0%}' for t, f in pending)
        f = world.food_factor
        if f < 1:
            scarce = world.scenario == 'scarcity' and abs(f-.55) < 1e-9
            self.chip(f"{'Scarce world' if scarce else 'Drought'}: food regrows at {f:.0%}", 366, 12, 236, WARN_BG, tip=tip)
        elif f > 1:
            self.chip(f'Abundance: food regrows at {f:.0%}', 366, 12, 236, GOOD_BG, tip=tip)
        elif pending:
            self.chip(f'Drought scheduled for turn {pending[0][0]}', 366, 12, 236, RAISED, tip=tip)
        else:
            self.chip('Food regrowth normal', 366, 12, 236, RAISED, MUTED, tip)
        can_run = live and not world.done
        self.button('Pause' if self.playing else 'Play', 622, 11, 84, lambda: setattr(self, 'playing', not self.playing),
                    can_run, self.playing, 'Space' if can_run else 'Return to Live to resume.' if not world.done else 'Run finished.')
        self.button('Step', 712, 11, 60, self.tick, can_run, tip='Advance one turn (N)')
        self.button(f'{self.speed}x', 778, 11, 52, lambda: setattr(self, 'speed', {1: 2, 2: 5, 5: 10, 10: 1}[self.speed]),
                    tip='Turns per second while playing')
        self.text(f'Seed {world.seed}  |  {world.scenario} world', 852, 17, 14, MUTED)

        def toggle():
            self.menu = not self._menu_was_open
        self.button('Run menu', 1160, 11, 100, toggle, active=self.menu, tip=None if self.menu else 'Restart, change world, save and load')

    def draw_menu(self):
        other = 'scarcity' if self.world.scenario == 'stable' else 'stable'
        items = [('restart', 'Restart this world', self.restart, True, 'Same seed and scenario from turn 0.'),
                 ('seed', 'New world (next seed)', lambda: self.restart(True), True, 'Different deposit layout and regrowth.'),
                 ('scenario', f'Switch to {other} world', lambda: self.restart(scenario=other), True,
                  'Scarcity: food regrows at 55% from the start.' if other == 'scarcity' else 'Stable: food regrows at 100%.'),
                 ('save', 'Save run to file', self.export, False, 'Full state, history and events as JSON\nin results/settlement_runs.'),
                 ('load', 'Load last saved run', lambda: self.load(self.last_export), False,
                  'Restores the world and history. Controllers reset to Rules AI.')]
        self.box(PANEL, 990, 54, 278, 12+len(items)*35)
        self.box(RAISED, 990, 54, 278, 12+len(items)*35, width=1)
        self.buttons.append((self.rect(990, 54, 278, 12+len(items)*35), lambda: setattr(self, 'menu', True), None))
        for j, (key, label, action, destructive, tip) in enumerate(items):
            enabled = key != 'load' or self.last_export is not None
            confirming = self.confirm == key
            self.button('Click again: this run is discarded' if confirming else label, 998, 62+j*35, 262,
                        lambda key=key, action=action, destructive=destructive: self.menu_action(key, action, destructive),
                        enabled, confirming, tip if enabled else 'Nothing saved in this session yet.', WARN_BG)

    def map_point(self, x, y):
        return 50+x*46, 120+y*40

    def poly(self, colour, points):
        pygame.draw.polygon(self.canvas, colour, [self.pt(*q) for q in points])

    def draw_hut(self, x, y, size, colour):
        w, h = 14*size, 9*size
        self.box(tuple(int(v*.55) for v in colour), x-w/2, y-h/2+3, w, h, radius=2)
        self.poly(colour, [(x-w/2-3, y-h/2+4), (x, y-h/2-6*size), (x+w/2+3, y-h/2+4)])

    def draw_deposit(self, resource, x, y, colour):
        dark = tuple(int(v*.6) for v in colour)
        if resource == 'food':
            self.box(colour, x-13, y-9, 26, 18, radius=3)
            for dy in (-3, 3):
                pygame.draw.line(self.canvas, dark, self.pt(x-10, y+dy), self.pt(x+10, y+dy), self.px(2))
        elif resource == 'wood':
            for dx, dy, c in ((-8, 1, dark), (8, 2, dark), (0, -2, colour)):
                self.poly(c, [(x+dx-7, y+dy+8), (x+dx, y+dy-10), (x+dx+7, y+dy+8)])
        else:
            self.poly(dark, [(x-13, y+9), (x-9, y-3), (x-2, y-8), (x+3, y+9)])
            self.poly(colour, [(x-4, y+9), (x+1, y-5), (x+8, y-9), (x+13, y+9)])

    def draw_map(self, world):
        area = self.rect(20, 104, 800, 566)
        f = world.food_factor
        mood = 'dry' if f < 1 else 'lush' if f > 1 else 'normal'
        if self._map_bg is None or self._map_bg[0] != mood:
            ground, grid = dict(normal=((28, 48, 45), (34, 56, 51)), dry=((60, 52, 37), (68, 60, 43)),
                                lush=((26, 60, 43), (32, 70, 51)))[mood]
            surface = pygame.Surface(area.size)
            surface.fill(BG)
            pygame.draw.rect(surface, ground, surface.get_rect(), border_radius=self.px(10))
            for x in range(17):
                p, q = self.pt(*self.map_point(x, 0)), self.pt(*self.map_point(x, 13))
                pygame.draw.line(surface, grid, (p[0]-area.x, p[1]-area.y), (q[0]-area.x, q[1]-area.y))
            for y in range(14):
                p, q = self.pt(*self.map_point(0, y)), self.pt(*self.map_point(16, y))
                pygame.draw.line(surface, grid, (p[0]-area.x, p[1]-area.y), (q[0]-area.x, q[1]-area.y))
            self._map_bg = (mood, surface)
        self.canvas.blit(self._map_bg[1], area)
        self.canvas.set_clip(area)
        if mood != 'normal':
            scarce = world.scenario == 'scarcity' and abs(f-.55) < 1e-9
            name = 'Scarce world' if scarce else 'Drought' if f < 1 else 'Abundance'
            self.text(f'{name}: food deposits regrow at {f:.0%}', 34, 110, 14, WARN if f < 1 else GOOD)

        centers = [self.map_point(c.x, c.y) for c in world.communities]
        spots = deposit_spots(world.deposits, centers, self.map_point)
        cx, cy = centers[self.selected]
        pygame.draw.ellipse(self.canvas, (75, 106, 103), self.rect(cx-276, cy-240, 552, 480), 1)

        # Label placement: settlement labels dodge deposit icons, deposit labels dodge everything.
        taken = [pygame.Rect(x-17, y-17, 34, 36) for x, y in spots]
        blocks = []
        for i, c in enumerate(world.communities):
            x, y = centers[i]
            warn = 'Collapsed' if c.population <= 0 else 'No food' if c.ledger.get('shortage', 0) > 1e-9 else None
            label = f"{c.name}  {c.population:.0f}  |  {'You' if self.controllers[i] == 'manual' else 'AI'}"
            w = self.render(label, 16, COLORS[i]).get_width()/self.s+16
            h = 42+(26 if warn else 0)
            options = [pygame.Rect(x-w/2, y+40, w, h), pygame.Rect(x-w/2, y-46-h, w, h),
                       pygame.Rect(x+68, y-h/2, w, h), pygame.Rect(x-68-w, y-h/2, w, h)]
            blocks.append((next((o for o in options if o.collidelist(taken) < 0), options[0]), label, warn))
        taken += [block for block, _, _ in blocks]+[pygame.Rect(x-62, y-44, 124, 84) for x, y in centers]

        phase = (pygame.time.get_ticks()/1600) % 1
        claims = {}
        for i, c in enumerate(world.communities):
            for work in c.ledger.get('work', []):
                claims.setdefault(work['deposit'], []).append((i, work['workers']))
                p, q = self.pt(*centers[i]), self.pt(*spots[work['deposit']])
                pygame.draw.line(self.canvas, tuple(int(v*.6) for v in COLORS[i]), p, q, self.px(max(1, min(8, work['workers']/4))))
                pygame.draw.circle(self.canvas, COLORS[i], (int(p[0]+(q[0]-p[0])*phase), int(p[1]+(q[1]-p[1])*phase)), self.px(3))

        for j, ((x, y), d) in enumerate(zip(spots, world.deposits)):
            r, share = d['resource'], d['amount']/d['capacity']
            colour = RESOURCE_COLORS[r] if share > .05 else tuple(int(v*.5) for v in RESOURCE_COLORS[r])
            self.draw_deposit(r, x, y, colour)
            self.box((14, 24, 24), x-15, y+13, 30, 5, radius=2)
            if share > 0:
                self.box(colour, x-15, y+13, max(2, 30*share), 5, radius=2)
            label = f"{r.title()} {d['amount']:.0f}"
            w = self.render(label, 13, TEXT).get_width()/self.s+6
            for lx, ly in ((x-w/2, y+20), (x-w/2, y-36), (x+20, y-9), (x-20-w, y-9)):
                spot = pygame.Rect(lx, ly, w, 17)
                if spot.collidelist(taken) < 0:
                    break
            taken.append(spot)
            self.text(label, spot.x+3, spot.y, 13, TEXT if share > .05 else MUTED)
            regrow = d['regen']*(f if r == 'food' else 1.)
            tip = f"{r.title()} deposit: {d['amount']:.0f} of {d['capacity']:.0f}\nRegrows {regrow:.2f} per turn"
            reach = [(c.name, math.hypot(c.x-d['x'], c.y-d['y'])) for c in world.communities]
            tip += '\nDistance: ' + ', '.join(f'{name} {dist:.1f}' if dist <= 6 else f'{name} out of reach' for name, dist in reach)
            if j in claims:
                tip += '\nWorked last turn by ' + ', '.join(f'{world.communities[i].name} ({n:.0f} workers)' for i, n in claims[j])
                if len(claims[j]) > 1:
                    tip += '\nShared: if demand exceeds the deposit, it is split in proportion.'
            self.buttons.append((self.rect(x-16, y-16, 32, 34), None, tip))

        for work in world.communities[self.selected].ledger.get('work', []):
            (x1, y1), (x2, y2) = centers[self.selected], spots[work['deposit']]
            back = 32/max(32., math.hypot(x2-x1, y2-y1))
            x, y = x2+(x1-x2)*back, y2+(y1-y2)*back
            self.box((17, 30, 30), x-13, y-9, 26, 18, radius=9)
            self.text(f"{work['workers']:.0f}" if work['workers'] >= .5 else '<1', x, y-9, 12, COLORS[self.selected], 'center')

        for i, c in enumerate(world.communities):
            x, y = centers[i]
            n = hut_count(c.population)
            if i == self.selected:
                pygame.draw.ellipse(self.canvas, TEXT, self.rect(x-64, y-46, 128, 88), self.px(2))
            if n == 0:
                self.box((84, 94, 98), x-12, y-8, 24, 18, radius=2, width=2)
            for k, (dx, dy) in sorted(enumerate(HUTS[:n]), key=lambda item: item[1][1]):
                self.draw_hut(x+dx, y+dy, 1.45 if k == 0 else 1., COLORS[i])
            if 'storage' in c.active:
                gx, gy = (x-30, y+12) if n < 4 else (x-60, y-14)
                self.box((122, 96, 66), gx, gy, 14, 12, radius=2)
                self.box((168, 136, 92), gx-2, gy-3, 18, 5, radius=2)
            if 'fire' in c.active:
                pygame.draw.circle(self.canvas, (226, 112, 52), self.pt(x, y+21), self.px(5))
                pygame.draw.circle(self.canvas, (250, 214, 110), self.pt(x, y+20), self.px(2 if phase < .5 else 3))
            block, label, warn = blocks[i]
            self.box((17, 30, 30), block.x, block.y, block.w, 24, radius=12)
            self.text(label, block.centerx, block.y+1, 16, COLORS[i], 'center')
            for k, tech in enumerate(TECHS):
                px = block.centerx-27+k*15
                self.box((50, 62, 70), px, block.y+29, 10, 10, radius=2)
                if tech in c.active:
                    self.box(GOOD, px, block.y+29, 10, 10, radius=2)
                elif tech in c.knowledge:
                    self.box(WARN, px, block.y+29, 10, 10, radius=2, width=2)
                elif tech in c.progress:
                    self.box(KNOWLEDGE_COLOR, px, block.y+29, max(2, 10*c.progress[tech]), 10, radius=2)
            if warn:
                self.box(WARN_BG, block.centerx-44, block.y+44, 88, 22, radius=11)
                self.text(warn, block.centerx, block.y+46, 13, align='center')
            known = ', '.join(TECH_NAMES[t]+('' if t in c.active else ' (inactive)') for t in c.knowledge) or 'nothing yet'
            doing = ''.join(f'\nResearching {TECH_NAMES[t]}: {v:.0%}' for t, v in c.progress.items())
            self.buttons.append((self.rect(x-62, y-44, 124, 84), lambda i=i: setattr(self, 'selected', i),
                f'{c.name}: {c.population:.1f} people, run by {CONTROLLER_NAMES[self.controllers[i]]}\n'
                f'{n} huts shown (1 hut = 10 people). Knows: {known}{doing}\nClick or press {i+1} to inspect'))

        # Recent knowledge events stay visible for five turns so they survive fast playback.
        floats = [0]*3
        for e in reversed(world.events):
            age = world.turn-1-e['turn']
            if age >= 5:
                break
            if age < 0:
                continue
            if e['kind'] == 'exchange':
                (x1, y1), (x2, y2) = centers[e['donor']], centers[e['recipient']]
                mx, my = (x1+x2)/2+(y2-y1)*.18, (y1+y2)/2-(x2-x1)*.18
                curve = lambda t: ((1-t)**2*x1+2*t*(1-t)*mx+t*t*x2, (1-t)**2*y1+2*t*(1-t)*my+t*t*y2)
                for k in range(3, 28):
                    pygame.draw.circle(self.canvas, KNOWLEDGE_COLOR, self.pt(*curve(k/30)), self.px(2))
                pygame.draw.circle(self.canvas, TEXT, self.pt(*curve(.1+.8*phase)), self.px(4))
                x, y = curve(.5)
                label = f"{TECH_NAMES[e['technology']]} taught: {world.communities[e['donor']].name} to {world.communities[e['recipient']].name}"
                w = self.render(label, 13, TEXT).get_width()/self.s+14
                self.box((17, 30, 30), x-w/2, y-10, w, 20, radius=10)
                self.text(label, x, y-9, 13, KNOWLEDGE_COLOR, 'center')
            elif e['kind'] == 'discovery':
                i = e['community']
                block = blocks[i][0]
                y = block.y-26-floats[i]*22 if block.bottom < centers[i][1]-40 else centers[i][1]-70-floats[i]*22
                floats[i] += 1
                label = f"Discovered {TECH_NAMES[e['technology']]}"
                w = self.render(label, 13, TEXT).get_width()/self.s+14
                self.box(GOOD_BG, centers[i][0]-w/2, y, w, 20, radius=10)
                self.text(label, centers[i][0], y+1, 13, align='center')
        self.canvas.set_clip(None)
        self.text('1 hut = 10 people. Line width and numbers = workers assigned last turn. Nearby deposits are drawn at the village edge; hover for true distance.', 24, 675, 13, MUTED)

    def draw_panel(self, world, live):
        x0, i = 848, self.selected
        c = world.communities[i]
        can_act = live and not world.done and c.population > 0
        why_not = None if can_act else ('Viewing history: return to Live to act.' if not live else
                                        'Run finished.' if world.done else 'This settlement has collapsed.')
        self.box(PANEL, 836, 104, 424, 734, radius=10)
        self.text(c.name, x0, 112, 26, COLORS[i])
        self.text(f'settlement {i+1} of 3', 1248, 124, 14, MUTED, 'right')

        self.text('WHO DECIDES', x0, 152, 12, MUTED)
        mode = self.controllers[i]
        for j, key in enumerate(('rules', 'learned', 'random', 'manual')):
            ok = live and (key != 'learned' or self.policy is not None)
            tip = CONTROLLER_TIPS[key] if ok else 'Viewing history: return to Live to act.' if not live else 'No learned policy file was found.'
            self.button(CONTROLLER_NAMES[key], x0+j*101, 170, 97, lambda key=key: self.set_controller(key),
                        ok, mode == key, tip, COLORS[i] if key == 'manual' else None)
        if mode == 'manual':
            self.text('You are in control. Your choice repeats each turn until you change it.', x0, 207, 13, COLORS[i])
        else:
            self.text(f'Observing: the {CONTROLLER_NAMES[mode]} decides. Pick any action below to take over.', x0, 207, 13, MUTED)

        ledger = c.ledger if 'after' in c.ledger else None
        self.text('PEOPLE', x0, 236, 12, MUTED)
        w = self.text(f'{c.population:.0f}', x0, 250, 26)
        if ledger:
            change = ledger['births']-ledger['deaths']
            self.text(f'{change:+.2f} / turn', x0+w+10, 262, 14, GOOD if change > .005 else WARN if change < -.005 else MUTED)
        self.buttons.append((self.rect(x0, 236, 190, 50), None,
                             f'Exactly {c.population:.1f} people (cap 90).\nBirths need a six-turn food reserve.\nFood shortage causes deaths.'))
        self.text('WORKERS', x0+200, 236, 12, MUTED)
        w = self.text(f'{c.population*.6:.0f}', x0+200, 250, 26)
        self.text('60% of people', x0+200+w+10, 262, 14, MUTED)

        split = work_split(c.last_action)
        self.text(f'Last turn: {action_label(world, c.last_action)}', x0, 294, 14)
        x = x0
        for share, color in zip(split, list(RESOURCE_COLORS.values())+[KNOWLEDGE_COLOR]):
            if share:
                self.box(color, x, 318, 400*share, 12, radius=2)
                x += 400*share
        names = ('food', 'wood', 'stone', 'knowledge')
        self.text('Workers: ' + '   '.join(f'{n} {v:.0%}' for n, v in zip(names, split) if v), x0, 334, 13, MUTED)

        self.text('WORK PLAN', x0, 362, 12, MUTED)
        for j, plan in enumerate(PROFILES):
            tip = 'Workers: ' + ', '.join(f'{v:.0%} {n}' for n, v in zip(names, PROFILES[plan]))
            self.button(PLAN_NAMES[plan], x0+j*101, 380, 97, lambda j=j: self.assign(j), can_act,
                        mode == 'manual' and self.manual[i] == j, why_not or tip + '\nClicking takes control of this settlement.', COLORS[i])

        self.text('STOCKPILE', x0, 424, 12, MUTED)
        self.text('change last turn', 1248, 424, 12, MUTED, 'right')
        for j, r in enumerate(RESOURCES):
            y = 442+j*26
            self.box(RESOURCE_COLORS[r], x0, y+6, 10, 10, radius=5)
            self.text(r.title(), x0+18, y, 15)
            self.text(f'{c.stock[r]:.1f}', x0+150, y, 15, align='right')
            if not ledger:
                continue
            net = ledger['after'][r]-ledger['before'][r]
            note, color = f'{net:+.2f}', GOOD if net > .005 else WARN if net < -.005 else MUTED
            if r == 'food' and ledger['shortage'] > 1e-9:
                note, color = f'{net:+.2f}   starving: people are dying', WARN
            elif net < -.005 and 0 < c.stock[r] < -net*100:
                note += f'   lasts about {c.stock[r]/-net:.0f} turns'
            self.text(note, 1248, y+1, 14, color, 'right')
            self.buttons.append((self.rect(x0, y, 400, 24), None,
                f"{r.title()} last turn: gathered {ledger['gathered'][r]:.2f}"
                + (f", eaten {ledger['consumed']:.2f}, births {ledger['birth_food']:.2f}" if r == 'food' else '')
                + f"\nresearch {ledger['research'][r]:.2f}, upkeep {ledger['maintenance'][r]:.2f}, "
                  f"teaching {ledger['teaching'][r]:.2f}, decay {ledger['decay'][r]:.2f}"))

        self.text('TECHNOLOGY', x0, 528, 12, MUTED)
        self.text('research uses 20% of workers', 1248, 528, 12, MUTED, 'right')
        legal = world.legal(i) if can_act else ()
        for j, tech in enumerate(TECHS):
            a = ACTIONS.index('research:'+tech)
            block = research_block(world, i, tech)
            if tech in c.active:
                status = 'active'
            elif tech in c.knowledge:
                status = 'known, not active (upkeep unpaid)'
            elif tech in c.progress:
                status = f'researching {c.progress[tech]:.0%}'
            elif block:
                status = block.rstrip('.').lower() if block.startswith('Needs') else f'cannot afford: {cost_text(COSTS[tech])}'
            else:
                status = f'research for {cost_text(COSTS[tech])}'
            tip = (f'{TECH_EFFECTS[tech]}\nStart cost: {cost_text(COSTS[tech])}. Upkeep per turn: {cost_text(UPKEEP[tech])}.'
                   + (f'\n{block}' if block else '\nClicking takes control and researches every turn.'))
            if tech in c.knowledge:
                self.box(GOOD_BG if tech in c.active else RAISED, x0, 546+j*35, 400, 31)
                self.text(TECH_NAMES[tech], x0+12, 552+j*35, 14)
                self.text(status, 1236, 552+j*35, 14, GOOD if tech in c.active else WARN, 'right')
                self.buttons.append((self.rect(x0, 546+j*35, 400, 31), None, tip))
                continue
            self.button(f'{TECH_NAMES[tech]}:  {status}', x0, 546+j*35, 400, lambda a=a: self.assign(a), a in legal,
                        mode == 'manual' and self.manual[i] == a, (why_not + '\n' + tip) if why_not and not block else tip, COLORS[i])

        if self.target == self.selected:
            self.target = (self.selected+1) % 3
        self.text('TEACH A TECHNOLOGY', x0, 694, 12, MUTED)
        self.text('costs 2 wood and 20% of workers', 1248, 694, 12, MUTED, 'right')
        self.button('To ' + world.communities[self.target].name, x0, 712, 112,
                    lambda: setattr(self, 'target', next(j for j in range(3) if j not in (self.selected, self.target))),
                    tip='Click to choose the other settlement as recipient.')
        for j, tech in enumerate(TECHS):
            a = ACTIONS.index(f'teach:{self.target}:{tech}')
            block = teach_block(world, i, self.target, tech)
            self.button(TECH_NAMES[tech], x0+118+j*71, 712, 67, lambda a=a: self.assign(a), a in legal,
                        mode == 'manual' and self.manual[i] == a,
                        block or why_not or f'Give {TECH_NAMES[tech]} to {world.communities[self.target].name} this turn.\nClicking takes control.', COLORS[i])
        self.button(f"Accepts teaching from others: {'yes' if c.accepts else 'no'}", x0, 756, 400,
                    lambda: self.world.consent(self.selected, not c.accepts), live,
                    tip='A standing policy you set. Other settlements can only\nteach this one while it accepts. Changes are logged.')
        events = [e for e in world.events if i in (e.get('community'), e.get('donor'), e.get('recipient'))]
        if events:
            self.text(describe_event(world, events[-1])[:62], x0, 800, 13, MUTED)

    def draw_bottom(self, world, live):
        total = len(self.world.history)
        current = total if live else self.frame
        self.button('<', 20, 700, 36, lambda: self.history(-1), total > 0, tip='One turn back (Left arrow)')
        self.button('>', 60, 700, 36, lambda: self.history(1), not live, tip='One turn forward (Right arrow)')
        self.box(RAISED, 110, 711, 480, 10, radius=5)
        if total:
            self.box(COLORS[0] if live else WARN, 110, 711, max(6, 480*current/total), 10, radius=5)
            bar = self.rect(110, 701, 480, 30)
            self.buttons.append((bar, lambda: self.scrub((self.mouse[0]-bar.x)/bar.w), 'Click to view any earlier turn (read-only).'))
        self.button('Live', 602, 700, 60, lambda: setattr(self, 'frame', None), not live, live, 'Return to the current turn')
        if live:
            self.text('Live', 676, 706, 14, MUTED)
        else:
            self.text(f'Viewing turn {world.turn} (read-only)', 676, 706, 14, WARN)
        can = live and not world.done
        self.text('WORLD', 20, 748, 12, MUTED)
        self.button('End drought now' if world.food_factor < 1 else 'Start drought now', 76, 740, 170, self.intervention, can,
                    tip='Food regrowth returns to 100%.' if world.food_factor < 1 else
                        'Food deposits regrow at 35% until you end it.\nExisting stock is kept. The change is logged.')
        self.button('Schedule drought (in 20 turns)', 252, 740, 240, lambda: self.intervention(True), can,
                    tip='Food regrowth drops to 35% twenty turns from now\nand recovers forty turns later. Reproducible and logged.')
        self.text(self.notice[:110], 20, 782, 15)
        for j, e in enumerate(reversed(world.events[-2:])):
            self.text(describe_event(world, e)[:110], 20, 806+j*19, 13, MUTED)

    def draw_tooltip(self):
        pos = pygame.mouse.get_pos()
        tip = next((t for rect, _, t in reversed(self.buttons) if rect.collidepoint(pos)), None)
        if not tip:
            return
        lines = [self.render(line, 13, TEXT) for line in tip.split('\n')]
        pad, step = self.px(8), self.px(19)
        w, h = max(l.get_width() for l in lines)+2*pad, step*len(lines)+2*pad-self.px(3)
        sw, sh = self.window.get_size()
        x, y = min(pos[0]+self.px(14), sw-w-2), pos[1]+self.px(20)
        if y+h > sh:
            y = pos[1]-h-self.px(8)
        pygame.draw.rect(self.canvas, (8, 13, 19), (x, y, w, h), border_radius=self.px(5))
        pygame.draw.rect(self.canvas, MUTED, (x, y, w, h), 1, border_radius=self.px(5))
        for j, line in enumerate(lines):
            self.canvas.blit(line, (x+pad, y+pad-self.px(2)+j*step))

    def draw_results(self, world):
        self.text('Population history', 30, 112, 22)
        frames = [self.world.initial] + [r['state'] for r in self.world.history]
        if self.frame is not None:
            frames = frames[:self.frame+1]
        self.box(PANEL, 30, 150, 780, 200, radius=8)
        self.text('90 people', 40, 153, 13, MUTED)
        self.text('0', 40, 330, 13, MUTED)
        self.text(f'Turn 0 to {world.turn}', 800, 330, 13, MUTED, 'right')
        for i in range(3):
            points = [self.pt(40+k/max(1, len(frames)-1)*760, 335-f['communities'][i]['population']/90*170) for k, f in enumerate(frames)]
            if len(points) > 1:
                pygame.draw.lines(self.canvas, COLORS[i], False, points, self.px(2))
            c = world.communities[i]
            self.text(f'{c.name}: {c.population:.1f} people, {len(c.knowledge)} of 4 technologies, run by {CONTROLLER_NAMES[self.controllers[i]]}',
                      34, 362+i*24, 15, COLORS[i])
        c = world.communities[self.selected]
        l = c.ledger
        self.text(f'{c.name}: last-turn accounting', 30, 446, 18)
        if 'after' in l:
            self.text(f"Food gathered {l['gathered']['food']:.2f}   eaten {l['consumed']:.2f}   used for births {l['birth_food']:.2f}   shortage {l['shortage']:.2f}", 30, 476, 14)
            self.text(f"Births {l['births']:.3f}   deaths {l['deaths']:.3f}   research spending {sum(l['research'].values()):.2f}   teaching spending {sum(l['teaching'].values()):.2f}", 30, 498, 14)
        else:
            self.text('No turn has been played yet.', 30, 476, 14, MUTED)
        self.text('Recent events (full history is in the saved run)', 30, 532, 18)
        for j, e in enumerate(reversed(world.events[-6:])):
            self.text(describe_event(world, e)[:104], 30, 562+j*21, 14, MUTED)

    def draw_guide(self):
        lines = [
            'Goal: observe survival, technology development and knowledge exchange.',
            'Three centers stay fixed. Each has its own people, stockpile and knowledge.',
            '60% of population is workforce. A work plan divides it among local deposits.',
            'Distance reduces output; competing claims split a deposit proportionally.',
            'Research and teaching reserve 20% of workforce for knowledge work.',
            'Fire -> Cooking improves nutrition. Tools -> Storage improves gathering / decay.',
            'Teaching costs two wood and work time; the recipient must accept and qualify.',
            'Births require a six-turn food reserve. Shortages cause population loss.',
            '',
            'Who decides: each settlement is run by the Rules AI, Learned AI, Random AI or You.',
            'Rules AI: scripted baseline. Random AI: legal random choices.',
            'Learned AI: saved Q-learning policy, running without further training.',
            'You: pick a work plan, research or teaching; it repeats until you change it.',
            'Taking control or changing the world is recorded in the event history.',
            '',
            'World: start or schedule a drought. Only food regrowth changes.',
            'Hover any button, stockpile row or deposit for an explanation.',
            'History bar: click to inspect earlier turns (read-only). Live returns to now.',
            'Run menu: restart, change world, save and load. A loaded run starts under Rules AI.',
            'Map: 1 hut = 10 people; pips under a name are its four technologies.',
            'Line width = workers assigned. Moving dots are illustrations, not individual agents.',
            'Learned behavior is experimental: see Compare for measured limitations.'
        ]
        for j, line in enumerate(lines):
            self.text(line, 30, 116+j*27, 16, TEXT if j in (0, 9, 15) else MUTED)

    def draw_comparison(self):
        self.text('Independent benchmark of the packaged learned policy', 30, 112, 22)
        self.text('20 unseen worlds per scenario; 256 turns; starts at 90 total people.', 30, 150, 16, MUTED)
        self.text('These are reference runs, not a comparison to your live run.', 30, 177, 16, MUTED)
        if not self.benchmark:
            self.text('Benchmark not packaged. Run alive.settlement_learning evaluate.', 30, 230)
            return
        columns = ((330, 'population', 'Final people'), (480, 'shortage', 'Food shortage'),
                   (640, 'knowledge', 'Technologies known'), (830, 'exchanges', 'Teaching events'))
        self.text('World / controller', 30, 230, 16)
        for x, _, label in columns:
            self.text(label, x, 230, 16)
        for j, row in enumerate(self.benchmark):
            y = 270+j*37
            self.text(f"{row['scenario'].title()} / {CONTROLLER_NAMES.get(row['controller'], row['controller'])}", 30, y)
            for x, key, _ in columns:
                self.text(f'{row[key]:.1f}', x, y)
        self.text('Technologies known counts settlement/technology pairs (maximum 12).', 30, 520, 16, MUTED)
        self.text('Higher population is better; lower shortage is better.', 30, 550, 16, MUTED)
        self.text('Teaching has an explicit reward. It does not establish emergent altruism.', 30, 580, 16, MUTED)
        self.text('A trained policy can still underperform Rules or Random.', 30, 610, 16, MUTED)

    def run(self):
        clock = pygame.time.Clock()
        running = True
        while running:
            dt = clock.tick(30)/1000
            for event in pygame.event.get():
                if event.type == pygame.QUIT:
                    running = False
                elif event.type == pygame.KEYDOWN:
                    if event.key == pygame.K_ESCAPE:
                        if self.menu:
                            self.menu, self.confirm = False, None
                        else:
                            running = False
                    elif event.key == pygame.K_SPACE and self.frame is None and not self.world.done:
                        self.playing = not self.playing
                    elif event.key == pygame.K_n:
                        self.tick()
                    elif event.key in (pygame.K_1, pygame.K_2, pygame.K_3):
                        self.selected = event.key-pygame.K_1
                    elif event.key == pygame.K_LEFT and self.world.history:
                        self.history(-1)
                    elif event.key == pygame.K_RIGHT and self.frame is not None:
                        self.history(1)
                elif event.type == pygame.MOUSEBUTTONDOWN and event.button == 1:
                    self.click(event.pos)
            if self.playing:
                self.elapsed += dt*self.speed
                while self.elapsed >= 1 and self.playing:
                    self.elapsed -= 1
                    self.tick()
            self.draw()
        pygame.quit()


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--seed', type=int, default=42)
    p.add_argument('--scenario', choices=['stable', 'scarcity'], default='stable')
    p.add_argument('--policy', default=str(DEFAULT_POLICY))
    p.add_argument('--load')
    args = p.parse_args()
    Sandbox(**vars(args)).run()


if __name__ == '__main__':
    main()
