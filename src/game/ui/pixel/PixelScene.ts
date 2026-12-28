import Phaser from 'phaser';
import type { BarNumbering } from '../../../core/chart/shortBars';
import { LIST_BOTTOM_MARGIN, pagerBoxes } from '../../../core/layout/cardGrid';
import type { PageSlice } from '../../../core/layout/paging';
import { ART_DETAIL, FRAME_ROWS, VINE_ROWS, frameCorners, frameView, toolbarLayout, type FrameView } from '../../../core/layout/frame';
import { BUBBLE_SLOTS, PIN_EDGE, SLIDER_CELLS, bubbleLayout, nextChoice, settingsBar, settingsColumn, settingsTooltipBox, crosshairLines, sausageOutline, bubbleRing, bubblePress, bubbleTooltipBox, cellSpan, keyBadgeBox, pinFlow, PIN_DENSE, pinRows, sliderArc, sliderFraction, sliderPoint, sliderStep, twoFingerTap, twoFingersSlid, wheelChoice, type BubbleLayout, type SliderArc } from '../../../core/layout/bubble';
import type { PixelView } from '../../../core/layout/pixelView';
import type { EndKeys } from '../../../core/navigation/pianoNavigation';
import { planLines, rowTags } from '../../../core/layout/navLines';
import { rectCentre, type Rect } from '../../../core/layout/rect';
import { dropMenuLayout, rowStep } from '../../../core/layout/dropMenu';
import { WHEEL_STEPS_IDLE, slideBarLayout, slideFraction, slideValueAt, wheelSteps, type SlideBarLayout, type SlideRange } from '../../../core/layout/slideBar';
import { rowTooltipBox } from '../../../core/layout/tooltip';
import { t, type StringKey } from '../../../core/text/strings';
import { clipToWidth, fitToWidth, PLATE_MIN_SCALE } from '../../../core/text/clip';
import { PianoNavigator, type PianoPlay, type PianoTarget } from '../piano/PianoNavigator';
import { BOARD_H, PianoWriting } from '../piano/PianoWriting';
import { FOCUS_LAYOUT, initialFocus, moveFocus, refocus, type FocusLayout, type FocusMove } from '../../../core/layout/focus';
import { panelBitmap } from './frames';
import { CORNER_LOOKS, REPORT_BEETLE, type CornerSymbol } from './cornerArt';
import { ICONS } from './iconArt';
import { TOOL_ICONS } from './toolArt';
import { pressableNow, type PressableScene } from './pressable';
import { heldAgain, type PressPlace } from './heldPress';
import { overOrNear, restingPreview } from './restingPreview';
import { settle } from '../../saveSign';
import type { ExercisePay, ExercisePot, ExerciseWorth } from '../../../core/progression/exercisePay';
import type { LinePay } from '../../../core/progression/playXp';
import type { ProgressSummary } from '../../../core/progression/profile';
import { risenMarks } from './risenMarks';
import { signOnly } from './itemArt';
import { PALETTE, C } from './palette';
import { NAV_TAG_SMALL } from '../sharp/pianoNavShapes';
import { createBitmap, flipX, fromAscii, recolor, type Bitmap } from './bitmap';
import { MARK } from '../../../core/text/marks';
import { LiveImage, OVER_STAFF_DEPTH, PixelBar, PixelButton, PixelImage, PixelText, TiledImage, type PixelButtonOptions, type RgbaArt } from './PixelObjects';
import { BACKPACK, bagPaper, bagSide, BAG_CELL, BAG_PAD, BUBBLE_ALPHA, choicePatch, choicesSausage, CHOICE_SIZE, plateColours, stripBitmap, wornChip } from './bubbleArt';
import { LiveWaterPlayer } from './liveWater';
import type { LiveWater } from './paint/live';
import { TITLE_X, TOP_BAR } from './playBars';
import { DESK_PALETTE, paintBeam, paintDesk } from './paint/desk';
import { paintedOnce } from './paintedOnce';
import { CARD_PALETTE, RIBBON_TAIL, paintCard, paintRibbon } from './paint/card';
import { PARCHMENT_SCROLL_PALETTE, PARCHMENT_SHADOW, paintParchmentScroll, parchmentScrollFrame } from './paint/parchmentScroll';
import { angleOnTable, onTable, type Table } from '../../../core/layout/table';
import type { SkyPhase } from '../../../core/sky/skyPhase';
import { mapPaperBox, mapPaperPalette, MAP_PAPER_SHADOW, MAP_SHADOW, paintMapPaper, type MapLie, type StageOnMap } from './paint/mapPaper';
import { BOOK_PALETTE, PAGE_TURN, pageCorners, paintBook, paintFolio, paintPageTurn } from './paint/book';
import { RULING_PALETTE, paintRuling } from './paint/register';
import { REGISTER, registerLayout, type RegisterLayout } from '../../../core/layout/register';
import { BOOK_PAGE, bookPages } from '../../../core/layout/bookPages';
import { contextOf, MIDI_CHANGED } from '../../context';
import { fullAccess } from '../../fullAccess';
import { ABILITY_GRADES, abilityGrade, rollPlayer, stepPlayer, TUNE_STEP, type AbilityGrade, type Tunable } from '../../../core/autoplay';
import { topSpot, type TopSpan } from '../../../core/layout/topSpot';
import { autoPlayPanel, AUTO_PANEL_ROWS } from '../../../core/layout/autoPlayPanel';
import { motionAllowed } from '../../motion';
import { CAP_HEIGHT, LINE_GAP, LINE_HEIGHT, measure, drawnText, sharpMeasure, sharpWrap, wrap, type TextOptions } from './font';
import { CHIP_PAD, MARK_ACCENTS, markChipBitmap, markTipBitmap } from './markChip';
import { SharpText, type SceneText } from './SharpText';
import { writingBox } from '../sharp/inkShapes';
import { namedIcon } from '../sharp/namedIcon';
import { SharpImage } from '../sharp/SharpImage';
import type { SharpIcon } from '../sharp/shapes';
import { STEP_MARKS_WIDTH, stepMarks } from '../sharp/stepMarks';
import type { WindWay } from './paint/motion';
import { cloudX, fadeWeights, type CloudCourse } from './windMotion';
import { STILL_AIR, type Air } from './windField';
import type { Mote } from './motes';
import { DECKS, deckSlide, deckTiles } from './overcast';
import { BURSTS, burstsAt, RAIN_SHEETS, rainSlide, rainTile, type RainDepth } from './rain';
import { gullLook, type Flock } from './flock';
import type { LoadedPictures } from './pack';
import { fitLettering, keptLettering, letteredPicture, letteringKey, type LetteringFit } from '../lettering/fit';
import type { Ink, LetteringSet } from '../lettering/lettering';
import { LetteringText } from '../lettering/LetteringText';
import type { StaffLayout } from '../../../core/layout/staffTypes';
import { isOpenOverlay, startScene, type SceneKey } from '../../scenes';
import { HELP_RULES } from '../../../core/help/help';
import { HELP_WAITS, type HelpColours, type HelpTopic } from '../../../core/help/topics';
import { SCREEN_TOPICS } from '../../help/screens';
import type { ScreenArea } from '../../HelpScene';

/** The pale box behind the "?" where an answer goes, and the same box after a wrong key. */
export const QUESTION_FILL = 0xe3ecf7;
const WRONG_FILL = 0xf4c7c3;

/** Between two parts of a line of marks. */
const MARK_GAP = 2;
/** A part of a line of marks (`markLine`): text, an icon, or art on the fine grid. */
export type MarkPart = string | Bitmap | { fine: Bitmap | RgbaArt };

/** What `drawAnswerSlot` drew, in the over-staff layer's pixels: the box's left edge and width, its top and bottom, one staff space. */
export interface AnswerSlot {
  layer: Phaser.GameObjects.Container;
  g: Phaser.GameObjects.Graphics;
  /** The "?", one for each key asked at once. */
  marks: SceneText[];
  x: number;
  w: number;
  y1: number;
  y2: number;
  S: number;
}

/**
 * The strip's free stretch (art pixels): between its left group and the settings bar, or the main action where there is no
 * bar; with a bar, `bar` is its left edge and `wide` where the stretch would end without it (ft_1_20.AC31).
 */
export interface StripFree {
  left: number;
  right: number;
  top: number;
  rows: number;
  bar?: number;
  wide?: number;
}

/** One of a screen's own buttons on the toolbar (d088): `iconOnly` when the bar is full, so give it an icon. */
export interface ToolbarItem {
  label: string;
  icon?: Bitmap;
  /** Width in art pixels with its label; an icon-only item is 22 wide. Default: the label's width plus a margin. */
  width?: number;
  /** Lit, like a tab that is chosen. */
  active?: boolean;
  /** A press of it is offered now (the slower tempo after missed laps): framed as the main action is, and not lit, for nothing is switched on. */
  offered?: boolean;
  /** A band slot on a purple ground: the item a click on the staff writes with (`setArmed`). */
  armed?: boolean;
  /** Always the picture only, 22 wide, with the label as its name (a hint switch); otherwise only when the bar is full. */
  iconOnly?: boolean;
  /**
   * A short value drawn beside the picture in a cell of the strip (the note trainer's step number), which takes the cells
   * it needs; the label stays the item's name (its tooltip when it has none). Elsewhere the item shows as usual.
   */
  value?: string;
  /** The icon is on the fine grid (d110): an item's picture in a slot of the band (`itemArt.ts`). */
  fineIcon?: boolean;
  tooltip?: string;
  /** Dim and pressing it does nothing (a step that is at its end, a tempo at its slowest). */
  disabled?: boolean;
  /** Draw the label as written (a dynamic such as `mf`, a finger number). */
  keepCase?: boolean;
  /**
   * An opening item (ft_1_20 rule 2) that opens a drop-down of choices from its own cell or slot (`openMenu`); its
   * `onClick` is then not called. A `group` holds settings of their own, not the values of one: pressed again on the settings
   * bar it closes, and never steps one of them (ft_1_20.AC31).
   */
  menu?: { items: () => readonly (MenuItem | null)[]; cell: { w: number; h: number }; columns: number; group?: boolean };
  /**
   * The wheel over the item in the strip (ft_1_20.AC16): by default an item with choices steps through them; `false` leaves
   * it alone (a choice a stray scroll must not change, practice's way to play); a function is told one notch up (1) or down (-1).
   */
  wheel?: false | ((direction: 1 | -1) => void);
  /** Hears the button made for the item, so a screen can change its label, picture or light later without drawing again. */
  ref?: (button: PixelButton) => void;
  /** The key that does what the item does (the piece maker): drawn on the item while `shortcutsShown`, and always in the bubble. */
  shortcut?: string;
  /** The screen's main action (Play again, Done): it stands at the right end of the strip, in the same place on every screen (ft_1_20, d282). */
  main?: boolean;
  /** Goes on to what comes next (the next round, Again after the last): Space and Enter press it, wherever no button is chosen by the keys (ft_Y_13.AC7). */
  goesOn?: boolean;
  /** Stands in the strip with a little room on both sides, so it is not pressed for its neighbour (the teacher's hat, ft_1_26.AC13). */
  apart?: boolean;
  /** A worn option (note names, fingers): picked in the bubble it switches and leaves the bubble open, and while on it stands lit beside More. */
  worn?: boolean;
  /** A bubble option's preview (d286): drawn while the pointer rests on it, taken away when it leaves or the bubble closes. */
  preview?: (on: boolean) => void;
  /**
   * A bubble option that sets a value in a range (ft_1_20.AC26): it opens a slider along the outer ring in place of
   * choices. `change` shows each value while the knob is dragged (the preview, d286); `commit` keeps the one let go of
   * (or set with the arrow keys); a drag given up with Esc shows `value` again.
   */
  slider?: BubbleSlider;
  /** One number on one button of the strip (ft_1_20.AC33): the wheel steps it, a press opens its bar; `onClick` is then not called. */
  slide?: StripSlide;
  onClick: () => void;
}

/** A number set on one button of the strip (ft_1_20.AC33): shown on it, stepped by the wheel, dragged on the bar a press opens. */
export interface StripSlide {
  /** Which number it is: the bar opened for it stays open when the screen starts anew with another value. */
  name: string;
  value: number;
  /** The track of the bar. */
  range: SlideRange;
  /** The value one step more (1) or less (-1); the same value at an end. */
  next: (value: number, direction: 1 | -1) => number;
  /** The value as the button writes it. */
  format: (value: number) => string;
  /** The value as the bar writes it over its track, when it says more than the button. */
  says?: (value: number) => string;
  /** The names of the minus and the plus. */
  less: string;
  more: string;
  /** The value things are played at when nothing is changed: a tick on the track. */
  normal?: number;
  /** One step less is offered now: its button is framed. */
  offered?: boolean;
  /** Takes the value: once a turn of the wheel or a row of presses has come to rest, or the knob is let go of. */
  commit: (value: number) => void;
}

/** The choices an open bubble option shows on the outer ring: none for a slider (ft_1_20.AC26), which has a track there. */
function ringChoices(open: ToolbarItem | null | undefined): readonly (MenuItem | null)[] {
  if (!open || open.slider) return [];
  return open.menu?.items() ?? [];
}

/**
 * What is open on the bubble: the option in slot `open`, its choices on the outer ring, or the slider in their place, its
 * own or that of its choice `choice` (`tuned`, ft_1_20.AC26).
 */
function openOption(slots: readonly (ToolbarItem | null)[], at: { open?: number; choice?: number }): { open: ToolbarItem | null | undefined; tuned: MenuItem | null | undefined; sliding: BubbleSlider | undefined; choices: readonly (MenuItem | null)[] } {
  const open = at.open !== undefined ? slots[at.open] : undefined;
  const picked = at.choice !== undefined ? ringChoices(open)[at.choice] : undefined;
  const tuned = picked?.slider ? picked : undefined;
  return { open, tuned, sliding: tuned?.slider ?? open?.slider, choices: tuned ? [] : ringChoices(open) };
}

/** A bubble option as a choice of a group. */
function choiceOf(item: ToolbarItem): MenuItem {
  const { label, icon, tooltip, active, disabled, keepCase, fineIcon, onClick } = item;
  return { label, ...(icon ? { icon } : {}), ...(tooltip ? { tooltip } : {}), ...(active ? { active } : {}), ...(disabled ? { disabled } : {}), ...(keepCase ? { keepCase } : {}), ...(fineIcon ? { fineIcon } : {}), onPick: onClick };
}

/** An open slider: its option, the value shown, whether its knob is held, and how it is moved (`keep` keeps the value). */
interface OpenSlider {
  item: BubbleSlider;
  /** Its track, in art pixels. */
  arc: SliderArc;
  value: number;
  /** The value kept last (the one a drag given up goes back to). */
  kept: number;
  dragging: boolean;
  set: (value: number, keep: boolean) => void;
}

/** A slider in the bubble (ft_1_20.AC26): its value now, its range and steps, and what showing and keeping a value do. */
export interface BubbleSlider {
  value: number;
  min: number;
  max: number;
  step: number;
  change: (value: number) => void;
  commit: (value: number) => void;
  /** A drag given up (Esc, or the bubble closed while the knob is held): the screen takes its preview away. */
  cancel?: () => void;
  /** The value as a number shown on the knob while it moves (`70%`, `+0.5`); absent, none is shown. */
  format?: (value: number) => string;
}

/** A turn of the wheel, or a row of presses on the minus or the plus, is over after this long: its value is then taken once (ms). */
const SLIDE_SETTLE_MS = 300;
/** An open bar is opened again on a screen that starts anew within this long (ms). */
const SLIDE_AGAIN_MS = 3000;

/** The room the two small arrows take at the right end of a number's button. */
export const SLIDE_TAIL = STEP_MARKS_WIDTH + 3;

/** The name of the number that is the speed of examples (ft_1_20.AC34). */
export const EXAMPLE_SPEED_SLIDE = 'exampleSpeed';

const TOOLBAR_ICON_WIDTH = 22;
/** Room a band cell keeps round its word (the frame and a margin); a longer word shows its picture instead. */
const CELL_PAD = 4;
/** How solid the piano's status picture left of the gear is while no piano is connected. AX-3 provisional: the exact amount. */
const STATUS_UNLIT = 0.45;
/** How solid the beetle is while nobody points at it. AX-3 provisional. */
const REPORT_FAINT = 0.7;
/** Where the auto-player's gold line starts and ends, from the screen's sides (art pixels, ft_1_57). */
const AUTO_LINE_EDGE = 4;
/** Art pixels between what a screen draws at the top and the auto-player's hand. */
const AUTO_BESIDE = 6;
/** From the hand's right edge to the stop's left one while the game plays: the grade stands between. */
const AUTO_STOP_AT = 12;

/** The button that had the keyboard focus when a menu opened, by itself and by its label and place; null: none had it. */
type FocusBefore = { button: PixelButton; label: string; rect: { x: number; y: number; width: number; height: number } } | null;
/** A book page's turned-up corner (the pager, ft_1_12 rule 1) takes a press this many cells on a side, its corner on the page's. */
export const FOLD = { size: 17 } as const;
/** The bar of a step's XP at the top left of a trainer (`drawPot`), art pixels. */
const POT = { x: 6, y: 5, w: 72, h: 5 } as const;
/** How many rows a thing under a corner sign may reach into it and still not push it aside, art pixels. */
const SIGN_TOUCH = 2;
/** A book page's number stands this many cells over the page's foot. */
const FOLIO_FOOT = 3;
/**
 * The student's open book on a screen with no strip (d350, d385): its cover this far from the screen's sides and its cards
 * from `BOOK_LIST_TOP`; its pages end at the screen's last row, lifted so that the page numbers stand on the last rows, and
 * the leaves under them, the cover and the desk are never seen.
 */
const BOOK_SIDE = 1;
export const BOOK_LIST_TOP = 4;
export const BOOK_LIFT = 7;

/** One choice in a drop-down menu (`openMenu`): a picture with its name as the tooltip, or a short label. */
export interface MenuItem {
  label: string;
  icon?: Bitmap;
  tooltip?: string;
  /** The value in use now: drawn lit, so the menu shows where you are. */
  active?: boolean;
  /** Lit, and a pick takes away more than this one choice: the keyboard starts on another, so a second Enter never does it. */
  takesAll?: boolean;
  /** An on/off switch among choices of one: drawn with a small switch, on or off, never lit as the one picked. */
  switched?: boolean;
  /** The first of the settings that belong to the choice in use: they stand apart from the choices (`settingsColumn`). */
  apart?: boolean;
  /** The choice the student's level earned (the ear trainer's step): a small gold pip in the cell's top right corner. */
  marked?: boolean;
  /** Shown but cannot be picked (a length the bar cannot hold). */
  disabled?: boolean;
  keepCase?: boolean;
  /** A sharp drawing in place of an icon (d338), centred on the choice: a line of signs too wide for one. */
  drawing?: SharpIcon;
  /** A sharp picture at the left end of the choice, before its words. */
  beside?: SharpIcon;
  /** The icon is on the fine grid (d110): an item's picture (`itemArt.ts`). */
  fineIcon?: boolean;
  /** The key that picks this choice while the menu is open from the keyboard (a digit): drawn on its cell. */
  shortcut?: string;
  /** Shows (true) and takes away (false) what picking the choice would do, while the pointer rests on it (d286). */
  preview?: (on: boolean) => void;
  /** A pick changes a setting and leaves the bubble open on the same ring, its pictures drawn again (d282: a group of settings). `onPick` then returns when the change is done. */
  stay?: boolean;
  /** A choice of a bubble's group that sets a value in a range (ft_1_20.AC26): a pick shows its slider in place of the group's choices, and `onPick` is not called. */
  slider?: BubbleSlider;
  /** A setting with a row of values turns with the wheel too, up (1) or down (-1); returns when the change is done, as `onPick` does. */
  wheel?: (direction: 1 | -1) => unknown;
  onPick: () => unknown;
}

/** The pip of a menu's earned choice (`MenuItem.marked`): a gold diamond outlined in ink, readable on a lit cell too. */
const MARK_PIP = fromAscii(['..k..', '.kgk.', 'kgggk', '.kgk.', '..k..'], { k: C.ink, g: C.gold });

/** A drop-down is drawn over everything of its screen, the staff too (the staff draws at depth 8 to 10). */
const MENU_DEPTH = 1000;
/** A cell of the strip, in layout cells (ft_1_20, d282: `src/core/layout/bubble.ts`). */
const STRIP_CELL_WIDTH = 30;
/** Room between the backpack and the gear, so the two are not taken for each other. */
const BACKPACK_GAP = 2;
/** A long press opens the bubble after this long (ft_1_20, d282); moving the finger farther than `LONG_PRESS_SLIP` screen pixels cancels it. */
/** The largest music sign (fine pixels) in a round option of the bubble and in a cell of the strip. */
const BUBBLE_SIGN = 24;
const STRIP_SIGN = 22;
/** Space between a strip cell's picture and its value (`ToolbarItem.value`), as the button keeps between its icon and label. */
const VALUE_PAD = 3;

/** How wide a strip item's picture is drawn, in art pixels: a fine one is cut to the strip's sign size. */
function stripIconWidth(item: ToolbarItem): number {
  return item.fineIcon ? STRIP_SIGN / ART_DETAIL : (item.icon?.width ?? 0);
}

/** The long press's ring starts to fill this long after the finger went down. */
const LONG_PRESS_RING_FROM_MS = 150;
/** More pulses on this many first visits of a screen. */
const MORE_PULSE_VISITS = 3;
const LONG_PRESS_MS = 450;
const LONG_PRESS_SLIP = 12;

export const MENU_GAP = 2;
export const MENU_PAD = 3;

/**
 * A scene drawn in art pixels. It works out the whole-number zoom for the screen (`frameView`), puts everything in a
 * `root` container scaled by that zoom, and draws again when the window changes size. Subclasses only say what to
 * draw, in art pixels, in the main area. An art pixel of `root` is a layout cell of 2 x 2 fine pixels; art
 * drawn on the finer 640 x 360 grid goes through `fineImage`: every screen's frame (d088), the toolbar and the vine above the main area, is
 * drawn here. `root`'s origin is the main area's top-left corner; the toolbar sits at negative y above it.
 */
/** Something that moves: it runs every frame with the scene clock in milliseconds and shows its look for that time. */
export type Animator = (timeMs: number) => void;

/** How often live water (`liveWater`) is lit afresh: about 15 times a second, the pace of a 1991 game's animation. */
const LIVE_STEP_MS = 66;

/** Something a scene draws afresh as it runs (a thread of smoke): its box in a picture (fine pixels), and how it is drawn at a time. */
export interface LiveLayer {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Draws it at `time` ms into `out` (`w` x `h` palette places, cleared to 0 before). */
  draw(time: number, out: Uint8Array): void;
}

/** A mote's heart: one white pixel, tinted to its colour. */
const MOTE_HEART = 'mote-heart';
/** How wide the glow's texture is, in its own pixels. */
const MOTE_GLOW = 16;

/** The glow round a mote: white, soft, fading to nothing at its rim; made once per game, with the heart's pixel. */
function moteTexture(scene: Phaser.Scene): string {
  const key = 'mote-glow';
  if (scene.textures.exists(key)) return key;
  const size = MOTE_GLOW, glow = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
    const o = (y * size + x) * 4;
    glow.fill(255, o, o + 3);
    glow[o + 3] = Math.round(255 * Math.max(0, 1 - r) ** 1.6);
  }
  scene.textures.addUint8Array(key, glow, size, size);
  if (!scene.textures.exists(MOTE_HEART)) scene.textures.addUint8Array(MOTE_HEART, new Uint8Array([255, 255, 255, 255]), 1, 1);
  return key;
}

/** How long each dot of the loading view is lit. */
const LOADING_DOT_MS = 250;

/** The palette's colour nearest to `rgb` (a lettering ink's body, for its sharp stand-in). */
function nearestColour(rgb: number): number {
  const parts = (c: number) => [(c >> 16) & 255, (c >> 8) & 255, c & 255] as const;
  const [r, g, b] = parts(rgb);
  let best = 0,
    least = Infinity;
  PALETTE.forEach((c, i) => {
    const [cr, cg, cb] = parts(c);
    const d = (cr - r) ** 2 + (cg - g) ** 2 + (cb - b) ** 2;
    if (d < least) [best, least] = [i, d];
  });
  return best;
}

/** The mark that shows where the next letter goes in a box being written in, in layout cells: as tall as a capital. */
const CARET_HEIGHT = 7;

