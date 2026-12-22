import type { Chart, ChartNote } from '../chart';
import { sliceChart } from '../chart/section';
import { Random } from '../random';
import { atHome, slipChoices, slipped, type SlipChoice } from '../variation';
import type { QuestStatus } from './pieceMap';
import { learnUnits } from './plan';
import type { LearnProgress } from './progress';
import { SIDE_QUEST_RULES } from './sideQuests';
import { SLIP_STEPS, START_SLIP, type SlipStep } from './slipProgress';

/**
 * Learn's Ear side quest, "spot the slip" (ft_1_68 rule 4): four bars of the piece sound with one note wrong while the staff
 * stands as written; the student presses the bar and plays it as written. Pure: which steps a piece can serve, each round, and
 * where the quest stands. What makes a wrong note fair is core_19 rule 7 (`slipChoices`).
 */

/** The bars a round plays, a pick-up counted with the bar after it. */
export const SLIP_BARS = 4;
/** `AX-3 provisional:` a quest has at least this many steps, so a piece that serves only one has none. */
const LEAST_STEPS = 2;

/** The steps in which the melody's hand sounds alone. */
const ASKS_ONE_HAND: ReadonlySet<SlipStep> = new Set(['outside', 'unlit']);

/** One slip of a piece: the four bars it is played in, and which of them has it. */
interface Slip {
  /** The first and last chart bar of the round. */
  readonly from: number;
  readonly to: number;
  /** The four places, each its chart bars, and which of them the slip is in, from 0. */
  readonly places: readonly { readonly from: number; readonly to: number }[];
  readonly place: number;
  readonly choice: SlipChoice;
}

/** A round as the screen plays it. */
export interface SlipRound {
  readonly step: SlipStep;
  /** The bars of the piece on the staff. */
  readonly bars: { readonly from: number; readonly to: number };
  /** Those bars as written, with every hand, for the staff. */
  readonly written: Chart;
  /** What sounds: the hands of the step, one note wrong. */
  readonly heard: Chart;
  /** The hand that sounds and is played alone; absent: every hand. */
  readonly hand?: 'RH' | 'LH';
  /** The note of `written` that each note of `heard` is, to light it as it sounds. */
  readonly lights: readonly number[];
  /** The places to choose from, each its bars of `written` (a pick-up with the bar after it), and which one holds the slip. */
  readonly places: readonly { readonly from: number; readonly to: number }[];
  readonly place: number;
  /** The wrong note: its index in `written`, and the key that sounds in its place. */
  readonly note: number;
  readonly midi: number;
  /** The slip's own mark, so the next round takes another (`SlipProgress.last`). */
  readonly slip: string;
}

/** Each chart's slips, found once: a chart never changes. */
const found = new WeakMap<Chart, Readonly<Record<SlipStep, readonly Slip[]>>>();

/** Every slip of `chart` for each step, over every four bars of the piece. */
function slipsOf(chart: Chart): Readonly<Record<SlipStep, readonly Slip[]>> {
  const known = found.get(chart);
  if (known) return known;
  const units = learnUnits(chart);
  const slips: Record<SlipStep, Slip[]> = { outside: [], unlit: [], together: [], inside: [], swapped: [] };
  const twoHands = hasTwoHands(chart);
  for (let first = 0; first + SLIP_BARS <= units.length; first++) {
    const four = units.slice(first, first + SLIP_BARS);
    const bars = { from: four[0]!.first, to: four.at(-1)!.last };
    const places = four.map((u) => ({ from: u.first, to: u.last }));
    const slip = (choice: SlipChoice): Slip => ({ ...bars, places, place: places.findIndex((p) => choice.note.bar <= p.to), choice });
    const signs = slipChoices({ chart, bars }, 'sign');
    // one hand alone takes only a slip that is fair by itself too
    const alone = new Set(!twoHands || signs.length === 0 ? signs.map(markOf) : slipChoices({ chart: oneHand(chart, signs[0]!.note), bars }, 'sign', handOf(chart, signs[0]!.note)).map(markOf));
    const one = signs.filter((c) => alone.has(markOf(c))).map(slip);
    if (one.length > 0) {
      const clear = one.filter(onlyOdd(twoHands ? oneHand(chart, one[0]!.choice.note) : chart));
      slips.outside.push(...clear);
      slips.unlit.push(...clear);
    }
    const whole = onlyOdd(chart);
    if (twoHands) slips.together.push(...signs.map(slip).filter(whole));
    slips.inside.push(...slipChoices({ chart, bars }, 'scale').map(slip).filter(whole));
    // the page alone tells this one, so a key of the piece's own outside the key is no second answer: only a note in every place is asked
    slips.swapped.push(...slipChoices({ chart, bars }, 'leap').map(slip).filter((s) => hasNotes(chart, s)));
  }
  found.set(chart, slips);
  return slips;
}

/**
 * Whether a slip is the one odd sound of its four bars when `heard` sounds: no other place has a key of its own outside the
 * piece's key, which would sound as wrong, and each place has a note to hear.
 */
const onlyOdd = (heard: Chart) => ({ places, place }: Slip): boolean => places.every(({ from, to }, i) => {
  const notes = notesIn(heard, from, to);
  return notes.length > 0 && (i === place || notes.every((n) => atHome(heard, n)));
});

