// Covers core_09.AC88 and core_09.AC89: words along the staff are read, drawn and written back, and the tempo follows them.
import { describe, expect, it } from 'vitest';
import { musicXmlToChart } from '../import/musicxml';
import { chartToAbc } from '../import/toAbc';
import { layoutStaff } from '../layout/staff';
import type { StaffLayoutOptions } from '../layout/staffTypes';
import { parseAbc } from '../piece/abc';
import { compilePiece } from '../piece/compile';
import { Transport, clickAtOrAfter, clickTimeMs } from '../transport';
import { playbackNotes } from './playback';
import { unrollRepeats } from './repeats';
import type { Chart } from './schema';
import { sliceChart } from './section';
import { TEMPO_CHANGE, tempoChanges, tempoFromWords, wordKind } from './words';

const meta = (hands: string[]) => JSON.stringify({ id: 'x', title: 'X', level: 3, status: 'draft', hands, phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } });
const compiled = (abc: string, hands = ['RH']) => {
  const { chart, diagnostics } = compilePiece({ abc, meta: meta(hands) });
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};
const head = (tempo = '1/4=100') => `X:1\nM:4/4\nL:1/4\nQ:${tempo}\nK:C\n`;
const chartOf = (body: string, tempo?: string) => compiled(`${head(tempo)}${body}\n`);
const bothHands = (rh: string, lh: string, tempo?: string) => compiled(`${head(tempo)}V:RH clef=treble\n${rh}\nV:LH clef=bass\n${lh}\n`, ['RH', 'LH']);
const errorsOf = (body: string, tempo?: string) => parseAbc(`${head(tempo)}${body}\n`).diagnostics.filter((d) => d.severity === 'error').map((d) => d.message);
const said = (chart: Chart) => (chart.directions ?? []).map((d) => [d.track, d.text, d.startTick]);
const bpms = (chart: Chart) => chart.tempoMap.map((t) => [t.tick, t.bpm]);
const staffOf = (chart: Chart, options: Partial<StaffLayoutOptions> = {}) => layoutStaff(chart, { viewport: { width: 1920, height: 1080 }, ...options });

