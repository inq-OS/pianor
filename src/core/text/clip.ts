/** The mark a cut text ends in: an ellipsis, so a cut title never reads as a whole one ending in a full stop. */
export const CUT_MARK = '…';

/**
 * `text` cut to at most `maxWidth` (in whatever unit `measure` gives), at whole letters, ending in `CUT_MARK` when cut: a
 * long player name on the toolbar (d088), a long piece title on its card. The profile schema allows 40 letters, the name
 * screen 12, so an imported name can be longer than the toolbar has room for. Empty when not even one letter and the
 * mark fit.
 */
export function clipToWidth(text: string, maxWidth: number, measure: (text: string) => number): string {
  if (measure(text) <= maxWidth) return text;
  const letters = Array.from(text);
  for (let n = letters.length - 1; n > 0; n--) {
    const clipped = `${letters.slice(0, n).join('').trimEnd()}${CUT_MARK}`;
    if (measure(clipped) <= maxWidth) return clipped;
  }
  return '';
}

/** A button's tooltip for a text drawn cut: the whole text, so it can still be read; none when it was not cut. */
export function wholeIfCut(shown: string, whole: string): { tooltip?: string } {
  return shown === whole ? {} : { tooltip: whole };
}

/**
 * `text` broken at spaces into lines no wider than `maxWidth` (in `measure`'s unit); a word wider than a line stays whole
 * on its own line, and every line break starts a new line. The pixel font and the sharp text (d338) wrap alike.
 */
export function wrapToWidth(text: string, maxWidth: number, measure: (text: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ')) {
      const trial = line === '' ? word : `${line} ${word}`;
      if (line !== '' && measure(trial) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = trial;
      }
    }
    lines.push(line);
  }
  return lines;
}

/**
 * The first of `candidates` that fits on one line of `maxWidth`; when none does, the last one cut short with "...". For a
 * title in a bar of fixed height, where a second line would run out of the bar.
 */
export function fitToWidth(candidates: readonly string[], maxWidth: number, measure: (text: string) => number): string {
  const fitting = candidates.find((c) => measure(c) <= maxWidth);
  if (fitting !== undefined) return fitting;
  const last = candidates[candidates.length - 1] ?? '';
  for (let n = last.length - 1; n > 0; n--) {
    const cut = `${last.slice(0, n).trimEnd()}...`;
    if (measure(cut) <= maxWidth) return cut;
  }
  return '';
}
