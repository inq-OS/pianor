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
import { unrollRepeats, writtenTick, writtenView } from './repeats';
import { ABC_ROAD_SIGNS, ROAD_SIGNS, abcRoadSign } from './roadMap';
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

  it.each([1920, 1280, 900])('core_09.AC91 draws each sign over its bar line, clear of the words beside it, %i pixels wide', (width) => {
    const chart = chartOf('C D E F | !segno! "^dolce"G A B "^a tempo"c !dacoda! | B A "^leggiero"G F !D.S.alcoda! | !coda! C4 |]');
    const layout = staffOf(chart, { viewport: { width, height: 720 } }), S = layout.staffSpace, words = layout.words!;
    expect(words.filter((w) => w.index === undefined).map((w) => [w.text, w.sign])).toEqual([['', 'segno'], ['To Coda', 'coda'], ['D.S. al Coda', undefined], ['', 'coda']]);
    const inOrder = [...words].sort((a, b) => a.system - b.system || a.x - b.x);
    expect(inOrder.map((w) => w.text || w.sign)).toEqual(['segno', 'dolce', 'a tempo', 'To Coda', 'leggiero', 'D.S. al Coda', 'coda']);
    inOrder.forEach((w, i) => {
      const system = layout.systems[w.system]!, before = inOrder[i - 1];
      expect(w.x).toBeGreaterThanOrEqual(system.left - 0.01);
      expect(w.x + w.width).toBeLessThanOrEqual(system.right + 0.01);
      if (before?.system === w.system) expect(w.x).toBeGreaterThanOrEqual(before.x + before.width + 0.5 * S);
    });
  });

  it('core_09.AC91 a D.C. and a Fine end at their bar line, and a word before one moves clear of it', () => {
    const layout = staffOf(chartOf('C D E F | C D E "^dolce"F !fine! | C4 | C D E "^a tempo"F !D.C.! |]'), { barsPerLine: 2 }), S = layout.staffSpace;
    for (const [text, bar, before] of [['Fine', 1, 'dolce'], ['D.C.', 3, 'a tempo']] as const) {
      const sign = layout.words!.find((w) => w.text === text)!, word = layout.words!.find((w) => w.text === before)!, at = layout.bars[bar]!;
      expect(sign.x + sign.width).toBeCloseTo(at.x + at.width, 3);
      expect(word.x + word.width).toBeLessThanOrEqual(sign.x - 0.5 * S);
    }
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

  it('leaves out signs that make no road, with a warning, and the piece maker says that it leaves them out', () => {
    const none = read(bar(''), bar('', words('D.S. al Fine')));
    expect(none.chart).not.toHaveProperty('roadMap');
    expect(none.warnings).toContain(lost);
    const kept = fromChart(read(bar('', words('Fine')), bar('', words('D.C.'))).chart);
    expect(kept.ok && kept.warnings).toEqual([expect.stringContaining('the D.C. or D.S. and its signs')]);
  });
});
