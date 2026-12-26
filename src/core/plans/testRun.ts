/**
 * A test asked on the keys (core_16 rules 1 and 4, slice 3's screen): the spec's count of items, drawn in turn from its
 * topics' generators (the lessons' check items, `lessonGenerators`), each answered on the keys from the note shown. A wrong
 * key keeps the item until it is played right, and the item is then no first try; there is no countdown (AX-1.2), only the
 * answer time measured from an item shown to its first key, whose median goes to the teacher. A test left before its last
 * item has no result (`testShare` counts nothing for it). Pure: no DOM, no engine; the clock is the caller's.
 *
 * `AX-3 provisional:` a topic with no generator is passed over; the teacher's written steps wait for core_17's format 2.
 */
import type { NoteEvent } from '../judge/types';
import { lessonItems, staysInLesson, type Lesson, type LessonItem, type LessonItems } from '../lessons/lesson';
import { strikeLeft, takeKey } from '../lessons/strikes';
import type { TestResult } from '../knowledge/assessment';
import type { TopicId } from '../knowledge/topics';
import type { TestSpec } from './plan';
import type { PlayedLine } from '../progression/playXp';

/** Each topic's item generator: the check items of the lesson that teaches it; those only the lesson itself asks (`staysInLesson`) have none here. */
export function lessonGenerators(lessons: readonly Lesson[]): Map<TopicId, LessonItems> {
  return new Map(lessons.filter((l) => !staysInLesson(l.check.items)).map((l) => [l.topic, l.check.items]));
}

/** Whether a spec has a topic the game can draw items for. */
export function canAsk(spec: TestSpec, generators: ReadonlyMap<TopicId, LessonItems>): boolean {
  return spec.topics.some((t) => generators.has(t));
}

export interface TestNow {
  readonly index: number;
  /** The topic it is drawn from. */
  readonly topic: TopicId;
  readonly item: LessonItem;
  /** The notes of its answer played so far. */
  readonly played: number;
  /** Where in the answer a wrong key came first. */
  readonly slipped: readonly number[];
}

/** A press; a finished item carries its line read, for its pay (ft_0_10.AC10). */
export type TestPress = { verdict: 'ignored' } | { verdict: 'right'; itemDone: false } | { verdict: 'right'; itemDone: true; line: PlayedLine } | { verdict: 'wrong'; midi: number };

/** An item's dot: right at the first try, missed, or not answered yet. */
export type TestDot = 'right' | 'miss' | 'open';

export class TestRun {
  private readonly items: LessonItem[];
  private readonly topics: readonly TopicId[];
  private index = 0;
  private played = 0;
  private wrong = false;
  /** The item's wrong keys and when each right key went down (ms on the key clock), for its line. */
  private misses = 0;
  private rightMs: number[] = [];
  /** The places of the answer still to strike in a strike where a wrong key came: their notes, right in the end, are drawn apart (d384). */
  private slipped: number[] = [];
  private readonly marks: TestDot[];
  private shownAt: number;
  private readonly times: number[] = [];

  /** `clock` gives ms for the answer time. Throws, naming the spec, when none of its topics has a generator. */
  constructor(private readonly spec: TestSpec, generators: ReadonlyMap<TopicId, LessonItems>, seed: string, private readonly clock: () => number = () => 0) {
    const topics = spec.topics.filter((t) => generators.has(t));
    if (topics.length === 0) throw new Error(`test ${spec.id}: no topic with items to ask`);
    const items: LessonItem[] = [];
    this.topics = Array.from({ length: spec.items }, (_, i) => topics[i % topics.length]!);
    for (let i = 0; i < spec.items; i++) {
      const generator = generators.get(this.topics[i]!)!;
      items.push(lessonItems(generator, `${seed}:${i}`, 1, items.at(-1) ?? null)[0]!);
    }
    this.items = items;
    this.marks = items.map(() => 'open');
    this.shownAt = this.clock();
  }

  total(): number {
    return this.items.length;
  }

  current(): TestNow | null {
    const item = this.items[this.index];
    return item ? { index: this.index, topic: this.topics[this.index]!, item, played: this.played, slipped: this.slipped } : null;
  }

  /** The key awaited now and an id new for each key of each item (ft_1_57.AC5), or null once the test is over. */
  awaited(): { key: number; id: string } | null {
    const key = this.items[this.index]?.answer[this.played];
    return key === undefined ? null : { key, id: `${this.index}:${this.played}` };
  }

  press(event: NoteEvent): TestPress {
    if (event.kind === 'off' || event.velocity === 0) return { verdict: 'ignored' };
    const item = this.items[this.index];
    if (!item) return { verdict: 'ignored' };
    if (this.played === 0 && !this.wrong) this.times.push(Math.max(0, Math.round(this.clock() - this.shownAt)));
    const taken = takeKey(item, this.played, event.midi);
    if (!taken) {
      this.slipped.push(...strikeLeft(item.answer.length, item.chords, this.played));
      this.wrong = true;
      this.misses += 1;
      return { verdict: 'wrong', midi: event.midi };
    }
    this.items[this.index] = taken;
    this.played += 1;
    this.rightMs.push(event.timeMs);
    if (this.played < item.answer.length) return { verdict: 'right', itemDone: false };
    const line: PlayedLine = { notes: item.answer, ms: this.rightMs, misses: this.misses };
    this.misses = 0;
    this.rightMs = [];
    this.slipped = [];
    this.marks[this.index] = this.wrong ? 'miss' : 'right';
    this.index += 1;
    this.played = 0;
    this.wrong = false;
    this.shownAt = this.clock();
    return { verdict: 'right', itemDone: true, line };
  }

  dots(): TestDot[] {
    return [...this.marks];
  }

  /** The sitting once every item is answered, else null: the items, the first tries and the median answer time. */
  result(at: string): TestResult | null {
    if (this.index < this.items.length) return null;
    const sorted = [...this.times].sort((a, b) => a - b);
    const median = sorted.length === 0 ? undefined : sorted[Math.floor((sorted.length - 1) / 2)]!;
    return { at, items: this.items.length, firstTry: this.marks.filter((m) => m === 'right').length, ...(median !== undefined ? { latencyMs: median } : {}) };
  }

  /** The spec asked. */
  get asked(): TestSpec {
    return this.spec;
  }
}
