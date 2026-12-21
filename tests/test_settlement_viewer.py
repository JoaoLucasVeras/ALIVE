import os
os.environ.setdefault('SDL_VIDEODRIVER', 'dummy')
os.environ.setdefault('SDL_AUDIODRIVER', 'dummy')
import importlib.util
import tempfile
import unittest
from pathlib import Path


@unittest.skipUnless(importlib.util.find_spec('pygame'), 'optional pygame unavailable')
class SandboxViewerTests(unittest.TestCase):
    def test_takeover_history_environment_and_load(self):
        import pygame
        from alive.settlement_viewer import Sandbox
        from alive.settlements import World
        app = Sandbox()
        try:
            before = app.world.snapshot()
            app.assign(1)
            self.assertEqual(app.controllers[0], 'manual')
            self.assertEqual(before['communities'], app.world.snapshot()['communities'])
            app.tick()
            self.assertEqual(app.world.history[-1]['controllers'][0], 'manual')
            self.assertEqual(app.world.communities[0].last_action, 'food')
            current = app.world.snapshot()
            app.history(-1)
            app.tick()
            self.assertEqual(app.world.snapshot(), current)
            for tab in ('World', 'Results', 'Compare', 'Guide'):
                app.tab = tab
                app.draw()
            app.frame = None
            app.intervention(True)
            self.assertEqual(len(app.world.schedule), 2)
            app.intervention()
            self.assertEqual(app.world.food_factor, .35)
            with tempfile.TemporaryDirectory() as d:
                p = Path(d)/'run.json'
                app.world.export(p)
                state = app.world.snapshot()
                app.load(p)
                self.assertEqual(app.world.snapshot(), state)
                restored = World.restore(state)
                self.assertEqual(restored.snapshot(), state)
        finally:
            pygame.quit()

    def test_explanations_agree_with_engine_legality(self):
        from alive.settlement_viewer import describe_event, research_block, teach_block, work_split
        from alive.settlements import ACTIONS, PROFILES, TECHS, World, rule_action
        world = World()
        for _ in range(60):
            for i in range(3):
                legal = world.legal(i)
                for tech in TECHS:
                    self.assertEqual(research_block(world, i, tech) is None,
                                     ACTIONS.index('research:'+tech) in legal)
                    for j in range(3):
                        if j != i:
                            self.assertEqual(teach_block(world, i, j, tech) is None,
                                             ACTIONS.index(f'teach:{j}:{tech}') in legal)
            world.step([rule_action(world, i) for i in range(3)])
        world.set_food_factor(.35)
        world.schedule_food(world.turn+5, 1.)
        world.consent(0, False)
        world.event('human_assignment', community=1, action='teach:2:fire')
        world.event('controller', community=1, controller='manual')
        for e in world.events:
            line = describe_event(world, e)
            self.assertTrue(line.startswith(f"Turn {e['turn']}: "))
            self.assertNotIn('{', line)
        for action in ACTIONS:
            self.assertAlmostEqual(sum(work_split(action)), 1.)
        self.assertEqual(work_split('food')[:3], PROFILES['food'])

    def test_map_presentation_reflects_engine_state(self):
        import math
        import pygame
        from alive.settlement_viewer import Sandbox, deposit_spots, hut_count
        self.assertEqual([hut_count(v) for v in (0, .2, 14, 30, 56.3, 90)], [0, 1, 1, 3, 6, 9])
        app = Sandbox()
        try:
            centers = [app.map_point(c.x, c.y) for c in app.world.communities]
            for seed in range(40, 60):
                app.restart(True)
                spots = deposit_spots(app.world.deposits, centers, app.map_point)
                self.assertEqual(len(spots), 12)
                for a in range(12):
                    for b in range(a):
                        self.assertGreaterEqual(math.hypot(spots[a][0]-spots[b][0], spots[a][1]-spots[b][1]), 40)
                    cx, cy = min(centers, key=lambda c: math.hypot(spots[a][0]-c[0], spots[a][1]-c[1]))
                    self.assertGreaterEqual(((spots[a][0]-cx)/88)**2+((spots[a][1]-cy)/64)**2, .999)
            before = app.world.snapshot()
            app.draw()
            self.assertEqual(app.world.snapshot(), before)
            app.intervention()
            while not app.world.done:
                app.tick()
                if app.world.turn % 16 == 0:
                    app.draw()
            app.world.communities[0].population = 0.
            app.draw()
            self.assertEqual(app._map_bg[0], 'dry')
        finally:
            pygame.quit()

    def test_control_switch_menu_confirmation_and_scaling(self):
        import pygame
        from alive.settlement_viewer import Sandbox
        app = Sandbox()
        try:
            state = app.world.snapshot()
            app.set_controller('manual')
            self.assertEqual(app.controllers[0], 'manual')
            self.assertEqual(app.world.events[-1], dict(turn=0, kind='controller', community=0, controller='manual'))
            app.set_controller('rules')
            self.assertEqual(app.controllers, ['rules']*3)
            self.assertEqual(app.world.snapshot()['communities'], state['communities'])
            app.tick()
            app.tick()
            app.menu_action('restart', app.restart, True)
            self.assertEqual(app.world.turn, 2)
            self.assertEqual(app.confirm, 'restart')
            app.menu_action('restart', app.restart, True)
            self.assertEqual(app.world.turn, 0)
            app.tick()
            app.tick()
            app.scrub(.5)
            self.assertEqual(app.frame, 1)
            self.assertEqual(app.displayed().turn, 1)
            app.scrub(1.)
            self.assertIsNone(app.frame)
            app.menu = True
            for size in ((1280, 850), (1920, 1080), (900, 700)):
                app.window = app.canvas = pygame.display.set_mode(size)
                for tab in ('World', 'Results', 'Compare', 'Guide'):
                    app.tab = tab
                    app.draw()
                for rect, _, _ in app.buttons:
                    self.assertTrue(app.window.get_rect().contains(rect), (size, rect))
            app.tab = 'World'
            app.draw()
            select_brook = next(rect for rect, _, tip in app.buttons if tip and tip.startswith('Brook'))
            app.click(select_brook.center)
            self.assertEqual(app.selected, 1)
        finally:
            pygame.quit()
