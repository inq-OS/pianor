// Covers core_08.AC24.
import { describe, expect, it } from 'vitest';
import { parseChart } from '../../src/core/chart/migrate';
import { pieceMetaSchema } from '../../src/core/chart/schema';
import type { Chart } from '../../src/core/chart/schema';
import { musicXmlToChart } from '../../src/core/import/musicxml';
import { withPrintedRepeats } from '../../src/core/import/printedRepeats';
import { openPiece, openPieceId, withoutPart, type OpenPick } from './openImport';

/** synthetic: a score of two staves in 4/4, each measure given as the XML inside it. */
function score(measures: string[], parts = 1): string {
  const part = (p: number) => `<part id="P${p}">${measures.map((m, i) => `<measure number="${i + 1}">${m}</measure>`).join('')}</part>`;
  return `<?xml version="1.0"?><score-partwise version="4.0"><part-list/>${Array.from({ length: parts }, (_, p) => part(p + 1)).join('')}</score-partwise>`;
}
const attrs = '<attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>';
const whole = (step: string, octave: number, staff: number) => `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>4</duration><staff>${staff}</staff></note>`;
const bar = (inner = '') => `${inner}${whole('E', 4, 1)}<backup><duration>4</duration></backup>${whole('C', 3, 2)}`;
const repeat = (direction: 'forward' | 'backward') => `<barline location="${direction === 'forward' ? 'left' : 'right'}"><repeat direction="${direction}"/></barline>`;

const pick: OpenPick = { book: 'lemoine-op37', number: 5, file: 'lemoine-op37/abc123.mxl', license: 'CC0-1.0', origin: 'a test collection' };
const eightBars = [bar(attrs), bar(), bar(), bar(), bar(repeat('forward')), bar(), bar(), `${bar()}${repeat('backward')}`];

