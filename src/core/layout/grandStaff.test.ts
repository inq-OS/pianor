// Covers ft_0_15.AC1, ft_1_32.AC18.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import handsTogether from '../../../tests/golden/hands-together.chart.json';
import { chartWith } from '../../../tests/helpers/charts';
import { chartSchema, type Chart } from '../chart';
import { toChart } from '../editor/chart';
import { emptyPiece } from '../editor/model';
import { handChart } from '../learn/plan';
import { compilePiece } from '../piece/compile';
import { shiftPlaces } from './staffGap';
import { UnsupportedNotationError, layoutStaff, type NoteGlyph, type StaffLayout } from './staff';

const VIEWPORTS = [
  { width: 1366, height: 768 },
  { width: 1280, height: 720 },
  { width: 1024, height: 600 },
];

const together = chartSchema.parse(handsTogether);
const lay = (chart: Chart, width = 1366, height = 768): StaffLayout => layoutStaff(chart, { viewport: { width, height } });

/** Everything a note on this staff brings, top and bottom, including hint rooms and ledger lines. */
function extent(layout: StaffLayout, n: NoteGlyph): { top: number; bottom: number } {
  const S = layout.staffSpace;
  return {
    top: Math.min(n.y - n.headRy, n.stem && n.stem.up ? n.stem.y2 : Infinity, n.fingerY - 0.55 * S),
    bottom: Math.max(n.y + n.headRy, n.stem && !n.stem.up ? n.stem.y2 : -Infinity, n.labelY + 0.55 * S),
  };
}

