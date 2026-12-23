import type { Chart, LevelDefinition, Step } from '../../src/core/chart/index.ts';
import { diatonicIndex, noteName } from '../../src/core/chart/index.ts';
import type { SourceLocation } from '../../src/core/piece/compile.ts';
import { planFingers, type FingerPlan } from '../../src/core/fingering/marks.ts';

/** What `piece:fingers` would do to one piece (ft_1_30.AC13). */
export interface FingersWritten {
  /** The ABC text with the numbers written in. */
  abc: string;
  /** How many numbers were added; those the author wrote are kept and not counted. */
  added: number;
  /** One line a hand: every note with its finger, the written ones between `!`. */
  preview: string[];
}

function previewOf(chart: Chart, plan: FingerPlan): string[] {
  return chart.tracks.filter((t) => t.role === 'play' && t.hand !== null).map((track) => {
    const bars = new Map<number, string[]>();
    chart.notes.forEach((n, i) => {
      if (n.track !== track.id) return;
      const finger = plan.fingers.get(i) ?? '-';
      const shown = plan.marks.has(i) || n.finger !== undefined ? `!${finger}!` : ` ${finger} `;
      bars.set(n.bar, [...(bars.get(n.bar) ?? []), `${noteName(n.spelling)}${shown}`]);
    });
    return `${track.hand}: ${[...bars.values()].map((b) => b.join(' ')).join(' | ')}`;
  });
}

/** A pitch as written in ABC: its accidental, its letter and its octave marks. */
const PITCH = /(?:\^{1,2}|_{1,2}|=)?([A-Ga-g])([,']*)/y;

/** The white key an ABC pitch names: `C` is C4, `c` C5, a comma an octave down, an apostrophe one up. */
function whiteKeyOf(letter: string, marks: string): number {
  const octave = (letter === letter.toLowerCase() ? 5 : 4) + [...marks].reduce((sum, m) => sum + (m === ',' ? -1 : 1), 0);
  return diatonicIndex({ step: letter.toUpperCase() as Step, octave });
}

/** Where each head of the chord that opens at `from` (0-based, on its `[`) is written: its white key and its column. */
function chordHeads(line: string, from: number): { whiteKey: number; at: number }[] {
  const heads: { whiteKey: number; at: number }[] = [];
  for (let i = from + 1; i < line.length && line[i] !== ']'; ) {
    if (line[i] === '!') {
      i = line.indexOf('!', i + 1) + 1;
      if (i === 0) break;
      continue;
    }
    PITCH.lastIndex = i;
    const pitch = PITCH.exec(line);
    if (pitch) heads.push({ whiteKey: whiteKeyOf(pitch[1]!, pitch[2]!), at: i });
    i += pitch ? pitch[0].length : 1;
  }
  return heads;
}

/**
 * Write the finger numbers a student needs (`planFingers`) into a piece's ABC, before each note's own accidental and
 * letter, inside a chord's brackets for its heads. Throws when a note is not found where the compiler read it.
 */
export function writeFingers(abc: string, chart: Chart, sources: readonly SourceLocation[], level: Pick<LevelDefinition, 'fingerings'>): FingersWritten {
  const plan = planFingers(chart, level);
  const adding = [...plan.marks].filter((i) => chart.notes[i]!.finger === undefined);
  const lines = abc.split('\n');
  const places = adding.map((i) => {
    const { line, column } = sources[i]!;
    const text = lines[line - 1]!;
    if (text[column - 1] !== '[') return { line, at: column - 1, finger: plan.fingers.get(i)! };
    const note = chart.notes[i]!;
    const head = chordHeads(text, column - 1).filter((h) => h.whiteKey === diatonicIndex(note.spelling));
    if (head.length !== 1) throw new Error(`bar ${note.bar + 1}: ${noteName(note.spelling)} of a chord was not found once in the ABC`);
    return { line, at: head[0]!.at, finger: plan.fingers.get(i)! };
  });
  for (const p of places.sort((a, b) => b.at - a.at)) {
    const line = lines[p.line - 1]!;
    lines[p.line - 1] = `${line.slice(0, p.at)}!${p.finger}!${line.slice(p.at)}`;
  }
  return { abc: lines.join('\n'), added: adding.length, preview: previewOf(chart, plan) };
}
