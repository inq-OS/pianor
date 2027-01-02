import { handShiftMap } from '../core/fingering/shifts';
import { endingsPreview } from '../core/editor/endingsPreview';
import { endingsAt, lastBarOf, type EndingsEdit, removeRepeatAt, repeatAround, repeatAt } from '../core/editor/repeats';
import { roadAt, roadOf, type RoadChoice, type RoadEdit } from '../core/editor/road';
import { roadPreview, type RoadPreview } from '../core/editor/roadPreview';
import type { RoadSign } from '../core/chart/roadMap';
import { unrollRepeats } from '../core/chart/repeats';
import { mouseAction, wheelAction, type MouseAction, type WheelChanges } from '../core/editor/mouse';
import { HELP_CARDS, KEY_CAP, KEY_TOUR, type HeldKey, type KeyTourSpot } from '../core/editor/help';
import { helpGridLayout } from '../core/layout/helpCards';
import type { Rect } from '../core/layout/rect';
import { cursorAt, freeStops, moveBar, moveInTime, cursorKept, moveOnGrowing, movePitch, onMiddleLine, otherStaff, startKeyCursor, withPitch, type KeyCursor } from '../core/editor/keyCursor';
import { nextLength } from '../core/editor/nextLength';
import { beatsFit, confirmBeats, firstBarFull, guessBeats, type Beats } from '../core/editor/meterGuess';
import { keptPercent, rebar, type Rebarred } from '../core/editor/rebar';
import { chordKeyPress, moveNoteKeepingLegato, repeatTied } from '../core/editor/keyEdits';
import { changedBar, clearBars, copyBars, cutBars, insertBars, insertBlankBars, moveBars, notesIn, oneHandOf, PASTE_CONFIRM_MS, shiftedNumbers, type BarRange, type BarSelection, type BarShift, type Clip, type PasteWarning } from '../core/editor/bars';
import { planPaste, type PastePlan } from '../core/editor/pastePlan';
import { wholeNote } from '../core/editor/longNotes';
import { copyNotes, pasteNotes, placeAt, type NoteClip } from '../core/editor/noteClip';
import { pasteHand } from '../core/editor/handBars';
import { moveNotes, removeNotes, setAlters, type NotesEdit } from '../core/editor/noteEdits';
import { EIGHTH, restsGone, shiftBeat, shiftNotes, toOtherHand } from '../core/editor/movePick';
import { scaleNotes } from '../core/editor/scalePick';
import { barsBetween, barsOf, commonAlter, curvesLost, framed, handLayout, nextHands, pickBoxes, pickedNotes, setFingers, restOfHand, setKeySigns, setLengths, stepLengths, togglePick, widen, type Part } from '../core/editor/pick';
import { deleteNotes, eraseBefore, nearestPitch, pitchAbove, snapToNote, stepsTo, VIM_START, vimKey, vimMotion, vimShowCmd, type VimCommand, type VimState } from '../core/editor/vim';
import { samePitchNotAdjacent, tieAll } from '../core/editor/ties';
import { addArc, arcInto, curveOn, removeArc } from '../core/editor/arcs';
import { changeStandsAt, clefAt, clefStart, keptPiece, pitchThere, turnClef, turnClefBars } from '../core/editor/clefs';
import { otherClef } from '../core/editor/handClefs';
import { clefPreview } from '../core/layout/clefPreview';
import { octaveAt, octaveInto, octaveOverBars, octavesUpOf, removeOctave, toggleOctaveBars } from '../core/editor/octaves';
import { removeWedge, toggleWedgeBars, wedgeAt, wedgeInto, wedgeOverBars } from '../core/editor/wedges';
import { markOverBars, marksWritten, toggleMark, toggleMarkBars } from '../core/editor/marks';
import { slurBars, tieBars } from '../core/editor/rangeArcs';
import { changeStart, keyAtBar, keyChanges, meterAtBar, meterChanges, setKeyFrom } from '../core/editor/changes';
import { ornamentWritten, toggleOrnament } from '../core/editor/ornaments';
import { HAIRPINS, isHairpin, type Hairpin } from '../core/chart/directions';
import type { Articulation } from '../core/chart/articulations';
import { ORNAMENT_KINDS } from '../core/chart/ornaments';
import { ORNAMENT_STROKES } from './ui/staff/glyphs';
import { graceFromKey, graceFromPlace, removeGrace, takesGrace } from '../core/editor/graces';
import { BAR_NUMBER, barNumbersToShow, barOfNumberAt, type BarNumber } from '../core/layout/barNumbers';
import { addedMarks, addedWords, NO_MARKS, noteMarks, pendingArc, replacedMarks, slurPoints, tiePoints, type AddedMarks } from '../core/layout/preview';
import Phaser from 'phaser';
import { strokePolyline } from './ui/staff/polyline';
import { DIGITS, ROAD_WORDS } from './ui/staff/glyphs';
import { drawAccidental, drawArticulation, drawClef, drawHairpin, drawRoadSign } from './ui/staff/markDraw';
import { printedBar, printedNumbers, levelsFileSchema, lastSoundMs, playbackNotes, staffPosition, OCTAVE_LINES, type OctaveLine, type Chart, type LevelDefinition, type Step } from '../core/chart';
import { toChart } from '../core/editor/chart';
import { autoFingers } from '../core/editor/fingers';
import levelsJson from '../../content/curriculum/levels.json';
import { keyName, type KeyMode } from '../core/editor/key';
import { TEMPO_TRACK } from '../core/backing/edit';
import { TIME_PANEL_START, timePanelKey, type TimeGroup, type TimePanelState } from '../core/editor/timePanelKeys';
import { amend, canRedo, canUndo, mapEvery, push, redo, startHistory, undo, type History } from '../core/editor/history';
import { debugLog } from '../core/debug/debugLog';
import { entryBackspace, entryDown, entryTick, entryUp, moveCursor, nextEntryPlace, startEntry, type EntryKey, type EntryOptions, type EntryState } from '../core/editor/entryMachine';
import { CLICK_LEVELS, DEFAULT_ENTRY_PREFS, ENTRY_PREFS_KEY, nextClick, parseEntryPrefs, serializeEntryPrefs, takeGridOf, writeModeOf, type ClickLevel, type EntryPrefs, type WriteMode } from '../core/editor/entryPrefs';
import { placeOfTick, holdsKey, playOn, rangeTicks, silenceLeft, TAKE_GRID_TICKS, TAKE_PERCENTS, takeBpm, takeClicks, takeStartBar, takeTick, writePunch, writeTake, type PlayingOn, type TakeGrid, type TakeKey, type TakePercent, type TakeResult } from '../core/editor/recordTake';
import { PPQ } from '../core/chart/time';
import { cursorAfter, cursorOf, spellKey, staffFor, type StaffMode } from '../core/editor/playEntry';
import type { NoteEvent } from '../core/judge/types';
import { hitTest, placeClick, pointOf, targetOf, type ActionTarget, type EntryMode, type Hit, type HitReach } from '../core/editor/hitTest';
import { barBoxes, drawnWhileWriting, editorStaff, firstBarOfPage, keyNameSpot, pageOfBar, repeatPreview, shadowsFor, snapBar, targetBox } from '../core/editor/staff';
import { onRepeatHandle, repeatCopies, repeatGhostBoxes, repeatHandleBox } from '../core/editor/repeatHandle';
import chordsJson from '../../content/trainer/chords.json';
import { nameChord } from '../core/trainer/chordNamer';
import { chordLabel, loadChordContent } from '../core/trainer/chordTrainer';
import {
  gracesOf, keyAlterOf, BARS_DEFAULT, barStartTick, barTicks, pickupTicks, soundingMidi, EDITOR_LENGTHS, cycleLength, emptyPiece, findNote, lengthen, lengthenRest, lengthsFor, stepChord, stepped, placeBeside, placeNote, placeRest, placedRests, removeNote, removeRest, setAlter, nextAlter, longestFit, setDynamic, nextDynamic, setMeter, setPickup, EDITOR_METERS, sameMeter, meterOf, type EditorMeter, type Refusal, onBothStaves, setKey, setFinger, bpmOf, setBpm, stepBpm, BPM_DEFAULT, BPM_MAX, setLength, setTitle, shorten, shortenRest, trimBars, BARS_MIN,
  type Edit, type EditorHand, type EditorLength, type EditorPiece, type NoteRef, type RestRef,
  midiOf,
  MAX_BARS,
} from '../core/editor/model';
import type { Alter } from '../core/chart/key';
import { DYNAMICS, type Dynamic } from '../core/chart/dynamics';
import { row } from '../core/layout/row';
import { SHEET } from '../core/layout/sheet';
import type { StaffLayout } from '../core/layout/staff';
import { fitsLabel, problemLabel } from '../core/text/labels';
import { nextFixBar } from '../manager/fix';
import { inEveryLanguage, strings, t, type StringKey } from '../core/text/strings';
import { contextOf } from './context';
import { titleProblem } from '../core/editor/title';
import { compileOwn } from './editor/OwnPieces';
import { toggleWord, WORD_CHOICES, WORD_COLUMNS, WORD_GROUPS, wordAt, type WordChoice } from '../core/editor/words';
import { WORD_SIZE } from '../core/layout/words';
import type { WordGlyph } from '../core/layout/staffTypes';
import { digitOf, EDITOR_KEYS, editorKeyOf, VIM_HELP, vimHelpColumns, vimKeyOf, vimLabelOf, vimWordOf, type EditorKeyName } from './editor/shortcuts';
import { ChartPlayer } from './preview/ChartPlayer';
import { panelBitmap } from './ui/pixel/frames';
import { NOTE_ICONS } from './ui/pixel/lengthArt';
import { C, PALETTE, css, hexCss } from './ui/pixel/palette';
import { clipToWidth } from '../core/text/clip';
import { GESTURE_SIZE, HELP_ARROW, SKETCH_SIZE, gesturePicture, keyCap, staffSketch } from './ui/pixel/mouseArt';
import { PixelImage, type PixelButton, type PixelButtonOptions } from './ui/pixel/PixelObjects';
import type { SceneText } from './ui/pixel/SharpText';
import { SharpImage } from './ui/sharp/SharpImage';
import { HELP_ARROW_SHAPE, gestureShape, sketchShape } from './ui/sharp/editorIcons';
import type { SharpIcon } from './ui/sharp/shapes';
import { CELL_HEIGHT, LINE_HEIGHT } from './ui/pixel/font';
import { MESSAGE_OVER_BUTTONS_MS, MESSAGE_PAD_X, stripMessageBox } from '../core/layout/stripMessage';
import { ART_DETAIL } from '../core/layout/frame';
import { BAR_BUTTON_HEIGHT, BAR_EDGE } from './ui/pixel/playBars';
import { spreadRow } from '../core/navigation/pianoNavigation';
import type { PianoTarget } from './ui/piano/PianoNavigator';
import { NAV_TAG, NAV_TAG_SMALL } from './ui/sharp/pianoNavShapes';
import { PixelScene, SLIDE_TAIL, type MenuItem, type StripFree, type StripSlide, type ToolbarItem } from './ui/pixel/PixelScene';
import { itemPicture, type ItemSign } from './ui/pixel/itemArt';
import { hasMouse } from '../io/pointer';
import { TOOL_ICONS, valueIcon, type ToolIconId } from './ui/pixel/toolArt';
import type { Bitmap } from './ui/pixel/bitmap';
import { DEFAULT_THEME, StaffView } from './ui/staff/StaffView';
import { PhotoOverlay, barsToFill, photoServer, sendPhoto, type PhotoReply } from './editor/photoImport';
import { PhotoTool } from './editor/photoTool';
import { BookTool } from './editor/bookTool';
import { sendParts } from './editor/bookImport';
import { bookSong, type BookPart } from '../core/import/book';
import { sourceOf } from '../core/import/studio';
import { ownIdFor } from '../core/editor/pieceFile';
import { CANCELLED, hasLeft, openOverlay, restartScene, startScene } from './scenes';
import { addNode, freeNodeId, valuesAt, writeBlank, type Place } from '../core/song/edit';
import type { SongValues } from '../core/song/schema';
import { pieceTitle } from '../core/text/pieceTitle';
import { circleItem } from './CircleOfFifthsScene';
import { STAFF_FONT } from './ui/staff/staffFont';

/** Gaps between buttons: inside a group of choices, between groups and around the - and + of a number. */
const CHOICE_GAP = 2;
/** A cell of the paste menu (x1, x2, x4). */
const PASTE_ITEM_WIDTH = 16;
const GROUP_GAP = 4;
/** The rows of buttons: centre lines under the vine (options) and under the bottom bar's top. */
const OPTIONS_ROW_Y = 9;
/** A line of text centred on a button row starts this far above the row's centre. */
const TEXT_RISE = 4;
const STEP_WIDTH = 16;
/** The time panel's choices of a time or a pick-up. */
const TIME_CELL = { w: 30, h: 18 } as const;
const TIME_COLUMNS = 5;
/** As high as the panel's line leaves room for, for a finger. */
const TIME_BUTTON_HEIGHT = 16;
/** A meter button of the A time's question. */
const KEY_WIDTH = 26;
/** A button with a note or a rest on it. */
const ICON_BUTTON_WIDTH = 20;
/** A menu cell that holds an item's picture (`itemArt.ts`, 28 x 20 cells) inside its frame. */
const ITEM_MENU_CELL = { w: 32, h: 24 } as const;
/** Staff spaces from the sheet's top to a word shown before the staff has made room for it, clear of the torn edge. */
const WORD_TOP = 2.2;
/** A choice of the words along the staff: the longest is "espressivo". */
const WORD_CELL = { w: 58, h: BAR_BUTTON_HEIGHT } as const;
/** The curriculum's levels, for AUTO fingers: the hand positions of each level (content/curriculum/levels.json). */
const LEVEL_TABLE: readonly LevelDefinition[] = levelsFileSchema.parse(levelsJson).levels;
const FLASH_MS = 500;
/** A bubble's options without the empty slots at its end, so a short list does not turn to a second page. */
const trimSlots = <T,>(slots: (T | null)[]): (T | null)[] => {
  let end = slots.length;
  while (end > 0 && slots[end - 1] === null) end -= 1;
  return slots.slice(0, end);
};
/** Whether a note of the same hand starts after the note: a tie or slur picked from it has somewhere to end. */
const hasLaterNote = (piece: EditorPiece, ref: NoteRef): boolean => piece.notes.some((n) => n.hand === ref.hand && (n.bar > ref.bar || (n.bar === ref.bar && n.start > ref.start)));
/** Whether two places name the same head: hand, bar, start and pitch. */
const sameRef = (a: NoteRef, b: NoteRef): boolean => a.hand === b.hand && a.bar === b.bar && a.start === b.start && a.step === b.step && a.octave === b.octave;
const MESSAGE_MS = 3000;
/** Listen lets the last note ring this long after its end before it stops the piano and shows Listen again. */
const LISTEN_TAIL_MS = 400;
/** The chord dictionary the piece maker names a column's chord from (ft_1_29 slice D). */
const CHORDS = loadChordContent(chordsJson);
/** The id an unsaved piece is drawn under. */
const DRAFT_ID = 'own-draft';

/** The staff button's label for each mode, and the short-tap toggle's two labels; the widest of each sets its button's width. */
const STAFF_LABEL: Readonly<Record<StaffMode, StringKey>> = { auto: 'editor.staff.auto', RH: 'editor.staff.treble', LH: 'editor.staff.bass' };
const STAFF_ORDER: readonly StaffMode[] = ['auto', 'RH', 'LH'];
/** The F1 help (ft_1_33): its cards in this many columns; a held key's cap, its height and the room round its word. */
const HELP_COLUMNS = 2;
const HELP_CAP = { h: 11, pad: 6 } as const;
const SHORT_TAP_LABEL = { on: 'editor.shortTap.on', off: 'editor.shortTap.off' } as const;
/**
 * What a played key does (ft_1_02f.AC1), as one menu of the empty place's bubble: sound only, a step at the cursor, or in time
 * with the click; the mode picked, its own choices follow on the same ring (the short tap's note, the take's grid).
 * `AX-3 provisional:` the order and the grids offered.
 */
const WRITE_MODES: readonly { mode: WriteMode; icon: ToolIconId; label: StringKey }[] = [
  { mode: 'off', icon: 'sound', label: 'editor.write.off' },
  { mode: 'step', icon: 'shortTap', label: 'editor.write.step' },
  { mode: 'played', icon: 'click', label: 'editor.write.played' },
];
/** The click's loudness as the number under its picture. */
const CLICK_GLYPH: Readonly<Record<ClickLevel | 'off', string>> = { off: 'x', soft: '1', middle: '2', loud: '3' };
const TAKE_GRIDS: readonly TakeGrid[] = ['quarter', 'eighth', 'sixteenth'];
/** `AX-3 provisional:` a take stops by itself after this many whole bars with no key (ft_1_02f.AC6). */
const TAKE_SILENT_BARS = 2;
/** The keys of the computer that end a take (ft_1_02f.AC6), from the ergonomics review: a stray key never ends one. */
const TAKE_STOP_KEYS: readonly string[] = ['Escape', 'Space', 'Enter', 'NumpadEnter'];
/** Room round a label inside its button, in art pixels: a label gets the button's width less 8, so this keeps it on one line. */
const LABEL_PAD = 10;
/**
 * With the band (ft_1_20): the time panel (time, pick-up, tempo) opens along the staff's foot, this many rows high; the
 * message bubble's top and the page buttons stand this far above the foot. The finger menu's cells.
 */
const PIECE_PANEL = 20;
/** How far above and below its lines a system's notes reach, in layout cells, for `bubbleKeepClear`. */
const STAFF_KEEP_CLEAR = 6;
const FINGER_MENU_CELL = { w: 16, h: BAR_BUTTON_HEIGHT } as const;
/** The lengths in the order the Length item cycles them (ft_1_20: one item that shows its note). */
const LENGTH_ORDER: readonly EditorLength[] = EDITOR_LENGTHS;

/** A left press that moves more than this many art pixels (320 across) is a lasso drag, not a click. */
const LASSO_START = 4;

/**
 * The keys the computer-keyboard piano reads (src/io/mock/QwertyKeyboard.ts): in the piece maker they are the editor's
 * keys, and the piano never hears them (the computer keyboard as a piano is for testing). Matched by
 * physical key, as the piano reads them.
 */
const PIANO_KEYS = /^(Key[A-Z]|Digit[0-9]|Comma|Period|Semicolon|Slash|ArrowLeft|ArrowRight)$/;

/** The band's pictures of a dynamic (a blank scrap for none) and of a repeat sign (`itemArt.ts`). */
const dynamicPicture = (mark: Dynamic | undefined): Bitmap => itemPicture(mark ? `dynamic.${mark}` : 'blank');
/** The marks of how a note is played, in the order the menus show them: the two most common first of their pairs. */
const NOTE_MARKS: readonly Articulation[] = ['staccato', 'tenuto', 'accent', 'marcato', 'staccatissimo', 'fermata'];
/** A line drawn from one note to another: an octave line (core_09.AC110) or a loudness wedge (core_09.AC111). */
type NoteLine = OctaveLine | Hairpin;
const lineInto = (piece: EditorPiece, from: NoteRef, into: NoteRef, kind: NoteLine): Edit => (isHairpin(kind) ? wedgeInto(piece, from, into, kind) : octaveInto(piece, from, into, kind));
/** A change of the picked notes' places. */
type PickEdit = (piece: EditorPiece, refs: readonly NoteRef[]) => NotesEdit;

/** The changes of a passage's lengths, each with its number in the N menu, free beside the lengths' own (ft_1_02g.AC11). */
const SCALES = [
  { factor: 0.5, label: 'editor.scale.half', icon: 'halfLengths', digit: '7' },
  { factor: 2, label: 'editor.scale.twice', icon: 'twiceLengths', digit: '0' },
] as const satisfies readonly { factor: number; label: StringKey; icon: ToolIconId; digit: string }[];

/** The moves of what is picked, in the menu's order (ft_1_02g.AC7, AC8). */
const MOVES = [
  { name: 'otherHand', label: 'editor.move.otherHand', icon: 'otherHand', edit: toOtherHand },
  { name: 'beatEarlier', label: 'editor.move.beatEarlier', icon: 'beatEarlier', edit: (piece, refs) => shiftBeat(piece, refs, -1) },
  { name: 'earlier', label: 'editor.move.eighthEarlier', icon: 'moveEarlier', edit: (piece, refs) => shiftNotes(piece, refs, -EIGHTH) },
  { name: 'later', label: 'editor.move.eighthLater', icon: 'moveLater', edit: (piece, refs) => shiftNotes(piece, refs, EIGHTH) },
  { name: 'beatLater', label: 'editor.move.beatLater', icon: 'beatLater', edit: (piece, refs) => shiftBeat(piece, refs, 1) },
] as const satisfies readonly { name: EditorKeyName; label: StringKey; icon: ToolIconId; edit: PickEdit }[];

/** The moves a held key repeats. */
const HELD_KEYS: ReadonlySet<EditorKeyName> = new Set(['earlier', 'later', 'beatEarlier', 'beatLater']);

/** Where a rest is drawn, as the note on the middle line of its staff. */
const restMiddle = ({ hand, bar, start }: RestRef): NoteRef => ({ hand, bar, start, step: hand === 'RH' ? 'B' : 'D', octave: hand === 'RH' ? 4 : 3 });

/** The earliest of some notes. */
const firstOf = (notes: readonly NoteRef[]): NoteRef => notes.reduce((a, n) => (n.bar < a.bar || (n.bar === a.bar && n.start < a.start) ? n : a));

/** The accidental item's sign for each alter. */
const ACCIDENTAL_SIGN: Readonly<Record<Alter, 'sharp' | 'flat' | 'natural'>> = { 1: 'sharp', [-1]: 'flat', 0: 'natural' };

/** The vim commands that act on bars, and those of insert mode (ft_1_02e). */
type VimBarKind = 'deleteBars' | 'yankBars' | 'paste' | 'visual' | 'visualDelete' | 'visualYank' | 'visualPaste' | 'visualPitch';
type VimInsertKind = 'write' | 'writeRest' | 'octave' | 'erase' | 'chordNote' | 'sharpen';
const BAR_COMMANDS: ReadonlySet<string> = new Set<VimBarKind>(['deleteBars', 'yankBars', 'paste', 'visual', 'visualDelete', 'visualYank', 'visualPaste', 'visualPitch']);
const INSERT_COMMANDS: ReadonlySet<string> = new Set<VimInsertKind>(['write', 'writeRest', 'octave', 'erase', 'chordNote', 'sharpen']);
const isBarCommand = (c: VimCommand): c is Extract<VimCommand, { kind: VimBarKind }> => BAR_COMMANDS.has(c.kind);
const isInsertCommand = (c: VimCommand): c is Extract<VimCommand, { kind: VimInsertKind }> => INSERT_COMMANDS.has(c.kind);

const KEY_LENGTHS: Readonly<Record<string, EditorLength>> = {
  Digit1: 'whole', Digit3: 'dottedHalf', Digit2: 'half', Digit5: 'dottedQuarter', Digit4: 'quarter', Digit9: 'dottedEighth', Digit8: 'eighth', Digit6: 'sixteenth',
  Numpad1: 'whole', Numpad3: 'dottedHalf', Numpad2: 'half', Numpad5: 'dottedQuarter', Numpad4: 'quarter', Numpad9: 'dottedEighth', Numpad8: 'eighth', Numpad6: 'sixteenth',
};

/** A choice of Save's question where a new piece goes (ft_1_36 rule 17): wide enough for a song's title. */
const WHERE_CELL_WIDTH = 120;

interface Session {
  id: string | null;
  song: SongPlace | null;
  history: History<EditorPiece>;
  saved: EditorPiece | null;
  length: EditorLength;
  meterAuto: boolean;
  fix: EditorFix | null;
  partBars: number;
}

/**
 * Where in an own song the piece maker's piece stands (ft_1_36 rules 11 and 17): a row (a blank, which the saved piece
 * takes the place of, or the piece's own row once placed), or a place a new piece is added at when it is first saved.
 */
export type SongPlace = { songId: string; nodeId: string } | { songId: string; at: Place };

export interface EditorData {
  id?: string;
  /**
   * Write a song's blank (a new piece of its bars in the tempo, key and meter it takes), or a new piece for a place in the
   * song (in the values it takes there); Back returns to the song page.
   */
  song?: SongPlace;
  /**
   * Opened by Fix on the manager's page (ft_Y_19.AC4): the bars the reading left to fix (B goes to the next one), and the
   * screen Back returns to, so the manager never passes through the game's menus.
   */
  fix?: EditorFix;
}

export interface EditorFix {
  bars: readonly number[];
  back: 'teacherHome';
}

/** So many things stand on the first page of notes (ft_1_90 rule 14): the way out, Listen, Undo, what is written, More and Save; the bars follow. */
const PIANO_FIRST = 6;

/**
 * The piece editor (preliminary; `?editor=0` hides it): click notes onto the staff. The edit rules live in `core/editor`
 * (they refuse what the staff cannot draw, with a reason); this scene turns clicks, the wheel and keys into those edits,
 * draws the piece with the game's own staff, and saves it as an own piece (ABC plus meta, licence "NaN") on this device.
 */
export class EditorScene extends PixelScene {
  /** A screen of the application layer (d338): its words, icons, items and help pictures sharp, the frame and plates pixel. */
  protected override sharpText = true;
  /** The piece being written survives a "Try it" visit to the practice screen. */
  private static returning: Session | null = null;
  /** What the piece maker says when it opens a piece a photo import just made: the bars to fill by hand (ft_Y_04 slice 4). */
  private static photoNote: string | null = null;
  /** The photo of the piece behind the staff, when a photo import made it (ft_Y_04.AC16). */
  private photo: PhotoOverlay | null = null;
  /** The game's server here reads photos (a PC with Audiveris): Import then takes a photo as well as a piece file. */
  private photoReady = false;
  /** The photo tool, while it is open over the piece maker (ft_Y_04.AC18). */
  private photoTool: PhotoTool | BookTool | null = null;
  /** Which create the photo being loaded belongs to. */
  private photoToken = 0;

  private id: string | null = null;
  /** The song row this piece is written for, or null for a piece of its own. */
  private song: SongPlace | null = null;
  /** Opened by Fix on the manager's page: the bars to fix and where Back goes (ft_Y_19.AC4). */
  private fix: EditorFix | null = null;
  /** Whether this create opens the piece Fix just opened (its note is said once). */
  private fixFresh = false;
  /** The save in progress, if any: saves run in order (see `save`). */
  private saving: Promise<void> = Promise.resolve();
  private history!: History<EditorPiece>;
  /** The piece as it was last saved, to tell whether there are changes. */
  private saved: EditorPiece | null = null;
  private length: EditorLength = 'quarter';
  private selected: NoteRef | null = null;
  /**
   * The first note of a tie or slur waiting for its end note (core_09.AC13, AC30): the next note clicked is where it goes, a
   * tie when that is the same key right after, else a slur. Only one pick waits at a time.
   */
  private arcFrom: NoteRef | null = null;
  /** The note an octave line or a wedge starts on while its last note is asked for (core_09.AC110, AC111). */
  private lineFrom: { ref: NoteRef; kind: NoteLine } | null = null;
  /** The last pick preview laid out (d286): the piece it was made on, its target and the marks the click would add. */
  private previewCache: { piece: EditorPiece; key: string; marks: AddedMarks; gone: AddedMarks } | null = null;
  /** Where a menu item's preview is drawn while the pointer rests on it (d286). */
  private itemGhost: Phaser.GameObjects.Graphics | null = null;
  /** The loudness letters of that preview. */
  private itemGhostTexts: Phaser.GameObjects.Text[] = [];
  /** The words along the staff an item's preview shows (core_09.AC119). */
  private readonly wordGhosts: Phaser.GameObjects.Text[] = [];
  /** The repeat item's pick: waiting for the bar the repeat starts on, then for the bar it ends on. */
  private repeatPick: { startBar: number | null } | null = null;
  /** The accidental item (with the band): it shows the selected note's sharp, flat or natural. */
  private accidentalButton: PixelButton | null = null;
  /** The repeat item (with the band): lit while it asks for a bar. */
  private repeatButton: PixelButton | null = null;
  /** The note a pre-note pick is armed for (core_09.AC35, d121): the next pitch picked, on the staff or a key, is its grace. */
  private graceFor: NoteRef | null = null;
  /** The bars last copied with COPY; `pasteSelection` says where PASTE puts them. */
  private barClip: Clip | null = null;
  /** The bars picked (Shift + click, a drag), first to last, of both hands or of the one it names (ft_1_02g). */
  private barSel: BarSelection | null = null;
  /** Notes picked one by one or all alike (ft_1_02g): every tool changes them all. Never with `barSel`; `selected` is then none. */
  private picked: readonly NoteRef[] = [];
  /** The bar the last click started from: a paste with no selection goes before it. */
  private barAnchor: number | null = null;
  /** The notes just copied or pasted: while they are what is picked, the next paste goes on after them. */
  private freshNotes: readonly NoteRef[] = [];
  /** What was picked at each step of the history, so undo and redo give the pick back (ft_1_02g.AC4). */
  private pickAt = new WeakMap<EditorPiece, { pick: Part | null; clip: BarSelection | null }>();
  /** Notes copied, less than whole bars (ft_1_02g.AC6); the bars or the notes copied last are what a paste writes. */
  private noteClip: NoteClip | null = null;
  /** The hand of the staff that click was on: Shift + click from it to the other staff picks both (ft_1_02g.AC2). */
  private barHand: EditorHand | null = null;
  /** The bars the clip was copied or pasted to: while the selection stays on them, a paste goes after them. */
  private clipRange: BarSelection | null = null;
  private band: Phaser.GameObjects.Graphics | null = null;
  /** Where a left press started, for the lasso; null when no left button is down on the staff. */
  private lassoFrom: { x: number; y: number } | null = null;
  /** The place a left press went down on: let go there without a drag, it writes a note (ft_1_02d.AC50). */
  private clickPlace: Extract<Hit, { kind: 'place' }> | null = null;
  /** True once the press moved more than LASSO_START art pixels: it is a drag, not a click. */
  private lassoActive = false;
  private lassoBox: Phaser.GameObjects.Graphics | null = null;
  /** The drag-repeat handle is held (ft_1_02d.AC24): the bars it repeats and the copies the drag asks for so far. */
  private repeatDrag: { range: BarSelection; copies: number } | null = null;
  /** The note or place the pointer was last over on the staff, so the cursor follows only a move onto another (ft_1_02d.AC34). */
  private pointerAt: NoteRef | null = null;
  /** The bar the open bubble was opened on by a right click on a free place, or null (More, a note, the keys). */
  private bubbleBar: number | null = null;
  /** The hand of the staff the bubble was opened on (core_09.AC110). */
  private bubbleHand: EditorHand | null = null;
  /** The paste that warned it writes over notes (ft_1_02d.AC37): the same paste on the same piece and bars does it. */
  private pasteWarn: (PasteWarning & BarSelection & { notes?: readonly NoteRef[] }) | null = null;
  /** The column (bar, start and keys) whose chord was last named (ft_1_29 slice D), so the name is said once for it. */
  private namedColumn: string | null = null;
  /** The ghost copies of a drag-repeat, over the bars they will take. */
  private repeatGhost: Phaser.GameObjects.Graphics | null = null;
  /** The keyboard cursor (ft_1_02d.AC15): where Enter, the chord key and Shift + arrows act; null until a key or a left click sets it. */
  private keyCursor: KeyCursor | null = null;
  /** Kiur's tour of the keys runs over the screen (ft_1_33.AC3): the F1 panel is hidden under it. */
  private touring = false;
  private cursorMark: Phaser.GameObjects.Graphics | null = null;
  /** A menu opened by its key (ft_1_02d.AC19): a digit picks a choice; any other key takes `fallback` and then does its own work. */
  private keyMenu: { name: EditorKeyName; items: MenuItem[]; fallback: number } | null = null;
  private chart: Chart | null = null;
  private layout: StaffLayout | null = null;
  private staffView: StaffView | null = null;
  private staffTop = 0;
  /** The staff's left side on the screen: moved in from the screen's side so its sheet of parchment shows its torn sides (d119). */
  private staffLeft = 0;
  private staffHeight = 0;
  private ghost: Phaser.GameObjects.Graphics | null = null;
  /** The shadow notes: every place a note can go. */
  private shadows: Phaser.GameObjects.Graphics | null = null;
  /** The part of a bar the pointer's action would change. */
  private target: Phaser.GameObjects.Graphics | null = null;
  /** Writing notes or rests. */
  private entry: EntryMode = 'note';
  /** The page of lines on screen, and the bar whose page to show after the next edit. */
  private page = 0;
  private follow: number | null = null;
  private pageText: SceneText | null = null;
  private ghostLabel: Phaser.GameObjects.Text | null = null;
  private titleInput: HTMLInputElement | null = null;
  /** Save asked for a title (a new piece without a name of its own): Enter in the title field saves once it has one. */
  private titleAsked = false;
  /** `:wq` or `:x` (ft_1_02e.AC6): leave once the save is done, also when it first asks for the title. */
  private leaveAfterSave = false;
  /** Where a new piece goes was asked and answered (rule 17): it is asked once. */
  private whereChosen = false;
  /** Save found the title taken by another piece (ft_1_02a.AC15): the field stays ringed red until the title is changed. */
  private titleTaken = false;
  private player: ChartPlayer | null = null;
  private listenButton: PixelButton | null = null;
  /** The strip's Try it, Undo and Redo: greyed while they have nothing to act on (`syncStrip`). */
  private tryButton: PixelButton | null = null;
  private undoButton: PixelButton | null = null;
  private redoButton: PixelButton | null = null;
  /** The time panel is the new piece card (ft_1_02f.AC8): it was opened with a new piece, with its tick and its switch. */
  private newCard = false;
  /**
   * The A time (ft_1_02d.AC21): the first bar the parent writes sets the time. While true the piece is
   * written in 4/4 and no length is guessed; `meterAsk` is the time the piece maker asks to confirm, its panel open.
   */
  private meterAuto = false;
  /**
   * Whether the time was A (Auto) at each step of the history, so Undo and Redo bring it back with the step (ft_1_02d.AC21).
   * A step with no record (none is expected: every push records one) leaves the time as it is.
   */
  private autoAt = new WeakMap<EditorPiece, boolean>();
  /** The bars to fix at each step of the history (ft_Y_19.AC4): they follow their bars, and Undo and Redo bring them back. */
  private fixAt = new WeakMap<EditorPiece, readonly number[]>();
  private meterAsk: Beats | null = null;
  /**
   * A new time tried on a written piece (ft_1_02d.AC56): the piece it was tried on and the re-barred piece, shown on the staff
   * with what came through, until the tick takes it (one undo step) or Esc drops it. Any other change of the piece drops it.
   */
  private meterTry: (Rebarred & { base: EditorPiece }) | null = null;
  /** Esc closed the question on a full first bar: it asks again when a later bar is entered. */
  private meterDismissed = false;
  private message = '';
  private messageTimer: Phaser.Time.TimerEvent | null = null;
  private flashTimer: Phaser.Time.TimerEvent | null = null;
  /** The notes and rests written by playing keys. Its piece is the working piece (`this.piece`); while keys are held it is ahead of history. */
  private entryState!: EntryState;
  /** Which staff the played notes go on. Not saved: Auto each time the editor opens. */
  private staffMode: StaffMode = 'auto';
  /** A short tap writes an eighth note; kept on this device (ENTRY_PREFS_KEY). */
  private shortTapEighth = DEFAULT_ENTRY_PREFS.shortTapEighth;
  /** The keyboard cursor follows the pointer over the staff (ft_1_02d.AC34): off unless turned on, kept on this device. */
  private followOn = false;
  /** The vim keys (ft_1_02e): their state while they are on, null while off; on or off is kept on this device (ENTRY_PREFS_KEY). */
  private vim: VimState | null = null;
  /** In vim's insert mode, the note written last: ' and , move it an octave. */
  private vimLast: NoteRef | null = null;
  /** The vim mode line at the top left of the staff, drawn again with each key. */
  private vimText: SceneText | null = null;
  /** The dynamic mark of the selected note, cycled pp to ff then none (core_09.AC16). */
  private dynamicButton: PixelButton | null = null;
  /** With the band (ft_1_20): the notes' item, the Save button (its tooltip says which levels the piece fits) and the Kiur-less message bubble under the top strip. */
  private lengthItem: PixelButton | null = null;
  /** With the band: the rests' item beside the notes' one (two items, each scrolled like the other). */
  private saveButton: PixelButton | null = null;
  /** The time panel's three groups across the screen (art pixels), for the wheel over them. */
  /** The time panel's buttons: the time, the pick-up, the key and the tempo. */
  private timeButtons: Partial<Record<TimeGroup, PixelButton>> = {};
  private timeRing: Phaser.GameObjects.Graphics | null = null;
  private timeGroups: { line: 0 | 1; from: number; to: number; step: (direction: 1 | -1) => void }[] = [];
  /** With the band: the message in the strip at the foot (ft_1_02d.AC54), drawn once the strip is (`afterFrame`). */
  private messageBox: { image: PixelImage; text: SceneText; free: StripFree } | null = null;
  /** The message said last stood over the strip's buttons and was taken away (its time ran out, or a press or key came, ft_1_02d.AC54). */
  private messageDismissed = false;
  private messageCoverTimer: Phaser.Time.TimerEvent | null = null;
  /** The frame the last message was said in: the key or press that said it does not take it away. */
  private messageFrame = -1;
  /**
   * The panel open over the staff's foot (the start screen gone): the time, the pick-up and the tempo,
   * from a click on the time signature (or I). Closed by Esc or another click there. A click on a clef opens the circle of
   * fifths, which sets the key (ft_1_28 rule 8).
   */
  private panel: 'time' | null = null;
  /** The bar the open time panel sets the time from (core_09.AC109): 0 is the whole panel, a later bar the time alone. */
  private timeBar = 0;
  /** The time panel's keys: the group they act on and a tempo typed so far (ft_1_02d.AC21). */
  private timeKeys: TimePanelState = TIME_PANEL_START;
  /** Whether the page buttons over the staff were drawn (only while the piece has more than one page). */
  private pageButtonsDrawn = false;
  /** What a played key does, and the grid of a take (ft_1_02f.AC1, AC3), kept on this device. */
  private writeMode: WriteMode = 'step';
  private takeGrid: TakeGrid = 'eighth';
  /** The new piece card is asked on a new piece (ft_1_02f.AC8), kept on this device. */
  private askOnNew = true;
  /** The fewest bars the piece shows (ft_1_02a.AC18): one line, or a song's blank part as long as its song made it. */
  private barFloor(): number {
    return Math.max(BARS_MIN, this.partBars);
  }

  /** The piece as it is saved and tried (ft_1_02a.AC18): without its free bar and the empty bars before it. */
  private keptPiece(piece = this.piece): EditorPiece {
    return trimBars(piece, Math.max(1, this.partBars));
  }

  /** A song's blank part: the bars its song gave it, kept when it is saved (ft_1_02a.AC18); 0 for any other piece. */
  private partBars = 0;
  /** How loud the click is while a take runs, or off (ft_1_02f.AC9, AC14); off, the take still snaps to its tempo. Kept on this device. */
  private takeClick: ClickLevel | 'off' = 'loud';
  /** The tempo a take is played at, in percent of the piece's (ft_1_02f.AC12). Kept on this device. */
  private takePercent: TakePercent = 100;
  /** What the plain wheel changes on a note (ft_1_02d.AC60). Kept on this device. */
  private wheelChanges: WheelChanges = 'pitch';
  /**
   * The take being played (ft_1_02f): the piece before it, the bar it starts on, when its first bar line sounded and at what
   * tempo, the keys so far (each with its down and up tick) and the grid step last written, so the staff is drawn again only
   * when the take has moved on a step or a key changed.
   */
  /** The settings bar's write mode cell, the take's red dot on it, and how full it is drawn (null: no take). */
  private writeButton: PixelButton | null = null;
  private takeMark: Phaser.GameObjects.Graphics | null = null;
  private takeMarkShare: number | null = null;
  /** The pointer press (its down time) that ended a take: the strip's Stop it lands on starts nothing. */
  private takeEndedBy: number | null = null;
  private take: { base: EditorPiece; startBar: number; startMs: number; bpm: number; keys: TakeKey[]; step: number; changed: boolean; range: BarSelection | null } | null = null;
  /** The keys played on after bars played again ended by themselves: they start no new take until a beat of silence (ft_1_02f.AC13). */
  private playingOn: PlayingOn | null = null;
  /** The piece the staff was last drawn with, so live growth redraws it only when the piece changed. */
  private drawnPiece: EditorPiece | null = null;

  constructor() {
    super('editor');
  }

  /** `id` opens a saved own piece; nothing starts a new one; coming back from "Try it" continues where it was. */
  init(data: EditorData): void {
    const context = contextOf(this);
    const back = EditorScene.returning;
    EditorScene.returning = null;
    this.selected = null;
    this.picked = [];
    this.barHand = null;
    this.arcFrom = this.lineFrom = null;
    this.repeatPick = null;
    this.barSel = null;
    this.barAnchor = null;
    this.clipRange = null;
    this.lassoFrom = null;
    this.clickPlace = null;
    this.lassoActive = false;
    this.lassoBox = null;
    this.repeatDrag = null;
    this.namedColumn = null;
    this.repeatGhost = null;
    this.keyCursor = null;
    this.cursorMark = null;
    this.keyMenu = null;
    this.shortcutsShown = false;
    this.touring = false;
    this.graceFor = null;
    this.entry = 'note';
    this.meterAsk = null;
    this.meterDismissed = false;
    this.titleAsked = false;
    this.whereChosen = false;
    this.titleTaken = false;
    this.page = 0;
    this.follow = null;
    this.message = '';
    this.staffMode = 'auto';
    this.shortTapEighth = this.loadEntryPrefs();
    this.followOn = this.storedPrefs().followPointer === true;
    this.writeMode = writeModeOf(this.storedPrefs());
    this.takeGrid = takeGridOf(this.storedPrefs());
    this.askOnNew = this.storedPrefs().askOnNew !== false;
    this.takeClick = this.storedPrefs().takeClick === false ? 'off' : this.storedPrefs().takeClickLevel ?? 'loud';
    this.takePercent = this.storedPrefs().takePercent ?? 100;
    this.wheelChanges = this.storedPrefs().wheelChanges ?? 'pitch';
    this.playingOn = null;
    this.take = null;
    this.vim = this.loadVimPref() ? VIM_START : null;
    this.vimLast = null;
    if (back) {
      ({ id: this.id, song: this.song, history: this.history, saved: this.saved, length: this.length, meterAuto: this.meterAuto, fix: this.fix, partBars: this.partBars } = back);
      this.fixFresh = false;
      this.newCard = false;
      this.message = '';
      return;
    }
    const record = data.id ? context.ownPieces.get(data.id) : null;
    this.id = record?.id ?? null;
    this.song = data.song ?? null;
    this.fix = data.fix && record ? data.fix : null;
    this.fixFresh = this.fix !== null;
    // the first bar to fix is on the page shown (the bars are numbered from 1, the piece maker's from 0)
    const first = this.fix?.bars[0];
    if (first !== undefined) this.follow = first - 1;
    // always both staves; an own piece saved for one hand opens with its notes on that hand's staff
    // the bars follow the writing (ft_1_02a.AC18): a piece opens with one free bar after its last written one
    this.partBars = 0;
    const opened = record ? keptPiece(onBothStaves(record.piece)) : null;
    this.saved = opened;
    const blank = data.song ? this.blankPiece(data.song) : null;
    this.history = startHistory(opened ?? keptPiece(blank ?? emptyPiece({ title: t('editor.untitled'), hands: 'both', beats: 4, bars: BARS_MIN }), this.barFloor()));
    this.length = 'quarter';
    this.meterAuto = false;
    this.autoAt.set(this.history.present, false);
    // a new piece asks its title, time, key and tempo at once (ft_1_02f.AC8): the time panel is open and the title typed
    this.newCard = this.askOnNew && contextOf(this).flags.newPieceCard !== false && !record && !data.song;
    this.panel = this.newCard ? 'time' : null;
    this.timeBar = 0;
    this.timeKeys = TIME_PANEL_START;
  }

  override create(): void {
    const context = contextOf(this);
    this.entryState = startEntry(this.history.present);
    this.player = new ChartPlayer(context.audio.piano, context.audio.clock);
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      this.followPointer(p);
      this.hover(p);
      this.dragLasso(p);
      this.dragRepeat(p);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.endPointerDrag(p));
    // a release off the canvas comes as pointerupoutside: it ends the lasso too, so no half lasso waits for the next click
    this.input.on('pointerupoutside', (p: Phaser.Input.Pointer) => this.endPointerDrag(p));
    // the middle button places notes: Chrome would start its autoscroll on it, so the canvas keeps its mousedown
    // (not its pointerdown: that would stop the mousedown Phaser reads)
    const noAutoscroll = (e: MouseEvent) => {
      if (e.button === 1) e.preventDefault();
    };
    const canvas = this.game.canvas;
    for (const type of ['mousedown', 'auxclick'] as const) canvas.addEventListener(type, noAutoscroll as EventListener);
    this.events.once('shutdown', () => {
      for (const type of ['mousedown', 'auxclick'] as const) canvas.removeEventListener(type, noAutoscroll as EventListener);
    });
    // off the canvas (into the toolbar): no shadow note or highlighted chord stays behind
    this.input.on('gameout', () => {
      this.ghost?.clear();
      this.ghostLabel?.setVisible(false);
      this.drawTarget(null);
    });
    // a message over the strip's buttons goes at any press or key (ft_1_02d.AC54)
    this.input.on('pointerdown', () => this.dismissCoveringMessage(true));
    this.onWindowKey(() => this.dismissCoveringMessage(true));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      // a press ends a take first and does only that (ft_1_02f.AC6): the button under it (Stop) acts on nothing more
      this.takeEndedBy = this.take ? p.downTime : null;
      this.stopTake();
      // Phaser keeps a click on the canvas from moving the focus, so a click anywhere ends typing the title
      this.titleInput?.blur();
      // a press while a menu is open only closes the menu
      // with the band, a press on a button or the open time panel over the staff is theirs, not the staff's
      // an armed pre-note takes the click's pitch first (core_09.AC35)
      if (!this.menuOpen && !this.overStaffControls(p) && !this.graceClick(p)) this.press(p);
    });
    this.input.on('wheel', (p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      // the wheel ends a take and does only that (ft_1_02f.AC6)
      if (this.take) return this.stopTake();
      this.wheel(p, dy);
    });
    // The editor's keys are read before the computer-keyboard piano (which treats 2 as a black key and marks the event
    // handled, so Phaser would never see it), and a key the editor uses is kept from playing a note too.
    this.onWindowKey((e) => this.key(e));
    // the notes written by playing: any keyboard (EZ-220, on-screen, computer) comes through here, and the scene only forwards it
    this.events.once('shutdown', context.keyboard.onNote((event) => this.played(event)));
    // every key writes, so the notes are called and shown as on a screen that plays (ft_1_90 rule 11)
    this.pianoBar = null;
    this.playsPiano({
      when: () => this.take === null,
      held: () => {
        // a new piece's title has the typing from the start: the card's own things come first, and the title is one of them
        if (!this.pianoTitles && !this.titleAsked) this.titleInput?.blur();
        this.pianoTitles = false;
        this.flushEntry();
        if (this.player?.isPlaying) this.listen();
      },
      back: () => { this.pianoBar = null; },
      asks: () => {
        // a press went through with the title being written: it still is
        this.pianoTitles = this.pianoWrites;
        return this.pianoAsks();
      },
    });
    // the new piece card starts on its title (ft_1_02f.AC8)
    if (this.newCard) this.time.delayedCall(0, () => this.askTitleOnCard());
    // the spacebar is a rest while held: its release is read here, its press in `key`
    const released = (e: KeyboardEvent) => {
      if (e.code === 'Space') this.keyUp('space', this.nowMs());
      if (e.key === 'Alt' && this.scene.isActive()) e.preventDefault();
    };
    window.addEventListener('keyup', released, true);
    this.events.once('shutdown', () => window.removeEventListener('keyup', released, true));
    // closing or reloading the tab with unsaved work: the browser asks first (ft_1_02a.AC16)
    const unload = (e: BeforeUnloadEvent) => {
      if (!this.dirty()) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', unload);
    this.events.once('shutdown', () => window.removeEventListener('beforeunload', unload));
    this.events.once('shutdown', () => {
      if (this.take) {
        this.take = null;
        context.audio.metronome.stop();
      }
      this.player?.stop();
      this.removeTitleInput();
      this.photo?.destroy();
      this.photo = null;
      this.photoTool?.destroy();
      this.photoTool = null;
    });
    super.create();
    this.startPhoto();
  }

  /**
   * The photo import's start (ft_Y_04 slice 4): ask whether the server here reads photos, lay the photo of this piece
   * behind the staff if it has one, and say what a photo import just left to fill by hand.
   */
  private startPhoto(): void {
    const note = EditorScene.photoNote;
    EditorScene.photoNote = null;
    if (note) this.say(note, MESSAGE_MS * 4);
    if (this.fixFresh && this.fix) {
      this.fixFresh = false;
      this.say(this.fix.bars.length === 0 ? t('editor.photo.done') : t('editor.fix.note', { bars: this.fix.bars.join(', ') }), MESSAGE_MS * 4);
    }
    void photoServer().then((answer) => (this.photoReady = answer.ok));
    // every create starts its own listeners and takes them away on shutdown: the scene's emitter outlives a restart
    const redraw = () => this.drawPhoto();
    // a screen over the piece maker (the circle of fifths, a menu scene) pauses it: the photo goes with the staff
    const hide = () => this.photo?.setVisible(false);
    window.addEventListener('resize', redraw);
    this.events.on('pause', hide);
    this.events.on('resume', redraw);
    const token = (this.photoToken += 1);
    this.events.once('shutdown', () => {
      window.removeEventListener('resize', redraw);
      this.events.off('pause', hide);
      this.events.off('resume', redraw);
    });
    const id = this.id;
    if (!id) return;
    void PhotoOverlay.load(id, DEFAULT_THEME.cursor).then((photo) => {
      if (!photo) return;
      // a load that a newer create (a restart, the return from Try it) has overtaken is dropped
      if (token !== this.photoToken || !this.scene.isActive() || this.id !== id) return photo.destroy();
      this.photo?.destroy();
      this.photo = photo;
      this.drawPhoto();
    });
  }

  /** The photo behind the bars of the page shown. */
  private drawPhoto(): void {
    if (!this.photo || !this.layout) return;
    const hand = this.piece.notes.length > 0 && this.piece.notes.every((n) => n.hand === 'LH') ? 'LH' : 'RH';
    this.photo.draw(this.layout, { page: this.page, hand, origin: { x: this.staffLeft, y: this.staffTop }, gameCanvas: this.game.canvas, gameWidth: this.scale.width });
    // the photo lies over the canvas: a drop-down menu or the time panel drawn over the staff would be under it
    this.photo.setVisible(!this.menuOpen && this.panel === null && !this.scene.isPaused());
  }

  protected override openMenu(...args: Parameters<PixelScene['openMenu']>): void {
    super.openMenu(...args);
    this.photo?.setVisible(false);
  }

  /** B after a Fix (ft_Y_19.AC4): the cursor to the next bar the reading left to fix, round to the first. */
  private nextFix(): void {
    const bars = this.fix?.bars ?? [];
    // the bar the cursor is on (numbered from 1), or before the first bar of the page shown
    const at = this.keyCursor ? this.keyCursor.bar + 1 : this.layout ? firstBarOfPage(this.layout, this.page) : 0;
    const next = nextFixBar(bars.filter((b) => b <= this.piece.bars), at);
    if (next === null) return this.say(t('editor.fix.none'), MESSAGE_MS);
    this.setKeyCursor({ ...(this.keyCursor ?? startKeyCursor(this.piece)), bar: next - 1, start: 0 }, true);
    this.say(t('editor.fix.next', { bar: next }), MESSAGE_MS);
  }

  /** G shows or hides the photo; comma and full stop move it a bar back or on against the piece's bars. */
  private photoKey(action: 'toggle' | -1 | 1): void {
    const photo = this.photo;
    if (!photo) return this.say(t('editor.photo.none'), MESSAGE_MS);
    if (action === 'toggle') photo.shown = !photo.shown;
    else photo.shift = Math.max(-photo.bars, Math.min(photo.bars, photo.shift + action));
    this.drawPhoto();
    if (action !== 'toggle') this.say(t('editor.photo.shift', { shift: photo.shift > 0 ? `+${photo.shift}` : String(photo.shift) }), MESSAGE_MS);
  }

  /** The piece `fingerLevel` last worked out a level for, and that level. */
  private fingerLevelOf: { piece: EditorPiece; level: LevelDefinition } | null = null;

  /** The piece as written now: the working piece of the entry state (history only lags behind while keys are held). */
  private get piece(): EditorPiece {
    return this.entryState.piece;
  }

  protected override clear(): void {
    this.lengthItem = null;
    this.writeButton = null;
    this.takeMark = null;
    this.takeMarkShare = null;
    this.saveButton = null;
    this.timeButtons = {};
    this.timeRing = null;
    this.timeGroups = [];
    this.messageBox = null;
    this.dynamicButton = null;
    this.accidentalButton = null;
    this.repeatButton = null;
    this.drawnPiece = null;
    this.staffView?.destroy();
    this.staffView = null;
    this.ghost?.destroy();
    this.ghost = null;
    this.ghostLabel?.destroy();
    this.ghostLabel = null;
    for (const text of this.wordGhosts.splice(0)) text.destroy();
    this.itemGhost?.destroy();
    this.itemGhost = null;
    this.itemGhostTexts = [];
    this.shadows?.destroy();
    this.shadows = null;
    this.target?.destroy();
    this.target = null;
    this.cursorMark?.destroy();
    this.cursorMark = null;
    this.pageText = null;
    this.listenButton = null;
    this.tryButton = null;
    this.undoButton = null;
    this.redoButton = null;
    this.removeTitleInput();
  }

  // ------------------------------------------------------------------------------------------------------------ input

  /**
   * What is under `p` on the staff. `near` (the plain left click, the hover, the wheel and the bubble) takes a click a step
   * off a note head as the note, so a near miss never writes beside it (ft_1_02d.AC58); `exact` (the middle button,
   * Alt + left, the picks) is the head itself, so a second can be written there (ft_1_02d.AC51).
   */
  private hit(p: { x: number; y: number }, reach: HitReach = 'exact'): Hit | null {
    if (!this.layout || !this.chart) return null;
    const y = p.y - this.staffTop;
    if (y < 0 || y > this.staffHeight) return null;
    return hitTest(this.layout, this.chart, { x: p.x - this.staffLeft, y }, this.page, reach);
  }

  private handOf(trackId: string): EditorHand {
    return trackId === 'lh' ? 'LH' : 'RH';
  }

  private refOf(noteIndex: number): NoteRef | null {
    const note = this.chart?.notes[noteIndex];
    if (!note || !this.chart) return null;
    const bar = this.chart.bars[note.bar]!;
    return { hand: this.handOf(note.track), bar: note.bar, start: note.tick - bar.startTick, step: note.spelling.step, octave: note.spelling.octave };
  }

  /**
   * With the switch on, the keyboard cursor follows the pointer over the staff (ft_1_02d.AC34): on a note it goes there and selects it, on a
   * free place the cursor and the next played key go there. Only a move of the pointer moves it, so the keys still move the
   * cursor away; it stays put while a button is held (a lasso, a drag), something is picked (ft_1_02g), a menu is open, a pick waits or the time is asked.
   */
  private followPointer(p: Phaser.Input.Pointer): void {
    if (!this.followOn || p.isDown || this.pick() || this.menuOpen || this.meterModal() || this.pickWaits() || this.graceFor || this.repeatPick || this.repeatDrag || this.overStaffControls(p)) return;
    const hit = this.hit(p, 'near');
    const c = hit?.kind === 'note' ? this.refOf(hit.noteIndex) : hit?.kind === 'place' ? this.cursorAtHit(hit) : null;
    // only a move onto another note or place counts: a jitter of the hand on the same one leaves an arrow key's move alone
    const last = this.pointerAt;
    this.pointerAt = c;
    if (!c || (last && sameRef(c, last)) || (this.keyCursor && sameRef(c, this.keyCursor))) return;
    this.keyCursor = c;
    this.barAnchor = c.bar;
    this.barHand = c.hand;
    const on = findNote(this.piece, c) ? c : null;
    if (!on) this.entryState = moveCursor(this.entryState, c.hand, c.bar, c.start);
    if ((on === null && this.selected === null) || (on && this.selected && sameRef(on, this.selected))) return this.drawKeyCursor();
    this.selected = on;
    this.refreshStaff();
  }

  private hover(p: Phaser.Input.Pointer): void {
    // an open menu covers the staff: no shadow note under it; a tried time (ft_1_02d.AC56) is only looked at
    // while a pick waits, the click under the pointer makes the pick's mark, not a note: that mark is what shows (d286)
    const picking = this.pickWaits() || this.graceFor !== null || this.repeatPick !== null;
    // Alt held aims exactly as Alt + left click does, so the shadow shows the second it would write (ft_1_02d.AC58)
    const exact = picking || !!(p.event as MouseEvent | undefined)?.altKey;
    const hit = this.menuOpen || this.meterTry ? null : this.hit(p, exact ? 'exact' : 'near');
    this.ghost?.clear();
    this.ghostLabel?.setVisible(false);
    this.drawTarget(picking ? null : this.targetAt(hit));
    if (picking) return this.previewPick(p, hit);
    if (hit?.kind === 'key') return this.showKeyName(hit.system, hit.bar, hit.inside ? hit.bar : undefined);
    // over a note, or a step off it, a ring round its head: a click there selects it and writes nothing (ft_1_02d.AC58)
    if (hit?.kind === 'note' && this.layout && this.ghost) {
      const head = this.layout.notes.find((n) => n.index === hit.noteIndex);
      if (head) this.ghost.lineStyle(Math.max(2, this.px.scale / 2), DEFAULT_THEME.cursor, 0.9).strokeEllipse(head.x, this.staffTop + head.y, 4 * head.headRx, 2.6 * head.headRy);
      return;
    }
    if (!hit || hit.kind !== 'place' || !this.layout || !this.chart || !this.ghost || !this.ghostLabel) return;
    const at = pointOf(this.layout, this.chart, hit)!;
    const S = this.layout.staffSpace;
    this.ghost.fillStyle(DEFAULT_THEME.cursor, 0.35).fillEllipse(at.x, this.staffTop + at.y, 1.3 * S, S);
    this.ghostLabel.setText(this.entry === 'rest' ? t('editor.entry.rest') : `${hit.step}${hit.octave}`).setPosition(this.staffLeft + at.x, this.staffTop + at.y - 1.6 * S).setVisible(true);
  }

  /**
   * The result of the click a waiting pick would take, drawn faint over the staff before the click (d286): a tie or slur from
   * its first note to the note under the pointer, or to the pointer itself while it is on no note it can end on
   * (ft_1_02d.AC25); the pre-note at the pointed pitch (ft_1_02d.AC26); the repeat's bars and signs (ft_1_02d.AC27).
   */
  private previewPick(p: Phaser.Input.Pointer, hit: Hit | null): void {
    if (!this.ghost || !this.layout || this.menuOpen) return;
    if (this.arcFrom) this.previewArc(this.ghost, this.layout, this.arcFrom, p, hit);
    else if (this.lineFrom) this.previewLine(this.ghost, this.layout, this.lineFrom, hit);
    else if (this.graceFor) this.previewGrace(this.ghost, this.layout, this.graceFor, hit);
    else if (this.repeatPick) this.previewRepeat(this.ghost, this.layout, this.repeatPick.startBar, this.repeatBarAt(p));
  }

  /** The pick's mark to the note the arrows brought the cursor to, as for the pointer on it; none on an empty place. */
  private previewPickAtCursor(): void {
    if (!this.pickWaits() || !this.keyCursor) return;
    this.ghost?.clear();
    const end = this.pickNoteAt(this.keyCursor);
    if (end) this.previewPick(this.input.activePointer, { kind: 'note', noteIndex: this.indexOf(end) });
  }

  /** The note a pick ends on at the cursor: the arrows keep the cursor's own height, so it is the note of that beat nearest to it. */
  private pickNoteAt(c: KeyCursor): NoteRef | null {
    const away = (n: NoteRef) => Math.abs(midiOf(n.step, n.octave) - midiOf(c.step, c.octave));
    const chord = this.piece.notes.filter((n) => n.hand === c.hand && n.bar === c.bar && n.start === c.start);
    return chord.length > 0 ? chord.reduce((a, b) => (away(b) < away(a) ? b : a)) : null;
  }

  /** A waiting tie or slur (ft_1_02d.AC25): its first note ringed, and the curve to the note under the pointer or to the pointer. */
  private previewArc(g: Phaser.GameObjects.Graphics, layout: StaffLayout, fromRef: NoteRef, p: Phaser.Input.Pointer, hit: Hit | null): void {
    const S = layout.staffSpace;
    const ink = DEFAULT_THEME.cursor;
    const onPage = (system: number) => layout.systems[system]?.page === this.page;
    const from = layout.notes.find((n) => n.index === this.indexOf(fromRef));
    if (!from || !onPage(from.system)) return;
    const into = hit?.kind === 'note' ? this.refOf(hit.noteIndex) : null;
    const marks = into ? this.marksOf(`arc:${hit?.kind === 'note' ? hit.noteIndex : ''}`, () => arcInto(this.piece, fromRef, into)) : null;
    const arcs = marks ? [...marks.ties.filter((m) => onPage(m.system)).map(tiePoints), ...marks.slurs.filter((m) => onPage(m.system)).map(slurPoints)] : [];
    // the first note is ringed, so the author sees which note the curve leaves
    g.lineStyle(Math.max(1, S * 0.12), ink, 0.9).strokeEllipse(from.x, this.staffTop + from.y, from.headRx * 2 + S * 0.6, from.headRy * 2 + S * 0.6);
    if (arcs.length > 0) {
      for (const arc of arcs) strokePolyline(g.lineStyle(Math.max(2, S * 0.16), ink, 0.85), arc.map((pt) => ({ x: pt.x, y: this.staffTop + pt.y })));
      return;
    }
    // on no note it can end on: a thin curve follows the pointer; the slur's side is away from the stem
    const up = !(from.stem?.up ?? true);
    const start = { x: from.x, y: this.staffTop + from.y + (up ? -1 : 1) * from.headRy };
    const end = { x: p.x - this.staffLeft, y: p.y };
    strokePolyline(g.lineStyle(Math.max(2, S * 0.12), ink, 0.7), pendingArc(start, end, up, S * 2));
  }

  /** A waiting octave line or wedge (core_09.AC110, AC111): its first note ringed, and the line to the note under the pointer. */
  private previewLine(g: Phaser.GameObjects.Graphics, layout: StaffLayout, { ref, kind }: { ref: NoteRef; kind: NoteLine }, hit: Hit | null): void {
    const S = layout.staffSpace, from = layout.notes.find((n) => n.index === this.indexOf(ref));
    if (from && layout.systems[from.system]?.page === this.page) g.lineStyle(Math.max(1, S * 0.12), DEFAULT_THEME.cursor, 0.9).strokeEllipse(from.x, this.staffTop + from.y, from.headRx * 2 + S * 0.6, from.headRy * 2 + S * 0.6);
    // off a note a click only ends the pick, so no line is shown there
    const into = hit?.kind === 'note' ? this.refOf(hit.noteIndex) : null;
    if (into && hit?.kind === 'note') this.drawEdit(g, layout, `line:${kind}:${hit.noteIndex}`, () => lineInto(this.piece, ref, into, kind));
  }

  /** A waiting pre-note (ft_1_02d.AC26): the small head the click would write, at the pitch under the pointer. */
  private previewGrace(g: Phaser.GameObjects.Graphics, layout: StaffLayout, graceRef: NoteRef, hit: Hit | null): void {
    const S = layout.staffSpace;
    const ink = DEFAULT_THEME.cursor;
    const pitch = this.graceAt(hit, graceRef);
    if (!pitch) return;
    for (const grace of this.marksOf(`grace:${pitch.step}${pitch.octave}`, () => graceFromPlace(this.piece, graceRef, pitch.step, pitch.octave)).graces) {
      if (layout.systems[grace.system]?.page !== this.page) continue;
      g.fillStyle(ink, 0.7).fillEllipse(grace.x, this.staffTop + grace.y, grace.headRx * 2, grace.headRy * 2);
      g.lineStyle(Math.max(1, S * 0.1), ink, 0.7).lineBetween(grace.stem.x, this.staffTop + grace.stem.y1, grace.stem.x, this.staffTop + grace.stem.y2);
      for (const ledger of grace.ledgerLines) g.lineBetween(ledger.x1, this.staffTop + ledger.y, ledger.x2, this.staffTop + ledger.y);
    }
  }

  /** The key's name (C, Em) over the key signature while the pointer is on it (ft_1_02d.AC32). */
  private showKeyName(system: number, bar: number, inBar?: number): void {
    const spot = this.layout ? keyNameSpot(this.layout, system, inBar) : null;
    if (!spot || !this.ghostLabel || this.layout?.systems[system]?.page !== this.page) return;
    const { fifths, mode } = keyAtBar(this.piece, bar);
    const name = keyName(fifths, mode, contextOf(this).profiles.noteNaming);
    this.ghostLabel.setText(name).setPosition(this.staffLeft + spot.x, this.staffTop + spot.y).setVisible(true);
  }

  /** The repeat item asking for its bars (ft_1_02d.AC27): the bars lit and the two signs where the click would put them. */
  private previewRepeat(g: Phaser.GameObjects.Graphics, layout: StaffLayout, startBar: number | null, bar: number | null): void {
    const S = layout.staffSpace;
    const ink = DEFAULT_THEME.cursor;
    if (bar === null) return;
    const { boxes, signs } = repeatPreview(layout, startBar, bar, this.page);
    for (const box of boxes) g.fillStyle(ink, 0.14).fillRect(box.x1, this.staffTop + box.y1, box.x2 - box.x1, box.y2 - box.y1);
    // the thick bar and its two dots of each sign, the dots on the side of the repeated bars
    for (const sign of signs) {
      const x = sign.side === 'start' ? sign.x + S * 0.25 : sign.x - S * 0.25;
      const mid = this.staffTop + (sign.y1 + sign.y2) / 2;
      const dx = (sign.side === 'start' ? 1 : -1) * S * 0.8;
      g.fillStyle(ink, 0.8).fillRect(x - S * 0.25, this.staffTop + sign.y1, S * 0.5, sign.y2 - sign.y1);
      g.fillCircle(x + dx, mid - S * 0.5, S * 0.22).fillCircle(x + dx, mid + S * 0.5, S * 0.22);
    }
  }

  /** The bar the repeat item's next click goes to: the one at the bar line nearest the pointer (ft_1_02d.AC31). */
  private repeatBarAt(p: Phaser.Input.Pointer): number | null {
    if (!this.layout || !this.repeatPick) return null;
    const y = p.y - this.staffTop;
    if (y < 0 || y > this.staffHeight) return null;
    return snapBar(this.layout, this.page, { x: p.x - this.staffLeft, y }, this.repeatPick.startBar === null ? 'start' : 'end');
  }

  /** The ties, slurs and fingers an edit would add, faint in the cursor's blue on the page shown (d286). */
  private drawMarks(g: Phaser.GameObjects.Graphics, layout: StaffLayout, marks: AddedMarks, ink: number = DEFAULT_THEME.cursor): void {
    const S = layout.staffSpace;
    const onPage = (system: number) => layout.systems[system]?.page === this.page;
    const arcs = [...marks.ties.filter((m) => onPage(m.system)).map(tiePoints), ...marks.slurs.filter((m) => onPage(m.system)).map(slurPoints)];
    for (const arc of arcs) strokePolyline(g.lineStyle(Math.max(2, S * 0.16), ink, 0.85), arc.map((pt) => ({ x: pt.x, y: this.staffTop + pt.y })));
    for (const o of marks.octaves) {
      if (!onPage(o.system)) continue;
      const y = this.staffTop + o.y, dot = Math.max(1, S * 0.24);
      [...o.number].forEach((c, k) => (DIGITS[c] ?? []).forEach((row, ry) => [...row].forEach((on, rx) => {
        if (on === '#') g.fillStyle(ink, 0.85).fillRect(o.x + (rx + 4 * k) * dot, y + (ry - 2.5) * dot, dot, dot);
      })));
      g.lineStyle(Math.max(2, S * 0.14), ink, 0.85);
      for (let x = o.x2; x > o.x1; x -= 1.15 * S) g.lineBetween(Math.max(o.x1, x - 0.7 * S), y, x, y);
      g.lineBetween(o.x2, y, o.x2, this.staffTop + o.hook);
    }
    for (const pin of marks.hairpins) if (onPage(pin.system)) drawHairpin(g, { ...pin, y: this.staffTop + pin.y }, S, ink, 0.85);
    for (const mark of marks.articulations) if (onPage(mark.system)) drawArticulation(g, { ...mark, y: this.staffTop + mark.y }, S, ink, 0.85);
    for (const sign of marks.signs) if (onPage(sign.system)) drawAccidental(g, sign.alter, sign.x, this.staffTop + sign.y, S, ink, 1, 0.85);
    // letters and numbers are text, as on the staff; only the layer of the menus' previews takes them away again
    if (g !== this.itemGhost) return;
    const write = (system: number, x: number, y: number, text: string, fontStyle: string) => {
      if (onPage(system)) this.itemGhostTexts.push(this.add.text(this.staffLeft + x, this.staffTop + y, text, { fontFamily: STAFF_FONT, fontStyle, fontSize: `${Math.round(S * 1.1)}px`, color: hexCss(ink) }).setOrigin(0.5).setAlpha(0.85).setDepth(10));
    };
    for (const d of marks.dynamics) write(d.system, d.x, d.y, d.text, 'bold italic');
    for (const f of marks.fingers) write(f.system, f.x, f.y, String(f.finger), 'bold');
  }

  /**
   * The preview of a menu item that acts at once (d286): while the pointer rests on it, what it would add is drawn faint on
   * the staff; it goes when the pointer leaves or the menu closes.
   */
  private itemPreview(key: string, edit: () => Edit): (on: boolean) => void {
    return (on) => {
      const g = this.itemGhostGraphics();
      g.clear();
      if (on && this.layout) this.drawEdit(g, this.layout, key, edit);
    };
  }

  /**
   * A sign or a finger on every note picked (ft_1_02g.AC16): faint beside each head it changes, red what it takes the place of,
   * and ringed red the notes that refuse it or lose their tie or slur.
   */
  private notesPreview(edit: () => Edit | NotesEdit): (on: boolean) => void {
    return (on) => {
      const g = this.itemGhostGraphics();
      g.clear();
      if (!on || !this.layout) return;
      const made = edit(), notes = this.toolNotes();
      if (!made.ok) return this.ringNotes(g, this.layout, 'at' in made ? made.at : notes, DEFAULT_THEME.wrong);
      this.drawNoteMarks(g, this.layout, made.piece);
      this.ringNotes(g, this.layout, curvesLost(this.piece, made.piece), DEFAULT_THEME.wrong);
    };
  }

  /** The signs, fingers and loudness marks `after` has on the notes, blue, and red those it takes the place of. */
  private drawNoteMarks(g: Phaser.GameObjects.Graphics, layout: StaffLayout, after: EditorPiece): void {
    const { added, gone } = noteMarks(layout, editorStaff(after, toChart(after, { id: this.id ?? DRAFT_ID }), this.staffViewport()));
    this.drawMarks(g, layout, gone, DEFAULT_THEME.wrong);
    this.drawMarks(g, layout, added);
  }

  /**
   * The preview of an item that takes curves away (ft_1_02d.AC57, d286): while the pointer rests on it, the ties and slurs
   * it would take away are drawn over in red.
   */
  private removalPreview(edit: () => Edit): (on: boolean) => void {
    return (on) => {
      const g = this.itemGhostGraphics();
      g.clear();
      const made = on ? edit() : null;
      if (!made?.ok || !this.layout) return;
      const after = editorStaff(made.piece, toChart(made.piece, { id: this.id ?? DRAFT_ID }), this.staffViewport());
      this.drawMarks(g, this.layout, addedMarks(after, this.layout, this.layout), DEFAULT_THEME.wrong);
    };
  }

  /** PASTE x1, x2 or x4 (ft_1_02d.AC28): the bars the pastes would take, outlined like the drag-repeat's ghost bars. */
  private pastePreview(times: 1 | 2 | 4): (on: boolean) => void {
    return (on) => {
      const g = this.itemGhostGraphics();
      g.clear();
      if (this.noteClip) {
        const made = on ? this.notePlan() : null;
        if (made?.ok && this.layout) this.ringNotes(g, this.layout, made.notes, made.over.length > 0 ? DEFAULT_THEME.wrong : DEFAULT_THEME.cursor);
        return;
      }
      const plan = on ? this.pastePlan(times) : null;
      if (!plan?.span || !this.layout) return;
      const S = this.layout.staffSpace;
      // bars whose notes the paste would replace are shown in red (ft_1_02d.AC37)
      const ink = plan.over > 0 ? DEFAULT_THEME.wrong : DEFAULT_THEME.cursor;
      const boxes = pickBoxes(this.layout, plan.span);
      for (const box of boxes) {
        if (box.page !== this.page) continue;
        g.fillStyle(ink, 0.12).fillRect(box.x1, this.staffTop + box.y1, box.x2 - box.x1, box.y2 - box.y1);
        g.lineStyle(1, ink, 0.7).strokeRect(box.x1, this.staffTop + box.y1, box.x2 - box.x1, box.y2 - box.y1);
      }
      // where they go in: a thick line at the left of the first
      const first = boxes[0];
      if (first?.page === this.page) g.fillStyle(ink, 0.9).fillRect(first.x1 - S * 0.2, this.staffTop + first.y1, S * 0.4, first.y2 - first.y1);
    };
  }

  /** Bars `from` to `to` shaded red while the pointer rests on an option that takes them away ("remove repeat", d286). */
  private barsPreview(from: number, to: number, ink: number = DEFAULT_THEME.wrong): (on: boolean) => void {
    return (on) => {
      const g = this.itemGhostGraphics();
      g.clear();
      if (!on || !this.layout) return;
      for (const box of barBoxes(this.layout, { from, to })) {
        if (box.page !== this.page) continue;
        g.fillStyle(ink, 0.12).fillRect(box.x1, this.staffTop + box.y1, box.x2 - box.x1, box.y2 - box.y1);
        g.lineStyle(1, ink, 0.7).strokeRect(box.x1, this.staffTop + box.y1, box.x2 - box.x1, box.y2 - box.y1);
      }
    };
  }

  /** The layer a menu item's preview is drawn on, over the staff and under the menu. */
  private itemGhostGraphics(): Phaser.GameObjects.Graphics {
    for (const text of this.itemGhostTexts) text.destroy();
    this.itemGhostTexts = [];
    if (!this.itemGhost?.scene) this.itemGhost = this.add.graphics().setDepth(10);
    return this.itemGhost.setX(this.staffLeft);
  }

  /**
   * The marks an edit would add to the staff as it is drawn now (none when it is refused), laid out once per target: kept
   * while the pointer stays on the same note or pitch and the piece is unchanged, so a moving pointer lays out nothing.
   */
  private marksOf(key: string, edit: () => Edit): AddedMarks {
    if (this.previewCache?.piece === this.piece && this.previewCache.key === key) return this.previewCache.marks;
    const made = edit();
    const after = made.ok && this.layout ? editorStaff(made.piece, toChart(made.piece, { id: this.id ?? DRAFT_ID }), this.staffViewport()) : null;
    const marks = after ? addedMarks(this.layout!, after) : NO_MARKS;
    this.previewCache = { piece: this.piece, key, marks, gone: after ? replacedMarks(this.layout!, after) : NO_MARKS };
    return marks;
  }

  /** What an edit writes in the cursor's blue, and in red the wedge or mark that gives way to it (core_09.AC111, AC112). */
  private drawEdit(g: Phaser.GameObjects.Graphics, layout: StaffLayout, key: string, edit: () => Edit): void {
    const marks = this.marksOf(key, edit);
    this.drawMarks(g, layout, this.previewCache!.gone, DEFAULT_THEME.wrong);
    this.drawMarks(g, layout, marks);
  }

  /** What an action at `hit` changes: the chord under it or in its column, a placed rest, or the room a new note takes. */
  private targetAt(hit: Hit | null): ActionTarget | null {
    if (hit?.kind === 'note') {
      const ref = this.refOf(hit.noteIndex);
      return ref ? targetOf(this.piece, ref, this.length, this.entry) : null;
    }
    return hit?.kind === 'place' ? targetOf(this.piece, hit, this.length, this.entry) : null;
  }

  /** A soft box over the part of the bar the pointer's action would change, on its hand's staff. */
  private drawTarget(target: ActionTarget | null): void {
    this.target?.clear();
    const box = target && this.layout ? targetBox(this.layout, target) : null;
    if (!box || !this.target || box.page !== this.page) return;
    const y = this.staffTop + box.y1;
    this.target.fillStyle(DEFAULT_THEME.cursor, 0.12).fillRect(box.x1, y, box.x2 - box.x1, box.y2 - box.y1);
    this.target.lineStyle(1, DEFAULT_THEME.cursor, 0.5).strokeRect(box.x1, y, box.x2 - box.x1, box.y2 - box.y1);
  }

  /**
   * A press on the staff: the middle button (or Alt + left) places and changes notes; a left click on an empty place
   * writes a note there once it is let go without a drag (ft_1_02d.AC50), on a note it selects it; Shift + left extends
   * the bar selection, a left drag is the lasso; the right button opens the bubble.
   */
  private press(p: Phaser.Input.Pointer): void {
    const event = p.event as MouseEvent | undefined;
    const action = mouseAction({ button: event?.button ?? p.button, altKey: !!event?.altKey, shiftKey: !!event?.shiftKey });
    // every press starts afresh; only a left press on the staff can become a lasso
    this.endLassoState();
    if (action === 'select' && this.grabRepeatHandle(p)) return;
    // a plain left click aims near: a step off a note head is the note, never a new note beside it (ft_1_02d.AC58)
    const hit = this.hit(p, action === 'select' && !this.pickWaits() && !this.graceFor && !this.repeatPick ? 'near' : 'exact');
    if (!hit || action === 'none' || this.meterModal()) return;
    // a press on the staff is another action: a warned paste asks again (ft_1_02d.AC37)
    this.forgetPasteWarning();
    if (this.repeatPick) return this.pressOnRepeat(p, hit);
    if (this.askMeter(this.barOf(hit) ?? 0)) return;
    if (action === 'select') this.lassoFrom = { x: p.x, y: p.y };
    // a tie or slur pick shows its curve, not a shadow note: a left click off a note only ends it (d286)
    const picking = this.pickWaits();
    const ctrl = !!event?.ctrlKey || !!event?.metaKey;
    // Ctrl + click picks one note more or one less, and never writes (ft_1_02g.AC1)
    if (ctrl && action === 'select' && !picking) return this.pickOneMore(hit);
    if (this.barPress(hit, action)) return;
    if (hit.kind === 'note') return this.pressNote(hit.noteIndex, action, ctrl);
    if (hit.kind !== 'place') return this.pressSign(hit, p);
    // a left press on a place writes when it is let go, so a drag from it stays a lasso and writes nothing
    if (action === 'select') {
      if (picking) return this.selectSpot(hit);
      this.clickPlace = hit;
      return;
    }
    this.placeAt(this.length, hit);
  }

  /** A press on the clef at a line's start or the key signature opens the circle of fifths to set the key, on the time signature the time panel, on a clef inside the music its bubble. */
  private pressSign(hit: Extract<Hit, { kind: 'key' | 'time' | 'clef' }>, p: Phaser.Input.Pointer): void {
    if (hit.kind === 'key') this.openCircle(this.keyStart(hit.bar));
    else if (hit.kind === 'time') this.openTime(this.timeStart(hit.bar));
    else this.openBubble({ x: (p.x - this.root.x) / this.px.scale, y: (p.y - this.root.y) / this.px.scale });
  }

  /** A press while a repeat is picked: the bar the sign snaps to, as its preview shows (ft_1_02d.AC31); off every bar it ends the pick. */
  private pressOnRepeat(p: Phaser.Input.Pointer, hit: Hit): void {
    const bar = this.repeatBarAt(p) ?? this.barOf(hit);
    if (bar !== null) return this.pickRepeatBar(bar);
    this.disarm();
    this.refreshStaff();
  }

  /** Ctrl + click on a note: it joins what is picked, or leaves it; beside a note nothing happens (ft_1_02g.AC1). */
  private pickOneMore(hit: Hit): void {
    const ref = hit.kind === 'note' ? this.refOf(hit.noteIndex) : null;
    if (!ref) return;
    this.disarm();
    this.keyCursor = ref;
    this.barAnchor = ref.bar;
    this.barHand = ref.hand;
    this.setPick({ kind: 'notes', notes: togglePick(this.toolNotes(), ref) });
  }

  /** What is picked: bars or several notes; null while at most one note is selected. */
  private pick(): Part | null {
    if (this.barSel) return { kind: 'bars', bars: this.barSel };
    return this.picked.length > 0 ? { kind: 'notes', notes: this.picked } : null;
  }

  /** Picks this and draws it: one note alone is the selected note, as after a plain click. */
  private setPick(pick: Part | null): void {
    const notes = pick?.kind === 'notes' ? pick.notes : [];
    this.barSel = pick?.kind === 'bars' ? pick.bars : null;
    this.selected = notes.length === 1 ? notes[0]! : null;
    this.picked = notes.length > 1 ? notes : [];
    this.refreshStaff();
  }

  /** The notes a move or a length changes: those picked, else the selected one with the notes it is tied to over a bar line (ft_1_02g.AC14). */
  private soundingNotes(): readonly NoteRef[] {
    return this.pick() || !this.selected ? this.toolNotes() : wholeNote(this.piece, this.selected);
  }

  /** Whether several notes are picked for a tool of one note, which says so; one note tied over a bar line is one, its first part selected (its last with `last`). */
  private tooMany(last = false): boolean {
    if (this.picked.length === 0) return false;
    const whole = wholeNote(this.piece, this.picked[0]!), end = whole.at(last ? -1 : 0)!;
    if (whole.length !== this.picked.length || !this.picked.every((n) => whole.some((o) => sameRef(o, n)))) {
      this.say(t('editor.pick.one'), MESSAGE_MS);
      return true;
    }
    this.keyCursor = end;
    this.setPick({ kind: 'notes', notes: [end] });
    return false;
  }

  /** The notes a tool changes: those picked, else the selected one. */
  private toolNotes(): readonly NoteRef[] {
    const pick = this.pick();
    return pick ? pickedNotes(this.piece, pick) : this.selected ? [this.selected] : [];
  }

  /** An edit of every note picked: they stay picked where they are now, so changes follow each other (ft_1_02g.AC4); refused, the notes in the way flash. */
  private applyToPick(edit: NotesEdit): void {
    if (!edit.ok) return this.refuse(edit.reason, edit.at);
    const one = !this.barSel && edit.notes.length === 1;
    this.apply({ ok: true, piece: edit.piece }, one ? edit.notes[0]! : null, undefined, this.barSel || one ? [] : edit.notes);
  }

  /** One note, with its chord, one length longer or shorter. */
  private stepLength(ref: NoteRef, direction: 1 | -1): void {
    const whole = wholeNote(this.piece, ref);
    if (whole.length > 1) return this.applyToPick(stepLengths(this.piece, whole, direction));
    this.applyLength(direction > 0 ? lengthen(this.piece, ref) : shorten(this.piece, ref), ref, () => stepLengths(this.piece, [ref], direction));
  }

  /** A length of one note; one that goes on over the bar line is `over` it tied notes, all picked, so the next change takes the whole note (ft_1_02g.AC14). */
  private applyLength(edit: Edit, ref: NoteRef, over: () => NotesEdit): void {
    if (edit.ok || edit.reason !== 'bar-line') this.apply(edit, ref);
    else this.applyToPick(over());
  }

  /** What is picked moved to the other hand or in time: the notes stay picked at their new place, the cursor on the first (ft_1_02g.AC7, AC8). */
  private movePick(move: PickEdit): void {
    const notes = this.soundingNotes();
    if (notes.length === 0) return this.say(t('editor.cursor.none'), MESSAGE_MS);
    const edit = move(this.piece, notes);
    if (!edit.ok) return this.refuse(edit.reason, edit.at);
    this.keyCursor = firstOf(edit.notes);
    this.follow = this.keyCursor.bar;
    // picked bars become picked notes: the bars where they land may hold others
    const one = edit.notes.length === 1;
    this.apply({ ok: true, piece: edit.piece }, one ? edit.notes[0]! : null, undefined, one ? [] : edit.notes);
  }

  /** The moves with their keys and pictures. */
  private moveItems(): MenuItem[] {
    // one note's menu holds more besides: its moves by an eighth, pressed twice for a beat, leave them all room on the ring
    const one = this.pick() === null;
    return MOVES
      .filter(({ name }) => (name !== 'otherHand' || this.piece.hands === 'both') && !(one && name.startsWith('beat')))
      .map(({ name, label, icon, edit }) => this.changeItem(label, icon, edit, ` (${this.keyName(EDITOR_KEYS[name].label)})`));
  }

  /** The bar a passage changed in its lengths was picked from, while the piece is as that change left it. */
  private scaled: { piece: EditorPiece; from: number } | null = null;

  /** What is picked at half or twice its lengths (ft_1_02g.AC11); of picked bars the silence before their first note too. */
  private scaleItems(): MenuItem[] {
    // changed again straight after, the passage still starts at the bar it was picked from
    const from = this.barSel?.from ?? (this.scaled?.piece === this.piece ? this.scaled.from : undefined);
    return SCALES.map(({ factor, label, icon }) => {
      const edit: PickEdit = (piece, refs) => scaleNotes(piece, refs, factor, from);
      // the rings cannot show bars that are not there yet, so the choice says how many come
      const made = edit(this.piece, this.toolNotes());
      const more = made.ok ? Math.max(...made.notes.map((n) => n.bar)) + 1 - this.piece.bars : 0;
      return { ...this.changeItem(label, icon, edit, more > 0 ? t('editor.scale.bars', { count: more }) : ''), onPick: () => {
        const before = this.piece;
        this.movePick(edit);
        if (this.piece !== before) this.scaled = from === undefined ? null : { piece: this.piece, from };
      } };
    });
  }

  /** A choice that changes where the picked notes stand; while the pointer rests on it, rings show where they would, red the notes in the way (d286). */
  private changeItem(label: StringKey, icon: ToolIconId, edit: PickEdit, key = ''): MenuItem {
    return {
      label: t(label), icon: TOOL_ICONS[icon], tooltip: t(label) + key,
      preview: (on) => {
        const g = this.itemGhostGraphics();
        g.clear();
        if (!on || !this.layout) return;
        const made = edit(this.piece, this.soundingNotes());
        this.ringNotes(g, this.layout, made.ok ? made.notes : made.at, made.ok ? DEFAULT_THEME.cursor : DEFAULT_THEME.wrong);
        // the placed rests that give way
        if (made.ok) this.ringNotes(g, this.layout, restsGone(this.piece, made.piece).map(restMiddle), DEFAULT_THEME.wrong);
      },
      onPick: () => this.movePick(edit),
    };
  }

  /** Shift + End: from the first note picked, or the cursor, every note of that hand to the end of the piece (ft_1_02g.AC13). */
  private pickRest(): void {
    this.disarm();
    const from = this.toolNotes().length > 0 ? firstOf(this.toolNotes()) : this.keyCursor;
    const notes = from ? restOfHand(this.piece, from) : [];
    if (notes.length === 0) return this.say(t('editor.cursor.none'), MESSAGE_MS);
    this.setPick({ kind: 'notes', notes });
    this.say(t('editor.pick.count', { count: notes.length }), MESSAGE_MS);
  }

  /** Ctrl + A: what is picked, one size wider: all the same notes, the whole hand, both hands (ft_1_02g.AC3). */
  private widenPick(): void {
    this.disarm();
    const now: Part | null = this.pick() ?? (this.selected ? { kind: 'notes', notes: [this.selected] } : null);
    const wide = widen(this.piece, now), c = this.keyCursor;
    // a cursor on one of them stays there
    if (c && pickedNotes(this.piece, wide).some((n) => sameRef(n, c))) this.setPick(wide);
    else this.pickFrom(wide);
    const count = this.toolNotes().length;
    this.say(t('editor.pick.count', { count }), MESSAGE_MS);
  }

  /** A press on a note head: end a waiting pick, select it (left), or lengthen it, Ctrl shortens (middle). */
  private pressNote(noteIndex: number, action: MouseAction, ctrl: boolean): void {
    const ref = this.refOf(noteIndex);
    if (!ref) return;
    if (this.pickWaits()) return this.endPick(ref);
    // on a note that is picked it changes them all, as the wheel does
    if (action === 'place' && this.picked.some((n) => sameRef(n, ref))) return this.applyToPick(stepLengths(this.piece, this.picked, ctrl ? -1 : 1));
    this.keyCursor = ref;
    this.select(ref);
    if (action === 'place') this.stepLength(ref, ctrl ? -1 : 1);
  }

  /** An empty spot picked without writing (the bubble of a free place): nothing stays selected, and the next played key goes there (the entry cursor). */
  private selectSpot(hit: Extract<Hit, { kind: 'place' }>): void {
    this.selected = null;
    this.keyCursor = this.cursorAtHit(hit);
    this.entryState = moveCursor(this.entryState, this.handOf(hit.trackId), hit.bar, hit.start);
    this.refreshStaff();
  }

  /** The middle button, or a left click let go, on a place: a note or rest of the current length, joining a chord or taking a placed rest's place. */
  private placeAt(length: EditorLength, hit: Extract<Hit, { kind: 'place' }>): void {
    this.keyCursor = this.cursorAtHit(hit);
    // a length that does not fit gives way to the longest that does (autoLength): Alt + Enter asks for a whole
    const click = placeClick(this.piece, hit, length, this.entry);
    if (click.kind === 'select') {
      this.selected = click.ref;
      this.refreshStaff();
      return;
    }
    this.follow = hit.bar;
    const before = this.piece;
    if (click.kind === 'addRest') {
      this.apply(placeRest(this.piece, click.rest), null);
      this.placeCursor(click.rest);
      if (this.piece !== before) this.guessLength(click.rest);
      return;
    }
    // a new note is not selected: a length key after it sets the length of the next note, not of this one; on a place
    // where notes already start it joins them as a chord, and on a rest the author placed it takes the rest's place
    const base = click.over ? removeRest(this.piece, click.over) : null;
    this.apply(placeNote(base?.ok ? base.piece : this.piece, click.note), null);
    this.placeCursor(click.note);
    if (this.piece !== before) this.guessLength(click.note);
  }

  /** After a note or rest is written, the length of the next one is guessed from it (ft_1_02d.AC20). */
  private guessLength(placed: { start: number; length: EditorLength }): void {
    // only once the time signature is set, so not while the A time waits for its first bar
    if (this.meterAuto) return;
    const next = nextLength(this.piece, placed);
    if (next === this.length) return;
    this.length = next;
    this.showLength();
  }

  /** A press on the bar selection's drag-repeat handle takes hold of it (ft_1_02d.AC24); true when it did. */
  private grabRepeatHandle(p: Phaser.Input.Pointer): boolean {
    if (!this.barSel || !this.layout || this.repeatPick || this.meterModal()) return false;
    if (!onRepeatHandle(handLayout(this.layout, this.barSel), this.barSel, this.page, { x: p.x - this.staffLeft, y: p.y - this.staffTop })) return false;
    this.repeatDrag = { range: this.barSel, copies: 0 };
    return true;
  }

  /** While the handle is held: the copies the drag reaches, as ghost bars and a count; dragged back, none. */
  private dragRepeat(p: Phaser.Input.Pointer): void {
    const drag = this.repeatDrag;
    if (!drag || !this.layout || !p.leftButtonDown()) return;
    const copies = repeatCopies(this.layout, drag.range, this.page, { x: p.x - this.staffLeft, y: p.y - this.staffTop });
    if (copies === drag.copies) return;
    drag.copies = copies;
    this.repeatGhost ??= this.add.graphics().setDepth(5);
    this.repeatGhost.clear().setX(this.staffLeft);
    // one hand's copies are written over its bars: red where they hold notes, as a paste's warning is (ft_1_02d.AC37)
    const { to, from, hands } = drag.range;
    const over = hands && copies > 0 ? notesIn(this.piece, { from: to + 1, to: to + copies * (to - from + 1), hands }).length : 0;
    const ink = over > 0 ? DEFAULT_THEME.wrong : DEFAULT_THEME.cursor;
    for (const box of repeatGhostBoxes(handLayout(this.layout, drag.range), drag.range, copies, this.page)) {
      this.repeatGhost.lineStyle(1, ink, 0.7).strokeRect(box.x1, this.staffTop + box.y1, box.x2 - box.x1, box.y2 - box.y1);
    }
    this.say(copies > 0 ? t('editor.dragRepeat.copies', { n: copies }) : t('editor.dragRepeat.none'), MESSAGE_MS);
  }

  /** The handle is let go: its copies go in right after the selection, as paste puts them (one undo step); none, nothing. */
  private endRepeat(): void {
    const drag = this.repeatDrag;
    this.repeatDrag = null;
    this.repeatGhost?.clear();
    if (!drag || drag.copies === 0) return;
    const hand = oneHandOf(this.piece, drag.range);
    // one hand's copies are written over the bars after it: the other hand's stay where they are (ft_1_02g.AC5)
    if (hand) return this.apply(pasteHand(this.piece, drag.range.to + 1, copyBars(this.piece, drag.range), hand, drag.copies * (drag.range.to - drag.range.from + 1)), null);
    this.apply(insertBars(this.piece, drag.range.to + 1, copyBars(this.piece, drag.range), drag.copies), null, { at: drag.range.to + 1, removed: 0, added: drag.copies * (drag.range.to - drag.range.from + 1) });
  }

  /**
   * The chord under the selected note (ft_1_29 slice D): the notes of both hands that start with it, named once when the
   * selection comes to a column or its notes change. A column that is no chord the dictionary knows says nothing.
   */
  private nameSelectedChord(): void {
    const at = this.selected;
    const column = at ? this.piece.notes.filter((n) => n.bar === at.bar && n.start === at.start) : [];
    const keys = column.map(soundingMidi);
    // a new column, or a note added to or taken from this one
    const named = at ? `${at.bar}:${at.start}:${column.map((n) => `${soundingMidi(n)}${n.step}${n.alter}`).sort().join(',')}` : null;
    if (named === this.namedColumn) return;
    this.namedColumn = named;
    if (!at) return;
    // the root is spelled as its note is written (D# F# A# is d#, not eb)
    const chord = nameChord(CHORDS, keys, { spellings: column.map((n) => ({ step: n.step, alter: n.alter, octave: n.octave })) });
    if (chord) this.say(t('editor.chordName', { chord: chordLabel(chord, contextOf(this).profiles.noteNaming) }), MESSAGE_MS);
  }

  /** The left button comes up: it ends a drag of the repeat handle or of the lasso. */
  private endPointerDrag(p: Phaser.Input.Pointer): void {
    if (this.repeatDrag) return this.endRepeat();
    this.endLasso(p);
  }

  /** No lasso waits: no start point, not dragging, no frame drawn, and no left click waits to write. */
  private endLassoState(): void {
    this.clickPlace = null;
    this.lassoFrom = null;
    this.lassoActive = false;
    this.lassoBox?.clear();
  }

  /** While the left button is down: past LASSO_START art pixels the press is a lasso, drawn as a frame. */
  private dragLasso(p: Phaser.Input.Pointer): void {
    if (!this.lassoFrom || !p.leftButtonDown()) return;
    const art = this.scale.width / 320;
    if (!this.lassoActive && Math.hypot(p.x - this.lassoFrom.x, p.y - this.lassoFrom.y) <= LASSO_START * art) return;
    this.lassoActive = true;
    this.lassoBox ??= this.add.graphics();
    const { x, y } = this.lassoFrom;
    this.lassoBox.clear().lineStyle(1, DEFAULT_THEME.cursor, 0.9).strokeRect(Math.min(x, p.x), Math.min(y, p.y), Math.abs(p.x - x), Math.abs(p.y - y));
  }

  /** The left button comes up: a lasso picks what it framed in the hands it touched (ft_1_02g.AC2), and a click on a place writes there. */
  private endLasso(p: Phaser.Input.Pointer): void {
    const from = this.lassoFrom;
    const active = this.lassoActive;
    const click = this.clickPlace;
    this.endLassoState();
    if (click && !active) return this.placeAt(this.length, click);
    if (!from || !active || !this.layout) return;
    if (!this.chart) return;
    const rect = { x1: from.x - this.staffLeft, y1: from.y - this.staffTop, x2: p.x - this.staffLeft, y2: p.y - this.staffTop };
    const pick = framed(this.piece, this.chart, this.layout, this.page, rect);
    if (!pick) return;
    this.pickFrom(pick);
  }

  /** Picks this and puts the keyboard cursor on its first note, so the keys and a paste go on from what is lit. */
  private pickFrom(pick: Part): void {
    const notes = pickedNotes(this.piece, pick);
    const first = notes.length > 0 ? firstOf(notes) : null;
    const hand = first?.hand ?? (pick.kind === 'bars' ? pick.bars.hands?.[0] : undefined) ?? 'RH';
    this.barAnchor = pick.kind === 'bars' ? pick.bars.from : (first?.bar ?? null);
    this.barHand = pick.kind === 'bars' && !pick.bars.hands ? null : hand;
    this.keyCursor = first ?? { ...(this.keyCursor ?? this.defaultCursor()), hand, bar: this.barAnchor ?? 0, start: 0 };
    this.setPick(pick);
  }

  /** A press with bars around it: Shift + left click extends the bar selection, and any other press clears it first. True when the press only selected bars. */
  private barPress(hit: Hit, action: MouseAction): boolean {
    // a pick waits only for a note; any other press ends it (core_09.AC13)
    if (hit.kind !== 'note') this.disarm();
    const bar = this.barOf(hit);
    if (action === 'extend') {
      if (bar !== null) this.extendBarSelection(bar, this.handOfHit(hit));
      return true;
    }
    if (bar !== null) {
      this.barAnchor = bar;
      this.barHand = this.handOfHit(hit);
    }
    if (!this.pick()) return false;
    this.setPick(null);
    // the first click beside what is picked only lets go of it and shows where a paste goes; it writes no note (ft_1_02g.AC1)
    if (hit.kind !== 'place' || action !== 'select') return false;
    this.selectSpot(hit);
    return true;
  }

  /** The keys for bars: Ctrl+C, X and V work with or without a selection; with bars selected, the arrows move them, Delete clears them and Esc clears the selection. True when taken. */
  private barKey(e: KeyboardEvent, ctrl: boolean): boolean {
    const take = (action: () => void): boolean => {
      e.preventDefault();
      e.stopPropagation();
      action();
      return true;
    };
    // Alt + left click places: a lone Alt would move the keys to the browser's menu on Windows
    if (e.key === 'Alt') return take(() => undefined);
    if (ctrl && e.code === 'KeyC') return take(() => this.copyBar());
    if (ctrl && e.code === 'KeyX') return take(() => this.cutSelection());
    if (ctrl && e.code === 'KeyV') return take(() => this.pasteSelection());
    if (e.code === 'Insert' && !ctrl) return take(() => this.insertBlank());
    if (ctrl && e.code === 'KeyA') return take(() => this.widenPick());
    const sel = this.barSel;
    if (!sel && this.picked.length === 0) return false;
    if (sel && !ctrl && e.code === 'KeyH') return take(() => this.setPick({ kind: 'bars', bars: nextHands(this.piece, sel) }));
    if (e.shiftKey && !ctrl && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) return take(() => this.applyToPick(stepLengths(this.piece, this.toolNotes(), e.code === 'ArrowRight' ? 1 : -1)));
    // Shift + up or down moves the notes of the selected bars (Ctrl: an octave); the plain arrows move the cursor (ft_1_02d.AC16)
    if (e.shiftKey && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) return take(() => this.movePicked(e.code === 'ArrowUp' ? 1 : -1, ctrl ? 'octave' : 'step'));
    if (e.code === 'Backspace' || e.code === 'Delete') return take(() => this.deleteSelected());
    if (e.code === 'Escape') return take(() => this.setPick(null));
    return false;
  }

  /**
   * The keys of the keyboard cursor (ft_1_02d.AC15 to AC18): the arrows move it (Ctrl: by bar, or to the
   * other staff), Shift + up or down moves the note under it, Shift + left or right makes that note shorter or longer,
   * Ctrl + Shift + left or right selects bars, Enter places a note or rest, Shift + Enter holds the note on with a tie, and C
   * builds a chord on the cursor's pitch. True when taken.
   */
  private cursorKey(e: KeyboardEvent, ctrl: boolean): boolean {
    const code = e.code;
    const arrow = code === 'ArrowLeft' || code === 'ArrowRight' || code === 'ArrowUp' || code === 'ArrowDown';
    const enter = code === 'Enter' || code === 'NumpadEnter';
    const chord = code === 'KeyC' && !ctrl && !e.shiftKey && !e.altKey;
    // an open menu covers the staff: its keys are the menu's
    if ((!arrow && !enter && !chord) || this.menuOpen) return false;
    e.preventDefault();
    e.stopPropagation();
    // the first arrow only shows the cursor, where writing goes on
    const shown = this.keyCursor;
    const c = shown ?? this.defaultCursor();
    const many = this.picked.length > 0;
    if (chord && this.tooMany()) return true;
    if (chord) this.chordKey(many ? this.keyCursor! : c);
    // Enter on a note makes it a step longer, so on picked notes all of them
    else if (enter && many) this.applyToPick(stepLengths(this.piece, this.picked, 1));
    else if (enter) this.enterKey(c, e.shiftKey, ctrl, e.altKey);
    else if (!shown) this.setKeyCursor(c);
    else this.arrowKey(c, code, ctrl, e.shiftKey);
    this.previewPickAtCursor();
    return true;
  }

  /** An arrow with the cursor shown: a move of the cursor, a change of the note under it, or (Ctrl + Shift) bar selection. */
  private arrowKey(c: KeyCursor, code: string, ctrl: boolean, shift: boolean): void {
    const vertical = code === 'ArrowUp' || code === 'ArrowDown';
    const direction = code === 'ArrowUp' || code === 'ArrowRight' ? 1 : -1;
    if (shift && vertical) return this.moveNoteAtCursor(c, direction, ctrl);
    if (shift && ctrl) {
      // Ctrl + Shift + left or right: the bar selection grows bar by bar from the cursor's bar
      if (!this.barSel) {
        this.barAnchor = c.bar;
        this.barHand = c.hand;
      }
      const next = moveBar(this.piece, cursorAt(this.piece, c, { bar: c.bar, start: 0 }), direction);
      this.keyCursor = next;
      // bars already picked keep their hands, also after H turned them
      const from = this.barAnchor ?? next.bar, hands = this.barSel ? this.barSel.hands : [c.hand];
      return this.setPick({ kind: 'bars', bars: barsOf(this.piece, { from: Math.min(from, next.bar), to: Math.max(from, next.bar) }, hands ?? ['RH', 'LH']) });
    }
    if (shift) return this.lengthAtCursor(c, direction);
    // a plain arrow ends the bar selection, and its band goes from the staff
    const hadBars = this.pick() !== null;
    this.barSel = null;
    this.picked = [];
    if (vertical) return this.setKeyCursor(ctrl ? otherStaff(this.piece, c, this.length, direction) : movePitch(c, direction), hadBars);
    this.setKeyCursor(ctrl ? moveBar(this.piece, c, direction) : moveInTime(this.piece, c, direction, this.length), hadBars);
  }

  /** Where the cursor appears first: on the selected note, else where the next note of the first staff goes. */
  private defaultCursor(): KeyCursor {
    if (this.selected) return this.selected;
    const start = startKeyCursor(this.piece);
    const at = cursorOf(this.piece, start.hand);
    return at ? { ...start, ...at } : start;
  }

  private cursorAtHit(hit: Extract<Hit, { kind: 'place' }>): KeyCursor {
    return { hand: this.handOf(hit.trackId), bar: hit.bar, start: hit.start, step: hit.step, octave: hit.octave };
  }

  /**
   * Moves the cursor: on a note it selects it (so F, the accidentals, Delete and the lengths act on it); on a free place the
   * next played key goes there. The staff is drawn again only when the selection or the page changes.
   */
  private setKeyCursor(c: KeyCursor, redraw = false): void {
    if (this.meterModal() || this.askMeter(c.bar)) return;
    // leaving a pick of several notes: they are drawn unlit
    if (this.picked.length > 0) redraw = true;
    this.keyCursor = c;
    this.barAnchor = c.bar;
    this.barHand = c.hand;
    this.picked = [];
    const on = findNote(this.piece, c) ? c : null;
    if (!on) this.entryState = moveCursor(this.entryState, c.hand, c.bar, c.start);
    const page = this.layout ? pageOfBar(this.layout, c.bar) : this.page;
    const same = (a: NoteRef | null, b: NoteRef | null) => a === b || (!!a && !!b && sameRef(a, b));
    if (!redraw && same(on, this.selected) && page === this.page) return this.drawKeyCursor();
    this.selected = on;
    this.follow = c.bar;
    this.refreshStaff();
  }

  /**
   * Enter places a note or rest of the selected length at the cursor and the cursor stays on it, selecting it; Ctrl + Enter
   * places it and moves on to the next place; Shift + Enter holds the note under it on with a tie (ft_1_02d.AC17).
   * Enter on a note already there makes it a step longer; Alt + Enter writes the longest note that fits before the next
   * note or the bar line, or makes the note there that long (ft_1_02d.AC22).
   */
  private enterKey(c: KeyCursor, shift: boolean, ctrl: boolean, alt = false): void {
    // while a tie, a slur or a line waits for its last note, Enter takes the one under the cursor (core_09.AC111)
    if (this.pickWaits() && !shift && !ctrl) {
      const end = this.pickNoteAt(c);
      return end ? this.endPick(end) : this.say(this.pickMessage());
    }
    // on a placed rest Enter makes it a step longer and Ctrl + Enter moves on, as on a note (ft_1_02d.AC17, AC22)
    const rest = shift ? undefined : this.restAt(c);
    if (rest) {
      if (ctrl) return this.moveOn(c, false);
      this.keyCursor = c;
      return this.apply(lengthenRest(this.piece, rest), null);
    }
    if (!shift && !ctrl && findNote(this.piece, c)) {
      this.keyCursor = c;
      return alt ? this.apply(longestFit(this.piece, c), c) : this.stepLength(c, 1);
    }
    if (!shift) {
      const clef = clefAt(this.piece, c);
      const before = this.piece;
      this.placeAt(alt ? 'whole' : this.length, { kind: 'place', staff: 0, trackId: c.hand.toLowerCase(), clef, bar: c.bar, start: c.start, position: staffPosition({ step: c.step, alter: 0, octave: c.octave }, clef), step: c.step, octave: c.octave });
      // a refused place leaves the cursor where it was; Ctrl + Enter on the same note already there moves on too
      const there = findNote(this.piece, c);
      if (ctrl && (this.piece !== before || there)) return this.moveOn(c, this.piece !== before);
      // the cursor stays on what Enter wrote; the next played key still goes after it (placeAt set that)
      this.keyCursor = c;
      this.barAnchor = c.bar;
      if (there) return this.select(c);
      return this.drawKeyCursor();
    }
    if (!findNote(this.piece, c)) return this.say(t('editor.cursor.none'), MESSAGE_MS);
    const made = repeatTied(this.piece, c, this.length);
    if (!made.ok) return this.apply(made, c);
    this.follow = made.into.bar;
    this.apply({ ok: true, piece: made.piece }, null);
    this.setKeyCursor(made.into);
  }

  /**
   * Ctrl + Enter's move on: to the next place; at the last place of the piece four more empty bars and into the first of
   * them, as playing on adds bars (ft_1_02d.AC17). The bars join the undo step of what Ctrl + Enter just wrote (`written`).
   */
  private moveOn(c: KeyCursor, written: boolean): void {
    const out = moveOnGrowing(this.piece, c, this.length);
    if (out.piece !== this.piece) {
      if (written) {
        this.history = amend(this.history, keptPiece(out.piece, this.barFloor()));
        this.autoAt.set(this.history.present, this.meterAuto);
        this.resync();
      } else this.change(out.piece);
    } else if (out.cursor === c) this.say(t('editor.why.bars-full'), MESSAGE_MS);
    this.setKeyCursor(out.cursor, true);
  }

  /** The chord key (ft_1_02d.AC18): a chord on the cursor's pitch; pressed again on the same root it cycles through the shapes. */
  private chordKey(c: KeyCursor): void {
    const made = chordKeyPress(this.piece, c, this.length);
    if (!made.ok) return this.apply(made, null);
    this.follow = c.bar;
    this.keyCursor = c;
    this.apply({ ok: true, piece: made.piece }, c);
    this.say(t('editor.chord.shape', { shape: made.shape.join('-') }), MESSAGE_MS);
  }

  /** Shift + up or down: the note under the cursor (one head of a chord) a step or, with Ctrl, an octave; a tie that no longer holds becomes a slur (ft_1_02d.AC16). */
  private moveNoteAtCursor(c: KeyCursor, direction: 1 | -1, octave: boolean): void {
    if (!findNote(this.piece, c)) return this.say(t('editor.cursor.none'), MESSAGE_MS);
    const made = moveNoteKeepingLegato(this.piece, c, direction, octave);
    if (!made.ok) return this.apply(made, c);
    this.keyCursor = withPitch(c, made.to);
    this.apply({ ok: true, piece: made.piece }, made.to);
  }

  /** Shift + left or right: the note under the cursor, with its chord, one length shorter or longer. */
  private lengthAtCursor(c: KeyCursor, direction: 1 | -1): void {
    if (!findNote(this.piece, c)) return this.say(t('editor.cursor.none'), MESSAGE_MS);
    this.stepLength(c, direction);
  }

  /** The cursor on the staff: a thin line across its staff at its time, and a ring at its pitch (on the page shown). */
  private drawKeyCursor(): void {
    this.cursorMark ??= this.add.graphics();
    this.cursorMark.clear().setDepth(9);
    const c = this.keyCursor;
    if (c && c.bar >= this.piece.bars) this.keyCursor = null;
    if (!c || !this.layout || c.bar >= this.piece.bars) return;
    const bar = this.layout.bars[c.bar];
    const system = bar ? this.layout.systems[bar.system] : undefined;
    const staff = system?.staves.find((st) => st.trackId === c.hand.toLowerCase());
    const at = this.pointForNote(c);
    if (!system || !staff || !at || system.page !== this.page) return;
    const S = this.layout.staffSpace;
    const art = this.scale.width / 320;
    this.cursorMark.lineStyle(Math.max(1, art), DEFAULT_THEME.cursor, 0.6);
    this.cursorMark.lineBetween(at.x, this.staffTop + staff.topLineY - S, at.x, this.staffTop + staff.bottomLineY + S);
    this.cursorMark.lineStyle(Math.max(1, art), DEFAULT_THEME.cursor, 0.9).strokeEllipse(at.x, at.y, 1.6 * S, 1.2 * S);
  }

  /** The bar a hit is in, for the bar selection; null where there is no bar (the key signature). */
  private barOf(hit: Hit): number | null {
    if (hit.kind === 'note') return this.chart?.notes[hit.noteIndex]?.bar ?? null;
    return hit.kind === 'place' ? hit.bar : null;
  }

  /** The hand of the staff a hit is on. */
  private handOfHit(hit: Hit): EditorHand | null {
    if (hit.kind === 'note') return this.refOf(hit.noteIndex)?.hand ?? null;
    return hit.kind === 'place' ? this.handOf(hit.trackId) : null;
  }

  /** Shift + click: the bars from the anchor to `bar`, both included, of the hands of both places; with no `hand` (the keys, vim) of both hands. */
  private extendBarSelection(bar: number, hand: EditorHand | null = null): void {
    const from = this.barAnchor ??= bar;
    if (hand) this.barHand ??= hand;
    this.setPick({ kind: 'bars', bars: hand ? barsBetween(this.piece, { bar: from, hand: this.barHand! }, { bar, hand }) : { from: Math.min(from, bar), to: Math.max(from, bar) } });
  }

  /** A click on a shadow note also sets where the next played key goes (the entry cursor of its hand). */
  private placeCursor(at: { hand: EditorHand; bar: number; start: number }): void {
    // the cursor goes to the end of what the click wrote, so the next key fills the gap after it (not a chord with it)
    const next = cursorAfter(this.piece, at.hand, at.bar, at.start);
    if (next) this.entryState = moveCursor(this.entryState, at.hand, next.bar, next.start);
  }

  /**
   * Over a note, or in the column of a chord, the wheel moves all the chord's notes and Ctrl + wheel changes its length, or
   * the other way round (`wheelChanges`, ft_1_02d.AC60); on a placed rest the wheel for lengths changes its length too; elsewhere the wheel cycles the current length (ft_1_02d.AC3) and
   * Ctrl + wheel does nothing.
   */
  private wheel(p: Phaser.Input.Pointer, dy: number): void {
    // over the band's inventory the wheel is the band's (ft_1_20.AC16), the notes' and the rests' items too
    if (this.menuOpen || this.pointerOnInventory(p)) return;
    if (this.wheelOverControls(p, dy)) return;
    const target = this.targetAt(this.hit(p, 'near'));
    const ref = target?.notes[0] ?? null;
    const ctrl = p.event.ctrlKey || p.event.metaKey;
    // a placed rest under the pointer: the wheel for lengths changes its length as on a note; it has no pitch to move
    const rest = !ref && target && placedRests(this.piece).some((r) => r.hand === target.hand && r.bar === target.bar && r.start === target.start) ? target : null;
    if (rest && wheelAction(this.wheelChanges, ctrl) === 'length') {
      if (dy === 0) return;
      const at = { hand: rest.hand, bar: rest.bar, start: rest.start };
      this.apply(dy < 0 ? lengthenRest(this.piece, at) : shortenRest(this.piece, at), null);
      return;
    }
    // beside the picked notes it would change the length of them all by surprise
    if (!ref && this.pick()) return;
    if (ref) {
      if (dy === 0) return;
      // over a note that is picked the wheel turns them all
      const notes = this.pick() ? this.toolNotes() : [];
      if (notes.some((n) => sameRef(n, ref))) return this.applyToPick(wheelAction(this.wheelChanges, ctrl) === 'length' ? stepLengths(this.piece, notes, dy < 0 ? 1 : -1) : moveNotes(this.piece, notes, dy < 0 ? 1 : -1, 'step'));
      if (wheelAction(this.wheelChanges, ctrl) === 'length') this.stepLength(ref, dy < 0 ? 1 : -1);
      else this.apply(stepChord(this.piece, ref, dy < 0 ? 1 : -1), ref);
      return;
    }
    if (ctrl) return;
    if (dy === 0) return;
    // stops at the longest length the bar holds (no whole note in 3/4), like the length buttons, and at the eighth
    const next = cycleLength(this.length, dy < 0 ? 'longer' : 'shorter');
    if (this.lengthsHere().includes(next)) this.chooseLength(next);
  }

  /**
   * A key while the title is typed: true when it stays the field's. Esc gives the keys back to the piece maker (and goes no
   * further); the piece maker's own Ctrl + S, O, E and F1 leave the field and do their work,
   * never the browser's.
   */
  private titleKey(e: KeyboardEvent): boolean {
    if (document.activeElement !== this.titleInput) return false;
    const own = e.key === 'F1' || ((e.ctrlKey || e.metaKey) && ['KeyS', 'KeyO', 'KeyE'].includes(e.code));
    if (e.key !== 'Escape' && !own) return true;
    this.titleInput?.blur();
    if (e.key !== 'Escape') return false;
    e.preventDefault();
    e.stopPropagation();
    return true;
  }

  /** The title field, a take running or a warned paste has the key, before any tool. */
  private keyUsedUp(e: KeyboardEvent): boolean {
    return this.titleKey(e) || this.keyEndsTake(e) || this.keyEndsPasteWarning(e);
  }

  private key(e: KeyboardEvent): void {
    if (!this.scene.isActive() || this.keyUsedUp(e)) return;
    // the computer keyboard is no piano here (ft_1_02d.AC14): the piano's listener comes after this one and never hears its keys
    if (PIANO_KEYS.test(e.code)) e.stopPropagation();
    if (this.keyMenu && this.keyMenuKey(e)) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const handled = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    if (this.menuOrPanelKey(e)) return;
    // the vim keys come before the plain ones; a key vim does not use goes on to them (ft_1_02e)
    if (this.vim && this.vimKeyDown(e)) return;
    if (this.shortcutKey(e)) return;
    if (ctrl && (e.code === 'KeyZ' || e.code === 'KeyY')) {
      handled();
      if (e.code === 'KeyY' || e.shiftKey) this.redo();
      else this.undo();
      return;
    }
    if (this.toolKey(e, ctrl)) return;
    if (e.code === 'PageUp' || e.code === 'PageDown') {
      handled();
      this.turnPage(e.code === 'PageUp' ? -1 : 1, true);
      return;
    }
    if (this.barKey(e, ctrl) || this.cursorKey(e, ctrl)) return;
    if (e.code === 'Backspace') {
      handled();
      this.backspace();
    } else if (e.code === 'Delete') {
      handled();
      this.deleteSelected();
    } else if (e.code === 'Escape') {
      handled();
      // a waiting pick (a tie or slur, a pre-note, the repeat's bars) ends; Esc never leaves, only the door does (ft_1_02a.AC16)
      if (this.pickWaits() || this.graceFor || this.repeatPick) {
        this.disarm();
        this.refreshStaff();
      } else if (!e.repeat) this.say(t('editor.escStays'), MESSAGE_MS);
    }
  }

  /**
   * A paste that warned it writes over notes is done only by the same paste next (ft_1_02d.AC37): any other key in between
   * (a lone modifier is none; V, the paste menu's digits and vim's p over the bars are the paste) asks again.
   * True for the paste's key held down, which is no second paste and is dropped.
   */
  private keyEndsPasteWarning(e: KeyboardEvent): boolean {
    if (!this.pasteWarn || ['Shift', 'Control', 'Meta', 'Alt'].includes(e.key)) return false;
    const ctrl = e.ctrlKey || e.metaKey;
    const letter = this.vim ? this.vim.mode === 'visual' && !ctrl && e.key.toLowerCase() === 'p' : editorKeyOf(e) === 'paste';
    if ((ctrl && e.code === 'KeyV') || this.keyMenu?.name === 'paste' || letter) {
      if (e.repeat) e.preventDefault();
      return e.repeat;
    }
    this.forgetPasteWarning();
    return false;
  }

  /** The warned paste forgotten, its red bars taken off the staff. */
  private forgetPasteWarning(): void {
    if (!this.pasteWarn) return;
    this.pasteWarn = null;
    this.refreshStaff();
  }

  /**
   * A key of the band's tools (ft_1_02d.AC19; the table is `EDITOR_KEYS`): F1 shows every key on the band,
   * a tool with choices opens its menu with a number on each choice, the others act at once. Undo, redo, Delete, copy and
   * the chord keep their own handlers. True when taken.
   */
  private shortcutKey(e: KeyboardEvent): boolean {
    const name = editorKeyOf(e);
    if (!name) return false;
    const act = this.shortcutActs(name);
    if (!act) return false;
    e.preventDefault();
    e.stopPropagation();
    // a held key goes on moving what is picked in time (ft_1_02g.AC8)
    if (!e.repeat || HELD_KEYS.has(name)) act();
    return true;
  }

  /** What a tool's key does, or null for the keys handled elsewhere. */
  private shortcutActs(name: EditorKeyName): (() => void) | null {
    const acts: Partial<Record<EditorKeyName, () => void>> = {
      help: () => this.toggleShortcuts(),
      listen: () => this.listen(),
      tryIt: () => this.tryIt(),
      save: () => void this.save(),
      exportFile: () => void this.exportFile(),
      importFile: () => void this.importFile(),
      photo: () => this.photoKey('toggle'),
      photoBack: () => this.photoKey(-1),
      photoOn: () => this.photoKey(1),
      nextFix: () => this.nextFix(),
      time: () => this.openPanel('time'),
      notes: () => this.lengthKey('note'),
      rests: () => this.lengthKey('rest'),
      accidentals: () => this.cycleAccidental(),
      ties: () => this.openArcKeyMenu(),
      dynamics: () => this.openDynamicKeyMenu(),
      pickRest: () => this.pickRest(),
      inKey: () => this.applyToPick(setKeySigns(this.piece, this.toolNotes())),
      ...Object.fromEntries(MOVES.map(({ name, edit }) => [name, () => this.movePick(edit)])),
      fingers: () => this.fingerKey(),
      repeats: () => this.pressRepeat(),
      staff: () => this.openKeyMenu('staff', this.staffItems(), (STAFF_ORDER.indexOf(this.staffMode) + 1) % STAFF_ORDER.length, { w: 40, h: BAR_BUTTON_HEIGHT }, 3),
      shortTap: () => this.toggleShortTap(),
      vimKeys: () => this.toggleVim(),
      paste: () => this.openKeyMenu('paste', this.pasteItems(), 0, { w: PASTE_ITEM_WIDTH, h: BAR_BUTTON_HEIGHT }, 3, ['1', '2', '4']),
    };
    return acts[name] ?? null;
  }

  /** N or R: notes or rests, then the length menu, numbered as the length keys are (3 is the dotted half); the quarter is the default, none while several notes are picked (a key typed next must not change them all). */
  private lengthKey(entry: EntryMode): void {
    const items = this.lengthItems(entry);
    const digits = LENGTH_ORDER.map((l) => Object.entries(KEY_LENGTHS).find(([code, v]) => v === l && code.startsWith('Digit'))![0].slice('Digit'.length));
    this.openKeyMenu(entry === 'note' ? 'notes' : 'rests', items, this.toolNotes().length > 1 ? items.length : LENGTH_ORDER.indexOf('quarter'), ITEM_MENU_CELL, items.length > LENGTH_ORDER.length ? items.length / 2 : items.length, [...digits, ...SCALES.map(({ digit }) => digit)]);
  }

  /** D: the dynamics and wedges of the selected note; with bars selected their wedges and marks, none of them the menu's own first choice. */
  private openDynamicKeyMenu(): void {
    this.bubbleHand = null;
    if (this.tooMany()) return;
    const items = this.barSel ? this.barMarkItems() : this.dynamicItems('keyboard');
    if (items.length === 0) return this.say(t('editor.why.no-note'), MESSAGE_MS);
    this.openKeyMenu('dynamics', items, this.barSel ? items.length : this.nextDynamicIndex(), ITEM_MENU_CELL, items.length, items.map((item, i) => item.shortcut ?? String(i + 1)));
  }

  /** T: the tie and slur items that apply here, each with its own number whatever is left out (ft_1_02d.AC35), or why there are none. */
  private openArcKeyMenu(): void {
    // from the keyboard the hand is the cursor's, not that of a bubble opened before
    this.bubbleHand = null;
    if (this.tooMany(true)) return;
    const curves = this.curveItems(), items = [...curves, ...this.octaveItems(), ...this.clefItems()];
    if (items.length === 0) return this.say(t(this.selected || this.barSel ? 'editor.tie.all.none' : 'editor.arc.none'), MESSAGE_MS);
    // no other key takes an octave line or a clef by itself: only a tie or slur is the menu's own first choice (core_09.AC110)
    const first = curves.length > 0 ? 0 : items.length;
    this.openKeyMenu('ties', items, first, ITEM_MENU_CELL, items.length, items.map((item, i) => item.shortcut ?? String(i + 1)));
  }

  /**
   * Opens the choices of a tool's key from its band item (or over the band when the item is on another page), a number on
   * each choice (1 up, or `digits`).
   */
  private openKeyMenu(name: EditorKeyName, items: MenuItem[], fallback: number, cell: { w: number; h: number }, columns: number, digits?: readonly string[]): void {
    const numbered = items.map((item, i) => ({ ...item, shortcut: digits?.[i] ?? String(i + 1) }));
    const { width } = this.px;
    const anchor = this.shortcutButtons.get(EDITOR_KEYS[name].label) ?? { rect: { x: width / 2 - 10, y: this.mainRows, width: 20, height: 1 } };
    this.openMenu(anchor, numbered, { cell, columns, open: 'above' });
    this.keyMenu = { name, items: numbered, fallback: Math.max(0, fallback) };
  }

  /** A menu closed any way (a click off it, a pick) takes its key's choices with it, so a later mouse menu is not read as one. */
  protected override closeMenu(): void {
    this.keyMenu = null;
    super.closeMenu();
    if (this.photo) this.drawPhoto();
  }

  /**
   * A key while a key's menu is open: a digit picks its choice, Esc closes it, and any other key takes the default choice
   * and closes it, then does its own work (Enter writes, an arrow moves). True when the key is used up.
   */
  private keyMenuKey(e: KeyboardEvent): boolean {
    const menu = this.keyMenu!;
    const take = () => {
      e.preventDefault();
      e.stopPropagation();
      return true;
    };
    // a modifier alone, or the menu's own key held down (its auto-repeat), is no choice
    if (e.repeat || e.key === 'Shift' || e.key === 'Control' || e.key === 'Meta' || e.key === 'Alt') return take();
    const close = () => this.closeMenu();
    if (e.code === 'Escape') {
      close();
      return take();
    }
    const digit = digitOf(e.code);
    if (digit !== null) {
      const item = menu.items.find((i) => i.shortcut === String(digit));
      if (item && !item.disabled) {
        close();
        item.onPick();
      }
      return take();
    }
    const fallback = menu.items[menu.fallback];
    close();
    if (fallback && !fallback.disabled) fallback.onPick();
    return false;
  }

  /**
   * F1 (ft_1_33.AC1, AC2): over the staff from `top` (art rows) a panel of cards, one per simple mouse action: the held key,
   * the small mouse with what is pressed, the staff before, an arrow, the staff after; under them the Keys button that starts
   * Kiur's tour (ft_1_33.AC3). Each tool shows its own key on its button (ft_1_02d.AC19). Hidden while the tour runs.
   * Placement is `helpGridLayout`.
   */
  private drawKeyHelp(top: number): void {
    if (!this.shortcutsShown || this.touring) return;
    if (this.vim) return this.drawVimHelp(top);
    const { width } = this.px;
    const layer = this.overStaff();
    // a key's name as it is printed on the key (keepCase): small capitals would not fit the cap
    const capWord = (key: HeldKey) => this.sceneText(0, 0, t(KEY_CAP[key]), { color: C.ink, keepCase: true });
    const capWidth = (word: SceneText) => word.width + HELP_CAP.pad;
    const widest = Math.max(...(Object.keys(KEY_CAP) as HeldKey[]).map((key) => {
      const word = capWord(key);
      const w = capWidth(word);
      word.destroy();
      return w;
    }));
    const keysWidth = this.textWidth(t('editor.help.keys')) + LABEL_PAD;
    const plan = helpGridLayout({
      panel: { x: 0, y: top, w: width, h: this.mainRows - top },
      count: HELP_CARDS.length,
      columns: HELP_COLUMNS,
      parts: { cap: { w: widest, h: HELP_CAP.h }, mouse: GESTURE_SIZE, sketch: SKETCH_SIZE, arrow: { w: HELP_ARROW.width, h: HELP_ARROW.height } },
      keys: { w: keysWidth, h: BAR_BUTTON_HEIGHT },
    });
    layer.add(new PixelImage(this, 0, top, panelBitmap(Math.max(5, width), plan.height, 'panel')));
    HELP_CARDS.forEach((card, i) => {
      const at = plan.cards[i]!;
      if (card.key) {
        const word = capWord(card.key);
        const cap = keyCap(capWidth(word), HELP_CAP.h);
        const capImage = new PixelImage(this, at.capRight - cap.width, at.capY, cap);
        layer.add(capImage);
        layer.add(word.setPosition(capImage.x + Math.floor(HELP_CAP.pad / 2), capImage.y + 2));
      }
      // the mouse, the staff before and after and the arrow: sharp shapes on the sharp screen (d338), the pixel pictures' boxes
      layer.add(this.helpPicture(at.mouse, gesturePicture(card.gesture), () => gestureShape(card.gesture)).setName(`helpMouse.${i}`));
      layer.add(this.helpPicture(at.before, staffSketch(card.before), () => sketchShape(card.before)));
      layer.add(this.helpPicture(at.arrow, HELP_ARROW, () => HELP_ARROW_SHAPE));
      layer.add(this.helpPicture(at.after, staffSketch(card.after), () => sketchShape(card.after)));
    });
    const k = plan.keys;
    this.buttonOn(layer, { x: k.x + k.w / 2, y: k.y + k.h / 2, width: k.w, height: k.h, label: t('editor.help.keys'), tooltip: t('editor.help.keys.tip'), onClick: () => this.startKeyTour() });
  }

  /** A picture of the F1 help at `at`: its sharp shape on the sharp screen (d338), else its pixel picture. */
  private helpPicture(at: { x: number; y: number }, pixel: Bitmap, sharp: () => SharpIcon): PixelImage | SharpImage {
    return this.sharpText ? new SharpImage(this, at.x, at.y, sharp(), new Map(), this.root.scaleX) : new PixelImage(this, at.x, at.y, pixel);
  }

  /**
   * F1 with the vim keys on (ft_1_02e.AC8): their keymap over the staff from `top` (art rows), in columns by group (move, edit,
   * insert, the : line), the keys as they are typed and what each does; the tools' own keys still show on their buttons.
   */
  private drawVimHelp(top: number): void {
    const { width } = this.px;
    const layer = this.overStaff();
    const height = this.mainRows - top;
    layer.add(new PixelImage(this, 0, top, panelBitmap(Math.max(5, width), height, 'panel')));
    // the text is drawn on the fine grid (d110), half an art pixel to a font pixel, so the whole keymap fits over the staff
    const fine = 1 / ART_DETAIL;
    const pad = 4;
    const lineRows = (CELL_HEIGHT + 1) * fine;
    const columns = vimHelpColumns(VIM_HELP, Math.max(1, Math.floor((height - 2 * pad) / lineRows)));
    const columnWidth = Math.floor((width - 2 * pad) / columns.length);
    const text = (x: number, y: number, words: string, color: number, keepCase = false) => layer.add(this.sceneText(x, y, words, { color, keepCase }).setScale(fine));
    columns.forEach((lines, i) => {
      const x = pad + i * columnWidth;
      // the keys as typed (keepCase: G is not g), then what they do, after the widest keys of the column
      const keysWidth = (Math.max(...lines.map((l) => (l.kind === 'row' ? this.textWidth(l.keys) : 0))) + 12) * fine;
      lines.forEach((line, row) => {
        const y = top + pad + row * lineRows;
        if (line.kind === 'title') return void text(x, y, t(line.text), C.gold);
        text(x, y, line.keys, C.white, true);
        text(x + keysWidth, y, t(line.does), C.white);
      });
    });
  }

  /**
   * Kiur's tour of the keys on the staff (ft_1_33.AC3), through the first-run intro's spotlight (ft_1_31): the cursor is
   * shown first, where writing goes on; the help panel is hidden while it runs and is there again after it. The piece is not
   * touched.
   */
  private startKeyTour(): void {
    if (this.touring || this.menuOpen || !this.scene.isActive()) return;
    if (!this.keyCursor) this.setKeyCursor(this.defaultCursor());
    this.touring = true;
    this.redraw();
    const steps = KEY_TOUR.map((step) => ({ spot: this.tourSpot(step.spot), text: t(step.line) }));
    // the screen runs again a frame after the overlay closes: the help comes back then
    this.events.once('resume', () => {
      this.touring = false;
      this.redraw();
    });
    void openOverlay(this, 'intro', { steps, skippable: false });
  }

  /** Where a thing the keys tour shows is, in art pixels of the whole screen; null when it is not drawn. */
  private tourSpot(spot: KeyTourSpot): Rect | null {
    const scale = this.px.scale;
    const fromScreen = (x1: number, y1: number, x2: number, y2: number): Rect => ({ x: Math.floor(x1 / scale), y: Math.floor(y1 / scale), w: Math.ceil((x2 - x1) / scale), h: Math.ceil((y2 - y1) / scale) });
    if (spot === 'band') {
      const bandTop = this.bandTop;
      return bandTop === null ? null : { x: 0, y: this.mainTopRows + bandTop, w: this.px.width, h: this.stripHeight };
    }
    const c = this.keyCursor;
    const bar = c && this.layout ? this.layout.bars[c.bar] : undefined;
    const system = bar && this.layout ? this.layout.systems[bar.system] : undefined;
    if (!c || !bar || !system || system.page !== this.page) return null;
    const S = this.layout!.staffSpace;
    if (spot === 'bar') return fromScreen(this.staffLeft + bar.x, this.staffTop + system.topLineY - 2 * S, this.staffLeft + bar.x + bar.width, this.staffTop + system.bottomLineY + 2 * S);
    const staff = system.staves.find((st) => st.trackId === c.hand.toLowerCase());
    const at = this.pointForNote(c);
    if (!staff || !at) return null;
    return fromScreen(at.x - 1.5 * S, this.staffTop + staff.topLineY - 2 * S, at.x + 1.5 * S, this.staffTop + staff.bottomLineY + 2 * S);
  }

  /** The card of the "?" leads on to the panel F1 opens here. */
  override helpDoors(): ReturnType<PixelScene['helpDoors']> {
    return [{ label: t('help.keys'), open: () => { if (!this.shortcutsShown) this.toggleShortcuts(); } }];
  }

  /** F1: the keys on every band item and the mouse picture over the staff (ft_1_33), or neither. */
  private toggleShortcuts(): void {
    this.shortcutsShown = !this.shortcutsShown;
    this.redraw();
  }

  /** The dynamic the button would set next (pp to ff, then none, at 6): D then Enter does what a click does. */
  private nextDynamicIndex(): number {
    const next = nextDynamic(this.selected ? findNote(this.piece, this.selected)?.dynamic : undefined);
    return next === undefined ? DYNAMICS.length : DYNAMICS.indexOf(next);
  }

  /** The dynamics for the selected note, pp to ff and none, the one it has lit; then the two wedges from it (core_09.AC111) and the words (core_09.AC119). */
  private dynamicItems(walk: 'pointer' | 'keyboard' = 'pointer'): MenuItem[] {
    const ref = this.selected, current = ref ? findNote(this.piece, ref)?.dynamic : undefined;
    const set = (mark: (typeof DYNAMICS)[number] | undefined) => () => {
      if (!this.selected) return this.say(t('editor.dyn.none'), MESSAGE_MS);
      this.apply(setDynamic(this.piece, this.selected, mark), this.selected);
      this.showDynamic(mark);
    };
    // no mark: the dashed empty picture, named in its tooltip (the marks keep their case: pp is not PP)
    const dynamics = [...DYNAMICS, undefined].map((mark): MenuItem => ({ ...(mark ? { label: mark, keepCase: true, icon: dynamicPicture(mark), fineIcon: true } : { label: t('editor.dyn.off'), icon: TOOL_ICONS.blank }), active: mark === current, ...(ref ? { preview: this.notesPreview(() => setDynamic(this.piece, ref, mark)) } : {}), onPick: set(mark) }));
    return [...dynamics, ...this.wedgeItems(), ...this.wordsItem(walk)];
  }

  /** The words along the staff (core_09.AC119): a menu of its own, too many for the ring; lit while the note has one. */
  private wordsItem(walk: 'pointer' | 'keyboard'): MenuItem[] {
    const ref = this.selected, now = ref ? wordAt(this.piece, ref) : undefined;
    if (!ref) return [];
    return [{ label: t('editor.words'), icon: itemPicture('words'), fineIcon: true, tooltip: now === undefined ? t('editor.words.tip') : t('editor.words.now', { word: now }), active: now !== undefined, apart: true, shortcut: '0', onPick: () => this.openWords(ref, walk) }];
  }

  /**
   * The words for the note, in rows by what they do, over or under its line so the note and its word stay in sight. The word
   * it has is lit and a press takes it away; one that came in with the piece and is not on offer stands last.
   */
  private openWords(ref: NoteRef, walk: 'pointer' | 'keyboard'): void {
    const layout = this.layout, now = wordAt(this.piece, ref);
    const glyph = layout?.notes.find((n) => { const r = this.refOf(n.index); return r !== null && sameRef(r, ref); });
    const system = layout?.systems[glyph?.system ?? -1];
    if (!glyph || !system || !layout) return;
    const own = now !== undefined && !(WORD_CHOICES as readonly string[]).includes(now) ? [now] : [];
    const items = [...WORD_CHOICES, ...own].map((word): MenuItem => {
      const lit = word === now, edit = () => toggleWord(this.piece, ref, word);
      return { label: word, keepCase: true, active: lit, tooltip: own.includes(word) ? t('editor.words.remove') : lit ? t('editor.words.lit', { meaning: t(`editor.word.${word as WordChoice}`) }) : t(`editor.word.${word as WordChoice}`), preview: this.wordPreview(edit), onPick: () => this.apply(edit(), ref) };
    });
    const S = layout.staffSpace, { scale } = this.px;
    const top = (this.staffTop + system.topLineY - 4 * S - this.root.y) / scale, bottom = (this.staffTop + system.bottomLineY + 5 * S - this.root.y) / scale;
    const anchor = { rect: { x: (this.staffLeft + glyph.column - this.root.x) / scale, y: top, width: 1, height: bottom - top } };
    this.openMenu(anchor, items, { cell: WORD_CELL, columns: WORD_COLUMNS, groups: WORD_GROUPS, least: 10, open: 'below', walk, tapShows: true });
  }

  /** The word an edit writes, in the cursor's blue where the staff will have it, in place of the one there; one taken away is red (d286). */
  private wordPreview(edit: () => Edit): (on: boolean) => void {
    return (on) => {
      this.itemGhostGraphics().clear();
      for (const text of this.wordGhosts.splice(0)) text.destroy();
      this.staffView?.hideWords([]);
      const { layout, chart } = this, made = on ? edit() : null;
      if (!layout || !chart || !made?.ok) return;
      const next = toChart(made.piece, { id: this.id ?? DRAFT_ID });
      const was = { chart, layout }, after = { chart: next, layout: editorStaff(made.piece, next, this.staffViewport(), this.piece) };
      const draw = (words: readonly WordGlyph[], ink: number) => {
        for (const w of words) {
          if (layout.systems[w.system]?.page !== this.page) continue;
          const text = this.add.text(this.staffLeft + w.x, this.staffTop + Math.max(w.y, WORD_TOP * layout.staffSpace), w.text, { fontFamily: STAFF_FONT, fontStyle: 'bold italic', fontSize: `${Math.round(layout.staffSpace * WORD_SIZE)}px`, color: hexCss(ink) }).setOrigin(0, 0.5).setDepth(10);
          this.wordGhosts.push(text.setScale(Math.min(1, w.width / text.width)));
        }
      };
      const gone = addedWords(after, was, layout), come = addedWords(was, after);
      if (come.length > 0) this.staffView?.hideWords(gone.map((w) => w.index));
      else draw(gone, DEFAULT_THEME.wrong);
      draw(come, DEFAULT_THEME.cursor);
    };
  }

  /**
   * The two loudness wedges (core_09.AC111). With bars selected: over the notes of one hand there, that of the staff pressed; one
   * that holds them all is lit, and a second press takes it away. On a note: from it to the note clicked next, or the lit wedge over it away.
   */
  private wedgeItems(): MenuItem[] {
    const sel = this.barSel, ref = this.selected;
    const hand = sel ? this.barsHand(sel) : ref?.hand ?? null;
    if (!hand) return [];
    const now = sel ? wedgeOverBars(this.piece, hand, sel) : wedgeAt(this.piece, ref!)?.kind ?? null;
    return HAIRPINS.map((kind, i): MenuItem => {
      const lit = kind === now, edit = () => (sel ? toggleWedgeBars(this.piece, hand, sel, kind) : lit ? removeWedge(this.piece, ref!) : wedgeInto(this.piece, ref!, ref!, kind));
      const span = sel ? `${hand}${sel.from}-${sel.to}` : `${hand}${ref!.bar}:${ref!.start}`;
      return {
        label: t(`editor.wedge.${kind}`), icon: itemPicture(`wedge.${kind}`), fineIcon: true, active: lit, apart: !sel && i === 0,
        tooltip: t(lit ? 'editor.wedge.remove' : sel ? `editor.wedge.${kind}.bars` : `editor.wedge.${kind}.tip`),
        preview: lit ? this.removalPreview(edit) : this.itemPreview(`wedge:${kind}:${span}`, edit),
        // a note pressed inside the bars stays selected, so the bubble opened again has the same slots
        onPick: () => (sel || lit ? this.apply(edit(), ref) : this.armLine(kind)),
      };
    });
  }

  /** One mark of how a note is played, on or off by a press, its own lit, shown first over the staff (core_09.AC112). */
  private markItem(kind: Articulation, lit: boolean, key: string, edit: () => Edit, keep: NoteRef | null, apart = false): MenuItem {
    return { label: t(`editor.mark.${kind}`), icon: itemPicture(`mark.${kind}`), fineIcon: true, tooltip: t(`editor.mark.${kind}.tip`), active: lit, apart, preview: lit ? this.removalPreview(edit) : this.itemPreview(`mark:${kind}:${key}`, edit), onPick: () => this.apply(edit(), keep) };
  }

  /** With bars selected: the wedges and the marks over the notes of one hand there; a fermata is for one note, so not here. */
  private barMarkItems(): MenuItem[] {
    const sel = this.barSel, hand = sel && this.barsHand(sel);
    if (!sel || !hand) return [];
    const marks = NOTE_MARKS.filter((kind) => kind !== 'fermata').flatMap((kind, i): MenuItem[] => {
      const edit = () => toggleMarkBars(this.piece, hand, sel, kind);
      return edit().ok ? [this.markItem(kind, markOverBars(this.piece, hand, sel, kind), `${hand}${sel.from}-${sel.to}`, edit, this.selected, i === 0)] : [];
    });
    return [...this.wedgeItems(), ...marks];
  }

  /** The staff the played notes go on: Auto, treble, bass, the one in use lit; the default is the next, so M then Enter does what a click does. */
  private staffItems(): MenuItem[] {
    return STAFF_ORDER.map((mode) => ({ label: t(STAFF_LABEL[mode]), active: mode === this.staffMode, onPick: () => {
      this.staffMode = mode;
    } }));
  }

  /** The keys of single tools: the lengths, 0 (notes or rests) and the spacebar (a rest while held). True when taken. */
  private toolKey(e: KeyboardEvent, ctrl: boolean): boolean {
    const take = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    // End on the number pad with NumLock off, not the 1 of a whole note
    if (e.code === 'Numpad1' && e.key === 'End' && e.shiftKey && !ctrl) {
      take();
      this.pickRest();
      return true;
    }
    const length = KEY_LENGTHS[e.code];
    if (length && !ctrl) {
      take();
      if (!e.repeat) this.chooseLength(length);
      return true;
    }
    if ((e.code === 'Digit0' || e.code === 'Numpad0') && !ctrl) {
      take();
      // with several notes picked 0 is only the menu's own number for twice as long
      if (!e.repeat && this.toolNotes().length < 2) this.toggleEntry();
      return true;
    }
    if (e.code === 'Space' && !ctrl) {
      take();
      if (!e.repeat && this.writeMode === 'step') this.keyDown('space', this.nowMs());
      return true;
    }
    return false;
  }

  /**
   * Esc closes an open menu first, then the time panel.
   * True when the key is taken here.
   */
  private menuOrPanelKey(e: KeyboardEvent): boolean {
    const take = () => {
      e.preventDefault();
      e.stopPropagation();
      return true;
    };
    if (e.code === 'Escape' && this.menuOpen) {
      this.closeMenu();
      return take();
    }
    // Esc closes the F1 help before anything else on the screen; Enter there starts Kiur's tour of the keys (ft_1_33.AC3)
    if (e.code === 'Escape' && this.shortcutsShown) {
      this.toggleShortcuts();
      return take();
    }
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && this.shortcutsShown) {
      take();
      this.startKeyTour();
      return true;
    }
    // the A time's question: Enter takes the guess, Esc closes it (it asks again when the cursor leaves the first bar)
    if (this.meterAsk !== null) {
      if (e.code === 'Enter' || e.code === 'NumpadEnter') this.confirmMeter(this.meterAsk);
      else if (e.code === 'Escape') {
        this.dropMeterAsk();
      }
      // every other key waits while the question is open: nothing is written behind it
      return take();
    }
    // a time tried on a written piece (ft_1_02d.AC56): Enter takes it, Esc drops it, the time's keys try another; no other
    // key acts while the staff shows the try
    if (this.meterTry) {
      this.meterTryKey(e);
      return take();
    }
    // the time panel's own keys (ft_1_02d.AC21): digits, the arrows, Enter and Esc are the panel's, never the note's
    if (this.panel === 'time' && this.timeBar > 0) {
      this.meterTryKey(e);
      return take();
    }
    if (this.panel === 'time') return this.timePanelKey(e) && take();
    return false;
  }

  /**
   * Where on the canvas a note of `hand` at `start` ticks into `bar` with this pitch is drawn (screen pixels): the inverse of
   * a click, for tests and later for a guided tour.
   */
  pointForNote(place: { hand: EditorHand; bar: number; start: number; step: Step; octave: number }): { x: number; y: number } | null {
    if (!this.layout || !this.chart) return null;
    const bar = this.layout.bars[place.bar];
    const staff = bar ? this.layout.systems[bar.system]?.staves.findIndex((s) => s.trackId === place.hand.toLowerCase()) : -1;
    if (!bar || staff === undefined || staff < 0) return null;
    // under an octave line a key is printed away from where it sounds (core_09.AC110)
    const position = staffPosition({ step: place.step, alter: 0, octave: place.octave - octavesUpOf(this.piece, place) }, clefAt(this.piece, place));
    const at = pointOf(this.layout, this.chart, { bar: place.bar, start: place.start, staff, position });
    return at ? { x: this.staffLeft + at.x, y: this.staffTop + at.y } : null;
  }

  // ------------------------------------------------------------------------------------------------------------ edits

  /** An edit refused: why, and the notes in the way flash. */
  private refuse(reason: Refusal, at: readonly NoteRef[]): void {
    this.say(t(`editor.why.${reason}` as StringKey), MESSAGE_MS);
    const wrong = at.map((n) => this.indexOf(n)).filter((i) => i >= 0);
    if (wrong.length === 0) return;
    this.staffView?.flashWrong(wrong);
    this.flashTimer?.remove();
    this.flashTimer = this.time.delayedCall(FLASH_MS, () => this.staffView?.flashWrong(null));
  }

  /** Keep an edit (and select `select`), or say why it was refused and flash the note it was about. `shift`: the bars it put in or took out. */
  private apply(edit: Edit, select: NoteRef | null, shift?: BarShift, picked: readonly NoteRef[] = []): void {
    // ft_Y_15: one test of `on` while the debug log is off
    if (debugLog.on) debugLog.log('edit', `${edit.ok ? 'ok' : `refused ${edit.reason}`}${select ? ` ${select.hand} bar ${select.bar} at ${select.start}` : ''}`);
    if (!edit.ok) {
      return this.refuse(edit.reason, select ? [select] : []);
    }
    // a pick waits for the next note click (core_09.AC13); an edit keeps it while its note still exists
    // any other edit (an item pressed) ends the repeat's pick, so later clicks write again
    if (this.repeatPick) this.disarm();
    const waits = this.arcFrom ?? this.lineFrom?.ref;
    if ((waits && !findNote(edit.piece, waits)) || (this.graceFor && !findNote(edit.piece, this.graceFor))) this.disarm();
    this.keepFixBars();
    const before = this.piece;
    this.keepPick();
    this.history = push(this.history, keptPiece(edit.piece, this.barFloor()));
    this.keepCursorPlace(before);
    this.autoAt.set(this.history.present, this.meterAuto);
    if (shift && this.fix) this.fixAt.set(this.history.present, shiftedNumbers(this.fix.bars, shift));
    this.resync();
    this.selected = select && findNote(this.piece, select) ? select : null;
    this.picked = picked;
    if (picked.length > 0 || this.selected) this.barSel = null;
    this.say(this.pickMessage());
    // the A time: a first bar written to its end asks for its time at once
    if (this.askMeter(0)) return;
    this.refreshStaff();
  }

  /** The keyboard's cursor stays on the line or space it is on when the octave line over it comes or goes (core_09.AC110) or the clef changes. */
  private keepCursorPlace(before: EditorPiece): void {
    const c = this.keyCursor, after = this.history.present;
    if (!c) return;
    // the same cursor while nothing over it changed
    this.keyCursor = cursorKept(before, after, c);
  }

  /** The bars to fix are those kept for the piece shown; a piece with none kept has the ones in use. */
  private keepFixBars(): void {
    if (!this.fix) return;
    const kept = this.fixAt.get(this.history.present);
    if (kept) this.fix = { ...this.fix, bars: kept };
    else this.fixAt.set(this.history.present, this.fix.bars);
  }

  private change(next: EditorPiece): void {
    this.apply({ ok: true, piece: next }, null);
  }

  /**
   * One press of a pick-up button (core_09.AC30): one beat longer or shorter, from none up to one beat less than the bar,
   * stopping at the ends. An edit: the first bar's notes keep where they sound, refused where they or the last bar's do not fit.
   */
  private stepPickup(direction: 1 | -1): void {
    this.takePickup(Math.max(0, Math.min(this.piece.beats - 1, (this.piece.pickup ?? 0) + direction)));
  }

  private takePickup(beats: number): void {
    if (beats !== (this.piece.pickup ?? 0)) this.apply(setPickup(this.piece, beats), null);
  }

  /** The piece in progress, kept for when the editor opens again: after Try it, and after a visit to Settings. */
  private stash(): void {
    if (this.slideIsOpen) this.closeMenu();
    this.stopTake();
    this.player?.stop();
    this.flushEntry();
    EditorScene.returning = { id: this.id, song: this.song, history: this.history, saved: this.saved, length: this.length, meterAuto: this.meterAuto, fix: this.fix, partBars: this.partBars };
  }

  protected override beforeSettings(): void {
    this.stash();
  }

  /** The selected note's alter (1 sharp, -1 flat, 0 natural), or null when no note is selected. */
  private selectedAlter(): Alter | null {
    return commonAlter(this.piece, this.toolNotes());
  }

  /** The accidental item: the selected note goes sharp, then flat, then natural, then sharp again (core_09.AC8). */
  private cycleAccidental(): void {
    if (this.toolNotes().length === 0) return this.say(t('editor.acc.none'), MESSAGE_MS);
    // picked notes with different signs start at the sharp
    this.accidental(nextAlter(this.selectedAlter() ?? 0));
  }

  /** The accidental item shows the selected note's sign (a sharp while none is selected). */
  private showAccidental(): void {
    const sign = ACCIDENTAL_SIGN[this.selectedAlter() ?? 1];
    this.accidentalButton?.setIcon(itemPicture(sign));
    this.accidentalButton?.setLabel(t(`editor.acc.${sign}`));
  }

  /** The sharp, flat or natural tool: it changes the selected note only (core_09.AC8), or every note picked (ft_1_02g.AC4). */
  private accidental(alter: Alter): void {
    if (this.pick()) return this.applyToPick(setAlters(this.piece, this.toolNotes(), alter));
    if (!this.selected) return this.say(t('editor.acc.none'), MESSAGE_MS);
    this.apply(setAlter(this.piece, this.selected, alter), this.selected);
  }

  /** One step round the circle of fifths, the mode kept, from seven flats to seven sharps (ft_1_02f.AC8). */
  private stepKey(direction: 1 | -1): void {
    const fifths = Math.max(-7, Math.min(7, this.piece.fifths + direction));
    if (fifths === this.piece.fifths) return;
    this.chooseKey(fifths, this.piece.mode);
  }

  /** The new piece card asked on every new piece, or not (ft_1_02f.AC8), kept on this device. */
  private toggleAskOnNew(): void {
    this.askOnNew = !this.askOnNew;
    this.savePrefs();
    this.redraw();
  }

  private stepBpm(direction: 1 | -1): void {
    const next = stepBpm(this.piece, direction);
    if (next !== this.piece) this.change(next);
  }

  /** The lengths the bar in hand can hold, in its own time: the selected note's, else the cursor's (core_09.AC108). */
  private lengthsHere(): EditorLength[] {
    return lengthsFor(meterAtBar(this.piece, this.selected?.bar ?? this.keyCursor?.bar ?? 0));
  }

  private chooseLength(length: EditorLength): void {
    if (!this.lengthsHere().includes(length)) {
      this.say(t('editor.why.bar-line'), MESSAGE_MS);
      return;
    }
    this.length = length;
    this.showLength();
    if (this.pick()) return this.applyToPick(setLengths(this.piece, this.toolNotes(), length));
    const one = this.selected;
    const whole = this.soundingNotes();
    if (one && whole.length > 1) this.applyToPick(setLengths(this.piece, whole, length));
    else if (one) this.applyLength(setLength(this.piece, one, length), one, () => setLengths(this.piece, [one], length));
  }

  /**
   * The wheel over a group of the time panel steps that value (the notes' and the rests' items are the band's:
   * the wheel there picks the next length of the item's menu and writes with that item, ft_1_20.AC16).
   * True when the wheel was over the panel.
   */
  private wheelOverControls(p: Phaser.Input.Pointer, dy: number): boolean {
    const x = (p.x - this.root.x) / this.px.scale;
    const y = (p.y - this.root.y) / this.px.scale;
    const foot = (this.mainTop - this.root.y) / this.px.scale + this.mainRows;
    if (this.panel !== 'time' || y < foot - this.panelHeight() || y >= foot) return false;
    // the panel's second line (the key and the tempo) is the lower one
    const line = this.panelHeight() > PIECE_PANEL && y >= foot - PIECE_PANEL ? 1 : 0;
    const group = this.timeGroups.find((g) => g.line === line && x >= g.from && x < g.to);
    // a touchpad's many small moves add up to a step, as over the strip's numbers (ft_1_20.AC33)
    if (group) this.wheelSlide(dy, (direction) => group.step(direction));
    return true;
  }

  /** The Note / Rest switch: a click on a shadow writes a note or a rest of the selected length. */
  private toggleEntry(): void {
    this.entry = this.entry === 'note' ? 'rest' : 'note';
    // the writer cell, always armed (purple), turns to what a click writes now
    this.lengthItem?.setLabel(t(`editor.entry.${this.entry}`));
    this.lengthItem?.setTooltip(t(`editor.entry.${this.entry}.tip`));
    this.showLength();
  }

  /** The band's picture of a length: the note or the rest a click writes, on its scrap of parchment (`itemArt.ts`). */
  private lengthPicture(length: EditorLength, kind: EntryMode = this.entry): Bitmap {
    return itemPicture(`${kind}.${length}` as ItemSign);
  }

  /** Notes or rests from now on (the item pressed, its key or its wheel). */
  private setEntry(kind: EntryMode): void {
    if (this.entry !== kind) this.toggleEntry();
  }

  /** The dynamic item shows the selected note's mark on its scrap (blank for none). */
  private showDynamic(mark: Dynamic | undefined): void {
    this.dynamicButton?.setIcon(dynamicPicture(mark));
    this.dynamicButton?.setLabel(mark ?? '-');
  }

  /** The Length item shows the length a click writes, as a note or a rest. */
  private showLength(): void {
    // the strip cell shows the sign alone, as it was built (`stripSign`): the whole scrap would cover the cell
    this.lengthItem?.setIcon(this.stripSign(this.lengthPicture(this.length)));
  }

  /**
   * The Length item's menu (the inventory holds one note and pressing it opens the choice of every
   * duration): every length as the note or rest a click writes, the one in use lit, those the bar cannot hold greyed.
   */
  private lengthItems(kind: EntryMode, ofNote?: EditorLength | null): MenuItem[] {
    // opening the notes' or the rests' menu writes with that item from now on; the bubble on a note (`ofNote`, its length)
    // changes that note and leaves notes or rests as they are (ft_1_02d.AC55)
    if (ofNote === undefined) this.setEntry(kind);
    const allowed = this.lengthsHere();
    // with a note selected a pick changes its length: a length that does not fit it there is greyed too (ft_1_02d.AC39)
    const notes = this.soundingNotes();
    const fits = (l: EditorLength) => allowed.includes(l) && (notes.length === 0 || setLengths(this.piece, notes, l).ok);
    const items: MenuItem[] = LENGTH_ORDER.map((l) => ({
      label: t(`editor.length.${l}` as StringKey), icon: this.lengthPicture(l, kind), fineIcon: true, active: l === (ofNote === undefined ? this.length : ofNote), disabled: !fits(l), onPick: () => this.chooseLength(l),
    }));
    // a passage also as a whole at half or twice its lengths
    return kind === 'note' && this.toolNotes().length > 1 ? [...items, ...this.scaleItems()] : items;
  }

  /** The title field of the new piece card takes the typing, ringed; Enter or Tab then gives the keys to the card's panel. */
  private askTitleOnCard(): void {
    if (!this.newCard || !this.scene.isActive()) return;
    this.titleInput?.focus();
    this.titleInput?.select();
  }

  /** The bar where the key shown in `bar` was set, and the time (0: the piece's own). */
  private keyStart(bar: number): number {
    return changeStart(keyChanges(this.piece), bar);
  }

  private timeStart(bar: number): number {
    return changeStart(meterChanges(this.piece), bar);
  }

  /** The time panel for the time from `bar` on (core_09.AC109): at the piece's start the whole panel. */
  private openTime(bar: number): void {
    // a press on the sign whose panel is open closes it, on another one moves the panel there
    if (this.panel !== null && this.timeBar !== bar) this.panel = null;
    this.openPanel('time', bar);
  }

  /** Opens the time panel over the staff's foot, or closes it when it is open. */
  private openPanel(kind: 'time', bar = 0): void {
    this.panel = this.panel === kind ? null : kind;
    this.timeBar = bar;
    this.newCard = false;
    // closing the panel drops a time tried in it (ft_1_02d.AC56)
    if (this.panel === null) this.meterTry = null;
    this.timeKeys = TIME_PANEL_START;
    this.titleInput?.blur();
    this.redraw();
  }

  /** Whether the pointer is on a button or the open time panel over the staff. */
  private overStaffControls(p: Phaser.Input.Pointer): boolean {
    if (this.pointerOnButton(p)) return true;
    const foot = this.mainTop + this.mainRows * this.px.scale;
    return this.panel !== null && p.y >= foot - this.panelHeight() * this.px.scale && p.y < foot;
  }

  /** Another page of lines, when the bars take more lines than the screen shows. */
  private turnPage(direction: 1 | -1, withCursor = this.keyCursor !== null): void {
    const pages = this.layout?.pageCount ?? 1;
    const page = Math.max(0, Math.min(pages - 1, this.page + direction));
    if (page === this.page) return;
    this.page = page;
    // Page Up and Down (and the buttons while the cursor is shown) put the keyboard cursor on the page's first bar (ft_1_02d.AC15)
    // what is picked stays picked, so notes of two pages can be picked together (ft_1_02g.AC1)
    if (withCursor && this.layout && !this.meterModal() && !this.pick()) {
      const c = this.keyCursor ?? this.defaultCursor();
      const bar = firstBarOfPage(this.layout, page);
      this.setKeyCursor({ ...c, bar, start: 0 }, true);
      // the A time's question may have stopped the move: the page is turned all the same
      if (this.keyCursor?.bar === bar) return;
    }
    this.refreshStaff(true);
  }

  /**
   * A finger button: the selected note gets this finger (ft_1_02d.AC4), and the fingers AUTO wrote in that bar of its hand
   * are fitted again around it (ft_1_02d.AC23), in one undo step. The author's own fingers never change.
   */
  private setFingerTo(finger: 1 | 2 | 3 | 4 | 5 | null): void {
    if (this.pick()) return this.applyToPick(setFingers(this.piece, this.toolNotes(), finger));
    if (!this.selected) return this.say(t('editor.finger.none'), MESSAGE_MS);
    this.apply(this.oneFinger(this.selected, finger), this.selected);
  }

  /** A finger set on one note, the ones AUTO wrote in its bar fitted again around it. */
  private oneFinger(ref: NoteRef, finger: 1 | 2 | 3 | 4 | 5 | null): Edit {
    const edit = setFinger(this.piece, ref, finger);
    return edit.ok ? { ok: true, piece: autoFingers(edit.piece, this.fingerLevel(), { hand: ref.hand, bar: ref.bar }).piece } : edit;
  }

  /** The piece's own level, the one it is saved and practised at, for AUTO fingers and the arrows: its hand positions (content/curriculum/levels.json). */
  private fingerLevel(): LevelDefinition {
    const piece = this.piece;
    if (this.fingerLevelOf?.piece !== piece) {
      // the lowest level the piece fits, as its meta file says (compileOwn); checked once per change, not per redraw
      const level = piece.notes.length === 0 ? LEVEL_TABLE[0]!.level : compileOwn(piece, { id: this.id ?? DRAFT_ID, author: '' }).level;
      this.fingerLevelOf = { piece, level: LEVEL_TABLE.find((l) => l.level === level) ?? LEVEL_TABLE[0]! };
    }
    return this.fingerLevelOf.level;
  }

  /**
   * AUTO: the fingers of the notes that have none, and the ones AUTO wrote before fitted again around the author's, the
   * easiest fingering with the piece's level's hand position first (ft_1_02d.AC13, AC23, ft_1_30).
   */
  private autoFillFingers(): void {
    const result = autoFingers(this.piece, this.fingerLevel());
    if (result.filled + result.changed === 0) return this.say(t('editor.finger.auto.none'), MESSAGE_MS);
    this.change(result.piece);
    if (result.unfilled > 0) this.say(t('editor.finger.auto.some', { n: result.unfilled }), MESSAGE_MS);
  }

  /** The finger of the selected note: none, then 1 to 5, then none again (ft_1_02d.AC4). Only that note changes. */
  /**
   * F (ft_1_02d.AC4, AC19): the finger menu numbered 1 to 5, 6 for AUTO and 0 for no finger. Its default is the next finger
   * after the note's own (none, 1 to 5, none), so F then Enter or an arrow steps the finger as F used to.
   */
  private fingerKey(): void {
    const current = this.selected ? findNote(this.piece, this.selected)?.finger ?? 0 : 0;
    const fingers = this.fingerItems();
    const items = [...fingers, { label: '-', keepCase: true, tooltip: t('editor.finger.tip'), onPick: () => this.setFingerTo(null) }];
    // 6 is AUTO only while it is offered (ft_1_02d.AC39); 0 is always no finger
    const keys = fingers.length > 5 ? ['1', '2', '3', '4', '5', '6', '0'] : ['1', '2', '3', '4', '5', '0'];
    this.openKeyMenu('fingers', items, this.pick() ? items.length : current === 5 ? items.length - 1 : current, FINGER_MENU_CELL, items.length, keys);
  }

  /** COPY: exactly what is picked: the notes, one or many, or the bars. */
  private copyBar(): void {
    const range = this.barSel;
    const notes = this.toolNotes();
    if (!range && notes.length > 0) {
      this.noteClip = copyNotes(this.piece, notes);
      this.freshNotes = notes;
      return this.say(t('editor.copy.notes', { count: notes.length }), MESSAGE_MS);
    }
    if (!range) return this.say(t('editor.copy.none'), MESSAGE_MS);
    this.noteClip = null;
    this.barClip = copyBars(this.piece, range);
    this.clipRange = range;
    this.say(t('editor.copy.done'), MESSAGE_MS);
  }

  /**
   * CUT: the selected bars go to the clip and are taken out, so the later bars move back. The
   * selection goes and the anchor stays on the cut bar, so Ctrl+V puts the bars back there instead of over the bars that moved in.
   * One hand's bars are emptied and stay picked: the other hand still needs them (ft_1_02g.AC5).
   */
  private cutSelection(): void {
    const sel = this.barSel, notes = this.toolNotes();
    if (!sel && notes.length > 0) {
      this.copyBar();
      this.deleteSelected();
      // the cursor stays where they were, so a paste puts them back
      this.setKeyCursor(firstOf(notes), true);
      return this.say(t('editor.copy.notes', { count: notes.length }), MESSAGE_MS);
    }
    if (!sel) return this.say(t('editor.cut.none'), MESSAGE_MS);
    this.noteClip = null;
    const { from, to } = sel;
    const { clip, piece } = cutBars(this.piece, sel);
    this.barClip = clip;
    this.clipRange = null;
    this.barAnchor = from;
    if (clip.hand) this.change(piece);
    else {
      this.barSel = null;
      this.apply({ ok: true, piece }, null, { at: from, removed: to - from + 1, added: 0 });
    }
    this.say(t('editor.cut.done'), MESSAGE_MS);
  }

  /** Where a paste goes now, and what it writes over (`planPaste`): over picked notes, over their bars. */
  private pastePlan(times: 1 | 2 | 4 = 1): PastePlan | null {
    if (!this.barClip) return null;
    const at = this.barAnchor === null ? null : { bar: this.barAnchor, hand: this.barHand ?? this.barClip.hand ?? 'RH' };
    return planPaste(this.piece, this.barSel, this.pasteFresh(), at, this.barClip, times);
  }

  /** Whether the bars picked are still those just copied or pasted, so a paste goes after them. */
  private pasteFresh(): boolean {
    const sel = this.barSel, last = this.clipRange;
    return !!sel && !!last && sel.from === last.from && sel.to === last.to && oneHandOf(this.piece, sel) === oneHandOf(this.piece, last);
  }

  /**
   * PASTE with Ctrl+V, or from its menu `times` times as one undo step: after a fresh copy or paste, after the selection; over
   * another selection, which it fills; else before the last click. A paste that would write over notes warns first (`pasteMayGo`).
   */
  private pasteSelection(times: 1 | 2 | 4 = 1): void {
    if (this.noteClip) return this.pasteCopiedNotes();
    const plan = this.pastePlan(times);
    if (!plan) return this.say(t('editor.paste.none'), MESSAGE_MS);
    if (!this.pasteMayGo(plan)) return;
    if (plan.piece) this.apply({ ok: true, piece: plan.piece }, null, plan.shift ?? undefined);
    if (plan.refused) this.apply({ ok: false, reason: plan.refused }, null);
    if (!plan.bars) return;
    this.barAnchor = plan.bars.from;
    this.clipRange = plan.bars;
    this.setPick({ kind: 'bars', bars: plan.bars });
  }

  /** Where copied notes go now: right after the ones just copied or pasted, from the first note or bar picked, or from the cursor. */
  private notePlan(): ReturnType<typeof pasteNotes> | null {
    const clip = this.noteClip;
    if (!clip) return null;
    const notes = this.toolNotes();
    const sel = this.barSel;
    // over picked bars from their first bar line, whatever note comes first in them
    if (sel) return pasteNotes(this.piece, { hand: sel.hands?.[0] ?? this.barHand ?? 'RH', bar: sel.from, start: 0 }, clip);
    const at = notes.length > 0 ? firstOf(notes) : this.keyCursor;
    if (!at) return null;
    const fresh = notes.length > 0 && notes.length === this.freshNotes.length && notes.every((n) => this.freshNotes.some((m) => sameRef(n, m)));
    if (!fresh) return pasteNotes(this.piece, at, clip);
    const next = placeAt(this.piece, barStartTick(this.piece, at.bar) + at.start + clip.ticks);
    return next ? pasteNotes(this.piece, { hand: at.hand, ...next }, clip) : { ok: false, reason: 'bar', at: [], over: [] };
  }

  /** The copied notes written there and picked, so the next paste goes on after them; over notes it warns first, as bars do. */
  private pasteCopiedNotes(): void {
    const plan = this.notePlan();
    if (!plan) return this.say(t('editor.cursor.none'), MESSAGE_MS);
    if (!plan.ok) return this.refuse(plan.reason, plan.at);
    const bars = plan.notes.map((n) => n.bar);
    if (!this.pasteMayGo({ bars: { from: Math.min(...bars), to: Math.max(...bars) }, over: plan.over.length }, plan.over)) return;
    this.barSel = null;
    this.keyCursor = plan.notes[0]!;
    this.apply({ ok: true, piece: plan.piece }, plan.notes.length === 1 ? plan.notes[0]! : null, undefined, plan.notes.length > 1 ? plan.notes : []);
    this.freshNotes = plan.notes;
  }

  /**
   * Whether a paste goes on (ft_1_02d.AC37): one that would write over notes warns first, the bars it would
   * write turn red and the message says how many notes go; the same paste again does it once the warning has been seen.
   */
  private pasteMayGo(plan: Pick<PastePlan, 'bars' | 'over'>, notes?: readonly NoteRef[]): boolean {
    const warned = this.pasteWarn, bars = plan.bars;
    if (!bars || plan.over === 0) {
      this.pasteWarn = null;
      return true;
    }
    if (warned && warned.piece === this.piece && warned.from === bars.from && warned.to === bars.to && oneHandOf(this.piece, warned) === oneHandOf(this.piece, bars)) {
      if (this.time.now - warned.atMs < PASTE_CONFIRM_MS) return false;
      this.pasteWarn = null;
      return true;
    }
    this.pasteWarn = { ...bars, piece: this.piece, atMs: this.time.now, ...(notes ? { notes } : {}) };
    this.follow = bars.from;
    this.refreshStaff();
    this.say(t('editor.paste.over', { n: plan.over }), MESSAGE_MS * 4);
    return false;
  }

  /**
   * Insert: empty bars before the selection, as many as are selected; with none, one empty bar before the selected note's bar
   * or the last clicked bar. The new bars become the selection, so Insert again adds more.
   */
  private insertBlank(before?: number): void {
    const at = before ?? this.barSel?.from ?? this.selected?.bar ?? this.barAnchor;
    if (at === null) return this.say(t('editor.insert.none'), MESSAGE_MS);
    const count = this.barSel ? this.barSel.to - this.barSel.from + 1 : 1;
    const edit = insertBlankBars(this.piece, at, count);
    this.apply(edit, null, { at, removed: 0, added: count });
    if (!edit.ok) return;
    this.barSel = { from: at, to: at + count - 1 };
    this.barAnchor = at;
    this.clipRange = null;
    this.refreshStaff();
  }

  /** Shift + up or down on what is picked: every note one staff step, or an octave with Ctrl. */
  private movePicked(direction: 1 | -1, unit: 'step' | 'octave'): void {
    this.applyToPick(moveNotes(this.piece, this.toolNotes(), direction, unit));
  }

  /** Tie every repeated chord in the piece in one press (core_09.AC13). */
  private tieEverything(): void {
    const edit = tieAll(this.piece);
    // no tie found: say why, since the same pitch may be there but not right after its note
    if (!edit.ok) return this.say(t(samePitchNotAdjacent(this.piece) ? 'editor.tie.all.gap' : 'editor.tie.all.none'), MESSAGE_MS);
    this.apply(edit, this.selected);
  }

  /** Press pick, then click the note the tie or slur goes to (core_09.AC13, AC30). */
  private armArc(): void {
    if (!this.selected) return this.say(t('editor.arc.none'), MESSAGE_MS);
    const from = this.selected;
    this.disarm();
    this.arcFrom = from;
    // the message stays while the pick waits for its note
    this.say(t('editor.arc.pick'));
    this.hover(this.input.activePointer);
  }

  /** An octave line or a wedge put on or taken off: the note it was asked from stays selected, at the octave it sounds in now (core_09.AC110). */
  private applyLine(edit: Edit, ref: NoteRef): void {
    const by = edit.ok ? octavesUpOf(edit.piece, ref) - octavesUpOf(this.piece, ref) : 0;
    this.apply(edit, { ...ref, octave: ref.octave + by });
  }

  /** An octave line or a wedge from the selected note: the note clicked next is the last under it (core_09.AC110, AC111). */
  private armLine(kind: NoteLine): void {
    if (!this.selected) return this.say(t('editor.arc.none'), MESSAGE_MS);
    const ref = this.selected;
    this.disarm();
    this.lineFrom = { ref, kind };
    this.say(this.pickMessage());
    this.hover(this.input.activePointer);
  }

  /** An edit of the curves on the selected note: every curve on it taken away, or one added onward (ft_1_02d.AC57). */
  private applyArc(edit: (piece: EditorPiece, ref: NoteRef) => Edit): void {
    if (!this.selected) return this.say(t('editor.arc.none'), MESSAGE_MS);
    this.apply(edit(this.piece, this.selected), this.selected);
  }

  /**
   * The pre-note item on the selected note (core_09.AC35, d121): it arms the pick, and the next pitch picked is the grace, after
   * those the note has (core_09.AC105); the rule is `takesGrace`.
   */
  private pressGrace(): void {
    if (!this.selected) return this.say(t('editor.grace.none'), MESSAGE_MS);
    const refused = takesGrace(this.piece, this.selected);
    if (refused) return this.apply({ ok: false, reason: refused }, this.selected);
    this.disarm();
    this.graceFor = this.selected;
    this.say(t('editor.grace.pick'));
    this.hover(this.input.activePointer);
  }

  /**
   * A left click while a pre-note is armed (core_09.AC35): a place or a head on the staff gives its letter and octave to the
   * grace. False when none is armed, for a right click, and off the staff's places (the key signature area): the press then
   * goes on as usual and ends the pick.
   */
  private graceClick(p: Phaser.Input.Pointer): boolean {
    if (!this.graceFor || p.rightButtonDown() || (p.event as MouseEvent | undefined)?.button === 2) return false;
    const hit = this.hit(p);
    const pitch = this.graceAt(hit, this.graceFor);
    if (!pitch) return false;
    this.pickGrace((piece, ref) => graceFromPlace(piece, ref, pitch.step, pitch.octave));
    return true;
  }

  /** The pitch of a pre-note put where `hit` is on the staff: under an octave line or after a clef it is read as its own note is, not as the column the pointer is in (core_09.AC110, AC114). */
  private graceAt(hit: Hit | null, note: NoteRef): { step: Step; octave: number } | null {
    const at = hit?.kind === 'place' ? { ...hit, hand: this.handOf(hit.trackId) } : hit?.kind === 'note' ? this.refOf(hit.noteIndex) : null;
    return at && pitchThere(this.piece, at, note);
  }

  /** The pitch picked for an armed pre-note: the pick ends and the grace is set on its note (selected again). */
  private pickGrace(edit: (piece: EditorPiece, ref: NoteRef) => Edit): void {
    const ref = this.graceFor;
    if (!ref) return;
    this.disarm();
    this.apply(edit(this.piece, ref), ref);
  }

  /** The message of the pick that waits (a tie, a slur or a pre-note), or nothing while none waits. */
  private pickMessage(): string {
    if (this.graceFor) return t('editor.grace.pick');
    if (this.repeatPick) return t(this.repeatPick.startBar === null ? 'editor.repeat.pickStart' : 'editor.repeat.pickEnd');
    if (this.lineFrom) return isHairpin(this.lineFrom.kind) ? t('editor.wedge.pick') : t('editor.octave.pick', { sign: this.lineFrom.kind });
    return this.arcFrom ? t('editor.arc.pick') : '';
  }

  /** Whether a tie, a slur, an octave line or a wedge waits for its end note. */
  private pickWaits(): boolean {
    return this.arcFrom !== null || this.lineFrom !== null;
  }

  /** The click on the note a waiting tie or slur ends on: the pick ends and the edit is made from its first note. */
  private endPick(ref: NoteRef): void {
    const from = this.arcFrom, line = this.lineFrom;
    if (line) {
      const edit = lineInto(this.piece, line.ref, ref, line.kind);
      // a slip onto the other hand says why, and the pick goes on
      if (edit.ok) this.disarm();
      return this.applyLine(edit, line.ref);
    }
    this.disarm();
    if (from) this.apply(arcInto(this.piece, from, ref), from);
  }

  /** Ends a pick: no note is waited for any more, and its message goes. */
  private disarm(): void {
    if (this.pickWaits() || this.graceFor || this.repeatPick) this.say('');
    // the repeat's start bar was shown as a selected bar while the end was asked for
    if (this.repeatPick?.startBar !== null && this.repeatPick?.startBar !== undefined) this.barSel = null;
    this.arcFrom = this.lineFrom = null;
    this.graceFor = null;
    this.repeatPick = null;
    this.repeatButton?.setActive(false);
  }

  /** Selects a note and redraws the staff, so its arrow shows at once, also when the edit is refused. */
  private select(ref: NoteRef | null): void {
    this.selected = ref && findNote(this.piece, ref) ? ref : null;
    this.refreshStaff();
  }

  /**
   * The repeat item: a press asks for the bar the repeat starts on, then the bar it ends on, each a click
   * in that bar; a second press while it asks, or a right click, stops it. With bars selected, the repeat goes round them at
   * once; picked in the bubble a right click opened on a bar, it starts on that bar and asks only for the end. A repeat already on exactly those bars is taken away (core_09.AC20).
   */
  private pressRepeat(startAt: number | null = null): void {
    if (this.repeatPick) {
      this.disarm();
      this.refreshStaff();
      return;
    }
    if (this.barSel) {
      const { from, to } = this.barSel;
      this.apply({ ok: true, piece: repeatAround(this.piece, from, to) }, this.selected);
      return;
    }
    this.disarm();
    this.repeatPick = { startBar: null };
    // picked in the bubble a right click opened on a bar: the start sign goes on that bar, and only the end is asked (ft_1_02d.AC38)
    if (startAt !== null && startAt < this.piece.bars) return this.pickRepeatBar(startAt);
    this.say(this.pickMessage());
    this.refreshStaff();
  }

  /** A click in a bar while the repeat item asks for one: the start bar first, then the end bar. */
  private pickRepeatBar(bar: number): void {
    const pick = this.repeatPick!;
    if (pick.startBar === null) {
      this.repeatPick = { startBar: bar };
      // the start bar is shown as a selected bar until the end bar is picked
      this.barSel = { from: bar, to: bar };
      this.picked = [];
      this.say(this.pickMessage());
      this.refreshStaff();
      return;
    }
    this.disarm();
    this.apply({ ok: true, piece: repeatAround(this.piece, pick.startBar, bar) }, this.selected);
  }

  // ------------------------------------------------------------------------------------------- by the piano's notes (ft_1_90)

  /** The bar chosen by its note, whose notes and free places have the notes now. */
  private pianoBar: number | null = null;

  /**
   * What is wanted most while writing first, then the bars of the page shown; a bar chosen gives its notes, each opening
   * its options, and its free places, where writing goes on. A tie or a repeat that asks for its end is given it the same way.
   */
  protected override pianoTargets(): PianoTarget[] {
    // under the row of the title, whose field of the page's own would lie over a tag beside it
    const all = [...super.pianoTargets(), ...(this.menuOpen || this.shortcutsShown ? [] : this.pianoTitle())].map((target) => (target.name === t('editor.save') || target.name === t('editor.titleLabel') || target.twice ? { ...target, smallTagAt: { x: target.rect.x + target.rect.width / 2, y: target.rect.y + target.rect.height + NAV_TAG_SMALL.h / 2 } } : target));
    if (this.menuOpen || this.shortcutsShown) return all;
    if (this.panel !== null || this.meterModal()) {
      // the panel's own buttons, over the staff's foot: the upper line's tags stand over it, the lower one's under it. Its
      // steps may be pressed one after another; the ticks come first
      const foot = this.mainRows, top = foot - this.panelHeight(), off = NAV_TAG_SMALL.h / 2 + 1;
      const ticks = [t('editor.newCard.start'), t('editor.meter.confirm'), t('editor.meter.try.take'), t('editor.meter.try.drop')];
      const panel = all.filter(({ rect }) => rect.y >= top && rect.y < foot).map((target) => {
        const { rect, name } = target, upper = rect.y + rect.height / 2 < (top + foot) / 2;
        return { ...target, stays: !ticks.includes(name), smallTagAt: { x: rect.x + rect.width / 2, y: upper ? top - off : foot + off, tail: true } };
      });
      const ends = panel.filter(({ stays }) => !stays), steps = panel.filter(({ stays }) => stays);
      const over = steps.filter(({ smallTagAt: at }) => at.y < top), under = steps.filter(({ smallTagAt: at }) => at.y > top);
      // a line's steps down and up stand on one page of notes
      this.pianoPanelFirst = panel.length > 8 ? ends.length + over.length : Infinity;
      return [...ends, ...over, ...under, ...all.filter(({ name }) => name === t('editor.titleLabel'))];
    }
    if (this.pianoBar !== null) return this.pianoPlaces(this.pianoBar);
    const bars = this.pianoBars();
    if (this.pickWaits() || this.repeatPick) return [...bars, ...this.pianoPages(all)];
    const first = [t('editor.listen'), t('editor.undo'), t(`editor.entry.${this.entry}`), t('band.more'), t('editor.save')];
    const isFirst = ({ name, twice }: PianoTarget) => twice === true || first.includes(name);
    return [...all.filter(isFirst), ...bars, ...this.pianoTime(), ...all.filter((target) => !isFirst(target))];
  }

  /** How many of the open panel's buttons stand on the first page of notes. */
  private pianoPanelFirst = Infinity;

  /** The pages of the staff while an end is asked for, which may stand on another one; what is asked stays asked. */
  private pianoPages(all: readonly PianoTarget[]): PianoTarget[] {
    return ([['<', -1], ['>', 1]] as const).flatMap(([label, by]) => all.filter(({ name, disabled }) => name === label && !disabled)
      .map((target) => ({ ...target, press: () => this.turnPage(by, false) })));
  }

  protected override pianoFirstPage(): number {
    if (!this.menuOpen && (this.panel !== null || this.meterModal())) return this.pianoPanelFirst;
    return this.menuOpen || this.pianoAsks() ? Infinity : PIANO_FIRST;
  }

  /** Over the open panel and the tags of its upper line. */
  protected override pianoSignFoot(): number {
    if (this.menuOpen) return super.pianoSignFoot();
    // over a full tag on Listen, or over the open panel and its upper tags
    return super.pianoSignFoot() - (this.panel === null ? NAV_TAG.h + 1 : this.panelHeight() + NAV_TAG_SMALL.h + 3);
  }

  /** Something open or half chosen waits: the panel, a bar's notes, the end of a tie or a repeat. */
  private pianoAsks(): boolean {
    return this.panel !== null || this.meterModal() || this.pianoBar !== null || this.pickWaits() || this.repeatPick !== null || this.pianoWrites;
  }

  /** The lowest key gives it up, as Esc does. */
  protected override pianoHome(): boolean {
    return super.pianoHome() && !this.pianoAsks();
  }

  protected override pianoBack(): void {
    if (this.menuOpen) return super.pianoBack();
    if (this.meterAsk !== null) return this.dropMeterAsk();
    if (this.meterTry) return this.dropMeterTry();
    if (this.panel !== null) return this.openPanel('time');
    if (this.pianoBar !== null) {
      this.pianoBar = null;
      return;
    }
    this.disarm();
    this.refreshStaff();
  }

  /** The title is being written by notes: the typing stays its own as the screen stops for the next one. */
  private pianoTitles = false;

  /** The title's field, which takes the typing: the notes are then its letters. */
  private pianoTitle(): PianoTarget[] {
    const field = this.titleInput?.getBoundingClientRect(), canvas = this.game.canvas.getBoundingClientRect();
    if (!field) return [];
    const k = (canvas.width / this.scale.width) * this.px.scale;
    return [{
      name: t('editor.titleLabel'), point: () => undefined, press: () => { this.titleInput?.focus(); this.titleInput?.select(); },
      rect: { x: (field.left - canvas.left) / k - this.root.x / this.px.scale, y: (field.top - canvas.top) / k - this.root.y / this.px.scale, width: field.width / k, height: field.height / k },
    }];
  }

  /** The time signature, which opens the panel of the time, the key and the tempo. */
  private pianoTime(): PianoTarget[] {
    const time = this.layout?.timeSignatures.find((ts) => this.layout!.systems[ts.system]?.page === this.page), system = time && this.layout!.systems[time.system];
    if (!time || !system) return [];
    const k = this.px.scale, width = (2 * this.layout!.staffSpace) / k;
    return [{
      name: t('editor.timePanel'), press: () => this.openPanel('time'), point: () => undefined,
      rect: { x: (this.staffLeft + time.x - this.root.x) / k, y: (this.staffTop + system.topLineY - this.root.y) / k, width, height: (4 * this.layout!.staffSpace) / k },
    }];
  }

  private pianoBars(): PianoTarget[] {
    const { layout } = this;
    if (!layout) return [];
    const k = this.px.scale;
    return layout.bars.flatMap((bar) => {
      const system = layout.systems[bar.system]!;
      if (system.page !== this.page) return [];
      const x = (this.staffLeft + bar.x - this.root.x) / k, y = (this.staffTop + system.topLineY - this.root.y) / k, width = bar.width / k;
      const show = this.barsPreview(bar.index, bar.index, DEFAULT_THEME.cursor);
      return [{
        name: String(bar.index + 1), order: bar.index - layout.bars.length, rect: { x, y, width, height: (system.bottomLineY - system.topLineY) / k },
        smallTagAt: { x: x + width / 2, y: y - NAV_TAG_SMALL.h / 2 - 1 },
        press: () => {
          show(false);
          if (this.repeatPick) this.pickRepeatBar(bar.index);
          else this.pianoBar = bar.index;
        },
        point: show,
      }];
    });
  }

  /** The notes of a bar, and with no pick waiting its free places: the right hand's tags in a row over the staves, the left's in one under them. */
  private pianoPlaces(bar: number): PianoTarget[] {
    const { layout, chart } = this;
    if (!layout || !chart) return [];
    const k = this.px.scale, side = 6;
    const rect = (at: { x: number; y: number }) => ({ x: (this.staffLeft + at.x - this.root.x) / k - side / 2, y: (this.staffTop + at.y - this.root.y) / k - side / 2, width: side, height: side });
    const notes = layout.notes.flatMap((n): PianoTarget[] => {
      const ref = this.refOf(n.index);
      if (ref?.bar !== bar) return [];
      return [{
        // the tail ends just off the head, on its tag's side, so the note stays in sight
        name: `${ref.hand} ${ref.start} ${ref.step}${ref.octave}`, rect: rect({ x: n.x, y: n.y + (ref.hand === 'RH' ? -1 : 1) * (side / 2 + 3) * k }), point: (on) => this.drawTarget(on ? targetOf(this.piece, ref, this.length, this.entry) : null),
        press: () => {
          this.pianoBar = null;
          const picks = this.pickWaits();
          this.pressNote(n.index, 'select', false);
          if (!picks) this.openBubble(null);
        },
      }];
    });
    const places = (this.pickWaits() ? [] : freeStops(this.piece, bar, this.length)).flatMap((place): PianoTarget[] => {
      // the middle line of its staff: a played key brings its own pitch
      const { step, octave } = onMiddleLine(this.piece, place), pitch = { step, octave };
      const at = this.pointForNote({ ...place, ...pitch });
      if (!at) return [];
      return [{
        name: `${place.hand} ${place.start}`, rect: rect({ x: at.x - this.staffLeft, y: at.y - this.staffTop }), point: (on) => this.drawTarget(on ? targetOf(this.piece, { ...place, ...pitch }, this.length, this.entry) : null),
        press: () => {
          this.pianoBar = null;
          // a grace note waiting for its key would take the one played there
          if (this.graceFor) this.disarm();
          this.setKeyCursor({ ...place, ...pitch });
        },
      }];
    });
    const system = layout.systems[layout.bars[bar]!.system]!, centre = ({ rect: r }: PianoTarget) => r.x + side / 2, off = NAV_TAG_SMALL.h / 2 + 5;
    const row = (hand: EditorHand, y: number) => {
      const list = [...notes, ...places].filter(({ name }) => name.startsWith(hand)).sort((a, b) => centre(a) - centre(b));
      // free places the engraving draws close together (a bar half written) are pointed at apart from one another
      const end = (this.staffLeft + layout.bars[bar]!.x + layout.bars[bar]!.width - this.root.x) / k - side;
      list.forEach((target, i) => {
        const last = list[i - 1];
        if (last && centre(target) - centre(last) < side + 3) list[i] = { ...target, rect: { ...target.rect, x: Math.max(target.rect.x, Math.min(end, centre(last) + side + 3) - side / 2) } };
      });
      const at = spreadRow(list.map(centre), NAV_TAG_SMALL.w + 1, NAV_TAG_SMALL.w / 2 + 3, this.px.width - NAV_TAG_SMALL.w / 2 - 3);
      return list.map((target, i) => ({ ...target, smallTagAt: { x: at[i]!, y, tail: true } }));
    };
    const y = (px: number) => (this.staffTop + px - this.root.y) / k;
    const right = row('RH', y(system.topLineY) - off), left = row('LH', y(system.bottomLineY) + off);
    // the notes before the free places, so they stand on the first page
    return [...right, ...left].sort((a, b) => Number(places.some((p) => p.name === a.name)) - Number(places.some((p) => p.name === b.name)));
  }

  private deleteSelected(): void {
    if (this.barSel) return this.change(clearBars(this.piece, this.barSel));
    if (this.picked.length > 0) return this.applyToPick(removeNotes(this.piece, this.picked));
    if (this.selected) return this.apply(removeNote(this.piece, this.selected), null);
    // a placed rest under the keyboard cursor goes too (a rest is never selected, so the cursor names it)
    const rest = this.keyCursor ? this.restAt(this.keyCursor) : undefined;
    if (rest) this.apply(removeRest(this.piece, rest), null);
  }

  /** The placed rest that starts at this place of its hand, if any. */
  private restAt(c: Pick<KeyCursor, 'hand' | 'bar' | 'start'>): RestRef | undefined {
    return placedRests(this.piece).find((r) => r.hand === c.hand && r.bar === c.bar && r.start === c.start);
  }

  // ------------------------------------------------------------------------------------------- writing by playing keys

  /** The clock the keys are timed on: the same song clock the keyboard events carry (`NoteEvent.timeMs`). */
  private nowMs(): number {
    return contextOf(this).audio.clock.nowMs();
  }

  private entryOptions(): EntryOptions {
    return { staff: this.staffMode, shortTapEighth: this.shortTapEighth, rests: this.entry === 'rest' };
  }

  /** A key from any keyboard. A press writes; a release ends its hold. Presses are ignored while the title is typed. */
  private played(event: NoteEvent): void {
    if (!this.scene.isActive()) return;
    if (event.kind === 'on' && event.velocity > 0) {
      if (document.activeElement === this.titleInput) return;
      // an armed pre-note takes the key played instead of a new note (core_09.AC35); its release writes nothing
      if (this.graceFor) return this.pickGrace((piece, ref) => graceFromKey(piece, ref, event.midi));
      // sound only, or in time (ft_1_02f.AC1): the key is not written at the cursor
      if (this.writeMode === 'off') return;
      if (this.writeMode === 'played') return this.takeDown(event.midi, event.timeMs);
      this.keyDown(event.midi, event.timeMs);
    } else {
      if (this.take) return this.takeUp(event.midi, event.timeMs);
      if (this.playingOn) this.playingOn = playOn(this.playingOn, { midi: event.midi, down: false, atMs: event.timeMs });
      this.keyUp(event.midi, event.timeMs);
    }
  }

  // ------------------------------------------------------------------------------------------- writing in time (ft_1_02f)

  /**
   * A key in the in-time mode: the first starts a take on the next empty bar, at the piece's tempo, its click starting with
   * the key (ft_1_02f.AC2); every key is kept with its time, written from the take's start after each grid step (AC3). With
   * bars selected the take is of those bars (AC11), and keys played on past their end only sound (AC13).
   */
  private takeDown(midi: number, atMs: number): void {
    if (!this.take && this.playingOn) {
      this.playingOn = playOn(this.playingOn, { midi, down: true, atMs });
      if (this.playingOn) return;
    }
    if (!this.take) this.startTake(atMs);
    const take = this.take;
    if (!take) return;
    take.keys.push({ midi, down: takeTick(atMs, take.startMs, take.bpm), up: null });
    take.changed = true;
  }

  private takeUp(midi: number, atMs: number): void {
    const take = this.take;
    if (!take) return;
    let index = -1;
    for (let i = take.keys.length - 1; i >= 0 && index < 0; i--) if (take.keys[i]!.midi === midi && take.keys[i]!.up === null) index = i;
    if (index < 0) return;
    take.keys[index] = { ...take.keys[index]!, up: takeTick(atMs, take.startMs, take.bpm) };
    take.changed = true;
  }

  /** The take starts at `atMs`: the first selected bar, else the bar after the last written one, is its first, and the click (when on) counts from the key. */
  private startTake(atMs: number): void {
    this.flushEntry();
    this.disarm();
    const base = this.history.present;
    const range = this.barSel;
    const startBar = range?.from ?? takeStartBar(base);
    const bpm = takeBpm(bpmOf(base), this.takePercent);
    const { changes, ...clicks } = takeClicks(base, startBar);
    const beatTicks = clicks.beatQuarters * PPQ;
    // a pick-up bar starts part-way through a whole bar: its clicks are the bar's last beats
    const offset = startBar === 0 && base.pickup ? barTicks(base) - pickupTicks(base) : 0;
    if (this.takeClick !== 'off') contextOf(this).audio.metronome.start({ share: CLICK_LEVELS[this.takeClick], bpm, ...clicks, changes, startAtMs: atMs, firstBeat: Math.round(offset / beatTicks) });
    this.take = { base, startBar, startMs: atMs, bpm, keys: [], step: -1, changed: true, range };
    this.showListen(true);
    this.say(t(range ? 'editor.take.punch' : 'editor.take.on'), MESSAGE_MS);
  }

  /** Every frame of a take: written again once a grid step has passed or a key changed; two silent bars end it (AC6), or the end of the bars played again (AC11). */
  private takeTickNow(): void {
    const take = this.take;
    if (!take) return;
    const now = takeTick(this.nowMs(), take.startMs, take.bpm);
    const clicks = takeClicks(take.base, take.startBar);
    const beats = TAKE_SILENT_BARS * clicks.beatsPerBar;
    if (take.range && now >= rangeTicks(take.base, take.range)) return this.stopTake();
    const left = take.range ? beats : silenceLeft(take.keys, now, clicks.beatQuarters * PPQ, beats);
    if (left === 0) return this.stopTake();
    this.showTakeMark(left / beats);
    const step = Math.floor(now / TAKE_GRID_TICKS[this.takeGrid]);
    if (step === take.step && !take.changed) return;
    take.step = step;
    take.changed = false;
    this.showTake(now);
  }

  /**
   * The red dot on the write mode's cell while a take runs (ft_1_02f.AC6), so a take never looks like a test key; in silence it
   * empties like a clock, a beat at a time, and is gone when the take ends by itself. `share` is what is left, null for no take.
   */
  private showTakeMark(share: number | null): void {
    const button = this.writeButton;
    if (!button || share === this.takeMarkShare) return;
    this.takeMarkShare = share;
    if (!this.takeMark) {
      this.takeMark = this.add.graphics();
      this.root.add(this.takeMark);
      button.attach(this.takeMark);
    }
    const g = this.takeMark.clear();
    if (share === null) return;
    const r = 3;
    const x = button.rect.x + button.rect.width - r - 2, y = button.rect.y + r + 2;
    g.fillStyle(PALETTE[C.ink] ?? 0, 1).fillCircle(x, y, r + 1);
    g.fillStyle(PALETTE[C.red] ?? 0xff0000, 1);
    if (share >= 1) g.fillCircle(x, y, r);
    else g.slice(x, y, r, -Math.PI / 2, -Math.PI / 2 - 2 * Math.PI * share, true).fillPath();
  }

  /** What the take has written by tick `now`: after the last written bar, or over the bars played again. */
  private takeWritten(take: NonNullable<EditorScene['take']>, now: number): TakeResult {
    const hand = take.range && oneHandOf(take.base, take.range);
    const options = { staff: hand ? hand : this.staffMode, grid: this.takeGrid, now };
    return take.range ? writePunch(take.base, take.range, take.keys, options) : writeTake(take.base, take.startBar, take.keys, options);
  }

  /** The take written from its base up to `now`, drawn on the page of the bar being played, the cursor at the place played. */
  private showTake(now: number): void {
    const take = this.take;
    if (!take) return;
    const { piece } = this.takeWritten(take, now);
    this.entryState = startEntry(piece);
    const tick = Math.max(0, Math.floor(now / TAKE_GRID_TICKS[this.takeGrid]) * TAKE_GRID_TICKS[this.takeGrid]);
    const place = placeOfTick(piece, take.startBar, tick);
    if (place) {
      const last = take.keys[take.keys.length - 1];
      const pitch = last ? spellKey(keyAtBar(piece, place.bar), last.midi) : { step: 'B' as Step, octave: 4 };
      this.keyCursor = { hand: last ? staffFor(last.midi, this.staffMode) : 'RH', bar: place.bar, start: place.start, step: pitch.step, octave: pitch.octave };
      this.follow = place.bar;
    }
    this.refreshStaff();
  }

  /**
   * Ends the take (Esc, the Stop in the strip, two silent bars, AC6): the click stops and the whole take is one undo step
   * (AC5); a key the take could not write is counted in the message.
   */
  private stopTake(): void {
    const take = this.take;
    if (!take) return;
    this.take = null;
    this.showTakeMark(null);
    contextOf(this).audio.metronome.stop();
    this.showListen(false);
    const nowMs = this.nowMs();
    const now = takeTick(nowMs, take.startMs, take.bpm);
    // bars played again to their end are written whole; stopped early, only as far as the last key sounded
    const ran = take.range !== null && now >= rangeTicks(take.base, take.range);
    const end = ran ? now : take.keys.filter((k) => holdsKey(k.midi)).reduce((m, k) => Math.max(m, k.up ?? now), 0);
    if (ran) this.playingOn = { held: take.keys.filter((k) => k.up === null).map((k) => k.midi), lastMs: nowMs, restMs: (takeClicks(take.base, take.startBar).beatQuarters * 60_000) / take.bpm };
    const { piece, dropped } = this.takeWritten(take, end);
    this.entryState = startEntry(take.base);
    if (piece !== take.base && take.keys.length > 0) this.apply({ ok: true, piece }, null);
    else this.refreshStaff();
    this.say(dropped.length > 0 ? t('editor.take.dropped', { count: dropped.length }) : t(take.range ? 'editor.take.punched' : 'editor.take.off'), MESSAGE_MS);
  }

  /**
   * While a take runs the computer's keys edit nothing (ft_1_02f.AC6): Esc, Space or Enter end it, any other key is held back,
   * so the piece the take writes into never changes under it. True when the key was the take's.
   */
  private keyEndsTake(e: KeyboardEvent): boolean {
    if (!this.take || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return false;
    if (TAKE_STOP_KEYS.includes(e.code)) this.stopTake();
    e.preventDefault();
    e.stopPropagation();
    return true;
  }

  /** What a played key does (ft_1_02f.AC1): a take running ends first. Kept on this device. */
  private setWriteMode(mode: WriteMode): void {
    this.stopTake();
    this.writeMode = mode;
    this.playingOn = null;
    this.savePrefs();
    // the selected bars are red only while keys would be written over them
    if (this.barSel) this.refreshStaff();
  }

  /** The grid of a take (ft_1_02f.AC1). Kept on this device. */
  private setTakeGrid(grid: TakeGrid): void {
    this.takeGrid = grid;
    this.savePrefs();
  }

  /** The click while a take runs: off, soft, middle, loud and round (ft_1_02f.AC9, AC14). Kept on this device. */
  private stepTakeClick(): void {
    this.takeClick = nextClick(this.takeClick);
    this.savePrefs();
  }

  /** The tempo of a take, the next slower one and round to the piece's own (ft_1_02f.AC12). Kept on this device. */
  private stepTakePercent(): void {
    this.takePercent = TAKE_PERCENTS[(TAKE_PERCENTS.indexOf(this.takePercent) + 1) % TAKE_PERCENTS.length]!;
    this.savePrefs();
  }

  /** The write mode in use, for its picture and the lit choice. */
  private writeModeItem(): (typeof WRITE_MODES)[number] {
    return WRITE_MODES.find((m) => m.mode === this.writeMode) ?? WRITE_MODES[1]!;
  }

  /**
   * The write menu: the three modes as pictures (a speaker, the tap, the click), then the mode's own choices as notes: the note
   * a short tap writes in step, the grid of a take in time, its click's loudness and its tempo, each stepped by a press with its value under its picture. The own choices stand in a column apart. Each pick keeps the ring open (d282), so the choices follow.
   */
  private writeItems(): MenuItem[] {
    const modes: MenuItem[] = WRITE_MODES.map((m) => ({ label: t(m.label), icon: TOOL_ICONS[m.icon], tooltip: t(m.label), active: m.mode === this.writeMode, stay: true, onPick: () => this.setWriteMode(m.mode) }));
    if (this.writeMode === 'step') {
      return [...modes, ...([false, true] as const).map((eighth, i) => ({
        apart: i === 0,
        label: t(eighth ? SHORT_TAP_LABEL.on : SHORT_TAP_LABEL.off), icon: this.lengthPicture(eighth ? 'eighth' : 'quarter', 'note'), fineIcon: true, tooltip: t('editor.shortTap.tip'),
        active: eighth === this.shortTapEighth, stay: true, onPick: () => {
          if (eighth !== this.shortTapEighth) this.toggleShortTap();
        },
      }))];
    }
    if (this.writeMode === 'played') {
      return [...modes, ...TAKE_GRIDS.map((grid, i) => ({
        apart: i === 0,
        label: t(`editor.write.grid.${grid}`), icon: this.lengthPicture(grid, 'note'), fineIcon: true, tooltip: t(`editor.write.grid.${grid}`),
        active: grid === this.takeGrid, stay: true, onPick: () => this.setTakeGrid(grid),
      })), 
      this.stepItem(t(`editor.write.click.${this.takeClick}`), valueIcon(TOOL_ICONS.clickSound, CLICK_GLYPH[this.takeClick]), () => this.stepTakeClick()),
      this.stepItem(t('editor.write.percent', { percent: this.takePercent }), valueIcon(TOOL_ICONS.speed, String(this.takePercent)), () => this.stepTakePercent())];
    }
    return modes;
  }

  /** A setting that steps itself in a column (d282): its picture with its value under it, a press goes to the next. */
  private stepItem(label: string, icon: Bitmap, onPick: () => void): MenuItem {
    return { label, icon, tooltip: label, stay: true, onPick };
  }

  private keyDown(key: EntryKey, atMs: number): void {
    this.entryState = entryDown(this.entryState, key, atMs, this.entryOptions());
    this.afterEntry();
  }

  private keyUp(key: EntryKey, atMs: number): void {
    this.entryState = entryUp(this.entryState, key, atMs, this.entryOptions());
    this.afterEntry();
  }

  /** Every frame while a key is held: the note or rest grows with the hold (its length follows the time held). */
  override update(): void {
    if (this.take) return this.takeTickNow();
    if (this.entryState.held.size === 0) return;
    this.entryState = entryTick(this.entryState, this.nowMs());
    this.afterEntry();
  }

  /**
   * After a key or a hold changed the piece: once every key is up, the piece becomes one undo step (a chord is one step).
   * The staff is drawn again when the piece changed, on the page of the bar written last.
   */
  private afterEntry(): void {
    if (this.entryState.held.size === 0) this.flushEntry();
    if (this.entryState.piece === this.drawnPiece) return;
    const last = this.entryState.items[this.entryState.items.length - 1];
    this.follow = last ? last.bar : null;
    // a cursor shown goes on after the played notes, where the next key goes (ft_1_02d.AC15), at the pitch just played
    const next = last && this.keyCursor ? nextEntryPlace(this.entryState, last.hand) : null;
    if (last && next && next.bar < this.entryState.piece.bars) {
      const pitch = last.notes[0] ?? this.keyCursor!;
      this.keyCursor = { hand: last.hand, ...next, step: pitch.step, octave: pitch.octave };
      this.barAnchor = next.bar;
    }
    this.refreshStaff();
  }

  /** The working piece becomes the present of history, when it differs from it. */
  private flushEntry(): void {
    if (this.entryState.piece === this.history.present) return;
    this.history = push(this.history, keptPiece(this.entryState.piece, this.barFloor()));
    // the entry goes on in the fitted piece (its free bar), and an unchanged one is never pushed again
    this.entryState = { ...this.entryState, piece: this.history.present };
    this.autoAt.set(this.history.present, this.meterAuto);
  }

  /** An edit that is not a played key (a mouse edit, undo, redo, the title) starts the entry state again from the piece shown. */
  private resync(): void {
    this.entryState = startEntry(this.history.present);
    this.keepFixBars();
  }

  /** Backspace takes back the last note or rest written by playing; with none, it deletes the selected note as Delete does. */
  private backspace(): void {
    const next = entryBackspace(this.entryState);
    if (next.piece === this.entryState.piece) return this.deleteSelected();
    this.entryState = next;
    this.flushEntry();
    this.afterEntry();
  }

  private toggleShortTap(): void {
    this.shortTapEighth = !this.shortTapEighth;
    this.savePrefs();
  }

  /** The cursor following the pointer on or off (ft_1_02d.AC34), kept on this device. */
  private setFollow(on: boolean): void {
    this.followOn = on;
    this.savePrefs();
  }

  /** What the plain wheel changes on a note (ft_1_02d.AC60), kept on this device. */
  private setWheel(changes: WheelChanges): void {
    this.wheelChanges = changes;
    this.savePrefs();
  }

  /** The piece maker's switches as they are now, kept on this device; blocked storage keeps them for this visit only. */
  private savePrefs(): void {
    try {
      window.localStorage.setItem(ENTRY_PREFS_KEY, serializeEntryPrefs({
        ...DEFAULT_ENTRY_PREFS, shortTapEighth: this.shortTapEighth, vimKeys: this.vim !== null, followPointer: this.followOn,
        writeMode: this.writeMode, takeGrid: this.takeGrid, askOnNew: this.askOnNew, takeClick: this.takeClick !== 'off', ...(this.takeClick === 'off' ? {} : { takeClickLevel: this.takeClick }), takePercent: this.takePercent, wheelChanges: this.wheelChanges,
      }));
    } catch {
      // storage is blocked: the setting holds for this visit only
    }
  }

  /** The stored switches; storage that is blocked or broken reads as the defaults (off). */
  private storedPrefs(): EntryPrefs {
    try {
      return parseEntryPrefs(window.localStorage.getItem(ENTRY_PREFS_KEY));
    } catch {
      return DEFAULT_ENTRY_PREFS;
    }
  }

  /** The writer's short-tap setting on this device; storage that is blocked or broken reads as the default (off). */
  private loadEntryPrefs(): boolean {
    try {
      return parseEntryPrefs(window.localStorage.getItem(ENTRY_PREFS_KEY)).shortTapEighth;
    } catch {
      return DEFAULT_ENTRY_PREFS.shortTapEighth;
    }
  }

  /** Whether the vim keys are on on this device; storage that is blocked or broken reads as off. */
  private loadVimPref(): boolean {
    try {
      return parseEntryPrefs(window.localStorage.getItem(ENTRY_PREFS_KEY)).vimKeys === true;
    } catch {
      return false;
    }
  }

  // ------------------------------------------------------------------------------------------------------- vim keys

  /** Ctrl + Shift + V, `:set vim` or `:set novim` (ft_1_02e.AC1): the vim keys on or off, kept on this device. */
  private toggleVim(on = this.vim === null): void {
    this.vim = on ? VIM_START : null;
    this.vimLast = null;
    this.savePrefs();
    if (on && !this.keyCursor) this.setKeyCursor(this.defaultCursor());
    this.say(t(on ? 'editor.vim.on' : 'editor.vim.off'), MESSAGE_MS * 2);
    // F1 names the keys the vim way while they are on
    if (this.shortcutsShown) this.redraw();
    this.drawVimLine();
  }

  protected override keyName(key: string): string {
    return this.vim ? vimLabelOf(key) : key;
  }

  /** A key with the vim keys on: true when vim took it, false when it goes on to the plain keys. */
  private vimKeyDown(e: KeyboardEvent): boolean {
    const out = vimKey(this.vim!, vimKeyOf(e));
    this.vim = out.state;
    if (out.command.kind === 'pass') {
      this.drawVimLine();
      return false;
    }
    e.preventDefault();
    e.stopPropagation();
    this.runVim(out.command);
    this.drawVimLine();
    return true;
  }

  /** The cursor the vim keys act from: shown, or where it would appear first. */
  private vimCursor(): KeyCursor {
    return this.keyCursor ?? this.defaultCursor();
  }

  /** The bars from the cursor's bar, `count` of them, as far as the piece goes. */
  private vimBars(count: number): BarRange {
    const from = this.vimCursor().bar;
    return { from, to: Math.min(this.piece.bars - 1, from + Math.max(1, count) - 1) };
  }

  /** Carries out one vim command with the piece maker's own moves, edits and tools (ft_1_02e). */
  private runVim(command: VimCommand): void {
    if (command.kind === 'pass' || command.kind === 'wait') return;
    if (command.kind === 'ex') return this.vimEx(command.name, command.bang, command.arg);
    if (isBarCommand(command)) return this.runVimBars(command);
    if (isInsertCommand(command)) return this.runVimInsert(command);
    this.runVimNote(command);
  }

  /** The moves, the note edits, undo and redo, and the changes of mode. */
  private runVimNote(command: Exclude<VimCommand, { kind: 'pass' | 'wait' | 'ex' | VimBarKind | VimInsertKind }>): void {
    const c = this.vimCursor();
    const visual = this.vim?.mode === 'visual';
    switch (command.kind) {
      case 'move': {
        const next = vimMotion(this.piece, c, command.motion, command.count, this.length);
        if (visual) {
          this.keyCursor = next;
          this.follow = next.bar;
          return this.extendBarSelection(next.bar);
        }
        const had = this.pick() !== null;
        this.barSel = null;
        this.picked = [];
        return this.setKeyCursor(next, had);
      }
      case 'deleteNote': {
        const edit = deleteNotes(this.piece, c, command.count, this.length);
        if (!edit.ok) return this.say(t('editor.cursor.none'), MESSAGE_MS);
        this.apply(edit, null);
        return this.setKeyCursor(c, true);
      }
      case 'pitch': return this.vimPitch(c, command.direction * command.count);
      case 'replace': {
        const note = findNote(this.piece, c);
        if (!note) return this.say(t('editor.cursor.none'), MESSAGE_MS);
        return this.vimPitch(c, stepsTo(note, command.step));
      }
      case 'accidental': {
        if (!findNote(this.piece, c)) return this.say(t('editor.cursor.none'), MESSAGE_MS);
        // sharp, flat, natural go round, a count past three round again: one edit, so one u takes it back
        let alter = findNote(this.piece, c)!.alter;
        for (let i = 0; i < ((command.count - 1) % 3) + 1; i++) alter = nextAlter(alter);
        this.apply(setAlter(this.piece, c, alter), c);
        return this.setKeyCursor(c, true);
      }
      case 'undo': case 'redo':
        for (let i = 0; i < command.count; i++) {
          const can = command.kind === 'undo' ? canUndo(this.history) : canRedo(this.history);
          if (i > 0 && !can) break;
          if (command.kind === 'undo') this.undo();
          else this.redo();
        }
        // the cursor stands on what is there now, as vim's undo puts it on the change
        return this.setKeyCursor(snapToNote(this.piece, { ...c, bar: Math.min(c.bar, this.piece.bars - 1) }), true);
      case 'insert': return this.vimInsert(c, command.where);
      case 'normal':
        // Esc: out of insert or visual mode; in normal mode it ends a waiting pick and the bar selection, and never leaves
        this.flushEntry();
        if (command.from !== 'insert') {
          this.disarm();
          this.barSel = null;
          this.picked = [];
          this.refreshStaff();
        }
        return;
    }
  }

  /** p and P: whole bars go in after or before the cursor's bar, one hand's are written over that hand there. */
  private vimPaste(c: KeyCursor, command: { before: boolean; count: number }): void {
    if (!this.barClip) return this.say(t('editor.paste.none'), MESSAGE_MS);
    const at = command.before ? c.bar : c.bar + 1;
    const { hand, bars } = this.barClip;
    // one hand's bars are written over that hand, so they warn first (ft_1_02d.AC37)
    const over: BarSelection = { from: at, to: at + command.count * bars - 1, ...(hand ? { hands: [hand] } : {}) };
    if (hand && !this.pasteMayGo({ bars: over, over: notesIn(this.piece, over).length })) return;
    const edit = hand ? pasteHand(this.piece, at, this.barClip, hand, command.count * bars) : insertBars(this.piece, at, this.barClip, command.count);
    this.apply(edit, null, hand ? undefined : { at, removed: 0, added: command.count * bars });
    if (edit.ok) this.setKeyCursor({ ...c, bar: at, start: 0 }, true);
  }

  /** The bar commands: dd, yy, p and P, and visual mode. */
  private runVimBars(command: Extract<VimCommand, { kind: VimBarKind }>): void {
    const c = this.vimCursor();
    switch (command.kind) {
      case 'deleteBars': {
        this.picked = [];
        this.barSel = this.vimBars(command.count);
        this.cutSelection();
        return this.setKeyCursor({ ...c, bar: Math.min(c.bar, this.piece.bars - 1), start: 0 }, true);
      }
      case 'yankBars': {
        const range = this.vimBars(command.count);
        this.noteClip = null;
        this.barClip = copyBars(this.piece, range);
        this.clipRange = null;
        return this.say(t('editor.copy.done'), MESSAGE_MS);
      }
      case 'paste': return this.vimPaste(c, command);
      case 'visual':
        this.barAnchor = c.bar;
        this.keyCursor = c;
        return this.extendBarSelection(c.bar);
      case 'visualDelete':
        if (!this.barSel) return;
        this.cutSelection();
        return this.setKeyCursor({ ...c, bar: Math.min(this.barAnchor ?? c.bar, this.piece.bars - 1), start: 0 }, true);
      case 'visualYank':
        this.copyBar();
        this.barSel = null;
        return this.refreshStaff();
      case 'visualPaste': {
        const sel = this.barSel;
        const plan = sel && this.barClip ? planPaste(this.piece, sel, false, null, this.barClip) : null;
        if (plan && !this.pasteMayGo(plan)) {
          // the bars stay selected, so the same p answers the warning
          this.vim = { ...this.vim!, mode: 'visual' };
          return;
        }
        this.barSel = null;
        if (!this.barClip) return this.say(t('editor.paste.none'), MESSAGE_MS);
        if (plan?.refused) this.apply({ ok: false, reason: plan.refused }, null);
        else if (plan?.piece) this.change(plan.piece);
        return this.refreshStaff();
      }
      case 'visualPitch': {
        const sel = this.barSel;
        if (!sel) return;
        let piece = this.piece;
        for (let i = 0; i < command.count; i++) {
          const moved = moveBars(piece, sel, command.direction, 'step');
          if (!moved.ok) {
            if (i === 0) return this.apply(moved, null);
            break;
          }
          piece = moved.piece;
        }
        return this.apply({ ok: true, piece }, null);
      }
    }
  }

  /** Insert mode: the notes, rests and octaves typed, and Backspace. */
  private runVimInsert(command: Extract<VimCommand, { kind: VimInsertKind }>): void {
    const c = this.vimCursor();
    switch (command.kind) {
      case 'write': {
        const pitch = nearestPitch(c, command.step);
        return this.vimWrite({ ...c, ...pitch }, 'note');
      }
      case 'writeRest': return this.vimWrite(c, 'rest');
      case 'octave': {
        const last = this.vimLast;
        if (!last || !findNote(this.piece, last)) return this.say(t('editor.cursor.none'), MESSAGE_MS);
        const moved = moveNoteKeepingLegato(this.piece, last, command.direction, true);
        if (!moved.ok) return this.apply(moved, last);
        this.vimLast = moved.to;
        this.apply({ ok: true, piece: moved.piece }, null);
        // the next letter is read from the moved note's pitch
        return this.setKeyCursor(withPitch(c, moved.to), true);
      }
      case 'chordNote': return this.vimChordNote(command.step);
      case 'sharpen': {
        const last = this.vimLast;
        const note = last ? findNote(this.piece, last) : null;
        if (!last || !note) return this.say(t('editor.cursor.none'), MESSAGE_MS);
        const alter = Math.max(-1, Math.min(1, note.alter + command.direction)) as Alter;
        if (alter === note.alter) return;
        return this.apply(setAlter(this.piece, last, alter), null);
      }
      case 'erase': {
        const out = eraseBefore(this.piece, c, this.length);
        if (out.edit.ok) this.apply(out.edit, null);
        return this.setKeyCursor(out.cursor, true);
      }
    }
  }

  /** Ctrl-A, Ctrl-X and r: the note under the cursor `steps` staff steps up (or down), one edit, the cursor going with it. */
  private vimPitch(c: KeyCursor, steps: number): void {
    if (!findNote(this.piece, c)) return this.say(t('editor.cursor.none'), MESSAGE_MS);
    if (steps === 0) return;
    const direction = steps > 0 ? 1 : -1;
    let piece = this.piece;
    let ref: NoteRef = c;
    for (let i = 0; i < Math.abs(steps); i++) {
      const moved = moveNoteKeepingLegato(piece, ref, direction, false);
      if (!moved.ok) {
        if (i === 0) return this.apply(moved, c);
        break;
      }
      piece = moved.piece;
      ref = moved.to;
    }
    this.apply({ ok: true, piece }, ref);
    this.setKeyCursor(withPitch(c, ref), true);
  }

  /** i, a, o and O: insert mode at the cursor, after it, or in a new empty bar after or before the cursor's bar. */
  private vimInsert(c: KeyCursor, where: 'here' | 'after' | 'barAfter' | 'barBefore'): void {
    this.vimLast = null;
    if (where === 'here') return this.setKeyCursor(c);
    if (where === 'after') return this.setKeyCursor(moveInTime(this.piece, c, 1, this.length));
    const at = where === 'barAfter' ? c.bar + 1 : c.bar;
    const edit = insertBlankBars(this.piece, at, 1);
    this.apply(edit, null, { at, removed: 0, added: 1 });
    if (edit.ok) this.setKeyCursor({ ...c, bar: at, start: 0 }, true);
  }

  /** Insert mode: a note (or a rest) of the selected length at `c`, as Ctrl + Enter writes it, the cursor moving on. */
  private vimWrite(c: KeyCursor, entry: EntryMode): void {
    const kept = this.entry;
    this.entry = entry;
    try {
      this.enterKey(c, false, true);
    } finally {
      this.entry = kept;
    }
    this.vimLast = entry === 'note' && findNote(this.piece, c) ? c : null;
  }

  /**
   * Insert mode, an uppercase letter: that note joins the chord just written, the next of its letter above the chord's top
   * head, as a click on that place adds a head; the cursor stays where writing goes on.
   */
  private vimChordNote(step: Step): void {
    const last = this.vimLast;
    if (!last || !findNote(this.piece, last)) return this.say(t('editor.cursor.none'), MESSAGE_MS);
    const heads = this.piece.notes.filter((n) => n.hand === last.hand && n.bar === last.bar && n.start === last.start);
    const top = heads.reduce((a, b) => (midiOf(b.step, b.octave) > midiOf(a.step, a.octave) ? b : a));
    const pitch = pitchAbove(top, step);
    const clef = clefAt(this.piece, last);
    const length = top.length;
    const after = this.keyCursor;
    this.placeAt(length, { kind: 'place', staff: 0, trackId: last.hand.toLowerCase(), clef, bar: last.bar, start: last.start, position: staffPosition({ ...pitch, alter: 0 }, clef), ...pitch });
    // + and - and the octave keys act on the head just added
    const added = { ...last, ...pitch };
    if (findNote(this.piece, added)) this.vimLast = added;
    if (after) {
      this.keyCursor = after;
      this.drawKeyCursor();
    }
  }

  /** A `:` line (ft_1_02e.AC6): w, q, q!, wq, x, set vim and set novim, a bar number, or any tool by its name. */
  private vimEx(name: string, bang: boolean, arg: string): void {
    const word = name.toLowerCase();
    if (word === 'w') return void this.save();
    if (word === 'q') return bang ? this.goBack() : this.leave();
    if (word === 'wq' || word === 'x') {
      this.leaveAfterSave = true;
      void this.save().then(() => this.leaveIfSaved());
      return;
    }
    if (word === 'set' && (arg === 'novim' || arg === 'vim')) return this.toggleVim(arg === 'vim');
    const tool = vimWordOf(word);
    const own: Partial<Record<EditorKeyName, () => void>> = {
      save: () => void this.save(),
      undo: () => this.undo(),
      redo: () => this.redo(),
      delete: () => this.deleteSelected(),
      copy: () => this.copyBar(),
      chord: () => this.chordKey(this.vimCursor()),
    };
    const act = tool ? own[tool] ?? this.shortcutActs(tool) : null;
    if (!act) return this.say(t('editor.vim.unknown', { name: `${name}${bang ? '!' : ''}${arg ? ` ${arg}` : ''}` }), MESSAGE_MS);
    act();
  }

  /** The mode line: the mode and the keys of a command half typed, or the `:` line; nothing while the vim keys are off. */
  private drawVimLine(): void {
    const text = this.vimText;
    if (!text || !text.active) return;
    if (!this.vim) {
      text.setVisible(false);
      return;
    }
    const { mode, keys } = vimShowCmd(this.vim);
    text.setText(t(`editor.vim.${mode}`, { keys }).trimEnd()).setVisible(true);
  }

  /** Remembers what is picked in the piece shown, before it changes. */
  private keepPick(): void {
    this.pickAt.set(this.history.present, { pick: this.pick(), clip: this.clipRange });
  }

  /** After undo or redo: what was picked in the piece shown now, so one wrong step never costs the picking (ft_1_02g.AC4). */
  private restorePick(): void {
    const kept = this.pickAt.get(this.history.present);
    this.clipRange = kept?.clip ?? null;
    this.disarm();
    this.setPick(kept?.pick ?? null);
  }

  private undo(): void {
    if (this.slideIsOpen) this.closeMenu();
    this.flushEntry();
    debugLog.log('edit', 'undo');
    if (!canUndo(this.history)) return this.say(t('editor.nothingToUndo'), MESSAGE_MS);
    const before = this.history.present;
    this.keepPick();
    this.history = undo(this.history);
    this.keepCursorPlace(before);
    // the page of the bar it changed is shown (ft_1_02a.AC11)
    this.follow = changedBar(before, this.history.present);
    this.meterAuto = this.autoAt.get(this.history.present) ?? this.meterAuto;
    this.resync();
    this.restorePick();
  }

  private redo(): void {
    if (this.slideIsOpen) this.closeMenu();
    this.flushEntry();
    debugLog.log('edit', 'redo');
    if (!canRedo(this.history)) return this.say(t('editor.nothingToRedo'), MESSAGE_MS);
    const before = this.history.present;
    this.keepPick();
    this.history = redo(this.history);
    this.keepCursorPlace(before);
    // the page of the bar it changed is shown (ft_1_02a.AC11)
    this.follow = changedBar(before, this.history.present);
    this.meterAuto = this.autoAt.get(this.history.present) ?? this.meterAuto;
    this.resync();
    this.restorePick();
  }

  private indexOf(ref: NoteRef): number {
    if (!this.chart) return -1;
    const tick = this.chart.bars[ref.bar]?.startTick ?? -1;
    return this.chart.notes.findIndex((n) => n.track === ref.hand.toLowerCase() && n.tick === tick + ref.start && n.spelling.step === ref.step && n.spelling.octave === ref.octave);
  }

  // ------------------------------------------------------------------------------------------------------- actions

  /**
   * The door (and `:q`): with unsaved work a panel asks Save and leave, Leave without saving or Stay (ft_1_02a.AC16). Save and
   * leave goes once the piece is saved; a save that asks for the title first leaves after it, as `:wq` does.
   */
  private leave(): void {
    // a take running is written first, so leaving asks about it as about any other change
    this.stopTake();
    if (!this.dirty()) return this.goBack();
    this.player?.stop();
    this.showListen(false);
    void openOverlay(this, 'editorLeave').then((choice) => {
      const act = () => {
        if (choice === 'leave') return this.goBack();
        if (choice !== 'save') return;
        this.leaveAfterSave = true;
        void this.save().then(() => this.leaveIfSaved());
      };
      // the piece maker is resumed on its next step: it acts once it runs again
      if (this.scene.isActive()) act();
      else this.events.once('resume', act);
    });
  }

  /** Back to the manager's errand screen after a Fix, to the song page a song's row was written from, else to the piece book. */
  private goBack(): void {
    if (this.fix) startScene(this, this.fix.back);
    else if (this.song) startScene(this, 'song', { songId: this.song.songId });
    else startScene(this, 'menu');
  }

  /**
   * A new piece for a song (rules 11 and 17): for a blank its bars, all empty, in the tempo, key and meter it takes, titled
   * with the song and the blank's name; for a place, the usual new piece in the values it takes there. Null when the song or
   * the blank is gone. A meter the piece maker cannot write (not 2/4, 3/4 or 4/4) starts in 4/4.
   */
  private blankPiece(place: SongPlace): EditorPiece | null {
    const { ownSongs, songs } = contextOf(this);
    const song = ownSongs.get(place.songId);
    if (!song) return null;
    const rows = songs.resolved(song).rows;
    let values: SongValues;
    let title = t('editor.untitled');
    let bars = BARS_DEFAULT;
    if ('nodeId' in place) {
      const row = rows.find((r) => r.id === place.nodeId);
      if (!row || row.kind !== 'blank') return null;
      values = { bpm: row.bpm.value, key: row.key.value, meter: row.meter.value };
      title = `${pieceTitle(song)}: ${row.name}`;
      // a blank longer than a piece can be leaves the rest of its bars as a blank after it
      bars = Math.min(row.bars, MAX_BARS);
      // a blank part is as long as its song made it: its bars stay, the free bar comes after them
      this.partBars = bars;
    } else {
      values = valuesAt(song, rows, place.at);
    }
    const { meter } = values;
    // the song's time where the piece maker writes it, else 4/4 (core_09.AC77)
    const time = EDITOR_METERS.find((m) => m.beats === meter.num && (m.unit ?? 4) === meter.den) ?? { beats: 4 as const };
    const empty = emptyPiece({ title, hands: 'both', beats: time.beats, ...(time.unit !== undefined ? { unit: time.unit } : {}), bars });
    return setBpm(setKey(empty, values.key.fifths, values.key.mode), values.bpm);
  }

  /**
   * The saved piece takes its place in the song, once (rules 11 and 17): a blank becomes it (keeping the row's id, name and
   * labels), or it is added at its place; from then on the piece's row is its place, so a later save changes no song.
   */
  private placeInSong(pieceId: string): void {
    const place = this.song;
    const { ownSongs } = contextOf(this);
    const song = place ? ownSongs.get(place.songId) : undefined;
    if (!place || !song) return;
    if ('nodeId' in place) {
      const written = writeBlank(song, place.nodeId, pieceId, MAX_BARS);
      if (written !== song) void this.watchSave(`song:${song.id}`, ownSongs.save(written), 'pieces.saveFailed');
      return;
    }
    const nodeId = freeNodeId(song, this.piece.title);
    void this.watchSave(`song:${song.id}`, ownSongs.save(addNode(song, place.at, { kind: 'piece', id: nodeId, piece: pieceId })), 'pieces.saveFailed');
    this.song = { songId: song.id, nodeId };
  }

  /**
   * A new piece of its own, saved for the first time while the player has own songs: Save asks once, under its button,
   * where the piece goes (rule 17): on its own in the piece book, or into a song, whose page then asks for its place.
   * The songs come in title order, six a page with < and > under them (ft_1_36.AC24), so the list stays on the screen.
   * False when there is nothing to ask.
   */
  private askWhere(page = 0): boolean {
    const songs = contextOf(this).ownSongs.list();
    const anchor = this.saveButton;
    if (this.id || this.song || this.whereChosen || songs.length === 0 || !anchor) return false;
    const perPage = 6;
    const pages = Math.ceil(songs.length / perPage);
    const at = Math.min(pages - 1, Math.max(0, page));
    const turn = (to: number): MenuItem => ({
      label: to < at ? '<' : '>', tooltip: t(to < at ? 'editor.pagePrevious' : 'editor.pageNext'), disabled: to < 0 || to >= pages,
      onPick: () => void this.askWhere(to),
    });
    const items: MenuItem[] = [
      { label: t('editor.saveAlone'), onPick: () => this.saveWhere(null) },
      ...songs.slice(at * perPage, (at + 1) * perPage).map((song): MenuItem => {
        // a long song title is cut to the cell, with the whole of it in the tooltip, so it never runs over the next choice
        const label = t('editor.saveInto', { title: pieceTitle(song) });
        const shown = clipToWidth(label, WHERE_CELL_WIDTH - LABEL_PAD, (text) => this.textWidth(text));
        return { label: shown, keepCase: true, ...(shown !== label ? { tooltip: label } : {}), onPick: () => this.saveWhere(song.id) };
      }),
      ...(pages > 1 ? [turn(at - 1), turn(at + 1)] : []),
    ];
    this.openMenu(anchor, items, { cell: { w: WHERE_CELL_WIDTH, h: BAR_BUTTON_HEIGHT }, columns: 1, open: 'below' });
    return true;
  }

  /** Saves the new piece after the question of where it goes: on its own (null), or into the song, picking the place there. */
  private saveWhere(songId: string | null): void {
    this.whereChosen = true;
    void this.save().then(() => {
      if (songId === null || !this.id || !this.scene.isActive() || this.dirty()) return;
      startScene(this, 'song', { songId, placing: this.id });
    });
  }

  private dirty(): boolean {
    const now = this.piece;
    if (this.saved) return JSON.stringify(this.keptPiece(now)) !== JSON.stringify(this.keptPiece(this.saved));
    return now.notes.length > 0;
  }

  private listen(): void {
    if (this.take) return this.stopTake();
    if (this.takeEndedBy !== null && this.takeEndedBy === this.input.activePointer.downTime) return;
    if (!this.player) return;
    if (this.player.isPlaying) {
      this.player.stop();
      this.showListen(false);
      return;
    }
    if (!this.chart || this.chart.notes.length === 0) return this.say(t('editor.empty'), MESSAGE_MS);
    // it ends with the last written note, not after the empty bars still to fill (ft_1_02a.AC17)
    // with its repeats and its way back, as it is played (core_09.AC118)
    const notes = playbackNotes(unrollRepeats(toChart(this.keptPiece(), { id: this.id ?? DRAFT_ID })).chart);
    this.player.start(notes, lastSoundMs(notes) + LISTEN_TAIL_MS, () => this.showListen(false));
    this.showListen(true);
  }

  /** Listen shows the ear, or a square while the piece plays (a click then stops it). */
  private showListen(playing: boolean): void {
    this.listenButton?.setLabel(t(playing ? 'editor.stop' : 'editor.listen'));
    this.listenButton?.setIcon(playing ? TOOL_ICONS.stop : TOOL_ICONS.sound);
    this.syncStrip();
  }

  /** No note in the piece yet: nothing to listen to or try. */
  private emptyPiece(): boolean {
    return !this.chart || this.chart.notes.length === 0;
  }

  /**
   * The strip's Listen, Try it, Undo and Redo greyed while they have nothing to act on (ft_1_02d.AC39): an empty piece,
   * nothing to undo or redo. Stop, while the piece plays, is never greyed. The strip's items are greyed, never hidden (ft_1_20).
   */
  private syncStrip(): void {
    const empty = this.emptyPiece();
    this.listenButton?.setDisabled(empty && this.player?.isPlaying !== true && this.take === null);
    this.tryButton?.setDisabled(empty);
    this.undoButton?.setDisabled(!canUndo(this.history));
    this.redoButton?.setDisabled(!canRedo(this.history));
  }

  private tryIt(): void {
    if (!this.chart || this.chart.notes.length === 0) return this.say(t('editor.empty'), MESSAGE_MS);
    this.stash();
    // tried as it is kept: without the free bar (ft_1_02a.AC18)
    startScene(this, 'practice', { chart: toChart(this.keptPiece(), { id: this.id ?? DRAFT_ID }), preview: true, returnTo: 'editor' });
  }

  /**
   * Save the piece. Saves run one after the other: a new piece gets its id only when its first save is done, so a second
   * Save (or Export) started before that would have stored a second copy under a new id.
   */
  /**
   * A new piece is saved only with a name of its own (saved without one it seemed forgotten, a "My piece"
   * among others): an empty title, or the one a new piece starts with, puts the typing in the title field of the top strip.
   */
  private needsTitle(): boolean {
    const title = this.piece.title.trim();
    return title === '' || this.standInTitle(title);
  }

  /** Whether the title is still the one a new piece starts with, in the language it was started in: the player may have changed it since. */
  private standInTitle(title: string): boolean {
    return !this.id && inEveryLanguage('editor.untitled').includes(title);
  }

  /** The title in its field: a new piece's stand-in name is shown as an empty field with its hint, to be typed. */
  private shownTitle(): string {
    return this.standInTitle(this.piece.title) ? '' : this.piece.title;
  }

  /**
   * The titles of every other piece (the game's, in each language, and the own ones): a piece is never saved under one of
   * them, in any case (ft_1_02a.AC15).
   */
  private takenTitles(): string[] {
    const { pieces, ownPieces } = contextOf(this);
    const game = pieces.all().filter((p) => p.chart.id !== this.id).flatMap((p) => [p.chart.title, ...(p.chart.titles?.et ? [p.chart.titles.et] : [])]);
    return [...game, ...ownPieces.list().filter((r) => r.id !== this.id).map((r) => r.piece.title)];
  }

  /** After `:wq`: leaves once the piece is saved; while the title is still asked for, waits for it. */
  private leaveIfSaved(): void {
    if (!this.leaveAfterSave || this.titleAsked) return;
    this.leaveAfterSave = false;
    if (this.scene.isActive() && !this.dirty()) this.goBack();
  }

  /** Puts the typing in the title field, ringed red while its title is taken, and says what it needs. */
  private askTitle(taken = false): void {
    this.titleAsked = true;
    this.titleTaken = taken;
    this.markTitleField();
    this.titleInput?.focus();
    this.titleInput?.select();
    this.say(t(taken ? 'editor.title.taken' : 'editor.title.ask'));
  }

  /** The title field's ring: red while the title typed is another piece's, the cursor's colour otherwise. */
  private markTitleField(): void {
    if (this.titleInput) this.titleInput.style.borderColor = this.titleTaken ? css(C.red) : hexCss(DEFAULT_THEME.cursor);
  }

  private save(): Promise<void> {
    if (this.needsTitle()) {
      this.askTitle();
      return Promise.resolve();
    }
    if (titleProblem(this.piece.title, this.takenTitles()) === 'taken') {
      this.askTitle(true);
      return Promise.resolve();
    }
    if (this.askWhere()) return Promise.resolve();
    this.saving = this.saving.catch(() => undefined).then(() => this.saveNow());
    return this.saving;
  }

  private async saveNow(): Promise<void> {
    const context = contextOf(this);
    // Keep the piece that is written: an edit made while the write is pending must still count as unsaved.
    // It is kept without its free bar (ft_1_02a.AC18).
    const piece = this.keptPiece();
    this.titleAsked = false;
    const result = await context.ownPieces.save(piece, { id: this.id ?? undefined, author: context.profiles.profile.name });
    if (!result.ok) return this.say(result.reason === 'empty' ? t('editor.empty') : t('editor.notDrawable'), MESSAGE_MS);
    this.id = result.id;
    this.saved = piece;
    this.placeInSong(result.id);
    const song = this.song ? context.ownSongs.get(this.song.songId) : undefined;
    this.say(!result.saved ? t('editor.savedHere') : song ? t('editor.savedSong', { title: pieceTitle(song) }) : t('editor.saved'), MESSAGE_MS);
    // a `:wq` that stopped to ask for the title leaves however the save then came (Enter in the title, or Save)
    this.leaveIfSaved();
  }

  /** Save the piece if it has changes, then offer it as a file to take to another device. */
  private async exportFile(): Promise<void> {
    const context = contextOf(this);
    if (this.piece.notes.length === 0) return this.say(t('editor.empty'), MESSAGE_MS);
    if (this.dirty() || !this.id) {
      // a piece exported before its first save is kept on its own: the question where it goes is not asked over Export
      this.whereChosen = true;
      await this.save();
      // a save that asked for a name (or found it taken) saved nothing: export nothing until it has (ft_1_02a.AC13)
      if (this.dirty() || !this.id) return;
    }
    const file = this.id ? context.ownPieces.exportFile(this.id) : null;
    if (!file) return;
    context.files.download(file.name, file.text);
    this.say(t('editor.exported', { file: file.name }), MESSAGE_MS);
  }

  /** Said once a session where the game's server lacks Audiveris: photos and PDFs are not offered, and where to get it (ft_Y_04.AC27). */
  private static readerTold = false;

  /**
   * Choose a piece file and add its piece to the player's own pieces; the piece being written is left alone. The server is
   * asked again first, so photos and PDFs are offered only while Audiveris is there to read them (ft_Y_04.AC27).
   */
  private async importFile(): Promise<void> {
    const context = contextOf(this);
    let text: string | null;
    const reader = await photoServer();
    this.photoReady = reader.ok;
    // a person who looked for a photo or a PDF found none to pick: when nothing was picked, say once why
    const tell = !reader.ok && reader.missing === true && !EditorScene.readerTold;
    if (this.photoReady) {
      // on a computer with Audiveris, Import takes a photo or scan of a sheet too (ft_Y_04 slice 4)
      const file = await context.files.pickFile({ accept: '.json,application/json,image/jpeg,image/png,application/pdf,.pdf', id: 'editor-import-file' });
      if (file && sourceOf(file.name) === 'photo') return this.importPhoto(file.name, file.bytes);
      if (file && sourceOf(file.name) === 'pdf') return this.importBook(file.name, file.bytes);
      text = file ? new TextDecoder().decode(file.bytes) : null;
    } else text = await context.files.pick({ accept: '.json,application/json', id: 'editor-import-file' });
    if (text === null && tell) {
      EditorScene.readerTold = true;
      return this.say(t('editor.photo.noReader'), MESSAGE_MS * 4);
    }
    if (text === null) return this.say(t('editor.importEmpty'), MESSAGE_MS);
    const result = await context.ownPieces.importFile(text, { reservedIds: context.pieces.bundledIds(), takenTitles: this.takenTitles(), blankTitle: t('editor.importedTitle') });
    if (!result.ok) {
      const key = `editor.import.${result.reason}` as StringKey;
      return this.say(key in strings ? t(key) : t('editor.import.cannotSave', { problem: result.message }), MESSAGE_MS * 2);
    }
    this.say(t('editor.imported', { title: result.title }), MESSAGE_MS * 2);
  }

  /**
   * The photo tool over the piece maker (ft_Y_04.AC18): the photo turned and cropped to the piece, read on the computer, its key
   * and clefs checked; the piece then opens as a new own piece with its photo behind the staff and the bars to fill by hand
   * named (AC16, AC17). The piece being written is left alone, as with any import.
   */
  private importPhoto(name: string, bytes: Uint8Array): void {
    if (this.photoTool) return;
    if (this.dirty()) return this.say(t('editor.photo.saveFirst'), MESSAGE_MS * 2);
    const context = contextOf(this);
    // the tool covers the piece maker, paused until it closes: no key or note played behind the tool writes anything
    this.scene.pause();
    const back = () => {
      this.photoTool = null;
      this.scene.resume();
    };
    this.photoTool = new PhotoTool({
      pick: () => context.files.pickFile({ accept: 'image/jpeg,image/png', id: 'photo-tool-file' }),
      send: (file, part, title) => sendPhoto(file, part, title),
      naming: context.profiles.noteNaming,
      colour: DEFAULT_THEME.cursor,
      closed: back,
      open: ({ piece, author, reply }) => {
        back();
        void this.openRead(piece, author, reply);
      },
      // several numbers on the sheet (ft_Y_04.AC37): the book's check, with its parts, Split and Join
      openBook: (read) => {
        back();
        this.importBook(read.name, read);
      },
    }, { name, bytes });
  }

  /**
   * The PDF import (ft_Y_04 slice 6): the pages chosen, read on the computer as one score, cut into parts checked over the
   * pages; then each part is saved as an own piece and the song that holds them opens. The piece being written is left alone.
   */
  private importBook(name: string, from: Uint8Array | { name: string; title: string; book: string }): void {
    if (this.photoTool) return;
    if (this.dirty()) return this.say(t('editor.photo.saveFirst'), MESSAGE_MS * 2);
    const context = contextOf(this);
    this.scene.pause();
    const back = () => {
      this.photoTool = null;
      this.scene.resume();
    };
    this.photoTool = new BookTool({
      pick: () => context.files.pickFile({ accept: 'application/pdf,.pdf', id: 'book-tool-file' }),
      naming: context.profiles.noteNaming,
      closed: back,
      make: async (result) => {
        const saved = await this.saveBook(result.title, result.book, result.parts);
        if (typeof saved === 'string') return saved;
        back();
        saved();
        return null;
      },
    }, from instanceof Uint8Array ? { name, bytes: from } : from);
  }

  /**
   * Saves a read book: each part an own piece under an id of its own (its strip of the pages waits under that id), then the
   * song, or the piece alone when there is one part, which then opens. All or nothing: a part that cannot be saved removes
   * the parts saved before it, and the error is said. A part with no notes stays a blank of the song.
   */
  private async saveBook(title: string, book: string, parts: readonly BookPart[]): Promise<string | (() => void)> {
    const { ownPieces, ownSongs, profiles } = contextOf(this);
    const author = profiles.profile.name;
    const base = ownIdFor(title).slice(0, 24).replace(/-+$/, '');
    const ids: (string | undefined)[] = [];
    const saved: string[] = [];
    const undo = async () => { for (const id of saved) await ownPieces.remove(id); };
    for (const [i, part] of parts.entries()) {
      if (!('piece' in part)) { ids.push(undefined); continue; }
      let wanted = `${base}-p${String(i + 1).padStart(2, '0')}`;
      for (let n = 2; ownPieces.has(wanted); n++) wanted = `${base}-p${String(i + 1).padStart(2, '0')}-${n}`;
      const result = await ownPieces.save(ownPieces.withFreeTitle(part.piece, this.takenTitles()), { author, newId: wanted });
      if (!result.ok && result.reason === 'empty') { ids.push(undefined); continue; }
      if (!result.ok) {
        await undo();
        return t('editor.book.cannotSave', { part: part.name, problem: result.message });
      }
      ids.push(result.id);
      saved.push(result.id);
    }
    // the strips are a help, not the piece: a failure to write them leaves the parts and the song as they are
    await sendParts(book, parts.flatMap((p, i) => { const id = ids[i]; return id ? [{ id, movement: p.movement, firstBar: p.firstBar, lastBar: p.lastBar }] : []; }));
    const only = ids[0];
    if (parts.length === 1 && only) {
      const part = parts[0]!;
      const bars = 'piece' in part ? barsToFill(part.problems) : [];
      EditorScene.photoNote = bars.length === 0 ? t('editor.photo.done') : t('editor.photo.fill', { bars: bars.join(', ') });
      return () => restartScene(this, { id: only });
    }
    const made = await ownSongs.createFrom(title, (id) => bookSong(id, title, parts, ids, (n) => t('editor.book.movement', { n })));
    if (!made.saved) {
      await undo();
      await ownSongs.remove(made.song.id);
      return t('editor.book.cannotSave', { part: title, problem: t('editor.book.storage') });
    }
    return () => startScene(this, 'song', { songId: made.song.id });
  }

  /** A piece read from a photo and checked in the photo tool, saved as a new own piece and opened. */
  private async openRead(piece: EditorPiece, author: string, reply: Extract<PhotoReply, { ok: true }>): Promise<void> {
    // a title another piece has gets the next free number, as an imported file's does (ft_1_02a.AC15)
    const ownPieces = contextOf(this).ownPieces;
    const saved = await ownPieces.save(ownPieces.withFreeTitle(piece, this.takenTitles()), { author });
    // not `isActive`: a quick save is done before the next frame, while the piece maker still stands paused under the closed tool
    if (hasLeft(this)) return;
    if (!saved.ok) return this.say(t('editor.import.cannotSave', { problem: saved.message }), MESSAGE_MS * 2);
    const bars = barsToFill(reply.problems);
    const note = bars.length === 0 ? t('editor.photo.done') : t('editor.photo.fill', { bars: bars.join(', ') });
    EditorScene.photoNote = reply.stavesUneven ? `${note} ${t('editor.photo.uneven')}` : note;
    restartScene(this, { id: saved.id });
  }

  // ------------------------------------------------------------------------------------------------------- drawing

  /** What the status line says: a message for a moment, otherwise which levels the piece fits. */
  private say(text: string, forMs = 0): void {
    this.freshMessage(text);
    this.messageTimer?.remove();
    this.messageTimer = forMs > 0 ? this.time.delayedCall(forMs, () => {
      // a pick still waiting keeps its message once a message about something else has faded
      this.freshMessage(this.pickMessage());
      this.updateStatus();
    }) : null;
    this.updateStatus();
  }

  /** A new message: shown again even over the strip's buttons, for its own moment there (ft_1_02d.AC54). */
  private freshMessage(text: string): void {
    this.message = text;
    this.messageDismissed = false;
    this.messageFrame = this.game.loop.frame;
    this.messageCoverTimer?.remove();
    this.messageCoverTimer = null;
  }

  private updateStatus(): void {
    // a message in the strip at the foot, the levels the piece fits in the Save cell's tooltip (no status line, ft_1_20.AC3)
    this.showMessage(this.message);
    const fit = this.fitText();
    this.saveButton?.setTooltip(fit ? `${t('editor.save')}: ${fit}` : t('editor.save'));
  }

  private fitText(): string {
    // an empty piece says nothing: no instructions on the screen
    if (this.piece.notes.length === 0) return '';
    const compiled = compileOwn(this.piece, { id: this.id ?? DRAFT_ID, author: '' });
    const problem = compiled.problems[0];
    return fitsLabel(compiled.fitsLevels) ?? t('editor.fitsNone', { problem: problem ? problemLabel(problem) : '' });
  }

  /** The room the staff is laid out in: the screen's width less the sheet's inset on both sides, and the staff's height. */
  private staffViewport(): { width: number; height: number } {
    return { width: this.scale.width - 2 * this.staffLeft, height: this.staffHeight };
  }

  /**
   * Draw the staff again for the current piece (after every edit), keeping the rest of the screen. A page turn keeps its
   * page: a selected note on another page keeps its mark but does not pull the page back to it.
   */
  /** Whether the next `refreshStaff` keeps the page shown (a page turn that drew the screen again). */
  private pageTurnPending = false;

  /** A ring round each of these places on the page shown: the notes picked (`filled`), or those a paste would write or write over. */
  private ringNotes(g: Phaser.GameObjects.Graphics, layout: StaffLayout, notes: readonly NoteRef[], ink: number, filled = false): void {
    const S = layout.staffSpace;
    g.lineStyle(Math.max(1, this.scale.width / 320), ink, 0.9);
    for (const n of notes) {
      const bar = layout.bars[n.bar], at = this.pointForNote(n);
      if (!bar || !at || layout.systems[bar.system]?.page !== this.page) continue;
      if (filled) g.fillStyle(ink, 0.45).fillEllipse(at.x - g.x, at.y, 1.7 * S, 1.35 * S);
      g.strokeEllipse(at.x - g.x, at.y, 1.7 * S, 1.35 * S);
    }
  }

  /** The bars a warned paste would write over, red until it is done or anything else changes (ft_1_02d.AC37). */
  private drawPasteWarning(g: Phaser.GameObjects.Graphics, layout: StaffLayout): void {
    const warn = this.pasteWarn;
    if (!warn || warn.piece !== this.piece) return;
    if (warn.notes) return this.ringNotes(g, layout, warn.notes, DEFAULT_THEME.wrong);
    for (const box of pickBoxes(layout, warn)) {
      if (box.page === this.page) g.fillStyle(DEFAULT_THEME.wrong, 0.22).fillRect(box.x1, this.staffTop + box.y1, box.x2 - box.x1, box.y2 - box.y1);
    }
  }

  /** The piece the staff shows: a tried time (ft_1_02d.AC56) in place of the piece, until the piece changes under it. */
  private staffPiece(): EditorPiece {
    if (this.meterTry && this.meterTry.base !== this.piece) this.meterTry = null;
    return this.meterTry?.piece ?? this.piece;
  }

  /** The staff's cursor: the selected note's index, none while a tried time is shown (its notes are not the piece's). */
  private cursorIndex(): number {
    return this.selected && !this.meterTry ? this.indexOf(this.selected) : -1;
  }

  private refreshStaff(pageTurn = false): void {
    // a page turned that drew the screen again (its page buttons or the bar buttons changed) stays turned
    if (this.pageTurnPending) pageTurn = true;
    this.pageTurnPending = false;
    if (this.panelBarGone()) return this.redraw();
    this.nameSelectedChord();
    this.staffView?.destroy();
    this.drawnPiece = this.piece;
    const shown = this.staffPiece();
    this.chart = toChart(shown, { id: this.id ?? DRAFT_ID });
    this.syncStrip();
    // a frame that only the bars, hands, meter and key change, so writing a note does not move the staff
    const was = this.layout, first = was ? firstBarOfPage(was, this.page) : 0;
    this.layout = editorStaff(shown, this.chart, this.staffViewport());
    // the first word written or the last one gone may change how many lines a page has: the bars shown stay in sight (core_09.AC119)
    if (was && !pageTurn && this.follow === null && was.linesPerPage !== this.layout.linesPerPage) this.follow = Math.min(first, this.piece.bars - 1);
    // the page of the bar just written, or the page shown before (it may have gone, with fewer lines)
    if (this.follow !== null) this.page = pageOfBar(this.layout, this.follow);
    this.follow = null;
    this.page = Math.max(0, Math.min(this.layout.pageCount - 1, this.page));
    if (debugLog.on) debugLog.log('staff', `${this.piece.bars} bars, ${this.chart.notes.length} notes, page ${this.page + 1} of ${this.layout.pageCount}`);
    const numbers = this.shownNumbers(this.chart);
    // free time is where the next note goes: only the rests the author placed are drawn
    const drawn = drawnWhileWriting(this.layout, this.chart, shown);
    // the selected bars are a band over the parchment (under the pointer's target box); the selection ends where the piece ends
    if (this.barSel && this.barSel.to >= this.piece.bars) this.barSel = null;
    this.drawBand(this.layout);
    this.drawTimeStart(this.band!);
    // the author writes a finger for every note of a chord, so the piece maker shows them all (ft_1_02d.AC33)
    this.staffView = new StaffView(this, drawn, undefined, { noteNames: true, fingers: true, chordFingers: true }, { x: this.staffLeft, y: this.staffTop }, numbers, { x: 0, width: this.scale.width });
    this.staffView.setHandShifts(handShiftMap(this.chart, this.fingerLevel()));
    this.staffView.showPage(this.page, false);
    this.lightSelected(this.staffView, pageTurn);
    this.drawShadows();
    this.drawKeyCursor();
    this.drawPhoto();
    // the box and a waiting pick's preview follow the edit: the chord or the room under the pointer may have changed
    this.hover(this.input.activePointer);
    this.ghost?.setDepth(10);
    this.ghostLabel?.setDepth(10);
    // the option buttons are drawn once: show the tempo of the piece now (also after undo and redo)
    this.showSlides();
    this.pageText?.setText(this.pageLabel(this.layout.pageCount));
    // the page buttons over the staff are there only while the piece has more than one page
    if ((this.layout.pageCount > 1) !== this.pageButtonsDrawn) {
      this.pageTurnPending = pageTurn;
      this.redraw();
      return;
    }
    this.showAccidental();
    this.repeatButton?.setActive(this.repeatPick !== null);
    this.updateStatus();
    if (this.titleInput && this.titleInput.value !== this.shownTitle()) this.titleInput.value = this.shownTitle();
  }

  /** The selected note lit on the staff, which turns the page to it; several picked ones are marked head by head (`drawBand`). */
  private lightSelected(view: StaffView, pageTurn: boolean): void {
    const index = this.cursorIndex();
    if (index < 0) return;
    view.setCursor(index);
    if (pageTurn) view.showPage(this.page, false);
    else this.page = view.currentPage;
  }

  /** The band over the picked bars, on the staves of the hands picked, with its drag-repeat handle, and a paste's warning. */
  private drawBand(layout: StaffLayout): void {
    this.band?.destroy();
    const band = this.band = this.add.graphics().setX(this.staffLeft).setDepth(7);
    if (this.barSel) {
      const armed = this.punchArmed();
      for (const box of pickBoxes(layout, this.barSel)) {
        if (box.page === this.page) band.fillStyle(armed ? DEFAULT_THEME.wrong : DEFAULT_THEME.cursor, 0.18).fillRect(box.x1, this.staffTop + box.y1, box.x2 - box.x1, box.y2 - box.y1);
      }
      if (armed) this.drawPunchDot(band, layout, this.barSel);
      // the drag-repeat handle at the selection's right edge (ft_1_02d.AC24)
      const grip = repeatHandleBox(handLayout(layout, this.barSel), this.barSel, this.page);
      if (grip) band.fillStyle(DEFAULT_THEME.cursor, 0.9).fillRect(grip.x1, this.staffTop + grip.y1, grip.x2 - grip.x1, grip.y2 - grip.y1);
    }
    // picked notes: each head filled and ringed, so a chord shows which of its notes are picked (ft_1_02g.AC2)
    if (!this.meterTry && !this.pasteWarn?.notes) this.ringNotes(band, layout, this.picked, DEFAULT_THEME.cursor, true);
    this.drawPasteWarning(band, layout);
  }

  /** Whether the next key played would write the selected bars again: their band is red then (ft_1_02f.AC11, d286). */
  private punchArmed(): boolean {
    return this.barSel !== null && this.writeMode === 'played' && this.pianoToPlay();
  }

  /** The take's red dot on the first selected bar the page shows. */
  private drawPunchDot(g: Phaser.GameObjects.Graphics, layout: StaffLayout, sel: BarRange): void {
    const box = barBoxes(layout, sel).find((b) => b.page === this.page);
    if (!box) return;
    // over the staff, right of the bar's number, so it covers neither notes nor their stems
    const S = layout.staffSpace, r = 0.75 * S;
    const x = box.x1 + 2.6 * S, y = this.staffTop + box.y1 - (BAR_NUMBER.rise - 1) * S;
    g.fillStyle(PALETTE[C.ink] ?? 0, 1).fillCircle(x, y, r + this.px.scale);
    g.fillStyle(PALETTE[C.red] ?? 0xff0000, 1).fillCircle(x, y, r);
  }

  /** Which page is shown: "page 2 of 3" in the strip over the band (ft_1_02a.AC11). */
  private pageLabel(pages: number): string {
    return t('editor.pageOf', { page: this.page + 1, pages });
  }

  /** A faint note head at the tonic on every place a note can go, on the page shown. */
  private drawShadows(): void {
    this.shadows?.clear();
    if (!this.layout || !this.shadows) return;
    const S = this.layout.staffSpace;
    this.shadows.fillStyle(DEFAULT_THEME.ink, 0.18);
    for (const shadow of shadowsFor(this.piece, this.layout)) {
      if (shadow.page === this.page) this.shadows.fillEllipse(shadow.x, this.staffTop + shadow.y, 1.3 * S, S);
    }
    this.shadows.setDepth(9);
  }

  private removeTitleInput(): void {
    this.titleInput?.remove();
    this.titleInput = null;
  }

  /** The title is typed into a real text field laid over the canvas: the pixel font draws text but cannot take typing. */
  /** Export, import and save, as pictures with their names as tooltips (d088): the editor's own toolbar items. */
  protected override toolbarItems(): ToolbarItem[] {
    const item = (key: StringKey, icon: Bitmap, shortcut: string, onClick: () => void): ToolbarItem => ({ label: t(key), icon, iconOnly: true, tooltip: t(key), shortcut, onClick });
    return [
      item('editor.export', TOOL_ICONS.exportFile, EDITOR_KEYS.exportFile.label, () => void this.exportFile()),
      item('editor.import', TOOL_ICONS.importFile, EDITOR_KEYS.importFile.label, () => void this.importFile()),
      item('editor.save', TOOL_ICONS.save, EDITOR_KEYS.save.label, () => void this.save()),
      circleItem(() => this.openCircle()),
    ];
  }

  /**
   * The circle of fifths over the piece maker (ft_1_28 rules 1 and 8), the piece's key marked; from the wheel or a press on
   * the clef. A key taken there becomes the key from `bar` (the piece's own at 0) to its next change (core_09.AC109). Listen stops first, as the screen pauses.
   */
  private openCircle(bar = 0): void {
    if (this.player?.isPlaying) this.listen();
    this.panel = null;
    void openOverlay(this, 'circle', { key: keyAtBar(this.piece, bar), choose: true }).then((key) => {
      if (key !== 'closed' && key !== CANCELLED) this.chooseKey(key.fifths, key.mode, bar);
      else this.redraw();
    });
  }

  /**
   * The strip along the foot (ft_1_20, d282): Listen or Stop, Try it, Undo, Redo and the writer: the note or rest a click
   * writes, with its length, armed (purple); a press opens the eight lengths, the wheel over it turns them. Save, Import
   * and Export stay in the top strip; everything else is in the bubble (`bubbleOptions`).
   */
  protected override stripActions(): ToolbarItem[] {
    // a take running shows Stop too (ft_1_02f.AC6)
    const playing = this.player?.isPlaying === true || this.take !== null;
    const action = (key: StringKey, icon: Bitmap, shortcut: string, onClick: () => void, disabled: boolean, ref: (b: PixelButton) => void): ToolbarItem => ({ label: t(key), icon, shortcut, onClick, ref, ...(disabled ? { disabled: true } : {}) });
    const kind = this.entry;
    const empty = this.emptyPiece();
    return [
      { label: t(playing ? 'editor.stop' : 'editor.listen'), icon: playing ? TOOL_ICONS.stop : TOOL_ICONS.sound, shortcut: EDITOR_KEYS.listen.label, onClick: () => this.listen(), ref: (b) => (this.listenButton = b), ...(empty && !playing ? { disabled: true } : {}) },
      action('editor.try', TOOL_ICONS.play, EDITOR_KEYS.tryIt.label, () => this.tryIt(), empty, (b) => (this.tryButton = b)),
      action('editor.undo', TOOL_ICONS.undo, EDITOR_KEYS.undo.label, () => this.undo(), !canUndo(this.history), (b) => (this.undoButton = b)),
      action('editor.redo', TOOL_ICONS.redo, EDITOR_KEYS.redo.label, () => this.redo(), !canRedo(this.history), (b) => (this.redoButton = b)),
      {
        label: t(`editor.entry.${kind}`), icon: this.lengthPicture(this.length, kind), fineIcon: true, armed: true, tooltip: t(`editor.entry.${kind}.tip`),
        shortcut: (kind === 'note' ? EDITOR_KEYS.notes : EDITOR_KEYS.rests).label, onClick: () => undefined, ref: (b) => (this.lengthItem = b),
        menu: { items: () => this.lengthItems(kind), cell: ITEM_MENU_CELL, columns: LENGTH_ORDER.length },
      },
    ];
  }

  /**
   * The bubble (ft_1_20, d282) for what is under the pointer, each option in its fixed slot. On a note (it becomes the
   * selected note, unless it is in the selected bars, which the options then act on): 0 length, 1 accidental, 2 delete, 3 tie
   * or slur, 4 dynamic, 5 fingers, 6 grace note (paste with bars selected), 7 copy (`noteOptions`). On the time signature
   * or a bar's number: 0 the time panel. On the clef or the key signature: 0 the key's circle. Elsewhere on the staff (the entry cursor moves
   * there): 0 notes or rests, 1 paste at that bar, 2 repeat, 3 the staff for played notes, 4 the short tap, 5 the cursor's
   * follow switch, 6 remove repeat, 7 the key's circle (from More). From More (`at` null): the note's options while one is
   * selected, else the place's.
   */
  /**
   * The staff's systems on the page shown, with room for the notes above and below their lines: a bubble's choices turn
   * toward the empty side of the sheet where they can (ft_1_20), so the notes round the one edited stay in sight.
   */
  protected override bubbleKeepClear(): Rect[] {
    const layout = this.layout;
    if (!layout) return [];
    const k = this.px.scale;
    const reach = STAFF_KEEP_CLEAR;
    return layout.systems.filter((s) => s.page === this.page).map((s) => {
      const x = (this.staffLeft + s.left - this.root.x) / k, y = (this.staffTop + s.topLineY - this.root.y) / k;
      return { x, y: y - reach, w: (s.right - s.left) / k, h: (s.bottomLineY - s.topLineY) / k + 2 * reach };
    });
  }

  /** A bubble opens anywhere unless the time is being asked for; asked before the bubble opens, so it selects nothing. */
  protected override hasBubbleAt(): boolean {
    return !this.meterModal();
  }

  /**
   * A bubble on a note, a placed rest or an empty place centres on it, so the thing itself lies in the crosshair
   * (ft_1_02d.AC52, ft_1_20.AC29): a note's head, a rest round the staff's middle line, the spot where a note would go.
   */
  protected override bubbleAim(at: { x: number; y: number }): { x: number; y: number } {
    const hit = this.hit({ x: this.root.x + at.x * this.px.scale, y: this.root.y + at.y * this.px.scale }, 'near');
    if (!this.layout || !this.chart || !hit || (hit.kind !== 'note' && this.barNumberAt(at) !== null)) return at;
    let point: { x: number; y: number } | null = null;
    if (hit.kind === 'note') point = this.layout.notes.find((n) => n.index === hit.noteIndex) ?? null;
    else if (hit.kind === 'place') {
      const rest = this.restAt({ hand: this.handOf(hit.trackId), bar: hit.bar, start: hit.start });
      point = pointOf(this.layout, this.chart, rest ? { bar: hit.bar, start: hit.start, staff: hit.staff, position: 4 } : hit);
    }
    if (!point) return at;
    const scale = this.px.scale;
    return { x: (this.staffLeft + point.x - this.root.x) / scale, y: (this.staffTop + point.y - this.root.y) / scale };
  }

  /** The key and the time from a bar on, slots 3 and 4 of the bubble of an empty place and of a bar's number (core_09.AC109). At the first bar the key and the time are the piece's own. */
  private fromBarOptions(bar: number): (ToolbarItem | null)[] {
    const option = (key: 'editor.keyFrom' | 'editor.timeFrom', icon: Bitmap, onClick: () => void): ToolbarItem => ({ label: t(key), icon, tooltip: t(key), preview: this.barLinePreview(bar), onClick });
    return [
      option('editor.keyFrom', TOOL_ICONS.keyFrom, () => this.openCircle(bar)),
      // while the first bar still sets the time (A) there is none to change from
      this.meterAuto ? null : option('editor.timeFrom', TOOL_ICONS.timeFrom, () => this.openTime(bar)),
    ];
  }

  /** The bar whose number a point in art rows is on, or null (ft_1_20's table: its bubble is the time panel). */
  private barNumberAt(at: { x: number; y: number }): number | null {
    if (!this.layout || !this.chart) return null;
    const k = this.px.scale;
    const point = { x: this.root.x + at.x * k - this.staffLeft, y: this.root.y + at.y * k - this.staffTop };
    return point.y >= 0 && point.y <= this.staffHeight ? barOfNumberAt(this.layout, this.shownNumbers(this.chart), point, this.page) : null;
  }

  /**
   * Every bar has its number while writing, whatever the reading setting says: the person editing has to find bars; a
   * pick-up is bar 0, as printed (core_09.AC25).
   */
  private shownNumbers(chart: Chart): BarNumber[] {
    return barNumbersToShow('every', chart.bars.length, 0, printedNumbers(chart));
  }

  /** The bubble of a time signature, a key signature or a bar's number: the time or the key is changed where it is written, or from any bar's number (ft_1_02d.AC39, core_09.AC109). */
  private signOptions(hit: Hit | null, at: { x: number; y: number } | null): (ToolbarItem | null)[] | null {
    // a clef inside the music: Delete in its slot takes the change away (core_09.AC114)
    if (hit?.kind === 'clef' && this.chart) {
      const bar = this.chart.bars.findIndex((b) => hit.tick >= b.startTick && hit.tick < b.endTick);
      const place = { hand: this.handOf(hit.trackId), bar, start: hit.tick - this.chart.bars[bar]!.startTick };
      return [null, null, { ...this.clefOption(place, () => turnClef(this.piece, place), 'from'), active: false, label: t('editor.clef.remove'), icon: TOOL_ICONS.trash, fineIcon: false, tooltip: t('editor.clef.remove') }];
    }
    if (hit?.kind === 'time') {
      const bar = this.timeStart(hit.bar);
      const open = { label: t(bar === 0 ? 'editor.timePanel' : 'editor.timeFrom'), icon: TOOL_ICONS.timePanel, onClick: () => this.openTime(bar) };
      // Delete in its slot: the change of time goes, shown first as any other time is (ft_1_02d.AC56)
      return bar === 0 ? [open] : [open, null, { label: t('editor.timeFrom.remove'), icon: TOOL_ICONS.trash, tooltip: t('editor.timeFrom.remove'), onClick: () => { this.timeBar = bar; this.tryMeter(meterAtBar(this.piece, bar - 1)); } }];
    }
    const numbered = at && hit?.kind !== 'note' ? this.barNumberAt(at) : null;
    // one time in it, never two: the piece's own on the first bar, the time from here on a later one
    if (numbered !== null) {
      const [key, time] = this.fromBarOptions(numbered);
      const whole: ToolbarItem | null = numbered === 0 || this.meterAuto ? { label: t('editor.timePanel'), icon: TOOL_ICONS.timePanel, onClick: () => this.openTime(0) } : null;
      return trimSlots([whole, null, null, key!, whole ? null : time!, null, this.roadOption(numbered)]);
    }
    // the key is changed where it is written: the circle only on the clef or the key signature (ft_1_02d.AC39)
    if (hit?.kind === 'key') {
      const bar = this.keyStart(hit.bar);
      const open = circleItem(() => this.openCircle(bar));
      // the clef of the staff pressed, changed from where it was written (core_09.AC114)
      const hand = this.handOf(this.layout?.systems[hit.system]?.staves[hit.staff]?.trackId ?? 'rh');
      const from = clefStart(this.piece, { hand, bar: hit.bar, start: 0 });
      const clef = hit.inside ? null : this.clefOption(from, () => turnClef(this.piece, from), 'line');
      if (bar === 0) return [open, clef];
      const before = keyAtBar(this.piece, bar - 1);
      return [open, clef, { label: t('editor.keyFrom.remove'), icon: TOOL_ICONS.trash, tooltip: t('editor.keyFrom.remove'), preview: this.keySignsPreview(bar), onClick: () => this.chooseKey(before.fifths, before.mode, bar) }];
    }
    return null;
  }

  /** Whether a place is in the picked bars, in a hand picked. */
  private isPicked(at: { bar: number; hand: EditorHand }): boolean {
    const sel = this.barSel;
    return !!sel && at.bar >= sel.from && at.bar <= sel.to && (sel.hands?.includes(at.hand) ?? true);
  }

  protected override bubbleOptions(at: { x: number; y: number } | null): (ToolbarItem | null)[] | null {
    if (this.meterModal()) return null;
    const hit = at ? this.hit({ x: this.root.x + at.x * this.px.scale, y: this.root.y + at.y * this.px.scale }, 'near') : null;
    const signs = this.signOptions(hit, at);
    if (signs) return signs;
    // the bar a right click on the staff was in: the repeat picked there starts on it (ft_1_02d.AC38)
    // from More (no place pressed) it is the keyboard cursor's bar
    this.bubbleBar = hit?.kind === 'place' ? hit.bar : at === null ? (this.keyCursor?.bar ?? null) : null;
    this.bubbleHand = hit?.kind === 'place' ? this.handOf(hit.trackId) : hit?.kind === 'note' ? this.refOf(hit.noteIndex)?.hand ?? null : null;
    if (hit?.kind === 'note') {
      const ref = this.refOf(hit.noteIndex);
      if (ref && !this.isPicked(ref) && !this.picked.some((n) => sameRef(n, ref))) {
        this.picked = [];
        this.barSel = null;
        this.keyCursor = ref;
        if (!this.selected || !sameRef(this.selected, ref)) this.select(ref);
      }
      return trimSlots(this.noteOptions());
    }
    if (hit?.kind === 'place') {
      // an empty place inside the selected bars keeps them: the bubble acts on them (ft_1_02d.AC36)
      if (this.isPicked({ bar: hit.bar, hand: this.handOf(hit.trackId) })) {
        this.selected = null;
        return trimSlots(this.noteOptions());
      }
      this.barSel = null;
      this.picked = [];
      this.barAnchor = hit.bar;
      this.barHand = this.handOf(hit.trackId);
      this.selectSpot(hit);
      return trimSlots(this.spotOptions({ hand: this.handOf(hit.trackId), bar: hit.bar, start: hit.start }));
    }
    if (at === null && (this.selected || this.pick())) return trimSlots(this.noteOptions());
    // More stands on no place: the key's circle has its slot there too
    return trimSlots(this.placeOptions(at === null));
  }

  /** The options on an empty place; on a rest the author placed, Delete takes the note's Delete slot (ft_1_02d.AC53). */
  private spotOptions(place: Parameters<EditorScene['restAt']>[0]): (ToolbarItem | null)[] {
    const options = this.placeOptions(), rest = this.restAt(place);
    if (!rest) return options;
    options[2] = { label: t('editor.delete'), icon: TOOL_ICONS.trash, shortcut: EDITOR_KEYS.delete.label, onClick: () => this.apply(removeRest(this.piece, rest), null) };
    // the repeat it stands in is changed from the slot of the way back, together with it (core_09.AC117, AC118)
    if (repeatAt(this.piece, place.bar)) options[6] = { ...this.inRepeatOption(place.bar, this.roadItems(place.bar)), tooltip: t('editor.repeat.menu.road') };
    return options;
  }

  /**
   * The bubble on a note or the selected bars: what is done to them, each option only where it applies (ft_1_02d.AC35). On a
   * note: 0 length, 1 accidental and the marks of how it is played, 2 delete, 3 tie or slur, 4 dynamic and wedges, 5 fingers, 6 what goes beside it (a second, grace notes, an ornament, ft_1_02d.AC64), 7 copy; with bars selected
   * slot 6 is paste instead, so the eight fit one page and Copy never moves to a second, and slot 4 is the wedges and marks over those bars. With bars selected and no note under the pointer the note's options are gone,
   * 1 is paste and 5 empty bars before them (their slots on an empty place) and 6 the repeat round the selected bars, so all fit one page. A repeat is never
   * offered on a note.
   */
  private noteOptions(): (ToolbarItem | null)[] {
    const pick = this.pick();
    const notes = this.toolNotes();
    const note = pick ? undefined : notes[0] && findNote(this.piece, notes[0]);
    const lengths = new Set(this.piece.notes.filter((n) => notes.some((ref) => sameRef(n, ref))).map((n) => n.length));
    const length = lengths.size === 1 ? [...lengths][0]! : null;
    const sign = ACCIDENTAL_SIGN[this.selectedAlter() ?? 1];
    const sel = this.barSel;
    const arcs = pick && !sel ? [] : this.arcItems();
    const marks = this.markItems().length > 0;
    return [
      // the picked notes' own length, and opening it keeps notes or rests as they are (ft_1_02d.AC55)
      notes.length > 0 ? { label: t(`editor.length.${length ?? this.length}` as StringKey), icon: this.lengthPicture(length ?? this.length, 'note'), fineIcon: true, onClick: () => undefined, menu: { items: () => this.lengthItems('note', length), cell: ITEM_MENU_CELL, columns: LENGTH_ORDER.length } } : null,
      notes.length > 0
        ? { label: t(`editor.acc.${sign}`), icon: itemPicture(marks ? `marked.${sign}` : sign), fineIcon: true, tooltip: t(marks ? 'editor.acc.marks.tip' : 'editor.acc.tip'), shortcut: EDITOR_KEYS.accidentals.label, onClick: () => undefined, menu: { items: () => this.accidentalItems(), cell: ITEM_MENU_CELL, columns: 9 } }
        : null,
      { label: t('editor.delete'), icon: TOOL_ICONS.trash, shortcut: EDITOR_KEYS.delete.label, onClick: () => this.deleteSelected() },
      arcs.length > 0 ? { label: t('editor.arc.menu'), icon: itemPicture('curves'), fineIcon: true, shortcut: EDITOR_KEYS.ties.label, onClick: () => undefined, menu: { items: () => this.arcItems(), cell: ITEM_MENU_CELL, columns: arcs.length } } : pick && !sel ? this.widerOption() : null,
      pick && !sel ? this.moveOption() : sel ? this.barMarkOption() : note ? this.dynamicOption(note.dynamic) : null,
      sel
        ? this.barsOption(sel)
        : { label: t('editor.finger.menu'), icon: TOOL_ICONS.fingers, shortcut: EDITOR_KEYS.fingers.label, onClick: () => undefined, menu: { items: () => this.fingerItems(), cell: FINGER_MENU_CELL, columns: 6 } },
      pick ? this.pasteOption() : this.besideOption(),
      { label: t('editor.copy'), icon: TOOL_ICONS.copy, shortcut: EDITOR_KEYS.copy.label, onClick: () => this.copyBar() },
    ];
  }

  /** The moves of the picked notes, one menu. */
  private moveOption(): ToolbarItem {
    return { label: t('editor.move'), icon: TOOL_ICONS.otherHand, tooltip: t('editor.move.tip'), onClick: () => undefined, menu: { items: () => this.moveItems(), cell: ITEM_MENU_CELL, columns: MOVES.length } };
  }

  /** The pick one size wider, as Ctrl + A, for a hand with no keys (ft_1_02g.AC3); what it would pick is ringed first (d286). */
  private widerOption(): ToolbarItem {
    const preview = (on: boolean): void => {
      const g = this.itemGhostGraphics(), pick = this.pick();
      g.clear();
      if (on && this.layout && pick) this.ringNotes(g, this.layout, pickedNotes(this.piece, widen(this.piece, pick)), DEFAULT_THEME.cursor);
    };
    return { label: t('editor.pick.wider'), icon: TOOL_ICONS.pickAlike, tooltip: t('editor.pick.wider'), preview, onClick: () => this.widenPick() };
  }

  /** The picked bars in the next hands, as H (ft_1_02g.AC2), for a hand with no keys. */
  private handsOption(sel: BarSelection): ToolbarItem {
    const next: Part = { kind: 'bars', bars: nextHands(this.piece, sel) };
    const preview = (on: boolean): void => {
      const g = this.itemGhostGraphics();
      g.clear();
      if (on && this.layout) this.ringNotes(g, this.layout, pickedNotes(this.piece, next), DEFAULT_THEME.cursor);
    };
    return { label: t('editor.pick.hands'), icon: TOOL_ICONS.pickHands, tooltip: t('editor.pick.hands'), preview, onClick: () => this.setPick(next) };
  }

  /** What is done to the picked bars as bars: as many empty ones before them, the repeat round them, the other hand, or more of them. */
  private barsOption(sel: BarSelection): ToolbarItem {
    const insert = this.insertOption(sel.from, sel.to - sel.from + 1), repeat = this.repeatOption(), endings = this.endingsItems(sel.from, sel.to);
    const items = (): MenuItem[] => [...[insert, repeat, this.handsOption(sel), this.widerOption()].map(({ label, icon, fineIcon, tooltip, preview, disabled, onClick }) => ({ label, onPick: onClick, ...(icon ? { icon } : {}), ...(fineIcon ? { fineIcon } : {}), ...(tooltip ? { tooltip } : {}), ...(preview ? { preview } : {}), ...(disabled ? { disabled } : {}) })), ...this.moveItems(), ...endings];
    return { label: t('editor.bars'), icon: TOOL_ICONS.insertBars, tooltip: t('editor.bars.tip'), onClick: () => undefined, menu: { items, cell: ITEM_MENU_CELL, columns: 4 + MOVES.length + endings.length } };
  }

  /** The loudness of the selected note: its dynamic, and the wedge that starts on it (core_09.AC111). */
  private dynamicOption(mark: Dynamic | undefined): ToolbarItem {
    const tip = t('editor.dyn.tip');
    return { label: mark ?? t('editor.dyn.off'), icon: mark ? dynamicPicture(mark) : itemPicture('loudness'), fineIcon: true, keepCase: mark !== undefined, tooltip: mark ? tip : `${t('editor.dyn.off')}: ${tip}`, shortcut: EDITOR_KEYS.dynamics.label, onClick: () => undefined, menu: { items: () => this.dynamicItems(), cell: ITEM_MENU_CELL, columns: 10 } };
  }

  /** The wedges and marks over the selected bars (core_09.AC111, AC112); none where they hold no note. */
  private barMarkOption(): ToolbarItem | null {
    const items = this.barMarkItems();
    return items.length === 0 ? null : { label: t('editor.barMarks'), icon: itemPicture('barMarks'), fineIcon: true, tooltip: t('editor.barMarks.tip'), shortcut: EDITOR_KEYS.dynamics.label, onClick: () => undefined, menu: { items: () => this.barMarkItems(), cell: ITEM_MENU_CELL, columns: items.length } };
  }

  /** What goes beside the selected note (ft_1_02d.AC64), always this one menu; none where nothing can go. */
  private besideOption(): ToolbarItem | null {
    const items = this.besideItems();
    if (items.length === 0) return null;
    return { label: t('editor.beside'), icon: TOOL_ICONS.noteBeside, tooltip: t('editor.beside.tip'), onClick: () => undefined, menu: { items: () => this.besideItems(), cell: ITEM_MENU_CELL, columns: items.length } };
  }

  /**
   * What goes beside the selected note: the note a step above or below, sounding with it (a second, which a finger on the
   * staff cannot aim at, ft_1_02d.AC58); a grace note before it, one more or the last one away (core_09.AC105); an ornament,
   * its own lit and taken away by a second press (core_09.AC106). Each only where it can go.
   */
  private besideItems(): MenuItem[] {
    const ref = this.selected;
    if (!ref) return [];
    const alike = pickedNotes(this.piece, widen(this.piece, { kind: 'notes', notes: [ref] })), rest = restOfHand(this.piece, ref);
    const second = (direction: 1 | -1): MenuItem[] => {
      const edit = placeBeside(this.piece, ref, direction);
      const label = t(direction === 1 ? 'editor.beside.above' : 'editor.beside.below');
      // the new note is selected, so a sharp or a flat goes on it next
      return edit.ok ? [{ label, icon: TOOL_ICONS[direction === 1 ? 'secondAbove' : 'secondBelow'], tooltip: label, preview: this.besidePreview(ref, direction), onPick: () => this.apply(edit, { ...ref, ...stepped(ref, direction) }) }] : [];
    };
    const note = findNote(this.piece, ref);
    const now = note ? ornamentWritten(this.piece, note) : null;
    const graced = note?.grace !== undefined;
    const room = takesGrace(this.piece, ref);
    const ornaments = ORNAMENT_KINDS.flatMap((kind): MenuItem[] => {
      const edit = toggleOrnament(this.piece, ref, kind);
      const label = t(`editor.ornament.${kind}`);
      return edit.ok ? [{ label, icon: TOOL_ICONS[kind], tooltip: label, active: kind === now, preview: this.ornamentPreview(edit.piece, kind === now), onPick: () => this.apply(edit, ref) }] : [];
    });
    return [
      ...second(1), ...second(-1),
      // greyed, not gone, on a full group, and "remove" comes last: a press more never lands on another choice
      ...(room === null || room === 'grace-full' ? [{ label: t('editor.grace'), icon: TOOL_ICONS.grace, tooltip: t(room ? 'editor.why.grace-full' : 'editor.grace.tip'), disabled: room !== null, onPick: () => this.pressGrace() }] : []),
      ...ornaments,
      ...(graced ? [{ label: t('editor.grace.remove'), icon: TOOL_ICONS.graceRemove, tooltip: t('editor.grace.remove'), preview: this.graceRemovePreview(ref), onPick: () => this.apply(removeGrace(this.piece, ref), ref) }] : []),
      // the widest beside it: every note like it (ft_1_02g.AC3), ringed while the pointer rests on the choice
      ...(alike.length > 1 && commonAlter(this.piece, alike) !== null && alike.every((n) => n.step === ref.step && n.octave === ref.octave) ? [{ label: t('editor.pick.alike'), icon: TOOL_ICONS.pickAlike, tooltip: t('editor.pick.alike'), apart: true, preview: (on: boolean) => {
        const g = this.itemGhostGraphics();
        g.clear();
        if (on && this.layout) this.ringNotes(g, this.layout, alike, DEFAULT_THEME.cursor);
      }, onPick: () => this.widenPick() }] : []),
      ...(rest.length > 1 ? [{ label: t('editor.pick.rest'), icon: TOOL_ICONS.pickRest, tooltip: `${t('editor.pick.rest')} (${this.keyName(EDITOR_KEYS.pickRest.label)})`, preview: (on: boolean) => {
        const g = this.itemGhostGraphics();
        g.clear();
        if (on && this.layout) this.ringNotes(g, this.layout, rest, DEFAULT_THEME.cursor);
      }, onPick: () => this.pickRest() }] : []),
      ...this.moveItems(),
    ];
  }

  /** The ornament sign a choice writes, faint over its note, or red the one it takes away, while the pointer rests on it (d286). */
  private ornamentPreview(piece: EditorPiece, away: boolean): (on: boolean) => void {
    return (on) => {
      const g = this.itemGhostGraphics();
      g.clear();
      const layout = this.layout;
      if (!on || !layout) return;
      const after = editorStaff(piece, toChart(piece, { id: this.id ?? DRAFT_ID }), this.staffViewport());
      const S = layout.staffSpace;
      for (const sign of (away ? addedMarks(after, layout) : addedMarks(layout, after)).ornaments) {
        if (layout.systems[sign.system]?.page !== this.page) continue;
        for (const stroke of ORNAMENT_STROKES[sign.kind]) {
          g.lineStyle(Math.max(1.5, stroke.width * S), away ? DEFAULT_THEME.wrong : DEFAULT_THEME.cursor, 0.8).beginPath();
          stroke.points.forEach((p, i) => (i === 0 ? g.moveTo(sign.x + p.x * S, this.staffTop + sign.y + p.y * S) : g.lineTo(sign.x + p.x * S, this.staffTop + sign.y + p.y * S)));
          g.strokePath();
        }
      }
    };
  }

  /** The head of the note a step above or below, faint where it will stand, while the pointer rests on its choice (d286). */
  private besidePreview(ref: NoteRef, direction: 1 | -1): (on: boolean) => void {
    return (on) => {
      const g = this.itemGhostGraphics();
      g.clear();
      const layout = this.layout;
      const head = layout?.notes.find((n) => {
        const at = this.refOf(n.index);
        return at !== null && sameRef(at, ref);
      });
      if (!on || !layout || !head || layout.systems[head.system]?.page !== this.page) return;
      // heads a step apart stand side by side, the higher one on the right
      const S = layout.staffSpace;
      g.fillStyle(DEFAULT_THEME.cursor, 0.7).fillEllipse(head.x + direction * 1.2 * S, this.staffTop + head.y - (direction * S) / 2, 1.3 * S, S);
    };
  }

  /** The grace note "remove grace note" takes away, drawn red while the pointer rests on the option (d286). */
  private graceRemovePreview(ref: NoteRef): (on: boolean) => void {
    return (on) => {
      const g = this.itemGhostGraphics();
      g.clear();
      const edit = removeGrace(this.piece, ref);
      const layout = this.layout;
      if (!on || !layout || !edit.ok) return;
      const after = editorStaff(edit.piece, toChart(edit.piece, { id: this.id ?? DRAFT_ID }), this.staffViewport());
      const S = layout.staffSpace;
      const ink = DEFAULT_THEME.wrong;
      // the marks the staff has now and loses: the grace note going
      for (const grace of addedMarks(after, layout).graces) {
        if (layout.systems[grace.system]?.page !== this.page) continue;
        g.fillStyle(ink, 0.8).fillEllipse(grace.x, this.staffTop + grace.y, grace.headRx * 2, grace.headRy * 2);
        g.lineStyle(Math.max(1, S * 0.1), ink, 0.8).lineBetween(grace.stem.x, this.staffTop + grace.stem.y1, grace.stem.x, this.staffTop + grace.stem.y2);
      }
    };
  }

  /**
   * The bubble on an empty place of the staff: notes or rests from here, paste only with something copied (ft_1_02d.AC35),
   * the repeat, with its endings and "remove repeat" on a bar inside one (ft_1_02d.AC39), the way back of a D.C. or D.S. (core_09.AC118); how played notes are written is on the
   * settings bar (`settingsItems`). The key's circle is the bubble of the clef and the key signature, and slot 7 of More's, where a
   * place has the other clef from there on (core_09.AC114).
   */
  private placeOptions(fromMore = false): (ToolbarItem | null)[] {
    const bar = this.bubbleBar, place = this.keyCursor;
    return [
      { label: t(`editor.entry.${this.entry}`), icon: this.lengthPicture(this.length), fineIcon: true, onClick: () => undefined, menu: { items: () => this.entryItems(), cell: ITEM_MENU_CELL, columns: 2 } },
      this.pasteOption(),
      bar !== null && repeatAt(this.piece, bar) ? this.inRepeatOption(bar) : this.repeatOption(),
      ...(bar === null ? [null, null] : this.fromBarOptions(bar)),
      bar === null ? null : this.insertOption(bar, 1),
      bar === null ? null : this.roadOption(bar),
      fromMore ? circleItem(() => this.openCircle()) : place && this.clefOption(place, () => turnClef(this.piece, place), 'from'),
    ];
  }

  /**
   * The settings bar (ft_1_20.AC31, d282): how the piece maker writes, never what it writes. The staff for played notes (a
   * piece for both hands) and how playing writes (ft_1_02f), both with a piano to play, and whether the cursor follows the mouse; each opens
   * its choices above it, and a second press steps to the next.
   */
  protected override settingsItems(): ToolbarItem[] {
    if (this.meterModal()) return [];
    const piano = this.pianoToPlay();
    return [
      ...(!piano || this.piece.hands !== 'both' ? [] : [{ label: t(STAFF_LABEL[this.staffMode]), icon: TOOL_ICONS.staff, tooltip: t('editor.staff.tip'), shortcut: EDITOR_KEYS.staff.label, onClick: () => undefined, menu: { items: () => this.staffItems(), cell: { w: 40, h: BAR_BUTTON_HEIGHT }, columns: 3 } }]),
      ...(!piano ? [] : [{
        label: t(this.writeModeItem().label), icon: TOOL_ICONS[this.writeModeItem().icon], tooltip: t('editor.write.tip'), shortcut: EDITOR_KEYS.shortTap.label, onClick: () => undefined,
        menu: { items: () => this.writeItems(), cell: ITEM_MENU_CELL, columns: 7 },
        ref: (b: PixelButton) => {
          this.writeButton = b;
          this.takeMark = null;
          this.takeMarkShare = null;
        } }]),
      { label: t(this.followOn ? 'editor.follow.on' : 'editor.follow.off'), icon: this.followOn ? TOOL_ICONS.pointerFollow : TOOL_ICONS.pointerStill, tooltip: t('editor.follow.tip'), onClick: () => undefined, menu: { items: () => this.followItems(), cell: ITEM_MENU_CELL, columns: 2 } },
    ];
  }

  /**
   * Whether a piano can write notes here: a MIDI keyboard connected, or the on-screen keyboard shown (the computer keys are
   * the piece maker's own keys, never a piano here, ft_1_02d.AC14).
   */
  private pianoToPlay(): boolean {
    const context = contextOf(this);
    return context.midi?.getStatus().state === 'connected' || context.keyboardSwitch.shown();
  }

  /** Paste, greyed until something is copied: a step that waits for another is shown, never hidden (ft_1_02d.AC35). */
  private pasteOption(): ToolbarItem {
    // copied notes go in once, so the press itself pastes them: no menu of one choice
    if (this.noteClip) return { label: t('editor.paste'), icon: TOOL_ICONS.paste, tooltip: t('editor.paste.tip'), shortcut: EDITOR_KEYS.paste.label, preview: this.pastePreview(1), onClick: () => this.pasteSelection() };
    return { ...(this.barClip ? {} : { disabled: true }), label: t('editor.paste'), icon: TOOL_ICONS.paste, shortcut: EDITOR_KEYS.paste.label, onClick: () => undefined, menu: { items: () => this.pasteItems(), cell: { w: PASTE_ITEM_WIDTH, h: BAR_BUTTON_HEIGHT }, columns: 3 } };
  }

  /** The repeat a bar lies in, taken away with its endings (ft_1_02d.AC39). */
  private removeRepeatItem(bar: number): MenuItem {
    const r = repeatAt(this.piece, bar)!, label = t('editor.repeat.remove');
    return { label, icon: TOOL_ICONS.trash, tooltip: label, preview: this.barsPreview(r.startBar, lastBarOf(r)), onPick: () => this.change(removeRepeatAt(this.piece, bar)) };
  }

  /** Slot 2 on a bar in a repeat (core_09.AC117): a new repeat, first and second endings from this bar, or the repeat away; `more` after them. */
  private inRepeatOption(bar: number, more: readonly MenuItem[] = []): ToolbarItem {
    const old = repeatAt(this.piece, bar)!, items = (): MenuItem[] => [
      { label: t('editor.repeat'), icon: itemPicture('repeat'), fineIcon: true, tooltip: t('editor.repeat.from'), preview: this.barsPreview(old.startBar, lastBarOf(old)), onPick: () => this.pressRepeat(bar) },
      ...this.endingsItems(bar), this.removeRepeatItem(bar), ...more,
    ];
    return { ...this.repeatOption(), tooltip: t('editor.repeat.menu'), onClick: () => undefined, menu: { items, cell: ITEM_MENU_CELL, columns: 3 + more.length } };
  }

  /** The way back of a D.C. or D.S. (core_09.AC118), its signs set at a bar; with one in the piece its own words stand on it. */
  private roadOption(bar: number): ToolbarItem {
    return { label: t('editor.road'), icon: this.backPicture(), fineIcon: true, tooltip: t('editor.road.tip'), onClick: () => undefined, menu: { items: () => this.roadItems(bar), cell: ITEM_MENU_CELL, columns: 5 } };
  }

  private backPicture(): Bitmap {
    return itemPicture(roadOf(this.piece)?.segno === undefined ? 'road.D.C.' : 'road.D.S.');
  }

  /** The way back itself and its four signs at a bar: lit where they stand, a press taking them away; greyed with the reason where one cannot stand. */
  private roadItems(bar: number): MenuItem[] {
    return (['back', 'segno', 'fine', 'toCoda', 'coda'] as const).map((choice: RoadChoice) => {
      const edit = roadAt(this.piece, choice, bar), item = { label: t(`editor.road.${choice}`), icon: choice === 'back' ? this.backPicture() : itemPicture(`road.${choice}`), fineIcon: true };
      if (typeof edit === 'string') return { ...item, disabled: true, tooltip: t(`editor.road.why.${edit}`), onPick: () => undefined };
      return { ...item, active: edit.stands, ...(choice === 'back' ? { takesAll: true } : {}), tooltip: t(edit.stands ? `editor.road.${choice}.remove` : `editor.road.${choice}`), preview: this.roadGhost(edit), onPick: () => this.change(edit.piece) };
    });
  }

  /** The signs that come, each over its bar line, and those that go in red (d286); one on another page is named with its bar at the page's edge. */
  private roadGhost(edit: RoadEdit): (on: boolean) => void {
    return (on) => {
      const g = this.itemGhostGraphics(), { layout, chart } = this;
      g.clear();
      if (!on || !layout || !chart) return;
      const S = layout.staffSpace, ink = DEFAULT_THEME.cursor, shown = roadPreview(layout, edit, this.page);
      for (const [boxes, color, alpha] of [[shown.gone, DEFAULT_THEME.wrong, 0.4], [shown.reworded, DEFAULT_THEME.paper, 0.95]] as const) for (const b of boxes) g.fillStyle(color, alpha).fillRect(b.x, this.staffTop + b.y, b.width, b.height);
      for (const { sign, x, y1, y2, row, right } of shown.added) {
        g.fillStyle(ink, 0.85).fillRect(x - S * 0.15, this.staffTop + y1, S * 0.3, y2 - y1);
        this.drawRoadGhost(g, sign, right ?? x + S, this.staffTop + row);
      }
      this.drawRoadElsewhere(g, shown.elsewhere, layout, printedNumbers(chart));
    };
  }

  /** A sign of the way back, faint, ending at `right`, round the line `y`; where it begins. */
  private drawRoadGhost(g: Phaser.GameObjects.Graphics, sign: RoadSign, right: number, y: number): number {
    const S = this.layout!.staffSpace, glyph = sign === 'toCoda' || sign === 'coda' ? 'coda' : sign === 'segno' ? 'segno' : null;
    if (glyph) drawRoadSign(g, glyph, right - S, y, S, DEFAULT_THEME.cursor, 0.85);
    if (sign === 'segno' || sign === 'coda') return right - 2 * S;
    return this.drawCells(g, ROAD_WORDS[sign === 'fine' ? 'Fine' : sign === 'toCoda' ? 'To' : sign.startsWith('D.C.') ? 'D.C.' : 'D.S.'], right - (glyph ? 2 * S : 0), y);
  }

  /** Letters or digits of pixels, faint, ending at `right`, round the line `y`; where they begin. */
  private drawCells(g: Phaser.GameObjects.Graphics, rows: readonly string[], right: number, y: number): number {
    const dot = this.layout!.staffSpace * 0.26, left = right - rows[0]!.length * dot;
    g.fillStyle(DEFAULT_THEME.cursor, 0.85);
    rows.forEach((cells, ry) => [...cells].forEach((cell, rx) => {
      if (cell === '#') g.fillRect(left + rx * dot, y + (ry - 2.5) * dot, dot, dot);
    }));
    return left;
  }

  /** The signs that come on other pages, under the page's last line: each with its bar's number, an arrow head on the side they lie. */
  private drawRoadElsewhere(g: Phaser.GameObjects.Graphics, signs: RoadPreview['elsewhere'], layout: StaffLayout, numbers: readonly (number | null)[]): void {
    const S = layout.staffSpace, system = layout.systems.filter((s) => s.page === this.page).at(-1);
    if (!system || signs.length === 0) return;
    const y = this.staffTop + system.staves.at(-1)!.bottomLineY + 4 * S;
    let right = system.right;
    for (const { sign, bar, later } of [...signs].reverse()) {
      const tip = later ? right : right - S;
      g.fillStyle(DEFAULT_THEME.cursor, 0.85).fillTriangle(tip, y, tip + (later ? -S : S), y - 0.7 * S, tip + (later ? -S : S), y + 0.7 * S);
      const digits = [...String(numbers[bar] ?? bar + 1)].map((d) => DIGITS[d] ?? []);
      const from = this.drawCells(g, [0, 1, 2, 3, 4].map((row) => digits.map((d) => d[row] ?? '').join('.')), right - 1.5 * S, y);
      right = this.drawRoadGhost(g, sign, from - 0.8 * S, y) - 1.5 * S;
    }
  }

  /**
   * First and second endings from a bar, or over the bars picked from it to `to`: lit where they stand, a press taking both away;
   * greyed with the reason where none can go; none outside a repeat.
   */
  private endingsItems(from: number, to?: number): MenuItem[] {
    const edit = endingsAt(this.piece, from, MAX_BARS, to), item = { label: t('editor.endings'), icon: itemPicture('endings'), fineIcon: true };
    if (!edit) return [];
    if (typeof edit === 'string') return [{ ...item, disabled: true, tooltip: t(`editor.endings.why.${edit}`), onPick: () => undefined }];
    return [{ ...item, active: edit.removes, tooltip: t(edit.removes ? 'editor.endings.remove' : 'editor.endings.tip'), preview: this.endingsGhost(edit), onPick: () => this.change(edit.piece) }];
  }

  /** The two brackets with their numbers over the bars as they stand, those bars lit; only the brackets, red, where they go: the bars stay. */
  private endingsGhost(edit: EndingsEdit): (on: boolean) => void {
    return (on) => {
      const g = this.itemGhostGraphics(), layout = this.layout;
      g.clear();
      if (!on || !layout) return;
      const S = layout.staffSpace, dot = Math.max(1, S * 0.24), ink = edit.removes ? DEFAULT_THEME.wrong : DEFAULT_THEME.cursor;
      const { boxes, brackets } = endingsPreview(layout, edit.endings, this.page);
      if (!edit.removes) for (const b of boxes) g.fillStyle(ink, 0.12).fillRect(b.x1, this.staffTop + b.y1, b.x2 - b.x1, b.y2 - b.y1).lineStyle(1, ink, 0.7).strokeRect(b.x1, this.staffTop + b.y1, b.x2 - b.x1, b.y2 - b.y1);
      for (const e of brackets) {
        const y = this.staffTop + e.y;
        g.lineStyle(Math.max(2, S * 0.14), ink, 0.85).lineBetween(e.x1, y, e.x2, y);
        if (e.first) g.lineBetween(e.x1, y, e.x1, y + 1.2 * S);
        if (e.last && e.number === 1) g.lineBetween(e.x2, y, e.x2, y + 1.2 * S);
        if (!e.first) continue;
        (DIGITS[String(e.number)] ?? []).forEach((row, ry) => [...row].forEach((on, rx) => {
          if (on === '#') g.fillStyle(ink, 0.85).fillRect(e.x1 + 0.6 * S + rx * dot, y + 0.3 * S + ry * dot, dot, dot);
        }));
      }
    };
  }

  private repeatOption(): ToolbarItem {
    return { label: t('editor.repeat'), icon: itemPicture('repeat'), fineIcon: true, active: this.repeatPick !== null, tooltip: t('editor.repeat.tip'), shortcut: EDITOR_KEYS.repeats.label, onClick: () => this.pressRepeat(this.bubbleBar) };
  }

  /**
   * Empty bars before bar `at`, as the Insert key puts them (ft_1_02d.AC63): the bar line they come in at is marked while the
   * pointer rests on it. Greyed after the last written bar, where the bars are fitted away at once.
   */
  private insertOption(at: number, count: number): ToolbarItem {
    const label = t('editor.insert.bars', { count });
    return { label, icon: valueIcon(TOOL_ICONS.insertBars, String(count)), tooltip: label, shortcut: 'Insert', preview: this.barLinePreview(at), onClick: () => this.insertBlank(at), ...(at >= takeStartBar(this.piece) ? { disabled: true } : {}) };
  }

  /** The line bar `at` starts on, drawn heavy while the pointer rests on an option that puts bars in there (d286). */
  private barLinePreview(at: number): (on: boolean) => void {
    return (on) => {
      const g = this.itemGhostGraphics();
      g.clear();
      if (on) this.drawBarLine(g, at);
    };
  }

  /** The line the time in the open panel starts at, where the bar stands now (core_09.AC109). */
  private drawTimeStart(g: Phaser.GameObjects.Graphics): void {
    if (this.panel === 'time' && this.timeBar > 0) this.drawBarLine(g, this.timeBar);
  }

  /** Closes the time panel of a bar that is gone (an undo took it), as its steps would write on another bar; whether it did. */
  private panelBarGone(): boolean {
    if (this.panel !== 'time' || this.timeBar < this.piece.bars) return false;
    this.panel = this.meterTry = null;
    this.timeBar = 0;
    return true;
  }

  private drawBarLine(g: Phaser.GameObjects.Graphics, at: number): void {
    const box = this.layout ? barBoxes(this.layout, { from: at, to: at })[0] : undefined;
    if (!box || box.page !== this.page) return;
    const width = this.layout!.staffSpace * 0.4;
    g.fillStyle(DEFAULT_THEME.cursor, 0.9).fillRect(box.x1 - width / 2, this.staffTop + box.y1, width, box.y2 - box.y1);
  }

  /** The signs of the key that starts at bar `at`, shaded red on every staff while the pointer rests on taking the change away (d286). */
  private keySignsPreview(at: number): (on: boolean) => void {
    return (on) => {
      const g = this.itemGhostGraphics();
      g.clear();
      const layout = this.layout;
      const line = layout?.bars[at]?.system;
      if (!on || !layout || line === undefined) return;
      const system = layout.systems[line]!;
      if (system.page !== this.page) return;
      // at the start of a line the line's own signature shows the key; with no sign in it, the clef's place does
      const inBar = layout.keySignature.filter((k) => k.bar === at);
      const signs = inBar.length > 0 ? inBar : layout.keySignature.filter((k) => k.system === line && k.bar === undefined);
      const S = layout.staffSpace, xs = signs.length > 0 ? signs.map((k) => k.x) : layout.clefs.filter((c) => c.system === line).map((c) => c.x + c.w / 2);
      const left = Math.min(...xs) - S * 0.7, width = Math.max(...xs) + S * 0.7 - left;
      for (const staff of system.staves) g.fillStyle(DEFAULT_THEME.wrong, 0.4).fillRect(left, this.staffTop + staff.topLineY - S * 1.5, width, staff.bottomLineY - staff.topLineY + S * 2.5);
    };
  }

  /** The marks of how the selected note is played (core_09.AC112), its own lit; none on the second note of a tie. */
  private markItems(): MenuItem[] {
    const ref = this.selected;
    if (!ref || this.pick()) return [];
    const now = marksWritten(this.piece, ref);
    return NOTE_MARKS.flatMap((kind, i): MenuItem[] => {
      const edit = () => toggleMark(this.piece, ref, kind);
      return edit().ok ? [this.markItem(kind, now.includes(kind), `${ref.hand}${ref.bar}:${ref.start}`, edit, ref, i === 0)] : [];
    });
  }

  /** Sharp, flat and natural for the selected note, its own lit; then the marks of how it is played. */
  private accidentalItems(): MenuItem[] {
    const now = this.selectedAlter();
    return [...([1, -1, 0] as const).map((alter) => {
      const sign = ACCIDENTAL_SIGN[alter];
      return { label: t(`editor.acc.${sign}`), icon: itemPicture(sign), fineIcon: true, active: alter === now, preview: this.notesPreview(() => setAlters(this.piece, this.toolNotes(), alter)), onPick: () => this.accidental(alter) };
    }), ...(this.pick() ? [this.keySignItem()] : []), ...this.markItems()];
  }

  /** Every picked note with the sign the key gives its letter (ft_1_02g.AC12); the notes that would change are ringed first (d286). */
  private keySignItem(): MenuItem {
    const label = t('editor.acc.key');
    return {
      label, icon: TOOL_ICONS.asInKey, tooltip: `${label} (${this.keyName(EDITOR_KEYS.inKey.label)})`,
      preview: (on) => {
        const g = this.itemGhostGraphics();
        g.clear();
        const made = on ? setKeySigns(this.piece, this.toolNotes()) : null;
        if (!made || !this.layout) return;
        const wrong = this.piece.notes.filter((n) => this.toolNotes().some((ref) => sameRef(n, ref)) && (n.alter !== keyAlterOf(this.piece, n.step, n.bar) || gracesOf(n).some((g) => g.alter !== keyAlterOf(this.piece, g.step, n.bar))));
        if (made.ok) this.drawNoteMarks(g, this.layout, made.piece);
        this.ringNotes(g, this.layout, made.ok ? wrong : made.at, made.ok ? DEFAULT_THEME.cursor : DEFAULT_THEME.wrong);
        // the notes that lose their tie or slur
        if (made.ok) this.ringNotes(g, this.layout, curvesLost(this.piece, made.piece), DEFAULT_THEME.wrong);
      },
      onPick: () => this.applyToPick(setKeySigns(this.piece, this.toolNotes())),
    };
  }

  /** Notes or rests from now on, the one in use lit, each at the length in use. */
  private entryItems(): MenuItem[] {
    return (['note', 'rest'] as const).map((kind) => ({ label: t(`editor.entry.${kind}`), icon: this.lengthPicture(this.length, kind), fineIcon: true, active: kind === this.entry, tooltip: t(`editor.entry.${kind}.tip`), onPick: () => {
      this.setEntry(kind);
      this.redraw();
    } }));
  }

  /** The mouse's settings: the cursor follows it or stays put (ft_1_02d.AC34), and what its wheel changes on a note, as pictures, the ones in use lit; with no mouse there is no wheel to set. */
  private followItems(): MenuItem[] {
    return ([true, false] as const).map((on) => ({ label: t(on ? 'editor.follow.on' : 'editor.follow.off'), icon: on ? TOOL_ICONS.pointerFollow : TOOL_ICONS.pointerStill, active: on === this.followOn, onPick: () => this.setFollow(on) })).concat(
      // what the wheel changes on a note stands apart from the follow choice (ft_1_02d.AC60)
      (hasMouse() ? (['pitch', 'length'] as const) : []).map((changes, i) => ({ apart: i === 0, label: t(`editor.wheel.${changes}`), icon: TOOL_ICONS[changes === 'pitch' ? 'wheelPitch' : 'wheelLength'], active: changes === this.wheelChanges, stay: true, onPick: () => this.setWheel(changes) })),
    );
  }

  /** The finger menu (with the band): 1 to 5 set the selected note's finger, AUTO fills the notes that have none (ft_1_02d.AC4, AC13). */
  private fingerItems(): MenuItem[] {
    // AUTO only when it would write or change a finger (ft_1_02d.AC39)
    const auto = autoFingers(this.piece, this.fingerLevel());
    const now = this.selected ? findNote(this.piece, this.selected)?.finger : undefined;
    return [
      ...([1, 2, 3, 4, 5] as const).map((finger) => ({ label: String(finger), keepCase: true, tooltip: t('editor.finger.tip'), active: finger === now, preview: this.notesPreview(() => (this.pick() || !this.selected ? setFingers(this.piece, this.toolNotes(), finger) : this.oneFinger(this.selected, finger))), onPick: () => this.setFingerTo(finger) })),
      // AUTO as the fingers' picture: the word is wider than a choice
      ...(auto.filled + auto.changed === 0 ? [] : [{ label: t('editor.finger.auto'), icon: TOOL_ICONS.fingers, tooltip: `${t('editor.finger.auto')}: ${t('editor.finger.auto.tip')}`, preview: this.notesPreview(() => ({ ok: true, piece: autoFingers(this.piece, this.fingerLevel()).piece })), onPick: () => this.autoFillFingers() }]),
    ];
  }

  /**
   * The piece maker over the band (ft_1_20.AC8): no rows of buttons; the staff gets every row above the band, and the rows'
   * buttons are the band's actions and items. In the strip between the door and the gear: Save, the title, the page buttons
   * while the piece has more than one page, Import and Export; the staff starts under that strip (the message is in the
   * strip at the foot, `afterFrame`). The time panel (time, pick-up, tempo) opens over the staff's foot; + and - after the last bar add or take bars.
   */
  protected draw(): void {
    const { scale } = this.px;
    this.sky();
    // no top bar: the title field is in the strip between the door and the gear; the door leaves (d088)
    this.backWith(() => this.leave());
    const rows = this.mainRows;
    const piece = this.piece;
    const strip = this.cornerStrip;
    this.staffTop = this.mainTop + strip.rows * scale;
    this.staffHeight = Math.max(1, (rows - strip.rows) * scale);
    // moved in from the sides so its sheet of parchment shows its torn sides (d119); what is drawn over it counts from there
    this.staffLeft = SHEET.staffInset * this.px.fine;
    this.ghost = this.add.graphics().setDepth(10).setX(this.staffLeft);
    this.shadows = this.add.graphics().setDepth(9).setX(this.staffLeft);
    this.target = this.add.graphics().setDepth(8).setX(this.staffLeft);
    this.ghostLabel = this.add.text(0, 0, '', { fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize: `${Math.round(5 * scale)}px`, color: hexCss(DEFAULT_THEME.cursor) }).setOrigin(0.5).setDepth(10).setVisible(false);

    const layer = this.overStaff();
    const make = (options: PixelButtonOptions) => this.buttonOn(layer, options);
    if (this.meterAsk !== null) this.drawMeterAsk(layer, rows);
    else if (this.panel === 'time') this.drawTimePanel(layer, rows);
    this.drawKeyHelp(strip.rows);
    // the vim mode line at the top left of the staff (ft_1_02e), under the strip
    // keepCase: the keys typed are shown as typed (G is not g)
    this.vimText = this.sceneText(Math.ceil((SHEET.staffInset * this.px.fine) / scale) + 2, strip.rows + 2, '', { color: C.ink, keepCase: true });
    layer.add(this.vimText);
    this.drawVimLine();
    // the top strip between the door and the gear: Save after the door, the title, the page buttons,
    // then Import and Export before the gear
    const y = strip.rows / 2;
    const icon = (at: number, key: StringKey, picture: Bitmap, shortcut: string, onClick: () => void): PixelButton => {
      const b = make({ x: at + ICON_BUTTON_WIDTH / 2, y, width: ICON_BUTTON_WIDTH, height: BAR_BUTTON_HEIGHT, label: t(key), icon: picture, iconOnly: true, tooltip: t(key), onClick });
      this.markKey(b, shortcut, layer);
      return b;
    };
    this.saveButton = icon(strip.left, 'editor.save', TOOL_ICONS.save, EDITOR_KEYS.save.label, () => void this.save());
    const exportAt = strip.right - ICON_BUTTON_WIDTH;
    const importAt = exportAt - CHOICE_GAP - ICON_BUTTON_WIDTH;
    icon(exportAt, 'editor.export', TOOL_ICONS.exportFile, EDITOR_KEYS.exportFile.label, () => void this.exportFile());
    icon(importAt, 'editor.import', TOOL_ICONS.importFile, EDITOR_KEYS.importFile.label, () => void this.importFile());
    // the page buttons, only while there is more than one page; `refreshStaff` draws the screen again when that changes
    // the same viewport as `refreshStaff`: a wider one here once counted one page where the staff had two, and each redraw
    // asked for another until the stack ran out (a minute's freeze)
    // a tried time (ft_1_02d.AC56) is the piece the staff shows
    const staffPiece = this.meterTry?.piece ?? piece;
    const shown = editorStaff(staffPiece, toChart(staffPiece, { id: this.id ?? DRAFT_ID }), this.staffViewport());
    const pages = shown.pageCount;
    this.pageButtonsDrawn = pages > 1;
    // no bar buttons: the bars follow the writing, one free bar after the last written one (ft_1_02a.AC18)
    let titleRight = importAt - GROUP_GAP;
    if (this.pageButtonsDrawn) {
      // "page 2 of 3" between < and > (ft_1_02a.AC11), as wide as its widest number so the buttons stay put
      const next = titleRight - STEP_WIDTH;
      const textWidth = this.textWidth(t('editor.pageOf', { page: pages, pages }));
      const textAt = next - CHOICE_GAP - textWidth;
      const previous = textAt - CHOICE_GAP - STEP_WIDTH;
      make({ x: previous + STEP_WIDTH / 2, y, width: STEP_WIDTH, height: BAR_BUTTON_HEIGHT, label: '<', tooltip: t('editor.pagePrevious'), onClick: () => this.turnPage(-1) });
      this.pageText = this.sceneText(textAt, y - TEXT_RISE, this.pageLabel(pages), { color: C.white, shadow: C.groove });
      layer.add(this.pageText);
      make({ x: next + STEP_WIDTH / 2, y, width: STEP_WIDTH, height: BAR_BUTTON_HEIGHT, label: '>', tooltip: t('editor.pageNext'), onClick: () => this.turnPage(1) });
      titleRight = previous - GROUP_GAP;
    }
    const titleAt = strip.left + ICON_BUTTON_WIDTH + GROUP_GAP;
    this.placeTitleInput(titleAt, titleRight - titleAt, y);
    this.refreshStaff();
  }

  /** What the piece maker says stands in the strip at the foot, never over the staff (ft_1_02d.AC54): made once the strip is drawn. */
  protected override afterFrame(free: StripFree | null): void {
    if (!free) return;
    const layer = this.overStaff();
    const image = new PixelImage(this, 0, 0, panelBitmap(5, 5, 'bubble')).setVisible(false);
    const text = this.sceneText(0, 0, '', { color: C.ink }).setVisible(false);
    layer.add([image, text]);
    // a message may stand over the settings bar for its moment (ft_1_20.AC31), so it keeps the strip's whole free width
    this.messageBox = { image, text, free: free.wide !== undefined ? { ...free, right: free.wide } : free };
    this.updateStatus();
  }

  /** A message over the strip's buttons goes (a press or key then reaches the button under it, now seen); one on the free side stays. */
  private dismissCoveringMessage(byPress = false): void {
    const box = this.messageBox;
    if (!box?.image.visible || box.image.x >= box.free.left) return;
    if (byPress && this.messageFrame === this.game.loop.frame) return;
    this.messageDismissed = true;
    this.messageCoverTimer?.remove();
    this.messageCoverTimer = null;
    box.image.setVisible(false);
    box.text.setVisible(false);
  }

  /** The message in the strip: on its empty right side, growing left along it when longer (`stripMessageBox`). */
  private showMessage(message: string): void {
    const box = this.messageBox;
    if (!box) return;
    box.image.setVisible(message !== '');
    box.text.setVisible(message !== '');
    if (message === '') return;
    const spot = stripMessageBox({ textWidth: this.textWidth(message), lineHeight: LINE_HEIGHT, linesAt: (w) => this.textLines(message, w).length, free: box.free, width: this.px.width });
    // over the strip's buttons a message stays only a moment: they must not stay hidden (ft_1_02d.AC54)
    if (spot.covers && this.messageDismissed) {
      box.image.setVisible(false);
      box.text.setVisible(false);
      return;
    }
    if (spot.covers && !this.messageCoverTimer) this.messageCoverTimer = this.time.delayedCall(MESSAGE_OVER_BUTTONS_MS, () => this.dismissCoveringMessage());
    box.image.setBitmap(panelBitmap(spot.w, spot.h, 'bubble'));
    box.image.setPosition(spot.x, spot.y);
    box.text.setOptions({ color: C.ink, maxWidth: spot.textWidth });
    box.text.setText(message);
    box.text.setPosition(spot.x + MESSAGE_PAD_X, spot.y + 2);
  }

  /**
   * The A time's question (ft_1_02d.AC21) on a panel over the staff's foot: 2/4, 3/4 and 4/4 with the guess lit (those the
   * first bar does not fit in greyed), and a tick that takes the guess. A press on a time takes that one.
   */
  private drawMeterAsk(layer: Phaser.GameObjects.Container, rows: number): void {
    const bottom = rows - PIECE_PANEL;
    const y = bottom + PIECE_PANEL / 2;
    layer.add(new PixelImage(this, 0, bottom, panelBitmap(Math.max(5, this.px.width), PIECE_PANEL, 'panel')));
    const choices = row(Math.floor((this.px.width - (3 * KEY_WIDTH + ICON_BUTTON_WIDTH + 3 * CHOICE_GAP + GROUP_GAP)) / 2), CHOICE_GAP);
    for (const beats of [2, 3, 4] as const) {
      const at = choices.take(KEY_WIDTH);
      const b = this.buttonOn(layer, { x: at + KEY_WIDTH / 2, y, width: KEY_WIDTH, height: BAR_BUTTON_HEIGHT, label: `${beats}/4`, look: 'tab', disabled: !beatsFit(this.piece, beats), onClick: () => this.confirmMeter(beats) });
      b.setActive(this.meterAsk === beats);
    }
    const tickAt = choices.end + GROUP_GAP;
    this.buttonOn(layer, { x: tickAt + ICON_BUTTON_WIDTH / 2, y, width: ICON_BUTTON_WIDTH, height: BAR_BUTTON_HEIGHT, label: t('editor.meter.confirm'), icon: TOOL_ICONS.tick, iconOnly: true, tooltip: t('editor.meter.confirm'), onClick: () => this.confirmMeter(this.meterAsk!) });
  }

  /**
   * With the A time, the parent leaving the first bar (a click or the cursor in a later bar) or filling it asks for the time
   * its length says. True when the question opened, so the click or move that asked goes no further.
   */
  private askMeter(bar: number): boolean {
    if (bar >= 1) this.meterDismissed = false;
    if (!this.meterAuto || this.meterAsk !== null || (bar < 1 && (this.meterDismissed || !firstBarFull(this.piece)))) return false;
    const guess = guessBeats(this.piece);
    if (guess === null) return false;
    this.meterAsk = guess;
    this.panel = null;
    this.redraw();
    return true;
  }

  /** The time is confirmed (the guess, or another the first bar fits in): the piece is in it from now, an undoable edit. */
  private confirmMeter(beats: Beats): void {
    const edit = confirmBeats(this.piece, beats);
    if (!edit.ok) {
      // the panel takes every key, so this is only a time the bar does not fit in: it stays open for another
      this.say(t(`editor.why.${edit.reason}` as StringKey), MESSAGE_MS);
      this.redraw();
      return;
    }
    this.meterAsk = null;
    this.meterAuto = false;
    this.keepPick();
    this.history = push(this.history, keptPiece(edit.piece, this.barFloor()));
    this.autoAt.set(this.history.present, false);
    this.resync();
    this.redraw();
  }

  private placeTitleInput(x: number, width: number, y = OPTIONS_ROW_Y): void {
    const canvas = this.game.canvas;
    const rect = canvas.getBoundingClientRect();
    const zoom = (rect.width / this.scale.width) * this.px.scale;
    const input = document.createElement('input');
    input.type = 'text';
    input.id = 'editor-title';
    input.maxLength = 60;
    input.value = this.shownTitle();
    input.placeholder = t('editor.titlePlaceholder');
    input.setAttribute('aria-label', t('editor.titleLabel'));
    input.style.cssText = `position:absolute;left:${rect.left + window.scrollX + x * zoom}px;top:${rect.top + window.scrollY + (this.mainTopRows + y - BAR_BUTTON_HEIGHT / 2) * zoom}px;`
      + `width:${width * zoom}px;height:${BAR_BUTTON_HEIGHT * zoom}px;box-sizing:border-box;font:bold ${Math.round(8 * zoom)}px ${STAFF_FONT};`
      + `border:2px solid ${hexCss(DEFAULT_THEME.cursor)};border-radius:4px;background:${hexCss(DEFAULT_THEME.paper)};color:${hexCss(DEFAULT_THEME.ink)};padding:0 6px;z-index:5`;
    input.addEventListener('keydown', (e) => {
      // Esc gives the keys back to the piece maker (its letters and the vim keys) and drops a save that waited for the title
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        input.blur();
        this.titleAsked = false;
        this.leaveAfterSave = false;
        return;
      }
      if (e.key !== 'Enter') return;
      input.blur();
      // a save that asked for the title goes on once the piece has one (and `:wq` then leaves)
      if (this.titleAsked && !this.needsTitle()) {
        this.titleAsked = false;
        void this.save().then(() => this.leaveIfSaved());
      }
    });
    input.addEventListener('input', () => {
      // typing the title is not an edit to undo: it changes the piece in place; a changed title is no longer the taken one
      this.history = mapEvery(this.history, (piece) => {
        const named = setTitle(piece, input.value);
        const auto = this.autoAt.get(piece);
        if (auto !== undefined) this.autoAt.set(named, auto);
        const fix = this.fixAt.get(piece);
        if (fix) this.fixAt.set(named, fix);
        return named;
      });
      if (this.titleTaken && titleProblem(input.value, this.takenTitles()) !== 'taken') {
        this.titleTaken = false;
        this.markTitleField();
      }
      this.resync();
    });
    document.body.append(input);
    this.titleInput = input;
    this.markTitleField();
  }

  /**
   * The paste menu: the copied bars once, twice or four times where Ctrl+V puts them (before the bar last pressed, or after
   * a fresh copy), one undo step however many (ft_1_02d.AC28).
   */
  private pasteItems(): MenuItem[] {
    return (this.noteClip ? [1] as const : [1, 2, 4] as const).map((times) => ({ label: t(`editor.paste.${times}`), tooltip: t('editor.paste.tip'), keepCase: true, preview: this.pastePreview(times), onPick: () => this.pasteSelection(times) }));
  }

  /**
   * The tie and slur menu (core_09.AC13, AC30; one item for both), only the items that would do something (ft_1_02d.AC35).
   * On a note: the struck-through curve when one touches it (ft_1_02d.AC57), a curve onward (a tie to the same key right after, else a slur), pick the note
   * it goes to, tie every repeat. With bars selected (ft_1_02d.AC36): a slur over them for each hand and a tie of every
   * repeat in them, no first note to pick; each drawn faint on the staff while the pointer rests on it (d286).
   */
  private arcItems(): MenuItem[] {
    return [...this.curveItems(), ...this.octaveItems(), ...this.clefItems()];
  }

  /**
   * The clef (core_09.AC114), after the octave lines: from the selected note on, over the selected bars for the hand whose
   * staff was pressed (rests take a clef too, so never the other hand), or by the T key from the cursor's empty place.
   */
  private clefItems(): MenuItem[] {
    const sel = this.barSel, ref = this.selected ?? this.keyCursor;
    const at = sel ? { hand: oneHandOf(this.piece, sel) ?? this.bubbleHand ?? this.keyCursor?.hand ?? 'RH', bar: sel.from, start: 0 } : ref;
    if (!at) return [];
    const { onClick, ...option } = this.clefOption(at, () => (sel ? turnClefBars(this.piece, at.hand, sel) : turnClef(this.piece, at)), sel ? 'bars' : 'from');
    return [{ ...option, apart: true, shortcut: '9', onPick: onClick }];
  }

  /**
   * One press writes the other clef than the one at `at` (core_09.AC114). Where a change stands, the choice is that change's
   * clef, lit, and the press takes it away. The clef and the heads on their new lines are shown first (d286).
   * `reach`: from here, over the bars, or the clef of a line's start, whose own bar is named.
   */
  private clefOption(at: { hand: EditorHand; bar: number; start: number }, edit: () => EditorPiece, reach: 'from' | 'bars' | 'line'): { label: string; icon: Bitmap; fineIcon: true; active: boolean; tooltip: string; preview: (on: boolean) => void; onClick: () => void } {
    const now = clefAt(this.piece, at), stands = reach !== 'bars' && changeStandsAt(this.piece, at), shown = stands ? now : otherClef(now);
    const bar = this.chart ? printedBar(this.chart, at.bar) : at.bar + 1;
    const tooltip = reach === 'bars' ? t(`editor.clef.${shown}.bars`) : reach === 'line' ? t(stands ? 'editor.clef.remove.bar' : `editor.clef.${shown}.from`, { bar }) : t(stands ? 'editor.clef.remove' : `editor.clef.${shown}.tip`);
    return { label: t(`editor.clef.${shown}`), icon: itemPicture(`clef.${shown}`), fineIcon: true, active: stands, tooltip, preview: this.clefPreview(edit), onClick: () => this.apply({ ok: true, piece: edit() }, this.selected) };
  }

  private clefPreview(edit: () => EditorPiece): (on: boolean) => void {
    return (on) => {
      const g = this.itemGhostGraphics();
      g.clear();
      const { layout, chart } = this;
      if (!on || !layout || !chart) return;
      const S = layout.staffSpace, shown = clefPreview(layout, chart, toChart(edit(), { id: this.id ?? DRAFT_ID }));
      const here = <T extends { system: number }>(list: readonly T[]) => list.filter((m) => layout.systems[m.system]?.page === this.page);
      for (const clef of here(shown.gone)) drawClef(g, { ...clef, y: this.staffTop + clef.y }, S, DEFAULT_THEME.wrong, 0.85);
      for (const clef of here(shown.added)) drawClef(g, { ...clef, y: this.staffTop + clef.y }, S, DEFAULT_THEME.cursor, 0.85);
      for (const head of here(shown.heads)) g.fillStyle(DEFAULT_THEME.cursor, 0.6).fillEllipse(head.x, this.staffTop + head.y, head.rx * 2, head.ry * 2);
    };
  }

  private curveItems(): MenuItem[] {
    const sel = this.barSel;
    if (sel) {
      const span = `${sel.hands?.join('') ?? ''}${sel.from}-${sel.to}`;
      const slur = () => slurBars(this.piece, sel);
      const tie = () => tieBars(this.piece, sel);
      return [
        ...(slur().ok ? [{ label: t('editor.slur.bars'), icon: TOOL_ICONS.slur, shortcut: '1', tooltip: t('editor.slur.bars.tip'), preview: this.itemPreview(`slurBars:${span}`, slur), onPick: () => this.apply(slur(), null) }] : []),
        ...(tie().ok ? [{ label: t('editor.tie.bars'), icon: TOOL_ICONS.tie, shortcut: '2', tooltip: t('editor.tie.bars.tip'), preview: this.itemPreview(`tieBars:${span}`, tie), onPick: () => this.apply(tie(), null) }] : []),
      ];
    }
    const ref = this.selected;
    const items: MenuItem[] = [];
    // a curve on the note, at either end: the first item takes it away (ft_1_02d.AC57)
    if (ref && curveOn(this.piece, ref)) items.push({ label: t('editor.arc.remove'), icon: itemPicture('tieOff'), fineIcon: true, tooltip: t('editor.arc.remove.tip'), preview: this.removalPreview(() => removeArc(this.piece, ref)), onPick: () => this.applyArc(removeArc) });
    if (ref && addArc(this.piece, ref).ok) items.push({ label: t('editor.arc'), icon: itemPicture('tie'), fineIcon: true, tooltip: t('editor.arc.tip'), preview: this.itemPreview(`arc:${ref.bar}:${ref.start}:${ref.step}${ref.octave}`, () => addArc(this.piece, ref)), onPick: () => this.applyArc(addArc) });
    if (ref && hasLaterNote(this.piece, ref)) items.push({ label: t('editor.arc.pick.button'), icon: itemPicture('tieTo'), fineIcon: true, tooltip: t('editor.arc.pick.tip'), onPick: () => this.armArc() });
    if (tieAll(this.piece).ok) items.push({ label: t('editor.tie.all'), icon: TOOL_ICONS.tieAll, tooltip: t('editor.tie.all.tip'), preview: this.itemPreview('tieAll', () => tieAll(this.piece)), onPick: () => this.tieEverything() });
    return items;
  }

  /**
   * The octave lines (core_09.AC110). With bars selected: over the notes of one hand there, that of the staff pressed; one that
   * covers them all is lit, and a second press takes it away. On a note: from it to the note clicked next, or the lit line
   * over it away. 8va and 8vb are greyed where a note would leave the keyboard; 15ma and 15mb are there only where they can go.
   */
  private octaveItems(): MenuItem[] {
    const sel = this.barSel, ref = this.selected;
    const hand = sel ? this.barsHand(sel) : ref?.hand ?? null;
    if (!hand) return [];
    const now = sel ? octaveOverBars(this.piece, hand, sel) : octaveAt(this.piece, ref!)?.kind ?? null;
    return OCTAVE_LINES.flatMap((kind, i): MenuItem[] => {
      const lit = kind === now, edit = () => (sel ? toggleOctaveBars(this.piece, hand, sel, kind) : lit ? removeOctave(this.piece, ref!) : octaveInto(this.piece, ref!, ref!, kind));
      const can = edit().ok;
      if (!can && kind.startsWith('15')) return [];
      const span = sel ? `${hand}${sel.from}-${sel.to}` : `${hand}${ref!.bar}:${ref!.start}`;
      return [{
        label: kind, keepCase: true, active: lit, disabled: !can, ...(sel ? { shortcut: String(i + 3) } : {}),
        tooltip: t(can ? (lit ? 'editor.octave.remove' : `editor.octave.${kind}`) : 'editor.why.octave-range', { sign: kind }),
        preview: lit ? this.removalPreview(edit) : this.itemPreview(`octave:${kind}:${span}`, edit),
        onPick: () => (sel ? this.apply(edit(), null) : lit ? this.applyLine(edit(), ref!) : this.armLine(kind)),
      }];
    });
  }

  /** The hand a line or a mark over the bars goes to: that of the staff pressed, or the other one where only it has notes there. */
  private barsHand(sel: BarSelection): EditorHand | null {
    const only = oneHandOf(this.piece, sel);
    if (only) return this.piece.notes.some((n) => n.hand === only && n.bar >= sel.from && n.bar <= sel.to) ? only : null;
    const wanted = this.bubbleHand ?? this.keyCursor?.hand ?? 'RH';
    const has = (hand: EditorHand) => this.piece.notes.some((n) => n.hand === hand && n.bar >= sel.from && n.bar <= sel.to);
    return [wanted, wanted === 'RH' ? 'LH' as const : 'RH' as const].find(has) ?? null;
  }

  private chooseKey(fifths: number, mode: KeyMode, bar = 0): void {
    const now = keyAtBar(this.piece, bar);
    if (fifths === now.fifths && mode === now.mode) return;
    this.change(setKeyFrom(this.piece, bar, { fifths, mode }));
    this.redraw();
  }

  /**
   * The time panel (a press on the time signature): the time, one of
   * 2/4, 3/4, 4/4 and A; the pick-up (none, then one beat up to one less than the bar); and the tempo. The time changes
   * only while the piece is empty; the pick-up keeps the first bar's notes where they sound.
   */
  /** The time panel's height in art pixels: two lines (time and pick-up; key, tempo and the card's buttons), one while a time is tried. */
  private panelHeight(): number {
    return this.meterTry || this.timeBar > 0 ? PIECE_PANEL : PIECE_PANEL * 2;
  }

  private drawTimePanel(layer: Phaser.GameObjects.Container, rows: number): void {
    const bottom = rows - this.panelHeight();
    layer.add(new PixelImage(this, 0, bottom, panelBitmap(Math.max(5, this.px.width), this.panelHeight(), 'panel')));
    const lineY = (line: 0 | 1) => bottom + PIECE_PANEL * line + PIECE_PANEL / 2;
    this.timeRing = this.add.graphics();
    layer.add(this.timeRing);
    // each value is one button (ft_1_20.AC33), as wide as its longest value: the wheel steps it, a press opens its choices or its bar
    const group = (name: TimeGroup, x: number, line: 0 | 1, slide: StripSlide, tooltip: string, menu?: () => MenuItem[]): number => {
      const { min, max } = slide.range, longest = Math.max(...Array.from({ length: name === 'bpm' ? 1 : max - min + 1 }, (_, i) => this.textWidth(slide.format(name === 'bpm' ? BPM_MAX : min + i))));
      const width = longest + SLIDE_TAIL + GROUP_GAP * 3;
      const button = this.buttonOn(layer, {
        x: x + width / 2, y: lineY(line), width, height: TIME_BUTTON_HEIGHT, label: slide.format(slide.value), tooltip, keepCase: true, tail: SLIDE_TAIL,
        onClick: () => {
          // the panel's keys act on the value pressed last
          this.timeKeys = { group: name, typed: '' };
          this.showTimeKeys();
          if (menu) this.openMenu(button, menu(), { cell: TIME_CELL, columns: TIME_COLUMNS, open: 'above', walk: 'pointer' });
          else this.openSlide(name);
        },
      });
      this.mountSlide(button, slide, layer);
      this.timeButtons[name] = button;
      return x + width;
    };
    const meterEnd = group('meter', BAR_EDGE, 0, this.meterSlide(), t('editor.meter.tip'), () => this.meterItems());
    // a tried time (ft_1_02d.AC56) takes the rest of the panel: what it keeps, the tick and the cross
    if (this.meterTry) {
      this.timeGroups = [{ line: 0, from: BAR_EDGE, to: meterEnd, step: (d) => this.stepMeter(d) }];
      return this.drawMeterTry(layer, this.drawFromBar(layer, meterEnd + GROUP_GAP * 3, lineY(0)), lineY(0));
    }
    // the time from a later bar (core_09.AC109): the time alone, the bar it starts at, and the cross
    if (this.timeBar > 0) {
      this.timeGroups = [{ line: 0, from: BAR_EDGE, to: meterEnd, step: (d) => this.stepMeter(d) }];
      const x = meterEnd + GROUP_GAP * 3, y = lineY(0);
      this.buttonOn(layer, { x: this.drawFromBar(layer, x, y) + ICON_BUTTON_WIDTH / 2, y, width: ICON_BUTTON_WIDTH, height: BAR_BUTTON_HEIGHT, label: t('editor.meter.try.drop'), icon: TOOL_ICONS.close, iconOnly: true, tooltip: t('editor.meter.try.drop'), onClick: () => this.openPanel('time') });
      return;
    }
    const pickupEnd = group('pickup', meterEnd + GROUP_GAP * 2, 0, this.pickupSlide(), t('editor.pickup.tip'), () => this.pickupItems());
    // the second line: the key (ft_1_02f.AC8) and the tempo
    const keyEnd = group('key', BAR_EDGE, 1, this.keySlide(), t('editor.key.tip'));
    const bpmEnd = group('bpm', keyEnd + GROUP_GAP * 2, 1, this.bpmSlide(), t('editor.bpm.tip'));
    this.timeGroups = [
      { line: 0, from: BAR_EDGE, to: meterEnd, step: (d) => this.stepMeter(d) }, { line: 0, from: meterEnd, to: pickupEnd, step: (d) => this.stepPickup(d) },
      { line: 1, from: BAR_EDGE, to: keyEnd, step: (d) => this.stepKey(d) }, { line: 1, from: keyEnd, to: bpmEnd, step: (d) => this.stepBpm(d) },
    ];
    // the new piece card (ft_1_02f.AC8): its switch (asked on every new piece, pinned, or not) and the tick that starts writing
    if (this.newCard) {
      const y = lineY(1);
      const tickAt = this.px.width - BAR_EDGE - ICON_BUTTON_WIDTH;
      const pinAt = tickAt - CHOICE_GAP - ICON_BUTTON_WIDTH;
      this.buttonOn(layer, { x: pinAt + ICON_BUTTON_WIDTH / 2, y, width: ICON_BUTTON_WIDTH, height: BAR_BUTTON_HEIGHT, label: t('editor.newCard.ask'), icon: TOOL_ICONS.pin, iconOnly: true, tooltip: t(this.askOnNew ? 'editor.newCard.ask' : 'editor.newCard.skip'), onClick: () => this.toggleAskOnNew() }).setActive(this.askOnNew);
      this.buttonOn(layer, { x: tickAt + ICON_BUTTON_WIDTH / 2, y, width: ICON_BUTTON_WIDTH, height: BAR_BUTTON_HEIGHT, label: t('editor.newCard.start'), icon: TOOL_ICONS.tick, iconOnly: true, tooltip: t('editor.newCard.start'), onClick: () => this.openPanel('time') });
    }
    this.showTimeKeys();
  }

  /** The bar a time from a later bar starts at, in the panel from `x` (core_09.AC109; the staff draws its line heavy); returns where the panel goes on. */
  private drawFromBar(layer: Phaser.GameObjects.Container, x: number, y: number): number {
    if (this.timeBar === 0) return x;
    const label = this.sceneText(x, y - TEXT_RISE, t('editor.timeFrom.bar', { bar: this.timeBar + (this.piece.pickup === undefined ? 1 : 0) }), { color: C.white, shadow: C.groove });
    layer.add(label);
    return x + label.width + GROUP_GAP * 2;
  }

  /**
   * What a tried time keeps (ft_1_02d.AC56), in symbols and numbers after the time: a note and the share of notes that
   * came through as written, the tie and the notes split into tied ones, the bin and the notes lost past the last bar (each
   * only when there are any); then the tick that takes the time and the cross that drops it. The tried time is lit.
   */
  private drawMeterTry(layer: Phaser.GameObjects.Container, from: number, y: number): void {
    const tried = this.meterTry;
    if (!tried) return;
    this.ringTimeGroup('meter');
    const { report } = tried;
    const marks: [Bitmap, string, number][] = [[NOTE_ICONS.quarter, `${keptPercent(report)}%`, C.white]];
    if (report.split > 0) marks.push([TOOL_ICONS.tie, String(report.split), C.white]);
    // notes lost are the count to see before the tick: in red
    if (report.lost > 0) marks.push([TOOL_ICONS.trash, String(report.lost), C.redLight]);
    let x = from;
    for (const [icon, text, color] of marks) {
      const image = new PixelImage(this, x, y - Math.ceil(icon.height / 2), icon);
      layer.add(image);
      x += icon.width + 2;
      const label = this.sceneText(x, y - TEXT_RISE, text, { color, shadow: C.groove });
      layer.add(label);
      x += label.width + GROUP_GAP * 2;
    }
    x += GROUP_GAP;
    this.buttonOn(layer, { x: x + ICON_BUTTON_WIDTH / 2, y, width: ICON_BUTTON_WIDTH, height: BAR_BUTTON_HEIGHT, label: t('editor.meter.try.take'), icon: TOOL_ICONS.tick, iconOnly: true, tooltip: t('editor.meter.try.take'), onClick: () => this.takeMeterTry() });
    x += ICON_BUTTON_WIDTH + CHOICE_GAP;
    this.buttonOn(layer, { x: x + ICON_BUTTON_WIDTH / 2, y, width: ICON_BUTTON_WIDTH, height: BAR_BUTTON_HEIGHT, label: t('editor.meter.try.drop'), icon: TOOL_ICONS.close, iconOnly: true, tooltip: t('editor.meter.try.drop'), onClick: () => this.dropMeterTry() });
  }

  /** A key while the time panel is open (`timePanelKey`): true when it is the panel's. */
  private timePanelKey(e: KeyboardEvent): boolean {
    const { state, action } = timePanelKey(this.timeKeys, e.code);
    if (action.kind === 'pass') return false;
    const group = state.group !== this.timeKeys.group;
    this.timeKeys = state;
    if (e.repeat && action.kind !== 'step') return true;
    // a value typed or stepped here closes an open list or bar, which would go on showing the old one
    if (this.menuOpen && action.kind !== 'close' && action.kind !== 'none') this.closeMenu();
    switch (action.kind) {
      case 'close': this.openPanel('time'); break;
      case 'step': ({ meter: () => this.stepMeter(action.direction), pickup: () => this.stepPickup(action.direction), key: () => this.stepKey(action.direction), bpm: () => this.stepBpm(action.direction) })[action.group](); break;
      case 'meter': this.setMeterTo(action.beats); break;
      case 'pickup': {
        if (action.beats >= this.piece.beats) break;
        if (action.beats !== (this.piece.pickup ?? 0)) this.apply(setPickup(this.piece, action.beats), null);
        break;
      }
      case 'bpm': {
        if (action.bpm !== bpmOf(this.piece)) this.change(setBpm(this.piece, action.bpm));
        if (action.close) this.openPanel('time');
        break;
      }
      default: break;
    }
    // the chosen group lit and a tempo typed so far shown, while the panel is still open
    if (this.panel === 'time' && (group || action.kind === 'typed' || action.kind === 'bpm' || action.kind === 'step')) this.showTimeKeys();
    return true;
  }

  /** The time panel's labels: the group the keys act on lit, and the tempo as typed so far. */
  private showTimeKeys(): void {
    this.ringTimeGroup(this.timeKeys.group);
    this.showSlides();
    if (this.timeKeys.typed) this.timeButtons.bpm?.setLabel(t('editor.bpm', { bpm: `${this.timeKeys.typed}_` }));
  }

  /** A gold line round the value the keys act on, or the time that is tried. */
  private ringTimeGroup(group: TimeGroup): void {
    const r = this.timeButtons[group]?.rect;
    this.timeRing?.clear();
    if (r) this.timeRing?.lineStyle(1, PALETTE[C.goldLight] ?? 0xffffff, 1).strokeRect(r.x - 0.5, r.y - 0.5, r.width + 1, r.height + 1);
  }

  /** 2, 3, 4, 6 or 9 in the time panel: that time, as stepping to it would set it. */
  private setMeterTo(beats: 2 | 3 | 4 | 6 | 9): void {
    const meter = meterOfDigit(beats);
    if (this.written()) return this.tryMeter(meter);
    if (!this.meterAuto && sameMeter(this.piece, meter)) return;
    const edit = setMeter(this.piece, meter);
    if (!edit.ok) return this.apply(edit, null);
    this.meterAuto = false;
    this.apply(edit, null);
    this.redraw();
  }

  /** Whether the piece has notes or placed rests, or the time is set from a later bar: it then changes by re-barring (ft_1_02d.AC56). */
  private written(): boolean {
    return this.timeBar > 0 || !this.meterAuto && (this.piece.notes.length > 0 || placedRests(this.piece).length > 0);
  }

  /** The time question or a tried time is open: the staff takes no click and no bubble opens. */
  private meterModal(): boolean {
    return this.meterAsk !== null || this.meterTry !== null;
  }

  /**
   * Tries `beats` on the written piece (ft_1_02d.AC56): the staff shows it re-barred and the time panel what came through,
   * until the tick takes it. The piece's own time again drops the try.
   */
  private tryMeter(meter: EditorMeter): void {
    if (sameMeter(meter, meterAtBar(this.piece, this.timeBar))) {
      if (this.meterTry) this.dropMeterTry();
      return;
    }
    if (this.meterTry && sameMeter(meterAtBar(this.meterTry.piece, this.timeBar), meter)) return;
    this.meterTry = { ...rebar(this.piece, meter, this.timeBar), base: this.piece };
    // the tried time may move its bar to another page
    if (this.timeBar > 0) this.follow = this.timeBar;
    this.panel = 'time';
    this.redraw();
  }

  /** The tick on a tried time: the re-barred piece becomes the piece, one undo step (ft_1_02d.AC56). */
  private takeMeterTry(): void {
    const tried = this.meterTry;
    if (!tried) return this.openPanel('time');
    this.meterTry = null;
    this.barSel = null;
    this.picked = [];
    // a time from a later bar is set: its panel has nothing more to ask
    if (this.timeBar > 0) this.panel = null;
    this.apply({ ok: true, piece: tried.piece }, null);
    this.redraw();
  }

  /** The time asked for is not answered now: a full first bar asks again only once the cursor or a click has left it. */
  private dropMeterAsk(): void {
    this.meterAsk = null;
    this.meterDismissed = true;
    this.redraw();
  }

  /** Esc or the cross on a tried time: the piece stays as it was. */
  private dropMeterTry(): void {
    this.meterTry = null;
    this.redraw();
  }

  /** A key while a time is tried: Enter takes it, Esc drops it, the time's steps and digits try another (ft_1_02d.AC56). */
  private meterTryKey(e: KeyboardEvent): void {
    if (e.code === 'Enter' || e.code === 'NumpadEnter') return this.takeMeterTry();
    if (e.code === 'Escape') return this.meterTry ? this.dropMeterTry() : this.openPanel('time');
    const { action } = timePanelKey({ ...TIME_PANEL_START }, e.code);
    if (e.repeat) return;
    if (action.kind === 'step') this.stepMeter(action.direction);
    else if (action.kind === 'meter') this.tryMeter(meterOfDigit(action.beats));
  }

  /**
   * The times in their order: 2/2, 2/4, 3/4, 4/4, A (the first bar written sets it, ft_1_02d.AC21, while the piece is empty),
   * then 3/8, 6/8, 9/8, 12/8 (core_09.AC77); and which one the piece, or the time tried on it, is in.
   */
  private meterOrder(): { order: readonly (EditorMeter | 'A')[]; now: number } {
    const four = EDITOR_METERS.findIndex((m) => sameMeter(m, { beats: 4 }));
    const order = this.written() ? EDITOR_METERS : [...EDITOR_METERS.slice(0, four + 1), 'A' as const, ...EDITOR_METERS.slice(four + 1)];
    const meter = meterAtBar(this.meterTry?.piece ?? this.piece, this.timeBar);
    return { order, now: Math.max(0, order.findIndex((m) => (this.meterAuto && this.timeBar === 0 ? m === 'A' : m !== 'A' && sameMeter(m, meter)))) };
  }

  private meterName(meter: EditorMeter | 'A' | undefined): string {
    if (meter === undefined || meter === 'A') return t('editor.meter.auto');
    const { num, den } = meterOf(meter);
    return `${num}/${den}`;
  }

  private meterSlide(): StripSlide {
    // A comes and goes with the first note, so the row is asked for each time
    const last = () => this.meterOrder().order.length - 1, now = () => this.meterOrder().now;
    return {
      name: 'meter', get value() { return now(); }, range: { min: 0, max: last(), step: 1 }, next: (i, way) => Math.max(0, Math.min(last(), i + way)), format: (i) => this.meterName(this.meterOrder().order[i]),
      ...this.stepNames(), commit: (i) => this.takeMeter(i),
    };
  }

  /** Every time to choose from, the piece's own lit. */
  private meterItems(): MenuItem[] {
    const { order, now } = this.meterOrder();
    return order.map((meter, i) => ({ label: this.meterName(meter), keepCase: true, active: i === now, ...(meter === 'A' ? { tooltip: t('editor.meter.auto.tip') } : {}), onPick: () => this.takeMeter(i) }));
  }

  private pickupSlide(): StripSlide {
    const piece = () => this.piece;
    return {
      name: 'pickup', get value() { return piece().pickup ?? 0; }, range: { min: 0, max: this.piece.beats - 1, step: 1 }, next: (beats, way) => Math.max(0, Math.min(piece().beats - 1, beats + way)),
      format: (beats) => this.pickupName(beats), ...this.stepNames(), commit: (beats) => this.takePickup(beats),
    };
  }

  private pickupName(beats: number): string {
    return pickupLabel({ pickup: beats === 0 ? undefined : beats, unit: this.piece.unit });
  }

  /** No pick-up, or one of one beat up to one less than the bar. */
  private pickupItems(): MenuItem[] {
    const now = this.piece.pickup ?? 0;
    return Array.from({ length: this.piece.beats }, (_, beats) => ({ label: beats === 0 ? '0' : `${beats}/${this.piece.unit ?? 4}`, keepCase: true, active: beats === now, tooltip: this.pickupName(beats), onPick: () => this.takePickup(beats) }));
  }

  private keySlide(): StripSlide {
    const piece = () => this.piece;
    return {
      name: 'key', get value() { return piece().fifths; }, range: { min: -7, max: 7, step: 1 }, next: (fifths, way) => Math.max(-7, Math.min(7, fifths + way)), normal: 0,
      format: (fifths) => keyName(fifths, this.piece.mode, contextOf(this).profiles.noteNaming), ...this.stepNames(), commit: (fifths) => this.chooseKey(fifths, this.piece.mode),
    };
  }

  private bpmSlide(): StripSlide {
    const piece = () => this.piece;
    return {
      name: 'bpm', get value() { return bpmOf(piece()); }, range: TEMPO_TRACK, next: (bpm, way) => bpmOf(stepBpm({ ...piece(), bpm }, way)), normal: BPM_DEFAULT,
      format: (bpm) => t('editor.bpm', { bpm }), less: t('practice.slower'), more: t('practice.faster'), commit: (bpm) => this.change(setBpm(this.piece, bpm)),
    };
  }

  private stepNames(): { less: string; more: string } {
    return { less: t('editor.step.less'), more: t('editor.step.more') };
  }

  /** One step of the time, in the order of `meterOrder`. */
  private stepMeter(direction: 1 | -1): void {
    this.takeMeter(this.meterOrder().now + direction);
  }

  /** The time at `index` of `meterOrder`: a written piece tries it before it is taken (ft_1_02d.AC56), an empty one is in it at once. */
  private takeMeter(index: number): void {
    const { order, now } = this.meterOrder(), next = order[index];
    if (next === undefined || index === now) return;
    if (next !== 'A' && this.written()) return this.tryMeter(next);
    const edit = setMeter(this.piece, next === 'A' ? { beats: 4 } : next);
    if (!edit.ok) return this.apply(edit, null);
    this.meterAuto = next === 'A';
    this.apply(next === 'A' ? setPickup(edit.piece, 0) : edit, null);
    this.redraw();
  }
}

/** The time a digit of the time panel sets: 2, 3 or 4 quarters, 6 or 9 eighths (core_09.AC77). */
function meterOfDigit(beats: 2 | 3 | 4 | 6 | 9): EditorMeter {
  return beats === 6 || beats === 9 ? { beats, unit: 8 } : { beats };
}

/** The pick-up as the time panel shows it: none, or its beats as a time is written (core_09.AC30). */
function pickupLabel(piece: Pick<EditorPiece, 'pickup' | 'unit'>): string {
  return piece.pickup === undefined ? t('editor.pickup.none') : t('editor.pickup', { beats: piece.pickup, unit: piece.unit ?? 4 });
}

