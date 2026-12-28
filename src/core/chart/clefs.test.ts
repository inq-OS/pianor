// Covers core_09.AC90: a clef that changes inside a staff is read, drawn, carried along and written back; what sounds stays the same.
import { describe, expect, it } from 'vitest';
import { findThings } from '../concepts';
import { passageChart } from '../difficulty';
import { toChart } from '../editor/chart';
import { fromChart } from '../editor/fromChart';
import { musicXmlToChart } from '../import/musicxml';
import { chartToAbc } from '../import/toAbc';
import { fadePlace, placeOfNote, tintBands } from '../layout/colourStaff';
import { barShapes } from '../layout/barlines';
import { playedMark } from '../layout/playedMark';
import { reachBands } from '../layout/reachBand';
import { layoutStaff } from '../layout/staff';
import { staffClefAt, type StaffLayoutOptions } from '../layout/staffTypes';
import { oneHand } from '../learn/fourBars';
import { fallenChart, mendSteps } from '../learn/mendQuest';
import { mixedChart } from '../learn/mixQuest';
import { parseAbc } from '../piece/abc';
import { compilePiece } from '../piece/compile';
import { lintPiece } from '../piece/lintRules';
import { clefsOf, withClefs } from './clefs';
import { staffPosition } from './pitch';
import { unrollRepeats } from './repeats';
import levelsJson from '../../../content/curriculum/levels.json';
import { levelsFileSchema } from '.';
import { chartSchema, type Chart } from './schema';
import { sliceChart } from './section';

const meta = (hands: string[]) => JSON.stringify({ id: 'x', title: 'X', level: 3, status: 'draft', hands, phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } });
const compiled = (abc: string, hands: string[]) => {
  const { chart, diagnostics } = compilePiece({ abc, meta: meta(hands) });
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};
const head = (key = 'C') => `X:1\nM:4/4\nL:1/4\nQ:1/4=100\nK:${key}\n`;
const chartOf = (body: string, key?: string) => compiled(`${head(key)}${body}\n`, ['RH']);
const bothHands = (rh: string, lh: string) => compiled(`${head()}V:RH clef=treble\n${rh}\nV:LH clef=bass\n${lh}\n`, ['RH', 'LH']);
const errorsOf = (body: string) => parseAbc(`${head()}${body}\n`).diagnostics.filter((d) => d.severity === 'error').map((d) => d.message);
const changes = (chart: Chart) => (chart.clefChanges ?? []).map((c) => [c.track, c.tick, c.clef]);
const staffOf = (chart: Chart, options: Partial<StaffLayoutOptions> = {}) => layoutStaff(chart, { viewport: { width: 1920, height: 1080 }, ...options });

