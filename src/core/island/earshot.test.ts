// Covers ft_1_82.AC37 (who is heard from where).
import { describe, expect, it } from 'vitest';
import { EARSHOT_RULES, heardBest, heardFrom, heardHere } from './earshot';

const knoll = { id: 'knoll', x: -50, y: -2 }, plaza = { id: 'plaza', x: 12, y: -22.5 }, room = { x: -110, y: 46.8 };

describe('what is heard of a place from another (ft_1_82 rule 26)', () => {
  it('ft_1_82.AC37 the farther, the softer and the duller, and nothing out of earshot', () => {
    const [near, far] = [10, 100].map((x) => heardFrom({ x, y: 0 }, { id: 'docks', x: 0, y: 0 })!) as [NonNullable<ReturnType<typeof heardFrom>>, NonNullable<ReturnType<typeof heardFrom>>];
    expect(near.level).toBeLessThan(heardHere('docks').level);
    expect(far.level).toBeLessThan(near.level);
    expect(far.toneHz).toBeLessThan(near.toneHz);
    expect(heardFrom({ x: EARSHOT_RULES.far + 1, y: 0 }, { id: 'docks', x: 0, y: 0 })).toBeNull();
  });

  it('ft_1_82.AC37 through a window and from above it is softer than on the same spot out of doors', () => {
    const open = heardFrom(room, knoll)!;
    for (const through of ['window', 'air'] as const) expect(heardFrom({ ...room, through }, knoll)!.level).toBeLessThan(open.level);
    expect(heardFrom({ ...room, through: 'window' }, knoll)!.toneHz).toBeLessThanOrEqual(EARSHOT_RULES.window.toneHz);
  });

  it('ft_1_82.AC37 the knoll is heard in the warden\'s house and the plaza is not; of two places the nearer is', () => {
    const window = { ...room, through: 'window' } as const;
    expect(heardFrom(window, knoll)?.at).toBe('knoll');
    expect(heardFrom(window, plaza)).toBeNull();
    expect(heardBest({ x: -85, y: 38.5 }, [plaza, knoll])?.at).toBe('knoll');
    expect(heardBest(window, [])).toBeNull();
  });
});
