/**
 * Problem notes and the note drill (ft_1_51). The note trainer and played pieces keep each note's asks and first-try misses per
 * day, its answer times and lateness (rule 1, `NoteTally`, `PieceNoteTally`, `keepNoteAnswers`); the notes are ranked by
 * trouble over all days or the last few (rule 2, `noteTrouble`); the worst go into a drill of cards on core_15's FSRS schedule
 * (rule 4, `addToDrill`), asked by the trainer as a queue in which a missed note comes back a few notes later (rule 5,
 * `createDrillQueue`, `nextInDrill`). Kept in the knowledge document as the optional field `record`, whose items are keyed by
 * kind (`note:65`), so chords and the rest come by the same shape. Time is the caller's (ISO strings, ms). Pure: no DOM, no engine.
 */
import { median } from '../median';
import { rateAnswer } from '../recall/recall';
import { newSchedule, nextSchedule, retrievability } from '../recall/fsrs';
import type { JudgeEvent } from '../judge/types';
import type { DayTime, DrillCard, ItemStat, NoteAnswer, PracticeRecord } from './noteBook';

export { practiceRecordSchema, type DrillCard, type ItemStat, type NoteAnswer, type PracticeRecord } from './noteBook';

/** `AX-3 provisional:` every number (ft_1_51 rule 6; TODO(R2) in ft_1_51). */
export const NOTE_RULES = {
  /** The answer times kept per note: its last names read right at once, and its last lateness in pieces. */
  timesKept: 9,
  /** The days a record keeps; older days are dropped when the record is written. */
  daysKept: 120,
  /** A note is ranked once it was asked this many times (in the days read). */
  minAsked: 3,
  /** The weight of slowness (how many times the student's median, less one) against the miss share. */
  slowWeight: 0.5,
  /** In played pieces: coming this many ms later than the student's usual counts as slow as twice the usual answer time. */
  lateScaleMs: 500,
  /** Add puts this many of the worst notes into the drill. */
  drillAdd: 8,
  /** A drill asks at most this many cards: the due ones first, then the weakest. */
  drillSize: 12,
  /** A missed note comes back after this many other notes. */
  returnGap: 3,
  /** A missed note comes back at most this many times in one drill. */
  maxReturns: 3,
  /** The recall FSRS aims at, and the rating's factors: core_15's (`content/curriculum/recall.json`). */
  retention: 0.9,
  rating: { hardAbove: 2, easyBelow: 0.5 },
} as const;

/** The days the Notes page offers: the last 7, the last 30, or every day kept (null). */
export const NOTE_WINDOWS = [7, 30, null] as const;
export type NoteWindow = (typeof NOTE_WINDOWS)[number];

/** A note's item key: `note:` and its MIDI number. */
export const noteItem = (midi: number): string => `note:${midi}`;
/** The MIDI number of a note's item key; null for an item of another kind. */
export function itemMidi(item: string): number | null {
  const m = /^note:(\d{1,3})$/u.exec(item);
  return m ? Number(m[1]) : null;
}

export const emptyRecord = (): PracticeRecord => ({ items: {}, drill: [] });

