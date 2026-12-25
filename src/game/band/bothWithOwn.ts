import type Phaser from 'phaser';
import { withOwnChords } from '../../core/band/bothHands';
import { BOTH, BOTHS, partPieceId } from '../../core/band/tune';
import type { Chart } from '../../core/chart';
import { contextOf } from '../context';
import type { OwnKeys } from './musiciansUnder';

/** Whether a piece is `tune` with its chords for both hands. */
export const playsBoth = (tune: string, piece: string): boolean => BOTHS.some((id) => partPieceId(tune, id) === piece);

/** `chart`, where it is a `tune` with its chords for both hands, with the student's own chords in its left hand; any other chart as it is. */
export function bothWithOwn(scene: Phaser.Scene, chart: Chart, tune: string, keys: OwnKeys): Chart {
  const { pieces } = contextOf(scene), both = BOTHS.find((id) => partPieceId(tune, id) === chart.id);
  if (!both) return chart;
  // the chords are the plain tune's, where they are given
  const [, part] = BOTH[both], plain = pieces.find(partPieceId(tune, 'tune'))?.chart, chords = pieces.find(partPieceId(tune, part))?.chart;
  return plain && chords ? withOwnChords(chart, { tune: plain, chords, part }, keys) : chart;
}
