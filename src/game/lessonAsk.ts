import type { LessonItems } from '../core/lessons/lesson';
import type { Bitmap } from './ui/pixel/bitmap';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import type { StaffView } from './ui/staff/StaffView';

/**
 * What an asked item's line says (d312), the same in a lesson, a test and on Kiur's shoulder: the item's own sign ("5▲") or
 * else the step's mark, after the icon of what is asked when it is no single step: a scale, or notes read from the staff.
 */
export function askLine(kind: LessonItems['kind'] | null, line: string, sign: string | undefined): (string | Bitmap)[] {
  const icon = kind === 'majorScale' ? [TOOL_ICONS.scale] : kind === 'read' ? [TOOL_ICONS.staff] : [];
  return [...icon, sign ?? line];
}

/** Notes read whole from the staff: those played are green, the cursor stands on the awaited one, a wrong key flashes it. */
export function drawRead(staff: StaffView, count: number, played: number, wrong: boolean): void {
  for (let i = 0; i < count; i++) staff.setNoteState(i, i < played ? 'correct' : 'pending');
  staff.setCursor(played < count ? [played] : null);
  if (wrong) staff.flashWrong([played]);
}
