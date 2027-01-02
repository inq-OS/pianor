/**
 * Pure staff layout: turns a Chart and a viewport into positioned glyph data. No drawing, no Phaser.
 * Views (src/game/ui/staff) only draw what this returns. Units are logical pixels, origin top-left.
 *
 * One staff for a one-handed piece, a grand staff (treble above bass, joined by a brace, sharing bar lines and one time axis)
 * for a piece with two played tracks. Supported subset: one or two voices per track (d164: in a bar of two, voice 1 stems up, voice 2 down), whole to sixteenth notes and rests, dotted halves, quarters and eighths (eighths
 * and sixteenths are beamed by the meter's groups, `beams.ts`; a lone one has its flags), triplets drawn at their written value with a 3 (core_09.AC50), key signatures and key changes at bar lines (core_09.AC57), one meter, sharps,
 * flats and naturals (docs/notation.md sections 4 and 5). Notes of one track that start together and have one length are a chord: one column of heads
 * (a second is drawn with its upper or lower head on the other side of the stem), one stem and its flags or beams, and its accidentals stacked in columns
 * to the left. Anything else throws `UnsupportedNotationError` (more than two voices in a staff, a key change inside a bar), so a piece the renderer
 * cannot show faithfully never shows wrongly; the piece linter keeps such pieces out of levels.
 */
import type { Articulation } from '../chart/articulations.ts';
import { glissandosOf } from '../chart/glissando.ts';
import { rollPlaces } from '../chart/rolled.ts';
import { leaningOf, type Leaning } from '../chart/leaning.ts';
import { clefsOf, type ClefChange } from '../chart/clefs.ts';
import { isHairpin } from '../chart/directions.ts';
import { layoutBreaths, layoutHandSlurs } from './betweenHands.ts';
import { keyAt, printedAccidentals, remindedAccidentals } from '../chart/key.ts';
import { ledgerLinePositions, staffPosition, type Clef } from '../chart/pitch.ts';
import type { Chart, ChartGrace, ChartNote, ChartRest, ChartTrack, ChartTuplet } from '../chart/schema.ts';
import { tupletOf, writtenDurOf } from '../chart/tuplets.ts';
import { NOTE_TICKS, PPQ, beamStarts, beamTicks, eighthBeamTicks, meterAt, noteLengthOf, ticksPerBar, type Meter } from '../chart/time.ts';
import { barLeads } from '../chart/shortBars.ts';
import { isJump, roadTick } from '../chart/roadMap.ts';
import { cellRooms, layoutBarRepeats, layoutRestRuns, lineCells, restRunOf, shareRestRuns } from './barSigns.ts';
import { tieLinks } from '../chart/ties.ts';
import { planBeams, type BeamInput, type BeamRun } from './beams.ts';
import { ROLL_GAP, ROLL_WIDTH, SLIDE_ROOM, layoutWaves } from './rolls.ts';
import { touchRoomAbove } from './touchMarks.ts';
import { DOUBLE_STEP } from './barlines.ts';
import { ROAD_MIDDLE, ROAD_ROOM, layoutRoad } from './roadSigns.ts';
import { chordNameText, chordSymbols } from '../chart/chordSymbols.ts';
import { placeChords } from './chordLine.ts';
import { asPrinted } from '../chart/octaveLines.ts';
import { clearEndings, hasInnerOctave, layoutOctaveLines, octaveRoom } from './octaveLines.ts';
import { PEDAL_ROOM, hasPedal, layoutPedals, lowestUnder } from './pedal.ts';
import { NAME_ROW_ROOM, nameSide, nameSize, rowNames, type NameSide } from './nameRow.ts';
import { WORD_MIDDLE, WORD_ROOM, layoutWords, wordGap, wordsOn } from './words.ts';
import { chordNotesLabel, noteLabel, type NoteNaming } from '../text/noteName.ts';
import { LABEL_HALF, LABEL_LINE, SCORE_STEP, clearNames, layoutHairpins, placeGapDynamics, type GapInk } from './staffGap.ts';
import { ACCIDENTAL_BOX, COURTESY_BRACKET, accidentalColumns, accidentalKind, keyChangeSigns, keySignaturePositions, signRooms } from './accidentals.ts';
import type { NoteValue, StaffLayoutOptions, BarSpacing, StaffReserve, NoteGlyph, GraceGlyph, OrnamentGlyph, ArticulationGlyph, RestGlyph, BeamGlyph, TieGlyph, SlurGlyph, HairpinGlyph, TupletGlyph, EndingGlyph, KeyAccidentalGlyph, StaffInfo, SystemLayout, BarLayout, BarRoom, TimeSignatureLayout, StaffLayout } from './staffTypes.ts';

export type { AccidentalGlyph, RollGlyph, SlideGlyph, NoteValue, StaffLayoutOptions, BarSpacing, NoteGlyph, BeamGlyph, TieGlyph, SlurGlyph, TupletGlyph, BarLayout, StaffLayout } from './staffTypes.ts';
export { LABEL_LINE } from './staffGap.ts';
export { ACCIDENTAL_BOX, accidentalColumns, accidentalKind, keySignaturePositions, type AccidentalKind } from './accidentals.ts';

export class UnsupportedNotationError extends Error {}

const DRAWN_VALUES: readonly NoteValue[] = ['whole', 'half', 'quarter', 'eighth', 'sixteenth', 'thirtySecond'];

/** The staff space range, in pixels between two staff lines (d010): the layout picks the largest that fits. */
export const MIN_STAFF_SPACE = 8;
export const MAX_STAFF_SPACE = 32;

export function noteValueOf(dur: number): NoteValue {
  const value = noteLengthOf(dur, DRAWN_VALUES);
  if (value) return value;
  throw new UnsupportedNotationError(`unsupported note length of ${dur} ticks (the staff draws whole to thirty-second notes, with one or two dots on a half, quarter, eighth or sixteenth, one on a whole)`);
}

/** The dotted lengths drawn, each as the value that carries the dots (core_09.AC37, AC41, AC76). */
const DOTTED: readonly { ticks: number; value: NoteValue; dots: 1 | 2 }[] = [
  { ticks: NOTE_TICKS.dottedWhole, value: 'whole', dots: 1 },
  { ticks: NOTE_TICKS.dottedHalf, value: 'half', dots: 1 },
  { ticks: NOTE_TICKS.dottedQuarter, value: 'quarter', dots: 1 },
  { ticks: NOTE_TICKS.dottedEighth, value: 'eighth', dots: 1 },
  { ticks: NOTE_TICKS.dottedSixteenth, value: 'sixteenth', dots: 1 },
  { ticks: NOTE_TICKS.doubleDottedHalf, value: 'half', dots: 2 },
  { ticks: NOTE_TICKS.doubleDottedQuarter, value: 'quarter', dots: 2 },
  { ticks: NOTE_TICKS.doubleDottedEighth, value: 'eighth', dots: 2 },
];

/** Whether a note has the wide head of a whole note, dotted or not (core_09.AC124). */
const isWhole = ({ dur }: { dur: number }): boolean => dur === NOTE_TICKS.whole || dur === NOTE_TICKS.dottedWhole;

/** A note's or rest's drawn shape: its value, whether it carries a dot, and whether a second one (core_09.AC76). */
export function noteShapeOf(dur: number): { value: NoteValue; dotted: boolean; double: boolean } {
  const dotted = DOTTED.find((d) => d.ticks === dur);
  return dotted ? { value: dotted.value, dotted: true, double: dotted.dots === 2 } : { value: noteValueOf(dur), dotted: false, double: false };
}

/** The flags (or beams) a value carries: one on an eighth, two on a sixteenth, three on a thirty-second. */
export const FLAGS_OF: Readonly<Record<NoteValue, number>> = { whole: 0, half: 0, quarter: 0, eighth: 1, sixteenth: 2, thirtySecond: 3 };
/** How far right of the first dot the second stands, in staff spaces. */
const SECOND_DOT = 0.5;

const MARGIN_X = 2; // all in staff spaces
const MARGIN_Y = 1;
/** With a run's or a section's marks over the first line (`markRoom`) the lines stand this much lower on the sheet, at the same size. */
const MARK_SHIFT = 0.3;
/** The key signature: its first accidental is centred `KEY_HALF` from the left of `KEY_START` (after the clef), and each one takes `KEY_STEP`. */
const KEY_START = 3.6;
const KEY_HALF = 0.6;
const KEY_STEP = 1.15;
/** The signs of a key change inside a line (core_09.AC57) start this far right of the double bar line, in staff spaces. */
const KEY_CHANGE_LEFT = 0.6;
/** More room a key change leaves when a repeat starts in its bar, for the repeat sign after the signs. */
const KEY_CHANGE_REPEAT = 1.2;
/** The clear gap from the ink of the key signature's last sign to the time signature's digits; without a key it starts at 5 spaces, as before. */
const KEY_TIME_GAP = 0.4;
/** From the time signature to the first bar's inner edge (7 spaces in all with no key, as before). */
const TIME_TO_BARS = 2;
/** Gap between an accidental and the ink to its right, and the distance between two columns of a chord's accidentals. */
const ACCIDENTAL_GAP = 0.2;
const ACCIDENTAL_COLUMN = 1.2;
/** Half the width of a ledger line, in staff spaces (drawn from x - 1.05 to x + 1.05, see `ledgerLines`). */
const LEDGER_HALF = 1.05;
/** How far a notehead reaches to the left, in staff spaces, where its accidental goes: its half width, or the ledger line it sits on. */
function headReach(position: number, halfWidth: number): number {
  return ledgerLinePositions(position).length > 0 ? Math.max(halfWidth, LEDGER_HALF) : halfWidth;
}
const SYSTEM_GAP = 0.8;
/** The short gap between the staves of a grand staff, from the bottom line of one to the top line of the other. */
const SHORT_GAP = 2;
/** The room for the dynamic marks and hairpins between the staves beside an octave line there, in staff spaces. */
const MARK_ROOM = 1.6;
/** What the short gap grows by where the top staff has hairpins, so one stands clear of a middle C of either hand (core_09.AC86). */
const HAIRPIN_GAP = 2;
/** How far under the hint labels a dynamic mark sits, in staff spaces (core_09.AC15). */
const DYNAMIC_DROP = 1.6;
const WORD_DROP = 2; // the same for a word, whose letters reach lower
const ARROW_ROOM = 1.1; // the cursor arrow beyond the outermost label
const BAR_PAD_LEFT = 1.6;
/** Room after the last note of a bar, before its bar line (the playhead leads by it, see `playheadAt`). */
export const BAR_PAD_RIGHT = 0.8;
const MIN_SLOT = 2.6;
const STEM_POSITIONS = 7;
/** A grace note (core_09.AC32, d121): its head, stem and marks at this share of a normal note's size. */
const GRACE_SCALE = 0.6;
/** The stem of a long appoggiatura's small note, in staff spaces. */
const SMALL_STEM = 2.1;
/** Staff spaces between a grace's ink and the ink of its main note (its accidentals or heads), and the clear room kept after the grace's room, from the note before. */
const GRACE_GAP = 0.4;
const GRACE_CLEAR = 0.5;
/** How far a grace's slash reaches either side of its stem, in staff spaces. */
const GRACE_SLASH = 0.3;
/** Staff spaces between the ink of two graces of one group (core_09.AC60). */
const GRACE_STEP_GAP = 0.25;
/** How far an eighth's flag reaches right of its stem at normal size, in staff spaces (as `StaffView` draws it). */
const FLAG_REACH = 0.85;
/** Gap between a tie and the grace in front of its tied-to note, in staff spaces. */
const GRACE_TIE_GAP = 0.2;
/** Gap between a beam and the ink of a grace that stands under (or over) it, in staff spaces. */
const GRACE_BEAM_GAP = 0.3;
/**
 * A triplet's number (core_09.AC50, d163): its height, the gap from the beam or the ink to it, and the room the rooms keep
 * for it beyond the notes; a bracket's hooks reach this far toward the notes. In staff spaces.
 */
const TUPLET_DIGIT = 1.1;
const TUPLET_GAP = 0.35;
const TUPLET_ROOM = TUPLET_GAP + TUPLET_DIGIT + 0.2;
const TUPLET_HOOK = 0.5;
/** An ornament sign's box and its gap over the note or staff, in staff spaces (core_09.AC60). */
export const ORNAMENT_BOX = { width: 2, height: 1.2 };
const ORNAMENT_GAP = 0.5;
const ORNAMENT_ROOM = ORNAMENT_GAP + ORNAMENT_BOX.height;
/** How far a quarter or eighth rest reaches up and down from the middle line, in staff spaces. */
const REST_REACH = 1.5;

/** Where the time signature starts, in staff spaces from the staff's left edge: after the key signature when there is one. */
const timeSignatureX = (fifths: number) => {
  if (fifths === 0) return 5;
  const lastSign = KEY_START + KEY_HALF + KEY_STEP * (Math.abs(fifths) - 1);
  const digitHalf = (GLYPH.timeSignature.digitHeight * 3) / 10; // a digit is 3 cells of a 5-cell height wide, as the view draws it
  return lastSign + ACCIDENTAL_BOX.sharp.width / 2 + KEY_TIME_GAP + digitHalf;
};

/** How wide the sign of common or cut time is, in staff spaces (core_09.AC102). */
export const METER_SIGN_WIDTH = 1.6;
/** How far it stands to the right of where the digits, which are narrower, have their middle. */
const METER_SIGN_SHIFT = 0.25;

/** A time signature on one staff of a system, its digits centred on `x`. */
function timeSignatureAt(system: number, st: StaffInfo, meter: Meter, x: number, S: number): TimeSignatureLayout {
  return {
    system, staff: st.index, num: meter.num, den: meter.den, ...(meter.sign ? { sign: meter.sign } : {}), x: meter.sign ? x + METER_SIGN_SHIFT * S : x,
    yNum: st.topLineY + GLYPH.timeSignature.numY * S, yDen: st.topLineY + GLYPH.timeSignature.denY * S, digitHeight: GLYPH.timeSignature.digitHeight * S,
  };
}

/** The room a bar gives its accidentals at `tick`, in staff spaces: each accidental's room opens from its `from` to its `at` (ramp). */
export function accidentalRoomAt(bar: Pick<BarLayout, 'rooms'>, tick: number): number {
  let total = 0;
  for (const r of bar.rooms) {
    const share = r.at === r.from ? (tick >= r.at ? 1 : 0) : Math.min(1, Math.max(0, (tick - r.from) / (r.at - r.from)));
    total += r.room * share;
  }
  return total;
}

/** The heads a chord's stem-down seconds move to the left of its column (true for each displaced head). */
function displacedHeads(positions: readonly number[], up: boolean): Set<number> {
  const fromBase = up ? positions.map((_, i) => i) : positions.map((_, i) => positions.length - 1 - i);
  const displaced = new Set<number>();
  fromBase.forEach((i, k) => {
    const before = fromBase[k - 1];
    if (before !== undefined && !displaced.has(before) && Math.abs(positions[i]! - positions[before]!) === 1) displaced.add(i);
  });
  return displaced;
}

/** One staff of the piece: its track and its notes and rests, with their chart indexes, and the grace notes it draws. */
interface StaffSpec {
  track: ChartTrack;
  notes: { note: ChartNote; index: number }[];
  rests: { rest: ChartRest; index: number }[];
  /** The graces of this track that sit on a note of it: the chart grace index, and the chart index and bar of the main note. */
  graces: { grace: ChartGrace; index: number; main: number; bar: number }[];
  /** The tuplets of this track (core_09.AC49), with their chart index. */
  tuplets: { tuplet: ChartTuplet; index: number }[];
  /** Bars where this track has a second voice (d164): there voice 1's stems point up and voice 2's down, whatever the pitch. */
  twoVoiceBars: ReadonlySet<number>;
  /** The small notes of its long appoggiaturas (core_09.AC97). */
  smallNotes: ReadonlySet<ChartNote>;
  /** A rhythm on one line (`StaffLayoutOptions.oneLine`). */
  oneLine: boolean;
  /** The clef its notes are written in at a tick, and where it changes (core_09.AC90). */
  clefAt: ClefAt;
  clefChanges: readonly ClefChange[];
}

type ClefAt = (tick: number) => Clef;

/** The stem direction two voices give a note of `voice` in `bar` (core_09.AC53): up in voice 1, down in voice 2; up on one line; undefined in a bar of one voice. */
function voiceStemUp(spec: Pick<StaffSpec, 'twoVoiceBars' | 'oneLine' | 'smallNotes'>, note: ChartNote): boolean | undefined {
  if (spec.oneLine) return true;
  // a small note's stem points up, as a grace's does (core_09.AC97)
  return spec.twoVoiceBars.has(note.bar) ? note.voice === 1 : spec.smallNotes.has(note) || undefined;
}

/** The accidentals of every drawn staff: which are printed, their chord columns, and the room each tick needs. */
interface AccidentalPlan {
  /** The printed alter of each note (chart note index) that prints an accidental. */
  alterOf: Map<number, number>;
  /** The column of each printed accidental in its chord. */
  columnOf: Map<number, number>;
  /** How far left of the column the first accidental column starts, past the heads of its tick (both voices), in staff spaces. */
  offsetOf: Map<number, number>;
  /** Per bar index: the rooms of its accidental ticks, and their total. */
  roomsOf: Map<number, BarRoom[]>;
  roomTotalOf: Map<number, number>;
  /** The largest `roomTotal` of any bar: a bar needs at least this much more width. */
  maxRoomTotal: number;
  /** The notes whose accidental is a courtesy one, in brackets (core_09.AC96), and per note how much wider the columns of its chord are for them. */
  courtesy: Set<number>;
  bracketOf: Map<number, number>;
  /** Per note of a rolled chord (core_09.AC95): how far left of its column the middle of the wavy line stands, in staff spaces. */
  rollOf: Map<number, number>;
  /** Per chart note: how far its chord reaches left of its column, in staff spaces (its accidentals, or its heads and ledger lines). */
  leftOf: Map<number, number>;
  /** The printed alter of each grace (chart grace index) that prints an accidental, as for a note. */
  graceAlterOf: Map<number, number>;
  /** Per clef change inside a bar (`track/tick`): how far the ink of its staff reaches left of the column it stands before, in staff spaces. */
  clefLeftOf: Map<string, number>;
  /** Per tick inside a bar where the parts change (core_09.AC115): how far left of the notes the double bar line stands. */
  partLineLeftOf: Map<number, number>;
}

/**
 * How far a grace reaches either side of its head, in staff spaces: `left` includes its accidental, which sits left of it.
 * The head, its ledger lines, an acciaccatura's slash and (on an up stem) its flag set the reach to the right; the left
 * reach is taken as at least the right one, which also covers the slash of a grace with its stem down.
 */
/** The graces of a staff by main note, each group in its playing order (core_09.AC60). */
function graceGroupsOf(s: Pick<StaffSpec, 'graces'>): StaffSpec['graces'][] {
  const byMain = new Map<number, StaffSpec['graces']>();
  for (const g of s.graces) byMain.set(g.main, [...(byMain.get(g.main) ?? []), g]);
  return [...byMain.values()];
}

/**
 * The sides of the `k`th grace of a group: a single grace as `graceSides`; in a group of two or more the stems point up
 * and are beamed (no flag), and the slash, when the group has one, crosses the first stem only.
 */
function graceSidesIn(spec: StaffSpec, group: StaffSpec['graces'], k: number, alter: number | null): { left: number; right: number; reach: number } {
  const g = group[k]!.grace;
  const position = staffPosition(g.pitch.spelling, spec.clefAt(g.tick));
  if (group.length === 1) return graceSides(alter, g.slash, position, graceStemUp(spec, group));
  return graceSides(alter, g.slash && k === 0, position, false);
}

/**
 * A grace's stem points up whatever its pitch, as printed music has it (a small head on a down stem reads like a flat);
 * down only alone before a note of voice 2 in a bar of two voices, as that voice's stems do (core_09.AC32).
 */
function graceStemUp(spec: Pick<StaffSpec, 'twoVoiceBars'>, group: StaffSpec['graces']): boolean {
  const { grace, bar } = group[0]!;
  return group.length > 1 || !spec.twoVoiceBars.has(bar) || grace.voice === 1;
}

