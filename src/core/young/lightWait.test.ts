import { describe, expect, it } from 'vitest';
import { LIGHT_WAIT_RULE, lampRow, lightWaitOf, lightWaitSeconds, recordWaitNote, runLightSummary, youngWaitNote, type LightWait } from './lightWait';

const fresh = (startS = 5): LightWait => lightWaitOf(undefined, { lightAfterS: startS });

/** `beat` notes played before the light (1 s), then `slow` played after it (20 s), one by one. */
function play(wait: LightWait, beat: number, slow: number): { wait: LightWait; changes: ({ from: number | null; to: number | null })[] } {
  const changes: ({ from: number | null; to: number | null })[] = [];
  let w = wait;
  for (const ms of [...Array<number>(beat).fill(1000), ...Array<number>(slow).fill(20_000)]) {
    const r = recordWaitNote(w, ms);
    w = r.wait;
    if (r.change) changes.push(r.change);
  }
  return { wait: w, changes };
}

describe('the key light waits longer as the student beats it (ft_1_61.AC4)', () => {
  it('ft_1_61.AC4 starts at the teacher\'s wait, and starts again when she changes it', () => {
    expect(fresh(5)).toEqual({ startS: 5, waitS: 5, recent: '' });
    const grown: LightWait = { startS: 5, waitS: 7, recent: '1' };
    expect(lightWaitOf(grown, { lightAfterS: 5 })).toBe(grown);
    expect(lightWaitOf(grown, { lightAfterS: 8 })).toEqual({ startS: 8, waitS: 8, recent: '' });
  });

  it('ft_1_61.AC4 grows by a second once 32 of the last 40 notes beat the light, and counts afresh after', () => {
    const { wait, changes } = play(fresh(5), LIGHT_WAIT_RULE.growAt, LIGHT_WAIT_RULE.window - LIGHT_WAIT_RULE.growAt);
    expect(changes).toEqual([{ from: 5, to: 6 }]);
    expect(wait).toEqual({ startS: 5, waitS: 6, recent: '' });
  });

  it('ft_1_61.AC4 does not grow below 32 of 40, nor before 40 notes', () => {
    expect(play(fresh(5), 31, 9).changes).toEqual([]);
    expect(play(fresh(5), 39, 0).changes).toEqual([]);
  });

  it('ft_1_61.AC4 a note with a wrong key first, or one played after the light, does not beat it', () => {
    expect(recordWaitNote(fresh(5), null).wait.recent).toBe('0');
    expect(recordWaitNote(fresh(5), 5000).wait.recent).toBe('0');
    expect(recordWaitNote(fresh(5), 4999).wait.recent).toBe('1');
    expect(recordWaitNote(fresh(5), 4999).beat).toBe(true);
  });

  it('ft_1_61.AC4 comes back a second below 24 of 40, never below the teacher\'s wait', () => {
    expect(play({ startS: 5, waitS: 7, recent: '' }, 23, 17).changes).toEqual([{ from: 7, to: 6 }]);
    expect(play(fresh(5), 0, 40).changes).toEqual([]);
  });

  it('ft_1_61.AC4 past 10 s the light goes off, and a slow spell brings it back at 10 s', () => {
    const off = play({ startS: 5, waitS: 10, recent: '' }, 40, 0);
    expect(off.changes).toEqual([{ from: 10, to: null }]);
    expect(lightWaitSeconds(off.wait)).toBe(Number.POSITIVE_INFINITY);
    // with the light off, a note beats it when it is right at once within 10 s
    expect(play(off.wait, 40, 0).changes).toEqual([]);
    expect(play(off.wait, 0, 40).changes).toEqual([{ from: null, to: 10 }]);
  });

  it('ft_1_61.AC4 a teacher\'s wait above 10 s goes off at the first growth and comes back to her wait', () => {
    const off = play(fresh(15), 40, 0);
    expect(off.changes).toEqual([{ from: 15, to: null }]);
    expect(play(off.wait, 0, 40).changes).toEqual([{ from: null, to: 15 }]);
  });
});

describe('a run\'s numbers for the young player (ft_1_61.AC5)', () => {
  it('ft_1_61.AC5 the middle time of the notes played right at once, and how many needed the light', () => {
    const notes = [1000, 3000, 2000, null, 9000].map((reachMs) => ({ reachMs, beat: reachMs !== null && reachMs < 5000 }));
    expect(runLightSummary(notes)).toEqual({ medianMs: 2500, needed: 2, notes: 5 });
    expect(runLightSummary([{ reachMs: null, beat: false }])).toEqual({ medianMs: null, needed: 1, notes: 1 });
    expect(runLightSummary([])).toEqual({ medianMs: null, needed: 0, notes: 0 });
  });
});

describe('the lamps from the teacher\'s start to the light gone off (ft_1_61.AC6)', () => {
  it('ft_1_61.AC6 one lamp a second from the start to the top, then off; lit up to the wait now', () => {
    expect(lampRow(5, 6)).toEqual([
      { seconds: 5, lit: true }, { seconds: 6, lit: true }, { seconds: 7, lit: false }, { seconds: 8, lit: false },
      { seconds: 9, lit: false }, { seconds: 10, lit: false }, { seconds: null, lit: false },
    ]);
    expect(lampRow(8, null).every((l) => l.lit)).toBe(true);
    expect(lampRow(15, 15)).toEqual([{ seconds: 15, lit: true }, { seconds: null, lit: false }]);
  });
});

describe('the teacher\'s switches decide what a counted note does (ft_1_61.AC6)', () => {
  /** A wait one beaten note short of going off: 10 s, 39 beaten notes counted. */
  const nearOff = (): LightWait => ({ startS: 5, waitS: LIGHT_WAIT_RULE.topS, recent: '1'.repeat(LIGHT_WAIT_RULE.window - 1) });

  it('ft_1_61.AC6 with every help on, the wait goes off and the keepsake is due once', () => {
    const step = youngWaitNote({ lightAfterS: 5 }, nearOff(), 500);
    expect(step).toMatchObject({ beat: true, lamps: true, keepsake: true });
    expect(step.wait.waitS).toBeNull();
    expect(youngWaitNote({ lightAfterS: 5 }, step.wait, 500).keepsake).toBe(false);
  });

  it('ft_1_61.AC6 with the growing off the wait stays where the teacher set it, the note still counts as beaten, and no lamps or keepsake', () => {
    const wait = nearOff();
    const step = youngWaitNote({ lightAfterS: 5, grows: false }, wait, 500);
    expect(step).toEqual({ wait, beat: true, lamps: false, keepsake: false });
  });

  it('ft_1_61.AC6 with the prizes off the wait still grows, but no lamps and no keepsake', () => {
    const step = youngWaitNote({ lightAfterS: 5, prizes: false }, nearOff(), 500);
    expect(step.wait.waitS).toBeNull();
    expect(step).toMatchObject({ lamps: false, keepsake: false });
  });

  it('ft_1_61.AC6 a wrong key first does not beat the light', () => {
    expect(youngWaitNote({ lightAfterS: 5 }, fresh(), null).beat).toBe(false);
  });

  it('ft_1_61.AC31 a note after a long one beats the light by the time past the long one, not from its key', () => {
    expect(youngWaitNote({ lightAfterS: 5 }, fresh(), 8000).beat).toBe(false);
    expect(youngWaitNote({ lightAfterS: 5 }, fresh(), 8000, 4000).beat).toBe(true);
    expect(youngWaitNote({ lightAfterS: 5 }, fresh(), 9000, 4000).beat).toBe(false);
  });
});
