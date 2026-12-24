import type { LessonItem, LessonItems } from '../core/lessons/lesson';
import { CADENCES, NUMERALS, type CadenceKind } from '../core/lessons/parts';
import { MARK } from '../core/text/marks';
import { t } from '../core/text/strings';
import { strikeLeft } from '../core/lessons/strikes';
import { awaitsShown } from '../core/lessons/run';
import type { Bitmap } from './ui/pixel/bitmap';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import type { StaffView } from './ui/staff/StaffView';

type Asked = Pick<LessonItem, 'shown' | 'answer' | 'chords'> & { played: number };

/** How many keys are still to strike at once: a "?" each in the answer's box. */
export const keysWaiting = (item: Asked): number => strikeLeft(item.answer.length, item.chords, item.played).length;

/** Which finger numbers the staff shows: every one the lesson wrote. */
export const LESSON_FINGERS = { fingers: true, chordFingers: true } as const;

/** A cadence's two chords, "V→I". */
export const cadenceSign = (cadence: CadenceKind): string => CADENCES[cadence].map((numeral) => NUMERALS[numeral]).join(MARK.to);

/**
 * What an asked item's line says (d312), the same in a lesson, a test and on Kiur's shoulder: the item's own sign ("5▲", a cadence's key and name) or
 * else the step's mark (none when the staff says it all), after the icon of what is asked when it is no single step: a scale, a chord, a bar tapped with the click, a hand, or notes read from the staff; `helped`, a cadence's chords after its name, or the sign with its answer filled in.
 */
export function askLine(kind: LessonItems['kind'] | null, line: string, item: Pick<LessonItem, 'sign' | 'helped' | 'hand' | 'cadence'> | undefined, helped = false): (string | Bitmap)[] {
  const icon = kind === 'majorScale' || kind === 'minorScale' || kind === 'place' || kind === 'parallel' || kind === 'signature' || kind === 'resolve' ? [TOOL_ICONS.scale] : kind === 'read' ? [TOOL_ICONS.staff] : kind === 'triad' || kind === 'seventh' || kind === 'numeral' || kind === 'cadence' ? [TOOL_ICONS.triad] : kind === 'rhythm' ? [TOOL_ICONS.click] : item?.hand ? [item.hand === 'L' ? TOOL_ICONS.handLeft : TOOL_ICONS.handRight] : [];
  const said = item?.cadence ? `${item.sign} ${t(`lessons.cadence.${item.cadence}`)}${helped ? ` ${cadenceSign(item.cadence)}` : ''}` : (helped ? item?.helped : undefined) ?? item?.sign ?? line;
  return said === '' ? icon : [...icon, said];
}

/**
 * An item asked from its notes: they stand as given and what was played after them turns green, but a scale's tonic is played first too, so the cursor waits on it
 * until it is, and only then does the answer's "?" mean the next note.
 */
export function drawGiven(staff: StaffView, count: number, given: number, item: Asked): void {
  for (let i = 0; i < count; i++) staff.setNoteState(i, i < given ? 'pending' : 'correct');
  if (awaitsShown(item)) staff.setCursor([0]);
}

/** Notes read whole from the staff: those played are green, the cursor stands on the awaited one, a wrong key flashes it. */
export function drawRead(staff: StaffView, count: number, played: number, wrong: boolean, chords?: readonly number[]): void {
  const awaited = strikeLeft(count, chords, played);
  for (let i = 0; i < count; i++) staff.setNoteState(i, i < played ? 'correct' : 'pending');
  staff.setCursor(awaited.length > 0 ? awaited : null);
  if (wrong) staff.flashWrong(awaited);
}
