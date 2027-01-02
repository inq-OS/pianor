// Covers core_08.AC27, ft_Y_04.AC52, ft_Y_04.AC54, ft_Y_04.AC56, ft_Y_04.AC58, ft_Y_04.AC60.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { musicXmlToChart } from '../../src/core/import/musicxml';
import { sliceChart } from '../../src/core/chart/section';
import { bareBars, bookChunks, chunkPages, crossedHands, chunkReport, sameKeys, fateOf, guessedDots, heldFor, keyFolders, lostMeasures, numbersOf, octaveSigns, overlongBars, pickReading, sectionEndsIn, unprintedKeys, wrongBars, type NumberIndex, type ReadMovement } from './bookImport';
import { MACHINE_TAG, openPiece } from './openImport';
import { REAL_CASE_DIR } from '../import/realCases';
import { barsOf, scoreReadings } from '../import/omrScore';
import { loadLevelsFile } from '../piece/levels';
import { corpusLevels, listCorpus, readCorpusPiece } from './corpus';

/** synthetic: the first numbers of a book, where each heading stands (page, points from the top). */
const index: NumberIndex = {
  numbers: {
    '1': { page: 1, y: 121 }, '2': { page: 1, y: 397 }, '3': { page: 2, y: 82 }, '4': { page: 2, y: 387 }, '5': { page: 2, y: 691 },
    '6': { page: 3, y: 234 }, '7': { page: 4, y: 82 }, '8': { page: 5, y: 82 }, '9': { page: 6, y: 300 }, '10': { page: 9, y: 82 },
  },
};

describe('a book read by machine in chunks of whole numbers (core_08.AC27)', () => {
  it('core_08.AC27 every chunk starts on a page a number begins at its top, so no number is split between chunks', () => {
    // page 3 starts with the end of No. 5, so the chunk of pages 2-3 holds No. 6 too; pages 5-8 have no clean page between
    expect(bookChunks(index, 10, 2)).toEqual([
      { first: 1, last: 1, numbers: [1, 2], items: [1, 2] },
      { first: 2, last: 3, numbers: [3, 4, 5, 6], items: [3, 4, 5, 6] },
      { first: 4, last: 4, numbers: [7], items: [7] },
      { first: 5, last: 8, numbers: [8, 9], items: [8, 9] },
      { first: 9, last: 10, numbers: [10], items: [10] },
    ]);
  });

  it('core_08.AC27 what the print has without a number (a duet\'s other part, an unnumbered exercise) is cut like a number and passed over', () => {
    // synthetic: No. 8's teacher part on page 5 before its pupil part on page 6, a scale with no number after it
    const withOthers: NumberIndex = { ...index, numbers: { ...index.numbers, '8': { page: 6, y: 82 }, '9': { page: 7, y: 300 } }, others: [{ page: 5, y: 82, what: 'No. 8, the other part' }, { page: 7, y: 82, what: 'a scale' }] };
    // a page an other begins at its top is a clean start too
    const chunks = bookChunks(withOthers, 10, 2);
    // the other part ends the chunk of pages 4-5 and holds no number there, so it is not read (Beyer's page 74 below)
    expect(chunks.flatMap((c) => c.items).slice(7, 10)).toEqual([8, 'a scale', 9]);
    // page 5 alone holds the other part only: no number begins there, so it is not read
    expect(bookChunks(withOthers, 10, 1).map((c) => c.first)).not.toContain(5);
    const read = numbersOf([movement(2), movement(3), movement(1), movement(4)], ['No. 8, the other part', 8, 'a scale', 9]);
    if (!read.ok) throw new Error(read.reason);
    expect(read.numbers.map((n) => [n.number, n.movement, n.chart.bars.length])).toEqual([[8, 1, 3], [9, 3, 4]]);
    expect(read.how).toBe('a movement per number; 2 without a number passed over');
    // one movement short: refused, as for numbers
    const short = numbersOf([movement(2), movement(3), movement(1)], ['No. 8, the other part', 8, 'a scale', 9]);
    expect(short.ok).toBe(false);
  });

  it('core_08.AC27 the committed book indexes plan every number once, in order', () => {
    for (const [book, count] of [['beyer-op101', 109], ['czerny-op599', 100], ['gurlitt-op82', 100], ['bartok-for-children-1', 42], ['bartok-for-children-2', 43]] as const) {
      const index = JSON.parse(readFileSync(join(__dirname, 'books', `${book}.index.json`), 'utf-8')) as NumberIndex & { pages?: number };
      const numbers = bookChunks(index, index.pages ?? 76).flatMap((c) => c.numbers);
      // No. 41 of Bartók's second book is printed as one piece with No. 40 and stands there
      const joined = book === 'bartok-for-children-2' ? [41] : [];
      expect(numbers, book).toEqual(Array.from({ length: count }, (_, i) => i + 1).filter((n) => !joined.includes(n)));
    }
  });

  it('core_08.AC27 pages at a chunk\'s end that hold only items without a number, from their top, are not read', () => {
    // synthetic: No. 3 ends on page 2; page 3 opens with a scale and holds nothing numbered
    const tail: NumberIndex = { numbers: { '1': { page: 1, y: 82 }, '2': { page: 1, y: 400 }, '3': { page: 2, y: 82 }, '4': { page: 4, y: 82 } }, others: [{ page: 3, y: 82, what: 'a scale' }, { page: 3, y: 400, what: 'another scale' }] };
    expect(bookChunks(tail, 5, 3)[0]).toEqual({ first: 1, last: 2, numbers: [1, 2, 3], items: [1, 2, 3] });
    // an other that begins below the top may share its page with the end of the number before: the page is read
    const shared: NumberIndex = { ...tail, others: [{ page: 3, y: 300, what: 'a scale' }] };
    expect(bookChunks(shared, 5, 3)[0]).toMatchObject({ first: 1, last: 3, items: [1, 2, 3, 'a scale'] });
    // real: Beyer Op. 101's chromatic scales fill page 74 after No. 107 and the appendix fills pages 77-79 after No. 109;
    // read with them, the reader glued the scales into seams the cut could not match (chunk 13)
    const beyer = JSON.parse(readFileSync(join(__dirname, 'books', 'beyer-op101.index.json'), 'utf-8')) as NumberIndex;
    const chunks = bookChunks(beyer, 88);
    expect(chunks.find((c) => c.numbers.includes(101))).toEqual({ first: 70, last: 73, numbers: [101, 102, 103, 104, 105, 106, 107], items: [101, 102, 103, 104, 105, 106, 107] });
    expect(chunks.find((c) => c.numbers.includes(108))).toEqual({ first: 75, last: 76, numbers: [108, 109], items: ['chromatic scale VIII', 108, 109] });
  });

  it('core_08.AC27 pages before the first number that hold none, and a chunk without any, are not read (Bartók, For Children: the title page of the second volume, the words of the songs)', () => {
    const bartok = JSON.parse(readFileSync(join('tools', 'corpus', 'books', 'bartok-for-children-1.index.json'), 'utf-8')) as NumberIndex;
    const chunks = bookChunks(bartok, 46);
    expect(chunks.find((c) => c.numbers.includes(22))).toMatchObject({ first: 24, last: 27, items: [22, 23, 24, 25, 26] });
    expect(chunks.at(-1)).toMatchObject({ first: 40, last: 44, numbers: [41, 42] });
    expect(chunks.flatMap((c) => c.numbers)).toEqual(Array.from({ length: 42 }, (_, i) => i + 1));
  });

  it('core_08.AC27 a page before the first number is read when what stands on it runs on into the number\'s page', () => {
    // synthetic: a scale from the top of page 2 to the middle of page 3, where No. 2 begins
    const runsOn: NumberIndex = { ...index, numbers: { '1': { page: 1, y: 82 }, '2': { page: 3, y: 300 } }, others: [{ page: 2, y: 82, what: 'a scale' }] };
    expect(bookChunks(runsOn, 4, 1)).toMatchObject([{ first: 1, last: 1, items: [1] }, { first: 2, last: 4, items: ['a scale', 2] }]);
  });

  it('core_08.AC27 a larger chunk takes the furthest clean page in reach', () => {
    expect(bookChunks(index, 10, 5).map((c) => [c.first, c.last])).toEqual([[1, 4], [5, 8], [9, 10]]);
  });
});

