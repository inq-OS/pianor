import { pixelView } from './pixelView.ts';
import { rectRight, type Rect } from './rect.ts';

/**
 * The frame of every screen (d088), top to bottom: the toolbar, one vine line across the screen, the main area
 * (the screen itself), and under the game the on-screen keyboard. Pure: the scenes and the toolbar art only draw this.
 */
export const TOOLBAR_ROWS = 20;
export const VINE_ROWS = 3;
/** Rows above the main area: the toolbar and the vine. */
export const FRAME_ROWS = TOOLBAR_ROWS + VINE_ROWS;
/** The one screen the game is made and tested for (d105): the 1920x1080 full screen, in physical pixels. */
export const TARGET_SCREEN = { width: 1920, height: 1080 } as const;
/**
 * Fine art pixels per layout cell, each way (d110). The finest grid, the one new art is drawn on, is the art canvas:
 * 640 x 360 fine pixels, 3 x 3 screen pixels each on the target screen. Layouts, hit areas, the font and the art drawn before
 * d110 count in cells of 2 x 2 fine pixels, so they carry over exactly at twice their old size.
 */
export const ART_DETAIL = 2;
const TARGET_FINE_ZOOM = 3;
/** The art canvas on the target screen in fine pixels (d110): 640 x 360. */
export const ART_CANVAS = { width: TARGET_SCREEN.width / TARGET_FINE_ZOOM, height: TARGET_SCREEN.height / TARGET_FINE_ZOOM } as const;
/**
 * The layout area every screen is laid out and tested for (d105, d110): the art canvas in cells, 320 x 180 with the toolbar
 * and the vine. The zoom is the largest whole number that keeps at least this much, so a smaller window gets a smaller zoom,
 * never a more cramped layout.
 */
export const FRAME_MIN = { width: ART_CANVAS.width / ART_DETAIL, height: ART_CANVAS.height / ART_DETAIL } as const;
/** The largest fine zoom: 4 screen pixels per fine pixel, 8 per cell. */
export const MAX_FINE_ZOOM = 4;

/**
 * Whether a canvas of `width` x `height` physical pixels is big enough to play (d105, d110): it holds the whole art
 * canvas at one screen pixel per fine pixel (two per cell). AX-3 provisional (d105): smaller, the pixel font is too small to
 * read (AX-0). Below it the game shows only the line `screen.tooSmall` until the window grows.
 */
export function frameFits(width: number, height: number): boolean {
  return Math.min(width / ART_CANVAS.width, height / ART_CANVAS.height) >= 1;
}

/** How many layout cells a picture of `size` fine pixels takes (d110): half each way, rounded up. */
export function fineToCells(size: { w: number; h: number }): { w: number; h: number } {
  return { w: Math.ceil(size.w / ART_DETAIL), h: Math.ceil(size.h / ART_DETAIL) };
}

export interface FrameView {
  /** Whole screen pixels per layout cell: always `ART_DETAIL` times `fine`. */
  scale: number;
  /** Whole screen pixels per fine art pixel (3 on the target screen). */
  fine: number;
  /** The screen's width in art pixels. */
  width: number;
  /** The main area's height in art pixels: the screen less the toolbar and the vine. */
  height: number;
  /** The main area starts this many art rows from the top. */
  top: number;
  /** Whether the toolbar and the vine are drawn above the main area. */
  toolbar: boolean;
  /** The action and inventory band under the main area (ft_1_20): its top in rows from the main area's top; null without it. */
  band: { top: number; rows: number } | null;
}

/**
 * The one flag of the frame's layout for the top toolbar under the band (d115, ft_1_20.AC12; the
 * toolbar is set aside for now, kept in the code so it can come back). Off: the band holds Back, Settings and the
 * player, and the main area has every row above the strip. On: the toolbar and the vine are drawn
 * above the band and hold them, and the main area has the rows between them and the strip. No scene changes when it flips.
 */
export const BAND_KEEPS_TOOLBAR = false;

