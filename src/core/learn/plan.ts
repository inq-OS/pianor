import { pickupTicks, sectionHasNotes, type Chart } from '../chart/index.ts';
import { songIdOfChart } from '../song/chartId.ts';

/**
 * The step plan of learning a piece bar by bar (ft_1_32). Pure.
 *
 * A piece is learned in units, its printed bars (a pick-up goes with the first full bar). Units are cut into chunks of
 * `LEARN_RULES.chunkUnits`; inside a chunk the run grows by the step size (bars 1, 1-2, 1-3, 1-4). The finished chunk is
 * then played once more, the confirmation play. After every second chunk the two are joined (bars 1-8), and joins double
 * while they are shorter than the piece. Last comes the whole piece, `LEARN_RULES.wholeRuns` times; a
 * piece of one chunk ends on its confirmation play, which is the whole piece and so is asked as often. Each other step
 * needs one run that counts: a chunk's perfect, a long one within its accuracy line (`slipsAllowed`, d300).
 *
 * Every step is so confirmed by a final test that puts it together, a bar, a chunk, a pair of chunks at a time; the confirmation plays, joins and whole run are measured for the tempo the player keeps (`tempo.ts`).
 * What is learned is short: a character teaches a piece of a song (4 to 16 bars), not the song.
 */

/**
 * The chunk length in units (`AX-3 provisional`, ft_1_32 rule 7) and the plays of the whole piece that
 * finish the learning (ft_1_32 rule 2: three, AX-1).
 */
export const LEARN_RULES = { chunkUnits: 4, wholeRuns: 3 } as const;

/** Units a step adds: 1 bar (the beginner's step), or 2, the player's setting: it changes neither the days nor what stays (ft_1_32 rule 7). */
export type LearnStepSize = 1 | 2;

/** One unit: chart bars `first` to `last`, 0-based and inclusive (two bars only for a pick-up and its full bar). */
export interface LearnUnit {
  first: number;
  last: number;
}

/**
 * `grow`: the run gets longer inside its chunk; `confirm`: the finished chunk once more; `join`: finished chunks together;
 * `whole`: the whole piece. All but `grow` are measured.
 */
export type LearnStepKind = 'grow' | 'confirm' | 'join' | 'whole';

export interface LearnStep {
  kind: LearnStepKind;
  /** Units of the step, 0-based and inclusive. */
  firstUnit: number;
  lastUnit: number;
  /** Chart bars of the step, 0-based and inclusive: what the staff shows and `sliceChart` cuts. */
  firstBar: number;
  lastBar: number;
  /** Runs that count the step needs. */
  runs: number;
  /** A growing step of a two-hand piece played by this hand alone (`handChart`); absent: every hand. */
  hand?: Hand;
}

export type Hand = 'RH' | 'LH';

/** A step of several chunks or the whole piece: its runs count by the accuracy line, not only when perfect (d300). */
export const isLongStep = (step: Pick<LearnStep, 'kind' | 'runs'>): boolean => step.kind === 'join' || step.kind === 'whole' || step.runs > 1;

/** The units of a piece: one per bar, a pick-up with the bar after it. */
export function learnUnits(chart: Chart): LearnUnit[] {
  const units: LearnUnit[] = [];
  const pickup = pickupTicks(chart.bars, chart.meterMap) > 0;
  for (let bar = 0; bar < chart.bars.length; bar++) {
    if (pickup && bar === 0) {
      units.push({ first: 0, last: 1 });
      bar++;
    } else units.push({ first: bar, last: bar });
  }
  return units;
}

/**
 * The chart of a step played by `hand` alone (ft_1_32 rule 13): the other hand's tracks become accompaniment, so the staff
 * shows and the judge waits for that hand only. The chart itself when `hand` is undefined.
 */
export function handChart(chart: Chart, hand: Hand | undefined): Chart {
  if (hand === undefined) return chart;
  const known = byHand.get(chart) ?? {};
  byHand.set(chart, known);
  // not checked again: the check says nothing about a track's role, and it is most of the work on a long piece
  return known[hand] ??= { ...chart, tracks: chart.tracks.map((t) => (t.role === 'play' && t.hand !== hand ? { ...t, role: 'accompaniment' } : t)) };
}

