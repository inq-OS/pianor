// Covers ft_1_51.AC1 (the record), AC2 (the ranking), AC3 (add and empty), AC4 (the drill's queue), AC5 (the schedule), AC11 (the first answer of a day).
import { describe, expect, it } from 'vitest';
import type { JudgeEvent } from '../judge/types';
import {
  addToDrill, createDrillQueue, PieceNoteTally, drillDue, emptyRecord, keepNoteAnswers, nextInDrill, NOTE_RULES, NoteTally, practiceRecordSchema,
  noteTrouble, type DrillQueue, type NoteAnswer, type PracticeRecord,
} from './noteDrill';
import { emptyKind, keepAnswers, RECORD_RULES, worstItems } from './practiceRecord';

const dayOf = (iso: string) => iso.slice(0, 10);
const T0 = '2000-01-10T10:00:00.000Z';
const later = (days: number, from = T0) => new Date(Date.parse(from) + days * 86_400_000).toISOString();

const answers = (midi: number, rights: number, misses: number, ms = 1000): NoteAnswer[] => [
  ...Array.from({ length: rights }, (): NoteAnswer => ({ midi, firstTry: true, latencyMs: ms })),
  ...Array.from({ length: misses }, (): NoteAnswer => ({ midi, firstTry: false })),
];

describe('the note record (ft_1_51.AC1)', () => {
  it('core_22.AC28 the answers so far can be read and stay to be kept', () => {
    const tally = new NoteTally();
    tally.show(60, 0);
    tally.right(true, 900);
    expect(tally.soFar).toEqual([{ midi: 60, firstTry: true, latencyMs: 900 }]);
    expect(tally.take()).toHaveLength(1);
    expect(tally.soFar).toEqual([]);
  });

  it('ft_1_51.AC1: a wrong first press is one miss however many wrong presses follow', () => {
    const tally = new NoteTally();
    tally.show(60, 0);
    tally.miss();
    tally.miss();
    tally.right(false, 3000);
    tally.show(62, 3000);
    tally.right(true, 3800);
    expect(tally.take()).toEqual([{ midi: 60, firstTry: false }, { midi: 62, firstTry: true, latencyMs: 800 }]);
    expect(tally.take()).toEqual([]);
  });

  it('ft_1_51.AC1: a right key pressed with the wrong one takes the miss back', () => {
    const tally = new NoteTally();
    tally.show(64, 100);
    tally.miss();
    tally.right(true, 600);
    expect(tally.take()).toEqual([{ midi: 64, firstTry: true, latencyMs: 500 }]);
  });

  it('ft_1_51.AC1: a note missed and left unanswered is kept as a miss', () => {
    const tally = new NoteTally();
    tally.show(65, 0);
    tally.miss();
    expect(tally.take()).toEqual([{ midi: 65, firstTry: false }]);
  });

  it('ft_1_51.AC1: asks, misses and the last answer times are kept per key', () => {
    const many = Array.from({ length: NOTE_RULES.timesKept + 3 }, (_, i) => ({ midi: 60, firstTry: true as const, latencyMs: 100 * (i + 1) }));
    const book = keepNoteAnswers(emptyRecord(), [...many, { midi: 60, firstTry: false }, { midi: 61, firstTry: false }], T0, dayOf);
    const day = '2000-01-10';
    expect(book.items['note:60']).toEqual({ days: { [day]: [many.length + 1, 1] }, times: many.slice(-NOTE_RULES.timesKept).map((a) => [day, a.latencyMs]), lates: [], cold: { [day]: [1, 100] } });
    expect(book.items['note:61']).toEqual({ days: { [day]: [1, 1] }, times: [], lates: [], cold: { [day]: [0, null] } });
    expect(practiceRecordSchema.parse(book)).toEqual(book);
  });

  it('ft_1_51.AC1: each day is counted on its own, and days older than daysKept are dropped when the record is written', () => {
    const first = keepNoteAnswers(emptyRecord(), [{ midi: 60, firstTry: false }], T0, dayOf);
    const second = keepNoteAnswers(first, [{ midi: 60, firstTry: true, latencyMs: 700 }], later(1), dayOf);
    expect(second.items['note:60']!.days).toEqual({ '2000-01-10': [1, 1], '2000-01-11': [1, 0] });
    const much = keepNoteAnswers(second, [{ midi: 62, firstTry: true, latencyMs: 700 }], later(NOTE_RULES.daysKept + 2), dayOf);
    expect(Object.keys(much.items)).toEqual(['note:62']);
  });
});