export interface FrameOptions {
  /** Draw the action and inventory band at the foot (ft_1_20): every framed screen. */
  band: boolean;
  /** With the band: keep the toolbar too. `BAND_KEEPS_TOOLBAR` by default; only tests pass it. */
  toolbar?: boolean;
  /**
   * The screen paints every row itself (the main menu, ft_1_07: its picture and its own board of plates): no toolbar, no
   * vine and no band, whatever `band` says. AX-3 provisional (d088 has a toolbar on every screen).
   */
  whole?: boolean;
  /**
   * The rows of the strip at the foot (ft_1_20, d282: `pinRows`, 0 on a screen with nothing pinned); none when not given.
   */
  bandRows?: number;
}

/**
 * How tall the board is that a talk or an exchange lays over the foot of a painted place (ft_1_21, ft_1_22): the height the old
 * band had, which its pictures are painted for.
 */
export const BOARD_ROWS = 56;

export function frameView(screenWidth: number, screenHeight: number, options: FrameOptions = { band: false }): FrameView {
  const fine = pixelView(screenWidth, screenHeight, { minWidth: ART_CANVAS.width, minHeight: ART_CANVAS.height, maxScale: MAX_FINE_ZOOM }).scale;
  const scale = fine * ART_DETAIL;
  const width = Math.ceil(screenWidth / scale);
  if (options.whole) return { scale, fine, width, height: Math.floor(screenHeight / scale), top: 0, toolbar: false, band: null };
  if (!options.band) return { scale, fine, width, height: Math.ceil(screenHeight / scale) - FRAME_ROWS, top: FRAME_ROWS, toolbar: true, band: null };
  // the band stands on the last whole row, so none of it is cut off at the screen's foot
  const toolbar = options.toolbar ?? BAND_KEEPS_TOOLBAR;
  const top = toolbar ? FRAME_ROWS : 0;
  const rows = options.bandRows ?? 0;
  const height = Math.floor(screenHeight / scale) - rows - top;
  return { scale, fine, width, height, top, toolbar, band: { top: height, rows } };
}

/** What a screen puts on the toolbar; widths in art pixels, the texts measured by the caller. */
export interface ToolbarInput {
  width: number;
  /** The Back door: false on a screen with nowhere to go back to. */
  back: boolean;
  /** The settings gear: false on the settings screen itself. */
  settings: boolean;
  /** The "?" that opens the screen's help (ft_1_97). */
  help?: boolean;
  /** The beetle that reports a bug (ft_1_16); none in a release build. */
  report?: boolean;
  /** The on-screen keyboard switch at the right end: only on the settings screen (a developer's tool, d099). */
  keys: boolean;
  /** The active player's name, rank and XP, or null on a screen without a player (the profile picker, admin). */
  player: { nameWidth: number; rankWidth: number; xpTextWidth: number } | null;
  /** The screen's own buttons, left to right, at full width and as an icon only. */
  items: readonly { width: number; iconWidth: number }[];
}

export interface ToolbarLayout {
  back: Rect | null;
  name: Rect | null;
  rank: Rect | null;
  xpBar: Rect | null;
  /** The XP numbers; null when they did not fit (the bar stays). */
  xpText: Rect | null;
  items: { rect: Rect; iconOnly: boolean }[];
  settings: Rect | null;
  /** The "?" (ft_1_97): left of settings, whose place stays free where there is none; null when not asked for. */
  help: Rect | null;
  /** The beetle (ft_1_16): left of settings and the "?", or in its place where there is none; null when not asked for. */
  report: Rect | null;
  keys: Rect | null;
  /** False when even narrow icons-only items do not fit: a screen's test must fail. */
  fits: boolean;
}

