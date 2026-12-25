/**
 * Concepts that combine (d358, program-difficulty 4.6 item 1, core_22 rule 17): a concept is a named yes-or-no property of a
 * passage, written as plain data so content can name it (a template's requirement, a rule of an improvised answer, a side
 * quest's rule) and judged here once. Its parts are the ladders' own finders (find.ts), read per note, so a level concept
 * means exactly what the level's rule says. Pure: a chart and the ladders in, a verdict out.
 */
import { z } from 'zod';
import { clefsOf } from '../chart/clefs.ts';
import { asPrinted } from '../chart/octaveLines.ts';
import { diatonicIndex, noteName, STEPS, type Step } from '../chart/pitch.ts';
import { keyAt, tonicStep } from '../chart/key.ts';
import type { Chart } from '../chart/schema.ts';
import { tieLinks } from '../chart/ties.ts';
import { barIndexAtTick } from '../chart/time.ts';
import { thingsByPlace } from './find.ts';
import { HANDS_THINGS } from './hands.ts';
import { levelsByThing, type Ladder } from './ladder.ts';

type Hand = 'RH' | 'LH';

/** Which notes a `notes` concept counts; every field given must hold for a note to count. */
export interface NoteSelector {
  readonly hand?: Hand | undefined;
  /** The letter as written, whatever its accidental. */
  readonly letter?: Step | undefined;
  /** The scale degree of the letter in the key at the note (1 the home note), whatever its accidental. */
  readonly degree?: number | undefined;
  /** Things the ladders' finders put on this very note ("triplet", "note half", "interval 2", "tie", "syncopation"). */
  readonly has?: readonly string[] | undefined;
  /** The note sounds with another note of its hand at the same moment. */
  readonly chord?: boolean | undefined;
  /** The step on the staff that lands on this note from the one before in its hand (0 the same note, 1 a step). */
  readonly step?: { readonly min?: number | undefined; readonly max?: number | undefined } | undefined;
  /** Only the first or the last note the passage plays (of the hand, when one is given; in time; the lowest of a chord is the note). */
  readonly at?: 'first' | 'last' | undefined;
}

/** A concept as content writes it. */
export type Concept =
  | { readonly holds: string }
  | { readonly level: { readonly ladder: string; readonly min?: number | undefined; readonly max?: number | undefined } }
  | { readonly notes: NoteSelector; readonly min?: number | undefined; readonly max?: number | undefined }
  | { readonly span: { readonly hand?: Hand | undefined; readonly max: number } }
  | { readonly bars: { readonly from: number; readonly to: number }; readonly holds: Concept }
  | { readonly all: readonly Concept[] }
  | { readonly any: readonly Concept[] }
  | { readonly not: Concept }
  | { readonly atLeast: number; readonly of: readonly Concept[] }
  | { readonly name: string };

const handSchema = z.enum(['RH', 'LH']);
const rangeSchema = z.strictObject({ min: z.int().min(0).optional(), max: z.int().min(0).optional() });
const selectorSchema = z.strictObject({
  hand: handSchema.optional(),
  letter: z.enum(STEPS as unknown as [Step, ...Step[]]).optional(),
  degree: z.int().min(1).max(7).optional(),
  has: z.array(z.string().min(1)).min(1).optional(),
  chord: z.boolean().optional(),
  step: rangeSchema.optional(),
  at: z.enum(['first', 'last']).optional(),
});

/** The schema of a concept, for every content file that names one. */
export const conceptSchema: z.ZodType<Concept> = z.lazy(() =>
  z.union([
    z.strictObject({ holds: z.string().min(1) }),
    z.strictObject({ level: z.strictObject({ ladder: z.string().min(1), min: z.int().min(0).optional(), max: z.int().min(0).optional() }) }),
    z.strictObject({ notes: selectorSchema, min: z.int().min(0).optional(), max: z.int().min(0).optional() }),
    z.strictObject({ span: z.strictObject({ hand: handSchema.optional(), max: z.int().min(0) }) }),
    z.strictObject({ bars: z.strictObject({ from: z.int().min(0), to: z.int().min(0) }), holds: conceptSchema }),
    z.strictObject({ all: z.array(conceptSchema).min(1) }),
    z.strictObject({ any: z.array(conceptSchema).min(1) }),
    z.strictObject({ not: conceptSchema }),
    z.strictObject({ atLeast: z.int().min(1), of: z.array(conceptSchema).min(1) }),
    z.strictObject({ name: z.string().min(1) }),
  ]),
);

/** Reads a concept from content; throws on anything the schema refuses. */
export function parseConcept(data: unknown): Concept {
  return conceptSchema.parse(data);
}

