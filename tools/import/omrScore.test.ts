import { describe, expect, it } from 'vitest';
import { compilePiece } from '../../src/core/piece/compile';
import { GAP, barsOf, scoreReadings, type Bar } from './omrScore';

const meta = JSON.stringify({ id: 'k', title: 'K', level: 5, status: 'draft', hands: ['RH', 'LH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'test' } });
function bars(abc: string): Bar[] {
  const { chart, diagnostics } = compilePiece({ abc: `X:1\nT:K\nM:4/4\nL:1/4\nQ:1/4=90\nK:C\n${abc}`, meta });
  if (!chart) throw new Error(diagnostics.map((d) => d.message).join('; '));
  return barsOf(chart);
}
const two = (rh: string, lh: string) => `V:RH clef=treble\n${rh}\nV:LH clef=bass\n${lh}`;

describe('scoring a machine reading against answer keys (ft_Y_04.AC39)', () => {
  const key = new Map([
    ['no-1', bars(two('C D E F | G4 | E D C2 |]', 'C,4 | G,,4 | C,4 |]'))],
    ['no-2', bars(two('G A B c | c4 |]', 'G,,4 | C,4 |]'))],
  ]);

  it('ft_Y_04.AC39 a reading that matches its key is all right, a held note of a tie counted once', () => {
    expect(scoreReadings(key, [bars(two('C D E F | G4 | E D C2 |]', 'C,4 | G,,2- G,,2 | C,4 |]'))]))
      .toEqual([{ key: 'no-1', bars: 3, barsRight: 3, notes: 11, notesRight: 11 }, { key: 'no-2', bars: 2, barsRight: 0, notes: 7, notesRight: 0 }]);
  });

  it('ft_Y_04.AC39 a wrong pitch, a moved onset and a gap bar each make their bar wrong; the notes that agree still count', () => {
    const read = bars(two('C D E ^F | G2 z G | z4 |]', 'C,4 | G,,4 | z4 |]'));
    expect(scoreReadings(key, [read])[0]).toEqual({ key: 'no-1', bars: 3, barsRight: 0, notes: 11, notesRight: 3 + 1 + 1 + 1 });
  });

  it('ft_Y_04.AC39 several readings of one sheet each find their own number, in any order and starting mid-piece', () => {
    const first = bars(two('G A B c | c4 |]', 'G,,4 | C,4 |]'));
    const tail = bars(two('G4 | E D C2 |]', 'G,,4 | C,4 |]'));
    const scored = scoreReadings(key, [first, tail]);
    expect(scored.map((s) => [s.key, s.barsRight])).toEqual([['no-1', 2], ['no-2', 2]]);
  });

  it('ft_Y_04.AC39 a pick-up lines up with a key that has one; a tie over a bar line is one note; a key struck again after a tie counts again', () => {
    const pickup = new Map([['up', bars(two('G | C D E F | G2- G2 | G2 G |]', 'z | C,4 | G,,4 | C,3 |]'))]]);
    const [up] = barsOf(compilePiece({ abc: `X:1\nT:K\nM:4/4\nL:1/4\nQ:1/4=90\nK:C\n${two('G | C D E F | G2- G2 | G2 G |]', 'z | C,4 | G,,4 | C,3 |]')}`, meta }).chart!);
    expect(up).toEqual(['RH:67@1440']); // on the fourth beat, as in a full bar
    const tiedOver = bars(two('G | C D E F | G4- | G2 G |]', 'z | C,4 | G,,4 | C,3 |]'));
    expect(tiedOver[3]).toEqual(['LH:48@0', 'RH:67@960']); // the held G is not struck again; the G after it is
    expect(scoreReadings(pickup, [bars(two('G | C D E F | G2- G2 | G2 G |]', 'z | C,4 | G,,4 | C,3 |]'))])[0]).toMatchObject({ bars: 4, barsRight: 4 });
  });

  it('ft_Y_04.AC39 a bar left as rests for the person is wrong, even where the key has rests', () => {
    const rests = new Map([['r', bars(two('C D E F | z4 |]', 'C,4 | z4 |]'))]]);
    expect(scoreReadings(rests, [bars(two('C D E F | z4 |]', 'C,4 | z4 |]'))])[0]).toMatchObject({ barsRight: 2 });
    const read = bars(two('C D E F | z4 |]', 'C,4 | z4 |]'));
    expect(scoreReadings(rests, [[read[0]!, [GAP]]])[0]).toMatchObject({ barsRight: 1 });
  });

  it('ft_Y_04.AC39 a reading that agrees on too few notes is matched to no key', () => {
    expect(scoreReadings(key, [bars(two('a b a b |]', 'A,4 |]'))]).every((s) => s.barsRight === 0 && s.notesRight === 0)).toBe(true);
  });
});