/** `flagUp`: the grace has a stem of its own that points up, so its flag reaches right. */
function graceSides(alter: number | null, slash: boolean, position: number, flagUp: boolean): { left: number; right: number; reach: number } {
  const headR = GLYPH.head.rx * GRACE_SCALE;
  // as for a normal head, the accidental stands clear of the head's ledger line
  const reach = headReach(position, GLYPH.head.rx) * GRACE_SCALE;
  const flagRight = slash && flagUp ? headR + FLAG_REACH * GRACE_SCALE : 0;
  const right = Math.max(reach, slash ? headR + GRACE_SLASH : 0, flagRight);
  const accidentalLeft = alter === null ? 0 : reach + (ACCIDENTAL_GAP + ACCIDENTAL_BOX[accidentalKind(alter)].width) * GRACE_SCALE;
  return { left: Math.max(right, accidentalLeft), right, reach };
}

/** A glissando's line has room before the note it goes to, however short the note it leaves (core_09.AC98). */
function slideRooms(chart: Chart, leftOf: ReadonlyMap<number, number>, roomByTick: Map<number, { bar: number; room: number }>): void {
  for (const { to } of glissandosOf(chart)) {
    const { tick, bar } = chart.notes[to]!;
    if (leftOf.has(to)) roomByTick.set(tick, { bar, room: Math.max(leftOf.get(to)!, roomByTick.get(tick)?.room ?? 0) + SLIDE_ROOM });
  }
}

function planAccidentals(chart: Chart, staves: readonly StaffSpec[], reminders: boolean): AccidentalPlan {
  const bars = chart.bars;
  const alterOf = new Map<number, number>();
  const columnOf = new Map<number, number>();
  const leftOf = new Map<number, number>();
  const graceAlterOf = new Map<number, number>();
  const offsetOf = new Map<number, number>();
  const courtesy = new Set<number>(), bracketOf = new Map<number, number>(), rollOf = new Map<number, number>();
  const rolls = rollPlaces(chart);
  const roomByTick = new Map<number, { bar: number; room: number }>();
  const onsets = new Set<number>();
  for (const s of staves) {
    for (const { note } of s.notes) onsets.add(note.tick);
    for (const { rest } of s.rests) onsets.add(rest.tick);
    // A grace comes before the notes of its tick in bar order, so it prints its accidental first, as it is read. What is
    // printed is read from the whole staff, both voices in time order: a sign holds on its line to the bar line whatever
    // the stem, so a voice that sounds otherwise than the other voice's last note on that line prints its sign (d164).
    const items = [
      ...s.notes.map(({ note, index }) => ({ index, grace: false, tick: note.tick, midi: note.midi, spelling: note.spelling, bar: note.bar, tieNext: note.tieNext === true })),
      ...s.graces.map(({ grace, index, bar }) => ({ index, grace: true, tick: grace.tick, midi: grace.pitch.midi, spelling: grace.pitch.spelling, bar, tieNext: false })),
    ].sort((a, b) => a.tick - b.tick || Number(b.grace) - Number(a.grace) || a.midi - b.midi);
    const written = items.map((item) => ({
      step: item.spelling.step, octave: item.spelling.octave, alter: item.spelling.alter, tick: item.tick, bar: item.bar, tieNext: item.tieNext,
    }));
    const needed = printedAccidentals(written, chart.keyMap), printed = reminders ? remindedAccidentals(written, needed, chart.keyMap) : needed;
    const printedOf = new Map<number, number | null>();
    items.forEach((item, i) => {
      const alter = printed[i] ?? null;
      if (!item.grace && alter === null && chart.notes[item.index]!.courtesy) {
        courtesy.add(item.index);
        printedOf.set(item.index, item.spelling.alter);
      } else if (!item.grace) printedOf.set(item.index, alter);
      else if (alter !== null) graceAlterOf.set(item.index, alter);
    });
    // The accidentals of one tick stand in columns left of all its heads, of both voices (d164). Each chord points its
    // stem as it is drawn: its beamed run's way, its voice's, or its own.
    const groups = chordGroups(s.notes, s.clefAt);
    const runUp = runDirections(staffBeams(chart, groups, s.clefAt, s), groups);
    const byTick = new Map<number, { note: ChartNote; index: number }[][]>();
    for (const g of groups) byTick.set(g[0]!.note.tick, [...(byTick.get(g[0]!.note.tick) ?? []), g]);
    for (const voiceGroups of byTick.values()) {
      const group = voiceGroups.flat();
      const positions = group.map((e) => staffPosition(e.note.spelling, s.clefAt(e.note.tick)));
      const alters = group.map((e) => printedOf.get(e.index) ?? null);
      const columns = accidentalColumns(positions.map((position, i) => ({ position, alter: alters[i]!, courtesy: courtesy.has(group[i]!.index) })));
      const maxColumn = Math.max(-1, ...columns);
      const first = group[0]!.note;
      const headRx = isWhole(first) ? 0.8 : 0.65;
      // a stem-down second puts a head left of the column
      const downSecond = voiceGroups.some((g) => {
        const ps = g.map((e) => staffPosition(e.note.spelling, s.clefAt(e.note.tick)));
        const up = runUp.get(g[0]!.index) ?? voiceStemUp(s, g[0]!.note) ?? chordStemUp(ps[0]!, ps[ps.length - 1]!);
        return !up && displacedHeads(ps, up).size > 0;
      });
      // how far the heads reach left (with a stem-down second on the left), before any accidental
      const plainLeft = Math.max(...positions.map((p) => headReach(p, headRx))) + (downSecond ? 2 * headRx : 0);
      // a rolled chord's wavy line stands left of all the ink of its tick
      const withRoll = (left: number) => {
        if (!group.some((e) => rolls.has(e.index))) return left;
        for (const e of group) if (rolls.has(e.index)) rollOf.set(e.index, left + ROLL_GAP + ROLL_WIDTH / 2);
        return left + ROLL_GAP + ROLL_WIDTH;
      };
      const makeRoom = (room: number) => roomByTick.set(first.tick, { bar: first.bar, room: Math.max(room, roomByTick.get(first.tick)?.room ?? 0) });
      if (maxColumn < 0) {
        const left = withRoll(plainLeft);
        group.forEach((e) => leftOf.set(e.index, left));
        if (left > plainLeft) makeRoom(left);
        continue;
      }
      const bracket = group.some((e) => courtesy.has(e.index)) ? 2 * COURTESY_BRACKET.width : 0;
      const reach = Math.max(...positions.flatMap((p, i) => (columns[i]! >= 0 ? [headReach(p, headRx)] : [])));
      const leftOffset = reach + (downSecond ? 2 * headRx : 0);
      group.forEach((e, i) => {
        if (columns[i]! >= 0) {
          alterOf.set(e.index, alters[i]!);
          columnOf.set(e.index, columns[i]!);
          offsetOf.set(e.index, leftOffset);
          bracketOf.set(e.index, bracket);
        }
      });
      const signs = leftOffset + ACCIDENTAL_GAP + maxColumn * (ACCIDENTAL_COLUMN + bracket) + ACCIDENTAL_BOX.sharp.width + bracket;
      const left = withRoll(Math.max(signs, plainLeft));
      group.forEach((e) => leftOf.set(e.index, left));
      makeRoom(rollOf.has(group[0]!.index) ? left : signs);
    }
  }
  // A grace's room (core_09.AC32) is all the ink left of its main note's column: the main chord's accidentals or heads
  // (`leftOf`), the gap, the grace with its accidental, and a clear margin. It holds the accidental room of that tick, so
  // it takes the larger of the two, never their sum.
  // A grace group (core_09.AC60) stands side by side, so its room is the sum of its graces' ink and the gaps between them.
  const graceLeft = new Map<string, number>();
  for (const s of staves) {
    for (const group of graceGroupsOf(s)) {
      const widths = group.map((g, k) => graceSidesIn(s, group, k, graceAlterOf.get(g.index) ?? null));
      const ink = widths.reduce((sum, w) => sum + w.left + w.right, 0) + (group.length - 1) * GRACE_STEP_GAP;
      const g = group[0]!;
      const room = leftOf.get(g.main)! + GRACE_GAP + ink + GRACE_CLEAR;
      const tick = g.grace.tick;
      graceLeft.set(`${s.track.id}/${tick}`, Math.max(room - GRACE_CLEAR, graceLeft.get(`${s.track.id}/${tick}`) ?? 0));
      roomByTick.set(tick, { bar: g.bar, room: Math.max(room, roomByTick.get(tick)?.room ?? 0) });
    }
  }
  slideRooms(chart, leftOf, roomByTick);
  const sortedOnsets = [...onsets].sort((a, b) => a - b);
  const { clefLeftOf, lineEnds } = planClefs(chart, staves, leftOf, graceLeft, roomByTick), partLineLeftOf = planPartLines(chart, staves, leftOf, roomByTick);
  const roomsOf = new Map<number, BarRoom[]>();
  const roomTotalOf = new Map<number, number>();
  for (const tick of [...roomByTick.keys()].sort((a, b) => a - b)) {
    const { bar, room } = roomByTick.get(tick)!;
    const start = bars[bar]!.startTick;
    const earlier = sortedOnsets.filter((t) => t < tick && t >= start);
    const from = earlier.length > 0 ? earlier[earlier.length - 1]! : start;
    roomsOf.set(bar, [...(roomsOf.get(bar) ?? []), { from, at: tick, room }]);
    roomTotalOf.set(bar, (roomTotalOf.get(bar) ?? 0) + room);
  }
  // a clef that changes at a bar line stands before that line, so the bar before it is the one that gives the room
  for (const [bar, room] of lineEnds) {
    const { startTick, endTick } = bars[bar]!;
    const from = sortedOnsets.filter((t) => t >= startTick && t < endTick).at(-1) ?? startTick;
    roomsOf.set(bar, [...(roomsOf.get(bar) ?? []), { from, at: endTick, room }]);
    roomTotalOf.set(bar, (roomTotalOf.get(bar) ?? 0) + room);
  }
  return { alterOf, columnOf, offsetOf, roomsOf, roomTotalOf, maxRoomTotal: Math.max(0, ...roomTotalOf.values()), courtesy, bracketOf, rollOf, leftOf, graceAlterOf, clefLeftOf, partLineLeftOf };
}

/** The size of a clef written inside the music against the one at a line's start, and the clear room on each side of it, in staff spaces. */
const SMALL_CLEF = 0.72, CLEF_GAP = 0.35;
const REPEAT_DOTS = 0.55;
/** The left reach of a rest (or nothing) a clef stands before. */
const REST_LEFT = 0.8;

/**
 * The room of the clefs written inside the music (core_09.AC90): one inside a bar stands before all the ink of its staff's
 * notes at its tick, which is widened in `roomByTick`; one at a bar line stands before the line, in the bar that ends there
 * (`lineEnds`, by bar).
 */
function planClefs(chart: Chart, staves: readonly StaffSpec[], leftOf: ReadonlyMap<number, number>, graceLeft: ReadonlyMap<string, number>, roomByTick: Map<number, { bar: number; room: number }>): { clefLeftOf: Map<string, number>; lineEnds: Map<number, number> } {
  const clefLeftOf = new Map<string, number>(), lineEnds = new Map<number, number>();
  for (const s of staves) for (const { tick, clef } of s.clefChanges) {
    const bar = chart.bars.find((b) => tick >= b.startTick && tick < b.endTick)!, own = clefWidth(clef) + 2 * CLEF_GAP;
    if (tick === bar.startTick) {
      lineEnds.set(bar.index - 1, Math.max(own + repeatReach(chart, bar.index - 1), lineEnds.get(bar.index - 1) ?? 0));
      continue;
    }
    const key = `${s.track.id}/${tick}`;
    const left = Math.max(REST_LEFT, graceLeft.get(key) ?? 0, ...s.notes.filter((e) => e.note.tick === tick).map((e) => leftOf.get(e.index)!));
    clefLeftOf.set(key, left);
    roomByTick.set(tick, { bar: bar.index, room: Math.max(left + own, roomByTick.get(tick)?.room ?? 0) });
  }
  return { clefLeftOf, lineEnds };
}

/** The clear room on each side of a double bar line inside a bar, in staff spaces. */
const PART_LINE_GAP = 0.45;

/** The ticks inside bars where the parts of a piece change at a sign of the road (core_09.AC115), each with its bar. */
const partLines = (chart: Chart): Map<number, number> => new Map((chart.roadMap ?? []).flatMap((s) => (s.upbeat === undefined ? [] : [[roadTick(s, chart.bars), s.bar] as const])));

/** The room of the double bar lines inside bars, each before all the ink at its tick; returns how far left of the notes each stands, by tick. */
function planPartLines(chart: Chart, staves: readonly StaffSpec[], leftOf: ReadonlyMap<number, number>, roomByTick: Map<number, { bar: number; room: number }>): Map<number, number> {
  const out = new Map<number, number>();
  for (const [tick, bar] of partLines(chart)) {
    const left = Math.max(REST_LEFT, roomByTick.get(tick)?.room ?? 0, ...staves.flatMap((s) => s.notes.filter((e) => e.note.tick === tick).map((e) => leftOf.get(e.index)!))) + PART_LINE_GAP;
    out.set(tick, left);
    roomByTick.set(tick, { bar, room: left + DOUBLE_STEP + PART_LINE_GAP });
  }
  return out;
}

/** Puts the double bar line of each change of part inside a bar among the bar lines, through all the staves, and says where each stands. */
function layoutPartLines(p: Placer, barlines: StaffLayout['barlines']): Map<number, number> {
  return new Map([...p.accidentalPlan.partLineLeftOf].map(([tick, left]) => {
    const bar = p.bars[partLines(p.chart).get(tick)!]!, { index: system, topLineY: y1, bottomLineY: y2 } = p.systems[bar.system]!, x = p.xAt(bar, tick, false) - left * p.S;
    barlines.push({ system, x, y1, y2, kind: 'double' });
    return [bar.index, x] as const;
  }));
}

/** A rest as it is printed: in one piece, or, over a double bar line inside its bar, in the lengths that fill each side of the line. */
function cutRest(rest: ChartRest, cuts: readonly number[]): ChartRest[] {
  const cut = cuts.find((c) => rest.tick < c && rest.tick + rest.dur > c);
  if (cut === undefined) return [rest];
  const out: ChartRest[] = [];
  const fill = (from: number, to: number) => {
    for (let tick = from; tick < to;) {
      const dur = Object.values(NOTE_TICKS).filter((t) => t <= to - tick).reduce((a, b) => Math.max(a, b), 0);
      if (dur === 0) return;
      out.push({ ...rest, tick, dur });
      tick += dur;
    }
  };
  fill(rest.tick, cut);
  fill(cut, rest.tick + rest.dur);
  return out;
}

/** How much further than its padding a bar's end needs for the dots of a repeat sign, in staff spaces. */
const repeatReach = (chart: Chart, bar: number): number => (chart.repeats?.some((r) => r.endBar === bar) ? REPEAT_DOTS : 0);

/** The width of a clef inside the music, in staff spaces. */
const clefWidth = (clef: Clef): number => (clef === 'treble' ? GLYPH.trebleClef : GLYPH.bassClef).width * SMALL_CLEF;

/** The clefs written inside the music, each before the note (or the bar line) it comes before; each line's staves are told where theirs change. */
function layoutClefChanges(p: Placer, staves: readonly StaffSpec[]): NonNullable<StaffLayout['clefChanges']> {
  const { S, chart, accidentalPlan } = p;
  return staves.flatMap((spec, staff) => spec.clefChanges.map(({ tick, clef }) => {
    const at = chart.bars.find((b) => tick >= b.startTick && tick < b.endTick)!, atLine = tick === at.startTick;
    const bar = p.bars[atLine ? at.index - 1 : at.index]!;
    const right = atLine
      ? bar.x + bar.width - (BAR_PAD_RIGHT + repeatReach(chart, bar.index)) * S
      : p.xAt(bar, tick, false) - (accidentalPlan.clefLeftOf.get(`${spec.track.id}/${tick}`)! + CLEF_GAP) * S;
    const { width, height } = clef === 'treble' ? GLYPH.trebleClef : GLYPH.bassClef, x = right - width * SMALL_CLEF * S;
    const info = p.systems[bar.system]!.staves[staff]!;
    // at a line's end the next line's own clef says it; inside a line the staff reads on in this one
    if (p.bars[at.index]!.system === bar.system) info.clefChanges = [...(info.clefChanges ?? []), { tick, x, clef }];
    // the treble clef keeps its curl on the G line, the bass clef its ball on the F line
    const y = info.topLineY + (clef === 'treble' ? 3 - (3 + GLYPH.trebleClef.above) * SMALL_CLEF : 1 - SMALL_CLEF) * S;
    return { system: bar.system, staff, tick, clef, x, y, w: width * SMALL_CLEF * S, h: height * SMALL_CLEF * S, scale: SMALL_CLEF };
  }));
}

/** The tracks to draw, top staff first. */
function pickTracks(chart: Chart, trackId: string | undefined, allPlayTracks = false, resting: readonly string[] = []): ChartTrack[] {
  if (trackId !== undefined) {
    const track = chart.tracks.find((t) => t.id === trackId);
    if (!track) throw new UnsupportedNotationError(`unknown track "${trackId}"`);
    return [track];
  }
  const played = chart.tracks.filter((t) => (t.role === 'play' || resting.includes(t.id)) && (allPlayTracks || chart.notes.some((n) => n.track === t.id)));
  if (played.length === 0) {
    const any = chart.tracks.find((t) => t.role === 'play');
    if (!any) throw new UnsupportedNotationError('chart has no play track');
    return [any];
  }
  if (played.length > 2) throw new UnsupportedNotationError('more than two staves are not drawn yet');
  // The judge waits for every played track, so every one must be on screen. Treble above bass; otherwise chart order.
  // A section may start where a hand is in the other clef (core_09.AC90): two hands stand right over left.
  const hands = played.every((t) => t.hand) && new Set(played.map((t) => t.hand)).size === played.length;
  const order = (t: ChartTrack) => (hands ? Number(t.hand === 'LH') : Number(t.clef !== 'treble'));
  return [...played].sort((a, b) => order(a) - order(b));
}

function checkSubset(notes: ChartNote[], rests: ChartRest[], tuplets: readonly { tuplet: ChartTuplet }[]): void {
  for (const { tuplet } of tuplets) {
    if (tuplet.actual > 9) throw new UnsupportedNotationError('tuplets of more than nine notes are not drawn');
  }
  const seen = new Map<string, ChartNote>();
  const pitches = new Set<string>();
  for (const n of notes) {
    if (n.voice > 2) throw new UnsupportedNotationError('more than two voices in one staff are not drawn');
    const same = seen.get(`${n.voice}/${n.tick}`);
    if (same && same.dur !== n.dur) throw new UnsupportedNotationError('chord notes of different lengths are not drawn yet');
    if (pitches.has(`${n.tick}/${n.midi}`)) throw new UnsupportedNotationError('the same pitch twice at one time is not drawn');
    pitches.add(`${n.tick}/${n.midi}`);
    if (!same) seen.set(`${n.voice}/${n.tick}`, n);
  }
  for (const r of rests) {
    if (r.voice > 2) throw new UnsupportedNotationError('more than two voices in one staff are not drawn');
  }
}

/** The notes of one track and voice that start together, lowest first, groups in time order (voice 1 first). A single note is a group of one. */
function chordGroups<T extends { note: ChartNote }>(entries: readonly T[], clefAt: ClefAt): T[][] {
  const byStart = new Map<string, T[]>();
  for (const e of entries) {
    const key = `${e.note.voice}/${e.note.tick}`;
    byStart.set(key, [...(byStart.get(key) ?? []), e]);
  }
  return [...byStart.values()].sort((a, b) => a[0]!.note.tick - b[0]!.note.tick || a[0]!.note.voice - b[0]!.note.voice)
    .map((group) => group.sort((a, b) => staffPosition(a.note.spelling, clefAt(a.note.tick)) - staffPosition(b.note.spelling, clefAt(b.note.tick))));
}

/** The stem direction of a chord: up when its lowest head is farther from the middle line than its highest (a tie goes down, as for a note on the middle line). */
const chordStemUp = (low: number, high: number) => 4 - low > high - 4;
/** The stem tip, in staff positions: an octave beyond the head at the far end, or as far as the middle line if that is further. */
const stemTip = (low: number, high: number, up: boolean) => (up ? high + Math.max(STEM_POSITIONS, 4 - high) : low - Math.max(STEM_POSITIONS, low - 4));

/** Space a staff needs above its top line and below its bottom line, in staff spaces, from the notes it will hold. */
interface Rooms {
  above: number;
  below: number;
}

