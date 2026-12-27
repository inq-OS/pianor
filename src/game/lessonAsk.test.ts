// Covers ft_1_39.AC12: what the cursor and the green heads tell of a tied note, while a lesson leads and in its check;
// and d384: a wrong key is red itself, never the note still waited for.
import { expect, it } from 'vitest';
import { layoutStaff } from '../core/layout/staff';
import { lessonChart } from '../core/lessons/chart';
import { drawGiven, drawRead } from './lessonAsk';
import type { StaffView } from './ui/staff/StaffView';

it('ft_1_39.AC12 leads over a tied note\'s second head while it teaches, and stops at it as at any head in a check', () => {
  // G4 tied, then A4: heads 0 and 1, the G's second head last
  const drawn = (played: number, leads: boolean) => {
    const states: string[] = [];
    let cursor: number[] | null = null;
    const staff = { setNoteState: (i: number, state: string) => { states[i] = state; }, setCursor: (at: number[] | null) => { cursor = at; } } as unknown as StaffView;
    drawRead(staff, { shown: [67, 69], ties: [0], played }, null, leads);
    return { states, cursor };
  };
  expect(drawn(1, true)).toEqual({ states: ['correct', 'pending', 'correct'], cursor: [1] });
  expect(drawn(1, false)).toEqual({ states: ['correct', 'pending', 'pending'], cursor: [2] });
  expect(drawn(2, false)).toEqual({ states: ['correct', 'correct', 'correct'], cursor: null });
});

/** What a wrong `midi` puts on the staff of G4 A4 read in order, the G awaited: the key's mark, and the notes turned red. */
function wrongOnStaff(midi: number | null, leads: boolean, path?: readonly number[], at?: number) {
  const item = { shown: [67, 69], answer: [67, 69], read: true, played: 0, ...(path ? { path } : {}) };
  const chart = lessonChart(item as never, true), layout = layoutStaff(chart, { viewport: { width: 900, height: 400 } });
  const drawn: { mark?: { x: number } | null; name?: string; octave?: boolean; red?: readonly number[] } = {};
  const staff = {
    setNoteState: () => undefined, setCursor: () => undefined,
    flashWrong: (at: readonly number[]) => { drawn.red = at; },
    setPlayed: (mark: { x: number }, name: string, octave: boolean) => Object.assign(drawn, { mark, name, octave }),
  } as unknown as StaffView;
  drawRead(staff, item, { midi, layout, chart, naming: 'B', at }, leads);
  return { drawn, column: (index: number) => layout.notes.find((n) => n.index === index)!.column };
}

it('ft_1_39.AC12 a wrong key stands beside the note waited for, which stays as it is, and a bar missed turns red', () => {
  const { drawn, column } = wrongOnStaff(65, true);
  expect(drawn).toMatchObject({ name: 'F', octave: false });
  expect(drawn.red).toBeUndefined();
  expect(drawn.mark!.x).toBeGreaterThan(column(0));
  expect(drawn.mark!.x).toBeLessThan(column(1));
  expect(wrongOnStaff(55, true).drawn).toMatchObject({ name: 'G', octave: true });
  expect(wrongOnStaff(null, true).drawn).toEqual({ red: [0] });
  // the phrase begins again: the key stands by the note it was struck for, not by the first
  const again = wrongOnStaff(67, true, undefined, 1);
  expect(again.drawn.mark!.x).toBeGreaterThan(again.column(1));
});

it('ft_1_39.AC12 where the order is what is asked, a wrong key stands by the note it is nearest to, and tells nothing of the right one', () => {
  const { drawn, column } = wrongOnStaff(69, false, [0, 1]);
  expect(drawn).toMatchObject({ name: 'A', octave: false });
  expect(drawn.mark!.x).toBeGreaterThan(column(1));
});

it('ft_1_39.AC12 a note right only after a wrong key turns pale green, in an answer, in notes read and along a repeat', () => {
  const states = (draw: (staff: StaffView) => void) => {
    const drawn: string[] = [];
    draw({ setNoteState: (i: number, state: string) => { drawn[i] = state; }, setCursor: () => undefined } as unknown as StaffView);
    return drawn;
  };
  // from C4: D4, E4 after a wrong key
  expect(states((staff) => drawGiven(staff, 3, 1, { shown: [60], answer: [62, 64], played: 2, slipped: [1] }))).toEqual(['pending', 'correct', 'retried']);
  // a scale's tonic is shown and played again: it stays as given, and the wrong key came before the second note
  expect(states((staff) => drawGiven(staff, 3, 1, { shown: [60], answer: [60, 62, 64], played: 3, slipped: [1] }))).toEqual(['pending', 'retried', 'correct']);
  expect(states((staff) => drawRead(staff, { shown: [67, 69], ties: [0], played: 1, slipped: [0] }, null, true))).toEqual(['retried', 'pending', 'retried']);
  expect(states((staff) => drawRead(staff, { shown: [60, 62, 64], path: [0, 1, 1, 2], played: 3, slipped: [2] }, null, true))).toEqual(['correct', 'retried', 'pending']);
  // the phrase again: a note right at once now is green, though a wrong key came before it the first time
  expect(states((staff) => drawRead(staff, { shown: [60, 62], path: [0, 1, 0, 1], played: 4, slipped: [1] }, null, true))).toEqual(['correct', 'correct']);
  // an ornament's note is as good as its worst key
  expect(states((staff) => drawRead(staff, { shown: [60, 62], path: [0, 0, 0, 1], lengths: [1, 1, 1, 1], played: 3, slipped: [1] }, null, true))).toEqual(['retried', 'pending']);
});