/**
 * synthetic: one movement in 4/4, a whole note a hand in each bar; `ends` the bars closed by a repeat sign, `systems` the
 * bars that start a system, `meters` the bars that print the time signature again.
 */
function movement(bars: number, ends: number[] = [], systems: number[] = [], meters: number[] = []): ReadMovement {
  const attrs = '<attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>';
  const note = (step: string, octave: number, staff: number) => `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>4</duration><staff>${staff}</staff></note>`;
  const measures = Array.from({ length: bars }, (_, i) =>
    `<measure number="${i + 1}">${systems.includes(i) ? '<print new-system="yes"/>' : ''}${i === 0 ? attrs : meters.includes(i) ? '<attributes><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' : ''}${note('E', 4, 1)}<backup><duration>4</duration></backup>${note('C', 3, 2)}${ends.includes(i) ? '<barline location="right"><bar-style>light-heavy</bar-style><repeat direction="backward"/></barline>' : ''}</measure>`);
  const read = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1">${measures.join('')}</part></score-partwise>`, 'mvt');
  if (!read.ok) throw new Error(read.reason);
  return { chart: read.chart, marks: read.marks };
}

describe('the movements cut into the chunk numbers (core_08.AC27)', () => {
  it('core_08.AC27 a movement per number is taken as it is', () => {
    const cut = numbersOf([movement(4), movement(6)], [12, 13]);
    expect(cut.ok && cut.numbers.map((n) => [n.number, n.movement, n.bars])).toEqual([[12, 0, [0, 3]], [13, 1, [0, 5]]]);
  });

  it('core_08.AC27 a movement holding two numbers is cut where a system prints the time signature again', () => {
    // a repeat sign before a new system (bar 2) is no seam; a system that restates 4/4 (bar 4) is
    const cut = numbersOf([movement(8, [1, 3, 7], [2, 4, 6], [4])], [20, 21]);
    expect(cut.ok).toBe(true);
    if (!cut.ok) return;
    expect(cut.numbers.map((n) => [n.number, n.bars, n.chart.bars.length])).toEqual([[20, [0, 3], 4], [21, [4, 7], 4]]);
  });

  it('core_08.AC27 a number whose time signature the reader missed starts the system after a final barline, when that gives exactly the cuts missing', () => {
    // synthetic: 12 bars, systems at 4 and 8; a restated meter at 4 only; a final barline closes bar 7
    const base = movement(12, [], [4, 8], [4]);
    const withFinal = (finalBars: number[]): ReadMovement => ({ ...base, marks: { ...base.marks, finalBars } });
    const cut = numbersOf([withFinal([3, 7])], [1, 2, 3]);
    if (!cut.ok) throw new Error(cut.reason);
    expect(cut.numbers.map((n) => [n.number, n.bars])).toEqual([[1, [0, 3]], [2, [4, 7]], [3, [8, 11]]]);
    expect(cut.how).toContain('after a final barline');
    // the meters alone enough: the final barlines are not looked at; one not before a new system is passed over
    expect(numbersOf([withFinal([3, 7])], [1, 2]).ok).toBe(true);
    expect(numbersOf([withFinal([3, 5, 7])], [1, 2, 3]).ok).toBe(true);
    // a final barline that would give one cut too many is not taken: refused
    expect(numbersOf([{ ...base, marks: { ...base.marks, systemStarts: [0, 4, 6, 8], finalBars: [5, 7] } }], [1, 2, 3]).ok).toBe(false);
    // real: Audiveris on Gurlitt Op. 82 pages 7-11 wrote no time signature where Nos 37 and 40 begin (common time after 3/4)
    const real = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, 'gurlitt-82-chunk-2-layout.xml'), 'utf8'), 'gurlitt');
    if (!real.ok) throw new Error(real.reason);
    const index = JSON.parse(readFileSync(join(__dirname, 'books', 'gurlitt-op82.index.json'), 'utf-8')) as NumberIndex;
    const chunk = bookChunks(index, 41)[1]!;
    const read = numbersOf([{ chart: real.chart, marks: real.marks }], chunk.items, chunkPages(index, chunk));
    if (!read.ok) throw new Error(read.reason);
    expect(read.numbers.map((n) => n.number)).toEqual(chunk.numbers);
    expect(read.numbers.find((n) => n.number === 37)!.bars[0]).toBe(real.marks.finalBars!.find((b) => b > 200)! + 1);
  });

  it('ft_Y_04.AC66 layout, meters and barlines are read from the piano part when the reader puts one-staff parts before it', () => {
    // real: Audiveris on Gurlitt Op. 82 pages 12-16 wrote two "Voice" parts before the piano part, hidden but for one
    // system; read from the first part, the final barlines that end Nos 42 to 49 were lost, and with No. 46's common
    // time unread (after No. 45 in 2/4) the chunk was refused with 8 seams for 10 numbers
    const real = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, 'gurlitt-82-chunk-3-lead-part.xml'), 'utf8'), 'gurlitt');
    if (!real.ok) throw new Error(real.reason);
    expect(real.marks.finalBars).toEqual(expect.arrayContaining([40, 72, 91, 108, 124, 136, 158]));
    const index = JSON.parse(readFileSync(join(__dirname, 'books', 'gurlitt-op82.index.json'), 'utf-8')) as NumberIndex;
    const chunk = bookChunks(index, 41)[2]!;
    const read = numbersOf([{ chart: real.chart, marks: real.marks }], chunk.items, chunkPages(index, chunk));
    if (!read.ok) throw new Error(read.reason);
    expect(read.numbers.map((n) => n.number)).toEqual(chunk.numbers);
    expect(read.numbers.find((n) => n.number === 46)!.bars[0]).toBe(92);
  });

  it('core_08.AC27 when the seams found are not exactly the missing cuts, the chunk is refused with what was found', () => {
    const tooMany = numbersOf([movement(8, [1, 3], [2, 4], [2, 4])], [20, 21]);
    expect(tooMany).toEqual({ ok: false, reason: expect.stringContaining('2 seams inside them for 2 numbers') });
    expect(numbersOf([movement(4), movement(4), movement(4)], [1, 2])).toEqual({ ok: false, reason: expect.stringContaining('3 movements for 2 numbers') });
    // as many movements as items only by luck: one holds two glued at a seam, another item was read apart (Beyer No. 64)
    expect(numbersOf([movement(8, [], [4], [4]), movement(4)], [64, 'an exercise'])).toEqual({ ok: false, reason: expect.stringContaining('movement 1 has a seam inside') });
  });

  it('ft_Y_04.AC54 a part that comes in late while the piano part rests is a seam: Beyer No. 64 and the exercise glued after it', () => {
    // the real reading: No. 64's measures 1, 2, 16 and the next page's right-hand exercise line in measures 17 and 18
    const read = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, 'beyer-101-64-late-part.xml'), 'utf8'), 'beyer-64');
    if (!read.ok) throw new Error(read.reason);
    const cut = numbersOf([{ chart: read.chart, marks: read.marks }], [64, 'an exercise on turning under']);
    expect(cut.ok && cut.numbers.map((n) => [n.number, n.bars])).toEqual([[64, [0, 2]]]);
  });

  it('ft_Y_04.AC56 no seam where a page turn restates the meter with nothing in the index at its top, nor where the bars after do not hold the new meter', () => {
    const real = (id: string) => {
      const read = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, `${id}.xml`), 'utf8'), id);
      if (!read.ok) throw new Error(read.reason);
      return { chart: read.chart, marks: read.marks };
    };
    // Beyer No. 51: the 4/4 restated at the top of page 41 (bar 5); the index has No. 52 on page 41 only at y 400
    const no51 = real('beyer-101-51-page-turn-meter');
    const index51: NumberIndex = { numbers: { '51': { page: 40, y: 400 }, '52': { page: 41, y: 400 } } };
    expect(numbersOf([no51], [51], chunkPages(index51, { first: 40, last: 41 }))).toMatchObject({ ok: true, how: 'a movement per number' });
    // with an item at the top of page 41 it is a seam; without the pages, as before
    const atTop: NumberIndex = { numbers: { ...index51.numbers, '52': { page: 41, y: 50 } } };
    expect(numbersOf([no51], [51, 52], chunkPages(atTop, { first: 40, last: 41 }))).toMatchObject({ ok: true, numbers: [{ number: 51, bars: [0, 1] }, { number: 52, bars: [2, 3] }] });
    expect(numbersOf([no51], [51])).toEqual({ ok: false, reason: expect.stringContaining('has a seam inside') });
    // more new pages than the chunk holds: the page count is not trusted and the seam stays
    expect(numbersOf([no51], [51], chunkPages(index51, { first: 40, last: 40 }))).toEqual({ ok: false, reason: expect.stringContaining('has a seam inside') });
    // Beyer No. 57: a 4/4 the print does not have at bar 9, the bars after it holding three quarters
    expect(numbersOf([real('beyer-101-57-false-meter')], [57])).toMatchObject({ ok: true, how: 'a movement per number' });
    // Beyer No. 100: a made-up 4/4 at bar 9 in 3/8, the bars after it holding 1.75 quarters for 1.5 (a dot misread)
    expect(numbersOf([real('beyer-101-100-false-meter')], [100])).toMatchObject({ ok: true, how: 'a movement per number' });
  });

  it('core_08.AC27 a number read by machine says so in its source and its tag', () => {
    const m = movement(4);
    const piece = openPiece({ book: 'czerny-op599', number: 47, file: 'chunk-08.pdf', license: 'CC0-1.0', origin: 'a test print', machine: { reader: 'Audiveris', pages: 'pages 20-24' } }, { ok: true, chart: m.chart, marks: m.marks, warnings: [] });
    expect(piece.ok).toBe(true);
    if (!piece.ok) return;
    const meta = JSON.parse(piece.meta) as { tags: string[]; source: string; generator: { params: Record<string, unknown> } };
    expect(meta.tags).toEqual(['czerny-op599', 'machine-read']);
    expect(meta.source).toContain('read by machine (Audiveris) from a test print, pages 20-24, and not checked against a print');
    expect(meta.generator.params).toMatchObject({ number: 47, reader: 'Audiveris' });
  });

  it('core_08.AC27 the report gives each number and the totals against the answer key', () => {
    const report = chunkReport('Chunk 2: pages 4-8', 'a movement per number', [
      { number: 11, bars: 16, notes: 90, outcome: 'kept (typed)', score: { bars: 16, barsRight: 12, notes: 90, notesRight: 80 }, notation: 'same', warnings: 0 },
      { number: 12, bars: 8, notes: 40, outcome: 'written', notation: 'refused: a bar is longer than its meter', warnings: 2 },
    ]);
    expect(report).toContain('| 11 | 16 | 90 | 12/16 (75%), 89% | same | 0 | kept (typed) |');
    expect(report).toContain('Against the key: 1 numbers, bars 12/16 (75%), notes 89%.');
  });

  it('ft_Y_04.AC70 the report names the bars to compare with the print first', () => {
    const row = { number: 7, bars: 8, notes: 40, outcome: 'written', notation: 'same', warnings: 0 };
    expect(chunkReport('Chunk 1', 'a movement per number', [{ ...row, near: ['bar 2 (right hand): Eb6, where bar 6, otherwise the same, has E6'] }])).toContain('- No. 7 bar 2 (right hand): Eb6, where bar 6, otherwise the same, has E6');
    expect(chunkReport('Chunk 1', 'a movement per number', [{ ...row, near: [] }])).not.toContain('compare with the print');
  });

  it('core_08.AC27 a typed piece or an open file of the number is kept as the key; only an earlier machine reading is replaced', () => {
    expect(fateOf({ file: 'piece.abc', tags: ['czerny-op599'] }, MACHINE_TAG)).toBe('keep-typed');
    expect(fateOf({ file: 'score.chart.json', tags: ['czerny-op599', 'open-file'] }, MACHINE_TAG)).toBe('keep-open');
    expect(fateOf({ file: 'score.chart.json', tags: ['czerny-op599', MACHINE_TAG] }, MACHINE_TAG)).toBe('replace');
    expect(fateOf(undefined, MACHINE_TAG)).toBe('write');
    // a machine reading corrected by hand against the print is a key too: a later pass never replaces or removes it
    expect(fateOf({ file: 'score.chart.json', tags: ['gurlitt-op82', MACHINE_TAG, 'hand-corrected'] }, MACHINE_TAG)).toBe('keep-corrected');
  });

  it('core_08.AC27 the report names each bar read wrong with the notes missing and extra', () => {
    expect(wrongBars([['RH:60@0'], ['RH:62@0', 'LH:48@0']], [['RH:60@0'], ['RH:64@0', 'LH:48@0'], ['RH:65@0']])).toEqual(['bar 2: missing RH:62@0; extra RH:64@0', 'bar 3: missing -; extra RH:65@0']);
    const report = chunkReport('Chunk 1', 'a movement per number', [{ number: 3, bars: 2, notes: 3, outcome: 'kept (typed)', notation: 'same', warnings: 0, wrong: ['bar 2: missing RH:62@0; extra RH:64@0'] }]);
    expect(report).toContain('- No. 3 bar 2: missing RH:62@0; extra RH:64@0');
    // the holds judged on keyed numbers: which they would keep back, and which wrong ones they would let through
    const judged = chunkReport('Chunk 5', 'a movement per number', [
      { number: 19, bars: 16, notes: 84, outcome: 'kept (typed)', notation: 'same', warnings: 0, score: { bars: 16, barsRight: 15, notes: 84, notesRight: 84 }, wouldHold: null },
      { number: 21, bars: 16, notes: 93, outcome: 'kept (typed)', notation: 'same', warnings: 0, score: { bars: 16, barsRight: 13, notes: 93, notesRight: 90 }, wouldHold: '2 bars where a hand has no note or rest for a while (the reader lost one)' },
      { number: 23, bars: 16, notes: 84, outcome: 'kept (typed)', notation: 'same', warnings: 0, score: { bars: 16, barsRight: 16, notes: 84, notesRight: 84 }, wouldHold: null },
    ]);
    expect(judged).toContain('| kept (typed); would be held: 2 bars where a hand');
    expect(judged).toContain('| kept (typed); would be written |');
    expect(judged).toContain('The holds on the keyed numbers: 1 held, 2 would be written, 1 of them with a bar wrong (No. 19).');
  });

  it('core_08.AC27 a hand with no note and no rest for a while in a bar is a note the reader lost, and the number is held', () => {
    // two hands in 2/4, as Audiveris writes them: the left hand's bar 2 has only a quarter (a half lost its dot, or a rest went)
    const xml = (lh2: string) => {
      const n = (step: string, octave: number, staff: number, d: number) => `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${d}</duration><staff>${staff}</staff></note>`;
      const attrs = '<attributes><divisions>1</divisions><time><beats>2</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>';
      const bar = (i: number, lh: string) => `<measure number="${i}">${i === 1 ? attrs : ''}${n('E', 5, 1, 1)}${n('D', 5, 1, 1)}<backup><duration>2</duration></backup>${lh}</measure>`;
      const read = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1">${bar(1, n('C', 3, 2, 2))}${bar(2, lh2)}${bar(3, n('C', 3, 2, 2))}</part></score-partwise>`, 'bare');
      if (!read.ok) throw new Error(read.reason);
      return read.chart;
    };
    const whole = xml('<note><pitch><step>G</step><octave>2</octave></pitch><duration>2</duration><staff>2</staff></note>');
    const rest = xml('<note><rest/><duration>2</duration><staff>2</staff></note>');
    const short = xml('<note><pitch><step>G</step><octave>2</octave></pitch><duration>1</duration><staff>2</staff></note>');
    expect(bareBars(whole)).toEqual([]);
    expect(bareBars(rest)).toEqual([]);
    expect(bareBars(short)).toEqual([{ bar: 2, hand: 'LH', ticks: 480 }]);
    expect(heldFor(whole, 'same')).toBeUndefined();
    expect(heldFor(short, 'same')).toBe('1 bar where a hand has no note or rest for a while (the reader lost one)');
    // an opening pick-up of one beat: a last bar both hands leave a beat short is its other half, as printed; one hand short is a loss
    const pickUp = (rhLast: number) => {
      const n = (step: string, octave: number, staff: number, d: number) => `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${d}</duration><staff>${staff}</staff></note>`;
      const attrs = '<attributes><divisions>1</divisions><time><beats>2</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>';
      const read = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1"><measure number="0" implicit="yes">${attrs}${n('G', 4, 1, 1)}<backup><duration>1</duration></backup>${n('G', 2, 2, 1)}</measure><measure number="1">${n('C', 5, 1, 2)}<backup><duration>2</duration></backup>${n('C', 3, 2, 2)}</measure><measure number="2">${n('E', 5, 1, rhLast)}<backup><duration>${rhLast}</duration></backup>${n('C', 3, 2, 1)}</measure></part></score-partwise>`, 'pickup');
      if (!read.ok) throw new Error(read.reason);
      return read.chart;
    };
    const closing = pickUp(1);
    expect(closing.bars.map((b) => b.endTick - b.startTick)).toEqual([480, 960, 960]);
    expect(bareBars(closing)).toEqual([]);
    expect(bareBars(pickUp(2))).toEqual([{ bar: 3, hand: 'LH', ticks: 480 }]);
  });

  it('core_08.AC27 of two readings of a number the triplet one is kept unless more of its bars are longer than the meter', () => {
    const fits = movement(4);
    // a fifth beat in the second bar: a run made triplets by mistake leaves a bar too long
    const long = musicXmlToChart(`<?xml version="1.0"?><score-partwise version="4.0"><part-list/><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes><note><pitch><step>C</step><octave>5</octave></pitch><duration>4</duration></note></measure><measure number="2"><note><pitch><step>C</step><octave>5</octave></pitch><duration>5</duration></note></measure><measure number="3"><note><pitch><step>C</step><octave>5</octave></pitch><duration>4</duration></note></measure></part></score-partwise>`, 'long');
    if (!long.ok) throw new Error(long.reason);
    expect(overlongBars(fits.chart)).toBe(0);
    expect(overlongBars(long.chart)).toBe(1);
    const read = (chart: typeof fits.chart) => ({ number: 23, movement: 0, bars: [0, chart.bars.length - 1] as const, chart });
    expect(pickReading(read(long.chart), read(fits.chart)).plain).toBe(true);
    expect(pickReading(read(fits.chart), read(long.chart)).plain).toBe(false);
    expect(pickReading(read(fits.chart), read(fits.chart)).plain).toBe(false);
    expect(pickReading(read(long.chart), undefined).plain).toBe(false);
    // readings with different bar counts: one lost or made a bar, so the number is held
    expect(pickReading(read(fits.chart), read(fits.chart)).disagree).toBeUndefined();
    expect(pickReading(read(fits.chart), read(long.chart)).disagree).toBe(`the two readings have ${fits.chart.bars.length} and 3 bars`);
    // such a number, or one whose notation the game refuses, is held back from the corpus; the rest is written
    expect(heldFor(long.chart, 'same')).toBe('1 bar longer than the meter');
    expect(heldFor(fits.chart, 'refused: a bar is longer than a 2/4 bar')).toBe('notation refused: a bar is longer than a 2/4 bar');
    expect(heldFor(fits.chart, 'not compiled')).toBe('notation not compiled');
    expect(heldFor(fits.chart, 'not parsed')).toBe('notation not parsed');
    expect(heldFor(fits.chart, 'changed: bar 3')).toBeUndefined();
    expect(heldFor(fits.chart, 'same')).toBeUndefined();
    // a number whose measure numbers skip lost a measure, though its bars fit (Czerny Op. 599 No. 97)
    expect(heldFor(fits.chart, 'same', 1)).toBe('the reader lost a measure (its measure numbers skip, a system\'s measures fall short of its width, or a courtesy key became a bar)');
    expect(heldFor(fits.chart, 'same', 2)).toBe('the reader lost measures at 2 places (its measure numbers skip, a system\'s measures fall short of its width, or a courtesy key became a bar)');
    const number = { number: 97, movement: 0, bars: [4, 9] as const, chart: fits.chart };
    expect(lostMeasures(number, { numberGaps: [1, 6, 12] })).toBe(1);
    // an 8va sign inside the number holds it, its bar counted in the number (ft_Y_04.AC50)
    expect(octaveSigns(number, { octaveShifts: [2, 6, 9, 12] })).toEqual([3, 6]);
    // a dot put back by guess (ft_Y_04.AC68), by printed bar of the number
    expect(guessedDots({ bars: [8, 15] }, { guessedDots: [3, 9, 16] })).toEqual([2]);
    expect(heldFor(fits.chart, 'same', 0, [], [], [], [2])).toBe('a dot put back by guess at bar 2: a rest may have been lost there instead');
    expect(heldFor(fits.chart, 'same', 0, [3, 6])).toBe('an 8va sign at bar 3, 6: how far it reaches is not read');
    expect(lostMeasures(number, { numberGaps: [4, 9] })).toBe(2);
    expect(lostMeasures(number, {})).toBe(0);
  });

  it('ft_Y_04.AC52 a left hand that lies over the right holds the number: a clef change the reader lost', () => {
    // the real reading of Beyer Op. 101 No. 54 bars 1, 4, 5, 6: the left hand's bass clef at bar 5 is lost, so it reads 21 semitones high
    const real = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, 'beyer-101-54-lost-clef.xml'), 'utf8'), 'beyer-54');
    if (!real.ok) throw new Error(real.reason);
    expect(crossedHands(real.chart)).toEqual([3]);
    expect(heldFor(real.chart, 'same')).toBe('the left hand lies over the right at bar 3: a clef change the reader lost');
    // the same bars with the left hand where the print has it pass
    const mended = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, 'beyer-101-54-lost-clef.xml'), 'utf8').replace(/<octave>5<\/octave>(<\/pitch><duration>1<\/duration><voice>5)/g, '<octave>3</octave>$1').replace(/<step>C<\/step><octave>6<\/octave>/, '<step>C</step><octave>4</octave>'), 'beyer-54-mended');
    if (!mended.ok) throw new Error(mended.reason);
    expect(crossedHands(mended.chart)).toEqual([]);
    // the real reading of No. 84 bars 1, 12, 13, 14: the return to the bass clef after bar 12 is lost, so bar 13 lies over
    // the right hand though it rises only 17 semitones from bar 12, which the treble clef already lifted
    const crossed = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, 'beyer-101-84-lost-clef.xml'), 'utf8'), 'beyer-84');
    if (!crossed.ok) throw new Error(crossed.reason);
    expect(crossedHands(crossed.chart)).toEqual([3]);
  });
});

