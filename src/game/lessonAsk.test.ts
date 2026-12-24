// Covers ft_1_39.AC12: what the cursor and the green heads tell of a tied note, while a lesson leads and in its check.
import { expect, it } from 'vitest';
import { drawRead } from './lessonAsk';
import type { StaffView } from './ui/staff/StaffView';

it('ft_1_39.AC12 leads over a tied note\'s second head while it teaches, and stops at it as at any head in a check', () => {
  // G4 tied, then A4: heads 0 and 1, the G's second head last
  const drawn = (played: number, leads: boolean) => {
    const states: string[] = [];
    let cursor: number[] | null = null;
    const staff = { setNoteState: (i: number, state: string) => { states[i] = state; }, setCursor: (at: number[] | null) => { cursor = at; }, flashWrong: () => undefined } as unknown as StaffView;
    drawRead(staff, { shown: [67, 69], ties: [0], played }, false, leads);
    return { states, cursor };
  };
  expect(drawn(1, true)).toEqual({ states: ['correct', 'pending', 'correct'], cursor: [1] });
  expect(drawn(1, false)).toEqual({ states: ['correct', 'pending', 'pending'], cursor: [2] });
  expect(drawn(2, false)).toEqual({ states: ['correct', 'correct', 'correct'], cursor: null });
});
