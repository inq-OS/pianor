import { z } from 'zod';
import type { DayString } from '../contracts';
import { gapsPace, heardMs, meterAt, nearerGapMs, pulseTicks, sliceChart, tickToMs, type Chart } from '../chart';
import { unrollRepeats } from '../chart/repeats';
import { theilSen } from '../curriculum/evaluate';
import { buildSteps } from '../judge/steps';
import { followRate, weighedGain, DEFAULT_FOLLOW_RULES } from '../judge/timing';
import type { JudgeEvent } from '../judge/types';
import { slipLines } from './accuracy';
import { isLongStep, LEARN_RULES, learnPlan, learnUnits, type LearnStep } from './plan';
import type { GateNumber, LayerStatus } from './pieceMap';
import type { ChunkNote, LearnProgress, Medal } from './progress';
import { pulseLoopSchema, unevenRunsSchema, withoutPulseLoop, type PulseLoop, type UnevenRuns } from './pulseLoop';
import { baselineBpm, TEMPO_RULES } from './tempo';

/**
 * Learn's second layer, Pulse (ft_1_64, d369): the learned piece played in time at a pace the student chooses. Pure.
 *
 * A run is played in Wait mode, so a wrong key is waited for; its keys are measured against the Pulse clock, the following
 * clock of core_01 rule 20 run over the student's own keys: each step puts it on its first press, and its beat leans toward
 * the pace just played. It locks on first (`PULSE_FOLLOW`: a large gain inside a wide band around the pace it starts at), then
 * holds (`DEFAULT_FOLLOW_RULES` around the pace it locked onto). Each note's deviation is the gap since the step before it
 * less its written length at the clock's beat, in shares of the meter's beat (d332), so a constant delay of the keyboard
 * cancels. `AX-3 provisional:` the pace locked onto is the middle (median) of the lock-on's paces, inside `lockBand`, and the
 * notes of the lock-on are judged against it once it is known; the gain only moves the beat lane's wave during the lock-on.
 *
 * Imports from `progress.ts` are types only: that module keeps this layer's progress in its schema.
 */

/**
 * `AX-3 provisional` (ft_1_64 rule 16), tunables of the System config page: a note within `bandGold` of a beat is gold,
 * `bandSilver` silver, `bandBronze` bronze and in time, or within `floorMs` whatever the beat (the keyboard's jitter), and for
 * bronze within `floorBronzeMs` (on a quick beat two hands 30 ms apart, each key 15 ms off, are that far out and still in time); a run
 * counts with its tempo changed less than `driftMax` from start to end, or by less than `driftNoise` times what the
 * unevenness of its notes makes of itself; the whole piece counts `wholeRuns` times; the click
 * helps after `helpAfter` runs of a step that did not count; a step met inside Notes gives way for the day after `chunkTries`
 * runs in a row that did not count (rule 17), and at 0 Pulse comes only after the whole of Notes; `longOff` of a long run's
 * notes may be off the beat where the silver line allows fewer (rule 8).
 */
export const PULSE_RULES = { bandGold: 0.1, bandSilver: 0.15, bandBronze: 0.2, floorMs: 30, floorBronzeMs: 60, driftMax: 0.1, driftNoise: 2, wholeRuns: 2, helpAfter: 3, chunkTries: 6, longOff: 0.05 };

/**
 * The clock's lock-on (`AX-3 provisional`, ft_1_64 rule 4): for the run's first `lockBars` bars, and its first `lockGaps`
 * gaps at least (so a first bar of one long note still locks), it takes `lockGain` of each difference to the pace just played
 * and may leave the pace it started at by `lockBand` either way.
 */
export const PULSE_FOLLOW = { lockGain: 0.6, lockBand: 0.5, lockBars: 1, lockGaps: 3 };

/** The most Pulse runs kept per piece, oldest out first (`AX-3 provisional`, as Notes' `MAX_LEARN_TESTS`). */
export const MAX_PULSE_TESTS = 60;

/** How a note met the beat: a medal's band, beyond bronze (`out`), or a stop of `TEMPO_RULES.haltFactor` times its length. */
export type PulseBand = Medal | 'out' | 'stop';

/** One step played: its deviation (shares of a beat, above 0 late) and band; null for a note not judged (rule 5). */
export interface PulseNote {
  step: number;
  tick: number;
  bar: number;
  timeMs: number;
  /** The gap up to it as written at the chart's tempo (ms), in a swing piece the place it was played nearer to; 0 when not judged. */
  writtenMs: number;
  deviation: number | null;
  /** `pending`: in the lock-on, judged once the clock has locked on. */
  band: PulseBand | 'pending' | null;
}

/** A bar of a run (ft_1_64 rule 6): even, and if so in the medal of the band its notes met. */
export interface PulseBar {
  even: boolean;
  /** A wrong key was played in the bar (told apart from a bar lost to the beat, ft_1_64 rule 12). */
  wrong: boolean;
  medal: Medal | null;
  /** A stop was made in the bar (a gap of `TEMPO_RULES.haltFactor` times its length), as the Autotrainer's struggle reads it (ft_1_35 rule 8). */
  stopped: boolean;
  /**
   * The bar's own pace (ft_1_35 rule 4): its played gaps against their written lengths, as quarter notes a minute at the chart's
   * first tempo mark; a stop and a gap under a fermata left out. null with no such gap.
   */
  paceBpm: number | null;
}

/** How a run's clock runs: by default it locks on and follows (rule 4); `fixedBpm` fixes it at that pace, as under a click (ft_1_35 rule 4). */
export interface PulseOptions {
  fixedBpm?: number;
}

