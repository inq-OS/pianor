import { coldVerdict, type ColdVerdict } from '../concepts';
import type { Chart } from '../chart';
import type { DayString } from '../contracts';
import type { ColdBar } from '../progression/practiceLog';
import { handsIn, type LearnStep, type LearnStepKind } from './plan';
import type { LearnProgress, Medal } from './progress';

/**
 * Whether what Learn's steps passed still sits on a later day (core_22 rule 22, program-difficulty 4.2): each step a piece has
 * won, against the first plays of its bars on the days after. A cold play checks the last step that passed its bar before
 * that day. Bars that are right cold say the step was asked enough; bars that are not, that it passed too early. Pure.
 */

/** One won step and the cold plays that check it. */
export interface GateRow {
  readonly step: number;
  readonly kind: LearnStepKind;
  readonly medal: Medal;
  /** The day the step was won. */
  readonly day: DayString;
  /** First plays of a day of its bars on later days, and those with every note right the first time. */
  readonly asked: number;
  readonly right: number;
}

/** The won steps of a piece that later cold plays check, in the order of the plan. `dayOf` turns an ISO time into the player's local day. */
export function gateRows(chart: Chart, plan: readonly LearnStep[], progress: LearnProgress, cold: readonly ColdBar[], dayOf: (iso: string) => DayString): GateRow[] {
  const won = plan.flatMap((step, i) => {
    const day = progress.medalDays?.[i], medal = progress.medals[i];
    return day && medal ? [{ step: i, plan: step, day, medal, asked: 0, right: 0 }] : [];
  });
  const written = chart.bars.map((_, bar) => handsIn(chart, bar, bar));
  for (const play of cold) {
    const day = dayOf(play.at);
    // a bar written for one hand was passed by a step of that hand or of both; one written for two only by a step of the hands that play it
    const hands = written[play.bar] ?? [];
    const passes = ({ hand }: LearnStep) => (hands.length > 1 ? hand === play.hand : hand === undefined || hand === hands[0]);
    const gate = [...won].reverse().find((w) => w.day < day && w.plan.firstBar <= play.bar && play.bar <= w.plan.lastBar && passes(w.plan));
    if (!gate) continue;
    gate.asked++;
    if (play.firstTry === play.notes) gate.right++;
  }
  return won.filter((w) => w.asked > 0).map(({ step, plan: { kind }, medal, day, asked, right }) => ({ step, kind, medal, day, asked, right }));
}

/** The gates of one kind and medal together, over any number of pieces. */
export interface GateSum {
  readonly kind: LearnStepKind;
  readonly medal: Medal;
  readonly steps: number;
  readonly asked: number;
  readonly right: number;
  /** Whether what these gates passed stays right cold, by the line the ladders' levels are held to. */
  readonly verdict: ColdVerdict;
}

const KINDS: readonly LearnStepKind[] = ['grow', 'confirm', 'join', 'whole'];
const MEDALS: readonly Medal[] = ['gold', 'silver', 'bronze'];

/** The rows summed by kind of step and medal, the ones never checked left out. */
export function gateSums(rows: readonly GateRow[]): GateSum[] {
  return KINDS.flatMap((kind) => MEDALS.flatMap((medal) => {
    const of = rows.filter((row) => row.kind === kind && row.medal === medal);
    const asked = of.reduce((n, row) => n + row.asked, 0), right = of.reduce((n, row) => n + row.right, 0);
    if (asked === 0) return [];
    return [{ kind, medal, steps: of.length, asked, right, verdict: coldVerdict(asked, right) }];
  }));
}