/**
 * The concepts every user names the same way. AX-3 provisional: a position is a reach of five white
 * keys on the staff; the list grows by need, one name per rule a user states, never one per guess.
 */
export const NAMED_CONCEPTS: Readonly<Record<string, Concept>> = {
  /** Every move in each hand is the same note again or a step. */
  'only-steps': { notes: { step: { min: 2 } }, max: 0 },
  /** Each hand stays inside a five-finger position: no two of its notes more than four staff steps apart. */
  'in-position': { all: [{ span: { hand: 'RH', max: 4 } }, { span: { hand: 'LH', max: 4 } }] },
  'starts-on-home': { notes: { at: 'first', degree: 1 } },
  'ends-on-home': { notes: { at: 'last', degree: 1 } },
  'one-hand': { not: { all: [{ notes: { hand: 'RH' } }, { notes: { hand: 'LH' } }] } },
  'two-hands': { all: [{ notes: { hand: 'RH' } }, { notes: { hand: 'LH' } }] },
};

/** What a concept is judged against: the passage and the ladders its level concepts name. */
export interface ConceptContext {
  readonly chart: Chart;
  readonly ladders: readonly Ladder[];
}

export interface ConceptVerdict {
  readonly holds: boolean;
  /** For an `all` (or a name standing for one) that fails: each part that failed, described; else the concept itself, or nothing when it holds. */
  readonly misses: readonly string[];
}

/** One note or rest of the passage with everything a concept may ask of it. */
interface Fact {
  readonly bar: number;
  readonly tick: number;
  readonly hand: Hand | null;
  readonly letter: Step | null;
  readonly degree: number | null;
  readonly staff: number | null;
  readonly clef: 'treble' | 'bass' | null;
  readonly things: readonly string[];
  readonly chord: boolean;
  readonly step: number | null;
  readonly sounds: boolean;
}

/** The facts of a passage, read once per chart. */
function factsOf(sounding: Chart): Fact[] {
  const chart = asPrinted(sounding); // what is read, not what sounds (core_09.AC103)
  const play = new Map(chart.tracks.filter((t) => t.role === 'play').map((t) => [t.id, t]));
  const values = thingsByPlace(chart, 'values');
  const steps = thingsByPlace(chart, 'intervals');
  const hands = thingsByPlace(chart, 'hands');
  const continued = tieLinks(chart, new Set(play.keys())).continuations;
  const together = new Map<string, number>();
  chart.notes.forEach((n, i) => {
    if (!play.has(n.track) || continued.has(i)) return;
    const key = `${play.get(n.track)!.hand ?? n.track}@${n.tick}`;
    together.set(key, (together.get(key) ?? 0) + 1);
  });
  const facts: Fact[] = [], clefOf = clefsOf(chart);
  chart.notes.forEach((n, i) => {
    const track = play.get(n.track);
    if (!track) return;
    const key = keyAt(chart.keyMap, n.tick);
    const tonic = STEPS.indexOf(tonicStep(key.fifths, key.mode));
    const stepThing = (steps.notes.get(i) ?? []).find((t) => t.startsWith('interval '));
    const step = stepThing === undefined || stepThing === 'interval wider' ? (stepThing ? Infinity : null) : Number(stepThing.slice('interval '.length));
    facts.push({
      bar: n.bar,
      tick: n.tick,
      hand: track.hand,
      letter: n.spelling.step,
      degree: ((STEPS.indexOf(n.spelling.step) - tonic + 7) % 7) + 1,
      staff: diatonicIndex(n.spelling),
      clef: clefOf(n.track, n.tick),
      things: [`${clefOf(n.track, n.tick)} ${noteName(n.spelling)}`, ...(values.notes.get(i) ?? []), ...(steps.notes.get(i) ?? []), ...(hands.notes.get(i) ?? [])],
      chord: !continued.has(i) && (together.get(`${track.hand ?? n.track}@${n.tick}`) ?? 0) > 1,
      step,
      sounds: !continued.has(i),
    });
  });
  for (const g of chart.graces ?? []) {
    const track = play.get(g.track);
    if (track) facts.push({ bar: barIndexAtTick(chart.bars, g.tick), tick: g.tick, hand: track.hand, letter: null, degree: null, staff: null, clef: clefOf(g.track, g.tick), things: [`${clefOf(g.track, g.tick)} ${noteName(g.pitch.spelling)}`], chord: false, step: null, sounds: false });
  }
  chart.rests.forEach((r, i) => {
    if (play.has(r.track)) facts.push({ bar: r.bar, tick: r.tick, hand: play.get(r.track)!.hand, letter: null, degree: null, staff: null, clef: null, things: rests(values, i), chord: false, step: null, sounds: false });
  });
  return facts;
}

