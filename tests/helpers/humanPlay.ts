/**
 * A person playing a chart right (ft_0_08 rule 4): every written key pressed, the way hands do it, never a machine's
 * exact times. The left hand a little ahead or behind, each press off by up to `jitterMs`, a chord's keys one after the
 * other, keys held into the next note (legato), and now and then a key the keyboard sends twice. Deterministic by seed.
 */
import { PRESS_RULES } from '../../src/core/judge/pressRules';
import { tickToMs, type Chart } from '../../src/core/chart';
import { buildSteps } from '../../src/core/judge/steps';
import type { NoteEvent } from '../../src/core/judge/types';

export interface HumanStyle {
  /** The left hand's keys this much later (negative: earlier), ms. */
  lagLhMs: number;
  /** Each press up to this much early or late, ms. */
  jitterMs: number;
  /** The share of presses the keyboard sends twice, the second 3 to 28 ms later. */
  doubleShare: number;
  /** A key is let go this long after the note's written end (negative: before it), ms. */
  legatoMs: number;
  /** A chord's keys this far apart, one after another, ms. */
  rollMs: number;
}

export const STEADY: HumanStyle = { lagLhMs: 0, jitterMs: 15, doubleShare: 0, legatoMs: -20, rollMs: 0 };

/** A small seeded random source (a linear congruential generator), so a failure can be replayed. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

/** The key events of one right performance of `chart`, in time order (the chart's tempo as written, times from 0). */
export function humanPerformance(chart: Chart, style: HumanStyle, random: () => number): NoteEvent[] {
  const handOf = (i: number) => chart.tracks.find((t) => t.id === chart.notes[i]!.track)?.hand ?? 'RH';
  const presses: { midi: number; on: number; off: number }[] = [];
  const steps = buildSteps(chart);
  const ms = (tick: number) => tickToMs(chart.tempoMap, tick, chart.ppq);
  steps.forEach((step, s) => {
    const at = ms(step.tick);
    // as the auto-player's `humanKeys` (d349): no press strays more than a third of the gap to its neighbouring steps, since a
    // person who plays the notes right plays them in order, so at speed (Chopin's four against three) the hands come closer
    const gap = Math.min(s > 0 ? at - ms(steps[s - 1]!.tick) : Infinity, s + 1 < steps.length ? ms(steps[s + 1]!.tick) - at : Infinity);
    // and no closer, so a fast repeated key still comes `PRESS_RULES.repeatShare` of its gap after the last press (Wait mode's double-press guard)
    const cap = (v: number) => Math.sign(v) * Math.min(Math.abs(v), Math.min(1 / 3, (1 - PRESS_RULES.repeatShare) / 2) * gap);
    const order = [...step.noteIndices].sort(() => random() - 0.5);
    order.forEach((i, k) => {
      const note = chart.notes[i]!;
      const end = ms(note.tick + note.dur);
      const on = at + cap((handOf(i) === 'LH' ? style.lagLhMs : 0) + (random() * 2 - 1) * style.jitterMs + k * style.rollMs);
      presses.push({ midi: note.midi, on, off: Math.max(on + 30, end + style.legatoMs) });
    });
  });
  presses.sort((a, b) => a.on - b.on);
  // a key goes up before it is pressed again
  presses.forEach((p, i) => {
    const again = presses.slice(i + 1).find((q) => q.midi === p.midi);
    if (again) p.off = Math.min(p.off, again.on - 5);
  });
  const events: NoteEvent[] = [];
  const key = (kind: 'on' | 'off', midi: number, timeMs: number): NoteEvent => ({ kind, midi, velocity: kind === 'on' ? 80 : 0, timeMs, source: 'human' });
  for (const p of presses) {
    events.push(key('on', p.midi, p.on));
    if (random() < style.doubleShare) {
      const d = 3 + random() * 25;
      if (p.on + d + 2 < p.off) events.push(key('off', p.midi, p.on + d - 1), key('on', p.midi, p.on + d));
    }
    events.push(key('off', p.midi, p.off));
  }
  return events.sort((a, b) => a.timeMs - b.timeMs || (a.kind === b.kind ? 0 : a.kind === 'off' ? -1 : 1));
}
