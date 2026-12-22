import type { Chart } from '../chart';

/**
 * A staff with notes missing, for the student to put back by playing them (ft_1_68 rule 6). Pure. The judge gets a chart of the
 * missing notes alone, so it waits for nothing that stands; the staff draws every note, the missing ones first and in the
 * judge's order, so a note's index is the same in both; `place` is where each note of `written` stands in `shown`.
 */
export function gapCharts(written: Chart, missing: readonly number[]): { readonly judged: Chart; readonly shown: Chart; readonly place: readonly number[] } {
  const gone = new Set(missing);
  const order = [...missing, ...written.notes.flatMap((_, i) => (gone.has(i) ? [] : [i]))];
  const asked = missing.map((i) => written.notes[i]!);
  return {
    judged: { ...written, notes: asked, rests: [], ...(written.slurs ? { slurs: [] } : {}), ...(written.tuplets ? { tuplets: [] } : {}), ...(written.graces ? { graces: [] } : {}), ...(written.ornaments ? { ornaments: [] } : {}) },
    shown: { ...written, notes: order.map((i) => written.notes[i]!) },
    place: written.notes.map((_, i) => order.indexOf(i)),
  };
}