export abstract class PixelScene extends Phaser.Scene {
  /**
   * Zoom and the main area's size in layout cells (`px.scale`, `px.width`, `px.height`), valid inside `draw`; `px.fine` is
   * the screen pixels per fine art pixel (d110).
   */
  protected px!: PixelView & { fine: number };
  /** The toolbar's buttons (Back, the screen's items, settings, the keyboard switch), also in `buttons`. */
  /** The backpack in the top right corner as last drawn, if the screen has one. */
  private backpackButton: PixelButton | null = null;
  protected toolbarButtons: { back: PixelButton | null; settings: PixelButton | null; keys: PixelButton | null; items: PixelButton[] } = { back: null, settings: null, keys: null, items: [] };
  /** False on a screen without an active player (the profile picker, admin): the toolbar leaves out the name, rank, XP and settings. */
  protected toolbarPlayer = true;
  /** False on a screen with nowhere to go back to: the toolbar leaves out the Back door. */
  protected toolbarBack = true;
  /** True on the settings screen only: the on-screen keyboard switch at the toolbar's right end (d099, a developer's tool now). */
  protected toolbarKeys = false;
  /** True on a screen that paints every row itself (the main menu, ft_1_07): no toolbar, no vine and no band are drawn, and the main area is the whole screen. */
  protected wholeScreen = false;
  /** False on an overlay (d070): no frame and no background of its own, so the paused screen under it shows through. */
  protected framed = true;
  /**
   * True on a screen that keeps the toolbar and draws no band: the teacher's screens, administrative with no gameplay.
   * Every other framed screen has the band (ft_1_20.AC9).
   */
  protected keepsToolbar = false;
  /** What the toolbar's Back does; `back()` by default (the play screens set it through `topBar`). */
  private backAction: (() => void) | null = null;
  /** The frame this screen is drawn in: with or without the toolbar and the band (ft_1_20), set before `draw`. */
  private screenFrame!: FrameView;
  /** Pinned actions the strip had no room for: they go into the bubble's empty slots (ft_1_20.AC21). */
  private stripOverflow: ToolbarItem[] = [];
  /** The settings bar's buttons as last drawn (ft_1_20.AC31), with their items and boxes in art pixels. */
  private settingCells: { item: ToolbarItem; rect: Rect; button: PixelButton }[] = [];
  /** The setting whose choices stand open above its button (its place on the bar), so a second press on the button picks the next. */
  private settingOpen: number | null = null;
  /** Where the strip's items are drawn (art pixels), for the wheel over an item with choices (ft_1_20.AC16); null without a strip. */
  private inventoryBand: { area: Rect; slots: { rect: Rect; item: ToolbarItem }[] } | null = null;
  /** The strip's free stretch between its left group (with the worn options) and its main action, in art pixels; null without a strip. */
  private stripFree: StripFree | null = null;
  /** A long press on a touch screen that may open the bubble (ft_1_20, d282): where it began and its timer. */
  private longPress: { x: number; y: number; timer: Phaser.Time.TimerEvent; ring: Phaser.GameObjects.Graphics } | null = null;
  /** The bubble was just opened by a long press: the lift of that finger must not close it or pick anything. */
  private bubbleFreshTouch = false;
  /** The press (its `downTime`) whose right button opened the bubble: its release, wherever the bubble stands, picks nothing and never closes it. */
  private bubbleOpeningPress: number | null = null;
  /** The fingers on a touch screen now, where and when each landed, for the two-finger tap (ft_1_20.AC25). */
  private touches = new Map<number, { x: number; y: number; t: number; palm: boolean }>();
  /** The two fingers that opened the bubble, where they landed: sliding apart is a pinch, which closes it again. */
  private twoFinger: { ids: number[]; start: { x: number; y: number }[] } | null = null;
  /** Lifts of the fingers that opened the bubble still to come: they pick nothing. */
  private bubbleTouchLifts = 0;
  /** Whether the fingers now on the screen, or the last ones, came down two or more at once (a gesture, never a tap). */
  private manyFingers = false;
  /** Everything of the scene goes in here, positions in art pixels. */
  protected root!: Phaser.GameObjects.Container;
  /** Buttons made with `button` (so a test can find and press them). */
  protected buttons: PixelButton[] = [];
  /** Menu-like screens set this to let the keyboard move between buttons (arrows), press one (Enter, Space) and go back (Esc). */
  protected keyboardNavigation = false;
  /** The piano's notes go round this screen although it hears the laptop's keys itself (ft_1_90). */
  protected pianoNavigation = false;
  /**
   * A screen the student comes back to between plays (the room, the map) sets this: while no piano is connected a small
   * piano in warm light shows left of the gear (`cornerStatus`), whole, never faded, its name bubble (hover, focus and a press)
   * saying no keyboard was found; nothing while one is.
   */
  protected pianoSign = false;
  /** A screen that waits for keys the auto-player may play (ft_1_57): a power user gets the hand at the top's centre. */
  protected autoPlayHere = false;
  /** A screen of Keri a power user may look at as a student (ft_Y_20.AC8): turns it over with `turn` and shows itself again; null elsewhere. */
  protected onAsStudent: ((turn: () => void) => void) | null = null;
  /** Whether something open on the screen holds that press back for now. */
  protected asStudentWaits(): boolean {
    return false;
  }
  /**
   * What a screen draws along its top between the corners (art pixels), gathered in `draw`: the auto-player's hand stands
   * clear of it. `markLine` adds its own lines; hearts, dots and other rows are added by the screen (`takeTop`).
   */
  private topTaken: TopSpan[] = [];
  /** The auto-player's grade picker is open under its hand. */
  protected autoPickerOpen = false;
  /** The player being set up on the open auto-player panel. */
  private autoDraft: AbilityGrade | null = null;
  /** Where the auto-player's hand last stood on this visit (art pixels). */
  private autoHandAt: number | null = null;
  /** Things a screen itself keeps in the corners, for the arrow keys (`FocusRect.corner`). */
  protected cornerThings: readonly PixelButton[] = [];
  /** How the arrows weigh the buttons' places: rows and columns, or things standing over a picture in no rows (the room). */
  protected focusLayout: FocusLayout = FOCUS_LAYOUT.grid;
  /** Index into `buttons` of the focused button, or -1. The ring shows only after the first navigation key. */
  protected focusIndex = -1;
  private focusShown = false;
  private others: { destroy(): void }[] = [];
  /** True while a painted picture this screen shows is still loading (d143); end-to-end tests wait until it is false. */
  loading = false;
  /** Counts the scene's visits: a picture that arrives after the visit it was asked for has ended draws nothing. */
  protected visit = 0;
  /** The open drop-down menu, if any: its container and its choices (which are also in `buttons` while it is open). */
  /** The open menu; `ring` and `outer` are the bubble's options and open choices for the arrows, `option` closes the choices back to their option; `previews` are its choices' previews, taken away when it closes (a closing menu sends no pointer-out); `shows` marks what it was opened for, and is told when it closes. */
  private menu: { container: Phaser.GameObjects.Container; buttons: PixelButton[]; focusBefore: FocusBefore; bubble?: boolean; backpack?: boolean; centre?: { x: number; y: number }; aim?: { x: number; y: number }; reopen?: (focus: string | undefined) => void; ring?: PixelButton[]; /** Of a menu the arrows walk: the choice in use, where they start. */ inUse?: PixelButton; /** The choices of a row there: up and down move a row. */ columns?: number; outer?: PixelButton[]; option?: () => void; previews?: ((on: boolean) => void)[]; shows?: (open: boolean) => void; slider?: OpenSlider; slide?: { name: string; buttons: PixelButton[]; panel: Rect; track: SlideBarLayout['track']; held: () => number | null; step: (direction: 1 | -1) => void }; /** The wheel over one of its choices. */ wheel?: (at: { x: number; y: number }, way: 1 | -1) => void } | null = null;
  /** F1 in the piece maker: every band item with a key shows it in its corner. */
  protected shortcutsShown = false;
  /**
   * A screen of the application layer (d338) sets this: its words (`label`, the buttons' labels and tooltips, the marks,
   * the top bar's title) are drawn in the shipped clear font (`SharpText`, d288) in place of the pixel font, at the same
   * places and sizes, and so are its mouse bubble's and drop-down menus' words (their plates stay pixel). The frame (the
   * toolbar, the corners, the band) is sharp too. Its buttons' icons are sharp where the icon has a sharp shape
   * (`sharpIcons`), the frame's too.
   * AX-3 provisional: one switch per screen.
   */
  protected sharpText = false;
  /** Whether the words drawn now are sharp: on a sharp screen (`sharpText`), the frame's (toolbar, band) too (d338). */
  protected get sharp(): boolean {
    return this.sharpText;
  }

  /**
   * On a sharp screen every button draws its icon sharp where the icon has a sharp shape (`sharpIcons.ts`, d338), the frame's
   * too: an application action in the toolbar, the strip or the bubble has a sharp icon, while the frames stay pixel. A button
   * written in ink has its box, or the line under it, sharp as well (`sharpInk`).
   */
  private sharpIcons(): { sharpIcon?: true; sharpInk?: true } {
    return this.sharpText ? { sharpIcon: true, sharpInk: true } : {};
  }

  /**
   * The words and icons of a mouse bubble or a drop-down menu on a sharp screen (d338): an application screen's bubble is
   * sharp, its plates pixel; the adventure's bubbles keep the pixel font.
   */
  private sharpMenu(): { sharp?: true; sharpIcon?: true; sharpInk?: true } {
    return this.sharpText ? { sharp: true, sharpIcon: true, sharpInk: true } : {};
  }

  /**
   * A named icon (`iconId.ts`) at (x, y) in `root` as given: sharp on a sharp screen where it has a sharp shape (d338), else
   * its pixel bitmap.
   */
  protected iconImage(x: number, y: number, icon: Bitmap): PixelImage | SharpImage {
    const image = this.iconObject(x, y, icon);
    this.root.add(image);
    return image;
  }

  /** `iconImage` not yet added: for a layer of its own at the root's zoom (the practice screen's layer over the staff). */
  protected iconObject(x: number, y: number, icon: Bitmap): PixelImage | SharpImage {
    return this.sharpText ? namedIcon(this, x, y, icon, this.root.scaleX) : new PixelImage(this, x, y, icon);
  }

  /** How wide `value` is drawn on one line by `label`, in art pixels: in the sharp text on a sharp screen, else in the pixel font. */
  protected textWidth(value: string, sharp: boolean = this.sharp): number {
    return sharp ? sharpMeasure(value) : measure(drawnText(value));
  }

  /** A text at (`x`, `y`) in `style`, sharp on a sharp screen (`sharp`), else in the pixel font; not yet added to `root`. */
  protected sceneText(x: number, y: number, value: string, style: TextOptions, sharp: boolean = this.sharp): SceneText {
    return sharp ? new SharpText(this, x, y, value, style, this.root.scaleX) : new PixelText(this, x, y, value, style);
  }

  /** The first of `candidates` that fits `maxWidth` art pixels as `label` draws it, or the last one cut to fit (`fitLine`). */
  protected fitLabel(candidates: readonly string[], maxWidth: number, sharp: boolean = this.sharp): string {
    return fitToWidth(candidates, maxWidth, sharp ? sharpMeasure : measure);
  }

  /** `value` broken into lines no wider than `maxWidth` art pixels as `label` draws it (each line as given to `label`). */
  protected textLines(value: string, maxWidth: number, sharp: boolean = this.sharp): string[] {
    return sharp ? sharpWrap(value, maxWidth) : wrap(drawnText(value), maxWidth);
  }
  /** The band's buttons by their key, as last drawn: a key opens its item's menu from the item. */
  protected shortcutButtons = new Map<string, PixelButton>();

  /**
   * A line of text in the scene, with a dark shadow unless `shadow` is false; `big` draws it at twice the size, and
   * `maxWidth` wraps it (in art pixels, before the doubling). `sharp` set draws this one line in the application layer's
   * sharp text (true) or the pixel font (false) whatever the screen is (an adventure screen with a tool's panel on it, d338); a button does
   * the same with `sharp: true` in its options (its icon sharp too). `y` is the top of the capitals: every letter, Õ Ä Ö Ü with
   * their marks too, fits the capital height (d086).
   */
  protected label(x: number, y: number, value: string, color: number = C.white, options: { big?: boolean; maxWidth?: number; shadow?: boolean; sharp?: boolean } = {}): SceneText {
    const ink = this.inkWriting;
    const style = { color: ink ? inkOf(color) : color, ...(options.shadow === false || ink ? {} : { shadow: C.groove }), ...(options.maxWidth ? { maxWidth: options.maxWidth } : {}) };
    const text = this.sceneText(x, y, value, style, options.sharp ?? this.sharp);
    if (options.big) text.setScale(2);
    this.root.add(text);
    return text;
  }

  /** A one-time tip naming a mark (`markTipFor`, d312) on a paper plate in ink, centred on `cx`, its top at `y`. */
  protected markTipAt(cx: number, y: number, text: string): void {
    if (this.sharp) {
      // the same paper plate, the words sharp on it (d338)
      const words = new SharpText(this, 0, 0, text, { color: C.ink, picture: true }, this.root.scaleX);
      const plate = new PixelImage(this, 0, y, panelBitmap(words.width + 2 * CHIP_PAD + 2, words.height + 2 * CHIP_PAD, 'bubble'));
      plate.x = Math.round(cx - plate.width / 2);
      words.setPosition(plate.x + CHIP_PAD + 1, y + CHIP_PAD);
      this.root.add([plate, words]);
      return;
    }
    const tip = markTipBitmap(text);
    this.root.add(new PixelImage(this, Math.round(cx - tip.width / 2), y, tip));
  }

  /** How big `markChip` draws a chip of `text`, in art pixels: to place it before drawing it. */
  protected markChipSize(text: string): { width: number; height: number } {
    if (!this.sharp) {
      const chip = markChipBitmap(text);
      return { width: chip.width, height: chip.height };
    }
    return { width: sharpMeasure(text) * 2 + 2 * CHIP_PAD, height: (LINE_HEIGHT - LINE_GAP) * 2 + 2 * CHIP_PAD };
  }

  /** A chip of marks where there is no staff (`markChipBitmap`, d312), centred on `cx`, its top at `y`. Returns its box. */
  protected markChip(cx: number, y: number, text: string): { x: number; y: number; width: number; height: number } {
    if (this.sharp) {
      // the same paper plate, the marks sharp and twice the size on it, the ✓ and ✗ still in their colours (d338)
      const zoom = 2;
      const marks = new SharpText(this, 0, 0, text, { color: C.ink, accents: MARK_ACCENTS, picture: true }, this.root.scaleX).setScale(zoom);
      const width = marks.width * zoom + 2 * CHIP_PAD, height = marks.height * zoom + 2 * CHIP_PAD;
      const x = Math.round(cx - width / 2);
      this.root.add([new PixelImage(this, x, y, panelBitmap(width, height, 'bubble')), marks.setPosition(x + CHIP_PAD, y + CHIP_PAD)]);
      return { x, y, width, height };
    }
    const chip = markChipBitmap(text);
    const x = Math.round(cx - chip.width / 2);
    this.root.add(new PixelImage(this, x, y, chip));
    return { x, y, width: chip.width, height: chip.height };
  }

  /**
   * A line of marks centred on `cx` (d312): icons and text side by side, two pixels apart, each icon centred on the
   * capitals' height of a text at `y`. A part `{ fine }` is art drawn on the fine grid (a rank shield at half its size).
   * Returns the line's left edge and width in art pixels.
   */
  protected markLine(cx: number, y: number, parts: readonly MarkPart[], color: number = C.white): { x: number; width: number } {
    const width = this.markWidth(parts);
    let x = Math.floor(cx - width / 2);
    const left = x;
    for (const part of parts) {
      if (typeof part === 'string') this.label(x, y, part, color);
      else if ('fine' in part) this.fineImage(x * ART_DETAIL, Math.round((y + CAP_HEIGHT / 2) * ART_DETAIL - part.fine.height / 2), part.fine);
      else this.iconImage(x, Math.round(y + CAP_HEIGHT / 2 - part.height / 2), part);
      x += this.markWidth([part]) + MARK_GAP;
    }
    if (y < this.cornerStrip.rows) this.takeTop(left, width);
    return { x: left, width };
  }

  /** Keeps the auto-player's hand off a stretch of the top the screen draws on. */
  protected takeTop(x: number, width: number): void {
    this.topTaken.push({ x, width });
  }

  /** How wide `markLine` draws `parts`. */
  protected markWidth(parts: readonly MarkPart[]): number {
    const widthOf = (part: MarkPart) => (typeof part === 'string' ? this.textWidth(part) : 'fine' in part ? Math.ceil(part.fine.width / ART_DETAIL) : part.width);
    return parts.reduce((sum, part, i) => sum + widthOf(part) + (i > 0 ? MARK_GAP : 0), 0);
  }

  /** Draw the scene into `this.root` for the current `this.px`. Called again after every resize. */
  protected abstract draw(): void;

  /**
   * Called after the frame is drawn, with the strip's free stretch (between its left group and its main action, in art
   * pixels from the main area's top), so a screen can show a small reading there; nothing by default.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected afterFrame(_free: StripFree | null): void {}

  /**
   * True while a screen writes on parchment (a card, a book): `label` writes in ink, with no
   * shadow, the light colours in brown-black and the golds in red ink. Set it in `draw`; it is cleared before the frame
   * (the beam's texts) is drawn.
   */
  protected inkWriting = false;
  /** Whether this drawing is one of the teacher's plain pages (`register`, d145): the toolbar then sits on a flat bar. */
  private plainPage = false;

  /**
   * A card of parchment laid on the desk (`paint/card.ts`) over `rect` (layout cells), drawn where it is called: call it
   * before what is written on it. `seed` gives another tear.
   */
  protected parchmentCard(rect: Rect, seed = 1): PixelImage {
    const w = rect.w * ART_DETAIL, h = rect.h * ART_DETAIL;
    return this.fineImage(rect.x * ART_DETAIL, rect.y * ART_DETAIL, paintedOnce(`card:${w}x${h}:${seed}`, () => paintCard(w, h, seed)), CARD_PALETTE);
  }

  /**
   * The parchment scroll every menu is written on (`paint/parchmentScroll.ts`), laid so that `box` (layout cells: what is
   * written on it) lies on its sheet; its roll, curl and shadow reach round it. The roll and curl shrink so the scroll stays on the screen, under its row `top`. Call it before what is
   * written on it.
   */
  protected parchmentScroll(box: Rect, top = 0): PixelImage {
    const w = box.w * ART_DETAIL, h = box.h * ART_DETAIL;
    const fit = { above: (box.y - top) * ART_DETAIL, below: (this.px.height - box.y - box.h) * ART_DETAIL };
    const at = parchmentScrollFrame(w, h, fit).box;
    const key = `parchmentScroll:${w}x${h}:${fit.above}:${fit.below}`;
    let shadow: Bitmap | null = null;
    const picture = paintedOnce(key, () => {
      const scroll = paintParchmentScroll(w, h, fit);
      shadow = scroll.shadow;
      return scroll.picture;
    });
    const x = box.x * ART_DETAIL - at.x, y = box.y * ART_DETAIL - at.y;
    // the shadow first, over the scenery, so the scenery shows dimly through it; then the scroll itself
    this.fineImage(x, y, paintedOnce(`${key}:shadow`, () => shadow ?? paintParchmentScroll(w, h, fit).shadow), PARCHMENT_SHADOW.palette).setAlpha(PARCHMENT_SHADOW.alpha);
    return this.fineImage(x, y, picture, PARCHMENT_SCROLL_PALETTE);
  }

  /**
   * The room's one map's paper (`paint/mapPaper.ts`, ft_1_62) of the flat plan `flat` (layout cells), laid turned on its
   * table (`lie`: by default the big map's) and drawn in `mapPaperBox(flat, lie)` (`paperOnTable` with room for the curled corner), its foot running off with no edge, in the room's light at `phase`, its shadow on
   * the room under it; returns the paper and its shadow, so a pull-out can move them together. Call it before what is
   * written on it. `stages` are inked on it (`paint/mapStages.ts`), and its ornaments and terrain keep off the boxes of `clear` (flat cells, `paint/mapDecor.ts`).
   */
  protected mapPaper(flat: Rect, phase: SkyPhase, stages: readonly StageOnMap[] = [], clear: readonly Rect[] = [], lie: MapLie = {}): { paper: PixelImage; shadow: PixelImage } {
    const box = mapPaperBox(flat, lie);
    const x = box.x * ART_DETAIL, y = box.y * ART_DETAIL;
    const painted = paintMapPaper(flat, stages, clear, lie);
    const shadow = this.fineImage(x + MAP_PAPER_SHADOW.dx, y + MAP_PAPER_SHADOW.dy, painted.shadow, MAP_SHADOW.palette).setAlpha(MAP_SHADOW.alpha);
    return { paper: this.fineImage(x, y, painted.picture, mapPaperPalette(phase)), shadow };
  }

  /**
   * Words written on the room's one map lying on `table` (ft_1_62): written smaller where the paper lies further off and
   * turned with the paper's rows there, never slanted with the table, so they read. They stand taller than the flat rows
   * they are written on, so one end is held: with `hang` their top is carried through the plane from the flat point (`x`,
   * `y`) and they hang down from it (words under a mark); without, the foot of a line whose top is at `y` is carried and
   * they stand up from it (a title over marks). `x` is their left, or their middle with `centre`; `scale` writes them smaller.
   */
  protected labelOnTable(table: Table, x: number, y: number, value: string, color: number, opts: { centre?: boolean; hang?: boolean; scale?: number } = {}): SceneText {
    const at = onTable(table, x, opts.hang ? y : y + LINE_HEIGHT), held = { ...at, scale: at.scale * (opts.scale ?? 1) };
    const angle = angleOnTable(table, x, y);
    const text = this.label(0, 0, value, color, { shadow: false, sharp: true }).setScale(held.scale);
    const width = this.textWidth(value, true) * held.scale, height = LINE_HEIGHT * held.scale;
    // the text turns about its top-left corner: carry the corner from the held point along the turned rows
    const dx = opts.centre ? -width / 2 : 0, dy = opts.hang ? 0 : -height;
    const c = Math.cos(angle), s = Math.sin(angle);
    text.setPosition(held.x + dx * c - dy * s, held.y + dx * s + dy * c).setRotation(angle);
    return text;
  }

  /** Lettered texts waiting for their picture, painted one a frame (`lettering`); each says whether it painted. */
  private letteringJobs: (() => boolean)[] = [];

  /** How many lettered texts still show their sharp stand-in, waiting for their picture (read by the tests). */
  get letteringPending(): number {
    return this.letteringJobs.length;
  }

  /**
   * A name or title in the display lettering (d321), its line starting at (`x`, `y`) on the baseline (layout cells), added to
   * `root`: the first of `candidates` that fits `room` cells across (and climbs no more than `rise` cells, when given) at
   * `xHeight` cells (its small letters' height), or written smaller down to `least`; when none does, the last is cut
   * (`fitLettering`). A picture painted before shows at once; a new one is painted at the screen's own resolution one a
   * frame after the screen is drawn, the same words standing in the sharp text till then, so a screen of new names never
   * stalls (painting a name takes tens of milliseconds). Null when the lettering lacks a character of a candidate: the
   * screen then writes it in the sharp text.
   */
  protected lettering(x: number, y: number, candidates: readonly string[], opts: { set: LetteringSet; ink: Ink; xHeight: number; least: number; room: number; rise?: number; caps?: boolean }): LetteringText | null {
    const zoom = this.root.scaleX;
    const measure = {
      set: opts.set, caps: opts.caps === true, xHeight: Math.max(1, Math.round(opts.xHeight * zoom)), least: Math.max(1, Math.round(opts.least * zoom)), room: opts.room * zoom,
      ...(opts.rise === undefined ? {} : { rise: opts.rise * zoom }),
    };
    let fit: LetteringFit | null = null;
    for (const candidate of candidates) {
      fit = fitLettering(candidate, measure);
      if (fit === null) return null;
      if (fit.text === candidate) break;
    }
    if (fit === null || fit.text === '') return null;
    const paint = { set: opts.set, caps: opts.caps === true, xHeight: fit.xHeight, ink: opts.ink };
    const key = letteringKey(fit.text, paint);
    const kept = keptLettering(key);
    let stand: SharpText | null = null;
    if (!kept) {
      // the same words in the sharp text, in the ink's colour, no wider than the room, till the picture is painted
      stand = new SharpText(this, 0, 0, fit.text, { color: nearestColour(opts.ink.body) }, zoom);
      const scale = Math.min(1, opts.room / Math.max(1, sharpMeasure(fit.text)));
      stand.setScale(scale).setPosition(0, -CAP_HEIGHT * scale);
    }
    const text = new LetteringText(this, x, y, zoom, fit.text, stand);
    this.root.add(text);
    if (kept) text.show(kept);
    else
      this.letteringJobs.push(() => {
        if (text.isDestroyed) return false;
        const ready = keptLettering(key);
        text.show(ready ?? letteredPicture(fit.text, paint));
        return ready === undefined;
      });
    return text;
  }

  /** Paint the next lettered text's picture, one a frame: those whose screen was drawn again since are passed over. */
  private paintLettering(): void {
    while (this.letteringJobs.length > 0) if (this.letteringJobs.shift()!()) return;
  }

  /** An open book (`paint/book.ts`) laid on the desk over `rect` (layout cells): call it before what is written in it. */
  /** The open book drawn on the screen, if any, and its pages (`bookPages`): what is written on it stays inside a page (read by the tests). */
  bookShown: { book: Rect; pages: Rect[] } | null = null;

  protected openBook(rect: Rect): PixelImage {
    const pages = bookPages(rect);
    this.bookShown = { book: rect, pages: [pages.left, pages.right] };
    const w = rect.w * ART_DETAIL, h = rect.h * ART_DETAIL, below = this.bookBelow(rect);
    return this.fineImage(rect.x * ART_DETAIL, rect.y * ART_DETAIL, paintedOnce(`book:${w}x${h}+${below}`, () => paintBook(w, h, below)), BOOK_PALETTE);
  }

  /** Where the student's book lies on a screen with no strip, its list starting at `top`: the same place on every such screen (d385). */
  protected bookOnScreen(top: number = BOOK_LIST_TOP): Rect {
    const { width, height } = this.px;
    return { x: BOOK_SIDE, y: top - 2, w: width - 2 * BOOK_SIDE, h: height - top + 2 + BOOK_PAGE.foot - BOOK_LIFT };
  }

  /** The light rule between two rows of a page, in the `gap` under `cell`: one fine pixel high, a little shorter than the row at each end. */
  protected rule(cell: Rect, gap: number): void {
    const inset = 4;
    const line = createBitmap((cell.w - 2 * inset) * ART_DETAIL, 1);
    line.pixels.fill(C.umberLight);
    this.fineImage((cell.x + inset) * ART_DETAIL, (cell.y + cell.h) * ART_DETAIL + Math.floor((gap * ART_DETAIL - 1) / 2), line).setName('rowRule');
  }

  /** How far the open book's leaves go on under `rect`, in fine pixels: to the screen's foot, so the massive book runs off the screen. */
  private bookBelow(rect: Rect): number {
    return Math.max(0, this.px.height - (rect.y + rect.h)) * ART_DETAIL;
  }

  /**
   * Where a list in the open book over `book` is written (`cardGrid`'s margin, gap between the columns, top and height): on
   * its pages (`bookPages`), the margins alike on both sides, its top under the Back box and the gear in the top corners.
   */
  protected bookGrid(book: Rect): { margin: number; columnGap: number; top: number; height: number } {
    const { left, right } = bookPages(book);
    const width = this.px.width;
    const margin = Math.max(left.x, width - (right.x + right.w));
    let top = left.y;
    if (!this.screenFrame.toolbar) {
      const { back, settings } = frameCorners(width);
      if (margin < back.x + back.w || width - margin > settings.x) top = Math.max(top, back.y + back.h + 1, settings.y + settings.h + 1);
    }
    return { margin, columnGap: right.x - (left.x + left.w), top, height: left.y + left.h + LIST_BOTTOM_MARGIN };
  }

  /**
   * The book's pager (ft_1_12 rule 1), on the piece book and every page written in it (the songs, ft_1_36 rule 10): no words. Each page has its number at its foot, printed as an old book prints it
   * (`paintFolio`: the left page 1, 3, 5 ..., the right 2, 4, 6 ...); the left page's bottom corner is turned up while
   * there is a page before, the right page's while there is one after. Under the pointer the corner rolls up further, as a
   * hand lifts it, and a press on it turns the page. A corner with no page behind lies flat and takes no press.
   */
  protected bookPager(slice: { page: number; pages: number }, book: Rect, turn: (page: number) => void): void {
    const fine = (v: number) => v * ART_DETAIL;
    const at = pageCorners(fine(book.w), fine(book.h));
    // the picture is big enough for the corner lifted; the press is on the corner itself, FOLD.size cells on a side
    const size = PAGE_TURN.lifted + 16, press = fine(FOLD.size);
    const resting = paintPageTurn(size, false), lifted = paintPageTurn(size, true);
    const corners = [
      { label: t('menu.previous'), x: fine(book.x) + at.left.x, y: fine(book.y) + at.left.y + 1 - size, flip: true, can: slice.page > 0, page: slice.page - 1 },
      { label: t('menu.next'), x: fine(book.x) + at.right.x + 1 - size, y: fine(book.y) + at.right.y + 1 - size, flip: false, can: slice.page < slice.pages - 1, page: slice.page + 1 },
    ];
    for (const c of corners) {
      const look = (up: boolean) => (c.flip ? flipX(up ? lifted : resting) : up ? lifted : resting);
      const image = c.can ? this.fineImage(c.x, c.y, look(false), BOOK_PALETTE).setName(`pageTurn:${c.flip ? 'left' : 'right'}`) : null;
      const pressX = c.flip ? c.x : c.x + size - press, pressY = c.y + size - press;
      this.button({
        x: (pressX + press / 2) / ART_DETAIL, y: (pressY + press / 2) / ART_DETAIL, width: FOLD.size, height: FOLD.size, label: c.label, tooltip: c.label, iconOnly: true,
        picture: createBitmap(FOLD.size, FOLD.size), disabled: !c.can, onClick: () => turn(c.page),
        onHover: (over) => image?.setBitmap(look(over), BOOK_PALETTE),
      });
    }
    // the page numbers, each at the middle of its page's foot
    const spine = book.x + book.w / 2;
    [{ n: 2 * slice.page + 1, centre: (book.x + spine) / 2 }, { n: 2 * slice.page + 2, centre: (spine + book.x + book.w) / 2 }].forEach(({ n, centre }) => {
      // painted a fine pixel to a cell, so its strokes are as heavy as the writing on the page
      const folio = paintFolio(n);
      this.root.add(new PixelImage(this, Math.round(centre - folio.width / 2), book.y + Math.round(at.right.y / ART_DETAIL) - FOLIO_FOOT - folio.height, folio, BOOK_PALETTE).setName(`pageNumber:${n}`));
    });
  }