describe('a grand staff for a piece with two played tracks', () => {
  const layout = lay(together);

  it('has a treble staff above a bass staff in every system, in that order', () => {
    expect(layout.systems.length).toBeGreaterThan(0);
    for (const system of layout.systems) {
      expect(system.staves.map((s) => [s.trackId, s.clef])).toEqual([['rh', 'treble'], ['lh', 'bass']]);
      expect(system.staves[1]!.topLineY).toBeGreaterThan(system.staves[0]!.bottomLineY);
      expect(system.topLineY).toBe(system.staves[0]!.topLineY);
      expect(system.bottomLineY).toBe(system.staves[1]!.bottomLineY);
    }
    expect(layout.clef).toBe('treble');
  });

  it('draws five lines per staff and a clef on each staff of every system', () => {
    for (const system of layout.systems) {
      for (const staff of system.staves) {
        const lines = layout.staffLines.filter((l) => l.system === system.index && l.staff === staff.index).map((l) => l.y);
        expect(lines).toHaveLength(5);
        expect(Math.max(...lines)).toBeCloseTo(staff.bottomLineY);
        expect(Math.min(...lines)).toBeCloseTo(staff.topLineY);
      }
      expect(layout.clefs.filter((c) => c.system === system.index).map((c) => c.clef)).toEqual(['treble', 'bass']);
    }
  });

  it('joins the staves with one brace per system and runs bar lines through both staves', () => {
    expect(layout.braces).toHaveLength(layout.systems.length);
    for (const system of layout.systems) {
      const brace = layout.braces.find((b) => b.system === system.index)!;
      expect(brace).toMatchObject({ y1: system.staves[0]!.topLineY, y2: system.staves[1]!.bottomLineY });
      expect(brace.x).toBeLessThan(system.left);
      for (const bar of layout.barlines.filter((b) => b.system === system.index)) {
        expect(bar).toMatchObject({ y1: system.staves[0]!.topLineY, y2: system.staves[1]!.bottomLineY });
      }
    }
  });

  it('shows the time signature on both staves of the first system', () => {
    expect(layout.timeSignatures).toHaveLength(2);
    expect(layout.timeSignatures.map((t) => [t.system, t.staff, t.num, t.den])).toEqual([[0, 0, 4, 4], [0, 1, 4, 4]]);
    expect(layout.timeSignature).toEqual(layout.timeSignatures[0]);
    expect(layout.timeSignatures[1]!.yNum).toBeGreaterThan(layout.timeSignatures[0]!.yDen);
  });

  it('puts each hand on its own staff, in chart order', () => {
    expect(layout.notes.map((n) => n.index)).toEqual(layout.notes.map((_, i) => i));
    together.notes.forEach((note, i) => expect(layout.notes[i]!.staff).toBe(note.track === 'rh' ? 0 : 1));
  });

  it('aligns notes that sound together on one time axis, one above the other', () => {
    const byTick = new Map<number, number[]>();
    together.notes.forEach((n, i) => byTick.set(n.tick, [...(byTick.get(n.tick) ?? []), layout.notes[i]!.x]));
    const both = [...byTick.values()].filter((xs) => xs.length === 2);
    expect(both.length).toBe(4);
    for (const [a, b] of both) expect(a).toBeCloseTo(b!, 6);
  });

  it('puts a whole note under two half notes below the first half note, not between them', () => {
    const l = lay(chartWith([
      { tick: 0, dur: 960, midi: 64 }, { tick: 960, dur: 960, midi: 62 }, { tick: 0, dur: 1920, midi: 48, track: 'lh' },
    ]));
    const [first, second, whole] = l.notes;
    expect(whole!.x).toBeCloseTo(first!.x);
    expect(whole!.x).toBeLessThan(second!.x);
  });

  it('stands a whole note on the first beat of its bar, where a quarter there would stand, also when both hands hold one', () => {
    const whole = lay(chartWith([{ tick: 0, dur: 1920, midi: 60 }, { tick: 0, dur: 1920, midi: 48, track: 'lh' }, { tick: 1920, dur: 480, midi: 60 }]));
    const quarter = lay(chartWith([{ tick: 0, dur: 480, midi: 60 }, { tick: 0, dur: 1920, midi: 48, track: 'lh' }, { tick: 1920, dur: 480, midi: 60 }]));
    expect(whole.notes[0]!.column).toBeCloseTo(whole.notes.find((n) => n.staff === 1)!.column);
    expect(whole.notes[0]!.column).toBeCloseTo(quarter.notes[0]!.column);
  });

  it('places middle C below the treble staff and above the bass staff, each on a ledger line of its own staff', () => {
    const middleC = lay(chartWith([
      { tick: 0, dur: 1920, midi: 60 }, { tick: 0, dur: 1920, midi: 60, track: 'lh' },
    ]));
    const [rh, lh] = middleC.notes;
    expect([rh!.staff, rh!.position]).toEqual([0, -2]);
    expect([lh!.staff, lh!.position]).toEqual([1, 10]);
    expect(rh!.y).toBeGreaterThan(middleC.systems[0]!.staves[0]!.bottomLineY);
    expect(lh!.y).toBeLessThan(middleC.systems[0]!.staves[1]!.topLineY);
    expect(rh!.ledgerLines).toHaveLength(1);
    expect(lh!.ledgerLines).toHaveLength(1);
    // the two middle Cs are different places on the page, with the gap between the staves in between
    expect(lh!.y).toBeGreaterThan(rh!.y);
  });

  it('puts the cursor arrow above the top staff and below the bottom staff, never between them', () => {
    for (const system of layout.systems) {
      const [top, bottom] = system.staves as [typeof system.staves[0], typeof system.staves[0]];
      expect(top.arrow.direction).toBe('down');
      expect(top.arrow.tipY).toBeLessThan(top.topLineY);
      expect(bottom.arrow.direction).toBe('up');
      expect(bottom.arrow.tipY).toBeGreaterThan(bottom.bottomLineY);
      expect(system.cursorTipY).toBe(bottom.arrow.tipY);
    }
  });

  it('keeps everything of the upper staff above everything of the lower staff, hints included', () => {
    for (const system of layout.systems) {
      const upper = layout.notes.filter((n) => n.system === system.index && n.staff === 0).map((n) => extent(layout, n).bottom);
      const lower = layout.notes.filter((n) => n.system === system.index && n.staff === 1).map((n) => extent(layout, n).top);
      expect(Math.max(...upper)).toBeLessThan(Math.min(...lower));
    }
  });

  it('draws a single staff when one track is named, as before', () => {
    const single = layoutStaff(together, { viewport: { width: 1366, height: 768 }, trackId: 'lh' });
    expect(single.braces).toEqual([]);
    expect(single.timeSignatures).toHaveLength(1);
    expect(single.systems[0]!.staves).toHaveLength(1);
    expect(single.notes.every((n) => n.staff === 0)).toBe(true);
  });
});

