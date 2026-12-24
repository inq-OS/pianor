import type { LessonItems } from '../core/lessons/lesson';
import { awaitsShown } from '../core/lessons/run';
import type { Bitmap } from './ui/pixel/bitmap';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import type { StaffView } from './ui/staff/StaffView';

/**
 * What an asked item's line says (d312), the same in a lesson, a test and on Kiur's shoulder: the item's own sign ("5▲") or
 * else the step's mark (none when the staff says it all), after the icon of what is asked when it is no single step: a scale, or notes read from the staff.
 */
export function askLine(kind: LessonItems['kind'] | null, line: string, sign: string | undefined): (string | Bitmap)[] {
  const icon = kind === 'majorScale' ? [TOOL_ICONS.scale] : kind === 'read' ? [TOOL_ICONS.staff] : [];
  const said = sign ?? line;
  return said === '' ? icon : [...icon, said];
}

/**
 * An item asked from its notes: they stand as given and what was played after them turns green, but a scale's tonic is played first too, so the cursor waits on it
 * until it is, and only then does the answer's "?" mean the next note.
 */
export function drawGiven(staff: StaffView, count: number, given: number, item: { shown: readonly number[]; answer: readonly number[]; played: number }): void {
  for (let i = 0; i < count; i++) staff.setNoteState(i, i < given ? 'pending' : 'correct');
  if (awaitsShown(item)) staff.setCursor([0]);
}

/** Notes read whole from the staff: those played are green, the cursor stands on the awaited one, a wrong key flashes it. */
export function drawRead(staff: StaffView, count: number, played: number, wrong: boolean): void {
  for (let i = 0; i < count; i++) staff.setNoteState(i, i < played ? 'correct' : 'pending');
  staff.setCursor(played < count ? [played] : null);
  if (wrong) staff.flashWrong([played]);
}