  /**
   * The teacher's pages (d145): a plain cream ground over the whole main area, two columns to write in, and what is
   * written from here on in ink. No book: the art is for the children's screens. Returns the columns. `across`: the screen also
   * writes lines over both columns (a third page of `bookShown`).
   */
  protected register({ across = false }: { across?: boolean } = {}): RegisterLayout {
    const layout = registerLayout(this.px.width, this.mainRows);
    const { book, left, right, top, bottom } = layout;
    this.bookShown = { book, pages: [{ x: left.x, y: top, w: left.w, h: bottom - top }, { x: right.x, y: top, w: right.w, h: bottom - top }, ...(across ? [{ x: left.x, y: top, w: right.x + right.w - left.x, h: bottom - top }] : [])] };
    // a plain ground of the application layer (d145, d338): no book, no cloth, the whole main area for the teacher's work
    const ground = createBitmap(this.px.width, this.mainRows);
    ground.pixels.fill(C.cream);
    this.root.add(new PixelImage(this, 0, 0, ground));
    this.inkWriting = true;
    this.plainPage = true;
    return layout;
  }

  /**
   * A heading at the head of a register's page: written big when it fits the page on one line, else at the writing's
   * size, wrapped. Returns the row under it.
   */
  protected registerTitle(page: { x: number; w: number }, top: number, value: string): number {
    const big = this.textWidth(value) * 2 <= page.w;
    const text = this.label(page.x, top, value, C.gold, big ? { big: true } : { maxWidth: page.w });
    return top + text.displayHeight + 4;
  }

  /**
   * The pages' table rules (`paint/register.ts`) between `top` and `bottom` (layout cells): a faint line under each of
   * `rows` across both columns, the column rules at `columns`. Call it after `register`.
   */
  protected ruling(layout: RegisterLayout, rows: readonly number[], columns: readonly number[], top: number, bottom: number): void {
    const { book, left, right } = layout;
    const fine = (v: number) => v * ART_DETAIL;
    const w = fine(book.w), h = fine(book.h);
    const ruling = {
      rows: rows.map((y) => fine(y - book.y)), from: fine(left.x - book.x - 4), to: fine(right.x + right.w - book.x + 2),
      gutter: [fine(left.x + left.w - book.x + 2), fine(right.x - book.x - 3)] as const,
      columns: columns.map((x) => fine(x - book.x)), top: fine(top - book.y), bottom: fine(bottom - book.y),
    };
    this.fineImage(fine(book.x), fine(book.y), paintRuling(w, h, ruling), RULING_PALETTE);
  }

  /**
   * The row of the last ruled line a page holds from the line at `first` (layout cells) to its foot. Nothing is drawn: the
   * plain pages (d145) rule only their tables, not the empty lines under them.
   */
  protected ruleToFoot(layout: RegisterLayout, first: number): number {
    const lines = Math.max(1, Math.floor((layout.bottom - first) / REGISTER.row));
    return first + (lines - 1) * REGISTER.row;
  }

  /** `value` written on a register's `page` one ruled line to a line from `top` (layout cells), wrapped to the page: how many lines it took. */
  protected ruledText(page: { x: number; w: number }, top: number, value: string, color: number): number {
    const lines = this.textLines(value, page.w);
    lines.forEach((line, i) => this.label(page.x, top + i * REGISTER.row, line, color));
    return lines.length;
  }

  /**
   * A box to write in on a register's line at `top` (layout cells), from `x`, `w` wide, drawn sharp in ink (`writingBox`) between
   * the line's rules, with `value` written in it; the box being written in is red and shows where the next letter goes.
   */
  protected ruledField(x: number, top: number, w: number, value: string, active: boolean): SharpImage {
    const fine = (v: number) => v * ART_DETAIL;
    const field = new SharpImage(this, x - 3, top - 1, writingBox(w, REGISTER.row - 2, active), new Map(), this.root.scaleX);
    this.root.add(field);
    let shown = value;
    while (shown.length > 0 && this.textWidth(shown) > w - 8) shown = shown.slice(1);
    if (shown) this.label(x, top, shown, C.ink);
    if (!active) return field;
    const caret = createBitmap(2, fine(CARET_HEIGHT));
    caret.pixels.fill(C.redDark);
    this.fineImage(fine(x + (shown ? this.textWidth(shown) + 2 : 0)), fine(top), caret);
    return field;
  }

  /** Lays a page element (a see-through field) over a box of layout cells, wherever the canvas sits on the page. */
  protected placeOver(el: HTMLElement, x: number, y: number, w: number, h: number): void {
    const rect = this.game.canvas.getBoundingClientRect();
    const zoom = rect.width / this.scale.width;
    const at = (v: number, origin: number) => (origin + v * this.px.scale) * zoom;
    el.style.left = `${rect.left + window.scrollX + at(x, this.root.x)}px`;
    el.style.top = `${rect.top + window.scrollY + at(y, this.root.y)}px`;
    el.style.width = `${w * this.px.scale * zoom}px`;
    el.style.height = `${h * this.px.scale * zoom}px`;
  }

  /** A ribbon (`paint/card.ts`) under a title, `rect` the title's box in layout cells: the ribbon reaches past it on both sides. */
  protected ribbon(rect: Rect): PixelImage {
    const w = (rect.w + 16) * ART_DETAIL, h = (rect.h + 6) * ART_DETAIL;
    return this.fineImage((rect.x - 8) * ART_DETAIL - RIBBON_TAIL, (rect.y - 3) * ART_DETAIL - 2, paintedOnce(`ribbon:${w}x${h}`, () => paintRibbon(w, h)));
  }

  /** Called when the scene is rebuilt, before anything is drawn again: stop timers and tweens made by `draw`. */
  protected clear(): void {}

  /** What moves in the scene, made by `draw`; emptied when the scene is drawn again. Nothing is added with reduced motion. */
  protected animators: Animator[] = [];

  override update(time: number): void {
    for (const animate of this.animators) animate(time);
  }

  /**
   * Shows one of `images` at a time, `ms` each, in `order` (image numbers; every image in turn when not given). With
   * reduced motion, or with `ms` 0, only the first of the order shows. With `fade`, each look dissolves into the next
   * instead of stepping (`fadeWeights`): for what should flow, the sea and a light that breathes (the
   * stepped looks were choppy), never for a thing that moves its shape (a pendulum, a flame). `gain` (with
   * `fade`) scales every look's opacity, for looks that are themselves shown or hidden (an object's second look).
   */
  protected cycle(images: readonly PixelImage[], ms: number, order: readonly number[] = images.map((_, i) => i), how: { fade?: boolean; gain?: () => number; clock?: (time: number) => number } = {}): void {
    images.forEach((image, i) => image.setVisible(i === order[0]));
    if (!motionAllowed() || images.length < 2 || ms <= 0) return;
    const clock = how.clock ?? ((time: number) => time);
    if (how.fade) {
      const gain = how.gain ?? (() => 1);
      this.animators.push((time) => {
        const weights = fadeWeights(order, clock(time) / ms);
        images.forEach((image, i) => {
          const weight = weights.get(i) ?? 0;
          image.setVisible(weight > 0).setAlpha(weight * gain());
        });
      });
      return;
    }
    this.animators.push((time) => {
      const shown = order[Math.floor(clock(time) / ms) % order.length]!;
      images.forEach((image, i) => image.setVisible(i === shown));
    });
  }

  /**
   * Shows `images` (looks of one thing, weakest first, each laid over the one before) blended at a strength that moves
   * as `level` says (0 the first look to the number of looks - 1 the last; `flicker.ts`): the look under the level shows
   * whole and the next one over it in part, so the light wanders smoothly between them. `gain` scales them all (looks
   * that are themselves shown or hidden). With reduced motion the first look shows.
   */
  protected blend(images: readonly PixelImage[], level: (time: number) => number, gain: () => number = () => 1): void {
    const show = (time: number): void => {
      const g = Math.max(0, Math.min(images.length - 1, level(time))), low = Math.floor(g), part = g - low;
      images.forEach((image, i) => {
        const weight = i === low ? 1 : i === low + 1 ? part : 0;
        image.setVisible(weight > 0).setAlpha(weight * gain());
      });
    };
    if (!motionAllowed() || images.length < 2) {
      images.forEach((image, i) => image.setVisible(i === 0));
      return;
    }
    show(0);
    this.animators.push(show);
  }

  /**
   * Clouds that drift over a painted picture with the wind (`windMotion.ts`): each on its day's course, cut at the
   * picture's edges, leaving on one side and coming in on the other. `area` is the picture's top-left corner and width
   * in fine pixels; a cloud whose course is null does not show today. They go on the place's wind (`air`): faster in a
   * gust, slower in a lull. With reduced motion each stands where it starts.
   */
  protected drift(clouds: readonly { bitmap: Bitmap; course: CloudCourse | null }[], area: { x: number; y: number; w: number }, way: WindWay, palette?: readonly number[], air: Air = STILL_AIR): void {
    for (const { bitmap, course } of clouds) {
      if (!course) continue;
      const image = this.fineImage(area.x + course.x, area.y + course.y, bitmap, palette);
      const place = (time: number): void => {
        // on the wind's clock where the cloud is now: it surges as a gust reaches it
        const here = cloudX(course, bitmap.width, area.w, time, way) + bitmap.width / 2;
        const x = cloudX(course, bitmap.width, area.w, air.time(time, here), way);
        // cut at the picture's very edges, within a pixel of the cloud: whole pixels would leave a strip of sky there
        const from = Math.max(0, -x), to = Math.min(bitmap.width, area.w - x);
        image.setPosition((area.x + x) / ART_DETAIL, image.y).setCrop(from, 0, Math.max(0, to - from), bitmap.height);
      };
      place(0);
      if (motionAllowed()) this.animators.push(place);
    }
  }

  /**
   * Live water over a painted picture (`liveWater.ts`): its strokes, glints, bands and surf lit as the game runs, about
   * 15 times a second, each on its own course, faster in more wind (`gustMs`). `area` is the picture's top-left corner
   * in fine pixels. With reduced motion the water stands as at its first moment.
   */
  protected liveWater(water: LiveWater | undefined, area: { x: number; y: number }, palette: readonly number[], gustMs: number, seed: number, air: Air = STILL_AIR): void {
    if (!water) return;
    const player = new LiveWaterPlayer(water, seed);
    const image = new LiveImage(this, (area.x + player.x) / ART_DETAIL, (area.y + player.y) / ART_DETAIL, player.w, player.h, palette).setScale(1 / ART_DETAIL);
    this.root.add(image);
    const pixels = new Uint8Array(player.w * player.h);
    let shown = -1;
    const place = (time: number): void => {
      const step = Math.floor(time / LIVE_STEP_MS);
      if (step === shown) return;
      shown = step;
      player.paint(air.time(step * LIVE_STEP_MS, player.x + player.w / 2), gustMs, pixels);
      image.show(pixels);
    };
    place(0);
    if (motionAllowed()) this.animators.push(place);
  }

  /**
   * Something drawn afresh as the game runs (`LiveLayer`: a thread of smoke the gusts bend), about 15 times a second, at
   * `area`'s corner (fine pixels). With reduced motion it stands as at its first moment.
   */
  protected liveLayer(layer: LiveLayer, area: { x: number; y: number }, palette: readonly number[]): LiveImage {
    const image = new LiveImage(this, (area.x + layer.x) / ART_DETAIL, (area.y + layer.y) / ART_DETAIL, layer.w, layer.h, palette).setScale(1 / ART_DETAIL);
    this.root.add(image);
    const pixels = new Uint8Array(layer.w * layer.h);
    let shown = -1;
    const place = (time: number): void => {
      const step = Math.floor(time / LIVE_STEP_MS);
      if (step === shown) return;
      shown = step;
      pixels.fill(0);
      layer.draw(step * LIVE_STEP_MS, pixels);
      image.show(pixels);
    };
    place(0);
    if (motionAllowed()) this.animators.push(place);
    return image;
  }

  /** The closed sky of a rainy day (`overcast.ts`) over the top `sky` fine pixels of `area`, in the picture's own cloud `tones`, drifting the wind's way: behind the day's clouds. */
  protected overcast(area: Rect, sky: number, tones: readonly number[], air: Air, seed: number): void {
    if (tones.length === 0) return;
    const tiles = deckTiles(sky, tones, seed % 1000);
    DECKS.forEach((deck, k) => {
      const tile = tiles[k]!, y = area.y + Math.round(deck.y * sky) - 1; // the tile's first row is clear
      const image = new TiledImage(this, area.x / ART_DETAIL, y / ART_DETAIL, area.w, tile.height, tile).setScale(1 / ART_DETAIL).setName('overcast');
      this.root.add(image);
      const place = (time: number): void => { image.slideTo(air.way * deckSlide(k, air.wind, air.time(time, area.w / 2)), 0); };
      place(0);
      if (motionAllowed()) this.animators.push(place);
    });
  }

  /**
   * Rain (`rain.ts`) over `area` (fine pixels) on the place's wind: its `far` sheet with the drops that burst on `ground`, for behind
   * the people, its `near` one, for before them, or its `window` one, for behind a room's panes. With reduced motion the streaks hang where they are.
   */
  protected rain(which: RainDepth, area: Rect, air: Air, phase: SkyPhase, seed: number, ground?: Rect): void {
    const sheet = RAIN_SHEETS[which], { wind, way } = air;
    const image = new TiledImage(this, area.x / ART_DETAIL, area.y / ART_DETAIL, area.w, area.h, rainTile(sheet, wind, way, phase)).setScale(1 / ART_DETAIL).setName(`rain:${which}`);
    this.root.add(image);
    if (motionAllowed()) this.animators.push((time) => { const { x, y } = rainSlide(sheet, wind, way, time); image.slideTo(x, y); });
    if (ground) this.motes((time) => burstsAt(time, ground, wind, phase, seed), { x: 0, y: 0 }, BURSTS[wind]!);
  }

  /**
   * Motes that glow (`motes.ts`: sparks, fireflies, spray) over a picture whose corner is `area` (fine pixels): each a
   * whole fine pixel at its heart with a soft glow round it laid on with light, as many as `most` at once. With reduced
   * motion none show: they are only ever passing.
   */
  protected motes(source: (time: number) => readonly Mote[], area: { x: number; y: number }, most: number): void {
    if (!motionAllowed()) return;
    const halo = moteTexture(this);
    const glows = Array.from({ length: most }, () => this.add.image(0, 0, halo).setOrigin(0.5).setBlendMode(Phaser.BlendModes.ADD).setVisible(false));
    const hearts = Array.from({ length: most }, () => this.add.image(0, 0, MOTE_HEART).setOrigin(0).setScale(1 / ART_DETAIL).setVisible(false));
    this.root.add([...glows, ...hearts]);
    this.animators.push((time) => {
      const shown = source(time);
      glows.forEach((glow, k) => {
        const mote = shown[k], heart = hearts[k]!;
        // a mote of size 0 is a sharp dot: no glow, and its pixel whole while it is lit
        const sharp = mote !== undefined && mote.size === 0;
        glow.setVisible(mote !== undefined && !sharp && mote.glow > 0.02);
        heart.setVisible(mote !== undefined && mote.glow > (sharp ? 0.12 : 0.25));
        if (!mote) return;
        const x = Math.round(area.x + mote.x), y = Math.round(area.y + mote.y);
        // the glow glides on the screen's own pixels; the heart keeps to the art's
        glow.setPosition((area.x + mote.x + 0.5) / ART_DETAIL, (area.y + mote.y + 0.5) / ART_DETAIL).setScale(mote.size / MOTE_GLOW / ART_DETAIL)
          .setTint(mote.colour).setAlpha(0.85 * mote.glow);
        heart.setPosition(x / ART_DETAIL, y / ART_DETAIL).setTint(mote.colour).setAlpha(sharp ? 1 : Math.min(1, mote.glow * 1.5));
      });
    });
  }

  /**
   * A flock of gulls (`flock.ts`) over a picture whose corner is `area` (fine pixels): each in its looks (`gullLooks`),
   * beating its wings now and then, turned the way it flies, carried by the place's wind. With reduced motion they hang
   * where they start, wings level.
   */
  protected gulls(flock: Flock, looks: readonly Bitmap[], body: { x: number; y: number }, area: { x: number; y: number }, palette: readonly number[], air: Air): void {
    const birds = flock.boids.map(() => looks.map((look) => this.fineImage(0, 0, look, palette).setVisible(false)));
    const place = (time: number): void => {
      // each gull is carried by the gust where it is
      flock.advance(time, (t, x) => air.way * (1 + 2 * air.wind) * air.gust(t, x));
      flock.boids.forEach((gull, k) => {
        const shown = motionAllowed() ? gullLook(k, time, gull.vy < -3) : 1;
        birds[k]!.forEach((image, i) => {
          image.setVisible(i === shown);
          if (i === shown) image.setPosition(Math.round(area.x + gull.x - body.x) / ART_DETAIL, Math.round(area.y + gull.y - body.y) / ART_DETAIL);
        });
      });
    };
    place(flock.time);
    if (motionAllowed()) this.animators.push(place);
  }

