// Covers ft_1_60.AC8, ft_1_60.AC12.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import type { JudgeEvent, NoteEvent } from '../judge/types.ts';
import { WaitMode } from '../judge/wait.ts';
import type { Chart } from '../chart/schema.ts';
import { TouchWatch, pieceTouches } from './touchWatch.ts';

const on = (midi: number, timeMs: number): NoteEvent => ({ kind: 'on', midi, velocity: 64, timeMs, source: 'test' });
const off = (midi: number, timeMs: number): NoteEvent => ({ kind: 'off', midi, velocity: 0, timeMs, source: 'test' });

/** Play `keys` through Wait mode with a watch beside it, as the practice screen does: the watch hears each key, then the judge's events. */
function play(chart: Chart, keys: readonly NoteEvent[]): TouchWatch {
  const watch = new TouchWatch(chart);
  const wait = new WaitMode(chart);
  for (const k of [...keys].sort((a, b) => a.timeMs - b.timeMs)) {
    watch.key(k);
    watch.judged(wait.handle(k) as JudgeEvent[]);
  }
  return watch;
}

const kind = (t: ReturnType<TouchWatch['touches']>[number] | undefined) => (t?.kind === 'judged' ? t.touch : t?.kind ?? null);

describe('touch over a piece (ft_1_60.AC8)', () => {
  // the right hand C D E F in quarters, the left hand C3 as a half note under the first two
  const chart = chartWith([
    { tick: 0, dur: 480, midi: 72 }, { tick: 480, dur: 480, midi: 74 }, { tick: 960, dur: 480, midi: 76 }, { tick: 1440, dur: 480, midi: 77 },
    { tick: 0, dur: 960, midi: 48, track: 'lh' },
  ]);

  it('each note against its own length: a half note under quarters is judged to the step where it ends', () => {
    const keys = [
      on(72, 0), on(48, 10), off(72, 420), on(74, 600), off(74, 1020), off(48, 840),
      on(76, 1200), off(76, 1620), on(77, 1800), off(77, 2220),
    ];
    const t = play(chart, keys).touches('portato');
    // C5 held 420 of 600, the half note 840 of 1200 from its step's first press: both portato
    expect(t.map(kind)).toEqual(['portato', 'portato', 'portato', 'portato', 'portato']);
  });

  it('the last note waits for the end of the pass, then is judged on the usual time per beat', () => {
    const keys = [on(72, 0), on(48, 0), off(72, 420), on(74, 600), off(74, 1020), off(48, 1190), on(76, 1200), off(76, 1620), on(77, 1800)];
    const watch = play(chart, keys);
    expect(watch.touches('portato')[3]).toBeNull();
    // the half note was let go 10 ms before the next step: no gap to hear, a legato
    expect(kind(watch.touches('portato')[4])).toBe('legato');
    watch.key(off(77, 2220));
    watch.judged([]);
    expect(watch.done).toBe(true);
    expect(kind(watch.touches('portato')[3])).toBe('portato');
  });

  it('a chord\'s keys are judged each on its own release', () => {
    const chord = chartWith([{ tick: 0, dur: 480, midi: 60 }, { tick: 0, dur: 480, midi: 64 }, { tick: 480, dur: 480, midi: 62 }]);
    const watch = play(chord, [on(60, 0), on(64, 15), off(60, 200), off(64, 450), on(62, 600), off(62, 1000)]);
    expect(watch.touches('portato').slice(0, 2).map(kind)).toEqual(['staccato', 'portato']);
  });

  it('a tied note is judged once over its chain', () => {
    const tied = chartWith([{ tick: 0, dur: 480, midi: 60, tieNext: true }, { tick: 480, dur: 480, midi: 60 }, { tick: 960, dur: 480, midi: 62 }]);
    const watch = play(tied, [on(60, 0), off(60, 840), on(62, 1200), off(62, 1600)]);
    const t = watch.touches('portato');
    expect(kind(t[0])).toBe('portato');
    expect(t[1]).toBeNull();
  });

  it('a lost note-off: the key pressed again closes the note it was down for', () => {
    const rep = chartWith([{ tick: 0, dur: 480, midi: 60 }, { tick: 480, dur: 480, midi: 60 }, { tick: 960, dur: 480, midi: 62 }]);
    const watch = play(rep, [on(60, 0), on(60, 600), off(60, 1000), on(62, 1200), off(62, 1600)]);
    expect(kind(watch.touches('portato')[0])).toBe('legato');
    expect(kind(watch.touches('portato')[1])).toBe('portato');
  });

  it('takes one asked touch per note', () => {
    const played = [{ pressMs: 0, releaseMs: 300 }, { pressMs: 600, releaseMs: 1020 }, null, null, { pressMs: 0, releaseMs: 1150 }];
    const t = pieceTouches(chart, played, ['staccato', 'portato', 'portato', 'portato', 'legato'], false);
    expect(t[0]).toMatchObject({ touch: 'staccato', verdict: 'right' });
    expect(t[4]).toBeNull();
  });

  it('ft_1_60.AC12 a note asked no touch is not judged', () => {
    const played = [{ pressMs: 0, releaseMs: 300 }, { pressMs: 600, releaseMs: 1020 }, null, null, null];
    const t = pieceTouches(chart, played, ['portato', null, null, null, null], false);
    expect(t[0]).toMatchObject({ kind: 'judged' });
    expect(t[1]).toBeNull();
  });
});