describe('an 8va line the reader lost (ft_Y_04.AC63)', () => {
  it('ft_Y_04.AC63 both hands on the same keys at once for two bars or more hold the number', () => {
    // the real reading of Beyer Op. 101 No. 86 bars 1-4: no octave-shift written, the right hand an octave low on the left's keys
    const real = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, 'beyer-101-86-lost-8va.xml'), 'utf8'), 'beyer-86');
    if (!real.ok) throw new Error(real.reason);
    expect(sameKeys(real.chart)).toEqual([1]);
    expect(heldFor(real.chart, 'same')).toBe('the hands play the same keys at once from bar 1: an 8va line the reader lost');
    // the same bars with the right hand an octave up, as it sounds, pass
    const mended = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, 'beyer-101-86-lost-8va.xml'), 'utf8').replace(/<octave>5<\/octave>(<\/pitch><duration>\d+<\/duration><voice>1<)/g, '<octave>6</octave>$1'), 'beyer-86-mended');
    if (!mended.ok) throw new Error(mended.reason);
    expect(sameKeys(mended.chart)).toEqual([]);
    // one bar on the same keys alone is not enough
    const oneBar = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, 'beyer-101-86-lost-8va.xml'), 'utf8').replace(/<octave>5<\/octave>(<\/pitch><duration>24<\/duration><voice>1<)/g, '<octave>6</octave>$1').replace(/(<measure number="2"[^>]*>.*?)<octave>5<\/octave>(.*?<voice>1<)/s, '$1<octave>6</octave>$2'), 'beyer-86-one');
    if (!oneBar.ok) throw new Error(oneBar.reason);
    expect(sameKeys(oneBar.chart)).toEqual([]);
  });
});

