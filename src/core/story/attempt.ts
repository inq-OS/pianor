/**
 * A puzzle being played (ft_1_84 rules 1 and 2): any key taps a rhythm, when what was played opens the puzzle, and which bars
 * the lamp lights. Wait mode judges the keys and the steady beat's clock the lengths (ft_1_77 rule 5): there is no judge of its
 * own here. Pure.
 */
import type { Chart } from '../chart';
import { SentTwice, type JudgeEvent, type NoteEvent } from '../judge';
import { slipLines } from '../learn/accuracy';
import { RHYTHM_TRAINER, TAP_MIDI } from '../rhythm';
import { steadyRun, type SteadyRun } from '../steady';
import type { Puzzle, StoryPlay } from './model.ts';

/** `AX-3 provisional:` how far from its beat a tap may come, in shares of a beat; none may come farther off. */
const TAPPED = { band: 0.3, off: 0 } as const;

/** Any key as a tap on the rhythm's line: two keys at once are one tap, and the next tap ends the one before. */
export class Taps {
  private readonly twice = new SentTwice();
  private last: { readonly midi: number; readonly atMs: number } | null = null;

  /** The events the judge hears for this one. */
  heard(event: NoteEvent): NoteEvent[] {
    if (event.kind === 'off' || event.velocity === 0) {
      if (event.midi !== this.last?.midi) return [];
      this.last = null;
      return [{ ...event, midi: TAP_MIDI }];
    }
    if (this.twice.again(event) || (this.last && event.timeMs - this.last.atMs <= RHYTHM_TRAINER.oneTapMs)) return [];
    const ended: NoteEvent[] = this.last ? [{ ...event, kind: 'off', velocity: 0, midi: TAP_MIDI }] : [];
    this.last = { midi: event.midi, atMs: event.timeMs };
    return [...ended, { ...event, midi: TAP_MIDI }];
  }
}

/** How a rhythm stands against the student's own beat. */
export const tappedRun = (chart: Chart, events: readonly JudgeEvent[]): SteadyRun => steadyRun(chart, events, TAPPED);

/** `AX-3 provisional:` after so many wrong keys at one chord its notes are written out, so nobody is stuck at a name they do not know. */
const WRITTEN_AFTER = 2;

/** The steps of the piece missed so often that a chord there is written out (rule 13). */
export function missedOften(events: readonly JudgeEvent[]): Set<number> {
  const wrong = new Map<number, number>();
  for (const e of events) if (e.type === 'NoteJudged' && e.verdict !== 'correct') wrong.set(e.stepIndex, (wrong.get(e.stepIndex) ?? 0) + 1);
  return new Set([...wrong].flatMap(([step, times]) => (times >= WRITTEN_AFTER ? [step] : [])));
}

/** Whether what was played to its end opens the puzzle: a rhythm on its beat, or notes and chords with as few wrong keys as a line learned may have. A piece goes line by line (`TuneRun`). */
export function opens({ kind }: StoryPlay, chart: Chart, events: readonly JudgeEvent[]): boolean {
  if (kind === 'rhythm') return tappedRun(chart, events).counts;
  if (kind === 'chords' && missedOften(events).size > 0) return false;
  const wrong = events.filter((e) => e.type === 'NoteJudged' && e.verdict !== 'correct').length;
  return events.some((e) => e.type === 'PieceCompleted') && wrong <= slipLines(chart.notes.length).silver;
}

/** Whether the lamp, grown so many steps, lights all of the puzzle; a puzzle another tool helps with is always lit. */
export const lampLightsAll = ({ tool }: Puzzle, step: number): boolean => tool?.id !== 'lamp' || step >= tool.step;

/** The bars of a puzzle written bar by bar; a piece's lines are the tune book's (`linesKept`). */
const barsOf = ({ play }: Puzzle): number => (play.kind === 'piece' ? 1 : play.bars.length);

/** How many bars, from the first on, a tool helps with (ft_1_84 rules 10, 12 and 13): a small one with one, a grown one with all. */
export const barsHelped = (puzzle: Puzzle, step: number): number => (puzzle.tool && step >= puzzle.tool.step ? barsOf(puzzle) : 1);

/** How many beats a press on the mallet knocks: one bar counted in, and from a grown one the rhythm's bars after it too; 0 without a mallet. */
export const beatsKnocked = ({ tool, play }: Puzzle, step: number): number =>
  tool?.id === 'mallet' && play.kind !== 'piece' ? play.beatsPerBar * (step >= tool.step ? play.bars.length + 1 : 1) : 0;

/** `AX-3 provisional:` how far the student's beat may lie from the mallet's, as a share of it, before the mallet falls silent. */
const KNOCK_DRIFT = 0.2;

/** Whether taps whose beat is `quarterMs` long (null, not known yet) have left a knock of `bpm`: any steady pace is right, so the mallet gives way. */
export const leavesTheKnock = (quarterMs: number | null, bpm: number): boolean => quarterMs !== null && Math.abs((quarterMs * bpm) / 60_000 - 1) > KNOCK_DRIFT;

/** How many bars a press on the shell sounds; 0 without a shell. */
export const barsHeard = (puzzle: Puzzle, step: number): number => (puzzle.tool?.id === 'shell' ? barsHelped(puzzle, step) : 0);

/** The bars a small lamp lights while the note `next` is awaited: its own, and once that is the bar's last the one after, so a steady hand can read on. */
export function litBars(chart: Chart, next: number): number[] {
  const { tick, bar } = chart.notes[next]!;
  const last = !chart.notes.some((n) => n.tick > tick && n.bar === bar);
  return last && bar + 1 < chart.bars.length ? [bar, bar + 1] : [bar];
}