describe('sizes', () => {
  it('fits at every supported viewport with readable notes: 16 px between lines on the laptops, 12 px on the small screen', () => {
    for (const vp of VIEWPORTS) {
      const l = lay(together, vp.width, vp.height);
      expect(l.fits, `${vp.width}x${vp.height}`).toBe(true);
      expect(l.staffSpace).toBeGreaterThanOrEqual(vp.width >= 1280 ? 16 : 12);
    }
  });

  it('needs more vertical room than one staff, so on a small screen its notes are smaller than the same piece on one staff', () => {
    const viewport = { width: 1024, height: 600 };
    const grand = layoutStaff(together, { viewport }).staffSpace;
    const single = layoutStaff(together, { viewport, trackId: 'rh' }).staffSpace;
    expect(grand).toBeLessThan(single);
  });

  it('stays inside the viewport and never overlaps neighbours for random two-hand pieces (property)', async () => {
    const pitch = (low: number, high: number) => fc.integer({ min: low, max: high }).filter((m) => [0, 2, 4, 5, 7, 9, 11].includes(m % 12));
    const pieceArb = fc.array(fc.tuple(pitch(60, 72), pitch(43, 60)), { minLength: 4, maxLength: 4 });
    await fc.assert(
      fc.property(pieceArb, fc.constantFrom(...VIEWPORTS), (pairs, vp) => {
        const notes = pairs.flatMap(([rh, lh], i) => [
          { tick: i * 480, dur: 480, midi: rh }, { tick: i * 480, dur: 480, midi: lh, track: 'lh' },
        ]);
        const l = lay(chartWith(notes), vp.width, vp.height);
        for (const n of l.notes) {
          const e = extent(l, n);
          expect(n.x - n.headRx).toBeGreaterThanOrEqual(0);
          expect(n.x + n.headRx).toBeLessThanOrEqual(vp.width);
          expect(e.top).toBeGreaterThanOrEqual(0);
          expect(e.bottom).toBeLessThanOrEqual(vp.height);
        }
        const upper = l.notes.filter((n) => n.staff === 0).map((n) => extent(l, n).bottom);
        const lower = l.notes.filter((n) => n.staff === 1).map((n) => extent(l, n).top);
        expect(Math.max(...upper)).toBeLessThan(Math.min(...lower));
      }),
    );
  });
});