describe('staves read as separate parts (ft_Y_04.AC65)', () => {
  it('ft_Y_04.AC65 a reading with no piano part, its staves read as one-staff parts, is held', () => {
    // the real reading: the crop of Beyer Op. 101 No. 86 read again in the cloud job came out as two one-staff parts,
    // both in the treble clef, so no check that looks at the hands saw anything, and it would have been written
    const real = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, 'beyer-101-86-split-parts.xml'), 'utf8'), 'beyer-86-split');
    if (!real.ok) throw new Error(real.reason);
    expect(real.chart.tracks.map((t) => t.id)).toEqual(['p1s1', 'p2s1']);
    expect(heldFor(real.chart, 'same')).toBe('the staves were read as separate parts, not as one piano part: the hands cannot be told');
    // the stored reading of the same picture has its piano part, and is held for its own fault
    const stored = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, 'beyer-101-86-lost-8va.xml'), 'utf8'), 'beyer-86');
    if (!stored.ok) throw new Error(stored.reason);
    expect(heldFor(stored.chart, 'same')).toContain('an 8va line the reader lost');
  });
});

describe('a typed key split into parts (core_08.AC27)', () => {
  it('core_08.AC27 a reading is scored against every part of its typed key, laid end to end: Beyer No. 51 typed as bars 1-4 and the rest', () => {
    const folders = listCorpus('content/corpus').filter((p) => p.book === 'beyer-op101').map((p) => p.folder);
    expect(keyFolders(folders, 'beyer-op101-51')).toEqual(['beyer-op101-51', 'beyer-op101-51-part2']);
    // part 10 follows part 9, a number with no folder of its own has no key, and No. 5 is not No. 51's part
    expect(keyFolders(['x-5', 'x-5-part10', 'x-5-part2', 'x-5-part9', 'x-51', 'x-5-partial'], 'x-5')).toEqual(['x-5', 'x-5-part2', 'x-5-part9', 'x-5-part10']);
    expect(keyFolders(['x-5-part2'], 'x-5')).toEqual([]);
    const levels = corpusLevels(loadLevelsFile('content/curriculum/levels.json').levels);
    const bars = keyFolders(folders, 'beyer-op101-51').flatMap((f) => barsOf(readCorpusPiece(listCorpus('content/corpus').find((p) => p.folder === f)!, levels).chart!));
    expect(bars).toHaveLength(13);
  });
});

