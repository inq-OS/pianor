// Covers core_09.AC91, core_09.AC92: the signs that send the player around a piece are read, drawn, played and written back.
import { describe, expect, it } from 'vitest';
import { passageChart } from '../difficulty';
import { fromChart } from '../editor/fromChart';
import { musicXmlToChart } from '../import/musicxml';
import { chartToAbc } from '../import/toAbc';
import { layoutStaff } from '../layout/staff';
import type { StaffLayoutOptions } from '../layout/staffTypes';
import { once } from '../learn/fourBars';
import { compilePiece } from '../piece/compile';
import { songChart } from '../song/songChart';
import type { Song } from '../song/schema';
import { bpmAt } from './words';
import { unrollRepeats, writtenTick, writtenView } from './repeats';
import { ABC_ROAD_SIGNS, ROAD_SIGNS, abcRoadSign, playedRanges } from './roadMap';
import type { Chart } from './schema';
import { sliceChart } from './section';

const meta = (hands: string[]) => JSON.stringify({ id: 'x', title: 'X', level: 3, status: 'draft', hands, phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } });
const head = 'X:1\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\n';
const compile = (abc: string, hands: string[] = ['RH']) => compilePiece({ abc, meta: meta(hands) });
const made = ({ chart, diagnostics }: ReturnType<typeof compile>): Chart => {
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};
const chartOf = (body: string) => made(compile(`${head}${body}\n`));
const errorsOf = (body: string) => compile(`${head}${body}\n`).diagnostics.filter((d) => d.severity === 'error').map((d) => d.message).join('; ');
/** The written bars in the order they are played, from 1. */
const played = (chart: Chart) => unrollRepeats(chart).writtenBar.map((b) => b + 1).join(' ');
const staffOf = (chart: Chart, options: Partial<StaffLayoutOptions> = {}) => layoutStaff(chart, { viewport: { width: 1920, height: 1080 }, ...options });

