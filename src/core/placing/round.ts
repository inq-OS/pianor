/**
 * The placing round (ft_1_74): a few minutes of new tunes, each picked by how the last ones went, that find the levels a
 * student who already reads starts at. Nothing here is lost or failed: a tune that comes out badly makes the next one easier,
 * and the round ends by itself where the student's reading ends. Pure and without chance: the same answers ask the same tunes.
 *
 * AX-3 provisional: every number of `PLACING_RULES`.
 */
import type { Chart } from '../chart';
import { branchOpen, readingBranches, type Ladder } from '../concepts';
import { ANSWER_RULES, timesAsked } from './answers';
import { believe, chanceOf, heldBack, shares, spread, surely, type Belief, type PlacingAnswer } from './belief';

export const PLACING_RULES = {
  /** Minutes of tunes after which no new one is asked. */
  minutes: 5,
  /** A level is given when the student reads up to it with at least this chance: too low costs days, too high is hard to undo. */
  sure: 0.9,
  /** The chance that a tune at a level comes out well for a student who reads it, and for one who does not: what makes one tune worth asking over another. */
  tuneWell: { read: 0.9, unread: 0.12 },
  /** The round is over once the student's reading ends below the ground with this chance: a beginner plays two or three tunes, no more. */
  over: 0.75,
  /** A ladder spread over fewer levels than this is settled. */
  settled: 0.45,
  /** The first tune: easy enough to be a warm-up for whoever reads a little, and enough to tell who reads nothing yet. */
  first: { ladder: 'reading-c4', level: 3 },
  /** No tune is asked that comes out well with less than this chance, so the round never runs far ahead of the student. */
  leastChance: 0.3,
  /** Note lengths and leaps are asked in tunes from C4 to G4: they wait until those are read. */
  ground: { ladder: 'reading-c4', level: 4 },
  /** One tune changes how likely a level is by at most this many times, so one lucky tune does not carry the round. */
  oneTune: 10,
  /** The chance left that a level the student already has is too high: it is where a round goes on from, never taken away by it. */
  doubt: 0.08,
  /** One level is asked at most this often: a tune more would tell little and feel like being kept back. */
  mostTimes: 2,
  /** Steps and leaps past an octave are rare in what a student meets, and the outer positions come last: what a level found there is worth against one of the first ladders. */
  weight: { intervals: 0.6, 'reading-c2': 0.7, 'reading-c6': 0.7, 'reading-across': 0.7 } as Readonly<Record<string, number>>,
  /** The share of the start that expects a student to read all of a ladder, for one who read everything asked before. */
  topShare: 0.5,
} as const;

export interface PlacingAsk {
  readonly ladder: string;
  readonly level: number;
}

export interface PlacingState {
  /** Per ladder already asked something, what is believed of it. */
  readonly belief: Belief;
  /** Per ladder the highest level that came out right: nothing above it is given, however likely it looks. */
  readonly shown: Readonly<Record<string, number>>;
  /** The levels held before the round, earned or from an earlier one. */
  readonly from: Readonly<Record<string, number>>;
  /** The tunes asked, in order. */
  readonly asked: readonly PlacingAsk[];
  /** Playing time so far (ms), the looking and the turning of the page with it. */
  readonly ms: number;
}

/** The ladders a round places: every reading branch, note values, steps and leaps. */
export const placedLadders = (ladders: readonly Ladder[]): Ladder[] => [...readingBranches(ladders), ...ladders.filter((l) => l.kind === 'values' || l.kind === 'intervals')];

const topOf = (ladder: Ladder) => ladder.levels.length;

/**
 * Before anything is asked of a ladder: any level from the one held up alike, leaning to its top the more of the other
 * ladders came out read whole, with a little doubt left below.
 */
function startOf(ladder: Ladder, ladders: readonly Ladder[], state: PlacingState): number[] {
  const top = topOf(ladder), held = Math.min(top, state.from[ladder.id] ?? 0);
  const read = placedLadders(ladders).flatMap((l) => {
    const at = state.belief[l.id];
    return at ? [at.reduce((sum, p, level) => sum + p * level, 0) / topOf(l)] : [];
  });
  const lean = read.length === 0 ? 0 : read.reduce((a, b) => a + b, 0) / read.length;
  const doubt = held === 0 ? 0 : PLACING_RULES.doubt, spike = PLACING_RULES.topShare * lean ** 2;
  return Array.from({ length: top + 1 }, (_, level) => (level < held ? doubt / held : (1 - doubt) * ((1 - spike) / (top - held + 1) + (level === top ? spike : 0))));
}

export const startPlacing = (from: Readonly<Record<string, number>> = {}): PlacingState => ({ belief: {}, shown: {}, from, asked: [], ms: 0 });

/** The belief on a ladder, its start where nothing was asked of it yet. */
export const beliefOn = (state: PlacingState, ladder: Ladder, ladders: readonly Ladder[]): readonly number[] => state.belief[ladder.id] ?? startOf(ladder, ladders, state);

/** The level surely read on each ladder: what was held, and what the tunes showed above it. */
function surelyRead(state: PlacingState): Record<string, number> {
  const levels: Record<string, number> = { ...state.from };
  for (const [id, at] of Object.entries(state.belief)) levels[id] = Math.max(levels[id] ?? 0, Math.min(state.shown[id] ?? 0, surely(at, PLACING_RULES.sure)));
  return levels;
}