describe('the book report counts note lengths (core_08.AC27)', () => {
  it('core_08.AC27 a lost dot makes a bar wrong against the key: Beyer No. 50 bar 8, every key and onset right, the dotted half read as a half', () => {
    const read = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, 'beyer-101-50-lost-dot.xml'), 'utf8'), 'No. 50');
    if (!read.ok) throw new Error(read.reason);
    const levels = corpusLevels(loadLevelsFile('content/curriculum/levels.json').levels);
    const key = readCorpusPiece(listCorpus('content/corpus').find((p) => p.folder === 'beyer-op101-50')!, levels).chart!;
    // the trimmed reading holds printed bars 1, 7, 8, 9
    const keyBars = (lengths: boolean) => [0, 6, 7, 8].map((i) => barsOf(key, { lengths })[i]!);
    const plain = scoreReadings(new Map([['50', keyBars(false)]]), [barsOf(read.chart)])[0]!;
    const timed = scoreReadings(new Map([['50', keyBars(true)]]), [barsOf(read.chart, { lengths: true })])[0]!;
    expect([plain.barsRight, timed.barsRight]).toEqual([4, 3]);
    expect(wrongBars(keyBars(true), barsOf(read.chart, { lengths: true }))).toEqual(['bar 3: missing RH:72@0/1440; extra RH:72@0/960']);
  });
});

