import type { Chart } from '../chart';
import { buildSteps } from '../judge/steps';

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** Joins the bars' lines inside one context value (a context value has no newline). */
export const SCORE_SEPARATOR = ' // ';

/** A MIDI number as a name, sharps only (60 is C4): for reading a log, not for the staff. */
export const midiLabel = (midi: number): string => `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;

/**
 * The notes a played chart awaits, one line per bar (ft_Y_27 rule 1): `bar 2: 960 G4(67) | 1440 G4(67)`, each step its tick
 * and its keys. Kept in a session's context so a log tells what the judge awaited without the piece beside it. Bars count from 1,
 * as the CSV's `bar` column does.
 */
export function scoreLines(chart: Chart): string[] {
  const lines = new Map<number, string[]>();
  for (const step of buildSteps(chart)) {
    const keys = step.noteIndices.map((i) => chart.notes[i]!.midi).sort((a, b) => a - b);
    const list = lines.get(step.bar) ?? [];
    list.push(`${step.tick} ${keys.map((m) => `${midiLabel(m)}(${m})`).join('+')}`);
    lines.set(step.bar, list);
  }
  return [...lines.entries()].sort(([a], [b]) => a - b).map(([bar, steps]) => `bar ${bar + 1}: ${steps.join(' | ')}`);
}
