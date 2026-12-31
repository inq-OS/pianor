// Covers core_09.AC79: staccato, accent and fermata are read, played, judged, drawn and written back.
import { describe, expect, it } from 'vitest';
import { abilityGrade } from '../autoplay/grades';
import { playPiece } from '../autoplay/run';
import { sweep } from '../autoplay/sweep';
import { chartToAbc } from '../import/toAbc';
import { TempoMode } from '../judge/tempo';
import type { NoteEvent } from '../judge/types';
import { layoutStaff } from '../layout/staff';
import { compilePiece } from '../piece/compile';
import { parseAbc } from '../piece/abc';
import { Transport } from '../transport';
import { ARTICULATION_PLAYBACK } from './articulations';
import { fermataHolds } from './fermata';
import { PLAYBACK_VELOCITY, playbackNotes } from './playback';
import { tickToMs } from './time';

const META = JSON.stringify({ id: 'x', title: 'X', level: 3, status: 'draft', hands: ['RH'], phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } });
const META2 = META.replace('["RH"]', '["RH","LH"]');
const chartOf = (body: string, head = 'L:1/4\nQ:1/4=120') => {
  const { chart, diagnostics } = compilePiece({ abc: `X:1\nM:4/4\n${head}\nK:C\n${body}\n`, meta: META });
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};
const errorsOf = (body: string) => parseAbc(`X:1\nM:4/4\nL:1/4\nK:C\n${body}\n`).diagnostics.filter((d) => d.severity === 'error').map((d) => d.message);

describe('articulations in ABC (core_09.AC79)', () => {
  it('core_09.AC79 reads "." and !staccato! as staccato, !>! and !accent! as an accent, !fermata! as a fermata, every note of a chord carrying them', () => {
    const chart = chartOf('.C !staccato!D !>!E !accent!F | !fermata![CEG]4 |]');
    expect(chart.notes.map((n) => n.articulations ?? [])).toEqual([['staccato'], ['staccato'], ['accent'], ['accent'], ['fermata'], ['fermata'], ['fermata']]);
  });

  it('core_09.AC79 keeps two marks on one note in a fixed order, whatever order they are written in', () => {
    expect(chartOf('!>!.C D E F |]').notes[0]!.articulations).toEqual(['staccato', 'accent']);
  });

  it('core_09.AC79 refuses a mark on a rest, a mark with no note after it, and one mark twice', () => {
    expect(errorsOf('.z D E F |]')).toEqual([expect.stringContaining('cannot go on a rest')]);
    expect(errorsOf('C D E F .|]')).toEqual([expect.stringContaining('needs a note after it')]);
    expect(errorsOf('..C D E F |]')).toEqual([expect.stringContaining('one staccato')]);
  });

  it('core_09.AC79 refuses a mark on the second note of a tie, and reads one before a grace note as the main note\'s', () => {
    expect(errorsOf('C2- .C2 |]')).toEqual([expect.stringContaining('second note of a tie')]);
    expect(chartOf('.{B}c d e f |]').notes[0]!.articulations).toEqual(['staccato']);
  });

  it('core_09.AC79 a mark on a chord that holds one key over a tie and strikes another goes on the struck key alone (Bartók, For Children, book 1 No. 23)', () => {
    const chart = chartOf('C2- .[CE]2 | D4 |]');
    expect(chart.notes.map((n) => [n.spelling.step, n.tieNext ?? false, n.articulations ?? []])).toEqual([['C', true, []], ['C', false, []], ['E', false, ['staccato']], ['D', false, []]]);
    expect(errorsOf('[CE]2- .[CE]2 | D4 |]')).toEqual([expect.stringContaining('second note of a tie')]);
  });

  it.each([['e4- | .[ce]2 z2 |]', 76], ['C4- | .[CE]2 z2 |]', 60]])('core_09.AC79 draws the mark of a partly held chord as if every key were struck: %s', (body, held) => {
    const chart = chartOf(body);
    const struck = { ...chart, notes: chart.notes.map((n) => (n.tick === 1920 ? { ...n, articulations: ['staccato' as const] } : n)) };
    expect(chart.notes.find((n) => n.tick === 1920 && n.midi === held)!.articulations).toBeUndefined();
    const options = { viewport: { width: 1366, height: 600 } };
    const drawn = layoutStaff(chart, options).articulations;
    expect(drawn).toHaveLength(1);
    expect(drawn).toEqual(layoutStaff(struck, options).articulations);
  });

  it('core_09.AC113 a fermata alone may stand on the second note of a tie, and the beat stops at the end of that note (Bartók, For Children, book 1 No. 8)', () => {
    const chart = chartOf('C2 D2- | !fermata!D4 |]');
    expect(chart.notes.map((n) => [n.tieNext ?? false, n.articulations ?? []])).toEqual([[false, []], [true, []], [false, ['fermata']]]);
    expect(fermataHolds(chart).map((h) => h.tick)).toEqual([3840]);
    expect(errorsOf('C2- !fermata!!>!C2 |]')).toEqual([expect.stringContaining('second note of a tie')]);
  });

  it('core_09.AC79 still reads ".(" as a refused dotted slur, not as a staccato', () => {
    expect(errorsOf('.(C D) E F |]')).toEqual([expect.stringContaining('dotted slur')]);
  });
});

