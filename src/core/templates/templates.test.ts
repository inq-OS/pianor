import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import { barShapes, beatShapes, cadenceIdOf, cellIdOf, figureIdOf, formIdOf, pairShapes, parseTemplates, reflect, reflectPairs, templateProblems, thingsOfCell, thingsOfFigure, type TemplateRepository } from './index';

const meta = (hands: string[]) => JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands, phrases: [{ name: 'a', bars: [1, 1] }], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
const chartOf = (abc: string, hands = ['RH'], key = 'C') => {
  const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:${key}\n${abc}`, meta: meta(hands) });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return r.chart;
};
/** Au clair de la lune, the worked example of program-difficulty 4.6. */
const auClair = () => chartOf('C C C D | E2 D2 | C E D D | C4 |]');
const place = { pieces: 1, places: [{ piece: 'au-clair', bar: 1 }] };

describe('the shapes of a bar (core_21.AC2)', () => {
  it('core_21.AC2 reads each bar of a hand as its lengths and its figure in steps of the scale from its first note', () => {
    const shapes = barShapes(auClair());
    expect(shapes.map((s) => s.cell)).toEqual(['4-4-q-q-q-q', '4-4-h-h', '4-4-q-q-q-q', '4-4-w']);
    expect(shapes.map((s) => s.figure)).toEqual(['fig-0-0-u1', 'fig-d1', 'fig-u2-u1-u1', null]);
    expect(shapes.map((s) => [s.hand, s.bar])).toEqual([['RH', 1], ['RH', 2], ['RH', 3], ['RH', 4]]);
  });

  it('core_21.AC2 keeps the shape whatever the key or the accidentals: a figure is a shape in letters, not in semitones', () => {
    const g = chartOf('G G G A | B2 A2 | G B A A | G4 |]');
    const sharp = chartOf('C ^C D E | z4 |]');
    expect(barShapes(g).map((s) => s.figure)).toEqual(barShapes(auClair()).map((s) => s.figure));
    expect(barShapes(sharp)[0]!.figure).toBe('fig-0-u1-u2');
  });

  it('core_21.AC2 writes a rest into the cell, gives a chord no figure, and keeps each hand apart', () => {
    const c = chartOf('V:RH clef=treble\nV:LH clef=bass\nV:RH\nC2 z2 | [CE] D E F |]\nV:LH\nC,4 | C,2 E,2 |]', ['RH', 'LH']);
    const shapes = barShapes(c);
    expect(shapes.find((s) => s.hand === 'RH' && s.bar === 1)).toMatchObject({ cell: '4-4-h-hr', figure: null });
    expect(shapes.find((s) => s.hand === 'RH' && s.bar === 2)).toMatchObject({ cell: '4-4-q-q-q-q', figure: null });
    expect(shapes.find((s) => s.hand === 'LH' && s.bar === 2)).toMatchObject({ cell: '4-4-h-h', figure: 'fig-u2' });
  });

  it('core_21.AC2 names lengths by their note values and steps up and down', () => {
    expect(cellIdOf({ num: 3, den: 4 }, [{ ticks: 720, rest: false }, { ticks: 240, rest: false }, { ticks: 480, rest: true }])).toBe('3-4-q.-e-qr');
    expect(cellIdOf({ num: 4, den: 4 }, [{ ticks: 100, rest: false }])).toBe('4-4-t100');
    expect(figureIdOf([0, -2, 3, 0])).toBe('fig-d2-u3-0');
  });
});

describe('the template repository (core_21.AC1)', () => {
  const file = (kind: string, templates: unknown[]) => ({ schemaVersion: 1, kind, templates });
  const cell = (id: string, num = 4) => ({ id, meter: { num, den: 4 }, lengths: [{ ticks: 1920, rest: false }], adds: ['note whole'], from: place });

  it('core_21.AC1 reads rhythm cells and figures with a schema version and refuses another kind or a figure that does not start at 0', () => {
    expect(parseTemplates(file('rhythm-cells', [cell('4-4-w')])).kind).toBe('rhythm-cells');
    expect(parseTemplates(file('figures', [{ id: 'fig-u1', steps: [0, 1], from: place }])).kind).toBe('figures');
    expect(() => parseTemplates(file('dice', []))).toThrow();
    expect(() => parseTemplates({ ...file('figures', []), schemaVersion: 2 })).toThrow();
    expect(() => parseTemplates(file('figures', [{ id: 'f', steps: [1, 2], from: place }]))).toThrow();
    expect(() => parseTemplates(file('rhythm-cells', [{ ...cell('4-4-w'), from: { pieces: 1, places: [] } }]))).toThrow();
  });

  it('core_21.AC1 finds what a schema cannot: an id that is not the shape, a cell that does not fill its bar, a shape twice', () => {
    expect(templateProblems(parseTemplates(file('rhythm-cells', [cell('4-4-w')])))).toEqual([]);
    expect(templateProblems(parseTemplates(file('rhythm-cells', [cell('whole')])))).toEqual(['whole: the id of this shape is 4-4-w']);
    expect(templateProblems(parseTemplates(file('rhythm-cells', [cell('3-4-w', 3)])))).toEqual(['3-4-w: lasts 1920 ticks, a 3/4 bar 1440']);
    expect(templateProblems(parseTemplates(file('figures', [{ id: 'fig-u1', steps: [0, 1], adds: ['interval 1'], from: place }, { id: 'fig-u1', steps: [0, 1], adds: ['interval 1'], from: place }])))).toEqual(['fig-u1: twice']);
  });

  it('core_21.AC29 a cell or a figure states the ladder things its shape adds, and a statement that differs from the shape is a fault', () => {
    expect(templateProblems(parseTemplates(file('figures', [{ id: 'fig-u2-u1', steps: [0, 2, 1], adds: ['interval 1', 'interval 2'], from: place }])))).toEqual([]);
    expect(templateProblems(parseTemplates(file('figures', [{ id: 'fig-u2-u1', steps: [0, 2, 1], adds: ['interval 1'], from: place }])))).toEqual(['fig-u2-u1: states interval 1, its shape adds interval 1, interval 2']);
    expect(templateProblems(parseTemplates(file('figures', [{ id: 'fig-u1', steps: [0, 1], from: place }])))).toEqual(['fig-u1: states nothing it adds, its shape adds interval 1']);
    const triplet = { id: '4-4-t160-t160-t160-q-h', meter: { num: 4, den: 4 }, lengths: [160, 160, 160, 480, 960].map((ticks) => ({ ticks, rest: false })), from: place };
    expect(thingsOfCell(triplet)).toEqual(['note half', 'note quarter', 'triplet']);
    expect(thingsOfCell({ meter: { num: 3, den: 4 }, lengths: [{ ticks: 1440, rest: true }] })).toEqual(['rest whole']);
    expect(thingsOfCell({ meter: { num: 4, den: 4 }, lengths: [240, 480, 240, 960].map((ticks) => ({ ticks, rest: false })) })).toEqual(['note eighth', 'note half', 'note quarter', 'syncopation']);
    expect(thingsOfFigure([0, 4, 3, 3])).toEqual(['interval 0', 'interval 1', 'interval 4']);
  });
});

describe('reflection (core_21.AC3)', () => {
  const repo: TemplateRepository = {
    cells: [{ id: '4-4-q-q-q-q', meter: { num: 4, den: 4 }, lengths: [480, 480, 480, 480].map((ticks) => ({ ticks, rest: false })), from: place }],
    figures: [{ id: 'fig-0-0-u1', steps: [0, 0, 0, 1], from: place }],
  };

  it('core_21.AC3 matches each bar to the cell and figure of the repository that are exactly its shape, and says how much matched', () => {
    const r = reflect(auClair(), repo);
    expect(r.bars.map((b) => [b.cell, b.figure])).toEqual([['4-4-q-q-q-q', 'fig-0-0-u1'], [null, null], ['4-4-q-q-q-q', null], [null, null]]);
    expect(r.share).toEqual({ bars: 4, cells: 0.5, figures: 0.25 });
  });

  it('core_21.AC3 matches nothing in an empty repository and counts no bar of an empty piece', () => {
    expect(reflect(auClair(), { cells: [], figures: [] }).share).toEqual({ bars: 4, cells: 0, figures: 0 });
  });
});

describe('the question-and-answer form and its cadences (core_21.AC6)', () => {
  it('core_21.AC6 reads each pair as a form (phrase length, the opening repeated or new) and the cadence of each phrase in degrees of the scale', () => {
    expect(pairShapes(auClair(), 'au-clair')).toEqual([
      { question: 1, form: 'qa-2-new', cadences: [{ id: 'cad-q-3-2', bar: 2 }, { id: 'cad-a-2-1', bar: 4 }] },
    ]);
  });

  it('core_21.AC6 keeps the form and the cadences whatever the key', () => {
    expect(pairShapes(chartOf('G G G A | B2 A2 | G B A A | G4 |]', ['RH'], 'G'), 'g')).toEqual(pairShapes(auClair(), 'g'));
  });

  it('core_21.AC6 marks an answer that opens with the question\'s first bar as repeated', () => {
    expect(pairShapes(chartOf('C D E F | G2 G2 | C D E F | E D C2 |]'), 't')[0]).toMatchObject({ form: 'qa-2-repeated', cadences: [{ id: 'cad-q-5-5' }, { id: 'cad-a-2-1' }] });
  });

  it('core_21.AC6 names forms and cadences by their shapes, and the repository refuses a name that is not its shape', () => {
    expect(formIdOf(4, 'repeated')).toBe('qa-4-repeated');
    expect(cadenceIdOf('answer', [7, 1])).toBe('cad-a-7-1');
    const from = { pieces: 1, places: [{ piece: 'au-clair', bar: 1 }] };
    const forms = parseTemplates({ schemaVersion: 1, kind: 'forms', templates: [{ id: 'qa-2-new', bars: 2, opening: 'new', from }, { id: 'period', bars: 4, opening: 'new', from }] });
    expect(templateProblems(forms)).toEqual(['period: the id of this shape is qa-4-new']);
    const cadences = parseTemplates({ schemaVersion: 1, kind: 'cadences', templates: [{ id: 'cad-q-3-2', role: 'question', degrees: [3, 2], from }] });
    expect(templateProblems(cadences)).toEqual([]);
    expect(() => parseTemplates({ schemaVersion: 1, kind: 'cadences', templates: [{ id: 'cad-q-3-8', role: 'question', degrees: [3, 8], from }] })).toThrow();
  });

  it('core_21.AC6 reflects the pairs of a piece on the forms and cadences of the repository, with the share matched', () => {
    const from = { pieces: 1, places: [{ piece: 'au-clair', bar: 1 }] };
    const r = reflectPairs(auClair(), 'au-clair', { forms: [{ id: 'qa-2-new', bars: 2, opening: 'new', from }], cadences: [{ id: 'cad-a-2-1', role: 'answer', degrees: [2, 1], from }] });
    expect(r.pairs).toEqual([{ question: 1, form: 'qa-2-new', cadences: [null, 'cad-a-2-1'] }]);
    expect(r.share).toEqual({ pairs: 1, forms: 1, cadences: 0.5 });
  });
});

describe('figures shorter than a bar: one beat (core_21.AC8)', () => {
  it('core_21.AC8 reads each beat with two notes or more as a figure in steps of the scale, and passes over a beat of one note', () => {
    const c = chartOf('C/2 D/2 E/2 D/2 F G/4 A/4 B/4 c/4 | C4 |]');
    expect(beatShapes(c).map((s) => [s.bar, s.beat, s.figure])).toEqual([[1, 1, 'fig-u1'], [1, 2, 'fig-d1'], [1, 4, 'fig-u1-u2-u3']]);
  });

  it('core_21.AC8 counts the beat of the meter, a dotted quarter in 6/8, and gives a beat with a chord or a rest between notes no figure', () => {
    const r = compilePiece({ abc: 'X:1\nT:T\nM:6/8\nL:1/8\nK:C\nC D E F E D | [CE]2 G A z B |]', meta: meta(['RH']) });
    expect(beatShapes(r.chart!).map((s) => [s.bar, s.beat, s.figure])).toEqual([[1, 1, 'fig-u1-u2'], [1, 2, 'fig-d1-d2']]);
  });

  it('core_21.AC8 keeps beat figures as their own kind in the repository', () => {
    const from = { pieces: 1, places: [{ piece: 'au-clair', bar: 1 }] };
    expect(parseTemplates({ schemaVersion: 1, kind: 'beat-figures', templates: [{ id: 'fig-u1', steps: [0, 1], from }] }).kind).toBe('beat-figures');
  });
});
