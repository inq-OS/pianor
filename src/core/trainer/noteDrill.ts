/**
 * Problem notes and the note drill (ft_1_51). The note trainer and played pieces keep each note's asks and first-try misses per
 * day, its answer times and lateness (rule 1, `NoteTally`, `PieceNoteTally`, `keepNoteAnswers`); the notes are ranked by
 * trouble over all days or the last few (rule 2, `noteTrouble`); the worst go into a drill of cards on core_15's FSRS schedule
 * (rule 4, `addToDrill`), asked by the trainer as a queue in which a missed note comes back a few notes later (rule 5,
 * `createDrillQueue`, `nextInDrill`). Kept in the knowledge document as the optional field `record`, whose items are keyed by
 * kind (`note:65`), so chords and the rest come by the same shape. Time is the caller's (ISO strings, ms). Pure: no DOM, no engine.
 */
import type { JudgeEvent } from '../judge/types';
import type { ItemAnswer, NoteAnswer, PracticeRecord } from './noteBook';
import {
  addItems, createQueue, drillItems, dueCount, emptyKind, itemTrouble, keepAnswers, RECORD_RULES, worstItems,
  type DrillQueue, type ItemRow,
} from './practiceRecord';

export { emptyRecord, nextInDrill, type DrillQueue } from './practiceRecord';

export { practiceRecordSchema, type ItemAnswer, type NoteAnswer, type PracticeRecord } from './noteBook';

/** The record's rules, the same for every kind (`RECORD_RULES`). */
export const NOTE_RULES = RECORD_RULES;

/** A note's item key: `note:` and its MIDI number. */
export const noteItem = (midi: number): string => `note:${midi}`;
/** The MIDI number of a note's item key; null for an item of another kind. */
export function itemMidi(item: string): number | null {
  const m = /^note:(\d{1,3})$/u.exec(item);
  return m ? Number(m[1]) : null;
}

/**
 * The answers of one round, as the screen sees them (ft_1_51.AC1): a note shown, a wrong press (one miss per showing), a right
 * key (its time from the showing when right at once; `firstTry` true after a miss takes the miss back, ft_0_17.AC8). Never saved.
 */
export class NoteTally {
  private shown: { midi: number; atMs: number; missed: boolean } | null = null;
  private answers: NoteAnswer[] = [];

  show(midi: number, atMs: number): void {
    this.shown = { midi, atMs, missed: false };
  }

  /** How long the shown note has been waiting (ms), for its pay (ft_0_10.AC11); null with none shown. */
  waited(atMs: number): number | null {
    return this.shown && atMs - this.shown.atMs;
  }

  miss(): void {
    const s = this.shown;
    if (!s || s.missed) return;
    s.missed = true;
    this.answers.push({ midi: s.midi, firstTry: false });
  }

  right(firstTry: boolean, atMs: number): void {
    const s = this.shown;
    if (!s) return;
    if (firstTry) {
      if (s.missed) this.answers.pop();
      this.answers.push({ midi: s.midi, firstTry: true, latencyMs: Math.max(0, Math.round(atMs - s.atMs)) });
    }
    this.shown = null;
  }

  /** The answers so far, left in. */
  get soFar(): readonly NoteAnswer[] {
    return this.answers;
  }

  /** The answers so far, taken out (each kept once). */
  take(): NoteAnswer[] {
    const taken = this.answers;
    this.answers = [];
    return taken;
  }
}

/**
 * The answers of played pieces (ft_1_51 rule 1), from the judge's events of any run (practice, learning, a character's
 * phrases, first sight): each awaited note of a step is asked once a pass; a wrong press is a miss of the note it was closest
 * to, a right first press keeps how late it came (`intervalErrorMs`, 0 when on time or early), a Tempo note that ran out is a
 * miss. A note played with its name shown on the staff is not reading and is not kept (AX-0). Never saved.
 */
export class PieceNoteTally {
  /** The notes of the pass already answered, `step:midi`; a step lower than the last starts a new pass. */
  private seen = new Set<string>();
  private lastStep = -1;
  private answers: NoteAnswer[] = [];