describe('words along the staff (core_09.AC88)', () => {
  it.each([
    ['Allegro ma non troppo', 'tempo'], ['Andante cantabile', 'tempo'], ['Comodo', 'tempo'], ['non legato', 'character'], ['Andante rubato', 'tempo'], ['Allegro robusto', 'tempo'], ['Allegro ironico', 'tempo'], ['Parlando', 'character'], ['Allegramente', 'character'], ['Andante non molto', 'tempo'], ['poco rit.', 'slower'], ['poco a poco accel.', 'faster'], ['ritenuto', 'held'],
    ['Allegro, più tosto Presto', 'tempo'], ['Presto e con allegrezza', 'tempo'], ['Tempo di Minuetto e grazioso', 'tempo'], ['Allegro di molto', 'tempo'], ['Con gravità', 'character'], ['ten.', 'character'], ['ad libitum', 'character'],
    ['Allegro commodo', 'tempo'], ['Allegro marciale', 'tempo'], ['Allegro veloce', 'tempo'], ['Allegro en Galop', 'tempo'], ['Allegretto scherzoso', 'tempo'], ['Marcia. Maestoso', 'tempo'], ['Vivace Tempo di Valze', 'tempo'], ['leggiermente', 'character'], ['dolce e leggieramente', 'character'], ['Allegretto piacevole', 'tempo'], ['Allegretto tempo di Polacca', 'tempo'],
    ['sempre f e stacc.', 'loudness'], ['più f', 'loudness'], ['ritar.', 'slower'], ['staccato ed un poco marcato il basso', 'character'], ['il basso', undefined],
    ['Più mosso', 'quicker'], ['Piu mosso', 'quicker'], ['slentando', 'slower'], ['Etwas langsamer', 'held'],
    ['espr.', 'character'], ['leggierissimo e molto accuratamente', 'character'], ['dolente', 'character'], ['lentamente', 'held'],
    ['leggierissimo', 'character'], ['dolce leggierm.', 'character'], ['e delicatamente', 'character'], ['marcatissimo', 'character'], ['martellato', 'character'], ['sempre stacc.', 'character'], ['tenute', 'character'], ['Velocissimo', 'character'], ['Allegro con bravura', 'tempo'], ['Allegro al galop', 'tempo'], ['Allegro à la Valse', 'tempo'], ["Allegretto all'Ungherese", 'tempo'],
    ['rinf.', 'loudness'], ['perdendosi', 'slower'], ['vivo', 'tempo'], ['legatissimo', 'character'],
    ['sempre piano', 'loudness'], ['poco f', 'loudness'], ['cresc.', 'loudness'], ['poco a poco cresc.', 'loudness'], ['dimin.', 'loudness'], ['dim. e rit.', 'slower'], ['cresc. ed accel.', 'faster'], ['a tempo', 'back'], ['Tempo I', 'first'], ['dolce', 'character'], ['simile', 'character'], ['m.d.', 'hand'], ['una corda', 'pedal'],
    ['molto', undefined], ['più tosto', undefined], ['Hello', undefined], ['dolce Hello', undefined], ['Fanfare', 'tempo'], ['Moderato Tempo di marcia', 'tempo'],
    ['poco rallent. e dim.', 'slower'], ['dim. e rallen.', 'slower'], ['smorz.', 'slower'], ['legato e sosten.', 'character'], ['sostenuto il canto', 'character'], ['ben sosten. il basso', 'character'], ['Mouvement de Valse', 'tempo'],
    ['rallent.', 'slower'], ['Più lento', 'tempo'], ['Un poco più animato', 'quicker'], ['un poco animato', 'character'], ['delicato', 'character'], ['tutto legato', 'character'], ['Minore. Poco sostenuto', 'character'], ['Maggiore', 'character'], ['mfp', 'loudness'], ['sfp', 'loudness'],
  ])('core_09.AC88 %s is %s', (text, kind) => {
    expect(wordKind(text)).toBe(kind);
  });

  it('core_09.AC88 reads words over a note, and the tempo word of a Q: line, which stands for a tempo where no number is written', () => {
    const chart = chartOf('C D "^dolce"E F | "_poco rit."G4 |]', '"Allegro" 1/4=126');
    expect(said(chart)).toEqual([['rh', 'Allegro', 0], ['rh', 'dolce', 960], ['rh', 'poco rit.', 1920]]);
    expect(chart.tempoMap[0]).toEqual({ tick: 0, bpm: 126 });
    expect(chartOf('C4 |]', '"Andante"').tempoMap).toEqual([{ tick: 0, bpm: tempoFromWords('Andante') }]);
  });

  it('core_09.AC88 refuses a word it does not know, a chord symbol that is none, a tempo word in the music, words with no note after them and no tempo', () => {
    expect(errorsOf('"^hello"C4 |]')).toEqual([expect.stringContaining('no word of music')]);
    expect(errorsOf('"Ax"C4 |]')).toEqual([expect.stringContaining('no chord symbol')]);
    expect(errorsOf('"^Allegro"C4 |]')).toEqual([expect.stringContaining('goes in a Q: line')]);
    expect(errorsOf('C4 "^dolce"|]')).toEqual([expect.stringContaining('need a note after them')]);
    expect(errorsOf('C4 |]', '"dolce"')).toEqual([expect.stringContaining('says no tempo by itself')]);
  });

  it('core_09.AC88 a section keeps the words that stand in it, and a repeat says them twice', () => {
    const chart = chartOf('|: "^dolce"C4 | "^simile"D4 :|');
    expect(said(sliceChart(chart, 1, 1))).toEqual([['rh', 'simile', 0]]);
    expect(said(unrollRepeats(chart).chart).map((w) => w[2])).toEqual([0, 1920, 3840, 5760]);
  });

  it('core_09.AC88 draws the words in a row over the top staff, clear of its notes, and a left hand word under the bottom staff', () => {
    const layout = staffOf(bothHands('"^dolce"c d e a | c\'4 |]', '"^m.s."C, D, E, F, | "^una corda"C,4 |]', '"Allegro" 1/4=120'));
    const by = new Map(layout.words!.map((w) => [w.text, w]));
    expect([...by.keys()].sort()).toEqual(['Allegro', 'dolce', 'm.s.', 'una corda']);
    const allegro = by.get('Allegro')!, dolce = by.get('dolce')!;
    expect(dolce.y).toBe(allegro.y);
    expect(dolce.x).toBeGreaterThan(allegro.x + allegro.width);
    expect([allegro.strong, dolce.strong]).toEqual([true, false]);
    for (const n of layout.notes) expect(allegro.y).toBeLessThan(n.y - n.headRy);
    for (const text of ['m.s.', 'una corda']) for (const n of layout.notes) expect(by.get(text)!.y).toBeGreaterThan(n.y + n.headRy);
  });

  it('core_09.AC88 a word both hands write at one place is drawn once, and a piece with no words keeps its staff as it was', () => {
    expect(staffOf(bothHands('"^a tempo"c4 |]', '"^a tempo"C,4 |]')).words).toHaveLength(1);
    expect(staffOf(chartOf('C4 |]')).words).toBeUndefined();
  });

  it('core_09.AC88 words stand clear of each other on one line and stay on the sheet', () => {
    const words = staffOf(chartOf('"^cantabile"C "^espressivo"D "^dolce"E "^poco a poco accel."F | "^leggiero"C D E "^tranquillo"F |]'), { barsPerLine: 2 }).words!;
    for (const [i, w] of words.entries()) {
      if (i > 0) expect(w.x).toBeGreaterThanOrEqual(words[i - 1]!.x + words[i - 1]!.width);
      expect(w.x + w.width).toBeLessThanOrEqual(1920);
    }
  });

  it('core_09.AC88 long words at the end of a line stay on the sheet, and a word over a last rest is drawn', () => {
    for (const width of [1280, 1920]) for (const w of staffOf(chartOf('C D E F | "^a tempo"C2 "^dolce"E "^con espressione"F |]'), { viewport: { width, height: 720 } }).words!) expect(w.x + w.width).toBeLessThanOrEqual(width - 20);
    expect(staffOf(chartOf('C2 "^dolce"z2 |]')).words).toHaveLength(1);
  });

  it('core_09.AC88 writes words and tempos back as ABC that compiles to the same', () => {
    const chart = bothHands('"^dolce"C D "^rit."E F | "^a tempo"C4 |\nQ:"Andante" 1/4=80\nC4 | D4 |]', 'C,4 | "^m.s."C,4 | C,4 | C,4 |]', '"Allegro" 1/4=120');
    const written = chartToAbc(chart);
    if (!written.ok) throw new Error(written.reason);
    expect(written.warnings).toEqual([]);
    const again = compiled(written.abc, ['RH', 'LH']);
    expect(said(again)).toEqual(said(chart));
    expect(again.tempoMap).toEqual(chart.tempoMap);
  });
});

