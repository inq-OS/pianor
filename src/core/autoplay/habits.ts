/**
 * What a simulated learner does beside learning (ft_1_71 rule 13): days left out, tired hands late in a sitting, leaving when a
 * step will not come. The game's gates were tried on learners who come every day and never give up; these are the ones they
 * may lose. Who hunts easy XP is the crowd of `trialLevels` that takes only the easiest phrases. Pure and seeded.
 */
import { mulberry32 } from '../random';

export interface Habits {
  /** The share of days on which the learner plays; the first is always one. */
  readonly playShare?: number;
  /** Steps of music in a day they play, in place of the trial's. */
  readonly stepsADay?: number;
  /** After this many steps of a day the learner is tired: `tiredSlips` more of the first presses go wrong. */
  readonly tiredAfter?: number;
  readonly tiredSlips?: number;
  /** The day ends once one step took more runs than this; after `givesUpAfter` such days in a row the piece is given up. */
  readonly leavesAfter?: number;
  readonly givesUpAfter?: number;
}

/** AX-3 provisional: every number is invented; `habitsOf` (tools) measures the first two in a player's backup. */
export const HABITS = {
  skipper: { playShare: 0.4 },
  tired: { tiredAfter: 200, tiredSlips: 0.1 },
  quitter: { leavesAfter: 10, givesUpAfter: 3 },
} as const satisfies Readonly<Record<string, Habits>>;

const SHARES: readonly (keyof Habits)[] = ['playShare', 'tiredSlips'];
const COUNTS: readonly (keyof Habits)[] = ['stepsADay', 'tiredAfter', 'leavesAfter', 'givesUpAfter'];

/** The habits a text names: a habit's name (`skipper`) or one of its numbers (`playShare=0.5`), several with commas between; later ones win. */
export function habitsNamed(text: string): Habits {
  return text.split(',').reduce<Habits>((habits, word) => {
    const [name = '', value] = word.split('=');
    if (value === undefined && Object.hasOwn(HABITS, name)) return { ...habits, ...HABITS[name as keyof typeof HABITS] };
    const number = value?.trim() ? Number(value) : NaN, key = name as keyof Habits;
    const fits = SHARES.includes(key) ? number > 0 && number <= 1 : COUNTS.includes(key) && Number.isInteger(number) && number > 0;
    if (!fits) throw new Error(`a habit is ${Object.keys(HABITS).join(', ')}, a share (${SHARES.join(', ')}) such as playShare=0.5 or a count (${COUNTS.join(', ')}) such as leavesAfter=8, not ${word}`);
    return { ...habits, [key]: number };
  }, {});
}

/** Whether a learner of this seed plays on `day` (from 0): the same days whatever stage they are in. */
export function playsOn({ playShare = 1 }: Habits, seed: number, day: number): boolean {
  return day === 0 || playShare >= 1 || mulberry32(seed * 7919 + day * 104_729)() < playShare;
}