describe('two lines of a grand staff on one page', () => {
  /** Eight bars of both hands in quarters, a line of two bars: four lines, two to a page. */
  const piece = chartWith(Array.from({ length: 32 }, (_, i) => [
    { tick: i * 480, dur: 480, midi: [60, 64, 67, 72][i % 4]! },
    { tick: i * 480, dur: 480, midi: [48, 43, 52, 55][i % 4]!, track: 'lh' },
  ]).flat());
  const options = { viewport: { width: 1920, height: 800 }, linesPerPage: 2, barsPerLine: 2, staffGap: 'short' as const };

  it('ft_0_15.AC1 lets the arrow under one line and the arrow over the next share one room, as only one line has the cursor', () => {
    const l = layoutStaff(piece, options);
    const [first, second] = l.systems as [typeof l.systems[0], typeof l.systems[0]];
    const under = first.staves[1]!.arrow;
    const over = second.staves[0]!.arrow;
    expect([under.direction, over.direction]).toEqual(['up', 'down']);
    // the up arrow ends where the down arrow of the next line starts: they meet in one room, neither overlaps the other
    expect(over.tipY).toBeCloseTo(under.tipY, 6);
    // and the notes of the next line, their hints included, stay clear of the down arrow
    const below = Math.min(...l.notes.filter((n) => n.system === 1).map((n) => extent(l, n).top));
    expect(below).toBeGreaterThan(over.tipY + 0.9 * l.staffSpace);
  });

  it('ft_0_15.AC1 draws the notes as big as the page allows: one staff space more would not fit two lines', () => {
    const l = layoutStaff(piece, options);
    expect(l.fits).toBe(true);
    const bigger = layoutStaff(piece, { ...options, staffSpace: l.staffSpace + 1 });
    expect(bigger.fits).toBe(false);
    // the room saved goes to the notes: bigger than with two arrow rooms between the lines (22 px at this size)
    expect(l.staffSpace).toBeGreaterThanOrEqual(23);
  });

  it('keeps both arrow rooms when the lower staff carries a dynamic mark, which stands under its notes', () => {
    const loud = chartSchema.parse({ ...piece, notes: piece.notes.map((n, i) => (i === 1 ? { ...n, dynamic: 'f' } : n)) });
    const l = layoutStaff(loud, options);
    const [first, second] = l.systems as [typeof l.systems[0], typeof l.systems[0]];
    expect(second.staves[0]!.arrow.tipY).toBeGreaterThan(first.staves[1]!.arrow.tipY + 0.5 * l.staffSpace);
  });

  it('keeps both arrow rooms with a reserve, so a dynamic written later never changes the size (the editor)', () => {
    const reserve = { shortestTicks: 240, low: -4, high: 12, widestChord: 4 };
    const l = layoutStaff(piece, { ...options, reserve });
    const [first, second] = l.systems as [typeof l.systems[0], typeof l.systems[0]];
    expect(second.staves[0]!.arrow.tipY).toBeGreaterThan(first.staves[1]!.arrow.tipY + 0.5 * l.staffSpace);
  });

  it('changes nothing on a single staff: the arrow stays under each line and the next line keeps its whole room', () => {
    const l = layoutStaff(piece, { ...options, trackId: 'rh' });
    const [first, second] = l.systems as [typeof l.systems[0], typeof l.systems[0]];
    const top = Math.min(...l.notes.filter((n) => n.system === 1).map((n) => extent(l, n).top));
    expect(top).toBeGreaterThan(first.cursorTipY + 0.5 * l.staffSpace);
    expect(second.staves[0]!.arrow.direction).toBe('up');
  });
});

describe('longer pieces and rests', () => {
  /** Eight bars, each hand holding a whole note per bar. */
  const longPiece = () => {
    const events = Array.from({ length: 8 }, (_, bar) => [
      { tick: bar * 1920, dur: 1920, midi: 60 + (bar % 5) },
      { tick: bar * 1920, dur: 1920, midi: 48, track: 'lh' },
    ]).flat().map((e) => ({ ...e, midi: [60, 62, 64, 65, 67].includes(e.midi) || e.midi === 48 ? e.midi : 60 }));
    return chartWith(events);
  };

  it('spreads many bars over several systems that do not touch each other', () => {
    const l = lay(longPiece(), 1366, 768);
    expect(l.fits).toBe(true);
    expect(l.systems.length).toBeGreaterThan(0);
    for (let k = 0; k + 1 < l.systems.length; k++) {
      const here = l.systems[k]!;
      const next = l.systems[k + 1]!;
      expect(next.staves[0]!.arrow.tipY).toBeGreaterThan(here.cursorTipY);
    }
  });

  it('draws a whole-bar rest on the staff of the resting hand (hands taking turns)', () => {
    const turns = chartWith(
      [{ tick: 0, dur: 1920, midi: 60 }, { tick: 1920, dur: 1920, midi: 48, track: 'lh' }],
      { rests: [] },
    );
    const withRests = chartSchema.parse({
      ...turns,
      rests: [
        { tick: 1920, dur: 1920, track: 'rh', voice: 1, bar: 1 },
        { tick: 0, dur: 1920, track: 'lh', voice: 1, bar: 0 },
      ],
    });
    const l = lay(withRests);
    const system = l.systems[0]!;
    const lhRest = l.rests.find((r) => r.staff === 1)!;
    const rhRest = l.rests.find((r) => r.staff === 0)!;
    expect([lhRest.bar, lhRest.value, rhRest.bar, rhRest.value]).toEqual([0, 'whole', 1, 'whole']);
    // a whole rest hangs from the fourth line of its own staff
    expect(lhRest.y).toBeCloseTo(system.staves[1]!.bottomLineY - 3 * l.staffSpace);
    expect(rhRest.y).toBeCloseTo(system.staves[0]!.bottomLineY - 3 * l.staffSpace);
    // a rest that fills its bar is centred in it; a whole note stands at its beat, left of it
    const bar = l.bars[0]!;
    expect(l.notes[0]!.x).toBeGreaterThan(bar.x);
    expect(lhRest.x).toBeGreaterThan(l.notes[0]!.x);
    expect(lhRest.x).toBeLessThan(bar.x + bar.width);
  });
});