describe('the first answer of a day (ft_1_51.AC11)', () => {
  const once = (firstTry: boolean, latencyMs?: number) => ({ item: 'note:60', firstTry, ...(latencyMs === undefined ? {} : { latencyMs }) });

  it('ft_1_51.AC11 the first answer of each day is kept apart, right or missed, and later answers never change it', () => {
    let record = keepAnswers(emptyRecord(), [once(false), once(true, 500)], T0, dayOf);
    record = keepAnswers(record, [once(true, 400)], T0, dayOf);
    record = keepAnswers(record, [once(true, 900), once(false)], later(1), dayOf);
    expect(record.items['note:60']!.cold).toEqual({ '2000-01-10': [0, null], '2000-01-11': [1, 900] });
    expect(practiceRecordSchema.parse(record)).toEqual(record);
  });

  it('ft_1_51.AC11 a record kept before reads as it was, and a day that already had answers gets no first answer', () => {
    const old = { items: { 'note:60': { days: { '2000-01-10': [3, 1] as const }, times: [], lates: [] } }, drill: [] };
    expect(practiceRecordSchema.parse(old)).toEqual(old);
    expect(keepAnswers(old, [once(true)], T0, dayOf).items['note:60']!.cold).toBeUndefined();
    expect(keepAnswers(old, [once(true)], later(1), dayOf).items['note:60']!.cold).toEqual({ '2000-01-11': [1, null] });
  });

  it('ft_1_51.AC11 first answers older than the days kept go with their days', () => {
    const record = keepAnswers(keepAnswers(emptyRecord(), [once(true)], T0, dayOf), [once(true)], later(RECORD_RULES.daysKept + 1), dayOf);
    expect(Object.keys(record.items['note:60']!.cold!)).toHaveLength(1);
  });
});

describe('trouble (ft_1_51.AC2)', () => {
  const book = keepNoteAnswers(emptyRecord(), [
    ...answers(60, 10, 0, 1000), // read well
    ...answers(62, 10, 0, 3000), // right but slow
    ...answers(64, 5, 5, 1000), // half missed
    ...answers(65, 0, 4), // never right at once
    ...answers(67, 1, 1, 1000), // too few asks to rank
  ], T0, dayOf);

  it('ft_1_51.AC2: ranks by misses and slowness against the student\'s own median, worst first', () => {
    const rows = noteTrouble(book);
    expect(rows.map((r) => r.midi)).toEqual([65, 62, 64, 60, 67]);
    expect(rows[0]).toMatchObject({ midi: 65, asked: 4, missed: 4, missShare: 1, medianMs: null });
    expect(rows.find((r) => r.midi === 60)!.trouble).toBe(0);
  });

  it('ft_1_51.AC2: the last days only: a note missed long ago and read well since ranks by the days read', () => {
    const old = keepNoteAnswers(emptyRecord(), [...answers(60, 0, 5), ...answers(62, 5, 0)], T0, dayOf);
    const now = keepNoteAnswers(old, [...answers(60, 5, 0), ...answers(62, 3, 2)], later(20), dayOf);
    expect(noteTrouble(now).map((r) => r.midi)).toEqual([60, 62]);
    const since = dayOf(later(14));
    expect(noteTrouble(now, since).map((r) => [r.midi, r.asked, r.missed])).toEqual([[62, 5, 2], [60, 5, 0]]);
    expect(worstItems(now, 'note', 8, since)).toEqual(['note:62']);
  });

  it('ft_1_51.AC2: a note asked fewer than minAsked times is listed but not ranked', () => {
    expect(noteTrouble(book).find((r) => r.midi === 67)!.trouble).toBeNull();
  });

  it('ft_1_51.AC3: the worst notes not in the drill, and none read without trouble', () => {
    expect(worstItems(book, 'note', 2)).toEqual(['note:65', 'note:62']);
    const drilled = addToDrill(book, [65], T0);
    expect(worstItems(drilled, 'note', 10)).toEqual(['note:62', 'note:64']);
  });
});

