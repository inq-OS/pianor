/**
 * The stars' outside help (core_08 rule 26): grades that exam boards give to pieces the game holds, read one by one at the
 * board's own page (`content/grades/grades.json`, and the anchors' sources), joined with our score by the model of rule 25. What
 * comes out is, for each graded piece, the score the others would give it and how much they have to say; the build joins it
 * with the piece's own score. A player's plays enter as one more source. Pure but for the reading of the files.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import type { Chart } from '../../src/core/chart';
import { difficultyOf, fromLogScore, logScore, type OutsidePlace } from '../../src/core/difficulty';
import type { AnchorsFile } from './anchors';
import { pairwiseAccuracy } from './bench';
import { readScore } from './labelledSet';
import { fitPlaces, OUR_SCORE, type Rating, type Source } from './oneModel';

/** The boards whose own pages can be read, with their numbered levels. */
export const BOARD_LEVELS: Readonly<Record<string, number>> = { RCM: 10, Henle: 9, ABRSM: 8 };

export const gradesFileSchema = z.object({
  schemaVersion: z.literal(1),
  pieces: z.array(z.union([
    z.strictObject({
      /** The ids the piece has here: in the game, in the corpus. */
      ids: z.array(z.string().min(1)).min(1),
      grades: z.array(z.strictObject({
        grader: z.string().min(1),
        level: z.int().min(1),
        /** The board's own page the grade was read at, and the page in a PDF. */
        url: z.url(),
        page: z.int().min(1).optional(),
      })).min(1),
    }),
    /** A piece that is an anchor (rule 17) keeps its grades there; this only names its other ids. */
    z.strictObject({ ids: z.array(z.string().min(1)).min(2), anchor: z.string().min(1) }),
  ])),
});
export type GradesFile = z.infer<typeof gradesFileSchema>;

export interface GradedPiece {
  ids: string[];
  grades: { grader: string; level: number }[];
}

/** A grade of a whole work is not the grade of its part. */
const outsideSources = (anchor: AnchorsFile['anchors'][number]) => anchor.sources.filter((s) => s.grader in BOARD_LEVELS && !s.whole);

/** Every graded piece once: those of the grades file, and the anchors that boards graded. */
export function gradedPieces(file: GradesFile, anchors: AnchorsFile): GradedPiece[] {
  const others = new Map(file.pieces.flatMap((p) => ('anchor' in p ? [[p.anchor, p.ids] as const] : [])));
  return [
    ...file.pieces.flatMap((p) => ('grades' in p ? [{ ids: p.ids, grades: p.grades.map(({ grader, level }) => ({ grader, level })) }] : [])),
    ...anchors.anchors.flatMap((a) => {
      const grades = outsideSources(a).map((s) => ({ grader: s.grader, level: Number(/\d+/.exec(s.grade)?.[0]) }));
      return grades.length > 0 ? [{ ids: others.get(a.id) ?? [a.id], grades }] : [];
    }),
  ];
}

/** Faults of the grades: `held` says whether the repository holds a piece, since a grade of any other would be a board's list copied. */
export function gradeProblems(file: GradesFile, anchors: AnchorsFile, held: (id: string) => boolean): string[] {
  const pieces = gradedPieces(file, anchors);
  const ids = pieces.flatMap((p) => p.ids);
  const graded = new Set(anchors.anchors.filter((a) => outsideSources(a).length > 0).map((a) => a.id));
  return [
    ...ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `${id}: graded twice`),
    ...ids.filter((id) => !held(id)).map((id) => `${id}: not a piece of ours`),
    ...file.pieces.flatMap((p) => ('anchor' in p && !graded.has(p.anchor) ? [`${p.anchor}: no anchor with a board's grade`] : [])),
    ...pieces.flatMap((p) => [
      ...p.grades.filter((g) => !(g.level >= 1 && g.level <= (BOARD_LEVELS[g.grader] ?? 0))).map((g) => `${p.ids[0]!}: ${g.grader} has no level ${g.level}`),
      ...p.grades.filter((g, i) => p.grades.findIndex((h) => h.grader === g.grader) !== i).map((g) => `${p.ids[0]!}: two grades of ${g.grader}`),
    ]),
  ];
}

/** Where a piece's score is: in the game, on this machine, in the corpus or beside the anchors. */
export function chartOf(id: string, root: string): Chart | null {
  const book = join('content/corpus', id.replace(/-\d+(-part\d+)?$/, ''), id);
  const folder = ['content/pieces', 'private/pieces', 'content/anchors'].map((dir) => join(dir, id)).concat(book).map((dir) => join(root, dir)).find((dir) => existsSync(dir));
  if (folder === undefined) return null;
  const kept = join(folder, 'score.chart.json');
  const read = readScore(existsSync(kept) ? kept : folder);
  return read.ok ? read.chart : null;
}

