import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { partnerChart } from '../backing/accompany';
import { sliceChart } from '../chart/section';
import { chartToAbc } from '../import/toAbc';
import { musicXmlToChart } from '../import/musicxml';
import { layoutStaff } from './staff';
import { slurPoints } from './preview';

const EIGHTHS = { length: '1/8' };
const VIEW = { width: 1600, height: 900 };
const falling = 'V:RH\n!across(!fedc BAGF | C4 z4 |]\nV:LH\nC,8 | !across)!C,8 |]\n';
const rising = 'V:RH\nz4 cdef | g8 |]\nV:LH\n!across(!C,D,E,F, G,2 z2 | C,8 |]\n'.replace('| g8', '| !across)!g8');

describe('a slur from one hand to the other (core_09.AC126)', () => {
  it('core_09.AC126 is a direction of the hand it starts in, to the other hand\'s note, and is written back the same', () => {
    const chart = chartFromAbc(falling, EIGHTHS);
    expect(chart.directions).toEqual([{ track: 'rh', kind: 'handSlur', startTick: 0, endTick: 1920 }]);
    expect(chartFromAbc(rising, EIGHTHS).directions).toEqual([{ track: 'lh', kind: 'handSlur', startTick: 0, endTick: 1920 }]);
    const out = chartToAbc(chart);
    expect(out).toMatchObject({ ok: true, warnings: [] });
    expect(out.ok && out.abc).toContain('!across(!f');
  });

  it('core_09.AC126 is refused inside one hand, over another one, away from a note and with one end only', () => {
    const fails = (abc: string, say: RegExp) => expect(() => chartFromAbc(abc, EIGHTHS)).toThrow(say);
    fails('V:RH\n!across(!fedc !across)!BAGF |]\nV:LH\nC,8 |]\n', /ends in the other hand/);
    fails('V:RH\n!across(!fedc BAGF |]\nV:LH\nC,8 |]\n', /has no end/);
    fails('V:RH\nfedc BAGF |]\nV:LH\n!across)!C,8 |]\n', /has no start/);
    fails('V:RH\n!across(!f!across(!edc BAGF | c8 |]\nV:LH\nC,8 | !across)!C,8 |]\n', /must end before the next/);
    fails('V:RH\n!across(!z4 BAGF | c8 |]\nV:LH\nC,8 | !across)!C,8 |]\n', /starts and ends on a note/);
  });

  it('core_09.AC126 is drawn from the first note to the last, over every note on its way, in both directions', () => {
    for (const [abc, upper] of [[falling, 0], [rising, 1]] as const) {
      const chart = chartFromAbc(abc, EIGHTHS), layout = layoutStaff(chart, { viewport: VIEW }), [slur] = layout.handSlurs!;
      expect(layout.handSlurs).toHaveLength(1);
      const [from, to] = [slur!.from, slur!.to].map((i) => layout.notes.find((n) => n.index === i)!);
      expect([from!.staff, to!.staff]).toEqual(upper === 0 ? [0, 1] : [1, 0]);
      const points = slurPoints(slur!);
      for (const n of layout.notes.filter((g) => g.x > from!.x + 1 && g.x < to!.x - 1 && g.staff === from!.staff)) {
        const at = points.findIndex((p) => p.x >= n.x);
        expect(points[at]!.y).toBeLessThan(n.y);
      }
    }
  });

  it('core_09.AC126 over a line break is drawn in a part on each line', () => {
    const chart = chartFromAbc(`V:RH\n!across(!fedc BAGF | ${'cdef gfed | '.repeat(11)}C4 z4 |]\nV:LH\n${'C,8 | '.repeat(12)}!across)!C,8 |]\n`, EIGHTHS);
    const layout = layoutStaff(chart, { viewport: { width: 900, height: 900 } }), parts = layout.handSlurs!;
    expect(parts.length).toBeGreaterThan(1);
    expect(parts[0]).toMatchObject({ from: 0, staff: 0 });
    expect(parts[0]!.to).toBeNull();
    expect(parts.at(-1)!.from).toBeNull();
    expect(parts.map((p) => p.system)).toEqual(parts.map((_, i) => i));
  });
});

