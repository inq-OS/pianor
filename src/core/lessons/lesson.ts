/**
 * A theory lesson as content (ft_1_39): the catalog topic it teaches, the topics it needs (d305), and its six steps. Show
 * is what Kiur plays (Copy asks the same notes back), Pitfall the classic mistake played once, Try and Check items made by a
 * generator, Play-along a short tune with the idea marked. Every line is a string key (d326: at most twelve words, naming and
 * pointing; while the student plays a mark or a number, d312). Show has no line: the ear icon says it (d312). A mark ties two of a step's notes and names what lies between them (a half or a whole step). Pure: no DOM, no
 * engine. Never saved.
 */
import type { z } from 'zod';
import { diatonicIndex, isWhiteKey, midiToSpelling, noteName, spellingToMidi, type Spelling } from '../chart/pitch';
import { Random } from '../random';
import { MARK } from '../text/marks';
import { scaleSpellings, signatureAlter } from '../trainer/scaleChart';
import { topicGraph, type TopicGraph } from '../knowledge/topics';
import { catalogTopicIds, type Catalog } from './catalog';

import { intervalOf, itemsSchema, lessonSchema, spelledNotes, type markSchema } from './parts';
import { lessonFromSource, lessonSourceSchema } from './source';

export { itemsSchema, lessonSchema };

export type Lesson = z.infer<typeof lessonSchema>;
export type LessonMark = z.infer<typeof markSchema>;
export type LessonItems = z.infer<typeof itemsSchema>;

/** One question: the notes shown on the staff, and the keys to play, in order. */
export interface LessonItem {
  shown: number[];
  answer: number[];
  /** How the notes are written; without it a black key is a sharp. */
  spelled?: { shown: readonly Spelling[]; answer: readonly Spelling[] };
  /** The key signature written before them (sharps above 0, flats below); none when absent. */
  fifths?: number;
  /** The shown notes are themselves what is played, read from the staff; otherwise the answer comes after them. */
  read?: true;
  /** What this item asks, when its generator asks several things ("5▲"); otherwise the step's line says it. */
  sign?: string;
}

/**
 * The spellings of `notes` written as `names`: a name that is not its note's key (a teacher changed the notes, not the names)
 * gives way to the default spelling. Undefined without names.
 */
export function spellingsOf(notes: readonly number[], names: string | undefined): Spelling[] | undefined {
  if (names === undefined) return undefined;
  const written = spelledNotes(names);
  return notes.map((midi, i) => (written[i] && spellingToMidi(written[i]) === midi ? written[i] : midiToSpelling(midi)));
}

/** Semitones of the major scale from its tonic, one octave up. */
export const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11, 12] as const;

/** A sign's mark stands on one note, and one that the step's key signature changes. */
function signRight(mark: LessonMark, written: readonly Spelling[], fifths: number): boolean {
  const alter = mark.kind === 'sharp' ? 1 : -1, note = written[mark.from]!;
  return mark.from === mark.to && note.alter === alter && signatureAlter(fifths, note.step) === alter;
}

/**
 * Validate lessons against the catalog: each lesson's shape, a topic and needs the catalog knows, one lesson per topic,
 * every line a known string key (`isKey`), every mark between two of its step's notes, and the topic graph they make with
 * the catalog (no loop of needs or of encompassing links, core_14.AC1).
 */
export function loadLessons(jsons: readonly unknown[], catalog: Catalog, isKey: (key: string) => boolean): Lesson[] {
  const topics = new Set(catalogTopicIds(catalog));
  const taught = new Set<string>();
  const lessons = jsons.map((json) => {
    // format 2 (core_17) reads back as the runner's steps; format 1 as it is
    const version = (json as { schemaVersion?: unknown } | null)?.schemaVersion;
    const lesson = lessonSchema.parse(version === 2 ? lessonFromSource(lessonSourceSchema.parse(json)) : json);
    const linked = (lesson.encompasses ?? []).flatMap((e) => [e.from, e.to]);
    for (const id of [lesson.topic, ...lesson.needs, ...linked]) if (!topics.has(id)) throw new Error(`lesson ${lesson.id}: ${id} is not in the catalog`);
    for (const e of lesson.encompasses ?? []) if (e.from !== lesson.topic) throw new Error(`lesson ${lesson.id}: encompasses only from its own topic ${lesson.topic}, not ${e.from}`);
    if (taught.has(lesson.topic)) throw new Error(`lesson ${lesson.id}: a lesson for ${lesson.topic} exists already`);
    taught.add(lesson.topic);
    for (const line of [lesson.show.line, lesson.pitfall.line, lesson.try.line, lesson.playAlong.line, lesson.check.line]) {
      if (line !== undefined && !isKey(line)) throw new Error(`lesson ${lesson.id}: the line ${line} has no string key`);
    }
    for (const step of [lesson.show, lesson.pitfall, lesson.playAlong]) {
      const written = spellingsOf(step.notes, step.names) ?? step.notes.map((m) => midiToSpelling(m));
      if (step.names !== undefined && written.map(noteName).join(' ') !== step.names) throw new Error(`lesson ${lesson.id}: the names ${step.names} are not its notes`);
      for (const mark of step.marks) {
        const from = step.notes[mark.from], to = step.notes[mark.to];
        if (from === undefined || to === undefined) throw new Error(`lesson ${lesson.id}: a mark past its notes`);
        if (mark.kind === 'sharp' || mark.kind === 'flat') {
          if (!signRight(mark, written, step.fifths ?? 0)) throw new Error(`lesson ${lesson.id}: a ${mark.kind} mark on ${from}, not one note its key signature changes`);
          continue;
        }
        const number = intervalOf(mark.kind);
        const right = number === null ? Math.abs(to - from) === (mark.kind === 'half' ? 1 : 2) : Math.abs(diatonicIndex(written[mark.to]!) - diatonicIndex(written[mark.from]!)) === number - 1;
        if (!right) throw new Error(`lesson ${lesson.id}: a ${mark.kind}${number === null ? ' step' : ''} mark between ${from} and ${to}`);
      }
    }
    return lesson;
  });
  lessonTopicGraph(catalog, lessons);
  return lessons;
}

