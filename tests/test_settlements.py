import json
import tempfile
import unittest
from pathlib import Path
from alive.settlements import ACTIONS, World, rule_action
from alive.settlement_learning import LearnedPolicy, train


class SettlementTests(unittest.TestCase):
    def test_reproducibility_and_accounting(self):
        worlds = [World(7, horizon=64), World(7, horizon=64)]
        for w in worlds:
            while not w.done:
                before = [c.population for c in w.communities]
                w.step([rule_action(w, i) for i in range(3)])
                for i, c in enumerate(w.communities):
                    l = c.ledger
                    self.assertAlmostEqual(c.population, before[i]+l['births']-l['deaths'])
                    for r in ('food', 'wood', 'stone'):
                        expected = l['before'][r]+l['gathered'][r]-l['research'][r]-l['teaching'][r]-l['maintenance'][r]-l['decay'][r]
                        if r == 'food':
                            expected -= l['consumed']+l['birth_food']
                        self.assertAlmostEqual(c.stock[r], expected)
                        self.assertGreaterEqual(c.stock[r], 0)
                    self.assertLessEqual(sum(p['workers'] for p in l['work']), before[i]*.6+1e-8)
        self.assertEqual(worlds[0].history, worlds[1].history)

    def test_contested_deposit_split_and_no_overdraw(self):
        w = World()
        for c in w.communities:
            c.x, c.y = 8, 6
        w.deposits = [dict(resource='food', x=8, y=6, amount=1., capacity=5., regen=0.)]
        w.step([1, 1, 1])
        self.assertAlmostEqual(w.deposits[0]['amount'], 0.)
        for c in w.communities:
            self.assertAlmostEqual(c.ledger['gathered']['food'], 1/3)

    def test_exchange_consent_prerequisites_and_cost(self):
        w = World()
        w.communities[0].knowledge = ['fire', 'cooking']
        fire = ACTIONS.index('teach:1:fire')
        self.assertNotIn(ACTIONS.index('teach:1:cooking'), w.legal(0))
        w.consent(1, False)
        self.assertNotIn(fire, w.legal(0))
        w.consent(1, True)
        w.step([fire, 0, 0])
        self.assertIn('fire', w.communities[1].knowledge)
        self.assertEqual(w.communities[0].ledger['teaching']['wood'], 2)
        self.assertEqual(sum(e['kind']=='exchange' for e in w.events), 1)

    def test_restore_schedule_and_export(self):
        w = World()
        w.schedule_food(2, .2)
        w.step([0, 0, 0])
        restored = World.restore(w.snapshot())
        for _ in range(3):
            w.step([0, 0, 0])
            restored.step([0, 0, 0])
        self.assertEqual(w.snapshot(), restored.snapshot())
        self.assertEqual(w.food_factor, .2)
        with tempfile.TemporaryDirectory() as d:
            path = Path(d)/'run.json'
            w.export(path)
            saved = json.loads(path.read_text())
            self.assertEqual(saved['final'], w.snapshot())

    def test_illegal_action_is_atomic(self):
        w = World()
        before = w.snapshot()
        with self.assertRaises(ValueError):
            w.step([ACTIONS.index('research:cooking'), 0, 0])
        self.assertEqual(before, w.snapshot())

    def test_training_checkpoint_and_legal_policy(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d)/'policy.json'
            train(episodes=2, output=p, horizon=8)
            policy = LearnedPolicy(p)
            w = World(999)
            for i in range(3):
                self.assertIn(policy.act(w, i), w.legal(i))

    def test_technology_effects_and_headless_parity(self):
        base = World(42)
        fire, tools, storage = World(42), World(42), World(42)
        fire.communities[0].knowledge = ['fire']
        tools.communities[0].knowledge = ['basic_tools']
        storage.communities[0].knowledge = ['basic_tools', 'storage']
        for w in (base, fire, tools, storage):
            w.step([0, 0, 0])
        self.assertLess(fire.communities[0].ledger['consumed'], base.communities[0].ledger['consumed'])
        self.assertGreater(tools.communities[0].ledger['gathered']['food'], base.communities[0].ledger['gathered']['food'])
        self.assertLess(storage.communities[0].ledger['decay']['stone'], tools.communities[0].ledger['decay']['stone'])
        a, b = World(5), World(5)
        for _ in range(30):
            actions = [rule_action(a, i) for i in range(3)]
            a.step(actions)
            b.step(actions, record=False)
        self.assertEqual(a.snapshot(), b.snapshot())

    def test_birth_reserve_and_drought_recovery(self):
        w = World(42, horizon=128)
        w.schedule_food(20, 0.)
        w.schedule_food(60, 1.)
        while not w.done:
            w.step([rule_action(w, i) for i in range(3)])
            for c in w.communities:
                if c.ledger['births'] > 0:
                    self.assertEqual(c.ledger['shortage'], 0.)
                self.assertLessEqual(c.population, 90.)
        self.assertEqual(w.food_factor, 1.)
        self.assertTrue(all(c.population > 0 for c in w.communities))
