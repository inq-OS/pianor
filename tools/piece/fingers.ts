import type { Chart, LevelDefinition } from '../../src/core/chart/index.ts';
import { noteName } from '../../src/core/chart/index.ts';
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

/**
 * Write the finger numbers a student needs (`planFingers`) into a piece's ABC. Only a hand that plays one note at a time;
 * throws where a chord would need a number, since a chord's notes share one place in the source.
 */
export function writeFingers(abc: string, chart: Chart, sources: readonly SourceLocation[], level: Pick<LevelDefinition, 'fingerings'>): FingersWritten {
  const plan = planFingers(chart, level);
  const adding = [...plan.marks].filter((i) => chart.notes[i]!.finger === undefined);
  const places = adding.map((i) => ({ ...sources[i]!, finger: plan.fingers.get(i)! }));
  const crowded = new Set<string>();
  sources.forEach((s, i) => {
    const key = `${s.line}:${s.column}`;
    if (crowded.has(key) && adding.some((a) => sources[a]!.line === s.line && sources[a]!.column === s.column)) {
      throw new Error(`bar ${chart.notes[i]!.bar + 1}: a chord needs its fingers written by hand`);
    }
    crowded.add(key);
  });
  const lines = abc.split('\n');
  for (const p of places.sort((a, b) => b.column - a.column)) {
    const line = lines[p.line - 1]!;
    lines[p.line - 1] = `${line.slice(0, p.column - 1)}!${p.finger}!${line.slice(p.column - 1)}`;
  }
  return { abc: lines.join('\n'), added: adding.length, preview: previewOf(chart, plan) };
}