/**
 * Tight rooms: just enough for the clef, the cursor box, stems, ledger lines, finger numbers above and note names below
 * (always reserved, so switching hints on never moves the staff). A piece in a narrow range gets less empty paper, so the
 * notes can be drawn bigger. The cursor arrow is added by the caller, on the outer side of the system.
 */
/** A chord (or reserved note) the rooms must hold: its lowest and highest positions, its size, and its stem direction when known. */
/** Staff spaces an ending's bracket and its number take above the staff (core_09.AC47). */
const ENDING_ROOM = 1.6;
/** Staff spaces a line keeps at its top for the names of the song's chords; what the names leave of it parts them from the line before, whose names they are not. */
const CHORD_ROOM = 2.3;
/** Staff spaces a line keeps over its top line for a song's part names: the lane's dots, a name over them and the paper's torn edge. */
const NAME_ROOM = 3.6;
/** The middle of the names over the foot of their row. */
const CHORD_MIDDLE = 0.8;
/** The row's foot over the room the notes under it need: between them stand the beat lane, a mistake's ring and the mark of a section over both, or the cursor's arrow. */
const CHORD_OVER = 1.6;

type RoomGroup = { low: number; high: number; size: number; up?: boolean; beamed?: true; tuplet?: TupletSide; lines?: number; sign?: true };

function staffRooms(groups: readonly RoomGroup[], clef: Clef, eighths: boolean, scoreRoom: boolean, tipLimits?: { low: number; high: number }, touchRoom = false, names?: NameSide): Rooms {
  let above = clef === 'treble' ? 1.5 : 1.2; // treble clef curls 1.5 above the top line; the cursor box reaches 1.2
  let below = clef === 'treble' ? 1.5 : 1.2;
  // the touch bars stand over the staff's highest ink (the top line at least), one bar per note of its biggest chord
  let inkTop = 0;
  let biggest = 1;
  for (const { low, high, size, up, beamed, tuplet, lines, sign } of groups) {
    // a chord's tempo scores stack above its finger spot, one step per further note
    const stack = scoreRoom ? (size - 1) * SCORE_STEP : 0;
    // A beamed run shares one stem direction (`up`, from the beam plan, core_09.AC40); a reserved note that may be beamed
    // later (the editor's reserve) near the middle line may need its stem either way.
    const directions = up !== undefined ? [up] : eighths && low === high && low >= 2 && low <= 6 ? [true, false] : [chordStemUp(low, high)];
    for (const up of directions) {
      // a beam the reserve cannot hold stops at the reserve's furthest stem tip (see `reserveTipLimits`)
      const reach = stemTip(low, high, up);
      const tip = (beamed && tipLimits ? (up ? Math.min(reach, tipLimits.high) : Math.max(reach, tipLimits.low)) : reach) / 2; // height above the bottom line
      // a triplet's number (or bracket) stands beyond the notes on its side (core_09.AC50), and the hints beyond it
      // an ornament sign (core_09.AC60) stands over the top line or the note, whichever is higher
      const noteTop = Math.max(high / 2 + 0.5, up ? tip : -Infinity) + (tuplet === 'above' ? TUPLET_ROOM : 0);
      const highest = sign ? Math.max(noteTop, 4) + ORNAMENT_ROOM : noteTop;
      const lowest = Math.min(low / 2 - 0.5, up ? Infinity : tip) - (tuplet === 'below' ? TUPLET_ROOM : 0);
      above = Math.max(above, highest + 0.7 + LABEL_HALF + stack - 4);
      below = Math.max(below, -(lowest - 0.7 - LABEL_HALF) + ((lines ?? 1) - 1) * LABEL_LINE);
      inkTop = Math.max(inkTop, highest - 4);
      if (names === 'over') above = Math.max(above, Math.max(0, highest - 4) + NAME_ROW_ROOM);
      if (names === 'under') below = Math.max(below, Math.max(0, -lowest) + NAME_ROW_ROOM);
    }
    biggest = Math.max(biggest, size);
  }
  if (touchRoom) above = Math.max(above, inkTop + touchRoomAbove(biggest));
  return { above: above + 0.3, below };
}

/** The ticks where a staff strikes a chord whose name stands on a second label line (core_09.AC59). */
function twoLineTicks(notes: readonly { note: ChartNote }[], chordNames: StaffLayoutOptions['chordNames']): Set<number> {
  const out = new Set<number>();
  if (chordNames?.show !== 'both') return out;
  const byTick = new Map<number, ChartNote[]>();
  for (const { note } of notes) byTick.set(note.tick, [...(byTick.get(note.tick) ?? []), note]);
  for (const [tick, chord] of byTick) if (chord.length > 1 && chordNames.name(chord.map((n) => n.midi), chord.map((n) => n.spelling)) !== null) out.add(tick);
  return out;
}

interface Plan {
  staffSpace: number;
  barsPerSystem: number;
  systemCount: number;
  /** With `spacing`: the first bar of each line and every bar's width in staff spaces (its padding and accidentals included). */
  spaced?: { lineStarts: number[]; barUnits: number[] };
  /** Systems on a page. */
  perPage: number;
  fits: boolean;
}

interface Request {
  barCount: number;
  /** The bars as a line counts them: a rest of many bars takes the place of one (core_09.AC94). */
  cells: number;
  barTicks: number;
  shortestTicks: number;
  /** Height of one system in staff spaces (all staves with their rooms). */
  systemUnits: number;
  /** Width before the first bar's inner edge, in staff spaces: the clef, the key and the time signature. */
  preamble: number;
  /** The most room any bar gives its accidentals, in staff spaces. */
  accidentalRoom: number;
  barsPerLine: number | undefined;
  keepBarWidth: boolean;
  aligned: boolean;
  linesPerPage: number | undefined;
  /** One strip of lines under each other instead of pages (`StaffLayoutOptions.scroll`). */
  scroll: boolean;
  /** From one line's room to the next line's, in staff spaces (`lineGap`). */
  lineGap: number;
}

/**
 * The gap between two lines on a page, in staff spaces: `SYSTEM_GAP`, less one arrow room on a grand staff. Its cursor
 * arrow stands under the lower staff and over the upper one, and only one line has the cursor, so the arrow under a line
 * and the arrow over the next share one room and meet tip to tip: the room goes to bigger notes (AX-0). A dynamic mark
 * under the lower staff's notes reaches into that room, so a piece with one, or a staff with a reserve for notes still to
 * be written, keeps both rooms.
 */
export function lineGap(grand: boolean, dynamicUnderLowerStaff: boolean): number {
  return grand && !dynamicUnderLowerStaff ? SYSTEM_GAP - ARROW_ROOM : SYSTEM_GAP;
}

/** Height of `systems` systems in staff spaces, margins included. */
const blockUnits = (systems: number, systemUnits: number, gap: number) => 2 * MARGIN_Y + systems * systemUnits + (systems - 1) * gap;

function planAt(staffSpace: number, r: Request, vp: { width: number; height: number }): Plan {
  const availWidth = vp.width - (2 * MARGIN_X + r.preamble) * staffSpace;
  const minBarWidth = ((r.barTicks / r.shortestTicks) * MIN_SLOT + BAR_PAD_LEFT + BAR_PAD_RIGHT + r.accidentalRoom) * staffSpace;
  const maxBars = Math.floor(availWidth / minBarWidth);
  let barsPerSystem: number;
  let systemCount: number;
  if (r.barsPerLine === undefined) {
    systemCount = Math.ceil(r.cells / Math.max(1, maxBars));
    barsPerSystem = Math.ceil(r.cells / systemCount);
  } else {
    barsPerSystem = r.keepBarWidth ? r.barsPerLine : Math.min(r.barsPerLine, r.cells);
    systemCount = Math.ceil(r.cells / barsPerSystem);
  }
  const perPage = Math.min(r.linesPerPage ?? systemCount, systemCount);
  const height = blockUnits(perPage, r.systemUnits, r.lineGap) * staffSpace;
  return { staffSpace, barsPerSystem, systemCount, perPage, fits: maxBars >= Math.max(1, barsPerSystem) && height <= vp.height };
}

/** A plan for bars as wide as their columns (`spacing`): lines filled left to right at this staff space. */
function planSpaced(staffSpace: number, r: Request, spacing: readonly BarSpacing[], roomTotals: readonly number[], vp: { width: number; height: number }): Plan {
  const availUnits = vp.width / staffSpace - 2 * MARGIN_X - r.preamble;
  const barUnits = Array.from({ length: r.barCount }, (_, i) =>
    BAR_PAD_LEFT + (spacing[i]?.columns ?? []).reduce((sum, c) => sum + c.width, 0) + BAR_PAD_RIGHT + (roomTotals[i] ?? 0));
  const lineStarts: number[] = [];
  let used = Infinity;
  barUnits.forEach((units, i) => {
    if (used + units > availUnits) {
      lineStarts.push(i);
      used = 0;
    }
    used += units;
  });
  const systemCount = Math.max(1, lineStarts.length);
  // a page keeps the places of all its lines, also while fewer lines are written: the first line never moves
  const perPage = r.linesPerPage ?? systemCount;
  const height = blockUnits(perPage, r.systemUnits, r.lineGap) * staffSpace;
  return {
    staffSpace, barsPerSystem: Math.max(...lineStarts.map((start, k) => (lineStarts[k + 1] ?? r.barCount) - start)), systemCount, perPage,
    spaced: { lineStarts, barUnits }, fits: barUnits.every((u) => u <= availUnits) && height <= vp.height,
  };
}

/** How far into a spaced bar (`spacing`) a tick sits, in staff spaces: at its column, or in proportion between the columns around it. */
function spacedOffset(columns: BarSpacing['columns'], tick: number, barTicks: number): number {
  let from = { tick: 0, at: 0 };
  let at = 0;
  for (const c of columns) {
    if (tick === c.tick) return at;
    if (tick < c.tick) return from.at + ((tick - from.tick) / Math.max(1, c.tick - from.tick)) * (at - from.at);
    from = { tick: c.tick, at };
    at += c.width;
  }
  return from.at + ((tick - from.tick) / Math.max(1, barTicks - from.tick)) * (at - from.at);
}

/**
 * The part of a bar where its notes go, between the padding after the bar line and before the next: a note `t` ticks into
 * a bar of `n` ticks sits at `left + t / n * width` (a rest that fills the bar is centred instead). Hit testing inverts it.
 */
export function barInner(bar: Pick<BarLayout, 'x' | 'width' | 'restOf'>, staffSpace: number): { left: number; width: number } {
  const pad = staffSpace / (bar.restOf ?? 1);
  return { left: bar.x + BAR_PAD_LEFT * pad, width: bar.width - (BAR_PAD_LEFT + BAR_PAD_RIGHT) * pad };
}

/** The page that shows these notes (chart note indexes; the first one drawn decides), or null when there is none. */
export function pageOfNotes(layout: StaffLayout, notes: number | readonly number[] | null): number | null {
  const wanted = notes === null ? [] : typeof notes === 'number' ? [notes] : notes;
  for (const index of wanted) {
    const glyph = layout.notes.find((n) => n.index === index);
    if (glyph) return layout.systems[glyph.system]!.page;
  }
  return null;
}

/** Glyph metrics, in staff spaces: where the views' shapes sit relative to the staff lines and the note column. */
export const GLYPH = {
  /** The clef's left edge, right of the start bar line. */
  clefX: 0.4,
  /** The treble clef curls 1.5 spaces above the top line to 1.5 below the bottom line. */
  trebleClef: { above: 1.5, width: 2.6, height: 7 },
  /** The bass clef hangs from the top line. */
  bassClef: { width: 3, height: 3.2 },
  /** The brace, left of the start bar line. */
  braceX: 0.2,
  /** Centres of the time signature's two digits below the top line, and their height. */
  timeSignature: { numY: 0.95, denY: 3.05, digitHeight: 1.7 },
  /** Half the width of a notehead (a whole note is wider) and half its height. */
  head: { rxWhole: 0.8, rx: 0.65, ry: 0.5 },
  /** From the right edge of the head to the centre of an augmentation dot. */
  dotGap: 0.45,
  /** From the end of a head (or its dot) to the centre of a finger number beside it. */
  fingerSide: 0.6,
  beamThickness: 0.5,
  /** Between a sixteenth's two beams. */
  beamGap: 0.25,
  /** The length of a partial (second) beam on a lone sixteenth, at most half the way to the next stem. */
  partialBeam: 1.1,
  /** From a rest's centre to the centre of its augmentation dot (the half and quarter rests reach 0.6 to the right). */
  restDotX: 1.0,
  /** From the chord's outermost head or stem tip to the centre of a hint label (letter names, finger). */
  hintGap: 0.7,
  /** The cursor arrow's tip stops this far inside its room. */
  arrowInset: 0.15,
} as const;

/** The size and vertical layout every system shares: the plan, the room above and below each staff, the bars' accidental room. */
interface Frame {
  plan: Plan;
  request: Request;
  above: number[];
  /** With a row of chord names: how far over the top staff its foot is on a line of the bars `from` to `to` (exclusive), as low as their own notes let it. */
  chordFoot?: (from: number, to: number) => number;
  /** With a row of words over the top staff: its foot on such a line, and the foot of the lowest row (the chord names' or its own). */
  wordRow?: (from: number, to: number) => number;
  rowFoot?: (from: number, to: number) => number;
  /** With signs of the road (core_09.AC91): the foot of their row. */
  roadRow?: (from: number, to: number) => number;
  below: number[];
  systemUnits: number;
  /** The widest whole bar of the piece (core_09.AC78): every bar's share of a line is its length over this. */
  barTicks: number;
  /** The chart's bars: a pick-up (and the last bar after one) is shorter than a whole bar of its meter. */
  chartBars: Chart['bars'];
  /** A whole bar of the meter bar `index` is in (core_09.AC78). */
  fullOf(index: number): number;
  meters: MeterPlan;
  accidentalPlan: AccidentalPlan;
  spacing: readonly BarSpacing[] | undefined;
  keys: KeyPlan;
  /** Per bar with a key or meter change: the room its signs and time signature take at the start of the bar when it is inside a line, in staff spaces. */
  keyRoomOf: Map<number, number>;
  /** The bars a *Fine*, a D.C. or a D.S. ends (core_09.AC91): a double bar line closes them. */
  roadEnds: ReadonlySet<number>;
  /** The rest of many bars each bar is in (core_09.AC94). */
  runOf: ReturnType<typeof restRunOf>;
}

/** The meter changes the staff draws (core_09.AC78): per bar where the meter changes, the new meter. */
interface MeterPlan {
  changes: Map<number, Meter>;
}

/** Each meter change at the bar it starts (the chart schema holds a change to a bar line). */
function meterPlanOf(chart: Chart): MeterPlan {
  const changes = new Map<number, Meter>();
  let now = chart.meterMap[0]!;
  for (const entry of chart.meterMap.slice(1)) {
    if (entry.num === now.num && entry.den === now.den) continue;
    const bar = chart.bars.find((b) => b.startTick === entry.tick);
    if (bar) changes.set(bar.index, { num: entry.num, den: entry.den, sign: entry.sign });
    now = entry;
  }
  return { changes };
}

/** A time signature's width in staff spaces: its wider number's digits, as the view draws them (3 cells of a 5-cell height each). */
const timeSignatureWidth = (meter: Meter) => meter.sign ? METER_SIGN_WIDTH : Math.max(String(meter.num).length, String(meter.den).length) * (GLYPH.timeSignature.digitHeight * 3) / 5;
/** The gap after a time signature that changes the meter inside a line, before the bar's notes (core_09.AC78). */
const METER_CHANGE_GAP = 1;
/** Room between the signs of a key change and a new time signature in the same bar, so the two read (and are pressed) apart. */
const KEY_METER_GAP = 0.85;

/** Everything placed per system: staves, clefs, key signatures, bar lines and the bars' x. */
interface Systems {
  systems: SystemLayout[];
  bars: BarLayout[];
  staffLines: StaffLayout['staffLines'];
  barlines: StaffLayout['barlines'];
  braces: StaffLayout['braces'];
  clefs: StaffLayout['clefs'];
  keySignature: KeyAccidentalGlyph[];
  /** The time signatures of meter changes (core_09.AC78); the first system's own comes from `layoutStaff`. */
  timeSignatures: TimeSignatureLayout[];
  staffLeft: number;
  /** With `scroll`: where the lines' rooms stand on the strip and how tall the strip is. */
  strip?: { firstTop: number; pitch: number; slot: number; height: number };
}

/** The keys the staff draws (core_09.AC57): the first, and each change of signature with the bar it starts. */
interface KeyPlan {
  first: number;
  /** Per bar where the signature changes: the signature before and after. */
  changes: Map<number, { from: number; to: number }>;
  /** Every signature the piece uses. */
  all: number[];
  /** The signature in force in a bar. */
  atBar(bar: number): number;
}

/** A change of mode alone (C major to A minor) keeps the signature, so the staff draws nothing for it. */
function keyPlanOf(chart: Chart): KeyPlan {
  const first = chart.keyMap[0]!.fifths;
  const changes = new Map<number, { from: number; to: number }>();
  let now = first;
  for (const entry of chart.keyMap.slice(1)) {
    if (entry.fifths === now) continue;
    const bar = chart.bars.find((b) => b.startTick === entry.tick);
    if (!bar) throw new UnsupportedNotationError('a key change inside a bar is not drawn (a key changes at a bar line)');
    changes.set(bar.index, { from: now, to: entry.fifths });
    now = entry.fifths;
  }
  const atBar = (bar: number) => keyAt(chart.keyMap, chart.bars[bar]?.startTick ?? 0).fifths;
  return { first, changes, all: [...new Set([first, ...[...changes.values()].map((c) => c.to)])], atBar };
}

function staffSpecs(chart: Chart, tracks: readonly ChartTrack[], oneLine = false): StaffSpec[] {
  const clefOf = clefsOf(chart), leaning = leaningOf(chart), cuts = [...partLines(chart).keys()];
  const staves = tracks.map((track) => {
    const notes = chart.notes.map((note, index) => ({ note, index })).filter((e) => e.note.track === track.id);
    // A grace belongs to the lowest note of its track and voice that starts on its tick; one that starts on no such note
    // (a sliced chart can keep one) is not drawn (core_09.AC32).
    const graces = (chart.graces ?? []).flatMap((grace, index) => {
      if (grace.track !== track.id) return [];
      const mains = notes.filter((e) => e.note.tick === grace.tick && e.note.voice === grace.voice).sort((a, b) => a.note.midi - b.note.midi);
      return mains.length > 0 ? [{ grace, index, main: mains[0]!.index, bar: mains[0]!.note.bar }] : [];
    });
    const rests = chart.rests.flatMap((rest, index) => (rest.track === track.id ? cutRest(rest, cuts).map((part) => ({ rest: part, index })) : []));
    const twoVoiceBars = new Set([...notes.map((e) => e.note), ...rests.map((e) => e.rest)].filter((e) => e.voice === 2).map((e) => e.bar));
    const tuplets = (chart.tuplets ?? []).map((tuplet, index) => ({ tuplet, index })).filter((e) => e.tuplet.track === track.id);
    const clefChanges = oneLine ? [] : (chart.clefChanges ?? []).filter((c) => c.track === track.id);
    return { track, notes, rests, graces, twoVoiceBars, smallNotes: new Set(notes.filter((e) => leaning.small.has(e.index)).map((e) => e.note)), tuplets, oneLine, clefAt: (tick: number) => clefOf(track.id, tick), clefChanges };
  });
  for (const s of staves) checkSubset(s.notes.map((e) => e.note), s.rests.map((e) => e.rest), s.tuplets);
  return staves;
}

/** Every note and chord the reserve keeps room for: each position from `low` to `high`, alone or with a higher one up to `widestChord` away. */
function reserveGroups(reserve: StaffReserve): { low: number; high: number; size: number }[] {
  const groups: { low: number; high: number; size: number }[] = [];
  for (let low = reserve.low; low <= reserve.high; low++) {
    for (let high = low; high <= Math.min(reserve.high, low + reserve.widestChord); high++) groups.push({ low, high, size: 1 });
  }
  return groups;
}

/**
 * The furthest stem tips, in staff positions, that the reserve keeps room for: down to `low` and up to `high`. A flat beam
 * can pull a stem past them (a low note beamed down, a high one beamed up); its tip stops there so the staff never moves
 * (core_09, ft_1_02a.AC11, d078).
 */
