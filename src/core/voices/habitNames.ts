/** The habits a player can have (ft_1_82 rule 20), as the voices' file names them; what each does is in `touches.ts`, `habits.ts` and `strings.ts`. Pure. */
import { z } from 'zod';
import { feltWeather } from '../sky/weather.ts';
import type { PlaceNow } from '../sound/sceneVoices.ts';

/** Into the tune. */
const TOUCHES = ['turn', 'trill', 'grace', 'lean', 'pass', 'tongue', 'bend'] as const;
export type Touch = (typeof TOUCHES)[number];
/** After it, while its last note is held. */
const AFTER = ['call', 'pipe', 'run', 'climb', 'echo', 'fade'] as const;
export type After = (typeof AFTER)[number];
/** Under it. */
export const UNDER = ['thirds', 'drone', 'dance', 'vamp', 'chatter', 'octave'] as const;
export type Under = (typeof UNDER)[number];
/** On strings that ring: what goes on beneath the tune, what fills its longest wait, and what stands by itself. */
const BEDS = ['roll', 'thumb'] as const;
const FILLS = ['sweep', 'broken', 'stream', 'sparkle'] as const;
export type Fill = (typeof FILLS)[number];
const STRINGS = [...BEDS, ...FILLS, 'spread', 'toll', 'slide'] as const;

export const HABITS = [...TOUCHES, ...AFTER, ...UNDER, ...STRINGS] as const;
export type Habit = (typeof HABITS)[number];

const among = <T extends Habit>(group: readonly T[]) => (habit: Habit): habit is T => (group as readonly Habit[]).includes(habit);
/** Whether a habit only touches the tune's own notes, and so leaves room for another who plays along. */
export const isTouch = among(TOUCHES);
export const isAfter = among(AFTER);
export const isUnder = among(UNDER);
export const isFill = among(FILLS);
/** Whether a habit is one of strings that ring. Thirds are for them too. */
export const ofStrings = among(STRINGS);

/** How many phrases a habit rests after it was heard, `AX-3 provisional`: a signal is one only while it is rare, and an accompaniment goes on. */
const RESTS: Partial<Record<Habit, number>> = { turn: 1, trill: 3, lean: 1, tongue: 4, call: 1, pipe: 2, run: 1, climb: 2, echo: 1, fade: 3, chatter: 3, octave: 1, sweep: 1, stream: 3, sparkle: 2 };
/** The most phrases any of them rests, so as many are to be remembered. */
export const HABITS_KEPT = Math.max(...Object.values(RESTS));

const factor = z.number().min(0).max(3).optional();
/** A habit of a character, and how often it has it beside its others, and how much more or less at an hour, in a storm, in rain and in company (1, or nothing: as ever). */
export const habitSchema = z.object({ is: z.enum(HABITS), often: factor, dawn: factor, dusk: factor, night: factor, storm: factor, rain: factor, company: factor }).strict();
export type CharacterHabit = z.infer<typeof habitSchema>;

/** A habit and how likely it is just now, beside the others. */
export interface HabitNow {
  readonly is: Habit;
  readonly likely: number;
}

/** The habits as the moment has them: none that is still resting; `done`: what each of the last phrases had, the latest last. */
export function habitsNow(habits: readonly CharacterHabit[], { now, alone, done = [] }: { now: PlaceNow | undefined; alone: boolean; done?: readonly (readonly string[])[] | undefined }): HabitNow[] {
  return habits.flatMap((habit) => {
    const { is } = habit, rests = RESTS[is] ?? 0;
    if (rests > 0 && done.slice(-rests).some((had) => had.includes(is))) return [];
    const hour = now === undefined || now.phase === 'day' ? 1 : habit[now.phase] ?? 1;
    const weather = now && feltWeather(now);
    const likely = (habit.often ?? 1) * hour * (weather ? habit[weather] ?? 1 : 1) * (alone ? 1 : habit.company ?? 1);
    return likely > 0 ? [{ is, likely }] : [];
  });
}