describe('a key the print does not show (ft_Y_04.AC58)', () => {
  it('ft_Y_04.AC58 a key signature that changes with no double bar or repeat sign before it holds the number; one after a double bar does not', () => {
    // synthetic: C major, then one flat at bar 3; a double bar before it in the second movement
    const keyed = (ends: number[]): ReadMovement => {
      const m = movement(4, ends);
      return { ...m, chart: { ...m.chart, keyMap: [{ tick: 0, fifths: 0, mode: 'major' }, { tick: m.chart.bars[2]!.startTick, fifths: -1, mode: 'major' }] } };
    };
    const plain = keyed([]);
    expect(unprintedKeys({ bars: [0, 3], chart: plain.chart }, plain.marks)).toEqual([3]);
    expect(heldFor(plain.chart, 'same', 0, [], [3])).toBe('a key signature at bar 3 with no double bar before it, or on one staff only: a key the print does not show');
    const after = keyed([1]);
    expect(unprintedKeys({ bars: [0, 3], chart: after.chart }, after.marks)).toEqual([]);
    // a number cut from the movement's middle counts its sections in the movement's bars: bar 3 is its bar 2
    const number = { bars: [1, 3] as const, chart: sliceChart(plain.chart, 1, 3) };
    expect(unprintedKeys(number, { sectionEnds: [0] })).toEqual([2]);
    expect(unprintedKeys(number, { sectionEnds: [1] })).toEqual([]);
  });
});

