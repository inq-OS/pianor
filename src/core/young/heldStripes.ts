/**
 * The stripes on the pieces' staff (ft_1_61 rule 16): pale until their note is played, then painted at once, or along with the
 * held key where the teacher switched holding on (rule 8, `hold.ts`). Pure.
 */
import type { Chart } from '../chart/schema';
import { msPerBeat } from '../chart/time';
import { tieChain, tieLinks } from '../chart/ties';
import type { JudgeEvent, NoteEvent, NoteProgress } from '../judge/types';
import { bubbleFill, HOLD_RULES } from './hold';

/** The beat (ms) the stripes of a run fill at: its clock's tempo (`clock`, beats a minute) where it has one, else the click's beat (ms) while it sounds; none, null. */
export function stripeBeat({ clock, click }: { clock: number | null; click: number | null }): number | null {
  return clock === null ? click : msPerBeat(clock);
}

/** A key as played: when it went down, when it came up (null while down), and the beat (ms) the run was played to then, or null with none. */
export interface HeldKey {
  readonly pressMs: number;
  readonly releaseMs: number | null;
  readonly beatMs: number | null;
}

/** The key each note of a run was played with, the last time it was played. */
export class HeldKeys {
  /** The beat (ms) the run plays to now; a key keeps the one it was pressed at, so what it painted never moves. */
  beatMs: number | null = null;
  private readonly keys = new Map<number, { pressMs: number; releaseMs: number | null; beatMs: number | null }>();
  private readonly notes = new Map<number, HeldKey>();

  /** `keyOf`: the key a note is played on, another than its own on a short piano (ft_1_89 rule 7). */
  constructor(private readonly keyOf: (midi: number) => number = (midi) => midi) {}

  /** A key event, before the judge hears it. */
  key({ midi, kind, velocity, timeMs }: Pick<NoteEvent, 'midi' | 'kind' | 'velocity' | 'timeMs'>): void {
    const open = this.keys.get(midi);
    // a key pressed again with no release between (a lost note-off) was held until now
    if (open) open.releaseMs ??= timeMs;
    if (kind === 'on' && velocity > 0) this.keys.set(midi, { pressMs: timeMs, releaseMs: null, beatMs: this.beatMs });
  }

  /** The judge's events: a right note takes its key's last press, and its release once it comes. */
  judged(events: readonly JudgeEvent[]): void {
    for (const e of events) {
      if (e.type !== 'NoteJudged' || e.verdict !== 'correct') continue;
      const key = this.keys.get(this.keyOf(e.midi)) ?? this.keys.get(e.midi);
      if (key) this.notes.set(e.noteIndex, key);
    }
  }

  /** The key a play note was played with; undefined when it was not, or not heard here (a pass picked up again). */
  of(note: number): HeldKey | undefined {
    return this.notes.get(note);
  }
}

/**
 * How much of each note's stripe is painted at `nowMs`, 0 to 1, by note of the chart the judge plays. A note not yet right has
 * none; without `held` a right one has it whole. A tied note's stripes are painted one after the other, as its key is held over
 * the whole of it; a note tied from before the run is asked, so it is painted, as its own.
 */
export function stripeFills(chart: Chart, progress: readonly (NoteProgress | undefined)[], held: HeldKeys | null, nowMs = 0): number[] {
  const links = tieLinks(chart, new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id)));
  // the judge names one note of a unison of the two hands; the other was played with the same key
  const place = (note: number) => `${chart.notes[note]!.tick}:${chart.notes[note]!.midi}`;
  const shared = new Map<string, HeldKey>();
  if (held) chart.notes.forEach((_, i) => { const key = held.of(i); if (key) shared.set(place(i), key); });
  const fills = chart.notes.map(() => 0);
  chart.notes.forEach((first, i) => {
    if (links.continuations.has(i) || progress[i] !== 'correct') return;
    const chain = [i, ...tieChain(links, i)];
    const beats = chain.reduce((sum, n) => sum + chart.notes[n]!.dur, 0) / chart.ppq;
    const key = shared.get(place(i));
    const share = key ? bubbleFill({ ...key, beats }, nowMs, { ...HOLD_RULES, beatMs: key.beatMs ?? HOLD_RULES.beatMs }) : 1;
    const painted = first.tick + share * beats * chart.ppq;
    for (const n of chain) {
      const { tick, dur } = chart.notes[n]!;
      fills[n] = share >= 1 || dur <= 0 ? 1 : Math.min(1, Math.max(0, (painted - tick) / dur));
    }
  });
  return fills;
}
