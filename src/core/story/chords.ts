/**
 * The chords of a puzzle (ft_1_84 rule 13): each is written as its name over its root, and the student adds the notes the name
 * asks for; the signal flags write them out. Pure.
 */
import { chordNameOf, parseNoteName, spellingToMidi, STEPS, type Chart, type Spelling } from '../chart';
import type { JudgeEvent } from '../judge';
import { barsHelped } from './attempt.ts';
import type { Puzzle } from './model.ts';

/** The notes over the root of each kind of chord, by the name's ending: letters up from the root's, and half steps. */
const STACKS: Readonly<Record<string, readonly (readonly [letters: number, halfSteps: number])[]>> = {
  '': [[2, 4], [4, 7]], m: [[2, 3], [4, 7]], dim: [[2, 3], [4, 6]], '+': [[2, 4], [4, 8]],
  7: [[2, 4], [4, 7], [6, 10]], m7: [[2, 3], [4, 7], [6, 10]], maj7: [[2, 4], [4, 7], [6, 11]],
};
export const CHORD_KINDS = Object.keys(STACKS).filter(Boolean);
/** No note of the staff is written with more signs. */
const MOST_SIGNS = 1;

/** The notes of a chord from its root up, the root from middle C on; null for a name it does not know or one no beginner can read. */
export function chordNotes(name: string): Spelling[] | null {
  const [, letter, kind] = /^([A-G][#b]?)(.*)$/.exec(chordNameOf(name) ?? '') ?? [];
  if (letter === undefined || !Object.hasOwn(STACKS, kind!)) return null;
  const root = parseNoteName(`${letter}4`), from = STEPS.indexOf(root.step);
  const over = STACKS[kind!]!.map(([letters, halfSteps]): Spelling => {
    const place = from + letters, plain = { step: STEPS[place % STEPS.length]!, alter: 0 as const, octave: 4 + Math.floor(place / STEPS.length) };
    return { ...plain, alter: spellingToMidi(root) + halfSteps - spellingToMidi(plain) };
  });
  return over.every(({ alter }) => Math.abs(alter) <= MOST_SIGNS) ? [root, ...over] : null;
}

/** `AX-3 provisional:` after so many wrong keys at one chord its notes are written out, so nobody is stuck at a name they do not know. */
const WRITTEN_AFTER = 2;

/**
 * The notes of a chord puzzle not on the staff yet: all but each chord's root, less the chords the flags, grown `step` steps,
 * write out, those missed too often in this try (`judged`) and the notes already played.
 */
export function unwritten(puzzle: Puzzle, chart: Chart, step: number, judged: readonly JudgeEvent[]): number[] {
  if (puzzle.play.kind !== 'chords') return [];
  const helped = puzzle.tool ? barsHelped(puzzle, step) : 0, ticks = [...new Set(chart.notes.map((n) => n.tick))];
  const wrong = new Map<number, number>(), played = new Set<number>();
  for (const event of judged) {
    if (event.type !== 'NoteJudged') continue;
    if (event.verdict === 'correct') played.add(event.noteIndex);
    else wrong.set(event.stepIndex, (wrong.get(event.stepIndex) ?? 0) + 1);
  }
  const shown = new Set(ticks.filter((_, i) => (wrong.get(i) ?? 0) >= WRITTEN_AFTER));
  return chart.notes.flatMap(({ tick, bar }, i) => (bar < helped || shown.has(tick) || played.has(i) || chart.notes[i - 1]?.tick !== tick ? [] : [i]));
}
