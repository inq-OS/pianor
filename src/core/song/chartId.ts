/** The whole song's chart id, where its passes, stars and graph are kept (rule 9). */
export const songChartId = (songId: string): string => `song:${songId}`;

/**
 * The chart id of the whole song played with a written part off (rule 9, `AX-3 provisional:`): scored and shown like any
 * pass, but kept apart, so the song's own best is only ever a play of every written part.
 */
export const SOME_PARTS = '~some';

/** The song a whole-song chart id belongs to, with every part on or some off; null for a group's chart or any other id. */
export function songIdOfChart(chartId: string): string | null {
  if (!chartId.startsWith('song:')) return null;
  const rest = chartId.slice('song:'.length);
  const id = rest.endsWith(SOME_PARTS) ? rest.slice(0, -SOME_PARTS.length) : rest;
  return id === '' || id.includes('/') ? null : id;
}
