// Covers ft_1_60.AC5, ft_1_60.AC9, ft_1_60.AC12, ft_1_60.AC14.
import { describe, expect, it } from 'vitest';
import { layoutStaff } from './staff';
import { chartWith } from '../../../tests/helpers/charts';
import { touchBand, touchMarks, touchTarget } from './touchMarks';
import { ARTICULATION_PLAYBACK } from '../chart/articulations';
import { touchChart } from '../trainer/touchTrainer';
import { WaitMode } from '../judge/wait';
import { TouchWatch } from '../trainer/touchWatch';
import { TOUCH_RULES, TOUCHES, touchOf, type NoteTouch } from '../trainer/touch';

const chart = touchChart({ touch: 'portato', hand: 'RH' });
const layout = layoutStaff(chart, { viewport: { width: 1366, height: 600 } });
/** A slow note's slot (ms): no gap rule ends its band sooner. */
const SLOT_MS = 600;
const judged = (share: number, verdict: 'right' | 'short' | 'long'): NoteTouch => ({ kind: 'judged', share, gapMs: (1 - share) * SLOT_MS, touch: 'portato', verdict });

describe('touchMarks (ft_1_60.AC5)', () => {
  it('a bar over every note: those not played yet empty, with their band', () => {
    const marks = touchMarks(layout, chart, chart.notes.map(() => null), 'portato');
    expect(marks).toHaveLength(chart.notes.length);
    expect(marks.every((m) => m.held === null && m.verdict === null && m.band.from === touchBand('portato').from)).toBe(true);
  });

  it('a bar over each judged note, from its head to just before the next, held part and band as shares', () => {
    const touches: (NoteTouch | null)[] = chart.notes.map(() => null);
    touches[0] = judged(0.7, 'right');
    touches[1] = judged(1.4, 'long');
    touches[2] = { kind: 'paused' };
    const marks = touchMarks(layout, chart, touches, 'portato');
    expect(marks.map((m) => m.note).slice(0, 3)).toEqual([0, 1, 2]);
    const head = (i: number) => layout.notes.find((n) => n.index === i)!;
    expect(marks[0]!.x).toBe(head(0).column);
    expect(marks[0]!.x + marks[0]!.width).toBeLessThan(head(1).column);
    expect(marks[0]).toMatchObject({ held: 0.7, verdict: 'right', band: touchBand('portato') });
    // an overlap fills the bar; a pause is an empty bar with no verdict
    expect(marks[1]).toMatchObject({ held: 1, verdict: 'long' });
    expect(marks[2]).toMatchObject({ held: null, verdict: null });
    // every bar over the staff and the stems (the slur bows under these notes), on one line
    const top = layout.systems[0]!.staves[0]!.topLineY;
    expect(new Set(marks.map((m) => m.y)).size).toBe(1);
    expect(marks[0]!.y + marks[0]!.height).toBeLessThan(top);
    const stems = layout.notes.flatMap((n) => (n.stem ? [n.stem.y1, n.stem.y2] : []));
    expect(marks[0]!.y + marks[0]!.height).toBeLessThan(Math.min(...stems));
  });

  it('the bands follow the touches, shortest to longest, and meet', () => {
    expect(touchBand('staccato').to).toBe(touchBand('portato').from);
    expect(touchBand('portato').to).toBe(touchBand('tenuto').from);
    expect(touchBand('legato').to).toBe(1);
  });

  it('ft_1_60.AC5 at any speed a band holds the shares the judge calls that touch, so a green bar is never judged too long', () => {
    for (const slotMs of [160, 200, 240, 300, 400, 500, 700, 1500]) {
      for (let share = 0.005; share < 1; share += 0.01) {
        const touch = touchOf(share, slotMs * (1 - share));
        // a quick tap at a slow pace is right for a staccato too
        const right = touch === 'staccatissimo' && share * slotMs >= TOUCH_RULES.staccatoMs ? [touch, 'staccato'] : [touch];
        expect(TOUCHES.filter((t) => { const b = touchBand(t, TOUCH_RULES, slotMs); return share >= b.from && share < b.to; }), `${share.toFixed(3)} of ${slotMs} ms`).toEqual(right);
      }
      expect(touchTarget('portato', TOUCH_RULES, slotMs)).toBeLessThanOrEqual(touchBand('portato', TOUCH_RULES, slotMs).to);
    }
  });

  it('ft_1_60.AC5 a judged note is drawn with the band of its own slot, one to come with that of the pace so far', () => {
    const touches: (NoteTouch | null)[] = chart.notes.map(() => null);
    touches[0] = { kind: 'judged', share: 0.8, gapMs: 60, touch: 'portato', verdict: 'right' };
    const marks = touchMarks(layout, chart, touches, 'portato', new Set(), { live: new Map() }, 200);
    expect(marks[0]!.band.to).toBeCloseTo(0.8);
    expect(marks[1]!.band.to).toBeCloseTo(0.7);
    expect(marks[1]!.target).toBeCloseTo(0.7);
    // the line's last note is a half: a slot of 400 ms
    expect(marks.at(-1)!.band.to).toBeCloseTo(0.85);
  });

  it('ft_1_60.AC5 a tied note\'s band to come is that of its whole held length, as the judge counts it', () => {
    const tied = chartWith([{ tick: 0, dur: 480, midi: 72, tieNext: true }, { tick: 480, dur: 480, midi: 72 }, { tick: 960, dur: 480, midi: 74 }, { tick: 1440, dur: 480, midi: 76 }]);
    const watch = new TouchWatch(tied);
    const wait = new WaitMode(tied);
    const band = (note: number) => {
      const touches = watch.touches('legato');
      return touchMarks(layoutStaff(tied, { viewport: { width: 1366, height: 600 } }), tied, touches, 'legato', new Set([1]), { live: new Map() }, watch.paceMs ?? 374).find((m) => m.note === note)!.band;
    };
    // 748 ms for the tied half: the legato band starts at its share limit, for a single quarter 20 ms before its end
    const before = band(0);
    expect(before.from).toBeCloseTo(0.97);
    expect(band(2).from).toBeCloseTo(1 - 20 / 374);
    for (const e of [['on', 72, 0], ['off', 72, 717], ['on', 74, 748]] as const) {
      const event = { kind: e[0], midi: e[1], velocity: e[0] === 'on' ? 64 : 0, timeMs: e[2], source: 'test' } as const;
      watch.key(event);
      watch.judged(wait.handle(event));
    }
    expect(watch.touches('legato')[0]).toMatchObject({ kind: 'judged', touch: 'tenuto', verdict: 'short' });
    expect(band(0).from).toBeCloseTo(before.from);
  });

  it('on a grand staff each staff\'s bars stand over it; a chord\'s bars stack; a note\'s bar reaches the step where it ends', () => {
    const piece = chartWith([
      { tick: 0, dur: 480, midi: 72 }, { tick: 0, dur: 480, midi: 76 }, { tick: 480, dur: 480, midi: 74 }, { tick: 960, dur: 960, midi: 72 },
      { tick: 0, dur: 960, midi: 48, track: 'lh' }, { tick: 960, dur: 960, midi: 43, track: 'lh' },
    ]);
    const grand = layoutStaff(piece, { viewport: { width: 1366, height: 700 } });
    const marks = touchMarks(grand, piece, piece.notes.map(() => null), 'portato');
    const of = (i: number) => marks.find((m) => m.note === i)!;
    const head = (i: number) => grand.notes.find((n) => n.index === i)!;
    // the chord C5 E5 stacks its two bars
    expect(of(0).x).toBe(of(1).x);
    expect(Math.abs(of(0).y - of(1).y)).toBeGreaterThanOrEqual(of(0).height);
    // the left hand's half note reaches to just before the step at beat 3, past the right hand's D5
    expect(of(4).x + of(4).width).toBeGreaterThan(head(2).column);
    expect(of(4).x + of(4).width).toBeLessThan(head(3).column);
    // the bass staff's bars stand over the bass staff, under the treble staff's
    const bassTop = grand.systems[0]!.staves[1]!.topLineY;
    expect(of(4).y + of(4).height).toBeLessThan(bassTop);
    expect(of(4).y).toBeGreaterThan(of(0).y);
  });

  it('with the touch room laid out, every bar stays on the page and clear of the staff above, also with the short gap', () => {
    const piece = chartWith([
      { tick: 0, dur: 480, midi: 84 }, { tick: 0, dur: 480, midi: 88 }, { tick: 0, dur: 480, midi: 91 }, { tick: 480, dur: 1440, midi: 86 },
      { tick: 0, dur: 1920, midi: 60, track: 'lh' }, { tick: 0, dur: 1920, midi: 64, track: 'lh' },
    ]);
    for (const staffGap of ['wide', 'short'] as const) {
      const grand = layoutStaff(piece, { viewport: { width: 1366, height: 900 }, touchRoom: true, staffGap });
      const marks = touchMarks(grand, piece, piece.notes.map(() => null), 'portato');
      // inside the line's own room: under the page's one staff space of margin, which the sheet's torn edge covers
      expect(Math.min(...marks.map((m) => m.y))).toBeGreaterThanOrEqual(grand.staffSpace);
      // the bass staff's bars stay under the treble staff's lowest head
      const trebleLow = Math.max(...grand.notes.filter((n) => n.staff === 0).map((n) => n.y + n.headRy));
      for (const m of marks.filter((m) => piece.notes[m.note]!.track === 'lh')) expect(m.y).toBeGreaterThan(trebleLow);
    }
  });

  it('ft_1_60.AC12 a note asked no touch has no bar', () => {
    const marks = touchMarks(layout, chart, chart.notes.map(() => null), chart.notes.map((_, i) => (i < 2 ? 'portato' : null)));
    expect(marks.map((m) => m.note)).toEqual([0, 1]);
  });

  it('ft_1_60.AC5 a note played but not judged (a pause, or the next key too soon) is marked so, not left as if unplayed', () => {
    const touches: (NoteTouch | null)[] = chart.notes.map(() => null);
    touches[0] = { kind: 'paused' };
    const marks = touchMarks(layout, chart, touches, 'portato');
    expect(marks[0]).toMatchObject({ unjudged: true, held: null });
    expect(marks[1]).toMatchObject({ unjudged: false, held: null });
  });
});

