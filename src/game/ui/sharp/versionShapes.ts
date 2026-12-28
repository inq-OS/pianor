import { complexityOf } from '../../../core/properties/complexity';
import { C } from '../pixel/palette';
import { INSIGNIA_HEIGHT, INSIGNIA_WIDTH, insigniaIcon } from './insigniaShapes';
import { quarterNote } from './practiceIcons';
import { ellipse, line, polygon, pt, scaleParts, text, type SharpIcon, type SharpPart } from './shapes';

/** What a version of a song shows of itself: how hard (null: not known), its shortest note in quarters, and its bars. */
export interface VersionFacts {
  points: number | null;
  shortest: number;
  bars: number;
  /** How many notes: only where the versions would look the same without it. */
  notes?: number;
}

const NOTE_X = INSIGNIA_WIDTH + 8;
const BARS_X = NOTE_X + 10;
const BARS_WIDTH = 20;
/** The room of the note count after its note. */
const COUNT_WIDTH = 24;

export const VERSION_ROW_HEIGHT = INSIGNIA_HEIGHT;
const countRoom = (facts: VersionFacts): number => (facts.notes === undefined ? 0 : COUNT_WIDTH);
export const versionRowWidth = (facts: VersionFacts): number => BARS_X + countRoom(facts) + BARS_WIDTH;

/** How many flags the note of `quarters` has: an eighth (its triplet too) one, a sixteenth two, shorter three. */
const flagsOf = (quarters: number): number => (quarters >= 1 ? 0 : quarters >= 1 / 3 ? 1 : quarters >= 1 / 6 ? 2 : 3);

/** Whether two of the versions would show the same insignia (to a quarter of a star), shortest note and bars. */
export function versionsLookAlike(versions: readonly VersionFacts[]): boolean {
  const looks = versions.map(({ points, shortest, bars }) => {
    const c = points === null ? null : complexityOf(points);
    return [c?.grade, c && Math.round(c.stars * 4), shortest >= 2, flagsOf(shortest), bars].join();
  });
  return new Set(looks).size < looks.length;
}

/** A version's line in the practice screen's choice (ft_1_80 rule 4): its difficulty insignia, its shortest note, its bars between two barlines; in ink on the lit choice. */
export function versionRow(facts: VersionFacts, lit: boolean): SharpIcon {
  const ink = lit ? C.ink : C.white;
  const flags = flagsOf(facts.shortest);
  const stem = NOTE_X + 1.75;
  const complexity = facts.points === null ? null : complexityOf(facts.points);
  const barsX = BARS_X + countRoom(facts);
  const middle = barsX + BARS_WIDTH / 2;
  const parts: SharpPart[] = [
    ...insigniaIcon(complexity?.grade ?? null, complexity?.stars ?? 0).parts,
    ...quarterNote(NOTE_X, 12.6, 2.5, ink, { rx: 2.2, ry: 1.6, open: facts.shortest >= 2 }),
    ...Array.from({ length: flags }, (_, i) => line([pt(stem, 2.9 + i * 2.4), pt(stem + 3, 5.6 + i * 2.4)], 1.1, ink)),
    line([pt(barsX + 0.5, 3), pt(barsX + 0.5, 13)], 0.9, ink, 'butt'),
    line([pt(barsX + BARS_WIDTH - 0.5, 3), pt(barsX + BARS_WIDTH - 0.5, 13)], 0.9, ink, 'butt'),
    text(`${facts.bars}`, middle, 5, 6, ink),
  ];
  if (facts.notes !== undefined) parts.push(text(`×${facts.notes}`, BARS_X - 3, 5, 6, ink, 'left'));
  return { width: versionRowWidth(facts), height: VERSION_ROW_HEIGHT, parts };
}

export const VERSION_SIGN = { w: 13, h: 11 } as const;

/** Each sheet's paper, the front one first: one further back lies in the shade of those before it. */
const SHEET_PAPER = [C.cream, C.buffLight, C.buff] as const;
/** A sheet of music in the sign: its size, its turned corner, and how far the one behind it stands to the right and up. */
const SHEET = { w: 8, h: 9, corner: 2.4, right: 2.2, up: 0.8 };

