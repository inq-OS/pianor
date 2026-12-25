/**
 * The staff of the trainers and the circle of fifths stands still: a new note, another step of the note
 * trainer or another key draws on the same staff at the same place and size. Each layout is planned with a reserve (`StaffLayoutOptions.reserve`) for every
 * note the screen can show, in the clef it would be drawn in. Pure: no DOM, no engine.
 */
import type { Chart } from '../chart/schema.ts';
import { midiToSpelling, staffPosition, type Clef, type Spelling } from '../chart/pitch.ts';
import { PPQ } from '../chart/time.ts';
import { layoutForSettings, type StaffSettings } from '../layout/staffSettings.ts';
import type { StaffLayout, StaffLayoutOptions, StaffReserve } from '../layout/staffTypes.ts';
import type { KeyMode } from '../editor/key.ts';
import { layoutStaff } from '../layout/staff.ts';
import { trainerChart } from './noteChart.ts';
import { scaleChart } from './scaleChart.ts';
import { keyChordChart, keyChords } from './keyChords.ts';
import { pitchClass } from '../chart/pitch.ts';
import type { TrainerRange } from './noteTrainer.ts';

/** Middle C: below it a note is drawn in the bass clef, from it up in the treble clef. */
const MIDDLE_C = 60;

/** Room for single whole notes at every key of `groups`, each in its clef; a staff whose clef can change gets the room of either clef. */
function reserveOf(groups: readonly { clef: Clef; keys: readonly number[] }[]): StaffReserve {
  const positions = groups.flatMap(({ clef, keys }) => keys.map((key) => staffPosition(midiToSpelling(key), clef)));
  const clefs = new Set(groups.filter((g) => g.keys.length > 0).map((g) => g.clef));
  return { shortestTicks: 4 * PPQ, low: Math.min(...positions), high: Math.max(...positions), widestChord: 0, anyClef: clefs.size > 1 };
}

const keysOf = (range: TrainerRange) => Array.from({ length: range.high - range.low + 1 }, (_, i) => range.low + i);

/**
 * A reading level's range with room to the C below and above it: its notes grow while the student plays (ft_0_17.AC15), and the
 * staff then moves at most when they reach another octave.
 */
export const octaveRoom = ({ low, high }: TrainerRange): TrainerRange => ({ low: Math.floor(low / 12) * 12, high: Math.ceil(high / 12) * 12 });

/** The note trainer's reserve for the keys `range`: each in the clef `clefOfRange` gives it (bass below middle C, treble from it up). */
function rangeReserve(range: TrainerRange): StaffReserve {
  const keys = keysOf(range);
  return reserveOf([{ clef: 'bass', keys: keys.filter((k) => k < MIDDLE_C) }, { clef: 'treble', keys: keys.filter((k) => k >= MIDDLE_C) }]);
}

/**
 * The note trainer's staff for `target` on step `index`. Its frame holds the step's keys and those of every other step that
 * fits at the same staff size (AX-0: a step never gets smaller notes for another step's sake), so cycling those steps
 * leaves the staff where it is; a step that needs a smaller staff (the whole keyboard) gets its own.
 * AX-3 provisional: steps of the same size share a staff.
 */
export function noteTrainerLayout(target: number, ranges: readonly TrainerRange[], index: number, options: StaffLayoutOptions, settings: StaffSettings, spelling?: Spelling): StaffLayout {
  const own = ranges[index]!;
  const chart = trainerChart(target, own, spelling);
  const sizeOf = (range: TrainerRange) => layoutForSettings(chart, { ...options, reserve: rangeReserve(range) }, settings).staffSpace;
  const size = sizeOf(own);
  let frame = own;
  for (const range of ranges) {
    const wider = { low: Math.min(frame.low, range.low), high: Math.max(frame.high, range.high) };
    if (sizeOf(wider) === size) frame = wider;
  }
  return layoutForSettings(chart, { ...options, reserve: rangeReserve(frame) }, settings);
}

/**
 * The ear trainer's answer (`earAnswerChart`) on a staff with room for every answer of its row: the row's keys in each clef
 * the first note can bring (bass below middle C, treble from it up), as the second note is drawn in the first one's clef.
 */
export function earAnswerLayout(chart: Chart, rowKeys: readonly number[], options: StaffLayoutOptions, settings: StaffSettings): StaffLayout {
  const clefs: Clef[] = [...(rowKeys.some((k) => k < MIDDLE_C) ? ['bass' as const] : []), ...(rowKeys.some((k) => k >= MIDDLE_C) ? ['treble' as const] : [])];
  return layoutForSettings(chart, { ...options, reserve: reserveOf(clefs.map((clef) => ({ clef, keys: rowKeys }))) }, settings);
}

/** The staff positions a line of a trade has room for: middle C to the A over the treble staff. */
const LINE_LOW = -2;
const LINE_HIGH = 10;

