import { parseTemplates, type HandCell, type RhythmCell } from '../../src/core/templates';
import { rhythmBars, type RhythmAsk, type RhythmRun } from '../../src/core/rhythm';
import { placesFor } from '../../src/core/rhythm';
import cellsJson from '../../content/templates/rhythm-cells.json';
import handCellsJson from '../../content/templates/rhythm-cells-by-hand.json';
import { shippedLadders } from './ladders';

export const VALUES = shippedLadders('values')[0]!;
/** The bars the game ships to the rhythm trainer (ft_1_78). */
export const RHYTHM_BARS = rhythmBars([...parseTemplates(cellsJson).templates as RhythmCell[], ...parseTemplates(handCellsJson).templates as HandCell[]], VALUES);

export const askOf = (level: number, over: Partial<RhythmAsk> = {}): RhythmAsk => ({
  level, hands: 'turns', bpm: 60, seed: 's', places: { RH: placesFor('RH', () => true), LH: placesFor('LH', () => true) }, ...over,
});

/** How one bar is tapped: each sound's lateness (ms) and the share of it held, null for one left out; and taps at beats of their own. */
export interface Tapping {
  late?: (i: number) => number | null;
  held?: (i: number) => number;
  keys?: (i: number) => readonly number[];
  extra?: readonly number[];
  source?: string;
}

/** Tap a run to its end as told; the key that starts it comes at `startMs`. */
export function tap(run: RhythmRun, { late = () => 0, held = () => 0.9, keys, extra = [], source = 'test' }: Tapping = {}, startMs = 1000): void {
  const key = (kind: 'on' | 'off', midi: number, timeMs: number) => ({ timeMs, midi, kind, velocity: kind === 'on' ? 80 : 0, source });
  run.key(key('on', 48, startMs));
  run.key(key('off', 48, startMs + 100));
  const at = (tick: number) => run.transport.timeOfTick(tick)!, { notes } = run.question.chart;
  const events = run.asked().flatMap(({ from, to }, i) => {
    const off = late(i);
    if (off === null) return [];
    const midi = run.question.step === 'play' ? notes.find((n) => n.tick === from)!.midi : 60 + (i % 2);
    const down = at(from) + off, up = down + (at(to) - at(from)) * held(i);
    return (keys?.(i) ?? [midi]).flatMap((m, k) => [key('on', m, down + 12 * k), key('off', m, up)]);
  });
  // by the beat's own length: the transport's times end at the bar's start
  const beatMs = at(480) - at(0), beatAt = (beat: number) => at(0) + beat * beatMs;
  for (const beat of extra) events.push(key('on', 90, beatAt(beat)), key('off', 90, beatAt(beat) + 60));
  for (const event of events.sort((a, b) => a.timeMs - b.timeMs || (a.kind === 'off' ? -1 : 1))) run.key(event);
  run.advance(at(4 * 480) + 1);
}
