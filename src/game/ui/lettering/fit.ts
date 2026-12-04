import { letteringGlyph, SPACE, X_HEIGHT } from './glyphs';
import { canLetter, letteringAdvance, renderLettering, SETS, sized, type Ink, type LetteringPicture, type LetteringSet } from './lettering';

/**
 * A name or title fitted to the room a screen gives it in the display lettering (d321), and the painted pictures kept so a
 * redraw paints nothing again. Pure TypeScript: the scenes draw what this returns (`LetteringText`).
 */

/** The dots a cut text ends in: the lettering has no ellipsis glyph, so three full stops (`clipToWidth` writes `…`). */
export const LETTERING_CUT = '...';

export interface LetteringMeasure {
  readonly set: LetteringSet;
  /** The small letters' height in screen pixels. */
  readonly xHeight: number;
  readonly caps?: boolean;
}

/**
 * How far `text` reaches across the screen, in screen pixels: its pen's run along the line, turned by the set's rise (the
 * angled set's line climbs 13 degrees, so it is a little shorter across than along).
 */
export function letteringWidth(text: string, m: LetteringMeasure): number {
  const along = letteringAdvance(text, m.set, m.caps === true) * (m.xHeight / X_HEIGHT);
  return along * Math.cos((SETS[m.set].turn * Math.PI) / 180);
}

export interface LetteringFit {
  /** The text as written: whole, or cut at whole letters and ending in `LETTERING_CUT`. */
  readonly text: string;
  /** The small letters' height it is written at, in whole screen pixels. */
  readonly xHeight: number;
}

/**
 * How far `text`'s ink climbs above the start of its line, in screen pixels: the top of each letter, carried up by the
 * set's lean and the line's rise (the angled set's line climbs 13 degrees, so its last letters stand highest).
 */
export function letteringClimb(text: string, m: LetteringMeasure): number {
  const { hand, lean, turn } = SETS[m.set];
  const t = Math.tan((lean * Math.PI) / 180),
    c = Math.cos((turn * Math.PI) / 180),
    s = Math.sin((turn * Math.PI) / 180);
  let x = 0,
    most = 0;
  for (const { ch, size } of sized(text, m.caps === true)) {
    const glyph = letteringGlyph(ch, hand);
    const advance = size * (ch === ' ' ? SPACE : (glyph?.advance ?? SPACE));
    let top = 0;
    for (const st of glyph?.strokes ?? []) for (const [, y] of st.pts) top = Math.max(top, y * size);
    // the letter's top at the far end of its place on the line, after the lean and the line's turn
    most = Math.max(most, (x + advance + t * top) * s + top * c);
    x += advance;
  }
  return most * (m.xHeight / X_HEIGHT);
}

/**
 * `text` in `room` screen pixels across, and when `rise` is given climbing no more than `rise` pixels over its line's
 * start (`letteringClimb`): at `xHeight` when it fits, else written smaller down to `least`, and only below that cut at
 * whole letters with `LETTERING_CUT`, as the sharp text is shrunk and then cut (d338). Null when the lettering lacks one
 * of its characters: the screen then writes it in the sharp text.
 */
export function fitLettering(text: string, opts: LetteringMeasure & { readonly room: number; readonly least: number; readonly rise?: number }): LetteringFit | null {
  if (!canLetter(text)) return null;
  const base = { set: opts.set, caps: opts.caps === true };
  // both measures grow with the size: the largest size at which each fits
  const largest = (t: string): number => {
    const unit = { ...base, xHeight: 1 };
    const across = opts.room / letteringWidth(t, unit);
    return opts.rise === undefined ? across : Math.min(across, opts.rise / letteringClimb(t, unit));
  };
  const most = largest(text);
  if (most >= opts.xHeight) return { text, xHeight: opts.xHeight };
  const least = Math.min(opts.xHeight, opts.least);
  if (Math.floor(most) >= least) return { text, xHeight: Math.floor(most) };
  const letters = Array.from(text);
  for (let n = letters.length - 1; n > 0; n--) {
    const cut = `${letters.slice(0, n).join('').trimEnd()}${LETTERING_CUT}`;
    if (largest(cut) >= least) return { text: cut, xHeight: least };
  }
  return { text: '', xHeight: least };
}

/** A painted text with the box its ink fills, in the picture's pixels, and the key it is kept under. */
export interface LetteredPicture {
  readonly key: string;
  readonly picture: LetteringPicture;
  readonly ink: { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };
}

/**
 * How many painted texts are kept (each some ten to a few hundred kilobytes): the main menu's eight names, the book's titles,
 * the drawers' labels and an open drawer's cards; the oldest goes first.
 */
const KEPT = 64;
const kept = new Map<string, LetteredPicture>();

/**
 * `text` painted in the lettering, painted once for each set, size and ink and kept: the main menu and the books are drawn
 * again on every change, and painting a name at the screen's resolution takes some tens of milliseconds, which a redraw
 * should not pay again.
 */
export function letteredPicture(text: string, opts: LetteringMeasure & { readonly ink: Ink }): LetteredPicture {
  const key = letteringKey(text, opts);
  const found = kept.get(key);
  if (found) return found;
  const picture = renderLettering(text, { set: opts.set, xHeight: opts.xHeight, ink: opts.ink, caps: opts.caps === true });
  const made: LetteredPicture = { key, picture, ink: inkBox(picture) };
  if (kept.size >= KEPT) kept.delete(kept.keys().next().value!);
  kept.set(key, made);
  return made;
}

/** The name a painted text is kept under, and its texture too: one for each text, set, size and ink. */
export function letteringKey(text: string, opts: LetteringMeasure & { readonly ink: Ink }): string {
  return `lettering:${opts.set}:${opts.caps === true ? 'caps' : 'as'}:${opts.xHeight}:${inkKey(opts.ink)}:${text}`;
}

/** The painted text kept under `key`, or undefined when it has not been painted (or was let go): painting it is then a job. */
export function keptLettering(key: string): LetteredPicture | undefined {
  return kept.get(key);
}

const inkKey = (ink: Ink): string => [ink.shadow, ink.edge, ink.body, ink.shade, ink.light].map((c) => (c === null ? '-' : c.toString(16))).join('.');

/** The box of the picture's pixels that carry ink (half opaque or more); the whole picture when it has none. */
function inkBox(pic: LetteringPicture): LetteredPicture['ink'] {
  let left = pic.width,
    top = pic.height,
    right = 0,
    bottom = 0;
  for (let y = 0; y < pic.height; y++)
    for (let x = 0; x < pic.width; x++)
      if (pic.rgba[(y * pic.width + x) * 4 + 3]! >= 128) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x + 1);
        bottom = Math.max(bottom, y + 1);
      }
  return right > left ? { left, top, right, bottom } : { left: 0, top: 0, right: pic.width, bottom: pic.height };
}
