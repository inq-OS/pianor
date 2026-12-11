/**
 * The answers a played piece gives on the note values and the steps and leaps ladders (core_22 rule 16), kept in the practice
 * record beside the notes read (ft_1_51), so the student's level on those ladders rises by what was played (rule 14).
 *
 * - **A step** (`step:2`, a third) is asked where a note lands after a single note of the same hand, as the intervals finder
 *   counts it: right when the landing step was played with no wrong key. A step played with its note names shown is not
 *   read and is not kept (AX-0).
 * - **A note value or a rest** (`value:quarter`, `rest:half`, `value:tie`, `value:syncopation`, `value:triplet`) is asked
 *   by the gap it fills: the notes of a step that sound exactly up to the next step, and the rests that end there. Right when
 *   both steps were played with no wrong key and the gap kept the run's own pace within `RHYTHM_RULES.tolerance` (the pace
 *   is the median of the run's gaps against their written lengths, so a slow student is measured against their own beat).
 *   A gap whose steps had a wrong key is no rhythm answer.
 *
 * Each place is asked once a pass. Pure: judge events in, item answers out. AX-3 provisional: the tolerance, the gaps a run
 * needs before its rhythm is judged, and a stop (a gap far longer than the pace) as a wrong value.
 */
import { type Chart, heardMs, nearerGapMs, tickToMs } from '../chart';
import { itemOfThing, soundsOn, thingsByPlace } from '../concepts';
import { buildSteps } from '../judge/steps';
import type { JudgeEvent } from '../judge/types';
import type { ItemAnswer } from './noteBook';

export const RHYTHM_RULES = {
  /** A gap within this share of the run's own pace is right. */
  tolerance: 0.25,
  /** A run needs this many measured gaps before its rhythm is judged. */
  minGaps: 3,
} as const;

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
};

const itemsOf = (things: readonly string[] | undefined): string[] => (things ?? []).flatMap((thing) => itemOfThing(thing) ?? []);

/** One step's play in a pass. */
interface StepPlay {
  onsetMs: number | null;
  wrong: boolean;
  hinted: boolean;
}

export class PieceLadderTally {
  /** Per step index: the value and rest items of the gap that ends at it (from the step before). */
  private readonly gapItems = new Map<number, string[]>();
  /** Per step index: the step items that land on it. */
  private readonly landingItems = new Map<number, string[]>();
  /** Per step index: its written time (ms at the chart's tempo map). */
  private readonly writtenMs: number[];
  /** The steps' times played even: the same as `writtenMs` but in a swing piece (core_09.AC80). */
  private readonly evenMs: number[];
  private pass = new Map<number, StepPlay>();
  private lastStep = -1;
  private answers: ItemAnswer[] = [];

  constructor(chart: Chart) {
    const steps = buildSteps(chart);
    this.writtenMs = steps.map((step) => heardMs(chart, step.tick));
    this.evenMs = steps.map((step) => tickToMs(chart.tempoMap, step.tick, chart.ppq));
    const values = thingsByPlace(chart, 'values');
    const intervals = thingsByPlace(chart, 'intervals');
    const play = new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
    steps.forEach((step, k) => {
      const landing = [...new Set(step.noteIndices.flatMap((i) => itemsOf(intervals.notes.get(i))))];
      if (landing.length > 0) this.landingItems.set(k, landing);
      const before = steps[k - 1];
      if (!before) return;
      const gap = new Set<string>();
      for (const i of before.noteIndices) {
        const note = chart.notes[i]!;
        if (note.tick + note.dur + soundsOn(chart, note) === step.tick) for (const item of itemsOf(values.notes.get(i))) gap.add(item);
      }
      chart.rests.forEach((rest, i) => {
        if (play.has(rest.track) && rest.tick >= before.tick && rest.tick + rest.dur === step.tick) for (const item of itemsOf(values.rests.get(i))) gap.add(item);
      });
      if (gap.size > 0) this.gapItems.set(k, [...gap]);
    });
  }

  /** One judge event; other kinds are passed over. */
  judged(event: JudgeEvent): void {
    if (event.type === 'PieceCompleted') {
      this.newPass();
      return;
    }
    if (event.type !== 'NoteJudged' && event.type !== 'NoteMissed') return;
    if (event.stepIndex < this.lastStep) this.newPass();
    this.lastStep = event.stepIndex;
    const step = this.pass.get(event.stepIndex) ?? { onsetMs: null, wrong: false, hinted: false };
    if (event.hints.noteNames) step.hinted = true;
    if (event.type === 'NoteJudged' && event.verdict === 'correct') {
      step.onsetMs ??= event.timeMs;
      if (!event.firstTry) step.wrong = true;
    } else step.wrong = true;
    this.pass.set(event.stepIndex, step);
  }

  /** The pass so far is answered; a new pass (the run started over) asks every place again. */
  newPass(): void {
    this.answers.push(...this.answersOf(this.pass));
    this.pass = new Map();
    this.lastStep = -1;
  }

  /** The answers so far, the pass in play included, taken out (each kept once). */
  take(): ItemAnswer[] {
    this.newPass();
    const taken = this.answers;
    this.answers = [];
    return taken;
  }

  private answersOf(pass: ReadonlyMap<number, StepPlay>): ItemAnswer[] {
    const out: ItemAnswer[] = [];
    for (const [k, step] of pass) {
      if (step.hinted) continue;
      for (const item of this.landingItems.get(k) ?? []) out.push({ item, firstTry: !step.wrong });
    }
    // the run's own pace from the gaps between clean steps
    const paceOf = (k: number): number | null => {
      const a = pass.get(k - 1), b = pass.get(k);
      if (!a || !b || a.wrong || b.wrong || a.onsetMs === null || b.onsetMs === null) return null;
      const played = b.onsetMs - a.onsetMs;
      // a swing piece's eighths count at either place (core_09.AC80)
      const written = nearerGapMs(this.writtenMs[k]! - this.writtenMs[k - 1]!, this.evenMs[k]! - this.evenMs[k - 1]!, played);
      return written > 0 && played > 0 ? played / written : null;
    };
    const paces = [...pass.keys()].map(paceOf).filter((p): p is number => p !== null);
    if (paces.length < RHYTHM_RULES.minGaps) return out;
    const usual = median(paces);
    for (const k of pass.keys()) {
      const pace = paceOf(k);
      if (pace === null) continue;
      const right = Math.abs(pace / usual - 1) <= RHYTHM_RULES.tolerance;
      for (const item of this.gapItems.get(k) ?? []) out.push({ item, firstTry: right });
    }
    return out;
  }
}
