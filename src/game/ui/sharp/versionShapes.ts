import { complexityOf } from '../../../core/properties/complexity';
import { C } from '../pixel/palette';
import { INSIGNIA_HEIGHT, INSIGNIA_WIDTH, insigniaIcon } from './insigniaShapes';
import { quarterNote } from './practiceIcons';
import { ellipse, line, polygon, pt, rect, scaleParts, text, type SharpIcon, type SharpPart } from './shapes';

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

export const VERSION_BUTTON = { w: 44, h: 12 } as const;

/** The version playing now, on the button beside the title: its insignia, smaller, and an arrow down that says there are others. */
export function versionButtonIcon(points: number | null): SharpIcon {
  const complexity = points === null ? null : complexityOf(points);
  const k = VERSION_BUTTON.h / INSIGNIA_HEIGHT;
  return {
    width: VERSION_BUTTON.w, height: VERSION_BUTTON.h,
    parts: [
      ...scaleParts(insigniaIcon(complexity?.grade ?? null, complexity?.stars ?? 0).parts, k, pt(0, 0), pt(0, 0)),
      { kind: 'polygon', points: [pt(36, 4.5), pt(42, 4.5), pt(39, 8.5)], fill: C.white },
    ],
  };
}

export const VERSION_SIGN = { w: 13, h: 11 } as const;

/** The sign of a song of more than one version on its card (ft_1_80 rule 1): sheets one behind another, one for each version, three at most. */
export function versionSign(count: number): SharpIcon {
  const sheets = Math.min(3, count);
  return {
    width: VERSION_SIGN.w, height: VERSION_SIGN.h,
    parts: Array.from({ length: sheets }, (_, i) => sheets - 1 - i).flatMap((back): SharpPart[] => [
      rect(back * 2.4, (2 - back) * 1.4, 7.6, 8, C.umberDark, 0.6),
      rect(back * 2.4 + 0.8, (2 - back) * 1.4 + 0.8, 6, 6.4, C.cream, 0.3),
      ...(back === 0 ? [line([pt(2, 5.9), pt(5.6, 5.9)], 0.7, C.umberDark), line([pt(2, 7.8), pt(5.6, 7.8)], 0.7, C.umberDark)] : []),
    ]),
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
