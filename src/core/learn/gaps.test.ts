// Covers ft_1_72.AC8: what the staff leaves out with a missing note.
import { expect, it } from 'vitest';
import type { Chart } from '../chart';
import { compilePiece } from '../piece/compile';
import { gapCharts, heldFrom } from './gaps';

it('ft_1_72.AC8 a note held on by a tie is left out while the note it is held from is missing, and not once that is back', () => {
  const meta = JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
  const { chart } = compilePiece({ abc: 'X:1\nT:T\nM:4/4\nL:1/4\nK:C\nC D E F- | F4- | F2 E2 | C4 |]', meta });
  expect(chart!.notes.map((n) => n.midi)).toEqual([60, 62, 64, 65, 65, 65, 64, 60]);
  expect(heldFrom(chart!, [2, 3, 6])).toEqual([4, 5]);
  expect(heldFrom(chart!, [6])).toEqual([]);
});

it('ft_1_72.AC11 the written notes stand while the judge waits for the same ones in the key they are played in', () => {
  const meta = JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
  const [written, played] = ['C D E F | C4 |]', 'G A B c | G4 |]'].map((abc) => compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:C\n${abc}`, meta }).chart!) as [Chart, Chart];
  const { judged, shown } = gapCharts(written, [1, 2], played);
  expect(judged.notes.map((n) => n.midi)).toEqual([69, 71]);
  expect(shown.notes.map((n) => n.midi)).toEqual([62, 64, 60, 65, 60]);
});