const EDGE = 4;
const GAP = 3;
/** Room between the left group (Back, the player) and the right group (the buttons). */
const SPLIT = 6;
const BUTTON_HEIGHT = 16;
/** The beetle that reports a bug (ft_1_16), left of the gear: a small sign, narrower than a button. */
const REPORT_WIDTH = 12;
/** The room between it and the gear. */
const REPORT_APART = 5;
/** The "?" of the help (ft_1_97), beside the gear: a square, so a crowded bar keeps its room. */
const HELP_WIDTH = BUTTON_HEIGHT;
const BUTTON_Y = (TOOLBAR_ROWS - BUTTON_HEIGHT) / 2;
const ICON_WIDTH = 22;
/** The last step for a bar too full for icons: the icons closer together and only as narrow as the bar needs, at the narrowest a square as high as the button. */
const NARROW_ICON_WIDTH = BUTTON_HEIGHT;
const NARROW_GAP = 2;
/** The most a button with a word and no icon gives up of its width on a bar too full. */
const WORD_SHAVED = 12;
const TEXT_HEIGHT = 7;
const TEXT_Y = Math.floor((TOOLBAR_ROWS - TEXT_HEIGHT) / 2);
const NAME_GAP = 6;
const XP_BAR_WIDTH = 60;
const XP_BAR_HEIGHT = 7;
const XP_GAP = 4;
/** The narrowest a long name is cut to: a few letters and the dot. */
const MIN_NAME_WIDTH = 24;

/**
 * Where everything on the toolbar goes (d088), AX-3 provisional order: at the left Back, the name, the rank and the XP bar
 * with its numbers; at the right the screen's own items, then settings, then the keyboard switch (settings screen only, d099) at the right end. When it
 * does not fit, the XP numbers go first, then the screen's items show as icons only, then those icons narrow to squares,
 * then buttons with only a word give up a little width, then a long name is narrowed.
 */
export function toolbarLayout(input: ToolbarInput): ToolbarLayout {
  for (const [xpNumbers, iconsOnly, narrow] of [[true, false, false], [false, false, false], [false, true, false], [false, true, true]] as const) {
    const layout = place(input, xpNumbers, iconsOnly, narrow);
    if (layout.fits) return layout;
  }
  let last = place(input, false, true, true);
  // a crowded bar without a gear: the beetle takes the gear's free place
  const atEdge = input.report === true && !input.settings;
  if (atEdge) last = place(input, false, true, true, atEdge);
  if (last.fits) return last;
  // items that are a word and no icon share what is missing, each at most `WORD_SHAVED`: its letters are drawn a little smaller
  const words = input.items.filter((item) => item.iconWidth > ICON_WIDTH).length;
  if (words > 0) {
    const missing = (last.name ? rectRight(last.xpBar!) : last.back ? rectRight(last.back) + GAP + 1 : EDGE) + SPLIT - rightStart(last, input.width);
    const shave = Math.min(WORD_SHAVED, Math.ceil(missing / words));
    input = { ...input, items: input.items.map((item) => (item.iconWidth > ICON_WIDTH ? { width: Math.max(ICON_WIDTH, item.width - shave), iconWidth: Math.max(ICON_WIDTH + 1, item.iconWidth - shave) } : item)) };
    last = place(input, false, true, true, atEdge);
    if (last.fits) return last;
  }
  if (!input.player || !last.name) return last;
  // last, a name longer than the name screen allows (an imported save may have 40 letters) gets only the room left;
  // the scene cuts its text to `name.w`
  const over = rectRight(last.xpBar!) + SPLIT - rightStart(last, input.width);
  const nameWidth = Math.max(MIN_NAME_WIDTH, last.name.w - over);
  return place({ ...input, player: { ...input.player, nameWidth } }, false, true, true, atEdge);
}

/** Where the right group starts: the first item, or the beetle, or settings, or the keyboard switch, or the right edge. */
function rightStart(layout: ToolbarLayout, width: number): number {
  return layout.items[0]?.rect.x ?? layout.report?.x ?? layout.help?.x ?? layout.settings?.x ?? layout.keys?.x ?? width - EDGE;
}