/** The charts of one hand made from each chart, kept while it is, as its sections are (`sliceChart`). */
const byHand = new WeakMap<Chart, Partial<Record<Hand, Chart>>>();

/** The hands with notes to play in chart bars `first` to `last`. */
export function handsIn(chart: Chart, first: number, last: number): Hand[] {
  const handOf = new Map(chart.tracks.filter((t) => t.role === 'play').map((t) => [t.id, t.hand]));
  const hands = new Set<Hand>();
  for (const n of chart.notes) {
    const hand = handOf.get(n.track);
    if ((hand === 'RH' || hand === 'LH') && n.bar >= first && n.bar <= last) hands.add(hand);
  }
  return (['RH', 'LH'] as const).filter((h) => hands.has(h));
}

/** The hands with notes to play anywhere in `chart`. */
export function handsOf(chart: Chart): Hand[] {
  return handsIn(chart, 0, chart.bars.length - 1);
}

/**
 * One hand in practice (ft_0_15 rule 6): `chart` played by `hand` alone, with the other hand's tracks that rest (drawn grey on
 * their own staff, never awaited), as a hand step of learning is. The chart as written, nothing resting, when no hand is
 * picked or when its bars do not hold notes of both hands, so there is always something to play.
 */
export function oneHand(chart: Chart, hand: Hand | undefined): { chart: Chart; resting: string[] } {
  if (hand === undefined || handsOf(chart).length < 2) return { chart, resting: [] };
  return { chart: handChart(chart, hand), resting: chart.tracks.filter((t) => t.role === 'play' && t.hand !== hand).map((t) => t.id) };
}

/**
 * How a two-hand piece is learned (ft_1_32 rule 13): `together` both hands at every step; hands apart, each hand alone and then
 * both, at every growing step (`bar`), for each chunk of bars, about a line of the staff (`line`), or for the whole plan
 * (`piece`); or one hand only (`RH`, `LH`), which earns no prize (rule 13) and never makes the piece learned.
 */
export type LearnHands = 'together' | 'bar' | 'line' | 'piece' | Hand;
export const LEARN_HANDS: readonly LearnHands[] = ['together', 'bar', 'line', 'piece', 'RH', 'LH'];

/** Whether a plan is played by one hand only: no step with both hands (`LearnHands` `RH` or `LH`). */
export function oneHandOnly(plan: readonly LearnStep[]): boolean {
  return plan.length > 0 && plan.every((s) => s.hand !== undefined);
}

/**
 * The steps played by `hand` alone: a step whose bars hold notes of both hands becomes a hand step; a step with only this
 * hand's notes is kept as that hand's (`solo`) or left out (the both-hands pass plays it); a step without its notes is left out.
 */
function handPass(steps: readonly LearnStep[], chart: Chart, hand: Hand, solo: boolean): LearnStep[] {
  return steps.flatMap((s) => {
    const hands = handsIn(chart, s.firstBar, s.lastBar);
    if (!hands.includes(hand) || (hands.length === 1 && !solo)) return [];
    return [{ ...s, hand }];
  });
}

/** The one step of a whole song: every bar, asked as often as a whole piece is (d300). */
function wholeStep(chart: Chart): LearnStep {
  return { kind: 'whole', firstUnit: 0, lastUnit: learnUnits(chart).length - 1, firstBar: 0, lastBar: chart.bars.length - 1, runs: LEARN_RULES.wholeRuns };
}

/**
 * The plan's steps (above) for `hands` (rule 13). `bar`: each growing step by the right hand alone, the left alone, then both;
 * `line`: each chunk grown and confirmed by the right hand, by the left, then by both; `piece`: the whole plan by the right
 * hand, by the left, then by both. Hands apart plays a step alone only where its bars hold both hands' notes. `RH`, `LH`:
 * every step with notes of that hand by that hand alone. A piece for one hand is always learned as written. `AX-3
 * provisional`: in `bar` mode confirmation plays, joins and the whole run are both hands. A whole song, learned piece by piece
 * before, is only its plays as a whole, with both hands (ft_1_36 rule 15).
 */
