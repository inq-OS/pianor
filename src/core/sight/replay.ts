/**
 * A passage looked at again (ft_1_49 rule 1): composed anew from the seed, the frame and the focus its record keeps. The
 * generator's content grows, and then the same seed may give other music; the record's print tells, so a passage that is no
 * longer the one that was read is never shown for it. Pure.
 */
import type { Chart } from '../chart';
import { hashSeed } from '../random';
import type { PoolContext } from '../templates';
import { focusOfId } from './focus';
import type { SightRecord } from './log';
import { sightMeasures, type BarMeasure } from './measures';
import { composePassage, PassageError, pieceTraits, type Passage } from './passage';

/** A short mark of a passage's notes: the same for the same music written the same way. */
export const passagePrint = (chart: Chart): number => hashSeed(chart.notes.map((n) => `${n.tick}:${n.dur}:${n.midi}:${n.spelling.step}${n.spelling.alter}:${n.track}:${n.voice}`).join(' '));

/**
 * The very passage of `record`, or null when it can no longer be made: its piece is gone, or the generator writes
 * something else from its seed. A record from before the print cannot be told the same, so it is null too.
 */
export function passageAgain(record: SightRecord, context: PoolContext, chartOf: (piece: string) => Chart | undefined): Passage | null {
  const focus = focusOfId(record.focus);
  if (focus === null || record.print === undefined) return null;
  const piece = focus.kind === 'piece' ? chartOf(focus.id) : undefined;
  if (focus.kind === 'piece' && !piece) return null;
  try {
    const passage = composePassage({ seed: record.seed, frame: record.frame, focus: focus.kind === 'piece' ? { kind: 'piece', piece: pieceTraits(piece!, context.ladders) } : focus }, context);
    return passagePrint(passage.chart) === record.print ? passage : null;
  } catch (error) {
    if (error instanceof PassageError) return null;
    throw error;
  }
}

/** Each bar's notes and those right on time, as the record keeps them; none for a record from before it did, or for other bars. */
export function barsAgain(record: SightRecord, chart: Chart): BarMeasure[] {
  const { bars } = sightMeasures(chart, []);
  return record.barsRight?.length === bars.length ? bars.map((bar, i) => ({ ...bar, rightOnTime: record.barsRight![i]! })) : [];
}