function place(input: ToolbarInput, xpNumbers: boolean, iconsOnly: boolean, narrow: boolean, reportAtEdge = false): ToolbarLayout {
  const button = (x: number, w: number): Rect => ({ x, y: BUTTON_Y, w, h: BUTTON_HEIGHT });
  const text = (x: number, w: number): Rect => ({ x, y: TEXT_Y, w, h: TEXT_HEIGHT });

  // the left group
  let x = EDGE;
  const back = input.back ? button(x, ICON_WIDTH) : null;
  if (back) x = rectRight(back) + GAP + 1;
  let name: Rect | null = null;
  let rank: Rect | null = null;
  let xpBar: Rect | null = null;
  let xpText: Rect | null = null;
  if (input.player) {
    name = text(x, input.player.nameWidth);
    rank = text(rectRight(name) + NAME_GAP, input.player.rankWidth);
    xpBar = { x: rectRight(rank) + XP_GAP, y: TEXT_Y, w: XP_BAR_WIDTH, h: XP_BAR_HEIGHT };
    if (xpNumbers) xpText = text(rectRight(xpBar) + XP_GAP, input.player.xpTextWidth);
    x = rectRight(xpText ?? xpBar);
  }
  const leftEnd = x;

  // the right group, from the right edge
  let right = input.width - EDGE;
  let keys: Rect | null = null;
  if (input.keys) {
    keys = button(right - ICON_WIDTH, ICON_WIDTH);
    right = keys.x - GAP;
  }
  let settings: Rect | null = null;
  if (input.settings) {
    settings = button(right - ICON_WIDTH, ICON_WIDTH);
    right = settings.x - GAP;
  }
  let help: Rect | null = null;
  if (input.help) {
    // the gear's place stays free on a screen without one, so the sign is in one place on every screen
    help = button((reportAtEdge ? right : Math.min(right, input.width - EDGE - ICON_WIDTH - GAP)) - HELP_WIDTH, HELP_WIDTH);
    right = help.x - GAP;
  }
  let report: Rect | null = null;
  if (input.report) {
    // one place on every screen, where a gear would be stays free on one without it; apart from the gear, so a press meant for
    // that does not stop the play
    report = button((reportAtEdge ? right : Math.min(right, input.width - EDGE - ICON_WIDTH - GAP) - REPORT_APART) - REPORT_WIDTH, REPORT_WIDTH);
    right = report.x - GAP;
  }
  // an item without an icon keeps its word (its icon width is its whole width, wider than an icon), so it never narrows
  const gap = narrow ? NARROW_GAP : GAP;
  const narrows = (item: { iconWidth: number }) => narrow && item.iconWidth <= ICON_WIDTH;
  const icons = input.items.filter(narrows).length;
  const fixed = input.items.reduce((sum, item) => sum + (narrows(item) ? 0 : item.iconWidth), 0) + gap * Math.max(0, input.items.length - 1);
  const iconWidth = Math.max(NARROW_ICON_WIDTH, Math.min(ICON_WIDTH, Math.floor((right - leftEnd - SPLIT - fixed) / Math.max(1, icons))));
  const widths = input.items.map((item) => (!iconsOnly ? item.width : narrows(item) ? iconWidth : item.iconWidth));
  const itemsWidth = widths.reduce((sum, w) => sum + w, 0) + gap * Math.max(0, widths.length - 1);
  let itemX = right - itemsWidth;
  const items = widths.map((w) => {
    const rect = button(itemX, w);
    itemX += w + gap;
    return { rect, iconOnly: iconsOnly };
  });
  const rightStart = widths.length > 0 ? right - itemsWidth : right;
  return { back, name, rank, xpBar, xpText, items, settings, help, report, keys, fits: leftEnd + SPLIT <= rightStart };
}

/**
 * Where Back (the door) and Settings (the gear) go with the band and no toolbar (Back and Settings
 * stay as the door and the gear in the places they had in the toolbar): the toolbar's own places, now over the
 * top corners of the main area. In rows from the screen's top.
 */
export function frameCorners(width: number, options: { help?: boolean } = {}): { back: Rect; settings: Rect; help: Rect | null; report: Rect } {
  const bar = toolbarLayout({ width, back: true, settings: true, help: options.help === true, report: true, keys: false, player: null, items: [] });
  return { back: bar.back!, settings: bar.settings!, help: bar.help, report: bar.report! };
}