describe('clef changes inside a staff (core_09.AC90)', () => {
  it('core_09.AC90 reads an inline clef, one on a K: line with or without a key, and one on a repeated V: line', () => {
    expect(changes(chartOf('C D [K:clef=bass]E, F, | [K:treble]C4 |]'))).toEqual([['rh', 960, 'bass'], ['rh', 1920, 'treble']]);
    expect(changes(chartOf('C4 |\nK:clef=bass\nC,4 |]'))).toEqual([['rh', 1920, 'bass']]);
    const keyed = chartOf('C4 |\nK:G clef=bass\nF,4 |]');
    expect([changes(keyed), keyed.keyMap.at(-1)!.fifths, keyed.notes[1]!.midi]).toEqual([[['rh', 1920, 'bass']], 1, 54]);
    expect(changes(compiled(`${head()}V:RH clef=treble\nC4 |\nV:RH clef=bass\nC,4 |]\n`, ['RH']))).toEqual([['rh', 1920, 'bass']]);
  });

  it('core_09.AC90 a clef that is in force already, or stands after the last note, changes nothing', () => {
    expect(chartOf('C4 | [K:clef=treble]C4 |]').clefChanges).toBeUndefined();
    expect(chartOf('C4 | C4 [K:clef=bass]|]').clefChanges).toBeUndefined();
  });

  it('core_09.AC90 refuses a clef it does not draw, a first clef inside the music and any other inline field', () => {
    expect(errorsOf('C4 | [K:clef=alto]C4 |]')).toEqual([expect.stringContaining('clef "alto" is not supported')]);
    expect(errorsOf('[K:clef=bass]C4 |]')).toEqual([expect.stringContaining('the first clef goes in the header')]);
    expect(errorsOf('C4 | [K:G]C4 |]')).toEqual([expect.stringContaining('on a line of its own')]);
  });

  it('core_09.AC90 the chart holds no change that is none, none out of order and none of an unknown staff', () => {
    const chart = chartOf('C4 | C4 | C4 |]');
    const ok = (clefChanges: Chart['clefChanges']) => chartSchema.safeParse({ ...chart, clefChanges }).success;
    const at = (tick: number, clef: 'treble' | 'bass', track = 'rh') => ({ track, tick, clef });
    expect(ok([at(1920, 'bass'), at(3840, 'treble')])).toBe(true);
    for (const bad of [[at(1920, 'treble')], [at(0, 'bass')], [at(5760, 'bass')], [at(3840, 'bass'), at(1920, 'treble')], [at(1920, 'bass', 'lh')]]) expect(ok(bad)).toBe(false);
    expect(withClefs(chart.tracks, [at(0, 'bass'), at(960, 'bass'), at(1920, 'bass'), at(1920, 'treble')])).toEqual({ tracks: [{ ...chart.tracks[0], clef: 'bass' }], clefChanges: [at(1920, 'treble')] });
  });

  it('core_09.AC90 places every note, beamed or not, by the clef it stands under', () => {
    const chart = chartOf('C E/[K:clef=bass]C,/ [E,G,] {D,}F, | [K:treble]c4 |]');
    const layout = staffOf(chart), clef = clefsOf(chart);
    for (const g of layout.notes) expect(g.position).toBe(staffPosition(chart.notes[g.index]!.spelling, clef('rh', chart.notes[g.index]!.tick)));
    expect(layout.graces[0]!.position).toBe(staffPosition(chart.graces![0]!.pitch.spelling, 'bass'));
  });

  it.each([1920, 1280, 900])('core_09.AC90 draws the clef small and clear of the notes and signs beside it, before a bar line at one, %i pixels wide', (width) => {
    const chart = bothHands('C D [K:bass]^E, F, | [K:treble]{^d}e4 | c2 [K:bass]z2 | C,4 |]', 'C,2 [K:treble]c2 | [K:bass]C, D, E, F, | C,4 | [K:treble]c4 |]');
    const layout = staffOf(chart, { viewport: { width, height: 900 } }), S = layout.staffSpace;
    expect(layout.clefChanges).toHaveLength(6);
    for (const c of layout.clefChanges!) {
      expect(c.scale).toBeLessThan(1);
      const near = layout.notes.filter((n) => n.system === c.system && n.staff === c.staff).map((n) => [Math.min(n.x - n.headRx, n.accidentalLeft ?? Infinity), n.x + n.headRx])
        .concat(layout.graces.filter((g) => g.system === c.system && g.staff === c.staff).map((g) => [g.left, g.right]));
      for (const [left, right] of near) expect(left! >= c.x + c.w + 0.1 * S || right! <= c.x - 0.1 * S).toBe(true);
      for (const b of layout.barlines.filter((b) => b.system === c.system)) expect(b.x > c.x + c.w || b.x < c.x).toBe(true);
    }
  });

  it('core_09.AC90 a line starts in the clef in force, its key signature too, and the line before ends with that clef', () => {
    const chart = chartOf('C4 | D4 | [K:bass]C,4 | D,4 |]', 'G');
    const layout = staffOf(chart, { barsPerLine: 2 });
    expect(layout.clefs.map((c) => c.clef)).toEqual(['treble', 'bass']);
    expect(layout.systems.map((s) => s.staves[0]!.clef)).toEqual(['treble', 'bass']);
    expect(layout.clefChanges!.map((c) => [c.system, c.clef])).toEqual([[0, 'bass']]);
    const [up, down] = layout.keySignature.map((k) => (layout.systems[k.system]!.staves[0]!.bottomLineY - k.y) / (layout.staffSpace / 2));
    expect([up, down].map((p) => Math.round(p!))).toEqual([8, 6]);
    expect(layout.systems[0]!.staves[0]!.clefChanges).toBeUndefined();
  });

  it('core_09.AC90 what reads the staff at a place reads it in the clef there: a wrong key, the colours, the reach', () => {
    const chart = chartOf('G A [K:bass]E, F, |]'), layout = staffOf(chart), staff = layout.systems[0]!.staves[0]!;
    expect(layout.notes.map((n) => staffClefAt(staff, n.column))).toEqual(['treble', 'treble', 'bass', 'bass']);
    expect(playedMark(layout, chart, [2], 53)!.y).toBeCloseTo(layout.notes[3]!.y, 3);
    expect(placeOfNote(layout, 2)).toBe(fadePlace('bass', layout.notes[2]!.position));
    const bands = tintBands(layout, 'used');
    for (const n of layout.notes) {
      const under = bands.filter((b) => n.column >= b.x1 && n.column < b.x2 && Math.abs(b.top + b.height / 2 - n.y) < 1);
      expect(under.map((b) => b.letter)).toEqual([chart.notes[n.index]!.spelling.step]);
    }
    expect(reachBands(layout, chart, { low: 52, high: 69 })).toHaveLength(2);
  });

  it('core_09.AC90 a section starts in the clef in force there, with the right hand still over the left', () => {
    const chart = bothHands('c4 | [K:bass]C,4 | [K:treble]c4 |]', 'C,4 | [K:treble]c4 | [K:bass]C,4 |]');
    const part = sliceChart(chart, 1, 2);
    expect(part.tracks.map((t) => [t.id, t.clef])).toEqual([['rh', 'bass'], ['lh', 'treble']]);
    expect(changes(part)).toEqual([['rh', 1920, 'treble'], ['lh', 1920, 'bass']]);
    expect(staffOf(part).systems[0]!.staves.map((s) => s.trackId)).toEqual(['rh', 'lh']);
    expect(changes(oneHand(chart, 'LH')).every(([track]) => track === 'lh')).toBe(true);
  });

  it('core_09.AC90 a repeat goes back to the clef of its start', () => {
    const { chart } = unrollRepeats(chartOf('|: C4 | [K:bass]C,4 :| D,4 |]'));
    expect(changes(chart)).toEqual([['rh', 1920, 'bass'], ['rh', 3840, 'treble'], ['rh', 5760, 'bass']]);
  });

  it('core_09.AC90 mixed bars keep each part in the clef it is written in, and a note alone has the clef of its place', () => {
    const chart = chartOf('C4 | [K:bass]C,4 |]'), parts = [{ from: 0, to: 1920 }, { from: 1920, to: 3840 }];
    const mixed = mixedChart(chart, parts, [1, 0]), clef = clefsOf(mixed);
    expect(mixed.notes.map((n) => clef('rh', n.tick))).toEqual(['treble', 'bass']);
    expect([mixed.tracks[0]!.clef, changes(mixed)]).toEqual(['bass', [['rh', 1920, 'treble']]]);
    const alone = fallenChart({ written: chart, missing: [1] }, chart.notes[1]!.spelling);
    expect([alone.tracks[0]!.clef, alone.clefChanges]).toEqual(['bass', undefined]);
  });

  it('core_09.AC90 the notes the student reads are named with their clef', () => {
    expect([...findThings(chartOf('C4 | [K:bass]C,4 |]'), 'reading').map((t) => t.thing)]).toEqual(['treble C4', 'bass C3', 'both staves']);
  });

  it('core_09.AC90 written back as ABC the clefs come back at the same places, before notes, rests and in a tuplet', () => {
    const chart = bothHands('C D [K:bass]E, F, | [K:treble]z4 | (3c[K:bass]C,D, C,2 |]', 'C,4 | C,2 [K:treble]z c | [K:bass]C,4 |]');
    const written = chartToAbc(chart);
    if (!written.ok) throw new Error(written.reason);
    expect(written.warnings).toEqual([]);
    const again = compiled(written.abc, ['RH', 'LH']);
    expect([again.clefChanges, again.notes]).toEqual([chart.clefChanges, chart.notes]);
  });

  it('core_09.AC90 a MusicXML score keeps the clef changes of each staff, and the piece maker opens it with them (core_09.AC114)', () => {
    const clef = (sign: string, staff = 1) => `<attributes><clef number="${staff}"><sign>${sign}</sign></clef></attributes>`;
    const note = (step: string, octave: number, staff: number) => `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>2</duration><voice>${staff}</voice><type>half</type><staff>${staff}</staff></note>`;
    const xml = `<score-partwise><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign></clef><clef number="2"><sign>F</sign></clef></attributes>${note('C', 5, 1)}${clef('F')}${note('C', 3, 1)}<backup><duration>4</duration></backup>${note('C', 3, 2)}${note('C', 3, 2)}${clef('G', 2)}</measure><measure number="2">${clef('G')}${note('C', 5, 1)}${note('C', 5, 1)}<backup><duration>4</duration></backup>${note('C', 5, 2)}${note('C', 5, 2)}${clef('F', 2)}</measure></part></score-partwise>`;
    const read = musicXmlToChart(xml, 'x');
    if (!read.ok) throw new Error(read.reason);
    expect(changes(read.chart)).toEqual([['rh', 960, 'bass'], ['rh', 1920, 'treble'], ['lh', 1920, 'treble']]);
    const made = fromChart(read.chart);
    expect(made.ok && made.warnings).toEqual([]);
    expect(made.ok && changes(toChart(made.piece, { id: 'x' }))).toEqual(changes(read.chart));
  });

  it('core_09.AC90 a section with no change inside keeps the right hand over the left', () => {
    const chart = bothHands('c4 | [K:bass]C,4 | C,4 |]', 'C,4 | [K:treble]c4 | c4 |]');
    expect(staffOf(sliceChart(chart, 1, 2)).systems[0]!.staves.map((s) => [s.trackId, s.clef])).toEqual([['rh', 'bass'], ['lh', 'treble']]);
  });

  it('core_09.AC90 bars joined into a passage are each read in their own clef', () => {
    const chart = chartOf('C4 | [K:bass]C,4 | [K:treble]c4 |]');
    const read = (first: number, second: number) => findThings(passageChart(chart, [{ first, last: first }, { first: second, last: second }]), 'reading').map((t) => t.thing);
    expect(read(0, 1)).toEqual(['treble C4', 'bass C3', 'both staves']);
    expect(read(1, 2)).toEqual(['bass C3', 'treble C5', 'both staves']);
  });

  it('core_09.AC90 a hand that goes to the bass clef gives the same side quests as one that starts there', () => {
    const tune = 'C, D, E, D, | C, D, E, D, | C, D, E, C, |]', changed = chartOf(`c4 | [K:bass]${tune}`), plain = compiled(`${head()}V:RH clef=bass\nC,4 | ${tune}\n`, ['RH']);
    expect(mendSteps(changed)).toEqual(expect.arrayContaining(mendSteps(plain)));
    expect(mendSteps(plain).length).toBeGreaterThan(0);
  });

  it('core_09.AC90 a level that has no bass clef refuses a change to it', () => {
    const level = levelsFileSchema.parse(levelsJson).levels.find((l) => !l.clefs.includes('bass'))!;
    const said = lintPiece({ chart: chartOf('C4 | [K:bass]C,4 |]'), meta: JSON.parse(meta(['RH'])), level, styles: { styles: [] } }).map((d) => d.message);
    expect(said).toContainEqual(expect.stringContaining('the bass clef is not used'));
  });

  it('core_09.AC90 a clef at the end of a repeat stands clear of the dots of its sign', () => {
    const layout = staffOf(chartOf('|: C4 | C E G C, :| [K:bass]C,4 |]')), c = layout.clefChanges![0]!, S = layout.staffSpace;
    const dots = barShapes(layout.barlines, layout.repeatSigns!, S, 2).dots.filter((d) => d.x > c.x);
    expect(Math.min(...dots.map((d) => d.x - d.r)) - (c.x + c.w)).toBeGreaterThan(0.1 * S);
  });

  it('core_09.AC90 a part that a reader took for its own brings its clef into the piano part, which goes on in its own after it', () => {
    const note = (step: string, octave: number, staff = '') => `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>4</duration>${staff}</note>`;
    const whole = (staff: string) => `<note><rest measure="yes"/><duration>4</duration>${staff}</note>`, one = '<staff>1</staff>', two = '<staff>2</staff>', back = '<backup><duration>4</duration></backup>';
    const clef = (sign: string, staff = 1) => `<attributes><divisions>1</divisions><clef number="${staff}"><sign>${sign}</sign></clef></attributes>`;
    const first = '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign></clef><clef number="2"><sign>F</sign></clef></attributes>';
    const plays = (extra = '') => `${extra}${note('C', 5, one)}${back}${note('C', 3, two)}`, rests = `${whole(one)}${back}${whole(two)}`;
    const part = (id: string, from: number, bars: string[]) => `<part id="${id}">${bars.map((b, i) => `<measure number="${from + i}">${b}</measure>`).join('')}</part>`;
    // the piano's left hand is in the treble clef when the part in the bass clef comes in, and again after it
    const read = musicXmlToChart(`<score-partwise><part-list/>${part('P1', 3, [`${clef('F')}${note('C', 3)}`, note('D', 3)])}${part('P2', 1, [`${first}${plays()}`, plays(clef('G', 2)), rests, rests, plays()])}</score-partwise>`, 'x');
    if (!read.ok) throw new Error(read.reason);
    expect(read.chart.tracks.map((t) => t.id)).toEqual(['rh', 'lh']);
    expect(changes(read.chart)).toEqual([['lh', 1920, 'treble'], ['lh', 3840, 'bass'], ['lh', 7680, 'treble']]);
  });

  it('core_09.AC90 a part joined into the piano part over two systems keeps the clef it changed to in the first', () => {
    const note = (step: string, octave: number, staff = 0) => `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>4</duration>${staff ? `<staff>${staff}</staff>` : ''}</note>`;
    const whole = (staff = 0) => `<note><rest measure="yes"/><duration>4</duration>${staff ? `<staff>${staff}</staff>` : ''}</note>`, back = '<backup><duration>4</duration></backup>';
    const time = '<divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time>', clef = (sign: string, staff = 1) => `<clef number="${staff}"><sign>${sign}</sign></clef>`;
    const part = (id: string, bars: string[]) => `<part id="${id}">${bars.map((b, i) => `<measure number="${i + 1}">${i === 2 || i === 4 || i === 6 ? '<print new-system="yes"/>' : ''}${b}</measure>`).join('')}</part>`;
    const plays = `${note('C', 5, 1)}${back}${note('C', 3, 2)}`, rests = `${whole(1)}${back}${whole(2)}`;
    const read = musicXmlToChart(`<score-partwise><part-list/>${part('P1', [`<attributes>${time}${clef('G')}</attributes>${whole()}`, whole(), note('C', 5), `<attributes>${clef('F')}</attributes>${note('C', 3)}`, note('D', 3), note('E', 3), whole()])}${part('P2', [`<attributes>${time}${clef('F')}</attributes>${whole()}`, whole(), ...Array.from({ length: 4 }, () => note('C', 2)), whole()])}${part('P3', [`<attributes>${time}<staves>2</staves>${clef('G')}${clef('F', 2)}</attributes>${plays}`, plays, rests, rests, rests, rests, plays])}</score-partwise>`, 'x');
    if (!read.ok) throw new Error(read.reason);
    expect(read.chart.tracks.map((t) => t.id)).toEqual(['rh', 'lh']);
    expect(changes(read.chart)).toEqual([['rh', 5760, 'bass'], ['rh', 11520, 'treble']]);
  });
});