  create(): void {
    this.screenOpenedAt = performance.now();
    this.pianoLine = null;
    this.keepScreenTime();
    const visit = ++this.visit;
    // the MIDI timing log keeps each screen's keys as a session of its own (ft_Y_27 rule 1)
    const timingLog = (this.registry as Phaser.Data.DataManager | undefined) ? contextOf(this)?.timingLog : undefined;
    timingLog?.screen?.(this.scene.key);
    this.events.once('shutdown', () => timingLog?.leave?.(this.scene.key));
    this.events.once('shutdown', () => { if (this.visit === visit) this.visit++; });
    // the display lettering's new pictures, one a frame (`lettering`); a screen left drops what it had not painted
    const paintLettering = () => this.paintLettering();
    this.events.on('postupdate', paintLettering);
    this.events.once('shutdown', () => {
      this.events.off('postupdate', paintLettering);
      this.letteringJobs = [];
    });
    this.focusIndex = -1;
    this.focusShown = false;
    this.lastFocusRect = null;
    if (this.framed) this.cameras.main.setBackgroundColor(PALETTE[C.night]);
    // the pointer left the canvas (up into the toolbar, or down to the on-screen keys): no button stays lit or keeps its tooltip
    this.input.on('gameout', () => { this.buttons.forEach((b) => b.leave()); this.helpButton?.leave(); this.reportButton?.leave(); });
    // the wheel over an item of the strip with choices steps through them (ft_1_20.AC16)
    this.input.on('wheel', (p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => this.inventoryWheel(p, dy));
    // the bubble (ft_1_20, d282): a right click, a long press on a touch screen, the context-menu key or Shift + F10
    this.moreVisitCounted = false;
    this.helpCounted = null;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.bubblePointerDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.longPress && Math.hypot(p.x - this.longPress.x, p.y - this.longPress.y) > LONG_PRESS_SLIP) this.cancelLongPress();
    });
    this.input.on('pointerup', () => {
      this.cancelLongPress();
      // the lift of the long press that opened the bubble has passed (whatever it was over): the next press is the bubble's
      this.bubbleFreshTouch = false;
    });
    this.listenForTwoFingers();
    this.listenForBubbleKeys();
    // the keyboard switch on the toolbar lights while the on-screen keyboard is shown, whoever changed it
    const keys = contextOf(this).keyboardSwitch;
    const stop = keys.onChange(() => this.lightKeys(keys.shown()));
    this.events.once('shutdown', stop);
    const rebuild = () => this.rebuild({ keepBubble: true });
    this.scale.on('resize', rebuild);
    this.events.once('shutdown', () => {
      this.scale.off('resize', rebuild);
      this.teardown();
    });
    // the lost-save sign comes and goes with the saves, on whatever screen is open
    const stopSign = contextOf(this).saveSign.onChange(() => { if (this.sys.isActive()) this.redraw(); });
    this.events.once('shutdown', stopSign);
    // the auto-player's hand follows its grade (ft_1_57), whoever turned it on or off
    const autoPlay = contextOf(this).autoPlay;
    if (this.autoPlayHere && autoPlay) {
      const stopAuto = autoPlay.onChange(() => { if (this.sys.isActive()) this.redraw(); });
      this.events.once('shutdown', () => { stopAuto(); this.autoPickerOpen = false; this.autoDraft = null; this.autoHandAt = null; });
    }
    // the piano's sign follows the piano being plugged in and out
    if (this.pianoSign) {
      const changed = () => { if (this.sys.isActive()) this.redraw(); };
      this.game.events.on(MIDI_CHANGED, changed);
      this.events.once('shutdown', () => this.game.events.off(MIDI_CHANGED, changed));
    }
    // handled navigation keys stop in `onNavigationKey`, so the arrows do not also shift the computer keyboard's octave
    // the hands are back at the piano: a number's bar goes (ft_1_20.AC33), also where the key drew the screen anew; a note that presses a button comes to nobody else
    const played = contextOf(this).keyboard.onNote((event) => { if (event.kind === 'on' && event.velocity > 0 && this.slideIsOpen) this.closeMenu(); });
    this.events.once('shutdown', played);
    this.onWindowKey((e) => this.speedKey(e));
    this.onWindowKey((e) => this.onwardKey(e));
    if (this.keyboardNavigation) this.onWindowKey((e) => this.onNavigationKey(e));
    this.rebuild();
    if (this.goesByKeys || this.pianoPlay) this.navigatePiano();
  }

  /** Whether the keys move between the buttons here (a scene of the island, a menu). */
  get goesByKeys(): boolean {
    return this.keyboardNavigation || this.pianoNavigation;
  }

  /** How long this run of the screen stood still, and since when it does now. */
  private stoodMs = 0;
  private stoodSince: number | null = null;
  private timeKept = false;

  /** Once in the scene's life, since it is used again: each run begins its time anew before its `init`, so a question asked before `super.create()` is on this run's time. */
  private keepScreenTime(): void {
    if (this.timeKept) return;
    this.timeKept = true;
    this.events.on('pause', () => { this.stoodSince ??= performance.now(); });
    this.events.on('resume', () => {
      if (this.stoodSince !== null) this.stoodMs += performance.now() - this.stoodSince;
      this.stoodSince = null;
    });
    this.events.on('start', () => {
      this.stoodMs = 0;
      this.stoodSince = null;
    });
  }

  /**
   * The time on this screen in ms, which stands still with it: under the piano's notes, Kiur at the door or any other layer
   * (ft_1_90 rule 11). How long the student took for something is told by it, never by `performance.now()`.
   */
  protected playNow(): number {
    return (this.stoodSince ?? performance.now()) - this.stoodMs;
  }

  /** A moment of another clock (a key's, the song's) with the time this screen stood still left out, so the moments before and after a stop can be compared. */
  protected playTime(ms: number): number {
    return ms - this.stoodMs;
  }

  /** What this screen does as it stops for the piano's notes; null on a screen that does not play. */
  private pianoPlay: PianoPlay | null = null;

  /** Called by a screen that plays, once a run: its student can call the notes up as well (ft_1_90 rule 11). */
  playsPiano(play: PianoPlay): void {
    this.pianoPlay = play;
    this.events.once('shutdown', () => { this.pianoPlay = null; });
    if (this.buttons.length > 0) this.navigatePiano();
  }

  /** What is played here now; a scene that has a play over it only for a while says when. */
  protected playedHere(): PianoPlay | null {
    return this.pianoPlay;
  }

  private readonly pianoWriting = new PianoWriting();

  /** A text field has the typing: the notes are its letters (ft_1_90 rule 20). */
  protected get pianoWrites(): boolean {
    return !this.menuOpen && this.pianoWriting.on;
  }

  /** Where the letters stand: at the foot of the screen, or at its head while the field is down there. */
  private pianoBoard(): Rect {
    const field = document.activeElement?.getBoundingClientRect(), canvas = this.game.canvas.getBoundingClientRect();
    const low = field !== undefined && field.top + field.height / 2 > canvas.top + canvas.height / 2;
    return { x: 0, y: low ? 0 : this.mainRows - BOARD_H, w: this.px.width, h: BOARD_H };
  }

  /** Under a play that lies over the scene only the way out can be pressed: the corner's Back, by its note twice. */
  protected pianoWayOut(): PianoTarget[] {
    const { back } = this.toolbarButtons;
    const { floating } = this;
    return [
      ...(back ? [{ name: back.labelText, rect: back.rect, twice: true, press: () => this.back(), point: (on: boolean) => { if (on) this.focusOn(back); else this.hideFocus(); } }] : []),
      ...(floating ? [{ name: floating.slide.name, rect: floating.button.rect, press: () => floating.button.press(), point: (on: boolean) => { if (on) this.focusOn(floating.button); else this.hideFocus(); } }] : []),
    ];
  }

  private navigatePiano(): void {
    if (this.pianoNavigator) return;
    this.events.once('shutdown', () => { this.pianoNavigator = null; });
    this.pianoNavigator = new PianoNavigator({
      scene: this, plays: () => this.playedHere(), menu: () => this.menuOpen,
      free: () => this.pianoFree(), asking: () => this.pianoAsking(),
      targets: () => (this.pianoWrites ? this.pianoWriting.targets(this.pianoBoard()) : [...this.pianoTargets(), ...this.pianoHelp(), ...this.pianoReport()]),
      firstPage: () => (this.pianoWrites ? Infinity : this.pianoFirstPage()),
      home: () => !this.pianoWrites && this.pianoHome(),
      back: () => { if (!this.pianoWrites || !this.pianoWriting.back()) this.pianoBack(); },
      closed: () => this.pianoClosed(),
      view: () => ({
        area: { x: 0, y: -this.screenFrame.top, w: this.px.width, h: this.screenFrame.top + this.mainRows + (this.screenFrame.band?.rows ?? 0) },
        x: this.root.x, y: this.root.y, scale: this.px.scale, signFoot: this.pianoWrites && this.pianoBoard().y > 0 ? this.pianoBoard().y : this.pianoSignFoot(), ...(this.pianoWrites ? { board: this.pianoBoard() } : this.pianoRow() ? { line: this.pianoRow()! } : {}),
      }),
    });
  }

  /**
   * Calls `handler` for every key pressed while the scene runs, until it shuts down. The listener is on the window, in the
   * capture phase, ahead of the computer-keyboard piano: the piano marks the keys it uses (the arrows, digits, letters) as
   * handled, so Phaser's own keyboard plugin would skip them, and it can also miss keys that come quickly.
   */
  protected onWindowKey(handler: (event: KeyboardEvent) => void): void {
    // the open bubble's keys come before any the screen listens for (Space picks an option there, never starts over)
    this.listenForBubbleKeys();
    const heard = (e: KeyboardEvent) => { if (!this.underReport) handler(e); };
    window.addEventListener('keydown', heard, true);
    this.events.once('shutdown', () => window.removeEventListener('keydown', heard, true));
  }

  /** While a bug report (ft_1_16) or the help (ft_1_97) is open over it, no screen hears the laptop's keys. */
  private get underReport(): boolean {
    return this.scene.key !== 'report' && (isOpenOverlay('report') || (this.scene.key !== 'help' && isOpenOverlay('help')));
  }

  /** Whether the bubble's key listener is on the window for this run of the scene. */
  private bubbleKeysOn = false;

  /** Puts the bubble's key listener on the window, once a run and ahead of every other key listener of the scene. */
  private listenForBubbleKeys(): void {
    if (this.bubbleKeysOn) return;
    this.bubbleKeysOn = true;
    const handler = (e: KeyboardEvent) => { if (!this.underReport) this.bubbleKey(e); };
    window.addEventListener('keydown', handler, true);
    this.events.once('shutdown', () => {
      window.removeEventListener('keydown', handler, true);
      this.bubbleKeysOn = false;
    });
  }

  /** The way round this screen with the piano's own keys (ft_1_90); null where the piano is music. */
  protected pianoNavigator: PianoNavigator | null = null;

  /**
   * False while the piano's keys are music on this screen (an exchange over a scene, a trainer), so they press nothing. Every
   * screen the arrow keys work on lends them; one that hears notes says when it does not (ft_1_90 rule 13).
   */
  protected pianoFree(): boolean {
    return this.goesByKeys || this.pianoPlay !== null;
  }

  /** The end keys of a piano that has nothing to do here but answer: the notes then stand without the call (`PianoScreen.asking`). */
  protected pianoAsking(): EndKeys | null {
    return null;
  }

  /** What the piano's keys can press here: an open option's choices alone, else the buttons the arrow keys reach, unless something else is asked (a talk's choices). */
  protected pianoTargets(buttons: readonly PixelButton[] = this.menu?.outer?.some((b) => !b.disabled) ? this.menu.outer : this.focusables()): PianoTarget[] {
    // the corner's Back is what the lowest key does already
    const back = this.pianoBackIsCorner() ? this.toolbarButtons.back : null;
    const shown = buttons.filter((button) => button !== back);
    if (this.pianoByLine && !this.menuOpen) return this.pianoLines(shown);
    return shown.map((button) => this.pianoTargetOf(button));
  }

  private pianoTargetOf(button: PixelButton): PianoTarget {
    return {
      name: button.labelText, rect: button.rect, disabled: button.disabled, twice: button === this.toolbarButtons.back,
      press: () => {
        button.press();
        // the notes hold the screen still: a step is taken at once, not when it has come to rest
        this.settleSlide();
      },
      point: (on) => { if (on) this.focusOn(button); else this.hideFocus(); },
      ...(this.menu?.slide?.buttons.includes(button) ? { stays: true } : {}),
    };
  }

  /** A page of close lines, a form or a list: the tags are small, and a line of several boxes is chosen first (ft_1_90 rule 17). `before`: the names stand after the boxes, so the tags before them. */
  protected pianoByLine: boolean | 'before' = false;
  /** The line chosen, by the middle of its row and its left end, whose things have the notes now. */
  private pianoLine: { readonly x: number; readonly y: number; readonly rect: Rect } | null = null;

  /** The line whose things alone have the notes now, the rest of the page dimmed. */
  protected pianoRow(): Rect | null {
    return this.pianoLine?.rect ?? null;
  }

  /** The notes were put away: what was half chosen with them is given up. */
  protected pianoClosed(): void {
    this.pianoLine = null;
    this.pianoWriting.closed();
  }

  private pianoLines(buttons: readonly PixelButton[]): PianoTarget[] {
    const width = this.px.width;
    // the toolbar's own buttons, over the page or in its top corners (a book on the whole screen)
    const inBar = new Set(buttons.filter((b) => b.rect.y + b.rect.height / 2 < 0 || Object.values(this.toolbarButtons).includes(b)));
    const plan = planLines(buttons.map((b) => ({ x: b.rect.x, y: b.rect.y, w: b.rect.width, h: b.rect.height, boxed: b.boxed, ...(b.wordsEnd === undefined ? {} : { end: b.wordsEnd }), bar: inBar.has(b) })), NAV_TAG_SMALL, width, this.pianoByLine === 'before');
    const same = (rect: Rect) => this.pianoLine !== null && Math.abs(rect.x - this.pianoLine.x) < 2 && Math.abs(rect.y - this.pianoLine.y) < 2;
    const open = plan.lines.find((line) => same(line.rect));
    if (open) {
      const row = open.things.map((i) => buttons[i]!), rectOf = ({ rect: r }: PixelButton): Rect => ({ x: r.x, y: r.y, w: r.width, h: r.height });
      const tags = rowTags(row.map(rectOf), NAV_TAG_SMALL, width, buttons.filter((b) => !row.includes(b)).map(rectOf));
      // one that can go no further keeps its key, so the same key never turns into its neighbour
      if (row.some((b) => !b.disabled)) return row.map((button, i) => ({ ...this.pianoTargetOf(button), disabled: false, idle: button.disabled, smallTagAt: tags[i]! }));
    }
    this.pianoLine = null;
    const onLine = new Set(plan.lines.flatMap((line) => line.things));
    // down the page, the left page first; what the toolbar has (Save) last on the first page of notes
    const lines = plan.lines.map(({ things, rect, tag }): PianoTarget => ({
      name: things.map((i) => buttons[i]!.labelText).join(' | '), rect: { x: rect.x, y: rect.y, width: rect.w, height: rect.h }, smallTagAt: tag,
      disabled: things.every((i) => buttons[i]!.disabled),
      press: () => { this.pianoLine = { x: rect.x, y: rect.y, rect }; },
      point: (on) => this.markPianoLine(on ? rect : null),
    }));
    const singles = buttons.flatMap((button, i) => (onLine.has(i) ? [] : [{ ...this.pianoTargetOf(button), ...(plan.tags.has(i) ? { smallTagAt: plan.tags.get(i)! } : {}) }]));
    const barRects = new Set([...inBar].map((b) => `${b.rect.x},${b.rect.y}`));
    const isBar = (t: PianoTarget) => barRects.has(`${t.rect.x},${t.rect.y}`);
    // the lines of a list one after another, as the screen made them
    if (lines.length === 0) return plan.tags.size > 0 ? singles.map((t, order) => ({ ...t, order })) : singles;
    const page = [...lines, ...singles.filter((t) => !isBar(t))].sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x).map((t) => ({ ...t, order: t.rect.y * 1000 + t.rect.x }));
    return [...singles.filter(isBar).map((t) => ({ ...t, order: 1e6 + t.rect.x })), ...page];
  }

  /** The ring round a line while its key is down. */
  protected markPianoLine(rect: Rect | null): void {
    this.pianoLineMark?.destroy();
    this.pianoLineMark = null;
    if (!rect) return;
    this.pianoLineMark = this.add.graphics().lineStyle(1, PALETTE[C.gold]!).strokeRect(rect.x - 2, rect.y - 1, rect.w + 4, rect.h + 2);
    this.root.add(this.pianoLineMark);
  }

  private pianoLineMark: Phaser.GameObjects.Graphics | null = null;

  /** How many things stand on the first page of notes: as many as there are notes, unless a full screen keeps it to the most wanted. */
  protected pianoFirstPage(): number {
    return Infinity;
  }

  /** Whether the corner's Back does what the lowest key does. */
  protected pianoBackIsCorner(): boolean {
    return !this.menuOpen && !this.playedHere();
  }

  /** The row the signs of the piano's end keys stand on: over the strip, in the bottom corners. */
  protected pianoSignFoot(): number {
    return this.mainRows;
  }

  /** Whether the lowest key only puts the notes away (`PianoScreen.home`): in the room as it stands, and on a screen that plays, which goes on. */
  protected pianoHome(): boolean {
    return this.playedHere() !== null && !this.menuOpen;
  }

  /** The lowest key: back as Esc goes, or as the corner's Back on a screen that binds Esc itself. */
  protected pianoBack(): void {
    // an open option's choices go back to the options, as Esc does
    if (this.menu?.option) this.menu.option();
    else if (this.menuOpen) this.closeMenu();
    else if (this.pianoLine) this.pianoLine = null;
    else if (this.back === PixelScene.prototype.back) this.toolbarButtons.back?.press();
    else this.back();
  }

  /** What Esc does on a keyboard-navigable screen; screens that bind Esc themselves leave it alone. */
  protected back(): void {}

  /** The buttons the keyboard can reach; a screen with a modal on top returns only the modal's buttons, and an open menu only its choices. */
  protected focusables(): PixelButton[] {
    return this.menu?.buttons ?? this.buttons;
  }

  /** The band's top, in art rows of the main area (it starts under the main area), or null on a screen with no band. */
  protected get bandTop(): number | null {
    return this.screenFrame.band?.top ?? null;
  }

  /**
   * A layer over the whole screen, above the scene and its band, at the root's place and scale (a conversation drawn over a
   * scene, ft_1_22): the caller fills it and destroys it, at the latest when the screen is drawn again (`clear`).
   */
  protected overlayLayer(): Phaser.GameObjects.Container {
    return this.add.container(this.root.x, this.root.y).setScale(this.px.scale).setDepth(MENU_DEPTH);
  }

  /** Whether a drop-down menu is open: a screen with its own pointer handlers (the editor's staff) ignores the pointer meanwhile. */
  protected get menuOpen(): boolean {
    return this.menu !== null;
  }

  /**
   * Open a drop-down menu of `items` under the button `anchor`: a grid of equal cells, `columns` to a row, a `null`
   * item leaving its cell empty so the columns line up. Picking a choice closes the menu and then does it; a press anywhere
   * else (the button it opened from too) or Esc only closes it. One menu at a time; drawing the screen again closes it.
   * With `paper` the menu is no panel of keys: `paper` paints its sheet (so many layout cells, drawn on the fine grid) and
   * the choices are lines written on it (the main menu, ft_1_07), or with `itemLook: 'bagItem'` pictures lying on it (the
   * open backpack); `pad` is the room round the choices, when the paper needs more than a panel's. On a screen whose arrows
   * do not move between buttons, `walk` lets them walk this menu, Enter or Space picking, as in the bubble: opened by
   * the `keyboard` the choice in use has the focus at once. With `names: 'beside'` a choice's name stands beside the panel, over no other choice.
   * With `tapShows` a finger's first tap on a choice with a preview shows it and the second picks it, as a finger cannot rest on a choice (d286).
   */
  protected openMenu(anchor: { rect: { x: number; y: number; width: number; height: number } }, items: readonly (MenuItem | null)[], options: { cell: { w: number; h: number }; columns: number; least?: number; foot?: number; groups?: readonly number[]; focus?: number; shows?: (open: boolean) => void; open?: 'below' | 'above'; paper?: (width: number, height: number) => Bitmap; pad?: number; itemLook?: 'bagItem'; walk?: 'pointer' | 'keyboard'; names?: 'beside'; tapShows?: boolean }): void {
    this.closeMenu();
    const above = this.screenFrame.top;
    const bounds = { x: 0, y: -above, w: this.px.width, h: above + this.mainRows + (this.screenFrame.band?.rows ?? 0) };
    const a = anchor.rect;
    const layout = dropMenuLayout({ anchor: { x: a.x, y: a.y, w: a.width, h: a.height }, cell: options.cell, count: items.length, columns: options.columns, gap: MENU_GAP, pad: options.pad ?? MENU_PAD, bounds, ...(options.least ? { least: options.least } : {}), ...(options.foot ? { foot: options.foot } : {}), ...(options.groups ? { groups: options.groups } : {}), ...(options.open ? { open: options.open } : {}) });
    const container = this.add.container(this.root.x, this.root.y).setScale(this.px.scale).setDepth(MENU_DEPTH);
    // the catcher under the panel takes every press outside the choices; it closes on release, like a button, so the press
    // that closes a menu never reaches the screen under it (the editor would write a note there)
    const catcher = this.add.zone(bounds.x, bounds.y, bounds.w, bounds.h).setOrigin(0).setInteractive();
    catcher.on('pointerup', () => this.closeMenu());
    const panel = options.paper
      ? new PixelImage(this, layout.panel.x, layout.panel.y, options.paper(layout.panel.w, layout.panel.h)).setScale(1 / ART_DETAIL)
      : new PixelImage(this, layout.panel.x, layout.panel.y, panelBitmap(layout.panel.w, layout.panel.h, 'panel'));
    container.add([catcher, panel]);
    const buttons: PixelButton[] = [];
    let tapped: MenuItem | null = null;
    items.forEach((item, i) => {
      if (!item) return;
      const button: PixelButton = new PixelButton(this, container, {
        ...this.sharpMenu(), ...rectCentre(layout.cells[i]!), label: item.label, iconOnly: item.icon !== undefined || item.drawing !== undefined,
        ...(item.drawing ? { icon: createBitmap(1, 1) } : {}),
        ...(item.icon ? { icon: item.icon } : {}), ...(item.fineIcon ? { fineIcon: true } : {}), ...(item.tooltip ? { tooltip: item.tooltip } : {}), ...(item.keepCase ? { keepCase: true } : {}),
        ...(options.tapShows && item.tooltip ? { focusTip: true } : {}),
        ...(options.names ? { tooltipAt: (size, screen) => rowTooltipBox({ ...layout.cells[i]!, x: layout.panel.x, w: layout.panel.w }, size, screen) } : {}),
        ...(item.disabled ? { disabled: true } : {}), ...(options.paper ? { look: options.itemLook ?? ('ink' as const) } : {}),
        ...(item.preview ? { onHover: item.preview } : {}),
        onClick: () => {
          if (options.tapShows && item.preview && tapped !== item && this.input.activePointer.wasTouch) {
            tapped = item;
            this.focusOn(button);
            return;
          }
          this.closeMenu();
          item.onPick();
        },
      });
      if (item.active) button.setActive(true);
      if (item.drawing) {
        const middle = rectCentre(layout.cells[i]!);
        const drawing = new SharpImage(this, middle.x - item.drawing.width / 2, middle.y - item.drawing.height / 2, item.drawing, new Map(), this.px.scale);
        container.add(drawing);
        button.attach(drawing);
      }
      if (item.beside) {
        const cell = layout.cells[i]!, scale = (cell.h - 2) / item.beside.height;
        const picture = new SharpImage(this, cell.x + 3, cell.y + 1, item.beside, new Map(), this.px.scale, scale);
        container.add(picture);
        button.attach(picture);
      }
      if (item.marked) {
        const cell = layout.cells[i]!;
        const pip = new PixelImage(this, cell.x + cell.w - MARK_PIP.width - 1, cell.y + 1, MARK_PIP);
        container.add(pip);
        button.attach(pip);
      }
      if (item.shortcut) this.keyBadge(container, button, item.shortcut);
      buttons.push(button);
    });
    const inUse = buttons[Math.max(0, items.filter((item) => item !== null).findIndex((item) => item.active === true))];
    this.menu = { container, buttons, focusBefore: this.focusNow(), previews: items.flatMap((item) => (item?.preview ? [item.preview] : [])), ...(options.shows ? { shows: options.shows } : {}), ...(options.walk && inUse ? { ring: buttons, inUse, columns: options.columns } : {}) };
    options.shows?.(true);
    this.buttons.push(...buttons);
    if (options.walk === 'keyboard') this.focusOn(inUse);
    // the keyboard starts on the choice in use
    if (this.keyboardNavigation) {
      this.focusIndex = options.focus ?? Math.max(0, items.filter((item) => item !== null).findIndex((item) => item.active === true));
      this.paintFocus();
    }
  }

  /** Close the drop-down menu, if one is open; nothing is chosen. */
  protected closeMenu(): void {
    const menu = this.menu;
    if (!menu) return;
    this.menu = null;
    this.settingOpen = null;
    // a drag given up shows the value it started from again
    if (menu.slider?.dragging) {
      menu.slider.item.change(menu.slider.kept);
      menu.slider.item.cancel?.();
    }
    for (const preview of menu.previews ?? []) preview(false);
    menu.shows?.(false);
    this.buttons = this.buttons.filter((b) => !menu.buttons.includes(b));
    menu.buttons.forEach((b) => b.destroy());
    menu.container.destroy(true);
    this.restoreFocus(menu.focusBefore);
    // a step made just before the bar closed is taken now, before whatever closed it goes on
    if (menu.slide) this.settleSlide();
  }

  /** What has the keyboard focus now, to give it back when a menu or the bubble closes. */
  private focusNow(): FocusBefore {
    const button = this.focusedButton;
    return button ? { button, label: button.labelText, rect: button.rect } : null;
  }

  /**
   * Gives the focus back to what had it before a menu or the bubble opened: the same button, or the one with its label
   * nearest its place when the screen was drawn again meanwhile; with nothing focused before, nothing is focused after.
   */
  private restoreFocus(before: FocusBefore): void {
    const all = this.focusables();
    if (!before) {
      this.focusShown = false;
      this.focusIndex = -1;
    } else {
      let index = all.indexOf(before.button);
      if (index < 0) {
        const centre = (r: { x: number; y: number; width: number; height: number }) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
        const c = centre(before.rect);
        const named = all.map((b, i) => ({ b, i })).filter(({ b }) => b.labelText === before.label);
        const distance = (b: PixelButton) => Math.hypot(centre(b.rect).x - c.x, centre(b.rect).y - c.y);
        index = named.sort((p, q) => distance(p.b) - distance(q.b))[0]?.i ?? refocus(before.rect, all.map((b) => ({ ...b.rect, disabled: b.disabled })));
      }
      this.focusShown = index >= 0;
      this.focusIndex = index;
    }
    this.paintFocus();
  }

  private lastFocusRect: { x: number; y: number; width: number; height: number } | null = null;

  /** A navigation key the screen takes itself before the focus moves (the book's Page Up and Page Down); true when taken. */
  protected screenKey?(e: KeyboardEvent): boolean;

  /** The focused button, while the focus ring is shown. */
  protected get focusedButton(): PixelButton | undefined {
    return this.focusShown ? this.focusables()[this.focusIndex] : undefined;
  }

  /** Hide the focus ring: the keys go back to the screen (a press on one of its own places, such as a song page's row). */
  protected hideFocus(): void {
    if (!this.focusShown) return;
    this.focusShown = false;
    this.paintFocus();
  }

  /** Put the focus ring on `button` (one of `focusables`), shown at once: the wheel moves the focus like the arrows. */
  protected focusOn(button: PixelButton | undefined): void {
    const index = button ? this.focusables().indexOf(button) : -1;
    if (index < 0) return;
    this.focusShown = true;
    this.focusIndex = index;
    this.paintFocus();
  }

  /** What Space and Enter do here while no button is chosen by the keys: the action that goes on; null where nothing waits for it. */
  protected goesOnNow(): (() => void) | null {
    return this.stripActions().find((item) => item.goesOn && !item.disabled)?.onClick ?? null;
  }

  /** Shift+T, as practice's tempo: the bar of the speed of examples, opened or closed (ft_1_20.AC34). */
  private speedKey(e: KeyboardEvent): void {
    if (e.code !== 'KeyT' || !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.repeat || this.sys.isPaused() || !this.scene.isActive() || !this.slides.has(EXAMPLE_SPEED_SLIDE)) return;
    const tag = (e.target as { tagName?: string } | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || (this.menuOpen && !this.slideIsOpen)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (this.slideIsOpen) this.closeMenu();
    else this.openSlide(EXAMPLE_SPEED_SLIDE);
  }

  private onwardKey(e: KeyboardEvent): void {
    if ((e.key !== ' ' && e.key !== 'Enter') || this.sys.isPaused() || !this.scene.isActive() || this.menuOpen || this.focusShown) return;
    const tag = (e.target as { tagName?: string } | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const go = this.goesOnNow();
    if (!go) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    // held down it goes on once
    if (!e.repeat) go();
  }

  private onNavigationKey(e: KeyboardEvent): void {
    // a screen paused under an overlay (d070) takes no keys: they are the overlay's
    if (this.sys.isPaused()) return;
    // a key typed into a text field (a title) is the field's own, unless the field leaves the moving keys to the screen
    // (the name box, whose see-through field only takes letters: `data-screen-keys="move"`)
    const target = e.target as { tagName?: string; dataset?: Record<string, string | undefined> } | null;
    if ((target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') && target.dataset?.screenKeys !== 'move') return;
    const moves: Record<string, FocusMove> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    if (!this.menuOpen && this.screenKey?.(e) === true) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (e.key === 'Escape') {
      if (this.menuOpen) this.closeMenu();
      else this.back();
      return;
    }
    const move = moves[e.key];
    const activate = (e.key === 'Enter' || e.key === ' ') && !e.repeat;
    if (!move && !activate) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const { back, settings } = this.toolbarButtons, corners = [back, settings, this.backpackButton, ...this.cornerThings];
    const rects = () => this.focusables().map((b) => ({ ...b.rect, disabled: b.disabled, corner: corners.includes(b) }));
    // the first key only shows where the focus is, so it never presses or moves anything by surprise
    if (!this.focusShown) {
      this.focusShown = true;
      if (this.focusIndex < 0) this.focusIndex = initialFocus(rects());
      this.paintFocus();
      return;
    }
    if (move) {
      this.focusIndex = moveFocus(rects(), this.focusIndex, move, true, this.focusLayout);
      this.paintFocus();
    } else {
      this.focusables()[this.focusIndex]?.press();
    }
  }

  private paintFocus(): void {
    const all = this.focusables();
    this.lastFocusRect = all[this.focusIndex]?.rect ?? null;
    this.buttons.forEach((b) => b.setFocused(false));
    all.forEach((b, i) => b.setFocused(this.focusShown && i === this.focusIndex));
  }

  /** Make a button and keep it, so it is removed when the scene is drawn again. */
  protected button(options: PixelButtonOptions): PixelButton {
    // a picture's name under the corner buttons never covers them (the door's name over the gear)
    const top = options.picture && this.bandShown && options.tooltipTop === undefined ? { tooltipTop: this.cornerStrip.rows } : {};
    // `sharp: true` in the options (one button of an adventure screen, d338) takes the sharp icon along with the sharp words
    const own = options.sharp === true ? { sharpIcon: true } : {};
    const button = new PixelButton(this, this.root, { ...(this.sharp ? { sharp: true } : {}), ...this.sharpIcons(), ...own, ...options, ...top });
    this.buttons.push(button);
    return button;
  }

  /** The look of a button that is a bare thing painted on the fine grid (`PixelButtonOptions.thing`), centred in `at` (layout cells). */
  protected bareThing(at: Rect, art: Bitmap): Pick<PixelButtonOptions, 'picture' | 'thing'> {
    const middle = (from: number, room: number, size: number) => from * ART_DETAIL + Math.floor((room * ART_DETAIL - size) / 2);
    return { picture: createBitmap(at.w, at.h), thing: { image: this.fineImage(middle(at.x, at.w, art.width), middle(at.y, at.h, art.height), art), art } };
  }

  /** The pager row under a card list (`cardGrid`): Previous, Next and the page label; `turn` gets the page to show. */
  protected pager(slice: PageSlice, turn: (page: number) => void): void {
    const boxes = pagerBoxes(this.px.width, this.px.height);
    const { previous, next, centreX } = boxes;
    // written on a page (a book) the two are words in ink, not boards
    const look = this.inkWriting ? { look: 'ink' as const } : {};
    // in a book the gutter stays clear: Previous and the page number on the left page, Next on the right, all at the pages'
    // foot above the stack of leaves (`bookShown`)
    const pages = this.bookShown?.pages;
    const lift = pages ? Math.min(0, pages[0]!.y + pages[0]!.h - (previous.y + previous.h)) : 0;
    const labelY = boxes.labelY + lift;
    const book = this.inkWriting
      ? pages
        ? { previous: pages[0]!.x + previous.w / 2, label: pages[0]!.x + previous.w + (pages[0]!.w - previous.w) / 2, next: pages[1]!.x + pages[1]!.w - next.w / 2 }
        : { previous: this.px.width * 0.19, label: this.px.width * 0.36, next: this.px.width * 0.75 }
      : null;
    const at = (box: Rect, x: number | undefined) => ({ ...rectCentre({ ...box, y: box.y + lift }), ...(x === undefined ? {} : { x }) });
    this.button({ ...at(previous, book?.previous), label: t('menu.previous'), ...look, disabled: slice.page === 0, onClick: () => turn(slice.page - 1) });
    this.button({ ...at(next, book?.next), label: t('menu.next'), ...look, disabled: slice.page === slice.pages - 1, onClick: () => turn(slice.page + 1) });
    this.label(0, labelY, t('menu.page', { page: slice.page + 1, pages: slice.pages }), C.dim).centerAt(book?.label ?? centreX);
  }

  /** The top bar of the play screens and the editor (`playBars`): its panel across the screen; the toolbar's Back does `onBack` (d088). */
  protected topBar(onBack: () => void): void {
    this.root.add(new PixelImage(this, 0, 0, panelBitmap(Math.max(5, this.px.width), TOP_BAR, 'panel')));
    this.backWith(onBack);
  }

  /** What the toolbar's Back does on a screen without a top bar (the editor). */
  protected backWith(onBack: () => void): void {
    this.backAction = onBack;
  }

  /** Just before the toolbar's Settings button leaves for the settings screen: a screen with unsaved work keeps it here. */
  protected beforeSettings(): void {}

  /** What this screen is started with again when Settings goes back to it: its last start's data, unless it keeps more (practice keeps the note it stood on). */
  protected settingsReturnData(): object | undefined {
    return this.sys.settings.data;
  }

  /** The screen's own buttons on the toolbar (d088), left to right; none by default. */
  protected toolbarItems(): ToolbarItem[] {
    return [];
  }

  /**
   * The screen's actions in the band's grid (ft_1_20.AC2), in cell order; Back and Settings come in their own cells. Until a
   * screen is moved to the band its toolbar items are its actions, so every screen works in the band at once.
   */
  protected bandActions(): ToolbarItem[] {
    return this.toolbarItems();
  }

  /** The screen's items in the band's slots (ft_1_20 rule 2), in order; `active` draws one lit (a worn item that is on). None yet. */
  protected bandItems(): ToolbarItem[] {
    return [];
  }

  /**
   * The picture on Back (ft_1_20 rule 3): where a press takes the student. The arrow (one step back) unless the screen says
   * otherwise: the room's door, a Keri place's map.
   */
  protected cornerSymbol(): CornerSymbol {
    return 'back';
  }

  /** Whether the screen has somewhere to go back to: the toolbar's or the band's Back is shown. */
  private get hasBack(): boolean {
    return this.toolbarBack && (this.backAction !== null || this.back !== PixelScene.prototype.back);
  }

  /** What the Settings button does, on the toolbar or in the band. */
  private openSettingsScreen(): void {
    this.beforeSettings();
    startScene(this, 'settings', { returnTo: { key: this.scene.key, data: this.settingsReturnData() } });
  }

  /** The player's name, rank and XP as texts, measured but not yet placed, or null on a screen without a player. */
  private playerTexts(): { name: SceneText; rank: SceneText; xp: SceneText; fraction: number } | null {
    if (!this.toolbarPlayer) return null;
    const context = contextOf(this);
    const { level } = context.profiles.progress;
    const xp = level.xpForLevel === null ? t('menu.xpTop', { xp: context.profiles.progress.totalXp }) : t('menu.xp', { xp: level.xpIntoLevel, next: level.xpForLevel });
    return {
      name: this.label(0, 0, context.profiles.profile.name, C.gold),
      rank: this.label(0, 0, t('menu.level', { level: level.level }), C.white),
      xp: this.label(0, 0, xp, C.dim),
      fraction: level.xpForLevel === null ? 1 : level.xpIntoLevel / level.xpForLevel,
    };
  }

  /** Put the player's texts and XP bar where a layout says, `top` rows down; a name longer than its box is cut. */
  private placePlayer(player: NonNullable<ReturnType<PixelScene['playerTexts']>>, at: { name: Rect; rank: Rect; xpBar: Rect; xpText: Rect | null }, top: number): void {
    const name = contextOf(this).profiles.profile.name;
    if (player.name.width > at.name.w) player.name.setText(clipToWidth(name, at.name.w, (s) => this.textWidth(s)));
    player.name.setPosition(at.name.x, top + at.name.y);
    player.rank.setPosition(at.rank.x, top + at.rank.y);
    this.root.add(new PixelBar(this, at.xpBar.x, top + at.xpBar.y, at.xpBar.w, at.xpBar.h, player.fraction));
    if (at.xpText) player.xp.setPosition(at.xpText.x, top + at.xpText.y);
    else player.xp.setVisible(false);
  }

  /** The keyboard switch (settings screen, d099): lit while the on-screen keyboard is shown, its keys dim while it is hidden. */
  private lightKeys(shown: boolean): void {
    const keys = this.toolbarButtons.keys;
    if (!keys) return;
    const enabled = contextOf(this).keyboardSwitch.enabled();
    keys.setDisabled(!enabled);
    keys.setLabel(enabled ? t('settings.keyboard') : t('settings.keyboardNeedsPiano'));
    keys.setActive(shown);
    keys.setIcon(shown ? ICONS.freePlay : recolor(ICONS.freePlay, { [C.white]: C.lock }));
  }

  /** Rows of screen pixels above the main area (the toolbar and the vine, none under the band alone): add it to a screen position made from art rows. */
  protected get mainTop(): number {
    return this.screenFrame.top * this.px.scale;
  }

  /**
   * Whether the screen has the frame without a toolbar (ft_1_20, d282): the door and the gear over the main area's top
   * corners, the strip at the foot when the screen pins actions; every screen but the teacher's, an overlay and the main menu.
   */
  protected get bandShown(): boolean {
    return this.cornerFramed;
  }

  /** Set in `rebuild`: the frame without a toolbar (`bandShown`). */
  private cornerFramed = false;

  /**
   * With the band and no toolbar: the strip along the main area's top that the door and the gear stand in (`rows` high), and
   * the room between them (`left` to `right`). A staff starts under it; Kiur and his bubble, or a page turner, may use the room.
   */
  protected get cornerStrip(): { rows: number; left: number; right: number; gear: number } {
    const { back, settings, report, signs } = this.corners();
    return { rows: Math.max(back.y + back.h, settings.y + settings.h) + 1, left: back.x + back.w + 2, right: (contextOf(this).reports ? report.x : signs.x) - this.signsWidth(settings) - 2, gear: settings.x };
  }

  /** The corners' places; `signs` is the last of them at the right, which the screen's own signs stand left of. */
  private corners(): ReturnType<typeof frameCorners> & { signs: Rect } {
    const corners = frameCorners(this.px.width, { help: this.showsHelp });
    return { ...corners, signs: corners.help ?? corners.settings };
  }

  /**
   * The door in the top left corner (the screen's Back) where the frame draws it, or undefined: an overlay that takes every
   * press over the screen (an exchange, a teaching) leaves it pressable, so Back still leaves as Esc does.
   */
  protected get cornerDoor(): Rect | undefined {
    return this.screenFrame.band && !this.screenFrame.toolbar && this.hasBack ? frameCorners(this.px.width).back : undefined;
  }

  /** What a sheet laid over the screen may cover: all under the top bar or the corner door. */
  protected underCorner(door: Rect | undefined): Rect {
    const top = door ? this.root.y + (door.y + door.h + 2) * this.px.scale : this.mainTop;
    return { x: 0, y: top, w: this.scale.width, h: this.scale.height - top };
  }

  /** Where a screen's title starts: `margin`, or right of the door when the band puts the door in the top left corner (ft_1_20). */
  protected titleX(margin: number): number {
    return this.bandShown ? Math.max(margin, this.cornerStrip.left + 2) : margin;
  }

  /** Whether the toolbar is drawn, with the player's name, rank and XP on it (d088); not under the band alone (ft_1_20). */
  protected get toolbarShown(): boolean {
    return this.screenFrame.toolbar;
  }

  /** Art rows above the main area: the toolbar and the vine, or none with the band alone (ft_1_20). */
  protected get mainTopRows(): number {
    return this.screenFrame.top;
  }

  /** Whole art rows the main area has (a staff that must fit counts these, not the rounded-up `px.height`); with the band, every row above it. */
  protected get mainRows(): number {
    if (this.screenFrame.band || !this.screenFrame.toolbar) return this.screenFrame.height;
    return Math.floor(this.scale.height / this.px.scale) - FRAME_ROWS;
  }

  /**
   * The frame of every screen: the toolbar and the vine on top (d088) unless the band alone is drawn, and the action and
   * inventory band at the foot (ft_1_20, d115). Drawn after the screen, so a screen's buttons keep their order.
   */
  private drawFrame(): void {
    const band = this.screenFrame.band;
    if (this.screenFrame.toolbar) this.drawToolbar(band ? [] : this.toolbarItems());
    if (band) this.drawFootStrip(band.top);
  }

  /**
   * The toolbar (d088): Back, the player's name, rank and XP, the screen's own `items`, settings and the keyboard switch, and
   * the vine under it. Under the band it keeps only the global items: the screen's own go in the band's grid.
   */
  private drawToolbar(items: ToolbarItem[]): void {
    const context = contextOf(this);
    const width = this.px.width;
    const top = -FRAME_ROWS;
    // the beam the toolbar is on, its dark underside where the vine was; over the teacher's plain pages a flat bar (d145)
    if (this.plainPage) {
      const bar = createBitmap(width, FRAME_ROWS);
      bar.pixels.fill(C.panelDark);
      this.root.add(new PixelImage(this, 0, top, bar));
    } else this.fineImage(0, top * ART_DETAIL, paintedOnce(`beam:${width}`, () => paintBeam(width * ART_DETAIL, FRAME_ROWS * ART_DETAIL, VINE_ROWS * ART_DETAIL)), DESK_PALETTE);
    const itemWidth = (item: ToolbarItem) => (item.iconOnly && item.icon ? TOOLBAR_ICON_WIDTH : undefined) ?? item.width ?? Math.max(TOOLBAR_ICON_WIDTH, this.textWidth(item.label) + 10 + (item.icon ? item.icon.width + 3 : 0));
    const isSettings = this.scene.key === 'settings';
    const player = this.playerTexts();
    const layout = toolbarLayout({
      width, back: this.hasBack, settings: !isSettings && this.toolbarPlayer, help: this.showsHelp, report: context.reports !== undefined, keys: this.toolbarKeys,
      player: player && { nameWidth: player.name.width, rankWidth: player.rank.width, xpTextWidth: player.xp.width },
      items: items.map((item) => ({ width: itemWidth(item), iconWidth: item.icon ? TOOLBAR_ICON_WIDTH : itemWidth(item) })),
    });
    const at = (r: Rect) => ({ ...rectCentre(r), y: top + r.y + r.h / 2 });
    if (player && layout.name && layout.rank && layout.xpBar) this.placePlayer(player, { name: layout.name, rank: layout.rank, xpBar: layout.xpBar, xpText: layout.xpText }, top);
    this.reportAt = layout.report;
    this.helpAt = layout.help;
    this.toolbarButtons = {
      back: layout.back ? this.button({ ...at(layout.back), label: t(CORNER_LOOKS[this.cornerSymbol()].label), icon: CORNER_LOOKS[this.cornerSymbol()].icon, iconOnly: true, onClick: () => (this.backAction ?? (() => this.back()))() }) : null,
      items: items.map((item, i) => {
        const placed = layout.items[i]!;
        const button = this.button({
          ...at(placed.rect), label: item.label, ...(item.icon ? { icon: item.icon } : {}), iconOnly: (placed.iconOnly || item.iconOnly === true) && item.icon !== undefined,
          ...(item.tooltip ? { tooltip: item.tooltip } : {}), ...(item.disabled ? { disabled: true } : {}), ...(item.keepCase ? { keepCase: true } : {}), onClick: item.onClick,
        });
        if (item.active) button.setActive(true);
        if (item.shortcut) this.markKey(button, item.shortcut);
        item.ref?.(button);
        return button;
      }),
      settings: layout.settings ? this.button({ ...at(layout.settings), label: t('menu.settingsButton'), icon: ICONS.settings, iconOnly: true, onClick: () => this.openSettingsScreen() }) : null,
      keys: layout.keys ? this.button({ ...at(layout.keys), label: t('settings.keyboard'), icon: ICONS.freePlay, iconOnly: true, disabled: !context.keyboardSwitch.enabled(), onClick: () => context.keyboardSwitch.toggle() }) : null,
    };
    this.lightKeys(context.keyboardSwitch.shown());
  }

  /**
   * The actions pinned in the strip along the foot (ft_1_20, d282), left to right in their order; the one marked `main`
   * stands at the right end. By default every action and item of the screen: a screen whose actions fit pins them all and has
   * no bubble.
   */
  protected stripActions(): ToolbarItem[] {
    return [...this.bandActions(), ...this.bandItems()];
  }

  /**
   * The bubble's options for a right click at `at` (art pixels; null when More opened it), slot by slot (slot 0 straight
   * up, then clockwise; a `null` leaves its slot empty), or null for no bubble there (ft_1_20, d282). None by default.
   */
  /**
   * Whether a press at `at` would open a bubble, asked at the start of a press before the bubble opens (a long press may
   * still turn into a drag): it changes nothing. By default, whether `bubbleOptions` gives any; a screen whose
   * `bubbleOptions` selects what is under the pointer answers without it.
   */
  protected hasBubbleAt(at: { x: number; y: number }): boolean {
    return this.bubbleOptions(at) !== null;
  }

  /** What a bubble's choices should leave in sight where a turn round the ring can (the piece maker's staff), in layout cells. */
  protected bubbleKeepClear(): Rect[] {
    return [];
  }

  /**
   * The bubble's crosshair at `at` (ft_1_20.AC29), drawn as sharp lines (d338) in the container's layout cells: a faint light
   * ring and short ticks, each over a faint dark line a little wider, so it reads on the paper and on a dark scene.
   */
  private crosshair(at: { x: number; y: number }): Phaser.GameObjects.Graphics {
    const { ring, ticks } = crosshairLines();
    const g = this.add.graphics();
    // quiet (the maintainer asked for it less prominent): hairlines, half see-through, so the note itself is what stands out
    for (const [width, colour, alpha] of [[0.9, PALETTE[C.groove] ?? 0x2b1d14, 0.35], [0.4, PALETTE[C.cream] ?? 0xfdf0c8, 0.7]] as const) {
      g.lineStyle(width, colour, alpha);
      g.strokeCircle(at.x, at.y, ring);
      for (const t of ticks) g.lineBetween(at.x + t.from.x, at.y + t.from.y, at.x + t.to.x, at.y + t.to.y);
    }
    return g;
  }

  /**
   * The sausage an option's choices lie in, as see-through as the bubble: sharp on an application screen (d338), one filled
   * outline in the plain plate's wood; the pixel one on an adventure screen.
   */
  private choicesGround(layout: BubbleLayout): Phaser.GameObjects.GameObject {
    if (this.sharpMenu().sharpIcon) {
      const g = this.add.graphics().setAlpha(BUBBLE_ALPHA);
      g.fillStyle(PALETTE[plateColours('plain').fill] ?? 0, 1).fillPoints(sausageOutline(layout.centre, layout.choices) as unknown as Phaser.Math.Vector2[], true);
      return g;
    }
    const sausage = choicesSausage(layout.centre, layout.choices);
    return new PixelImage(this, sausage.x, sausage.y, sausage.picture).setAlpha(BUBBLE_ALPHA);
  }

  /**
   * Where the bubble opened at `at` centres, so the thing it acts on lies in its crosshair (ft_1_20.AC29, ft_1_02d.AC52): the
   * middle of the note or place under `at` (art pixels). By default the pointer itself.
   */
  protected bubbleAim(at: { x: number; y: number }): { x: number; y: number } {
    return at;
  }

  /**
   * The screen's preferences on the settings bar at the right end of the strip (ft_1_20.AC31, d282): how the screen looks
   * and sounds, never an act on the music (that is the bubble's). Each is a main button with `menu` choices, lit while
   * `active`: a press opens its choices above it as round options; a press on the button again picks its next choice, or
   * closes a group (whose options each step themselves, `stay`). None by default.
   */
  protected settingsItems(): ToolbarItem[] {
    return [];
  }

  // the base screen has no bubble wherever it is opened; a screen overrides this and reads `at`
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected bubbleOptions(at: { x: number; y: number } | null): (ToolbarItem | null)[] | null {
    return null;
  }

  /** The items the student keeps, in the backpack in the top right corner (ft_1_20, d282), or null on a screen without it. */
  protected backpackItems(): ToolbarItem[] | null {
    return null;
  }

  /** A status picture left of the gear (the piano on the practice screen): lit while all is well, what it means in its tooltip; none by default. */
  protected cornerStatus(): { label: string; icon: Bitmap; lit: boolean; notice?: boolean } | null {
    if (!this.pianoSign || contextOf(this).midi?.getStatus().state === 'connected') return null;
    return { label: t('midi.noKeyboardShort'), icon: ICONS.freePlay, lit: false, notice: true };
  }

  /**
   * The pictures left of the gear, from the gear out: the screen's own status (the piano's sign), then the lost-save sign
   * while the latest save of anything failed (a disk in warm light, what was lost in its tooltip; a symbol, so it may show
   * in play, d312). Each has its own place, so one never hides the other.
   */
  private shownStatuses(): { label: string; icon: Bitmap; lit: boolean; notice?: boolean; red?: boolean }[] {
    const lost = contextOf(this).saveSign.shown;
    const own = this.cornerStatus();
    // a failure is red: a disk for a save that was lost, an exclamation mark for an error nobody caught
    return [...(own ? [own] : []), ...(lost ? [{ label: t(lost), icon: lost === 'screen.troubleTip' ? TOOL_ICONS.alert : TOOL_ICONS.save, lit: false, notice: true, red: true }] : [])];
  }

  /**
   * Follows a save whose result this screen does not show itself (`what` names the thing saved, as `world:<player>`): a failed
   * one puts up the lost-save sign until the same thing saves. Resolves to whether it was saved; never rejects.
   */
  protected watchSave(what: string, saving: Promise<boolean>, failedKey?: StringKey): Promise<boolean> {
    return contextOf(this).saveSign.watch(what, saving, failedKey);
  }

  /** How a lesson, a question or the test pays a finished line (`ProfileService.linePay`), each save followed by the lost-save sign (`watchSave`). */
  protected linePay(): LinePay {
    const { profiles } = contextOf(this);
    return profiles.linePay((saving) => void this.watchSave(`profile:${profiles.profile.id}`, saving));
  }

  /** How an exercise pays an answer (`ProfileService.exercisePay`), each save followed by the lost-save sign; `answerMs` tells how long it took. */
  protected exercisePay(answerMs?: () => number | null): ExercisePay {
    const { profiles } = contextOf(this);
    return profiles.exercisePay(answerMs, (saving) => void this.watchSave(`profile:${profiles.profile.id}`, saving));
  }

  /** What rose since `before`, all in one line: a new rank, then each skill (`risenMarks`); null when nothing did. */
  protected risen(before: ProgressSummary): readonly MarkPart[] | null {
    const risen = risenMarks(before, contextOf(this).profiles.progress);
    return risen.length === 0 ? null : risen.flatMap((marks, i) => (i === 0 ? marks : [' ', ...marks]));
  }

  /** The progress a visit is measured from (`riseFrom`). */
  private visitStart: ProgressSummary | null = null;
  /** A visit whose pay comes line by line begins here: `roseOnVisit` tells what rose since (ft_1_79 rule 5). */
  protected riseFrom(): void {
    this.visitStart = contextOf(this).profiles.progress;
  }

  protected roseOnVisit(): readonly MarkPart[] {
    return (this.visitStart && this.risen(this.visitStart)) ?? [];
  }

  /** The step's pot as drawn, for tests; null while a screen shows none. */
  protected potShown: ExercisePot | null = null;

  /**
   * What an exercise's step has paid of the XP it holds (ft_0_10.AC15), at the top left: the numbers, a tick once all of it
   * is the student's, and under them a gold bar that fills and never empties. So they see why the pay gets less, and that another
   * step still holds more. No worth (a drill, which draws from many steps): nothing drawn. TODO(painter) in ft_0_10.
   */
  protected drawPot(worth: ExerciseWorth | null, y: number = POT.y): void {
    this.potShown = worth && contextOf(this).profiles.exercisePot(worth);
    if (!this.potShown) return;
    const { paid, full } = this.potShown;
    const left = this.titleX(POT.x);
    this.label(left, y, `${paid}/${full} XP${paid >= full ? ` ${MARK.right}` : ''}`, paid >= full ? C.gold : C.white).setName('xpPot');
    if (y < this.cornerStrip.rows) this.takeTop(left, POT.w);
    this.root.add(new PixelBar(this, left, y + LINE_HEIGHT, POT.w, POT.h, full > 0 ? paid / full : 0, this.inkWriting ? 'ink' : undefined).setName('xpPot'));
  }

  /** The strip's rows on this screen (none without a strip). */
  protected get stripHeight(): number {
    return this.screenFrame.band?.rows ?? 0;
  }

  /** Whether the screen has a bubble (More is then drawn at the end of the strip's left group). */
  private get hasBubble(): boolean {
    return this.bubbleOptions(null) !== null;
  }

  /** The strip's rows: none on a screen with nothing pinned and no bubble (ft_1_20.AC21). */
  private stripRows(): number {
    try {
      return pinRows(this.stripActions().length + this.settingsItems().length + (this.hasBubble ? 1 : 0));
    } catch {
      // a screen whose actions need what its `draw` sets up has a strip of one row
      return pinRows(1);
    }
  }

  /** The room an item with a word or a value needs in the strip, in art pixels; a number on one button keeps its width whatever its value. */
  private stripWidth(item: ToolbarItem): number {
    const { slide } = item, texts = slide ? [slide.value, slide.range.min, slide.range.max].map(slide.format) : [item.value ?? item.label];
    return (item.icon ? stripIconWidth(item) + VALUE_PAD : 0) + Math.max(...texts.map((text) => this.textWidth(text))) + (slide ? SLIDE_TAIL : 0) + CELL_PAD + 2;
  }

  /** How many cells of the strip an item takes: one for a picture, as many as its whole word needs (ft_1_20.AC18). */
  private stripSpan(item: ToolbarItem): number {
    return item.icon && item.value === undefined ? 1 : cellSpan(this.stripWidth(item), STRIP_CELL_WIDTH);
  }

  /**
   * A power user's look at Keri as a student sees it (ft_Y_20.AC8): a student's face left of the hand's place, lit while on,
   * greyed and shut while the screen has something open (`asStudentWaits`). The screen says what follows a press (`onAsStudent`).
   */
  private drawAsStudent(layer: Phaser.GameObjects.Container, corner: Rect): void {
    if (this.onAsStudent === null || !fullAccess(this)) return;
    const { powerUsers, profiles } = contextOf(this), id = profiles.profile.id, on = powerUsers.asStudent(id);
    const r = { ...corner, x: Math.round(this.px.width / 2 - corner.w * 1.5) - BACKPACK_GAP };
    const label = t(on ? 'keri.seeAll' : 'keri.asStudent');
    const face = this.buttonOn(layer, {
      ...rectCentre(r), label, tooltip: label, icon: ICONS.asStudent, iconOnly: true,
      onClick: () => { if (!this.asStudentWaits()) this.onAsStudent?.(() => powerUsers.setAsStudent(id, !on)); },
    });
    face.setActive(on);
    this.animators.push(() => face.setAlpha(this.asStudentWaits() ? STATUS_UNLIT : 1));
  }

  /** What a screen of Keri has at `at`, left of the student's face, for a power user (ft_Y_20.AC9); `corner` is a top corner's box. */
  protected drawBesideStudent: ((layer: Phaser.GameObjects.Container, at: Rect, corner: Rect) => void) | null = null;

  /**
   * The power user's auto-player (ft_1_57 rule 5): a hand at the centre of the top, the corners' size. Pressed, the panel
   * drops under it: grades 1 to 5 and the dice, a minus and plus for each tunable number (rule 7), the drawn player's seed,
   * a reset and the play key. Play closes it; while the game plays the hand is lit with the grade, a gold line runs under
   * the top, and the hand or the red stop beside it stops play (so does any piano key).
   */
  private drawAutoPlay(layer: Phaser.GameObjects.Container, corner: Rect): void {
    const autoPlay = contextOf(this).autoPlay;
    if (!this.autoPlayHere || !autoPlay || !fullAccess(this)) return;
    const playing = autoPlay.grade();
    // the empty centre of the top; where the screen draws something there (hearts, the question asked), just beside it
    const { left, right } = this.cornerStrip;
    const { x, roomToPlay } = topSpot({ width: this.px.width, hand: corner.w, playing: 2 * corner.w + AUTO_STOP_AT, left, right, gap: AUTO_BESIDE, taken: this.topTaken, last: this.autoHandAt });
    this.autoHandAt = x;
    const r = { ...corner, x };
    const hand = this.buttonOn(layer, {
      ...rectCentre(r), label: t(playing ? 'autoplay.stop' : 'autoplay.button'), tooltip: t(playing ? 'autoplay.stopHint' : 'autoplay.button'), icon: ICONS.autoplay,
      iconOnly: true, onClick: () => {
        if (autoPlay.grade()) autoPlay.setGrade(null);
        else this.autoPickerOpen = !this.autoPickerOpen;
        // the panel opens on the player last started, never on a draft left unplayed
        this.autoDraft = null;
        this.redraw();
      },
    });
    if (playing) {
      hand.setActive(true);
      // the grade beside the lit hand, the red stop after it where they have room, and a gold line under the top while the game plays
      if (roomToPlay) layer.add(this.sceneText(r.x + r.w + 3, r.y + Math.round((r.h - CAP_HEIGHT) / 2), `${playing.grade}`, { color: C.gold }));
      const line = createBitmap(Math.max(1, this.px.width - 2 * AUTO_LINE_EDGE), 1);
      line.pixels.fill(C.gold);
      layer.add(new PixelImage(this, AUTO_LINE_EDGE, r.y + r.h + 2, line));
      const stop = { ...r, x: r.x + r.w + AUTO_STOP_AT };
      if (roomToPlay) this.buttonOn(layer, { ...rectCentre(stop), label: t('autoplay.stopHint'), icon: ICONS.stop, iconOnly: true, onClick: () => autoPlay.setGrade(null) });
      this.autoPickerOpen = false;
      return;
    }
    if (!this.autoPickerOpen) return;
    const draft = (this.autoDraft ??= autoPlay.last() ?? abilityGrade(3));
    const set = (next: AbilityGrade) => {
      this.autoDraft = next;
      this.redraw();
    };
    const panel = autoPlayPanel(this.px.width, r);
    layer.add(new PixelImage(this, panel.box.x, panel.box.y, panelBitmap(panel.box.w, panel.box.h, 'panel')));
    ABILITY_GRADES.forEach((grade, i) => {
      const tip = t('autoplay.grade', { grade: grade.grade, right: Math.round(grade.rightShare * 100), spread: grade.spreadMs, tempo: grade.tempoScale });
      const chip = this.buttonOn(layer, { ...rectCentre(panel.grades[i]!), label: `${grade.grade}`, tooltip: tip, onClick: () => set(abilityGrade(grade.grade)) });
      if (grade.grade === draft.grade) chip.setActive(true);
    });
    this.buttonOn(layer, {
      ...rectCentre(panel.dice), label: t('autoplay.dice'), icon: ICONS.dice, iconOnly: true,
      onClick: () => set(rollPlayer(draft.grade, 1 + Math.floor(Math.random() * 9999))),
    });
    const textIn = (box: Rect, value: string, color: number) =>
      this.sceneText(box.x + 2, box.y + Math.round((box.h - CAP_HEIGHT) / 2), value, { color });
    AUTO_PANEL_ROWS.forEach((key, i) => {
      const row = panel.rows[i]!;
      const name = t(`autoplay.tip.${key}`);
      const step = autoStepText(key);
      layer.add([textIn(row.label, t(`autoplay.row.${key}`), C.gold), textIn(row.value, autoValueText(key, draft[key]), C.white)]);
      this.buttonOn(layer, { ...rectCentre(row.minus), label: '-', tooltip: t('autoplay.stepTip', { name, sign: '-', step }), onClick: () => set(stepPlayer(draft, key, -1)) });
      this.buttonOn(layer, { ...rectCentre(row.plus), label: '+', tooltip: t('autoplay.stepTip', { name, sign: '+', step }), onClick: () => set(stepPlayer(draft, key, 1)) });
    });
    const seed = draft.seed;
    if (seed !== undefined) {
      this.buttonOn(layer, { ...rectCentre(panel.seed), label: t('autoplay.seedLabel', { seed }), tooltip: t('autoplay.seed', { seed }), onClick: () => set(rollPlayer(draft.grade, seed)) });
    }
    this.buttonOn(layer, { ...rectCentre(panel.reset), label: t('autoplay.resetLabel'), tooltip: t('autoplay.reset'), onClick: () => set(abilityGrade(draft.grade)) });
    this.buttonOn(layer, {
      ...rectCentre(panel.play), label: t('autoplay.playLabel'), tooltip: t('autoplay.play'), main: true, big: true, onClick: () => {
        this.autoPickerOpen = false;
        autoPlay.play(draft);
      },
    });
  }

  /**
   * The door and the gear over the top corners (rule 3), and the backpack. Each is the toolbar's own boxed button on its wooden
   * plate, solid at all times: over a book or a picture a bare picture was lost, and Back looks the same on every screen.
   */
  private drawCorners(): void {
    const corners = this.corners();
    // over the staff too: a screen whose staff fills the main area (practice, the piece maker) would hide them
    const layer = this.overStaff();
    const corner = (r: Rect, label: string, icon: Bitmap, onClick: () => void): PixelButton =>
      this.buttonOn(layer, { ...rectCentre(r), label, icon, iconOnly: true, onClick });
    const look = CORNER_LOOKS[this.cornerSymbol()];
    const back = this.hasBack ? corner(corners.back, t(look.label), look.icon, () => (this.backAction ?? (() => this.back()))()) : null;
    const showSettings = this.scene.key !== 'settings' && this.toolbarPlayer;
    const settings = showSettings ? corner(corners.settings, t('menu.settingsButton'), ICONS.settings, () => this.openSettingsScreen()) : null;
    this.drawAutoPlay(layer, corners.settings);
    this.drawAsStudent(layer, corners.settings);
    this.drawBesideStudent?.(layer, { ...corners.settings, x: Math.round(this.px.width / 2 - corners.settings.w * 2.5) - 2 * BACKPACK_GAP }, corners.settings);
    let left = corners.signs.x;
    for (const status of this.shownStatuses()) {
      left -= corners.settings.w + BACKPACK_GAP;
      const r = { ...corners.settings, x: left };
      // a picture, not a button: it does nothing when pressed, its tooltip says what it means
      // a notice (no keyboard, on the room and the map) stands whole in a warm colour, and a press says it, as hover does
      const picture = status.lit ? status.icon : recolor(status.icon, { [C.white]: status.red ? C.redLight : status.notice ? C.orangeLight : C.lock });
      const shown: PixelButton = this.buttonOn(layer, { ...rectCentre(r), label: status.label, tooltip: status.label, picture, onClick: () => { if (status.notice) shown.sayName(); } });
      shown.setAlpha(status.lit || status.notice ? 1 : STATUS_UNLIT);
    }
    const kept = this.backpackItems();
    this.backpackButton = null;
    if (kept) {
      left -= corners.settings.w + BACKPACK_GAP;
      const r = { ...corners.settings, x: left };
      // the items are read at the press, so one won while the screen is open is there
      const bag: PixelButton = this.buttonOn(layer, {
        ...rectCentre(r), label: t('band.backpack'), picture: BACKPACK,
        onClick: () => {
          // what the screen has open over its picture closes first; that redraws the corners, so the menu hangs from the new bag
          this.beforeBackpack();
          this.openBackpack(this.backpackButton ?? bag);
        },
      });
      this.backpackButton = bag;
    }
    this.toolbarButtons = { ...this.toolbarButtons, back, settings };
  }

  /** What the help says of this screen as it is now (ft_1_97); null where there is nothing to say (a small question). A screen with modes says which. */
  helpTopic(): HelpTopic | null {
    return SCREEN_TOPICS[this.scene.key as SceneKey] ?? null;
  }

  /** What the notes' colours mean on this screen's staff (d384), for its help; null where it colours none, or in a way of its own. */
  helpColours(): HelpColours | null {
    const topic = this.helpTopic();
    return topic !== null && HELP_WAITS.has(topic) ? 'waits' : null;
  }

  /** The buttons that can be asked about: those that can be pressed as the screen stands. */
  helpButtons(): readonly PixelButton[] {
    return this.focusables();
  }

  /** Where things the help tells of are, in screen pixels, that no button or named picture tells; several places are things alike, each lit. */
  helpAreas(): Readonly<Record<string, ScreenArea | readonly ScreenArea[] | null | undefined>> {
    return { back: this.toolbarButtons.back?.screenRect() };
  }

  /** `r` of this screen's own cells in screen pixels, for `helpAreas`. */
  protected screenArea(r: Rect): ScreenArea {
    const { scale } = this.px, left = this.root.x + r.x * scale, top = this.root.y + r.y * scale;
    return { left, top, right: left + r.w * scale, bottom: top + r.h * scale };
  }

  /** Ways out of the help's card that only this screen has (the room's intro again). */
  helpDoors(): readonly { label: string; open: () => void }[] {
    return [];
  }

  /** The help was opened: its "?" has been found and pulses no more. */
  helpOpened(topic: HelpTopic): void {
    this.countVisit(`pianor.helpPulse.${topic}`, () => HELP_RULES.pulseVisits);
  }

  private get showsHelp(): boolean {
    return HELP_RULES.sign > 0 && this.framed && contextOf(this).help !== undefined && this.helpTopic() !== null;
  }

  /** Where the toolbar has room for the "?", as `reportAt`. */
  private helpAt: Rect | null = null;
  private helpButton: PixelButton | null = null;
  /** The "?" painted as a bare thing with no plate, on the fine grid (the main menu); null: the button as on every screen. */
  protected helpArt: Bitmap | null = null;
  /** The topic whose visit was counted, so a screen drawn again pulses once and another mode of it anew. */
  private helpCounted: HelpTopic | null = null;

  /** The "?" beside the gear (ft_1_97), solid as the gear is. Like the beetle it is none of the screen's `buttons`: F1 is its key. */
  private drawHelpButton(): void {
    this.helpButton = null;
    if (!this.showsHelp) return;
    const { help } = this.corners();
    const at = this.helpAt ?? (help && this.besideButtons(help));
    if (!at) return;
    const sign = this.helpButton = new PixelButton(this, this.overStaff(), {
      ...(this.sharp ? { sharp: true } : {}),
      ...rectCentre({ ...at, y: at.y - this.screenFrame.top }), label: t('help.sign'), tooltip: t('help.button'), onClick: () => void contextOf(this).help?.open(this),
      ...(this.helpArt ? this.bareThing({ ...at, y: at.y - this.screenFrame.top }, this.helpArt) : {}),
    });
    const topic = this.helpTopic()!;
    if (this.helpCounted === topic) return;
    this.helpCounted = topic;
    if (this.countVisit(`pianor.helpPulse.${topic}`, (n) => n + 1) < HELP_RULES.pulseVisits) this.pulseButton(sign);
  }

  /** Where the toolbar has room for the beetle, in rows from the screen's top; null on a screen without one. */
  private reportAt: Rect | null = null;
  private reportButton: PixelButton | null = null;

  /**
   * The beetle that reports a bug (ft_1_16), on every screen and over it all, left of the gear and of the screen's own signs beside
   * it: faint until it is pointed at. It is none of the screen's `buttons`: the arrow keys go past it (F8 is its key).
   */
  private drawReportButton(): void {
    this.reportButton = null;
    const { reports } = contextOf(this);
    if (!reports || this.scene.key === 'report' || !this.showsReportButton()) return;
    const { report, settings } = this.corners();
    const at = this.reportAt ?? this.besideButtons({ ...report, x: report.x - this.signsWidth(settings) });
    const beetle: PixelButton = new PixelButton(this, this.overStaff(), {
      ...(this.sharp ? { sharp: true } : {}),
      ...rectCentre({ ...at, y: at.y - this.screenFrame.top }), label: t('report.button'), picture: REPORT_BEETLE,
      onHover: (over) => beetle.setAlpha(over ? 1 : REPORT_FAINT), onClick: () => void reports.open(this),
    });
    beetle.setAlpha(REPORT_FAINT);
    this.reportButton = beetle;
  }

  /** A corner sign's place, moved left past any button the screen itself has there (the intro's skip). */
  private besideButtons(at: Rect): Rect {
    const y = at.y - this.screenFrame.top;
    // from right to left, so one pass is enough; a tall button is a place in a picture, not a sign beside this one
    // and a row of words that only touches the sign's foot is under it (the lesson book's first line)
    const signs = this.helpButton ? [this.helpButton] : [];
    const inRow = [...this.buttons, ...signs].map((b) => b.rect).filter((r) => r.height <= 2 * at.h && r.y + SIGN_TOUCH < y + at.h && r.y + r.height > y).sort((a, b) => b.x - a.x);
    return inRow.reduce((spot, r) => (r.x < spot.x + spot.w && r.x + r.width > spot.x ? { ...spot, x: Math.floor(r.x) - BACKPACK_GAP - spot.w } : spot), at);
  }

  /** How wide the piano's status and the backpack are, each one corner wide, left of the gear. */
  private signsWidth(corner: Rect): number {
    return (this.shownStatuses().length + (this.backpackItems() ? 1 : 0)) * (corner.w + BACKPACK_GAP);
  }

  /** Whether the beetle stands on the screen now; F8 reports without it. */
  protected showsReportButton(): boolean {
    return true;
  }

  /**
   * The beetle as the last of the piano's notes, on a whole screen with no menu open and no line of a form chosen: a small
   * question keeps to its answers, a line to its buttons.
   */
  private pianoReport(): PianoTarget[] {
    const beetle = this.reportButton;
    if (!beetle || !this.framed || this.menuOpen || this.pianoLine) return [];
    return [{ ...this.pianoTargetOf(beetle), point: (on) => beetle.setFocused(on) }];
  }

  /** The "?" among the piano's notes, as the beetle. */
  private pianoHelp(): PianoTarget[] {
    const sign = this.helpButton;
    if (!sign || this.menuOpen || this.pianoLine) return [];
    return [{ ...this.pianoTargetOf(sign), name: t('help.button'), point: (on) => sign.setFocused(on) }];
  }

  /** Takes the beetle and its name out of the picture of the screen, or puts it back (ft_1_16). */
  hideReportButton(hidden: boolean): void {
    if (hidden) this.reportButton?.setFocused(false);
    this.reportButton?.setShown(!hidden);
  }

  /** The buttons a report can point at (ft_1_16). */
  reportButtons(): readonly PixelButton[] {
    return this.buttons;
  }

  /** The printed number of the bar being played, for a report; undefined where no piece is played. */
  reportBar(): number | undefined {
    return undefined;
  }

  /** The piano's notes go away where the play stands still under them, and it runs again with the next step; false when they do not. */
  putPianoNotesAway(): boolean {
    return this.pianoNavigator?.putAway() ?? false;
  }

  /** How the bars of the piece here are numbered in print, for a report's section. */
  reportNumbers(): BarNumbering {
    return 1;
  }

  /** Words on the screen that a report's picture covers besides the players' names: a name being typed (ft_1_16). */
  reportCovers(): readonly string[] {
    return [];
  }

  /** Stops the play here as the piano's notes do (ft_1_90 rule 11), if it can be stopped now; what it returns lets it go on, or asks it anew where it could not be. */
  holdPlayHere(): () => void {
    const play = this.playedHere();
    if (!play || play.asks?.()) return () => undefined;
    if (play.when?.() === false) return () => play.anew?.();
    play.held?.();
    return () => play.back?.();
  }

  /** Whether the strip may draw nine narrower cells (`PIN_DENSE`) in place of eight. */
  protected get stripMayNarrow(): boolean {
    return false;
  }

  /**
   * The strip along the foot (ft_1_20, d282), `top` rows below the main area's top: the pinned actions left to right, More
   * (when the screen has a bubble) after them, the worn options that are on as small lit pictures after More, and the main
   * action at the right end. A word is never cut short: it takes the cells it needs, and what does not fit goes into the bubble.
   */
  private drawFootStrip(top: number): void {
    const context = contextOf(this);
    const width = this.px.width;
    this.stripOverflow = [];
    if (!this.screenFrame.toolbar) this.drawCorners();
    const rows = this.screenFrame.band?.rows ?? 0;
    this.stripFree = null;
    if (rows === 0) {
      this.toolbarButtons = { ...this.toolbarButtons, keys: null, items: [] };
      return;
    }
    // the strip's ground: one warm board with a dark line along its top and a darker one along its foot
    this.root.add(new PixelImage(this, 0, top, stripBitmap(Math.max(5, width))));
    const actions = this.stripActions();
    const keysAction = !this.screenFrame.toolbar && this.toolbarKeys;
    if (keysAction) actions.push({ label: t('settings.keyboard'), icon: ICONS.freePlay, onClick: () => context.keyboardSwitch.toggle() });
    let bubble = this.hasBubble;
    const moreItem: ToolbarItem = { label: t('band.more'), icon: TOOL_ICONS.more, onClick: () => this.openBubble(null) };
    const settings = this.settingsItems();
    /** Where the strip's left group ends, where its main action begins, and the settings bar between them. */
    const barAt = (list: readonly ToolbarItem[], flow: ReturnType<typeof pinFlow>, from = 0) => {
      const mainLeft = Math.min(width, ...flow.placed.filter((p) => list[p.action]!.main).map((p) => p.rect.x));
      const left = Math.max(from, ...flow.placed.filter((p) => !list[p.action]!.main).map((p) => p.rect.x + p.rect.w));
      return { mainLeft, left, ...settingsBar({ count: settings.length, left, right: mainLeft < width ? mainLeft - 2 : width - PIN_EDGE - 2 }) };
    };
    const plan = (withMore: boolean) => {
      const list = withMore ? [...actions.filter((a) => !a.main), moreItem, ...actions.filter((a) => a.main)] : actions;
      const main = list.findIndex((a) => a.main);
      const apart = list.findIndex((a) => a.apart);
      const at = { width, ...(main >= 0 ? { main } : {}), ...(apart >= 0 ? { apart } : {}) };
      const flow = pinFlow({ spans: list.map((a) => this.stripSpan(a)), ...at });
      // one action more than the strip's cells, or a settings bar that would lose a button beside them: a screen that asks
      // for it gets narrower cells, so none is pushed into the bubble
      const crowded = list.length === PIN_DENSE.columns || (list.length < PIN_DENSE.columns && barAt(list, flow).overflow > 0);
      if (this.stripMayNarrow && crowded) {
        const dense = list.map((a) => (a.icon && a.value === undefined ? PIN_DENSE.w : this.stripWidth(a)));
        return { list, flow: pinFlow({ spans: list.map(() => 1), dense, ...at }) };
      }
      return { list, flow };
    };
    let { list, flow } = plan(bubble);
    if (!bubble && flow.toBubble.length > 0) {
      bubble = true;
      ({ list, flow } = plan(true));
    }
    this.stripOverflow = flow.toBubble.map((i) => list[i]!).filter((a) => a !== moreItem);
    const box = (r: Rect) => ({ ...rectCentre(r), y: top + r.y + r.h / 2 });
    const made = new Map<ToolbarItem, PixelButton>();
    const shown: { rect: Rect; item: ToolbarItem }[] = [];
    let moreRight = 0;
    for (const placed of flow.placed) {
      const item = list[placed.action]!;
      const button = this.bandButton(item, box(placed.rect), 'bandCell', placed.rect.w - CELL_PAD);
      made.set(item, button);
      shown.push({ rect: { ...placed.rect, y: top + placed.rect.y }, item });
      if (item === moreItem) {
        moreRight = placed.rect.x + placed.rect.w;
        this.pulseMore(button);
      }
    }
    const { mainLeft, left } = barAt(list, flow);
    let freeLeft = left;
    // the worn options that are on, beside More: a press turns one off (ft_1_20, d282)
    if (bubble && moreRight > 0) {
      let x = moreRight + 3;
      for (const worn of (this.bubbleOptions(null) ?? []).filter((o): o is ToolbarItem => o !== null && o.worn === true && o.active === true && o.icon !== undefined)) {
        // a gold chip with the option's picture in ink, as wide as the picture needs
        const chip = wornChip(worn.icon!);
        if (x + chip.width > mainLeft - 2) break;
        this.button({ x: x + chip.width / 2, y: top + 1 + chip.height / 2, width: chip.width, height: chip.height, label: worn.label, icon: worn.icon!, iconOnly: true, look: 'bandCell', worn: true, ...(worn.tooltip ? { tooltip: worn.tooltip } : {}), onClick: worn.onClick });
        x += chip.width + 1;
      }
      freeLeft = Math.max(freeLeft, x);
    }
    // the settings bar at the right end, left of the main action (ft_1_20.AC31): what has no room goes into the bubble
    this.settingCells = [];
    let freeRight = mainLeft;
    if (settings.length > 0) {
      const bar = barAt(list, flow, freeLeft);
      bar.cells.forEach((cell, i) => {
        const item = settings[i]!;
        const rect = { ...cell, y: top + cell.y };
        const plain: ToolbarItem = { ...item };
        delete plain.menu;
        const button = this.bandButton({ ...plain, onClick: () => this.pressSetting(i) }, box(cell), 'bandCell', cell.w - CELL_PAD);
        this.settingCells.push({ item, rect, button });
      });
      this.stripOverflow.push(...settings.slice(bar.cells.length));
      if (bar.cells.length > 0) freeRight = bar.cells[0]!.x - 1;
    }
    this.stripFree = { left: freeLeft, right: freeRight, top, rows, ...(freeRight < mainLeft ? { bar: freeRight + 1, wide: mainLeft } : {}) };
    const items = actions.map((a) => made.get(a)).filter((b): b is PixelButton => b !== undefined);
    this.toolbarButtons = {
      ...this.toolbarButtons,
      keys: keysAction ? made.get(actions[actions.length - 1]!) ?? null : null,
      items: keysAction ? items.filter((b) => b !== made.get(actions[actions.length - 1]!)) : items,
    };
    if (keysAction) this.toolbarButtons.keys?.setDisabled(!context.keyboardSwitch.enabled());
    if (!this.screenFrame.toolbar) this.lightKeys(context.keyboardSwitch.shown());
    this.inventoryBand = { area: { x: 0, y: top, w: width, h: rows }, slots: shown };
  }

  /**
   * More pulses on a screen's first three visits (ft_1_20, d282), so a student finds what is behind it; once a visit, kept
   * per screen in this browser. AX-3 provisional: three visits.
   */
  private pulseMore(button: PixelButton): void {
    // once a visit: a screen drawn again (a tempo change, a hint) does not pulse again
    if (this.moreVisitCounted) return;
    if (contextOf(this).flags.autoplay) return;
    this.moreVisitCounted = true;
    if (this.countVisit(`pianor.morePulse.${this.scene.key}`, (n) => n + 1) < MORE_PULSE_VISITS) this.pulseButton(button);
  }

  /** The visits counted under `key` in this browser so far, `next` of them written in their place; endless where it cannot be told. */
  private countVisit(key: string, next: (seen: number) => number): number {
    // a self-playing demo keeps the browser's storage as it was (ft_Y_09.AC4)
    if (contextOf(this).flags.autoplay) return Infinity;
    try {
      const seen = Number(window.localStorage.getItem(key) ?? '0') || 0;
      window.localStorage.setItem(key, String(next(seen)));
      return seen;
    } catch {
      return Infinity;
    }
  }

  private pulseButton(button: PixelButton): void {
    if (motionAllowed()) this.tweens.add({ targets: button, alpha: 0.45, duration: 450, yoyo: true, repeat: 3, ease: 'Sine.easeInOut' });
  }

  /** Whether this visit was counted for More's pulse. */
  private moreVisitCounted = false;

  /** Opens the bubble at the right click's `p`, or starts a long press on a touch screen (ft_1_20, d282). */
  private bubblePointerDown(p: Phaser.Input.Pointer): void {
    if (this.sys.isPaused() || !this.screenFrame?.band) return;
    if (this.isBubblePress(p)) {
      if (this.menuOpen) return;
      const at = this.artPoint(p);
      if (this.hasBubbleAt(at) || this.stripOverflow.length > 0) {
        this.openBubble(at);
        if (this.bubbleIsOpen) this.bubbleOpeningPress = p.downTime;
      }
      return;
    }
    if (!p.wasTouch || this.menuOpen || this.pointerOnButton(p)) return;
    this.cancelLongPress();
    const at = this.artPoint(p);
    if (!this.hasBubbleAt(at)) return;
    const timer = this.time.delayedCall(LONG_PRESS_MS, () => {
      this.cancelLongPress();
      // a second finger came down meanwhile (the game can see the first finger's press after the two-finger tap on a busy
      // machine): that gesture is the two fingers', never a long press of one
      if (this.manyFingers) return;
      this.bubbleFreshTouch = true;
      this.openBubble(at);
    });
    // a ring fills round the finger from a moment in, so the student sees that holding on opens something
    const ring = this.add.graphics().setDepth(MENU_DEPTH);
    const radius = 10 * this.px.scale;
    const started = this.time.now;
    ring.on('destroy', () => this.events.off('update', fill));
    const fill = () => {
      const done = (this.time.now - started - LONG_PRESS_RING_FROM_MS) / (LONG_PRESS_MS - LONG_PRESS_RING_FROM_MS);
      ring.clear();
      if (done <= 0) return;
      ring.lineStyle(Math.max(2, this.px.scale), PALETTE[C.goldLight] ?? 0xffd36b, 0.9);
      ring.beginPath().arc(p.x, p.y, radius, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * Math.min(1, done)).strokePath();
    };
    this.events.on('update', fill);
    this.longPress = { x: p.x, y: p.y, timer, ring };
  }

  /**
   * The two-finger tap (ft_1_20.AC25), read from the canvas's own touch events (the game follows one finger): the second of
   * two fingers that land together opens the bubble at once midway between them, and the first finger's lift picks
   * nothing; two fingers that then slide apart are a pinch, which closes it again.
   */
  /** Whether the touch now ending was part of two or more fingers at once: its lift is no tap. */
  protected get severalFingers(): boolean {
    return this.manyFingers;
  }

  private listenForTwoFingers(): void {
    const canvas = this.game.canvas;
    // fingers are followed in CSS pixels of the page, the same distance under the finger on any screen
    const at = (touch: Touch) => ({ x: touch.clientX, y: touch.clientY });
    const onCanvas = (p: { x: number; y: number }) => {
      const rect = canvas.getBoundingClientRect();
      return { x: ((p.x - rect.left) / rect.width) * canvas.width, y: ((p.y - rect.top) / rect.height) * canvas.height };
    };
    // a resting palm or the side of a hand is no finger
    const PALM = 40;
    const start = (e: TouchEvent) => {
      // when the finger landed, by the event's own clock: the scene's time stands still between two frames, so at a few
      // frames a second two fingers that land together would read as a frame apart
      const now = e.timeStamp;
      // a finger alone on the screen starts a new gesture: what the last one left behind is gone
      if (e.touches.length === 1) {
        this.manyFingers = false;
        this.bubbleTouchLifts = 0;
      } else if (e.touches.length > 1) this.manyFingers = true;
      for (const touch of Array.from(e.changedTouches)) this.touches.set(touch.identifier, { ...at(touch), t: now, palm: Math.max(touch.radiusX, touch.radiusY) > PALM });
      // the game stood still between two fingers that landed together, and the first one's long press opened the bubble
      // before the second was heard: the tap of the two takes that bubble over
      const pressedOpen = this.bubbleFreshTouch && this.bubbleIsOpen;
      if (e.touches.length !== 2 || this.touches.size !== 2 || this.sys.isPaused() || !this.screenFrame?.band || (this.menuOpen && !pressedOpen)) return;
      const [one, two] = Array.from(e.touches);
      const first = this.touches.get(one!.identifier), second = this.touches.get(two!.identifier);
      if (!first || !second || first.palm || second.palm) return;
      const [early, late, earlyNow] = first.t <= second.t ? [first, second, at(one!)] : [second, first, at(two!)];
      const middle = twoFingerTap({ ...early, now: earlyNow }, late);
      if (!middle) return;
      const art = this.artPoint(onCanvas(middle));
      if (!this.hasBubbleAt(art) && this.stripOverflow.length === 0) return;
      this.cancelLongPress();
      if (pressedOpen) this.closeMenu();
      this.bubbleFreshTouch = false;
      this.twoFinger = { ids: [one!.identifier, two!.identifier], start: [first, second].map((f) => ({ x: f.x, y: f.y })) };
      // both lifts pick nothing, whichever frames they come on (the count is cleared once every finger is up)
      this.bubbleTouchLifts = 2;
      this.openBubble(art);
    };
    const move = (e: TouchEvent) => {
      const two = this.twoFinger;
      if (!two || !this.bubbleIsOpen) return;
      const now = two.ids.map((id) => Array.from(e.touches).find((t) => t.identifier === id));
      if (now.every((t): t is Touch => t !== undefined) && twoFingersSlid(two.start, now.map(at))) {
        this.twoFinger = null;
        this.closeMenu();
      }
    };
    const end = (e: TouchEvent) => {
      for (const touch of Array.from(e.changedTouches)) this.touches.delete(touch.identifier);
      // the lifts still to be swallowed stay counted until the next finger or mouse press starts afresh, whichever order
      // the game and this listener see the last lift in
      if (e.touches.length === 0) {
        this.touches.clear();
        this.twoFinger = null;
      }
    };
    const options = { passive: true };
    canvas.addEventListener('touchstart', start, options);
    canvas.addEventListener('touchmove', move, options);
    canvas.addEventListener('touchend', end, options);
    canvas.addEventListener('touchcancel', end, options);
    this.touches.clear();
    this.twoFinger = null;
    this.bubbleTouchLifts = 0;
    this.manyFingers = false;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!p.wasTouch) this.bubbleTouchLifts = 0;
    });
    this.events.once('shutdown', () => {
      canvas.removeEventListener('touchstart', start);
      canvas.removeEventListener('touchmove', move);
      canvas.removeEventListener('touchend', end);
      canvas.removeEventListener('touchcancel', end);
    });
  }

  /** Whether a press is the right button's, which opens the bubble: a screen's own press on its staff leaves it alone (ft_1_20, d282). */
  protected isBubblePress(p: Phaser.Input.Pointer): boolean {
    return p.rightButtonDown() || (p.event as MouseEvent | undefined)?.button === 2;
  }

  private cancelLongPress(): void {
    this.longPress?.timer.remove(false);
    this.longPress?.ring.destroy();
    this.longPress = null;
  }

  /** With a slider open, left and right move its knob a step and keep the value (ft_1_20.AC26); true when taken. */
  private sliderKey(e: KeyboardEvent): boolean {
    const slide = this.menu?.slide;
    if (slide) {
      const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key] as 1 | -1 | undefined;
      if (way === undefined && e.key !== 'Enter' && e.key !== ' ') return false;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (way !== undefined) slide.step(way);
      else if (!e.repeat) this.closeMenu();
      return true;
    }
    const slider = this.menu?.slider;
    if (!slider || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return false;
    e.preventDefault();
    e.stopImmediatePropagation();
    const { item } = slider;
    slider.set(Math.min(item.max, Math.max(item.min, slider.value + (e.key === 'ArrowRight' ? item.step : -item.step))), true);
    return true;
  }

  /** Esc: with the keyboard on an option's choices back to the option, from a group's slider to its choices; else the menu closes. */
  private stepBack(): void {
    const { menu, focusedButton: at } = this;
    if (menu?.option && at && (menu.slider || menu.outer?.includes(at))) menu.option();
    else this.closeMenu();
  }

  /** The keys the open menu or bubble takes before the screen sees them: Esc, the arrows, Enter and Space; true when taken. */
  private openMenuKey(e: KeyboardEvent): boolean {
    if (e.key === 'Escape' && this.menuOpen) {
      e.preventDefault();
      e.stopImmediatePropagation();
      this.stepBack();
      return true;
    }
    if (this.sliderKey(e)) return true;
    // in the bubble the arrows walk its options round the ring, or an open option's choices along the outer ring in their
    // order: right and down on, left and up back (ft_1_20, d282)
    const outer = this.menu?.outer?.filter((b) => !b.disabled) ?? [];
    const ring = outer.length > 0 ? outer : this.menu?.ring?.filter((b) => !b.disabled) ?? [];
    const walk = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    // Enter or Space picks the focused option before the screen under the menu hears the key; with nothing
    // focused a menu the arrows walk takes them all the same, so Space never starts the play over under it
    if ((e.key === 'Enter' || e.key === ' ') && this.menu?.ring && (this.focusedButton || this.menu.inUse)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) this.focusedButton?.press();
      return true;
    }
    if (walk !== undefined && ring.length > 0) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const from = this.focusedButton ?? this.menu?.inUse;
      const at = from ? ring.indexOf(from) : -1;
      const row = e.key === 'ArrowDown' || e.key === 'ArrowUp' ? this.menu?.columns ?? 1 : 1;
      const to = row > 1 ? rowStep(at, walk * row, ring.length) : (at + walk + ring.length) % ring.length;
      this.focusOn(ring[at < 0 ? 0 : to]);
      return true;
    }
    return false;
  }

  /** An open menu's keys first; the context-menu key and Shift + F10 open the bubble at the focus. */
  private bubbleKey(e: KeyboardEvent): void {
    if (this.sys.isPaused() || !this.scene.isActive() || this.openMenuKey(e)) return;
    if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
      if (!this.screenFrame?.band || this.menuOpen || (!this.hasBubble && this.stripOverflow.length === 0)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const focused = this.focusedButton?.rect;
      this.openBubble(focused ? { x: focused.x + focused.width / 2, y: focused.y + focused.height / 2 } : null, { keyboard: true });
    }
  }

  /** A bubble slot whose choices open on the outer ring (d282): a group of the screen's rarer options. */
  protected groupItem(label: string, icon: Bitmap, items: MenuItem[]): ToolbarItem {
    return { label, icon, tooltip: label, onClick: () => undefined, menu: { items: () => items, cell: { w: 18, h: 18 }, columns: items.length, group: true } };
  }

  /** Whether the bubble is open (an end-to-end test or a screen that takes the piano's keys closes it, ft_1_20.AC22). */
  get bubbleIsOpen(): boolean {
    return this.menu?.bubble === true;
  }

  /**
   * The bubble's options for what is at `at`, slot by slot (at most `BUBBLE_SLOTS`), null with none: the screen's own, then
   * the pinned actions the strip had no room for in the empty slots.
   */
  private bubbleSlots(at: { x: number; y: number } | null): (ToolbarItem | null)[] | null {
    const listed = [...(this.bubbleOptions(at) ?? [])];
    for (const extra of this.stripOverflow) {
      const free = listed.findIndex((o, i) => o === null && i < BUBBLE_SLOTS);
      if (free >= 0) listed[free] = extra;
      else listed.push(extra);
    }
    if (listed.every((o) => o === null)) return null;
    const { ring, rest } = bubbleRing(listed.length);
    const slots = ring.map((i) => listed[i] ?? null);
    // more than the ring holds (a long list on the telephone): the rest are the choices of a group in the last slot
    if (rest.length > 0) slots.push(this.groupItem(t('band.more'), TOOL_ICONS.more, rest.flatMap((i) => (listed[i] ? [choiceOf(listed[i])] : []))));
    return slots;
  }

  /**
   * Opens the bubble (ft_1_20, d282) round `at` (art pixels; null: over More, from the strip) with the options for what is
   * there, each in its fixed slot; `open` shows that slot's choices in a row beside the ring. A pick does it and closes the
   * bubble; a worn option switches and opens the bubble again where it was. `choice` shows the slider of that choice of the
   * open group (ft_1_20.AC26) in place of the group's choices; a press on the group's slot goes back to them.
   */
  openBubble(at: { x: number; y: number } | null, options: { open?: number; choice?: number; keyboard?: boolean; focus?: string } = {}): void {
    const slots = this.bubbleSlots(at);
    if (!slots) return;
    this.closeMenu();
    const strip = this.screenFrame.band;
    // never under the top strip between the door and the gear (the piece maker's title is a text field over the canvas)
    const top = this.screenFrame.toolbar ? 0 : this.cornerStrip.rows;
    const whole = { x: 0, y: 0, w: this.px.width, h: this.mainRows + (strip?.rows ?? 0) };
    const bounds = { ...whole, y: top, h: whole.h - top };
    const more = this.inventoryBand?.slots.find((s) => s.item.icon === TOOL_ICONS.more)?.rect;
    // the bubble never lies over the strip (from More it stands on the strip over More: the pointer goes straight up to it)
    if (strip) bounds.h = this.mainRows - top;
    const centre = at ? this.bubbleAim(at) : more ? { x: more.x + more.w / 2, y: more.y } : { x: bounds.w / 2, y: bounds.y + bounds.h / 2 };
    const { open, tuned, sliding, choices } = openOption(slots, options);
    const layout = bubbleLayout({ at: centre, options: BUBBLE_SLOTS, screen: bounds, avoid: this.bubbleKeepClear(), ...(open && options.open !== undefined ? { open: { option: options.open, choices: sliding ? SLIDER_CELLS : choices.length } } : {}) });
    const container = this.add.container(this.root.x, this.root.y).setScale(this.px.scale).setDepth(MENU_DEPTH);
    // the catcher takes every press outside the bubble and closes it on release, so the press never reaches the screen
    // under it; the lift of the long press that opened it is not such a press
    const catcher = this.add.zone(whole.x, whole.y, whole.w, whole.h).setOrigin(0).setInteractive();
    // what a press off every button does (`bubblePress`): the option or the open choice in that direction, or nothing
    const sectorPick: ((() => void) | null)[] = [];
    const choicePick: ((() => void) | null)[] = [];
    const choicePreview: ((on: boolean) => void)[] = [];
    const held: { slider?: OpenSlider | undefined } = {};
    catcher.on('pointerup', (p: Phaser.Input.Pointer) => {
      const slider = held.slider;
      if (slider?.dragging) {
        slider.dragging = false;
        slider.set(slider.value, true);
        return;
      }
      // a press that just misses the open slider's track leaves the bubble open
      if (slider) {
        const a = this.artPoint(p);
        const d = Math.hypot(a.x - slider.arc.centre.x, a.y - slider.arc.centre.y);
        if (d > layout.area.w / 2 && d <= slider.arc.radius + CHOICE_SIZE) return;
      }
      if (this.bubbleFreshTouch) {
        this.bubbleFreshTouch = false;
        return;
      }
      // the release of the right press that opened the bubble: the bubble may stand beside the thing pressed (ft_1_02d.AC52),
      // so that release can fall outside it or on a slice of its ring
      if (this.bubbleOpeningPress !== null && this.bubbleOpeningPress === p.downTime) {
        this.bubbleOpeningPress = null;
        return;
      }
      // the lifts of the two fingers that opened the bubble
      if (this.bubbleTouchLifts > 0) {
        this.bubbleTouchLifts -= 1;
        return;
      }
      const press = bubblePress(layout, this.artPoint(p));
      if (press.kind === 'nothing') return;
      if (press.kind === 'choice') {
        choicePick[press.choice]?.();
        return;
      }
      const pick = press.kind === 'option' ? sectorPick[press.slot] : null;
      if (pick) pick();
      else this.closeMenu();
    });
    // a choice a press beside it would take previews as if pointed at (d286)
    let near: number | null = null;
    const pointNear = (at: number | null) => {
      if (at === near) return;
      if (near !== null) choicePreview[near]?.(false);
      near = at;
      if (at !== null) choicePreview[at]?.(true);
    };
    catcher.on('pointermove', (p: Phaser.Input.Pointer) => {
      const press = held.slider ? null : bubblePress(layout, this.artPoint(p));
      pointNear(press?.kind === 'choice' && choicePick[press.choice] ? press.choice : null);
    });
    catcher.on('pointerout', () => pointNear(null));
    // nothing behind the ring: the staff reads between the plates, and faintly through them (ft_1_20 look)
    container.add(catcher);
    // an option's choices lie in one sausage curved along the outer ring, under their patches and pictures
    if (layout.choices.length > 0) container.add(this.choicesGround(layout));
    const buttons: PixelButton[] = [];
    // the options in slot order, for the arrows
    const ring: PixelButton[] = [];
    let opened: PixelButton | undefined;
    // the options' keys are drawn last, over every plate, so a neighbour drawn after never covers one
    const badges: ((layer: Phaser.GameObjects.Container) => void)[] = [];
    const make = (r: Rect, item: ToolbarItem, onClick: () => void, onHover?: (over: boolean) => void, look: 'bubble' | 'bubbleChoice' = 'bubble'): PixelButton => {
      // opened from the keyboard, the bubble shows each option's key on its plate's lower right (a choice's in its corner);
      // for the mouse the key is in the tooltip; not while an option's choices are open on the outer ring
      const keyShown = item.shortcut !== undefined && (options.keyboard || this.shortcutsShown) && (look !== 'bubble' || layout.choices.length === 0);
      const button = new PixelButton(this, container, {
        ...this.sharpMenu(), ...(onHover ? { onHover } : {}),
        ...rectCentre(r), label: item.label, labelWidth: r.w - CELL_PAD, look,
        // a sign written in letters (15ma, core_09.AC110) is shrunk to its round place, never cut
        ...(look === 'bubbleChoice' && item.keepCase && item.label.length <= 4 && sharpMeasure(item.label) * PLATE_MIN_SCALE > r.w - CELL_PAD ? { fitted: { lines: [item.label], scale: (r.w - 2) / sharpMeasure(item.label) } } : {}),
        // a music sign on its scrap of parchment is too big for a round option: the sign alone, in the option's colour
        ...(item.icon ? { icon: item.fineIcon ? signOnly(item.icon, BUBBLE_SIGN, BUBBLE_SIGN) : item.icon, iconOnly: true, ...(item.fineIcon ? { fineIcon: true } : {}) } : {}),
        // the name outside the ring, so it hides no option; without the key a badge already shows
        tooltip: keyShown ? item.label : item.tooltip ?? item.label, tooltipAt: (size, screen) => bubbleTooltipBox(layout, size, { ...bounds, w: Math.min(bounds.w, screen.w) }), ...(item.disabled ? { disabled: true } : {}), ...(item.keepCase ? { keepCase: true } : {}),
        // the lift of a finger that opened the bubble by a two-finger tap picks nothing, even over an option
        onClick: () => {
          if (this.bubbleTouchLifts > 0) {
            this.bubbleTouchLifts -= 1;
            return;
          }
          onClick();
        },
      });
      if (item.active) button.setActive(true);
      if (item.armed) button.setArmed(true);
      if (keyShown) {
        const key = item.shortcut!;
        badges.push((layer) => (look === 'bubble' ? this.bubbleKeyBadge(layer, button, r, key, { w: whole.w, h: whole.h }) : this.keyBadge(layer, button, key)));
      }
      buttons.push(button);
      return button;
    };
    slots.forEach((item, i) => {
      const r = layout.options[i]!;
      if (!item) return;
      const pick = () => {
        if (item.menu || item.slider) {
          this.openBubble(at, { ...(options.open === i && !tuned ? {} : { open: i }), ...(options.keyboard ? { keyboard: true, focus: item.label } : {}) });
          return;
        }
        this.closeMenu();
        item.onClick();
        // a worn option leaves the bubble open, so several can be set in a row
        if (item.worn) this.time.delayedCall(0, () => this.openBubble(at, options.keyboard ? { keyboard: true, focus: item.label } : {}));
      };
      // while one of its sliders is open the group wears that slider's picture and name, lit: a press on it goes back
      const face = options.open === i && tuned ? { ...item, active: true, label: tuned.label, tooltip: tuned.label, ...(tuned.icon ? { icon: tuned.icon } : {}) } : item;
      ring.push(make(r, face, pick, item.preview));
      if (options.open === i) opened = ring.at(-1);
      if (!item.disabled) sectorPick[i] = pick;
    });
    held.slider = this.mountSlider(container, catcher, layout, sliding);
    // the open choices in their order along the outer ring, for the arrows, and their previews, shown once the pointer rests
    const outer: PixelButton[] = [], starts: PixelButton[] = [];
    const choicePreviews: ((on: boolean) => void)[] = [];
    let inUse: PixelButton | undefined;
    choices.forEach((choice, j) => {
      const r = layout.choices[j];
      if (!choice || !r) return;
      const later = (ms: number, call: () => void) => { const timer = this.time.delayedCall(ms, call); return () => timer.remove(); };
      // the other options go faint while a choice is shown on the staff: they stand on the notes it is about (core_09.AC111)
      const show = choice.preview && ((on: boolean) => {
        choice.preview!(on);
        for (const option of ring) if (option !== opened) option.fade(on);
      });
      const preview = show && restingPreview(show, later);
      const pointed = preview && overOrNear(preview, later);
      if (preview && pointed) {
        choicePreviews.push(preview);
        choicePreview[j] = pointed.near;
      }
      const pick = () => {
        if (choice.slider && options.open !== undefined) {
          this.openBubble(at, { open: options.open, choice: j, focus: choice.label, ...(options.keyboard ? { keyboard: true } : {}) });
          return;
        }
        if (choice.stay && options.open !== undefined) {
          const open = options.open;
          // the bubble opens again once the change is done, or failed: it never stays shut on a change that went wrong
          void settle('a bubble choice', () => choice.onPick()).then(() => this.time.delayedCall(0, () => this.openBubble(at, { open, ...(options.keyboard ? { keyboard: true, focus: choice.label } : {}) })));
          return;
        }
        this.closeMenu();
        void settle('a bubble choice', () => choice.onPick());
      };
      if (!choice.disabled) choicePick[j] = pick;
      const button = make(r, { label: choice.label, ...(choice.icon ? { icon: choice.icon } : {}), ...(choice.fineIcon ? { fineIcon: true } : {}), ...(choice.tooltip ? { tooltip: choice.tooltip } : {}), ...(choice.disabled ? { disabled: true } : {}), ...(choice.keepCase ? { keepCase: true } : {}), ...(choice.shortcut ? { shortcut: choice.shortcut } : {}), onClick: () => undefined }, pick, pointed?.over, 'bubbleChoice');
      outer.push(button);
      if (!choice.takesAll) starts.push(button);
      if (choice.active) {
        button.setActive(true);
        if (!choice.takesAll) inUse ??= button;
      }
      if (choice.switched !== undefined) this.drawSwitch(container, r, choice.switched);
    });
    // a hollow crosshair on the thing the bubble acts on, which shows through it (ft_1_20.AC29): the ring's centre, or where
    // the screen's edge kept the ring off it (the first note of a line), the thing itself inside the ring's hollow; it is no
    // button: a press there, as anywhere off an option, closes
    const aim = { x: centre.x, y: centre.y };
    container.add(this.crosshair(aim));
    // the keys on a layer of their own over the bubble, so the focus ring and an option's name never cover one
    if (badges.length > 0) {
      const keys = this.add.container(this.root.x, this.root.y).setScale(this.px.scale).setDepth(MENU_DEPTH + 1);
      container.once('destroy', () => keys.destroy(true));
      for (const badge of badges) badge(keys);
    }
    const optionPreviews = slots.flatMap((slot) => (slot?.preview ? [slot.preview] : []));
    const reopen = (focus: string | undefined) => this.openBubble(at, { ...options, ...(focus !== undefined ? { focus } : {}) });
    this.menu = { container, buttons, focusBefore: this.focusNow(), bubble: true, centre: layout.centre, aim, reopen, ring, outer, ...(tuned && options.open !== undefined ? { option: () => this.openBubble(at, { open: options.open!, ...(options.keyboard ? { keyboard: true } : {}), focus: tuned.label }) }
      : outer.length > 0 && open ? { option: () => this.openBubble(at, { ...(options.keyboard ? { keyboard: true } : {}), focus: open.label }) } : {}), previews: [...optionPreviews, ...choicePreviews], ...(held.slider ? { slider: held.slider } : {}) };
    this.buttons.push(...buttons);
    // the keyboard starts on the open option's choice in use, else on the option asked for
    if (options.keyboard || this.keyboardNavigation) {
      this.focusOn(startFocus({ outer: starts, ring, inUse, label: options.focus }) ?? buttons[0]);
    }
  }

  /**
   * An open option's slider (ft_1_20.AC26), drawn on its sausage: the knob follows a press and a drag on its track (the
   * catcher hears them), and the value let go of is kept; none for an option without one.
   */
  private mountSlider(container: Phaser.GameObjects.Container, catcher: Phaser.GameObjects.Zone, layout: BubbleLayout, item: BubbleSlider | undefined): OpenSlider | undefined {
    const arc = item ? sliderArc(layout) : null;
    if (!item || !arc) return undefined;
    const slider = this.drawSlider(container, arc, item);
    const onTrack = (a: { x: number; y: number }) => {
      const k = sliderPoint(arc, sliderFraction(arc, a));
      return Math.hypot(a.x - k.x, a.y - k.y) <= CHOICE_SIZE / 2 + 3;
    };
    catcher.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const a = this.artPoint(p);
      if (p.rightButtonDown() || !onTrack(a)) return;
      slider.dragging = true;
      slider.set(sliderStep(sliderFraction(arc, a), item), false);
    });
    catcher.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (slider.dragging) slider.set(sliderStep(sliderFraction(arc, this.artPoint(p)), item), false);
    });
    return slider;
  }

  /**
   * The slider (ft_1_20.AC26) on its sausage: a row of dots along the track, gold up to the knob and faint past it, and the
   * gold-rimmed patch as the knob; moving it shows each value (`change`) and keeps one (`commit`).
   */
  private drawSlider(container: Phaser.GameObjects.Container, arc: SliderArc, item: BubbleSlider): OpenSlider {
    const track = this.add.graphics();
    const knob = new PixelImage(this, 0, 0, choicePatch('on'));
    container.add([track, knob]);
    // the value in numbers on the knob itself, where the eye already is (symbols and numbers, d312)
    const readout = item.format ? this.sceneText(0, 0, '', { color: C.white, shadow: C.groove }) : null;
    if (readout) container.add(readout);
    const span = Math.abs(arc.to - arc.from) * arc.radius;
    const range = item.max - item.min;
    const state: OpenSlider = {
      item, arc, value: item.value, kept: item.value, dragging: false,
      set: (value, keep) => {
        state.value = value;
        const f = range > 0 ? (value - item.min) / range : 0;
        track.clear();
        for (let d = 0; d <= span; d += 2) {
          const p = sliderPoint(arc, d / span);
          track.fillStyle(PALETTE[d / span <= f ? C.goldLight : C.dim] ?? 0xffffff, 1).fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
        }
        const k = sliderPoint(arc, f);
        knob.setPosition(Math.round(k.x - CHOICE_SIZE / 2), Math.round(k.y - CHOICE_SIZE / 2));
        if (readout && item.format) {
          const shown = item.format(value);
          readout.setText(shown);
          readout.setPosition(Math.round(k.x - this.textWidth(shown) / 2), Math.round(k.y - 4));
        }
        item.change(value);
        if (keep) {
          state.kept = value;
          item.commit(value);
        }
      },
    };
    state.set(item.value, false);
    return state;
  }

  /**
   * One action cell or item slot of the band: its picture (pictures, not words) with its word in a tooltip
   * bubble, or its word when it has no picture yet (cut short when it does not fit `room`, the whole word in the tooltip).
   * An opening item with a `menu` opens its choices from the button.
   */
  /**
   * A press on a main button of the settings bar (ft_1_20.AC31): its choices open above it; pressed again while they are
   * open, it picks its next choice and they stay open on it, or, on a group of settings, closes them.
   */
  private pressSetting(index: number, keyboard = false): void {
    const cell = this.settingCells[index];
    if (!cell) return;
    // a setting with no choices is one switch: a press flips it
    if (!cell.item.menu) { this.closeMenu(); cell.item.onClick(); return; }
    if (this.settingOpen === index) {
      const all = cell.item.menu.items();
      // the next of the choices themselves, never of the settings that stand apart from them
      const apart = all.findIndex((c) => c?.apart);
      const choices = apart < 0 ? all : all.slice(0, apart);
      const next = cell.item.menu.group ? null : nextChoice(choices);
      const choice = next === null ? null : choices[next];
      this.closeMenu();
      if (!choice) return;
      void settle('a setting', () => choice.onPick()).then(() => this.time.delayedCall(0, () => this.openSetting(index, keyboard)));
      return;
    }
    this.openSetting(index, keyboard);
  }

  /** Opens the choices of the bar's setting `index` above its button, as round options in a column (ft_1_20.AC31). */
  private openSetting(index: number, keyboard = false): void {
    const cell = this.settingCells[index];
    const menu = cell?.item.menu;
    if (!cell || !menu) return;
    this.closeMenu();
    const items = menu.items().filter((c): c is MenuItem => c !== null);
    const top = this.screenFrame.toolbar ? 0 : this.cornerStrip.rows;
    const whole = { x: 0, y: 0, w: this.px.width, h: this.mainRows + (this.screenFrame.band?.rows ?? 0) };
    const screen = { x: 0, y: top, w: this.px.width, h: this.mainRows - top };
    const apart = items.findIndex((c) => c.apart);
    const boxes = settingsColumn({ anchor: cell.rect, count: items.length, screen, ...(apart < 0 ? {} : { apart }) });
    const container = this.add.container(this.root.x, this.root.y).setScale(this.px.scale).setDepth(MENU_DEPTH);
    // the catcher takes every press off the options and closes them on release, so the press never reaches the screen under
    // it; a release on a button of the settings bar acts as a press on it (the same button steps on, another opens its own)
    const catcher = this.add.zone(whole.x, whole.y, whole.w, whole.h).setOrigin(0).setInteractive();
    catcher.on('pointerup', (p: Phaser.Input.Pointer) => {
      const a = this.artPoint(p);
      const on = this.settingCells.findIndex((c) => a.x >= c.rect.x && a.x < c.rect.x + c.rect.w && a.y >= c.rect.y && a.y < c.rect.y + c.rect.h);
      if (on >= 0) {
        this.pressSetting(on);
        return;
      }
      this.closeMenu();
    });
    container.add(catcher);
    const buttons: PixelButton[] = [];
    items.forEach((choice, i) => {
      const r = boxes[i]!;
      const button = new PixelButton(this, container, {
        ...this.sharpMenu(), ...rectCentre(r), label: choice.label, labelWidth: r.w - CELL_PAD, look: 'bubble',
        ...(choice.icon ? { icon: choice.fineIcon ? signOnly(choice.icon, BUBBLE_SIGN, BUBBLE_SIGN) : choice.icon, iconOnly: true, ...(choice.fineIcon ? { fineIcon: true } : {}) } : {}),
        tooltip: choice.tooltip ?? choice.label, tooltipAt: (size, at) => settingsTooltipBox(boxes, i, size, at), ...(choice.disabled ? { disabled: true } : {}), ...(choice.keepCase ? { keepCase: true } : {}),
        ...(choice.preview ? { onHover: choice.preview } : {}),
        onClick: () => {
          if (choice.stay) {
            // a group's setting steps on and the column opens again on its new value, or after a change that failed
            void settle('a setting', () => choice.onPick()).then(() => this.time.delayedCall(0, () => this.openSetting(index, keyboard)));
            return;
          }
          this.closeMenu();
          void settle('a setting', () => choice.onPick());
        },
      });
      if (choice.active) button.setActive(true);
      if (choice.switched !== undefined) this.drawSwitch(container, r, choice.switched);
      buttons.push(button);
    });
    let turning = false;
    const wheel = (at: { x: number; y: number }, way: 1 | -1) => {
      const choice = items[boxes.findIndex((r) => at.x >= r.x && at.x < r.x + r.w && at.y >= r.y && at.y < r.y + r.h)];
      // one turn at a time: the column opens again on the new value first
      if (!choice?.wheel || turning) return;
      turning = true;
      void settle('a setting', () => choice.wheel?.(way)).then(() => this.time.delayedCall(0, () => this.openSetting(index, keyboard)));
    };
    this.menu = { container, buttons, focusBefore: this.focusNow(), previews: items.flatMap((c) => (c.preview ? [c.preview] : [])), wheel };
    this.settingOpen = index;
    this.buttons.push(...buttons);
    if (keyboard || this.keyboardNavigation) {
      this.focusIndex = Math.max(0, items.findIndex((c) => c.active === true));
      this.paintFocus();
    }
  }

  /** The small switch at the foot of an on/off option: gold with its knob at the right when on, hollow with it at the left when off. */
  private drawSwitch(container: Phaser.GameObjects.Container, option: Rect, on: boolean): void {
    const w = 11, h = 6;
    const x = option.x + (option.w - w) / 2, y = option.y + option.h - h + 1;
    const ink = PALETTE[C.ink] ?? 0;
    const g = this.add.graphics();
    g.fillStyle(ink, 1).fillRoundedRect(x - 1, y - 1, w + 2, h + 2, h / 2 + 1);
    g.fillStyle(PALETTE[on ? C.gold : C.dim] ?? 0xffffff, 1).fillRoundedRect(x, y, w, h, h / 2);
    if (!on) g.fillStyle(ink, 1).fillRoundedRect(x + 1, y + 1, w - 2, h - 2, h / 2 - 1);
    g.fillStyle(PALETTE[on ? C.white : C.dim] ?? 0xffffff, 1).fillCircle(on ? x + w - h / 2 : x + h / 2, y + h / 2, h / 2 - 1);
    container.add(g);
  }

  /** Whether a setting's choices stand open above its button (ft_1_20.AC31): read by tests. */
  get settingIsOpen(): number | null {
    return this.settingOpen;
  }

  private bandButton(item: ToolbarItem, at: { x: number; y: number; width: number; height: number }, look: 'bandCell' | 'bandSlot', room: number): PixelButton {
    // a word is never cut short (ft_1_20.AC18): the strip gives it the cells it needs
    // a cell with a value draws the picture and the value beside it; the item's name is then its tooltip
    const valued = look === 'bandCell' && item.icon !== undefined && item.value !== undefined;
    const label = valued ? item.value! : item.label;
    const tooltip = item.tooltip ?? (valued ? item.label : undefined);
    const { menu, slide } = item;
    const button: PixelButton = this.button({
      ...at, label, labelWidth: room, look, ...(item.icon ? { icon: item.fineIcon && look === 'bandCell' ? signOnly(item.icon, STRIP_SIGN, STRIP_SIGN) : item.icon, iconOnly: !valued, ...(item.fineIcon ? { fineIcon: true } : {}) } : {}), ...(tooltip ? { tooltip } : {}),
      ...(item.disabled ? { disabled: true } : {}), ...(item.keepCase ? { keepCase: true } : {}), ...(item.main ? { main: true } : {}), ...(item.offered ? { offered: true } : {}),
      // a band item's menu opens above it, toward the staff, where the pointer goes next
      onClick: slide ? () => this.openSlide(slide.name) : menu ? () => this.openMenu(button, menu.items(), { cell: menu.cell, columns: menu.columns, open: 'above' }) : item.onClick,
      ...(slide ? { tail: SLIDE_TAIL } : {}),
    });
    if (slide) this.mountSlide(button, slide);
    if (item.active) button.setActive(true);
    if (item.armed) button.setArmed(true);
    if (item.shortcut) this.markKey(button, item.shortcut);
    item.ref?.(button);
    return button;
  }

  /** The numbers on one button drawn now, by name. */
  private slides = new Map<string, { button: PixelButton; slide: StripSlide; marks: (value: number) => void; /** The value taken while the screen that will show it is not drawn yet: the next step goes on from it. */ taken?: number }>();
  /** A value shown and not yet taken: a turn of the wheel or a row of presses is still going on. */
  private sliding: { name: string; value: number; timer: Phaser.Time.TimerEvent } | null = null;
  private slideWheel = WHEEL_STEPS_IDLE;
  /** The bar open, the knob held and the value not yet taken when the screen was cleared (a lap that starts over): they go on on the screen drawn next. */
  private slideAgain: { name: string; at: number; open: boolean; held: number | null; waiting: number | null } | null = null;

  /** Whether a number's bar is open: a piano key closes it, and the wheel turns no page meanwhile. */
  protected get slideIsOpen(): boolean {
    return this.menu?.slide !== undefined;
  }

  /** The two small arrows at the right of a number's button: it turns up and down; an arrow is dim at its end. */
  protected mountSlide(button: PixelButton, slide: StripSlide, layer = this.root): void {
    const r = button.rect;
    const shape = (value: number) => stepMarks(slide.next(value, 1) !== value, slide.next(value, -1) !== value, slide.offered);
    const first = shape(slide.value);
    const image = new SharpImage(this, r.x + r.width - STEP_MARKS_WIDTH - VALUE_PAD, r.y + (r.height - first.height) / 2, first, new Map(), this.px.scale);
    layer.add(image);
    button.attach(image);
    this.slides.set(slide.name, { button, slide, marks: (value) => image.show(shape(value), new Map()) });
  }

  /** A number's button that stands over what plays over the screen, beside the corner Back (ft_1_20.AC34). */
  private floating: { readonly layer: Phaser.GameObjects.Container; readonly button: PixelButton; readonly slide: StripSlide } | null = null;

  /** Shows `item`'s number beside the corner Back over whatever is drawn over the screen, or takes it away (null). Drawn once: asked again it stays. */
  protected floatSlide(item: (() => ToolbarItem) | null): void {
    const door = this.cornerDoor;
    if (!item || !door) return this.dropFloating();
    if (this.floating) return;
    const { icon, tooltip, slide } = item();
    if (!slide || !icon) return;
    const layer = this.overlayLayer(), width = Math.ceil(icon.width + this.textWidth(slide.format(slide.range.max - slide.range.step), true) + SLIDE_TAIL + 12);
    const button = new PixelButton(this, layer, {
      ...this.sharpMenu(), ...rectCentre({ x: door.x + door.w + 3, y: door.y, w: width, h: door.h }), label: slide.format(slide.value), icon, keepCase: true, look: 'bandCell', tail: SLIDE_TAIL,
      ...(tooltip ? { tooltip } : {}), onClick: () => this.openSlide(slide.name),
    });
    this.buttons.push(button);
    this.mountSlide(button, slide, layer);
    this.floating = { layer, button, slide };
  }

  protected get floatingButton(): PixelButton | null {
    return this.floating?.button ?? null;
  }

  private dropFloating(): void {
    const { floating } = this;
    if (!floating) return;
    this.settleSlide();
    this.closeMenu();
    this.floating = null;
    this.slides.delete(floating.slide.name);
    this.buttons = this.buttons.filter((b) => b !== floating.button);
    floating.button.destroy();
    floating.layer.destroy();
  }

  /** The value a number stands at: the one shown, though not yet taken. */
  private slideValue(slide: StripSlide): number {
    return this.sliding?.name === slide.name ? this.sliding.value : this.slides.get(slide.name)?.taken ?? slide.value;
  }

  private showSlide(name: string, value: number): void {
    const drawn = this.slides.get(name);
    if (!drawn) return;
    drawn.button.setLabel(drawn.slide.format(value));
    drawn.marks(value);
  }

  /** Writes every number's value as it is now on its button: a change that drew nothing anew (undo, a typed value). */
  protected showSlides(): void {
    for (const [name, { slide }] of this.slides) this.showSlide(name, this.slideValue(slide));
  }

  private wheelSlide(dy: number, step: (direction: 1 | -1) => void): void {
    const turned = wheelSteps(this.slideWheel, dy, performance.now());
    this.slideWheel = turned.state;
    if (turned.step !== 0) step(turned.step);
  }

  /** One step of a number: shown at once, taken when the steps have come to rest. */
  private stepSlide(name: string, direction: 1 | -1): void {
    const drawn = this.slides.get(name);
    if (!drawn) return;
    const now = this.slideValue(drawn.slide), value = drawn.slide.next(now, direction);
    if (value !== now) this.putSlide(name, value);
  }

  private putSlide(name: string, value: number): void {
    this.dropSliding();
    this.sliding = { name, value, timer: this.time.delayedCall(SLIDE_SETTLE_MS, () => this.settleSlide()) };
    this.showSlide(name, value);
  }

  /** Forgets the value that waits, and gives it. */
  private dropSliding(): { name: string; value: number } | null {
    const { sliding } = this;
    sliding?.timer.remove(false);
    this.sliding = null;
    return sliding;
  }

  /** Takes the value shown, if one waits. */
  private settleSlide(): void {
    const sliding = this.dropSliding();
    if (!sliding) return;
    const drawn = this.slides.get(sliding.name);
    if (!drawn || (drawn.taken ?? drawn.slide.value) === sliding.value) return;
    drawn.slide.commit(sliding.value);
    if (drawn.slide.value !== sliding.value) drawn.taken = sliding.value;
  }

  /**
   * Opens the bar of the number `name` over its button (ft_1_20.AC33): the knob follows a press and a drag on the track and
   * its value is taken when it is let go of; the minus, the plus, the arrow keys and the wheel make single steps. It stays
   * open until a press beside it, Esc, Enter or a key of the piano, also over a screen that starts anew with the value.
   */
  protected openSlide(name: string, held: number | null = null): void {
    const drawn = this.slides.get(name);
    if (!drawn) return;
    this.closeMenu();
    const { slide, button } = drawn, r = button.rect;
    const whole = { x: 0, y: -this.screenFrame.top, w: this.px.width, h: this.screenFrame.top + this.mainRows + (this.screenFrame.band?.rows ?? 0) };
    const layout = slideBarLayout({ anchor: { x: r.x, y: r.y, w: r.width, h: r.height }, screen: whole });
    const container = this.add.container(this.root.x, this.root.y).setScale(this.px.scale).setDepth(MENU_DEPTH);
    const catcher = this.add.zone(whole.x, whole.y, whole.w, whole.h).setOrigin(0).setInteractive();
    const { panel } = layout;
    container.add([catcher, new PixelImage(this, panel.x, panel.y, panelBitmap(panel.w, panel.h, 'panel'))]);
    const bar = this.drawSlideBar(container, layout, slide);
    let dragged = held;
    const step = (direction: 1 | -1) => {
      // the knob in the hand is the value
      if (dragged !== null) return;
      this.stepSlide(name, direction);
      show(this.slideValue(slide));
    };
    const buttons = ([[layout.minus, '-', slide.less, -1, slide.offered === true], [layout.plus, '+', slide.more, 1, false]] as const).map(([box, label, tooltip, way, offered]) =>
      new PixelButton(this, container, {
        ...this.sharpMenu(), ...rectCentre(box), label, icon: way < 0 ? TOOL_ICONS.slower : TOOL_ICONS.faster, iconOnly: true, tooltip, look: 'bandCell', ...(offered ? { offered: true } : {}), onClick: () => step(way),
      }));
    const show = (value: number) => {
      bar(value);
      this.showSlide(name, value);
      buttons[0]!.setDisabled(slide.next(value, -1) === value);
      buttons[1]!.setDisabled(slide.next(value, 1) === value);
    };
    const inside = (a: { x: number; y: number }, box: Rect) => a.x >= box.x && a.x < box.x + box.w && a.y >= box.y && a.y < box.y + box.h;
    const follow = (p: Phaser.Input.Pointer) => {
      // a step still waiting gives way to the knob
      this.dropSliding();
      dragged = slideValueAt(this.artPoint(p).x, layout.track, slide.range);
      show(dragged);
    };
    // the press that opened the bar, or one held while the screen started anew, closes nothing with its release
    let pressed = false;
    catcher.on('pointerdown', (p: Phaser.Input.Pointer) => {
      pressed = true;
      if (!p.rightButtonDown() && inside(this.artPoint(p), layout.hit)) follow(p);
    });
    catcher.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (dragged === null && pressed && !inside(this.artPoint(p), panel)) this.closeMenu();
    });
    // the knob is held wherever the finger goes, over the buttons and off the screen too
    const move = (p: Phaser.Input.Pointer) => { if (dragged !== null) follow(p); };
    const lift = () => {
      if (dragged === null) return;
      this.putSlide(name, dragged);
      dragged = null;
      this.time.delayedCall(0, () => this.settleSlide());
    };
    this.input.on('pointermove', move).on('pointerup', lift).on('pointerupoutside', lift);
    container.once('destroy', () => {
      this.input.off('pointermove', move).off('pointerup', lift).off('pointerupoutside', lift);
    });
    this.menu = {
      container, buttons, focusBefore: this.focusNow(), slide: { name, buttons, panel, track: layout.track, held: () => dragged, step },
      // a drag given up shows the value in use again
      shows: (open) => { if (!open && dragged !== null) this.showSlide(name, this.slideValue(slide)); },
    };
    this.buttons.push(...buttons);
    this.hideFocus();
    show(held ?? this.slideValue(slide));
  }

  /** The value, the track and the knob of a number's bar; what it gives back draws them at a value. */
  private drawSlideBar(container: Phaser.GameObjects.Container, { track, value: at }: SlideBarLayout, slide: StripSlide): (value: number) => void {
    const line = this.add.graphics(), text = this.sceneText(0, at.y, '', { color: C.white, shadow: C.groove });
    container.add([line, text]);
    const colour = (index: number) => PALETTE[index] ?? 0xffffff;
    return (value) => {
      const shown = (slide.says ?? slide.format)(value), knob = track.x + slideFraction(value, slide.range) * track.w;
      text.setText(shown);
      text.setPosition(at.x - this.textWidth(shown) / 2, at.y);
      line.clear();
      if (slide.normal !== undefined) line.fillStyle(colour(C.cream), 1).fillRect(track.x + slideFraction(slide.normal, slide.range) * track.w - 0.5, track.y - 6, 1, 12);
      line.fillStyle(colour(C.ink), 1).fillRoundedRect(track.x - 2, track.y - 2, track.w + 4, 4, 2);
      line.fillStyle(colour(C.honeyDark), 1).fillRoundedRect(track.x - 1, track.y - 1, track.w + 2, 2, 1);
      line.fillStyle(colour(C.goldLight), 1).fillRoundedRect(track.x - 1, track.y - 1, knob - track.x + 2, 2, 1);
      line.fillStyle(colour(C.ink), 1).fillRoundedRect(knob - 5, track.y - 8, 10, 16, 3);
      line.fillStyle(colour(C.goldLight), 1).fillRoundedRect(knob - 4, track.y - 7, 8, 14, 2);
      line.fillStyle(colour(C.ink), 1).fillRect(knob - 0.5, track.y - 4, 1, 8);
    };
  }

  /** A fine item picture as a strip cell shows it: its sign alone, as `bandButton` draws it (a new picture after a change). */
  protected stripSign(picture: Bitmap): Bitmap {
    return signOnly(picture, STRIP_SIGN, STRIP_SIGN);
  }

  /** Opens the backpack under its button `bag`. */
  private openBackpack(bag: PixelButton): void {
    const items = this.backpackItems() ?? [];
    // the bag opens and the student looks into it: every thing lies there as its picture (as MI's inventory), its
    // name in its tooltip; an empty bag shows its empty lining, its tooltip saying so (no words written on it)
    const choices: MenuItem[] = items.length
      ? items.map((item) => ({ label: item.label, icon: item.icon ?? createBitmap(1, 1), ...(item.fineIcon ? { fineIcon: true } : {}), tooltip: item.tooltip ?? item.label, onPick: item.onClick }))
      : [{ label: t('band.backpackEmpty'), icon: createBitmap(1, 1), tooltip: t('band.backpackEmpty'), disabled: true, onPick: () => undefined }];
    // the bag is square and grows with what it holds: 3 x 3 at least, then 4 x 4 and 5 x 5; its empty places stay empty
    const side = bagSide(choices.length);
    const places = [...choices, ...Array.from({ length: Math.max(0, side * side - choices.length) }, () => null)];
    this.openMenu(bag, places, { cell: BAG_CELL, columns: side, open: 'below', paper: bagPaper, pad: BAG_PAD, itemLook: 'bagItem' });
    if (this.menu) this.menu.backpack = true;
  }

  /** Whether an open backpack stays open when the screen draws itself again (a place whose save was read just after the student opened it). */
  protected keepsBackpack(): boolean {
    return false;
  }

  /** Called when the backpack is pressed, before it opens: a screen closes what it has open over its picture. */
  protected beforeBackpack(): void {}

  /** Names `key` as the button's key: a key menu opens from it, and its name shows on it while `shortcutsShown`. */
  protected markKey(button: PixelButton, key: string, parent: Phaser.GameObjects.Container = this.root): void {
    this.shortcutButtons.set(key, button);
    if (this.shortcutsShown) this.keyBadge(parent, button, this.keyName(key));
  }

  /** The name F1 shows for a key: its own, unless a screen reads its keys another way (the piece maker's vim keys). */
  protected keyName(key: string): string {
    return key;
  }

  /**
   * A bubble option's key, white on a dark box, on the lower right of its own plate (`keyBadgeBox`), so it covers no other
   * option's picture; a Shift key is written with the Shift arrow (Shift+R as ⇧R), short enough for a plate.
   */
  private bubbleKeyBadge(parent: Phaser.GameObjects.Container, button: PixelButton, r: Rect, key: string, screen: { w: number; h: number }): void {
    const text = this.keyText(parent, 0, 0, key.replace(/^Shift\+/, '⇧'));
    const inked = { w: text.letterBox.right - text.letterBox.left + 2, h: text.letterBox.bottom - text.letterBox.top + 2 };
    const at = keyBadgeBox({ options: [r] }, 0, inked, screen);
    text.setPosition(at.x + 1 - text.letterBox.left, at.y + 1 - text.letterBox.top);
    const box = createBitmap(inked.w, inked.h);
    box.pixels.fill(C.ink);
    const back = new PixelImage(this, at.x, at.y, box);
    parent.add([back, text]);
    button.attach(back, text);
  }

  /**
   * A key's name on a badge: sharp on a sharp screen, the frame's badges too (d338), as the keys are the application's
   * own; else in the pixel font as typed (keepCase).
   */
  private keyText(parent: Phaser.GameObjects.Container, x: number, y: number, key: string): SceneText {
    return this.sharpText ? new SharpText(this, x, y, key, { color: C.white }, parent.scaleX) : new PixelText(this, x, y, key, { color: C.white, keepCase: true });
  }

  /** A key's name in the top left corner of a button, white on a dark box so it reads on any cell, gone with the button. */
  private keyBadge(parent: Phaser.GameObjects.Container, button: PixelButton, key: string): void {
    const r = button.rect;
    const text = this.keyText(parent, r.x + 2, r.y + 2, key);
    const box = createBitmap(text.letterBox.right - text.letterBox.left + 2, text.letterBox.bottom - text.letterBox.top + 2);
    box.pixels.fill(C.ink);
    const back = new PixelImage(this, r.x + 1 + text.letterBox.left, r.y + 1 + text.letterBox.top, box);
    parent.add([back, text]);
    button.attach(back, text);
  }

  /**
   * A layer over the staff (ft_1_20): with the band the staff fills the whole main area, so what would sit in a bar beside
   * it (Kiur and his bubble, the page buttons of a section, an open panel) is drawn on top of it here. Same origin and zoom as
   * `root`; removed when the scene is drawn again.
   */
  protected overStaff(): Phaser.GameObjects.Container {
    const layer = this.add.container(this.root.x, this.root.y).setScale(this.px.scale).setDepth(OVER_STAFF_DEPTH);
    this.own({ destroy: () => layer.destroy(true) });
    return layer;
  }

  /**
   * The "?" where the answer goes, after the last note on the staff, on a layer over the staff: a pale box the height of the
   * staff with a big "?", red after a wrong key; close by that note when it is of the same chord (`begun`), after the bar line where the next bar is its own; `under`, under the first note, on the lower staff. `left` is the staff's left edge in the main area. Returns what a screen adds
   * to it (Learn's breathing and clean run), or null when the staff has no notes.
   */
  protected drawAnswerSlot(layout: StaffLayout, top: number, left: number, wrong: boolean, waiting = 1, begun = false, under = false): AnswerSlot | null {
    const last = under ? layout.notes.find((note) => note.index === 0) : layout.notes.at(-1);
    if (!last) return null;
    const layer = this.overStaff();
    const k = 1 / this.px.scale;
    const S = layout.staffSpace * k;
    // an empty bar that waits for the answer may stand on the next line of music
    const own = !begun && !under, system = own ? Math.max(last.system, layout.bars.at(-1)?.system ?? 0) : last.system;
    const lines = layout.staffLines.filter((l) => l.system === system && (!under || l.staff === 1)).map((l) => (l.y + top - this.mainTop) * k);
    const y1 = Math.round(Math.min(...lines) - S), y2 = Math.round(Math.max(...lines) + S);
    // a bar line, or a new key signature already written for what is asked, stands before it
    const before = [...layout.clefs, ...layout.keySignature, ...layout.bars].filter((sign) => own && sign.system === system && (system > last.system || sign.x > last.x)).map((sign) => sign.x);
    const from = before.length > 0 ? (Math.max(...before) + left) * k + (system > last.system ? 3.5 : 1.6) * S : (last.x + left) * k + (begun ? 1 : under ? -1.2 : 3) * S;
    const x = Math.round(from), w = Math.round(2.4 * S);
    const g = this.add.graphics();
    layer.add(g);
    g.fillStyle(wrong ? WRONG_FILL : QUESTION_FILL, 1);
    g.fillRect(x, y1, w, y2 - y1);
    const box = { layer, x, w, y1, y2 };
    return { ...box, g, marks: this.answerMarks(box, waiting, wrong), S };
  }

  /** The "?" in an answer's box: a chord has one for each key still to strike, one over the other. */
  protected answerMarks({ layer, x, w, y1, y2 }: Pick<AnswerSlot, 'layer' | 'x' | 'w' | 'y1' | 'y2'>, waiting: number, wrong = false): SceneText[] {
    return Array.from({ length: waiting }, (_, i) => {
      const mark = this.sceneText(0, 0, '?', { color: wrong ? C.red : C.blue });
      const row = (y2 - y1) / waiting, size = Math.min(2, row / mark.height);
      mark.setScale(size).setPosition(Math.round(x + (w - mark.width * size) / 2), Math.round(y1 + row * (i + 0.5) - (mark.height * size) / 2)).setName('answerMark');
      layer.add(mark);
      return mark;
    });
  }

  /** A button on a layer of `overStaff`, kept with the screen's other buttons (focus, tests, drawing again). */
  protected buttonOn(layer: Phaser.GameObjects.Container, options: PixelButtonOptions): PixelButton {
    const button = new PixelButton(this, layer, { ...(this.sharp ? { sharp: true } : {}), ...this.sharpIcons(), ...options });
    this.buttons.push(button);
    return button;
  }

  /** The pointer in art pixels, as the buttons and the band are laid out. */
  protected artPoint(pointer: { x: number; y: number }): { x: number; y: number } {
    return { x: (pointer.x - this.root.x) / this.px.scale, y: (pointer.y - this.root.y) / this.px.scale };
  }

  /** Whether the pointer is over the band's inventory (its arrows and slots): a screen's own wheel leaves it to the band (ft_1_20.AC16). */
  protected pointerOnInventory(pointer: { x: number; y: number }): boolean {
    const area = this.inventoryBand?.area;
    if (!area) return false;
    const { x, y } = this.artPoint(pointer);
    return x >= area.x && x < area.x + area.w && y >= area.y && y < area.y + area.h;
  }

  /**
   * The wheel over the inventory (ft_1_20.AC16): over an item with choices (a menu) it picks the next or
   * previous one as a click in its menu would; elsewhere on the inventory it turns the page. Down is the next.
   */
  private inventoryWheel(pointer: Phaser.Input.Pointer, dy: number): void {
    const inventory = this.inventoryBand;
    if (this.menu?.slide) {
      const { panel, name, step } = this.menu.slide, at = this.artPoint(pointer);
      const over = (r: Rect) => at.x >= r.x && at.x < r.x + r.w && at.y >= r.y && at.y < r.y + r.h;
      const { x, y, width: w, height: h } = this.slides.get(name)!.button.rect;
      if (over(panel) || over({ x, y, w, h })) this.wheelSlide(dy, step);
      return;
    }
    if (this.menu?.wheel) {
      const { wheel } = this.menu, at = this.artPoint(pointer);
      this.wheelSlide(dy, (way) => wheel(at, way));
      return;
    }
    const { floating } = this;
    if (floating && dy !== 0 && !this.menuOpen) {
      const { x: left, y: top, width: w, height: h } = floating.button.rect, at = this.artPoint(pointer);
      if (at.x >= left && at.x < left + w && at.y >= top && at.y < top + h) return this.wheelSlide(dy, (way) => this.stepSlide(floating.slide.name, way));
    }
    if (!inventory || dy === 0 || this.menuOpen || !this.pointerOnInventory(pointer)) return;
    const { x, y } = this.artPoint(pointer);
    const over = inventory.slots.find(({ rect: r }) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
    if (!over || over.item.wheel === false) return;
    const { slide } = over.item;
    if (slide) return this.wheelSlide(dy, (way) => this.stepSlide(slide.name, way));
    if (over.item.wheel) over.item.wheel(dy < 0 ? 1 : -1);
    else if (over.item.menu && !over.item.disabled) {
      const choices = over.item.menu.items();
      const next = wheelChoice(choices, dy);
      if (next !== null) choices[next]!.onPick();
    }
  }

  /** Whether the pointer is on one of the screen's buttons: a screen that takes presses on its staff leaves those to the button. */
  protected pointerOnButton(pointer: { x: number; y: number }): boolean {
    const x = (pointer.x - this.root.x) / this.px.scale;
    const y = (pointer.y - this.root.y) / this.px.scale;
    return [...this.buttons, ...(this.helpButton ? [this.helpButton] : []), ...(this.reportButton ? [this.reportButton] : [])].some((b) => {
      const r = b.rect;
      return x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height;
    });
  }

  /** One line in the top bar right of Back (the piece's title), centred on the bar's height; `maxWidth` wraps it. */
  protected topBarTitle(value: string, maxWidth?: number): SceneText {
    const style = { color: C.white, shadow: C.groove, ...(maxWidth === undefined ? {} : { maxWidth }) };
    const title = this.sceneText(TITLE_X, 2, value, style);
    title.y = Math.floor((TOP_BAR - title.height) / 2);
    this.root.add(title);
    return title;
  }

  /** Keep an object that needs destroying when the scene is drawn again (a mascot, say). */
  protected own<T extends { destroy(): void }>(object: T): T {
    this.others.push(object);
    return object;
  }

  /**
   * The ground behind everything: the warden's desk (the felt goes), its planks lined up with
   * the screen's top so a sheet, a card or a book laid on it sits on one board. A painted place paints over it.
   */
  protected sky(): PixelImage {
    const width = this.px.width * ART_DETAIL, height = this.mainRows * ART_DETAIL;
    return this.fineImage(0, 0, paintedOnce(`desk:${width}x${height}`, () => paintDesk(width, height, this.screenFrame.top * ART_DETAIL)), DESK_PALETTE);
  }

  /**
   * A bitmap drawn on the fine grid of the art canvas (d110): `x`, `y` and the bitmap count fine pixels from the main
   * area's top-left corner, `ART_DETAIL` per layout cell. Art drawn on cells stays on cells and shows at twice its size.
   */
  protected fineImage(x: number, y: number, bitmap: Bitmap | RgbaArt, palette?: readonly number[]): PixelImage {
    const image = new PixelImage(this, x / ART_DETAIL, y / ART_DETAIL, bitmap, palette).setScale(1 / ART_DETAIL);
    this.root.add(image);
    return image;
  }

  /**
   * A painted picture of Keri at `key` (an hour), or null while it loads (d143, ft_1_24.AC7): the scene then draws without
   * it, a short loading view stands in `area` (the main area when not given), and the scene is drawn again once the
   * picture is there. A picture that cannot be loaded leaves the loading view and is tried again on the next drawing.
   */
  protected loaded<K extends string, T>(pictures: LoadedPictures<K, T>, key: K, area?: Rect): T | null {
    const picture = pictures.ready(key);
    if (picture !== null) return picture;
    this.loading = true;
    this.loadingView(area ?? { x: 0, y: 0, w: this.px.width, h: this.mainRows });
    const visit = this.visit;
    pictures.load(key)
      .then(() => { if (this.visit === visit) this.redraw(); })
      .catch((error: unknown) => console.warn('a painted picture did not load', error));
    return null;
  }

  /** Three dots in the middle of `area` (layout cells), lit one after another: no words (the clean UI rule). */
  private loadingView(area: Rect): void {
    const DOT = 2, GAP = 2, DOTS = 3;
    const frames = Array.from({ length: DOTS }, (_, lit) => {
      const bitmap = createBitmap(DOTS * DOT + (DOTS - 1) * GAP, DOT);
      for (let d = 0; d < DOTS; d++) for (let y = 0; y < DOT; y++) for (let x = 0; x < DOT; x++) bitmap.pixels[y * bitmap.width + d * (DOT + GAP) + x] = d === lit ? C.gold : C.dim;
      return bitmap;
    });
    const x = area.x + Math.floor((area.w - frames[0]!.width) / 2), y = area.y + Math.floor((area.h - DOT) / 2);
    this.cycle(frames.map((bitmap) => {
      const image = new PixelImage(this, x, y, bitmap).setName('loading');
      this.root.add(image);
      return image;
    }), LOADING_DOT_MS);
  }

  /** Draw the scene again from scratch (after a change that moves things, such as a hint switched on). */
  protected redraw(): void {
    this.rebuild();
  }

  /** Set while `rebuild` draws the screen again for its strip's height, so it does so once. */
  private stripRedrawn = false;

  /** When the screen opened (page time): the second click of a double click that opened it presses nothing here (`PixelButton`). */
  screenOpenedAt = 0;

  private rebuild(options: { keepBubble?: boolean } = {}): void {
    const previous = this.lastFocusRect;
    // a new window size draws the open bubble again where it was, the focus on the same option (ft_1_20.AC19)
    const kept = options.keepBubble && this.menu?.reopen ? { reopen: this.menu.reopen, focus: this.focusedButton?.labelText, before: this.menu.focusBefore } : null;
    // an open backpack is opened again with what it holds now, the focus on the same thing (ft_1_20 rule 2)
    const bag = this.menu?.backpack && this.keepsBackpack() ? { focus: this.focusedButton?.labelText, before: this.menu.focusBefore } : null;
    const press = this.heldPress();
    this.teardown();
    this.afterRebuild(previous);
    this.openSlideAgain();
    if (kept) {
      kept.reopen(kept.focus);
      if (this.menu) this.menu.focusBefore = kept.before;
    }
    if (bag && this.backpackButton) {
      this.openBackpack(this.backpackButton);
      if (this.menu) this.menu.focusBefore = bag.before;
      if (bag.focus !== undefined) this.focusOn(this.focusables().find((b) => b.labelText === bag.focus));
    }
    if (press) heldAgain(press.on, this.buttons.map(pressPlace))?.button.holdOn(press.since);
    pressableNow(this as unknown as PressableScene);
  }

  /** The press now down on a button of this screen, so a redraw before its release does not lose it (`heldAgain`). */
  private heldPress(): { on: PressPlace; since: number } | null {
    const pointer = this.input.activePointer;
    const on = pointer.isDown ? this.buttons.find((b) => b.heldSince === pointer.downTime) : undefined;
    return on ? { on: pressPlace(on), since: pointer.downTime } : null;
  }

  /** The bar open over the screen before this one was drawn opens again: the next step is pressed where the last one was. */
  private openSlideAgain(): void {
    const again = this.slideAgain;
    this.slideAgain = null;
    if (!again || performance.now() - again.at > SLIDE_AGAIN_MS || !this.slides.has(again.name)) return;
    const held = this.input.activePointer.isDown ? again.held : null, waiting = again.held !== null && held === null ? again.held : again.waiting;
    if (waiting !== null) this.putSlide(again.name, waiting);
    if (!again.open) return;
    this.openSlide(again.name, held);
    // the screen is not a new one to the student: a quick second press counts
    this.screenOpenedAt = Number.NEGATIVE_INFINITY;
  }

  private afterRebuild(previous: { x: number; y: number; width: number; height: number } | null): void {
    const { width, height } = this.scale;
    // an overlay (d070) keeps the plain frame: it draws over the whole paused screen under it
    const strip = this.framed && !this.keepsToolbar && !this.wholeScreen;
    const view = frameView(width, height, { band: strip, whole: this.wholeScreen, bandRows: strip ? this.stripRows() : 0 });
    this.screenFrame = view;
    this.cornerFramed = strip;
    this.px = { scale: view.scale, fine: view.fine, width: view.width, height: view.height };
    this.backAction = null;
    this.root = this.add.container(0, view.top * view.scale).setScale(this.px.scale);
    this.inkWriting = false;
    this.plainPage = false;
    this.loading = false;
    this.topTaken = [];
    this.draw();
    this.inkWriting = false;
    // a screen whose strip actions are made in `draw` (the score screen's) has a strip of another height than was guessed:
    // it is drawn once more with the strip it has
    if (strip && !this.stripRedrawn && this.stripRows() !== view.band?.rows) {
      this.stripRedrawn = true;
      this.teardown();
      this.afterRebuild(previous);
      this.stripRedrawn = false;
      return;
    }
    this.reportAt = null;
    this.helpAt = null;
    if (this.framed) this.drawFrame();
    this.drawHelpButton();
    this.drawReportButton();
    this.afterFrame(this.stripFree);
    if (this.keyboardNavigation) {
      this.focusIndex = refocus(previous, this.focusables().map((b) => ({ ...b.rect, disabled: b.disabled })));
      this.paintFocus();
    }
  }

  private teardown(): void {
    this.inventoryBand = null;
    this.bookShown = null;
    const { slide } = this.menu ?? {}, waiting = this.dropSliding(), name = slide?.name ?? waiting?.name;
    if (name !== undefined) this.slideAgain = { name, at: performance.now(), open: slide !== undefined, held: slide?.held() ?? null, waiting: waiting?.value ?? null };
    // before the menu closes: a drag given up here has no label left to write its value on
    this.slides.clear();
    const { floating } = this;
    this.floating = null;
    this.closeMenu();
    this.buttons.forEach((b) => b.setFocused(false));
    this.animators = [];
    this.clear();
    this.buttons.forEach((b) => b.destroy());
    this.helpButton?.destroy();
    this.helpButton = null;
    this.reportButton?.destroy();
    this.reportButton = null;
    this.others.forEach((o) => o.destroy());
    floating?.layer.destroy();
    this.buttons = [];
    this.shortcutButtons.clear();
    this.toolbarButtons = { back: null, settings: null, keys: null, items: [] };
    this.others = [];
    this.root?.destroy(true);
  }
}