/** The topic graph of the catalog and these lessons' needs and encompassing links (core_14 rule 1); throws on a loop. */
export function lessonTopicGraph(catalog: Catalog, lessons: readonly Lesson[]): TopicGraph {
  return topicGraph(
    catalogTopicIds(catalog),
    lessons.map((l) => ({ topic: l.topic, needs: l.needs })),
    lessons.flatMap((l) => l.encompasses ?? []),
  );
}

/**
 * `AX-3 provisional:` where step items are asked: the right hand from middle C, the shown note and the answer both between
 * B3 and D5, so the student reads them on the treble staff with no more than one ledger line.
 */
const STEP_STARTS = { up: { low: 60, high: 72 }, down: { low: 62, high: 74 } } as const;
/**
 * `AX-3 provisional:` the major scales asked, one octave up from the tonic in the right hand (up to A5): C and the sharp
 * keys G, D, A and E, until the lesson on all twelve asks them all.
 */
const SCALE_TONICS = [60, 67, 62, 69, 64] as const;
/** The twelve major keys by their signs, five flats (D flat) to six sharps (F sharp), each tonic from D flat 4 to B4. */
const ALL_KEYS = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6] as const;
/** `AX-3 provisional:` the white keys an interval item lies between: middle C to A5, one hand on the treble staff. */
const INTERVAL_KEYS = Array.from({ length: 81 - 60 + 1 }, (_, i) => 60 + i).filter(isWhiteKey);
/** F5, the top line of the treble staff: the highest note an interval item asks to be read. */
const TREBLE_TOP = 77;

/** Every question a generator can ask. */
function questions(items: LessonItems): LessonItem[] {
  switch (items.kind) {
    case 'step': {
      const { low, high } = STEP_STARTS[items.direction];
      const by = (items.direction === 'up' ? 1 : -1) * items.semitones;
      const letter = (midi: number) => diatonicIndex(midiToSpelling(midi));
      return Array.from({ length: high - low + 1 }, (_, i) => low + i)
        // a whole step is a next letter: D sharp to F, which only a flat would write right, is not asked
        .filter((from) => items.semitones === 1 || Math.abs(letter(from + by) - letter(from)) === 1)
        .map((from) => ({ shown: [from], answer: [from + by] }));
    }
    case 'majorScale': {
      if (items.keys === 'all') {
        return ALL_KEYS.map((fifths) => {
          const written = scaleSpellings(fifths, 'major');
          const answer = written.map(spellingToMidi);
          return { shown: answer.slice(0, 1), answer, spelled: { shown: written.slice(0, 1), answer: written } };
        });
      }
      return SCALE_TONICS.map((tonic) => ({ shown: [tonic], answer: MAJOR_SCALE.map((s) => tonic + s) }));
    }
    case 'read':
      return items.of.map((phrase) => {
        const written = spelledNotes(phrase.notes);
        const notes = written.map(spellingToMidi);
        return { shown: notes, answer: notes, spelled: { shown: written, answer: written }, read: true, ...(phrase.fifths === undefined ? {} : { fifths: phrase.fifths }) };
      });
    case 'interval':
      return items.numbers.flatMap((number) => INTERVAL_KEYS.slice(0, INTERVAL_KEYS.length - (number - 1)).flatMap((low, i) => {
        const high = INTERVAL_KEYS[i + number - 1]!;
        // a tritone (F to B) is no plain fourth, nor its turning a plain fifth: left out until it has its lesson (F4)
        if (high - low === 6) return [];
        return [
          ...(items.direction === 'down' ? [] : [{ shown: [low], answer: [high], sign: `${number}${MARK.up}` }]),
          ...(items.direction === 'up' || high > TREBLE_TOP ? [] : [{ shown: [high], answer: [low], sign: `${number}${MARK.down}` }]),
        ];
      }));
  }
}

/** The lowest and highest key a generator can show or ask. */
export function itemsRange(items: LessonItems): { low: number; high: number } {
  const keys = questions(items).flatMap((q) => [...q.shown, ...q.answer]);
  return { low: Math.min(...keys), high: Math.max(...keys) };
}

/**
 * `count` items of a generator, drawn by `seed` (the same seed gives the same items), never the same shown notes twice in a
 * row; `after` is what the question just before them showed, if any.
 */
export function lessonItems(items: LessonItems, seed: string, count: number, after: readonly number[] | null = null): LessonItem[] {
  const random = Random.derive('lesson', seed);
  const all = questions(items);
  const key = (notes: readonly number[]) => notes.join(' ');
  const out: LessonItem[] = [];
  let previous = after === null ? null : key(after);
  for (let i = 0; i < count; i++) {
    const item = random.pick(all.filter((q) => key(q.shown) !== previous));
    previous = key(item.shown);
    out.push(item);
  }
  return out;
}
