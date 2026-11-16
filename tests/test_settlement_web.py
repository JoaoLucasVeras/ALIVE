import json
import os
import subprocess
import sys
import tempfile
import threading
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from alive.settlement_session import Session
from alive.settlement_web import serve
from alive.settlements import ACTIONS, World, rule_action


class SessionTests(unittest.TestCase):
    def test_session_matches_direct_engine_run_and_needs_no_pygame(self):
        session, world = Session(seed=7, policy=None), World(7)
        session.step(40)
        for _ in range(40):
            world.step([rule_action(world, i) for i in range(3)], ['rules']*3)
        self.assertEqual(session.world.snapshot(), world.snapshot())
        check = "import sys, alive.settlement_web; sys.exit('pygame' in sys.modules)"
        self.assertEqual(subprocess.run([sys.executable, '-c', check], env=dict(os.environ, PYTHONPATH=os.pathsep.join(sys.path))).returncode, 0)

    def test_control_assignment_and_illegal_requests(self):
        session = Session(policy=None)
        session.set_controller(1, 'manual')
        session.assign(1, 'wood')
        self.assertEqual([e['kind'] for e in session.world.events], ['controller', 'human_assignment'])
        session.step(2)
        self.assertEqual(session.world.history[-1]['controllers'], ['rules', 'manual', 'rules'])
        self.assertEqual(session.world.communities[1].last_action, 'wood')
        before = session.world.snapshot()
        for bad in (lambda: session.assign(0, 'teach:1:storage'), lambda: session.assign(0, 'fly'),
                    lambda: session.set_controller(0, 'learned'), lambda: session.set_controller(5, 'rules'),
                    lambda: session.restart(scenario='lava'), lambda: session.load_saved('../secret.json')):
            with self.assertRaises(ValueError):
                bad()
        self.assertEqual(session.world.snapshot(), before)

    def test_payload_is_incremental_and_consistent(self):
        session = Session(policy=None)
        session.step(10)
        full = session.payload()
        self.assertEqual(len(full['frames']), 11)
        self.assertEqual(full['live']['turn'], 10)
        for i, c in enumerate(session.world.communities):
            frame = full['frames'][-1]['c'][i]
            self.assertEqual(frame['p'], round(c.population, 1))
            self.assertAlmostEqual(sum(frame['sp']), 1.)
            self.assertEqual(full['live']['legal'][i], [ACTIONS[a] for a in session.world.legal(i)])
        session.step(3)
        delta = session.payload(11, full['run'])
        self.assertEqual((delta['from'], len(delta['frames'])), (11, 3))
        self.assertEqual(len(session.payload(11, full['run']+1)['frames']), 14)
        json.dumps(delta)
        session.restart(next_seed=True)
        self.assertEqual((session.world.seed, len(session.payload(11, full['run'])['frames'])), (43, 1))

    def test_save_and_load_round_trip(self):
        with tempfile.TemporaryDirectory() as folder:
            session = Session(policy=None, save_dir=folder)
            session.drought(scheduled=True)
            session.step(25)
            name, state = session.save(), session.world.snapshot()
            self.assertEqual(session.saves(), [name])
            session.restart()
            session.load_saved(name)
            self.assertEqual(session.world.snapshot(), state)
            self.assertEqual(len(session.payload()['frames']), 26)


class ServerTests(unittest.TestCase):
    def setUp(self):
        self.server = serve(Session(policy=None), 0)
        self.base = f'http://127.0.0.1:{self.server.server_address[1]}'
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()

    def call(self, path, body=None, headers=None):
        data = None if body is None else json.dumps(body).encode()
        with urlopen(Request(self.base+path, data, headers or {}), timeout=5) as response:
            raw = response.read()
            return raw if path == '/' else json.loads(raw)

    def test_page_state_actions_and_errors(self):
        self.assertIn(b'<title>ALIVE</title>', self.call('/'))
        state = self.call('/api/state')
        self.assertEqual((len(state['frames']), state['live']['turn']), (1, 0))
        stepped = self.call('/api/step', dict(n=5, since=1, run=state['run']))
        self.assertEqual((stepped['from'], len(stepped['frames']), stepped['live']['turn']), (1, 5, 5))
        taken = self.call('/api/assign', dict(community=2, action='food', since=6, run=state['run']))
        self.assertEqual(taken['live']['controllers'][2], 'manual')
        self.assertEqual(taken['events'][-1]['text'], 'You assigned Cedar: Food focus')
        with self.assertRaises(HTTPError) as refused:
            self.call('/api/assign', dict(community=0, action='teach:1:storage'))
        self.assertEqual(refused.exception.code, 400)
        for headers in (dict(Host='evil.example'), dict(Origin='http://evil.example')):
            with self.assertRaises(HTTPError) as blocked:
                self.call('/api/step', dict(n=1), headers)
            self.assertEqual(blocked.exception.code, 403)
        self.assertEqual(self.call('/api/state')['live']['turn'], 5)