describe('the signs of the road (core_09.AC91, AC92)', () => {
  it.each([
    ['D.C. al Fine', 'C4 | D4 !fine! | E4 | F4 !D.C.alfine! |]', '1 2 3 4 1 2'],
    ['a plain D.C. to the end', 'C4 | D4 !D.C.! |]', '1 2 1 2'],
    ['a plain D.C. to a Fine', 'C4 !fine! | D4 !dacapo! |]', '1 2 1'],
    ['D.S. al Fine', 'C4 | !segno! D4 | E4 !fine! | F4 !D.S.alfine! |]', '1 2 3 4 2 3'],
    ['D.S. al Coda', 'C4 | !segno! D4 !dacoda! | E4 !D.S.alcoda! | !coda! F4 | G4 |]', '1 2 3 2 4 5'],
    ['D.C. al Coda', 'C4 !dacoda! | D4 !D.C.alcoda! | !coda! E4 |]', '1 2 1 3'],
    ['a segno and a To Coda in one bar', 'C4 | !segno! D4 !dacoda! !D.S.! | !coda! E4 |]', ''],
    ['repeats once after the D.C.', '|: C4 | D4 :| |: E4 !fine! :| F4 !D.C.alfine! |]', '1 2 1 2 3 3 4 1 2 3'],
    ['the second ending after the D.C.', '|: C4 |1 D4 :|2 E4 !fine! || F4 !D.C.alfine! |]', '1 2 1 3 4 1 3'],
    ['a D.C. at the end of a repeat', 'C4 !fine! |: D4 !D.C.alfine! :|', '1 2 2 1'],
    ['a repeat in the coda', 'C4 !dacoda! | D4 !D.C.alcoda! |: !coda! E4 :|', '1 2 1 3 3'],
    ['a D.S. to the second ending', '|: C4 |1 D4 :|2 !segno! E4 || F4 !D.S.! |]', '1 2 1 3 4 3 4'],
  ])('core_09.AC92 plays %s', (_, body, order) => {
    if (order === '') expect(errorsOf(body)).toContain('must stand after the signs');
    else expect(played(chartOf(body))).toBe(order);
  });

  it('core_09.AC92 a whole last bar that ends with the pick-up goes back to the first full bar, one that ends otherwise to the pick-up', () => {
    const bars = [0, 480, 2400, 4320].map((startTick, index) => ({ index, startTick, endTick: index === 0 ? 480 : startTick + 1920 }));
    const back = (last: string, endTick = 6240) => {
      const { notes } = chartOf(`G ${last} z2 |]`), [pickup, end] = notes as [Chart['notes'][number], Chart['notes'][number]];
      const whole = bars.map((b) => (b.index === 3 ? { ...b, endTick } : b));
      return playedRanges({ bars: whole, notes: [pickup, { ...end, tick: endTick - 480 }], repeats: [], roadMap: [{ sign: 'fine', bar: 2 }, { sign: 'D.C. al Fine', bar: 3 }] }).at(-1);
    };
    expect(back('G')).toEqual([1, 2]);
    expect(back('c')).toEqual([0, 2]);
    expect(back('G', 5760)).toEqual([0, 2]);
  });

  it('core_09.AC92 the notes, the tempo and the key go back with the player, and a tie does not cross the jump', () => {
    const chart = chartOf('C2 D2 | E4 !fine! |\nQ:1/4=60\nK:G\nF4- | F4 !D.C.alfine! |]'), play = unrollRepeats(chart);
    expect(play.chart.notes.map((n) => [n.midi, n.tick])).toEqual([[60, 0], [62, 960], [64, 1920], [66, 3840], [66, 5760], [60, 7680], [62, 8640], [64, 9600]]);
    expect(play.chart.tempoMap.map((t) => [t.tick, t.bpm])).toEqual([[0, 100], [3840, 60], [7680, 100]]);
    expect(play.chart.keyMap.map((k) => [k.tick, k.fifths])).toEqual([[0, 0], [3840, 1], [7680, 0]]);
    expect(play.chart.roadMap).toBeUndefined();
    expect(writtenTick(play, 7680 + 480)).toBe(480);
    // on the way back the first bars are fresh, the bars after the Fine stay played
    expect(writtenView(play, chart.notes.length, 5)).toEqual([5, 6, 7, 3, 4]);
  });

  it('core_09.AC92 the coda starts in the tempo at the To Coda, whatever slows before the jump', () => {
    const { chart } = unrollRepeats(chartOf('C4 !dacoda! | "^rit."D4 !D.C.alcoda! | !coda! E4 | F4 |]'));
    expect(bpmAt(chart.tempoMap, 2 * 1920 - 1)).toBeLessThan(80);
    expect([2, 3, 4].map((bar) => bpmAt(chart.tempoMap, bar * 1920))).toEqual([100, 100, 100]);
  });

  it.each([
    ['C4 | D4 !D.S.! |]', 'needs a segno'],
    ['C4 | D4 !D.C.alfine! |]', 'needs a Fine'],
    ['C4 | D4 !D.C.alcoda! |]', 'needs a To Coda and a coda'],
    ['C4 !fine! | D4 |]', 'takes one D.C. or D.S.'],
    ['C4 !D.C.! | D4 !D.C.! |]', 'takes one D.C. or D.S.'],
    ['!segno! C4 | D4 !D.C.! |]', 'a segno needs a D.S.'],
    ['C4 | D4 !D.C.! | E4 |]', 'at the end of the piece'],
    ['C4 !dacoda! | D4 !D.C.alcoda! | E4 | !coda! F4 |]', 'right after the bar'],
    ['C4 | |: D4 !D.C.alcoda! | !coda! E4 :|', 'go together'],
    ['C4 !dacoda! |: D4 !D.C.alcoda! | !coda! E4 :|', 'inside a repeat'],
    ['|: C4 |1 D4 !fine! :|2 E4 || F4 !D.C.alfine! |]', 'a first ending is not played again'],
    ['C4 | D2 !segno! D2 | E4 !D.S.! |]', 'right after the bar line'],
    ['C4 | D2 !fine! D2 | E4 !D.C.! |]', 'right before the bar line'],
    ['C4 | D2 !fine!\nE2 | F4 !D.C.! |]', 'right before the bar line'],
    ['C4 | !fine! D4 | E4 !D.C.! |]', 'right before the bar line'],
  ])('core_09.AC91 refuses %s', (body, why) => {
    expect(errorsOf(body)).toContain(why);
  });

  it('core_09.AC91 one hand is enough for a sign, and written in both it is one', () => {
    const both = (rh: string, lh: string) => made(compile(`${head}V:RH clef=treble\n${rh}\nV:LH clef=bass\n${lh}\n`, ['RH', 'LH'])).roadMap;
    const map = [{ sign: 'fine', bar: 0 }, { sign: 'D.C. al Fine', bar: 1 }];
    expect(both('C4 !fine! | D4 !D.C.alfine! |]', 'C,4 | D,4 |]')).toEqual(map);
    expect(both('C4 !fine! | D4 !D.C.alfine! |]', 'C,4 !fine! | D,4 !D.C.alfine! |]')).toEqual(map);
    expect(chartOf('C4 | D4 |]')).not.toHaveProperty('roadMap');
  });

  it('core_09.AC92 a section, a passage and mixed bars play straight through; the whole piece keeps its signs', () => {
    const chart = chartOf('C4 | D4 !fine! | E4 | F4 !D.C.alfine! |]');
    expect(sliceChart(chart, 0, 3).roadMap).toEqual(chart.roadMap);
    expect(played(sliceChart(chart, 1, 3))).toBe('1 2 3');
    expect(played(once(chart))).toBe('1 2 3 4');
    expect(played(passageChart(chart, [{ first: 0, last: 3 }, { first: 0, last: 1 }]))).toBe('1 2 3 4 5 6');
  });

  it('core_09.AC92 a song of one part keeps its D.C.; joined with others each part plays once', () => {
    const chart = chartOf('C4 !fine! | D4 !D.C.alfine! |]');
    const song = (count: number) => ({ id: 's', title: 'S', contentVersion: 1, nodes: Array.from({ length: count }, (_, i) => ({ kind: 'piece', id: `p${i}`, piece: 'x' })) }) as unknown as Song;
    expect(played(songChart(song(1), () => chart)!.chart)).toBe('1 2 1');
    expect(played(songChart(song(2), () => chart)!.chart)).toBe('1 2 3 4');
  });

  it.each([
    ['long bars', 'C D E F | !segno! "^dolce"G A B "^a tempo"c !dacoda! | "^cantabile"B A "^leggiero"G F !D.S.alcoda! | !coda! C4 |]', 1.6],
    // the words are narrowed, and still the coda has to leave the end of a D.S. that is wider than its bar
    ['short bars', 'C4 | !segno! D4 !dacoda! | E4 !D.S.alcoda! | !coda! F4 | G4 | A4 | B4 | c4 |]', 2.8],
  ])('core_09.AC91 draws each sign over its bar line, clear of the others and of the words, in %s', (_, body, coda) => {
    for (const width of [1920, 1280, 900]) {
      const layout = staffOf(chartOf(body), { viewport: { width, height: 720 } }), S = layout.staffSpace, road = layout.road!;
      expect(road.map((w) => [w.sign, w.text, w.glyph])).toEqual([['segno', '', 'segno'], ['toCoda', 'To Coda', 'coda'], ['D.S. al Coda', 'D.S. al Coda', undefined], ['coda', '', 'coda']]);
      const off = (i: number, line: number, part: 0.5 | 1) => Math.abs(road[i]!.x + road[i]!.width * part - line) / S;
      const bar = (i: number) => layout.bars[i]!, end = (i: number) => bar(i).x + bar(i).width;
      expect(off(0, bar(1).x, 0.5), `segno, ${width}`).toBeLessThan(0.1);
      expect(off(1, end(1), 1), `To Coda, ${width}`).toBeLessThan(1.6);
      expect(off(2, end(2), 1), `D.S., ${width}`).toBeLessThan(2.3);
      expect(off(3, bar(3).x, 0.5), `coda, ${width}`).toBeLessThan(bar(2).system === bar(3).system ? coda + 1 : 0.1);
      road.forEach((w, i) => {
        const system = layout.systems[w.system]!, before = road[i - 1];
        expect(w.x).toBeGreaterThanOrEqual(system.left - 0.01);
        expect(w.x + w.width).toBeLessThanOrEqual(system.right + 0.01);
        if (before?.system === w.system) expect(w.x).toBeGreaterThanOrEqual(before.x + before.width + 0.49 * S);
        for (const word of layout.words ?? []) if (word.system === w.system) expect(word.y - w.y).toBeGreaterThan(1.5 * S);
      });
    }
  });

  it('core_09.AC91 words keep their size beside a Fine, and a piece with no signs keeps no row for them', () => {
    const body = (fine: string, jump: string) => `C2 D2 | E2 F2 ${fine}| "^leggiero"G2 A2 | "^a tempo"B2 A2 ${jump}|]`;
    const widths = (text: string) => staffOf(chartOf(text), { viewport: { width: 900, height: 720 } });
    const [signed, plain] = [widths(body('!fine! ', '!D.C.alfine! ')), widths(body('', ''))];
    expect(signed.words!.map((w) => w.width / signed.staffSpace)).toEqual(plain.words!.map((w) => w.width / plain.staffSpace));
    expect([plain.road, plain.systems[0]!.road]).toEqual([undefined, undefined]);
  });

  it('core_09.AC91 a double bar line closes the bar of the Fine and of a D.C. before the coda', () => {
    const kinds = (body: string) => staffOf(chartOf(body)).barlines.filter((b) => b.kind !== 'start').map((b) => b.kind);
    expect(kinds('C4 | D4 !fine! | E4 !D.C.alfine! |]')).toEqual(['single', 'double', 'final']);
    expect(kinds('C4 !dacoda! | D4 !D.C.alcoda! | !coda! E4 |]')).toEqual(['single', 'double', 'final']);
  });

  it('core_09.AC91 written back as ABC the signs come back, beside rests and a second voice too', () => {
    for (const body of ['z4 | !segno! z4 !dacoda! | E4 !D.S.alcoda! | !coda! F4 |]', '!segno! C4 & E,4 !fine! | D4 & F,4 !D.S.alfine! |]']) {
      const chart = chartOf(body), written = chartToAbc(chart);
      if (!written.ok) throw new Error(written.reason);
      const again = made(compile(written.abc));
      expect([again.roadMap, again.notes.length]).toEqual([chart.roadMap, chart.notes.length]);
    }
    for (const sign of ROAD_SIGNS) expect(ABC_ROAD_SIGNS[abcRoadSign(sign).replaceAll('!', '')]).toBe(sign);
  });
});

