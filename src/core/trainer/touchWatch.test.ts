// Covers ft_1_60.AC8, ft_1_60.AC12, ft_1_60.AC14, ft_1_89.AC9.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import type { NoteEvent } from '../judge/types.ts';
import { WaitMode } from '../judge/wait.ts';
import type { Chart } from '../chart/schema.ts';
import { keyPlanOf, onPianoKeys, plannedKey } from '../piano/standIn.ts';
import { TouchWatch, pieceLive, pieceTouches } from './touchWatch.ts';

const on = (midi: number, timeMs: number): NoteEvent => ({ kind: 'on', midi, velocity: 64, timeMs, source: 'test' });
const off = (midi: number, timeMs: number): NoteEvent => ({ kind: 'off', midi, velocity: 0, timeMs, source: 'test' });

/** Play `keys` through Wait mode with a watch beside it, as the practice screen does: the watch hears each key, then the judge's events. */
function play(chart: Chart, keys: readonly NoteEvent[]): TouchWatch {
  const watch = new TouchWatch(chart);
  const wait = new WaitMode(chart);
  for (const k of [...keys].sort((a, b) => a.timeMs - b.timeMs)) {
    watch.key(k);
    watch.judged(wait.handle(k));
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

  it('ft_1_60.AC15 a note held right for a wrong key stays right; a wrong key under a longer note is not that note\'s next key', () => {
    // C held 420 of 600 to a wrong F, D found at 1500; the half note is let go at 840, before a wrong key at 2100 for the E
    const keys = [
      on(72, 0), on(48, 0), off(72, 420), on(77, 600), off(77, 700), on(74, 1500), off(48, 840), off(74, 1920),
      on(79, 2100), off(79, 2200), on(76, 2700), off(76, 3120), on(77, 3300), off(77, 3720),
    ];
    const t = play(chart, keys).touches('portato');
    expect(t[0]).toMatchObject({ touch: 'portato', verdict: 'right' });
    expect(t[1]).toMatchObject({ touch: 'portato', verdict: 'right' });
    // 840 of the 2100 ms to the wrong key after the D, not of the 600 to the wrong key under it
    expect(t[4]).toMatchObject({ touch: 'staccato', verdict: 'short' });
  });

  it('ft_1_60.AC15 a wrong key while the note\'s own chord is still looked for is not the key after it; a later one is', () => {
    const chord = chartWith([{ tick: 0, dur: 480, midi: 72 }, { tick: 0, dur: 480, midi: 76 }, { tick: 480, dur: 480, midi: 74 }, { tick: 960, dur: 480, midi: 72 }]);
    const start = [on(72, 0), off(72, 210), on(79, 300), off(79, 350), on(76, 600)];
    const short = [...start, off(76, 900), on(74, 1200), off(74, 1620), on(72, 1800)];
    expect(play(chord, short).touches('portato')[0]).toMatchObject({ touch: 'staccatissimo', verdict: 'short' });
    // C and E held to 700 of the 1000 to the wrong key for the D
    const held = [on(72, 0), on(79, 300), off(79, 350), on(76, 600), off(72, 700), off(76, 700), on(81, 1000), off(81, 1050), on(74, 2000), off(74, 2420), on(72, 2600)];
    expect(play(chord, held).touches('portato').slice(0, 2)).toMatchObject([{ touch: 'portato', verdict: 'right' }, { touch: 'portato', verdict: 'right' }]);
  });

  it('ft_1_60.AC15 holds after a key written in both hands at once, which the judge counts for one of them', () => {
    const unison = chartWith([{ tick: 0, dur: 480, midi: 60 }, { tick: 480, dur: 480, midi: 62 }, { tick: 960, dur: 480, midi: 64 }, { tick: 0, dur: 480, midi: 60, track: 'lh' }]);
    const t = play(unison, [on(60, 0), off(60, 420), on(65, 600), off(65, 700), on(62, 1200), off(62, 1620), on(64, 1800)]).touches('portato');
    expect(t.filter((x) => x?.kind === 'judged' && x.verdict === 'right')).toHaveLength(2);
  });

  it('ft_1_60.AC15 a wrong key for a step under a longer note that was never found does not count for that note', () => {
    const played = [{ pressMs: 0, releaseMs: 420 }, null, { pressMs: 1200, releaseMs: 1600 }, { pressMs: 1800, releaseMs: 2220 }, { pressMs: 0, releaseMs: 420 }];
    expect(pieceTouches(chart, played, 'portato', false, undefined, [600])[4]).toMatchObject({ touch: 'staccato', verdict: 'short' });
  });

  it('ft_1_60.AC5 the pace of the pass is its usual time per beat, null until two steps are played', () => {
    const quick = [on(72, 0), on(48, 0), off(72, 100), on(74, 200), off(74, 300), off(48, 390), on(76, 400), off(76, 500), on(77, 600)];
    expect(play(chart, []).paceMs).toBeNull();
    expect(play(chart, quick.slice(0, 2)).paceMs).toBeNull();
    expect(play(chart, quick.filter((k) => k.timeMs <= 200)).paceMs).toBe(200);
    expect(play(chart, quick).paceMs).toBe(200);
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

describe('touch on a piano too short for the piece', () => {
  it('ft_1_89.AC9 one key played for two notes of a chord ends both', () => {
    const chart = chartWith([{ tick: 0, dur: 480, midi: 36, track: 'lh' }, { tick: 0, dur: 480, midi: 48, track: 'lh' }, { tick: 480, dur: 480, midi: 72 }]);
    const plan = keyPlanOf(chart, { low: 48, high: 72 });
    const watch = new TouchWatch(chart, (midi) => plannedKey(midi, plan)), mode = onPianoKeys(chart, new WaitMode(chart), plan);
    for (const k of [on(48, 0), off(48, 420), on(72, 600), off(72, 1020)]) {
      watch.key(k);
      watch.judged(mode.handle(k));
    }
    expect(watch.touches('portato').map(kind)).toEqual(['portato', 'portato', 'portato']);
  });
});

describe('the live fill over a piece (ft_1_60.AC14)', () => {
  const line = chartWith([{ tick: 0, dur: 480, midi: 60 }, { tick: 480, dur: 480, midi: 62 }, { tick: 960, dur: 960, midi: 64 }, { tick: 1920, dur: 480, midi: 65 }]);

  it('none before the pace is known, unless the click gives the beat', () => {
    const watch = play(line, [on(60, 0)]);
    expect(watch.live(300).size).toBe(0);
    expect(watch.live(300, 600).get(0)).toBeCloseTo(0.5);
  });

  it('a key down fills its note over its beats at the usual time per beat, past 1 when held on', () => {
    const watch = play(line, [on(60, 0), off(60, 400), on(62, 600), off(62, 1000), on(64, 1200)]);
    // a half note at 600 ms a beat: 600 of 1200 ms
    expect(watch.live(1800).get(2)).toBeCloseTo(0.5);
    expect(watch.live(3000).get(2)).toBeCloseTo(1.5);
    // keys already up, or whose end step came, have no live fill
    expect(watch.live(1800).has(0)).toBe(false);
    expect(watch.live(1800).has(1)).toBe(false);
  });

  it('a chord key pressed late fills from its step\'s first press; nothing once the pass is over', () => {
    const chord = chartWith([{ tick: 0, dur: 480, midi: 60 }, { tick: 0, dur: 480, midi: 64 }, { tick: 480, dur: 480, midi: 62 }]);
    const played = [{ pressMs: 0, releaseMs: null }, { pressMs: 30, releaseMs: null }, null];
    const live = pieceLive(chord, played, 300, 600);
    expect(live.get(0)).toBeCloseTo(0.5);
    expect(live.get(1)).toBeCloseTo(0.5);
    const done = play(chord, [on(60, 0), on(64, 10), off(60, 300), off(64, 300), on(62, 600)]);
    expect(done.done).toBe(true);
    expect(done.live(800, 600).size).toBe(0);
  });
});