/**
 * The level the round gives on each ladder, on the careful side and never below the one held; a ladder nothing was found read
 * on is left out. A student whose reading ends in the first position is given that ladder alone.
 */
export function placedLevels(state: PlacingState): Record<string, number> {
  const only = endsAtStart(state) ? PLACING_RULES.ground.ladder : null;
  return Object.fromEntries(Object.entries(surelyRead(state)).map(([id, level]) => [id, only === null || id === only ? level : state.from[id] ?? 0] as const).filter(([, level]) => level > 0));
}

/** Whether the student's reading ends within the first position: nothing else is worth asking then (rule 4). */
function endsAtStart(state: PlacingState): boolean {
  const { ground, over } = PLACING_RULES;
  const at = state.belief[ground.ladder];
  return at !== undefined && 1 - chanceOf(at, ground.level) >= over;
}

/** How many levels one tune at `level` is expected to narrow the belief by. */
function worth(at: readonly number[], level: number): number {
  const { read, unread } = PLACING_RULES.tuneWell;
  const after = (well: boolean) => {
    const weights = at.map((p, l) => p * (l >= level ? (well ? read : 1 - read) : well ? unread : 1 - unread));
    return { share: weights.reduce((a, b) => a + b, 0), spread: spread(shares(weights)) };
  };
  const good = after(true), bad = after(false);
  return spread(at) - good.share * good.spread - bad.share * bad.spread;
}

/**
 * The next tune: the ladder and level whose answer would tell the most, among the ladders whose ground is read. Null when the
 * round is over: the time is up, or every ladder that can be asked is settled. `serves` says which levels have tunes.
 */
export function nextAsk(state: PlacingState, ladders: readonly Ladder[], serves: (ask: PlacingAsk) => boolean = () => true): PlacingAsk | null {
  if (state.ms >= PLACING_RULES.minutes * 60_000) return null;
  if (state.asked.length === 0 && serves(PLACING_RULES.first)) return PLACING_RULES.first;
  if (endsAtStart(state)) return null;
  const levels = surelyRead(state);
  const { ground } = PLACING_RULES;
  const times = (ask: PlacingAsk) => state.asked.filter((a) => a.ladder === ask.ladder && a.level === ask.level).length;
  const open = placedLadders(ladders).filter((l) => (l.kind === 'reading' ? branchOpen(l, levels) : (levels[ground.ladder] ?? 0) >= ground.level));
  let best: (PlacingAsk & { worth: number }) | null = null;
  for (const ladder of open) {
    const at = beliefOn(state, ladder, ladders);
    if (spread(at) < PLACING_RULES.settled) continue;
    for (const { level } of ladder.levels) {
      if (chanceOf(at, level) < PLACING_RULES.leastChance) break;
      const ask = { ladder: ladder.id, level };
      const gain = worth(at, level) * (PLACING_RULES.weight[ladder.id] ?? 1);
      if ((!best || gain > best.worth + 1e-9) && times(ask) < PLACING_RULES.mostTimes && serves(ask)) best = { ...ask, worth: gain };
    }
  }
  return best && { ladder: best.ladder, level: best.level };
}

/** The state after a tune asked at `ask`, with its answers and how long it took; only the `played` ones show a level read, not a page turned. */
export function afterTune(state: PlacingState, ask: PlacingAsk, answers: readonly PlacingAnswer[], ms: number, ladders: readonly Ladder[], played = answers): PlacingState {
  const seen = new Set([ask.ladder, ...answers.flatMap((a) => a.asked.map((x) => x.ladder))]);
  let belief: Belief = { ...state.belief, ...Object.fromEntries(placedLadders(ladders).filter((l) => seen.has(l.id)).map((l) => [l.id, beliefOn(state, l, ladders)])) };
  const before = belief;
  for (const answer of answers) belief = believe(belief, answer);
  belief = Object.fromEntries(Object.entries(belief).map(([id, at]) => [id, seen.has(id) ? heldBack(before[id]!, at, PLACING_RULES.oneTune) : at]));
  const shown: Record<string, number> = { ...state.shown };
  for (const { asked, outcome } of played) if (outcome !== 'wrong') for (const a of asked) shown[a.ladder] = Math.max(shown[a.ladder] ?? 0, a.level);
  return { ...state, belief, shown, asked: [...state.asked, ask], ms: state.ms + ms };
}

/**
 * Of tunes made at `ask`, the one that tells the most for its length: how often it holds what the level adds (three times are
 * enough), over its beats. Null when none asks it.
 */
export function pickTune<T extends { readonly chart: Chart }>(tunes: readonly T[], ask: PlacingAsk, ladders: readonly Ladder[]): T | null {
  let best: { tune: T; worth: number } | null = null;
  for (const tune of tunes) {
    const { chart } = tune;
    const times = timesAsked(chart, ladders, ask);
    const ticks = Math.max(1, ...chart.notes.map((n) => n.tick + n.dur));
    const worth = Math.min(ANSWER_RULES.fullTimes, times) / (ticks + PICK_LOOK_BEATS * chart.ppq);
    if (worth > (best?.worth ?? 0)) best = { tune, worth };
  }
  return best?.tune ?? null;
}

/** Looking at a tune takes about as long as this many beats of playing, however short it is. */
const PICK_LOOK_BEATS = 6;