export interface PulseRun {
  notes: PulseNote[];
  /** Per bar of the chart played; null for a bar with nothing judged (nothing to play in it, or a run of one note). */
  bars: (PulseBar | null)[];
  /** How often each written bar was played, when a repeat played some twice (`pulseRunAsWritten`). */
  plays?: readonly number[];
  /** Every step was played. */
  complete: boolean;
  /** Every note was right the first time. */
  clean: boolean;
  /** Each step with a wrong key played at it, once, with its bar (the Tempo layer's final pass counts them, ft_1_35 rule 5). */
  wrongSteps: readonly { step: number; bar: number }[];
  /** The tempo's change from the run's first gap to its last (Theil-Sen, as `RunTempo.drift`): above 0 the student sped up. */
  drift: number;
  /** The tempo truly changed (rule 8): by `driftMax` or more, and by more than the unevenness of the playing makes of itself. */
  drifted: boolean;
  /** The root mean square of the judged deviations, shares of a beat. */
  spread: number;
  /** Stops in the run; the wait for a right key after a wrong one is the wrong key's (rule 7), no stop. */
  stops: number;
  /** The long waits for a right key after a wrong one: no stops of the beat, kept for the statistics. */
  searches: number;
  /** A quarter note on the clock at the last note (ms), for the beat lane's wave; null before it has a pace. */
  quarterMs: number | null;
  /** The student's pace, quarter notes a minute at the piece's first tempo mark (as `RunTempo.bpm`); null with no gap. */
  bpm: number | null;
  /** The run counts at any step (rule 8): complete, clean, every bar even and not `drifted`; a long step's counts by `pulseByLine` too. */
  counts: boolean;
  /** The tightest band every note met, when the run counts. */
  medal: Medal | null;
}

const RANK: Record<Medal, number> = { bronze: 0, silver: 1, gold: 2 };
const lowest = (medals: readonly Medal[]): Medal => medals.reduce((a, b) => (RANK[b] < RANK[a] ? b : a), 'gold');
const better = (a: Medal | null | undefined, b: Medal): Medal => (a && RANK[a] >= RANK[b] ? a : b);
const isMedal = (band: PulseNote['band']): band is Medal => band === 'gold' || band === 'silver' || band === 'bronze';
const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
};

/**
 * The middle of `values` by weight: a long gap played weighs as much as the short gaps it spans, since the keyboard's jitter
 * is a smaller share of it; one hesitation still neither moves it far nor hides.
 */
const weightedMedian = (values: readonly { value: number; weight: number }[]): number => {
  const sorted = [...values].sort((a, b) => a.value - b.value);
  const half = sorted.reduce((sum, v) => sum + v.weight, 0) / 2;
  let sum = 0;
  for (let i = 0; i < sorted.length; i++) {
    sum += sorted[i]!.weight;
    if (sum > half) return sorted[i]!.value;
    if (sum === half && i + 1 < sorted.length) return (sorted[i]!.value + sorted[i + 1]!.value) / 2;
  }
  return sorted.at(-1)!.value;
};

/** The band of a deviation of `deviation` beats at a beat of `beatMs` (rule 5): the tightest it meets, the floors in ms the least. */
export function bandOf(deviation: number, beatMs: number): Medal | 'out' {
  const ms = Math.abs(deviation) * beatMs;
  const within = (share: number, floorMs = PULSE_RULES.floorMs) => ms <= Math.max(share * beatMs, floorMs) + 1e-9;
  if (within(PULSE_RULES.bandGold)) return 'gold';
  if (within(PULSE_RULES.bandSilver)) return 'silver';
  return within(PULSE_RULES.bandBronze, PULSE_RULES.floorBronzeMs) ? 'bronze' : 'out';
}

/** The written time (ms) from one note to the next at the chart's tempo: as heard (swung in a swing piece) and as written (even). */
interface WrittenGap {
  heard: number;
  even: number;
}

function writtenGap(chart: Chart, a: PulseNote, b: PulseNote): WrittenGap {
  return { heard: heardMs(chart, b.tick) - heardMs(chart, a.tick), even: tickToMs(chart.tempoMap, b.tick, chart.ppq) - tickToMs(chart.tempoMap, a.tick, chart.ppq) };
}

/** The place of a swing piece's gap nearer to what was played (core_09.AC80), `pace` being the student's played ms per written ms. */
const nearerAt = (gap: WrittenGap, played: number, pace: number): number => nearerGapMs(gap.heard, gap.even, played / pace);

/** The written beat (ms) at `tick`: the meter's pulse there (d332) at the chart's tempo. */
export function writtenBeatMs(chart: Chart, tick: number): number {
  const pulse = pulseTicks(meterAt(chart.meterMap, tick), chart.ppq);
  return tickToMs(chart.tempoMap, tick + pulse, chart.ppq) - tickToMs(chart.tempoMap, tick, chart.ppq);
}

/** A gap judged in the lock-on, waiting for the pace the clock locks onto. */
interface Pending {
  note: PulseNote;
  played: number;
  written: number;
  beat: number;
  gap: WrittenGap;
  /** Its entry in `PulseClock.paces`; none for the gap up to a wrong key. */
  pace: { x: number; pace: number } | null;
}

/**
 * A Pulse run from the judge's events (`chart` the chart played, in Wait mode); `startBpm` the pace the clock starts at
 * (`pulseStartBpm`), or null: the first gap played sets it. Read again after every event, it gives the run so far. With
 * `fixedBpm` (the Autotrainer's click, ft_1_35 rule 4) the clock neither locks on nor follows: every note is judged against
 * that pace's beat.
 */
export function pulseRun(chart: Chart, events: readonly JudgeEvent[], startBpm: number | null, options: PulseOptions = {}): PulseRun {
  const steps = buildSteps(chart);
  const { times, wrongBars, wrongSteps } = stepTimes(chart, events);
  const notes: PulseNote[] = [...times].sort(([a], [b]) => a - b)
    .map(([index, timeMs]) => ({ step: index, tick: steps[index]!.tick, bar: steps[index]!.bar, timeMs, writtenMs: 0, deviation: null, band: null }));
  const complete = steps.length > 0 && times.size === steps.length;
  const clock = new PulseClock(chart, options.fixedBpm ?? startBpm, notes[0]?.bar ?? 0, options.fixedBpm !== undefined);
  for (let k = 1; k < notes.length; k++) {
    // a gap under a fermata is the student's to hold: not judged, not followed
    if (underFermata(chart, steps[notes[k - 1]!.step]!)) continue;
    clock.gap(notes[k - 1]!, notes[k]!, k, wrongSteps.has(notes[k]!.step));
  }
  // a run played to its end judges its lock-on against the pace it reached
  if (complete) clock.finish();
  const wrong = [...wrongSteps].map(([step, bar]) => ({ step, bar })).sort((a, b) => a.step - b.step);
  return summary(chart, notes, pulseBars(chart, notes, wrongBars), { complete, clean: wrongBars.size === 0, wrongSteps: wrong, paces: clock.paces, earlySearches: clock.earlySearches(), quarterMs: clock.quarterMs(notes.at(-1)) });
}