describe('a hand with no notes', () => {
  const both = emptyPiece({ title: 'Two hands', hands: 'both', beats: 4, bars: 4 });
  const rhOnly = toChart({ ...both, notes: [{ hand: 'RH', bar: 0, start: 0, length: 'quarter', step: 'E', octave: 4, alter: 0 }] }, { id: 'rh-only' });
  const empty = toChart(both, { id: 'empty' });
  const staves = (l: StaffLayout) => l.systems.map((s) => s.staves.map((st) => st.clef));

  it('is left off the staff by default, so a player only sees what they play', () => {
    expect(staves(lay(rhOnly))).toEqual(lay(rhOnly).systems.map(() => ['treble']));
  });

  it('keeps its staff with allPlayTracks, so the editor shows the grand staff before a note is written', () => {
    for (const chart of [rhOnly, empty]) {
      const l = layoutStaff(chart, { viewport: { width: 1366, height: 768 }, allPlayTracks: true });
      for (const system of staves(l)) expect(system).toEqual(['treble', 'bass']);
      expect(l.braces).toHaveLength(l.systems.length);
    }
  });
});

describe('a hand that rests in a learning step', () => {
  it('ft_1_32.AC18 keeps its staff with restingTracks, marked resting, while the played hand\'s staff is not', () => {
    const right = handChart(together, 'RH');
    expect(lay(right).systems[0]!.staves.map((st) => st.clef)).toEqual(['treble']);
    const resting = right.tracks.filter((t) => t.role !== 'play').map((t) => t.id);
    const l = layoutStaff(right, { viewport: { width: 1366, height: 768 }, restingTracks: resting });
    for (const system of l.systems) expect(system.staves.map((st) => [st.clef, st.resting === true])).toEqual([['treble', false], ['bass', true]]);
    // every note of both hands is drawn, as in the whole piece
    expect(l.notes).toHaveLength(lay(together).notes.length);
  });
});

describe('what a grand staff refuses', () => {
  it('more than two played tracks', () => {
    const chart = chartWith(
      [{ tick: 0, dur: 1920, midi: 60 }, { tick: 0, dur: 1920, midi: 48, track: 'lh' }, { tick: 0, dur: 1920, midi: 64, track: 'x' }],
      {
        tracks: [
          { id: 'rh', role: 'play', hand: 'RH', clef: 'treble' },
          { id: 'lh', role: 'play', hand: 'LH', clef: 'bass' },
          { id: 'x', role: 'play', hand: null, clef: 'treble' },
        ],
      },
    );
    expect(() => lay(chart)).toThrow(UnsupportedNotationError);
    expect(() => lay(chart)).toThrow(/more than two staves/);
  });

  it('unsupported notation on either hand, with the same message as for one staff', () => {
    // a third voice on the left hand: one staff draws two voices
    const chart = structuredClone(chartWith([{ tick: 0, dur: 1920, midi: 60 }, { tick: 0, dur: 1920, midi: 49, track: 'lh' }]));
    chart.notes[1]!.voice = 3;
    expect(() => lay(chart)).toThrow(/more than two voices/i);
  });
});

