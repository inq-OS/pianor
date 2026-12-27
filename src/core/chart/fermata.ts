import type { Chart } from './schema.ts';
import { heardMs } from './swing.ts';
import { tieChain, tieLinks } from './ties.ts';
import { tickToMs } from './time.ts';

/**
 * How long a fermata is held where the game plays it, and at least by the clock of Tempo mode (core_09.AC110).
 * AX-3 provisional: as long again as the note is written, as Kiur holds it in the lesson (`FERMATA_FACTOR`), but a long note
 * no more than `mostMs` longer, or a last whole note in a slow piece would stand for nine seconds.
 */
export const FERMATA_HOLD = {
  /** The time added, as a share of the note's written length. */
  longer: 1,
  /** The most time added (ms at the written tempo). */
  mostMs: 2000,
};

/** A place where the beat stops: at `tick`, where the notes under the fermata end, for `ms` at the chart's own tempo. */
export interface FermataHold {
  readonly tick: number;
  readonly ms: number;
}

/**
 * Where the beat of a chart stops for its fermatas, in order. Fermatas that sound together (both hands, a chord, a long note
 * under a shorter one) are one hold, at the end of the last of them: what moves under the sign is played in time.
 */
export function fermataHolds(chart: Chart): FermataHold[] {
  if (!chart.notes.some((n) => n.articulations?.includes('fermata'))) return [];
  const heard = new Set(chart.tracks.filter((t) => t.role !== 'click').map((t) => t.id));
  const links = tieLinks(chart, heard);
  const spans = chart.notes.flatMap((note, i) => {
    if (!heard.has(note.track) || !note.articulations?.includes('fermata')) return [];
    const last = chart.notes[tieChain(links, i).at(-1) ?? i]!;
    return [{ from: note.tick, to: last.tick + last.dur }];
  }).sort((a, b) => a.from - b.from);
  const ms = (tick: number) => tickToMs(chart.tempoMap, tick, chart.ppq);
  const joined: { to: number; ms: number }[] = [];
  for (const { from, to } of spans) {
    const length = ms(to) - ms(from), before = joined.at(-1);
    if (before && from < before.to) {
      before.to = Math.max(before.to, to);
      before.ms = Math.max(before.ms, length);
    } else joined.push({ to, ms: length });
  }
  return joined.map((s) => ({ tick: s.to, ms: Math.min(FERMATA_HOLD.mostMs, FERMATA_HOLD.longer * s.ms) }));
}

/** The time `holds` add before `tick` sounds; one at `tick` itself counts. */
export const heldBefore = (holds: readonly FermataHold[], tick: number): number => holds.reduce((sum, h) => (h.tick <= tick ? sum + h.ms : sum), 0);

/** Whether a fermata is held between a note at `from` and the next at `to`: that gap is the student's own, no pace and no hesitation. */
export const crossesFermata = (holds: readonly FermataHold[], from: number, to: number): boolean => holds.some((h) => h.tick > from && h.tick <= to);

/** When `tick` sounds where the game plays the chart at its own tempo (ms): its heard place, the fermatas before it held. */
export const playedMs = (chart: Chart, tick: number): number => heardMs(chart, tick) + heldBefore(fermataHolds(chart), tick);
