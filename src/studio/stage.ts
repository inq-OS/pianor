/**
 * Where the lessons desk's stage draws a step (ft_1_43 rule 3), in the stage's own units (a 320 by 180 picture, as the lesson
 * screen's layout cells): the staff laid out by the game's own staff layout, so the teacher sees the clefs, signs, chords and
 * bar lines the student gets, and the keyboard with the keys block's keys lit. A press on the staff is read back as the note
 * it is on, or the note it would put there. Pure: no DOM.
 */
import { isBlackKey, naturalAtPosition, spellingToMidi, staffPosition, type Spelling } from '../core/chart/pitch';
import { lessonChart, MIDDLE_C } from '../core/lessons/chart';
import { fifthsAt } from '../core/lessons/lesson';
import { staffItem } from '../core/lessons/run';
import { strikesOf } from '../core/lessons/strikes';
import { DEFAULT_RANGE } from '../core/layout/fingerMarks';
import type { StaffLayout } from '../core/layout/staff';
import { DEFAULT_STAFF_SETTINGS, layoutOnOnePage } from '../core/layout/staffSettings';
import { keyedPitch, type StaffBlock } from '../core/studio/staffEdit';

export const STAGE = { width: 320, height: 180 } as const;
/** The staff's place on the stage, between the step's name and the keyboard. */
export const PAPER = { x: 10, y: 31, w: 300, h: 87 } as const;
/** The staff layout's pixels in one unit of the stage: the lesson screen's own on a 1920 by 1080 screen. */
export const PAPER_SCALE = 6;
/** The keyboard's place on the stage, under the staff. */
export const KEYS = { x: 20, y: 120, w: 280 } as const;

/** A staff block as the student sees it, in the layout's own pixels; a long one whole, where the lesson screen turns its page. */
export function stagedStaff(block: StaffBlock, reminders: boolean): StaffLayout {
  const chart = lessonChart({ ...staffItem(block), played: 0 }, false);
  return layoutOnOnePage(chart, { viewport: { width: PAPER.w * PAPER_SCALE, height: PAPER.h * PAPER_SCALE }, reminders, allPlayTracks: true }, DEFAULT_STAFF_SETTINGS);
}

/** What a press on the staff means: the note it is on, or a new one, in the chord of a strike or before one. */
export type StaffPress = { note: number } | { place: { with: number } | { before: number }; spelling: Spelling; x: number; y: number; staff: StaffLayout['systems'][number]['staves'][number] };

/** A press this near a strike, in staff spaces from the middle of its notes, is on it. */
const ON_STRIKE = 1.1;
/** A press this near a head's middle, in staff spaces, chooses it: past a quarter, or a hand a little off would add its neighbour. */
const ON_HEAD = 0.4;

/** A press at `x`, `y` of the layout read back: the nearest line or space of the nearest staff, on a strike's notes or between two. */
export function readPress(layout: StaffLayout, block: StaffBlock, x: number, y: number): StaffPress {
  const S = layout.staffSpace;
  const staves = layout.systems.flatMap((system) => system.staves.map((staff) => ({ system: system.index, staff })));
  const away = ({ staff }: (typeof staves)[number]) => Math.max(staff.topLineY - y, y - staff.bottomLineY, 0);
  const { system, staff } = staves.reduce((best, one) => (away(one) < away(best) ? one : best));
  const position = Math.round((staff.bottomLineY - y) / (S / 2));
  const strikes = strikesOf(block.notes.length, block.chords).map((places) => ({ places, glyph: layout.notes.find((n) => places.includes(n.index)) }));
  const held = strikes.findIndex(({ glyph }) => glyph?.system === system && Math.abs(glyph.column - x) <= ON_STRIKE * S);
  if (held >= 0) {
    const [on] = layout.notes.filter((n) => strikes[held]!.places.includes(n.index) && n.staff === staff.index).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y));
    if (on && Math.abs(on.y - y) <= ON_HEAD * S) return { note: on.index };
  } else {
    // the second head of a tied note is that note
    const held = layout.notes.find((n) => n.index >= block.notes.length && n.system === system && Math.hypot(n.x - x, n.y - y) <= ON_STRIKE * S);
    if (held) return { note: block.ties![held.index - block.notes.length]! };
  }
  const before = strikes.filter(({ glyph }) => glyph && (glyph.system < system || (glyph.system === system && glyph.column < x))).length;
  const spelling = keyedPitch(naturalAtPosition(position, staff.clef), fifthsAt(block, strikes[held]?.places[0] ?? strikes.slice(0, before).flatMap(({ places }) => places).length));
  // on both staves a note goes to the staff the chart puts it on, whichever one was pressed
  const both = layout.systems[system]!.staves, lands = both.length > 1 ? both[spellingToMidi(spelling) < MIDDLE_C ? 1 : 0]! : staff;
  return { place: held >= 0 ? { with: held } : { before }, spelling, x: held >= 0 ? strikes[held]!.glyph!.column : x, y: lands.bottomLineY - (staffPosition(spelling, lands.clef) * S) / 2, staff: lands };
}

export interface StagedKey { midi: number; x: number; w: number; black: boolean; lit: boolean }

/** The keyboard at the foot of the stage: C3 to C5 by default (ft_1_44 rule 10), widened to every lit key. */
export function stagedKeys(lit: readonly number[], area: { readonly x: number; readonly w: number } = KEYS): StagedKey[] {
  const low = Math.min(DEFAULT_RANGE.low, ...lit.map((m) => m - (m % 12)));
  const high = Math.max(DEFAULT_RANGE.high, ...lit.map((m) => m - (m % 12) + 12));
  const whites: number[] = [];
  for (let m = low; m <= high; m++) if (!isBlackKey(m)) whites.push(m);
  const w = area.w / whites.length;
  const keys: StagedKey[] = whites.map((midi, i) => ({ midi, x: area.x + i * w, w, black: false, lit: lit.includes(midi) }));
  for (let m = low; m <= high; m++) {
    if (!isBlackKey(m)) continue;
    const left = keys.find((k) => k.midi === m - 1)!;
    keys.push({ midi: m, x: left.x + w * 0.65, w: w * 0.7, black: true, lit: lit.includes(m) });
  }
  return keys;
}