/** Every key the circle of fifths can show: its fifths and mode. */
const CIRCLE_KEYS = Array.from({ length: 15 }, (_, i) => i - 7).flatMap((fifths) => (['major', 'minor'] as const).map((mode) => ({ fifths, mode })));

/**
 * The circle of fifths' scale of `fifths` and `mode` (`scaleChart`) on one staff for every key: room for every scale's
 * notes, and the size of the key whose signature takes the most room, so choosing another key changes the notes and the
 * signature, not where the staff stands or how big it is.
 */
export function circleScaleLayout(fifths: number, mode: KeyMode, options: StaffLayoutOptions): StaffLayout {
  const scales = CIRCLE_KEYS.map((key) => scaleChart(key.fifths, key.mode));
  const { staffSpace, reserve } = fixedFrame(scales, options);
  return layoutStaff(scaleChart(fifths, mode), { ...options, reserve, staffSpace });
}

/**
 * The notes that fit a chord (`core/backing/fittingNotes.ts`, ft_1_81) on one staff for every key and chord, as the scale's
 * (`circleScaleLayout`), with room for a sign on every note, so the staff stands still while the chords go by.
 */
export function chordStaffLayout(chart: Chart, options: StaffLayoutOptions): StaffLayout {
  const signed = (key: { fifths: number; mode: KeyMode }): Chart => {
    const scale = scaleChart(key.fifths, key.mode);
    // every other note off the key: the widest a chord makes the row
    return { ...scale, notes: scale.notes.map((n, i) => (i % 2 === 0 ? n : { ...n, spelling: { ...n.spelling, alter: n.spelling.alter > 0 ? 0 : n.spelling.alter + 1 } })) };
  };
  const { staffSpace, reserve } = fixedFrame(CIRCLE_KEYS.map(signed), options);
  const layout = layoutStaff(chart, { ...options, reserve, staffSpace });
  // a row of notes to choose from, not a tune to play in order: no meter, no stems, no end
  return { ...layout, timeSignatures: [], notes: layout.notes.map((n) => ({ ...n, stem: null })), barlines: layout.barlines.filter((b) => b.kind === 'start') };
}

/**
 * Four bars of a trade (`core/backing/trade.ts`, ft_1_81) on one line, as big whoever plays them and whatever is written so
 * far: room for eighths all through and for a ledger line over and under the staff; notes beyond that make it smaller.
 */
export function answerLineLayout(chart: Chart, options: StaffLayoutOptions): StaffLayout {
  const reserve: StaffReserve = { shortestTicks: PPQ / 2, low: LINE_LOW, high: LINE_HIGH, widestChord: 0 };
  return layoutStaff(chart, { ...options, allPlayTracks: true, reserve, barsPerLine: chart.bars.length });
}

/** Room for every note of `charts`, and the staff size of the one that takes the most. */
function fixedFrame(charts: readonly Chart[], options: StaffLayoutOptions): { staffSpace: number; reserve: StaffReserve } {
  const positions = charts.flatMap((chart) => chart.notes.map((n) => staffPosition(n.spelling, 'treble')));
  const reserve: StaffReserve = { shortestTicks: PPQ, low: Math.min(...positions), high: Math.max(...positions), widestChord: 0 };
  return { reserve, staffSpace: Math.min(...charts.map((chart) => layoutStaff(chart, { ...options, reserve }).staffSpace)) };
}

/**
 * The chord wheel's chords of `fifths` and `mode` (`keyChordChart`, ft_1_48) on one staff for every key, as the scale's
 * (`circleScaleLayout`): room for every key's chords, at the size of the one that takes the most, so turning the wheel
 * changes the chords and the signature, never where the staff stands. Each chord is named by its Roman numeral under it.
 */
export function circleChordLayout(fifths: number, mode: KeyMode, options: StaffLayoutOptions): StaffLayout {
  const charts = CIRCLE_KEYS.map((key) => keyChordChart(key.fifths, key.mode));
  const positions = charts.flatMap((chart) => chart.notes.map((n) => staffPosition(n.spelling, 'treble')));
  // a third lower than the lowest head: the numeral under a chord whose stem points down stands below its stem's tip, lower
  // than any head the reserve plans, and every key needs that room so none moves the staff
  const reserve: StaffReserve = { shortestTicks: PPQ, low: Math.min(...positions) - 2, high: Math.max(...positions), widestChord: 3 };
  const named = (key: { fifths: number; mode: KeyMode }): StaffLayoutOptions => {
    const chords = keyChords(key.fifths, key.mode);
    const name = (keys: readonly number[]) => {
      const held = new Set(keys.map(pitchClass));
      return chords.find((c) => c.midi.every((m) => held.has(pitchClass(m))) && held.size === 3)?.numeral ?? null;
    };
    return { ...options, reserve, chordNames: { show: 'name', name } };
  };
  const staffSpace = Math.min(...CIRCLE_KEYS.map((key, i) => layoutStaff(charts[i]!, named(key)).staffSpace));
  return layoutStaff(keyChordChart(fifths, mode), { ...named({ fifths, mode }), staffSpace });
}
