/**
 * Where a student stands in the story (ft_1_84 rule 4): which puzzles and waits they meet now. The solved puzzles are flags of
 * the player's world (`story.<id>`), so the save has no new shape. Pure.
 */
import { overlap } from '../layout/rect';
import type { Story, StoryText, Thing } from './model.ts';

/** What one meets of a thing: not yet, now, or it is behind them. */
export type Standing = 'hidden' | 'open' | 'done';

/** The parts a student meets; a power user meets all of them. */
export const partsFor = (story: Story, all: boolean): Story => (all ? story : { parts: story.parts.filter((part) => part.open) });
export const thingsOf = (story: Story): Thing[] => story.parts.flatMap((part) => part.things);

/** The world's flag of a solved puzzle. */
export const solvedFlag = (id: string): string => `story.${id}`;
export function solvedIn(flags: readonly string[]): ReadonlySet<string> {
  const prefix = solvedFlag('');
  return new Set(flags.filter((flag) => flag.startsWith(prefix)).map((flag) => flag.slice(prefix.length)));
}

/**
 * Every thing's standing, in the files' order. A puzzle is done once solved, and stays so whatever is written before it later. A
 * wait is passed as soon as the story has something after it, so writing the next part lifts the bottleneck by itself.
 */
export function standings(story: Story, solved: ReadonlySet<string>): ReadonlyMap<string, Standing> {
  const things = thingsOf(story), followed = new Set(things.flatMap((thing) => thing.after));
  const now = new Map<string, Standing>(things.map((thing) => [thing.id, thing.kind === 'puzzle' && solved.has(thing.id) ? 'done' : 'hidden']));
  // what is behind the student opens what follows it, until nothing more opens; things that wait for one another never do
  for (let moved = true; moved;) {
    moved = false;
    for (const thing of things) {
      if (now.get(thing.id) !== 'hidden' || !thing.after.every((id) => now.get(id) === 'done')) continue;
      now.set(thing.id, thing.kind === 'wait' && followed.has(thing.id) ? 'done' : 'open');
      moved = true;
    }
  }
  return now;
}

/** A thing one can press in a scene, and what pressing it does: play the puzzle, or hear the line of what it says now. */
export interface StorySpot {
  readonly thing: Thing;
  readonly opens: boolean;
  readonly line: StoryText;
}

/** What stands in `scene` now. What is behind the student stays with its line, if it has one, until something new is on its spot. */
export function spotsIn(story: Story, solved: ReadonlySet<string>, scene: string): StorySpot[] {
  const now = standings(story, solved), here = thingsOf(story).filter((thing) => thing.scene === scene);
  const open = here.filter((thing) => now.get(thing.id) === 'open');
  const done = here.filter((thing) => thing.done && now.get(thing.id) === 'done' && !open.some((o) => overlap(o.area, thing.area)));
  return [...done.map((thing) => ({ thing, opens: false, line: thing.done! })), ...open.map((thing) => ({ thing, opens: thing.kind === 'puzzle', line: thing.clue }))];
}
