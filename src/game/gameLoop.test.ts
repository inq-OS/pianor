import { describe, expect, it } from 'vitest';
import { gameLoopConfig, keepStepping } from './gameLoop';

describe('the game loop', () => {
  it('gives every step its real time, so the game timers keep real time on a slow or unfocused machine', () => {
    expect(gameLoopConfig(false)).toEqual({ smoothStep: false });
  });

  it('steps on a timer with ?loop=timer, still with real time', () => {
    expect(gameLoopConfig(true)).toEqual({ smoothStep: false, forceSetTimeOut: true, target: 60 });
  });
});

describe('a step that fails never stops the game', () => {
  it('an error thrown in one step is reported and the next step still runs, so the screen is never left black and frozen', () => {
    const reported: unknown[] = [];
    let steps = 0;
    const game = {
      step(time: number, delta: number): void {
        steps++;
        if (time === 1) throw new Error('a picture already gone');
        expect(delta).toBe(16);
      },
    };
    keepStepping(game, (error) => reported.push(error));
    expect(() => game.step(1, 16)).not.toThrow();
    game.step(2, 16);
    expect(steps).toBe(2);
    expect(reported).toHaveLength(1);
    expect(String(reported[0])).toContain('a picture already gone');
  });

  it('a step that goes through reports nothing', () => {
    const reported: unknown[] = [];
    const game: { step(time: number, delta: number): void } = { step: () => undefined };
    keepStepping(game, (error) => reported.push(error));
    game.step(1, 16);
    expect(reported).toEqual([]);
  });
});