const rests = (values: ReturnType<typeof thingsByPlace>, i: number) => values.rests.get(i) ?? [];

/** The things a scope of facts holds, with "both staves" once notes stand on a treble and a bass staff. */
function thingsIn(facts: readonly Fact[]): Set<string> {
  const things = new Set(facts.flatMap((f) => f.things));
  if (facts.some((f) => f.clef === 'treble') && facts.some((f) => f.clef === 'bass')) things.add('both staves');
  return things;
}

/** The demand of a scope on one ladder: its highest level met; a thing no ladder of its kind holds counts above every level, one another branch holds (rule 19) counts there. */
function levelIn(ladder: Ladder, things: ReadonlySet<string>, ladders: readonly Ladder[]): number {
  const levelOf = levelsByThing(ladder);
  const branches = ladders.filter((l) => l.kind === ladder.kind && l !== ladder).map(levelsByThing);
  const prefix = prefixOf(ladder.kind);
  let top = 0;
  for (const thing of things) {
    if (!prefix(thing)) continue;
    top = Math.max(top, levelOf.get(thing) ?? (branches.some((b) => b.has(thing)) ? 0 : Infinity));
  }
  return top;
}

/** Which finder keys belong to a ladder kind. */
function prefixOf(kind: Ladder['kind']): (thing: string) => boolean {
  switch (kind) {
    case 'reading':
      return (t) => t.startsWith('treble ') || t.startsWith('bass ') || t === 'both staves';
    case 'values':
      return (t) => t.startsWith('note ') || t.startsWith('rest ') || t === 'tie' || t === 'syncopation' || t === 'triplet' || t.startsWith('tuplet ');
    case 'intervals':
      return (t) => t.startsWith('interval ');
    case 'hands':
      return (t) => (HANDS_THINGS as readonly string[]).includes(t);
    case 'ear':
      return () => false;
  }
}

const inRange = (value: number, min?: number, max?: number) => (min === undefined || value >= min) && (max === undefined || value <= max);

function picks(selector: NoteSelector, facts: readonly Fact[]): Fact[] {
  let notes = facts.filter((f) => f.sounds && (selector.hand === undefined || f.hand === selector.hand));
  if (selector.at) {
    const ticks = notes.map((f) => f.tick);
    const edge = selector.at === 'first' ? Math.min(...ticks) : Math.max(...ticks);
    const atEdge = notes.filter((f) => f.tick === edge);
    const low = Math.min(...atEdge.map((f) => f.staff ?? Infinity));
    notes = atEdge.filter((f) => f.staff === low).slice(0, 1);
  }
  return notes.filter(
    (f) =>
      (selector.hand === undefined || f.hand === selector.hand) &&
      (selector.letter === undefined || f.letter === selector.letter) &&
      (selector.degree === undefined || f.degree === selector.degree) &&
      (selector.chord === undefined || f.chord === selector.chord) &&
      (selector.has === undefined || selector.has.every((t) => f.things.includes(t))) &&
      (selector.step === undefined || (f.step !== null && inRange(f.step, selector.step.min, selector.step.max))),
  );
}

/**
 * The facts of a run of bars, read as a passage of its own: the first note of each hand in it lands from nothing, so the
 * step or the turn of the hands into it from a bar outside is not counted.
 */
function scoped(facts: readonly Fact[], from: number, to: number): Fact[] {
  const inside = facts.filter((f) => f.bar >= from && f.bar <= to);
  const first = new Map<string, number>();
  for (const f of inside) if (f.sounds) first.set(f.hand ?? '-', Math.min(first.get(f.hand ?? '-') ?? Infinity, f.tick));
  return inside.map((f) => (f.sounds && first.get(f.hand ?? '-') === f.tick ? { ...f, step: null, things: f.things.filter((t) => !t.startsWith('interval ') && t !== 'hands by turns') } : f));
}