describe('the drill deck (ft_1_51.AC3, AC5)', () => {
  it('ft_1_51.AC3: add puts new cards in, due at once; a card held keeps its schedule; empty takes them out and keeps the record', () => {
    const book = keepNoteAnswers(emptyRecord(), answers(60, 3, 3), T0, dayOf);
    const one = addToDrill(book, [60, 62], T0);
    expect(one.drill.map((c) => [c.item, c.fsrs.due, c.fsrs.reps])).toEqual([['note:60', T0, 0], ['note:62', T0, 0]]);
    const reviewed = keepNoteAnswers(one, [{ midi: 60, firstTry: true, latencyMs: 900 }], T0, dayOf, { drill: true });
    expect(addToDrill(reviewed, [60], later(1)).drill.find((c) => c.item === 'note:60')).toEqual(reviewed.drill.find((c) => c.item === 'note:60'));
    const emptied = emptyKind(reviewed, 'note');
    expect(emptied.drill).toEqual([]);
    expect(emptied.items).toEqual(reviewed.items);
  });

  it('ft_1_51.AC5: a due card\'s first answer of the day reschedules it; a second one that day does not', () => {
    const book = addToDrill(emptyRecord(), [60], T0);
    const first = keepNoteAnswers(book, [{ midi: 60, firstTry: true, latencyMs: 900 }], T0, dayOf, { drill: true });
    const card = first.drill[0]!;
    expect(card.fsrs.reps).toBe(1);
    expect(Date.parse(card.fsrs.due)).toBeGreaterThan(Date.parse(T0));
    const second = keepNoteAnswers(first, [{ midi: 60, firstTry: false }], later(0.01), dayOf, { drill: true });
    expect(second.drill[0]).toEqual(card);
  });

  it('ft_1_51.AC5: a wrong first answer is rated again and comes back sooner than a right one', () => {
    const book = addToDrill(emptyRecord(), [60, 62], T0);
    const kept = keepNoteAnswers(book, [{ midi: 60, firstTry: false }, { midi: 62, firstTry: true, latencyMs: 900 }], T0, dayOf, { drill: true });
    const [missed, right] = kept.drill;
    expect(Date.parse(missed!.fsrs.due)).toBeLessThan(Date.parse(right!.fsrs.due));
    expect(missed!.fsrs.lapses + missed!.fsrs.reps).toBeGreaterThan(0);
  });

  it('ft_1_51.AC5: an answer to a card not due changes no schedule, but counts in the record', () => {
    const book = keepNoteAnswers(addToDrill(emptyRecord(), [60], T0), [{ midi: 60, firstTry: true, latencyMs: 900 }], T0, dayOf, { drill: true });
    const next = keepNoteAnswers(book, [{ midi: 60, firstTry: false }], later(1), dayOf, { drill: true });
    expect(next.drill).toEqual(book.drill);
    expect(noteTrouble(next).find((r) => r.midi === 60)).toMatchObject({ asked: 2, missed: 1 });
  });

  it('ft_1_51.AC5: answers in the plain trainer review no card', () => {
    const book = addToDrill(emptyRecord(), [60], T0);
    expect(keepNoteAnswers(book, [{ midi: 60, firstTry: true, latencyMs: 900 }], T0, dayOf).drill).toEqual(book.drill);
  });

  it('counts the cards due today', () => {
    const book: PracticeRecord = keepNoteAnswers(addToDrill(emptyRecord(), [60, 62, 64], T0), [{ midi: 60, firstTry: true, latencyMs: 900 }], T0, dayOf, { drill: true });
    expect(drillDue(book, T0, dayOf)).toBe(2);
  });
});

describe('the drill queue (ft_1_51.AC4)', () => {
  it('ft_1_51.AC4: due cards first, most overdue first, then the weakest, up to drillSize', () => {
    let book = addToDrill(emptyRecord(), [64], T0);
    book = addToDrill(book, [60], later(-2));
    book = addToDrill(book, [62], later(-1));
    // none reviewed yet: all due, the one added first is the most overdue
    expect(createDrillQueue(book, T0, dayOf).queue).toEqual([60, 62, 64]);
    // 60 reviewed today is no longer due: it comes after the due ones, as the weakest
    const reviewed = keepNoteAnswers(book, [{ midi: 60, firstTry: true, latencyMs: 900 }], T0, dayOf, { drill: true });
    expect(createDrillQueue(reviewed, T0, dayOf).queue).toEqual([62, 64, 60]);
    const many = addToDrill(emptyRecord(), Array.from({ length: 20 }, (_, i) => 48 + i), T0);
    expect(createDrillQueue(many, T0, dayOf).queue).toHaveLength(NOTE_RULES.drillSize);
  });

  it('ft_1_51.AC4: a note named right at once leaves; a missed one comes back returnGap notes later', () => {
    const start = { queue: [60, 62, 64, 65, 67], returns: {} };
    expect(nextInDrill(start, true).queue).toEqual([62, 64, 65, 67]);
    const after = nextInDrill(start, false);
    expect(after.queue).toEqual([62, 64, 65, 60, 67]);
    expect(after.returns).toEqual({ 60: 1 });
  });

  it('ft_1_51.AC4: a missed note comes back at most maxReturns times, then the drill moves on', () => {
    let drill: DrillQueue = { queue: [60], returns: {} };
    for (let i = 0; i < NOTE_RULES.maxReturns; i++) {
      drill = nextInDrill(drill, false);
      expect(drill.queue).toEqual([60]);
    }
    expect(nextInDrill(drill, false).queue).toEqual([]);
  });
});