describe('an open score file as a corpus piece (core_08.AC24)', () => {
  it('core_08.AC24 names the piece by its book and number and says where the file is from', () => {
    const piece = openPiece(pick, musicXmlToChart(score(eightBars), 'abc123'));
    expect(piece.ok).toBe(true);
    if (!piece.ok) return;
    expect(piece.id).toBe('lemoine-op37-05');
    const meta = pieceMetaSchema.parse(JSON.parse(piece.meta));
    expect(meta).toMatchObject({ id: 'lemoine-op37-05', title: 'Lemoine, Op. 37 No. 5', status: 'draft', license: 'CC0-1.0', hands: ['RH', 'LH'], styles: ['exercise'] });
    expect(meta.source).toContain('a test collection (abc123.mxl)');
    expect(meta.generator).toMatchObject({ kind: 'import', params: { book: 'lemoine-op37', number: 5, part: 1, file: 'abc123.mxl' } });
    expect(meta.phrases.map((p) => p.bars)).toEqual([[1, 4], [5, 8]]);
  });

  it('core_08.AC24 names the printed repeats in the meta, counted from 1', () => {
    const piece = openPiece(pick, musicXmlToChart(score(eightBars), 'abc123'));
    expect(piece.ok && (JSON.parse(piece.meta) as { generator: { params: { repeats?: string } } }).generator.params.repeats).toBe('5-8');
    const plain = openPiece(pick, musicXmlToChart(score([bar(attrs), bar()]), 'abc123'));
    expect(plain.ok && 'repeats' in (JSON.parse(plain.meta) as { generator: { params: object } }).generator.params).toBe(false);
  });

  it('core_08.AC24 keeps the student\'s part of a duet and says so in the source', () => {
    const names = '<part-list><score-part id="P1"><part-name>Student</part-name></score-part><score-part id="P2"><part-name>Teacher</part-name></score-part></part-list>';
    const duet = score([bar(attrs), bar()], 2).replace('<part-list/>', names);
    const alone = withoutPart(duet, 'Teacher');
    expect(alone).not.toContain('P2');
    const piece = openPiece({ ...pick, without: 'Teacher' }, musicXmlToChart(alone, 'duet'));
    if (!piece.ok) throw new Error(piece.reason);
    expect((JSON.parse(piece.chart) as Chart).notes).toHaveLength(4);
    expect((JSON.parse(piece.meta) as { source: string }).source).toContain('the student\'s part of a duet');
    expect(withoutPart(duet, 'Nobody')).toBe(duet);
  });

  it('core_09.AC116 names bars and repeats by the printed numbers where a repeat sign cuts a bar in two', () => {
    const quarters = (n: number) => `${note(n, 1)}<backup><duration>${n}</duration></backup>${note(n, 2)}`;
    const note = (n: number, staff: number) => `<note><pitch><step>C</step><octave>${staff === 1 ? 5 : 3}</octave></pitch><duration>${n}</duration><staff>${staff}</staff></note>`;
    const measures = [`${attrs}${quarters(1)}`, quarters(4), quarters(4), `${quarters(3)}${repeat('backward')}`, `${repeat('forward')}${quarters(1)}`, quarters(4), quarters(4), `${quarters(3)}${repeat('backward')}`];
    const piece = openPiece(pick, musicXmlToChart(score(measures), 'cut'));
    if (!piece.ok) throw new Error(piece.reason);
    const meta = pieceMetaSchema.parse(JSON.parse(piece.meta));
    expect(meta.generator.params!.repeats).toBe('0-3,3-6');
    expect(meta.phrases.map((p) => p.bars)).toEqual([[1, 4], [5, 6]]);
    const again = withPrintedRepeats(JSON.parse(piece.chart) as Chart, '0-3,3-6');
    expect(again.ok && again.chart.repeats).toEqual([{ startBar: 0, endBar: 3 }, { startBar: 4, endBar: 7 }]);
  });

  it('core_09.AC116 names repeats that go back in where only the first part has a pick-up', () => {
    const note = (n: number, staff: number) => `<note><pitch><step>C</step><octave>${staff === 1 ? 5 : 3}</octave></pitch><duration>${n}</duration><staff>${staff}</staff></note>`;
    const quarters = (n: number) => `${note(n, 1)}<backup><duration>${n}</duration></backup>${note(n, 2)}`;
    const measures = [`${attrs}${quarters(1)}`, quarters(4), quarters(4), `${quarters(3)}${repeat('backward')}`, `${repeat('forward')}${quarters(4)}`, quarters(4), `${quarters(4)}${repeat('backward')}`];
    const piece = openPiece(pick, musicXmlToChart(score(measures), 'early'));
    if (!piece.ok) throw new Error(piece.reason);
    const named = pieceMetaSchema.parse(JSON.parse(piece.meta)).generator.params!.repeats as string;
    const again = withPrintedRepeats(JSON.parse(piece.chart) as Chart, named);
    expect(again).toMatchObject({ ok: true, chart: { repeats: [{ startBar: 0, endBar: 3 }, { startBar: 4, endBar: 6 }] } });
  });

  it("core_08.AC24 keeps the chart the reader read, every printed bar once, under the piece's own name", () => {
    const read = musicXmlToChart(score(eightBars), 'abc123');
    const piece = openPiece(pick, read);
    expect(piece.ok && read.ok).toBe(true);
    if (!piece.ok || !read.ok) return;
    expect(read.chart.repeats).toEqual([{ startBar: 4, endBar: 7 }]);
    const kept = parseChart(JSON.parse(piece.chart));
    expect(kept.ok).toBe(true);
    if (!kept.ok) return;
    expect(kept.chart).toMatchObject({ id: 'lemoine-op37-05', title: 'Lemoine, Op. 37 No. 5' });
    expect(kept.chart.repeats).toBeUndefined();
    expect(kept.chart.notes).toEqual(read.chart.notes);
    expect(kept.chart.bars).toEqual(read.chart.bars);
    // one line for each note, so a change shows as the lines it touches
    expect(piece.chart.split('\n').filter((line) => line.includes('"midi"')).length).toBe(read.chart.notes.length);
  });

  it('core_08.AC24 leaves out a file it cannot stand for, with the reason', () => {
    const read = musicXmlToChart(score(eightBars), 'abc123');
    expect(openPiece({ ...pick, book: 'unknown-book' }, read)).toMatchObject({ ok: false, reason: expect.stringContaining('not a book') });
    expect(openPiece({ ...pick, number: 0 }, read)).toMatchObject({ ok: false, reason: expect.stringContaining('1 or more') });
    expect(openPiece({ ...pick, license: 'CC-BY-NC-4.0' as OpenPick['license'] }, read)).toMatchObject({ ok: false, reason: expect.stringContaining('licence') });
    expect(openPiece(pick, { ok: false, reason: 'no notes' })).toEqual({ ok: false, reason: 'not read: no notes' });
    expect(openPiece(pick, musicXmlToChart(score(eightBars, 2), 'abc123'))).toMatchObject({ ok: false, reason: expect.stringContaining('not a piece for two hands') });
  });

  it('core_08.AC24 gives a number two digits or more in the id', () => {
    expect(openPieceId('czerny-op821', 7)).toBe('czerny-op821-07');
    expect(openPieceId('czerny-op821', 107)).toBe('czerny-op821-107');
  });
});
