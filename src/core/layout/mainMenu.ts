import { LANTERN_PICTURE } from './lantern';
import { frameCorners } from './frame';
import type { Rect } from './rect';

/**
 * The main menu (ft_1_07, the first screen). The lantern over Keri fills the whole screen, with no
 * lower section and the lantern on the right; on the left the players are written one under the other on a sheet of parchment, as the 1991 game would
 * do it rather than plain box buttons. The game's name stands in the sky over the sheet and as far as the lantern's dome. A line for each player; the next empty line is the outline of a button with "+";
 * at the sheet's head, over the names, the bare piano (a button with a picture of a keyboard) and the gear (credits and
 * admin are in the settings), which stay where they are whatever the number of players. The sheet is the parchment scroll
 * every menu shares (`paint/parchmentScroll.ts`): `roll` is the room over its head its roll takes, `foot` the room under
 * the last line. No heading (the sheet says it is the choice
 * of player), no toolbar and no band: the screen paints every row itself.
 * Pure numbers, in layout cells; `ProfilesScene` draws them.
 */
export const MAIN_MENU = {
  /** Lines on the sheet: one for each of the most players a device holds. */
  lines: 8,
  /** The sheet: its width, and how far from the picture's left edge and top it hangs (the roll's open end and its shadow reach past its left). */
  sheet: { w: 88, left: 30, top: 43 },
  /**
   * The game's name in the sky over the sheet, right of the door and clear of the lantern's dome: its box, and how tall its
   * capitals stand, in fine pixels (`paintGameTitle`; `title.test.ts` holds the name to the box).
   */
  title: { left: 28, top: 3, w: 156, h: 46, capital: 46 },
  /** The room over the sheet's head the scroll's roll takes, and the bare parchment under the roll before the two pictures. */
  roll: 28,
  head: 0,
  /**
   * A line of the list: a player's name, or the outlined free place; `margin` is the room the button keeps round its name.
   * The line holds the longest name the name box takes in its widest letters whole, never cut (`nameFit.test.ts`).
   */
  line: { w: 80, h: 13, margin: 8 },
  /**
   * The rows the lines share: up to five stand at their full height; more stand closer, `close` rows further down, for a
   * smaller name on the first line needs the more room under the flourish.
   */
  list: 69,
  close: 3,
  /**
   * The row of pictures at the sheet's head: its height, the parchment between it and the first line (a flourish is drawn
   * there), and the width of the piano (a keyboard of five keys), the academic hat (d145) and the gear.
   */
  tools: { gap: 4, h: 14, piano: 32, hat: 16, gear: 20 },
  /** The curled foot of the scroll under the last line. */
  foot: 0,
} as const;

export interface MainMenuInput {
  /** The screen in layout cells. */
  width: number;
  height: number;
  /** How many players the device has, and whether one more may be added. */
  players: number;
  canAdd: boolean;
  /** Whether the bare piano is offered. */
  piano: boolean;
}

export interface MainMenuLayout {
  /** The picture: the whole screen on the target screen, in the middle of a larger one. */
  picture: Rect;
  /** The game's name, in the sky over the sheet. */
  title: Rect;
  /** The sheet of parchment, as long as the most players a device keeps (`lines`), whoever is written on it. */
  sheet: Rect;
  /** A line for each player, in the order given, from the top down. */
  players: Rect[];
  /** The outlined "+" on the next free line, or null when no player may be added. */
  add: Rect | null;
  /**
   * The bare piano, the academic hat and the gear, side by side at the sheet's head, the gear on the right and the hat in the
   * room between: the same places whatever is written under them, with the piano or without it.
   */
  piano: Rect | null;
  hat: Rect;
  gear: Rect;
  /** The door that leaves the game: in the screen's top left corner, where every screen keeps its Back (ft_1_20 rule 3). */
  door: Rect;
}

export function mainMenuLayout(input: MainMenuInput): MainMenuLayout {
  const { lines, list, close, sheet, roll, head, line, tools, foot } = MAIN_MENU;
  const written = input.players + (input.canAdd ? 1 : 0);
  if (written > lines) throw new Error(`the main menu's sheet holds ${lines} lines, not ${input.players} players${input.canAdd ? ' and a free place' : ''}`);
  const picture: Rect = { x: Math.floor((input.width - LANTERN_PICTURE.w) / 2), y: Math.max(0, Math.floor((input.height - LANTERN_PICTURE.h) / 2)), w: LANTERN_PICTURE.w, h: LANTERN_PICTURE.h };
  const top = picture.y + sheet.top, toolsY = top + roll + head;
  // the two pictures lie at the sheet's head, so no line written or wiped under them moves them
  const first = toolsY + tools.h + tools.gap;
  // the sheet is always as long as the most players a device keeps, so it never grows or shrinks as players come and go
  const paper: Rect = { x: picture.x + sheet.left, y: top, w: sheet.w, h: first + list + foot - top };
  const left = paper.x + Math.floor((sheet.w - line.w) / 2);
  const full = written * line.h <= list, h = full ? line.h : Math.floor((list - close) / written);
  const place = (i: number): Rect => ({ x: left, y: first + (full ? 0 : close) + i * h, w: line.w, h });
  const title: Rect = { x: picture.x + MAIN_MENU.title.left, y: picture.y + MAIN_MENU.title.top, w: MAIN_MENU.title.w, h: MAIN_MENU.title.h };
  return {
    picture,
    title,
    sheet: paper,
    players: Array.from({ length: input.players }, (_, i) => place(i)),
    add: input.canAdd ? place(input.players) : null,
    piano: input.piano ? { x: left, y: toolsY, w: tools.piano, h: tools.h } : null,
    hat: { x: left + tools.piano + Math.floor((line.w - tools.piano - tools.hat - tools.gear) / 2), y: toolsY, w: tools.hat, h: tools.h },
    gear: { x: left + line.w - tools.gear, y: toolsY, w: tools.gear, h: tools.h },
    door: frameCorners(input.width).back,
  };
}
