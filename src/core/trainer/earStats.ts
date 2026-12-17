/**
 * What the ear trainer's record shows (ft_1_10.AC19): each note, each interval pooled over every first note, how the same
 * interval went from each first note, and the interval quiz by interval. Read from the practice record's items (`ear:`,
 * `eari:`, `eaq:`); pure, no DOM, no engine.
 */
import { itemTrouble, type ItemRow, type PracticeRecord } from './practiceRecord';
import { earItemOf, earPairOf, quizItemOf } from './trainerItems';

export interface EarNoteRow { midi: number; row: ItemRow }
export interface EarIntervalRow {
  /** Signed semitones. */
  semitones: number;
  /** The interval over every first note. Absent when only the pair items hold it. */
  row: ItemRow | null;
  /** The same interval from each first note, low to high. */
  byRoot: { midi: number; row: ItemRow }[];
  /** The quiz on this interval, when it was asked. */
  quiz: ItemRow | null;
}
export interface EarStats { notes: EarNoteRow[]; intervals: EarIntervalRow[] }

/** The ear record on the days from `since` (every day with null): notes by pitch, intervals by size (down before up). */
export function earStats(record: PracticeRecord, since: string | null = null): EarStats {
  const notes: EarNoteRow[] = [];
  const intervals = new Map<number, EarIntervalRow>();
  const at = (semitones: number): EarIntervalRow => {
    const held = intervals.get(semitones);
    if (held) return held;
    const made: EarIntervalRow = { semitones, row: null, byRoot: [], quiz: null };
    intervals.set(semitones, made);
    return made;
  };
  for (const row of itemTrouble(record, 'ear', since)) {
    const asked = earItemOf(row.item);
    if (asked === null) continue;
    if ('midi' in asked) notes.push({ midi: asked.midi, row });
    else at(asked.semitones).row = row;
  }
  for (const row of itemTrouble(record, 'eari', since)) {
    const pair = earPairOf(row.item);
    if (pair !== null) at(pair.semitones).byRoot.push({ midi: pair.midi, row });
  }
  for (const row of itemTrouble(record, 'eaq', since)) {
    const semitones = quizItemOf(row.item);
    if (semitones !== null) at(semitones).quiz = row;
  }
  const list = [...intervals.values()].sort((a, b) => a.semitones - b.semitones);
  for (const i of list) i.byRoot.sort((a, b) => a.midi - b.midi);
  return { notes: notes.sort((a, b) => a.midi - b.midi), intervals: list };
}
