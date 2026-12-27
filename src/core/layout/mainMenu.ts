import { LANTERN_PICTURE } from './lantern';
import { frameCorners } from './frame';
import type { Rect } from './rect';

/**
 * The main menu (ft_1_07, the first screen). The lantern over Keri fills the whole screen, with no
 * lower section and the lantern on the right; on the left the players are written one under the other on a sheet of parchment, as the 1991 game would
 * do it rather than plain box buttons. The game's name stands in the sky over the sheet and as far as the lantern's dome. A line for each player, all of one height however many they are; the next empty line is the outline of a button with "+".
 * What is no player's stands off the sheet, in the picture's top right corner: the gear (credits and admin are in the
 * settings) where every screen has it, under it the own pieces (a button with a picture of a keyboard) and the academic hat. The sheet is the parchment scroll
 * every menu shares (`paint/parchmentScroll.ts`): `roll` is the room over its head its roll takes. No heading (the sheet says it is the choice
 * of player), no toolbar and no band: the screen paints every row itself.
 * Pure numbers, in layout cells; `ProfilesScene` draws them.
 */
export const MAIN_MENU = {
  /** Lines on the sheet: one for each of the most players a device holds. */
  lines: 8,
  /** The sheet: its width, and how far from the picture's left edge and top it hangs (the roll's open end and its shadow reach past its left). */
  sheet: { w: 88, left: 30, top: 54 },
  /**
   * The game's name in the sky over the sheet, right of the door and clear of the lantern's dome; the flourish under it
   * stands just over the scroll's roll. Its box, and how tall its capitals stand, in fine pixels (`paintGameTitle`; `title.test.ts` holds the name to the box).
   */
  title: { left: 28, top: 1, w: 160, h: 57, capital: 43 },
  /** The room over the sheet's first line the scroll's roll takes. */
  roll: 24,
  /**
   * A line of the list: a player's name, or the outlined free place; `margin` is the room the button keeps round its name.
   * The line holds the longest name the name box takes in its widest letters whole, never cut (`nameFit.test.ts`).
   */
  line: { w: 80, h: 11, margin: 8 },
  /** The keyboard of the own pieces (an octave) and the academic hat (d145), one under the other below the corner's gear: their sizes, the first one's top, the gap between them, and their distance from the screen's right edge. */
  tools: { top: 21, gap: 5, right: 3, piano: { w: 32, h: 12 }, hat: { w: 20, h: 13 } },
} as const;

export interface MainMenuInput {
  /** The screen in layout cells. */
  width: number;
  height: number;
  /** How many players the device has, and whether one more may be added. */
  players: number;
  canAdd: boolean;
  /** Whether the keyboard (the own pieces) is offered. */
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
  /** The gear in the screen's top right corner, where every screen keeps it (ft_1_20 rule 3), the keyboard of the own pieces and the academic hat under it: the same places whatever is written on the sheet, with the piano or without it. */
  piano: Rect | null;
  hat: Rect;
  gear: Rect;
  /** The door that leaves the game: in the screen's top left corner, where every screen keeps its Back (ft_1_20 rule 3). */
  door: Rect;
}

export function mainMenuLayout(input: MainMenuInput): MainMenuLayout {
  const { lines, sheet, roll, line, tools } = MAIN_MENU, corners = frameCorners(input.width);
  const written = input.players + (input.canAdd ? 1 : 0);
  if (written > lines) throw new Error(`the main menu's sheet holds ${lines} lines, not ${input.players} players${input.canAdd ? ' and a free place' : ''}`);
  const picture: Rect = { x: Math.floor((input.width - LANTERN_PICTURE.w) / 2), y: Math.max(0, Math.floor((input.height - LANTERN_PICTURE.h) / 2)), w: LANTERN_PICTURE.w, h: LANTERN_PICTURE.h };
  const top = picture.y + sheet.top, first = top + roll;
  // the sheet is always as long as the most players a device keeps, so it never grows or shrinks as players come and go
  const paper: Rect = { x: picture.x + sheet.left, y: top, w: sheet.w, h: roll + lines * line.h };
  const left = paper.x + Math.floor((sheet.w - line.w) / 2);
  const place = (i: number): Rect => ({ x: left, y: first + i * line.h, w: line.w, h: line.h });
  const edge = input.width - tools.right, pianoY = picture.y + tools.top;
  const title: Rect = { x: picture.x + MAIN_MENU.title.left, y: picture.y + MAIN_MENU.title.top, w: MAIN_MENU.title.w, h: MAIN_MENU.title.h };
  return {
    picture,
    title,
    sheet: paper,
    players: Array.from({ length: input.players }, (_, i) => place(i)),
    add: input.canAdd ? place(input.players) : null,
    piano: input.piano ? { x: edge - tools.piano.w, y: pianoY, ...tools.piano } : null,
    // in the middle under the piano
    hat: { x: edge - Math.floor((tools.piano.w + tools.hat.w) / 2), y: pianoY + tools.piano.h + tools.gap, ...tools.hat },
    gear: corners.settings,
    door: corners.back,
  };
}
