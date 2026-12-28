import type { NoteTiming } from '../judge/types';
import { DEFAULT_TEMPO_WINDOWS, timingOf, type TempoWindows } from '../judge/timing';
import { noteColours } from './noteColours';

/** The ink of the staff: notes, staff lines and the played-key line. One value, shared by the score colours and the staff view. */
export const STAFF_INK = 0x1b1b2f;

const channel = (from: number, to: number, shift: number, t: number) => {
  const a = (from >> shift) & 0xff;
  const b = (to >> shift) & 0xff;
  return Math.round(a + (b - a) * t) << shift;
};

/** `from` to `to` by `t` (0 to 1, clamped), channel by channel. */
export function mixColour(from: number, to: number, t: number): number {
  const k = Math.max(0, Math.min(1, t));
  return channel(from, to, 16, k) | channel(from, to, 8, k) | channel(from, to, 0, k);
}

/**
 * The colour of a note after it was played or missed, in the player's palette (`noteColours`): `null` for a note not decided yet (it keeps the staff's colour).
 * On time: green, pale green after a wrong key in its step (`retried`). Beyond the on-time window (early or late): yellow
 * turning orange by the press's score, all orange at 0: at speed the window is cut (`timingOf`), so the same slip in ms
 * scores lower and shows deeper. Missed: red.
 * With hold grading: a note let go before its full hold is yellow turning orange by how early it was let go
 * (`hold` 99 is almost yellow, 0 is orange). When the press was early or late too, the worse of the two shows.
 * A hold of 100, or none, leaves the colour as it was without hold grading.
 */
export function scoreColour(timing: NoteTiming | null, missed: boolean, windows: TempoWindows = DEFAULT_TEMPO_WINDOWS, retried = false): number | null {
  const { right, retried: afterWrong, mistimed, mistimedWorst, wrong } = noteColours();
  if (missed) return wrong;
  if (timing === null) return null;
  const yellowScore = Math.max(1, timingOf(windows.goodMs + 1, windows).score); // the best a mistimed note of a whole window scores
  const pressT = 1 - (timing.pressScore ?? timing.score) / yellowScore;
  if (timing.hold === undefined || timing.hold >= 100) {
    if (timing.verdict === 'on-time') return retried ? afterWrong : right;
    return mixColour(mistimed, mistimedWorst, pressT);
  }
  const holdT = 1 - timing.hold / 100;
  const t = timing.verdict === 'on-time' ? holdT : Math.max(pressT, holdT);
  return mixColour(mistimed, mistimedWorst, t);
}