const underFermata = (chart: Chart, step: ReturnType<typeof buildSteps>[number]): boolean => [...step.noteIndices, ...step.tiedNoteIndices].some((i) => chart.notes[i]!.articulations?.includes('fermata'));

/**
 * Each step's time from the judge's events: the middle of each hand's first right key, so two hands a little apart do not
 * make every change between a one-hand step and a two-hand step uneven; and the bars with a wrong key.
 */
function stepTimes(chart: Chart, events: readonly JudgeEvent[]): { times: Map<number, number>; wrongBars: Set<number>; wrongSteps: Map<number, number> } {
  const handOf = new Map(chart.tracks.map((t) => [t.id, t.hand ?? 'RH']));
  const firstByHand = new Map<number, Map<string, number>>();
  const wrongBars = new Set<number>();
  const wrongSteps = new Map<number, number>();
  for (const e of events) {
    if (e.type !== 'NoteJudged') continue;
    if (e.verdict === 'wrong') {
      wrongBars.add(e.bar);
      if (!wrongSteps.has(e.stepIndex)) wrongSteps.set(e.stepIndex, e.bar);
      continue;
    }
    const hands = firstByHand.get(e.stepIndex) ?? new Map<string, number>();
    const hand = handOf.get(chart.notes[e.noteIndex]!.track) ?? 'RH';
    if (!hands.has(hand)) hands.set(hand, e.timeMs);
    firstByHand.set(e.stepIndex, hands);
  }
  const times = new Map([...firstByHand].map(([step, hands]) => [step, [...hands.values()].reduce((a, b) => a + b, 0) / hands.size]));
  return { times, wrongBars, wrongSteps };
}

/**
 * A run of bars with a repeat, played out bar after bar, read by the bars as written: `writtenBar` is the written bar of each
 * bar played (`unrollRepeats`). A bar played twice is even only when both plays were, in the lower medal, so each bar paints
 * its own unit and is marked where it stands.
 */
export function pulseRunAsWritten(run: PulseRun, writtenBar: readonly number[]): PulseRun {
  if (writtenBar.every((bar, i) => bar === i)) return run;
  const bars: (PulseBar | null)[] = Array.from({ length: Math.max(...writtenBar) + 1 }, () => null);
  run.bars.forEach((b, i) => {
    const at = writtenBar[i]!, known = bars[at];
    bars[at] = !b || !known ? b ?? known ?? null : {
      even: known.even && b.even, wrong: known.wrong || b.wrong, stopped: known.stopped || b.stopped,
      medal: known.medal && b.medal ? lowest([known.medal, b.medal]) : null,
      paceBpm: known.paceBpm !== null && b.paceBpm !== null ? (known.paceBpm + b.paceBpm) / 2 : known.paceBpm ?? b.paceBpm,
    };
  });
  return {
    ...run, bars, plays: bars.map((_, bar) => Math.max(1, writtenBar.filter((b) => b === bar).length)), notes: run.notes.map((n) => ({ ...n, bar: writtenBar[n.bar]! })),
    wrongSteps: run.wrongSteps.map((w) => ({ ...w, bar: writtenBar[w.bar]! })),
  };
}

/** The middle of these gaps' paces (played ms per written ms), each weighed by its written length and a swing gap read as it was played. */
function lockPace(gaps: readonly Pending[]): number {
  const pace = gapsPace(gaps.map((p) => ({ played: p.played, ...p.gap })));
  return 1 / weightedMedian(gaps.map((p) => {
    const written = nearerAt(p.gap, p.played, pace);
    return { value: written / p.played, weight: written };
  }));
}

/** How many of these gaps are in time at `pace`. */
const fitting = (gaps: readonly Pending[], pace: number): number => gaps.filter((p) => isMedal(bandOf((p.played - nearerAt(p.gap, p.played, pace) * pace) / (p.beat * pace), p.beat * pace))).length;

/** The Pulse clock over one run's gaps (rule 4): it locks on, then holds, and judges each gap as it comes. */
class PulseClock {
  /** Played ms per written ms at the pace it started at; null until it has one. */
  private scale: number | null;
  /** Its speed against that pace (1: as it started). */
  private rate = 1;
  private locked: number | null = null;
  private lockGaps = 0;
  private readonly pending: Pending[] = [];
  /** Its start pace is the first gap played: a guess, which a stop to think in that gap makes far too slow. */
  private guessed = false;
  /** Gaps of the lock-on that are stops at the guess. Most of them, and it is the guess that is wrong: a first gap far too short. */
  private doubted: Pending[] = [];
  /** The waits for a right key before the clock had a pace, by which each is told a search or not. */
  private readonly early: { played: number; written: number }[] = [];
  /** Each gap followed: played ms per written ms. */
  readonly paces: { x: number; pace: number }[] = [];

  constructor(private readonly chart: Chart, startBpm: number | null, private readonly firstBar: number, private readonly fixed = false) {
    this.scale = startBpm !== null && startBpm > 0 ? chart.tempoMap[0]!.bpm / startBpm : null;
    // a fixed clock is locked on from its first note at the pace it was given
    if (fixed && this.scale !== null) this.locked = 1;
  }

