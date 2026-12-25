import { buildSteps } from '../judge/steps';
import { chartSchema, sliceChart, unrollRepeats, type Chart } from '../chart';
import { PULSE_RULES, type PulseBar, type PulseNote, type PulseRun } from '../learn/pulse';
import type { Medal } from '../learn/progress';
import type { AutotrainRules } from './rules';

/**
 * A bar's verdict in the Tempo layer (ft_1_35 rule 4), a pure function of Pulse's bar (`pulseBars`) and the tempo it was played
 * at: a wrong key, a stop, a rush (faster than `rushBy` above), uneven by Pulse's bands, slow (more than `slowBy` below), or
 * clean, even and at tempo. Only `clean` holds.
 */
export type TempoVerdict = 'wrong' | 'stop' | 'rush' | 'uneven' | 'slow' | 'clean';

/** The verdict of one Pulse bar played at `passBpm` (quarter notes a minute at the chart's first tempo mark). */
export function tempoVerdict(bar: PulseBar, passBpm: number, rules: Pick<AutotrainRules, 'slowBy' | 'rushBy'>): TempoVerdict {
  if (bar.wrong) return 'wrong';
  if (bar.stopped) return 'stop';
  if (bar.paceBpm !== null && bar.paceBpm > passBpm * (1 + rules.rushBy) + 1e-9) return 'rush';
  if (!bar.even) return 'uneven';
  if (bar.paceBpm !== null && bar.paceBpm < passBpm * (1 - rules.slowBy) - 1e-9) return 'slow';
  return 'clean';
}

/** One bar as played in a run of the layer: the piece's written bar, its verdict (null: nothing judged), its Pulse medal. */
export interface PlayedBar {
  bar: number;
  verdict: TempoVerdict | null;
  medal: Medal | null;
  /** The run has gone past the bar (or ended), so its verdict will not change. */
  done: boolean;
  /**
   * The error rate of passes and the final pass (rules 5 and 9): the bar's steps played, those with a wrong key, those off the
   * beat (`offSteps`, or every step of a bar at another pace), and whether a stop was made in it.
   */
  notes: number;
  wrongNotes: number;
  offNotes: number;
  stopped: boolean;
  /** The bar's steps back on the click after a late or early one (`offSteps`): right, no mistake of their own. */
  back?: number[];
}

/** The bar's own pace is at tempo: no slower than `slowBy` below and no faster than `rushBy` above the pass tempo (rule 4). */
const atTempo = (paceBpm: number | null, passBpm: number, rules: Pick<AutotrainRules, 'slowBy' | 'rushBy'>): boolean =>
  paceBpm === null || (paceBpm <= passBpm * (1 + rules.rushBy) + 1e-9 && paceBpm >= passBpm * (1 - rules.slowBy) - 1e-9);

/**
 * The notes off the beat, each mistake once (rule 9): out of Pulse's bronze band, or a stop. A run is judged by its gaps, so one
 * note late with the next back on the click makes two gaps out, one too long and one too short; the second note stands where
 * the click has it and is right: `back` holds those.
 */
export function offSteps(notes: readonly PulseNote[]): { off: Set<PulseNote>; back: Set<PulseNote> } {
  const off = new Set<PulseNote>(), back = new Set<PulseNote>();
  // how far a note stands from where the last one in time has it, in beats; staying late is a new place to count from
  let away = 0;
  for (const n of notes) {
    if (n.band !== 'out') {
      if (n.band === 'stop') off.add(n);
      away = 0;
      continue;
    }
    away += n.deviation!;
    const returned = Math.abs(away) <= PULSE_RULES.bandBronze;
    if (returned) away = 0;
    (returned ? back : off).add(n);
  }
  return { off, back };
}

/** A bar's pace by its gaps in time alone, `bpm` the chart's first tempo mark; null with none. */
function paceInTime(run: PulseRun, bar: number, bpm: number): number | null {
  let written = 0, played = 0;
  run.notes.forEach((n, k) => {
    if (k === 0 || n.bar !== bar || n.writtenMs <= 0 || (n.band !== 'gold' && n.band !== 'silver' && n.band !== 'bronze')) return;
    written += n.writtenMs;
    played += n.timeMs - run.notes[k - 1]!.timeMs;
  });
  return played > 0 ? (bpm * written) / played : null;
}

/** A run's error tally (rules 5 and 9, d372): steps played, those with a wrong key, those off the beat, and whether it stopped. */
export interface RunTally {
  steps: number;
  wrong: number;
  off: number;
  stopped: boolean;
}

