// Covers ft_Y_04.AC3, ft_Y_04.AC4.
import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart/schema';
import { DEFAULT_BPM, musicXmlToChart, mxlRootPath } from './musicxml';
import { fermataHolds } from '../chart/fermata';
import { playedRanges } from '../chart/roadMap';
import { tempoFromWords } from '../chart/words';

/** synthetic: a score of one part, its measures given as the XML inside each <measure>. */
function score(measures: string[], opts: { parts?: string[][]; head?: string; implicitFirst?: boolean } = {}): string {
  const parts = opts.parts ?? [measures];
  return `<?xml version="1.0"?><score-partwise version="4.0">${opts.head ?? ''}<part-list/>${parts
    .map((ms, p) => `<part id="P${p + 1}">${ms.map((m, i) => `<measure number="${i + 1}"${i === 0 && opts.implicitFirst ? ' implicit="yes"' : ''}>${m}</measure>`).join('')}</part>`)
    .join('')}</score-partwise>`;
}
const attrs = (inner = '', divisions = 1) => `<attributes><divisions>${divisions}</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time>${inner}</attributes>`;
const n = (step: string, octave: number, dur: number, extra = '') => `<note>${extra.includes('<chord/>') ? '<chord/>' : ''}<pitch><step>${step}</step>${extra.match(/<alter>.*?<\/alter>/)?.[0] ?? ''}<octave>${octave}</octave></pitch><duration>${dur}</duration>${extra.replace(/<chord\/>|<alter>.*?<\/alter>/g, '')}</note>`;
const rest = (dur: number, extra = '') => `<note><rest/><duration>${dur}</duration>${extra}</note>`;

function read(text: string): { chart: Chart; warnings: string[] } {
  const result = musicXmlToChart(text, 'test');
  if (!result.ok) throw new Error(result.reason);
  return result;
}
const notesOf = (c: Chart) => c.notes.map((x) => [x.tick, x.dur, x.midi, x.track, x.voice]);

