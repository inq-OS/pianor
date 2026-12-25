// Covers ft_1_49.AC1: passages are the same for the same seed, frame and focus; they are questions and answers of the phrase
// generator, pass the linter, and never repeat eight notes of a hand-written piece.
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
import { checkPiece } from '../piece/check';
import { compilePiece } from '../piece/compile';
import { parseStyleList } from '../properties/styles';
import { melodiesOf, referenceWindows, sharesWindow } from '../generate/similarity';
import { keyAlters } from '../chart/key';
import foundJson from '../../../content/bank/found-loads.json';
import tonalJson from '../../../content/bank/tonal-model.json';
import { parseFoundLoads, parseTemplates, parseTonalModel, type MakingRepository } from '../templates';
import { focusId } from './focus';
import { composePassage, PassageError, passageLevel, pieceTraits, type PassageContext, type SightFocus } from './passage';
import type { Frame } from './staircase';

const { levels } = levelsFileSchema.parse(levelsJson);
const styles = parseStyleList(stylesJson);
const read = (json: unknown) => parseTemplates(json).templates;
const repo = { cells: read(cellsJson), handCells: read(handCellsJson), figures: read(figuresJson), beatFigures: read(beatJson), forms: read(formsJson), cadences: read(cadencesJson) } as unknown as MakingRepository;
const ladders = shippedLadders('reading', 'values', 'intervals', 'hands');
const context: PassageContext = { ladders, repo, levels, styles, book: styleBook };
const found = parseFoundLoads(foundJson), tonal = parseTonalModel(tonalJson);
if (!found.ok || !tonal.ok) throw new Error('the books\' loads or moves do not read');
/** What the game makes passages from (`generatorContent.ts`): with the books' loads and moves as well. */
const gameContext: PassageContext = { ...context, found: found.found, tonal: tonal.model };
const frame = (level: number, bars = 4, bpm = 60): Frame => ({ level, bars, bpm, climb: 0 });

const piece = compilePiece({
  abc: 'X:1\nT:p\nM:3/4\nL:1/4\nQ:1/4=80\nK:D\nD3/2 E/2 F | G2 F | E D E | F3 | A3/2 G/2 F | E2 D | E F E | D3 |]\n',
  meta: JSON.stringify({ id: 'p', title: 'p', level: 5, status: 'approved', hands: ['RH'], phrases: [], styles: [], tags: [], source: 's', license: 'CC0-1.0', generator: { kind: 'hand' } }),
  abcFile: 'a', metaFile: 'm',
}).chart!;

/** Whether a note is written as the key signature writes it. */
const inKey = (n: Chart['notes'][number], fifths: number) => keyAlters(fifths)[n.spelling.step] === n.spelling.alter;

/** The widest step between two notes of a hand in a row, in letters. */
function widest(chart: Chart): number {
  const steps = chart.tracks.flatMap((t) => {
    const at = chart.notes.filter((n) => n.track === t.id).map((n) => n.spelling.octave * 7 + 'CDEFGAB'.indexOf(n.spelling.step));
    return at.slice(1).map((d, i) => Math.abs(d - at[i]!));
  });
  return Math.max(0, ...steps);
}

const FOCUSES: SightFocus[] = [
  { kind: 'any' },
  { kind: 'intervals', widest: 2 },
  { kind: 'rhythm' },
  { kind: 'key', fifths: -3, chromatic: false },
  { kind: 'key', fifths: 4, chromatic: true },
  { kind: 'staves' },
  { kind: 'style', style: 'manouche' },
  { kind: 'style', style: 'cool' },
  { kind: 'piece', piece: pieceTraits(piece, ladders) },
];

