import type { PlacedChord } from '../../../core/layout/chordLine';
import type { CoverSpan } from '../../../core/layout/sightCover';
import Phaser from 'phaser';
import { strokePolyline } from './polyline';
import type { NoteProgress, NoteTiming } from '../../../core/judge/types';
import type { PlaySettings } from '../../../core/judge/playSettings';
import { rollPoints, slidePoints } from '../../../core/layout/rolls';
import { ACCIDENTAL_BOX } from '../../../core/layout/accidentals';
import { partBracket } from '../../../core/layout/partBracket';
import { SHIFT_ARROW, shiftPlaces } from '../../../core/layout/staffGap';
import { HELPER_INK_SHARE, type HelperInk } from '../../../core/layout/helperInk';
import { BAR_NUMBER, barNumberPlaces, type BarNumber } from '../../../core/layout/barNumbers';
import type { Playhead } from '../../../core/layout/playhead';
import type { DurationMarks } from '../../../core/layout/durationHelp';
import type { TouchMark } from '../../../core/layout/touchMarks';
import { mixColour, RETRIED_GREEN, RIGHT_GREEN, SCORE_COLOURS, STAFF_INK, scoreColour } from '../../../core/layout/scoreColour';
import { unevenBarMarks } from '../../../core/layout/unevenBars';
import { rowUnderSystem } from '../../../core/layout/passScore';
import { MARKER_RING, markerRingY } from '../../../core/learn/markers';
import { wordFits, wordWidth } from '../../../core/layout/dynamicWords';
import type { PlayedMark } from '../../../core/layout/playedMark';
import { frameOf } from '../../../core/layout/beatHelpers';
import { dotLook, laneArrow, laneLift, liftedY, paceColour, type LaneDot, type LaneLook, type LaneMark } from '../../../core/layout/beatLane';
import { highestInk, markHeight } from '../../../core/layout/markHeight';
import { barShapes } from '../../../core/layout/barlines';
import { beamsApart } from '../../../core/layout/beams';
import { FLAGS_OF, LABEL_LINE, METER_SIGN_WIDTH, accidentalKind, pageOfNotes, type AccidentalGlyph, type BeamGlyph, type NoteGlyph, type NoteValue, type RollGlyph, type SlideGlyph, type SlurGlyph, type StaffLayout, type TieGlyph, type TupletGlyph } from '../../../core/layout/staff';
import type { MeterSign } from '../../../core/chart/time';
import type { ArticulationGlyph, BarRepeatGlyph, GraceGlyph, HairpinGlyph, OctaveGlyph, OrnamentGlyph, PedalGlyph, RestRunGlyph } from '../../../core/layout/staffTypes';
import { ROAD_SIGN_WIDTH } from '../../../core/layout/roadSigns';
import { PEDAL_HOOK } from '../../../core/layout/pedal';
import { WORD_SIZE } from '../../../core/layout/words';
import { slurPoints, tiePoints } from '../../../core/layout/preview';
import { STAFF_LAYERS, type StaffLayer } from './layers';
import { addSheet } from './sheetGround';
import { PARCHMENT_PAPER } from '../pixel/paint/parchment';
import { t } from '../../../core/text/strings';
import { MARK, missesMark, shiftMark } from '../../../core/text/marks';
import { faintSpans, type LoopSpans } from '../../../core/layout/loopSpan';
import { RUN_MARK, runMarkPlace } from '../../../core/layout/runMark';
import { AGAIN_PLACE, againPlace, type PlaceBox } from '../../../core/layout/againPlace';
import { SPOT_MARK, spotMarks, spotTagHeight } from '../../../core/layout/spotMarks';
import type { AskedAgain } from '../../../core/learn/askedAgain';
import { isSudden, type Dynamic, type Sudden } from '../../../core/chart/dynamics';
import { ACCIDENTAL_STROKES, COURTESY_ARC, ORNAMENT_STROKES, BASS_CLEF_BALL, BASS_CLEF_DOTS, BASS_CLEF_STROKE, BRACE_PATH, CODA_CROSS, CODA_OVAL, DIGITS, QUARTER_REST_STROKE, SEGNO_DOTS, SEGNO_SLASH, SEGNO_STROKE, SIMILE_DOTS, SIMILE_SLASH, TREBLE_CLEF_STROKE, type Pt } from './glyphs';
import { drawOctaveTag, OCTAVE_TAG } from './octaveTag';
import { STAFF_FONT } from './staffFont';
import { CAP_HEIGHT, drawnText, renderMarks } from '../pixel/font';
import { C, PALETTE } from '../pixel/palette';
import { PixelImage } from '../pixel/PixelObjects';
import { SharpImage } from '../sharp/SharpImage';
import { againShape, countStartShape } from '../sharp/againShapes';
import type { SharpIcon } from '../sharp/shapes';
import { tagColour, tagShape, tagWidth, type TagSign } from '../sharp/grindShapes';
import { motionAllowed } from '../../motion';
import { drawnLines, followScroll, lineInSight, linesNeedDrawing, lineTop, pageScroll, scrollRange, type DrawnLines, type ScrollFollow } from '../../../core/layout/sheetScroll';
import { StaffStrip } from './strip';
import { beatSide, markPlace, noteBubbles, printedStems, tintBands, type NoteBubble, type TintBand } from '../../../core/layout/colourStaff';
import { letterText, noteColour, type ColourLook } from '../../../core/young/colours';
import { FADE_STEPS, type FadeStep } from '../../../core/young/fading';
import { crossOut, drawBubble, drawColourMark, drawShine, drawStripe, drawTints, drawWaitRing, letterStyle, overGround, type ColourMark } from '../young/colourDraw';
import { glowOf, SHINE_MS, type NoteGlow } from '../../../core/young/shine';

/** A mark over the bars: a text in the staff's font, or a picture in the pixel font (d312). */
type MarkObject = Phaser.GameObjects.Text | Phaser.GameObjects.Image;
/** The pixel font's capitals stand this many staff spaces tall in a mark, as tall as the staff font's at its size. */
const MARK_CAP = 0.8;
/** A section's mark (A, its tempo and lap, B) is drawn this much larger than a fold's text. */
const SECTION_MARK_SIZE = 1.25;
/**
 * The names of the song's chords over the staff, in staff spaces: a little larger than the words over a bar, for they are read
 * while playing; on a small staff up to `most`, as much as their row holds, to reach `least` CSS pixels.
 */
const CHORD_SIZE = { usual: 1.4, most: 2, least: 18 } as const;
/** A chip's paper, a shade lighter than the page so it stands off it. */
const CHIP_PAPER = 0xfbf1d3;

/** The gold of the teacher's hat at the cursor (ft_1_26.AC13): the strip's lit gold. */
const HAT_DISC = 0xffc83d;
/** A key the teacher plays: how much the hat grows, and for how long (ms). */
const HAT_NOD = 1.35;
export const HAT_NOD_MS = 160;
/** The cursor box's breath while it waits for the first key: down to this alpha and back, each way this long (ms). */
const BREATH_ALPHA = 0.35;
const BREATH_MS = 600;

/** A note's play state: `retried` is right, but only after a wrong key in its step (drawn apart from a first-try note, AX-2.1). */
export type NoteState = 'pending' | 'correct' | 'retried' | 'wrong';

export interface StaffTheme {
  paper: number;
  ink: number;
  correct: number;
  /** A note right only after a wrong key: not the first-try green, so a pass with misses does not look perfect. */
  retried: number;
  wrong: number;
  cursor: number;
  cursorFill: number;
  hint: string;
  /** A chord's name on the second line of its label (core_09.AC59): darker than the note names, so the two lines read apart. */
  chordName: string;
  /** The soft background of a section's bars while it is chosen, and the colour of its A and B. */
  sectionFill: number;
  sectionInk: string;
  /** A song's fold zigzag (ft_1_36 rule 7), as a number; the marks under it are in the pixel font. */
  foldInk: number;
}

/** The light of a note's head as a blinking lane's wave passes it (core_13 rule 10): a warm gold. */
const LANE_BLINK = 0xf5b700;
/** The line and the first-beat flash (core_13 rules 3 and 5). `AX-3 provisional:` colours, widths and strengths. */
const BEAT_LINE = { colour: 0x2f6fed, alpha: 0.55, width: 0.14 } as const;
const BEAT_FLASH = { colour: 0xd98a00, alpha: 0.75, width: 0.26, corner: 0.7 } as const;

/** High-contrast defaults for a small student on a laptop screen. */
export const DEFAULT_THEME: StaffTheme = {
  // the flat colour of the parchment the staff lies on (d119): what is drawn in the sheet's own colour, a half note's inside
  paper: PARCHMENT_PAPER,
  ink: STAFF_INK,
  correct: RIGHT_GREEN,
  // right in the end, not at the first try; orange is for a note off the beat alone (d384)
  retried: RETRIED_GREEN,
  wrong: SCORE_COLOURS.missed,
  cursor: 0x2b6cff,
  // Halfway between the old highlight (0xdbe7ff) and the paper, so the box is softer.
  cursorFill: 0xeceff1,
  // slightly grey, so the note names and finger numbers do not muddy the notes
  hint: '#6e6e7a',
  chordName: '#3a3a44',
  // a highlighter's pale yellow, a quarter of the way from the paper to gold: soft, and unlike the grey cursor box
  sectionFill: 0xfbebbc,
  sectionInk: '#8a5a00',
  foldInk: 0x6e6e7a,
};

/** A song's marks on the staff (ft_1_36 rule 7): part names by chart bar (0-based), folds before a chart bar. */
export interface PartMarks {
  names: readonly { bar: number; text: string }[];
  /** The new tempo where a part sets its own, as printed over a score ("♩ = 90"), after the name of that bar. */
  tempos?: readonly { bar: number; text: string }[];
  /** Under a fold, in the pixel font (d312): the part's name, its bars and its state as a mark ("Verses 13-70 …"). */
  folds: readonly { beforeBar: number; text: string }[];
}

/**
 * The touch marks' colours (ft_1_60): the band asked a light green that stands off the parchment, the hold green when right, orange when let go too early and
 * blue when held too long (orange and blue stay apart for colour-blind eyes). AX-3 provisional.
 */
export const TOUCH_COLOURS = { band: 0x9ccfae, right: RIGHT_GREEN, short: SCORE_COLOURS.mistimedWorst, long: 0x2b6cff, unjudged: 0x9a9a9a, filling: STAFF_INK, target: STAFF_INK } as const;

/** AX-3 provisional: a marker's red from a pale pink at the threshold (shade near 0) to a full red (1). */
const MARKER_LIGHT = [0xf2, 0xa8, 0xa8] as const;
const MARKER_FULL = [0xc8, 0x10, 0x10] as const;
function markerColour(shade: number): number {
  const mix = (i: 0 | 1 | 2) => Math.round(MARKER_LIGHT[i] + (MARKER_FULL[i] - MARKER_LIGHT[i]) * shade);
  return (mix(0) << 16) | (mix(1) << 8) | mix(2);
}

/** The Estonian word of each dynamic mark, shown with the hints (core_09.AC15). */
const DYNAMIC_WORD_KEY: Record<Dynamic, 'staff.dyn.pp' | 'staff.dyn.p' | 'staff.dyn.mp' | 'staff.dyn.mf' | 'staff.dyn.f' | 'staff.dyn.ff'> = {
  pp: 'staff.dyn.pp', p: 'staff.dyn.p', mp: 'staff.dyn.mp', mf: 'staff.dyn.mf', f: 'staff.dyn.f', ff: 'staff.dyn.ff',
};

/** The word beside a dynamic mark while the note names show; a sudden accent has none, its sign is learned as it stands. */
const wordOf = (mark: Dynamic | Sudden): string => (isSudden(mark) ? '' : t(DYNAMIC_WORD_KEY[mark]));

/** A section being chosen or practised: bars with a soft background, and letters (A, B) over its first and last bar. Bar indexes of the layout. */
export interface SectionMarks {
  tint: readonly number[];
  /** Bars with a background colour of their own (the practice analysis' heat, core_10); the section's tint is used for the rest. */
  fills?: ReadonlyMap<number, number>;
  /** Over a bar, in the pixel font (d312): A with its tempo and lap ("A ♩70 ↻2"), B, the ▶ of a play from a bar; `goal` a snippet's reached count, written after it in gold. */
  letters: readonly { bar: number; text: string; goal?: string }[];
  /**
   * A Tempo run's looped bars (ft_1_35 rule 15): framed in ink, their mark (`↻ ✓ _`, `♩77▲→84`) dark on a light pill at their right
   * end (`runMarkPlace`), clear of the lane's dots and the notes; no pill with an empty mark (the grind's loop, ft_1_67 rule 11).
   */
  run?: { first: number; last: number; text: string };
  /** Why the learning run that starts at `bar` is asked again (ft_1_32 rule 22): its picture on a pill by the run's first note (`againPlace`). */
  again?: { bar: number; why: AskedAgain };
  /** The start is waited for: any key counts in this many beats and is no note yet (core_01 rule 8), a picture by the first note (`againPlace`). */
  start?: number;
}

/** A chip of the grind screen on the staff (ft_1_67 rule 11): its steps, each the chart's note indexes in it, its stage and count. */
export interface StaffSpot {
  steps: readonly (readonly number[])[];
  stage: TagSign;
  count: number;
  current: boolean;
  /** The piece's time signature, Pulse's symbol. */
  meter: { num: number; den: number };
}

export interface StaffHints {
  noteNames: boolean;
  fingers: boolean;
  /** Show the finger of every head of a chord, each beside its head (the per-player setting); off shows the top head's only. */
  chordFingers?: boolean;
  /** How strong the names, the fingers and the bar numbers stand, set as the staff is made; full when absent. */
  ink?: HelperInk;
}

type NoteSelection = number | readonly number[] | null;
const toSet = (selection: NoteSelection): ReadonlySet<number> =>
  new Set(selection === null ? [] : typeof selection === 'number' ? [selection] : selection);

/** How long a page turn takes to fade in: quick, and no movement, so the eye stays on the notes. */
const PAGE_FADE_MS = 160;
/**
 * Tempo mode: the staff is passed by an invisible running line. Lines, bar lines and notes turn this grey the moment
 * it reaches them, so the grey edge is the current position.
 */
const PAST_GREY = 0x9a9aa6;
/** The note duration helper (ft_1_11): a light blue band and fainter blue ghost heads, as in the chosen previews. */
const DURATION_BLUE = 0x7aa5ff;
const DURATION_BAND_ALPHA = 0.38;
const DURATION_GHOST = 0x2b6cff;
const DURATION_GHOST_ALPHA = 0.28;
/** The key that was played, in the wrong colour with its name under it (ft_1_12.AC7): strong, for it alone says that a key was wrong (d384). */
const PLAYED_ALPHA = 0.85;
/** A young player's wrong key shows its colour stronger, so the colour reads under its cross (ft_1_61 rule 10). */
const COLOUR_PLAYED_ALPHA = 0.85;
/** A wrong key of the colour staff without marks shows its colour this faintly (ft_1_61 rule 11). */
const COLOUR_WRONG_FAINT = 0.6;
/** The staff's bubbles are small: their shine is drawn this much bigger, to be seen at a glance (ft_1_61 rule 11). */
const STAFF_SHINE_SCALE = 1.35;
/** A missed note's colour is covered this far by the sheet (ft_1_61 rule 11). `AX-3 provisional.` */
const FADED_SHARE = 0.7;
/** `AX-3 provisional:` how much thicker the staff lines are over a young player's tints. */
const TINTED_LINE = 1.6;
/** The played key's name and its octave mark are as strong as its head, so they read on the paper (d312). */
const PLAYED_NAME_ALPHA = 0.85;
const PLAYED_INK = '#d7263d';
const PLAYED_NAME_GAP = 1.7;
/** The bar and line numbers shown while the sheet is scrolled by hand (ft_0_16 rule 12) go this long after it stops, then fade. */
export const SCROLL_NUMBERS_MS = 5000;

/**
 * How long a scroll by hand holds the sheet against the Tempo mode playhead (ft_0_16 rule 12), so the clock does not pull it
 * back under the finger. A key judged brings the awaited notes back at once. AX-3 provisional: 3 s, until the playtest (ft_0_16).
 */
export const HAND_HOLD_MS = 3000;
const SCROLL_NUMBERS_FADE_MS = 400;
/** The line numbers' plate: the play's blue, so they are not read as bar numbers. */
const LINE_NUMBER_PLATE = 0x2b6cff;
const LINE_NUMBER_INK = 0xffffff;

/** How much of the sheet's copy covers bars drawn very faint (ft_1_32.AC20): a little ink shows through. */
const VEIL_ALPHA = 0.86;
/** `AX-3 provisional`: how much a Tempo run's bars outside the loop are dimmed (ft_1_35 rule 15): lightly, so the piece still reads. */
const DIM_ALPHA = 0.5;
/** The frame round a Tempo run's looped bars: its gap to the staff, in staff spaces. */
const RUN_FRAME_GAP = 0.7;
/** The room a missed note's loop keeps between its outer heads and its frame, in staff spaces. AX-3 provisional. */
const LOOP_FRAME_GAP = 0.3;
const VEIL_PAPER = PARCHMENT_PAPER;
/** A stripe not painted yet shows its colour this faintly over the sheet (ft_1_61 rule 16): lighter than on the colour row, to stand out from a tinted line or space. */
const PALE_STRIPE = 0.12;
/** The parts a stripe is painted in: a finer change is not drawn. */
const STRIPE_STEPS = 60;
/** The ring round the awaited note's arrow, in staff spaces: its middle from the arrow's `tipY` (the edge away from the note), and its radius, clear of the arrow's corners and still on an exchange's low sheet. */
const RING = { centre: 0.45, radius: 0.95 } as const;

/** A stand-in note's mark, in staff spaces: its distance from the head, from the staff, from a name and from the clef, its height, half its arrow's and half its width; `over`: from a sign by the clef to the piano's over it, clear of the beat lane. */
const STAND_IN = { over: 1.8, away: 2, clear: 1.3, name: 1.5, tag: OCTAVE_TAG.height, gap: 0.6, half: 1.3 };

/** The staves a scene shows now, in the order they were drawn. */
const shownStaves = new WeakMap<Phaser.Scene, Set<StaffView>>();

export function stavesOf(scene: Phaser.Scene): Set<StaffView> {
  let staves = shownStaves.get(scene);
  if (!staves) shownStaves.set(scene, staves = new Set());
  return staves;
}

/**
 * Draws a `StaffLayout`: one staff, or a grand staff with a brace. It reads play state (note states, which notes are
 * awaited) and never decides correctness. The static staff is drawn once per page; notes are redrawn when a state changes.
 * A layout with several pages (`linesPerPage`) shows one page at a time and turns to the page of the awaited notes.
 */
export class StaffView {
  /** The sheet of parchment the staff is written on (d119), under everything; it stays while a page turns. */
  private readonly sheet: { image: Phaser.GameObjects.Image; release: () => void; edges: { top: number; bottom: number } };
  /** Copies of the sheet laid over the bars drawn very faint (`veil`), one per line, with the line they cover. */
  private veils: { image: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics; system: number }[] = [];
  /** First sight's cover (ft_1_49 rule 5): opaque copies of the sheet over the notes played. */
  private covers: { image: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics; system: number }[] = [];
  private coverNow: readonly CoverSpan[] = [];
  /** The coloured bars on the sheet (a section being chosen), under the highlight boxes and the staff lines. */
  private readonly paperBg: Phaser.GameObjects.Graphics;
  private readonly paper: Phaser.GameObjects.Graphics;
  private readonly cursorGfx: Phaser.GameObjects.Graphics;
  /** The ring by the awaited note's arrow that fills while a young player's key light waits (ft_1_61 rule 6), over everything. */
  private readonly ringGfx: Phaser.GameObjects.Graphics;
  /** The ring as drawn, its note and filled part in 48ths ('' none), so a frame with no change draws nothing. */
  private ringShown = '';
  /** The note duration helper (ft_1_11), under the lines; empty unless `setDurationMarks` gave it marks. */
  private readonly durationGfx: Phaser.GameObjects.Graphics;
  private durationMarks: DurationMarks = { bands: [], ghosts: [] };
  /** The beat lanes (core_13 rules 2 and 10), under the lines; none unless `setLanes` gave them, each with its look. */
  private readonly laneGfx: Phaser.GameObjects.Graphics;
  private readonly blinkGfx: Phaser.GameObjects.Graphics;
  private lanes: readonly { dots: readonly LaneDot[]; look: LaneLook }[] = [];
  /** The heads a blinking lane lights as its wave passes (core_13 rule 10): by tick and line, with the lane's wave reach. */
  private blinkHeads: { tick: number; system: number; reach: number; follow: LaneLook['follow']; heads: { x: number; y: number; rx: number; ry: number }[] }[] = [];
  private laneWave: number | null = null;
  /** Where the wave of a lane that follows the click is (core_13.AC9); undefined: as the other lanes' wave. */
  private clickWave: number | null | undefined = undefined;
  private laneMarks: ReadonlyMap<number, LaneMark> = new Map();
  private laneDrawn = '';
  private lanePpq = 480;
  private readonly playheadGfx: Phaser.GameObjects.Graphics;
  private readonly notesGfx: Phaser.GameObjects.Graphics;
  /** The notes' stripes on the colour staff (ft_1_61 rule 16), on a layer of their own: a held key paints one every frame. */
  private readonly stripeGfx: Phaser.GameObjects.Graphics;
  /**
   * A young player's colour staff (ft_1_61 rule 10, `setColourLook`): the notes as coloured bubbles with their letters, the
   * lines and spaces tinted, and marks under the notes played; null, the plain staff.
   */
  private colourLook: ColourLook | null = null;
  private bubbles: NoteBubble[] = [];
  /** How far each bubble's colours have faded (rule 17), by slot; the notes that show them all again; the stems and beams shown. */
  private fadeSteps: FadeStep[] = [];
  private coloursBack: ReadonlySet<number> = new Set();
  private printed: ReturnType<typeof printedStems> | null = null;
  /** Where each note's stripe runs, by chart note (ft_1_61 rule 16); empty with the stripes off. */
  private stripes: ReadonlyMap<number, { readonly x1: number; readonly x2: number }> = new Map();
  /** How much of each note's stripe is painted, 0 to 1, by chart note (`setStripeFills`); none, every stripe is pale. */
  private stripeFills: readonly number[] = [];
  private tints: TintBand[] = [];
  /** Each bubble's letter, by slot (null on a resting staff, or with the letters off). */
  private bubbleLetters: (Phaser.GameObjects.Text | null)[] = [];
  /** The marks drawn under the notes of the page shown, by slot (end-to-end tests). */
  private colourMarks: ColourMark[] = [];
  /** How the notes of the page shown glow without marks (rule 11), by slot (end-to-end tests). */
  private colourGlows: NoteGlow[] = [];
  /** The slots that have shone, so each bursts once; cleared when the notes are pending again. */
  private shoneSlots = new Set<number>();
  private readonly labels: LazyTexts;
  /** The second label line of a chord named under its notes (core_09.AC59), by the same slot as `labels`; null where there is none. */
  private readonly nameLabels: LazyTexts;
  /** The share of the ink the names, the fingers and the bar numbers have (`core/layout/helperInk`). */
  private helperShare = 1;
  /** The note-name hint of each grace note (core_09.AC32), small, under its head; in the order of `layout.graces`. */
  private readonly graceLabels: Phaser.GameObjects.Text[] = [];
  /** The graces drawn on the page shown, with the head centre each was drawn at (for tests: what is drawn, not only the layout). */
  private gracesDrawn: { index: number; x: number; y: number; slash: boolean }[] = [];
  /**
   * An articulation mark at its place, in the ink colour, grey once passed: a staccato dot, a staccatissimo wedge pointing
   * at its head, a tenuto line, an accent (opening to the left), a marcato hat or a fermata, an arc over a dot (core_09.AC79, AC84).
   */
  private drawArticulation(mark: ArticulationGlyph): void {
    const S = this.layout.staffSpace;
    const color = this.isPast(mark.system, mark.x) ? PAST_GREY : this.theme.ink;
    const g = this.notesGfx;
    const { x, y, width: w, height: h } = mark;
    if (mark.kind === 'staccato') g.fillStyle(color, 1).fillCircle(x, y, S * 0.17);
    else if (mark.kind === 'staccatissimo') {
      const tip = mark.below ? y - h / 2 : y + h / 2, wide = mark.below ? y + h / 2 : y - h / 2;
      g.fillStyle(color, 1).fillTriangle(x - w / 2, wide, x + w / 2, wide, x, tip);
    } else if (mark.kind === 'tenuto') g.lineStyle(Math.max(2, S * 0.16), color, 1).lineBetween(x - w / 2, y, x + w / 2, y);
    else if (mark.kind === 'marcato') {
      g.lineStyle(Math.max(1.5, S * 0.16), color, 1).beginPath();
      g.moveTo(x - w / 2, y + h / 2).lineTo(x, y - h / 2).lineTo(x + w / 2, y + h / 2);
      g.strokePath();
    } else if (mark.kind === 'accent') {
      g.lineStyle(Math.max(1.5, S * 0.12), color, 1).beginPath();
      g.moveTo(x - w / 2, y - h / 2).lineTo(x + w / 2, y).lineTo(x - w / 2, y + h / 2);
      g.strokePath();
    } else {
      g.lineStyle(Math.max(1.5, S * 0.14), color, 1).beginPath();
      g.arc(x, y + h / 2, w / 2, Math.PI, 2 * Math.PI, false);
      g.strokePath();
      g.fillStyle(color, 1).fillCircle(x, y + h / 2 - S * 0.12, S * 0.15);
    }
    this.articulationsDrawn.push({ note: mark.note, x, y, kind: mark.kind });
  }