function reserveTipLimits(reserve: StaffReserve): { low: number; high: number } {
  let low = Infinity;
  let high = -Infinity;
  for (const g of reserveGroups(reserve)) {
    const directions = reserve.shortestTicks < PPQ && g.low === g.high && g.low >= 2 && g.low <= 6 ? [true, false] : [chordStemUp(g.low, g.high)];
    for (const up of directions) {
      const tip = stemTip(g.low, g.high, up);
      low = Math.min(low, tip);
      high = Math.max(high, tip);
    }
  }
  return { low, high };
}

/** The accidentals' rooms of lines that hold the same bars (`aligned`): each bar takes, at each moment, the widest room of the bars in its column. */
function alignedRooms(plan: AccidentalPlan, chart: Chart, barsPerLine: number): AccidentalPlan {
  const startOf = (bar: number) => chart.bars[bar]!.startTick;
  const columns = new Map<number, Map<number, BarRoom>>();
  for (const [bar, rooms] of plan.roomsOf) {
    const column = columns.get(bar % barsPerLine) ?? new Map<number, BarRoom>();
    columns.set(bar % barsPerLine, column);
    for (const { from, at, room } of rooms) {
      const kept = column.get(at - startOf(bar));
      column.set(at - startOf(bar), { from: Math.max(from - startOf(bar), kept?.from ?? 0), at: at - startOf(bar), room: Math.max(room, kept?.room ?? 0) });
    }
  }
  const roomsOf = new Map(chart.bars.flatMap((_, bar) => {
    const column = columns.get(bar % barsPerLine);
    return column ? [[bar, [...column.values()].sort((a, b) => a.at - b.at).map((r) => ({ from: r.from + startOf(bar), at: r.at + startOf(bar), room: r.room }))] as const] : [];
  }));
  const roomTotalOf = new Map([...roomsOf].map(([bar, rooms]) => [bar, rooms.reduce((sum, r) => sum + r.room, 0)]));
  return { ...plan, roomsOf, roomTotalOf, maxRoomTotal: Math.max(0, ...roomTotalOf.values()) };
}

/** Half of what the short gap grows by for the top staff's hairpins. */
const hairpinRoom = (chart: Chart, { track }: StaffSpec): number => ((chart.directions ?? []).some((d) => isHairpin(d.kind) && d.track === track.id) ? HAIRPIN_GAP / 2 : 0);

/** Whether a staff has a dynamic mark, a sudden accent or a hairpin under it. */
const marksUnder = (chart: Chart, { track, notes }: StaffSpec): boolean =>
  notes.some((e) => (e.note.dynamic ?? e.note.sudden) !== undefined) || (chart.directions ?? []).some((d) => isHairpin(d.kind) && d.track === track.id);

/**
 * The rows over the top staff's notes (rooms `room`, which keep `above`): the bracket of an ending, the names of the chords
 * and the words, each over the one before. `above` is the room with all of them, `feet` where the rows stand on a line.
 */
function rowsOver(chart: Chart, staves: readonly StaffSpec[], room: { aboveBars(from: number, to: number): number }, own: number, chords: boolean): { above: number; feet: Pick<Frame, 'chordFoot' | 'wordRow' | 'roadRow' | 'rowFoot'> } {
  const barCount = chart.bars.length, grand = staves.length > 1;
  // the bracket and the 1. of an ending stand over the top staff (core_09.AC47): room for both over what it already keeps
  const endings = (chart.repeats ?? []).flatMap((r) => (r.endings ? [r.endings] : []));
  // the names of the chords stand over all of that, for they are read along the whole line
  const rowFoot = (from: number, to: number) => {
    const bracket = endings.some((e) => e.first.startBar < to && e.second.endBar >= from) ? ENDING_ROOM : 0;
    return room.aboveBars(from, to) + Math.max(CHORD_OVER, bracket + (grand ? ARROW_ROOM : 0));
  };
  // a row of words (core_09.AC88) stands where the chord names would, or over them
  const words = wordsOn(chart, staves.map((s) => s.track.id), 'over') ? WORD_ROOM : 0, road = chart.roadMap?.length ? ROAD_ROOM : 0;
  if (words + road > 0) {
    const wordRow = (from: number, to: number) => rowFoot(from, to) + (chords ? CHORD_ROOM : 0);
    // the signs of the road (core_09.AC91) stand highest
    const roadRow = (from: number, to: number) => wordRow(from, to) + words;
    return { above: wordRow(0, barCount) + words + road, feet: { ...(chords ? { chordFoot: rowFoot } : {}), ...(words > 0 ? { wordRow } : {}), ...(road > 0 ? { roadRow } : {}), rowFoot } };
  }
  if (chords) return { above: rowFoot(0, barCount) + CHORD_ROOM, feet: { chordFoot: rowFoot } };
  return { above: endings.length > 0 ? Math.max(own + ENDING_ROOM, 2 + ENDING_ROOM) : own, feet: {} };
}

/** The room under the lowest staff for the signs that stand there: the dynamic marks and words, where asked for, and the pedal's. */
const signsUnder = (chart: Chart, lowest: StaffSpec, tracks: readonly string[], options: StaffLayoutOptions): number =>
  (options.dynamicRoom !== true ? 0 : wordsOn(chart, tracks, 'under') ? WORD_DROP : marksUnder(chart, lowest) ? DYNAMIC_DROP : 0) + (hasPedal(chart) ? PEDAL_ROOM : 0);

/** The rooms on the two sides of the gap between the staves of a grand staff, set in `below` of the top one and `above` of the bottom one. */
function gapRooms(chart: Chart, staves: readonly StaffSpec[], rooms: readonly { above: number }[], options: StaffLayoutOptions, below: number[], above: number[]): void {
  if (hasInnerOctave(chart, staves.map((s) => s.track.id))) {
    // an octave line between the staves: the names, the marks and the line each keep their room, in the short gap too
    if (marksUnder(chart, staves[0]!)) below[0]! += MARK_ROOM;
  } else if (options.staffGap === 'short') {
    // the short gap: one staff space under the top staff and one over the bottom one, middle C on the line between
    const pins = hairpinRoom(chart, staves[0]!);
    below[0] = SHORT_GAP / 2 + pins;
    // the bottom staff's touch bars keep their room over it
    above[1] = options.touchRoom === true ? rooms[1]!.above : SHORT_GAP / 2 + pins;
  }
}

/** The least room over the top staff for the words that stand there: the swing mark, a song's part names. */
const marksOver = (chart: Chart, options: Pick<StaffLayoutOptions, 'swingRoom' | 'nameRoom'>): number =>
  Math.max(options.swingRoom === true && chart.swing ? SWING_MARK_RISE + SWING_MARK_HEIGHT - MARGIN_Y : 0, options.nameRoom === true ? NAME_ROOM : 0);

/** Rooms per staff and the staff size: the largest that fits the viewport, or the one asked for. */
function planFrame(chart: Chart, staves: readonly StaffSpec[], keys: KeyPlan, meters: MeterPlan, options: StaffLayoutOptions): Frame {
  const barCount = chart.bars.length;
  // not bars[0]: a pick-up is short (core_09.AC22); the widest meter's bar when the meter changes (core_09.AC78)
  const barTicks = Math.max(...chart.meterMap.map((m) => ticksPerBar(m, chart.ppq)));
  const fullOf = (index: number) => ticksPerBar(meterAt(chart.meterMap, chart.bars[index]?.startTick ?? 0), chart.ppq);
  const reserve = options.reserve;
  // lines that hold the same bars, and bars as wide as their columns, write every bar out
  const runOf = options.aligned || options.spacing ? new Map() as ReturnType<typeof restRunOf> : restRunOf(chart);
  const durations = staves.flatMap((s) => [
    ...s.notes.map((e) => e.note.dur),
    ...s.rests.filter((e) => e.rest.dur !== fullOf(e.rest.bar)).map((e) => e.rest.dur),
  ]).concat(reserve ? [reserve.shortestTicks] : []);
  const shortest = durations.length > 0 ? Math.min(...durations) : barTicks;

  // Rooms per staff. The cursor arrow goes on the outer side: below a single staff, above the top and below the bottom
  // staff of a grand staff, never into the gap between the staves.
  const grand = staves.length > 1;
  // the reserve stands in as a note at each of its positions and a chord across any two of them up to its widest: a
  // chord's stem starts at its far head, so it reaches further than a single note's
  const reserved = reserve ? reserveGroups(reserve) : [];
  const rooms = staves.map((s) => {
    const graceGroups = graceGroupsOf(s).flatMap((group) => group.map(({ grace, bar }): RoomGroup & { bar: number } => {
      const position = staffPosition(grace.pitch.spelling, s.clefAt(grace.tick));
      return { bar, low: position, high: position, size: 1, up: graceStemUp(s, group) };
    }));
    const groups = chordGroups(s.notes, s.clefAt);
    const signed = new Set((chart.ornaments ?? []).filter((o) => o.track === s.track.id).map((o) => `${o.voice}/${o.tick}`));
    const upOf = runDirections(staffBeams(chart, groups, s.clefAt, s), groups);
    const upOfGroup = (g: readonly { note: ChartNote; index: number }[]) => upOf.get(g[0]!.index) ?? voiceStemUp(s, g[0]!.note) ?? chordStemUpOf(g, s.clefAt);
    const sides = tupletSides(chart, groups, upOfGroup);
    // a chord named on a second line under its notes needs a second line of room (core_09.AC59)
    const twoLines = twoLineTicks(s.notes, options.chordNames);
    const inBars = groups.map((g): RoomGroup & { bar: number } => {
      const side = sides.get(tupletIndexOf(chart, g[0]!.note));
      const sign = g.some((e) => signed.has(`${e.note.voice}/${e.note.tick}`));
      return { bar: g[0]!.note.bar, low: staffPosition(g[0]!.note.spelling, s.clefAt(g[0]!.note.tick)), high: staffPosition(g[g.length - 1]!.note.spelling, s.clefAt(g[0]!.note.tick)), size: g.length, up: upOfGroup(g), ...(upOf.has(g[0]!.index) ? { beamed: true as const } : {}), ...(side ? { tuplet: side } : {}), ...(twoLines.has(g[0]!.note.tick) ? { lines: 2 } : {}), ...(sign ? { sign: true as const } : {}) };
    }).concat(graceGroups);
    const clefs: Clef[] = reserve?.anyClef === true ? ['treble', 'bass'] : [...new Set([s.track.clef, ...s.clefChanges.map((c) => c.clef)])];
    const roomsFor = (those: readonly RoomGroup[]) => staffRooms(those,
      // the treble clef curls further out than the bass clef, so a staff with both plans for it
      clefs.includes('treble') ? 'treble' : 'bass', reserve !== undefined && reserve.shortestTicks < PPQ, options.scoreRoom === true, reserve ? reserveTipLimits(reserve) : undefined, options.touchRoom === true, options.nameRow === true ? nameSide(staves.indexOf(s), staves.length) : undefined);
    const own = roomsFor([...inBars, ...reserved]);
    // every signature and key change of the piece, on the clefs this staff may have
    const signRoom = clefs.flatMap((clef) => [
      ...keys.all.map((f) => signRooms(keySignaturePositions(f, clef))),
      ...[...keys.changes.values()].map((c) => signRooms(keyChangeSigns(c.from, c.to, clef))),
    ]);
    // a rest moved out of the staff by the other voice (d164) keeps its ink, and a name under it, on the paper
    const restsOut = s.rests.filter((e) => s.twoVoiceBars.has(e.rest.bar)).map(({ rest }) => {
      const value = rest.dur === fullOf(rest.bar) ? 'whole' as const : noteShapeOf(writtenDurOf(chart, rest)).value;
      const at = restPosition(s, rest, value, wholeBar(chart, rest, fullOf(rest.bar)));
      return { low: at + restInk(value).low, high: at + restInk(value).high };
    });
    const restAbove = Math.max(0, ...restsOut.map((r) => (r.high > 8 ? r.high / 2 - 4 + 0.5 : 0)));
    const restBelow = Math.max(0, ...restsOut.map((r) => (r.low < 0 ? -r.low / 2 + 0.5 + GLYPH.hintGap + 2 * LABEL_HALF : 0)));
    const aboveAll = Math.max(restAbove, ...signRoom.map((k) => k.above)), over = octaveRoom(chart, s.track.id, 'over');
    return { above: Math.max(own.above, aboveAll) + over, aboveBars: (from: number, to: number) => over + Math.max(roomsFor([...inBars.filter((g) => g.bar >= from && g.bar < to), ...reserved]).above, aboveAll), below: Math.max(own.below, restBelow, ...signRoom.map((k) => k.below)) + octaveRoom(chart, s.track.id, 'under') };
  });
  const planned = planAccidentals(chart, staves, options.reminders === true);
  const accidentalPlan = options.aligned === true && options.barsPerLine !== undefined ? alignedRooms(planned, chart, options.barsPerLine) : planned;
  // A key change's signs stand at the start of its bar, before its notes (core_09.AC57); a repeat that starts there follows them.
  // A meter change's time signature follows them (core_09.AC78).
  const keyRoomOf = new Map<number, number>();
  for (const bar of new Set([...keys.changes.keys(), ...meters.changes.keys()])) {
    const repeat = chart.repeats?.some((r) => r.startBar === bar) === true;
    const c = keys.changes.get(bar);
    const meter = meters.changes.get(bar);
    const signs = c ? keyChangeSigns(c.from, c.to, 'treble').length * KEY_STEP : 0;
    keyRoomOf.set(bar, KEY_CHANGE_LEFT + signs + (meter ? (signs > 0 ? KEY_METER_GAP : 0) + timeSignatureWidth(meter) + METER_CHANGE_GAP : 0) + (repeat ? KEY_CHANGE_REPEAT : 0));
  }
  const roomWithKey = (bar: number) => (accidentalPlan.roomTotalOf.get(bar) ?? 0) + (keyRoomOf.get(bar) ?? 0);
  const last = staves.length - 1;
  const above = rooms.map((r, i) => r.above + (grand && i === 0 ? ARROW_ROOM : 0));
  const rows = rowsOver(chart, staves, rooms[0]!, above[0]!, options.chordRoom === true || chordSymbols(chart).length > 0);
  above[0] = Math.max(rows.above, marksOver(chart, options));
  const below = rooms.map((r, i) => r.below + (i === last ? ARROW_ROOM + signsUnder(chart, staves[last]!, staves.map((s) => s.track.id), options) : 0));
  if (grand) gapRooms(chart, staves, rooms, options, below, above);
  const systemUnits = staves.reduce((sum, _, i) => sum + above[i]! + 4 + below[i]!, 0);

  const vp = options.viewport;
  const maxS = options.maxStaffSpace ?? MAX_STAFF_SPACE;
  const minS = options.minStaffSpace ?? MIN_STAFF_SPACE;
  const request: Request = {
    barCount, cells: lineCells(barCount, runOf).length, barTicks, shortestTicks: shortest, systemUnits,
    // a line may start in any key of the piece, so every line keeps room for the widest
    preamble: Math.max(...keys.all.map(timeSignatureX)) + TIME_TO_BARS,
    accidentalRoom: Math.max(0, ...cellRooms(barCount, runOf, roomWithKey)),
    barsPerLine: options.barsPerLine === undefined ? undefined : Math.max(1, Math.floor(options.barsPerLine)),
    keepBarWidth: options.keepBarWidth === true,
    aligned: options.aligned === true,
    linesPerPage: options.linesPerPage === undefined ? undefined : Math.max(1, Math.floor(options.linesPerPage)),
    scroll: options.scroll === true,
    // a reserve stands for notes not written yet (the editor), which may carry a dynamic: the size must not change when one is
    lineGap: lineGap(grand, reserve !== undefined || marksUnder(chart, staves[last]!) || wordsOn(chart, staves.map((s) => s.track.id), 'under')) + wordGap(chart, staves.map((s) => s.track.id)),
  };
  let plan: Plan;
  if (options.spacing) {
    const roomTotals = Array.from({ length: barCount }, (_, i) => roomWithKey(i));
    plan = planSpaced(typeof options.staffSpace === 'number' ? options.staffSpace : minS, request, options.spacing, roomTotals, vp);
  } else if (typeof options.staffSpace === 'number') {
    plan = planAt(options.staffSpace, request, vp);
  } else {
    plan = planAt(minS, request, vp);
    for (let s = maxS; s >= minS; s--) {
      const candidate = planAt(s, request, vp);
      if (candidate.fits) {
        plan = candidate;
        break;
      }
    }
  }
  return { plan, request, above, ...rows.feet, below, systemUnits, barTicks, chartBars: chart.bars, fullOf, meters, accidentalPlan, spacing: options.spacing, keys, keyRoomOf, runOf, roadEnds: new Set((chart.roadMap ?? []).filter((s) => s.upbeat === undefined && (s.sign === 'fine' || isJump(s.sign))).map((s) => s.bar)) };
}

/** The staves of one system, top to bottom from `top`, with their lines, clefs and key signatures. */
function layoutSystemStaves(staves: readonly StaffSpec[], frame: Frame, fifths: number, at: { system: number; top: number; left: number; right: number; startTick: number; rowFoot: number | undefined }, out: Systems): StaffInfo[] {
  const S = frame.plan.staffSpace;
  const { above, below } = frame;
  const { system: s, left: staffLeft, right, rowFoot } = at;
  const grand = staves.length > 1;
  const infos: StaffInfo[] = [];
  let cursorY = at.top;
  staves.forEach((staff, i) => {
    // a line starts in the clef in force there
    const clef = staff.clefAt(at.startTick);
    const topLineY = cursorY + above[i]! * S;
    const bottomLineY = topLineY + 4 * S;
    const arrow: StaffInfo['arrow'] = grand && i === 0
      ? { tipY: topLineY - ((rowFoot ?? above[i]!) - GLYPH.arrowInset) * S, direction: 'down' }
      : { tipY: bottomLineY + (below[i]! - GLYPH.arrowInset) * S, direction: 'up' };
    infos.push({ index: i, trackId: staff.track.id, clef, topLineY, bottomLineY, arrow, ...(staff.track.role === 'play' ? {} : { resting: true }) });
    cursorY = bottomLineY + below[i]! * S;
    for (let line = 0; line < 5; line++) out.staffLines.push({ system: s, staff: i, y: bottomLineY - line * S, x1: staffLeft, x2: right });
    out.clefs.push(clef === 'treble'
      ? { system: s, staff: i, clef: 'treble', x: staffLeft + GLYPH.clefX * S, y: topLineY - GLYPH.trebleClef.above * S, w: GLYPH.trebleClef.width * S, h: GLYPH.trebleClef.height * S }
      : { system: s, staff: i, clef: 'bass', x: staffLeft + GLYPH.clefX * S, y: topLineY, w: GLYPH.bassClef.width * S, h: GLYPH.bassClef.height * S });
    // The key signature follows the clef on every staff and system (docs/notation.md section 5).
    keySignaturePositions(fifths, clef).forEach(({ alter, position }, k) => out.keySignature.push({
      system: s, staff: i, alter, x: staffLeft + (KEY_START + KEY_HALF + k * KEY_STEP) * S, y: bottomLineY - (position * S) / 2,
    }));
  });
  return infos;
}

/** Where the rows of chord names and of words stand on a line. */
function rowPlaces(frame: Frame, firstBar: number, count: number, topLineY: number): Pick<SystemLayout, 'chords' | 'words' | 'road' | 'rowFoot'> {
  const S = frame.plan.staffSpace, to = firstBar + count;
  const foot = frame.chordFoot?.(firstBar, to), words = frame.wordRow?.(firstBar, to), road = frame.roadRow?.(firstBar, to), lowest = foot ?? frame.rowFoot?.(firstBar, to);
  return {
    ...(foot === undefined ? {} : { chords: { y: topLineY - (foot + CHORD_MIDDLE) * S, foot: topLineY - foot * S } }),
    ...(words === undefined ? {} : { words: topLineY - (words + WORD_MIDDLE) * S }),
    ...(road === undefined ? {} : { road: topLineY - (road + ROAD_MIDDLE) * S }),
    ...(lowest === undefined ? {} : { rowFoot: topLineY - lowest * S }),
  };
}

/** Line `s`: its first bar, how many bars it holds, and as how many it counts them (`cellStarts`, a rest of many bars as one). */
function lineAt({ spaced, barsPerSystem }: Plan, cellStarts: readonly number[], barCount: number, s: number): { firstBar: number; count: number; cells: number } {
  const from = s * barsPerSystem, starts = spaced?.lineStarts;
  const firstBar = starts ? starts[s]! : cellStarts[from]!;
  const count = (starts ? starts[s + 1] : cellStarts[from + barsPerSystem]) ?? barCount;
  return { firstBar, count: count - firstBar, cells: starts ? count - firstBar : Math.min(barsPerSystem, cellStarts.length - from) };
}