describe('a sign of the road inside a bar, before the pick-up of the next part (core_09.AC115)', () => {
  const minuet = 'G | C4 | D3 !fine! E | F4 | G3 !D.C.alfine! |]';

  it('core_09.AC115 goes back to the pick-up from the last bar and ends at the Fine inside its bar', () => {
    const chart = chartOf(minuet), play = unrollRepeats(chart);
    expect(chart.roadMap).toEqual([{ sign: 'fine', bar: 2, upbeat: 480 }, { sign: 'D.C. al Fine', bar: 4 }]);
    expect(play.chart.notes.map((n) => [n.midi, n.tick])).toEqual([[67, 0], [60, 480], [62, 2400], [64, 3840], [65, 4320], [67, 6240], [67, 7680], [60, 8160], [62, 10080]]);
    expect(play.chart.notes.map((n) => n.bar)).toEqual([0, 1, 2, 2, 3, 4, 5, 6, 7]);
    // nothing sounds after the Fine: the bar ends there
    expect(play.chart.bars.at(-1)).toEqual({ index: 7, startTick: 10080, endTick: 11520 });
    expect(writtenTick(play, 7680 + 480)).toBe(480);
  });

  it('core_09.AC115 a D.S. goes back to a segno before the pick-up of its part', () => {
    const { chart } = unrollRepeats(chartOf('G | C4 | D3 !segno! E | F3 !fine! A | G3 !D.S.alfine! |]'));
    expect(chart.notes.map((n) => n.midi)).toEqual([67, 60, 62, 64, 65, 69, 67, 64, 65]);
    // the short last bar and the pick-up after the jump make one whole bar
    expect(chart.notes[7]!.tick - chart.notes[6]!.tick).toBe(1440);
  });

  it('core_09.AC115 leaves for the coda from inside a bar, in the tempo it left in', () => {
    const { chart } = unrollRepeats(chartOf('G | C3 !dacoda! D | "^rit."E3 !D.C.alcoda! !coda! F | A3 |]'));
    expect(chart.notes.map((n) => n.midi)).toEqual([67, 60, 62, 64, 67, 60, 65, 69]);
    expect(bpmAt(chart.tempoMap, chart.notes[6]!.tick)).toBe(100);
  });

  it('core_09.AC115 plays each repeat once after the jump, and a rest under the sign ends with it', () => {
    const both = made(compile(`${head}V:RH clef=treble\nG |: C4 | D3 !fine! E | F4 :| G3 !D.C.alfine! |]\nV:LH clef=bass\nz |: C,4 | z4 | F,4 :| G,3 |]\n`, ['RH', 'LH']));
    const { chart } = unrollRepeats(both);
    expect(chart.notes.filter((n) => n.track === chart.tracks[0]!.id).map((n) => n.midi)).toEqual([67, 60, 62, 64, 65, 60, 62, 64, 65, 67, 67, 60, 62]);
    const last = chart.rests.at(-1)!, end = chart.bars.at(-1)!.endTick;
    expect([last.dur, last.tick + last.dur]).toEqual([1440, end]);
  });

  it.each([
    ['C4 | D3 !fine! E | F4 !D.C.alfine! |]', 'right before the bar line'],
    ['G | C4 | D2 !fine! E2 | F4 | G3 !D.C.alfine! |]', 'right before the bar line'],
    ['G | C4 | D3 !segno! E | F4 !D.S.alcoda! !dacoda! | !coda! G3 |]', 'must stand after the signs'],
    ['G | C4 !dacoda! | D3 !D.C.alcoda! !coda! E | G3 |]', 'make no whole bar'],
  ])('core_09.AC115 refuses %s', (body, why) => {
    expect(errorsOf(body)).toContain(why);
  });

  it('core_09.AC115 refuses a note of the other hand that sounds over the sign', () => {
    const { diagnostics } = compile(`${head}V:RH clef=treble\nG | C4 | D3 !fine! E | F4 | G3 !D.C.alfine! |]\nV:LH clef=bass\nz | C,4 | D,4 | F,4 | G,3 |]\n`, ['RH', 'LH']);
    expect(diagnostics.map((d) => d.message).join()).toContain('a note sounds over a sign inside a bar');
  });

  it('core_09.AC115 draws a double bar line before the next part\'s pick-up, clear of the notes, with Fine over it', () => {
    for (const body of [minuet, minuet.replace('E |', '^E |'), minuet.replace('E |', '{F}E |')]) {
      for (const width of [1920, 900]) {
        const layout = staffOf(chartOf(body), { viewport: { width, height: 720 } }), S = layout.staffSpace, bar = layout.bars[2]!;
        const inside = layout.barlines.filter((b) => b.kind === 'double');
        expect(inside).toHaveLength(1);
        const [before, after] = [layout.notes.find((n) => n.index === 2)!, layout.notes.find((n) => n.index === 3)!], { x } = inside[0]!;
        expect(x - before.x).toBeGreaterThan(1.2 * S);
        expect(after.x - x).toBeGreaterThan(1 * S);
        expect(x).toBeLessThan(bar.x + bar.width);
        const fine = layout.road!.find((w) => w.sign === 'fine')!;
        expect(Math.abs(fine.x + fine.width - x)).toBeLessThan(0.1 * S);
      }
    }
  });

  it('core_09.AC115 cuts a rest of a whole bar at the double bar line, so the line stands clear of it', () => {
    const cases = [['G2 | C4 | D2 !fine! E2 | F4 | G2 !D.C.alfine! |]', 'z2 | C,4 | z4 | F,4 | G,2 |]', 2], ['G | C4 | D3 !fine! E | F4 | G3 !D.C.alfine! |]', 'z | C,4 | z4 | F,4 | G,3 |]', 2]] as const;
    for (const [rh, lh, parts] of cases) {
      const layout = staffOf(made(compile(`${head}V:RH clef=treble\n${rh}\nV:LH clef=bass\n${lh}\n`, ['RH', 'LH']))), S = layout.staffSpace;
      const line = layout.barlines.find((b) => b.kind === 'double')!, rests = layout.rests.filter((r) => r.bar === 2);
      expect(rests).toHaveLength(parts);
      expect(rests.map((r) => r.x < line.x)).toEqual([true, false]);
      for (const r of rests) expect(Math.abs(r.x - line.x)).toBeGreaterThan(S);
    }
  });

  it('core_09.AC115 keeps the name of a note clear of the part of a cut rest under it', () => {
    const cut = staffOf(chartOf('G | C4 | D3 !fine! C & z4 | F4 | G3 !D.C.alfine! |]')), apart = staffOf(chartOf('G | C4 | D3 !fine! C & z3 z | F4 | G3 !D.C.alfine! |]'));
    expect(cut.rests.map((r) => r.tick)).toEqual(apart.rests.map((r) => r.tick));
    expect(cut.notes.map((n) => n.labelY)).toEqual(apart.notes.map((n) => n.labelY));
  });

  it('core_09.AC115 a D.C. that ends its part inside a bar stands before the coda that starts there', () => {
    const chart = chartOf('G | C3 !dacoda! D | E3 !D.C.alcoda! !coda! F | A3 |]'), written = chartToAbc(chart);
    expect(chart.roadMap!.map((s) => s.sign)).toEqual(['toCoda', 'D.C. al Coda', 'coda']);
    expect(written.ok && written.abc).toMatch(/!D\.C\.alcoda!!coda!/);
    const [, jump, coda] = staffOf(chart).road!;
    expect(jump!.x + jump!.width).toBeLessThan(coda!.x);
  });

  it('core_09.AC115 written back as ABC the sign comes back at its place, before a note or a rest', () => {
    for (const body of [minuet, 'G | C4 | D3 !fine! z | F4 | G3 !D.C.alfine! |]', 'G | C4 | z3 !segno! z | F3 !fine! z | G3 !D.S.alfine! |]']) {
      const chart = chartOf(body), written = chartToAbc(chart);
      if (!written.ok) throw new Error(written.reason);
      expect(made(compile(written.abc)).roadMap).toEqual(chart.roadMap);
    }
  });
});