  /** Judges the gap from `a` to `b` and follows it; the gap up to a step with a wrong key (`slipped`), where the clock waited, is judged but not followed. */
  gap(a: PulseNote, b: PulseNote, k: number, slipped = false): void {
    const { chart } = this;
    const played = b.timeMs - a.timeMs;
    const gap = writtenGap(chart, a, b);
    const written = nearerAt(gap, played, this.pace());
    if (!(played > 0) || !(written > 0)) return;
    b.writtenMs = written;
    // the wait for a right key is no pace to start at: with none yet, the gap waits unjudged
    if (slipped && this.scale === null) {
      this.early.push({ played, written });
      return;
    }
    if (this.scale === null) [this.scale, this.guessed] = [played / written, true];
    const scale = this.scale;
    const beat = writtenBeatMs(chart, b.tick);
    const expected = (written * scale) / this.rate;
    const pace = slipped ? null : { x: k, pace: played / written };
    const p: Pending = { note: b, played, written, beat, gap, pace };
    if (played >= TEMPO_RULES.haltFactor * expected) {
      // no stop is told against a guess: the lock tells
      if (this.guessed && this.locked === null) {
        b.band = 'pending';
        this.doubt(p);
        return;
      }
      b.deviation = (played - expected) / ((beat * scale) / this.rate);
      b.band = 'stop';
      return;
    }
    if (pace) this.paces.push(pace);
    if (this.fixed) {
      this.judge(p, 1);
      return;
    }
    const speed = (scale * written) / played;
    if (this.locked === null && b.bar >= this.firstBar + PULSE_FOLLOW.lockBars && this.lockGaps >= PULSE_FOLLOW.lockGaps && !this.guessed) this.finish();
    if (this.locked === null) {
      this.pending.push(p);
      b.band = 'pending';
      if (slipped) return;
      this.rate = followRate(this.rate, speed, { gain: PULSE_FOLLOW.lockGain, band: PULSE_FOLLOW.lockBand });
      this.lockGaps += 1;
      if (this.guessed && b.bar >= this.firstBar + PULSE_FOLLOW.lockBars && this.agreed()) this.finish();
      return;
    }
    this.judge(p, this.rate);
    if (!slipped) this.rate = this.locked * followRate(this.rate / this.locked, speed / this.locked, weighedGain(DEFAULT_FOLLOW_RULES, written, beat));
  }

  /** A stop at a guessed pace: once most gaps are, at least as many as a lock takes, the clock locks on. */
  private doubt(p: Pending): void {
    this.doubted.push(p);
    const paced = this.doubted.filter((d) => d.pace !== null).length;
    if (paced >= PULSE_FOLLOW.lockGaps && paced > this.lockGaps && this.agreed()) this.finish();
  }

  /** From a guessed start: whether most of the gaps, more than a lock takes, are in time at one pace, or there are so many that they never will be. */
  private agreed(): boolean {
    const paced = [...this.pending, ...this.doubted].filter((p) => p.pace !== null);
    return paced.length > PULSE_FOLLOW.lockGaps && (paced.length >= 3 * PULSE_FOLLOW.lockGaps || 2 * fitting(paced, lockPace(paced)) > paced.length);
  }

  /** The student's pace on the clock, played ms per written ms; 1 before it has one. */
  private pace(): number {
    return (this.scale ?? 1) / this.rate;
  }

  /**
   * Locked on: the clock holds the middle of the lock-on's paces, each weighed by its written length, so one hesitation in it
   * neither moves it nor hides. Whether a swing piece's notes came swung or even is read again first, now that the pace is known.
   */
  finish(): void {
    if (this.locked !== null || this.lockGaps === 0) return;
    const followed = this.pending.filter((p) => p.pace !== null);
    // the doubted gaps are heard too where a pace found with them fits more of the gaps than one found without
    const all = [...this.pending.splice(0), ...this.doubted.splice(0)].sort((a, b) => a.note.step - b.note.step);
    const paced = all.filter((p) => p.pace !== null);
    const [without, withAll] = [lockPace(followed), lockPace(paced)];
    const pace = fitting(paced, withAll) > fitting(paced, without) ? withAll : without;
    for (const p of all) {
      p.written = p.note.writtenMs = nearerAt(p.gap, p.played, pace);
      if (p.pace) p.pace.pace = p.played / p.written;
    }
    this.paces.push(...paced.filter((p) => !followed.includes(p)).map((p) => p.pace!));
    this.paces.sort((a, b) => a.x - b.x);
    // the band holds it near a pace the player is known by, not near a guess
    const speed = this.scale! / pace;
    this.rate = this.guessed ? speed : Math.min(1 + PULSE_FOLLOW.lockBand, Math.max(1 - PULSE_FOLLOW.lockBand, speed));
    this.locked = this.rate;
    for (const p of all) this.judge(p, this.rate);
  }

  private judge(p: Pending, rate: number): void {
    const beat = (p.beat * this.scale!) / rate;
    p.note.deviation = (p.played - (p.written * this.scale!) / rate) / beat;
    p.note.band = bandOf(p.note.deviation, beat);
    // only now that the pace is known does a gap of the lock-on show as a stop
    if (p.played >= (TEMPO_RULES.haltFactor * p.written * this.scale!) / rate) {
      p.note.band = 'stop';
      if (p.pace && this.paces.includes(p.pace)) this.paces.splice(this.paces.indexOf(p.pace), 1);
    }
  }

  /** The waits before the first pace that were as long as a stop at it; every one of them in a run that never had a pace. */
  earlySearches(): number {
    return this.early.filter(({ played, written }) => this.scale === null || played >= TEMPO_RULES.haltFactor * written * this.pace()).length;
  }

  /** A quarter note on the clock at `note` (ms), or null before it has a pace. */
  quarterMs(note: PulseNote | undefined): number | null {
    if (this.scale === null || !note) return null;
    const { tempoMap, ppq } = this.chart;
    return ((tickToMs(tempoMap, note.tick + ppq, ppq) - tickToMs(tempoMap, note.tick, ppq)) * this.scale) / this.rate;
  }
}