describe('the gap between the staves of a grand staff', () => {
  const short = layoutStaff(together, { viewport: { width: 1366, height: 768 }, staffGap: 'short' });

  it('puts middle C halfway between the staves with the short gap: two staff spaces, E D C B A', () => {
    for (const system of short.systems) {
      const [treble, bass] = system.staves;
      expect(bass!.topLineY - treble!.bottomLineY).toBeCloseTo(2 * short.staffSpace);
    }
  });

  it('draws the same middle C at one height on both staves with the short gap', () => {
    const c4 = short.notes.filter((n) => together.notes[n.index]!.midi === 60);
    expect(c4.length).toBeGreaterThan(0);
    for (const n of c4) {
      const [treble, bass] = short.systems[n.system]!.staves;
      expect(n.y).toBeCloseTo((treble!.bottomLineY + bass!.topLineY) / 2);
    }
  });

  it('keeps the staves further apart with the wide gap, which is what a layout gets by default', () => {
    const wide = layoutStaff(together, { viewport: { width: 1366, height: 768 }, staffSpace: short.staffSpace, staffGap: 'wide' });
    const plain = layoutStaff(together, { viewport: { width: 1366, height: 768 }, staffSpace: short.staffSpace });
    const gapOf = (l: StaffLayout) => l.systems[0]!.staves[1]!.topLineY - l.systems[0]!.staves[0]!.bottomLineY;
    expect(gapOf(wide)).toBeGreaterThan(2 * short.staffSpace);
    expect(gapOf(plain)).toBe(gapOf(wide));
  });

  it('changes nothing on a single staff', () => {
    const one = chartWith([{ tick: 0, dur: 480, midi: 60 }, { tick: 480, dur: 480, midi: 64 }]);
    expect(layoutStaff(one, { viewport: { width: 1366, height: 768 }, staffGap: 'short' })).toEqual(layoutStaff(one, { viewport: { width: 1366, height: 768 } }));
  });
});

