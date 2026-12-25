/**
 * A question answered by picking one of three (core_17 rule 11): the order the student sees them in, and answers of notes
 * picked by playing them, since a student who can play the right one reads it (AX-0). Pure: no DOM, no engine.
 */
import { Random } from '../random';
import type { LessonItem } from './lesson';
import type { Block, Pick3, PickOption } from './source';
import { takeKey } from './strikes';

export type Task = Extract<Block, { type: 'task' }>;

/** The places of the answers as shown, from left to right; asked again right after, never in the same order. */
export function pickOrder(seed: string, before: readonly number[] | null): number[] {
  for (let n = 0; ; n++) {
    const order = Random.derive(seed, n).shuffle([0, 1, 2]);
    if (order.join() !== before?.join()) return order;
  }
}

const itemOf = (option: PickOption): LessonItem => ({ shown: [], answer: option.notes!, ...(option.chords ? { chords: option.chords } : {}) });

/** The keys played towards an answer of notes: a key no answer goes on with begins anew. */
export class PlayedPick {
  private open: { place: number; item: LessonItem }[] = [];
  private played = 0;

  constructor(private readonly pick: Pick3) {
    this.begin();
  }

  private begin(): void {
    this.played = 0;
    this.open = this.pick.of === 'words' ? [] : this.pick.options.map((option, place) => ({ place, item: itemOf(option) }));
  }

  /** The place of the answer this key ends, or null. */
  press(midi: number): number | null {
    if (!this.take(midi)) {
      this.begin();
      this.take(midi);
    }
    // an answer that is the beginning of another is waited on until the other can no longer be meant
    const [only, another] = this.open;
    if (!only || another || this.played < only.item.answer.length) return null;
    this.begin();
    return only.place;
  }

  private take(midi: number): boolean {
    const on = this.open.flatMap(({ place, item }) => {
      const next = this.played < item.answer.length ? takeKey(item, this.played, midi) : null;
      return next ? [{ place, item: next }] : [];
    });
    if (on.length === 0) return false;
    this.open = on;
    this.played += 1;
    return true;
  }
}

/** What a recall card of the question asks to be played (AX-0: a card is played, never picked): the right answer's notes; null for one of words. */
export function pickedNotes({ pick }: Pick<Task, 'pick'>): Pick<PickOption, 'notes' | 'chords'> | null {
  const right = pick?.options[pick.right];
  return right?.notes ? { notes: right.notes, ...(right.chords ? { chords: right.chords } : {}) } : null;
}
