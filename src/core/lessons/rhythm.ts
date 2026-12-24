/**
 * Rhythm in a lesson (ft_1_39 slice 4): bars of 4/4 written as text, "4 4 2 | r4 4 2." (1, 2, 4, 8, 16 a whole note to a sixteenth, a dot
 * after it, `r` before a rest, `~` after a note tied to the next), and the questions they make for the rhythm trainer's own judge
 * (`RhythmRun`, ft_1_78). A bar is asked whole and answered whole. Pure: no DOM, no engine. Never saved.
 */
import { PPQ } from '../chart/time';
import { askBar, barChart, isStruck, TAP_MIDI, type RhythmBar, type RhythmLength, type RhythmQuestion } from '../rhythm';
import { Random } from '../random';
import { cellIdOf } from '../templates';
import type { LessonItem } from './lesson';

const BAR = 4 * PPQ;
const TOKEN = /^(r?)(16|8|4|2|1)(\.?)(~?)$/;

/** The bars of a rhythm as written; throws, naming it, for a length it does not know, a bar that is not four beats, or one with nothing to strike. */
export function parseRhythm(text: string): RhythmLength[][] {
  return text.split('|').map((part) => {
    const lengths = part.trim().split(/\s+/).map((token): RhythmLength => {
      const [, rest, value, dot, tie] = TOKEN.exec(token) ?? [];
      if (value === undefined || (rest && tie)) throw new Error(`rhythm "${text}": ${token || 'an empty bar'} is no length`);
      return { ticks: (BAR / Number(value)) * (dot ? 1.5 : 1), rest: rest === 'r', ...(tie ? { tie: true as const } : {}) };
    });
    if (lengths.reduce((sum, l) => sum + l.ticks, 0) !== BAR) throw new Error(`rhythm "${text}": the bar${part.trimEnd()} is not four beats`);
    if (lengths.at(-1)!.tie || !lengths.some((_, i) => isStruck(lengths, i))) throw new Error(`rhythm "${text}": the bar${part.trimEnd()} cannot be asked`);
    return lengths;
  });
}

/** Whether a text is a rhythm `parseRhythm` reads. */
export function isRhythm(text: string): boolean {
  try {
    return parseRhythm(text).length > 0;
  } catch {
    return false;
  }
}

/** How many keys a bar asks: a rest none, a tie one for both its notes. */
export const strikesIn = (lengths: readonly RhythmLength[]): number => lengths.filter((_, i) => isStruck(lengths, i)).length;

/** Whether a rhythm has a key for each of `notes`, no more and no fewer: a teacher may have changed the notes and not the rhythm. */
export const strikes = (text: string, notes: readonly number[]): boolean => parseRhythm(text).reduce((sum, bar) => sum + strikesIn(bar), 0) === notes.length;

/** A rhythm's bars as items, one each: `notes` in turn on their staff to be played with the bar's lengths, or with none the bar tapped on any key. */
export function rhythmItems(text: string, notes: readonly number[] | null = null): LessonItem[] {
  let at = 0;
  return parseRhythm(text).map((lengths) => {
    const count = strikesIn(lengths);
    const keys = notes ? notes.slice(at, at + count) : Array.from({ length: count }, () => TAP_MIDI);
    at += count;
    return { shown: keys, answer: keys, rhythm: { lengths, tapped: notes === null } };
  });
}

/** The question an item asks at `bpm`, for the rhythm trainer's judge and its picture: heard first (`hear`), tapped, or played with its notes. */
export function rhythmQuestion(item: LessonItem, bpm: number, heard = false): RhythmQuestion {
  const { lengths, tapped } = item.rhythm!;
  const meter = { num: 4, den: 4 }, bar: RhythmBar = { id: cellIdOf(meter, lengths), meter, lengths, level: 1, weight: 1 };
  if (tapped || heard) return askBar(heard ? 'hear' : 'read', bar, 'RH', bpm, [], Random.derive('lesson', bar.id));
  return { step: 'play', bar, hand: 'RH', chart: barChart(bar, 'RH', bpm, item.answer) };
}