describe('the gap between the staves is kept clear for both hands', () => {
  type Box = { x1: number; x2: number; y1: number; y2: number };
  const hit = (a: Box, b: Box) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
  const headOf = (n: NoteGlyph): Box => ({ x1: n.x - n.headRx, x2: n.x + n.headRx, y1: n.y - n.headRy, y2: n.y + n.headRy });
  const nameOf = (n: NoteGlyph, S: number): Box => ({ x1: n.column - n.label.length * 0.33 * S, x2: n.column + n.label.length * 0.33 * S, y1: n.labelY - 0.55 * S, y2: n.labelY + 0.55 * S });
  /** Bars 1 and 6 to 8 of Evening Chords: the left hand's chords stand high under a low right hand. */
  const evening = compilePiece({
    abc: 'X:1\nT:Evening\nM:4/4\nL:1/4\nQ:1/4=60\nK:C\nV:RH clef=treble\nV:LH clef=bass\nV:RH\n!3!E2 !5!G2 | !3!E !2!D !1!C2 | !3!_E2 !2!D2 | !1!C4 |]\nV:LH\n[C,E,G,]4 | [C,E,G,]4 | [C,_E,_G,_B,]4 | [C,E,G,]4 |]',
    meta: JSON.stringify({ id: 'evening', title: 'Evening', level: 6, status: 'draft', hands: ['RH', 'LH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'hand' } }),
  }).chart!;
  const short = (chart: Chart) => layoutStaff(chart, { viewport: { width: 1366, height: 768 }, staffGap: 'short' });

  it('core_09.AC58 with the short gap no note name of the top staff lies on a head of the bottom staff (Evening Chords)', () => {
    const l = short(evening);
    const S = l.staffSpace;
    const names = l.notes.filter((n) => n.staff === 0 && n.label !== '');
    for (const n of names) for (const m of l.notes) if (m.system === n.system) expect(hit(nameOf(n, S), headOf(m)), `bar ${n.bar + 1} ${n.label}`).toBe(false);
    // the last bar's C has no room under it: its name stands over it, and its tempo score over that
    const last = names.find((n) => n.bar === 3)!;
    expect(last.labelY).toBeLessThan(last.y);
    expect(last.scoreY).toBeLessThan(last.labelY - S);
    // a name with room under its note stays there
    expect(names.find((n) => n.bar === 0)!.labelY).toBeGreaterThan(names.find((n) => n.bar === 0)!.y);
  });

  /** One bar: the top staff's mark is on the first note. */
  const marked = (rh: number, lh: number) => {
    const chart = chartWith([{ tick: 0, dur: 960, midi: rh }, { tick: 960, dur: 960, midi: 67 }, { tick: 0, dur: 1920, midi: lh, track: 'lh' }]);
    return chartSchema.parse({ ...chart, notes: chart.notes.map((n) => (n.tick === 0 && n.track === 'rh' ? { ...n, dynamic: 'mf', finger: 1 } : n)) });
  };

  it.each([['short', 71, 48], ['short', 60, 57], ['short', 64, 57], ['wide', 60, 60], ['wide', 72, 50]] as const)('core_09.AC15 with the %s gap a dynamic mark of the top staff stands between the staves, clear of heads, fingers and names (%i over %i)', (staffGap, rh, lh) => {
    const l = layoutStaff(marked(rh, lh), { viewport: { width: 1366, height: 768 }, staffGap });
    const S = l.staffSpace;
    const mark = l.notes.find((n) => n.dynamic)!.dynamic!;
    const [top, bottom] = l.systems[0]!.staves;
    expect(mark.y - 0.55 * S).toBeGreaterThanOrEqual(top!.bottomLineY - 1e-6);
    expect(mark.y + 0.55 * S).toBeLessThanOrEqual(bottom!.topLineY + 1e-6);
    const box = { x1: mark.x - 0.6 * S, x2: mark.x + 0.6 * S, y1: mark.y - 0.5 * S, y2: mark.y + 0.5 * S };
    for (const n of l.notes) {
      expect(hit(box, headOf(n))).toBe(false);
      if (n.headFinger !== null) expect(hit(box, { x1: n.fingerX - 0.3 * S, x2: n.fingerX + 0.3 * S, y1: n.y - 0.5 * S, y2: n.y + 0.5 * S })).toBe(false);
      if (n.label !== '') expect(hit(box, nameOf(n, S))).toBe(false);
    }
  });

  it('core_09.AC15 a mark of the bottom staff stays under its own notes', () => {
    const chart = marked(64, 48);
    const l = lay(chartSchema.parse({ ...chart, notes: chart.notes.map((n) => (n.track === 'lh' ? { ...n, dynamic: 'p' } : { ...n, dynamic: undefined })) }));
    const n = l.notes.find((g) => g.dynamic)!;
    expect(n.dynamic!.y).toBeGreaterThan(n.labelY);
  });

  it('ft_1_30.AC10 with the short gap a hand-shift arrow of the bottom staff stands clear of both hands\' notes and names', () => {
    const l = short(evening);
    const S = l.staffSpace;
    const bass = l.notes.filter((n) => n.staff === 1 && evening.notes[n.index]!.midi === 55); // the chords' G
    const places = shiftPlaces(l, new Map(bass.map((n) => [n.index, 'up' as const])));
    expect(places).toHaveLength(bass.length);
    for (const p of places) {
      const box = { x1: p.x - 0.9 * S, x2: p.x + 0.9 * S, y1: p.y - 0.4 * S, y2: p.y + 0.4 * S };
      for (const n of l.notes.filter((m) => m.system === p.system)) {
        expect(hit(box, headOf(n)), `bar ${n.bar + 1}`).toBe(false);
        if (n.label !== '') expect(hit(box, nameOf(n, S)), `bar ${n.bar + 1} ${n.label}`).toBe(false);
      }
    }
  });
});
