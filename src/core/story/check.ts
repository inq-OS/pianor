/**
 * Whether the story can be played to its end (ft_1_84 rule 6): a student may only ever stand still at a bottleneck. Checked for
 * what students meet and for all that is written, since a closed part may hold what an open one needs. Pure.
 */
import { overlap } from '../layout/rect';
import type { Story, Thing } from './model.ts';
import type { StoryIssue } from './parse.ts';
import { MOST_BARS } from './tuneBook.ts';
import { partsFor, standings, thingsOf } from './progress.ts';

/** A scene's picture is 640 by 360 fine pixels (d110). */
const PICTURE = { w: 640, h: 360 } as const;

/** What a story may name: the scenes there are and those open to students (d113), and the approved pieces, each with its bars as played. */
export interface StoryWorld {
  readonly all: ReadonlySet<string>;
  readonly open: ReadonlySet<string>;
  readonly pieces: ReadonlyMap<string, number>;
}

export interface StoryReport {
  /** The story cannot ship with these. */
  readonly errors: readonly StoryIssue[];
  /** Puzzles that stand alone: while one is open nothing else is, so a stuck student has nowhere else to go. */
  readonly alone: readonly string[];
}

export function checkStory(story: Story, world: StoryWorld): StoryReport {
  const written = thingsOf(story), twice = [...partsTwice(story), ...namesTwice(written)], errors: StoryIssue[] = [...twice, ...places(written, world), ...pieces(written, world)];
  const forStudents = partsFor(story, false);
  // with a name on two things, nobody can say what comes after which
  if (twice.length === 0) {
    const all = playable(story, '');
    // what is wrong with all of it is not told again for the open parts
    errors.push(...(all.length > 0 || forStudents.parts.length === 0 ? all : playable(forStudents, 'with only the open parts, ')));
  }
  for (const thing of thingsOf(forStudents)) if (world.all.has(thing.scene) && !world.open.has(thing.scene)) errors.push({ at: thing.from, message: `"${thing.id}" is open to students, but the scene ${thing.scene} is not` });
  return { errors, alone: errors.length === 0 ? [...new Set([written, thingsOf(forStudents)].flatMap(standingAlone))] : [] };
}

function partsTwice(story: Story): StoryIssue[] {
  return story.parts.filter((part, i) => story.parts.findIndex(({ id }) => id === part.id) < i).map(({ id, from }) => ({ at: from, message: `another file is the part "${id}" already` }));
}

function namesTwice(things: readonly Thing[]): StoryIssue[] {
  const seen = new Map<string, string>(), issues: StoryIssue[] = [];
  for (const thing of things) {
    const first = seen.get(thing.id);
    if (first) issues.push({ at: thing.from, message: `the name "${thing.id}" is taken at ${first}` });
    else seen.set(thing.id, thing.from);
  }
  return issues;
}

function places(things: readonly Thing[], scenes: StoryWorld): StoryIssue[] {
  return things.flatMap(({ id, scene, area, from }) => {
    if (!scenes.all.has(scene)) return [{ at: from, message: `"${id}" stands in ${scene}, and there is no such scene` }];
    return area.x + area.w > PICTURE.w || area.y + area.h > PICTURE.h ? [{ at: from, message: `"${id}" reaches past the picture, which is ${PICTURE.w} by ${PICTURE.h}` }] : [];
  });
}

/** A piece a puzzle asks for is in the book and short enough for one sitting. */
function pieces(things: readonly Thing[], world: StoryWorld): StoryIssue[] {
  return things.flatMap((thing) => {
    if (thing.kind !== 'puzzle' || thing.play.kind !== 'piece') return [];
    const { piece } = thing.play, bars = world.pieces.get(piece);
    if (bars === undefined) return [{ at: thing.from, message: `"${thing.id}" asks for the piece ${piece}, and there is no such approved piece` }];
    return bars > MOST_BARS ? [{ at: thing.from, message: `"${thing.id}" asks for the piece ${piece}, which has ${bars} bars as played; ${MOST_BARS} are the most` }] : [];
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

/**
 * Two things on one spot that can be open at once: only one of them could be pressed. It is safe when one of them needs the other
 * solved, straight or through waits. Through a puzzle between them it is not: whoever solved that one before this order was
 * written meets both. A wait with something after it is never open.
 */
function crowded(things: readonly Thing[]): StoryIssue[] {
  const byId = byName(things), followed = new Set(things.flatMap((thing) => thing.after));
  const needs = (id: string) => above(id, byId, (up) => up.kind === 'wait');
  const shown = things.filter((thing) => thing.kind === 'puzzle' || !followed.has(thing.id));
  return shown.flatMap((b, i) => shown.slice(0, i)
    .filter((a) => a.scene === b.scene && overlap(a.area, b.area) && !needs(a.id).has(b.id) && !needs(b.id).has(a.id))
    .map((a) => ({ at: b.from, message: `"${b.id}" lies over "${a.id}" in ${b.scene}, and both can be open at once; move one, or name one in the other's "after"` })));
}

const byName = (things: readonly Thing[]): ReadonlyMap<string, Thing> => new Map(things.map((thing) => [thing.id, thing]));

/** What comes before a thing, going on past each that `through` lets by. */
function above(id: string, byId: ReadonlyMap<string, Thing>, through: (thing: Thing) => boolean, found = new Set<string>()): ReadonlySet<string> {
  for (const up of byId.get(id)!.after) {
    if (found.has(up)) continue;
    found.add(up);
    if (through(byId.get(up)!)) above(up, byId, through, found);
  }
  return found;
}

/** The puzzles every other one comes before or after. */
function standingAlone(things: readonly Thing[]): string[] {
  const byId = byName(things), puzzles = things.filter((thing) => thing.kind === 'puzzle');
  const before = new Map(puzzles.map(({ id }) => [id, above(id, byId, () => true)]));
  return puzzles.filter((a) => puzzles.length > 1 && puzzles.every((b) => a === b || before.get(a.id)!.has(b.id) || before.get(b.id)!.has(a.id))).map((thing) => thing.id);
}
