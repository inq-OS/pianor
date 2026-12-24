/**
 * Where the parts of "The last word" stand (ft_1_85 rule 6): the character stays seen over a sheet with the line sung or
 * played now, and under it the table the cards lie on. The row of rings along the sheet's top is the song so far, one a line.
 * Pure; screen pixels.
 */
import type { Rect } from './rect.ts';

/** One ring of a row that shows how far a game is. */
export interface Ring { readonly x: number; readonly y: number; readonly r: number }

/** `count` rings in a row about the middle of a strip `h` high along the top of a sheet, with a gap after every `group`. */
export function ringRow(sheet: Rect, h: number, count: number, group = count): Ring[] {
  const r = Math.round(h * 0.3), pitch = r * 3.4, place = (i: number) => i * pitch + Math.floor(i / group) * r * 2;
  const first = sheet.x + sheet.w / 2 - place(count - 1) / 2;
  return Array.from({ length: count }, (_, i) => ({ x: Math.round(first + place(i)), y: sheet.y + Math.round(h * 0.6), r }));
}

export interface LastWordPlan {
  /** The table under everything. */
  readonly table: Rect;
  /** The sheet, the strip along its top for the rings, and the staff under that. */
  readonly sheet: Rect;
  readonly staff: Rect;
  /** The sheet and its staff while no card lies on the table: large, over most of it, for the line sung or played. */
  readonly alone: { readonly sheet: Rect; readonly staff: Rect };
  readonly rings: readonly Ring[];
  readonly cards: readonly Rect[];
}

/** Shares of the area's height: where the table begins, the sheet's height with the cards and without, the strip in it, the margin round the cards. */
const SHARE = { top: 0.36, sheet: 0.3, alone: 0.58, strip: 0.055, gap: 0.02 } as const;

export function lastWordPlan(area: Rect, lines: number, cards: number): LastWordPlan {
  const gap = Math.round(area.h * SHARE.gap), strip = Math.round(area.h * SHARE.strip);
  const top = Math.round(area.y + area.h * SHARE.top);
  const table: Rect = { x: area.x, y: top, w: area.w, h: area.y + area.h - top };
  const sheet: Rect = { x: area.x, y: top, w: area.w, h: Math.round(area.h * SHARE.sheet) };
  const staff: Rect = { ...sheet, y: sheet.y + strip, h: sheet.h - strip };
  const alone: Rect = { ...sheet, h: Math.round(area.h * SHARE.alone) };
  const cardW = Math.floor((area.w - gap * (cards + 1)) / cards), cardTop = sheet.y + sheet.h + gap;
  return {
    table, sheet, staff, rings: ringRow(sheet, strip, lines),
    alone: { sheet: alone, staff: { ...alone, y: alone.y + strip, h: alone.h - strip } },
    cards: Array.from({ length: cards }, (_, i) => ({ x: area.x + gap + i * (cardW + gap), y: cardTop, w: cardW, h: area.y + area.h - gap - cardTop })),
  };
}