describe('articulations in playback and judging (core_09.AC79)', () => {
  it('core_09.AC79 sounds a staccato note for half its length and an accented note louder', () => {
    const chart = chartOf('.C !>!D E F |]');
    const [c, d, e] = playbackNotes(chart);
    const quarterMs = tickToMs(chart.tempoMap, 480, chart.ppq);
    expect(c!.endMs - c!.startMs).toBeCloseTo(quarterMs * ARTICULATION_PLAYBACK.staccatoShare);
    expect(c!.velocity).toBe(PLAYBACK_VELOCITY);
    expect(d!.velocity).toBe(PLAYBACK_VELOCITY + ARTICULATION_PLAYBACK.accentVelocity);
    expect(e!.endMs - e!.startMs).toBeCloseTo(quarterMs);
  });

  it('core_09.AC79 sounds a tied staccato note through the tie and half of its last note', () => {
    const chart = chartOf('.C2- C2 | D4 |]');
    const [c] = playbackNotes(chart);
    const quarterMs = tickToMs(chart.tempoMap, 480, chart.ppq);
    expect(c!.endMs - c!.startMs).toBeCloseTo(2 * quarterMs + 2 * quarterMs * ARTICULATION_PLAYBACK.staccatoShare);
  });

  it('core_09.AC79 counts a staccato note held in full in Tempo mode once held for the half it sounds, and a held one as full too', () => {
    const chart = chartOf('.C2 C2 | C4 |]');
    const press = (offMs: number) => {
      const transport = new Transport(chart, { countInBars: 0 });
      const mode = new TempoMode(chart, transport);
      transport.start(0);
      const ev = (kind: 'on' | 'off', timeMs: number): NoteEvent => ({ kind, midi: 60, velocity: 80, timeMs, source: 'test' });
      mode.handle(ev('on', 0));
      mode.handle(ev('off', offMs));
      return mode.getState().timings![0];
    };
    // a half note at 120 is 1000 ms; its staccato sounds 500 ms
    expect(press(490)).toMatchObject({ hold: 100, score: 100 });
    expect(press(990)).toMatchObject({ hold: 100, score: 100 });
    expect(press(100)!.hold).toBeLessThan(100);
  });

  it('core_09.AC79 lets the auto-player play marked notes in both hands in Wait and Tempo mode with no finding', () => {
    const abc = ['X:1', 'M:4/4', 'L:1/8', 'Q:1/4=100', 'K:C', 'V:RH clef=treble', 'V:LH clef=bass',
      'V:RH', '.c.d.e.f !>!g2 g2 | !>![ce]2 .d2 !fermata!c4 |]', 'V:LH', '.C,2 .G,,2 !>!C,4 | G,,4 !fermata!C,4 |]'].join('\n');
    const { chart, diagnostics } = compilePiece({ abc, meta: META2 });
    if (!chart) throw new Error(JSON.stringify(diagnostics));
    const report = sweep([{ id: 'marks', chart }], { runs: 4, seed: 1 });
    // the grade order and XP findings need many runs and many pieces: this test looks at play findings only
    expect(report.findings.filter((f) => f.kind !== 'order' && f.kind !== 'xp')).toEqual([]);
    const run = playPiece(chart, abilityGrade(5), { seed: 1, mode: 'tempo' });
    const done = run.events.find((e) => e.type === 'PieceCompleted');
    expect(done && done.type === 'PieceCompleted' ? done.result.timing?.holds : null).toMatchObject({ short: 0 });
  });
});

