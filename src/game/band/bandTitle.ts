import type { Chart } from '../../core/chart';
import { pieceTitle } from '../../core/text/pieceTitle';

/** The title of a tune of the band, read from its part `chart`: "Up She Rises", not "Up She Rises: the tune". */
export function bandTitle(chart: Pick<Chart, 'title' | 'titles'>): string {
  const title = pieceTitle(chart), end = title.lastIndexOf(': ');
  return end < 0 ? title : title.slice(0, end);
}