export function ownScores(ids: readonly string[], root: string): Map<string, number> {
  return new Map(ids.flatMap((id) => {
    const chart = chartOf(id, root);
    return chart ? [[id, difficultyOf(chart).score] as const] : [];
  }));
}

/** AX-3 provisional: pieces a source has to rate before it is heard; under it nothing tells its scale from its slips. */
export const LEAST_RATED = 10;

/** The ratings of the boards, one per piece under its first id, with our score of every piece of `scores`. */
export function boardRatings(pieces: readonly GradedPiece[], scores: ReadonlyMap<string, number>): Rating[] {
  return [
    ...pieces.flatMap((p) => p.grades.map((g): Rating => ({ thing: p.ids[0]!, source: g.grader, value: g.level }))),
    ...[...scores].map(([thing, score]): Rating => ({ thing, source: OUR_SCORE, value: logScore(score) })),
  ];
}

/** How each source reads the places, from the pieces somebody besides us rated; sources with too few ratings left out. */
export function sourceLines(ratings: readonly Rating[], options: { least?: number } = {}): Map<string, Source> {
  const rated = new Map<string, number>();
  for (const r of ratings) rated.set(r.source, (rated.get(r.source) ?? 0) + 1);
  const heard = ratings.filter((r) => r.source === OUR_SCORE || rated.get(r.source)! >= (options.least ?? LEAST_RATED));
  const things = new Set(heard.filter((r) => r.source !== OUR_SCORE).map((r) => r.thing));
  const { sources } = fitPlaces(heard.filter((r) => things.has(r.thing)));
  // a source that does not rise with the places says nothing
  return new Map([...sources].filter(([, s]) => s.per > 0));
}

/** What the others say of one piece, on our score's scale: each by how little it strays, against how far ours does. Undefined when none is heard. */
export function outsidePlace(ratings: readonly Omit<Rating, 'thing'>[], lines: ReadonlyMap<string, Source>): OutsidePlace | undefined {
  const own = lines.get(OUR_SCORE);
  if (!own) return undefined;
  let say = 0, sum = 0;
  for (const r of ratings) {
    const line = lines.get(r.source);
    if (!line || r.source === OUR_SCORE) continue;
    const trust = 1 / (line.noise ** 2 + ((r.error ?? 0) / line.per) ** 2);
    say += trust;
    sum += (trust * (r.value - line.at)) / line.per;
  }
  if (say === 0) return undefined;
  return { score: fromLogScore(own.at + (own.per * sum) / say), weight: say / (say + 1 / own.noise ** 2) };
}

/** The places of every rated piece under each of its ids, rounded as they are kept. */
export function outsidePlaces(ratings: readonly Rating[], pieces: readonly GradedPiece[]): Record<string, OutsidePlace> {
  const lines = sourceLines(ratings);
  const ids = new Map(pieces.map((p) => [p.ids[0]!, p.ids]));
  const things = [...new Set(ratings.filter((r) => r.source !== OUR_SCORE).map((r) => r.thing))];
  const placed = things.flatMap((thing) => {
    const place = outsidePlace(ratings.filter((r) => r.thing === thing), lines);
    if (!place) return [];
    const kept = { score: Number(place.score.toFixed(1)), weight: Number(place.weight.toFixed(2)) };
    return (ids.get(thing) ?? [thing]).map((id) => [id, kept] as const);
  });
  return Object.fromEntries(placed.sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** How often the boards of a graded set nobody here was fitted on order two pieces as our score does, and as it does joined with the boards heard through `lines`. */
export function checkOnSet(set: readonly Rating[], lines: ReadonlyMap<string, Source>): { board: string; pieces: number; pairs: number; alone: number; joined: number }[] {
  const by = new Map<string, Rating[]>();
  for (const r of set) by.set(r.thing, [...(by.get(r.thing) ?? []), r]);
  const alone = new Map<string, number>(), joined = new Map<string, number>();
  for (const [thing, ratings] of by) {
    const score = ratings.find((r) => r.source === OUR_SCORE)?.value;
    const outside = outsidePlace(ratings, lines);
    if (score === undefined || !outside) continue;
    alone.set(thing, score);
    joined.set(thing, (1 - outside.weight) * score + outside.weight * logScore(outside.score));
  }
  return [...new Set(set.map((r) => r.source))].filter((s) => !lines.has(s)).sort().flatMap((board) => {
    const asked = set.filter((r) => r.source === board && alone.has(r.thing));
    if (asked.length < LEAST_RATED) return [];
    const labels = asked.map((r) => r.value);
    const right = (of: ReadonlyMap<string, number>) => pairwiseAccuracy(labels, asked.map((r) => of.get(r.thing)!));
    return [{ board, pieces: asked.length, pairs: right(alone).pairs, alone: right(alone).accuracy, joined: right(joined).accuracy }];
  });
}

export function readGradesFile(path: string): GradesFile {
  return gradesFileSchema.parse(JSON.parse(readFileSync(path, 'utf-8')));
}
