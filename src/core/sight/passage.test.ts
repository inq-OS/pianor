// Covers ft_1_49.AC1: passages are the same for the same seed, frame and focus; they pass the linter at their level and
// never repeat eight notes of a hand-written piece.
import { describe, expect, it } from 'vitest';
import levelsJson from '../../../content/curriculum/levels.json';
import stylesJson from '../../../content/pieces/styles.json';
import { levelsFileSchema } from '../chart';
import { checkPiece } from '../piece/check';
import { compilePiece } from '../piece/compile';
import { parseStyleList } from '../properties/styles';
import { melodiesOf, referenceWindows, sharesWindow } from '../generate/similarity';
import { inKey } from '../generate/theory';
import { composePassage, passageLevel, pieceTraits, focusId, type SightFocus } from './passage';
import type { Frame } from './staircase';

const { levels } = levelsFileSchema.parse(levelsJson);
const styles = parseStyleList(stylesJson);
const context = { levels, styles };
const frame = (level: number, bars = 4, bpm = 60): Frame => ({ level, bars, bpm, climb: 0 });

const piece = compilePiece({
  abc: 'X:1\nT:p\nM:3/4\nL:1/4\nQ:1/4=80\nK:D\nD3/2 E/2 F | G2 F | E D E | F3 | A3/2 G/2 F | E2 D | E F E | D3 |]\n',
  meta: JSON.stringify({ id: 'p', title: 'p', level: 5, status: 'approved', hands: ['RH'], phrases: [], styles: [], tags: [], source: 's', license: 'CC0-1.0', generator: { kind: 'hand' } }),
  abcFile: 'a', metaFile: 'm',
}).chart!;

const FOCUSES: SightFocus[] = [
  { kind: 'any' },
  { kind: 'intervals', widest: 2 },
  { kind: 'rhythm' },
  { kind: 'key', fifths: -3, chromatic: false },
  { kind: 'key', fifths: 4, chromatic: true },
  { kind: 'staves' },
  { kind: 'piece', piece: pieceTraits(piece, levels) },
];

describe('composing a First sight passage', () => {
  it('gives the same passage for the same seed, frame and focus, and another for another seed', () => {
    for (const focus of FOCUSES) {
      const a = composePassage({ seed: 'same', frame: frame(3), focus }, context);
      expect(composePassage({ seed: 'same', frame: frame(3), focus }, context).abc).toBe(a.abc);
      expect(composePassage({ seed: 'other', frame: frame(3), focus }, context).abc).not.toBe(a.abc);
    }
  });

  it('passes the linter at its level for every focus, level and length (a missing cadence only where the hand has no tonic)', () => {
    for (const focus of FOCUSES) {
      for (const level of [1, 2, 4, 5, 7]) {
        for (const bars of [4, 8]) {
          const p = composePassage({ seed: `${level}-${bars}`, frame: frame(level, bars, 72), focus }, context);
          const check = checkPiece({ folder: null, abc: p.abc, meta: p.meta, levels, styles });
          expect(check.diagnostics.filter((d) => d.severity === 'error' || d.rule !== 'no-cadence'), `${focusId(focus)} level ${level} bars ${bars}`).toEqual([]);
          expect(p.chart.bars).toHaveLength(bars);
          expect(p.chart.tempoMap[0]!.bpm).toBe(72);
        }
      }
    }
  }, 120_000);

  it('raises the level only where the focus needs it: both hands, or a wider interval than the level has', () => {
    expect(passageLevel({ kind: 'staves' }, 1, levels)).toBe(4);
    expect(passageLevel({ kind: 'staves' }, 6, levels)).toBe(6);
    expect(passageLevel({ kind: 'intervals', widest: 4 }, 1, levels)).toBe(5);
    expect(passageLevel({ kind: 'intervals', widest: 1 }, 1, levels)).toBe(1);
    expect(passageLevel({ kind: 'rhythm' }, 2, levels)).toBe(2);
    expect(passageLevel({ kind: 'piece', piece: pieceTraits(piece, levels) }, 1, levels)).toBe(5);
  });

  it('a key focus writes that key; the piece focus takes the piece key, meter and rhythm cells but never its notes', () => {
    const key = composePassage({ seed: 'k', frame: frame(3), focus: { kind: 'key', fifths: -3, chromatic: false } }, context);
    expect(key.chart.keyMap[0]!.fifths).toBe(-3);
    expect(key.chart.notes.every((n) => inKey(n.midi, -3))).toBe(true);
    const warm = composePassage({ seed: 'w', frame: frame(1), focus: { kind: 'piece', piece: pieceTraits(piece, levels) } }, context);
    expect(warm.chart.keyMap[0]!.fifths).toBe(2);
    expect(warm.chart.meterMap[0]).toMatchObject({ num: 3, den: 4 });
    const avoid = referenceWindows([piece]);
    const lengths = new Set<number>();
    for (let s = 0; s < 10; s++) {
      const p = composePassage({ seed: `w${s}`, frame: frame(1, 8), focus: { kind: 'piece', piece: pieceTraits(piece, levels) } }, { ...context, avoid });
      expect(melodiesOf(p.chart).some((m) => sharesWindow(m, avoid))).toBe(false);
      for (const n of p.chart.notes) lengths.add(n.dur / p.chart.ppq);
    }
    // only the piece's lengths (its cells and the closing note), the dotted quarter among them
    expect([...lengths].every((l) => [0.5, 1, 1.5, 2, 3].includes(l))).toBe(true);
    expect(lengths.has(1.5)).toBe(true);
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
    expect(FOCUSES.map(focusId)).toEqual(['any', 'intervals-2', 'rhythm', 'key-3b', 'key-4s-chromatic', 'staves', 'piece-p']);
  });
});