/** The kind of the bar line that ends bar `index`, or null inside a rest of many bars. */
function barlineKind(frame: Frame, index: number): StaffLayout['barlines'][number]['kind'] | null {
  if ((frame.runOf.get(index)?.endBar ?? index) > index) return null;
  if (index === frame.request.barCount - 1) return 'final';
  // a double bar line closes the bar before a key change (docs/notation.md section 5), a Fine and a D.C. or D.S. (core_09.AC91)
  return frame.keys.changes.has(index + 1) || frame.roadEnds.has(index) ? 'double' : 'single';
}

/** Systems (lines) and pages: where each staff, bar and bar line goes. */
function layoutSystems(staves: readonly StaffSpec[], frame: Frame, vp: StaffLayoutOptions['viewport'], markRoom = false): Systems {
  const { plan, request, systemUnits, accidentalPlan } = frame;
  const S = plan.staffSpace;
  const barCount = request.barCount;
  const systemHeight = systemUnits * S;
  // A page is centred like a whole piece; every page uses the places of a full page, so lines never move between pages.
  const totalHeight = blockUnits(plan.perPage, systemUnits, request.lineGap) * S;
  const margin = Math.max(0, (vp.height - totalHeight) / 2) + MARGIN_Y * S;
  const offsetY = margin + (markRoom ? MARK_SHIFT * S : 0);
  const pitch = systemHeight + request.lineGap * S;
  const staffLeft = MARGIN_X * S;
  const staffRight = vp.width - MARGIN_X * S;
  // A bar's share of a line: 1 for a whole bar, less for a pick-up and the short last bar after it (d120, core_09.AC24).
  // The bars of a rest of many bars share the room of one (core_09.AC94).
  const shareOf = (index: number) => (1 / (frame.runOf.get(index)?.count ?? 1)) * Math.min(1, (frame.chartBars[index]!.endTick - frame.chartBars[index]!.startTick) / frame.barTicks);
  // A bar's width: the same for every whole bar, or (with `spacing`) its own. A short bar is as wide as its share of a whole
  // one, and the whole bars of its line take what it leaves, so the line keeps its length and every bar of it the same
  // pixels per tick: the playhead crosses a pick-up at the piece's speed, and a pick-up of one beat is a quarter bar wide.
  const widthOf = (index: number, unit: number) => (plan.spaced ? plan.spaced.barUnits[index]! * S : unit * shareOf(index));
  const last = staves.length - 1;
  const lineStarts = lineCells(barCount, frame.runOf);

  const out: Systems = { systems: [], bars: [], staffLines: [], barlines: [], braces: [], clefs: [], keySignature: [], timeSignatures: [], staffLeft };
  for (let s = 0; s < plan.systemCount; s++) {
    const { firstBar, count, cells } = lineAt(plan, lineStarts, barCount, s);
    // on a strip every line goes on downwards from the first page's places (ft_0_16 rule 10)
    const page = request.scroll ? 0 : Math.floor(s / plan.perPage);
    const top = offsetY + (request.scroll ? s : s % plan.perPage) * pitch;
    // A line shows the key it starts in, and its bars start after that key's own room (core_09.AC57): the plan kept room
    // for the widest key of the piece, so a line in a smaller key gives its bars what it leaves.
    const lineKey = frame.keys.atBar(firstBar);
    const contentLeft = staffLeft + (request.aligned ? request.preamble : timeSignatureX(lineKey) + TIME_TO_BARS) * S;
    const barWidth = (staffRight - contentLeft) / plan.barsPerSystem;
    let shares = 0;
    for (let k = 0; k < count; k++) shares += shareOf(firstBar + k);
    const unit = (barWidth * cells) / shares;
    let right = contentLeft;
    for (let k = 0; k < count; k++) right += widthOf(firstBar + k, unit);

    const infos = layoutSystemStaves(staves, frame, lineKey, { system: s, top, left: staffLeft, right, startTick: frame.chartBars[firstBar]!.startTick, rowFoot: (frame.chordFoot ?? frame.rowFoot)?.(firstBar, firstBar + count) }, out);
    const topLineY = infos[0]!.topLineY;
    const bottomLineY = infos[last]!.bottomLineY;
    out.systems.push({ index: s, page, firstBar, barCount: count, staves: infos, topLineY, bottomLineY, ...rowPlaces(frame, firstBar, count, topLineY), cursorTipY: infos[last]!.arrow.tipY, left: staffLeft, right });

    out.barlines.push({ system: s, x: staffLeft, y1: topLineY, y2: bottomLineY, kind: 'start' });
    if (staves.length > 1) out.braces.push({ system: s, x: staffLeft - GLYPH.braceX * S, y1: topLineY, y2: bottomLineY });
    let x = contentLeft;
    for (let k = 0; k < count; k++) {
      const index = firstBar + k;
      const width = widthOf(index, unit);
      const rooms = accidentalPlan.roomsOf.get(index) ?? [];
      const roomTotal = accidentalPlan.roomTotalOf.get(index) ?? 0;
      // A key change inside a line draws its signs after the bar line and moves the bar's notes past them; at a line start
      // the line's own signature shows the key, and the bar keeps its room for the notes.
      const change = k > 0 ? frame.keys.changes.get(index) : undefined;
      const meter = frame.meters.changes.get(index);
      const keyRoom = k > 0 && (change || meter) ? frame.keyRoomOf.get(index)! : 0;
      const start = frame.chartBars[index]!.startTick;
      out.bars.push({ index, system: s, x, width, rooms: keyRoom > 0 ? [{ from: start, at: start, room: keyRoom }, ...rooms] : rooms, roomTotal: roomTotal + keyRoom });
      if (change) {
        infos.forEach((st, i) => keyChangeSigns(change.from, change.to, staves[i]!.clefAt(start)).forEach(({ alter, position }, j) => out.keySignature.push({
          system: s, staff: i, alter, x: x + (KEY_CHANGE_LEFT + KEY_HALF + j * KEY_STEP) * S, y: st.bottomLineY - (position * S) / 2, bar: index,
        })));
      }
      if (meter) {
        // a meter change (core_09.AC78): after the bar line and any key change's signs inside a line; at a line start where
        // the line keeps its time signature's room
        const signs = change ? keyChangeSigns(change.from, change.to, 'treble').length * KEY_STEP : 0;
        const at = k > 0 ? x + (KEY_CHANGE_LEFT + signs + (signs > 0 ? KEY_METER_GAP : 0) + timeSignatureWidth(meter) / 2) * S : staffLeft + timeSignatureX(lineKey) * S;
        for (const st of infos) out.timeSignatures.push(timeSignatureAt(s, st, meter, at, S));
      }
      x += width;
      const kind = barlineKind(frame, index);
      if (kind) out.barlines.push({ system: s, x, y1: topLineY, y2: bottomLineY, kind });
    }
  }
  out.bars = shareRestRuns(out.bars, frame.runOf, S);
  if (request.scroll) {
    // as much room under the last line as over the first, and never shorter than the window; lines that fitted it still do when lowered for marks
    const lastBottom = margin + (plan.systemCount - 1) * pitch + systemHeight;
    out.strip = { firstTop: offsetY, pitch, slot: systemHeight, height: Math.max(vp.height, lastBottom + margin) };
  }
  return out;
}

/** Where notes and rests go across a bar, given the systems already placed. */
interface Placer {
  S: number;
  /** The hint label naming (B or H), from the player's settings. */
  naming: NoteNaming;
  /** Chord names in the labels (core_09.AC59), or undefined for the notes only. */
  chordNames: StaffLayoutOptions['chordNames'];
  chart: Chart;
  /** The chart's long appoggiaturas (core_09.AC97). */
  leaning: Leaning;
  /** A whole bar of the meter bar `index` is in (core_09.AC78). */
  fullOf(index: number): number;
  bars: readonly BarLayout[];
  systems: readonly SystemLayout[];
  accidentalPlan: AccidentalPlan;
  /** A note's or rest's x in its bar; `centred` for a rest that fills it. */
  xAt(bar: BarLayout, tick: number, centred: boolean): number;
  /** With a reserve (the piece editor): the furthest stem tips, in staff positions, a beam may reach without moving the staff. */
  tipLimits: { low: number; high: number } | undefined;
}

const yOf = (staff: StaffInfo, position: number, S: number) => staff.bottomLineY - (position * S) / 2;

function makePlacer(chart: Chart, frame: Frame, placed: Systems, naming: NoteNaming, chordNames: StaffLayoutOptions['chordNames'], reserve: StaffReserve | undefined): Placer {
  const S = frame.plan.staffSpace;
  const { fullOf } = frame;
  // A note's x: its share of the bar's width, plus the room its accidentals took before it (accidentalRoomAt), so the spacing grows by the accidentals' width.
  const spacing = frame.spacing;
  const xAt = (bar: BarLayout, tick: number, centred: boolean) => {
    const inner = barInner(bar, S);
    const room = accidentalRoomAt(bar, tick) * S;
    const offset = tick - chart.bars[bar.index]!.startTick;
    // bars as wide as their columns: nothing is centred, and each column has its own room
    // a pick-up's notes spread over its own beats, not over a whole bar (core_09.AC24)
    const span = chart.bars[bar.index]!;
    const length = Math.min(fullOf(bar.index), span.endTick - span.startTick);
    if (spacing) return inner.left + spacedOffset(spacing[bar.index]?.columns ?? [], offset, length) * S + room;
    const width = inner.width - bar.roomTotal * S;
    if (centred) return inner.left + width / 2 + room;
    return inner.left + (offset / length) * width + room;
  };
  if (spacing) {
    for (const bar of placed.bars) {
      const startTick = chart.bars[bar.index]!.startTick;
      bar.columns = (spacing[bar.index]?.columns ?? []).map((c) => ({ tick: c.tick, x: xAt(bar, startTick + c.tick, false) }));
    }
  }
  return { S, naming, chordNames, chart, leaning: leaningOf(chart), fullOf, bars: placed.bars, systems: placed.systems, accidentalPlan: frame.accidentalPlan, xAt, tipLimits: reserve ? reserveTipLimits(reserve) : undefined };
}

/** The stem direction a chord gets on its own: from its lowest and highest heads. */
function chordStemUpOf(group: readonly { note: ChartNote }[], clefAt: ClefAt): boolean {
  const clef = clefAt(group[0]!.note.tick);
  return chordStemUp(staffPosition(group[0]!.note.spelling, clef), staffPosition(group[group.length - 1]!.note.spelling, clef));
}

/**
 * The beamed runs of one staff's chord groups (core_09.AC40, `beams.ts`): beats counted from each bar's start, and from
 * the end of a pick-up bar or the second half of a bar cut in two, which are played as the last beats of a whole bar.
 */
function staffBeams(chart: Chart, groups: readonly (readonly { note: ChartNote; index: number }[])[], clefAt: ClefAt, spec: Pick<StaffSpec, 'twoVoiceBars' | 'oneLine' | 'smallNotes'>): BeamRun[] {
  const leads = barLeads(chart);
  const barOf = (tick: number) => {
    const bar = chart.bars.find((b) => tick >= b.startTick && tick < b.endTick) ?? chart.bars[chart.bars.length - 1]!;
    // each bar beams by its own meter's group (core_09.AC78)
    const meter = meterAt(chart.meterMap, bar.startTick);
    return { index: bar.index, beatOrigin: bar.startTick - leads[bar.index]!, beatTicks: beamTicks(meter), starts: beamStarts(meter), eighthTicks: eighthBeamTicks(meter) };
  };
  // Each voice is beamed on its own (d164); in a bar of two voices its beams take the voice's stem direction.
  const runs: BeamRun[] = [];
  const leaning = leaningOf(chart);
  for (const voice of [1, 2]) {
    const of = groups.flatMap((g, i) => (g[0]!.note.voice === voice && !leaning.small.has(g[0]!.index) ? [i] : []));
    if (of.length === 0) continue;
    const inputs = of.map((i): BeamInput => {
      const g = groups[i]!;
      const note = g[0]!.note;
      const tuplet = tupletIndexOf(chart, note);
      const base = { tick: note.tick, dur: note.dur, positions: g.map((e) => staffPosition(e.note.spelling, clefAt(note.tick))) };
      const whole = leaning.written.get(g[0]!.index);
      if (whole !== undefined) return { ...base, written: whole };
      return tuplet < 0 ? base : { ...base, written: writtenDurOf(chart, note), tuplet };
    });
    for (const run of planBeams(inputs, beamTicks(chart.meterMap[0]!), barOf)) {
      const members = run.members.map((m) => of[m]!);
      const secondary = run.secondary.map((b) => ({ ...('from' in b ? { from: of[b.from]!, to: of[b.to]! } : { at: of[b.at]!, toward: b.toward }), ...(b.level ? { level: b.level } : {}) }));
      const up = voiceStemUp(spec, groups[members[0]!]![0]!.note) ?? run.up;
      runs.push({ ...run, members, up, secondary });
    }
  }
  return runs;
}

/** The chart index of the tuplet a note belongs to, or -1 (core_09.AC49). */
function tupletIndexOf(chart: Chart, note: ChartNote): number {
  const t = tupletOf(chart, note);
  return t ? chart.tuplets!.indexOf(t) : -1;
}

type TupletSide = 'above' | 'below';

/**
 * Which side each tuplet's number goes on, by chart tuplet index (core_09.AC50, d163): the side of its stems when all its
 * notes' stems point down, above otherwise (a beamed triplet's stems always agree). AX-3 provisional.
 */
function tupletSides<G extends readonly { note: ChartNote; index: number }[]>(chart: Chart, groups: readonly G[], upOf: (group: G) => boolean): Map<number, TupletSide> {
  const down = new Map<number, boolean>();
  for (const g of groups) {
    const t = tupletIndexOf(chart, g[0]!.note);
    if (t >= 0) down.set(t, (down.get(t) ?? true) && !upOf(g));
  }
  return new Map([...down].map(([t, d]) => [t, d ? 'below' : 'above']));
}

/** The stem direction of every chord in a beamed run, keyed by the chart index of the chord's first note. */
function runDirections(runs: readonly BeamRun[], groups: readonly (readonly { index: number }[])[]): Map<number, boolean> {
  const upOf = new Map<number, boolean>();
  for (const run of runs) for (const m of run.members) upOf.set(groups[m]![0]!.index, run.up);
  return upOf;
}

/** The glyphs of one chord (or single note): heads, stem, dot, accidentals, ledger lines and hint labels. */
function chordGlyphs(
  p: Placer,
  group: readonly { note: ChartNote; index: number }[],
  staffIndex: number,
  clefAt: ClefAt,
  beam: { stemUp: boolean | undefined; beamed: (index: number) => boolean },
  shift = 0,
  dotPast = 0,
): NoteGlyph[] {
  const { S, accidentalPlan, naming } = p;
  const first = group[0]!;
  // a triplet note is drawn at its written value (an eighth triplet as eighths), never from its 160 ticks (core_09.AC50)
  const { value, dotted, double } = noteShapeOf(p.leaning.written.get(first.index) ?? writtenDurOf(p.chart, first.note));
  const k = p.leaning.small.has(first.index) ? GRACE_SCALE : 1;
  const bar = p.bars[first.note.bar]!;
  const staff = p.systems[bar.system]!.staves[staffIndex]!;
  const positions = group.map((e) => staffPosition(e.note.spelling, clefAt(first.note.tick)));
  const low = positions[0]!;
  const high = positions[positions.length - 1]!;
  const up = beam.stemUp ?? chordStemUp(low, high);
  // a note that fills its bar too stands at its own beat, where its key is pressed, never in the bar's middle (d022)
  const column = p.xAt(bar, first.note.tick, false) + shift;
  const headRx = (value === 'whole' ? GLYPH.head.rxWhole : GLYPH.head.rx) * S * k;
  const headRy = GLYPH.head.ry * S * k;
  // From the end where the stem starts: a head a second from the one before it goes to the other side of the stem.
  const fromBase = up ? group.map((_, i) => i) : group.map((_, i) => group.length - 1 - i);
  const displaced = displacedHeads(positions, up);
  const base = fromBase[0]!;
  const dotShift = Math.max(up && displaced.size > 0 ? 2 * headRx : 0, dotPast);
  // The accidentals of the chord, left of its heads: each in its column, the chord's left edge (the leftmost head, or a stem-down second) is the anchor.
  // from the column to the leftmost head of the tick, or to the ledger line of an accidental's head when that reaches
  // further; a shifted voice-1 chord keeps its accidentals left of the other voice's heads (d164)
  const chordAccidentals = group.map((e, i) => {
    const alter = accidentalPlan.alterOf.get(e.index);
    if (alter === undefined) return null;
    const col = accidentalPlan.columnOf.get(e.index)!, bracket = accidentalPlan.bracketOf.get(e.index)!;
    const x = column - shift - accidentalPlan.offsetOf.get(e.index)! * S - (ACCIDENTAL_GAP + col * (ACCIDENTAL_COLUMN + bracket) + bracket / 2 + ACCIDENTAL_BOX[accidentalKind(alter)].width / 2) * S;
    return { alter, x, y: yOf(staff, positions[i]!, S), ...(accidentalPlan.courtesy.has(e.index) ? { courtesy: true as const } : {}) };
  });
  const rollXs = group.flatMap((e) => (accidentalPlan.rollOf.has(e.index) ? [column - shift - accidentalPlan.rollOf.get(e.index)! * S] : []));
  const lefts = [
    ...chordAccidentals.flatMap((a) => (a ? [a.x - (ACCIDENTAL_BOX[accidentalKind(a.alter)].width / 2 + (a.courtesy ? COURTESY_BRACKET.width : 0)) * S] : [])),
    ...rollXs.map((x) => x - (ROLL_WIDTH / 2) * S),
  ];
  const accidentalLeft = lefts.length > 0 ? Math.min(...lefts) : null;
  const members: NoteGlyph[] = group.map(({ note, index }, i) => {
    const position = positions[i]!;
    const x = column + (displaced.has(i) ? (up ? 2 : -2) * headRx : 0);
    const y = yOf(staff, position, S);
    let stem: NoteGlyph['stem'] = null;
    if (value !== 'whole' && i === base) {
      const stemX = up ? column + headRx : column - headRx;
      stem = { x: stemX, y1: y, y2: k === 1 ? yOf(staff, stemTip(low, high, up), S) : y + (up ? -1 : 1) * SMALL_STEM * S, up };
    }
    const beamed = beam.beamed(index);
    const flags = beamed || stem === null ? 0 : FLAGS_OF[value];
    const dot = dotted ? { x: column + dotShift + headRx + GLYPH.dotGap * S, y: position % 2 === 0 ? y - S / 2 : y } : null;
    // beside the head, past its dot or its ledger line, level with it; in a stem-up chord with a second, the head
    // beside it is displaced to the right, so a finger on the other head goes past that head too
    const dot2 = dot && double ? { x: dot.x + SECOND_DOT * S, y: dot.y } : null;
    const beside = dot2 ? dot2.x : dot ? dot.x : x + Math.max(headRx, LEDGER_HALF * S);
    const pastNeighbour = up && displaced.size > 0 ? column + 3 * headRx : -Infinity;
    const fingerX = Math.max(beside, pastNeighbour) + GLYPH.fingerSide * S;
    return {
      index, system: bar.system, staff: staffIndex, bar: note.bar, x, column, y, position, value,
      filled: value !== 'whole' && value !== 'half',
      dot,
      ...(dot2 ? { dot2 } : {}),
      headRx, headRy, stem, flag: flags > 0, flags, beamed,
      accidental: chordAccidentals[i] ?? null, accidentalLeft,
      ...(k === 1 ? {} : { scale: k }),
      ...(accidentalPlan.rollOf.has(index) ? { rollX: rollXs[0]! } : {}),
      ledgerLines: ledgerLinePositions(position).map((lp) => ({ y: yOf(staff, lp, S), x1: x - LEDGER_HALF * S * k, x2: x + LEDGER_HALF * S * k })),
      label: group.length === 1 ? noteLabel(note.spelling, naming) : '',
      finger: group.length === 1 || i === group.length - 1 ? note.finger ?? null : null,
      headFinger: note.finger ?? null,
      fingerX,
      labelY: 0,
      labelLines: 1,
      fingerY: 0,
      dynamic: null,
      scoreY: 0,
    };
  });
  // a chord's names are one label, low to high, joined with a space (C# E G)
  if (group.length > 1) members[0]!.label = chordNotesLabel(group.map((e) => e.note.spelling), naming);
  return members;
}

