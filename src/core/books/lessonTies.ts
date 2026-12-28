/**
 * The lessons each number of an old teaching book leads to (ft_1_59 rule 12): at most two, first what the book has not
 * needed before, then what the number trains more than the rest of the book does. Worked out from the notes in print order;
 * nothing is kept by hand but the table of what each fact is worth. Pure: no DOM, no engine.
 */
import { z } from 'zod';
import type { TopicId } from '../knowledge/topics.ts';
import { NUMBER_FACTS, type NumberFact } from './numberFacts.ts';

const worth = { weight: z.number().positive().max(1), again: z.number().positive().max(1).optional(), least: z.number().positive().max(1) };
const lessonTieTableSchema = z.object({
  schemaVersion: z.literal(1),
  note: z.string().optional(),
  early: z.array(z.string().min(1)),
  covers: z.record(z.string().min(1), z.array(z.string().min(1))),
  alike: z.array(z.tuple([z.string().min(1), z.string().min(1)])),
  facts: z.record(z.enum(NUMBER_FACTS), z.union([z.object({ topic: z.string().min(1), ...worth }).strict(), z.object({ gap: z.string().min(1), ...worth }).strict()])),
}).strict();
export type LessonTieTable = z.infer<typeof lessonTieTableSchema>;

/** Validates the table: a row for every fact, and every topic one that has a lesson (`taught`), the others named. */
export function loadLessonTies(json: unknown, taught: ReadonlySet<TopicId>): LessonTieTable {
  const table = lessonTieTableSchema.parse(json);
  const untaught = Object.values(table.facts).flatMap((f) => ('topic' in f && !taught.has(f.topic) ? [f.topic] : []));
  if (untaught.length > 0) throw new Error(`lesson ties: no lesson on ${[...new Set(untaught)].join(', ')}`);
  return table;
}

/** A number's tie to a lesson: `new` where the book first needs its topic, else the number trains it. `share`: of its bars. */
export interface LessonTie {
  readonly topic: TopicId;
  readonly new: boolean;
  readonly share: number;
}

/** A thing a number is about that no lesson teaches yet, by the table's own name for it. */
export interface TieGap {
  readonly gap: string;
  readonly share: number;
}

export interface NumberTies {
  /** One or two, the first the more telling. */
  readonly ties: readonly LessonTie[];
  /** All of them, the most telling first. */
  readonly gaps: readonly TieGap[];
}

/** A second lesson must be worth at least so much here. AX-3 provisional. */
const SECOND_AT_LEAST = 0.35;

/** A lesson of the table's `early` is new only up to this number of a book whose first number has nothing shorter than a quarter note: who plays the later ones, or another book, knows it. AX-3 provisional. */
const EARLY = 10;

interface Candidate {
  readonly key: string;
  readonly topic: TopicId | null;
  readonly weight: number;
  /** Its weight once a number has led to it. */
  readonly again: number;
  readonly share: number;
}

/** What a number offers: each fact enough of its bars show, so a lesson may stand here more than once. */
function candidatesOf(facts: ReadonlyMap<NumberFact, number>, table: LessonTieTable): Candidate[] {
  return [...facts].flatMap(([fact, share]) => {
    const row = table.facts[fact];
    if (share < row.least) return [];
    return [{ key: 'topic' in row ? row.topic : row.gap, topic: 'topic' in row ? row.topic : null, weight: row.weight, again: row.again ?? row.weight, share }];
  });
}

/** The first of each lesson, in the order given. */
const onceEach = <T extends { readonly key: string }>(all: readonly T[]): T[] => all.filter((c, i) => all.findIndex((o) => o.key === c.key) === i);

/**
 * The ties of a book's numbers, given in print order by their facts. A topic is new until a number leads to it, so the
 * many first things of a book's opening are spread over its first numbers, two at a time; then a number is tied by what
 * it has more of than the book's numbers do on the whole. `printed`: the number each has in the print, as one in parts stands here more than once.
 */
export function lessonTies(numbers: readonly ReadonlyMap<NumberFact, number>[], table: LessonTieTable, printed: readonly number[] = numbers.map((_, i) => i + 1)): NumberTies[] {
  const offers = numbers.map((facts) => candidatesOf(facts, table));
  const total = new Map<string, number>();
  for (const c of offers.flatMap((offer) => onceEach([...offer].sort((a, b) => b.share - a.share)))) total.set(c.key, (total.get(c.key) ?? 0) + c.share);
  const usual = (key: string) => total.get(key)! / numbers.length;
  const met = new Set<string>();
  const early = numbers[0]?.has('eighths') || numbers[0]?.has('sixteenths') ? 0 : EARLY;
  return offers.map((offer, place) => {
    if (printed[place]! > early) for (const topic of table.early) met.add(topic);
    // each fact is valued first, then the best of each lesson kept: which one is best changes once the lesson was met
    const ranked = onceEach(offer
      .map((c) => ({ ...c, isNew: !met.has(c.key), value: met.has(c.key) ? c.again * c.share * (1 - usual(c.key)) : c.weight * (1 + c.share) }))
      .sort((a, b) => b.value - a.value || a.key.localeCompare(b.key)));
    const [first, ...others] = ranked.filter((c) => c.topic !== null);
    const alike = (topic: string) => table.alike.some((pair) => pair.includes(topic) && pair.includes(first!.topic!));
    const second = others.find((c) => c.value >= SECOND_AT_LEAST && !alike(c.topic!));
    const chosen = [first, second].filter((c) => c !== undefined);
    const gaps = ranked.filter((c) => c.topic === null);
    for (const c of chosen) for (const key of [c.key, ...(table.covers[c.key] ?? [])]) met.add(key);
    return { ties: chosen.map((c) => ({ topic: c.topic!, new: c.isNew, share: c.share })), gaps: gaps.map((c) => ({ gap: c.key, share: c.share })) };
  });
}

/** The lessons of some numbers that stand together, each once in their order: those the book first needs there, or where none is new all they train. */
export function lessonsAmong(ties: readonly (readonly LessonTie[])[]): readonly TopicId[] {
  const all = ties.flat(), fresh = all.filter((t) => t.new);
  return [...new Set((fresh.length > 0 ? fresh : all).map((t) => t.topic))];
}

/** The way back: which numbers practise each lesson, those that first need it before those that train it, then by how much of them does. `ids` and `ties` go by the same place. */
export function numbersOfLessons(ids: readonly string[], ties: readonly Pick<NumberTies, 'ties'>[]): ReadonlyMap<TopicId, readonly string[]> {
  const all = ties.flatMap((t, i) => t.ties.map((tie) => ({ ...tie, id: ids[i]! }))).sort((a, b) => Number(b.new) - Number(a.new) || b.share - a.share);
  const found = new Map<TopicId, string[]>();
  for (const { topic, id } of all) found.set(topic, [...(found.get(topic) ?? []), id]);
  return found;
}