const hints = { noteNames: false, fingers: false };
const right = (stepIndex: number, midi: number, firstTry = true, intervalErrorMs: number | null = 0, noteNames = false): JudgeEvent => ({
  type: 'NoteJudged', v: 2, timeMs: 0, verdict: 'correct', midi, noteIndex: stepIndex, stepIndex, bar: 1, firstTry, intervalErrorMs, hints: { ...hints, noteNames },
});
const wrong = (stepIndex: number, midi: number, expectedMidi: number): JudgeEvent => ({
  type: 'NoteJudged', v: 2, timeMs: 0, verdict: 'wrong', midi, expectedMidi, reason: 'wrong-letter', direction: 'higher', stepIndex, bar: 1, hints,
});

describe('notes from played pieces (ft_1_51.AC1)', () => {
  it('ft_1_51.AC1: each awaited note is asked once a pass: a wrong press misses the note it was nearest, a right first press keeps how late it came', () => {
    const tally = new PieceNoteTally();
    for (const e of [right(0, 60, true, null), wrong(1, 64, 62), wrong(1, 65, 62), right(1, 62, false), right(2, 64, true, 240), right(3, 65, true, -80)]) tally.judged(e);
    expect(tally.take()).toEqual([
      { midi: 60, firstTry: true },
      { midi: 62, firstTry: false },
      { midi: 64, firstTry: true, lateMs: 240 },
      { midi: 65, firstTry: true, lateMs: 0 },
    ]);
  });

  it('ft_1_51.AC1: a chord\'s notes are asked each; a Tempo note that ran out is a miss; a note read off its shown name is not kept', () => {
    const tally = new PieceNoteTally();
    tally.judged(right(0, 60));
    tally.judged(right(0, 64, true, null));
    tally.judged({ type: 'NoteMissed', v: 2, timeMs: 0, midi: 67, noteIndex: 2, stepIndex: 1, bar: 1, hints });
    tally.judged(right(2, 69, true, 0, true));
    expect(tally.take().map((a) => [a.midi, a.firstTry])).toEqual([[60, true], [64, true], [67, false]]);
  });

  it('ft_1_61.AC27: a right key that was lit was shown, not read: the note is a miss', () => {
    const tally = new PieceNoteTally();
    tally.judged(right(0, 60, true, 0), true);
    tally.judged(right(1, 62, true, 0));
    expect(tally.take().map((a) => [a.midi, a.firstTry])).toEqual([[60, false], [62, true]]);
  });

  it('ft_1_51.AC1: a wrong press nearest another note of the step is not this note\'s miss', () => {
    const tally = new PieceNoteTally();
    for (const e of [wrong(0, 74, 72), right(0, 72, false), right(0, 48, false)]) tally.judged(e);
    expect(tally.take().map((a) => [a.midi, a.firstTry])).toEqual([[72, false], [48, true]]);
  });

  it('ft_1_51.AC1: a new pass asks every note again', () => {
    const tally = new PieceNoteTally();
    for (const e of [right(0, 60), right(1, 62), right(0, 60), right(1, 62)]) tally.judged(e);
    expect(tally.take()).toHaveLength(4);
  });

  it('ft_1_51.AC2: a note that comes late in pieces ranks above one on time', () => {
    const book = keepNoteAnswers(emptyRecord(), [
      ...Array.from({ length: 5 }, (): NoteAnswer => ({ midi: 60, firstTry: true, lateMs: 0 })),
      ...Array.from({ length: 5 }, (): NoteAnswer => ({ midi: 62, firstTry: true, lateMs: 0 })),
      ...Array.from({ length: 5 }, (): NoteAnswer => ({ midi: 65, firstTry: true, lateMs: 900 })),
    ], T0, dayOf);
    const rows = noteTrouble(book);
    expect(rows[0]).toMatchObject({ midi: 65, lateMs: 900 });
    expect(rows[0]!.trouble).toBeCloseTo(0.9);
  });
});
