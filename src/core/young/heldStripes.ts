/**
 * The stripes on the pieces' staff (ft_1_61 rule 16): pale until their note is played, then painted at once, or along with the
 * held key where the teacher switched holding on (rule 8, `hold.ts`). Pure.
 */
import type { Chart } from '../chart/schema';
import { tieChain, tieLinks } from '../chart/ties';
import type { JudgeEvent, NoteEvent, NoteProgress } from '../judge/types';
import { bubbleFill, HOLD_RULES } from './hold';

/** A key as played: when it went down, and when it came up (null while down). */
export interface HeldKey {
  readonly pressMs: number;
  readonly releaseMs: number | null;
}

/** The key each note of a run was played with, the last time it was played (a loop plays a note again). */
export class HeldKeys {
  private readonly keys = new Map<number, { pressMs: number; releaseMs: number | null }>();
  private readonly notes = new Map<number, HeldKey>();

  /** A key event, before the judge hears it. */
  key({ midi, kind, velocity, timeMs }: Pick<NoteEvent, 'midi' | 'kind' | 'velocity' | 'timeMs'>): void {
    const open = this.keys.get(midi);
    // a key pressed again with no release between (a lost note-off) was held until now
    if (open) open.releaseMs ??= timeMs;
    if (kind === 'on' && velocity > 0) this.keys.set(midi, { pressMs: timeMs, releaseMs: null });
  }

  /** The judge's events: a right note takes its key's last press, and its release once it comes. */
  judged(events: readonly JudgeEvent[]): void {
    for (const e of events) {
      const key = e.type === 'NoteJudged' && e.verdict === 'correct' ? this.keys.get(e.midi) : undefined;
      if (key && e.type === 'NoteJudged' && e.verdict === 'correct') this.notes.set(e.noteIndex, key);
    }
  }

  /** The key a play note was played with; undefined when it was not, or not heard here (a pass picked up again). */
  of(note: number): HeldKey | undefined {
    return this.notes.get(note);
  }
}

export interface HeldNow {
  readonly key: (note: number) => HeldKey | undefined;
  readonly nowMs: number;
  /** The beat (ms) the run plays to, or null with none: then the set beat of `HOLD_RULES`. */
  readonly beatMs: number | null;
}

/**
 * How much of each note's stripe is painted, 0 to 1, by chart note. A note not yet right has none; without `held` a right one
 * has it whole. A tied note's stripes are painted one after the other, as its key is held over the whole of it.
 */
export function stripeFills(chart: Chart, progress: readonly (NoteProgress | undefined)[], held: HeldNow | null): number[] {
  const links = tieLinks(chart, new Set(chart.tracks.map((t) => t.id)));
  const fills = chart.notes.map(() => 0);
  chart.notes.forEach((first, i) => {
    if (links.continuations.has(i) || progress[i] !== 'correct') return;
    const chain = [i, ...tieChain(links, i)];
    const beats = chain.reduce((sum, n) => sum + chart.notes[n]!.dur, 0) / chart.ppq;
    const key = held?.key(i);
    const share = held && key ? bubbleFill({ ...key, beats }, held.nowMs, { ...HOLD_RULES, beatMs: held.beatMs ?? HOLD_RULES.beatMs }) : 1;
    const painted = first.tick + share * beats * chart.ppq;
    for (const n of chain) {
      const { tick, dur } = chart.notes[n]!;
      fills[n] = share >= 1 || dur <= 0 ? 1 : Math.min(1, Math.max(0, (painted - tick) / dur));
    }
  });
  return fills;
}
