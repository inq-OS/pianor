/**
 * A young player's notes on the staff lose their colours one help at a time as each is learned (ft_1_61 rule 17), until the
 * note stands as printed: first the tint of its line or space, then its letter, then the bubble gives way to a real head in
 * its colour, then the colour goes. Each written place has its own way (`fadePlace`: the clef and the note), since a student
 * reads some notes long before others. Pure: the practice screen feeds it and keeps the result on the profile.
 */
import type { DayString } from '../contracts';
import type { ColourLook, Letter } from './colours';
import type { LightWait } from './lightWait';
import { youngHelpOn, type YoungPlayer } from './youngPlayer';

/** How far a note's help is gone: `full` all of it, `plain` the note as printed. */
export const FADE_STEPS = { full: 0, noTint: 1, noLetter: 2, head: 3, plain: 4 } as const;
export type FadeStep = (typeof FADE_STEPS)[keyof typeof FADE_STEPS];

/** One written note's way: its step, its last notes since the step (`1` right at once and quick), the day of its last step on. */
export interface NoteFade {
  readonly step: FadeStep;
  readonly recent: string;
  readonly day?: DayString;
}
/** A note's step before and after a session, for the score screen. */
export interface FadeChange {
  readonly place: string;
  readonly from: FadeStep;
  readonly to: FadeStep;
}
/** The letter of a note's place (`treble:E4`). */
export const placeLetter = (place: string): Letter => place.slice(place.indexOf(':') + 1, place.indexOf(':') + 2) as Letter;
/** Every note that has been read, by its place (`fadePlace`). */
export type NoteFades = Readonly<Record<string, NoteFade>>;

/**
 * `AX-3 provisional:` one help less once 9 of the last 10 were right at the first key in less than 3 s, the last help back below 6
 * of 10. At most one step on a day: a piece played over and over is known by the fingers, not read. Read at call time (the
 * admin's system settings).
 */
export const FADE_RULE: { window: number; onAt: number; backBelow: number; withinMs: number } = { window: 10, onAt: 9, backBelow: 6, withinMs: 3000 };

/** The steps this look has: a help the teacher switched off is no step. */
export function fadeSteps(look: Pick<ColourLook, 'tint' | 'letters'>): FadeStep[] {
  return [FADE_STEPS.full, ...(look.tint ? [FADE_STEPS.noTint] : []), ...(look.letters ? [FADE_STEPS.noLetter] : []), FADE_STEPS.head, FADE_STEPS.plain];
}

/**
 * Whether the notes read now count: one help goes at a time, so the key light's wait grows to its end first (rule 4); a wait
 * the teacher keeps fixed never ends, so there the notes count beside it, and so they do where no key lights: the keyboard has no lights, or the student's switch is off (`lights` false).
 */
export function fadeCounts(young: YoungPlayer, wait: LightWait | undefined, lights: boolean): boolean {
  return youngHelpOn(young, 'fades') && (!lights || wait === undefined || wait.waitS === null || !youngHelpOn(young, 'grows'));
}

/** One awaited single note as it was played: its time to the right key counts from the key before it. */
export interface NotePlayed {
  /** No wrong key came first. */
  readonly firstTry: boolean;
  readonly reachMs: number;
  /** How long the note before it lasts, its rests too, at the piece's tempo: time spent holding, not reading. `null` for the first note of a run. */
  readonly afterMs: number | null;
  /** When its key lit or its colours came back before it was played, from the key before it; `null` without help. */
  readonly helpAtMs: number | null;
}

/**
 * Whether the note was read (`FADE_RULE.withinMs`, past the length of the note before it); `null` when it tells nothing: the
 * run's first note, for which the student was still settling, and one that got help while the note before it was still held.
 */
export function noteWasRead({ firstTry, reachMs, afterMs, helpAtMs }: NotePlayed): boolean | null {
  if (!firstTry) return false;
  if (afterMs === null) return null;
  if (reachMs >= FADE_RULE.withinMs + afterMs) return false;
  if (helpAtMs === null) return true;
  // help that came once the note before was over was waited for
  return helpAtMs < afterMs ? null : false;
}

/** One note more, read or not (`noteWasRead`). What the note is now, and its step before if that changed. */
export function recordFadeNote(before: NoteFade | undefined, read: boolean, day: DayString, steps: readonly FadeStep[]): { fade: NoteFade; from: FadeStep | null } {
  const now: NoteFade = before ?? { step: FADE_STEPS.full, recent: '' };
  const { window, onAt, backBelow } = FADE_RULE;
  const recent = (now.recent + (read ? '1' : '0')).slice(-window);
  const stay = { fade: { ...now, recent }, from: null };
  if (recent.length < window) return stay;
  const right = [...recent].filter((c) => c === '1').length;
  if (right >= onAt) {
    const next = steps.find((s) => s > now.step);
    return next === undefined || now.day === day ? stay : { fade: { step: next, recent: '', day }, from: now.step };
  }
  if (right >= backBelow) return stay;
  const last = steps.filter((s) => s < now.step).at(-1);
  // the day of the step on is kept: a note that slipped does not go on again on the same day
  return last === undefined ? stay : { fade: { ...now, step: last, recent: '' }, from: now.step };
}

/** The changes of a session with one more: a note that changed twice shows once, from its first step to its last. */
export function addFadeChange(changes: readonly FadeChange[], next: FadeChange): FadeChange[] {
  const before = changes.find((c) => c.place === next.place);
  return [...changes.filter((c) => c !== before), { ...next, from: before?.from ?? next.from }].filter((c) => c.from !== c.to);
}

/** How many notes the student reads as printed, for the teacher's page. */
export const notesOnTheirOwn = (fades: NoteFades): number => Object.values(fades).filter((f) => f.step === FADE_STEPS.plain).length;
