/**
 * Time to the right key (ft_1_61 rule 3): in a Wait-mode run, how long each awaited note took from being awaited to its
 * right key, kept in the practice record under its own kind `reach` (`reach:60`), apart from the note trainer's reading
 * times (`note:60`), so the note drill's ranking is untouched. A note played right at once keeps its time; a wrong key first
 * makes it a miss with no time. A chord, and a note shown with its name, are not kept (AX-3 provisional: a chord's keys come
 * one by one). Time is the caller's clock (ms). Pure: the practice screen feeds it and hands `take` to the record.
 */
import type { JudgeEvent } from '../judge/types';
import { median } from '../median';
import type { ItemAnswer, PracticeRecord } from './noteBook';

/** A note's reach item: `reach:` and its MIDI number. */
export const reachItem = (midi: number): string => `reach:${midi}`;

/** Each note's middle time to its right key (ms) from the record, the slowest first; a note never right at once has none and is left out (ft_1_61 rule 20). */
export function reachTimes(record: PracticeRecord): { readonly midi: number; readonly medianMs: number }[] {
  return Object.entries(record.items).flatMap(([item, stat]) => {
    const midi = /^reach:(\d{1,3})$/u.exec(item)?.[1];
    const medianMs = midi === undefined ? null : median(stat.times.map(([, ms]) => ms));
    return medianMs === null ? [] : [{ midi: Number(midi), medianMs }];
  }).sort((a, b) => b.medianMs - a.medianMs || a.midi - b.midi);
}

export class PieceReachTally {
  private step: { index: number; midi: number | null; atMs: number; missed: boolean; done: boolean } | null = null;
  private answers: ItemAnswer[] = [];

  /** The step `index` is awaited from `atMs`, with its keys; told again for the same step, it keeps its first time. */
  awaited(index: number, midis: readonly number[], atMs: number): void {
    if (this.step?.index === index) return;
    this.step = { index, midi: midis.length === 1 ? midis[0]! : null, atMs, missed: false, done: false };
  }

  /** One judge event at `nowMs`: a wrong key on the awaited step is its miss, its right key its answer, which it returns; kept while `read`, not in a bar known by heart. */
  judged(event: JudgeEvent, nowMs: number, read = true): ItemAnswer | undefined {
    const s = this.step;
    if (event.type !== 'NoteJudged' || !s || s.done || s.midi === null || event.stepIndex !== s.index) return undefined;
    if (event.verdict === 'wrong') { s.missed = true; return undefined; }
    if (event.midi !== s.midi) return undefined;
    s.done = true;
    if (event.hints.noteNames) return undefined;
    const answer: ItemAnswer = s.missed ? { item: reachItem(s.midi), firstTry: false } : { item: reachItem(s.midi), firstTry: true, latencyMs: Math.max(0, Math.round(nowMs - s.atMs)) };
    if (read) this.answers.push(answer);
    return answer;
  }

  /** The answers so far, taken out (each kept once). */
  take(): ItemAnswer[] {
    const taken = this.answers;
    this.answers = [];
    return taken;
  }
}