describe('words written back as ABC (core_09.AC88, core_09.AC89)', () => {
  const back = (chart: Chart) => {
    const written = chartToAbc(chart);
    if (!written.ok) throw new Error(written.reason);
    return { warnings: written.warnings, chart: compiled(written.abc, chart.tracks.length > 1 ? ['RH', 'LH'] : ['RH']) };
  };
  it.each([
    ['a rit. after a new tempo', 'C4 |\nQ:"Lento" 1/4=60\nC4 | "^rit."C4 | "^a tempo"C4 | D4 |]'],
    ['words over rests', 'C4 | "^rit."z2 C2 | "^a tempo"z2 E2 | z4 | "^dolce"z4 | C2 "^simile"z2 | C4 |]'],
    ['a tempo word that keeps the number', 'C4 |\nQ:"Andante" 1/4=100\nC4 |]'],
  ])('core_09.AC88 %s comes back the same, with no warning', (_what, body) => {
    const chart = chartOf(body, '"Allegro" 1/4=100');
    const again = back(chart);
    expect(again.warnings).toEqual([]);
    expect(said(again.chart)).toEqual(said(chart));
    expect(again.chart.tempoMap).toEqual(chart.tempoMap);
  });

  it('core_09.AC88 an accel. from a tempo that is no whole number, and a word over the lower voice, come back in their place', () => {
    const six = compiled('X:1\nM:6/8\nL:1/8\nQ:3/8=61\nK:C\nC3 D3 | "^accel."C3 D3 | C3 D3 | C3 D3 | "^a tempo"C6 |]\n');
    expect(back(six)).toMatchObject({ warnings: [] });
    expect(back(six).chart.tempoMap).toHaveLength(six.tempoMap.length);
    const two = back(chartOf('c4 & C2 "^dolce"D2 | c4 |]'));
    expect([two.warnings, said(two.chart)]).toEqual([[], [['rh', 'dolce', 960]]]);
  });

  it('core_09.AC88 a tempo word inside a bar is left out, and words under a held note move, each with a warning', () => {
    const chart = chartOf('C D E F | C4 | D4 |]');
    const at = (text: string, startTick: number) => ({ track: 'rh', kind: 'words' as const, text, startTick, endTick: startTick });
    const again = back({ ...chart, directions: [at('Allegro', 960), at('dolce', 2880)] });
    expect(again.warnings).toEqual(['the tempo word "Allegro" inside a bar left out', 'the words "dolce" moved to the next note']);
    expect(said(again.chart)).toEqual([['rh', 'dolce', 3840]]);
  });
});

