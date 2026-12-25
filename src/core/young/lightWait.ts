/**
 * The young player's growing wait (ft_1_61 rule 4): the key light's wait grows as the student beats it, so the student learns
 * to play the key before it lights (a progressive time delay). Each awaited single note of a run that offered the light
 * counts as beating it when its right key came at once and before the wait was over. Pure: the practice screen feeds it the
 * time to the right key of each note (`PieceReachTally`) and keeps the result on the profile.
 */
import { youngHelpOn, type YoungPlayer } from './youngPlayer';

/** The student's wait now: the teacher's start, the wait grown from it (`null` once the light is off) and the last notes, `1` beat. */
export interface LightWait {
  readonly startS: number;
  readonly waitS: number | null;
  readonly recent: string;
}

/**
 * AX-3 provisional: one second more once 32 of the last 40 notes beat the light, one back below 24 of 40 (never below the
 * teacher's wait), and past 10 s the light goes off. Counting starts afresh after each change. Read at call time (the admin's
 * system settings).
 */
export const LIGHT_WAIT_RULE: { window: number; growAt: number; backBelow: number; topS: number; stepS: number } = { window: 40, growAt: 32, backBelow: 24, topS: 10, stepS: 1 };

/** The stored wait, or the teacher's start when none is stored or she changed the start since. */
export function lightWaitOf(stored: LightWait | undefined, young: YoungPlayer): LightWait {
  return stored?.startS === young.lightAfterS ? stored : { startS: young.lightAfterS, waitS: young.lightAfterS, recent: '' };
}

/** The highest wait before the light goes off: 10 s, or the teacher's start when she set it higher. */
const topOf = (wait: LightWait): number => Math.max(LIGHT_WAIT_RULE.topS, wait.startS);

/** The seconds a run waits before the key lights: never once the light is off. */
export function lightWaitSeconds(wait: LightWait): number {
  return wait.waitS ?? Number.POSITIVE_INFINITY;
}

/**
 * The seconds after which a note whose colours are fading shows them all again while it is awaited (rule 17): when its key
 * lights, or the highest wait once the light is off, so nobody is left before a note that says nothing.
 */
export const helpBackSeconds = (wait: LightWait): number => wait.waitS ?? topOf(wait);

export interface WaitChange {
  readonly from: number | null;
  readonly to: number | null;
}

/**
 * One awaited note: `reachMs` its time to the right key, `null` when a wrong key came first. It beats the light when it came
 * before the wait was over (with the light off, within the highest wait), which starts once the note before it, `heldMs` long, is
 * over. The wait and its change, if any.
 */
export function recordWaitNote(wait: LightWait, reachMs: number | null, heldMs = 0): { wait: LightWait; change: WaitChange | null; beat: boolean } {
  const limitMs = heldMs + (wait.waitS ?? topOf(wait)) * 1000;
  const beatNow = reachMs !== null && reachMs < limitMs;
  const recent = (wait.recent + (beatNow ? '1' : '0')).slice(-LIGHT_WAIT_RULE.window);
  if (recent.length < LIGHT_WAIT_RULE.window) return { wait: { ...wait, recent }, change: null, beat: beatNow };
  const beat = [...recent].filter((c) => c === '1').length;
  let to = wait.waitS;
  if (beat >= LIGHT_WAIT_RULE.growAt && wait.waitS !== null) {
    to = wait.waitS + LIGHT_WAIT_RULE.stepS > topOf(wait) ? null : wait.waitS + LIGHT_WAIT_RULE.stepS;
  } else if (beat < LIGHT_WAIT_RULE.backBelow) {
    to = wait.waitS === null ? topOf(wait) : Math.max(wait.startS, wait.waitS - LIGHT_WAIT_RULE.stepS);
  }
  if (to === wait.waitS) return { wait: { ...wait, recent }, change: null, beat: beatNow };
  return { wait: { ...wait, waitS: to, recent: '' }, change: { from: wait.waitS, to }, beat: beatNow };
}

/** What one counted note does to a young player's wait, by the teacher's switches (rule 6). */
export interface YoungWaitStep {
  /** The wait to keep: grown or come back by this note, or unchanged with the growing off. */
  readonly wait: LightWait;
  /** The note beat the light (it still counts for the score screen's numbers with the growing off). */
  readonly beat: boolean;
  /** The wait grew by this run: the score screen shows the lamps (the prizes switch, with the growing on). */
  readonly lamps: boolean;
  /** The light went off with this note and the prizes are on: the keepsake is due. */
  readonly keepsake: boolean;
}

/**
 * One awaited note of a young player's lit run (rule 4, rule 6): the wait grows or comes back by it unless the teacher keeps
 * it where she set it (`grows` off); the lamps and the keepsake follow her prizes switch.
 */
export function youngWaitNote(young: YoungPlayer, wait: LightWait, reachMs: number | null, heldMs = 0): YoungWaitStep {
  const { wait: next, beat, change } = recordWaitNote(wait, reachMs, heldMs);
  if (!youngHelpOn(young, 'grows')) return { wait, beat, lamps: false, keepsake: false };
  const prizes = youngHelpOn(young, 'prizes');
  return { wait: next, beat, lamps: prizes, keepsake: prizes && change?.to === null };
}

/** The keepsake a young player gets once the light goes off (ft_1_61 rule 6): an item of `content/items/items.json`. */
export const LIGHT_KEEPSAKE = 'key-lamp';

export interface RunLightSummary {
  /** The middle time to the right key of the notes played right at once, or none. */
  readonly medianMs: number | null;
  /** The notes that did not beat the light: a wrong key first, or the right key after the wait. */
  readonly needed: number;
  readonly notes: number;
}

/** A run's numbers (ft_1_61.AC5): each note's time to the right key (`null` after a wrong key) and whether it beat the light (`recordWaitNote`). */
export function runLightSummary(notes: readonly { readonly reachMs: number | null; readonly beat: boolean }[]): RunLightSummary {
  const times = notes.map((n) => n.reachMs);
  const right = times.filter((t): t is number => t !== null).sort((a, b) => a - b);
  const mid = right.length / 2;
  const medianMs = right.length === 0 ? null : right.length % 2 === 1 ? right[Math.floor(mid)]! : (right[mid - 1]! + right[mid]!) / 2;
  return { medianMs, needed: notes.filter((n) => !n.beat).length, notes: notes.length };
}

/** A young player's numbers on the score screen (ft_1_61.AC5): the run's, and the wait before and after it (`null`, off). */
export interface YoungRunNumbers extends RunLightSummary {
  readonly startS: number;
  readonly fromS: number | null;
  readonly toS: number | null;
  /** The row of lamps is shown (the teacher's prizes switch, rule 6). */
  readonly lamps: boolean;
}

/** One lamp of the row on the score screen (ft_1_61 rule 6): its wait in seconds (`null`, the light off) and whether it is lit. */
export interface Lamp {
  readonly seconds: number | null;
  readonly lit: boolean;
}

/** The lamps from the teacher's start up to the top wait and "off", lit up to the wait now: the way to the light gone off. */
export function lampRow(startS: number, waitS: number | null): Lamp[] {
  const top = Math.max(LIGHT_WAIT_RULE.topS, startS);
  const lamps: Lamp[] = [];
  for (let s = startS; s <= top; s += LIGHT_WAIT_RULE.stepS) lamps.push({ seconds: s, lit: waitS === null || s <= waitS });
  lamps.push({ seconds: null, lit: waitS === null });
  return lamps;
}