/**
 * The name of the chord one staff strikes on a tick (core_09.AC59), in the label that names its notes: instead of them
 * (`name`) where the namer knows the chord, or on a second line under them (`both`). A single note is never named.
 */
function nameTheChord(p: Placer, members: readonly NoteGlyph[]): void {
  const holder = members.find((m) => m.label !== '');
  if (!p.chordNames || !holder || members.length < 2) return;
  const notes = members.map((m) => p.chart.notes[m.index]!);
  const name = p.chordNames.name(notes.map((n) => n.midi), notes.map((n) => n.spelling));
  if (name === null) return;
  if (p.chordNames.show === 'name') holder.label = name;
  else {
    holder.label = `${holder.label}\n${name}`;
    holder.labelLines = 2;
  }
}

/**
 * A name that falls among the ledger lines over the staff, under a high note (`highest` its staff position, `topY` the
 * staff's top line), stands centred in the space between two of them, so no ledger line runs through its letters
 * (ft_0_05.AC3); it moves at most half a staff space, up toward its note or down. Elsewhere it stays where it is.
 */
function clearOfLedgers(labelY: number, highest: number, topY: number, S: number): number {
  const highestLedger = highest - (highest % 2); // ledger lines stand on the even positions above the top line (8)
  const at = 8 + (topY - labelY) / (S / 2);
  if (highestLedger < 10 || at <= 8 || at >= highestLedger) return labelY;
  const space = 2 * Math.floor(at / 2) + 1;
  return topY - ((space - 8) * S) / 2;
}

/** Hint labels sit beyond the stems and heads of the whole chord, wherever the stems ended up: names under it, the top finger above it. */
function placeHints(members: readonly NoteGlyph[], S: number, tuplet?: { top: number; bottom: number }): void {
  // every stem counts: a chord has one, a tick of two voices one per voice (d164); a triplet's number or bracket on this
  // chord's side pushes the hints out past it (core_09.AC50)
  const stems = members.flatMap((m) => (m.stem ? [m.stem] : []));
  const lowest = Math.max(...members.map((m) => m.y + m.headRy), ...stems.map((st) => (st.up ? -Infinity : st.y2)), tuplet?.bottom ?? -Infinity);
  const highest = Math.min(...members.map((m) => m.y - m.headRy), ...stems.map((st) => (st.up ? st.y2 : Infinity)), tuplet?.top ?? Infinity);
  const top = members[0]!;
  const labelY = clearOfLedgers(lowest + GLYPH.hintGap * S, Math.max(...members.map((m) => m.position)), top.y + ((top.position - 8) * S) / 2, S);
  for (const m of members) {
    m.labelY = labelY;
    m.fingerY = highest - GLYPH.hintGap * S;
  }
  // Scores stack one step above the last, highest note first, so no two numbers of a chord share a spot.
  [...members].sort((a, b) => b.position - a.position).forEach((m, k) => { m.scoreY = m.fingerY - k * SCORE_STEP * S; });
}

/**
 * Where two voices start together a second apart, the stem-up chord (voice 1) stands one head to the right of the
 * stem-down one, so the heads sit side by side and the stems stay clear (core_09.AC53): pixels, keyed by the group's first
 * note. The same where the voices cross with a whole note in one of them.
 */
function secondShifts(groups: readonly (readonly { note: ChartNote; index: number }[])[], clefAt: ClefAt, S: number): { shift: Map<number, number>; dotPast: Map<number, number> } {
  const shift = new Map<number, number>();
  const dotPast = new Map<number, number>();
  const byTick = new Map<number, (readonly { note: ChartNote; index: number }[])[]>();
  for (const g of groups) byTick.set(g[0]!.note.tick, [...(byTick.get(g[0]!.note.tick) ?? []), g]);
  for (const [one, two] of byTick.values()) {
    if (!one || !two) continue;
    const ps = (g: readonly { note: ChartNote }[]) => g.map((e) => staffPosition(e.note.spelling, clefAt(e.note.tick)));
    const pair = ps(one).flatMap((a) => ps(two).filter((b) => Math.abs(a - b) === 1).map((b) => a - b))[0];
    if (pair === undefined) {
      // voices that cross further apart (voice 1's lowest head under voice 2's highest) with a whole note in one: the other's
      // stem would run through the wider whole head, so voice 1 stands right past voice 2's heads
      const wholes = [one, two].filter((g) => isWhole(g[0]!.note)).length;
      if (wholes === 1 && Math.min(...ps(one)) < Math.max(...ps(two))) {
        const past = (GLYPH.head.rxWhole + GLYPH.head.rx) * S;
        shift.set(one[0]!.index, past);
        dotPast.set(two[0]!.index, past);
      }
      continue;
    }
    // the lower head of the second goes right: voice 2 under voice 1 (the stems meet in one line), voice 1 when they cross
    const [moved, stays] = pair > 0 ? [two, one] : [one, two];
    const rx = isWhole(moved[0]!.note) ? GLYPH.head.rxWhole : GLYPH.head.rx;
    shift.set(moved[0]!.index, 2 * rx * S);
    // a dot of the head that stays goes past the moved head
    dotPast.set(stays[0]!.index, 2 * rx * S);
  }
  return { shift, dotPast };
}

/** The notes, beams and grace notes of one staff. */
function layoutStaffNotes(p: Placer, staffSpec: StaffSpec, staffIndex: number, rests: readonly RestGlyph[]): { notes: NoteGlyph[]; beams: BeamGlyph[]; graces: GraceGlyph[]; tuplets: TupletGlyph[] } {
  const { S, chart } = p;
  const { clefAt } = staffSpec;
  // Eighths and sixteenths of one beam group are beamed in runs (core_09.AC40); any other eighth or sixteenth gets its flags.
  const groups = chordGroups(staffSpec.notes, clefAt);
  const runs = staffBeams(chart, groups, clefAt, staffSpec);
  const upOf = runDirections(runs, groups);
  const inRun = new Set(runs.flatMap((run) => run.members.flatMap((m) => groups[m]!.map((e) => e.index))));
  const beamed = (index: number) => inRun.has(index);
  const seconds = secondShifts(groups, clefAt, S);

  const notes: NoteGlyph[] = [];
  const chords = groups.map((group) => {
    const stemUp = upOf.get(group[0]!.index) ?? voiceStemUp(staffSpec, group[0]!.note);
    const members = chordGlyphs(p, group, staffIndex, clefAt, { stemUp, beamed }, seconds.shift.get(group[0]!.index) ?? 0, seconds.dotPast.get(group[0]!.index) ?? 0);
    notes.push(...members);
    return members;
  });
  // The tied-to note is drawn but names itself and shows no finger: the tie already says it is the same key (core_09.AC10).
  const { continuations } = tieLinks(chart, new Set([staffSpec.track.id]));
  for (const g of notes) if (continuations.has(g.index)) {
    g.label = '';
    g.finger = null;
    g.headFinger = null;
  }

  const graces = layoutStaffGraces(p, staffSpec, staffIndex, notes);

  // A beam is horizontal and joins the stem tips of its run: every stem takes the end of the one that reaches furthest
  // (AX-3 provisional: flat beams keep the pixel ink clean). A sixteenth's second beam lies inside the first. A grace that
  // stands between the stems keeps the beams clear of its ink: they move past it and the stems grow to meet them (core_09.AC32).
  const beams: BeamGlyph[] = [];
  const glyphs = new Map(notes.map((g) => [g.index, g]));
  const thickness = GLYPH.beamThickness * S;
  const gap = GLYPH.beamGap * S;
  for (const run of runs) {
    const stems = run.members.map((m) => groups[m]!.map((e) => glyphs.get(e.index)!).find((g) => g.stem !== null)!);
    const stemOf = new Map(run.members.map((m, k) => [m, stems[k]!]));
    const first = stems[0]!;
    const last = stems[stems.length - 1]!;
    const up = run.up;
    const levels = Math.max(1, ...run.secondary.map((b) => b.level ?? 2));
    const depth = thickness + (levels - 1) * (thickness + gap);
    const between = graces.filter((g) => g.system === first.system && g.left < last.stem!.x && g.right > first.stem!.x);
    const reached = up
      ? Math.min(...stems.map((g) => g.stem!.y2), ...between.map((g) => graceInk(g, S).top - GRACE_BEAM_GAP * S - depth))
      : Math.max(...stems.map((g) => g.stem!.y2), ...between.map((g) => graceInk(g, S).bottom + GRACE_BEAM_GAP * S + depth));
    // a reserve keeps room for the stems it plans for: a beam pulling one further stops there
    const staff = p.systems[first.system]?.staves.find((st) => st.index === staffIndex);
    const tip = p.tipLimits && staff
      ? (up ? Math.max(reached, yOf(staff, p.tipLimits.high, S)) : Math.min(reached, yOf(staff, p.tipLimits.low, S)))
      : reached;
    for (const g of stems) g.stem!.y2 = tip;
    const secondary = run.secondary.map((b) => {
      const step = ((b.level ?? 2) - 1) * (thickness + gap);
      const secondY = up ? tip + step : tip - step;
      if ('from' in b) return { x1: stemOf.get(b.from)!.stem!.x, x2: stemOf.get(b.to)!.stem!.x, y: secondY };
      const k = run.members.indexOf(b.at);
      const x = stems[k]!.stem!.x;
      const neighbour = stems[b.toward === 'right' ? k + 1 : k - 1];
      const length = Math.min(GLYPH.partialBeam * S, neighbour ? Math.abs(neighbour.stem!.x - x) / 2 : GLYPH.partialBeam * S);
      return b.toward === 'right' ? { x1: x, x2: x + length, y: secondY } : { x1: x - length, x2: x, y: secondY };
    });
    beams.push({
      system: first.system, staff: staffIndex, notes: run.members.flatMap((m) => groups[m]!.map((e) => e.index)),
      x1: first.stem!.x, x2: last.stem!.x, y: tip, thickness, up, secondary,
    });
  }
  const tuplets = layoutStaffTuplets(p, staffSpec, notes, rests, beams);
  const tupletInk = new Map(tuplets.flatMap((t) => t.notes.map((n) => [n, t.above ? { top: t.top, bottom: -Infinity } : { top: Infinity, bottom: t.bottom }] as const)));
  // The hints of one tick go over both voices, as for one chord (d164): the names, joined on the lowest note, under the
  // lowest ink of the tick, the top finger and the scores above its highest, so none lands on the other voice's head.
  const byTick = new Map<number, NoteGlyph[]>();
  for (const members of chords) {
    const tick = chart.notes[members[0]!.index]!.tick;
    byTick.set(tick, [...(byTick.get(tick) ?? []), ...members]);
  }
  for (const [tick, members] of byTick) {
    if (members.length > 0 && chords.filter((c) => chart.notes[c[0]!.index]!.tick === tick).length > 1) {
      const sorted = [...members].sort((a, b) => a.position - b.position);
      const named = sorted.filter((g) => !continuations.has(g.index));
      const label = chordNotesLabel(named.map((g) => chart.notes[g.index]!.spelling), p.naming);
      const top = sorted[sorted.length - 1]!;
      for (const g of sorted) {
        g.label = '';
        if (g !== top) g.finger = null;
      }
      // the names go on the lowest head that has one (a tied-to head names nothing)
      if (named.length > 0) named[0]!.label = label;
      top.finger = continuations.has(top.index) ? null : chart.notes[top.index]!.finger ?? null;
    }
    nameTheChord(p, members);
    // the triplet marks of every chord of the tick (core_09.AC50)
    const inks = members.flatMap((m) => tupletInk.get(m.index) ?? []);
    const ink = inks.length > 0 ? { top: Math.min(...inks.map((i) => i.top)), bottom: Math.max(...inks.map((i) => i.bottom)) } : undefined;
    placeHints(members, S, ink);
  }
  // A dynamic mark sits under the hint labels of its note (core_09.AC15; on a grand staff the top staff's go between the
  // staves, `placeGapDynamics`); the chord's mark is on its lowest note only.
  for (const g of notes) {
    const dynamic = chart.notes[g.index]!.dynamic ?? chart.notes[g.index]!.sudden;
    if (dynamic !== undefined) g.dynamic = { text: dynamic, x: g.column, y: g.labelY + ((g.labelLines - 1) * LABEL_LINE + DYNAMIC_DROP) * S };
  }
  return { notes, beams, graces, tuplets };
}

/**
 * The tuplets of one staff (core_09.AC50, AC81, d163). One that is exactly a beamed run gets its small number (3, 5, 6)
 * centred on the beam's outer side; any other (a quarter triplet, one holding a rest, one of mixed lengths beamed apart) a
 * bracket over its notes and rests, hooked toward them, with the number in a gap at its middle. Above, unless all its stems point down (`tupletSides`). `top` and `bottom` bound its ink.
 */
function layoutStaffTuplets(p: Placer, staffSpec: StaffSpec, notes: readonly NoteGlyph[], rests: readonly RestGlyph[], beams: readonly BeamGlyph[]): TupletGlyph[] {
  const { S, chart } = p;
  const height = TUPLET_DIGIT * S;
  return staffSpec.tuplets.flatMap(({ tuplet, index }): TupletGlyph[] => {
    const inside = (e: { track: string; voice: number; tick: number }) => e.track === tuplet.track && e.voice === tuplet.voice && e.tick >= tuplet.startTick && e.tick <= tuplet.endTick;
    const members = notes.filter((g) => inside(chart.notes[g.index]!));
    const restMembers = rests.filter((r) => inside(chart.rests[r.index]!));
    const first = members[0] ?? restMembers[0];
    if (!first) return [];
    const ids = members.map((g) => g.index);
    const beam = restMembers.length === 0 ? beams.find((b) => b.notes.length === ids.length && ids.every((n) => b.notes.includes(n))) : undefined;
    const base = { index, system: first.system, staff: first.staff, notes: ids, rests: restMembers.map((r) => r.index) };
    if (beam) {
      const y = beam.up ? beam.y - (TUPLET_GAP * S + height / 2) : beam.y + TUPLET_GAP * S + height / 2;
      return [{ ...base, above: beam.up, number: { x: (beam.x1 + beam.x2) / 2, y, height, value: tuplet.actual }, bracket: null, top: y - height / 2, bottom: y + height / 2 }];
    }
    const stems = members.flatMap((g) => (g.stem ? [g.stem] : []));
    const above = !(stems.length > 0 && stems.every((st) => !st.up));
    const xs = [...members.flatMap((g) => [g.x - g.headRx, g.x + g.headRx]), ...restMembers.flatMap((r) => [r.x - 0.6 * S, r.x + 0.6 * S])];
    const edge = above
      ? Math.min(...members.map((g) => (g.stem?.up ? g.stem.y2 : g.y - g.headRy)), ...restMembers.map((r) => r.y - REST_REACH * S)) - TUPLET_GAP * S - height / 2
      : Math.max(...members.map((g) => (g.stem && !g.stem.up ? g.stem.y2 : g.y + g.headRy)), ...restMembers.map((r) => r.y + REST_REACH * S)) + TUPLET_GAP * S + height / 2;
    const x1 = Math.min(...xs);
    const x2 = Math.max(...xs);
    return [{
      ...base, above, number: { x: (x1 + x2) / 2, y: edge, height, value: tuplet.actual },
      bracket: { x1, x2, y: edge, hook: (above ? 1 : -1) * TUPLET_HOOK * S },
      top: edge - height / 2, bottom: edge + height / 2,
    }];
  });
}

/** The highest and lowest ink of a grace: its head, its stem and flag, and its accidental. */
function graceInk(g: GraceGlyph, S: number): { top: number; bottom: number } {
  const box = g.accidental ? ACCIDENTAL_BOX[accidentalKind(g.accidental.alter)] : null;
  return {
    top: Math.min(g.y - g.headRy, g.stem.y2, box ? g.y - box.up * g.scale * S : Infinity),
    bottom: Math.max(g.y + g.headRy, g.stem.y2, box ? g.y + box.down * g.scale * S : -Infinity),
  };
}

/**
 * The grace notes of one staff (core_09.AC32): each stands left of its main note's column, past the main note's accidentals
 * and heads, at the scale of a grace; it reaches `GRACE_GAP` from that ink. Its stem points up
 * (`graceStemUp`); flag, slash, ledger lines and accidental follow the rules of a single head of its pitch.
 */
function layoutStaffGraces(p: Placer, staffSpec: StaffSpec, staffIndex: number, notes: readonly NoteGlyph[]): GraceGlyph[] {
  const { S, naming, accidentalPlan } = p;
  const k = GRACE_SCALE;
  return graceGroupsOf(staffSpec).flatMap((group) => {
    const main = group[0]!.main;
    const mainGlyph = notes.find((n) => n.index === main)!;
    const bar = p.bars[mainGlyph.bar]!;
    const staff = p.systems[bar.system]!.staves[staffIndex]!;
    const beamed = group.length > 1;
    // placed from the main note leftwards: the last grace nearest it, each earlier one past the ink of the one after it
    let rightEdge = mainGlyph.column - (accidentalPlan.leftOf.get(main)! + GRACE_GAP) * S;
    const placed: GraceGlyph[] = [];
    const slashed = new Set<GraceGlyph>();
    for (let j = group.length - 1; j >= 0; j--) {
      const { grace, index } = group[j]!;
      const position = staffPosition(grace.pitch.spelling, staffSpec.clefAt(grace.tick));
      const alter = accidentalPlan.graceAlterOf.get(index) ?? null;
      const sides = graceSidesIn(staffSpec, group, j, alter);
      const slashes = grace.slash && (!beamed || j === 0);
      const headRx = GLYPH.head.rx * k * S;
      const headRy = GLYPH.head.ry * k * S;
      const x = rightEdge - sides.right * S;
      rightEdge = x - sides.left * S - GRACE_STEP_GAP * S;
      const y = yOf(staff, position, S);
      const up = graceStemUp(staffSpec, group);
      const stemX = up ? x + headRx : x - headRx;
      // the stem is the same length as a single head's, at the grace's scale
      const stemEnd = y + (yOf(staff, stemTip(position, position, up), S) - y) * k;
      const accidental = alter === null ? null : {
        alter,
        x: x - (sides.reach + (ACCIDENTAL_GAP + ACCIDENTAL_BOX[accidentalKind(alter)].width / 2) * k) * S,
        y,
      };
      const glyph: GraceGlyph = {
        index, main, system: bar.system, staff: staffIndex, bar: mainGlyph.bar, x, y, position, scale: k, headRx, headRy,
        stem: { x: stemX, y1: y, y2: stemEnd, up }, flag: slashes && !beamed, slash: null,
        ledgerLines: ledgerLinePositions(position).map((lp) => ({ y: yOf(staff, lp, S), x1: x - LEDGER_HALF * k * S, x2: x + LEDGER_HALF * k * S })),
        accidental,
        left: x - sides.left * S, right: x + sides.right * S,
        label: noteLabel(grace.pitch.spelling, naming),
        labelY: 0,
      };
      placed.unshift(glyph);
      if (slashes) slashed.add(glyph);
    }
    // a group's stems end on one flat beam (two, as sixteenths) above the highest tip (core_09.AC60)
    if (beamed) {
      const tip = Math.min(...placed.map((g) => g.stem.y2));
      for (const g of placed) g.stem.y2 = tip;
      const thickness = GLYPH.beamThickness * k * S;
      placed[0]!.beam = { x1: placed[0]!.stem.x, x2: placed.at(-1)!.stem.x, y: tip, thickness, second: tip + thickness + GLYPH.beamGap * k * S };
    }
    for (const g of placed) {
      if (slashed.has(g)) {
        // a group's slash crosses its first stem just under the beams
        const mid = beamed ? g.stem.y2 + (g.y - g.stem.y2) * 0.35 : (g.y + g.stem.y2) / 2;
        g.slash = { x1: g.stem.x - GRACE_SLASH * S, y1: mid + GRACE_SLASH * S, x2: g.stem.x + GRACE_SLASH * S, y2: mid - GRACE_SLASH * S };
      }
      const lowest = Math.max(g.y + g.headRy, !g.stem.up ? g.stem.y2 : -Infinity);
      g.labelY = lowest + GLYPH.hintGap * k * S;
    }
    return placed;
  });
}