describe('a breath mark (core_09.AC127)', () => {
  const abc = 'V:RH\nc2 !breath!d2 e4 | f4 !breath!g4 | c8 |]\nV:LH\nC,8 | C,8 | C,8 |]\n';

  it('core_09.AC127 stands after its note, over the staff, before the next note or the bar line, and is written back the same', () => {
    const chart = chartFromAbc(abc, EIGHTHS), layout = layoutStaff(chart, { viewport: VIEW }), [inBar, atLine] = layout.breaths!;
    expect(chart.directions).toEqual([{ track: 'rh', kind: 'breath', startTick: 480, endTick: 960 }, { track: 'rh', kind: 'breath', startTick: 2880, endTick: 3840 }]);
    const note = (tick: number) => layout.notes.find((n) => n.staff === 0 && chart.notes[n.index]!.tick === tick)!;
    expect(inBar!.x).toBeGreaterThan(note(480).x);
    expect(inBar!.x).toBeLessThan(note(960).x);
    expect(inBar!.y).toBeLessThan(layout.systems[0]!.staves[0]!.topLineY);
    expect(atLine!.x).toBeLessThan(layout.bars[1]!.x + layout.bars[1]!.width);
    const out = chartToAbc(chart);
    expect(out.ok && out.abc).toContain('!breath!d2');
  });

  it('core_09.AC127 stands before the small notes that lead into the next note', () => {
    const layout = layoutStaff(chartFromAbc('V:RH\nc4 !breath!d2 {AB}[Ec]2 |]\n', EIGHTHS), { viewport: VIEW });
    expect(layout.breaths![0]!.x).toBeLessThan(Math.min(...layout.graces.map((g) => g.left)));
  });

  it('core_09.AC127 stands before an accidental, and ends where a note of a triplet ends', () => {
    const signed = layoutStaff(chartFromAbc('V:RH\nc4 !breath!d2 ^g2 |]\n', EIGHTHS), { viewport: VIEW });
    expect(signed.breaths![0]!.x).toBeLessThan(Math.min(...signed.notes.flatMap((n) => n.accidentalLeft ?? [])));
    for (const bar of ['(3cd!breath!e f2 g4', 'c6 (3cd!breath!e']) {
      const chart = chartFromAbc(`V:RH\n${bar} |]\n`, EIGHTHS), note = chart.notes.find((n) => n.spelling.step === 'E')!;
      expect(chart.directions).toMatchObject([{ kind: 'breath', startTick: note.tick, endTick: note.tick + note.dur }]);
    }
  });

  it('core_09.AC127 is refused before a rest and with no note after it', () => {
    expect(() => chartFromAbc('V:RH\nc4 !breath!z4 |]\n', EIGHTHS)).toThrow(/not a rest/);
    expect(() => chartFromAbc('V:RH\nc8 !breath!|]\n', EIGHTHS)).toThrow(/needs a note after it/);
  });
});

describe('part of a piece', () => {
  it('core_09.AC126 leaves the slur out where another left hand is written under the tune', () => {
    const chart = chartFromAbc('V:RH\n!across(!"C"c8 | "C"c8 |]\nV:LH\nC,8 | !across)!C,8 |]\n', EIGHTHS);
    expect(chart.directions!.some((d) => d.kind === 'handSlur')).toBe(true);
    expect(partnerChart(chart, null, 0)!.directions!.filter((d) => d.kind === 'handSlur')).toEqual([]);
  });

  it('core_09.AC126 keeps a slur between the hands whole or not at all, as its ends must be notes', () => {
    const chart = chartFromAbc('V:RH\n!across(!c8 | c8 | c8 |]\nV:LH\nC,8 | !across)!C,8 | C,8 |]\n', EIGHTHS);
    const slurs = (first: number, last: number) => (sliceChart(chart, first, last).directions ?? []).length;
    expect([slurs(0, 1), slurs(0, 0), slurs(1, 2)]).toEqual([1, 0, 0]);
  });
});

describe('the two signs in MusicXML', () => {
  it('core_09.AC126, core_09.AC127 come in: a slur from one staff to the other, and a breath mark', () => {
    const note = (step: string, octave: number, staff: number, notations = '') => `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>2</duration><voice>${staff}</voice><type>half</type><staff>${staff}</staff>${notations}</note>`;
    const xml = `<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>${note('G', 4, 1, '<notations><slur type="start" number="1"/><articulations><breath-mark/></articulations></notations>')}${note('E', 4, 1)}<backup><duration>4</duration></backup>${note('C', 3, 2)}${note('G', 2, 2, '<notations><slur type="stop" number="1"/></notations>')}</measure></part></score-partwise>`;
    const made = musicXmlToChart(xml, 'two-signs');
    expect(made.ok && made.chart.directions?.map(({ kind, startTick, endTick }) => [kind, startTick, endTick])).toEqual([['handSlur', 0, 960], ['breath', 0, 960]]);
  });
});