export function learnPlan(chart: Chart, stepSize: LearnStepSize = 1, hands: LearnHands | boolean = 'together'): LearnStep[] {
  const mode: LearnHands = hands === true ? 'bar' : hands === false ? 'together' : hands;
  const played = handsIn(chart, 0, chart.bars.length - 1);
  if (songIdOfChart(chart.id) !== null && played.length > 0) return [wholeStep(chart)];
  const bothHands = played.length === 2;
  if (!bothHands) return basePlan(chart, stepSize, 'together');
  if (mode === 'together' || mode === 'bar' || mode === 'line') return basePlan(chart, stepSize, mode);
  const together = basePlan(chart, stepSize, 'together');
  if (mode === 'piece') return [...handPass(together, chart, 'RH', false), ...handPass(together, chart, 'LH', false), ...together];
  return handPass(together, chart, mode, true);
}

function basePlan(chart: Chart, stepSize: LearnStepSize, mode: 'together' | 'bar' | 'line'): LearnStep[] {
  const rules = LEARN_RULES;
  const units = learnUnits(chart);
  const count = units.length;
  const hasNotes = (firstUnit: number, lastUnit: number) => sectionHasNotes(chart, units[firstUnit]!.first, units[lastUnit]!.last);
  if (count === 0 || !hasNotes(0, count - 1)) return [];
  const step = (kind: LearnStepKind, firstUnit: number, lastUnit: number, runs = 1): LearnStep => ({
    kind, firstUnit, lastUnit, firstBar: units[firstUnit]!.first, lastBar: units[lastUnit]!.last, runs,
  });
  const steps: LearnStep[] = [];
  const chunks = Math.ceil(count / rules.chunkUnits);
  for (let chunk = 0; chunk < chunks; chunk++) {
    const start = chunk * rules.chunkUnits;
    const end = Math.min(start + rules.chunkUnits, count) - 1;
    if (!hasNotes(start, end)) continue; // a chunk of rests is never played on its own
    const chunkSteps: LearnStep[] = [];
    let shown = start - 1; // the last unit of the last step kept in this chunk
    for (let last = start + stepSize - 1; ; last += stepSize) {
      const upTo = Math.min(last, end);
      // a step that adds only bars with nothing to play is left out; the chunk's last bars then come with the confirmation
      if (hasNotes(shown + 1, upTo)) {
        const grow = step('grow', start, upTo);
        if (mode === 'bar') chunkSteps.push(...handPass([grow], chart, 'RH', false), ...handPass([grow], chart, 'LH', false));
        chunkSteps.push(grow);
        shown = upTo;
      }
      if (upTo === end) break;
    }
    // the confirmation play of a piece of one chunk is the whole piece: it is asked as often as the whole run
    chunkSteps.push(step('confirm', start, end, chunks === 1 ? rules.wholeRuns : 1));
    if (mode === 'line') steps.push(...handPass(chunkSteps, chart, 'RH', false), ...handPass(chunkSteps, chart, 'LH', false));
    steps.push(...chunkSteps);
  }
  // after every second chunk the pair is joined, then pairs of pairs, while shorter than the piece: each join comes right
  // after the confirmation play of its last chunk
  const joined: LearnStep[] = [];
  for (const s of steps) {
    joined.push(s);
    // a join comes after its chunk is confirmed by both hands, not after a hand alone (`line`)
    if (s.kind !== 'confirm' || s.hand !== undefined) continue;
    const chunk = s.firstUnit / rules.chunkUnits;
    for (let size = 2; (chunk + 1) % size === 0; size *= 2) {
      const first = (chunk + 1 - size) * rules.chunkUnits;
      if (first === 0 && s.lastUnit === count - 1) break; // that is the whole piece
      joined.push(step('join', first, s.lastUnit));
    }
  }
  // a piece of one chunk ends on its confirmation play: that is the whole piece
  if (chunks > 1) joined.push(step('whole', 0, count - 1, rules.wholeRuns));
  return joined;
}