/**
 * How far off the slope of a trend through a run's paces may lie by the unevenness of its notes alone (its standard error, the
 * scatter around the trend, by its middle: a hesitation does not hide a change). Over a dozen notes somebody who plays evenly, but as unevenly as a child does,
 * seems to speed up or slow down by a tenth in every fourth run.
 */
function noiseOf(paces: readonly { x: number; pace: number }[], trend: { slope: number; intercept: number }): number {
  if (paces.length < 3) return 0;
  const middle = paces.reduce((sum, p) => sum + p.x, 0) / paces.length, wide = Math.sqrt(paces.reduce((sum, p) => sum + (p.x - middle) ** 2, 0));
  const off = paces.map((p) => Math.abs(Math.log(p.pace) - trend.intercept - trend.slope * p.x));
  // as the standard deviation of a normal spread
  const scatter = 1.4826 * median(off);
  return (scatter * Math.sqrt(paces.length / (paces.length - 2))) / wide;
}

/** The run's verdict from its notes and bars (rule 8). */
function summary(chart: Chart, notes: PulseNote[], bars: (PulseBar | null)[], run: { complete: boolean; clean: boolean; wrongSteps: PulseRun['wrongSteps']; paces: readonly { x: number; pace: number }[]; earlySearches: number; quarterMs: number | null }): PulseRun {
  const { paces } = run;
  const judged = notes.filter((n) => isMedal(n.band) || n.band === 'out');
  const trend = theilSen(paces.map(({ x, pace }) => ({ x, y: Math.log(pace) })));
  const span = paces.length > 1 ? paces[paces.length - 1]!.x - paces[0]!.x : 0;
  const raw = trend ? Math.exp(-trend.slope * span) - 1 : 0;
  const drift = Number.isFinite(raw) ? raw : 0;
  const drifted = Math.abs(drift) >= PULSE_RULES.driftMax && trend !== null && Math.abs(trend.slope * span) > PULSE_RULES.driftNoise * noiseOf(paces, trend) * span;
  const slipped = new Set(run.wrongSteps.map((w) => w.step));
  const counts = run.complete && run.clean && bars.some((b) => b !== null) && bars.every((b) => b === null || b.even) && !drifted;
  return {
    notes, bars, complete: run.complete, clean: run.clean, wrongSteps: run.wrongSteps, drift, drifted,
    spread: judged.length === 0 ? 0 : Math.sqrt(judged.reduce((sum, n) => sum + n.deviation! ** 2, 0) / judged.length),
    stops: notes.filter((n) => n.band === 'stop' && !slipped.has(n.step)).length,
    searches: notes.filter((n) => n.band === 'stop' && slipped.has(n.step)).length + run.earlySearches,
    quarterMs: run.quarterMs,
    bpm: paces.length === 0 ? null : Math.max(1, Math.round(chart.tempoMap[0]!.bpm / median(paces.map((p) => p.pace)))),
    counts, medal: counts ? lowest(judged.map((n) => n.band as Medal)) : null,
  };
}

/**
 * The bars of a run (rule 6), one pure verdict the Autotrainer (ft_1_35) can reuse: a note judged counts for its own bar, and
 * a bar with no judged note of its own takes the gap that runs through it (a first bar of one long note, a bar of rests). A
 * bar is even when every note counted for it is in time (a medal's band), none stopped and no wrong key was played in it.
 */
export function pulseBars(chart: Chart, notes: readonly PulseNote[], wrongBars: ReadonlySet<number>): (PulseBar | null)[] {
  /** What counts for a bar: a judged note's band, and its gap played and as written for the pace (none for a stop). */
  type Counted = { band: PulseNote['band']; played: number; written: number };
  const counted: Counted[][] = chart.bars.map(() => []);
  const gapOf = (k: number): Counted => {
    const n = notes[k]!;
    const played = n.timeMs - notes[k - 1]!.timeMs;
    return { band: n.band, played, written: n.band === 'stop' ? 0 : n.writtenMs };
  };
  notes.forEach((n, k) => {
    if (k > 0 && n.band !== null) counted[n.bar]!.push(gapOf(k));
  });
  notes.forEach((n, k) => {
    if (k === 0 || n.band === null) return;
    for (let bar = notes[k - 1]!.bar; bar < n.bar; bar++) if (counted[bar]!.length === 0) counted[bar]!.push(gapOf(k));
  });
  const bpm = chart.tempoMap[0]!.bpm;
  return counted.map((list, bar) => {
    if (list.length === 0) return null;
    const bands = list.map((c) => c.band);
    const even = bands.every(isMedal) && !wrongBars.has(bar);
    const paced = list.filter((c) => c.written > 0 && c.played > 0);
    const written = paced.reduce((sum, c) => sum + c.written, 0);
    const played = paced.reduce((sum, c) => sum + c.played, 0);
    return {
      even, wrong: wrongBars.has(bar), medal: even ? lowest(bands.filter(isMedal)) : null, stopped: bands.includes('stop'),
      paceBpm: paced.length === 0 ? null : (bpm * written) / played,
    };
  });
}

/** Whether a step has a gap to judge: one note alone (a last bar of one long note) has no beat to hear, so no run of it could count. */
function hasBeat(piece: Chart, { firstBar, lastBar }: LearnStep): boolean {
  const { chart } = unrollRepeats(sliceChart(piece, firstBar, lastBar));
  return buildSteps(chart).slice(0, -1).some((s) => !underFermata(chart, s));
}

/**
 * The Pulse steps (rule 2): Notes' plan without growing steps, both hands, the whole piece last, `wholeRuns` times. A chunk with
 * no gap to judge is no step of its own: it is played with the bars before it.
 */
export function pulsePlan(chart: Chart): LearnStep[] {
  const steps = learnPlan(chart, 1, 'together').filter((s, i, all) => s.kind !== 'grow' && (i === all.length - 1 || hasBeat(chart, s)));
  const last = steps.at(-1);
  if (!last) return [];
  // a piece of one chunk has only its whole runs
  return steps.map((s) => (s === last ? { ...s, kind: 'whole' as const, runs: PULSE_RULES.wholeRuns } : { ...s, runs: 1 }));
}

