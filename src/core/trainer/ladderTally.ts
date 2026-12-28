/**
 * The answers a played piece gives on the note values, the steps and leaps and the hands ladders (core_22 rule 16), kept in the practice
 * record beside the notes read (ft_1_51), so the student's level on those ladders rises by what was played (rule 14).
 *
 * - **A step** (`step:2`, a third) is asked where a note lands after a single note of the same hand, as the intervals finder
 *   counts it: right when the landing step was played with no wrong key. A step played with its note names shown is not
 *   read and is not kept (AX-0).
 * - **What the hands do** (`hands:right-hand`, `hands:over-held`, `hands:two-at-once`) is asked at the step whose notes hold it,
 *   once a step however many notes do: right when the step was played with no wrong key, and as a step is not kept when hinted.
 * - **A note value or a rest** (`value:quarter`, `rest:half`, `value:tie`, `value:syncopation`, `value:triplet`) is asked
 *   by the gap it fills: the notes of a step that sound exactly up to the next step, and the rests that end there. It is
 *   sorted against its rivals by the gaps beside it (rule 21, `sortRhythm`), at the student's own pace: right, wrong, or
 *   unsure, which is no answer. Nor is a gap whose steps had a wrong key.
 *
 * Each place is asked once a pass. In a bar known by heart (ft_1_51 rule 1) only what the hands do is answered: nothing there is read. Pure: judge events in, item answers out. AX-3 provisional: the gaps a run needs before its
 * rhythm is judged, and a stop (a gap far longer than the pace) as a wrong value.
 */
import { type Chart, crossesFermata, fermataHolds, heardMs, meterAt, pickupTicks, pulseTicks, ticksPerBar, tickToMs } from '../chart';
import { itemOfThing, soundsOn, thingsByPlace } from '../concepts';
import { buildSteps } from '../judge/steps';
import type { JudgeEvent } from '../judge/types';
import type { ItemAnswer } from './noteBook';
import { type PlayedGap, sortRhythm } from './rhythmCategory';

export const RHYTHM_RULES = {
  /** A run needs this many measured gaps before its rhythm is judged. */
  minGaps: 3,
} as const;

const itemsOf = (things: readonly string[] | undefined): string[] => (things ?? []).flatMap((thing) => itemOfThing(thing) ?? []);

/** One step's play in a pass. */
interface StepPlay {
  onsetMs: number | null;
  wrong: boolean;
  hinted: boolean;
  /** Its bar is known by heart. */
  byHeart: boolean;
}

export class PieceLadderTally {
  /** Per step index: the value and rest items of the gap that ends at it (from the step before). */
  private readonly gapItems = new Map<number, string[]>();
  /** Per step index: the step items that land on it and what the hands do there. */
  private readonly landingItems = new Map<number, string[]>();
  /** Per step index: the written gap that ends at it (from the step before), in a swing piece both where it swings and even. */
  private readonly gaps: Omit<PlayedGap, 'playedMs'>[];
  private pass = new Map<number, StepPlay>();
  private lastStep = -1;
  private answers: ItemAnswer[] = [];

  constructor(chart: Chart) {
    const steps = buildSteps(chart);
    const evenMs = steps.map((step) => tickToMs(chart.tempoMap, step.tick, chart.ppq));
    const swungMs = chart.swing ? steps.map((step) => heardMs(chart, step.tick)) : evenMs;
    const holds = fermataHolds(chart);
    const pickup = pickupTicks(chart.bars, chart.meterMap, chart.ppq);
    this.gaps = steps.map((step, k) => {
      const before = Math.max(0, k - 1), from = steps[before]!;
      const bar = chart.bars[from.bar]!;
      const meter = meterAt(chart.meterMap, from.tick);
      // a pick-up bar's notes stand where they would in the end of a full one
      const full = ticksPerBar(meter, chart.ppq);
      const missing = from.bar === 0 && pickup > 0 ? full - pickup : 0;
      const even = evenMs[k]! - evenMs[before]!, swung = swungMs[k]! - swungMs[before]!;
      return { ticks: step.tick - from.tick, start: missing + from.tick - bar.startTick, bar: full, beat: pulseTicks(meter, chart.ppq), writtenMs: chart.swing ? [swung, even] : [even] };
    });
    const values = thingsByPlace(chart, 'values');
    const intervals = thingsByPlace(chart, 'intervals');
    const hands = thingsByPlace(chart, 'hands');
    const play = new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
    steps.forEach((step, k) => {
      const landing = [...new Set(step.noteIndices.flatMap((i) => [...itemsOf(intervals.notes.get(i)), ...itemsOf(hands.notes.get(i))]))];
      if (landing.length > 0) this.landingItems.set(k, landing);
      const before = steps[k - 1];
      // over a fermata the student holds on as long as they like: no value is asked
      if (!before || crossesFermata(holds, before.tick, step.tick)) return;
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

  /** The value and rest items asked by each gap of the piece that asks any, a gap's items together. */
  gapsAsked(): string[][] {
    return [...this.gapItems.values()];
  }

  /** The gaps of the pass in play that have an answer: their items together, and whether the gap was as written. */
  gapsPlayed(): { items: string[]; right: boolean }[] {
    return this.gapAnswers(this.pass);
  }

  /** One judge event; other kinds are passed over. `read`: its bar is still read, not known by heart. */
  judged(event: JudgeEvent, read = true): void {
    if (event.type === 'PieceCompleted') {
      this.newPass();
      return;
    }
    if (event.type !== 'NoteJudged' && event.type !== 'NoteMissed') return;
    if (event.stepIndex < this.lastStep) this.newPass();
    this.lastStep = event.stepIndex;
    const step = this.pass.get(event.stepIndex) ?? { onsetMs: null, wrong: false, hinted: false, byHeart: !read };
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
      for (const item of this.landingItems.get(k) ?? []) if (!step.byHeart || item.startsWith('hands:')) out.push({ item, firstTry: !step.wrong });
    }
    for (const { items, right, byHeart } of this.gapAnswers(pass)) if (!byHeart) for (const item of items) out.push({ item, firstTry: right });
    return out;
  }

  private gapAnswers(pass: ReadonlyMap<number, StepPlay>): { items: string[]; right: boolean; byHeart: boolean }[] {
    const last = Math.max(0, ...pass.keys());
    const gaps = this.gaps.slice(1, last + 1).map((gap, i): PlayedGap => {
      const a = pass.get(i), b = pass.get(i + 1);
      const clean = a && b && !a.wrong && !b.wrong && a.onsetMs !== null && b.onsetMs !== null;
      return { ...gap, playedMs: clean ? b.onsetMs! - a.onsetMs! : null };
    });
    if (gaps.filter((gap) => gap.playedMs !== null).length < RHYTHM_RULES.minGaps) return [];
    return sortRhythm(gaps).flatMap((verdict, i) => {
      const items = this.gapItems.get(i + 1);
      return items && (verdict === 'right' || verdict === 'wrong') ? [{ items, right: verdict === 'right', byHeart: pass.get(i + 1)?.byHeart === true }] : [];
    });
  }
}
