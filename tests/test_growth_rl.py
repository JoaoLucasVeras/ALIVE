"""Growth observation and checkpoint integration regressions."""
import importlib.util
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path

from alive.environment.episode import Episode
from alive.environment.resolver import ActionResolver, ResolverConfig


class GrowthObservationTests(unittest.TestCase):
    def test_growth_above_start_is_visible_and_bounded(self):
        episode = Episode(resolver=ActionResolver(ResolverConfig.with_population_dynamics()))
        initial = episode.reset(0)
        episode.state = replace(episode.state, community=replace(
            episode.state.community, population=80, available_labor=48))
        grown = episode.observe()
        self.assertGreater(grown.as_dict()['population_unclipped'], initial.as_dict()['population_unclipped'])
        self.assertGreater(grown.as_dict()['labor_unclipped'], initial.as_dict()['labor_unclipped'])
        self.assertTrue(all(0 <= v <= 1 for v in grown.values))
        self.assertNotIn('population_unclipped', Episode().reset(0).names)


@unittest.skipUnless(importlib.util.find_spec('torch'), 'optional PyTorch unavailable')
class GrowthCheckpointTests(unittest.TestCase):
    def test_train_load_act_and_reject_wrong_environment(self):
        from alive.train import train
        from alive.rl_policy import PolicyAgent
        with tempfile.TemporaryDirectory() as directory:
            train(updates=1, episodes_per_update=1, epochs=1,
                  hidden_size=8, population_dynamics=True, output=directory)
            checkpoint = Path(directory) / 'policy.pt'
            episode = Episode(resolver=ActionResolver(ResolverConfig.with_population_dynamics()))
            agent = PolicyAgent(checkpoint, episode)
            observation = episode.reset(10000)
            agent.reset(10000)
            self.assertTrue(observation.action_mask[agent.act(observation)])
            with self.assertRaisesRegex(ValueError, 'configuration differs'):
                PolicyAgent(checkpoint, Episode())
