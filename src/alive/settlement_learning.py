"""CPU-only tabular Q-learning and held-out evaluation for settlements."""
import argparse
import json
from pathlib import Path
import random
from statistics import mean
from .settlements import ACTIONS, CONTRACT, World, rule_action

DEFAULT_POLICY = Path(__file__).with_name('data') / 'settlement_policy.json'


class LearnedPolicy:
    def __init__(self, path=DEFAULT_POLICY):
        payload = json.loads(Path(path).read_text(encoding='utf-8'))
        if payload['contract'] != CONTRACT or payload['actions'] != list(ACTIONS):
            raise ValueError('incompatible learned settlement policy')
        self.q, self.metadata = payload['q'], payload['training']

    def act(self, world, index):
        values = self.q.get(world.state_key(index), [0.]*len(ACTIONS))
        return max(world.legal(index), key=lambda a: (values[a], -a))


def train(episodes=300, seed=0, output=DEFAULT_POLICY, horizon=256):
    if episodes < 1:
        raise ValueError('episodes must be positive')
    rng, q = random.Random(seed), {}
    curve = []
    for episode in range(episodes):
        world = World(seed*100000+episode, 'scarcity' if episode % 2 else 'stable', horizon)
        total = 0.
        epsilon = max(.05, .8*(1-episode/episodes))
        while not world.done:
            keys = [world.state_key(i) for i in range(3)]
            actions = []
            for i, key in enumerate(keys):
                values = q.setdefault(key, [0.]*len(ACTIONS))
                legal = world.legal(i)
                actions.append(rng.choice(legal) if rng.random() < epsilon else
                               max(legal, key=lambda a: (values[a], -a)))
            rewards = world.step(actions, ['training']*3, record=False)
            for i, (key, a) in enumerate(zip(keys, actions)):
                next_values = q.setdefault(world.state_key(i), [0.]*len(ACTIONS))
                target = rewards[i] + (0 if world.done else .97*max(next_values[b] for b in world.legal(i)))
                q[key][a] += .12*(target-q[key][a])
            total += sum(rewards)
            # Training needs current state, not retained render frames.
            world.history.clear()
        curve.append(dict(episode=episode, reward=total,
                          population=sum(c.population for c in world.communities)))
    payload = dict(contract=CONTRACT, actions=list(ACTIONS), q=q,
        training=dict(algorithm='tabular Q-learning; shared weights, simultaneous communities',
                      episodes=episodes, seed=seed, horizon=horizon,
                      world_seed_start=seed*100000, world_seed_end=seed*100000+episodes-1,
                      scenarios=['stable', 'scarcity'], alpha=.12, gamma=.97,
                      early_mean_reward=mean(r['reward'] for r in curve[:min(30, episodes)]),
                      late_mean_reward=mean(r['reward'] for r in curve[-30:])))
    path = Path(output)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload), encoding='utf-8')
    path.with_suffix('.training.json').write_text(json.dumps(curve), encoding='utf-8')
    return payload['training']


def evaluate(policy_path=DEFAULT_POLICY, episodes=20, seed_start=900000, horizon=256):
    policy = LearnedPolicy(policy_path)
    if episodes < 1 or max(seed_start, policy.metadata['world_seed_start']) <= min(
            seed_start+episodes-1, policy.metadata['world_seed_end']):
        raise ValueError('invalid count or evaluation seeds overlap training')
    rows = []
    for scenario in ('stable', 'scarcity'):
        for controller in ('rules', 'random', 'learned'):
            for seed in range(seed_start, seed_start+episodes):
                world, rng = World(seed, scenario, horizon), random.Random(seed)
                shortage = 0.
                while not world.done:
                    actions = [rule_action(world, i) if controller == 'rules' else
                               rng.choice(world.legal(i)) if controller == 'random' else
                               policy.act(world, i) for i in range(3)]
                    world.step(actions, [controller]*3, record=False)
                    shortage += sum(c.ledger.get('shortage', 0) for c in world.communities)
                    world.history.clear()
                rows.append(dict(scenario=scenario, controller=controller, seed=seed,
                    population=sum(c.population for c in world.communities),
                    collapsed=sum(c.population == 0 for c in world.communities), shortage=shortage,
                    knowledge=sum(len(c.knowledge) for c in world.communities),
                    exchanges=sum(e['kind']=='exchange' for e in world.events)))
    summary = []
    for scenario in ('stable', 'scarcity'):
        for controller in ('rules', 'random', 'learned'):
            group = [r for r in rows if r['scenario']==scenario and r['controller']==controller]
            summary.append(dict(scenario=scenario, controller=controller,
                **{k:mean(r[k] for r in group) for k in ('population', 'collapsed', 'shortage', 'knowledge', 'exchanges')}))
    return dict(contract=CONTRACT, training=policy.metadata, horizon=horizon, rows=rows, summary=summary)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('mode', choices=['train', 'evaluate'])
    p.add_argument('--policy', default=str(DEFAULT_POLICY))
    p.add_argument('--episodes', type=int, default=300)
    p.add_argument('--seed', type=int, default=0)
    p.add_argument('--seed-start', type=int, default=900000)
    p.add_argument('--output', default='results/settlements/evaluation.json')
    args = p.parse_args()
    if args.mode == 'train':
        print(json.dumps(train(args.episodes, args.seed, args.policy), indent=2))
    else:
        result = evaluate(args.policy, args.episodes, args.seed_start)
        path = Path(args.output)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(result, indent=2), encoding='utf-8')
        print(json.dumps(result['summary'], indent=2))


if __name__ == '__main__':
    main()