const notesIn = (chart: Chart, from: number, to: number): ChartNote[] => chart.notes.filter((n) => n.bar >= from && n.bar <= to);
const hasNotes = (chart: Chart, { places }: Slip): boolean => places.every(({ from, to }) => notesIn(chart, from, to).length > 0);

const markOf = ({ note, heard }: SlipChoice) => `${noteMark(note)}>${heard.step}${heard.alter}`;
const noteMark = (note: ChartNote) => `${note.track}@${note.tick}`;

/** Whether both hands have notes to play in the piece. */
const hasTwoHands = (chart: Chart): boolean => new Set(chart.tracks.filter((t) => t.role === 'play' && chart.notes.some((n) => n.track === t.id)).map((t) => t.hand)).size > 1;

const handOf = (chart: Chart, note: ChartNote): 'RH' | 'LH' => (chart.tracks.find((t) => t.id === note.track)!.hand === 'LH' ? 'LH' : 'RH');

/** `chart` with only what the hand that plays `note` sounds, the staves and bars as they are. */
function oneHand(chart: Chart, note: ChartNote): Chart {
  const hand = handOf(chart, note);
  const tracks = new Set(chart.tracks.filter((t) => t.role === 'play' && (t.hand === 'LH' ? 'LH' : 'RH') === hand).map((t) => t.id));
  const its = <T extends { track: string }>(list: readonly T[]) => list.filter((n) => tracks.has(n.track));
  return {
    ...chart, notes: its(chart.notes), rests: its(chart.rests),
    ...(chart.slurs ? { slurs: its(chart.slurs) } : {}), ...(chart.tuplets ? { tuplets: its(chart.tuplets) } : {}),
    ...(chart.graces ? { graces: its(chart.graces) } : {}), ...(chart.ornaments ? { ornaments: its(chart.ornaments) } : {}),
  };
}

/**
 * The steps `chart` can serve, in order (rule 4): each with at least `slipChoices` different slips, in at least as many of the
 * four places of a round, so the answer varies.
 */
export function slipSteps(chart: Chart): SlipStep[] {
  const slips = slipsOf(chart), least = SIDE_QUEST_RULES.slipChoices;
  const places = Math.min(least, SLIP_BARS);
  return SLIP_STEPS.filter((step) => new Set(slips[step].map((s) => markOf(s.choice))).size >= least && new Set(slips[step].map((s) => s.place)).size >= places);
}

/** Whether the Ear quest appears on `chart` (rule 4): it serves two steps or more. */
export function slipQuestFits(chart: Chart): boolean {
  return slipSteps(chart).length >= LEAST_STEPS;
}

/** Whether the notes are lit as they sound in `step`: the piece's first `slipLitSteps` steps. */
export function slipLit(steps: readonly SlipStep[], step: SlipStep): boolean {
  return steps.indexOf(step) < SIDE_QUEST_RULES.slipLitSteps;
}

/**
 * A round of `step` on `chart`, the same for the same seed: the place of the slip first, evenly among those that have one, so
 * no bar is the likelier guess; never the note of the round before (`last`) while there is another. Null when the piece
 * serves no slip of the step.
 */
export function slipRound(chart: Chart, step: SlipStep, seed: string, last?: string): SlipRound | null {
  const all = slipsOf(chart)[step];
  const others = all.filter((s) => noteMark(s.choice.note) !== last);
  const open = others.length > 0 ? others : all;
  if (open.length === 0) return null;
  const random = new Random(`slip-round#${chart.id}#${step}#${seed}`);
  const place = random.pick([...new Set(open.map((s) => s.place))].sort((a, b) => a - b));
  const slip = random.pick(open.filter((s) => s.place === place));
  const { choice: { note }, from, to } = slip;
  // a piece for one hand has no slips to play together, and nothing to leave out
  const alone = ASKS_ONE_HAND.has(step) && hasTwoHands(chart);
  const wrong = slipped({ chart, bars: { from, to } }, slip.choice).chart;
  const written = once(sliceChart(chart, from, to)), heard = once(sliceChart(alone ? oneHand(wrong, note) : wrong, from, to));
  const tick = note.tick - chart.bars[from]!.startTick;
  // a slip falls on a note alone in its hand, so its track and tick name it
  const isSlip = (n: ChartNote) => n.track === note.track && n.tick === tick;
  const lights = heard.notes.map((h) => written.notes.findIndex((n) => n.track === h.track && n.tick === h.tick && (n.midi === h.midi || isSlip(h))));
  return {
    step, bars: { from, to }, written, heard, ...(alone ? { hand: handOf(chart, note) } : {}),
    lights, places: slip.places.map((p) => ({ from: p.from - from, to: p.to - from })), place, note: written.notes.findIndex(isSlip), midi: heard.notes.find(isSlip)!.midi, slip: noteMark(note),
  };
}

/** The bars played once through: a repeat inside them would play the slip twice. */
function once(chart: Chart): Chart {
  return { ...chart, repeats: undefined };
}

/** The Ear quest as the map shows it (rules 1 and 4): won once kept in the learning progress, and its steps cleared of the piece's. */
export function slipQuestStatus(chart: Chart, kept: LearnProgress): QuestStatus {
  const steps = slipSteps(chart), { cleared } = kept.ear ?? START_SLIP;
  const done = steps.filter((s) => cleared.includes(s)).length;
  return { won: kept.quests?.ear !== undefined || (steps.length >= LEAST_STEPS && done === steps.length), numbers: [{ kind: 'count', done, of: steps.length }] };
}