/** One sheet, its lower left corner at (`x`, `foot`), with an ink edge and the corner at its top right cut off. */
function sheet(x: number, foot: number, paper: number): SharpPart[] {
  const outline = (inset: number) => {
    const l = x + inset, r = x + SHEET.w - inset, t = foot - SHEET.h + inset, b = foot - inset, c = SHEET.corner - inset * 0.4;
    return [pt(l, t), pt(r - c, t), pt(r, t + c), pt(r, b), pt(l, b)];
  };
  return [polygon(outline(0), C.umberDark), polygon(outline(0.65), paper)];
}

/**
 * The sign of a song of more than one version, on its card, its details tab and the button in practice (ft_1_80 rule 1):
 * sheets of music one behind another, one for each version, three at most. The front one has its corner turned over and a
 * pair of eighth notes on it; the ones behind darken.
 */
export function versionSign(count: number): SharpIcon {
  const sheets = Math.min(3, Math.max(1, count));
  const foot = VERSION_SIGN.h - 0.2;
  const top = foot - SHEET.h, right = SHEET.w;
  return {
    width: VERSION_SIGN.w, height: VERSION_SIGN.h,
    parts: [
      ...Array.from({ length: sheets }, (_, i) => sheets - 1 - i).flatMap((back) => sheet(back * SHEET.right, foot - back * SHEET.up, SHEET_PAPER[back]!)),
      polygon([pt(right - SHEET.corner, top), pt(right, top + SHEET.corner), pt(right - SHEET.corner, top + SHEET.corner)], C.umber),
      ellipse(2.4, foot - 2, 1.05, 0.8, { fill: C.ink }), ellipse(5.4, foot - 2.4, 1.05, 0.8, { fill: C.ink }),
      polygon([pt(2.8, foot - 6), pt(6.4, foot - 6.4), pt(6.4, foot - 5.1), pt(2.8, foot - 4.7)], C.ink),
      line([pt(3.1, foot - 5.6), pt(3.1, foot - 2)], 0.6, C.ink, 'butt'), line([pt(6.1, foot - 6), pt(6.1, foot - 2.4)], 0.6, C.ink, 'butt'),
    ],
  };
}

/** Where the insignia stands on the button, after the sheets. */
const BUTTON_INSIGNIA_X = VERSION_SIGN.w + 3;

export const VERSION_BUTTON = { w: BUTTON_INSIGNIA_X + 44, h: 12 } as const;

/** On the button beside the title: the sheets the song's card has in the book, the insignia of the version playing now, smaller, and an arrow down. */
export function versionButtonIcon(points: number | null, count: number): SharpIcon {
  const complexity = points === null ? null : complexityOf(points);
  const x = BUTTON_INSIGNIA_X;
  return {
    width: VERSION_BUTTON.w, height: VERSION_BUTTON.h,
    parts: [
      ...scaleParts(versionSign(count).parts, 1, pt(0, 0), pt(0, 0.5)),
      ...scaleParts(insigniaIcon(complexity?.grade ?? null, complexity?.stars ?? 0).parts, VERSION_BUTTON.h / INSIGNIA_HEIGHT, pt(0, 0), pt(x, 0)),
      polygon([pt(x + 36, 4.5), pt(x + 42, 4.5), pt(x + 39, 8.5)], C.white),
    ],
  };
}

/** Scissors: this version leaves the song (ft_1_80 rule 8). */
export function cutSign(ink: number): SharpIcon {
  return {
    width: 10, height: 10,
    parts: [
      line([pt(1.2, 1), pt(7, 6.8)], 1.1, ink), line([pt(8.8, 1), pt(3, 6.8)], 1.1, ink),
      ellipse(2.1, 8, 1.5, 1.5, { stroke: ink, width: 1 }), ellipse(7.9, 8, 1.5, 1.5, { stroke: ink, width: 1 }),
    ],
  };
}

/** The stack of sheets with a plus: another piece joins this song (ft_1_80 rule 8). */
export function joinSign(): SharpIcon {
  const sheets = versionSign(2);
  return { width: 22, height: VERSION_SIGN.h, parts: [...sheets.parts, line([pt(15, 5.5), pt(21, 5.5)], 1.3, C.white, 'butt'), line([pt(18, 2.5), pt(18, 8.5)], 1.3, C.white, 'butt')] };
}

/** A triangle to the page before or the next one. */
export function pageSign(next: boolean, ink: number): SharpIcon {
  return { width: 6, height: 8, parts: [polygon(next ? [pt(0.5, 0), pt(5.5, 4), pt(0.5, 8)] : [pt(5.5, 0), pt(0.5, 4), pt(5.5, 8)], ink)] };
}