/** One Pulse run as kept (rule 13): whole numbers, the shares in percent. */
export interface PulseTest {
  day: DayString;
  step: number;
  kind: Exclude<LearnStep['kind'], 'grow'>;
  firstBar: number;
  bpm: number;
  /** The spread of the deviations, percent of a beat. */
  spread: number;
  /** The tempo's change from start to end, percent; above 0 the student sped up. */
  drift: number;
  stops: number;
  /** The long waits for a right key after a wrong one (`PulseRun.searches`); left out at none. */
  searches?: number;
  counts: boolean;
  medal?: Medal;
  /** From `firstBar` on, each bar's largest deviation in percent of a beat (0: nothing judged in it). */
  bars: number[];
  /** Played with the help click (rule 10). */
  helped?: true;
}

/** Where a piece stands in Pulse (rule 13): saved with its learning progress (`LearnProgress.pulse`), optional (d069.3). */
export interface PulseProgress {
  /** The current step of `pulsePlan`; the plan's length once the layer is won. */
  step: number;
  /** Counted runs of the current step, and their medals (the whole piece counts `wholeRuns` times, not in a row). */
  streak: number;
  streakMedals: Medal[];
  /** The last counted step is due once on this later day (rule 11). */
  recall: boolean;
  /** Runs of the current step that did not count (rule 10). */
  uneven: number;
  lastDay: DayString | null;
  /** Each unit's quarter rest by unit index (`learnUnits`), null not painted yet. */
  units: (Medal | null)[];
  /** Each chunk's rest by chunk index, null not painted yet. */
  chunks: (Medal | null)[];
  /** The piece's time signature, once won. */
  signature?: Medal;
  /** The pace of the last counted run (the clock starts there, rule 4), and its spread in percent of a beat (the gate). */
  bpm?: number;
  spread?: number;
  tests?: PulseTest[];
  /** The runs of the current step that did not count, and the loop of its hardest bars while it goes on (rule 19, `pulseLoop.ts`). */
  failed?: UnevenRuns;
  loop?: PulseLoop;
}

export const START_PULSE: PulseProgress = { step: 0, streak: 0, streakMedals: [], recall: false, uneven: 0, lastDay: null, units: [], chunks: [] };

const medalSchema = z.enum(['gold', 'silver', 'bronze']);

export const pulseProgressSchema = z.object({
  step: z.int().nonnegative(),
  streak: z.int().nonnegative(),
  streakMedals: z.array(medalSchema),
  recall: z.boolean(),
  uneven: z.int().nonnegative(),
  lastDay: z.string().min(1).nullable(),
  units: z.array(medalSchema.nullable()),
  chunks: z.array(medalSchema.nullable()),
  signature: medalSchema.exactOptional(),
  bpm: z.number().positive().exactOptional(),
  spread: z.int().nonnegative().exactOptional(),
  tests: z.array(z.object({
    day: z.string().min(1),
    step: z.int().nonnegative(),
    kind: z.enum(['confirm', 'join', 'whole']),
    firstBar: z.int().nonnegative(),
    bpm: z.number().positive(),
    spread: z.int().nonnegative(),
    drift: z.int(),
    stops: z.int().nonnegative(),
    searches: z.int().positive().exactOptional(),
    counts: z.boolean(),
    medal: medalSchema.exactOptional(),
    bars: z.array(z.int().nonnegative()),
    helped: z.literal(true).exactOptional(),
  })).exactOptional(),
  failed: unevenRunsSchema.exactOptional(),
  loop: pulseLoopSchema.exactOptional(),
});

export function pulseWon(plan: readonly LearnStep[], progress: PulseProgress): boolean {
  return plan.length > 0 && progress.step >= plan.length;
}

/** What is played next: a step, or the recall check of the last counted one; once won, the whole piece again. */
export interface PulseAt {
  kind: 'step' | 'recall';
  step: LearnStep;
  firstBar: number;
  lastBar: number;
  /** The step's hardest bars alone (rule 19): `firstBar` to `lastBar` are the loop's. */
  loop?: PulseLoop;
}

/** As in Notes, a recall of a join plays its last chunk only (`AX-3 provisional`, ft_1_32 rule 4). */
function recallStep(plan: readonly LearnStep[], index: number): LearnStep {
  const step = plan[index]!;
  if (step.kind !== 'join') return step;
  return plan.slice(0, index).reverse().find((s) => s.kind === 'confirm' && s.lastUnit === step.lastUnit) ?? step;
}

/** The run to play now (`plan` not empty). */
export function currentPulseRun(plan: readonly LearnStep[], progress: PulseProgress): PulseAt {
  const won = pulseWon(plan, progress);
  const recall = progress.recall && progress.step > 0 && !won;
  const step = recall ? recallStep(plan, progress.step - 1) : plan[Math.min(progress.step, plan.length - 1)]!;
  return { kind: recall ? 'recall' : 'step', step, firstBar: step.firstBar, lastBar: step.lastBar };
}

/** Runs kept at the step awaited now that were of other bars: the plan was another when they were played. They say nothing of this step. */
function withoutStrayRuns(plan: readonly LearnStep[], progress: PulseProgress): PulseProgress {
  const step = plan[progress.step];
  const tests = progress.tests?.filter((t) => !step || t.step !== progress.step || (t.kind === step.kind && t.firstBar === step.firstBar));
  return tests === undefined || tests.length === progress.tests?.length ? progress : { ...withoutPulseLoop(progress), tests, uneven: 0 };
}

/** The player opens the layer on `today`: on a later day than the last run the recall check is due (rule 11). */
export function pulseSitDown(plan: readonly LearnStep[], kept: PulseProgress, today: DayString): PulseProgress {
  const known = withoutStrayRuns(plan, kept);
  const later = known.lastDay !== null && today > known.lastDay;
  const progress = later ? withoutPulseLoop(known) : known;
  return later && progress.step > 0 && !pulseWon(plan, progress) ? { ...progress, recall: true } : progress;
}