/** The day `days` before `day` (both `YYYY-MM-DD`). */
export function daysBefore(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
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

  /** One judge event; other kinds are passed over. */
  judged(event: JudgeEvent): void {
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
    if (event.type === 'NoteJudged' && event.verdict === 'correct' && event.firstTry) {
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

/** An item's asks and misses on the days from `since` (every day with null). */
function counted(s: ItemStat, since: string | null): { asked: number; missed: number } {
  let asked = 0;
  let missed = 0;
  for (const [d, [a, m]] of Object.entries(s.days)) {
    if (since !== null && d < since) continue;
    asked += a;
    missed += m;
  }
  return { asked, missed };
}

const within = (list: readonly DayTime[], since: string | null): number[] => list.filter(([d]) => since === null || d >= since).map(([, ms]) => ms);
const noteStats = (record: PracticeRecord): [number, ItemStat][] =>
  Object.entries(record.items).flatMap(([key, s]) => {
    const midi = itemMidi(key);
    return midi === null ? [] : [[midi, s] as [number, ItemStat]];
  });
const medianOf = (values: readonly (number | null)[]): number | null => median(values.filter((m): m is number => m !== null));

/** The student's own answer time in the trainer: the median of the notes' medians; null before any note was named right at once. */
export function studentMedian(record: PracticeRecord, since: string | null = null): number | null {
  return medianOf(noteStats(record).map(([, s]) => median(within(s.times, since))));
}

const notCard = (c: DrillCard) => itemMidi(c.item) === null;
const noteCards = (record: PracticeRecord): DrillCard[] => record.drill.filter((c) => !notCard(c));

/** Whether `iso`'s day is on or before `now`'s day. */
const dueBy = (iso: string, now: string, dayOf: (iso: string) => string) => dayOf(iso) <= dayOf(now);

/**
 * The answers added to the record on `at`'s day (rule 1); days older than `daysKept` are dropped. With `drill`, each drill
 * card's first answer here is its review when the card is due on `at`'s day and was not reviewed that day (rule 4,
 * ft_1_51.AC5), rated by core_15 rule 3 against the student's median.
 */
export function keepNoteAnswers(record: PracticeRecord, answers: readonly NoteAnswer[], at: string, dayOf: (iso: string) => string, options: { drill?: boolean } = {}): PracticeRecord {
  if (answers.length === 0) return record;
  const today = dayOf(at);
  const oldest = daysBefore(today, NOTE_RULES.daysKept);
  const before = studentMedian(record);
  const items: Record<string, ItemStat> = {};
  // every item's old days dropped, so the record stays small
  for (const [key, s] of Object.entries(record.items)) {
    const days = Object.fromEntries(Object.entries(s.days).filter(([d]) => d >= oldest));
    if (Object.keys(days).length > 0) items[key] = { days, times: s.times.filter(([d]) => d >= oldest), lates: s.lates.filter(([d]) => d >= oldest) };
  }
  for (const a of answers) {
    const key = noteItem(a.midi);
    const s = items[key] ?? { days: {}, times: [], lates: [] };
    const [asked, missed] = s.days[today] ?? [0, 0];
    items[key] = {
      days: { ...s.days, [today]: [asked + 1, missed + (a.firstTry ? 0 : 1)] },
      times: a.firstTry && a.latencyMs !== undefined ? [...s.times, [today, a.latencyMs] as const].slice(-NOTE_RULES.timesKept) : s.times,
      lates: a.firstTry && a.lateMs !== undefined ? [...s.lates, [today, a.lateMs] as const].slice(-NOTE_RULES.timesKept) : s.lates,
    };
  }
  let drill = record.drill;
  if (options.drill) {
    const seen = new Set<number>();
    const firsts = answers.filter((a) => !seen.has(a.midi) && seen.add(a.midi));
    drill = drill.map((card) => {
      const a = firsts.find((x) => noteItem(x.midi) === card.item);
      if (!a || !dueBy(card.fsrs.due, at, dayOf) || (card.fsrs.last !== undefined && dayOf(card.fsrs.last) === today)) return card;
      const rating = rateAnswer({ firstTry: a.firstTry, hint: false, latencyMs: a.latencyMs ?? 0 }, a.latencyMs === undefined ? null : before, NOTE_RULES.rating);
      return { ...card, fsrs: nextSchedule(card.fsrs, rating, at, NOTE_RULES.retention) };
    });
  }
  return { items, drill };
}

/** One line of the Notes page: a note's record in the days read, and its trouble (null: asked too few times to rank). */
export interface NoteRow {
  readonly midi: number;
  readonly asked: number;
  readonly missed: number;
  readonly missShare: number;
  /** The median answer time in the trainer (ms); null with none. */
  readonly medianMs: number | null;
  /** The median lateness in played pieces (ms); null with none. */
  readonly lateMs: number | null;
  readonly trouble: number | null;
}

/**
 * Every note asked on the days from `since` (every day kept with null), worst first (rule 2, ft_1_51.AC2): the ranked ones by
 * trouble, the miss share plus `slowWeight` times its slowness: in the trainer how many times the student's median answer
 * time, less one; in played pieces how much later than the student's median lateness, in `lateScaleMs`; the larger of the
 * two. A note never right at once counts as twice as slow. Then the unranked by asks. Ties by key, low first.
 */
export function noteTrouble(record: PracticeRecord, since: string | null = null): NoteRow[] {
  const own = studentMedian(record, since);
  const ownLate = medianOf(noteStats(record).map(([, s]) => median(within(s.lates, since)))) ?? 0;
  const rows = noteStats(record).flatMap(([midi, s]): NoteRow[] => {
    const { asked, missed } = counted(s, since);
    if (asked === 0) return [];
    const m = median(within(s.times, since));
    const late = median(within(s.lates, since));
    const missShare = missed / asked;
    const trainerSlow = m === null || own === null || own === 0 ? 0 : m / own - 1;
    const pieceSlow = late === null ? 0 : (late - ownLate) / NOTE_RULES.lateScaleMs;
    const slow = missed === asked ? 1 : Math.max(0, trainerSlow, pieceSlow);
    const trouble = asked < NOTE_RULES.minAsked ? null : missShare + NOTE_RULES.slowWeight * slow;
    return [{ midi, asked, missed, missShare, medianMs: m, lateMs: late, trouble }];
  });
  return rows.sort((a, b) => {
    if (a.trouble !== null && b.trouble !== null) return b.trouble - a.trouble || a.midi - b.midi;
    if (a.trouble !== null) return -1;
    if (b.trouble !== null) return 1;
    return b.asked - a.asked || a.midi - b.midi;
  });
}

/** The `count` worst notes with some trouble, on the days from `since`, that are not in the drill yet: what Add puts in (rule 3). */
export function worstNotes(record: PracticeRecord, count: number = NOTE_RULES.drillAdd, since: string | null = null): number[] {
  const held = new Set(record.drill.map((c) => c.item));
  return noteTrouble(record, since).filter((r) => r.trouble !== null && r.trouble > 0 && !held.has(noteItem(r.midi))).slice(0, count).map((r) => r.midi);
}

/** The notes added to the drill, each first due at `at`; a note held already keeps its schedule (ft_1_51.AC3). */
export function addToDrill(record: PracticeRecord, midis: readonly number[], at: string): PracticeRecord {
  const held = new Set(record.drill.map((c) => c.item));
  const added = [...new Set(midis)].filter((m) => !held.has(noteItem(m))).map((m): DrillCard => ({ item: noteItem(m), fsrs: newSchedule(at) }));
  return added.length === 0 ? record : { ...record, drill: [...record.drill, ...added] };
}

/** Every note card out of the drill; the record and other kinds' cards stay (ft_1_51.AC3). */
export function emptyDrill(record: PracticeRecord): PracticeRecord {
  return { ...record, drill: record.drill.filter(notCard) };
}

/** The drill's notes, in the order they were added. */
export function drillNotes(record: PracticeRecord): number[] {
  return noteCards(record).map((c) => itemMidi(c.item)!);
}

/** How many of the drill's note cards are due on `now`'s day. */
export function drillDue(record: PracticeRecord, now: string, dayOf: (iso: string) => string): number {
  return noteCards(record).filter((c) => dueBy(c.fsrs.due, now, dayOf)).length;
}

/**
 * A new drill (rule 5, ft_1_51.AC4): the due note cards, most overdue first, then the cards with the weakest recall, up to
 * `drillSize`. Empty when the drill holds no note.
 */
export function createDrillQueue(record: PracticeRecord, now: string, dayOf: (iso: string) => string): DrillQueue {
  const cards = noteCards(record);
  const due = cards.filter((c) => dueBy(c.fsrs.due, now, dayOf)).sort((a, b) => Date.parse(a.fsrs.due) - Date.parse(b.fsrs.due));
  const rest = cards.filter((c) => !dueBy(c.fsrs.due, now, dayOf)).sort((a, b) => retrievability(a.fsrs, now) - retrievability(b.fsrs, now));
  return { queue: [...due, ...rest].slice(0, NOTE_RULES.drillSize).map((c) => itemMidi(c.item)!), returns: {} };
}

/** A drill being played: the notes still to name, the head shown now, and how often each missed note came back. */
export interface DrillQueue {
  readonly queue: readonly number[];
  readonly returns: Readonly<Record<string, number>>;
}

/** The drill after its head was named: right at once, it leaves; missed, it comes back `returnGap` notes later, at most `maxReturns` times. */
export function nextInDrill(drill: DrillQueue, firstTry: boolean): DrillQueue {
  const [head, ...rest] = drill.queue;
  if (head === undefined) return drill;
  const back = drill.returns[String(head)] ?? 0;
  if (firstTry || back >= NOTE_RULES.maxReturns) return { ...drill, queue: rest };
  const at = Math.min(NOTE_RULES.returnGap, rest.length);
  return { queue: [...rest.slice(0, at), head, ...rest.slice(at)], returns: { ...drill.returns, [String(head)]: back + 1 } };
}