describe('MusicXML to a chart (ft_Y_04.AC3)', () => {
  it('reads pitch, spelling, key, tempo, ties and fingers from one staff', () => {
    const { chart } = read(
      score([
        `<attributes><divisions>2</divisions><key><fifths>1</fifths><mode>minor</mode></key><time><beats>3</beats><beat-type>4</beat-type></time></attributes><sound tempo="90"/>${n('F', 4, 2, '<alter>1</alter><notations><technical><fingering>3-1</fingering></technical></notations>')}${n('G', 4, 2, '<tie type="start"/>')}${n('B', 3, 2, '<alter>-1</alter>')}`,
        n('G', 4, 6, '<tie type="stop"/>'),
      ]),
    );
    expect(chart.notes.map((x) => [x.tick, x.dur, x.midi, x.spelling.alter, x.finger, x.tieNext])).toEqual([
      [0, 480, 66, 1, 3, undefined],
      [480, 480, 67, 0, undefined, true],
      [960, 480, 58, -1, undefined, undefined],
      [1440, 1440, 67, 0, undefined, undefined],
    ]);
    expect(chart.keyMap).toEqual([{ tick: 0, fifths: 1, mode: 'minor' }]);
    expect(chart.meterMap).toEqual([{ tick: 0, num: 3, den: 4 }]);
    expect(chart.tempoMap).toEqual([{ tick: 0, bpm: 90 }]);
    expect(chart.bars).toEqual([
      { index: 0, startTick: 0, endTick: 1440 },
      { index: 1, startTick: 1440, endTick: 2880 },
    ]);
    expect(chart.tracks).toEqual([{ id: 'p1s1', role: 'play', hand: 'RH', clef: 'treble' }]);
    expect(chart.range).toEqual({ low: 58, high: 67 });
  });

  it('reads the old modes of a key, and a mode of no signature as major', () => {
    const key = (mode: string) => read(score([`<attributes><divisions>1</divisions><key><fifths>0</fifths><mode>${mode}</mode></key><time><beats>4</beats><beat-type>4</beat-type></time></attributes>${n('D', 4, 4)}`])).chart.keyMap[0];
    expect(['dorian', 'mixolydian', 'aeolian', 'ionian', 'none'].map(key)).toEqual([
      { tick: 0, fifths: 0, mode: 'minor', colour: 'dorian' }, { tick: 0, fifths: 0, mode: 'major', colour: 'mixolydian' },
      { tick: 0, fifths: 0, mode: 'minor' }, { tick: 0, fifths: 0, mode: 'major' }, { tick: 0, fifths: 0, mode: 'major' },
    ]);
  });

  it('chords share an onset; backup and forward move the time; a second voice gets voice 2', () => {
    const { chart } = read(score([`${attrs()}${n('C', 4, 2, '<voice>1</voice>')}${n('E', 4, 2, '<chord/><voice>1</voice>')}${n('D', 4, 2, '<voice>1</voice>')}<backup><duration>4</duration></backup><forward><duration>1</duration></forward>${n('G', 3, 3, '<voice>2</voice>')}`]));
    expect(notesOf(chart)).toEqual([
      [0, 960, 60, 'p1s1', 1],
      [0, 960, 64, 'p1s1', 1],
      [480, 1440, 55, 'p1s1', 2],
      [960, 960, 62, 'p1s1', 1],
    ]);
  });

  it('a pick-up measure is as long as its notes, marked or not; a later short measure is filled to its time signature', () => {
    const marked = read(score([`${attrs()}${n('G', 4, 1)}`, n('C', 5, 4), n('C', 5, 2)], { implicitFirst: true })).chart;
    expect(marked.bars.map((b) => b.endTick - b.startTick)).toEqual([480, 1920, 1920]);
    const unmarked = read(score([`${attrs()}${n('G', 4, 2)}`, n('C', 5, 4)])).chart;
    expect(unmarked.bars[0]).toEqual({ index: 0, startTick: 0, endTick: 960 });
  });

  it('triplets and other divisions come out in whole ticks; times that are not whole ticks are rounded and said', () => {
    const triplets = read(score([`${attrs('', 3)}${n('C', 4, 1)}${n('D', 4, 1)}${n('E', 4, 1)}${n('F', 4, 9)}`])).chart;
    expect(triplets.notes.map((x) => [x.tick, x.dur])).toEqual([
      [0, 160],
      [160, 160],
      [320, 160],
      [480, 1440],
    ]);
    const odd = read(score([`${attrs('', 7)}${n('C', 4, 1)}${n('D', 4, 27)}`]));
    expect(odd.chart.notes.map((x) => x.tick)).toEqual([0, 69]);
    expect(odd.warnings.join()).toContain('times that are not whole ticks rounded');
  });

  it('keeps the run of grace notes before its main note in playing order and says what it left out', () => {
    const grace = (step: string, slash = false) => `<note><grace${slash ? ' slash="yes"' : ''}/><pitch><step>${step}</step><octave>4</octave></pitch></note>`;
    const { chart, warnings } = read(
      score([`${attrs()}${grace('D', true)}${n('C', 4, 1)}${grace('E')}${grace('F')}${n('G', 4, 1)}${grace('A')}${n('A', 4, 1)}${grace('B')}${rest(1)}`, `${grace('C')}<note><grace/><chord/><pitch><step>E</step><octave>4</octave></pitch></note>${n('D', 4, 4)}${grace('F')}`]),
    );
    expect(chart.graces).toEqual([
      { track: 'p1s1', voice: 1, tick: 0, pitch: { midi: 62, spelling: { step: 'D', alter: 0, octave: 4 } }, slash: true },
      { track: 'p1s1', voice: 1, tick: 480, pitch: { midi: 64, spelling: { step: 'E', alter: 0, octave: 4 } }, slash: false },
      { track: 'p1s1', voice: 1, tick: 480, pitch: { midi: 65, spelling: { step: 'F', alter: 0, octave: 4 } }, slash: false },
      { track: 'p1s1', voice: 1, tick: 1920, pitch: { midi: 60, spelling: { step: 'C', alter: 0, octave: 4 } }, slash: false },
    ]);
    expect(warnings).toEqual(
      expect.arrayContaining([
        "grace notes on the main note's own pitch left out",
        'grace notes before a rest or at the end of a measure left out (2 times)',
        'grace-note chords kept as their first note',
      ]),
    );
  });

  it('a grace before a chord goes before its lowest note, and one on that very pitch is left out, not the whole score', () => {
    const grace = (step: string) => `<note><grace/><pitch><step>${step}</step><octave>4</octave></pitch></note>`;
    const { chart, warnings } = read(score([`${attrs()}${grace('E')}${n('G', 4, 2)}${n('E', 4, 2, '<chord/>')}${grace('F')}${n('A', 4, 2)}${n('C', 4, 2, '<chord/>')}`]));
    expect(chart.graces).toEqual([{ track: 'p1s1', voice: 1, tick: 480 * 2, pitch: { midi: 65, spelling: { step: 'F', alter: 0, octave: 4 } }, slash: false }]);
    expect(warnings).toContain("grace notes on the main note's own pitch left out");
  });

  it('two graces on one note after voices merge keep the first', () => {
    const grace = (step: string, v: number) => `<note><grace/><pitch><step>${step}</step><octave>5</octave></pitch><voice>${v}</voice></note>`;
    const voices = [1, 2, 3, 4, 5].map((v) => `${grace(v === 4 ? 'D' : 'E', v)}${n('C', 4, 4, `<voice>${v}</voice>`)}<backup><duration>4</duration></backup>`).join('');
    const { chart, warnings } = read(score([`${attrs()}${voices}`]));
    expect(chart.graces?.filter((g) => g.voice === 4)).toHaveLength(1);
    expect(warnings).toContain('a second grace note on one note left out');
  });

  it('a grace before a rest is left out there, not moved to the next note', () => {
    const { chart, warnings } = read(score([`${attrs()}<note><grace/><pitch><step>E</step><octave>4</octave></pitch></note>${rest(1)}${n('G', 4, 3)}`]));
    expect(chart.graces).toBeUndefined();
    expect(warnings).toContain('grace notes before a rest or at the end of a measure left out');
  });

  it('a change of divisions inside a measure keeps the time read so far', () => {
    const { chart } = read(score([`${attrs()}${n('C', 4, 1)}<attributes><divisions>2</divisions></attributes>${n('D', 4, 2)}${n('E', 4, 4)}`]));
    expect(chart.notes.map((x) => [x.tick, x.dur])).toEqual([
      [0, 480],
      [480, 480],
      [960, 960],
    ]);
  });

  it('a measure lasts as long as its longest part', () => {
    const { chart } = read(score([], { parts: [[`${attrs()}${n('C', 5, 4)}`, n('D', 5, 4)], [`${attrs('<clef><sign>F</sign></clef>')}${n('C', 3, 4)}${n('E', 3, 2)}`, n('D', 3, 4)]] }));
    expect(chart.bars.map((b) => [b.startTick, b.endTick])).toEqual([
      [0, 2880],
      [2880, 4800],
    ]);
    expect(chart.notes.find((x) => x.midi === 74)?.tick).toBe(2880);
  });

  it('a third staff in a piano part gets its own track', () => {
    const { chart } = read(score([`${attrs('<staves>2</staves>')}${n('C', 5, 4, '<staff>1</staff>')}<backup><duration>4</duration></backup>${n('C', 3, 4, '<staff>2</staff>')}<backup><duration>4</duration></backup>${n('C', 2, 4, '<staff>3</staff>')}`]));
    expect(chart.tracks.map((t) => [t.id, t.hand])).toEqual([
      ['p1s1', 'RH'],
      ['p1s2', 'LH'],
      ['p1s3', 'LH'],
    ]);
  });

  it('the first part that marks a tempo speaks for the score', () => {
    const { chart } = read(score([], { parts: [[`${attrs()}<sound tempo="80"/>${n('C', 5, 4)}`], [`${attrs()}<sound tempo="150"/>${n('C', 4, 2)}<sound tempo="40"/>${n('D', 4, 2)}`]] }));
    expect(chart.tempoMap).toEqual([{ tick: 0, bpm: 80 }]);
  });

  it('ft_Y_04.AC3 dynamic marks go on the next note of their staff; a mark the game has no sign for is said', () => {
    const dyn = (mark: string, staff = 1) => `<direction><direction-type><dynamics><${mark}/></dynamics></direction-type><staff>${staff}</staff></direction>`;
    const { chart, warnings } = read(
      score([`${attrs('<staves>2</staves>')}${dyn('p')}${n('C', 5, 2, '<staff>1</staff>')}${dyn('rfz')}${n('D', 5, 2, '<staff>1</staff>')}<backup><duration>4</duration></backup>${dyn('f', 2)}${n('C', 3, 4, '<staff>2</staff>')}`, `${n('E', 5, 4, '<staff>1</staff><notations><dynamics><mf/></dynamics></notations>')}${dyn('ff', 2)}`]),
    );
    expect(chart.notes.map((x) => [x.midi, x.dynamic])).toEqual([
      [48, 'f'],
      [72, 'p'],
      [74, undefined],
      [76, 'mf'],
    ]);
    expect(warnings).toEqual(expect.arrayContaining(['dynamic marks other than pp, p, mp, mf, f, ff, sf, sfz and fp left out', 'dynamic marks after the last note of their staff left out']));
  });

  it('core_09.AC86, core_09.AC87 wedges and sudden accents come in; a wedge that never stops is said', () => {
    const sign = (inner: string) => `<direction><direction-type>${inner}</direction-type><staff>1</staff></direction>`;
    const wedge = (type: string) => sign(`<wedge type="${type}"/>`);
    const { chart, warnings } = read(score([
      `${attrs()}${wedge('crescendo')}${n('C', 4, 1)}${n('D', 4, 1)}${wedge('stop')}${wedge('diminuendo')}${n('E', 4, 1)}${n('F', 4, 1)}${wedge('stop')}`,
      `${sign('<dynamics><sfz/></dynamics>')}${n('G', 4, 2)}${sign('<dynamics><fp/></dynamics>')}${n('A', 4, 1)}${wedge('crescendo')}${n('B', 4, 1)}`,
    ]));
    expect(chart.directions).toEqual([{ track: 'p1s1', kind: 'crescendo', startTick: 0, endTick: 960 }, { track: 'p1s1', kind: 'diminuendo', startTick: 960, endTick: 1920 }]);
    expect(chart.notes.map((x) => x.sudden)).toEqual([undefined, undefined, undefined, undefined, 'sfz', 'fp', undefined]);
    expect(warnings).toContain('hairpins that never end left out');
  });

  it('ft_Y_04.AC3 slurs join notes of one voice; across voices, nested or unclosed ones are said', () => {
    const slur = (type: string, number = 1) => `<notations><slur type="${type}" number="${number}"/></notations>`;
    const { chart, warnings } = read(
      score([
        `${attrs()}${n('C', 4, 1, slur('start'))}${n('D', 4, 1, slur('start', 2))}${n('E', 4, 1, slur('stop', 2))}${n('F', 4, 1, slur('stop'))}`,
        `${n('G', 4, 1, `<voice>1</voice>${slur('start')}`)}<backup><duration>1</duration></backup>${n('B', 3, 1, `<voice>2</voice>${slur('stop')}`)}${n('A', 4, 1, slur('stop', 3))}${n('B', 4, 2, slur('start', 4))}`,
      ]),
    );
    expect(chart.slurs).toEqual([{ track: 'p1s1', voice: 1, startTick: 0, endTick: 1440 }]);
    expect(warnings).toEqual(
      expect.arrayContaining(['nested or overlapping slurs kept as the outer one', 'slurs across staves or voices, or on one chord, left out', 'slur ends with no start left out', 'slurs that never end left out']),
    );
  });

  it('core_09.AC128 a slur that starts on the note where another ends is kept beside it', () => {
    const slur = (type: string) => `<notations><slur type="${type}"/></notations>`;
    const { chart, warnings } = read(score([`${attrs()}${n('C', 4, 1, slur('start'))}${n('D', 4, 1, `<notations><slur type="stop"/><slur type="start"/></notations>`)}${n('E', 4, 2, slur('stop'))}`]));
    expect(chart.slurs).toEqual([{ track: 'p1s1', voice: 1, startTick: 0, endTick: 480 }, { track: 'p1s1', voice: 1, startTick: 480, endTick: 960 }]);
    expect(warnings.some((w) => w.includes('slurs'))).toBe(false);
  });

  it('keeps rests, skips cue notes, and says what it could not play', () => {
    const { chart, warnings } = read(
      score([
        `${attrs()}${rest(1, '<voice>1</voice>')}<note><cue/><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration></note><note><unpitched><display-step>E</display-step><display-octave>4</display-octave></unpitched><duration>1</duration></note>${n('C', 4, 1)}<note><pitch><step>H</step><octave>4</octave></pitch><duration>1</duration></note>${n('C', 4, 0)}`,
      ]),
    );
    expect(chart.notes.map((x) => x.tick)).toEqual([1440]);
    expect(chart.rests).toEqual([{ tick: 0, dur: 480, track: 'p1s1', voice: 1, bar: 0 }]);
    expect(warnings).toEqual(expect.arrayContaining(['unpitched (percussion) notes left out', 'notes with no readable pitch left out']));
  });

  it('tempo from a number, a metronome mark (dotted beats too), or a tempo word, else the default', () => {
    const at = (head: string, extra = '') => read(score([`${attrs()}${head}${n('C', 4, 4)}`, `${extra}${n('D', 4, 4)}`]));
    const words = (text: string) => `<direction><direction-type><words>${text}</words></direction-type></direction>`;
    const metro = (unit: string, dots: number, per: number) => `<direction><direction-type><metronome><beat-unit>${unit}</beat-unit>${'<beat-unit-dot/>'.repeat(dots)}<per-minute>${per}</per-minute></metronome></direction-type></direction>`;
    expect(at(metro('quarter', 1, 60)).chart.tempoMap).toEqual([{ tick: 0, bpm: 90 }]);
    expect(at(metro('half', 0, 50), metro('eighth', 0, 200)).chart.tempoMap).toEqual([{ tick: 0, bpm: 100 }]); // the same speed twice is one entry
    const word = at(words('Allegro ma non troppo'), words('Adagio'));
    expect(word.chart.tempoMap).toEqual([
      { tick: 0, bpm: 132 },
      { tick: 1920, bpm: 70 },
    ]);
    expect(word.warnings).toContain('tempo read from the tempo words only');
    expect(at(`${words('Andante')}<sound tempo="80"/>`).chart.tempoMap).toEqual([{ tick: 0, bpm: 80 }]);
    expect(at('<sound tempo="100"/>', '<sound tempo="120"/><sound tempo="100"/>').chart.tempoMap).toEqual([{ tick: 0, bpm: 100 }]); // a change taken back at once is none
    const none = at('');
    expect(none.chart.tempoMap).toEqual([{ tick: 0, bpm: DEFAULT_BPM }]);
    expect(none.warnings).toContain(`no tempo in the score: ${DEFAULT_BPM} a minute assumed`);
    expect(tempoFromWords('dolce')).toBeUndefined();
    expect(tempoFromWords('Presto.')).toBe(176);
  });

  it('ft_Y_04.AC58 a key signature first written in a later measure is a change there: no key before it is C', () => {
    // synthetic: no key in measure 1, one flat in measure 2 (Beyer Op. 101 No. 56's reading, the real case in tools/import/realCases.ts)
    const later = `<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>`;
    const { chart } = read(score([`${later}${n('C', 4, 4)}`, `<attributes><key><fifths>-1</fifths></key></attributes>${n('B', 4, 4, '<alter>-1</alter>')}`]));
    expect(chart.keyMap).toEqual([
      { tick: 0, fifths: 0, mode: 'major' },
      { tick: 1920, fifths: -1, mode: 'major' },
    ]);
  });

  it('ft_Y_04.AC60 a system whose measures fall short of its width marks a measure the reader left out', () => {
    // synthetic: a page 1000 wide with margins 50 and 50, systems with margins 40 and 10: each system is 850 wide
    const layout = '<defaults><page-layout><page-width>1000</page-width><page-margins type="both"><left-margin>50</left-margin><right-margin>50</right-margin></page-margins></page-layout></defaults>';
    const sys = (fresh: boolean) => `<print${fresh ? ' new-system="yes"' : ''}><system-layout><system-margins><left-margin>40</left-margin><right-margin>10</right-margin></system-margins></system-layout></print>`;
    const m = (number: number, width: number, inner: string) => `<measure number="${number}" width="${width}">${inner}${n('C', 4, 4)}</measure>`;
    const text = (widths: number[][]) => {
      let k = 0;
      const measures = widths.flatMap((line, s) => line.map((w, i) => m(++k, w, `${i === 0 ? sys(s > 0) : ''}${k === 1 ? attrs() : ''}`)));
      return `<?xml version="1.0"?><score-partwise version="4.0">${layout}<part-list/><part id="P1">${measures.join('')}</part></score-partwise>`;
    };
    const marks = (widths: number[][]) => {
      const r = musicXmlToChart(text(widths), 'w');
      if (!r.ok) throw new Error(r.reason);
      return r.marks.shortSystems;
    };
    // whole systems agree within a few tenths; the second lost a measure of about 70
    expect(marks([[300, 275, 272], [280, 280, 290]])).toBeUndefined();
    expect(marks([[300, 275, 272], [280, 497]])).toEqual([3]);
    // a score with no widths says nothing
    const bare = musicXmlToChart(text([[300, 275, 272], [280, 497]]).replace(/ width="\d+"/g, ''), 'w');
    expect(bare.ok && bare.marks).toMatchObject({ systemStarts: [0, 3] });
    expect(bare.ok && bare.marks.shortSystems).toBeUndefined();
  });

  it('ft_Y_04.AC60 a page drawn to its own scale is measured by its fullest system (real case gurlitt-82-page-scale)', () => {
    // synthetic: page 2's systems all fall 40 short, and one of them lost a measure of about 70 besides
    const layout = '<defaults><page-layout><page-width>1000</page-width><page-margins type="both"><left-margin>50</left-margin><right-margin>50</right-margin></page-margins></page-layout></defaults>';
    const sys = (how: string) => `<print${how}><system-layout><system-margins><left-margin>40</left-margin><right-margin>10</right-margin></system-margins></system-layout></print>`;
    const text = (pages: number[][][]) => {
      let k = 0;
      const measures = pages.flatMap((systems, p) => systems.flatMap((line, s) => line.map((w, i) => `<measure number="${++k}" width="${w}">${i === 0 ? sys(p > 0 && s === 0 ? ' new-page="yes"' : p + s > 0 ? ' new-system="yes"' : '') : ''}${k === 1 ? attrs() : ''}${n('C', 4, 4)}</measure>`)));
      return `<?xml version="1.0"?><score-partwise version="4.0">${layout}<part-list/><part id="P1">${measures.join('')}</part></score-partwise>`;
    };
    const marks = (pages: number[][][]) => {
      const r = musicXmlToChart(text(pages), 'w');
      if (!r.ok) throw new Error(r.reason);
      return r.marks.shortSystems;
    };
    expect(marks([[[300, 275, 272], [280, 280, 290]], [[300, 255, 255], [270, 270, 270]]])).toBeUndefined();
    expect(marks([[[300, 275, 272], [280, 280, 290]], [[300, 255, 255], [270, 270, 270], [270, 470]]])).toEqual([12]);
    // the first page gives the width: there a system short by 40 beside a full one is still a lost measure
    expect(marks([[[300, 275, 272], [280, 280, 250]]])).toEqual([3]);
    // a page of one system has nothing to be measured against but the page
    expect(marks([[[300, 275, 272], [280, 280, 290]], [[300, 255, 255]]])).toEqual([6]);
  });

  it('ft_Y_04.AC62 a courtesy key at a system\'s end excuses its shortfall, and a sliver of a bar there is that key read as a bar', () => {
    // synthetic: as above, each system 850 wide; the third system opens in one sharp
    const layout = '<defaults><page-layout><page-width>1000</page-width><page-margins type="both"><left-margin>50</left-margin><right-margin>50</right-margin></page-margins></page-layout></defaults>';
    const sys = (fresh: boolean) => `<print${fresh ? ' new-system="yes"' : ''}><system-layout><system-margins><left-margin>40</left-margin><right-margin>10</right-margin></system-margins></system-layout></print>`;
    const marks = (widths: number[][], keyAt: number) => {
      let k = 0;
      const measures = widths.flatMap((line, s) =>
        line.map((w, i) => {
          k++;
          const head = `${i === 0 ? sys(s > 0) : ''}${k === 1 ? attrs() : ''}${i === 0 && s === keyAt ? '<attributes><key><fifths>1</fifths></key></attributes>' : ''}`;
          return `<measure number="${k}" width="${w}">${head}${n('C', 4, 4)}</measure>`;
        }),
      );
      const r = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0">${layout}<part-list/><part id="P1">${measures.join('')}</part></score-partwise>`, 'w');
      if (!r.ok) throw new Error(r.reason);
      return { short: r.marks.shortSystems, courtesy: r.marks.courtesyBars };
    };
    // the second system is 40 short before the new key: a courtesy key, not a lost measure
    expect(marks([[300, 275, 272], [280, 280, 250], [425, 425]], 2)).toEqual({ short: undefined, courtesy: undefined });
    // with no new key after it, the same shortfall is a lost measure
    expect(marks([[300, 275, 272], [280, 280, 250], [425, 425]], -1)).toEqual({ short: [3], courtesy: undefined });
    // a lost measure of about 76 is still one, courtesy key or not
    expect(marks([[300, 275, 272], [280, 494], [425, 425]], 2)).toEqual({ short: [3], courtesy: undefined });
    // the first system ends in a bar 39 wide before the new key: the courtesy key read as a bar
    expect(marks([[300, 275, 233, 39], [425, 425]], 1)).toEqual({ short: undefined, courtesy: [3] });
  });

  it('ft_Y_04.AC61 a key for one staff only, or a different key per staff, is marked', () => {
    const two = (keys: string) => {
      const r = musicXmlToChart(score([`${attrs('<staves>2</staves>')}${n('C', 4, 4, '<staff>1</staff>')}`, `<attributes>${keys}</attributes>${n('C', 4, 4, '<staff>1</staff>')}`]), 'k');
      if (!r.ok) throw new Error(r.reason);
      return r.marks.staffKeys;
    };
    // synthetic: Audiveris wrote key number 2 alone (Beyer Op. 101 No. 83), or two keys that differ (the E major scale)
    expect(two('<key number="2"><fifths>-1</fifths></key>')).toEqual([1]);
    expect(two('<key number="1"><fifths>4</fifths></key><key number="2"><fifths>2</fifths></key>')).toEqual([1]);
    // the same key named for each staff, or one key for both, is the print's own
    expect(two('<key number="1"><fifths>4</fifths></key><key number="2"><fifths>4</fifths></key>')).toBeUndefined();
    expect(two('<key><fifths>4</fifths></key>')).toBeUndefined();
  });

  it('meter and key changes fall on bar lines; no time signature is 4/4, said', () => {
    const { chart } = read(score([`${attrs()}${n('C', 4, 4)}`, `<attributes><key><fifths>-2</fifths></key><time><beats>3+2</beats><beat-type>8</beat-type></time></attributes>${n('C', 4, 2)}${n('D', 4, 1)}`]));
    expect(chart.meterMap).toEqual([
      { tick: 0, num: 4, den: 4 },
      { tick: 1920, num: 5, den: 8 },
    ]);
    expect(chart.keyMap).toEqual([
      { tick: 0, fifths: 0, mode: 'major' },
      { tick: 1920, fifths: -2, mode: 'major' },
    ]);
    expect(chart.bars[1]).toEqual({ index: 1, startTick: 1920, endTick: 1920 + 1440 });
    const bare = read(score([`<attributes><divisions>1</divisions><time><beats>common</beats><beat-type>4</beat-type></time><key><cancel>1</cancel></key></attributes>${n('C', 4, 4)}`]));
    expect(bare.warnings).toEqual(expect.arrayContaining(['no time signature: 4/4 assumed', 'time signatures that are not a number over a number ignored', 'keys without fifths (non-traditional keys) read as C']));
  });

  it('plain repeats are kept, and a missing start repeats from the top', () => {
    const fwd = '<barline location="left"><repeat direction="forward"/></barline>';
    const back = '<barline location="right"><repeat direction="backward"/></barline>';
    const bars = (b: string[]) => read(score([`${attrs()}${n('C', 4, 4)}${b[0] ?? ''}`, `${n('D', 4, 4)}${b[1] ?? ''}`, `${n('E', 4, 4)}${b[2] ?? ''}`]));
    expect(bars(['', back, '']).chart.repeats).toEqual([{ startBar: 0, endBar: 1 }]);
    expect(bars(['', `${fwd}${back}`, '']).chart.repeats).toEqual([{ startBar: 1, endBar: 1 }]);
    expect(bars(['', back, `${fwd}${back}`]).chart.repeats).toEqual([
      { startBar: 0, endBar: 1 },
      { startBar: 2, endBar: 2 },
    ]);
  });

  // synthetic: no real reading with endings is in the fixtures yet; the shapes are those of public-domain scores (rags, quartets)
  describe('first and second endings (core_09.AC45, core_09.AC46)', () => {
    const left = (inner: string) => `<barline location="left">${inner}</barline>`;
    const right = (inner: string) => `<barline location="right">${inner}</barline>`;
    const open = (number: string) => `<ending number="${number}" type="start"/>`;
    const close = (number: string, type = 'stop') => `<ending number="${number}" type="${type}"/>`;
    const fwd = '<repeat direction="forward"/>', back = '<repeat direction="backward"/>';
    const lost = 'repeats with endings other than a first and a second not kept: their bars count once, as written';
    /** A score of one whole note a bar, `marks` the barlines of each bar; `parts` parts write the same ones. */
    const bars = (marks: string[], parts = 1) => {
      const part = marks.map((m, i) => `${i === 0 ? attrs() : ''}${m}${n('CDEFGAB'[i % 7]!, 4, 4)}`);
      const { chart, warnings } = read(score([], { parts: Array.from({ length: parts }, (_, p) => (p === 0 ? [`<sound tempo="90"/>${part[0]!}`, ...part.slice(1)] : part)) }));
      return { chart, warnings, played: playedRanges(chart).flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i + 1)).join(' ') };
    };

    it('core_09.AC45 plays the first ending the first time and the second in its place, and keeps the other repeats of the piece', () => {
      const r = bars(['', left(fwd), left(open('1')) + right(close('1') + back), left(open('2')) + right(close('2', 'discontinue')), '', right(back), ''], 2);
      expect(r.chart.repeats).toEqual([
        { startBar: 1, endBar: 2, endings: { first: { startBar: 2, endBar: 2 }, second: { startBar: 3, endBar: 3 } } },
        { startBar: 4, endBar: 5 },
      ]);
      expect(r.played).toBe('1 2 3 2 4 5 6 5 6 7');
      expect(r.warnings).toEqual([]);
    });

    it('core_09.AC45 reads endings of several bars, their numbers written "1." and "2."', () => {
      const r = bars(['', left(open('1.')), right(close('1.') + back), left(open('2.')), right(close('2.')), '']);
      expect(r.played).toBe('1 2 3 1 4 5 6');
      expect(r.warnings).toEqual([]);
    });

    it('core_09.AC45 a first ending with no end runs to its repeat sign, and a first with no second is left out the second time', () => {
      const open1 = bars(['', left(open('1')), right(back), left(open('2')), '']);
      expect(open1.chart.repeats).toEqual([{ startBar: 0, endBar: 2, endings: { first: { startBar: 1, endBar: 2 }, second: { startBar: 3, endBar: 3 } } }]);
      const short = bars(['', left(open('1')) + right(close('1')), right(back), left(open('2')) + right(close('2')), '']);
      expect(short.played).toBe('1 2 3 1 4 5');
      const alone = bars(['', left(open('1')) + right(close('1') + back), '', '']);
      expect(alone.played).toBe('1 2 1 3 4');
      expect(alone.warnings).toEqual([]);
    });

    it('core_09.AC45 a repeat that starts under the second bracket ends it, and one that starts with it is not played wrong in silence', () => {
      const first = left(open('1')) + right(close('1') + back);
      const under = bars(['', first, left(open('2')), left(fwd) + right(close('2')), right(back), '']);
      expect(under.played).toBe('1 2 1 3 4 5 4 5 6');
      expect(under.warnings).toEqual([]);
      // the bar would be the second ending and the start of the next repeat at once
      const withIt = bars(['', first, left(open('2') + fwd) + right(close('2')), right(back), '']);
      const noStart = bars(['', first, '', right(back), '']);
      expect([withIt.played, noStart.played]).toEqual(['1 2 3 4 5', '1 2 3 4 3 4 5']);
      for (const r of [withIt, noStart]) expect(r.warnings).toContain(lost);
    });

    it('core_09.AC45 leaves out only the repeat whose endings it cannot play, and says so', () => {
      const plain = [right(back), ''];
      const third = [left(open('1, 2')) + right(close('1, 2') + back), left(open('3')) + right(close('3')), ''];
      const thrice = [left(open('1')) + right(close('1') + back), left(open('2')) + right(close('2') + back), left(open('3')) + right(close('3')), ''];
      const firstLost = [right(close('') + back), left(open('2')) + right(close('2')), ''];
      const nothingAfter = [left(open('1')) + right(close('1') + back)];
      for (const odd of [third, thrice, firstLost, nothingAfter]) {
        const r = bars([...plain, ...odd]);
        expect(r.chart.repeats).toEqual([{ startBar: 0, endBar: 0 }]);
        expect(r.warnings).toContain(lost);
      }
    });
  });

  it('says so when the signs of a score lead nowhere (a D.S. with no segno) or it repeats more than twice, which the piece does not keep', () => {
    const jump = 'jumps (D.C., D.S., Fine, Coda) not kept: the bars count once, as written';
    const words = (text: string) => `<direction><direction-type><words>${text}</words></direction-type></direction>`;
    const read1 = (extra: string) => read(score([`${attrs()}${n('C', 4, 4)}${extra}`])).warnings;
    for (const text of ['D.C. al Fine', 'D. S. al Coda', 'DC al Fine', 'D.C al Fine', 'dal segno', 'To Coda', 'Fine', 'Fine.']) expect(read1(words(text)), text).toContain(jump);
    expect(read1('<direction><direction-type><words/></direction-type><sound dalsegno="s"/></direction>')).toContain(jump);
    for (const text of ['Allegro', 'con fine espressione', 'dolce', 'm.d. s.']) expect(read1(words(text)), text).not.toContain(jump);
    const thrice = '<barline location="right"><repeat direction="backward" times="3"/></barline>';
    expect(read1(thrice)).toContain('repeats played more than twice kept as played twice');
    expect(read1(thrice.replace('3', '2'))).not.toContain('repeats played more than twice kept as played twice');
  });

  it('parts of one staff take their hand from the clef; staves past the second are left hand', () => {
    const { chart, warnings } = read(
      score([], {
        parts: [
          [`${attrs('<clef><sign>G</sign></clef>')}${n('C', 5, 4)}`],
          [`${attrs('<clef><sign>F</sign></clef>')}${n('C', 3, 4)}`],
          [`${attrs('<staves>3</staves><clef number="3"><sign>F</sign></clef>')}${n('C', 2, 4, '<staff>3</staff>')}`],
        ],
      }),
    );
    expect(chart.tracks.map((t) => [t.id, t.hand, t.clef])).toEqual([
      ['p1s1', 'RH', 'treble'],
      ['p2s1', 'LH', 'bass'],
      ['p3s3', 'LH', 'bass'],
    ]);
    expect(warnings).toContain('staves past the second read as the left hand');
  });

  it('notes what it simplified: microtones, C clefs, a fifth voice, a backup past the start', () => {
    const voices = [1, 2, 3, 4, 5].map((v) => `${n('C', 4, 4, `<voice>${v}</voice>`)}<backup><duration>4</duration></backup>`).join('');
    const { chart, warnings } = read(
      score([`${attrs('<clef><sign>C</sign></clef>')}${voices}<backup><duration>9</duration></backup>${n('D', 4, 4, '<alter>0.5</alter>')}`, `<attributes><clef><sign>F</sign></clef></attributes>${n('E', 3, 4)}`]),
    );
    expect(new Set(chart.notes.map((x) => x.voice))).toEqual(new Set([1, 2, 3, 4]));
    expect(warnings).toEqual(
      expect.arrayContaining([
        'C clefs read as treble',
        'voices past the fourth in a staff merged into the fourth',
        'a backup past the start of a measure clamped',
        'microtones rounded to the nearest semitone',
      ]),
    );
  });

  it.each([
    ['<a', 'not readable XML'],
    ['<score-timewise/>', 'score-timewise'],
    ['<opus/>', 'not a MusicXML score (the root is <opus>)'],
    ['<score-partwise><part id="P1"/></score-partwise>', 'no measures'],
    [score([`${attrs()}${rest(4)}`]), 'no notes to play'],
  ])('ft_Y_04.AC3 refuses what is not a readable score, saying why: %#', (text, reason) => {
    expect(musicXmlToChart(text, 'x')).toEqual({ ok: false, reason: expect.stringContaining(reason) });
  });

  it('reports a reading that breaks a chart rule instead of returning a broken chart', () => {
    const result = musicXmlToChart(score([`${attrs()}${n('C', 4, 4, '<voice>1</voice>')}<note><grace/><pitch><step>C</step><octave>4</octave></pitch></note>`]), 'x');
    expect(result.ok).toBe(true); // a grace left at the end is dropped, not a broken chart
    const bad = musicXmlToChart(score([`${attrs()}${n('C', 4, 4)}`]), '');
    expect(bad).toEqual({ ok: false, reason: expect.stringContaining('broke a chart rule') });
  });

  it('ft_Y_04.AC19 says where pages and systems start, and where double bar lines, repeat signs and rehearsal marks stand', () => {
    const q = n('C', 4, 4);
    const upper = [
      `${attrs()}${q}`,
      `<print new-system="yes"/>${q}<barline location="right"><bar-style>light-light</bar-style></barline>`,
      `<barline location="left"><repeat direction="forward"/></barline><direction><direction-type><rehearsal>Trio</rehearsal></direction-type></direction>${q}`,
      `<print new-page="yes"/>${q}<barline location="right"><bar-style>light-heavy</bar-style><repeat direction="backward"/></barline>`,
      `${q}<barline location="right"><bar-style>light-heavy</bar-style></barline>`,
    ];
    // a second part's own words are not the score's
    const lower = [`${attrs()}${q}`, `<print new-system="yes"/>${q}`, `<direction><direction-type><rehearsal>X</rehearsal></direction-type></direction>${q}`, q, q];
    const result = musicXmlToChart(
      score(upper, { parts: [upper, lower] }),
      'test',
    );
    if (!result.ok) throw new Error(result.reason);
    expect(result.marks).toEqual({
      pageStarts: [0, 3],
      newPages: [3],
      systemStarts: [0, 1, 3],
      sectionEnds: [1, 3, 4],
      // the closing light-heavy line with no repeat sign is a final barline (core_08 rule 22)
      finalBars: [4],
      meterShown: [0],
      rehearsals: [{ bar: 2, text: 'Trio' }],
    });
  });

  it('a score without layout marks starts one page and one system at its first bar', () => {
    const result = musicXmlToChart(score([`${attrs()}${n('C', 4, 4)}`, n('D', 4, 4)]), 'test');
    if (!result.ok) throw new Error(result.reason);
    expect(result.marks).toEqual({ pageStarts: [0], systemStarts: [0], sectionEnds: [], meterShown: [0], rehearsals: [] });
  });

  it('a movement title stands in for a missing work title, then the id', () => {
    expect(read(score([`${attrs()}${n('C', 4, 4)}`], { head: '<movement-title>Menuet</movement-title>' })).chart.title).toBe('Menuet');
    expect(read(score([`${attrs()}${n('C', 4, 4)}`])).chart.title).toBe('test');
  });
});