/** The tally of `bars`, each counted apart; a stop is a bar with a stop in it or its verdict. */
export function tallyOf(bars: readonly PlayedBar[]): RunTally {
  const sum = (f: (b: PlayedBar) => number) => bars.reduce((n, b) => n + f(b), 0);
  return { steps: sum((b) => b.notes), wrong: sum((b) => b.wrongNotes), off: sum((b) => b.offNotes), stopped: bars.some((b) => b.stopped || b.verdict === 'stop') };
}

/**
 * The bars of a run as the director reads them: `run` the Pulse run of `chart` (the chart played: a section, repeats unrolled),
 * `percent` the run's tempo share of the chart's first tempo mark, `writtenBar` each played bar's written bar of the piece
 * (`sectionWrittenBars`), `awaitedBar` the played bar of the step awaited now (null once the run is over).
 */
export function playedBars(chart: Chart, run: PulseRun, percent: number, writtenBar: readonly number[], rules: Pick<AutotrainRules, 'slowBy' | 'rushBy'>, awaitedBar: number | null): PlayedBar[] {
  const passBpm = (chart.tempoMap[0]!.bpm * percent) / 100;
  const last = run.notes.at(-1)?.bar ?? -1;
  const { off, back } = offSteps(run.notes);
  const out: PlayedBar[] = [];
  for (let bar = 0; bar <= last; bar++) {
    const b = run.bars[bar] ?? null;
    const notes = run.notes.filter((n) => n.bar === bar);
    // a bar is off the beat as a whole when it was played at another pace, not when one pause made it long (rule 9)
    const inTime = paceInTime(run, bar, chart.tempoMap[0]!.bpm);
    const slow = !atTempo(b?.paceBpm ?? null, passBpm, rules) && inTime !== null && !atTempo(inTime, passBpm, rules);
    const returned = slow ? [] : notes.filter((n) => back.has(n)).map((n) => n.step);
    out.push({
      bar: writtenBar[bar] ?? bar, verdict: b ? tempoVerdict(b, passBpm, rules) : null, medal: b?.medal ?? null, done: run.complete || awaitedBar === null || bar < awaitedBar,
      notes: notes.length, wrongNotes: run.wrongSteps.filter((w) => w.bar === bar).length,
      offNotes: slow ? notes.length : notes.filter((n) => off.has(n)).length, stopped: b?.stopped ?? false,
      ...(returned.length > 0 ? { back: returned } : {}),
    });
  }
  return out;
}

/** Each played bar's written bar of the piece for the section `firstBar` to `lastBar` as the screen plays it (repeats unrolled, rule 9). */
export function sectionWrittenBars(piece: Chart, firstBar: number, lastBar: number): number[] {
  const section = firstBar === 0 && lastBar === piece.bars.length - 1 ? piece : sliceChart(piece, firstBar, lastBar);
  return unrollRepeats(section).writtenBar.map((b) => b + firstBar);
}

/**
 * The section of a lap (ft_1_35 rule 6): bars `firstBar` to `lastBar` and the first step of the bar after them (the landing
 * note, so every note of the section has a gap judged), or the bars alone at the piece's end or before a bar with no note.
 */
export function lapSection(piece: Chart, firstBar: number, lastBar: number): Chart {
  if (lastBar + 1 >= piece.bars.length) return sliceChart(piece, firstBar, lastBar);
  const section = sliceChart(piece, firstBar, lastBar + 1);
  const landingBar = lastBar + 1 - firstBar;
  const step = buildSteps(section).find((s) => s.bar === landingBar);
  if (!step) return sliceChart(piece, firstBar, lastBar);
  const after = (tick: number) => tick > step.tick;
  // the landing note ends the section: a tie out of it has nothing to go on to
  const notes = section.notes.filter((n) => n.bar !== landingBar || n.tick === step.tick).map((n) => (n.bar === landingBar && n.tieNext ? { ...n, tieNext: false } : n));
  return chartSchema.parse({
    ...section,
    id: `${section.id}#landing`,
    notes,
    rests: section.rests.filter((r) => r.bar !== landingBar || !after(r.tick)),
    ...(section.slurs ? { slurs: section.slurs.filter((s) => !after(s.endTick)) } : {}),
    ...(section.graces ? { graces: section.graces.filter((g) => !after(g.tick)) } : {}),
    ...(section.ornaments ? { ornaments: section.ornaments.filter((o) => !after(o.tick)) } : {}),
    ...(section.tuplets ? { tuplets: section.tuplets.filter((t) => t.endTick <= step.tick) } : {}),
    ...(section.repeats ? { repeats: section.repeats.filter((r) => (r.endings?.second.endBar ?? r.endBar) < landingBar) } : {}),
  });
}
