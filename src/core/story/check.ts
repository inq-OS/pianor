/**
 * Whether the story can be played to its end (ft_1_84 rule 6): a student may only ever stand still at a bottleneck. Checked for
 * what students meet and for all that is written, since a closed part may hold what an open one needs. Pure.
 */
import type { Rect } from '../contracts';
import type { Story, Thing } from './model.ts';
import type { StoryIssue } from './parse.ts';
import { partsFor, standings, thingsOf } from './progress.ts';

/** A scene's picture is 640 by 360 fine pixels (d110). */
const PICTURE = { w: 640, h: 360 } as const;

/** The scenes there are, and those open to students (d113). */
export interface StoryScenes {
  readonly all: ReadonlySet<string>;
  readonly open: ReadonlySet<string>;
}

export interface StoryReport {
  /** The story cannot ship with these. */
  readonly errors: readonly StoryIssue[];
  /** Puzzles that stand alone: while one is open nothing else is, so a stuck student has nowhere else to go. */
  readonly alone: readonly string[];
}

export function checkStory(story: Story, scenes: StoryScenes): StoryReport {
  const written = thingsOf(story), twice = namesTwice(story), errors: StoryIssue[] = [...twice, ...places(written, scenes)];
  const forStudents = partsFor(story, false);
  // with a name on two things, nobody can say what comes after which
  if (twice.length === 0) {
    const all = playable(story, '');
    // what is wrong with all of it is not told again for the open parts
    errors.push(...(all.length > 0 || forStudents.parts.length === 0 ? all : playable(forStudents, 'with only the open parts, ')));
  }
  for (const thing of thingsOf(forStudents)) if (scenes.all.has(thing.scene) && !scenes.open.has(thing.scene)) errors.push({ at: thing.from, message: `"${thing.id}" is open to students, but the scene ${thing.scene} is not` });
  return { errors, alone: errors.length === 0 ? standingAlone(written) : [] };
}

function namesTwice(story: Story): StoryIssue[] {
  const seen = new Map<string, string>(), issues: StoryIssue[] = [];
  for (const thing of thingsOf(story)) {
    const first = seen.get(thing.id);
    if (first) issues.push({ at: thing.from, message: `the name "${thing.id}" is taken at ${first}` });
    else seen.set(thing.id, thing.from);
  }
  return issues;
}

function places(things: readonly Thing[], scenes: StoryScenes): StoryIssue[] {
  return things.flatMap(({ id, scene, area, from }) => {
    if (!scenes.all.has(scene)) return [{ at: from, message: `"${id}" stands in ${scene}, and there is no such scene` }];
    return area.x + area.w > PICTURE.w || area.y + area.h > PICTURE.h ? [{ at: from, message: `"${id}" reaches past the picture, which is ${PICTURE.w} by ${PICTURE.h}` }] : [];
  });
}

/**
 * The story played with every open puzzle solved in turn. What stands before a thing only ever becomes done, so any order of
 * solving reaches the same end: whatever that one way does not meet, no way does.
 */
function playable(story: Story, when: string): StoryIssue[] {
  const things = thingsOf(story), ids = new Set(things.map((thing) => thing.id));
  const unknown = things.flatMap((thing) => thing.after.filter((id) => !ids.has(id)).map((id) => ({ at: thing.from, message: `${when}"${thing.id}" comes after "${id}", which is not there` })));
  if (unknown.length > 0) return unknown;
  const solved = new Set<string>(), issues = crowded(things).map(({ at, message }) => ({ at, message: `${when}${message}` }));
  let now = standings(story, solved);
  for (;;) {
    const puzzles = things.filter((thing) => thing.kind === 'puzzle' && now.get(thing.id) === 'open');
    if (puzzles.length === 0) break;
    for (const { id } of puzzles) solved.add(id);
    now = standings(story, solved);
  }
  const never = things.filter((thing) => now.get(thing.id) === 'hidden');
  if (never.length > 0) return [...issues, { at: never[0]!.from, message: `${when}nobody ever gets to ${never.map((thing) => `"${thing.id}"`).join(', ')}: they wait for one another` }];
  if (things.length > 0 && ![...now.values()].includes('open')) issues.push({ at: things.at(-1)!.from, message: `${when}the story runs out with no [wait] at its end, so a student would search for what is not written yet` });
  return issues;
}

/** Two things on the same spot that can be open at once, as neither comes before the other: only one of them could be pressed. */
function crowded(things: readonly Thing[]): StoryIssue[] {
  const ordered = orderOf(things);
  return things.flatMap((b, i) => things.slice(0, i).filter((a) => a.scene === b.scene && overlap(a.area, b.area) && !ordered(a.id, b.id)).map((a) => ({ at: b.from, message: `"${b.id}" lies over "${a.id}" in ${b.scene}, and both can be open at once` })));
}
const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Whether one of two things comes before the other, however far. */
function orderOf(things: readonly Thing[]): (a: string, b: string) => boolean {
  const byId = new Map(things.map((thing) => [thing.id, thing]));
  const before = (id: string, found = new Set<string>()): Set<string> => {
    for (const up of byId.get(id)!.after) if (!found.has(up)) before(up, found.add(up));
    return found;
  };
  const above = new Map(things.map((thing) => [thing.id, before(thing.id)]));
  return (a, b) => above.get(a)!.has(b) || above.get(b)!.has(a);
}

/** The puzzles every other one comes before or after. */
function standingAlone(things: readonly Thing[]): string[] {
  const ordered = orderOf(things), puzzles = things.filter((thing) => thing.kind === 'puzzle');
  return puzzles.filter((a) => puzzles.length > 1 && puzzles.every((b) => a === b || ordered(a.id, b.id))).map((thing) => thing.id);
}