describe('the tempo follows the words (core_09.AC89)', () => {
  it('core_09.AC89 a rit. slows step by step to the next word, and a tempo goes back', () => {
    const chart = chartOf('C D E F | "^rit."C D E F | "^a tempo"C4 |]');
    const steps = bpms(chart);
    expect(steps[0]).toEqual([0, 100]);
    expect(steps.slice(1, -1).map(([tick]) => tick)).toEqual([1920, 2400, 2880, 3360]);
    for (let i = 1; i < 5; i++) expect(steps[i]![1]).toBeLessThan(steps[i - 1]![1]!);
    expect(steps[4]![1]).toBe(100 * TEMPO_CHANGE.slower);
    expect(steps.at(-1)).toEqual([3840, 100]);
    expect(tempoChanges(chart.tempoMap)).toBe(2);
    const at = playbackNotes(chart).map((n) => n.startMs);
    expect(at[8]! - at[7]!).toBeGreaterThan(at[1]! - at[0]!);
  });

  it('core_09.AC89 accel. hurries, ritenuto holds back and più mosso hurries at once, Tempo I takes the first tempo again', () => {
    expect(chartOf('"^accel."C D E F | C4 |]').tempoMap.at(-1)!.bpm).toBe(100 * TEMPO_CHANGE.faster);
    expect(bpms(chartOf('C2 "^ritenuto"D2 | "^a tempo"C4 |]'))).toEqual([[0, 100], [960, 100 * TEMPO_CHANGE.held], [1920, 100]]);
    expect(bpms(chartOf('C2 "^Più mosso"D2 | "^Tempo I"C4 |]'))).toEqual([[0, 100], [960, 100 * TEMPO_CHANGE.quicker], [1920, 100]]);
    expect(bpms(chartOf('C4 |\nQ:"Lento" 1/4=50\nC4 | "^Tempo I"C4 |]'))).toEqual([[0, 100], [1920, 50], [3840, 100]]);
  });

  it('core_09.AC89 a Q: line in the music needs a bar line, music after it, and hands that agree', () => {
    expect(errorsOf('C2\nQ:1/4=60\nC2 |]')).toEqual([expect.stringContaining('must stand at a bar line')]);
    const both = parseAbc(`${head()}V:RH clef=treble\nC4 |\nQ:1/4=60\nC4 |]\nV:LH clef=bass\nC4 |\nQ:1/4=70\nC4 |]\n`);
    expect(both.diagnostics.map((d) => d.message)).toEqual([expect.stringContaining('different tempos')]);
  });

  it('core_09.AC89 the click falls with the note on its beat through a rit., in 4/4, in 6/8 and after a pick-up', () => {
    const six = (body: string) => compiled(`X:1\nM:6/8\nL:1/8\nQ:3/8=60\nK:C\n${body}\n`);
    const charts = [
      chartOf('C D E F | "^ritenuto"C D E F | C D E F |]'), chartOf('C D E F | C "^rit."D E F | C D E F | "^a tempo"C4 |]'),
      six('C3 D3 | E "^rit."F G A3 | C3 D3 | "^a tempo"E6 |]'), chartOf('G | "^rit."C D E F | "^a tempo"C D E |]'),
    ];
    for (const chart of charts) for (const tempoPercent of [100, 60]) {
      const transport = new Transport(chart, { tempoPercent });
      transport.start(0);
      const plan = transport.metronome()!;
      const pulse = 480 * (plan.beatQuarters ?? 1), bar = chart.meterMap[0]!.num === 6 ? 1440 : 1920;
      const lead = chart.bars[0]!.endTick < bar ? bar - chart.bars[0]!.endTick : 0;
      for (let tick = 0; tick < chart.bars.at(-1)!.endTick; tick += pulse) {
        const click = (tick + bar + lead) / pulse;
        expect(clickTimeMs(plan, click)).toBeCloseTo(transport.timeOfTick(tick)!, 3);
        expect(clickAtOrAfter(plan, transport.timeOfTick(tick)! - 1)).toBe(click);
        expect(transport.metronomeFrom(transport.timeOfTick(tick)! - 1)!.startAtMs).toBeCloseTo(transport.timeOfTick(tick)!, 3);
      }
    }
  });

  it.each([
    ['a rit. does not run on into the second ending', '|: C4 |1 "^rit."D4 :|2 E4 |]', [3840, 100]],
    ['the words of the two endings do not add up', '|: C4 |1 "^ritenuto"D4 :|2 "^ritenuto"E4 |]', [5760, 80]],
    ['nor does it come back at the next repeat', '|: C4 |1 "^ritenuto"D4 :|2 E4 |: F4 | G4 :|', [3840, 100]],
  ])('core_09.AC89 a first ending: %s', (_what, body, last) => {
    expect(bpms(unrollRepeats(chartOf(body)).chart).at(-1)).toEqual(last);
  });

  it('core_09.AC89 a rit. on the note where the tempo comes back starts from it, and one both hands write is one', () => {
    const chart = chartOf('"^ritenuto"C4 | "^a tempo""^rit."C D E F | C4 |]');
    expect(chart.tempoMap.at(-1)!.bpm).toBe(70);
    expect(bothHands('"^rit."c4 | c4 | c4 |]', 'C, "^rit."C, C,2 | C,4 | C,4 |]').tempoMap.at(-1)!.bpm).toBe(70);
  });

  it('core_09.AC89 the other hand slows again after a new tempo, and in the second ending', () => {
    expect(bothHands('"^rit."c4 |\nQ:1/4=100\nc4 |]', 'C,4 | "^rit."C,4 |]').tempoMap.at(-1)!.bpm).toBe(70);
    expect(bothHands('|: c4 |1 "^rit."c4 :|2 c4 |]', '|: C,4 |1 C,4 :|2 "^rit."C,4 |]').tempoMap.at(-1)!.bpm).toBe(70);
  });

  it('core_09.AC89 a repeat takes the tempo of its start again, and a rit. in the first ending is not in force in the second', () => {
    const play = unrollRepeats(chartOf('|: C4 | D4 |1 "^ritenuto"E4 :|2 F4 |]')).chart;
    expect(bpms(play)).toEqual([[0, 100], [3840, 80], [5760, 100]]);
  });

  it('core_09.AC88 core_09.AC89 a MusicXML score keeps the words the game knows, once, and its tempo follows them', () => {
    const words = (text: string) => `<direction placement="above"><direction-type><words>${text}</words></direction-type></direction>`;
    const note = (step: string) => `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice><type>whole</type></note>`;
    const xml = `<score-partwise><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>${words('Andante')}${words('printed by hand')}${note('C')}</measure><measure number="2">${words('rit.')}${note('D')}</measure><measure number="3">${words('a tempo')}${words('a tempo')}${note('E')}</measure></part></score-partwise>`;
    const r = musicXmlToChart(xml, 'x');
    if (!r.ok) throw new Error(r.reason);
    expect(said(r.chart).map((w) => [w[1], w[2]])).toEqual([['Andante', 0], ['rit.', 1920], ['a tempo', 3840]]);
    expect([r.chart.tempoMap[0]!.bpm, r.chart.tempoMap.at(-1)!]).toEqual([88, { tick: 3840, bpm: 88 }]);
    expect(tempoChanges(r.chart.tempoMap)).toBe(2);
  });

  it('core_09.AC89 a MusicXML rit. sounds beside a tempo mark with no known word, and is not added to steps the score writes out', () => {
    const dir = (inner: string) => `<direction>${inner}</direction>`, words = (t: string) => dir(`<direction-type><words>${t}</words></direction-type>`), sound = (bpm: number) => dir(`<sound tempo="${bpm}"/>`);
    const note = '<note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><voice>1</voice><type>half</type></note>';
    const read = (...measures: string[]) => {
      const r = musicXmlToChart(`<score-partwise><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${measures.map((m, i) => `<measure number="${i + 1}">${i === 0 ? '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>' : ''}${m}</measure>`).join('')}</part></score-partwise>`, 'x');
      if (!r.ok) throw new Error(r.reason);
      return bpms(r.chart);
    };
    const slowed = read(`${words('Andante')}${note}${note}`, `${words('rit.')}${note}${note}`, `${sound(80)}${note}${note}`);
    expect(slowed.length).toBeGreaterThan(3);
    expect(slowed.at(-1)).toEqual([3840, 80]);
    expect(read(`${sound(100)}${note}${note}`, `${words('rit.')}${sound(90)}${note}${sound(75)}${note}`, `${words('a tempo')}${note}${note}`)).toEqual([[0, 100], [1920, 90], [2880, 75], [3840, 100]]);
    expect(read(`${sound(100)}${note}${note}`, `${words('Più mosso')}${sound(120)}${note}${note}`)).toEqual([[0, 100], [1920, 120]]);
    const plain = `${note}${note}`;
    // a number that is no step of the word is a new tempo, which the word starts from
    const hurried = read(`${sound(100)}${plain}`, `${sound(60)}${words('accel.')}${plain}`, plain, `${words('a tempo')}${plain}`);
    expect(hurried.at(-2)![1]).toBe(78);
    expect(hurried.at(-1)).toEqual([5760, 60]);
    expect(read(`${sound(100)}${words('rit.')}${plain}`, plain).at(-1)![1]).toBe(70);
    // one far on is not its step either, and the old number written again takes the rit. back
    expect(read(`${sound(100)}${plain}`, `${words('rit.')}${plain}`, plain, plain, `${note}${sound(60)}${note}`).at(-2)![1]).toBe(70);
    expect(read(`${sound(100)}${plain}`, `${words('rit.')}${plain}`, `${sound(100)}${plain}`, plain).at(-1)).toEqual([3840, 100]);
    // the steps after a word are found also where its own place has a number: the start of the piece, the old tempo again, a new one
    const stepped = `${note}${sound(80)}${note}`;
    expect(read(`${sound(100)}${words('rit.')}${stepped}`, `${words('a tempo')}${plain}`)).toEqual([[0, 100], [960, 80], [1920, 100]]);
    expect(read(`${sound(100)}${plain}`, `${sound(100)}${words('rit.')}${stepped}`, `${words('a tempo')}${plain}`)).toEqual([[0, 100], [2880, 80], [3840, 100]]);
    expect(read(`${sound(100)}${plain}`, `${sound(60)}${words('accel.')}${stepped}`, `${words('a tempo')}${plain}`)).toEqual([[0, 100], [1920, 60], [2880, 80], [3840, 60]]);
  });
});