/**
 * The tie curves of one staff (core_09.AC10). A curve bows away from its note's stem (below a note with no stem when it is
 * under the middle line, above it otherwise). A tie that crosses a line break becomes two half curves, one per line.
 * A tie ends before a grace that stands in front of its tied-to note where the curve would cross the grace (core_09.AC32); one that
 * runs clear under or over the small notes, as in a chord, goes on to its note (core_09.AC125).
 */
function layoutStaffTies(p: Placer, staffSpec: StaffSpec, staffIndex: number, notes: readonly NoteGlyph[], graces: readonly GraceGlyph[]): TieGlyph[] {
  const { S, chart } = p;
  const links = tieLinks(chart, new Set([staffSpec.track.id]));
  const glyphs = new Map(notes.map((g) => [g.index, g]));
  // the leftmost grace of a group (core_09.AC60) is the one the tie must stop before
  const gracesOf = new Map<number, GraceGlyph[]>();
  for (const g of graces) gracesOf.set(g.main, [...(gracesOf.get(g.main) ?? []), g]);
  const height = S * 0.6;
  /** How far up and down a grace's ink reaches, its accidental with it. */
  const inkOf = (g: GraceGlyph) => {
    const head = g.headRy + (g.accidental ? S : 0), ys = [g.y - head, g.y + head, g.stem.y2, ...(g.beam ? [g.beam.y] : [])];
    return { top: Math.min(...ys), bottom: Math.max(...ys) };
  };
  /** The grace the curve ending at height `y` must stop before, if any. */
  const inTheWay = (to: number, y: number, up: boolean) => {
    const inks = gracesOf.get(to)?.map(inkOf) ?? [], top = y - (up ? height : 0), bottom = y + (up ? 0 : height), clear = GRACE_TIE_GAP * S;
    return inks.every((k) => k.bottom + clear <= top) || inks.every((k) => k.top - clear >= bottom) ? undefined : Math.min(...gracesOf.get(to)!.map((g) => g.left));
  };
  const lineEdges = (system: number) => {
    const onLine = p.bars.filter((b) => b.system === system);
    return { left: Math.min(...onLine.map((b) => b.x)), right: Math.max(...onLine.map((b) => b.x + b.width)) };
  };
  const ties: TieGlyph[] = [];
  for (const [from, to] of links.next) {
    const a = glyphs.get(from);
    const b = glyphs.get(to);
    if (!a || !b) continue;
    // Bow away from the stem: a note with its stem up is tied below. With two voices a tie goes on the stem side, voice 1's above and voice 2's below (d164); a rhythm on one line is one voice.
    const up = (staffSpec.oneLine ? undefined : voiceStemUp(staffSpec, chart.notes[from]!)) ?? (a.stem ? !a.stem.up : a.position >= 4);
    const startX = a.x + a.headRx * 1.1;
    const startY = a.y + (up ? -1 : 1) * a.headRy * 1.2;
    const endY = b.y + (up ? -1 : 1) * b.headRy * 1.2;
    const graceLeft = inTheWay(to, endY, up);
    const endX = graceLeft === undefined ? b.x - b.headRx * 1.1 : Math.min(b.x - b.headRx * 1.1, graceLeft - GRACE_TIE_GAP * S);
    if (a.system === b.system) {
      ties.push({ system: a.system, staff: staffIndex, from, to, x1: startX, x2: endX, y: startY, up, height });
    } else {
      ties.push({ system: a.system, staff: staffIndex, from, to: null, x1: startX, x2: lineEdges(a.system).right, y: startY, up, height });
      ties.push({ system: b.system, staff: staffIndex, from: null, to, x1: lineEdges(b.system).left, x2: endX, y: endY, up, height });
    }
  }
  return ties;
}

/** The clear space between a slur and the heads, stems and marks it passes, and its default bow, in staff spaces (core_09.AC27). */
const SLUR_CLEAR = 0.5;
/** Half the width of a rest's ledger line, in staff spaces: a little wider than the whole and half rest blocks. */
const REST_LEDGER_HALF = 1.1;
const SLUR_BOW = 1.6;
/** On a staff without names (core_09.AC131) a short slur bows less, by this share of its length, and this much at least: no hook between two close notes. */
const SHORT_BOW = { share: 0.4, least: 0.7 } as const;
/** How far a slur's top may stand beyond the outermost note it passes before its ends move out instead, in staff spaces (core_09.AC129). */
const SLUR_REACH = 2;
/** The step the ends move out in, in staff spaces. */
const SLUR_LIFT_STEP = 0.5;
/** Between the tip of a stem and the end of a slur over it, in staff spaces. */
const SLUR_STEM_GAP = 0.4;
/** How far a slur's word sits beyond the curve (or beyond the heads of a slur that bows down), in staff spaces. */
const SLUR_WORD_GAP = 0.9;

/** A point the slur's curve must pass above (bowing up) or below (bowing down). */
interface SlurPoint {
  x: number;
  y: number;
}

/** The points a note's ink puts in the way of a slur on the side it bows to (core_09.AC27). */
function slurPointsOf(g: NoteGlyph, up: boolean, S: number, unnamed: boolean): SlurPoint[] {
  const clear = SLUR_CLEAR * S;
  if (up) {
    const points: SlurPoint[] = [{ x: g.x, y: g.y - g.headRy - clear }];
    if (g.stem?.up) points.push({ x: g.stem.x, y: g.stem.y2 - clear });
    return points;
  }
  // below: the heads, the note name under the head, a dynamic mark under that, and a stem that points down
  const points: SlurPoint[] = [{ x: g.x, y: g.y + g.headRy + clear }];
  if (!unnamed) points.push({ x: g.column, y: g.labelY + ((g.labelLines - 1) * LABEL_LINE + LABEL_HALF) * S + clear });
  if (g.stem && !g.stem.up) points.push({ x: g.stem.x, y: g.stem.y2 + clear });
  if (g.dynamic) points.push({ x: g.dynamic.x, y: g.dynamic.y + LABEL_HALF * S + clear });
  return points;
}

/**
 * The y of a slur's control point, for a curve from (x1, y1) to (x2, y2) that passes the points between its ends on the side
 * it bows to. The curve's x runs linearly along t (its control point is midway), so each point fixes a bound on the control y.
 * The default bow is as flat as the points allow.
 */
function slurControlY(x1: number, y1: number, x2: number, y2: number, points: readonly SlurPoint[], up: boolean, S: number, bow: number): number {
  let controlY = (y1 + y2) / 2 + (up ? -1 : 1) * bow * S;
  for (const { x, y } of points) {
    const t = (x - x1) / (x2 - x1);
    if (!(t > 0 && t < 1)) continue;
    const onEnds = (1 - t) * (1 - t) * y1 + t * t * y2;
    const weight = 2 * (1 - t) * t;
    const bound = (y - onEnds) / weight;
    controlY = up ? Math.min(controlY, bound) : Math.max(controlY, bound);
  }
  return controlY;
}

/**
 * The ends and the control point of a slur. A note far out right beside an end would make the curve shoot up over the other
 * staff, so there the ends move out from their notes, by as little as keeps the curve near its outermost note (core_09.AC129).
 */
function slurCurve(ends: { x1: number; x2: number; y1: number; y2: number }, points: readonly SlurPoint[], up: boolean, S: number, unnamed: boolean): { y1: number; y2: number; controlY: number } {
  const { x1, x2 } = ends, out = up ? -1 : 1;
  const inside = points.filter(({ x }) => x > x1 && x < x2);
  const outermost = Math.max(ends.y1 * out, ends.y2 * out, ...inside.map(({ y }) => y * out));
  const step = SLUR_LIFT_STEP * S;
  const bow = unnamed ? Math.min(SLUR_BOW, Math.max(SHORT_BOW.least, (SHORT_BOW.share * (x2 - x1)) / S)) : SLUR_BOW;
  const at = (i: number, j: number) => {
    const y1 = ends.y1 + out * i * step, y2 = ends.y2 + out * j * step;
    return { y1, y2, controlY: slurControlY(x1, y1, x2, y2, inside, up, S, bow) };
  };
  const near = (c: { y1: number; y2: number; controlY: number }) => {
    const t = Math.min(1, Math.max(0, (c.y1 - c.controlY) / (c.y1 - 2 * c.controlY + c.y2)));
    return ((1 - t) * (1 - t) * c.y1 + 2 * (1 - t) * t * c.controlY + t * t * c.y2) * out <= outermost + SLUR_REACH * S;
  };
  const most = [ends.y1, ends.y2].map((y) => Math.ceil((outermost - y * out) / step)) as [number, number];
  for (let all = 0; all < most[0] + most[1]; all++) {
    for (let i = Math.max(0, all - most[1]); i <= Math.min(all, most[0]); i++) {
      const curve = at(i, all - i);
      if (near(curve)) return curve;
    }
  }
  return at(...most);
}

/**
 * The slurs of one staff (core_09.AC27, d120), in chart order. A slur bows on the side away from its stems when they all point
 * one way (above the notes when they point both ways or there are none and the notes lie above the middle line). A slur that
 * crosses a line break becomes two half curves, one per line.
 */
