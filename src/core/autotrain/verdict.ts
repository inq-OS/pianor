import { buildSteps } from '../judge/steps';
import { chartSchema, sliceChart, unrollRepeats, type Chart } from '../chart';
import { bandOf, pulseBars, writtenBeatMs, type PulseBar, type PulseNote, type PulseRun } from '../learn/pulse';
import type { Medal } from '../learn/progress';
import type { AutotrainRules } from './rules';

/**
 * A bar's verdict in the Tempo layer (ft_1_35 rule 4), a pure function of Pulse's bar (`pulseBars`, each late or early note counted once: `offSteps`) and the tempo it was played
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

const inTime = (band: PulseNote['band']): boolean => band === 'gold' || band === 'silver' || band === 'bronze';

/** The bar's own pace is at tempo: no slower than `slowBy` below and no faster than `rushBy` above the pass tempo (rule 4). */
const atTempo = (paceBpm: number | null, passBpm: number, rules: Pick<AutotrainRules, 'slowBy' | 'rushBy'>): boolean =>
  paceBpm === null || (paceBpm <= passBpm * (1 + rules.rushBy) + 1e-9 && paceBpm >= passBpm * (1 - rules.slowBy) - 1e-9);

/**
 * The notes off the beat, each mistake once (rule 9): out of Pulse's bronze band, or a stop. A run is judged by its gaps, so one
 * note late with the next back on the click makes two gaps out, one too long and one too short; the second note stands where
 * the click has it and is right: `back` holds those. The final pass's clock follows the student, so a late note moves it: the
 * notes after one are also held against the pace from before it, until one is in time again. `read` is the run with that taken
 * in, as the bars are judged: the notes back in their band, and the note between put where the click had it (its own band stays
 * out), so one late note makes neither its bar slow nor the next one fast.
 */
export function offSteps(chart: Chart, notes: readonly PulseNote[]): { off: Set<number>; back: Set<number>; read: PulseNote[] } {
  const off = new Set<number>(), back = new Set<number>();
  const read = notes.map((n) => ({ ...n }));
  // the notes away from their place since the last one on it, each by how much (ms), and the pace from before them (ms a written ms)
  let away: { at: number; ms: number }[] = [];
  let pace: number | null = null;
  // the last note in time, by how much it was off its place (ms) and the pace it was judged at
  let prior: { ms: number; pace: number } | null = null;
  notes.forEach((n, k) => {
    const played = k === 0 ? 0 : n.timeMs - notes[k - 1]!.timeMs;
    const beat = writtenBeatMs(chart, n.tick);
    /** The pace the note was judged at. */
    const own = () => played / (n.writtenMs + n.deviation! * beat);
    if (n.band !== 'out') {
      if (n.band === 'stop') off.add(n.step);
      away = [];
      pace = null;
      prior = k > 0 && inTime(n.band) && n.deviation !== null ? { ms: n.deviation * beat * own(), pace: own() } : null;
      return;
    }
    // a note in time but a little late moves a following clock too: the next one, back in its place, is right
    if (pace === null && prior !== null) {
      const place = prior.ms + played - n.writtenMs * prior.pace, band = bandOf(place / (beat * prior.pace), beat * prior.pace);
      if (band !== 'out') {
        back.add(n.step);
        read[k]!.band = band;
        prior = { ms: place, pace: prior.pace };
        return;
      }
    }
    prior = null;
    pace ??= own();
    const gap = played - n.writtenMs * pace;
    const band = (ms: number) => bandOf(ms / (beat * pace!), beat * pace!);
    const place = (away.at(-1)?.ms ?? 0) + gap;
    const returned = band(place) !== 'out';
    // staying late is a new place to count from: a note in time after a late one is right too
    const best = returned ? band(place) : band(gap);
    if (best === 'out') off.add(n.step);
    else {
      back.add(n.step);
      read[k]!.band = best;
    }
    if (returned) {
      for (const { at, ms } of away) read[at]!.timeMs -= ms;
      away = [];
    } else away.push({ at: k, ms: place });
  });
  // a pass still going: the last note is off, and only the next one tells whether the tempo went with it
  const [only, second] = away;
  if (only && !second && only.at === notes.length - 1) read[only.at]!.timeMs -= only.ms;
  return { off, back, read };
}

/** The gaps in time of the bars `bars` alone, their length as written and as played (ms); null with none. */
function gapsInTime(notes: readonly PulseNote[], ...bars: number[]): { written: number; played: number } | null {
  let written = 0, played = 0;
  notes.forEach((n, k) => {
    if (k === 0 || !bars.includes(n.bar) || n.writtenMs <= 0 || !inTime(n.band)) return;
    written += n.writtenMs;
    played += n.timeMs - notes[k - 1]!.timeMs;
  });
  return played > 0 ? { written, played } : null;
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
  const { off, back, read } = offSteps(chart, run.notes);
  const bars = pulseBars(chart, read, new Set(run.wrongSteps.map((w) => w.bar)));
  const out: PlayedBar[] = [];
  for (let bar = 0; bar <= last; bar++) {
    const b = bars[bar] ?? null;
    const notes = run.notes.filter((n) => n.bar === bar);
    // a bar is off the beat as a whole when it was played at another pace, not when one pause made it long (rule 9), nor when one
    // note in time at its edge gave the next or the last bar its share: then the two bars together are at tempo
    const bpm = chart.tempoMap[0]!.bpm;
    const own = gapsInTime(read, bar);
    const fits = (gaps: { written: number; played: number }) => atTempo((bpm * gaps.written) / gaps.played, passBpm, rules);
    const oneShare = (gaps: { written: number; played: number }) => {
      const beat = (writtenBeatMs(chart, chart.bars[bar]!.startTick) * bpm) / passBpm;
      return bandOf((gaps.played - (gaps.written * bpm) / passBpm) / beat, beat) !== 'out';
    };
    const atEdge = own !== null && oneShare(own) && [bar - 1, bar + 1].some((next) => gapsInTime(read, next) !== null && fits(gapsInTime(read, bar, next)!));
    const otherPace = own === null || !(fits(own) || atEdge);
    const slow = !atTempo(b?.paceBpm ?? null, passBpm, rules) && own !== null && otherPace;
    const returned = slow ? [] : notes.filter((n) => back.has(n.step)).map((n) => n.step);
    out.push({
      bar: writtenBar[bar] ?? bar, verdict: b ? tempoVerdict(otherPace ? b : { ...b, paceBpm: null }, passBpm, rules) : null, medal: b?.medal ?? null, done: run.complete || awaitedBar === null || bar < awaitedBar,
      notes: notes.length, wrongNotes: run.wrongSteps.filter((w) => w.bar === bar).length,
      offNotes: slow ? notes.length : notes.filter((n) => off.has(n.step)).length, stopped: b?.stopped ?? false,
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