describe('articulations on the staff (core_09.AC79)', () => {
  const VIEWPORT = { width: 1366, height: 768 };

  it('core_09.AC79 puts a staccato dot and an accent at the head away from the stem, the dot nearest, and a fermata over the staff', () => {
    // C5 has its stem down: the marks go over the head; E4 has its stem up: under it
    const chart = chartOf("!>!.c !>!.E !fermata!G2 |]");
    const layout = layoutStaff(chart, { viewport: VIEWPORT });
    const marks = layout.articulations!;
    const head = (i: number) => layout.notes.find((n) => n.index === i)!;
    const [dotHigh, accentHigh, dotLow, accentLow, fermata] = marks;
    expect(marks.map((m) => [m.note, m.kind])).toEqual([[0, 'staccato'], [0, 'accent'], [1, 'staccato'], [1, 'accent'], [2, 'fermata']]);
    expect(dotHigh!.y).toBeLessThan(head(0).y);
    expect(accentHigh!.y).toBeLessThan(dotHigh!.y);
    expect(dotLow!.y).toBeGreaterThan(head(1).y);
    expect(accentLow!.y).toBeGreaterThan(dotLow!.y);
    const staff = layout.systems[fermata!.system]!.staves[fermata!.staff]!;
    expect(fermata!.y + fermata!.height / 2).toBeLessThan(staff.topLineY);
  });

  it('core_09.AC79 no staff line runs through a staccato dot, whether its head stands on a line or in a space', () => {
    const layout = layoutStaff(chartOf('.E .F .G .A | .B .c .d .e | .f .g .C .D |]'), { viewport: VIEWPORT }), S = layout.staffSpace;
    for (const dot of layout.articulations!) {
      const head = layout.notes.find((n) => n.index === dot.note)!, staff = layout.systems[dot.system]!.staves[dot.staff]!;
      for (let line = 0; line < 5; line++) expect(Math.abs(staff.topLineY + line * S - dot.y), `note ${dot.note}, line ${line}`).toBeGreaterThan(dot.height / 2);
      expect(Math.abs(dot.y - head.y) / S).toBeGreaterThan(0.95);
      expect(Math.abs(dot.y - head.y) / S).toBeLessThan(1.55);
    }
  });

  it('core_09.AC79 draws a chord\'s marks once, beyond its outer head', () => {
    const chart = chartOf('.[CEG] D E F |]');
    const layout = layoutStaff(chart, { viewport: VIEWPORT });
    expect(layout.articulations).toHaveLength(1);
    const lowest = Math.max(...layout.notes.filter((n) => n.index <= 2).map((n) => n.y));
    expect(layout.articulations![0]!.y).toBeGreaterThan(lowest);
  });

  it('core_09.AC79 leaves the layout without marks when no note has any', () => {
    expect(layoutStaff(chartOf('C D E F |]'), { viewport: VIEWPORT }).articulations).toBeUndefined();
  });
});

describe('articulations written back (core_09.AC79)', () => {
  it('core_09.AC79 writes every mark back so the piece reads the same again', () => {
    const chart = chartOf('.C !>!D !fermata![EG] !>!.F |]');
    const written = chartToAbc(chart);
    if (!written.ok) throw new Error(written.reason);
    const again = compilePiece({ abc: written.abc, meta: META });
    expect(again.chart?.notes.map((n) => n.articulations ?? [])).toEqual(chart.notes.map((n) => n.articulations ?? []));
  });
});