  /** One judge event; other kinds are passed over. `lit`: the awaited keys were lit (ft_1_61 rule 20), so a right one was shown, not read: a miss. */
  judged(event: JudgeEvent, lit = false): void {
    if (event.type === 'PieceCompleted') {
      this.newPass();
      return;
    }
    if (event.type !== 'NoteJudged' && event.type !== 'NoteMissed') return;
    if (event.stepIndex < this.lastStep) this.newPass();
    this.lastStep = event.stepIndex;
    if (event.hints.noteNames) return;
    const midi = event.type === 'NoteJudged' && event.verdict === 'wrong' ? event.expectedMidi : event.midi;
    const key = `${event.stepIndex}:${midi}`;
    if (this.seen.has(key)) return;
    this.seen.add(key);
    // the judge's firstTry is the whole step's: a wrong press was already this note's miss when it was nearest this note,
    // and another note's when not, so a right press here is right
    if (event.type === 'NoteJudged' && event.verdict === 'correct' && !lit) {
      const late = event.intervalErrorMs;
      this.answers.push(late === null ? { midi, firstTry: true } : { midi, firstTry: true, lateMs: Math.max(0, Math.round(late)) });
    } else this.answers.push({ midi, firstTry: false });
  }

  /** A new pass (the run started over): every note may be asked again. */
  newPass(): void {
    this.seen = new Set();
    this.lastStep = -1;
  }

  /** The answers so far, taken out (each kept once). */
  take(): NoteAnswer[] {
    const taken = this.answers;
    this.answers = [];
    return taken;
  }
}

/** A note answer as an item answer. */
export const noteAnswerItem = ({ midi, ...rest }: NoteAnswer): ItemAnswer => ({ item: noteItem(midi), ...rest });

/** The note answers added to the record (`keepAnswers`, rule 1, ft_1_51.AC5). */
export function keepNoteAnswers(record: PracticeRecord, answers: readonly NoteAnswer[], at: string, dayOf: (iso: string) => string, options: { drill?: boolean } = {}): PracticeRecord {
  return keepAnswers(record, answers.map(noteAnswerItem), at, dayOf, options);
}

/** One line of the Notes page: a note's record in the days read, and its trouble (null: asked too few times to rank). */
export interface NoteRow extends Omit<ItemRow, 'item'> {
  readonly midi: number;
}

const byMidi = (a: string, b: string) => itemMidi(a)! - itemMidi(b)!;

/** Every note asked on the days from `since`, worst first (`itemTrouble`, rule 2, ft_1_51.AC2); ties low note first. */
export function noteTrouble(record: PracticeRecord, since: string | null = null): NoteRow[] {
  return itemTrouble(record, 'note', since, byMidi).map(({ item, ...row }) => ({ midi: itemMidi(item)!, ...row }));
}

/** The `count` worst notes with some trouble, on the days from `since`, that are not in the drill yet: what Add puts in (rule 3). */
export function worstNotes(record: PracticeRecord, count: number = NOTE_RULES.drillAdd, since: string | null = null): number[] {
  return worstItems(record, 'note', count, since, byMidi).map((i) => itemMidi(i)!);
}

/** The notes added to the drill, each first due at `at`; a note held already keeps its schedule (ft_1_51.AC3). */
export const addToDrill = (record: PracticeRecord, midis: readonly number[], at: string): PracticeRecord => addItems(record, midis.map(noteItem), at);

/** Every note card out of the drill; the record and other kinds' cards stay (ft_1_51.AC3). */
export const emptyDrill = (record: PracticeRecord): PracticeRecord => emptyKind(record, 'note');

/** The drill's notes, in the order they were added. */
export const drillNotes = (record: PracticeRecord): number[] => drillItems(record, 'note').map((i) => itemMidi(i)!);

/** How many of the drill's note cards are due on `now`'s day. */
export const drillDue = (record: PracticeRecord, now: string, dayOf: (iso: string) => string): number => dueCount(record, 'note', now, dayOf);

/** A new note drill (`createQueue`, rule 5, ft_1_51.AC4). */
export function createDrillQueue(record: PracticeRecord, now: string, dayOf: (iso: string) => string): DrillQueue {
  const { queue, returns } = createQueue(record, 'note', now, dayOf);
  return { queue: queue.map((i) => itemMidi(i)!), returns };
}
