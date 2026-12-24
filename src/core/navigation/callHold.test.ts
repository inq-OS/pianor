import { describe, expect, it } from 'vitest';
import { CallHold } from './callHold';

const EZ = { low: 36, high: 96 };
const down = (midi: number, ms: number) => ({ down: true, midi, ms, event: `+${midi}` });
const up = (midi: number, ms: number) => ({ down: false, midi, ms, event: `-${midi}` });

describe('the calling keys on a screen that plays', () => {
  it('ft_1_90.AC10 the two together are held back until both are let go, and can then be dropped', () => {
    const hold = new CallHold<string>();
    expect(hold.key(down(36, 1000), EZ, false)).toEqual([]);
    expect(hold.dueMs).toBe(1250);
    expect(hold.key(down(38, 1100), EZ, false)).toEqual([]);
    expect(hold.dueMs).toBe(2500);
    expect(hold.key(up(36, 1400), EZ, false)).toEqual([]);
    expect(hold.drop()).toEqual(['+36', '+38', '-36']);
  });

  it('ft_1_90.AC10 a lone low key goes on when it is let go, or when its wait is over', () => {
    const hold = new CallHold<string>();
    hold.key(down(36, 1000), EZ, false);
    expect(hold.release(1200)).toEqual([]);
    expect(hold.release(1250)).toEqual(['+36']);
    expect(hold.key(up(36, 1400), EZ, false)).toEqual(['-36']);
    hold.key(down(36, 3000), EZ, false);
    expect(hold.key(up(36, 3080), EZ, false)).toEqual(['+36', '-36']);
  });

  it('ft_1_90.AC10 two low keys held on are music, a moment late', () => {
    const hold = new CallHold<string>();
    hold.key(down(36, 1000), EZ, false);
    hold.key(down(38, 1100), EZ, false);
    expect(hold.release(2499)).toEqual([]);
    expect(hold.release(2500)).toEqual(['+36', '+38']);
    expect(hold.key(up(36, 4000), EZ, false)).toEqual(['-36']);
  });

  it('ft_1_90.AC10 a third key makes the two music', () => {
    const hold = new CallHold<string>();
    hold.key(down(36, 1000), EZ, false);
    hold.key(down(38, 1020), EZ, false);
    expect(hold.key(down(40, 1040), EZ, false)).toEqual(['+36', '+38', '+40']);
    expect(hold.key(up(36, 1100), EZ, false)).toEqual(['-36']);
  });

  it('ft_1_90.AC10 nothing waits right after other keys, under a held key, or where the piece asks for a calling key', () => {
    const hold = new CallHold<string>();
    hold.key(down(60, 1000), EZ, false);
    expect(hold.key(down(36, 3000), EZ, false)).toEqual(['+36']);
    hold.key(up(36, 3100), EZ, false);
    hold.key(up(60, 3200), EZ, false);
    expect(hold.key(down(36, 3300), EZ, false)).toEqual(['+36']);
    hold.key(up(36, 3400), EZ, false);
    expect(hold.key(down(36, 9000), EZ, true)).toEqual(['+36']);
  });

  it('ft_1_90.AC10 a piano that tells every press and release twice still calls', () => {
    const hold = new CallHold<string>();
    for (const midi of [36, 36, 38, 38]) expect(hold.key(down(midi, 1000), EZ, false)).toEqual([]);
    expect(hold.dueMs).toBe(2500);
    expect(hold.key(up(38, 1100), EZ, false)).toEqual([]);
    expect(hold.key(up(38, 1100), EZ, false)).toEqual([]);
  });

  it('ft_1_90.AC10 a key let go where nobody could call, or never seen let go, does not stand in the way of a call', () => {
    const hold = new CallHold<string>();
    hold.key(down(60, 1000), EZ, false);
    expect(hold.through(up(60, 2000), EZ)).toEqual(['-60']);
    expect(hold.key(down(36, 3000), EZ, false)).toEqual([]);
    hold.drop();
    hold.key(up(36, 3100), EZ, false);
    hold.key(down(62, 4000), EZ, false);
    expect(hold.key(down(36, 14_000), EZ, false)).toEqual([]);
  });
});
