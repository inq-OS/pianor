/**
 * The two sources of evidence the teacher sets (core_14 slice 4, with core_16 slice 3): a test, a check of items drawn from
 * its spec's topics (a test node, or a test on a link), and a teacher's mark 1 to 4 for what the game cannot hear (touch,
 * posture, expression). A test answered whole writes one `test` record, its topics, items and first tries, and keeps its best
 * first-try share by test id in the knowledge document (`tests`), never lowered and never folded, so a test passed stays
 * passed and a later bad run takes nothing away (core_16.AC5); it may be taken again at any time. A mark writes one `teacher`
 * record. The ladder reads both (`ladder.ts`: a test at the content's share or a mark of 3 or 4 masters a topic), and the
 * road reads the tests passed (`RoadProgress.tests`). Pure: no DOM, no engine.
 */
import { TEST_PASS_SHARE, type TestSpec } from '../plans/plan';
import { evidenceSchema, type Evidence } from './evidence';
import { totalsByTopic, addEvidence, type Knowledge } from './knowledge';
import type { TopicId } from './topics';

/** One sitting of a test, as the screen that asked it counts it. */
export interface TestResult {
  /** ISO time the test finished. */
  readonly at: string;
  /** The items answered, and how many were right the first time. */
  readonly items: number;
  readonly firstTry: number;
  /** The median answer time, measured and shown to the teacher, never a countdown (AX-1.2). */
  readonly latencyMs?: number;
}

/** The first-try share a test passes at: its own, else `TEST_PASS_SHARE`. */
export const passShare = (spec: TestSpec): number => spec.pass ?? TEST_PASS_SHARE;

/**
 * The first-try share of a test answered whole, or null for one left before its last item or with a count that cannot be
 * (a first try below zero, above the items or not whole). `AX-3 provisional:` a test left
 * halfway counts for nothing, as a lesson step does, so a few clean answers never pass it.
 */
export function testShare(spec: TestSpec, result: TestResult): number | null {
  if (result.items < spec.items || !Number.isInteger(result.firstTry) || result.firstTry < 0 || result.firstTry > result.items) return null;
  return result.firstTry / result.items;
}

/** The record of a test answered whole (source `test`, ref the spec's id), or null when it was left halfway or draws from no topic. */
export function testEvidence(spec: TestSpec, result: TestResult): Evidence | null {
  if (testShare(spec, result) === null || spec.topics.length === 0) return null;
  return evidenceSchema.parse({
    at: result.at,
    topics: [...spec.topics],
    source: 'test',
    ref: spec.id,
    items: result.items,
    firstTry: result.firstTry,
    ...(result.latencyMs !== undefined ? { latencyMs: result.latencyMs } : {}),
  });
}

/** Adds records to the document: `addEvidence` with the caller's cap, raise and credit. */
export type AddRecords = (knowledge: Knowledge, records: readonly Evidence[]) => Knowledge;
const plainAdd: AddRecords = (knowledge, records) => addEvidence(knowledge, records);

/**
 * Keeps a test's sitting (core_16.AC5): its record through `add`, and its share as the test's best when higher. A test left
 * halfway changes nothing; a failed one adds its record and lowers nothing.
 */
export function keepTestResult(knowledge: Knowledge, spec: TestSpec, result: TestResult, add: AddRecords = plainAdd): Knowledge {
  const share = testShare(spec, result);
  if (share === null) return knowledge;
  const best = knowledge.tests?.[spec.id];
  const kept = best !== undefined && best >= share ? knowledge : { ...knowledge, tests: { ...knowledge.tests, [spec.id]: share } };
  const record = testEvidence(spec, result);
  return record ? add(kept, [record]) : kept;
}

/** The ids of the tests passed: those of `specs` whose best share kept reaches their pass share. What the road reads. */
export function testsPassed(knowledge: Knowledge, specs: Iterable<TestSpec>): Set<string> {
  const passed = new Set<string>();
  for (const spec of specs) {
    const best = knowledge.tests?.[spec.id];
    if (best !== undefined && best >= passShare(spec)) passed.add(spec.id);
  }
  return passed;
}

/** A teacher's mark of what the game cannot hear. */
export interface TeacherMark {
  /** ISO time the mark was given. */
  readonly at: string;
  /** The topics it marks. */
  readonly topics: readonly TopicId[];
  /** What was marked: a plan node, a piece or a lesson id, or a quality such as `touch`. */
  readonly ref: string;
  readonly mark: 1 | 2 | 3 | 4;
}

/** The record of a teacher's mark (source `teacher`): it asks no items. Throws on a topic that is not a topic id. */
export function teacherMarkEvidence(mark: TeacherMark): Evidence {
  return evidenceSchema.parse({ at: mark.at, topics: [...mark.topics], source: 'teacher', ref: mark.ref, items: 0, firstTry: 0, teacherMark: mark.mark });
}

/** The topics whose best teacher's mark is at least `atLeast`: what passes a lesson the teacher grades (core_16 rule 4). A later lower mark takes nothing away. */
export function topicsMarked(knowledge: Knowledge, atLeast: number): Set<string> {
  return new Set([...totalsByTopic(knowledge)].flatMap(([topic, by]) => ((by.teacher?.bestMark ?? 0) >= atLeast ? [topic] : [])));
}