/**
 * The pace the clock starts at (rule 4): the last counted Pulse run's, else the Notes baseline (`bpm` of the Notes runs), else
 * none. When the last run played was so far from it that the lock-on cannot reach it (`lockBand`), also none, and the first gap
 * played sets it: from the old pace no run at the student's pace of now would ever count, and one odd run is no pace to keep.
 */
export function pulseStartBpm(progress: PulseProgress, notesBpm: readonly number[]): number | null {
  const kept = progress.bpm ?? baselineBpm(notesBpm);
  // a run of stops only is far slower than kept; one with no gap to measure says nothing of the pace
  const last = progress.tests?.filter((test) => test.bpm !== NO_PACE || test.stops > 0).at(-1)?.bpm;
  return kept !== null && last !== undefined && Math.abs(last / kept - 1) >= PULSE_FOLLOW.lockBand ? null : kept;
}

/** The click helps the next run (rule 10): the step did not count `helpAfter` times, and the teacher has not switched it off. */
export function pulseHelpDue(progress: PulseProgress, allowed: boolean): boolean {
  return allowed && progress.uneven >= PULSE_RULES.helpAfter;
}

/** The units of a plan's piece: unit `u` is bars `bars(u)` (a pick-up goes with the first full bar). */
function unitBars(plan: readonly LearnStep[]): (unit: number) => { first: number; last: number } {
  const whole = plan.at(-1)!;
  const pickup = whole.lastBar - whole.lastUnit;
  return (u) => (u === 0 ? { first: 0, last: pickup } : { first: u + pickup, last: u + pickup });
}

/**
 * A run as the step it was of reads it (rule 8, d300): a join and the whole piece also count with wrong keys and keys off the
 * beat, each kind counted apart, when the run never stopped and its tempo held: wrong keys within the silver accuracy line,
 * notes off the beat within that line or `longOff` of the run's notes, whichever is more. Such a run is silver at most, and no
 * better than the notes that were in time.
 */
export function pulseByLine(at: Pick<PulseAt, 'kind' | 'step'>, run: PulseRun): PulseRun {
  if (run.counts || at.kind === 'recall' || !isLongStep(at.step) || !run.complete || run.stops + run.searches > 0 || run.drifted) return run;
  const allowed = slipLines(run.notes.length).silver;
  const offAllowed = Math.max(allowed, Math.floor(PULSE_RULES.longOff * run.notes.length));
  const off = run.notes.filter((n) => n.band === 'out').length;
  const inTime = run.notes.map((n) => n.band).filter(isMedal);
  return run.wrongSteps.length > allowed || off > offAllowed || inTime.length === 0 ? run : { ...run, counts: true, medal: lowest([...inTime, 'silver']) };
}

/**
 * A Pulse run of the current run (`currentPulseRun`) played to its end, its bars as written (`pulseRunAsWritten`). Every bar that was even paints its unit's quarter
 * rest or raises it (rule 9); a run that counts moves the step on, paints its chunk's rest when the step is one chunk, and
 * the time signature once the whole piece counted `wholeRuns` times; a run that does not count is asked again. `helped`: the
 * click was on, so every prize of the run is bronze at most (rule 10). `read` is how a step reads its runs, for trying another
 * rule than the game's (ft_1_71).
 */
export function afterPulseRun(plan: readonly LearnStep[], progress: PulseProgress, played: PulseRun, today: DayString, options: { helped?: boolean; read?: typeof pulseByLine } = {}): PulseProgress {
  // a run left before its end paints and counts nothing
  if (plan.length === 0 || !played.complete) return progress;
  const at = currentPulseRun(plan, progress);
  const run = (options.read ?? pulseByLine)(at, played);
  const cap = (medal: Medal): Medal => (options.helped ? 'bronze' : medal);
  const barsOf = unitBars(plan);
  const units = [...progress.units];
  for (let u = at.step.firstUnit; u <= at.step.lastUnit; u++) {
    const { first, last } = barsOf(u);
    const own = run.bars.slice(first - at.firstBar, last - at.firstBar + 1).filter((b): b is PulseBar => b !== null);
    const medal = own.length > 0 ? (own.every((b) => b.even) ? lowest(own.map((b) => b.medal!)) : null) : run.counts ? run.medal : null;
    while (units.length <= u) units.push(null);
    if (medal) units[u] = better(units[u], cap(medal));
  }
  const kept = withPulseTest({ ...progress, units, lastDay: today }, run, at, plan.indexOf(at.step), today, options.helped === true);
  if (!run.counts || !run.medal) return at.kind === 'recall' ? kept : { ...kept, uneven: progress.uneven + 1 };
  const medal = cap(run.medal);
  const chunks = [...progress.chunks];
  for (const c of chunksPaintedBy(plan, at.step)) {
    while (chunks.length <= c) chunks.push(null);
    chunks[c] = better(chunks[c], medal);
  }
  const counted: PulseProgress = { ...kept, chunks, ...(run.bpm !== null ? { bpm: run.bpm } : {}), spread: Math.round(100 * run.spread) };
  if (at.kind === 'recall') return { ...counted, recall: false };
  if (pulseWon(plan, progress)) return { ...counted, signature: better(progress.signature, medal) };
  const streakMedals = [...progress.streakMedals, medal];
  if (streakMedals.length < at.step.runs) return { ...counted, streak: streakMedals.length, streakMedals };
  const next: PulseProgress = { ...counted, step: progress.step + 1, streak: 0, streakMedals: [], uneven: 0 };
  return at.step.kind === 'whole' && progress.step + 1 >= plan.length ? { ...next, signature: better(progress.signature, lowest(streakMedals)) } : next;
}

/** The pace kept for a run with no gap to measure one from (`measuredPaces` leaves it out). */
export const NO_PACE = 1;

/** The paces measured in `tests`, in their order. */
export const measuredPaces = (tests: readonly PulseTest[]): number[] => tests.map((test) => test.bpm).filter((bpm) => bpm !== NO_PACE);

