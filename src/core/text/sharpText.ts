/**
 * The measures of the sharp text (d288, d338): the application layer's words in the shipped JetBrains Mono Bold
 * (`STAFF_FONT`), laid out on the pixel font's rows so a screen switched to it keeps its layout. Pure numbers: the font's
 * own measures in parts of its em, read from its files in `public/assets/jetbrains-mono/` (hhea and OS/2 tables).
 */
export const SHARP_FONT = {
  /** Every glyph's advance: the font is monospaced. */
  advance: 0.6,
  capHeight: 0.73,
  ascent: 1.02,
  descent: 0.3,
} as const;

/** Art pixels between a run of letters and a run of pixel symbols in one line (the pixel font's own letter gap). */
export const SHARP_RUN_GAP = 1;

/** A stretch of one line: letters the shipped font has (`sharp`), or symbols that keep the pixel font's glyphs. */
export interface SharpRun {
  text: string;
  sharp: boolean;
}

/**
 * Whether the shipped font has `ch`: Latin and Latin Extended (every Estonian letter), the general punctuation (the
 * ellipsis, dashes, quotes), the euro and the minus. The pixel font's music and judging symbols (♭ ♯ ✓ ✗ ▲ ↻ ...) are not
 * in it: they stay pixel glyphs inside a sharp line, never a font of the computer (d288).
 */
export function inSharpFont(ch: string): boolean {
  const cp = ch.codePointAt(0) ?? 0;
  return (cp >= 0x20 && cp < 0x250) || (cp >= 0x2000 && cp <= 0x206f) || cp === 0x20ac || cp === 0x2122 || cp === 0x2212;
}

/**
 * `text` with each letter and its mark as one letter. Only letters are composed: composing the whole text would split the
 * half note (`\u{1D15E}`), which Unicode never composes, into a head and a stem no font draws.
 */
function composed(text: string): string {
  return text.replace(/\p{L}\p{M}+/gu, (letter) => letter.normalize('NFC'));
}

/** `text` (composed: a letter and its mark are one letter) cut into runs of letters and runs of symbols, in order. */
export function sharpRuns(text: string): SharpRun[] {
  const runs: SharpRun[] = [];
  for (const ch of composed(text)) {
    const sharp = inSharpFont(ch);
    const last = runs[runs.length - 1];
    if (last && last.sharp === sharp) last.text += ch;
    else runs.push({ text: ch, sharp });
  }
  return runs;
}

/** The font size, in the unit of `capHeight`, whose capitals stand `capHeight` tall. */
export function sharpFontSize(capHeight: number): number {
  return capHeight / SHARP_FONT.capHeight;
}

/** How wide a run of letters is with capitals `capHeight` tall: its letters times the advance, up to a whole unit. */
export function sharpRunWidth(text: string, capHeight: number): number {
  const letters = Array.from(composed(text)).length;
  // the tiny margin keeps a width that is whole in exact arithmetic from rounding up a unit
  return letters === 0 ? 0 : Math.ceil(letters * SHARP_FONT.advance * sharpFontSize(capHeight) - 1e-9);
}

/** How wide one line is: its runs of letters, its symbols by `symbolWidth` (their pixel glyphs), `SHARP_RUN_GAP` between two runs. */
export function sharpLineWidth(text: string, capHeight: number, symbolWidth: (run: string) => number): number {
  const runs = sharpRuns(text);
  return runs.reduce((sum, run, i) => sum + (run.sharp ? sharpRunWidth(run.text, capHeight) : symbolWidth(run.text)) + (i > 0 ? SHARP_RUN_GAP : 0), 0);
}

/**
 * How a line of sharp text is drawn so its capitals stand where the pixel font's do: `capTop` units of room above the
 * capitals (a capital's mark, Õ Ä Š), the baseline `ascent` from the line's top and `descent` under it for a tail, all whole
 * units; lines `lineHeight` apart, as the pixel font's.
 */
export function sharpMetrics(capHeight: number, lineHeight: number): { fontSize: number; ascent: number; descent: number; capTop: number; lineHeight: number } {
  const fontSize = sharpFontSize(capHeight);
  const ascent = Math.ceil(SHARP_FONT.ascent * fontSize);
  return { fontSize, ascent, descent: Math.ceil(SHARP_FONT.descent * fontSize), capTop: ascent - capHeight, lineHeight };
}