describe('the score inside a .mxl (ft_Y_04.AC4)', () => {
  it('ft_Y_04.AC4 is the rootfile META-INF/container.xml names, else the first score file', () => {
    const container = '<container><rootfiles><rootfile full-path="music/score.xml" media-type="application/vnd.recordare.musicxml+xml"/></rootfiles></container>';
    expect(mxlRootPath(container, ['META-INF/container.xml', 'music/score.xml'])).toBe('music/score.xml');
    expect(mxlRootPath(container, ['META-INF/container.xml', 'other.musicxml'])).toBe('other.musicxml');
    expect(mxlRootPath('<broken', ['META-INF/container.xml', 'a.xml'])).toBe('a.xml');
    expect(mxlRootPath(undefined, ['META-INF/x.xml'])).toBeUndefined();
  });
});

describe('articulation marks (ft_Y_04.AC41)', () => {
  const marked = (inner: string) => `<notations>${inner}</notations>`;
  it('ft_Y_04.AC41 two opposed signs on the notes of one chord come in as one, so the piece still compiles', () => {
    const second = n('E', 5, 1, marked('<articulations><strong-accent/><staccatissimo/></articulations>')).replace('<note>', '<note><chord/>');
    const { chart } = read(score([`${attrs('', 1)}${n('C', 5, 1, marked('<articulations><accent/><staccato/></articulations>'))}${second}${n('F', 5, 3)}`]));
    expect(chart.notes.slice(0, 2).map((x) => x.articulations)).toEqual([['staccatissimo', 'accent'], ['staccatissimo', 'accent']]);
  });

  it('ft_Y_04.AC41 staccato, accent and fermata are read onto their notes, a staccatissimo, a tenuto and a strong accent (a marcato) too', () => {
    const bar = [
      n('C', 5, 1, marked('<articulations><staccato/></articulations>')),
      n('D', 5, 1, marked('<articulations><accent/><staccato/></articulations>')),
      n('E', 5, 1, marked('<articulations><staccatissimo/><strong-accent/></articulations>')),
      n('F', 5, 1, marked('<fermata/>')),
    ].join('');
    const { chart } = read(score([`${attrs('', 1)}${bar}`]));
    expect(chart.notes.map((x) => x.articulations)).toEqual([['staccato'], ['staccato', 'accent'], ['staccatissimo', 'marcato'], ['fermata']]);
    const plain = read(score([`${attrs('', 1)}${n('C', 5, 4)}`]));
    expect('articulations' in plain.chart.notes[0]!).toBe(false);
  });

  it('ft_Y_04.AC41 a mark printed on one note of a chord is every note of the chord', () => {
    const chord = `${n('C', 5, 4, marked('<articulations><staccato/></articulations>'))}${n('E', 5, 4, '<chord/>')}${n('G', 5, 4, '<chord/>')}`;
    const { chart } = read(score([`${attrs('', 1)}${chord}`]));
    expect(chart.notes.map((x) => x.articulations)).toEqual([['staccato'], ['staccato'], ['staccato']]);
  });
});