describe('the signs of the road in a MusicXML score (core_09.AC91)', () => {
  const words = (text: string, more = '') => `<direction><direction-type><words>${text}</words></direction-type>${more}</direction>`;
  const drawn = (sign: string, more = '') => `<direction><direction-type><${sign}/></direction-type>${more}</direction>`;
  const note = '<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice><type>whole</type></note>';
  const read = (...bars: string[]) => {
    const measures = bars.map((bar, i) => `<measure number="${i + 1}">${i === 0 ? '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign></clef></attributes>' : ''}${bar}</measure>`).join('');
    const result = musicXmlToChart(`<score-partwise><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${measures}</part></score-partwise>`, 'x');
    if (!result.ok) throw new Error(result.reason);
    return result;
  };
  const lost = 'jumps (D.C., D.S., Fine, Coda) not kept: the bars count once, as written';
  const bar = (before: string, after = '') => `${before}${note}${after}`;

  it('reads the words, the drawn signs and what the score says for playing', () => {
    const one = read(bar(''), bar('', words('Fine')), bar('', words('D. C. al Fine')));
    expect(one.chart.roadMap).toEqual([{ sign: 'fine', bar: 1 }, { sign: 'D.C. al Fine', bar: 2 }]);
    expect(one.warnings).not.toContain(lost);
    const two = read(bar(drawn('segno', '<sound segno="s"/>'), words('To Coda', '<sound tocoda="c"/>')), bar('', words('D.S. al Coda', '<sound dalsegno="s"/>')), bar(drawn('coda', '<sound coda="c"/>'), words('Fine')));
    expect(two.chart.roadMap).toEqual([{ sign: 'segno', bar: 0 }, { sign: 'toCoda', bar: 0 }, { sign: 'D.S. al Coda', bar: 1 }, { sign: 'coda', bar: 2 }]);
  });

  it('takes the first of two codas as the place to leave from, and a sign at the end of a bar as the next bar line\'s', () => {
    const { chart } = read(bar('', drawn('coda')), bar('', words('D.C. al Coda')), bar(drawn('coda')));
    expect(chart.roadMap).toEqual([{ sign: 'toCoda', bar: 0 }, { sign: 'D.C. al Coda', bar: 1 }, { sign: 'coda', bar: 2 }]);
    expect(played(chart)).toBe('1 2 1 3');
  });

  it('core_09.AC92 a D.C. after first and second endings goes through the second ending only', () => {
    const ending = (n: number, back = '') => [`<barline location="left"><ending number="${n}" type="start"/></barline>`, `<barline location="right"><ending number="${n}" type="stop"/>${back}</barline>`] as const;
    const { chart, warnings } = read(bar(''), bar(...ending(1, '<repeat direction="backward"/>')), bar(...ending(2)), bar('', words('Fine')), bar('', words('D.C. al Fine')));
    expect(played(chart)).toBe('1 2 1 3 4 5 1 3 4');
    expect(warnings).not.toContain(lost);
  });

  it('leaves the signs out of a score whose endings it cannot keep', () => {
    const endings = read(bar(''), bar('<barline location="left"><ending number="1, 2" type="start"/></barline>', '<barline location="right"><ending number="1, 2" type="stop"/><repeat direction="backward"/></barline>'), bar('', words('Fine')), bar('', words('D.C. al Fine')));
    expect(endings.chart).not.toHaveProperty('roadMap');
    expect(endings.warnings).toContain(lost);
  });

  it('core_09.AC115 leaves the signs out, not the score, where a note is held over a Fine inside its bar', () => {
    const part = (duration: number, type: string) => note.replace('>4</duration>', `>${duration}</duration>`).replace('whole', type);
    const held = `${part(2, 'half')}${part(1, 'quarter')}${words('Fine')}${part(1, 'quarter')}<backup><duration>4</duration></backup>${note.replace('<voice>1', '<voice>2').replace('>4</octave>', '>3</octave>')}`;
    const { chart, warnings } = read(part(1, 'quarter'), bar(''), held, `${part(2, 'half')}${part(1, 'quarter')}${words('D.C. al Fine')}`);
    expect(chart).not.toHaveProperty('roadMap');
    expect(warnings).toContain(lost);
  });

  it('core_09.AC115 gives a segno late in its bar to the next bar line where the road needs it there', () => {
    const part = (duration: number, type: string) => note.replace('>4</duration>', `>${duration}</duration>`).replace('whole', type);
    const late = `${part(2, 'half')}${part(1, 'quarter')}${drawn('segno')}${part(1, 'quarter')}`;
    const { chart } = read(part(1, 'quarter'), late, bar('', words('To Coda')), bar('', words('D.S. al Coda')), `${drawn('coda')}${part(2, 'half')}${part(1, 'quarter')}`);
    expect(chart.roadMap).toEqual([{ sign: 'segno', bar: 2 }, { sign: 'toCoda', bar: 2 }, { sign: 'D.S. al Coda', bar: 3 }, { sign: 'coda', bar: 4 }]);
  });

  it('core_09.AC115 keeps a Fine before the next part\'s pick-up inside its bar', () => {
    const part = (duration: number, type: string) => note.replace('>4</duration>', `>${duration}</duration>`).replace('whole', type);
    const { chart, warnings } = read(part(1, 'quarter'), bar(''), `${part(2, 'half')}${part(1, 'quarter')}${words('Fine', '<sound fine="yes"/>')}${part(1, 'quarter')}`, `${part(2, 'half')}${part(1, 'quarter')}${words('D.C. al Fine')}`);
    expect(chart.roadMap).toEqual([{ sign: 'fine', bar: 2, upbeat: 480 }, { sign: 'D.C. al Fine', bar: 3 }]);
    expect(warnings).not.toContain(lost);
  });

  it('leaves out signs that make no road, with a warning; a road that leads somewhere opens in the piece maker (core_09.AC118)', () => {
    const none = read(bar(''), bar('', words('D.S. al Fine')));
    expect(none.chart).not.toHaveProperty('roadMap');
    expect(none.warnings).toContain(lost);
    const kept = fromChart(read(bar('', words('Fine')), bar('', words('D.C.'))).chart);
    expect(kept.ok && [kept.warnings, kept.piece.road]).toEqual([[], { fine: 0 }]);
  });
});
