import type { Chart, ChartNote } from '../chart';
import { sliceChart } from '../chart/section';
import { tickToMs } from '../chart/time';
import { Random } from '../random';
import { atHome, handFor, slipChoices, slipped, timeSlipped, timeSlips, type SlipChoice, type TimeSlip } from '../variation';
import type { QuestStatus } from './pieceMap';
import { fourBars, handOf, hasTwoHands, noteMark, once, oneHand, ROUND_BARS, type Bars } from './fourBars';
import type { LearnProgress } from './progress';
import { SIDE_QUEST_RULES } from './sideQuests';
import { isTimeStep, SLIP_STEPS, START_SLIP, type SlipStep, type TimeStep } from './slipProgress';

/**
 * Learn's Ear side quest, "spot the slip" (ft_1_68 rule 4): four bars of the piece sound with one note wrong, its key or its length,
 * while the staff stands as written; the student presses the bar and plays it as written. Pure: which steps a piece can serve, each round, and
 * where the quest stands. What makes a slip fair is core_19 rule 7 (`slipChoices`, `timeSlips`).
 */

/** `AX-3 provisional:` a quest has at least this many steps, so a piece that serves only one has none. */
const LEAST_STEPS = 2;

const TIME_KINDS: readonly TimeStep[] = SLIP_STEPS.filter(isTimeStep);

/** The steps in which the melody's hand sounds alone. */
const ASKS_ONE_HAND: ReadonlySet<SlipStep> = new Set(['outside', 'unlit', 'held', 'traded', 'dotted']);

/** One slip of a piece: the four bars it is played in, and which of them has it. */
interface Slip {
  /** The first and last chart bar of the round. */
  readonly from: number;
  readonly to: number;
  /** The four places, each its chart bars, and which of them the slip is in, from 0. */
  readonly places: readonly Bars[];
  readonly place: number;
  /** The note heard wrong, and the slip's own mark. */
  readonly note: ChartNote;
  readonly mark: string;
  /** On a wrong key, or for a wrong time. */
  readonly how: { readonly choice: SlipChoice } | { readonly time: TimeSlip };
}

/** A round as the screen plays it. */
export interface SlipRound {
  readonly step: SlipStep;
  /** The bars of the piece on the staff. */
  readonly bars: Bars;
  /** Those bars as written, with every hand, for the staff. */
  readonly written: Chart;
  /** What sounds: the hands of the step, one note wrong. */
  readonly heard: Chart;
  /** The hand that sounds and is played alone; absent: every hand. */
  readonly hand?: 'RH' | 'LH';
  /** The note of `written` that each note of `heard` is, to light it as it sounds. */
  readonly lights: readonly number[];
  /** The places to choose from, each its bars of `written` (a pick-up with the bar after it), and which one holds the slip. */
  readonly places: readonly Bars[];
  readonly place: number;
  /** The wrong note: its index in `written`, and the key that sounds in its place (its own, when only its length is wrong). */
  readonly note: number;
  readonly midi: number;
  /** A slip in time: how it shows in the bar (`SlipTime`). */
  readonly time?: SlipTime;
  /** The slip's own mark, so the next round takes another (`SlipProgress.last`). */
  readonly slip: string;
}

/** A slip in time as the screen shows it and hears it played back. */
export interface SlipTime {
  /** The wrong note's length as written and as heard, in ticks. */
  readonly written: number;
  readonly heard: number;
  /** When each key of the place's bars is struck, as written and as heard, in milliseconds. */
  readonly onsets: { readonly written: readonly number[]; readonly heard: readonly number[] };
}

/** Each chart's slips, found once: a chart never changes. */
const found = new WeakMap<Chart, Readonly<Record<SlipStep, readonly Slip[]>>>();