describe('composing a First sight passage', () => {
  it('gives the same passage for the same seed, frame and focus, and another for another seed', () => {
    for (const focus of FOCUSES) {
      const a = composePassage({ seed: 'same', frame: frame(3), focus }, context);
      expect(composePassage({ seed: 'same', frame: frame(3), focus }, context).abc).toBe(a.abc);
      expect(composePassage({ seed: 'other', frame: frame(3), focus }, context).abc).not.toBe(a.abc);
    }
  });

  it('makes a passage for every focus, level and length: a question and an answer that ends at home, with no error of the linter', () => {
    for (const focus of FOCUSES) {
      for (const level of [1, 2, 4, 5, 7]) {
        for (const bars of [4, 8]) {
          const p = composePassage({ seed: `${level}-${bars}`, frame: frame(level, bars, 72), focus }, context);
          const check = checkPiece({ folder: null, abc: p.abc, meta: p.meta, levels, styles });
          expect(check.diagnostics.filter((d) => d.severity === 'error'), `${focusId(focus)} level ${level} bars ${bars}`).toEqual([]);
          expect(p.chart.bars).toHaveLength(bars);
          expect(p.chart.tempoMap[0]!.bpm).toBe(72);
        }
      }
    }
  }, 120_000);

  it('reads only the row\'s notes, steps and note values where any music is asked', () => {
    for (const level of [1, 2, 3, 4]) {
      const row = levels.find((l) => l.level === level)!;
      for (let s = 0; s < 6; s++) {
        const { chart } = composePassage({ seed: `row-${s}`, frame: frame(level), focus: { kind: 'any' } }, context);
        for (const n of chart.notes) {
          expect(n.midi).toBeGreaterThanOrEqual(row.range.low);
          expect(n.midi).toBeLessThanOrEqual(row.range.high);
        }
        expect(widest(chart)).toBeLessThanOrEqual(Math.max(1, row.maxLeapSteps));
        expect(chart.tracks.filter((t) => t.role === 'play').every((t) => t.hand === null || row.hands.includes(t.hand))).toBe(true);
        expect(row.noteValues.includes('eighth') || chart.notes.every((n) => n.dur >= chart.ppq)).toBe(true);
      }
    }
  });

  it('an interval focus holds its widest step and none wider', () => {
    for (const steps of [1, 2, 4, 7]) {
      const { chart } = composePassage({ seed: `wide-${steps}`, frame: frame(1), focus: { kind: 'intervals', widest: steps } }, context);
      expect(widest(chart)).toBe(steps);
    }
    // also where the level reads wider steps and plays both hands
    for (const steps of [1, 2, 3]) {
      for (const level of [3, 4, 6]) {
        for (const seed of ['f1', 'f2', 'f3']) {
          const { chart } = composePassage({ seed, frame: frame(level, 8), focus: { kind: 'intervals', widest: steps } }, context);
          expect(widest(chart), `${steps} at level ${level}, ${seed}`).toBeLessThanOrEqual(steps);
          expect(chart.tracks.filter((t) => t.role === 'play')).toHaveLength(1);
        }
      }
    }
  });

  it('both staves play in the staves focus', () => {
    for (const level of [1, 4, 7]) {
      const { chart } = composePassage({ seed: 'both', frame: frame(level), focus: { kind: 'staves' } }, context);
      const hands = new Set(chart.tracks.filter((t) => t.role === 'play' && chart.notes.some((n) => n.track === t.id)).map((t) => t.hand));
      expect(hands).toEqual(new Set(['RH', 'LH']));
    }
  });

  it('the left hand takes a bass and its chord apart from the sixth level of the frame, and holds four notes at the seventh', () => {
    const left = (level: number) => Array.from({ length: 25 }, (_, s) => {
      const { chart } = composePassage({ seed: `whole-${s}`, frame: frame(level), focus: { kind: 'staves' } }, context);
      const notes = chart.notes.filter((n) => chart.tracks.find((t) => t.id === n.track)!.hand === 'LH');
      return chart.bars.map(({ index }) => [...new Set(notes.filter((n) => n.bar === index).map((n) => n.tick))].sort((a, b) => a - b).map((tick) => notes.filter((n) => n.tick === tick).length));
    }).flat();
    const apart = (level: number) => left(level).filter((bar) => bar.length > 1 && bar[0] === 1 && bar[1]! > 1).length;
    const most = (level: number) => Math.max(...left(level).flat());
    expect([apart(5), most(6), most(7)]).toEqual([0, 3, 4]);
    expect(apart(6)).toBeGreaterThan(0);
  }, 60_000);

  it.each(['manouche', 'cool'] as const)('ft_1_58.AC14 a passage in the %s style is swung, or a waltz, at the tempo and length asked, from level 5 up', (style) => {
    for (const [level, bars] of [[1, 4], [5, 8], [6, 4], [7, 8]] as const) {
      const made = composePassage({ seed: 'st', frame: frame(level, bars, 90), focus: { kind: 'style', style } }, context);
      expect([made.level, made.chart.swing ?? made.abc.includes('M:3/4'), made.chart.tempoMap[0]!.bpm, made.chart.bars.length]).toEqual([Math.max(5, level), true, 90, bars]);
    }
  });

  it('ft_1_58.AC14 without the cells of the styles there is no passage of one', () => {
    expect(() => composePassage({ seed: 'x', frame: frame(5), focus: { kind: 'style', style: 'cool' } }, { ladders, repo, levels, styles })).toThrow(PassageError);
  });

  it('ft_1_58.AC14 a passage of any other focus is not swung', () => {
    expect(composePassage({ seed: 'plain', frame: frame(6), focus: { kind: 'any' } }, context).chart.swing).toBeUndefined();
  });

  it('every key gives a passage at the first level and at a wide one, with its chromatic neighbours a half step from their note', () => {
    for (let fifths = -7; fifths <= 7; fifths++) {
      for (const [level, seed] of [[1, 'c1'], [1, 'c2'], [1, 'c3'], [5, 'c1']] as const) {
        const plain = composePassage({ seed, frame: frame(level), focus: { kind: 'key', fifths, chromatic: false } }, context);
        expect(plain.chart.keyMap[0]!.fifths).toBe(fifths);
        expect(plain.chart.notes.every((n) => inKey(n, fifths)), `${fifths} at level ${level}`).toBe(true);
        const { chart } = composePassage({ seed, frame: frame(level), focus: { kind: 'key', fifths, chromatic: true } }, context);
        expect(chart.keyMap[0]!.fifths).toBe(fifths);
        const outside = chart.notes.filter((n) => !inKey(n, fifths));
        expect(outside.length, `${fifths} at level ${level}, ${seed}`).toBeGreaterThan(0);
        if (chart.tracks.filter((t) => t.role === 'play').length > 1) continue; // two hands' notes are in one list
        for (const n of outside) expect(Math.abs(chart.notes[chart.notes.indexOf(n) + 1]!.midi - n.midi)).toBe(1);
      }
    }
  }, 60_000);

  it('ft_1_49.AC1 with the books\' loads, as the game makes it, a key of many signs always gives a passage with a chromatic neighbour', () => {
    for (const [seed, fifths] of [['b0', 6], ['t4', -5], ['d1', -7], ['d2', -5]] as const) {
      const { chart } = composePassage({ seed, frame: frame(3), focus: { kind: 'key', fifths, chromatic: true } }, gameContext);
      expect(chart.notes.some((n) => !inKey(n, fifths)), `${seed} in ${fifths}`).toBe(true);
    }
  }, 60_000);

  it('a rhythm passage keeps to a few cells', () => {
    for (let s = 0; s < 6; s++) {
      const { derivation } = composePassage({ seed: `cells-${s}`, frame: frame(5, 8), focus: { kind: 'rhythm' } }, context);
      expect(new Set(derivation!.bars.map((b) => b.cell)).size).toBeLessThanOrEqual(5);
    }
  });

  it('a piece no phrase can be made like (no home note, a meter not written yet) gives any music in its key', () => {
    const odd = { ...pieceTraits(piece, ladders), fifths: 4, meter: { num: 2, den: 2 }, cells: [] };
    const { chart } = composePassage({ seed: 'odd', frame: frame(1), focus: { kind: 'piece', piece: odd } }, context);
    expect(chart.keyMap[0]!.fifths).toBe(4);
  });

  it('ft_1_49.AC1 any music in place of a passage like a piece is of the student\'s own row, never of the level the piece is tagged with', () => {
    const odd = { ...pieceTraits(piece, ladders), level: 7, meter: { num: 2, den: 2 }, cells: [] };
    for (let s = 0; s < 6; s++) {
      const { chart, level } = composePassage({ seed: `row-${s}`, frame: frame(1), focus: { kind: 'piece', piece: odd } }, context);
      expect([level, widest(chart) <= 1, chart.notes.every((n) => n.midi >= 57 && n.midi <= 72)]).toEqual([1, true, true]);
    }
  });

  it('ft_1_49.AC1 a passage like a left-hand piece high on the treble staff stays in that piece\'s five notes', () => {
    const high = compilePiece({
      abc: 'X:1\nT:h\nM:4/4\nL:1/4\nQ:1/4=80\nK:C\nV:LH clef=treble\nV:LH\nG A B c | d2 d2 | c B A B | G4 | G A B c | d2 B2 | A B A2 | G4 |]\n',
      meta: JSON.stringify({ id: 'h', title: 'h', level: 7, status: 'approved', hands: ['LH'], phrases: [], styles: [], tags: [], source: 's', license: 'CC0-1.0', generator: { kind: 'hand' } }),
      abcFile: 'a', metaFile: 'm',
    }).chart!;
    const traits = pieceTraits(high, ladders);
    expect([traits.staff, traits.hands]).toEqual(['treble', [{ hand: 'LH', low: 67, high: 74 }]]);
    for (let s = 0; s < 6; s++) {
      const { chart } = composePassage({ seed: `high-${s}`, frame: frame(1), focus: { kind: 'piece', piece: traits } }, context);
      expect(chart.notes.every((n) => n.midi >= 67 && n.midi <= 74 && n.dur >= 480)).toBe(true);
    }
  });

  it('raises the level only where the focus needs it: both hands, or a wider interval than the level has', () => {
    expect(passageLevel({ kind: 'staves' }, 1, levels)).toBe(4);
    expect(passageLevel({ kind: 'staves' }, 6, levels)).toBe(6);
    expect(passageLevel({ kind: 'intervals', widest: 4 }, 1, levels)).toBe(5);
    expect(passageLevel({ kind: 'intervals', widest: 1 }, 1, levels)).toBe(1);
    expect(passageLevel({ kind: 'rhythm' }, 2, levels)).toBe(2);
    expect(passageLevel({ kind: 'piece', piece: pieceTraits(piece, ladders) }, 1, levels)).toBe(5);
  });

  it('a key focus writes that key; the piece focus takes the piece key, meter and rhythm cells but never its notes', () => {
    const key = composePassage({ seed: 'k', frame: frame(3), focus: { kind: 'key', fifths: -3, chromatic: false } }, context);
    expect(key.chart.keyMap[0]!.fifths).toBe(-3);
    expect(key.chart.notes.every((n) => inKey(n, -3))).toBe(true);
    const warm = composePassage({ seed: 'w', frame: frame(1), focus: { kind: 'piece', piece: pieceTraits(piece, ladders) } }, context);
    expect(warm.chart.keyMap[0]!.fifths).toBe(2);
    expect(warm.chart.meterMap[0]).toMatchObject({ num: 3, den: 4 });
    const avoid = referenceWindows([piece]);
    const cells = new Set(pieceTraits(piece, ladders).cells);
    let own = 0;
    for (let s = 0; s < 10; s++) {
      const p = composePassage({ seed: `w${s}`, frame: frame(1, 8), focus: { kind: 'piece', piece: pieceTraits(piece, ladders) } }, { ...context, avoid });
      expect(melodiesOf(p.chart).some((m) => sharesWindow(m, avoid))).toBe(false);
      if (p.derivation!.bars.every((b) => cells.has(b.cell))) own++;
    }
    // on the piece's own cells wherever they make a passage
    expect(own).toBeGreaterThanOrEqual(8);
  });

  it('never repeats eight notes of a hand-written piece: a passage that would is replaced', () => {
    const first = composePassage({ seed: 'copy', frame: frame(1, 8), focus: { kind: 'any' } }, context);
    const avoid = referenceWindows([first.chart]);
    const again = composePassage({ seed: 'copy', frame: frame(1, 8), focus: { kind: 'any' } }, { ...context, avoid });
    expect(again.abc).not.toBe(first.abc);
    expect(melodiesOf(again.chart).some((m) => sharesWindow(m, avoid))).toBe(false);
  });

  it('writes only quarter-beat meters, also at the levels that read 2/2, 3/8 and the compound meters (d332)', () => {
    const top = Math.max(...levels.map((l) => l.level));
    for (let seed = 0; seed < 12; seed++) {
      const { chart } = composePassage({ seed: `meter-${seed}`, frame: frame(top), focus: { kind: 'any' } }, context);
      expect(chart.meterMap[0]!.den).toBe(4);
    }
  });

  it('names its focus for the log', () => {
    expect(FOCUSES.map(focusId)).toEqual(['any', 'intervals-2', 'rhythm', 'key-3b', 'key-4s-chromatic', 'staves', 'style-manouche', 'style-cool', 'piece-p']);
  });
});
