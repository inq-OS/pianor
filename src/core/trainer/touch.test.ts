// Covers ft_1_60.AC1, ft_1_60.AC2.
import { describe, expect, it } from 'vitest';
import { TOUCH_RULES, beatMs, lineTouches, touchCount, touchOf, touchVerdict, type TouchNote } from './touch.ts';

/** A line of quarters, one every `slotMs`, each held `share` of it. */
function line(shares: readonly number[], slotMs = 600): TouchNote[] {
  return shares.map((share, i) => ({ midi: 60 + i, pressMs: 1000 + i * slotMs, releaseMs: 1000 + i * slotMs + share * slotMs, beats: 1 }));
}

describe('touchOf (ft_1_60.AC1)', () => {
  it('reads each touch from the held share, shortest to longest', () => {
    expect(touchOf(0.15, 510)).toBe('staccatissimo');
    expect(touchOf(0.4, 360)).toBe('staccato');
    expect(touchOf(0.72, 168)).toBe('portato');
    expect(touchOf(0.92, 48)).toBe('tenuto');
    expect(touchOf(1.0, 0)).toBe('legato');
    expect(touchOf(1.3, -180)).toBe('legato');
  });

  it('a portato share with a gap too short to hear apart is a tenuto, and no gap at all is a legato', () => {
    // a fast line: 0.8 of 250 ms leaves 50 ms
    expect(touchOf(0.8, 50)).toBe('tenuto');
    expect(touchOf(0.8, TOUCH_RULES.portatoGapMs)).toBe('portato');
    expect(touchOf(0.9, 15)).toBe('legato');
  });

  it('a short tap is a staccato at a slow pace too, where it is a small share of the beat', () => {
    const tapped = (asked: 'staccato' | 'staccatissimo', heldMs: number, slot: number) => lineTouches(line([heldMs / slot, 1], slot), asked, true)[0];
    for (const slot of [400, 1000, 2000]) expect(tapped('staccato', 120, slot), `${slot}`).toMatchObject({ touch: 'staccato', verdict: 'right' });
    expect(tapped('staccato', 40, 1000)).toMatchObject({ verdict: 'short' });
    // where a wedge asks for less than a staccato the same tap is right too
    expect(tapped('staccatissimo', 120, 1000)).toMatchObject({ verdict: 'right' });
  });

  it('a touch against the one asked is right, short or long', () => {
    expect(touchVerdict('portato', 'portato')).toBe('right');
    expect(touchVerdict('portato', 'staccato')).toBe('short');
    expect(touchVerdict('portato', 'legato')).toBe('long');
    expect(touchVerdict('legato', 'tenuto')).toBe('short');
  });
});

describe('lineTouches (ft_1_60.AC2)', () => {
  it('judges each note against the time to the next press, at any pace', () => {
    for (const slot of [400, 600, 1000]) {
      const touches = lineTouches(line([0.7, 0.7, 0.4, 1.0], slot), 'portato', true);
      expect(touches.map((t) => (t?.kind === 'judged' ? t.touch : t?.kind))).toEqual(['portato', 'portato', 'staccato', 'legato']);
    }
  });

  it('a key still down when the next goes down is an overlap: legato', () => {
    const notes = line([0.7, 0.7]);
    notes[0]!.releaseMs = null;
    expect(lineTouches(notes, 'portato', false)[0]).toMatchObject({ kind: 'judged', touch: 'legato', verdict: 'long' });
  });

  it('the last note waits for the line to end and its key to come up, then is judged by the line\'s time per beat', () => {
    const notes = line([0.7, 0.7, 0.7]);
    expect(lineTouches(notes, 'portato', false)[2]).toBeNull();
    notes[2]!.beats = 2;
    notes[2]!.releaseMs = notes[2]!.pressMs + 0.7 * 1200;
    expect(lineTouches(notes, 'portato', true)[2]).toMatchObject({ kind: 'judged', touch: 'portato' });
    notes[2]!.releaseMs = null;
    expect(lineTouches(notes, 'portato', true)[2]).toBeNull();
  });

  it('ft_1_60.AC15 a note held right for the key taken for the next one stays right when that key was wrong', () => {
    // C let go after 420 ms, a wrong key at 600, the right D found at 1300 or, after a long search, at 4000
    for (const found of [1300, 4000]) {
      const notes: TouchNote[] = [
        { midi: 60, pressMs: 0, releaseMs: 420, beats: 1, wrongMs: 600 },
        { midi: 62, pressMs: found, releaseMs: found + 420, beats: 1 },
        { midi: 64, pressMs: found + 600, releaseMs: found + 1020, beats: 1 },
        { midi: 65, pressMs: found + 1200, releaseMs: found + 1620, beats: 1 },
      ];
      expect(lineTouches(notes, 'portato', false)[0]).toMatchObject({ kind: 'judged', share: 0.7, touch: 'portato', verdict: 'right' });
      // held too short for that key as well: judged in its own slot, as without the wrong key
      notes[0]!.releaseMs = 100;
      const marked = lineTouches(notes, 'portato', false)[0];
      delete notes[0]!.wrongMs;
      expect(marked).toEqual(lineTouches(notes, 'portato', false)[0]);
    }
  });

  it('ft_1_60.AC15 a wrong key never takes a right hold away', () => {
    for (let share = 0.05; share <= 1.2; share += 0.05) for (let wrong = 160; wrong < 600; wrong += 40) for (const asked of ['staccato', 'portato', 'legato'] as const) {
      const notes = line([share, 0.7, 0.7]);
      const before = lineTouches(notes, asked, false)[0];
      notes[0]!.wrongMs = notes[0]!.pressMs + wrong;
      const after = lineTouches(notes, asked, false)[0];
      if (before?.kind === 'judged' && before.verdict === 'right') expect(after).toEqual(before);
      else if (after?.kind === 'judged' && after.verdict !== 'right') expect(after).toEqual(before);
    }
  });

  it('a line with every key a slip after the one before is over all the same, its last note not judged', () => {
    const notes = line([0.7, 0.7, 0.7], TOUCH_RULES.slipMs - 10);
    expect(lineTouches(notes, 'portato', true)).toEqual([{ kind: 'paused' }, { kind: 'paused' }, { kind: 'paused' }]);
    notes[2]!.releaseMs = null;
    expect(lineTouches(notes, 'portato', true)[2]).toBeNull();
  });

  it('a pause to read before the next note, or a slip, is not judged', () => {
    const notes = line([0.7, 0.7, 0.7, 0.7, 0.7]);
    // the student stops for three seconds before the fourth note: the third key, let go early, is no staccato
    for (const n of notes.slice(3)) {
      n.pressMs += 3000;
      n.releaseMs! += 3000;
    }
    const touches = lineTouches(notes, 'portato', false);
    expect(touches[2]).toEqual({ kind: 'paused' });
    expect(touches[1]).toMatchObject({ touch: 'portato' });
    expect(beatMs(notes)).toBe(600);
    const slip = line([0.5, 0.5], 100);
    expect(lineTouches(slip, 'portato', false)[0]).toEqual({ kind: 'paused' });
  });

  it('takes one asked touch per note as well as one for the line', () => {
    const touches = lineTouches(line([0.7, 0.4, 1.0]), ['portato', 'staccato', 'portato'], false);
    expect(touches.map((t) => (t?.kind === 'judged' ? t.verdict : null))).toEqual(['right', 'right', null]);
  });

  it('counts the notes judged and the ones played with the asked touch', () => {
    expect(touchCount(lineTouches(line([0.7, 0.4, 0.7, 1.0, 0.7]), 'portato', false))).toEqual({ right: 2, judged: 4 });
  });
});