function holdsIn(concept: Concept, facts: readonly Fact[], ladders: readonly Ladder[]): boolean {
  if ('name' in concept) return holdsIn(named(concept.name), facts, ladders);
  if ('all' in concept) return concept.all.every((c) => holdsIn(c, facts, ladders));
  if ('any' in concept) return concept.any.some((c) => holdsIn(c, facts, ladders));
  if ('not' in concept) return !holdsIn(concept.not, facts, ladders);
  if ('atLeast' in concept) return concept.of.filter((c) => holdsIn(c, facts, ladders)).length >= concept.atLeast;
  if ('bars' in concept) return holdsIn(concept.holds, scoped(facts, concept.bars.from, concept.bars.to), ladders);
  if ('holds' in concept) return thingsIn(facts).has(concept.holds);
  if ('level' in concept) {
    const ladder = ladders.find((l) => l.id === concept.level.ladder);
    if (!ladder) throw new Error(`no ladder ${concept.level.ladder}`);
    return inRange(levelIn(ladder, thingsIn(facts), ladders), concept.level.min, concept.level.max);
  }
  if ('notes' in concept) return inRange(picks(concept.notes, facts).length, concept.min ?? (concept.max === undefined ? 1 : 0), concept.max);
  const reach = new Map<string, number[]>();
  for (const f of facts) {
    if (f.staff === null || !f.sounds || (concept.span.hand !== undefined && f.hand !== concept.span.hand)) continue;
    const hand = f.hand ?? '-';
    reach.set(hand, [...(reach.get(hand) ?? []), f.staff]);
  }
  return [...reach.values()].every((s) => Math.max(...s) - Math.min(...s) <= concept.span.max);
}

function named(name: string): Concept {
  const concept = NAMED_CONCEPTS[name];
  if (!concept) throw new Error(`no concept named ${name}`);
  return concept;
}

/** Whether a concept holds of a passage and, when it does not, which parts were missed. */
export function judgeConcept(concept: Concept, context: ConceptContext): ConceptVerdict {
  const facts = factsOf(context.chart);
  const top = 'name' in concept ? named(concept.name) : concept;
  if (holdsIn(top, facts, context.ladders)) return { holds: true, misses: [] };
  const parts = 'all' in top ? top.all : [concept];
  return { holds: false, misses: parts.filter((c) => !holdsIn(c, facts, context.ladders)).map(describeConcept) };
}

/** A concept in short words, for reports, tests and a judge's list of what was missed. */
export function describeConcept(concept: Concept): string {
  if ('name' in concept) return concept.name;
  if ('all' in concept) return `all(${concept.all.map(describeConcept).join(', ')})`;
  if ('any' in concept) return `any(${concept.any.map(describeConcept).join(', ')})`;
  if ('not' in concept) return `not(${describeConcept(concept.not)})`;
  if ('atLeast' in concept) return `atLeast ${concept.atLeast}(${concept.of.map(describeConcept).join(', ')})`;
  if ('bars' in concept) return `bars ${concept.bars.from}-${concept.bars.to}(${describeConcept(concept.holds)})`;
  if ('holds' in concept) return `holds ${concept.holds}`;
  if ('level' in concept) return `level ${concept.level.ladder} ${concept.level.min ?? 0}-${concept.level.max ?? 'top'}`;
  if ('notes' in concept) {
    const s = concept.notes;
    const parts = [
      s.at,
      s.hand,
      s.letter && `letter ${s.letter}`,
      s.degree && `degree ${s.degree}`,
      s.chord !== undefined && (s.chord ? 'in a chord' : 'alone'),
      s.has && `has ${s.has.join('+')}`,
      s.step && `step ${s.step.min ?? 0}-${s.step.max ?? 'top'}`,
    ].filter(Boolean);
    const count = concept.max === undefined ? `>= ${concept.min ?? 1}` : `${concept.min ?? 0}-${concept.max}`;
    return `notes(${parts.join(', ')}) ${count}`;
  }
  return `span${concept.span.hand ? ` ${concept.span.hand}` : ''} <= ${concept.span.max}`;
}

/** What a concept names that does not exist: a ladder not given, a name not in `NAMED_CONCEPTS`, a run of bars that ends before it starts. */
export function conceptProblems(concept: Concept, ladders: readonly Ladder[]): string[] {
  const problems: string[] = [];
  const visit = (c: Concept) => {
    if ('name' in c) {
      const found = NAMED_CONCEPTS[c.name];
      if (found) visit(found);
      else problems.push(`no concept named ${c.name}`);
    } else if ('all' in c) c.all.forEach(visit);
    else if ('any' in c) c.any.forEach(visit);
    else if ('not' in c) visit(c.not);
    else if ('atLeast' in c) {
      if (c.atLeast > c.of.length) problems.push(`atLeast ${c.atLeast} of ${c.of.length}`);
      c.of.forEach(visit);
    } else if ('bars' in c) {
      if (c.bars.to < c.bars.from) problems.push(`bars ${c.bars.from}-${c.bars.to}`);
      visit(c.holds);
    } else if ('level' in c) {
      if (!ladders.some((l) => l.id === c.level.ladder)) problems.push(`no ladder ${c.level.ladder}`);
      if (c.level.min !== undefined && c.level.max !== undefined && c.level.min > c.level.max) problems.push(`level ${c.level.ladder} ${c.level.min}-${c.level.max}`);
    }
  };
  visit(concept);
  return problems;
}
