/** The habits a player can have (ft_1_82 rule 20), as the voices' file names them; what each does is in `habits.ts`. */

/** Of those who blow, bow or squeeze: into the tune. */
const TOUCHES = ['turn', 'tongue', 'bend'] as const;
/** And after it and under it. */
const HELD_HABITS = [...TOUCHES, 'call', 'run', 'echo', 'thirds', 'drone', 'dance', 'vamp'] as const;
/** Of those whose strings ring. */
const STRING_HABITS = ['roll', 'thumb', 'slide'] as const;

export const HABITS = [...HELD_HABITS, ...STRING_HABITS] as const;
export type Habit = (typeof HABITS)[number];
/** Whether a habit only touches the tune's own notes, and so leaves room for another who plays along. */
export const isTouch = (habit: Habit): boolean => (TOUCHES as readonly Habit[]).includes(habit);
/** Whether a habit is one of strings that ring. */
export const ofStrings = (habit: Habit): boolean => (STRING_HABITS as readonly Habit[]).includes(habit);