/** Every slip of `chart` for each step, over every four bars of the piece. */
function slipsOf(chart: Chart): Readonly<Record<SlipStep, readonly Slip[]>> {
  const known = found.get(chart);
  if (known) return known;
  const slips: Record<SlipStep, Slip[]> = { outside: [], held: [], unlit: [], traded: [], together: [], inside: [], dotted: [], swapped: [] };
  const twoHands = hasTwoHands(chart);
  for (const { bars, places } of fourBars(chart)) {
    const at = (note: ChartNote) => ({ ...bars, places, place: places.findIndex((p) => note.bar <= p.to), note });
    const slip = (choice: SlipChoice): Slip => ({ ...at(choice.note), mark: markOf(choice), how: { choice } });
    const signs = slipChoices({ chart, bars }, 'sign');
    // one hand alone takes only a slip that is fair by itself too
    const byItself = new Set(!twoHands || signs.length === 0 ? signs.map(markOf) : slipChoices({ chart: oneHand(chart, handOf(chart, signs[0]!.note)), bars }, 'sign', handOf(chart, signs[0]!.note)).map(markOf));
    const one = signs.filter((c) => byItself.has(markOf(c))).map(slip);
    if (one.length > 0) {
      const clear = one.filter(onlyOdd(twoHands ? oneHand(chart, handOf(chart, one[0]!.note)) : chart));
      slips.outside.push(...clear);
      slips.unlit.push(...clear);
    }
    const whole = onlyOdd(chart);
    if (twoHands) slips.together.push(...signs.map(slip).filter(whole));
    slips.inside.push(...slipChoices({ chart, bars }, 'scale').map(slip).filter(whole));
    // the page alone tells this one, so a key of the piece's own outside the key is no second answer: only a note in every place is asked
    slips.swapped.push(...slipChoices({ chart, bars }, 'leap').map(slip).filter((s) => hasNotes(chart, s)));
    const hand = handFor({ kind: 'slip', arg: 1 }, { chart, bars }), alone = twoHands ? oneHand(chart, hand) : chart;
    for (const by of TIME_KINDS) {
      const inTime = timeSlips({ chart: alone, bars }, by, hand).map((time): Slip => ({ ...at(time.note), mark: noteMark(time.note), how: { time } }));
      slips[by].push(...inTime.filter((s) => hasNotes(alone, s)));
    }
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
/**
 * The steps `chart` can serve, in order (rule 4): each with at least `slipChoices` different slips, in at least as many of the
 * four places of a round, so the answer varies.
 */
export function slipSteps(chart: Chart): SlipStep[] {
  const slips = slipsOf(chart), least = SIDE_QUEST_RULES.slipChoices;
  const places = Math.min(least, ROUND_BARS);
  return SLIP_STEPS.filter((step) => new Set(slips[step].map((s) => s.mark)).size >= least && new Set(slips[step].map((s) => s.place)).size >= places);
}

/** Whether the Ear quest appears on `chart` (rule 4): it serves two steps or more. */
export function slipQuestFits(chart: Chart): boolean {
  return slipSteps(chart).length >= LEAST_STEPS;
}

/** Whether the notes are lit as they sound in `step`: the piece's first `slipLitSteps` steps with a wrong key, and its first `timeLitSteps` with a wrong length. */
export function slipLit(steps: readonly SlipStep[], step: SlipStep): boolean {
  const { slipLitSteps, timeLitSteps } = SIDE_QUEST_RULES, inTime = isTimeStep(step);
  return steps.filter((s) => isTimeStep(s) === inTime).indexOf(step) < (inTime ? timeLitSteps : slipLitSteps);
}

/**
 * A round of `step` on `chart`, the same for the same seed: the place of the slip first, evenly among those that have one, so
 * no bar is the likelier guess; never the note of the round before (`last`) while there is another. Null when the piece
 * serves no slip of the step.
 */
export function slipRound(chart: Chart, step: SlipStep, seed: string, last?: string): SlipRound | null {
  const all = slipsOf(chart)[step];
  const others = all.filter((s) => noteMark(s.note) !== last);
  const open = others.length > 0 ? others : all;
  if (open.length === 0) return null;
  const random = new Random(`slip-round#${chart.id}#${step}#${seed}`);
  const place = random.pick([...new Set(open.map((s) => s.place))].sort((a, b) => a - b));
  const slip = random.pick(open.filter((s) => s.place === place));
  const { note, how, from, to } = slip;
  // a piece for one hand has no slips to play together, and nothing to leave out
  const alone = ASKS_ONE_HAND.has(step) && hasTwoHands(chart);
  const first = chart.bars[from]!.startTick, tick = note.tick - first;
  const cut = (c: Chart) => once(sliceChart(alone ? oneHand(c, handOf(chart, note)) : c, from, to));
  const written = once(sliceChart(chart, from, to)), plain = cut(chart);
  const heard = 'choice' in how ? cut(slipped({ chart, bars: { from, to } }, how.choice).chart) : timeSlipped(plain, moved(how.time, first));
  // a slip falls on a note alone in its hand, so its track and tick name it
  const isSlip = (n: ChartNote) => n.track === note.track && n.tick === tick;
  // the notes of `heard` stand in the order of `plain`, whatever a slip did to them
  const lights = plain.notes.map((p) => written.notes.findIndex((n) => n.track === p.track && n.tick === p.tick && n.midi === p.midi));
  const places = slip.places.map((p) => ({ from: p.from - from, to: p.to - from }));
  const time: SlipTime | null = 'time' in how ? { written: note.dur, heard: how.time.durs[0], onsets: { written: onsets(plain, places[place]!), heard: onsets(heard, places[place]!) } } : null;
  return {
    step, bars: { from, to }, written, heard, ...(alone ? { hand: handOf(chart, note) } : {}),
    lights, places, place, note: written.notes.findIndex(isSlip), midi: heard.notes.find(isSlip)!.midi, ...(time ? { time } : {}), slip: noteMark(note),
  };
}

/** A slip in time on the bars cut out of the piece at `first`. */
const moved = (slip: TimeSlip, first: number): TimeSlip => ({ ...slip, note: { ...slip.note, tick: slip.note.tick - first }, next: { ...slip.next, tick: slip.next.tick - first } });

/** When each key of `bars` is struck as they are played by themselves: a note tied on from one before in them is left out, one tied into them from the bar before is struck. */
function onsets(chart: Chart, { from, to }: Bars): number[] {
  const tiedOn = (n: ChartNote) => chart.notes.some((o) => o.tieNext && o.bar >= from && o.track === n.track && o.voice === n.voice && o.midi === n.midi && o.tick + o.dur === n.tick);
  const ticks = new Set(notesIn(chart, from, to).filter((n) => !tiedOn(n)).map((n) => n.tick));
  return [...ticks].sort((a, b) => a - b).map((t) => tickToMs(chart.tempoMap, t, chart.ppq));
}

/**
 * Whether the bar was played back in the written rhythm: its keys, struck at `played` ms, stand nearer to the page than to what
 * was heard, at whatever pace. What the two rhythms differ by is far more than an unsteady hand, so nearer is enough.
 */
export function playedAsWritten({ onsets: { written, heard } }: SlipTime, played: readonly number[]): boolean {
  if (played.length !== written.length) return true;
  const shares = (at: readonly number[]) => at.slice(1).map((t, i) => (t - at[i]!) / (at.at(-1)! - at[0]!));
  const mine = shares(played);
  const off = (at: readonly number[]) => shares(at).reduce((sum, share, i) => sum + Math.abs(share - mine[i]!), 0);
  return off(written) <= off(heard);
}

/**
 * After the found bar came out with every key right for the `tries`th time: whether it was in the wrong rhythm, and whether the
 * round is over. It is asked `timeTries` times at most, so no student stands still in it; with 1 the rhythm is never asked.
 */
export function afterBar(time: SlipTime | undefined, played: readonly number[], tries: number): { offRhythm: boolean; over: boolean } {
  const { timeTries } = SIDE_QUEST_RULES;
  const offRhythm = time !== undefined && timeTries > 1 && !playedAsWritten(time, played);
  return { offRhythm, over: !offRhythm || tries >= timeTries };
}

/** The Ear quest as the map shows it (rules 1 and 4): won once kept in the learning progress, and its steps cleared of the piece's. */
export function slipQuestStatus(chart: Chart, kept: LearnProgress): QuestStatus {
  const steps = slipSteps(chart), { cleared } = kept.ear ?? START_SLIP;
  const done = steps.filter((s) => cleared.includes(s)).length;
  return { won: kept.quests?.ear !== undefined || (steps.length >= LEAST_STEPS && done === steps.length), numbers: [{ kind: 'count', done, of: steps.length }] };
}