/** The chunks whose rest a counted run of `step` paints (rule 9): the chunk the step is, and those it plays that are no step of their own. */
function chunksPaintedBy(plan: readonly LearnStep[], step: LearnStep): number[] {
  const size = LEARN_RULES.chunkUnits;
  const wholeLast = plan.at(-1)!.lastUnit;
  const isChunk = (s: LearnStep, c: number) => s.firstUnit === c * size && s.lastUnit === Math.min((c + 1) * size - 1, wholeLast);
  const played = Array.from({ length: Math.floor(step.lastUnit / size) + 1 }, (_, c) => c).filter((c) => c * size >= step.firstUnit && Math.min((c + 1) * size - 1, wholeLast) <= step.lastUnit);
  return played.filter((c) => isChunk(step, c) || !plan.some((s) => isChunk(s, c)));
}

/** The progress with the run kept as a record (rule 13): every Pulse run played to its end; `step` the plan's index of the step played (a recall's own). */
function withPulseTest(progress: PulseProgress, run: PulseRun, at: PulseAt, step: number, today: DayString, helped: boolean): PulseProgress {
  const percent = (share: number) => (Number.isFinite(share) ? Math.max(-1000, Math.min(1000, Math.round(100 * share))) : 0);
  const worst = run.bars.map((_, bar) => {
    const devs = run.notes.filter((n) => n.bar === bar && n.deviation !== null).map((n) => Math.abs(n.deviation!));
    return devs.length === 0 ? 0 : percent(Math.max(...devs));
  });
  const test: PulseTest = {
    day: today, step, kind: at.step.kind as PulseTest['kind'], firstBar: at.firstBar, bpm: run.bpm ?? NO_PACE,
    spread: percent(run.spread), drift: percent(run.drift), stops: run.stops, ...(run.searches > 0 ? { searches: run.searches } : {}), counts: run.counts, ...(run.medal ? { medal: helped ? 'bronze' as const : run.medal } : {}),
    bars: worst, ...(helped ? { helped: true as const } : {}),
  };
  return { ...progress, tests: [...(progress.tests ?? []), test].slice(-MAX_PULSE_TESTS) };
}

/** The rest of a chunk of `units` units: four bars a whole rest, three a dotted half, two a half, one a quarter. */
const REST_OF_UNITS: Record<number, ChunkNote> = { 1: 'quarter', 2: 'half', 3: 'dotted-half', 4: 'whole' };

export interface PulseRewards {
  /** Each unit's quarter rest, null not yet painted. */
  units: (Medal | null)[];
  chunks: { units: number; rest: ChunkNote; medal: Medal | null }[];
  /** The piece's own time signature as the staff draws it (the chart keeps no C), with its medal once won. */
  signature: { num: number; den: number; medal: Medal | null };
}

/** What Pulse has painted on the piece (rule 9), for the prize column and the book. */
export function pulseRewards(piece: Chart, plan: readonly LearnStep[], progress: PulseProgress): PulseRewards {
  const count = learnUnits(piece).length;
  const size = LEARN_RULES.chunkUnits;
  const units = Array.from({ length: count }, (_, u) => progress.units[u] ?? null);
  const chunks = Array.from({ length: Math.ceil(count / size) }, (_, c) => {
    const n = Math.min(size, count - c * size);
    return { units: n, rest: REST_OF_UNITS[Math.max(1, Math.min(4, n))]!, medal: progress.chunks[c] ?? null };
  });
  const meter = piece.meterMap[0]!;
  return { units, chunks, signature: { num: meter.num, den: meter.den, medal: plan.length > 0 ? progress.signature ?? null : null } };
}

/**
 * Which Pulse prizes a run is for, so the column can light them (rule 9): `chunk` the chunk whose quarter rests are shown (of
 * a step over several chunks, the first with a bar still unpainted), `units` the step's bars in it (0 to 3), `chunks` the
 * chunks whose rest the run paints (the chunk the step is, or one that is no step of its own), `signature` a run of the whole piece.
 */
export interface PulseFocus {
  chunk: number;
  units: number[];
  chunks: number[];
  signature: boolean;
}

export function pulsePrizeFocus(plan: readonly LearnStep[], step: LearnStep, rewards: PulseRewards): PulseFocus {
  const size = LEARN_RULES.chunkUnits;
  const first = Math.floor(step.firstUnit / size);
  const last = Math.floor(step.lastUnit / size);
  let chunk = first;
  while (chunk < last && rewards.units.slice(chunk * size, (chunk + 1) * size).every((m) => m !== null)) chunk++;
  const units: number[] = [];
  for (let u = Math.max(step.firstUnit, chunk * size); u <= Math.min(step.lastUnit, (chunk + 1) * size - 1); u++) units.push(u - chunk * size);
  return { chunk, units, chunks: chunksPaintedBy(plan, step), signature: step.kind === 'whole' };
}

/** The Pulse gate (rule 14): won with the time signature's medal; its numbers the bars even of the piece's bars and the latest spread. */
export function pulseStatus(piece: Chart, progress: PulseProgress): LayerStatus {
  const done = progress.units.filter((m) => m !== null).length;
  const numbers: GateNumber[] = [{ kind: 'bars', done, of: learnUnits(piece).length }, ...(progress.spread === undefined ? [] : [{ kind: 'spread' as const, percent: progress.spread }])];
  return { medal: progress.signature ?? null, started: progress.lastDay !== null, numbers };
}

/**
 * A player's own evenness in Notes, to set the Pulse bands against (ft_1_64 slice 1, shown on the System config page): the
 * middle of the robust spreads of the steady measured runs over all their pieces, percent of the run's own gap (for a piece of
 * even beats, percent of a beat), and how many runs it is from; null with none.
 */
export function notesSpread(learning: readonly Pick<LearnProgress, 'tests'>[]): { percent: number; runs: number } | null {
  const spreads = learning.flatMap((p) => (p.tests ?? []).filter((t) => t.steady).map((t) => t.mad));
  return spreads.length === 0 ? null : { percent: Math.round(median(spreads)), runs: spreads.length };
}