describe('the target point and the live fill (ft_1_60.AC14)', () => {
  it('the target is where the game itself lets go, inside the band', () => {
    expect(touchTarget('portato')).toBe(ARTICULATION_PLAYBACK.portatoShare);
    expect(touchTarget('staccato')).toBe(ARTICULATION_PLAYBACK.staccatoShare);
    expect(touchTarget('legato')).toBe(1);
    for (const t of ['staccatissimo', 'staccato', 'portato', 'tenuto', 'legato'] as const) {
      expect(touchTarget(t)).toBeGreaterThanOrEqual(touchBand(t).from);
      expect(touchTarget(t)).toBeLessThanOrEqual(touchBand(t).to);
    }
  });

  it('with the helper a bar carries the target and a held key\'s live share; without it neither', () => {
    const none = chart.notes.map(() => null);
    const plain = touchMarks(layout, chart, none, 'portato');
    expect(plain.every((m) => m.target === null && m.live === null)).toBe(true);
    const helped = touchMarks(layout, chart, none, 'portato', new Set(), { live: new Map([[1, 0.4]]) });
    expect(helped.every((m) => m.target === touchTarget('portato'))).toBe(true);
    expect(helped[1]!.live).toBe(0.4);
    expect(helped[0]!.live).toBeNull();
  });
});