describe('triplets a reader wrote as plain notes (ft_Y_04.AC35)', () => {
  // synthetic, shaped as Audiveris wrote Czerny Op. 599 No. 15: from the second bar each figure of three is plain eighths in
  // a voice of its own, starting on its beat, so the figures overlap
  const figure = (voice: number, steps: [string, number][]) =>
    steps.map(([s, o], i) => n(s, o, 3, `<voice>${voice}</voice><type>eighth</type><staff>1</staff><beam number="1">${i === 0 ? 'begin' : i === 2 ? 'end' : 'continue'}</beam>`)).join('');
  const ceg: [string, number][] = [['C', 5], ['E', 5], ['G', 5]];
  const lh = `${n('C', 4, 24, '<voice>5</voice><staff>2</staff>')}`;
  const spread = (figures: string[], tail = '') =>
    figures.map((f, k) => (k === 0 ? f : `<backup><duration>${9 + 6 * (k - 1)}</duration></backup><forward><duration>${6 * k}</duration><voice>${k + 1}</voice><staff>1</staff></forward>${f}`)).join('') + tail;

  it('ft_Y_04.AC35 overlapping figures of three plain eighths on the beats are read as triplets in one voice, the bar as long as its meter', () => {
    const bar = spread([1, 2, 3, 4].map((v) => figure(v, ceg)), `<backup><duration>27</duration></backup>${lh}`);
    const { chart, warnings } = read(score([`${attrs('<staves>2</staves>', 6)}${bar}`]));
    expect(chart.bars[0]!.endTick).toBe(1920);
    const rh = chart.notes.filter((x) => x.spelling.octave === 5).sort((a, b) => a.tick - b.tick);
    expect(rh.map((x) => [x.tick, x.dur])).toEqual(Array.from({ length: 12 }, (_, i) => [i * 160, 160]));
    expect(new Set(rh.map((x) => x.voice)).size).toBe(1);
    expect(warnings.some((w) => w.includes('read as triplets (4)'))).toBe(true);
  });

  it('ft_Y_04.AC35 a figure ending past the bar is read so too, and a held note after the figures stays as written', () => {
    // E F G, F E D, then a half note: 5 beats as written
    const bar = `${figure(1, [['E', 5], ['F', 5], ['G', 5]])}<backup><duration>9</duration></backup><forward><duration>6</duration><voice>2</voice><staff>1</staff></forward>${figure(2, [['F', 5], ['E', 5], ['D', 5]])}<backup><duration>15</duration></backup><forward><duration>12</duration><voice>3</voice><staff>1</staff></forward>${n('C', 5, 12, '<voice>3</voice><type>half</type><staff>1</staff>')}`;
    const { chart } = read(score([`${attrs('', 6)}${bar}`]));
    expect(chart.bars[0]!.endTick).toBe(1920);
    expect(chart.notes.map((x) => [x.tick, x.dur])).toEqual([[0, 160], [160, 160], [320, 160], [480, 160], [640, 160], [800, 160], [960, 960]]);
  });

  it('ft_Y_04.AC40 figures of three plain eighths back to back in one voice that run past the bar are triplets, one a beat, and what follows moves up', () => {
    // C E G three times, then a quarter: 5.5 beats as written in 4/4 (Czerny Op. 599 No. 31 bar 8 has two figures and a quarter in 3/4)
    const bar = `${figure(1, ceg)}${figure(1, ceg)}${figure(1, ceg)}${n('C', 5, 6, '<voice>1</voice><type>quarter</type><staff>1</staff>')}`;
    const { chart, warnings } = read(score([`${attrs('', 6)}${bar}`]));
    expect(chart.bars[0]!.endTick).toBe(1920);
    expect(chart.notes.map((x) => [x.tick, x.dur])).toEqual([...Array.from({ length: 9 }, (_, i) => [i * 160, 160]), [1440, 480]]);
    expect(warnings.some((w) => w.includes('back to back past the bar'))).toBe(true);
  });

  it('ft_Y_04.AC40 a rest after the figures moves up with them; a voice that would then fall short of its bar, or three sixteenths in 6/8, stay as written', () => {
    const withRest = read(score([`${attrs('', 6)}${figure(1, ceg)}${figure(1, ceg)}${figure(1, ceg)}${rest(6, '<voice>1</voice><staff>1</staff>')}`]));
    expect(withRest.chart.notes.map((x) => x.tick)).toEqual(Array.from({ length: 9 }, (_, i) => i * 160));
    expect(withRest.chart.bars[0]!.endTick).toBe(1920);
    // four figures and nothing after: 6 beats as written, 4 as triplets, so it would fill its 4/4 bar; five figures would not
    const five = read(score([`${attrs('', 6)}${[1, 2, 3, 4, 5].map(() => figure(1, ceg)).join('')}`]));
    expect(five.warnings.some((w) => w.includes('back to back'))).toBe(false);
    const sixEight = attrs('', 6).replace('<beats>4</beats><beat-type>4</beat-type>', '<beats>6</beats><beat-type>8</beat-type>');
    const compound = read(score([`${sixEight}${figure(1, ceg)}${figure(1, ceg)}${figure(1, ceg)}`]));
    expect(compound.warnings.some((w) => w.includes('back to back'))).toBe(false);
  });

  it('ft_Y_04.AC42 a hand queued after the other hand in one voice, past the bar, starts after the rest the reader dropped', () => {
    // printed: LH a quarter; RH an eighth rest, three eighths and a half. Read: the RH in the LH's voice, after its quarter
    const lh = n('G', 3, 4, '<voice>5</voice><type>quarter</type><staff>2</staff>');
    const rh = (tail: string) => `${['C', 'D', 'E'].map((s) => n(s, 5, 2, '<voice>5</voice><type>eighth</type><staff>1</staff>')).join('')}${tail}`;
    const half = n('F', 5, 8, '<voice>5</voice><type>half</type><staff>1</staff>');
    const { chart, warnings } = read(score([`${attrs('<staves>2</staves>', 4)}${lh}${rh(half)}`]));
    expect(chart.bars[0]!.endTick).toBe(1920);
    expect(chart.notes.filter((x) => x.midi >= 72).map((x) => [x.tick, x.dur])).toEqual([[240, 240], [480, 240], [720, 240], [960, 960]]);
    expect(chart.notes.find((x) => x.midi < 60)!.tick).toBe(0);
    expect(warnings.some((w) => w.includes('queued after the other hand'))).toBe(true);
    // the other voices laid out after the queued hand move back with it: the LH's rest of the bar, read from beat 1.5
    const withRest = read(score([`${attrs('<staves>2</staves>', 4)}${lh}${rh(half)}<backup><duration>12</duration></backup>${rest(12, '<voice>6</voice><staff>2</staff>')}`])).chart;
    expect(withRest.bars[0]!.endTick).toBe(1920);
    expect(withRest.rests.map((x) => [x.tick, x.dur])).toEqual([[480, 1440]]);
    // one that runs past the bar by less than the hand waited is left as read
    const short = read(score([`${attrs('<staves>2</staves>', 4)}${lh}${rh(half)}<backup><duration>12</duration></backup>${rest(11, '<voice>6</voice><staff>2</staff>')}`])).chart;
    expect(short.rests.map((x) => x.tick)).toEqual([720]);
    // a triplet written in the queued hand moves with it
    const trip = (s: string) => n(s, 5, 2, '<voice>5</voice><type>eighth</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification><staff>1</staff>');
    const withTriplet = read(score([`${attrs('<staves>2</staves>', 6)}${n('G', 3, 6, '<voice>5</voice><staff>2</staff>')}${trip('C')}${trip('D')}${trip('E')}${n('F', 5, 15, '<voice>5</voice><staff>1</staff>')}`])).chart;
    // printed: an eighth rest, a triplet of eighths, then the rest of the bar; read 3 sixths of a quarter late
    expect(withTriplet.notes.filter((x) => x.midi >= 72).map((x) => x.tick)).toEqual([240, 400, 560, 720]);
    expect(withTriplet.tuplets?.[0]).toMatchObject({ startTick: 240 });
    expect(withTriplet.tuplets?.[0]!.endTick).toBeLessThan(720);
    // a hand that fits its bar, or one too long by more than it waited, stays as read
    const fits = read(score([`${attrs('<staves>2</staves>', 4)}${lh}${rh(n('F', 5, 4, '<voice>5</voice><staff>1</staff>'))}`]));
    expect(fits.chart.notes.filter((x) => x.midi >= 72)[0]!.tick).toBe(480);
    const tooLong = read(score([`${attrs('<staves>2</staves>', 4)}${lh}${rh(`${half}${n('G', 5, 4, '<voice>5</voice><staff>1</staff>')}`)}`]));
    expect(tooLong.warnings.some((w) => w.includes('queued after the other hand'))).toBe(false);
  });

  it('ft_Y_04.AC44 a tuplet mark over one note is left unmarked, the note keeping its length', () => {
    const lone = n('C', 5, 2, '<voice>1</voice><type>eighth</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification><notations><tuplet type="start"/><tuplet type="stop"/></notations>');
    const result = musicXmlToChart(score([`${attrs('', 6)}${lone}${n('D', 5, 22, '<voice>1</voice>')}`]), 'lone');
    if (!result.ok) throw new Error(result.reason);
    expect(result.chart.tuplets ?? []).toEqual([]);
    expect(result.chart.notes.map((x) => [x.tick, x.dur])).toEqual([[0, 160], [160, 1760]]);
    expect(result.warnings).toContain('a tuplet mark over one note left unmarked');
  });

  it('ft_Y_04.AC45 a tie onto a note with a staccato is a slur the reader took for a tie: both notes play, under a slur', () => {
    const tied = (marks: string) => n('D', 5, 2, `<voice>1</voice><tie type="start"/><notations><tied type="start"/>${marks}</notations>`);
    const second = (marks: string) => n('D', 5, 2, `<voice>1</voice><tie type="stop"/><notations><tied type="stop"/>${marks}</notations>`);
    const dot = '<articulations><staccato/></articulations>';
    const portato = read(score([`${attrs()}${tied(dot)}${second(dot)}`]));
    expect(portato.chart.notes.map((x) => [x.tick, x.tieNext ?? false])).toEqual([[0, false], [960, false]]);
    expect(portato.chart.slurs).toEqual([{ track: portato.chart.notes[0]!.track, voice: 1, startTick: 0, endTick: 960 }]);
    expect(portato.warnings.some((w) => w.includes('read as slurs'))).toBe(true);
    // across the bar line, a chord tied: both notes of each chord play, under one slur
    const chordTied = (step: string, chord: boolean, type: 'start' | 'stop', marks: string) => n(step, 5, 1, `${chord ? '<chord/>' : ''}<voice>1</voice><tie type="${type}"/><notations><tied type="${type}"/>${marks}</notations>`);
    const across = read(score([`${attrs()}${n('C', 4, 3, '<voice>1</voice>')}${chordTied('D', false, 'start', '')}${chordTied('F', true, 'start', '')}`, `${chordTied('D', false, 'stop', dot)}${chordTied('F', true, 'stop', dot)}`]));
    expect(across.chart.notes.filter((x) => x.midi > 70).map((x) => [x.tick, x.tieNext ?? false])).toEqual([[1440, false], [1440, false], [1920, false], [1920, false]]);
    expect(across.chart.slurs?.length).toBe(1);
    expect(across.warnings.some((w) => w.includes('overlapping slurs'))).toBe(false);
    // a plain tie, or one whose first note only is marked, stays a tie
    expect(read(score([`${attrs()}${tied(dot)}${second('')}`])).chart.notes[0]!.tieNext).toBe(true);
  });

  it('ft_Y_04.AC45 a chord tied into a held bar stays tied, the fermata on its second note (Bartók, For Children, book 1 No. 8, bars 22 and 23)', () => {
    const half = (step: string, chord: boolean, type: 'start' | 'stop', marks = '') => n(step, 5, 4, `${chord ? '<chord/>' : ''}<voice>1</voice><tie type="${type}"/><notations><tied type="${type}"/>${marks}</notations>`);
    const held = read(score([`${attrs()}${half('D', false, 'start')}${half('F', true, 'start')}`, `${half('D', false, 'stop', '<fermata/>')}${half('F', true, 'stop')}`]));
    expect(held.chart.notes.map((x) => [x.tick, x.tieNext ?? false, x.articulations ?? []])).toEqual([[0, true, []], [0, true, []], [1920, false, ['fermata']], [1920, false, ['fermata']]]);
    expect(held.chart.slurs ?? []).toEqual([]);
    expect(fermataHolds(held.chart)).toEqual([{ tick: 3840, ms: 2000 }]);
  });

  it('ft_Y_04.AC45 an accent on a chord that holds one key over a tie from the other voice is the struck key\'s alone (Bartók, For Children, book 1 No. 23, bars 28 and 29)', () => {
    const accent = '<articulations><accent/></articulations>';
    const bar = `${n('D', 5, 4, '<voice>1</voice>')}<backup><duration>${4}</duration></backup>${n('B', 4, 4, '<voice>2</voice><tie type="start"/><notations><tied type="start"/></notations>')}`;
    const next = `${n('B', 4, 4, `<voice>1</voice><tie type="stop"/><notations><tied type="stop"/>${accent}</notations>`)}${n('C', 5, 4, `<chord/><voice>1</voice><notations>${accent}</notations>`)}`;
    const { chart } = read(score([`${attrs()}${bar}`, next]));
    expect(chart.notes.map((x) => [x.midi, x.tieNext ?? false, x.articulations ?? []])).toEqual([[71, true, []], [74, false, []], [71, false, []], [72, false, ['accent']]]);
    // the same in one voice
    const one = read(score([`${attrs()}${n('B', 4, 4, '<voice>1</voice><tie type="start"/><notations><tied type="start"/></notations>')}`, next])).chart;
    expect(one.notes.map((x) => [x.midi, x.tieNext ?? false, x.articulations ?? []])).toEqual([[71, true, []], [71, false, []], [72, false, ['accent']]]);
  });

  it('ft_Y_04.AC47 divisions of 0 take their unit from the note types, so whole and half notes keep their lengths', () => {
    // Audiveris on Czerny Op. 599 No. 1: a quarter is half a division, written as 0; a whole note lasts 2, a half 1
    const typed = (step: string, octave: number, staff: number, duration: number, type: string) => `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${duration}</duration><type>${type}</type><staff>${staff}</staff></note>`;
    const head = '<attributes><divisions>0</divisions><time symbol="common"><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>';
    const bar = (i: number) => `<measure number="${i}">${i === 1 ? head : ''}${typed('C', 5, 1, 2, 'whole')}<backup><duration>2</duration></backup>${typed('C', 4, 2, 1, 'half')}${typed('E', 4, 2, 1, 'half')}</measure>`;
    const result = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1">${bar(1)}${bar(2)}</part></score-partwise>`, 'zero');
    if (!result.ok) throw new Error(result.reason);
    expect(result.chart.bars.map((b) => b.endTick - b.startTick)).toEqual([1920, 1920]);
    expect(result.chart.notes.map((x) => [x.midi, x.tick, x.dur]).sort((a, b) => a[1]! - b[1]! || a[0]! - b[0]!)).toEqual([[60, 0, 960], [72, 0, 1920], [64, 960, 960], [60, 1920, 960], [72, 1920, 1920], [64, 2880, 960]]);
    expect(result.warnings.some((w) => w.includes('divisions of 0'))).toBe(true);
    // a dotted half (3 halves of a division) and a triplet mark do not sway the unit; the most common value wins
    const more = `<measure number="3"><note><pitch><step>D</step><octave>5</octave></pitch><duration>1.5</duration><type>half</type><dot/><staff>1</staff></note><note><pitch><step>E</step><octave>5</octave></pitch><duration>0.5</duration><type>quarter</type><staff>1</staff></note><backup><duration>2</duration></backup><note><pitch><step>C</step><octave>3</octave></pitch><duration>1</duration><type>quarter</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification><staff>2</staff></note>${typed('C', 3, 2, 1, 'half')}</measure>`;
    const dotted = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1">${bar(1)}${more}</part></score-partwise>`, 'dotted');
    if (!dotted.ok) throw new Error(dotted.reason);
    expect(dotted.chart.notes.filter((x) => x.track === dotted.chart.tracks[0]!.id && x.tick >= 1920).map((x) => [x.midi, x.tick - 1920, x.dur])).toEqual([[74, 0, 1440], [76, 1440, 480]]);
  });

  it('ft_Y_04.AC64 a dot read as a second note head a step up is put back as the dot only where the bar is short by it (real case gurlitt-82-19-dot-as-note)', () => {
    const nt = (step: string, octave: number, staff: number, d: number, chord = false) => `<note>${chord ? '<chord/>' : ''}<pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${d}</duration><staff>${staff}</staff></note>`;
    const head = '<attributes><divisions>1</divisions><time><beats>3</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>G</sign><line>2</line></clef></attributes>';
    const lhOf = (rh: string, lh: string, back: number) => {
      const result = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1"><measure number="1">${head}${rh}<backup><duration>${back}</duration></backup>${lh}</measure></part></score-partwise>`, 'dot');
      if (!result.ok) throw new Error(result.reason);
      return result.chart.notes.filter((n) => n.track === 'lh').map((n) => [n.tick, n.dur, n.midi]);
    };
    const rh = nt('C', 5, 1, 1) + nt('E', 5, 1, 1) + nt('G', 5, 1, 1);
    // C4 and D4 halves in 3/4 beside a full right hand: the D4 is the dot
    expect(lhOf(rh, nt('C', 4, 2, 2) + nt('D', 4, 2, 2, true), 3)).toEqual([[0, 1440, 60]]);
    // a third is no dot's mark: left as read
    expect(lhOf(rh, nt('C', 4, 2, 2) + nt('E', 4, 2, 2, true), 3)).toEqual([[0, 960, 60], [0, 960, 64]]);
    // a printed second that fills its bar is left as it is
    expect(lhOf(rh, nt('C', 4, 2, 3) + nt('D', 4, 2, 3, true), 3)).toEqual([[0, 1440, 60], [0, 1440, 62]]);
    // both staves short (a bar printed short): left as read
    expect(lhOf(nt('C', 5, 1, 1) + nt('E', 5, 1, 1), nt('C', 4, 2, 2) + nt('D', 4, 2, 2, true), 2)).toEqual([[0, 960, 60], [0, 960, 62]]);
  });

  it('ft_Y_04.AC67 a chord head closer than two spaces to its stem\'s end is a fingering digit and is left out (real case gurlitt-82-26-finger-as-note)', () => {
    const nt = (step: string, octave: number, stem: string, chord = false) => `<note>${chord ? '<chord/>' : ''}<pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>4</duration><type>whole</type>${stem}<staff>2</staff></note>`;
    const head = '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>';
    const lhOf = (lh: string) => {
      const result = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1"><measure number="1">${head}<note><pitch><step>C</step><octave>5</octave></pitch><duration>4</duration><staff>1</staff></note><backup><duration>4</duration></backup>${lh}</measure></part></score-partwise>`, 'finger');
      if (!result.ok) throw new Error(result.reason);
      return result.chart.notes.filter((n) => n.track === 'lh').map((n) => n.midi).sort((a, b) => a - b);
    };
    // D3 (20 tenths under the bass staff's top line) with an F2 (45 under) and the stem down to 54: the F2 is the digit
    const down = '<stem default-y="-54">down</stem>';
    expect(lhOf(nt('F', 2, down) + nt('D', 3, down, true))).toEqual([50]);
    // a printed sixth: the stem reaches 3.5 spaces past the F2, and both stay
    const long = '<stem default-y="-80">down</stem>';
    expect(lhOf(nt('F', 2, long) + nt('D', 3, long, true))).toEqual([41, 50]);
    // the stem short of the head left too: not a digit's mark, left as read
    const short = '<stem default-y="-40">down</stem>';
    expect(lhOf(nt('F', 2, short) + nt('D', 3, short, true))).toEqual([41, 50]);
    // a stem going up: the head above it, near its end, is the digit
    const up = '<stem default-y="5">up</stem>';
    expect(lhOf(nt('C', 3, up) + nt('B', 3, up, true))).toEqual([48]);
  });

  it('ft_Y_04.AC49 a lost dot is put back where it fills the bar and the note after it then meets the other staff (synthetic: no real case yet)', () => {
    // Audiveris on Beyer Op. 101 No. 61: the left hand's dotted half read as a half, its quarter a beat early
    const nt = (step: string, octave: number, staff: number, d: number) => `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${d}</duration><staff>${staff}</staff></note>`;
    const head = '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>';
    const read = (rh: string, lh: string, back: number) => {
      const result = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1"><measure number="1">${head}${rh}<backup><duration>${back}</duration></backup>${lh}</measure></part></score-partwise>`, 'dot');
      if (!result.ok) throw new Error(result.reason);
      return result;
    };
    const quarters = nt('C', 5, 1, 1) + nt('D', 5, 1, 1) + nt('E', 5, 1, 1) + nt('F', 5, 1, 1);
    const dotted = nt('E', 5, 1, 3) + nt('F', 5, 1, 1);
    const lhOf = (result: ReturnType<typeof read>) => result.chart.notes.filter((n) => n.track === 'lh').map((n) => [n.tick, n.dur, n.midi]);
    const lost = read(dotted, nt('C', 3, 2, 2) + nt('G', 2, 2, 1), 4);
    expect(lhOf(lost)).toEqual([[0, 1440, 48], [1440, 480, 43]]);
    expect(lost.warnings.some((w) => w.includes('a dot the reader lost'))).toBe(true);
    // a chord takes the dot whole
    const chord = nt('C', 3, 2, 2) + '<note><chord/><pitch><step>E</step><octave>3</octave></pitch><duration>2</duration><staff>2</staff></note>' + nt('G', 2, 2, 1);
    expect(lhOf(read(dotted, chord, 4))).toEqual([[0, 1440, 48], [0, 1440, 52], [1440, 480, 43]]);
    // against a staff that starts a note on every beat a lost closing rest looks the same: left as read
    expect(lhOf(read(quarters, nt('C', 3, 2, 2) + nt('G', 2, 2, 1), 4))).toEqual([[0, 960, 48], [960, 480, 43]]);
    // the last note alone could take the dot: a lost dot or a lost rest, left as read
    expect(lhOf(read(dotted, nt('G', 2, 2, 1) + nt('C', 3, 2, 2), 4))).toEqual([[0, 480, 43], [480, 960, 48]]);
    // a second voice that ends early beside a full first voice of its staff is written so
    const twoVoices = `${nt('C', 3, 2, 4)}<backup><duration>4</duration></backup><note><pitch><step>G</step><octave>3</octave></pitch><duration>2</duration><voice>2</voice><staff>2</staff></note><note><pitch><step>A</step><octave>3</octave></pitch><duration>1</duration><voice>2</voice><staff>2</staff></note>`;
    expect(lhOf(read(dotted, twoVoices, 4))).toEqual([[0, 1920, 48], [0, 960, 55], [960, 480, 57]]);
    // the moved note would meet nothing in the other staff: left as read
    const halves = nt('C', 5, 1, 2) + nt('E', 5, 1, 2);
    expect(lhOf(read(halves, nt('C', 3, 2, 2) + nt('G', 2, 2, 1), 4))).toEqual([[0, 960, 48], [960, 480, 43]]);
    // both staves short (a bar printed short): left as read
    expect(lhOf(read(nt('C', 5, 1, 1) + nt('D', 5, 1, 1) + nt('E', 5, 1, 1), nt('C', 3, 2, 2) + nt('G', 2, 2, 1), 3))).toEqual([[0, 960, 48], [960, 480, 43]]);
  });

  it('ft_Y_04.AC68 a bar that does not fit is timed again from where its signs stand; a guessed dot is named; a bar printed short stays', () => {
    const nt = (step: string, octave: number, staff: number, d: number, type: string, x: number, voice = staff === 1 ? 1 : 5) =>
      `<note default-x="${x}"><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${d}</duration><voice>${voice}</voice><type>${type}</type><staff>${staff}</staff></note>`;
    const back = (d: number) => `<backup><duration>${d}</duration></backup>`;
    const head = '<attributes><divisions>2</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>';
    const whole = nt('C', 5, 1, 8, 'whole', 20) + back(8) + nt('C', 3, 2, 8, 'whole', 20);
    const read = (bar: string) => {
      const measures = [head + whole, whole, bar, whole, whole].map((b, i) => `<measure number="${i + 1}" width="130">${b}</measure>`).join('');
      const result = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1">${measures}</part></score-partwise>`, 'placed');
      if (!result.ok) throw new Error(result.reason);
      const { startTick, endTick } = result.chart.bars[2]!;
      return { marks: result.marks, length: endTick - startTick, rh: result.chart.notes.filter((n) => n.track === 'rh' && n.bar === 2).map((n) => [n.tick - startTick, n.dur, n.midi, n.voice]) };
    };
    // Gurlitt Op. 82 No. 27 bar 3 as Audiveris read it: the run's second half laid over its first as another voice
    const split = nt('C', 5, 1, 2, 'quarter', 17) + nt('D', 5, 1, 2, 'quarter', 40) + back(2) + nt('E', 5, 1, 2, 'quarter', 68, 2) + nt('F', 5, 1, 2, 'quarter', 92, 2) + back(6) + nt('C', 3, 2, 8, 'whole', 16);
    expect(read(split).rh).toEqual([[0, 480, 72, 1], [480, 480, 74, 1], [960, 480, 76, 1], [1440, 480, 77, 1]]);
    expect(read(split).marks.guessedDots).toBeUndefined();
    // a filler rest the reader laid past the overlong bar's end goes, and the bar is whole again (Gurlitt Op. 82 chunk 4)
    const filler = read(nt('C', 5, 1, 2, 'quarter', 17) + nt('D', 5, 1, 2, 'quarter', 40) + nt('E', 5, 1, 2, 'quarter', 68) + nt('F', 5, 1, 2, 'quarter', 92) + '<note><rest measure="yes"/><duration>2</duration><voice>2</voice><staff>1</staff></note>' + back(10) + nt('C', 3, 2, 4, 'half', 16) + nt('D', 3, 2, 2, 'quarter', 68));
    expect(filler.length).toBe(1920);
    expect(filler.rh.map((x) => x[0])).toEqual([0, 480, 960, 1440]);
    // a quarter that lost its dot, the eighth after it over the other hand's fourth eighth
    const lhRun = [18, 35, 52, 69].map((x) => nt('C', 3, 2, 1, 'eighth', x)).join('') + nt('G', 2, 2, 4, 'half', 86);
    const dot = read(nt('C', 5, 1, 2, 'quarter', 17) + nt('D', 5, 1, 1, 'eighth', 69) + nt('E', 5, 1, 4, 'half', 86) + back(7) + lhRun);
    expect(dot.rh).toEqual([[0, 720, 72, 1], [720, 240, 74, 1], [960, 960, 76, 1]]);
    expect(dot.length).toBe(1920);
    // the same bar with no places given stays as read by this mend
    const noPlace = read((nt('C', 5, 1, 2, 'quarter', 17) + nt('D', 5, 1, 4, 'half', 40) + back(6) + nt('C', 3, 2, 8, 'whole', 16)).replace(/ default-x="\d+"/g, ''));
    expect(noPlace.marks.guessedDots).toBeUndefined();
    expect(noPlace.rh).toEqual([[0, 480, 72, 1], [480, 960, 74, 1]]);
  });

  it('ft_Y_04.AC68 a bar that does not fit and holds a quintuplet is left as read, the quintuplet kept (synthetic)', () => {
    const nt = (step: string, staff: number, d: number, type: string, x: number, more = '') =>
      `<note default-x="${x}"><pitch><step>${step}</step><octave>${staff === 1 ? 5 : 3}</octave></pitch><duration>${d}</duration><voice>${staff === 1 ? 1 : 5}</voice><type>${type}</type>${more}<staff>${staff}</staff></note>`;
    const back = (d: number) => `<backup><duration>${d}</duration></backup>`;
    const head = '<attributes><divisions>20</divisions><time><beats>2</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>';
    const whole = nt('C', 1, 40, 'half', 20) + back(40) + nt('C', 2, 40, 'half', 20);
    const read = (group: string) => {
      // a sixteenth short: laid end to end with the five as plain sixteenths, the signs would fill the bar
      const bar = group + nt('D', 1, 10, 'eighth', 64) + nt('E', 1, 5, '16th', 84) + back(35) + nt('C', 2, 40, 'half', 14);
      const measures = [head + whole, whole, bar, whole, whole].map((b, i) => `<measure number="${i + 1}" width="94">${b}</measure>`).join('');
      const result = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1">${measures}</part></score-partwise>`, 'placed');
      if (!result.ok) throw new Error(result.reason);
      return { tuplets: (result.chart.tuplets ?? []).map((t) => [t.actual, t.normal]), timed: result.warnings.some((w) => w.includes('bars timed again')) };
    };
    const five = '<time-modification><actual-notes>5</actual-notes><normal-notes>4</normal-notes></time-modification>';
    expect(read(['C', 'D', 'E', 'F', 'G'].map((step, i) => nt(step, 1, 4, '16th', 14 + 10 * i, five)).join(''))).toEqual({ tuplets: [[5, 4]], timed: false });
  });

  it('ft_Y_04.AC53 a dot on a closing rest is taken off only where the bar is too long by exactly that dot', () => {
    // the real cases are Beyer Op. 101 Nos 66 and 67 (tools/import/realCases.ts); these are the edges around them (synthetic)
    const nt = (step: string, staff: number, d: number) => `<note><pitch><step>${step}</step><octave>${staff === 1 ? 5 : 3}</octave></pitch><duration>${d}</duration><staff>${staff}</staff></note>`;
    const rest = (staff: number, d: number, dot = false) => `<note><rest/><duration>${d}</duration>${dot ? '<dot/>' : ''}<staff>${staff}</staff></note>`;
    const head = '<attributes><divisions>4</divisions><time><beats>2</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>';
    const length = (rh: string, lh: string, back: number) => {
      const result = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1"><measure number="1">${head}${rh}<backup><duration>${back}</duration></backup>${lh}</measure></part></score-partwise>`, 'rest-dot');
      if (!result.ok) throw new Error(result.reason);
      return { bar: result.chart.bars[0]!.endTick, warned: result.warnings.some((w) => w.includes('a dot on a closing rest')) };
    };
    // a full 2/4 bar with a dotted closing quarter rest is printed so (a dotted rest after an eighth): kept
    expect(length(nt('C', 1, 2) + rest(1, 6, true), nt('C', 2, 8), 8)).toEqual({ bar: 960, warned: false });
    // too long by more than the dot: a rhythm misread elsewhere, left for the holds
    expect(length(nt('C', 1, 8) + rest(1, 6, true), nt('C', 2, 8), 14)).toEqual({ bar: 1680, warned: false });
    // too long by the dot of a rest that is not last: left as read
    expect(length(rest(1, 6, true) + nt('C', 1, 4), nt('C', 2, 8), 10).bar).toBe(1200);
    // too long by exactly the closing rest's dot: taken off
    expect(length(nt('C', 1, 6) + rest(1, 3, true), nt('C', 2, 8), 9)).toEqual({ bar: 960, warned: true });
  });

  it('ft_Y_04.AC54 a one-staff part whose measure numbers start late stands at its own measures, and goes into the piano part where that rests', () => {
    // the real case is Beyer Op. 101 No. 64 (tools/import/realCases.ts); here the edges (synthetic)
    const note = (step: string, staff = '') => `<note><pitch><step>${step}</step><octave>5</octave></pitch><duration>4</duration>${staff}</note>`;
    const whole = (staff: string) => `<note><rest measure="yes"/><duration>4</duration>${staff}</note>`;
    const head = '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves></attributes>';
    const piano = (bars: string[]) => `<part id="P2">${bars.map((b, i) => `<measure number="${i + 1}">${i === 0 ? head : ''}${b}</measure>`).join('')}</part>`;
    const late = (from: number, steps: string[]) => `<part id="P1">${steps.map((st, i) => `<measure number="${from + i}">${i === 0 ? '<attributes><divisions>1</divisions><clef><sign>G</sign><line>2</line></clef></attributes>' : ''}${note(st)}</measure>`).join('')}</part>`;
    const read = (parts: string) => {
      const result = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0"><part-list/>${parts}</score-partwise>`, 'late');
      if (!result.ok) throw new Error(result.reason);
      return result;
    };
    const plays = (st: string) => `${note(st, '<staff>1</staff>')}<backup><duration>4</duration></backup>${note('C', '<staff>2</staff>')}`;
    const rests = `${whole('<staff>1</staff>')}<backup><duration>4</duration></backup>${whole('<staff>2</staff>')}`;
    const glued = read(late(3, ['A', 'B']) + piano([plays('D'), plays('E'), rests, rests]));
    expect(glued.chart.tracks.map((t) => t.id)).toEqual(['rh', 'lh']);
    expect(glued.chart.notes.filter((n) => n.track === 'rh').map((n) => [n.bar, n.spelling.step])).toEqual([[0, 'D'], [1, 'E'], [2, 'A'], [3, 'B']]);
    expect(glued.marks.lateParts).toEqual([2]);
    // a late part beside a piano part that plays there stays a part of its own, at its own measures
    const beside = read(late(2, ['A']) + piano([plays('D'), plays('E')]));
    expect(beside.marks.lateParts).toBeUndefined();
    expect(beside.chart.notes.filter((n) => n.track === 'p1s1').map((n) => n.bar)).toEqual([1]);
    // numbers that do not match the longest part's: laid by position as before
    expect(read(late(7, ['A']) + piano([plays('D'), plays('E')])).chart.notes.filter((n) => n.track === 'p1s1').map((n) => n.bar)).toEqual([0]);
  });

  it('ft_Y_04.AC57 a dotted note read with a 3:2 time modification and no tuplet sign gets its dot back where the voice then fills the bar', () => {
    // the real case is Beyer Op. 101 No. 64 bar 2 (tools/import/realCases.ts); here the edges (synthetic)
    const head = '<attributes><divisions>2</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>';
    const shrunk = (step: string) => `<note><pitch><step>${step}</step><octave>5</octave></pitch><duration>2</duration><type>quarter</type><dot/><time-modification><actual-notes>6</actual-notes><normal-notes>4</normal-notes></time-modification></note>`;
    const q = (step: string, d = 2) => `<note><pitch><step>${step}</step><octave>5</octave></pitch><duration>${d}</duration></note>`;
    const lengths = (bar: string) => {
      const result = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1"><measure number="1">${head}${bar}</measure></part></score-partwise>`, 'dot-tuplet');
      if (!result.ok) throw new Error(result.reason);
      return result.chart.notes.map((n) => [n.tick, n.dur]);
    };
    expect(lengths(q('D') + q('B') + shrunk('G') + q('A', 1))).toEqual([[0, 480], [480, 480], [960, 720], [1680, 240]]);
    // the bar would run past its end: left as read
    expect(lengths(q('D') + q('B') + shrunk('G') + q('A', 2))).toEqual([[0, 480], [480, 480], [960, 480], [1440, 480]]);
    // two such notes in the voice: which one is meant cannot be told, left as read
    expect(lengths(shrunk('D') + q('B') + shrunk('G') + q('A', 1))).toEqual([[0, 480], [480, 480], [960, 480], [1440, 240]]);
  });

  it('ft_Y_04.AC48 a system read as two one-staff parts goes back into the piano part, the first part its upper staff', () => {
    // Audiveris on Beyer Op. 101 No. 60: the middle system came out as two "Voice" parts; the piano part sits it out
    // with a whole-measure rest on each staff, and the two parts sit out the other systems the same way
    const pitch = (step: string, octave: number, staff = '') => `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>4</duration>${staff}</note>`;
    const filler = (staff = '') => `<note><rest measure="yes"/><duration>4</duration>${staff}</note>`;
    const sys = (m: number) => `<measure number="${m}">${m > 1 ? '<print new-system="yes"/>' : ''}`;
    const one = (first: string, rest: (m: number) => string) => `${sys(1)}<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>${first}</measure>${[2, 3].map((m) => `${sys(m)}${rest(m)}</measure>`).join('')}`;
    const pianoAttrs = '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>';
    const both = (m: number, rh: string, lh: string) => `${sys(m)}${m === 1 ? pianoAttrs : ''}${rh}<backup><duration>4</duration></backup>${lh}</measure>`;
    const piano = (middle: boolean) => [1, 2, 3].map((m) => (m === 2 && !middle ? both(m, filler('<staff>1</staff>'), filler('<staff>2</staff>')) : both(m, pitch('E', 5, '<staff>1</staff>'), pitch('C', 3, '<staff>2</staff>')))).join('');
    const score = (middle: boolean, upper: (m: number) => string) => `<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1">${one(filler(), upper)}</part><part id="P2">${one(filler(), (m) => (m === 2 ? pitch('G', 3) : filler()))}</part><part id="P3">${piano(middle)}</part></score-partwise>`;
    const split = musicXmlToChart(score(false, (m) => (m === 2 ? pitch('D', 5) : filler())), 'split');
    if (!split.ok) throw new Error(split.reason);
    expect(split.chart.tracks.map((t) => [t.id, t.hand])).toEqual([['rh', 'RH'], ['lh', 'LH']]);
    expect(split.chart.notes.map((n) => [n.track, n.bar, n.midi]).sort()).toEqual([['lh', 0, 48], ['lh', 1, 55], ['lh', 2, 48], ['rh', 0, 76], ['rh', 1, 74], ['rh', 2, 76]].sort());
    expect(split.warnings.some((w) => w.includes('joined into the piano part'))).toBe(true);
    // a one-staff part that plays beside the piano part is a part of its own: nothing is joined
    const beside = musicXmlToChart(score(true, (m) => (m === 2 ? pitch('D', 5) : filler())), 'beside');
    if (!beside.ok) throw new Error(beside.reason);
    expect(beside.chart.tracks.length).toBe(4);
  });

  it('ft_Y_04.AC50 the bars where an 8va or 8vb sign starts are named, on any staff, so a book import can hold the number', () => {
    const sign = (type: string, staff: number) => `<direction placement="above"><direction-type><octave-shift type="${type}" size="8"/></direction-type><staff>${staff}</staff></direction>`;
    const bars = ['', sign('down', 1), '', sign('up', 2), `<direction><direction-type><octave-shift type="stop" size="8"/></direction-type></direction>`];
    const result = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1">${bars.map((extra, i) => `<measure number="${i + 1}">${i === 0 ? attrs() : ''}${extra}${n('C', 5, 4)}</measure>`).join('')}</part></score-partwise>`, 'ottava');
    if (!result.ok) throw new Error(result.reason);
    expect(result.marks.octaveShifts).toEqual([1, 3]);
    const plain = musicXmlToChart(score([`${attrs()}${n('C', 5, 4)}`]), 'plain');
    if (!plain.ok) throw new Error(plain.reason);
    expect(plain.marks.octaveShifts).toBeUndefined();
  });

  it('ft_Y_04.AC46 a measure number that skips marks a measure the reader lost', () => {
    const numbered = (numbers: string[]) => `<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1">${numbers.map((no, i) => `<measure number="${no}">${i === 0 ? attrs() : ''}${n('C', 5, 4)}</measure>`).join('')}</part></score-partwise>`;
    const lost = musicXmlToChart(numbered(['1', '3', '4', '5', '7']), 'lost');
    if (!lost.ok) throw new Error(lost.reason);
    expect(lost.marks.numberGaps).toEqual([1, 4]);
    // in order, or with an implicit X3 between 3 and 4: no gap
    const whole = musicXmlToChart(numbered(['1', '2', '3', 'X3', '4']), 'whole');
    if (!whole.ok) throw new Error(whole.reason);
    expect(whole.marks.numberGaps).toBeUndefined();
  });

  it('ft_Y_04.AC43 an empty measure between the end of a repeat and the start of the next is taken out', () => {
    const end = '<barline location="right"><bar-style>light-heavy</bar-style><repeat direction="backward"/></barline>';
    const start = '<barline location="left"><bar-style>heavy-light</bar-style><repeat direction="forward"/></barline>';
    const result = musicXmlToChart(score([`${attrs()}${n('C', 5, 4)}${end}`, '', `${start}${n('D', 5, 4)}`, `${n('E', 5, 4)}${end}`]), 'seam');
    if (!result.ok) throw new Error(result.reason);
    expect(result.chart.bars.length).toBe(3);
    expect(result.chart.notes.map((x) => [x.tick, x.bar])).toEqual([[0, 0], [1920, 1], [3840, 2]]);
    expect(result.chart.repeats).toEqual([{ startBar: 0, endBar: 0 }, { startBar: 1, endBar: 2 }]);
    expect(result.marks.sectionEnds).toEqual([0, 2]);
    expect(result.warnings.some((w) => w.includes('empty measures between two repeats'))).toBe(true);
    // what the empty measure carried goes to the next: a time signature, a system start, a rehearsal mark
    const carried = '<attributes><time><beats>3</beats><beat-type>4</beat-type></time></attributes><print new-system="yes"/><direction><direction-type><rehearsal>B</rehearsal></direction-type></direction>';
    const moved = musicXmlToChart(score([`${attrs()}${n('C', 5, 4)}${end}`, carried, `${start}${n('D', 5, 3)}`]), 'carried');
    if (!moved.ok) throw new Error(moved.reason);
    expect(moved.chart.bars.map((b) => b.endTick - b.startTick)).toEqual([1920, 1440]);
    expect(moved.marks.systemStarts).toEqual([0, 1]);
    expect(moved.marks.meterShown).toEqual([0, 1]);
    expect(moved.marks.rehearsals).toEqual([{ bar: 1, text: 'B' }]);
    // an empty measure with no repeat around it is a bar of silence as printed
    expect(read(score([`${attrs()}${n('C', 5, 4)}`, '', n('D', 5, 4)])).chart.bars.length).toBe(3);
  });

  it('ft_Y_04.AC40 plain eighths back to back that fit their bar stay as written', () => {
    const bar = `${figure(1, ceg)}${n('C', 5, 15, '<voice>1</voice><staff>1</staff>')}`;
    const { chart, warnings } = read(score([`${attrs('', 6)}${bar}`]));
    expect(chart.notes.map((x) => [x.tick, x.dur])).toEqual([[0, 240], [240, 240], [480, 240], [720, 1200]]);
    expect(warnings.some((w) => w.includes('triplets'))).toBe(false);
  });

  it('ft_Y_04.AC35 plain eighths under which another voice moves stay as written', () => {
    // voice 1: C E G as eighths then a rest; voice 2: a quarter on beat 2, inside the figure
    const bar = `${figure(1, ceg).replace(/<staff>1<\/staff>/g, '')}${rest(15, '<voice>1</voice>')}<backup><duration>24</duration></backup>${rest(6, '<voice>2</voice>')}${n('A', 4, 6, '<voice>2</voice>')}${rest(12, '<voice>2</voice>')}`;
    const { chart, warnings } = read(score([`${attrs('', 6)}${bar}`]));
    expect(chart.notes.filter((x) => x.spelling.octave === 5).map((x) => [x.tick, x.dur, x.voice])).toEqual([[0, 240, 1], [240, 240, 1], [480, 240, 1]]);
    expect(warnings.some((w) => w.includes('triplets'))).toBe(false);
  });

  it('ft_Y_04.AC35 a dynamic on a misread figure moves with its note', () => {
    const dyn = '<direction><direction-type><dynamics><p/></dynamics></direction-type><staff>1</staff></direction>';
    const bar = spread([1, 2, 3, 4].map((v) => figure(v, ceg)));
    const withDyn = bar.replace('<forward><duration>6</duration><voice>2</voice><staff>1</staff></forward>', `<forward><duration>6</duration><voice>2</voice><staff>1</staff></forward>${dyn}`);
    const { chart } = read(score([`${attrs('', 6)}${withDyn}`]));
    expect(chart.notes.find((x) => x.tick === 480)?.dynamic).toBe('p');
    // on the second note of a figure, where no figure starts: moved to that note's new place
    const second = `${figure(1, ceg).replace(/(<\/note>)/, `$1${dyn}`)}<backup><duration>9</duration></backup><forward><duration>6</duration><voice>2</voice><staff>1</staff></forward>${figure(2, ceg)}`;
    const moved = read(score([`${attrs('', 6)}${second}`])).chart;
    expect(moved.notes.find((x) => x.tick === 160)?.dynamic).toBe('p');
  });

  it('ft_Y_04.AC35 plain eighths that overlap nothing, and triplets written as triplets, stay as written', () => {
    const plain = read(score([`${attrs('', 2)}${figure(1, ceg).replace(/<duration>3<\/duration>/g, '<duration>1</duration>')}${rest(5)}`]));
    expect(plain.chart.notes.map((x) => [x.tick, x.dur])).toEqual([[0, 240], [240, 240], [480, 240]]);
    expect(plain.warnings.some((w) => w.includes('triplets'))).toBe(false);
    const marked = `${attrs('', 6)}${ceg.map(([s, o]) => n(s, o, 2, '<voice>1</voice><type>eighth</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification><beam number="1">begin</beam>')).join('')}${rest(18)}`;
    expect(read(score([marked])).chart.notes.map((x) => [x.tick, x.dur])).toEqual([[0, 160], [160, 160], [320, 160]]);
  });
});