  /**
   * The swing mark (core_09.AC80): two beamed eighths = a quarter and an eighth under a triplet's 3, the symbol printed
   * scores use, small and plain. TODO(painter, R2) in ft_1_58.
   */
  private drawSwingMark(mark: { x: number; y: number }): void {
    const S = this.layout.staffSpace * 0.7;
    const g = this.notesGfx;
    const ink = this.theme.ink;
    const stem = 2.6 * S;
    const head = (x: number) => {
      g.fillStyle(ink, 1).fillEllipse(x, mark.y, 1.1 * S, 0.8 * S);
      g.lineStyle(Math.max(1.5, 0.12 * S), ink, 1).lineBetween(x + 0.5 * S, mark.y, x + 0.5 * S, mark.y - stem);
    };
    const x0 = mark.x;
    head(x0);
    head(x0 + 1.6 * S);
    g.fillStyle(ink, 1).fillRect(x0 + 0.5 * S, mark.y - stem, 1.6 * S, 0.35 * S);
    g.lineStyle(Math.max(1.5, 0.12 * S), ink, 1);
    g.lineBetween(x0 + 2.9 * S, mark.y - 1.4 * S, x0 + 3.9 * S, mark.y - 1.4 * S);
    g.lineBetween(x0 + 2.9 * S, mark.y - 0.9 * S, x0 + 3.9 * S, mark.y - 0.9 * S);
    const x1 = x0 + 4.8 * S;
    head(x1);
    head(x1 + 1.6 * S);
    // the eighth's flag
    g.lineBetween(x1 + 2.1 * S, mark.y - stem, x1 + 2.8 * S, mark.y - stem + 1.1 * S);
    this.drawNumber(g, 3, x1 + 1.05 * S, mark.y - stem - 0.8 * S, 1.0 * S);
    this.swingDrawn = true;
  }

  /** Whether the swing mark is drawn on the page shown (for tests). */
  get swingShown(): boolean {
    return this.swingDrawn;
  }

  /** A hairpin's two lines (core_09.AC86), in the colour of the dynamic marks it stands between. */
  private drawHairpin(pin: HairpinGlyph): void {
    const S = this.layout.staffSpace;
    this.notesGfx.lineStyle(Math.max(1.5, S * 0.12), Phaser.Display.Color.HexStringToColor(this.theme.hint).color, 1);
    for (const side of [-0.5, 0.5]) this.notesGfx.lineBetween(pin.x1, pin.y + side * pin.open1, pin.x2, pin.y + side * pin.open2);
    this.hairpinsDrawn.push(pin);
  }

  /** The pedal's line (core_09.AC100): a hook up where it goes down or comes up, half a notch on each side where it is changed. */
  private drawPedal({ x1, x2, y, start, end }: PedalGlyph): void {
    const g = this.notesGfx, S = this.layout.staffSpace, top = y - PEDAL_HOOK * S, slope = 0.45 * S;
    g.lineStyle(Math.max(1.5, S * 0.12), Phaser.Display.Color.HexStringToColor(this.theme.sectionInk).color, 1);
    const from = start === 'change' ? x1 + slope : x1, to = end === 'change' ? x2 - slope : x2;
    g.lineBetween(from, y, to, y);
    if (start !== 'none') g.lineBetween(x1, top, from, y);
    if (end !== 'none') g.lineBetween(to, y, x2, top);
  }

  /** An octave line's dashes and the hook at its end (core_09.AC103); its sign is among the words. */
  private drawOctaveLine({ x1, x2, y, hook }: OctaveGlyph): void {
    const g = this.notesGfx, S = this.layout.staffSpace, dash = 0.7 * S, gap = 0.45 * S;
    g.lineStyle(Math.max(1.5, S * 0.12), Phaser.Display.Color.HexStringToColor(this.theme.sectionInk).color, 1);
    // from the right, so that the last dash meets the hook
    for (let x = x2; x > x1; x -= dash + gap) g.lineBetween(Math.max(x1, x - dash), y, x, y);
    if (hook !== 0) g.lineBetween(x2, y, x2, y + hook);
  }

  /** The hairpins drawn on the page shown (for tests). */
  get hairpinsShown(): readonly HairpinGlyph[] {
    return this.hairpinsDrawn;
  }

  private hairpinsDrawn: HairpinGlyph[] = [];

  /** The words along the staves of the page shown (for tests). */
  get wordsShown(): string[] {
    return this.wordTexts.filter((w) => w.text.visible).map((w) => w.text.text);
  }

  /** The segnos and codas drawn on the page shown (for tests). */
  get roadSignsShown(): readonly string[] {
    return this.roadSignsDrawn;
  }

  /** The bar repeat signs and the numbers of the rests of many bars drawn on the page shown (core_09.AC93, AC94). */
  get barSignsShown(): { repeats: readonly number[]; rests: readonly number[] } {
    return { repeats: this.repeatsDrawn, rests: this.restRunsDrawn };
  }

  /** The articulation marks drawn on the page shown (for tests: what is drawn, not only the layout). */
  get articulationsShown(): readonly { note: number; x: number; y: number; kind: string }[] {
    return this.articulationsDrawn;
  }

