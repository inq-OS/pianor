import type { Chart } from '../core/chart';
import { pieceTitle } from '../core/text/pieceTitle';
import { titleWithNote, twinNotes } from '../core/text/twinNotes';

interface Named {
  readonly chart: Chart;
  readonly difficulty?: number | undefined;
}

/** The names of the pieces in a list that names each of them (ft_1_80 rule 10): two of one title carry what tells them apart. */
export interface PieceNames {
  /** The whole name; the id for a piece this build does not have. */
  whole(id: string): string;
  /** The name cut to `room`, never what tells it from its twin. */
  fit(id: string, room: number, measure: (text: string) => number): string;
}

export function pieceNames(pieces: { list(): readonly Named[]; find(id: string): Named | undefined }): PieceNames {
  const notes = twinNotes(pieces.list().map(({ chart, difficulty }) => ({ id: chart.id, title: pieceTitle(chart), points: difficulty ?? null, bars: chart.bars.length, notes: chart.notes.length })));
  const fit: PieceNames['fit'] = (id, room, measure) => {
    const chart = pieces.find(id)?.chart;
    return titleWithNote(chart ? pieceTitle(chart) : id, notes.get(id), room, measure);
  };
  return { fit, whole: (id) => fit(id, Infinity, () => 0) };
}