describe('the closing half of an opening pick-up (core_08.AC27)', () => {
  it('core_08.AC27 a last bar both hands leave short by exactly the pick-up is as printed: Beyer No. 58, a one-beat pick-up in 4/4', () => {
    const read = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, 'beyer-101-58-closing-pickup.xml'), 'utf8'), 'No. 58');
    if (!read.ok) throw new Error(read.reason);
    expect(read.chart.bars.map((b) => b.endTick - b.startTick)).toEqual([480, 1920, 1920]);
    expect(bareBars(read.chart)).toEqual([]);
    expect(heldFor(read.chart, 'same')).toBeUndefined();
  });
});

describe('a measure the reader left out (ft_Y_04.AC60)', () => {
  it('ft_Y_04.AC60 a number with bars in a system that falls short of its width is held: Beyer No. 70', () => {
    const read = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, 'beyer-101-70-lost-measure.xml'), 'utf8'), 'No. 70');
    if (!read.ok) throw new Error(read.reason);
    expect(read.marks.shortSystems).toEqual([0]);
    expect(lostMeasures({ bars: [0, 6] }, read.marks)).toBe(1);
    expect(heldFor(read.chart, 'same', lostMeasures({ bars: [0, 6] }, read.marks))).toBe('the reader lost a measure (its measure numbers skip, a system\'s measures fall short of its width, or a courtesy key became a bar)');
    // a number that begins or ends inside the short system has bars in it; one wholly after it does not
    expect(lostMeasures({ bars: [4, 9] }, { shortSystems: [2], systemStarts: [0, 2, 6] })).toBe(1);
    expect(lostMeasures({ bars: [0, 2] }, { shortSystems: [2], systemStarts: [0, 2, 6] })).toBe(1);
    expect(lostMeasures({ bars: [6, 9] }, { shortSystems: [2], systemStarts: [0, 2, 6] })).toBe(0);
  });
});

describe('the pick-up\'s other half before a repeat sign (core_08.AC27)', () => {
  it('core_08.AC27 a bar that closes a section short in both hands by exactly the pick-up is as printed: Beyer No. 67 bar 8', () => {
    const read = musicXmlToChart(readFileSync(join(REAL_CASE_DIR, 'beyer-101-67-repeat-pickup.xml'), 'utf8'), 'No. 67');
    if (!read.ok) throw new Error(read.reason);
    // printed bars 0 (the pick-up), 1, 8 (before the repeat sign) and 9; bar 9 has losses of its own
    expect(read.marks.sectionEnds).toEqual([2]);
    expect(bareBars(read.chart).map((b) => b.bar)).toEqual([3, 3, 4, 4]);
    expect(bareBars(read.chart, read.marks.sectionEnds).map((b) => b.bar)).toEqual([4, 4]);
    // only a section end counts, and only the number's own bars
    expect(bareBars(read.chart, [1]).map((b) => b.bar)).toEqual([3, 3, 4, 4]);
    expect(sectionEndsIn({ bars: [2, 5] }, { sectionEnds: [1, 3, 6] })).toEqual([1]);
  });
});