/** Where the keyboard starts in a bubble: a choice of the open option first (the one asked for, else the one in use), then the ring. */
function startFocus(of: { outer: readonly PixelButton[]; ring: readonly PixelButton[]; inUse: PixelButton | undefined; label: string | undefined }): PixelButton | undefined {
  const free = (list: readonly PixelButton[]) => list.filter((b) => !b.disabled);
  const named = (list: readonly PixelButton[]) => (of.label === undefined ? undefined : free(list).find((b) => b.labelText === of.label));
  return named(of.outer) ?? (of.inUse?.disabled === false ? of.inUse : undefined) ?? free(of.outer)[0] ?? named(of.ring) ?? free(of.ring)[0];
}

/** A button's label and box, for a press held over a redraw. */
export function pressPlace(button: PixelButton): PressPlace & { readonly button: PixelButton } {
  const { x, y, width, height } = button.rect;
  return { label: button.labelText, box: { x, y, w: width, h: height }, button };
}

/** The colour a label is written in on parchment: ink for the light colours, red ink for the golds; the rest as they are. */
function inkOf(color: number): number {
  if (color === C.white || color === C.cream || color === C.dim) return C.featherStreak;
  if (color === C.gold || color === C.goldLight || color === C.orange) return C.redDark;
  return color;
}

/** A tunable number as the auto-player panel shows it: shares in per cent, the spread in ms. */
function autoValueText(key: Tunable, value: number): string {
  if (key === 'spreadMs') return `${Math.round(value)}ms`;
  if (key === 'tempoScale') return value.toFixed(2);
  if (key === 'comfortStepsPerSecond') return value.toFixed(1);
  return `${Math.round(value * 100)}%`;
}

/** One press of the panel's minus or plus, as its tooltip shows it. */
function autoStepText(key: Tunable): string {
  return autoValueText(key, TUNE_STEP[key]);
}
