import type { Speed } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { MOST_BEHIND_MS, Pace, TICK_MS } from './pace.ts';
import { TestClock } from './test-thread.ts';

function running(speed: Speed) {
  const clock = new TestClock();
  const ticks: number[] = [];
  const pace = new Pace(clock, () => ticks.push(clock.now()));
  pace.speed = speed;
  return { clock, pace, ticks };
}

describe('the pace of the game', () => {
  it('makes 10 ticks a second at normal speed and 20 at fast speed', () => {
    const { clock, pace, ticks } = running(1);
    clock.pass(1000);
    expect(ticks).toHaveLength(10);
    pace.speed = 2;
    clock.pass(1000);
    expect(ticks).toHaveLength(30);
  });

  it('stands still when paused, and goes on without making up for the pause', () => {
    const { clock, pace, ticks } = running(1);
    clock.pass(300);
    pace.speed = 0;
    clock.pass(60_000);
    expect(ticks).toHaveLength(3);
    pace.speed = 1;
    clock.pass(200);
    expect(ticks).toHaveLength(5);
  });

  it('makes up for ticks that come a little late, one call at a time', () => {
    const { clock, ticks } = running(1);
    clock.lose(TICK_MS + 200);
    clock.pass(0);
    expect(ticks).toHaveLength(3);
    clock.pass(700);
    expect(ticks).toHaveLength(10);
  });

  it('does not make up for a long sleep', () => {
    const { clock, ticks } = running(1);
    clock.lose(3_600_000);
    clock.pass(0);
    expect(ticks).toHaveLength(1);
    clock.pass(1000);
    expect(ticks).toHaveLength(11);
    expect(MOST_BEHIND_MS).toBeLessThan(1000);
  });

  it('can be paused by the tick itself', () => {
    const clock = new TestClock();
    let ticks = 0;
    const pace = new Pace(clock, () => {
      ticks += 1;
      pace.speed = 0;
    });
    pace.speed = 2;
    clock.pass(5000);
    expect(ticks).toBe(1);
  });

  it('keeps its rhythm when the same speed is set again and again', () => {
    const { clock, pace, ticks } = running(1);
    for (let i = 0; i < 100; i++) {
      clock.pass(10);
      pace.speed = 1;
    }
    expect(ticks).toHaveLength(10);
  });

  it('gets slower, and does not pile up work, when every tick takes too long', () => {
    const clock = new TestClock();
    let ticks = 0;
    const pace = new Pace(clock, () => {
      ticks += 1;
      clock.lose(80);
    });
    pace.speed = 2;
    clock.pass(8000);
    expect(ticks).toBeGreaterThan(95);
    expect(ticks).toBeLessThan(102);
    pace.speed = 1;
    const before = ticks;
    clock.pass(1000);
    expect(ticks - before).toBeLessThan(12);
  });
});