function layoutStaffSlurs(p: Placer, staffSpec: StaffSpec, staffIndex: number, notes: readonly NoteGlyph[], overLine: (slur: { startTick: number; endTick: number }) => boolean, unnamed: boolean): SlurGlyph[] {
  const { S, chart } = p;
  const trackSlurs = (chart.slurs ?? []).filter((s) => s.track === staffSpec.track.id);
  if (trackSlurs.length === 0) return [];
  const lineEdges = (system: number) => {
    const onLine = p.bars.filter((b) => b.system === system);
    return { left: Math.min(...onLine.map((b) => b.x)), right: Math.max(...onLine.map((b) => b.x + b.width)) };
  };
  const out: SlurGlyph[] = [];
  for (const slur of trackSlurs) {
    const tickOf = (g: NoteGlyph) => chart.notes[g.index]!.tick;
    const members = notes.filter((g) => chart.notes[g.index]!.voice === slur.voice && tickOf(g) >= slur.startTick && tickOf(g) <= slur.endTick);
    const starts = members.filter((g) => tickOf(g) === slur.startTick);
    const ends = members.filter((g) => tickOf(g) === slur.endTick);
    if (starts.length === 0 || ends.length === 0) continue;
    const between = members.filter((g) => tickOf(g) > slur.startTick && tickOf(g) < slur.endTick);
    // All stems one way: the slur goes on the head side. Mixed stems, or none and the notes above the middle line: above.
    const stems = members.flatMap((g) => (g.stem ? [g.stem.up] : []));
    const meanPosition = members.reduce((sum, g) => sum + g.position, 0) / members.length;
    // With two voices in the bar the slur goes on the stem side: voice 1's above, voice 2's below (d164).
    const voiced = members.some((g) => staffSpec.twoVoiceBars.has(g.bar));
    // Over an octave line between the staves the top staff's bow up, out of its way (core_09.AC103).
    const up = voiced ? slur.voice === 1 : (staffIndex === 0 && overLine(slur)) || (stems.length === 0 ? meanPosition >= 4 : !stems.every((s) => s));
    // A chord's slur leaves from the head on its own side: the highest for a slur above, the lowest below.
    const pick = (group: readonly NoteGlyph[]) => group.reduce((best, g) => ((up ? g.y < best.y : g.y > best.y) ? g : best));
    const a = pick(starts);
    const b = pick(ends);
    // Over a stem that points up the slur leaves from the stem's tip: from the head it would shoot up steeply to clear it.
    const endOf = (group: readonly NoteGlyph[], g: NoteGlyph, side: 1 | -1) => {
      // a chord's one stem is kept on its lowest head
      const stem = up ? group.find((o) => o.stem?.up)?.stem : undefined;
      return stem ? { x: stem.x, y: stem.y2 - SLUR_STEM_GAP * S } : { x: g.x + side * g.headRx * 1.1, y: g.y + (up ? -1 : 1) * g.headRy * 1.2 };
    };
    const { x: startX, y: startY } = endOf(starts, a, 1), { x: endX, y: endY } = endOf(ends, b, -1);
    const pointsOn = (system: number) => between.filter((g) => g.system === system).flatMap((g) => slurPointsOf(g, up, S, unnamed));
    const halves = a.system === b.system
      ? [{ system: a.system, from: a.index, to: b.index, x1: startX, x2: endX, y1: startY, y2: endY }]
      : [
        { system: a.system, from: a.index, to: null, x1: startX, x2: lineEdges(a.system).right, y1: startY, y2: startY },
        { system: b.system, from: null, to: b.index, x1: lineEdges(b.system).left, x2: endX, y1: endY, y2: endY },
      ];
    for (const half of halves) {
      const { y1, y2, controlY } = slurCurve(half, pointsOn(half.system), up, S, unnamed);
      // The word: above the curve's highest point, or (a slur that bows down) above the highest head or stem on its line.
      let top: number;
      if (up) {
        top = Number.POSITIVE_INFINITY;
        for (let i = 0; i <= 20; i++) {
          const t = i / 20;
          top = Math.min(top, (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * controlY + t * t * y2);
        }
      } else {
        top = Math.min(half.y1, half.y2, ...members.filter((g) => g.system === half.system).map((g) => (g.stem?.up ? g.stem.y2 : g.y - g.headRy)));
      }
      out.push({
        system: half.system, staff: staffIndex, from: half.from, to: half.to,
        x1: half.x1, x2: half.x2, y1, y2, controlY, up,
        label: { x: (half.x1 + half.x2) / 2, y: top - SLUR_WORD_GAP * S },
      });
    }
  }
  return out;
}

/**
 * A rest's staff position. Whole rests hang from the fourth line (position 6); half rests sit on, and quarter and shorter
 * rests centre on, the middle line. In a bar of two voices voice 1's rests go up to the top line and voice 2's down to the
 * bottom ones (core_09.AC53), and further out when a head of the other voice starts on their tick (d164). A whole-bar
 * rest stands in the middle of its bar (`whole`), so it keeps clear of the heads that start near there instead.
 */
function restPosition(spec: StaffSpec, rest: ChartRest, value: NoteValue, whole?: { startTick: number; ticks: number }): number {
  const plain = value === 'whole' && !spec.oneLine ? 6 : 4;
  if (!spec.twoVoiceBars.has(rest.bar)) return plain;
  const meets = (note: ChartNote) => (whole
    ? note.bar === rest.bar && (note.tick === rest.tick && note.dur >= whole.ticks || Math.abs((note.tick - whole.startTick) / whole.ticks - 0.5) < WHOLE_REST_NEAR)
    : note.tick === rest.tick);
  const heads = spec.notes.filter((e) => e.note.voice !== rest.voice && meets(e.note)).map((e) => staffPosition(e.note.spelling, spec.clefAt(e.note.tick)));
  const onLine = (p: number, up: boolean) => (value === 'whole' || value === 'half' ? (up ? Math.ceil(p / 2) * 2 : Math.floor(p / 2) * 2) : p);
  if (rest.voice === 1) {
    // the rest's lowest ink stays a step above the other voice's highest head
    const need = heads.length === 0 ? -Infinity : Math.max(...heads) + (value === 'whole' ? 3 : value === 'half' ? 2 : 4);
    return onLine(Math.max(8, need), true);
  }
  const need = heads.length === 0 ? Infinity : Math.min(...heads) - (value === 'whole' ? 2 : value === 'half' ? 3 : 4);
  return onLine(Math.min(value === 'whole' ? 2 : 0, need), false);
}

/** A head starting less than this share of the bar from its middle is under or over a whole-bar rest. */
const WHOLE_REST_NEAR = 0.25;

/** How far a rest's ink reaches below and above its position, in staff positions. */
const restInk = (value: NoteValue) => (value === 'whole' ? { low: -1, high: 0 } : value === 'half' ? { low: 0, high: 1 } : { low: -3, high: 3 });

/** The bar of a rest that fills it, or undefined for a shorter rest. */
const wholeBar = (chart: Chart, rest: ChartRest, full: number) => (rest.dur === full ? { startTick: chart.bars[rest.bar]!.startTick, ticks: full } : undefined);

function layoutStaffRests(p: Placer, staffSpec: StaffSpec, staffIndex: number): RestGlyph[] {
  return staffSpec.rests.map(({ rest, index }) => {
    const bar = p.bars[rest.bar]!;
    const staff = p.systems[bar.system]!.staves[staffIndex]!;
    const { value, dotted, double } = rest.dur === p.fullOf(rest.bar) ? { value: 'whole' as const, dotted: false, double: false } : noteShapeOf(writtenDurOf(p.chart, rest));
    const x = p.xAt(bar, rest.tick, rest.dur === p.fullOf(rest.bar));
    const position = restPosition(staffSpec, rest, value, wholeBar(p.chart, rest, p.fullOf(rest.bar)));
    const y = yOf(staff, position, p.S);
    // a whole or half rest out of the staff touches a ledger line, so the two can still be told apart (d164)
    const ledger = (value === 'whole' || value === 'half') && (position < 0 || position > 8) ? [{ y, x1: x - REST_LEDGER_HALF * p.S, x2: x + REST_LEDGER_HALF * p.S }] : null;
    // a dotted rest's dot: right of the rest, in the space above the middle line (core_09.AC37)
    const dot = dotted ? { x: x + GLYPH.restDotX * p.S, y: y - p.S / 2 } : null;
    const dot2 = dot && double ? { dot2: { x: dot.x + SECOND_DOT * p.S, y: dot.y } } : {};
    return { index, tick: rest.tick, system: bar.system, staff: staffIndex, bar: rest.bar, x, y, value, dot, ...dot2, ...(ledger ? { ledgerLines: ledger } : {}) };
  });
}

/** The chord symbols of the piece in the row of chord names (core_09.AC104). */
function addChordSymbols(layout: StaffLayout, chart: Chart, naming: NoteNaming = 'B'): void {
  const symbols = placeChords(layout, chart, chordSymbols(chart).map(({ tick, name }) => ({ tick, name: chordNameText(name, naming) })));
  if (symbols.length > 0) layout.chordSymbols = symbols;
}

/** Puts the names of the staves whose names stand on `side` in a row each, where that is asked; `marks` stand over the notes. */
function namesInRows(options: StaffLayoutOptions, perStaff: readonly { notes: readonly NoteGlyph[] }[], systems: readonly SystemLayout[], S: number, side: NameSide, marks: readonly { system: number; staff: number; y: number; height: number }[] = []): void {
  if (!options.nameRow) return;
  perStaff.forEach(({ notes }, i) => {
    if (nameSide(i, perStaff.length) === side) rowNames(notes, systems, S, side, GLYPH.hintGap * S, marks.filter((m) => m.staff === i).map((m) => ({ system: m.system, top: m.y - m.height / 2 })));
  });
}

const namesSize = (options: StaffLayoutOptions, notes: readonly NoteGlyph[], S: number): Pick<StaffLayout, 'nameSize'> => (options.nameRow ? { nameSize: nameSize(notes, S) } : {});

/** The chart with its notes where they are printed under an octave line (core_09.AC103), the line itself still to be drawn. */
const asDrawn = (sounding: Chart): Chart => ({ ...asPrinted(sounding), ...(sounding.directions ? { directions: sounding.directions } : {}) });

export function layoutStaff(sounding: Chart, options: StaffLayoutOptions): StaffLayout {
  const chart = asDrawn(sounding);
  const vp = options.viewport;
  const tracks = pickTracks(chart, options.trackId, options.allPlayTracks, options.restingTracks);
  const keys = keyPlanOf(chart);
  const meters = meterPlanOf(chart);
  const fifths = keys.first;
  const meter = chart.meterMap[0]!;

  const staves = staffSpecs(chart, tracks, options.oneLine);
  const frame = planFrame(chart, staves, keys, meters, options);
  const { plan } = frame;
  const S = plan.staffSpace;
  const placed = layoutSystems(staves, frame, vp, options.markRoom);

  const timeSignatures: TimeSignatureLayout[] = [
    ...placed.systems[0]!.staves.map((st) => timeSignatureAt(0, st, meter, placed.staffLeft + timeSignatureX(fifths) * S, S)),
    ...placed.timeSignatures,
  ];

  const placer = makePlacer(chart, frame, placed, options.noteNaming ?? 'B', options.chordNames, options.reserve);
  const clefChanges = layoutClefChanges(placer, staves), partLineAt = layoutPartLines(placer, placed.barlines);
  const perStaff = staves.map((staffSpec, staffIndex) => {
    const rests = layoutStaffRests(placer, staffSpec, staffIndex).filter((r) => !frame.runOf.has(r.bar));
    const notesAndBeams = layoutStaffNotes(placer, staffSpec, staffIndex, rests);
    const { graces } = notesAndBeams;
    return {
      ...notesAndBeams,
      ties: layoutStaffTies(placer, staffSpec, staffIndex, notesAndBeams.notes, graces),
      rests,
    };
  });
  // A lowered voice-2 rest under voice 1's notes (d164): the names (and a dynamic under them) go below the rest.
  for (const st of perStaff) {
    for (const r of st.rests) {
      const rest = chart.rests[r.index]!;
      if (rest.voice === 2) dropNames(st.notes.filter((g) => chart.notes[g.index]!.tick === r.tick), r.y + (REST_REACH + GLYPH.hintGap) * S);
    }
  }
  // Keep the glyph lists in chart order, which is what the judge and the views index by.
  const noteGlyphs = perStaff.flatMap((st) => st.notes).sort((a, b) => a.index - b.index);
  const beams = perStaff.flatMap((st) => st.beams);
  const ornaments = ornamentsOf(chart, noteGlyphs, beams, placed.systems, S);
  const articulations = articulationsOf(chart, noteGlyphs, beams, ornaments, placed.systems, S);
  namesUnderMarks(chart, noteGlyphs, articulations, S);
  // names in a row under a staff take their dynamic marks along, before anything is placed by them
  namesInRows(options, perStaff, placed.systems, S, 'under');
  const graceGlyphs = perStaff.flatMap((st) => st.graces).sort((a, b) => a.index - b.index);
  const restGlyphs = perStaff.flatMap((st) => st.rests).sort((a, b) => a.index - b.index);
  const ties = perStaff.flatMap((st) => st.ties);
  const trackIds = staves.map((s) => s.track.id);
  const slursOf = () => staves.flatMap((staffSpec, i) => layoutStaffSlurs(placer, staffSpec, i, perStaff[i]!.notes, (s) => hasInnerOctave(chart, trackIds, s.startTick, s.endTick), options.unnamed === true));
  const tuplets = perStaff.flatMap((st) => st.tuplets).sort((a, b) => a.index - b.index);
  const waves = layoutWaves(chart, noteGlyphs, graceGlyphs, placed.bars, S);
  const octavesOf = (slurs: SlurGlyph[], hairpins: HairpinGlyph[], inner: boolean) =>
    layoutOctaveLines(chart, trackIds, { notes: noteGlyphs, graces: graceGlyphs, beams, tuplets, slurs, hairpins, marks: [...ornaments, ...articulations], systems: placed.systems, staffSpace: S }, inner);
  let between: ReturnType<typeof octavesOf> = { octaves: [], words: [] }, inGap: NonNullable<GapInk['lines']> = [];
  if (staves.length > 1) {
    const ink: GapInk = { notes: noteGlyphs, beams, slurs: slursOf(), marks: [...ornaments, ...articulations], bars: placed.bars, systems: placed.systems, staffSpace: S };
    clearNames(ink, (n) => chart.notes[n.index]!.tick);
    between = octavesOf(slursOf(), [], true);
    inGap = between.octaves.map((o, i) => ({ system: o.system, x1: between.words[i]!.x, x2: o.x2, y: o.y }));
    placeGapDynamics({ ...ink, lines: inGap });
  }
  const spans = (chart.directions ?? []).flatMap((d, index) => {
    const staff = staves.findIndex((st) => st.track.id === d.track);
    return staff >= 0 && isHairpin(d.kind) ? [{ index, staff, kind: d.kind, startTick: d.startTick, endTick: d.endTick }] : [];
  });
  const hairpins = layoutHairpins({ notes: noteGlyphs, beams, bars: placed.bars, systems: placed.systems, staffSpace: S, lines: inGap }, spans, (n) => chart.notes[n.index]!.tick, DYNAMIC_DROP);
  const barRepeats = layoutBarRepeats(chart, noteGlyphs, placed.bars, placed.systems), restRuns = layoutRestRuns(frame.runOf, placed.bars, placed.systems, S);
  const drop = (n: NoteGlyph) => n.labelY + ((n.labelLines - 1) * LABEL_LINE + DYNAMIC_DROP) * S;
  const words = layoutWords(chart, { notes: noteGlyphs, systems: placed.systems, bars: placed.bars, hairpins, staffSpace: S }, staves.map((s) => s.track.id), drop);
  const road = layoutRoad(chart, { systems: placed.systems, bars: placed.bars, staffSpace: S, partLineAt });
  // the slurs last: one that bows down passes under the names and marks where they ended up
  const slurs = slursOf();
  const outer = octavesOf(slurs, hairpins, false), lines = { octaves: [...between.octaves, ...outer.octaves], words: [...between.words, ...outer.words] };
  words.push(...lines.words);
  const pedals = layoutPedals(chart, { notes: noteGlyphs, systems: placed.systems, bars: placed.bars, staffSpace: S }, (system) => lowestUnder(system, { notes: noteGlyphs, beams, slurs, hairpins, words, staffSpace: S }));
  words.push(...pedals.words);

  const acrossHands = { notes: noteGlyphs, systems: placed.systems, bars: placed.bars, staffSpace: S };
  const handSlurs = layoutHandSlurs(chart, acrossHands, trackIds), breaths = layoutBreaths(chart, { ...acrossHands, graces: graceGlyphs }, trackIds);

  const { systems, bars, staffLines, barlines, braces, clefs, keySignature } = placed;
  // the upper staff's names leave the gap once all that stands there has its place
  namesInRows(options, perStaff, systems, S, 'over', [...ornaments, ...articulations]);
  const repeatSigns = repeatSignsOf(chart, systems, bars, keySignature, timeSignatures, S);
  const endings = endingsOf(chart, systems, bars, noteGlyphs, S);
  clearEndings(endings, lines.octaves, lines.words, S);
  const layout: StaffLayout = {
    ...(repeatSigns.length > 0 ? { repeatSigns } : {}),
    ...(endings.length > 0 ? { endings } : {}),
    ...(clefChanges.length > 0 ? { clefChanges } : {}),
    ...(ornaments.length > 0 ? { ornaments } : {}),
    ...(articulations.length > 0 ? { articulations } : {}),
    ...waves,
    ...pedals.lines,
    ...(lines.octaves.length > 0 ? { octaves: lines.octaves } : {}),
    ...(hairpins.length > 0 ? { hairpins } : {}),
    ...(handSlurs.length > 0 ? { handSlurs } : {}),
    ...(breaths.length > 0 ? { breaths } : {}),
    ...(words.length > 0 ? { words } : {}),
    ...(road.length > 0 ? { road } : {}),
    ...(barRepeats.length > 0 ? { barRepeats } : {}),
    ...(restRuns.length > 0 ? { restRuns } : {}),
    ...namesSize(options, noteGlyphs, S),
    ...(chart.swing && bars[0] ? { swingMark: { system: bars[0].system, x: systems[bars[0].system]!.left + SWING_MARK_IN * S, y: Math.max(systems[bars[0].system]!.topLineY - SWING_MARK_RISE * S, SWING_MARK_HEIGHT * S) } } : {}),
    ...(placed.strip ? { scroll: { view: vp.height, firstTop: placed.strip.firstTop, pitch: placed.strip.pitch, slot: placed.strip.slot } } : {}),
    staffSpace: S, fits: plan.fits, linesPerPage: plan.perPage, pageCount: placed.strip ? 1 : Math.ceil(plan.systemCount / plan.perPage), clef: staves[0]!.track.clef, width: vp.width, height: placed.strip?.height ?? vp.height,
    systems, bars, staffLines, barlines, braces, clefs, keySignature, timeSignature: timeSignatures[0]!, timeSignatures, notes: noteGlyphs, graces: graceGlyphs, rests: restGlyphs, beams, ties, slurs, tuplets,
  };
  addChordSymbols(layout, chart, options.noteNaming);
  return options.oneLine ? onOneLine(layout) : layout;
}

/** The percussion clef's bars and a bar line on one line reach this far from it, in staff spaces. */
const ONE_LINE_REACH = 1;

/** Of each staff only its middle line, short bar lines on it, and the percussion clef where the clef stood (ft_1_78 rule 6). */
function onOneLine(layout: StaffLayout): StaffLayout {
  const S = layout.staffSpace, last = layout.systems[0]!.staves.length - 1, middle = (system: number, staff = 0) => layout.systems[system]!.staves[staff]!.bottomLineY - 2 * S, reach = ONE_LINE_REACH * S;
  return {
    ...layout,
    staffLines: layout.staffLines.filter((l) => Math.abs(l.y - middle(l.system, l.staff)) < 0.01),
    barlines: layout.barlines.map((b) => ({ ...b, y1: middle(b.system) - reach, y2: middle(b.system, last) + reach })),
    braces: layout.braces.map((b) => ({ ...b, y1: middle(b.system) - reach, y2: middle(b.system, last) + reach })),
    clefs: [],
    percussion: layout.clefs.map((c) => ({ system: c.system, x: c.x + c.w / 2, y: middle(c.system, c.staff), h: 2 * reach })),
  };
}

/**
 * The ornament signs (core_09.AC60, d306): each centred over its note's head, `ORNAMENT_GAP` above the top line or above
 * the note's head, up stem and the beam on it, whichever is higher. AX-3 provisional: TODO(R2) in core_09: a sign under a
 * slur or a triplet number above the same note is not moved clear of it yet.
 */
function ornamentsOf(chart: Chart, notes: readonly NoteGlyph[], beams: readonly BeamGlyph[], systems: readonly SystemLayout[], S: number): OrnamentGlyph[] {
  const width = ORNAMENT_BOX.width * S;
  const height = ORNAMENT_BOX.height * S;
  return (chart.ornaments ?? []).flatMap((o, index) => {
    const main = chart.notes.findIndex((n) => n.track === o.track && n.voice === o.voice && n.tick === o.tick);
    const glyph = notes.find((n) => n.index === main);
    if (!glyph) return [];
    const staff = systems[glyph.system]!.staves[glyph.staff]!;
    const beam = beams.find((b) => b.up && b.notes.includes(main));
    const top = Math.min(staff.topLineY, glyph.y - glyph.headRy, glyph.stem?.up ? glyph.stem.y2 : Infinity, beam ? beam.y : Infinity);
    return [{ index, main, system: glyph.system, staff: glyph.staff, kind: o.kind, x: glyph.x, y: top - ORNAMENT_GAP * S - height / 2, width, height }];
  });
}

/**
 * A swing piece's mark (core_09.AC80): two eighths = a triplet quarter and eighth, over the clef and the time signature, where
 * no note, chord name or cursor arrow can meet it: its notes' heads this far (staff spaces) above the top line, and it begins
 * this far in from the staff's left end.
 */
const SWING_MARK_RISE = 3;
const SWING_MARK_IN = 0.5;
/** From its heads up to the top of the 3 over it: and the paper's worn edge: on a page with less room above the staff the mark comes down by what is missing, never cut off. */
export const SWING_MARK_HEIGHT = 3.7;

/** A staccato dot or an accent stands this far (staff spaces) from its head, and a fermata this far above the staff or the note. */
const ARTICULATION_GAP = 0.4;
/** The box of each mark, in staff spaces (the views draw inside it). */
export const ARTICULATION_BOX: Readonly<Record<Articulation, { width: number; height: number }>> = {
  staccatissimo: { width: 0.5, height: 0.9 },
  staccato: { width: 0.5, height: 0.5 },
  tenuto: { width: 1.2, height: 0.3 },
  accent: { width: 1.4, height: 0.8 },
  marcato: { width: 1, height: 1 },
  fermata: { width: 2, height: 1.1 },
};

/** The marks that stand over the staff whichever way the stem goes (after Gould). */
const OVER_STAFF: readonly Articulation[] = ['marcato', 'fermata'];
/** The marks a staff line would hide or run through: inside the staff they stand in the middle of a space. */
const IN_A_SPACE: readonly Articulation[] = ['staccatissimo', 'staccato', 'tenuto'];

/** `y` moved on, down or up, to the middle of a space (or half a space outside) when it lies within the staff or by its outer lines. */
function intoSpace(y: number, staff: { topLineY: number; bottomLineY: number }, S: number, down: boolean): number {
  if (y <= staff.topLineY - 0.4 * S || y >= staff.bottomLineY + 0.4 * S) return y;
  // a hair of tolerance: a mark already in the middle stays
  const spaces = (y - staff.topLineY) / S - 0.5;
  return staff.topLineY + ((down ? Math.ceil(spaces - 0.1) : Math.floor(spaces + 0.1)) + 0.5) * S;
}

/**
 * The articulation marks (core_09.AC79, AC84), once per chord: a dot, a wedge, a tenuto line and an accent at the head away
 * from the stem (under the lowest head of an up stem, over the highest head otherwise), the dot or wedge nearest the head,
 * each off the staff's lines; a marcato and a fermata over the staff, the chord, its stem and beam and an ornament sign,
 * whichever is highest. AX-3 provisional: TODO(R2) in core_09: a fermata over the top line is not given room from the line above.
 */

function articulationsOf(
  chart: Chart, notes: readonly NoteGlyph[], beams: readonly BeamGlyph[], ornaments: readonly OrnamentGlyph[], systems: readonly SystemLayout[], S: number,
): ArticulationGlyph[] {
  const keyOf = (glyph: NoteGlyph): string => {
    const n = chart.notes[glyph.index]!;
    return `${n.track}/${n.voice}/${n.tick}/${glyph.system}`;
  };
  // a key held over a tie has no mark of its own, but its head and stem are part of the marked chord
  const groups = new Map<string, NoteGlyph[]>(notes.filter((g) => chart.notes[g.index]!.articulations).map((g) => [keyOf(g), []]));
  for (const glyph of notes) groups.get(keyOf(glyph))?.push(glyph);
  const out: ArticulationGlyph[] = [];
  for (const heads of groups.values()) {
    const stemmed = heads.find((h) => h.stem) ?? heads[0]!;
    const up = stemmed.stem?.up ?? false;
    const marks = heads.map((h) => chart.notes[h.index]!.articulations).find((m) => m)!;
    const lowest = heads.reduce((a, b) => (b.y > a.y ? b : a));
    const highest = heads.reduce((a, b) => (b.y < a.y ? b : a));
    // up stem: marks go under the lowest head; down stem or none: over the highest head
    const anchor = up ? lowest : highest;
    let edge = up ? anchor.y + anchor.headRy : anchor.y - anchor.headRy;
    const x = stemmed.column;
    const base = { note: stemmed.index, system: stemmed.system, staff: stemmed.staff, x };
    for (const kind of marks) {
      if (OVER_STAFF.includes(kind)) continue;
      const box = ARTICULATION_BOX[kind];
      const first = edge === (up ? anchor.y + anchor.headRy : anchor.y - anchor.headRy);
      const free = up ? edge + ARTICULATION_GAP * S + (box.height * S) / 2 : edge - ARTICULATION_GAP * S - (box.height * S) / 2;
      // a dot by a head in a space stands in the very next one
      const near = kind === 'staccato' && first ? anchor.y + (up ? S : -S) : free;
      const y = IN_A_SPACE.includes(kind) ? intoSpace(near, systems[stemmed.system]!.staves[stemmed.staff]!, S, up) : near;
      out.push({ ...base, kind, y, width: box.width * S, height: box.height * S, below: up });
      edge = up ? y + (box.height * S) / 2 : y - (box.height * S) / 2;
    }
    for (const kind of marks) {
      if (!OVER_STAFF.includes(kind)) continue;
      const staff = systems[stemmed.system]!.staves[stemmed.staff]!;
      const beam = beams.find((b) => b.up && b.notes.includes(stemmed.index));
      const sign = ornaments.find((o) => o.main === stemmed.index || heads.some((h) => h.index === o.main));
      const own = out.filter((g) => g.note === stemmed.index && g.system === stemmed.system && !g.below).map((g) => g.y - g.height / 2);
      const top = Math.min(staff.topLineY, highest.y - highest.headRy, stemmed.stem?.up ? stemmed.stem.y2 : Infinity, beam ? beam.y : Infinity, sign ? sign.y - sign.height / 2 : Infinity, ...own);
      const box = ARTICULATION_BOX[kind];
      out.push({ ...base, kind, y: top - ARTICULATION_GAP * S - (box.height * S) / 2, width: box.width * S, height: box.height * S, below: false });
    }
  }
  return out;
}

/** The names of `notes` no higher than `clear`, a dynamic mark under one along with it. */
function dropNames(notes: readonly NoteGlyph[], clear: number): void {
  for (const g of notes) {
    if (g.labelY >= clear) continue;
    if (g.dynamic) g.dynamic.y += clear - g.labelY;
    g.labelY = clear;
  }
}

/** A mark under a head (a dot, an accent) keeps its place by it: the names of that beat go under the mark. */
function namesUnderMarks(chart: Chart, notes: readonly NoteGlyph[], marks: readonly ArticulationGlyph[], S: number): void {
  for (const m of marks) {
    if (!m.below) continue;
    const tick = chart.notes[m.note]!.tick;
    dropNames(notes.filter((g) => g.system === m.system && g.staff === m.staff && chart.notes[g.index]!.tick === tick), m.y + m.height / 2 + GLYPH.hintGap * S);
  }
}

/**
 * The brackets of first and second endings (core_09.AC47): one piece per line over the ending's bars, 2 staff spaces above
 * the top line or a staff space above the highest head, stem or finger of those bars on the top staff, whichever is higher.
 */
function endingsOf(chart: Chart, systems: readonly SystemLayout[], bars: readonly BarLayout[], notes: readonly NoteGlyph[], S: number): EndingGlyph[] {
  const out: EndingGlyph[] = [];
  for (const r of chart.repeats ?? []) {
    if (!r.endings) continue;
    for (const [number, span] of [[1, r.endings.first], [2, r.endings.second]] as const) {
      const inSpan = bars.filter((b) => b.index >= span.startBar && b.index <= span.endBar);
      const lines = [...new Set(inSpan.map((b) => b.system))];
      lines.forEach((system, k) => {
        const here = inSpan.filter((b) => b.system === system);
        const indices = new Set(here.map((b) => b.index));
        const top = systems[system]!.topLineY;
        const tops = notes.filter((n) => n.system === system && n.staff === 0 && indices.has(n.bar)).map((n) => Math.min(
          n.y - n.headRy, n.stem ? Math.min(n.stem.y1, n.stem.y2) : Infinity, n.finger !== null ? n.fingerY - S : Infinity,
        ));
        const y = Math.min(top - 2 * S, Math.min(...tops) - S);
        const last = here[here.length - 1]!;
        out.push({ number, system, x1: here[0]!.x, x2: last.x + last.width, y, hookLeft: k === 0, hookRight: number === 1 && k === lines.length - 1, label: k === 0 });
      });
    }
  }
  return out;
}

/** Where the repeat signs go (core_09.AC19): a start at its first bar's left edge (after the clef and key at a line start), an end at its last bar's right edge. */
function repeatSignsOf(chart: Chart, systems: readonly SystemLayout[], bars: readonly BarLayout[], keySignature: readonly KeyAccidentalGlyph[], times: StaffLayout['timeSignatures'], S: number): NonNullable<StaffLayout['repeatSigns']> {
  const out: NonNullable<StaffLayout['repeatSigns']> = [];
  const sign = (bar: BarLayout | undefined, side: 'start' | 'end') => {
    if (!bar) return;
    const system = systems[bar.system]!;
    const dotYs = system.staves.flatMap((st) => [st.topLineY + 1.5 * S, st.topLineY + 2.5 * S]);
    // a repeat that starts at a change of key or time inside a line follows the change's signs (core_09.AC57, AC78)
    const ends = keySignature.filter((k) => k.bar === bar.index).map((k) => k.x + (KEY_STEP / 2 + 0.2) * S);
    const meter = meterAt(chart.meterMap, chart.bars[bar.index]!.startTick);
    const time = times.find((ts) => ts.system === bar.system && ts.x > bar.x && ts.x < bar.x + bar.width);
    if (time) ends.push(time.x + (timeSignatureWidth(meter) / 2 + 0.5) * S);
    const start = Math.max(bar.x, ...ends);
    out.push({ system: bar.system, x: side === 'start' ? start : bar.x + bar.width, y1: system.topLineY, y2: system.bottomLineY, side, dotYs });
  };
  for (const r of chart.repeats ?? []) {
    if (r.startBar > 0) sign(bars.find((b) => b.index === r.startBar), 'start');
    sign(bars.find((b) => b.index === r.endBar), 'end');
  }
  return out;
}