  /** The ornament signs drawn on the page shown (core_09.AC60). */
  private ornamentsDrawn: { index: number; x: number; y: number; kind: string }[] = [];
  private articulationsDrawn: { note: number; x: number; y: number; kind: string }[] = [];
  private roadSignsDrawn: string[] = [];
  private repeatsDrawn: number[] = [];
  private restRunsDrawn: number[] = [];
  private swingDrawn = false;
  private readonly fingerTexts: LazyTexts;
  /** Where the hand moves along the keyboard (ft_1_30.AC10): an arrow above the staff over the note, shown with the finger numbers. */
  private shifts: { column: number; x: number; y: number; direction: 'up' | 'down'; system: number; staff: number }[] = [];
  private shiftGfx: Phaser.GameObjects.Graphics | null = null;
  private shiftsDrawn = { up: 0, down: 0 };
  /** Mistake markers (ft_1_32.AC5): a circle over a note missed again and again, its shade 0 to 1 (light to full red). */
  private markers: { note: number; x: number; y: number; shade: number; system: number }[] = [];
  private markerGfx: Phaser.GameObjects.Graphics | null = null;
  private markersDrawn: readonly { x: number; y: number; shade: number }[] = [];
  /** The touch marks (ft_1_60): a hold bar over each note, and the graphics they are drawn on; none until set. */
  private touchMarks: readonly TouchMark[] = [];
  private touchGfx: Phaser.GameObjects.Graphics | null = null;
  /** Tempo mode: the score number of each note, drawn where the finger would be. */
  private readonly scoreTexts: LazyTexts;
  /** Dynamic marks (core_09.AC15): the letters on the staff, and the word beside them while note names are on. */
  private readonly dynamicTexts: { mark: Phaser.GameObjects.Text; word: Phaser.GameObjects.Text; system: number; note: number; fits: boolean }[] = [];
  /** The words along the staves (core_09.AC88). */
  private readonly wordTexts: { text: Phaser.GameObjects.Text; system: number }[] = [];
  /** The word LEGATO above each slur (core_09.AC27), shown with the note names like a dynamic word. */
  private readonly slurTexts: { text: Phaser.GameObjects.Text; system: number; note: number }[] = [];
  /** Tempo mode: the colour a played or missed note takes (null keeps the staff's colour). */
  private scoreColours: (number | null)[];
  /** Tempo mode: the score number written over each note (by slot), or null; kept so a page turn or a strip's move shows the right ones. */
  private scoreNumbers: (string | null)[] = [];
  /** Tempo mode: which side of the beat each note came, or missed, for a young player's staff (`beatSide`), by slot. */
  private beatSides: ReturnType<typeof beatSide>[] = [];
  private followsPlayhead = false;
  private playhead: Playhead | null = null;
  /** Tempo mode: how many notes the playhead has passed (they are drawn grey). */
  private pastNotes = 0;
  private readonly states: NoteState[];
  private cursors: ReadonlySet<number> = new Set();
  private wrong: ReadonlySet<number> = new Set();
  /** Pending notes drawn in an ink of their own, by chart note (the exchange's two sides, ft_1_21.AC26); null: the staff's ink. */
  private inks: ReadonlyMap<number, number> | null = null;
  /** The cursor's box and arrow in an ink of their own (the visitor's playing note); null: the theme's. */
  private cursorInk: { box: number; arrow: number } | null = null;
  private teacherPlays = false;
  /** Chart notes not drawn, with their beams, ties, slurs and tuplets (the exchange's answer before the student's turn). */
  private hidden: ReadonlySet<number> = new Set();
  /** The cursor is drawn on a hidden awaited note too. */
  private hiddenCursor = false;
  private hiddenRests: ReadonlySet<number> = new Set();
  /** Hidden notes whose places are framed. */
  private places: ReadonlySet<number> = new Set();
  /** The key that was played after a wrong press (ft_1_12.AC7), drawn faint beside the awaited note, and its name. */
  private played: PlayedMark | null = null;
  private playedName: Phaser.GameObjects.Text | null = null;
  private playedOctave: Phaser.GameObjects.Text | null = null;
  private countText: Phaser.GameObjects.Text | null = null;
  private breath: Phaser.Tweens.Tween | null = null;
  private hints: StaffHints;
  /** The page on screen (0 for a layout with one page). */
  private page = 0;
  /** False until the first play state arrives: a view made mid-piece (after a resize or a hint toggle) jumps to its page without a fade. */
  private synced = false;
  private section: SectionMarks | null = null;
  private veiled: readonly { from: number; to: number }[] = [];
  private loop: LoopSpans | null = null;
  /** The A and B of a section, each with the system of its bar. */
  /** The marks over the bars, each with what it shows (`value`), for tests. */
  private readonly markTexts: { text: MarkObject; system: number; value: string; of?: MarkObject }[] = [];
  /** A Tempo run's frame and pill with its mark (`SectionMarks.run`), each with its system. */
  /** The counted mistakes marked on the staff (ft_1_67 rule 11), with what is drawn for them, each with its system. */
  private spots: readonly StaffSpot[] = [];
  /** The sign of a piano on Transpose (`setPianoShift`). */
  private shiftSignObjects: { object: Phaser.GameObjects.Text | Phaser.GameObjects.Graphics; system: number }[] = [];
  private pianoShift = 0;
  private standInObjects: { object: Phaser.GameObjects.Text | Phaser.GameObjects.Graphics; system: number }[] = [];
  private spotObjects: { object: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics; system: number }[] = [];
  private runObjects: { object: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics; system: number }[] = [];
  private runValue: string | null = null;
  private againValue: AskedAgain['kind'] | null = null;
  /** Where the sign of a start that is waited for stands, in layout pixels. */
  private startBox: PlaceBox | null = null;
  /** A song's part names over their first bars and its folds (ft_1_36 rule 7); drawn with the marks, kept apart from a section's. */
  private partMarks: PartMarks | null = null;
  private readonly chordTexts: { text: Phaser.GameObjects.Text; system: number }[] = [];
  private readonly partTexts: { text: MarkObject; system: number; value: string; bar?: number }[] = [];
  /** Chips under the page's last line (d312: a section's log as marks by the staff, not a line in the bubble). */
  private chipValues: string[] = [];
  private chipObjects: Phaser.GameObjects.GameObject[] = [];
  /** Hears every page turn (the song map's frame follows the page, ft_1_36 rule 8). */
  onPageShown: ((page: number) => void) | null = null;
  /** The window onto a staff laid out as one strip (`layout.scroll`, ft_0_16 rule 10); null for a staff of pages. */
  private readonly strip: StaffStrip | null;
  /** The lines of a strip that are drawn: those near its window (`drawnLines`); null for a staff of pages. */
  private drawn: DrawnLines | null;
  /** When the strip follows the play (ft_0_16 rule 11). */
  private follow: ScrollFollow = { mode: 'hidden' };
  /** Until when (scene time) a scroll by hand holds the sheet against the playhead. */
  private handHeldUntil = 0;
  /** The bar and line numbers shown while the strip is scrolled by hand (ft_0_16 rule 12), their fade and its timer. */
  private numbersGfx: Phaser.GameObjects.Graphics | null = null;
  private numbersFade: Phaser.Tweens.Tween | null = null;
  private numbersTimer: Phaser.Time.TimerEvent | null = null;
  /** Hears every move of the strip's window (the page buttons dim at its ends). */
  onScrolled: ((y: number) => void) | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly layout: StaffLayout,
    private readonly theme: StaffTheme = DEFAULT_THEME,
    hints: StaffHints = { noteNames: false, fingers: false },
    /** Where the layout's top-left corner sits on the screen. */
    readonly origin: { x: number; y: number } = { x: 0, y: 0 },
    /** The small numbers above bar lines (`core/layout/barNumbers`); none by default. */
    private readonly barNumbers: readonly BarNumber[] = [],
    /** Where the sheet of parchment starts and how wide it is, for a staff moved in from the sides of its area (d119), and how far over the layout it reaches (the exchange's strip); the layout's own area by default. */
    ground?: { x: number; width: number; above?: number },
  ) {
    stavesOf(scene).add(this);
    this.states = layout.notes.map(() => 'pending');
    this.scoreColours = layout.notes.map(() => null);
    this.hints = hints;
    // Creation order is draw order: the sheet, its coloured bars, then the highlight boxes, then the staff lines, notes and playhead on top.
    // A strip's sheet is the window's: as tall as the window, under the lines of its first window, and it stays put.
    this.sheet = addSheet(scene, layout.scroll ? firstWindow(layout) : layout, origin, ground);
    // the window ends where the torn edges begin, so no line scrolls out over the desk
    const { top: edgeTop, bottom: edgeBottom } = this.sheet.edges;
    this.strip = layout.scroll ? new StaffStrip(scene, origin, { x: origin.x, y: origin.y + edgeTop, width: layout.width, height: Math.max(1, layout.scroll.view - edgeTop - edgeBottom) }, scrollRange(layout).max, (y) => this.stripMoved(y)) : null;
    this.drawn = layout.scroll ? drawnLines(layout, 0) : null;
    const layers = {} as Record<StaffLayer, Phaser.GameObjects.Graphics>;
    for (const layer of STAFF_LAYERS) layers[layer] = this.own(scene.add.graphics());
    this.paperBg = layers.paper;
    this.cursorGfx = layers.highlight;
    this.durationGfx = layers.duration;
    this.laneGfx = layers.lane;
    this.blinkGfx = layers.blink;
    this.paper = layers.lines;
    this.stripeGfx = layers.stripes;
    this.notesGfx = layers.notes;
    this.playheadGfx = layers.playhead;
    this.ringGfx = this.own(scene.add.graphics());
    for (const g of [this.paperBg, this.paper, this.cursorGfx, this.durationGfx, this.laneGfx, this.stripeGfx, this.notesGfx, this.blinkGfx, this.playheadGfx, this.ringGfx]) g.setPosition(origin.x, origin.y);
    this.drawStaff();
    const fontSize = `${Math.round(layout.staffSpace * 1.1)}px`;
    // a word that would run into the next mark of its staff is not drawn (core_09.AC15)
    const marked = layout.notes.filter((n) => n.dynamic !== null);
    const fits = wordFits(marked.map((n) => ({ system: n.system, staff: n.staff, column: n.column, word: wordOf(n.dynamic!.text) })), layout.staffSpace);
    let markIndex = 0;
    const style = { fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize, color: theme.hint };
    // the reading helps fade into the paper by the student's own step, the music's own marks never
    const share = HELPER_INK_SHARE[hints.ink ?? 'full'];
    this.helperShare = share;
    const faded = (css: string) => (share === 1 ? css : `#${mixColour(theme.paper, Number.parseInt(css.slice(1), 16), share).toString(16).padStart(6, '0')}`);
    const helpStyle = { ...style, color: faded(theme.hint) };
    // names in a row are what is read there (`nameRow`): bigger, and as dark as the notes' own signs, the fingers beside them too
    const nameStyle = layout.nameSize === undefined ? helpStyle : { ...style, fontSize: `${Math.round(layout.staffSpace * layout.nameSize)}px`, color: faded(theme.chordName) };
    const at = (slot: number) => layout.notes[slot]!;
    // a chord's name stands on a second line under its notes (core_09.AC59), one text per line so each sits on its own line
    this.labels = new LazyTexts((slot) => this.own(scene.add.text(origin.x + at(slot).column, origin.y + at(slot).labelY, at(slot).label.split('\n')[0] ?? '', nameStyle).setOrigin(0.5)));
    this.nameLabels = new LazyTexts((slot) => {
      const name = at(slot).label.split('\n')[1];
      return name === undefined ? null : this.own(scene.add.text(origin.x + at(slot).column, origin.y + at(slot).labelY + LABEL_LINE * layout.staffSpace, name, { ...style, color: faded(theme.chordName) }).setOrigin(0.5));
    });
    // a finger sits beside its head, level with it; the text is set by setHints
    this.fingerTexts = new LazyTexts((slot) => this.own(scene.add.text(origin.x + at(slot).fingerX, origin.y + at(slot).y, '', { ...helpStyle, color: nameStyle.color }).setOrigin(0.5)));
    this.scoreTexts = new LazyTexts((slot) => this.own(scene.add.text(origin.x + at(slot).column, origin.y + at(slot).scoreY, '', { ...style, color: '#1b1b2f' }).setOrigin(0.5).setVisible(false)));
    for (const n of layout.notes) {
      if (n.dynamic) {
        const mark = this.own(scene.add.text(origin.x + n.dynamic.x, origin.y + n.dynamic.y, n.dynamic.text, { ...style, fontStyle: 'bold italic' }).setOrigin(0.5));
        const word = this.own(scene.add.text(origin.x + n.dynamic.x + 1.2 * layout.staffSpace, origin.y + n.dynamic.y, wordOf(n.dynamic.text), { ...style, fontSize: `${Math.round(layout.staffSpace * 0.9)}px` }).setOrigin(0, 0.5));
        this.dynamicTexts.push({ mark, word, system: n.system, note: n.index, fits: fits[markIndex++]! && wordWidth(wordOf(n.dynamic.text), layout.staffSpace) <= (n.dynamic.wordRoom ?? Infinity) });
      }
    }
    for (const w of layout.words ?? []) {
      const look = { fontFamily: STAFF_FONT, fontStyle: w.strong ? 'bold' : 'italic', fontSize: `${Math.round(layout.staffSpace * WORD_SIZE)}px`, color: theme.sectionInk };
      const text = this.own(scene.add.text(origin.x + w.x, origin.y + w.y, w.text, look).setOrigin(0, 0.5));
      this.wordTexts.push({ text: text.setScale(Math.min(1, w.width / text.width)), system: w.system });
    }
    if (layout.chordSymbols) this.drawChordNames([]);
    for (const w of layout.road ?? []) {
      if (w.text === '') continue;
      const look = { fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize: `${Math.round(layout.staffSpace * WORD_SIZE)}px`, color: theme.sectionInk };
      const text = this.own(scene.add.text(origin.x + w.x, origin.y + w.y, w.text, look).setOrigin(0, 0.5));
      this.wordTexts.push({ text: text.setScale(Math.min(1, (w.width - (w.glyph ? ROAD_SIGN_WIDTH * layout.staffSpace : 0)) / text.width)), system: w.system });
    }
    for (const g of layout.graces) {
      const style = { fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize: `${Math.max(8, Math.round(layout.staffSpace * 1.1 * g.scale))}px`, color: faded(theme.hint) };
      this.graceLabels.push(this.own(scene.add.text(origin.x + g.x, origin.y + g.labelY, g.label, style).setOrigin(0.5)));
    }
    // one word per slur, above the half that starts it (a slur across a line break has its word on the first line)
    for (const slur of layout.slurs) {
      if (slur.from === null) continue;
      const word = this.own(scene.add.text(origin.x + slur.label.x, origin.y + slur.label.y, t('staff.legato'), { fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize: `${Math.round(layout.staffSpace * 0.9)}px`, color: theme.hint }).setOrigin(0.5, 1));
      this.slurTexts.push({ text: word, system: slur.system, note: slur.from });
    }
    this.setHints(hints);
    this.drawNotes();
  }

  setHints(hints: StaffHints): void {
    this.hints = hints;
    // a young player's letters stand in the bubbles: the names under the notes would say them twice
    const names = hints.noteNames && this.colourLook?.letters !== true;
    const inSign = this.notesInSigns();
    this.layout.notes.forEach((n, slot) => {
      const shown = this.onPage(n.system) && !inSign.has(n.index);
      this.labels.show(slot, shown && names);
      this.nameLabels.show(slot, shown && names);
      const digit = hints.chordFingers ? n.headFinger : n.finger;
      const finger = shown && hints.fingers && digit !== null;
      this.fingerTexts.show(slot, finger)?.setText(String(digit));
    });
    this.drawShifts();
    this.drawMarkers();
    this.drawTouch();
    this.layout.graces.forEach((g, slot) => this.graceLabels[slot]!.setVisible(this.onPage(g.system) && hints.noteNames && !inSign.has(g.main)));
    for (const d of this.dynamicTexts) {
      const drawn = this.onPage(d.system) && !inSign.has(d.note);
      d.mark.setVisible(drawn);
      d.word.setVisible(drawn && hints.noteNames && d.fits);
    }
    for (const word of this.wordTexts) word.text.setVisible(this.onPage(word.system));
    for (const mark of this.markTexts) mark.text.setVisible(this.onPage(mark.system));
    for (const o of [...this.runObjects, ...this.spotObjects, ...this.standInObjects, ...this.shiftSignObjects]) o.object.setVisible(this.onPage(o.system));
    for (const mark of [...this.partTexts, ...this.chordTexts]) mark.text.setVisible(this.onPage(mark.system));
    if (this.chipValues.length > 0) this.drawChips();
    for (const slur of this.slurTexts) slur.text.setVisible(this.onPage(slur.system) && hints.noteNames && !inSign.has(slur.note));
    for (const v of this.veils) v.image.setVisible(this.onPage(v.system));
    for (const v of this.covers) v.image.setVisible(this.onPage(v.system));
    this.showScoreNumbers();
  }

  /** The score numbers on the lines shown, each in place of its note's finger number; those elsewhere hidden. */
  private showScoreNumbers(): void {
    this.scoreNumbers.forEach((number, slot) => {
      const n = this.layout.notes[slot];
      if (!n) return;
      this.scoreTexts.show(slot, number !== null && this.onPage(n.system))?.setText(number ?? '');
      if (number !== null) this.fingerTexts.show(slot, false);
    });
  }

  /** The bars drawn very faint (`veil`), as inclusive ranges (read by the tests). */
  get faintBars(): readonly { from: number; to: number }[] {
    return this.veiled;
  }

  /**
   * Draw the bars of `ranges` (inclusive) very faint (ft_1_32.AC20): a copy of the sheet, nearly opaque, laid over each run of
   * them on a line. The bar lines that bound the bars played stay in ink, and so do the clef and key signature of a line
   * with a bar played on it (`faintSpans`). With a `loop` inside the bars played (a missed note's,
   * ft_1_32 rule 24) the rest of its bars is faint too, and the run's mark frames the loop alone. Lay it before anything drawn over the staff that must stay clear (the prizes, the markers).
   */
  veil(ranges: readonly { from: number; to: number }[], look: 'faint' | 'dim' = 'faint', loop: LoopSpans | null = null): void {
    for (const v of this.veils) v.image.destroy();
    this.veils = [];
    this.veiled = ranges;
    this.loop = loop;
    const { layout } = this;
    // dimmed (a Tempo run, ft_1_35 rule 15): lightly. Both only from the staff's left end (two staves' brace too), never over
    // the sheet's torn edge and the desk past it
    const alpha = look === 'dim' ? DIM_ALPHA : VEIL_ALPHA;
    for (const s of faintSpans(layout, ranges)) {
      const line = layout.systems[s.system]!;
      this.veilOver(s.system, Math.max(s.left, line.left - (look !== 'dim' && line.staves.length > 1 ? 1.6 : 0.3) * layout.staffSpace), s.right, alpha, this.veils, look === 'dim');
    }
    for (const s of loop?.outside ?? []) this.veilOver(s.system, s.left, s.right, alpha, this.veils, look === 'dim');
  }

  /**
   * First sight's cover (ft_1_49 rule 5): the sheet itself laid over each span (layout x, from `coverSpans`), so the notes
   * under it are gone and the paper looks untouched. None with an empty list. Laid again only when the spans change.
   */
  cover(spans: readonly CoverSpan[]): void {
    const same = spans.length === this.coverNow.length && spans.every((c, i) => c.system === this.coverNow[i]!.system && c.left === this.coverNow[i]!.left && c.right === this.coverNow[i]!.right);
    if (same) return;
    for (const c of this.covers) c.image.destroy();
    this.covers = [];
    this.coverNow = spans;
    for (const c of spans) this.veilOver(c.system, c.left, c.right, 1, this.covers);
  }

  /** The cover's spans now (read by the tests). */
  get coverSpans(): readonly CoverSpan[] {
    return this.coverNow;
  }

  /** One copy of the sheet over line `system` from `left` to `right` (layout x), between the middles of the gaps to its neighbours. */
  private veilOver(system: number, left: number, right: number, alpha = VEIL_ALPHA, into = this.veils, soft = false): void {
    const { layout } = this;
    const sheet = this.sheet.image;
    const fine = sheet.scaleX;
    const before = layout.systems[system - 1];
    const after = layout.systems[system + 1];
    const here = layout.systems[system]!;
    const top = before && before.page === here.page ? (before.bottomLineY + here.topLineY) / 2 : 0;
    const bottom = after && after.page === here.page ? (here.bottomLineY + after.topLineY) / 2 : layout.height;
    const x0 = this.origin.x + left;
    if (this.strip) {
      // the sheet under a strip is only the window's: the strip's lines are veiled by the paper's own colour
      const box = this.own(this.scene.add.graphics());
      // a soft one has round corners, so its edge reads as a dimmed stretch rather than a cut
      if (soft) box.fillStyle(VEIL_PAPER, alpha).fillRoundedRect(x0, this.origin.y + top, right - left, bottom - top, 0.8 * this.layout.staffSpace);
      else box.fillStyle(VEIL_PAPER, alpha).fillRect(x0, this.origin.y + top, right - left, bottom - top);
      into.push({ image: box, system });
      return;
    }
    const crop = { x: Math.floor((x0 - sheet.x) / fine), y: Math.floor((this.origin.y + top - sheet.y) / fine) };
    const image = this.scene.add.image(sheet.x, sheet.y, sheet.texture.key).setOrigin(0, 0).setScale(fine).setAlpha(alpha)
      .setCrop(crop.x, crop.y, Math.ceil((right - left) / fine) + 1, Math.ceil((bottom - top) / fine) + 1);
    image.setVisible(this.onPage(system));
    into.push({ image, system });
  }

  /**
   * Mark a section, or none with null: its bars get a soft background, and its letters sit above the bar line where
   * a bar starts, after the bar number when there is one. The staff keeps its size; only these marks change.
   */
  /**
   * The screen y of the marks over a line's bars (a section's letters, a song's part names): just over the top staff, or
   * over the beat lane's dots when they would stand on them, so the words never sit on the dots; on a line with no room
   * above its dots they stay where they were (`core/layout/markHeight`). `span`: the mark's own left and right on the staff; it also stands over a
   * mistake ring there (`setMarkers`), so neither hides the other. `ink`: the highest ink under the mark, which it clears where there is room.
   */
  private markY(system: number, span?: { left: number; right: number }, ink = Infinity): number {
    const S = this.layout.staffSpace;
    const base = this.layout.systems[system]!.topLineY - 1.95 * S;
    const rings = span === undefined ? [] : this.markers.filter((m) => m.system === system && m.x + MARKER_RING.radius * S > span.left && m.x - MARKER_RING.radius * S < span.right);
    const dots = this.lanes.flatMap((lane) => lane.dots).filter((d) => d.system === system);
    return this.origin.y + S * markHeight({ base: base / S, dots: dots.map((d) => d.y / S), rings: rings.map((m) => m.y / S), ink: ink / S, ceiling: (this.layout.systems[system]!.rowFoot ?? 0) / S });
  }

  /** Each part's name with its tempo at its height over its first bar, clear of the bar's own ink too, as its bracket runs over all of it. */
  private placePartNames(): void {
    for (const { text, bar: index } of this.partTexts) {
      const bar = index === undefined ? undefined : this.layout.bars[index]; // a fold's words stay under the staff
      if (bar) text.setY(this.markY(bar.system, undefined, highestInk(this.layout, bar.system, bar.x, bar.x + bar.width)));
    }
  }

  /** Each section letter at its height, clear of the lane's dots and of the mistake rings beside it; its gold count (`of`) on one line with it. */
  private placeSectionMarks(): void {
    for (const { text, system, of } of this.markTexts) {
      const first = of ?? text;
      const last = this.markTexts.find((m) => m.of === first)?.text ?? text;
      const left = first.x - this.origin.x;
      text.setY(this.markY(system, { left, right: last.x - this.origin.x + last.displayWidth }));
    }
  }

  setSectionMarks(marks: SectionMarks | null): void {
    this.section = marks;
    for (const mark of this.markTexts) mark.text.destroy();
    this.markTexts.length = 0;
    const S = this.layout.staffSpace;
    const used = new Map<number, number>();
    for (const { bar: index, text, goal } of marks?.letters ?? []) {
      const bar = this.layout.bars[index];
      if (!bar) continue;
      const number = this.barNumbers.find((n) => n.index === index);
      const cell = (0.8 * S) / 5;
      const numberWidth = number === undefined ? 0 : String(number.number).length * 4 * cell - cell + 0.4 * S;
      // a second mark on the same bar (A and B of a one-bar section) starts after the first one's whole text, its tempo and lap too
      const x = used.get(index) ?? this.origin.x + bar.x + 0.25 * S + numberWidth;
      // dark brown, a little larger than a fold, its tempo's rise in gold (d312: read at a glance over the bar)
      const label = this.markImage(x, this.markY(bar.system), text, C.brownDark, SECTION_MARK_SIZE, { [MARK.up]: C.goldDark });
      this.markTexts.push({ text: label, system: bar.system, value: goal === undefined ? text : `${text} ${goal}` });
      let end = x + label.displayWidth;
      if (goal !== undefined) {
        // a snippet's goal reached (ft_Y_21 rule 6): its count after the mark, in gold
        const gold = this.markImage(end + 0.5 * S, this.markY(bar.system), goal, C.goldDark, SECTION_MARK_SIZE);
        this.markTexts.push({ text: gold, system: bar.system, value: '', of: label });
        end = gold.x + gold.displayWidth;
      }
      used.set(index, end + 1.1 * S);
    }
    this.placeSectionMarks();
    this.drawRunMark();
    this.drawStaff();
    this.setHints(this.hints);
    this.drawLane(true);
  }

  /**
   * A Tempo run's looped bars (`SectionMarks.run`, ft_1_35 rule 15): a frame round them on each line, and their mark dark on a
   * light pill where `runMarkPlace` puts it, clear of the lane's dots; drawn again when the lanes change.
   */
  private drawRunMark(): void {
    for (const o of this.runObjects) o.object.destroy();
    this.runObjects = [];
    const { again, start } = this.section ?? {};
    const drawn = this.drawRun();
    const sign = again ? this.drawStartSign(again.bar, againShape(again.why), drawn) : null;
    this.againValue = sign && again ? again.why.kind : null;
    this.startBox = start !== undefined ? this.drawStartSign(Math.min(...this.layout.notes.map((n) => n.bar)), countStartShape(start), [...drawn, ...(sign ? [sign] : [])]) : null;
    for (const o of this.runObjects) o.object.setVisible(this.onPage(o.system));
  }

  /** The rings over missed notes (`setMarkers`), as boxes in layout pixels. */
  private ringBoxes(): PlaceBox[] {
    const r = MARKER_RING.radius * this.layout.staffSpace;
    return this.markers.map((m) => ({ left: m.x - r, right: m.x + r, top: m.y - r, bottom: m.y + r }));
  }

  /** A picture on a pill by the first note of `bar` (`SectionMarks.again`, `start`), clear of `drawn`, what the run's marks take already; its box, null with no room. */
  private drawStartSign(bar: number, picture: SharpIcon, drawn: readonly PlaceBox[]): PlaceBox | null {
    const { layout, loop } = this;
    const S = layout.staffSpace;
    const notes = layout.notes.filter((n) => n.bar === bar);
    const system = notes[0]?.system ?? 0;
    const inLoop = loop?.inside.find((s) => s.system === system);
    const from = Math.min(...notes.map((n) => n.column).filter((x) => !inLoop || x > inLoop.left));
    if (!Number.isFinite(from)) return null;
    const place = againPlace(layout, { system, from }, picture.width / picture.height, this.lanes.flatMap((lane) => lane.dots), [...drawn, ...this.ringBoxes()], layout.height);
    if (!place) return null;
    const x = this.origin.x + place.x, y = this.origin.y + place.y;
    const pill = this.pill(x, y, place.w, place.h);
    const image = this.own(new SharpImage(this.scene, x + AGAIN_PLACE.pad * S, y + AGAIN_PLACE.pad * S, picture, new Map(), 1, place.height / picture.height).setDepth(3));
    this.runObjects.push({ object: pill, system }, { object: image, system });
    return { left: place.x, right: place.x + place.w, top: place.y, bottom: place.y + place.h };
  }

  /** A light pill with an ink rim, on which a mark stands. */
  private pill(x: number, y: number, w: number, h: number): Phaser.GameObjects.Graphics {
    const pill = this.own(this.scene.add.graphics().setDepth(2));
    pill.fillStyle(CHIP_PAPER, 1).fillRoundedRect(x, y, w, h, h / 2);
    return pill.lineStyle(Math.max(1, Math.round(this.layout.staffSpace / 8)), STAFF_INK, 1).strokeRoundedRect(x, y, w, h, h / 2);
  }

  /** The run's frame and mark drawn; the boxes they take, in layout pixels. */
  private drawRun(): PlaceBox[] {
    const run = this.section?.run;
    this.runValue = run?.text || null;
    if (!run) return [];
    const drawn: PlaceBox[] = [];
    const { layout } = this;
    const S = layout.staffSpace;
    const ink = Math.max(1, Math.round(S / 8));
    const frame = this.own(this.scene.add.graphics().setDepth(2));
    const framed = this.loop?.inside;
    for (const line of layout.systems) {
      const bars = layout.bars.filter((b) => b.system === line.index && b.index >= run.first && b.index <= run.last);
      const loop = framed?.find((s) => s.system === line.index);
      if (bars.length === 0 || (framed && !loop)) continue;
      const x1 = loop?.left ?? Math.min(...bars.map((b) => b.x)) - 0.2 * S;
      const x2 = loop?.right ?? Math.max(...bars.map((b) => b.x + b.width)) + 0.2 * S;
      const y1 = Math.min(line.topLineY - RUN_FRAME_GAP * S, (loop?.top ?? Infinity) - LOOP_FRAME_GAP * S);
      const y2 = Math.max(line.bottomLineY + RUN_FRAME_GAP * S, (loop?.bottom ?? -Infinity) + LOOP_FRAME_GAP * S);
      frame.lineStyle(ink, STAFF_INK, 0.55).strokeRoundedRect(this.origin.x + x1, this.origin.y + y1, x2 - x1, y2 - y1, 0.5 * S);
      drawn.push({ left: x1, right: x2, top: y1, bottom: y2 });
    }
    const system = layout.bars.find((b) => b.index === run.first)?.system ?? 0;
    this.runObjects.push({ object: frame, system });
    if (run.text === '') return drawn;
    const dots = this.lanes.flatMap((lane) => lane.dots);
    const measure = (size: number) => {
      const zoom = Math.max(1, Math.round((MARK_CAP * S * size) / CAP_HEIGHT));
      const image = renderMarks(drawnText(run.text), C.brownDark, { [MARK.up]: C.goldDark });
      return { w: image.width * zoom, h: image.height * zoom };
    };
    const place = runMarkPlace(layout, dots, run.first, run.last, measure, framed?.find((s) => s.system === system));
    if (!place) return drawn;
    const x = this.origin.x + place.x;
    const y = this.origin.y + place.y;
    const pill = this.pill(x, y, place.w, place.h);
    const label = this.markImage(x + RUN_MARK.padX * S, y + place.h / 2, run.text, C.brownDark, place.size, { [MARK.up]: C.goldDark }).setDepth(3);
    this.runObjects.push({ object: pill, system }, { object: label, system });
    drawn.push({ left: place.x, right: place.x + place.w, top: place.y, bottom: place.y + place.h });
    return drawn;
  }

  /**
   * Mark the counted mistakes of the grind screen (ft_1_67 rule 11), or the stops on the Analyze screen (core_10 rule 5): a column in its stage's colour over each step, edged while
   * its chip is worked on, and a tag with the stage's symbol and the count over a chip's first step (`spotMarks`).
   */
  setSpots(spots: readonly StaffSpot[]): void {
    this.spots = spots;
    this.drawSpots();
  }

  /**
   * Marks the notes the piano has no key for (ft_1_89 rule 7): the octave sign's number, 8 (15 for two), and an arrow the
   * way to its key, on that side of the note, clear of the staff and of the note's name. `octaves` per chart note: 1 an octave higher than written, -1 lower, 0 its own key.
   * `firstOnly`: the whole piece is moved, said once by the clef of each line of music.
   */
  setStandIns(octaves: readonly number[], firstOnly = false): void {
    for (const o of this.standInObjects) o.object.destroy();
    this.standInObjects = [];
    const S = this.layout.staffSpace;
    if (firstOnly) {
      const off = octaves.find((o) => o !== 0) ?? 0;
      // by the clef, over the key and the meter, where print puts what holds for the whole line
      if (off !== 0) for (const c of this.layout.clefs) if (c.staff === 0) this.drawStandIn(c.system, c.x + c.w + STAND_IN.gap * S, this.layout.systems[c.system]!.staves[0]!.topLineY - STAND_IN.clear * S, off);
    } else {
      for (const n of this.layout.notes) {
        const off = octaves[n.index] ?? 0;
        if (off === 0) continue;
        const { topLineY, bottomLineY } = this.layout.systems[n.system]!.staves[n.staff]!;
        const side = off > 0 ? 1 : -1;
        const outside = off > 0 ? Math.max(n.y + STAND_IN.away * S, bottomLineY + STAND_IN.clear * S) : Math.min(n.y - STAND_IN.away * S, topLineY - STAND_IN.clear * S);
        const onName = n.label !== '' && Math.abs(n.labelY - outside) < STAND_IN.name * S;
        const y = onName ? n.labelY + side * STAND_IN.name * S : outside;
        // past the cursor's arrow, which stands under or over the column when the note is awaited
        const { tipY, direction } = this.layout.systems[n.system]!.staves[n.staff]!.arrow, way = direction === 'up' ? 1 : -1;
        const onArrow = way === side && Math.abs(y - (tipY - (way * 0.45) * S)) < (STAND_IN.tag / 2 + 0.5) * S;
        this.drawStandIn(n.system, n.x - STAND_IN.half * S, onArrow ? tipY + way * (STAND_IN.tag / 2 + 0.2) * S : y, off);
      }
    }
    for (const o of this.standInObjects) o.object.setVisible(this.onPage(o.system));
  }

  /** One octave sign in its tag, from `left` on around `y`: an instruction, so never bare as the 8 beside a wrong key is. */
  private drawStandIn(system: number, left: number, y: number, octaves: number): void {
    const { text, tag } = drawOctaveTag(this.scene, this.origin.x + left, this.origin.y + y, octaves, { space: this.layout.staffSpace, ink: this.theme.sectionInk, paper: this.theme.paper, line: this.lineWidth() });
    this.standInObjects.push({ object: this.own(text), system }, { object: this.own(tag), system });
  }

  /**
   * The piano sends every key `semitones` beside its own (ft_1_89 rule 9; 0: it does not): on each line of music a little
   * keyboard and what to do at it, "+2→0", light on dark so it is not taken for the 8 that sends the hand to another key.
   */
  setPianoShift(semitones: number): void {
    this.pianoShift = semitones;
    for (const o of this.shiftSignObjects) o.object.destroy();
    this.shiftSignObjects = [];
    if (semitones === 0) return;
    const S = this.layout.staffSpace;
    const h = STAND_IN.tag * S, pad = 0.3 * S, key = 0.42 * S;
    const paper = Phaser.Display.Color.IntegerToColor(this.theme.paper).rgba;
    const ink = Phaser.Display.Color.HexStringToColor(this.theme.sectionInk).color;
    for (const c of this.layout.clefs) {
      if (c.staff !== 0) continue;
      // from over the clef on, so it ends before the first note's column
      const x0 = this.origin.x + c.x + c.w / 2;
      const cy = this.origin.y + this.layout.systems[c.system]!.staves[0]!.topLineY - (STAND_IN.clear + STAND_IN.over) * S;
      const g = this.own(this.scene.add.graphics());
      const top = cy - h * 0.3, tall = h * 0.6;
      const text = this.own(this.scene.add.text(x0 + 2 * pad + 3 * key, cy, `${shiftMark(semitones)}${MARK.to}0`, { fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize: `${Math.round(S * 1.3)}px`, color: paper }).setOrigin(0, 0.5).setDepth(1));
      g.fillStyle(ink, 1).fillRoundedRect(x0, cy - h / 2, text.x + text.width + pad - x0, h, 0.35 * S);
      g.fillStyle(this.theme.paper, 1).fillRect(x0 + pad, top, 3 * key, tall);
      g.fillStyle(ink, 1);
      for (let i = 1; i < 3; i++) g.fillRect(x0 + pad + i * key - this.lineWidth() / 2, top, this.lineWidth(), tall);
      for (let i = 1; i < 3; i++) g.fillRect(x0 + pad + i * key - key * 0.3, top, key * 0.6, tall * 0.6);
      this.shiftSignObjects.push({ object: g, system: c.system }, { object: text, system: c.system });
    }
    for (const o of this.shiftSignObjects) o.object.setVisible(this.onPage(o.system));
  }

  /** The piano's shift the staff says now, for tests; 0: none. */
  get pianoShiftShown(): number {
    return this.shiftSignObjects.length > 0 ? this.pianoShift : 0;
  }

  /** How many notes are marked as played on another octave's key, for tests. */
  get standInsShown(): number {
    return this.standInObjects.length / 2;
  }

  /** The mistakes marked now, for tests: the stage and count of each tag. */
  get spotsShown(): string[] {
    return this.spotObjects.length > 0 ? this.spots.map((s) => `${s.stage}${missesMark(s.count)}`) : [];
  }

  private drawSpots(): void {
    for (const o of this.spotObjects) o.object.destroy();
    this.spotObjects = [];
    const S = this.layout.staffSpace, h = spotTagHeight(S, this.scene.scale.height, this.spots.some((s) => s.stage === 'stop') ? SPOT_MARK.stopLeast : undefined);
    const places = spotMarks(this.layout, this.spots.map((s) => ({ steps: s.steps, tagWidth: tagWidth(h, s.count) })), { dots: this.lanes.flatMap((lane) => lane.dots), top: this.sheet.edges.top, tagHeight: h });
    this.spots.forEach((spot, i) => {
      const { columns, tag } = places[i]!;
      const colour = PALETTE[tagColour(spot.stage)]!;
      for (const c of columns) {
        const g = this.own(this.scene.add.graphics().setDepth(1));
        g.fillStyle(colour, spot.current ? 0.3 : 0.18).fillRoundedRect(this.origin.x + c.x, this.origin.y + c.y, c.w, c.h, 0.4 * S);
        if (spot.current) g.lineStyle(Math.max(2, S / 6), colour, 1).strokeRoundedRect(this.origin.x + c.x, this.origin.y + c.y, c.w, c.h, 0.4 * S);
        this.spotObjects.push({ object: g, system: c.system });
      }
      if (!tag) return;
      // drawn at the screen's own pixels: the staff is laid out in them
      const image = this.own(new SharpImage(this.scene, this.origin.x + tag.x, this.origin.y + tag.y, tagShape(tag.h, spot.stage, spot.count, spot.current, spot.meter), new Map(), 1).setDepth(3));
      this.spotObjects.push({ object: image, system: tag.system });
    });
    for (const o of this.spotObjects) o.object.setVisible(this.onPage(o.system));
  }

  /**
   * A song's parts (ft_1_36 rule 7), or none with null: each part's name over its first bar in the section ink, after any bar
   * number, and a thin double line at each fold with its words under the staff, where a blank or a part that is off was
   * left out. The staff keeps its size.
   */
  setPartMarks(marks: PartMarks | null): void {
    this.partMarks = marks;
    for (const mark of this.partTexts) mark.text.destroy();
    this.partTexts.length = 0;
    const S = this.layout.staffSpace;
    const name = { fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize: `${Math.round(S * 1.1)}px`, color: this.theme.sectionInk };
    const cell = (0.8 * S) / 5;
    for (const { bar: index, text } of marks?.names ?? []) {
      const bar = this.layout.bars[index];
      if (!bar) continue;
      const number = this.barNumbers.find((n) => n.index === index);
      const numberWidth = number === undefined ? 0 : String(number.number).length * 4 * cell - cell + 0.4 * S;
      const x = this.origin.x + bar.x + 0.25 * S + numberWidth;
      const label = this.own(this.scene.add.text(x, this.markY(bar.system), text, name).setOrigin(0, 0.5));
      this.partTexts.push({ text: label, system: bar.system, value: text, bar: index });
      // the part's own tempo after its name, as printed over a score (rule 7); in the pixel font, which has the note
      for (const tempo of marks?.tempos ?? []) {
        if (tempo.bar === index) this.partTexts.push({ text: this.markImage(x + label.displayWidth + 0.6 * S, this.markY(bar.system), tempo.text, C.brownDark, SECTION_MARK_SIZE), system: bar.system, value: tempo.text, bar: index });
      }
    }
    this.placePartNames();
    for (const at of this.foldsAt()) {
      const y = this.origin.y + this.layout.systems[at.system]!.bottomLineY + 2.2 * S;
      this.partTexts.push({ text: this.markImage(this.origin.x + at.x + 0.3 * S, y, at.text, C.lock, 0.75), system: at.system, value: at.text });
    }
    this.drawStaff();
    this.setHints(this.hints);
    this.drawLane(true);
  }

  /** The names of the song's chords in their row over the staff (ft_1_81 rule 19), each narrowed to the room before the next. */
  setChordLine(chords: readonly PlacedChord[]): void {
    this.drawChordNames(chords);
    this.drawLane(true);
  }

  private drawChordNames(chords: readonly PlacedChord[]): void {
    for (const { text } of this.chordTexts) text.destroy();
    this.chordTexts.length = 0;
    const S = this.layout.staffSpace;
    const size = Math.max(CHORD_SIZE.usual * S, Math.min(CHORD_SIZE.most * S, CHORD_SIZE.least / this.scene.scale.zoom));
    const style = { fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize: `${Math.round(size)}px`, color: this.theme.chordName };
    // the symbols the piece prints stand in the same row, in place of the song's chords as read (core_09.AC104)
    for (const { x, y, room, name, system } of this.layout.chordSymbols ?? chords) {
      const text = this.own(this.scene.add.text(this.origin.x + x, this.origin.y + y, name, style).setOrigin(0, 0.5));
      text.setScale(Math.min(1, room / text.width)).setVisible(this.onPage(system));
      this.chordTexts.push({ text, system });
    }
  }

  /** The chord names over the staff as they read, for tests. */
  get chordLineShown(): string[] {
    return this.chordTexts.map(({ text }) => text.text);
  }

  /**
   * A mark over or under the staff in the pixel font (d312), whose ♩ ↻ ▲ ✗ the staff's font has no glyph for: its letters
   * a whole number of screen pixels each, about the height of the staff's own words (`size` of them), left-centred at x, y.
   */
  private markImage(x: number, y: number, text: string, colour: number, size = 1, accents: Readonly<Record<string, number>> = {}): Phaser.GameObjects.Image {
    const zoom = Math.max(1, Math.round((MARK_CAP * this.layout.staffSpace * size) / CAP_HEIGHT));
    return this.own(new PixelImage(this.scene, x, y, renderMarks(drawnText(text), colour, accents)).setOrigin(0, 0.5).setScale(zoom));
  }

  /** Why the run is asked again, as the staff shows it now (ft_1_32 rule 22), for tests. */
  get againShown(): AskedAgain['kind'] | null {
    return this.againValue;
  }

  /** The beats on the sign of a start that is waited for, null when none is drawn. */
  get startShown(): number | null {
    return this.startBox ? this.section?.start ?? null : null;
  }

  /** The marks over the bars as they read, for tests: "A ♩70 ↻1", "B". */
  get sectionMarksShown(): string[] {
    return [...this.markTexts.map((m) => m.value), ...(this.runValue === null ? [] : [this.runValue])].filter((v) => v !== '');
  }

  /** The words and marks of a song's parts as they read, for tests. */
  get partMarksShown(): string[] {
    return this.partTexts.map((m) => m.value);
  }

  /**
   * Show marks as chips in a row under the page's last line, ending at its last bar line (a section's log when the
   * piece is whole again: "↻4", "✓2", "♩60→66"), or take them away with null: each on a paper plate edged in ink, as
   * large as a section's mark, the ✓ green and a rise gold.
   */
  setChips(values: readonly string[] | null): void {
    this.chipValues = values ? [...values] : [];
    this.drawChips();
  }

  /** The chips shown, for tests. */
  get chipsShown(): string[] {
    return this.chipObjects.length > 0 ? [...this.chipValues] : [];
  }

  private drawChips(): void {
    for (const o of this.chipObjects) o.destroy();
    this.chipObjects = [];
    // on a strip, under the last line in its window
    const strip = this.strip;
    const onPage = this.layout.systems.map((_, i) => i).filter((i) => (strip ? lineInSight(this.layout, strip.goal, i) : this.onPage(i)));
    if (this.chipValues.length === 0 || onPage.length === 0) return;
    const S = this.layout.staffSpace;
    const pad = 0.3 * S;
    const gap = 0.4 * S;
    const images = this.chipValues.map((value) => this.markImage(0, 0, value, C.ink, SECTION_MARK_SIZE, { [MARK.right]: C.leafDark, [MARK.up]: C.goldDark }));
    const w = images.reduce((sum, image) => sum + image.displayWidth + 2 * pad, 0) + gap * (images.length - 1);
    const h = Math.max(...images.map((image) => image.displayHeight)) + 2 * pad;
    // in the row under the page's last line, ending at its last bar line, clear of its notes (as a pass's score is)
    const place = rowUnderSystem(this.layout, onPage[onPage.length - 1]!, { w: Math.ceil(w), h: Math.ceil(h) });
    const y = this.origin.y + place.y + h / 2;
    const plates = this.own(this.scene.add.graphics().setDepth(2));
    let x = this.origin.x + place.x;
    for (const image of images) {
      const plate = { x, y: y - h / 2, w: image.displayWidth + 2 * pad, h };
      plates.fillStyle(CHIP_PAPER, 1).fillRoundedRect(plate.x, plate.y, plate.w, plate.h, pad);
      plates.lineStyle(Math.max(1, Math.round(S / 10)), STAFF_INK, 1).strokeRoundedRect(plate.x, plate.y, plate.w, plate.h, pad);
      image.setPosition(x + pad, y).setDepth(3);
      x += plate.w + gap;
    }
    this.chipObjects = [plates, ...images];
  }


  /**
   * A song's folds (ft_1_36 rule 7): a zigzag in the fold grey through the staff, like a page folded under, so it is never
   * read as a bar line or a repeat sign.
   */
  private drawFolds(): void {
    const g = this.paper;
    const S = this.layout.staffSpace;
    for (const at of this.foldsAt()) {
      if (!this.onPage(at.system)) continue;
      const system = this.layout.systems[at.system]!;
      g.lineStyle(this.lineWidth() * 1.5, this.theme.foldInk, 1);
      const top = system.topLineY - S;
      const steps = Math.max(2, Math.round((system.bottomLineY + S - top) / (0.6 * S)));
      const step = (system.bottomLineY + S - top) / steps;
      for (let i = 0; i < steps; i++) g.lineBetween(at.x + (i % 2 === 0 ? -0.3 : 0.3) * S, top + i * step, at.x + (i % 2 === 0 ? 0.3 : -0.3) * S, top + (i + 1) * step);
    }
    g.lineStyle(this.lineWidth(), this.theme.ink, 1);
  }

  /** The bracket of each part's name over its first bar (ft_1_36 rule 7): from the bar line round the words to the bar's end. */
  private drawPartBrackets(): void {
    const S = this.layout.staffSpace;
    const g = this.paper.lineStyle(this.lineWidth(), Phaser.Display.Color.HexStringToColor(this.theme.sectionInk).color, 1);
    const ends = new Map<number, { y: number; end: number }>();
    for (const { text, bar } of this.partTexts) {
      if (bar !== undefined) ends.set(bar, { y: text.y - this.origin.y, end: Math.max(ends.get(bar)?.end ?? 0, text.x - this.origin.x + text.displayWidth) });
    }
    for (const [index, words] of ends) {
      const bar = this.layout.bars[index]!;
      if (!this.onPage(bar.system)) continue;
      for (const l of partBracket(bar, words, S)) g.lineBetween(l.x1, l.y1, l.x2, l.y2);
    }
    g.lineStyle(this.lineWidth(), this.theme.ink, 1);
  }

  /** The page that shows bar `index` (0-based), or null for a bar past the staff. */
  pageOfBar(index: number): number | null {
    const bar = this.layout.bars[index];
    return bar ? this.layout.systems[bar.system]!.page : null;
  }

  /** The bars (0-based, first and last) in sight: on a strip those of the lines wholly in its window (or going to be), else the page's. */
  barsShown(): { first: number; last: number } | null {
    if (!this.strip) return this.barsOnPage(this.page);
    const goal = this.strip.goal;
    const on = this.layout.bars.flatMap((b, i) => (lineInSight(this.layout, goal, b.system) ? [i] : []));
    return on.length === 0 ? null : { first: on[0]!, last: on[on.length - 1]! };
  }

  /** Bring bar `index` into sight: a strip glides its line to the top of the window, a staff of pages turns to its page. */
  showBar(index: number): void {
    const bar = this.layout.bars[index];
    if (!bar) return;
    if (this.strip) this.strip.glideTo(lineTop(this.layout, bar.system));
    else this.showPage(this.layout.systems[bar.system]!.page);
  }

  /** The bars (0-based, first and last) on page `page`. */
  barsOnPage(page: number): { first: number; last: number } | null {
    const on = this.layout.bars.flatMap((b, i) => (this.layout.systems[b.system]!.page === page ? [i] : []));
    return on.length === 0 ? null : { first: on[0]!, last: on[on.length - 1]! };
  }

  /** A part's name over bar `index` flashes twice, so the eye finds where the song map turned to (ft_1_36 rule 8). */
  flashPart(index: number): void {
    const texts = this.partTexts.filter((p) => p.bar === index).map((p) => p.text);
    if (texts.length === 0) return;
    this.scene.tweens.killTweensOf(texts);
    this.scene.tweens.add({ targets: texts, alpha: { from: 1, to: 0.15 }, duration: 180, yoyo: true, repeat: 1 });
  }

  /** Where each fold stands: at the start of the bar it comes before, or at the end of the last bar. */
  private foldsAt(): { x: number; system: number; text: string }[] {
    const bars = this.layout.bars;
    return (this.partMarks?.folds ?? []).flatMap(({ beforeBar, text }) => {
      const bar = bars[beforeBar];
      if (bar) return [{ x: bar.x, system: bar.system, text }];
      const last = bars[bars.length - 1];
      return last ? [{ x: last.x + last.width, system: last.system, text }] : [];
    });
  }

  /**
   * Arrows where the hand moves along the keyboard (ft_1_30.AC10), by chart note index: right for up the keyboard, left for
   * down. Drawn above the staff over the note, in the hint grey, and shown only with the finger numbers, over a note or
   * chord whose finger number is shown (a written finger), so it never points at a hand place the student cannot see; an
   * empty map clears them.
   */
  setHandShifts(shifts: ReadonlyMap<number, 'up' | 'down'>): void {
    this.shifts = shiftPlaces(this.layout, shifts);
    if (!this.shiftGfx) this.shiftGfx = this.own(this.scene.add.graphics().setPosition(this.origin.x, this.origin.y));
    this.drawShifts();
  }

  /**
   * Mistake markers (ft_1_32.AC5): for each chart note index, its shade (above 0) from `mistakeMarkers`. A small circle over
   * the note, above the staff when the note is inside it, from light red at the threshold to full red.
   */
  setMarkers(shades: ReadonlyMap<number, number>): void {
    const S = this.layout.staffSpace;
    const seen = new Set<number>();
    this.markers = [];
    for (const n of this.layout.notes) {
      const shade = shades.get(n.index);
      if (shade === undefined || shade <= 0 || seen.has(n.index)) continue;
      seen.add(n.index);
      const { staves, chords } = this.layout.systems[n.system]!;
      this.markers.push({ note: n.index, x: n.column, y: markerRingY(staves[n.staff]!.topLineY, n.y, S, n.staff === 0 && chords !== undefined), shade: Math.min(1, shade), system: n.system });
    }
    this.placeSectionMarks();
    if (!this.markerGfx) this.markerGfx = this.own(this.scene.add.graphics().setPosition(this.origin.x, this.origin.y));
    this.drawMarkers();
  }

  /** The touch marks (ft_1_60 rules 3 and 5, `core/layout/touchMarks`): a hold bar over each note; empty marks clear them. */
  setTouchMarks(marks: readonly TouchMark[]): void {
    this.touchMarks = marks;
    if (!this.touchGfx) this.touchGfx = this.own(this.scene.add.graphics().setPosition(this.origin.x, this.origin.y));
    this.drawTouch();
  }

  /** Each judged note's head in its bar's colour (ft_1_60 rule 3, the trainer): the note and its bar say the same thing. */
  tintByTouch(marks: readonly TouchMark[]): void {
    const verdicts = new Map(marks.map((m) => [m.note, m.verdict]));
    this.layout.notes.forEach((n, slot) => {
      const verdict = verdicts.get(n.index) ?? null;
      this.scoreColours[slot] = verdict === null ? null : TOUCH_COLOURS[verdict];
    });
    this.drawNotes();
  }

  /** The touch marks on the page shown (for tests). */
  get touchMarksShown(): readonly TouchMark[] {
    return this.touchMarks.filter((m) => this.onPage(m.system));
  }

  /** Each bar: the asked band in light green, the part held green when right, orange too short, blue too long; the outline in ink. */
  private drawTouch(): void {
    const g = this.touchGfx;
    if (!g) return;
    g.clear();
    const line = Math.max(1, Math.round(this.layout.staffSpace / 8));
    for (const m of this.touchMarks) {
      if (!this.onPage(m.system)) continue;
      g.fillStyle(TOUCH_COLOURS.band, 1);
      g.fillRect(m.x + m.band.from * m.width, m.y, (m.band.to - m.band.from) * m.width, m.height);
      const colour = m.verdict === null ? null : TOUCH_COLOURS[m.verdict];
      if (m.held !== null && colour !== null) {
        // a very short hold still shows: at least half a staff space of fill, so a quick tap is never an empty bar
        g.fillStyle(colour, 1);
        g.fillRect(m.x, m.y + m.height / 4, Math.max(m.held * m.width, this.layout.staffSpace / 2), m.height / 2);
      }
      // a key still down (rule 7): the bar fills as it is held, dark before the band, green in it, blue past it
      if (m.live !== null) {
        g.fillStyle(m.live > m.band.to ? TOUCH_COLOURS.long : m.live >= m.band.from ? TOUCH_COLOURS.right : TOUCH_COLOURS.filling, 1);
        g.fillRect(m.x, m.y + m.height / 4, Math.min(1, m.live) * m.width, m.height / 2);
      }
      // where the key should come up (rule 7): a tick through the bar, standing over and under it, until the note is judged
      if (m.target !== null && m.held === null && !m.unjudged) {
        g.fillStyle(TOUCH_COLOURS.target, 1);
        g.fillRect(m.x + m.target * m.width - line, m.y - m.height / 3, 2 * line, m.height * (5 / 3));
      }
      // played but not judged (a pause to read, or the next key too soon): a grey line through the bar
      if (m.unjudged) {
        g.fillStyle(TOUCH_COLOURS.unjudged, 1);
        g.fillRect(m.x, m.y + m.height / 2 - line, m.width, 2 * line);
      }
      // a judged bar's frame takes its verdict's colour, so a wrong touch shows even where its fill is small
      g.lineStyle(colour === null ? line : 2 * line, colour ?? STAFF_INK, 1);
      g.strokeRect(m.x, m.y, m.width, m.height);
      // a sign by the bar's end that does not rest on colour (d312): a triangle pointing back for a key let go too early,
      // forward for one held too long. AX-3 provisional.
      if (colour !== null && (m.verdict === 'short' || m.verdict === 'long')) {
        const half = m.height / 3;
        const cy = m.y + m.height / 2;
        const base = m.x + m.width + half / 2;
        g.fillStyle(colour, 1);
        if (m.verdict === 'short') g.fillTriangle(base, cy - half, base, cy + half, base - half, cy);
        else g.fillTriangle(base, cy - half, base, cy + half, base + half, cy);
      }
    }
  }

  /** After a Pulse run, a red bar under each uneven bar of the piece (ft_1_64 rule 12); an empty list takes them away. */
  setUnevenBars(bars: readonly number[], wrong: readonly number[] = []): void {
    this.uneven = unevenBarMarks(this.layout, bars);
    this.wrongKey = unevenBarMarks(this.layout, wrong);
    if (!this.markerGfx) this.markerGfx = this.own(this.scene.add.graphics().setPosition(this.origin.x, this.origin.y));
    this.drawMarkers();
  }
  private uneven: ReturnType<typeof unevenBarMarks> = [];
  /** The bars of them with a wrong key in them: a cross as well, so a run lost to a key looks unlike one lost to the beat. */
  private wrongKey: ReturnType<typeof unevenBarMarks> = [];

  /** The uneven bars marked on the page shown (for tests). */
  get unevenShown(): number {
    return this.uneven.filter((u) => this.onPage(u.system)).length;
  }

  /** The mistake markers drawn on the page shown (for tests). */
  get markersShown(): number {
    return this.markersDrawn.length;
  }

  /** Round each mistake marker in sight, in screen pixels (the help lights them, ft_1_97). */
  get markerAreas(): PlaceBox[] {
    const r = MARKER_RING.radius * this.layout.staffSpace;
    return this.markersDrawn.flatMap((m) => this.inSight({ left: m.x - r, right: m.x + r, top: m.y - r, bottom: m.y + r }) ?? []);
  }

  /** Round the sign that any key starts the count, in screen pixels; null while it is not in sight. */
  get startArea(): PlaceBox | null {
    return this.startBox && this.onPage(Math.min(...this.layout.notes.map((n) => n.system))) ? this.inSight(this.startBox) : null;
  }

  /** A box of the layout in screen pixels, where the sheet is scrolled to now; null when its middle is out of the window. */
  private inSight({ left, right, top, bottom }: PlaceBox): PlaceBox | null {
    const { layout, origin } = this, from = this.scrollY, middle = (top + bottom) / 2;
    if (middle < from || middle > from + (layout.scroll?.view ?? layout.height)) return null;
    return { left: origin.x + left, right: origin.x + right, top: origin.y - from + top, bottom: origin.y - from + bottom };
  }

  /** A ring per marker on the page shown, its red as deep as its shade. */
  private drawMarkers(): void {
    const g = this.markerGfx;
    this.markersDrawn = [];
    if (!g) return;
    g.clear();
    const S = this.layout.staffSpace;
    // a note played right in this run has no ring any more: green under a red ring said both
    const right = new Set(this.layout.notes.filter((_, slot) => this.states[slot] === 'correct').map((n) => n.index));
    this.markersDrawn = this.markers.filter((m) => this.onPage(m.system) && !right.has(m.note));
    for (const m of this.markersDrawn) {
      g.lineStyle(Math.max(1.5, 0.28 * S), markerColour(m.shade), 1);
      g.strokeCircle(m.x, m.y, MARKER_RING.radius * S);
    }
    g.fillStyle(SCORE_COLOURS.missed, 1);
    for (const u of this.uneven) {
      if (!this.onPage(u.system)) continue;
      // a bracket under the bar, its ends turned up toward the staff
      g.fillRect(u.x, u.y, u.width, u.height);
      g.fillRect(u.x, u.y - u.rise, u.height, u.rise + u.height);
      g.fillRect(u.x + u.width - u.height, u.y - u.rise, u.height, u.rise + u.height);
    }
    // a wrong key in the bar (d312): a cross under the bracket's middle. AX-3 provisional.
    g.lineStyle(Math.max(1.5, 0.3 * this.layout.staffSpace), SCORE_COLOURS.missed, 1);
    for (const u of this.wrongKey) {
      if (!this.onPage(u.system)) continue;
      const half = 0.4 * this.layout.staffSpace;
      const cx = u.x + u.width / 2;
      const cy = u.y + u.height + half * 1.6;
      g.lineBetween(cx - half, cy - half, cx + half, cy + half);
      g.lineBetween(cx - half, cy + half, cx + half, cy - half);
    }
  }

  /** The hand-shift arrows drawn on the page shown (for tests): how many point up the keyboard and how many down. */
  get handShiftsShown(): { up: number; down: number } {
    return { ...this.shiftsDrawn };
  }

  /** A chunky arrow per shift on the page shown: a shaft and a head, about two staff spaces long. */
  private drawShifts(): void {
    const g = this.shiftGfx;
    this.shiftsDrawn = { up: 0, down: 0 };
    if (!g) return;
    g.clear();
    if (!this.hints.fingers) return;
    const S = this.layout.staffSpace;
    const colour = Phaser.Display.Color.HexStringToColor(this.theme.hint).color;
    g.fillStyle(colour, 1);
    // the notes and chords that show a finger number, by where they stand
    const where = (n: { system: number; staff: number; x: number }) => `${n.system}:${n.staff}:${n.x}`;
    const inSign = this.notesInSigns();
    const fingered = new Set(this.layout.notes.filter((n) => !inSign.has(n.index) && (this.hints.chordFingers ? n.headFinger : n.finger) !== null).map((n) => where({ ...n, x: n.column })));
    for (const shift of this.shifts) {
      if (!this.onPage(shift.system) || !fingered.has(where({ ...shift, x: shift.column }))) continue;
      const d = shift.direction === 'up' ? 1 : -1;
      const half = SHIFT_ARROW.half * S;
      const head = 0.6 * S;
      // the shaft, then the head at the end it points to
      g.fillRect(d > 0 ? shift.x - half : shift.x - half + head, shift.y - 0.15 * S, 2 * half - head, 0.3 * S);
      const tip = shift.x + d * half;
      g.fillTriangle(tip, shift.y, tip - d * head, shift.y - SHIFT_ARROW.tall * S, tip - d * head, shift.y + SHIFT_ARROW.tall * S);
      this.shiftsDrawn[shift.direction]++;
    }
  }

  /** Show the note duration helper's marks (`core/layout/durationHelp`, ft_1_11); empty marks clear it. */
  setDurationMarks(marks: DurationMarks): void {
    this.durationMarks = marks;
    this.drawDuration();
  }

  /** How many marks of the duration helper are on the page shown (for tests). */
  get durationMarksShown(): { bands: number; ghosts: number } {
    return { bands: this.durationMarks.bands.filter((b) => this.onPage(b.system)).length, ghosts: this.durationMarks.ghosts.filter((g) => this.onPage(g.system)).length };
  }

  /** The beat lanes (`laneDots`, each with its look) and the drawn chart's ticks a quarter; none hides them. */
  setLanes(lanes: readonly { dots: readonly LaneDot[]; look: LaneLook }[], ppq: number): void {
    this.lanes = lanes;
    this.lanePpq = ppq;
    // a note stands over its dot: the heads at the dot's column on its line
    const seen = new Set<string>(), inSign = this.notesInSigns();
    this.blinkHeads = [];
    for (const { dots, look } of lanes) {
      if (!look.blink) continue;
      for (const d of dots) {
        const key = `${d.system}:${d.tick}`;
        if (!d.note || seen.has(key)) continue;
        seen.add(key);
        const heads = this.layout.notes.filter((n) => !inSign.has(n.index) && n.system === d.system && Math.abs(n.column - d.x) < 0.5).map((n) => ({ x: n.x, y: n.y, rx: n.headRx, ry: n.headRy }));
        if (heads.length > 0) this.blinkHeads.push({ tick: d.tick, system: d.system, reach: look.wave.reach, follow: look.follow, heads });
      }
    }
    this.drawLane(true);
    // the marks over the bars keep clear of the dots
    this.placeSectionMarks();
    this.placePartNames();
    if (this.partMarks) this.drawStaff();
    this.drawRunMark();
    this.drawSpots();
  }

  /**
   * Where the lanes' wave is (a tick of the chart drawn; null for none) and the colour of each key played against the
   * student's pace, by its tick (core_13.AC5). Repainted only when what it shows changed.
   */
  moveLane(wave: number | null, marks: ReadonlyMap<number, LaneMark>, clickWave?: number | null): void {
    this.laneWave = wave;
    this.clickWave = clickWave;
    this.laneMarks = marks;
    this.drawLane(false);
  }

  /**
   * The two other helpers of the beat (core_13 rules 3 and 5): the line where it stands now (null hides it), and how brightly
   * the frame of its line of music shines (null: not lit). Drawn with the lanes, under the staff lines and the notes.
   */
  setBeatHelp(line: Playhead | null, flash: { system: number; light: number } | null): void {
    this.beatLineAt = line;
    this.beatFlash = flash && flash.light > 0 ? flash : null;
    this.drawLane(false);
  }
  private beatLineAt: Playhead | null = null;
  private beatFlash: { system: number; light: number } | null = null;

  /** Where the line stands on the page shown and how brightly the frame shines (end-to-end tests). */
  beatHelpShown(): { line: number | null; system: number | null; flash: number } {
    const line = this.beatLineAt && this.onPage(this.beatLineAt.system) ? this.beatLineAt : null;
    return { line: line?.x ?? null, system: line?.system ?? null, flash: this.beatFlash && this.onPage(this.beatFlash.system) ? this.beatFlash.light : 0 };
  }

  private drawBeatHelp(g: Phaser.GameObjects.Graphics): void {
    const S = this.layout.staffSpace;
    const { beatFlash: flash, beatLineAt: line } = this;
    if (flash && this.onPage(flash.system)) {
      const frame = frameOf(this.layout, flash.system);
      g.lineStyle(Math.max(2, BEAT_FLASH.width * S), BEAT_FLASH.colour, BEAT_FLASH.alpha * flash.light).strokeRoundedRect(frame.x, frame.y, frame.w, frame.h, BEAT_FLASH.corner * S);
    }
    if (line && this.onPage(line.system)) g.lineStyle(Math.max(1.5, BEAT_LINE.width * S), BEAT_LINE.colour, BEAT_LINE.alpha).lineBetween(line.x, line.y1, line.x, line.y2);
  }

  /** How many lane dots this page shows, how many the wave lifts now and how many keys are coloured (end-to-end tests). */
  laneShown(): { lanes: number; dots: number; lifted: number; coloured: number; blinking: number } {
    const here = this.lanes.flatMap((lane) => lane.dots.filter((d) => this.onPage(d.system) && dotLook(d, lane.look).strength > 0).map((d) => ({ d, look: lane.look })));
    return {
      lanes: this.lanes.length,
      dots: here.length,
      lifted: here.filter(({ d, look }) => this.liftOf(d, look) > 0).length,
      coloured: here.filter(({ d }) => this.markOf(d) !== undefined).length,
      blinking: this.blinkHeads.filter((b) => this.onPage(b.system) && laneLift(b.tick, this.waveFor(b.follow), this.lanePpq, b.reach) > 0).reduce((n, b) => n + b.heads.length, 0),
    };
  }

  /** A played key's colour on its dot (core_13.AC5): on every dot that stands under a note, also one drawn as its beat. */
  private markOf(dot: LaneDot): LaneMark | undefined {
    // over coloured notes a red or green dot would name a note: a young player's lane stays grey, but with the teacher's marks (ft_1_61 rule 10)
    if (this.colourLook && !this.colourLook.marks) return undefined;
    return dot.note ? this.laneMarks.get(dot.tick) : undefined;
  }

  private liftOf(dot: LaneDot, look: LaneLook): number {
    return laneLift(dot.tick, this.waveFor(look.follow), this.lanePpq, look.wave.reach);
  }

  /** The wave a lane follows: the click's when it follows the click and one is given, else the student's (core_13.AC9). */
  private waveFor(follow: LaneLook['follow']): number | null {
    return follow === 'click' && this.clickWave !== undefined ? this.clickWave : this.laneWave;
  }

  /**
   * The lanes: faint ghost dots, a beat dot a little bigger and darker, the bar's first bigger still, a note's dot under its
   * column, each as strong as its lane's look sets it; the wave lifts each dot it passes by the lane's wave height, the beat
   * and note dots most (`AX-3 provisional:` sizes and shades).
   */
  private drawLane(force: boolean): void {
    const round = (w: number | null | undefined) => (w === null || w === undefined ? '' : Math.round(w));
    const shows = `${this.page}|${round(this.laneWave)}|${round(this.clickWave)}|${this.laneMarks.size}|${this.beatLineAt ? `${this.beatLineAt.system}:${this.beatLineAt.x.toFixed(1)}` : ''}|${this.beatFlash ? `${this.beatFlash.system}:${this.beatFlash.light.toFixed(2)}` : ''}`;
    if (!force && shows === this.laneDrawn) return;
    this.laneDrawn = shows;
    const g = this.laneGfx;
    g.clear();
    this.drawBeatHelp(g);
    const S = this.layout.staffSpace;
    // the words over a bar (a section's A with its tempo and lap, B, a part's name) sit on the lane's row: no dot under them
    const words = [...this.markTexts, ...this.partTexts, ...this.chordTexts].map(({ text, system }) => ({ system, x1: text.x - this.origin.x - 0.2 * S, x2: text.x - this.origin.x + text.displayWidth + 0.2 * S, y1: text.y - this.origin.y - text.displayHeight / 2, y2: text.y - this.origin.y + text.displayHeight / 2 }));
    const underWords = (dot: { system: number; x: number; y: number }) => words.some((w) => w.system === dot.system && dot.x >= w.x1 && dot.x <= w.x2 && dot.y >= w.y1 && dot.y <= w.y2);
    for (const { dots, look } of this.lanes) {
      for (const dot of dots) {
        if (!this.onPage(dot.system) || underWords(dot)) continue;
        const { role, strength } = dotLook(dot, look);
        if (strength <= 0) continue;
        const lift = this.liftOf(dot, look);
        const mark = this.markOf(dot);
        const size = role === 'downbeat' ? 0.3 : role === 'group' ? 0.26 : role === 'ghost' ? 0.09 : 0.22;
                const alpha = mark ? 1 : (role === 'downbeat' || role === 'group' ? 0.55 : role === 'ghost' ? 0.22 : 0.4) * strength;
        g.fillStyle(mark ? paceColour(mark) : this.theme.ink, Math.min(1, alpha + lift * 0.4 * strength));
        const r = size * S * (1 + 0.35 * lift);
        const y = liftedY(dot.y, lift * (role === 'ghost' ? 0.55 : 1) * look.wave.height * S, r, this.sheet.edges.top);
        g.fillCircle(dot.x, y, r);
        // yellow and orange are pale on the parchment: a thin rim holds the dot's edge
        if (mark && mark.side !== 'even') g.lineStyle(Math.max(1, 0.04 * S), this.theme.ink, 0.6).strokeCircle(dot.x, y, r);
        // a Pulse run's key early or late: its short arrow beside the dot (ft_1_64 rule 12)
        const arrow = mark ? laneArrow(mark, dot.x, y, Math.max(r, 0.25 * S)) : null;
        if (arrow) g.fillTriangle(arrow[0]!.x, arrow[0]!.y, arrow[1]!.x, arrow[1]!.y, arrow[2]!.x, arrow[2]!.y);
      }
    }
    // a blinking lane lights each head the wave passes, most at the crest (`AX-3 provisional:` the colour and strength)
    const b = this.blinkGfx;
    b.clear();
    for (const blink of this.blinkHeads) {
      if (!this.onPage(blink.system)) continue;
      const lift = laneLift(blink.tick, this.waveFor(blink.follow), this.lanePpq, blink.reach);
      if (lift <= 0) continue;
      b.fillStyle(LANE_BLINK, 0.85 * lift);
      for (const h of blink.heads) b.fillEllipse(h.x, h.y, h.rx * 2.3, h.ry * 2.3);
    }
  }

  /** The band and the ghost heads, in the cursor's blue and faint, so they read as help and not as notes to play. */
  private drawDuration(): void {
    const g = this.durationGfx;
    g.clear();
    for (const b of this.durationMarks.bands) if (this.onPage(b.system)) g.fillStyle(DURATION_BLUE, DURATION_BAND_ALPHA).fillRect(b.x1, b.y1, b.x2 - b.x1, b.y2 - b.y1);
    for (const h of this.durationMarks.ghosts) if (this.onPage(h.system)) g.fillStyle(DURATION_GHOST, DURATION_GHOST_ALPHA).fillEllipse(h.x, h.y, h.rx * 2, h.ry * 2);
  }

  /** The page on screen. */
  get currentPage(): number {
    return this.page;
  }

  /** Show another page of lines (a no-op for a layout with one page, or the page already shown); `fade` for a page turn. */
  showPage(page: number, fade = true): void {
    const target = Math.max(0, Math.min(this.layout.pageCount - 1, page));
    if (target === this.page) return;
    this.page = target;
    this.onPageShown?.(target);
    this.drawStaff();
    this.drawDuration();
    this.drawLane(true);
    this.setHints(this.hints);
    this.drawNotes();
    this.drawPlayhead();
    if (!fade) return;
    const targets = [this.paperBg, this.paper, this.cursorGfx, this.durationGfx, this.laneGfx, this.stripeGfx, this.notesGfx, this.playheadGfx, ...this.labels.made(), ...this.nameLabels.made(), ...this.graceLabels, ...this.fingerTexts.made(), ...(this.shiftGfx ? [this.shiftGfx] : []), ...(this.markerGfx ? [this.markerGfx] : []), ...(this.touchGfx ? [this.touchGfx] : []), ...this.scoreTexts.made(), ...this.markTexts.map((m) => m.text), ...[...this.partTexts, ...this.chordTexts].map((m) => m.text), ...this.dynamicTexts.flatMap((d) => [d.mark, d.word]), ...this.slurTexts.map((s) => s.text), ...this.wordTexts.map((w) => w.text), ...this.bubbleLetters.filter((l) => l !== null)];
    this.scene.tweens.killTweensOf(targets);
    this.scene.tweens.add({ targets, alpha: { from: 0.2, to: 1 }, duration: PAGE_FADE_MS });
  }

  setNoteState(noteIndex: number, state: NoteState): void {
    const slot = this.layout.notes.findIndex((n) => n.index === noteIndex);
    if (slot < 0) return;
    this.states[slot] = state;
    this.drawNotes();
    if (this.markers.length > 0) this.drawMarkers();
  }

  /**
   * Show play progress from the judge: `progress` is indexed by chart note, `cursorNotes` are the notes awaited now
   * (one per hand in a two-hand step; each is highlighted on its own staff). `retried` marks, by chart note, the notes
   * right only after a wrong key: they keep their own colour.
   */
  applyProgress(progress: readonly NoteProgress[], cursorNotes: NoteSelection, retried?: readonly boolean[]): void {
    this.layout.notes.forEach((n, slot) => {
      this.states[slot] = progress[n.index] !== 'correct' ? 'pending' : retried?.[n.index] === true ? 'retried' : 'correct';
    });
    this.cursors = toSet(cursorNotes);
    this.followCursor();
    this.drawNotes();
    if (this.markers.length > 0) this.drawMarkers();
  }

  /**
   * Briefly show notes in the wrong colour (null clears them): a bar missed, or a note the editor refuses. The scene decides how
   * long. A note still waited for never takes it: the wrong key itself is shown (`setPlayed`, d384).
   */
  flashWrong(noteIndexes: NoteSelection): void {
    this.wrong = toSet(noteIndexes);
    this.drawNotes();
  }

  /** Highlight the notes the player should play next, or clear with null. */
  setCursor(noteIndexes: NoteSelection): void {
    this.cursors = toSet(noteIndexes);
    this.followCursor();
    this.drawNotes();
  }

  /**
   * Tempo mode: show each note's timing the way the player chose. `timings` and `progress` come from the play state; with the
   * view 'off' nothing is coloured, with 'colour' played and missed notes take the score colour, with 'number' the score
   * is written over the note as well. `retried` as in `applyProgress`.
   */
  applyTimings(progress: readonly NoteProgress[], timings: readonly (NoteTiming | null)[] | undefined, view: PlaySettings['scoreView'], retried?: readonly boolean[]): void {
    this.layout.notes.forEach((n, slot) => {
      const missed = progress[n.index] === 'missed';
      const timing = timings?.[n.index] ?? null;
      this.scoreColours[slot] = view === 'off' ? null : scoreColour(timing, missed, undefined, retried?.[n.index] === true);
      this.beatSides[slot] = view === 'off' ? null : beatSide(timing, missed);
      this.scoreNumbers[slot] = view === 'number' && (missed || timing !== null) ? (missed ? '0' : String(timing!.score)) : null;
    });
    this.showScoreNumbers();
    this.drawNotes();
  }

  /** Notes played off their beat in Wait mode (ft_1_77 rule 5), by chart note, in the colour of their dots on the beat lane; the others keep theirs. */
  setPaceColours(colours: ReadonlyMap<number, number>): void {
    this.layout.notes.forEach((n, slot) => { this.scoreColours[slot] = colours.get(n.index) ?? null; });
    this.drawNotes();
  }

  /** Tempo mode: where the piece is now (null shows no grey). The page turns to it, so the grey always meets the notes being played. */
  setPlayhead(playhead: Playhead | null): void {
    this.playhead = playhead;
    if (playhead !== null && this.followsPlayhead) {
      if (this.strip) {
        if (this.scene.time.now >= this.handHeldUntil) this.followLine(playhead.system);
      } else this.showPage(playhead.page, this.synced);
    }
    if (playhead !== null) this.synced = true;
    this.drawPlayhead();
  }

  /** Let the playhead, not the awaited note, decide the page (Tempo mode). */
  followPlayhead(on: boolean): void {
    this.followsPlayhead = on;
  }

  /**
   * Tempo mode: the staff lines and bar lines the playhead has passed turn grey (the notes do too, in `noteColor`).
   * A playhead on a later page leaves every system here grey, as they all come before it.
   */
  private drawPlayhead(): void {
    const g = this.playheadGfx;
    g.clear();
    const head = this.playhead;
    if (head === null) {
      this.refreshPastNotes();
      return;
    }
    g.lineStyle(this.lineWidth(), PAST_GREY, 1);
    for (const line of this.layout.staffLines) {
      if (!this.onPage(line.system) || !this.isPast(line.system, line.x1)) continue;
      const end = line.system === head.system ? Math.min(line.x2, head.x) : line.x2;
      if (end > line.x1) g.lineBetween(line.x1, line.y, end, line.y);
    }
    this.drawBarShapes(g, PAST_GREY, true);
    this.refreshPastNotes();
  }

  /** Whether something at `x` on `system` lies before the playhead. */
  private isPast(system: number, x: number): boolean {
    const head = this.playhead;
    if (head === null) return false;
    return system < head.system || (system === head.system && x <= head.x);
  }

  /** Redraw the notes only when the playhead has passed a different number of them (passed notes are a prefix). */
  private refreshPastNotes(): void {
    const passed = this.layout.notes.filter((n) => this.isPast(n.system, n.x)).length;
    if (passed === this.pastNotes) return;
    this.pastNotes = passed;
    this.drawNotes();
  }

  /** Turn to the page of the awaited notes; with nothing awaited (the piece is over) the page stays. */
  private followCursor(): void {
    if (this.followsPlayhead) return;
    if (this.strip) {
      const glyph = this.layout.notes.find((n) => this.cursors.has(n.index));
      if (glyph) this.followLine(glyph.system);
      this.synced = true;
      return;
    }
    const page = pageOfNotes(this.layout, [...this.cursors]);
    if (page !== null) this.showPage(page, this.synced);
    this.synced = true;
  }

  private onPage(system: number): boolean {
    if (this.drawn) return system >= this.drawn.first && system <= this.drawn.last;
    return this.layout.systems[system]?.page === this.page;
  }

  /** The strip's window moved: near the edge of the lines drawn, the lines around it are drawn instead. */
  private stripMoved(y: number): void {
    if (this.drawn && this.notesGfx && linesNeedDrawing(this.layout, y, this.drawn)) {
      this.drawn = drawnLines(this.layout, y);
      this.drawStaff();
      this.drawDuration();
      this.drawLane(true);
      this.setHints(this.hints);
      this.drawNotes();
      this.drawPlayhead();
    }
    this.onScrolled?.(y);
  }

  /** The first line of music in sight, in screen pixels: what the help shows as the staff (ft_1_97); null while none is. */
  firstLineArea(): { left: number; top: number; right: number; bottom: number } | null {
    const { layout, origin } = this, room = 2 * layout.staffSpace, from = this.scrollY, to = from + (layout.scroll?.view ?? layout.height);
    const seen = layout.staffLines.filter((l) => this.onPage(l.system) && l.y >= from && l.y <= to);
    const lines = seen.filter((l) => l.system === seen[0]!.system);
    if (lines.length === 0) return null;
    const y = origin.y - from;
    return { left: origin.x + Math.min(...lines.map((l) => l.x1)), top: y + Math.min(...lines.map((l) => l.y)) - room, right: origin.x + Math.max(...lines.map((l) => l.x2)), bottom: y + Math.max(...lines.map((l) => l.y)) + room };
  }

  destroy(): void {
    stavesOf(this.scene).delete(this);
    [this.paperBg, this.paper, this.cursorGfx, this.durationGfx, this.laneGfx, this.stripeGfx, this.notesGfx, this.playheadGfx, this.ringGfx, ...this.labels.made(), ...this.nameLabels.made(), ...this.graceLabels, ...this.fingerTexts.made(), ...(this.shiftGfx ? [this.shiftGfx] : []), ...(this.markerGfx ? [this.markerGfx] : []), ...this.scoreTexts.made(), ...this.markTexts.map((m) => m.text), ...[...this.partTexts, ...this.chordTexts].map((m) => m.text), ...this.dynamicTexts.flatMap((d) => [d.mark, d.word]), ...this.slurTexts.map((s) => s.text), ...this.wordTexts.map((w) => w.text), ...[...this.runObjects, ...this.spotObjects, ...this.standInObjects, ...this.shiftSignObjects].map((o) => o.object)].forEach((o) => o.destroy());
    this.playedName?.destroy();
    this.playedOctave?.destroy();
    for (const text of this.bubbleLetters) text?.destroy();
    this.countText?.destroy();
    for (const o of this.chipObjects) o.destroy();
    this.nod?.remove();
    this.breath?.remove();
    for (const v of this.veils) v.image.destroy();
    for (const v of this.covers) v.image.destroy();
    this.numbersTimer?.remove();
    this.numbersFade?.remove();
    this.numbersGfx?.destroy();
    this.strip?.destroy();
    this.sheet.release();
  }

  /**
   * The ring round the awaited note's arrow (ft_1_61 rule 6): `fraction` of it filled, 0 to 1, as the key light's wait runs;
   * null takes it away. `at`: the note it stands by where no arrow shows, in the arrow's place. In the key light's gold, over a pale track.
   */
  setWaitRing(fraction: number | null, at?: number): void {
    const n = fraction === null ? undefined : this.layout.notes.find((g) => (at === undefined ? this.cursors.has(g.index) : g.index === at));
    const shown = n === undefined || !this.onPage(n.system) ? -1 : Math.round(Math.min(1, Math.max(0, fraction!)) * 48);
    const key = shown < 0 || n === undefined ? '' : `${n.index}:${shown}`;
    if (key === this.ringShown) return;
    this.ringShown = key;
    this.ringGfx.clear();
    if (shown < 0 || n === undefined) return;
    const S = this.layout.staffSpace;
    const arrow = this.layout.systems[n.system]!.staves[n.staff]!.arrow;
    const cy = arrow.tipY + (arrow.direction === 'up' ? -RING.centre : RING.centre) * S;
    drawWaitRing(this.ringGfx, n.column, cy, RING.radius * S, shown / 48);
  }

  /** Marks a thing drawn on the staff as the strip's, so it scrolls with the lines (a no-op on a staff of pages). */
  own<T extends Phaser.GameObjects.GameObject>(thing: T): T {
    this.strip?.own(thing);
    return thing;
  }

  /** Whether the staff is one strip of lines that scrolls (ft_0_16 rule 10). */
  get scrolls(): boolean {
    return this.strip !== null;
  }

  /** How far down the strip the window is (0 for a staff of pages), and the most it can be. */
  get scrollY(): number {
    return this.strip?.scrollY ?? 0;
  }

  get scrollMax(): number {
    return this.strip?.max ?? 0;
  }

  /** Where the window stands or glides to (0 for a staff of pages). */
  get scrollGoal(): number {
    return this.strip?.goal ?? 0;
  }

  /** When the strip follows the play (ft_0_16 rule 11). */
  setFollow(follow: ScrollFollow): void {
    this.follow = follow;
  }

  /** The window glides to keep line `line` (the one played) in sight the way the player chose; a new view jumps there. */
  private followLine(line: number): void {
    const strip = this.strip;
    if (!strip) return;
    const to = followScroll(this.layout, strip.goal, line, this.follow);
    if (this.synced) strip.glideTo(to);
    else strip.jumpTo(to);
  }

  /** Whether line `line` is wholly in the window where it stands or glides to (on a staff of pages: on the page shown). */
  lineShown(line: number): boolean {
    return this.strip ? lineInSight(this.layout, this.strip.goal, line) : this.onPage(line);
  }

  /** Whether the strip's window is gliding (tests wait for it to stand). */
  get gliding(): boolean {
    return this.strip?.gliding ?? false;
  }

  /**
   * Scroll the strip by hand (ft_0_16 rule 12): the wheel, a finger or the mouse dragging the sheet (`by` screen pixels, down
   * positive), at once; or a window of lines with the page buttons and keys (`page`), gliding. The bar and line numbers show
   * while it moves and go a while after it stops.
   */
  scrollBy(by: number): void {
    if (!this.strip || this.strip.max === 0) return;
    this.strip.jumpTo(this.strip.goal + by);
    this.handHeldUntil = this.scene.time.now + HAND_HOLD_MS;
    this.showNumbers();
  }

  scrollPage(direction: 1 | -1): void {
    if (!this.strip || this.strip.max === 0) return;
    this.strip.glideTo(pageScroll(this.layout, this.strip.goal, direction));
    this.handHeldUntil = this.scene.time.now + HAND_HOLD_MS;
    this.showNumbers();
  }

  /** Put the window at `y` at once, with no numbers (a view drawn again keeps the place of the one before). */
  scrollTo(y: number): void {
    this.strip?.jumpTo(y);
  }

  /** Whether the bar and line numbers of a scroll by hand show now, for tests. */
  get scrollNumbersShown(): boolean {
    return this.numbersGfx !== null && this.numbersGfx.visible && this.numbersGfx.alpha > 0;
  }

  /** The bar and line numbers over every line, drawn once, shown at once and faded out `SCROLL_NUMBERS_MS` after the last move. */
  private showNumbers(): void {
    if (!this.numbersGfx) this.numbersGfx = this.own(this.drawScrollNumbers(this.scene.add.graphics().setPosition(this.origin.x, this.origin.y)));
    const g = this.numbersGfx;
    this.numbersFade?.remove();
    this.numbersFade = null;
    g.setVisible(true).setAlpha(1);
    this.numbersTimer?.remove();
    this.numbersTimer = this.scene.time.delayedCall(SCROLL_NUMBERS_MS, () => {
      this.numbersTimer = null;
      if (!motionAllowed()) {
        g.setVisible(false);
        return;
      }
      this.numbersFade = this.scene.tweens.add({ targets: g, alpha: 0, duration: SCROLL_NUMBERS_FADE_MS, onComplete: () => {
        this.numbersFade = null;
        g.setVisible(false);
      } });
    });
  }

  /**
   * Every bar's number where the bar numbers stand (above the top line, right of the bar line), and each line's number on
   * a blue plate over its clef: numbers only, no words (d312).
   */
  private drawScrollNumbers(g: Phaser.GameObjects.Graphics): Phaser.GameObjects.Graphics {
    const S = this.layout.staffSpace;
    const height = 0.8 * S;
    const cell = height / 5;
    this.layout.bars.forEach((bar, index) => {
      const number = this.barNumbers.find((n) => n.index === index)?.number ?? index + 1;
      const digits = String(number).length;
      const total = digits * 3 * cell + (digits - 1) * cell;
      const cx = bar.x + 0.25 * S + total / 2;
      const cy = this.layout.systems[bar.system]!.topLineY - 1.95 * S;
      g.fillStyle(CHIP_PAPER, 1).fillRoundedRect(cx - total / 2 - cell * 2, cy - height / 2 - cell * 2, total + cell * 4, height + cell * 4, cell * 2);
      this.drawNumber(g, number, cx, cy, height);
    });
    // in the bar numbers' row, over the clef
    for (const system of this.layout.systems) {
      const digits = String(system.index + 1).length;
      const w = digits * 3 * cell + (digits - 1) * cell;
      const cx = system.left + 0.4 * S + w / 2;
      const cy = system.topLineY - 1.95 * S;
      g.fillStyle(LINE_NUMBER_PLATE, 1).fillRoundedRect(cx - w / 2 - cell * 2, cy - height / 2 - cell * 2, w + cell * 4, height + cell * 4, cell * 2);
      this.drawNumber(g, system.index + 1, cx, cy, height, LINE_NUMBER_INK);
    }
    return g.setVisible(false);
  }

  /** The staff lines' width: stronger over a young player's tints (ft_1_61 rule 10). */
  private staffLineWidth(): number {
    return this.lineWidth() * (this.colourLook?.tint ? TINTED_LINE : 1);
  }

  private lineWidth(): number {
    return Math.max(1.5, this.layout.staffSpace * 0.08);
  }

  /** The bar lines and repeat signs on this page in their shapes (`barShapes`), in `colour`; `past` keeps those the playhead has passed. */
  private drawBarShapes(g: Phaser.GameObjects.Graphics, colour: number, past = false): void {
    const { layout } = this;
    const shown = (item: { system: number; x: number }) => this.onPage(item.system) && (!past || this.isPast(item.system, item.x));
    const shapes = barShapes(layout.barlines, layout.repeatSigns ?? [], layout.staffSpace, this.lineWidth());
    for (const line of shapes.strokes.filter(shown)) g.lineStyle(line.width, colour, 1).lineBetween(line.x, line.y1, line.x, line.y2);
    g.fillStyle(colour, 1);
    for (const dot of shapes.dots.filter(shown)) g.fillCircle(dot.x, dot.y, dot.r);
  }

  private drawStaff(): void {
    const g = this.paper;
    const { layout, theme } = this;
    const S = layout.staffSpace;
    const here = <T extends { system: number }>(items: readonly T[]) => items.filter((item) => this.onPage(item.system));
    this.paperBg.clear();
    // a young player's lines and spaces in their notes' colours (ft_1_61 rule 10), under everything else
    this.drawTints();
    // the bars of a section being chosen, softly, behind the cursor box and the lines
    const fills = new Map<number, number>(this.section?.tint.map((index) => [index, theme.sectionFill]) ?? []);
    for (const [index, colour] of this.section?.fills ?? []) fills.set(index, colour);
    for (const [index, colour] of fills) {
      const bar = layout.bars[index];
      if (!bar || !this.onPage(bar.system)) continue;
      const system = layout.systems[bar.system]!;
      this.paperBg.fillStyle(colour, 1).fillRect(bar.x, system.topLineY - 1.2 * S, bar.width, system.bottomLineY - system.topLineY + 2.4 * S);
    }
    g.clear();
    // over a young player's tints the lines are drawn stronger, so each still reads as a line (ft_1_61 rule 10)
    g.lineStyle(this.staffLineWidth(), theme.ink, 1);
    for (const line of here(layout.staffLines)) g.lineBetween(line.x1, line.y, line.x2, line.y);
    this.drawFolds();
    this.drawPartBrackets();
    this.drawBarShapes(g, theme.ink);
    this.drawEndings(g, here(layout.endings ?? []));
    for (const brace of here(layout.braces)) {
      const width = S * 1.1;
      const height = brace.y2 - brace.y1;
      g.lineStyle(S * 0.22, theme.ink, 1).beginPath();
      BRACE_PATH.forEach((p, i) => {
        const x = brace.x - width + p.x * width;
        const y = brace.y1 + p.y * height;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      });
      g.strokePath();
    }
    for (const clef of here([...layout.clefs, ...(layout.clefChanges ?? [])])) this.drawClef(g, clef);
    this.roadSignsDrawn = here(layout.road ?? []).flatMap((w) => (w.glyph ? [this.drawRoadSign(g, w.glyph, w.x + w.width - (ROAD_SIGN_WIDTH / 2) * S, w.y)] : []));
    // the percussion clef of a rhythm on one line (ft_1_78): two thick bars
    g.fillStyle(theme.ink, 1);
    for (const clef of here(layout.percussion ?? [])) for (const x of [-0.55, 0.15]) g.fillRect(clef.x + x * S, clef.y - clef.h / 2, 0.4 * S, clef.h);
    for (const k of here(layout.keySignature)) this.drawAccidental(g, k.alter, k.x, k.y, theme.ink);
    for (const ts of here(layout.timeSignatures)) {
      if (ts.sign) {
        this.drawMeterSign(g, ts.sign, ts.x, (ts.yNum + ts.yDen) / 2);
        continue;
      }
      this.drawNumber(g, ts.num, ts.x, ts.yNum, ts.digitHeight);
      this.drawNumber(g, ts.den, ts.x, ts.yDen, ts.digitHeight);
    }
    this.restRunsDrawn = [];
    for (const run of here(layout.restRuns ?? [])) this.drawRestRun(g, run);
    const signs = this.barRepeats();
    for (const rest of here(layout.rests)) {
      if (this.hiddenRests.has(rest.index) || signs.some((s) => s.bar === rest.bar && s.staff === rest.staff)) continue;
      g.lineStyle(this.lineWidth(), this.theme.ink, 1);
      for (const ledger of rest.ledgerLines ?? []) g.lineBetween(ledger.x1, ledger.y, ledger.x2, ledger.y);
      this.drawRest(g, rest.value, rest.x, rest.y);
      if (rest.dot) g.fillStyle(this.theme.ink, 1).fillCircle(rest.dot.x, rest.dot.y, layout.staffSpace * 0.14);
      if (rest.dot2) g.fillCircle(rest.dot2.x, rest.dot2.y, layout.staffSpace * 0.14);
    }
    this.drawBarNumbers(g);
  }

  /** Each ending's bracket, hooks down toward the staff, "1." or "2." under its line at the left (core_09.AC47). */
  private drawEndings(g: Phaser.GameObjects.Graphics, endings: NonNullable<StaffLayout['endings']>): void {
    const S = this.layout.staffSpace;
    const hook = S * 1.2;
    for (const e of endings) {
      g.lineStyle(this.lineWidth(), this.theme.ink, 1).lineBetween(e.x1, e.y, e.x2, e.y);
      if (e.hookLeft) g.lineBetween(e.x1, e.y, e.x1, e.y + hook);
      if (e.hookRight) g.lineBetween(e.x2, e.y, e.x2, e.y + hook);
      if (!e.label) continue;
      const height = S * 1.1;
      const cx = e.x1 + S * 0.8;
      const cy = e.y + S * 0.3 + height / 2;
      this.drawNumber(g, e.number, cx, cy, height);
      g.fillStyle(this.theme.ink, 1).fillRect(cx + height * 0.45, cy + height / 2 - height / 5, height / 5, height / 5);
    }
  }

  /**
   * The bar numbers: small pixel digits just right of the bar line, above the top line. They sit above the cursor box
   * (which reaches 1.2 staff spaces above the top line) and beside the clef and time signature, which end before the first bar;
   * over a high first note they stand higher (`barNumberPlaces`).
   */
  private drawBarNumbers(g: Phaser.GameObjects.Graphics): void {
    const S = this.layout.staffSpace;
    const ink = mixColour(this.theme.paper, this.theme.ink, this.helperShare);
    for (const at of barNumberPlaces(this.layout, this.barNumbers)) {
      if (this.onPage(at.system)) this.drawNumber(g, at.number, at.x + at.width / 2, at.y, BAR_NUMBER.height * S, ink);
    }
  }

  /** Stroke a glyph path given in staff spaces from the box origin (x0, y0). */
  /** A clef from its top left corner; one written inside the music is smaller (core_09.AC90). */
  private drawClef(g: Phaser.GameObjects.Graphics, clef: StaffLayout['clefs'][number] & { scale?: number }): void {
    const S = this.layout.staffSpace * (clef.scale ?? 1);
    if (clef.clef === 'treble') return this.stroke(g, TREBLE_CLEF_STROKE, clef.x, clef.y, S * 0.3, S);
    this.stroke(g, BASS_CLEF_STROKE, clef.x, clef.y, S * 0.32, S);
    g.fillStyle(this.theme.ink, 1).fillCircle(clef.x + BASS_CLEF_BALL.x * S, clef.y + BASS_CLEF_BALL.y * S, BASS_CLEF_BALL.r * S);
    for (const dot of BASS_CLEF_DOTS) g.fillCircle(clef.x + dot.x * S, clef.y + dot.y * S, S * 0.2);
  }

  /** The segno or the coda round its middle (core_09.AC91). */
  private drawRoadSign(g: Phaser.GameObjects.Graphics, sign: 'segno' | 'coda', x: number, y: number): 'segno' | 'coda' {
    const S = this.layout.staffSpace;
    if (sign === 'segno') {
      this.stroke(g, SEGNO_STROKE, x, y, S * 0.2);
      this.stroke(g, SEGNO_SLASH, x, y, S * 0.13);
      g.fillStyle(this.theme.ink, 1);
      for (const dot of SEGNO_DOTS) g.fillCircle(x + dot.x * S, y + dot.y * S, S * 0.13);
      return sign;
    }
    g.lineStyle(S * 0.2, this.theme.ink, 1).strokeEllipse(x, y, CODA_OVAL.width * S, CODA_OVAL.height * S);
    for (const line of CODA_CROSS) this.stroke(g, line, x, y, S * 0.13);
    return sign;
  }

  private stroke(g: Phaser.GameObjects.Graphics, path: readonly Pt[], x0: number, y0: number, width: number, S = this.layout.staffSpace, color = this.theme.ink): void {
    g.lineStyle(width, color, 1).beginPath();
    path.forEach((p, i) => (i === 0 ? g.moveTo(x0 + p.x * S, y0 + p.y * S) : g.lineTo(x0 + p.x * S, y0 + p.y * S)));
    g.strokePath();
  }

  /** The C of common time, thick on its left and ending in a dot, or with the stroke of cut time through it (core_09.AC102). */
  private drawMeterSign(g: Phaser.GameObjects.Graphics, sign: MeterSign, x: number, y: number): void {
    const S = this.layout.staffSpace, w = METER_SIGN_WIDTH * S, STEPS = 24, open = 0.72;
    const edge = (rx: number, ry: number, dx: number) => Array.from({ length: STEPS + 1 }, (_, i) => {
      const at = open + ((2 * Math.PI - 2 * open) * i) / STEPS;
      return new Phaser.Math.Vector2(x + dx + rx * Math.cos(at), y + ry * Math.sin(at));
    });
    g.fillStyle(this.theme.ink, 1).fillPoints([...edge(w / 2, S, 0), ...edge(w * 0.4, S * 0.86, w * 0.09).reverse()], true);
    g.fillCircle(x + w * 0.33, y - S * 0.52, S * 0.24);
    if (sign === 'cut') g.lineStyle(Math.max(1.5, S * 0.14), this.theme.ink, 1).lineBetween(x, y - 1.6 * S, x, y + 1.6 * S);
  }

  private drawNumber(g: Phaser.GameObjects.Graphics, value: number, cx: number, cy: number, height: number, colour = this.theme.ink): void {
    const text = String(value);
    const cell = height / 5;
    const digitW = 3 * cell;
    const gap = cell;
    const total = text.length * digitW + (text.length - 1) * gap;
    g.fillStyle(colour, 1);
    [...text].forEach((ch, d) => {
      const rows = DIGITS[ch];
      if (!rows) return;
      const left = cx - total / 2 + d * (digitW + gap);
      rows.forEach((row, r) => {
        [...row].forEach((bit, c) => {
          if (bit === '#') g.fillRect(left + c * cell, cy - height / 2 + r * cell, cell + 0.5, cell + 0.5);
        });
      });
    });
  }

  private drawRest(g: Phaser.GameObjects.Graphics, value: NoteValue, x: number, y: number): void {
    const S = this.layout.staffSpace;
    g.fillStyle(this.theme.ink, 1);
    if (value === 'whole') g.fillRect(x - S * 0.6, y, S * 1.2, S * 0.5);
    else if (value === 'half') g.fillRect(x - S * 0.6, y - S * 0.5, S * 1.2, S * 0.5);
    else if (value === 'eighth' || value === 'sixteenth' || value === 'thirtySecond') {
      // a dot with a curl, and a slanted stroke down from it; a sixteenth rest has a second curl a space lower on the
      // stroke, a thirty-second a third one above (core_09.AC76)
      g.fillCircle(x - S * 0.35, y - S * 0.45, S * 0.28);
      g.lineStyle(Math.max(2, S * 0.2), this.theme.ink, 1);
      g.lineBetween(x - S * 0.3, y - S * 0.4, x + S * 0.3, y - S * 0.75);
      g.lineBetween(x + S * 0.3, y - S * 0.75, x - S * 0.2, y + S * 1.0);
      if (value === 'sixteenth' || value === 'thirtySecond') {
        g.fillCircle(x - S * 0.5, y + S * 0.4, S * 0.28);
        g.lineBetween(x - S * 0.45, y + S * 0.45, x + S * 0.1, y + S * 0.2);
      }
      if (value === 'thirtySecond') {
        g.lineBetween(x + S * 0.3, y - S * 0.75, x + S * 0.5, y - S * 1.6);
        g.fillCircle(x - S * 0.15, y - S * 1.3, S * 0.28);
        g.lineBetween(x - S * 0.1, y - S * 1.25, x + S * 0.45, y - S * 1.5);
      }
    } else this.stroke(g, QUARTER_REST_STROKE, x - S * 0.5, y - S * 1.5, S * 0.28);
  }

  /**
   * The bar repeat signs drawn (core_09.AC93). A young player's colour staff has its bubbles written out, and a bar with a
   * note left out (a question) is written out too: the sign would give it away.
   */
  private barRepeats(): readonly BarRepeatGlyph[] {
    return this.colourLook ? [] : (this.layout.barRepeats ?? []).filter((r) => !r.notes.some((n) => this.hidden.has(n)));
  }

  /** The notes a bar repeat sign stands for: they are played and judged, and not drawn. */
  private notesInSigns(): ReadonlySet<number> {
    return new Set(this.barRepeats().flatMap((r) => r.notes));
  }

  /** A bar repeat sign, in the colour of its notes: wrong while one is, right once all are. */
  private drawBarRepeat(sign: BarRepeatGlyph): void {
    const S = this.layout.staffSpace, g = this.notesGfx;
    const color = this.isPast(sign.system, sign.x) ? PAST_GREY : this.runColour(sign.notes, sign.system, sign.staff);
    this.stroke(g, SIMILE_SLASH, sign.x, sign.y, S * 0.42, S, color);
    g.fillStyle(color, 1);
    for (const dot of SIMILE_DOTS) g.fillCircle(sign.x + dot.x * S, sign.y + dot.y * S, S * 0.22);
    this.repeatsDrawn.push(sign.bar);
  }

  /** A rest of many bars (core_09.AC94): a thick bar on the middle line, closed at both ends, and its number of bars. */
  private drawRestRun(g: Phaser.GameObjects.Graphics, run: RestRunGlyph): void {
    const S = this.layout.staffSpace, end = Math.max(2, S * 0.16);
    g.fillStyle(this.theme.ink, 1).fillRect(run.x1, run.y - S * 0.4, run.x2 - run.x1, S * 0.8);
    for (const x of [run.x1, run.x2]) g.fillRect(x - end / 2, run.y - S, end, 2 * S);
    if (!run.number) return;
    this.drawNumber(g, run.count, run.number.x, run.number.y, run.number.height);
    this.restRunsDrawn.push(run.count);
  }

  /** Whether a staff of a system is a resting hand's, drawn to be read and not played (ft_1_32.AC18). */
  private resting(system: number, staff: number): boolean {
    return this.layout.systems[system]?.staves[staff]?.resting === true;
  }

  private noteColor(slot: number): number {
    const note = this.layout.notes[slot]!;
    if (this.resting(note.system, note.staff)) return PAST_GREY;
    if (this.wrong.has(note.index)) return this.theme.wrong;
    // a played or missed note keeps its timing colour (objective feedback); only the rest of the past goes grey
    const scored = this.scoreColours[slot];
    if (scored !== null && scored !== undefined) return scored;
    if (this.isPast(note.system, note.x)) return PAST_GREY;
    const state = this.states[slot];
    return state === 'correct' ? this.theme.correct : state === 'retried' ? this.theme.retried : state === 'wrong' ? this.theme.wrong : (this.inks?.get(note.index) ?? this.theme.ink);
  }

  /** Draw pending notes in their own inks, by chart note (ft_1_21.AC26: the visitor's question, the student's answer); null clears. */
  setInks(inks: ReadonlyMap<number, number> | null): void {
    this.inks = inks;
    this.drawNotes();
  }

  /**
   * Leave chart notes undrawn, staff lines and bar lines kept (ft_1_21.AC26: the answer's bars empty while the visitor asks);
   * `keepCursor`: the cursor still marks the place of an awaited one (ft_1_21.AC37, a note read ahead).
   */
  setHidden(notes: Iterable<number>, keepCursor = false): void {
    this.hidden = new Set(notes);
    this.hiddenCursor = keepCursor;
    // a bar repeat sign gives way to its bar's rests
    if (this.layout.barRepeats) this.drawStaff();
    this.drawNotes();
  }

  /** Frame the places of notes that are hidden, for a note still to come: the cursor's box, its arrow only where the cursor is, whatever pitch the chart has there. */
  setPlaces(notes: Iterable<number>): void {
    this.places = new Set(notes);
    this.drawNotes();
  }

  /** The rests not drawn, by their place in the chart: those of a part somebody else reads. */
  setHiddenRests(rests: Iterable<number>): void {
    const next = new Set(rests);
    if (next.size === this.hiddenRests.size && [...next].every((r) => this.hiddenRests.has(r))) return;
    this.hiddenRests = next;
    this.drawStaff();
  }

  /** The teacher plays (ft_1_26.AC13): the academic hat in place of the cursor's first arrow, so the staff says that nothing is judged. */
  setTeacherPlays(on: boolean): void {
    this.teacherPlays = on;
    this.drawNotes();
  }

  /** A key the teacher plays: the hat grows for a moment, so a hat left on by mistake is seen at the first key. */
  nodHat(): void {
    if (!this.teacherPlays) return;
    this.nod?.remove();
    this.hatScale = HAT_NOD;
    this.drawNotes();
    this.nod = this.scene.time.delayedCall(HAT_NOD_MS, () => {
      this.hatScale = 1;
      this.drawNotes();
    });
  }
  private hatScale = 1;
  private nod: Phaser.Time.TimerEvent | null = null;

  /** Labels stand over the staves (a lesson's marks): the upper staff's arrow would stand on them, so its cursor is the box alone. */
  setLabelled(on: boolean): void {
    if (this.labelled === on) return;
    this.labelled = on;
    this.drawNotes();
  }
  private labelled = false;

  /** The cursor's box fill and arrow in their own colours (the note the visitor plays), or the theme's with null. */
  setCursorInk(ink: { box: number; arrow: number } | null): void {
    this.cursorInk = ink;
    this.drawNotes();
  }

  /**
   * A young player's colour staff (ft_1_61 rule 10), or the plain staff with null: each note a bubble of its letter's colour
   * where it is written, its letter in it (`letters`), the lines and spaces tinted (`tint`), a tick, a ring or a cross under
   * each note played, and a wrong key as its colour crossed out. A resting staff stays plain. `stripes`: where each note's
   * stripe runs (`staffStripes`), while the look asks for them.
   */
  setColourLook(look: ColourLook | null, stripes: ReadonlyMap<number, { readonly x1: number; readonly x2: number }> = new Map()): void {
    if (JSON.stringify(look) === JSON.stringify(this.colourLook)) return;
    this.colourLook = look;
    this.stripes = stripes;
    const letters = this.bubbleLetters.filter((text) => text !== null);
    this.scene.tweens.killTweensOf(letters);
    for (const text of letters) text.destroy();
    this.bubbleLetters = [];
    this.bubbles = look ? noteBubbles(this.layout) : [];
    this.placeSteps();
    if (look?.letters) {
      this.bubbleLetters = this.bubbles.map((b) => {
        const n = this.layout.notes[b.slot]!;
        if (this.resting(n.system, n.staff)) return null;
        return this.own(this.scene.add.text(this.origin.x + b.x, this.origin.y + b.y, letterText(b.letter, look.naming), letterStyle(b.letter, look.set, b.r)).setOrigin(0.5, 0.5).setVisible(false));
      });
    }
    this.drawStaff();
    this.setHints(this.hints);
    this.drawNotes();
  }

  /**
   * Notes awaited so long that they show all their colours again (ft_1_61 rule 17), by chart index; none, every note as far
   * as it has faded.
   */
  setColoursBack(notes: readonly number[]): void {
    if (!this.colourLook?.fades || (notes.length === this.coloursBack.size && notes.every((n) => this.coloursBack.has(n)))) return;
    this.coloursBack = new Set(notes);
    const before = this.tints.length;
    this.placeSteps();
    if (this.tints.length !== before) this.drawStaff();
    this.drawNotes();
  }

  /** How far each bubble's colours have faded now, and what that makes of the tints, the stems and the beams. */
  private placeSteps(): void {
    const { tint, fades } = this.colourLook ?? {};
    this.fadeSteps = fades ? this.bubbles.map((b) => (this.coloursBack.has(this.layout.notes[b.slot]!.index) ? FADE_STEPS.full : fades[b.place] ?? FADE_STEPS.full)) : [];
    const back = new Set(this.bubbles.filter((b) => this.coloursBack.has(this.layout.notes[b.slot]!.index)).map((b) => b.place));
    this.tints = tint ? tintBands(this.layout, tint, (place) => !back.has(place) && (fades?.[place] ?? FADE_STEPS.full) >= FADE_STEPS.noTint) : [];
    this.printed = fades ? printedStems(this.layout, (slot) => this.printedHead(slot)) : null;
  }

  /** A note of the colour staff far enough on to stand as a real head (ft_1_61 rule 17). */
  private printedHead(slot: number): boolean {
    return (this.fadeSteps[slot] ?? FADE_STEPS.full) >= FADE_STEPS.head;
  }

  /** The colour staff as shown (end-to-end tests): the bubbles, the real heads and the letters on the page, the tints, and the marks by kind. */
  get colourShown(): { bubbles: number; heads: number; letters: string[]; stripes: number; tints: number; marks: Partial<Record<NonNullable<ColourMark>, number>>; glows: Partial<Record<NonNullable<NoteGlow>, number>> } | null {
    if (!this.colourLook) return null;
    const marks: Partial<Record<NonNullable<ColourMark>, number>> = {};
    for (const mark of this.colourMarks) if (mark) marks[mark] = (marks[mark] ?? 0) + 1;
    const glows: Partial<Record<NonNullable<NoteGlow>, number>> = {};
    for (const glow of this.colourGlows) if (glow) glows[glow] = (glows[glow] ?? 0) + 1;
    const here = this.bubbles.filter((b) => this.onPage(this.layout.notes[b.slot]!.system));
    return {
      bubbles: here.filter((b) => !this.printedHead(b.slot)).length,
      heads: here.filter((b) => this.printedHead(b.slot)).length,
      letters: this.bubbleLetters.filter((text) => text?.visible === true).map((text) => text!.text),
      stripes: here.filter((b) => this.stripes.has(this.layout.notes[b.slot]!.index) && !this.printedHead(b.slot)).length,
      tints: this.colourLook.tint ? this.tints.filter((b) => this.onPage(b.system)).length : 0,
      marks,
      glows,
    };
  }

  /** A note of the colour staff: its bubble, and under it the mark of how it was played (d312: symbols, no colour of the judge). */
  private drawColourNote(n: NoteGlyph, slot: number): void {
    const look = this.colourLook!;
    const bubble = this.bubbles[slot]!;
    if (n.accidental) this.drawSign(this.notesGfx, { ...n.accidental, x: n.accidental.x - bubble.r * 0.25 }, this.theme.ink);
    if (this.printed?.stems.has(slot)) this.drawStem(n, this.theme.ink);
    const plain = this.fadeSteps[slot] === FADE_STEPS.plain;
    if (this.printedHead(slot)) this.drawHead(n, this.theme.ink, plain ? this.theme.ink : noteColour(bubble.letter, look.set).fill);
    else drawBubble(this.notesGfx, bubble.letter, look.set, bubble.x, bubble.y, bubble.r, this.cursors.has(n.index));
    // a wrong key shows as its own colour crossed out (`drawPlayed`); the awaited note keeps its colour and its arrow
    const side = this.beatSides[slot] ?? null;
    const state = side === 'missed' ? 'wrong' : this.states[slot] ?? 'pending';
    if (!look.marks) this.drawGlow(slot, glowOf(state), bubble);
    // in time with a click, a key off the beat says which side it came, with the teacher's marks or without
    const off = side === 'early' || side === 'late' ? side : null;
    const mark: ColourMark = off ?? (!look.marks ? null : state === 'correct' ? 'tick' : state === 'retried' ? 'ring' : state === 'wrong' ? 'cross' : null);
    this.colourMarks[slot] = mark;
    const place = mark ? markPlace(this.layout, slot) : null;
    if (place) drawColourMark(this.notesGfx, mark, place.x, place.y, place.size);
  }

  /**
   * A note of the colour staff in sounds and colours (ft_1_61 rule 11): right at first try it shines (a burst of light once,
   * then a glint that stays), right after a wrong key it keeps its colour alone, missed its colour fades to the sheet.
   */
  private drawGlow(slot: number, glow: NoteGlow, bubble: NoteBubble): void {
    this.colourGlows[slot] = glow;
    if (glow === null) {
      this.shoneSlots.delete(slot);
      return;
    }
    if (glow === 'faded') {
      // the sheet laid over the bubble: its colour has gone out, the outline stays
      const look = this.colourLook!;
      if (!this.printedHead(slot)) drawBubble(this.notesGfx, bubble.letter, look.set, bubble.x, bubble.y, bubble.r, false, 1);
      this.notesGfx.fillStyle(this.theme.paper, FADED_SHARE).fillCircle(bubble.x, bubble.y, bubble.r * 1.05);
      return;
    }
    if (glow !== 'shone' || !this.colourLook!.shine) return;
    drawShine(this.notesGfx, bubble.x, bubble.y, bubble.r * STAFF_SHINE_SCALE, 1);
    if (this.shoneSlots.has(slot)) return;
    this.shoneSlots.add(slot);
    this.burst(bubble);
  }

  /** The burst of a note that has just shone, drawn on its own and faded out, so the staff is not drawn again for it. */
  private burst(bubble: NoteBubble): void {
    const g = this.own(this.scene.add.graphics());
    g.setPosition(this.origin.x + bubble.x, this.origin.y + bubble.y);
    drawShine(g, 0, 0, bubble.r * STAFF_SHINE_SCALE, 0);
    // the view may be gone before the burst is
    this.scene.tweens.add({ targets: g, scale: 1.5, alpha: 0, duration: SHINE_MS, ease: 'Sine.easeOut', onComplete: () => { if (g.scene) g.destroy(); } });
  }

  /** The letters of the bubbles shown (the page, not hidden). */
  private showLetters(): void {
    this.bubbleLetters.forEach((text, slot) => {
      const n = this.layout.notes[slot]!;
      text?.setVisible(this.onPage(n.system) && (n.index === null || !this.hidden.has(n.index)) && (this.fadeSteps[slot] ?? FADE_STEPS.full) < FADE_STEPS.noLetter);
    });
  }

  /** A young player's lines and spaces in their notes' colours (ft_1_61 rule 10), under everything else. */
  private drawTints(): void {
    if (this.colourLook?.tint) drawTints(this.paperBg, this.tints, this.colourLook.set, (system) => this.onPage(system));
  }

  /** The marks of how notes go together and are played: ornaments, articulations, swing, beams, tuplets, slurs. */
  private drawHowMarks(shown: (index: number | null) => boolean): void {
    const { layout } = this;
    const inSign = this.notesInSigns();
    for (const sign of layout.ornaments ?? []) if (this.onPage(sign.system) && !inSign.has(sign.main)) this.drawOrnament(sign);
    // a mark stands by its note's height, so one left standing would tell where a missing note goes
    for (const mark of layout.articulations ?? []) if (this.onPage(mark.system) && shown(mark.note)) this.drawArticulation(mark);
    this.drawWaves(shown);
    for (const pedal of layout.pedals ?? []) if (this.onPage(pedal.system)) this.drawPedal(pedal);
    for (const line of layout.octaves ?? []) if (this.onPage(line.system)) this.drawOctaveLine(line);
    for (const pin of layout.hairpins ?? []) if (this.onPage(pin.system)) this.drawHairpin(pin);
    if (layout.swingMark && this.onPage(layout.swingMark.system)) this.drawSwingMark(layout.swingMark);
    for (const beam of layout.beams) if (this.onPage(beam.system) && beam.notes.every(shown)) this.drawBeam(beam);
    for (const tuplet of layout.tuplets) if (this.onPage(tuplet.system) && tuplet.notes.every(shown)) this.drawTuplet(tuplet);
    for (const slur of layout.slurs) if (this.onPage(slur.system) && shown(slur.from) && shown(slur.to)) this.drawSlur(slur);
  }

  /** On the colour staff: a resting staff's beams, and what stands by the notes that are real heads already (ft_1_61 rule 17). */
  private drawColourMarksOfPlay(shown: (index: number | null) => boolean): void {
    const { layout, printed } = this;
    layout.beams.forEach((beam, i) => {
      if ((printed?.beams.has(i) || this.resting(beam.system, beam.staff)) && this.onPage(beam.system) && beam.notes.every(shown)) this.drawBeam(beam, printed?.beams.has(i) ? this.theme.ink : undefined);
    });
    if (!printed) return;
    const heads = new Set(this.bubbles.filter((b) => this.printedHead(b.slot)).map((b) => layout.notes[b.slot]!.index));
    const real = (index: number | null) => shown(index) && (index === null || heads.has(index));
    for (const mark of layout.articulations ?? []) if (this.onPage(mark.system) && real(mark.note)) this.drawArticulation(mark);
    this.drawWaves(real);
    for (const tuplet of layout.tuplets) if (this.onPage(tuplet.system) && tuplet.notes.every(real)) this.drawTuplet(tuplet);
    for (const slur of layout.slurs) if (this.onPage(slur.system) && real(slur.from) && real(slur.to)) this.drawSlur(slur);
  }

  /** How much of each note's stripe is painted now, by chart note (`stripeFills`, ft_1_61 rule 16); drawn only when it shows. */
  setStripeFills(fills: readonly number[]): void {
    if (this.stripes.size === 0) return;
    const steps = (of: readonly number[]) => of.map((f) => Math.floor(f * STRIPE_STEPS)).join();
    if (steps(fills) === steps(this.stripeFills)) return;
    this.stripeFills = fills;
    this.drawStripes();
  }

  /** The stripes painted so far, 0 to 1 by chart note (end-to-end tests). */
  get stripesPainted(): readonly number[] {
    return this.stripeFills;
  }

  /** The notes' stripes, under every bubble (ft_1_61 rule 16): pale, and painted as far as each is filled. */
  private drawStripes(): void {
    const set = this.colourLook?.set;
    this.stripeGfx.clear();
    if (!set || this.stripes.size === 0) return;
    for (const bubble of this.bubbles) {
      const n = this.layout.notes[bubble.slot]!;
      const stripe = this.stripes.get(n.index);
      // a real head tells its length itself
      if (!stripe || this.printedHead(bubble.slot) || !this.onPage(n.system) || this.hidden.has(n.index) || this.resting(n.system, n.staff)) continue;
      const { fill } = noteColour(bubble.letter, set);
      drawStripe(this.stripeGfx, stripe.x1, stripe.x2, bubble.y, bubble.r, fill, overGround(fill, PALE_STRIPE, this.theme.paper), this.stripeFills[n.index] ?? 0);
    }
  }

  /** A note's head and its dots in `color`; with another `fill`, a head of that colour outlined in `color` (ft_1_61 rule 17). */
  private drawHead(n: NoteGlyph, color: number, fill = color): void {
    const S = this.layout.staffSpace;
    const g = this.notesGfx;
    const w = n.headRx * 2;
    const h = n.headRy * 2;
    const line = fill === color ? 0 : Math.max(1.5, S * 0.07);
    if (n.filled) {
      g.fillStyle(color, 1).fillEllipse(n.x, n.y, w, h);
      if (line > 0) g.fillStyle(fill, 1).fillEllipse(n.x, n.y, w - line * 2, h - line * 2);
    } else {
      const thick = S * (n.value === 'whole' ? 0.32 : 0.24) * (n.scale ?? 1);
      g.fillStyle(this.theme.paper, 1).fillEllipse(n.x, n.y, w, h);
      g.lineStyle(thick, color, 1).strokeEllipse(n.x, n.y, w - thick, h - thick * 0.6);
      if (line > 0) g.lineStyle(thick - line, fill, 1).strokeEllipse(n.x, n.y, w - thick, h - thick * 0.6);
    }
    if (n.dot) g.fillStyle(color, 1).fillCircle(n.dot.x, n.dot.y, S * 0.14);
    if (n.dot2) g.fillCircle(n.dot2.x, n.dot2.y, S * 0.14);
  }

  /** A note's stem with its flags; `flags` where its beam is not drawn. */
  private drawStem(n: NoteGlyph, color: number, flags = n.flags): void {
    const S = this.layout.staffSpace;
    if (!n.stem) return;
    this.notesGfx.lineStyle(Math.max(2, S * 0.13), color, 1).lineBetween(n.stem.x, n.stem.y1, n.stem.x, n.stem.y2);
    for (let k = 0; k < flags; k++) this.drawFlagAt({ ...n.stem, y2: n.stem.y2 + (n.stem.up ? 1 : -1) * k * S * 0.8 * (n.scale ?? 1) }, color, n.scale);
  }

  private drawNotes(): void {
    const { layout, theme } = this;
    const g = this.notesGfx;
    g.clear();
    this.cursorGfx.clear();
    // a chord's heads share one cursor box and arrow, drawn once per column
    const cursored = new Set<string>();
    const inSign = this.notesInSigns();
    const shown = (index: number | null) => index === null || !(this.hidden.has(index) || inSign.has(index));
    const apart = beamsApart(layout.beams, this.hidden);
    this.colourMarks = [];
    this.colourGlows = [];
    this.drawStripes();
    layout.notes.forEach((n: NoteGlyph, slot) => {
      const hidden = this.hidden.has(n.index);
      if (this.onPage(n.system) && hidden && this.places.has(n.index)) this.drawCursor(n, this.cursors.has(n.index) ? 'arrow' : 'none');
      if (!this.onPage(n.system) || (hidden && !this.hiddenCursor)) return;
      if (this.cursors.has(n.index) && !cursored.has(`${n.system}/${n.staff}/${n.column}`)) {
        cursored.add(`${n.system}/${n.staff}/${n.column}`);
        this.drawCursor(n, this.teacherPlays ? (cursored.size === 1 ? 'hat' : 'none') : this.labelled && layout.systems[n.system]!.staves[n.staff]!.arrow.direction === 'down' ? 'none' : 'arrow');
      }
      if (hidden) return;
      const color = this.noteColor(slot);
      if (inSign.has(n.index)) {
        // a timed run tells how each note was played: its head alone, in its colour (Tempo mode)
        if (this.scoreColours[slot] !== null) this.drawHead(n, color);
        return;
      }
      g.lineStyle(this.lineWidth(), theme.ink, 1);
      for (const ledger of n.ledgerLines) g.lineBetween(ledger.x1, ledger.y, ledger.x2, ledger.y);
      if (this.colourLook && !this.resting(n.system, n.staff)) {
        this.drawColourNote(n, slot);
        return;
      }
      this.drawHead(n, color);
      if (n.accidental) this.drawSign(g, n.accidental, color, n.scale);
      this.drawStem(n, color, n.index !== null && apart.has(n.index) ? FLAGS_OF[n.value] : n.flags);
    });
    this.gracesDrawn = [];
    this.ornamentsDrawn = [];
    this.articulationsDrawn = [];
    this.rollsDrawn = [];
    this.slidesDrawn = 0;
    this.hairpinsDrawn = [];
    this.swingDrawn = false;
    this.repeatsDrawn = [];
    for (const sign of this.barRepeats()) if (this.onPage(sign.system)) this.drawBarRepeat(sign);
    for (const grace of layout.graces) if (this.onPage(grace.system) && !inSign.has(grace.main)) this.drawGrace(grace);
    // a young player's bubbles carry no lengths (ft_1_61 rule 10): no beams, tuplets, slurs or marks of how to play until
    // their notes are real heads (rule 17); the ties stay, joining a bubble to the one it holds on into
    if (this.colourLook === null) this.drawHowMarks(shown);
    else this.drawColourMarksOfPlay(shown);
    for (const tie of layout.ties) if (this.onPage(tie.system) && shown(tie.from) && shown(tie.to)) this.drawTie(tie);
    this.showLetters();
    this.drawPlayed();
  }

  /**
   * Show the key that was played (`core/layout/playedMark`) with its name, or clear it with null. It shows what was
   * played, not which way to go (the clean-screen rule; the ear and note trainers name notes the same way).
   */
  setPlayed(mark: PlayedMark | null, name = '', octave = false): void {
    this.played = mark;
    this.playedName?.destroy();
    this.playedName = null;
    this.playedOctave?.destroy();
    this.playedOctave = null;
    // a young player's wrong key shows its colour: no name under it
    if (mark && this.onPage(mark.system) && !this.colourLook) {
      const S = this.layout.staffSpace;
      const style = { fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize: `${Math.round(S * 1.1)}px`, color: PLAYED_INK };
      this.playedName = this.own(this.scene.add.text(this.origin.x + mark.x, this.origin.y + mark.nameUnder + PLAYED_NAME_GAP * S, name, style).setOrigin(0.5).setAlpha(PLAYED_NAME_ALPHA));
      // an octave off names its reason as a mark (d312): an 8 right of the played head, which stands an octave from the awaited one
      if (octave) this.playedOctave = this.own(this.scene.add.text(this.origin.x + mark.x + mark.rx + 0.5 * S, this.origin.y + mark.y, MARK.octave, style).setOrigin(0, 0.5).setAlpha(PLAYED_NAME_ALPHA));
    }
    this.drawNotes();
  }

  /**
   * The lit note's cursor box breathes until the first key (d312: the start needs no line), as a lesson's "?" box does;
   * still where motion is off.
   */
  breathe(on: boolean): void {
    this.breath?.remove();
    this.breath = null;
    this.cursorGfx.setAlpha(1);
    if (on && motionAllowed()) this.breath = this.scene.tweens.add({ targets: this.cursorGfx, alpha: BREATH_ALPHA, duration: BREATH_MS, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** True while the cursor box breathes, for tests. */
  get breathing(): boolean {
    return this.breath !== null;
  }

  /**
   * The count-in's beat over the first note awaited (d312: on the staff, not in Kiur's bubble), or none with null: the
   * number big in the section ink, above the staff; `ink` another colour (a Tempo run's count-in in the play's blue, so it
   * never reads as its lap mark, ft_1_35 rule 15), `size` its height in staff spaces.
   */
  setCountIn(beat: number | null, ink?: string, size = 1.2): void {
    this.countText?.destroy();
    this.countText = null;
    if (beat === null) return;
    const on = this.layout.notes.filter((n) => this.onPage(n.system));
    const glyph = on.find((n) => this.cursors.has(n.index)) ?? on[0];
    if (!glyph) return;
    const S = this.layout.staffSpace;
    const top = this.layout.systems[glyph.system]!.staves[glyph.staff]!.topLineY;
    // between the beat lane and the staff's top line (or the note with its stem, when it stands higher), clear of both
    const high = Math.min(top, glyph.y - S, glyph.stem?.y1 ?? Infinity, glyph.stem?.y2 ?? Infinity);
    const style = { fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize: `${Math.round(S * size)}px`, color: ink ?? this.theme.sectionInk };
    this.countText = this.own(this.scene.add.text(this.origin.x + glyph.column, this.origin.y + high + 0.15 * S, String(beat), style).setOrigin(0.5, 1));
  }

  /** The count-in's beat shown over the staff, for tests; null when none is. */
  get countInShown(): string | null {
    return this.countText?.text ?? null;
  }


  get playedOctaveShown(): boolean {
    return this.playedOctave !== null;
  }

  /** The colour a chart note is drawn in now, for tests: null for a note not on the staff. */
  noteColourOf(noteIndex: number): number | null {
    const slot = this.layout.notes.findIndex((n) => n.index === noteIndex);
    return slot < 0 ? null : this.noteColor(slot);
  }

  /** The played key's name, for tests: null when none is shown. */
  get playedShown(): string | null {
    return this.playedName?.text ?? null;
  }

  private drawPlayed(): void {
    const mark = this.played;
    if (!mark || !this.onPage(mark.system)) return;
    const g = this.notesGfx;
    if (this.colourLook) {
      // a young player's wrong key: its colour where it is written, crossed out (ft_1_61 rule 10)
      // every bubble has the same radius (a share of the staff space)
      const r = this.bubbles[0]?.r ?? mark.rx;
      g.lineStyle(this.lineWidth(), this.theme.ink, PLAYED_ALPHA);
      for (const ledger of mark.ledgerLines) g.lineBetween(ledger.x1, ledger.y, ledger.x2, ledger.y);
      // without the marks, faint and not crossed (rule 11): what was played, no more
      drawBubble(g, mark.spelling.step, this.colourLook.set, mark.x, mark.y, r, false, this.colourLook.marks ? COLOUR_PLAYED_ALPHA : COLOUR_WRONG_FAINT);
      if (this.colourLook.marks) crossOut(g, mark.x, mark.y, r * 0.95, Math.max(3, r * 0.2));
      return;
    }
    const color = this.theme.wrong;
    g.lineStyle(this.lineWidth(), this.theme.ink, PLAYED_ALPHA);
    for (const ledger of mark.ledgerLines) g.lineBetween(ledger.x1, ledger.y, ledger.x2, ledger.y);
    g.fillStyle(color, PLAYED_ALPHA).fillEllipse(mark.x, mark.y, mark.rx * 2, mark.ry * 2);
    if (mark.beyond) {
      // pinned at the limit: a small arrow right of the head says the key lies further out that way
      const S = this.layout.staffSpace;
      const ax = mark.x + mark.rx + S * 0.6;
      const dir = mark.beyond === 'above' ? -1 : 1;
      const tip = mark.y + dir * S * 0.9;
      const base = mark.y - dir * S * 0.1;
      g.fillTriangle(ax - S * 0.4, base, ax + S * 0.4, base, ax, tip);
    }
    if (mark.accidental !== null) {
      g.setAlpha(PLAYED_ALPHA);
      this.drawAccidental(g, mark.accidental, mark.accidentalX, mark.y, color);
      g.setAlpha(1);
    }
  }

  /** The graces drawn on the page shown and where each head was drawn (for tests). */
  get gracesShown(): readonly { index: number; x: number; y: number; slash: boolean }[] {
    return this.gracesDrawn;
  }

  /**
   * A grace note (core_09.AC32, d121): its ledger lines, a small filled head, its small accidental, its stem, and for a
   * slashed one a flag and the slash across the stem, all where the layout put them and at its `scale`. A grace is never
   * awaited or judged, so it keeps the ink colour, and turns grey like the notes once the playhead has passed it.
   */
  private drawGrace(grace: GraceGlyph): void {
    const S = this.layout.staffSpace;
    const k = grace.scale;
    const g = this.notesGfx;
    const color = this.isPast(grace.system, grace.x) ? PAST_GREY : this.theme.ink;
    g.lineStyle(this.lineWidth(), this.theme.ink, 1);
    for (const ledger of grace.ledgerLines) g.lineBetween(ledger.x1, ledger.y, ledger.x2, ledger.y);
    g.fillStyle(color, 1).fillEllipse(grace.x, grace.y, grace.headRx * 2, grace.headRy * 2);
    if (grace.accidental) this.drawAccidental(g, grace.accidental.alter, grace.accidental.x, grace.accidental.y, color, k);
    const stem = grace.stem;
    const thin = Math.max(1.5, S * 0.13 * k);
    g.lineStyle(thin, color, 1).lineBetween(stem.x, stem.y1, stem.x, stem.y2);
    if (grace.flag) this.drawFlagAt(stem, color, k);
    if (grace.slash) g.lineStyle(thin, color, 1).lineBetween(grace.slash.x1, grace.slash.y1, grace.slash.x2, grace.slash.y2);
    // a grace group's two beams (core_09.AC60), hung from its stem tips
    if (grace.beam) {
      const { x1, x2, y, thickness, second } = grace.beam;
      const half = thin / 2;
      g.fillStyle(color, 1).fillRect(x1 - half, y, x2 - x1 + half * 2, thickness);
      g.fillRect(x1 - half, second, x2 - x1 + half * 2, thickness);
    }
    this.gracesDrawn.push({ index: grace.index, x: grace.x, y: grace.y, slash: grace.slash !== null });
  }

  /** An ornament sign over its note (core_09.AC60), from its strokes (`ORNAMENT_STROKES`), in the ink colour, grey once passed. */
  private drawOrnament(sign: OrnamentGlyph): void {
    const S = this.layout.staffSpace;
    const color = this.isPast(sign.system, sign.x) ? PAST_GREY : this.theme.ink;
    const g = this.notesGfx;
    for (const stroke of ORNAMENT_STROKES[sign.kind]) {
      g.lineStyle(Math.max(1.5, stroke.width * S), color, 1).beginPath();
      stroke.points.forEach((p, i) => (i === 0 ? g.moveTo(sign.x + p.x * S, sign.y + p.y * S) : g.lineTo(sign.x + p.x * S, sign.y + p.y * S)));
      g.strokePath();
    }
    this.ornamentsDrawn.push({ index: sign.index, x: sign.x, y: sign.y, kind: sign.kind });
  }

  private slidesDrawn = 0;
  /** How many glissando lines are drawn on the page shown (end-to-end tests). */
  get slidesShown(): number {
    return this.slidesDrawn;
  }

  private rollsDrawn: number[] = [];
  /** How many notes each rolled chord drawn on the page shown has (end-to-end tests). */
  get rollsShown(): readonly number[] {
    return this.rollsDrawn;
  }

  /** The ornament signs drawn on the page shown (for tests: what is drawn, not only the layout). */
  get ornamentsShown(): readonly { index: number; x: number; y: number; kind: string }[] {
    return this.ornamentsDrawn;
  }

  /** A note's accidental, a courtesy one between its brackets (core_09.AC96). */
  private drawSign(g: Phaser.GameObjects.Graphics, sign: AccidentalGlyph, color: number, scale = 1): void {
    this.drawAccidental(g, sign.alter, sign.x, sign.y, color, scale);
    if (!sign.courtesy) return;
    const S = this.layout.staffSpace, half = ACCIDENTAL_BOX[accidentalKind(sign.alter)].width / 2 + 0.1;
    for (const side of [-1, 1]) {
      const points = COURTESY_ARC.map((p) => ({ x: sign.x + side * (half + p.x) * S, y: sign.y + p.y * S }));
      strokePolyline(g.lineStyle(Math.max(1.5, S * 0.12), color, 1), points);
    }
  }

  /** The wavy line before a rolled chord (core_09.AC95), grey once passed. */
  private drawRoll(roll: RollGlyph): void {
    const S = this.layout.staffSpace;
    strokePolyline(this.notesGfx.lineStyle(Math.max(2, S * 0.16), this.isPast(roll.system, roll.x) ? PAST_GREY : this.theme.ink, 1), rollPoints(roll, S));
    this.rollsDrawn.push(roll.notes.length);
  }

  /** The wavy lines of rolled chords and glissandos whose notes are all `there`. */
  private drawWaves(there: (index: number | null) => boolean): void {
    for (const roll of this.layout.rolls ?? []) if (this.onPage(roll.system) && roll.notes.every(there)) this.drawRoll(roll);
    for (const slide of this.layout.slides ?? []) if (this.onPage(slide.system) && there(slide.from) && there(slide.to)) this.drawSlide(slide);
  }

  /** The wavy line of a glissando (core_09.AC98), grey once its first note is passed. */
  private drawSlide(slide: SlideGlyph): void {
    const S = this.layout.staffSpace;
    strokePolyline(this.notesGfx.lineStyle(Math.max(2, S * 0.14), this.isPast(slide.system, slide.x1) ? PAST_GREY : this.theme.ink, 1), slidePoints(slide, S));
    this.slidesDrawn++;
  }

  /** A sharp, flat or natural centred on (cx, cy), drawn from its strokes (`ACCIDENTAL_STROKES`), at `scale` of its size (a grace's is smaller). */
  private drawAccidental(g: Phaser.GameObjects.Graphics, alter: number, cx: number, cy: number, color: number, scale = 1): void {
    const S = this.layout.staffSpace * scale;
    for (const stroke of ACCIDENTAL_STROKES[accidentalKind(alter)]) {
      g.lineStyle(Math.max(scale < 1 ? 1.5 : 2, stroke.width * S), color, 1).beginPath();
      stroke.points.forEach((p, i) => (i === 0 ? g.moveTo(cx + p.x * S, cy + p.y * S) : g.lineTo(cx + p.x * S, cy + p.y * S)));
      g.strokePath();
    }
  }

  /** A flag at the tip of an eighth's (or a slashed grace's) stem: a curl that falls away to the right (stem up) or rises (stem down), at `scale` of its size. */
  private drawFlagAt(stem: { x: number; y2: number; up: boolean }, color: number, scale = 1): void {
    const S = this.layout.staffSpace * scale;
    const g = this.notesGfx;
    const dir = stem.up ? 1 : -1; // the flag hangs down from an up stem, and sweeps up from a down stem
    g.lineStyle(Math.max(scale < 1 ? 1.5 : 2, S * 0.2), color, 1).beginPath();
    g.moveTo(stem.x, stem.y2);
    g.lineTo(stem.x + S * 0.45, stem.y2 + dir * S * 0.55);
    g.lineTo(stem.x + S * 0.85, stem.y2 + dir * S * 1.35);
    g.lineTo(stem.x + S * 0.55, stem.y2 + dir * S * 2.0);
    g.strokePath();
  }

  /** A tie: a quadratic curve that bows away from the heads (core_09.AC10), drawn as a polyline in the ink colour. */
  private drawTie(tie: TieGlyph): void {
    const S = this.layout.staffSpace;
    strokePolyline(this.notesGfx.lineStyle(Math.max(2, S * 0.13), this.theme.ink, 1), tiePoints(tie));
  }

  /** A slur (core_09.AC27): a quadratic curve from the first head to the last, in the ink colour, bowing as the layout says. */
  private drawSlur(slur: SlurGlyph): void {
    const S = this.layout.staffSpace;
    strokePolyline(this.notesGfx.lineStyle(Math.max(2, S * 0.1), this.theme.ink, 1), slurPoints(slur));
  }

  /** The colour of what stands for several notes, a beam or a bar repeat sign: theirs once all are right (the retried colour if one was). */
  private runColour(notes: readonly number[], system: number, staff: number): number {
    if (this.resting(system, staff)) return PAST_GREY;
    if (notes.some((index) => this.wrong.has(index))) return this.theme.wrong;
    const states = notes.map((index) => this.states[this.layout.notes.findIndex((n) => n.index === index)]);
    if (!states.every((state) => state === 'correct' || state === 'retried')) return this.theme.ink;
    return states.includes('retried') ? this.theme.retried : this.theme.correct;
  }

  /** The beams of a run of eighths and sixteenths, in the colour of its notes once all are right (the retried colour if one was). */
  private drawBeam(beam: BeamGlyph, ink?: number): void {
    const S = this.layout.staffSpace;
    // on a young player's staff nothing turns green or red: a colour names a note
    const color = ink ?? this.runColour(beam.notes, beam.system, beam.staff);
    const half = Math.max(2, S * 0.13) / 2;
    const top = beam.up ? beam.y : beam.y - beam.thickness;
    this.notesGfx.fillStyle(color, 1).fillRect(beam.x1 - half, top, beam.x2 - beam.x1 + half * 2, beam.thickness);
    for (const second of beam.secondary) {
      const y = beam.up ? second.y : second.y - beam.thickness;
      this.notesGfx.fillRect(second.x1 - half, y, second.x2 - second.x1 + half * 2, beam.thickness);
    }
  }

  /** A triplet's small 3, on its beam or in the gap of its bracket, the bracket's ends hooked toward the notes (core_09.AC50). */
  private drawTuplet(tuplet: TupletGlyph): void {
    const g = this.notesGfx;
    const { number, bracket } = tuplet;
    if (bracket) {
      const gap = number.height * 0.6; // half the gap the 3 sits in: half its width and a little room
      g.lineStyle(this.lineWidth(), this.theme.ink, 1);
      g.lineBetween(bracket.x1, bracket.y + bracket.hook, bracket.x1, bracket.y);
      g.lineBetween(bracket.x1, bracket.y, number.x - gap, bracket.y);
      g.lineBetween(number.x + gap, bracket.y, bracket.x2, bracket.y);
      g.lineBetween(bracket.x2, bracket.y, bracket.x2, bracket.y + bracket.hook);
    }
    this.drawNumber(g, number.value, number.x, number.y, number.height);
  }

  /**
   * A highlight box around the awaited note on its own staff, and an arrow on the outer side so it never relies on colour alone.
   * The box is drawn on its own layer between the paper and the staff lines, so the lines and ledger lines always show through it.
   */
  private drawCursor(n: NoteGlyph, sign: 'arrow' | 'hat' | 'none'): void {
    const S = this.layout.staffSpace;
    const staff = this.layout.systems[n.system]!.staves[n.staff]!;
    const halfWidth = S * 1.25;
    // the box takes in the chord's accidentals, which stand left of the heads
    const left = n.accidentalLeft === null ? n.column - halfWidth : Math.min(n.column - halfWidth, n.accidentalLeft - 0.3 * S);
    this.cursorGfx.fillStyle(this.cursorInk?.box ?? this.theme.cursorFill, 1).fillRoundedRect(left, staff.topLineY - 1.2 * S, n.column + halfWidth - left, 6.4 * S, S * 0.4);
    // The arrow is drawn on the notes layer (cleared with it in drawNotes), so it keeps full alpha.
    const a = this.notesGfx;
    const tipY = staff.arrow.tipY;
    if (sign === 'none') return;
    if (sign === 'hat') {
      // under a staff alone between the box and the arrow's place, clear of a note on ledger lines; over a small grand staff larger
      if (staff.arrow.direction === 'up') this.drawHat(n.column, Math.max(tipY - 1.3 * S, n.y + 1.6 * S), S);
      else this.drawHat(n.column, tipY + 0.1 * S, 1.35 * S);
      return;
    }
    a.fillStyle(this.cursorInk?.arrow ?? this.theme.cursor, 1);
    if (staff.arrow.direction === 'up') a.fillTriangle(n.column, tipY - S * 0.9, n.column - S * 0.6, tipY, n.column + S * 0.6, tipY);
    else a.fillTriangle(n.column, tipY + S * 0.9, n.column - S * 0.6, tipY, n.column + S * 0.6, tipY);
  }

  /** The academic hat on a gold disc about (x, y): a flat board, the cap under it and the tassel, in ink. */
  private drawHat(x: number, y: number, size: number): void {
    const S = size * this.hatScale, g = this.notesGfx;
    const at = (dx: number, dy: number) => new Phaser.Math.Vector2(x + dx * S, y + dy * S);
    g.fillStyle(HAT_DISC, 1).fillCircle(x, y, 0.95 * S);
    g.lineStyle(this.lineWidth(), this.theme.ink, 1).strokeCircle(x, y, 0.95 * S);
    g.fillStyle(this.theme.ink, 1);
    g.fillPoints([at(0, -0.5), at(0.72, -0.15), at(0, 0.2), at(-0.72, -0.15)], true);
    g.fillPoints([at(-0.38, 0.12), at(0, 0.3), at(0.38, 0.12), at(0.38, 0.4), at(0, 0.56), at(-0.38, 0.4)], true);
    g.lineBetween(x + 0.62 * S, y - 0.15 * S, x + 0.62 * S, y + 0.4 * S);
  }
}

/** The layout of a strip's first window (`layout.scroll`): the lines of a page and the window's height, for the sheet under it. */
function firstWindow(layout: StaffLayout): StaffLayout {
  const lines = (system: number) => system < layout.linesPerPage;
  return {
    ...layout, height: layout.scroll?.view ?? layout.height, systems: layout.systems.filter((s) => lines(s.index)),
    staffLines: layout.staffLines.filter((l) => lines(l.system)), clefs: layout.clefs.filter((c) => lines(c.system)), ...(layout.clefChanges ? { clefChanges: layout.clefChanges.filter((c) => lines(c.system)) } : {}), braces: layout.braces.filter((b) => lines(b.system)),
  };
}

/**
 * One text per note slot, made the first time it is shown: a concert piece has thousands of notes, and each Phaser text is a
 * canvas and a texture of its own, so making every name, finger and score up front froze the game for seconds on opening.
 */
class LazyTexts {
  private readonly texts = new Map<number, Phaser.GameObjects.Text>();

  /** `make` returns null for a slot that has no such text (a note with no chord name). */
  constructor(private readonly make: (slot: number) => Phaser.GameObjects.Text | null) {}

  /** Shows the slot's text, making it if need be, and returns it; hides it if made and returns null when `on` is false. */
  show(slot: number, on: boolean): Phaser.GameObjects.Text | null {
    let text = this.texts.get(slot) ?? null;
    if (!on) {
      text?.setVisible(false);
      return null;
    }
    if (!text) {
      text = this.make(slot);
      if (!text) return null;
      this.texts.set(slot, text);
    }
    return text.setVisible(true);
  }

  /** The slot's text if it was made, for tests and the page's fade. */
  peek(slot: number): Phaser.GameObjects.Text | null {
    return this.texts.get(slot) ?? null;
  }

  made(): Phaser.GameObjects.Text[] {
    return [...this.texts.values()];
  }
}
