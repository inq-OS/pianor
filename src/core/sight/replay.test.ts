// Covers ft_1_49.AC12: the very passage again from its record, and never another in its place.
import { describe, expect, it } from 'vitest';
import levelsJson from '../../../content/curriculum/levels.json';
import stylesJson from '../../../content/pieces/styles.json';
import beatJson from '../../../content/templates/beat-figures.json';
import cadencesJson from '../../../content/templates/cadences.json';
import figuresJson from '../../../content/templates/figures.json';
import formsJson from '../../../content/templates/forms.json';
import cellsJson from '../../../content/templates/rhythm-cells.json';
import handCellsJson from '../../../content/templates/rhythm-cells-by-hand.json';
import { shippedLadders } from '../../../tests/helpers/ladders';
import { styleBook } from '../../../tests/helpers/styleBook';
import { levelsFileSchema, type Chart } from '../chart';
import { compilePiece } from '../piece/compile';
import { parseStyleList } from '../properties/styles';
import { parseTemplates, type MakingRepository } from '../templates';
import { focusId } from './focus';
import { sightRecord, type SightRecord } from './log';
import { sightMeasures } from './measures';
import { composePassage, pieceTraits, type PassageContext, type SightFocus } from './passage';
import { barsAgain, passageAgain, passagePrint } from './replay';

const read = (json: unknown) => parseTemplates(json).templates;
const repo = { cells: read(cellsJson), handCells: read(handCellsJson), figures: read(figuresJson), beatFigures: read(beatJson), forms: read(formsJson), cadences: read(cadencesJson) } as unknown as MakingRepository;
const context: PassageContext = { book: styleBook, ladders: shippedLadders('reading', 'values', 'intervals', 'hands'), repo, levels: levelsFileSchema.parse(levelsJson).levels, styles: parseStyleList(stylesJson) };
const frame = { level: 3, bars: 4, bpm: 60, climb: 0 as const };
const piece = compilePiece({
  abc: 'X:1\nT:p\nM:3/4\nL:1/4\nQ:1/4=80\nK:D\nD3/2 E/2 F | G2 F | E D E | F3 | A3/2 G/2 F | E2 D | E F E | D3 |]\n',
  meta: JSON.stringify({ id: 'p', title: 'p', level: 5, status: 'approved', hands: ['RH'], phrases: [], styles: [], tags: [], source: 's', license: 'CC0-1.0', generator: { kind: 'hand' } }),
  abcFile: 'a', metaFile: 'm',
}).chart!;
const chartOf = (id: string) => (id === 'p' ? piece : undefined);

function played(focus: SightFocus): { record: SightRecord; chart: Chart } {
  const { chart, level, seed } = composePassage({ seed: 'seed-1', frame, focus }, context);
  const measures = sightMeasures(chart, []);
  return { chart, record: sightRecord({ at: new Date(Date.UTC(2000, 0, 5)), day: '2000-01-05', seed, frame, focus: focusId(focus), level, cover: 'none', measures, xp: 1, print: passagePrint(chart) }) };
}
const focuses: SightFocus[] = [{ kind: 'any' }, { kind: 'intervals', widest: 2 }, { kind: 'key', fifths: -2, chromatic: false }, { kind: 'style', style: 'manouche' }, { kind: 'piece', piece: pieceTraits(piece, context.ladders) }];

describe('a passage looked at again', () => {
  it.each(focuses)('ft_1_49.AC12 is note for note the one that was read: $kind', (focus) => {
    const { record, chart } = played(focus);
    expect(passageAgain(record, context, chartOf)?.chart.notes).toEqual(chart.notes);
  });

  it('ft_1_49.AC12 is none when its seed gives other music by now, its piece is gone or its focus is unknown', () => {
    const { record } = played({ kind: 'any' });
    expect(passageAgain({ ...record, print: record.print! + 1 }, context, chartOf)).toBeNull();
    expect(passageAgain({ ...record, focus: 'piece-gone' }, context, chartOf)).toBeNull();
    expect(passageAgain({ ...record, focus: 'later' }, context, chartOf)).toBeNull();
  });

  it('ft_1_49.AC12 is none for a record without the mark of its notes, which cannot be told the same', () => {
    const older = { ...played({ kind: 'any' }).record };
    delete older.print;
    expect(passageAgain(older, context, chartOf)).toBeNull();
  });

  it('ft_1_49.AC12 has another mark when a note is spelled otherwise or on the other staff', () => {
    const { chart } = played({ kind: 'any' });
    const [first, ...rest] = chart.notes;
    const print = passagePrint(chart);
    expect(passagePrint({ ...chart, notes: [{ ...first!, spelling: { ...first!.spelling, alter: 1 } }, ...rest] })).not.toBe(print);
    expect(passagePrint({ ...chart, notes: [{ ...first!, track: 'other' }, ...rest] })).not.toBe(print);
  });

  it('ft_1_49.AC12 has the notes right in each bar where the record kept them', () => {
    const { record, chart } = played({ kind: 'any' });
    const right = record.barsRight!.map((_, i) => i % 2);
    expect(barsAgain({ ...record, barsRight: right }, chart).map((b) => b.rightOnTime)).toEqual(right);
    const older = { ...record };
    delete older.barsRight;
    expect(barsAgain(older, chart)).toEqual([]);
  });
});
