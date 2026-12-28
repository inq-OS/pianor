import type { Chart } from '../chart';
import type { DayString } from '../contracts';
import { MAX_PULSE_TESTS } from '../learn/pulse';
import type { GateNumber, LayerStatus } from '../learn/pieceMap';
import type { LearnProgress, Medal } from '../learn/progress';
import { baselineBpm } from '../learn/tempo';
import { passAccuracy, raiseMedal, tempoMedal } from './medal';
import { freshPass, startTempoProgress, type TempoPass, type TempoProgress, type TempoTest } from './progress';
import type { AutotrainRules } from './rules';
import { struggle, STRUGGLE_WINDOW } from './struggle';
import { buildSteps } from '../judge/steps';
import { unrollRepeats } from '../chart/repeats';
import { tallyOf, type PlayedBar, type TempoVerdict } from './verdict';

/**
 * The Autotrainer's director (ft_1_35 rules 2 to 16): pure moves from a finished run's bar verdicts to the next run. The screen
 * asks `nextTempoRun` what to play, reads `tempoStop` after each bar of a pass, and hands the run's bars to `afterTempoRun`;
 * `tempoSitDown` when the layer opens. Every state lives in the `TempoProgress`, so nothing is lost between runs.
 */

/** What the director reads besides the progress: the piece (written, repeats not unrolled), the player's rules, each bar's hardness. */
export interface TempoContext {
  piece: Chart;
  rules: AutotrainRules;
  /** Per written bar, bigger is harder for this player (`barHardness`); absent: the later bar first. */
  hardness?: readonly number[];
}

/** `AX-3 provisional`: no layer tempo starts below this percent of the written tempo. */
export const MIN_TEMPO_PERCENT = 10;

/**
 * `AX-3 provisional` (rule 3): the first pass tempo of a piece with no Pulse run, no Notes baseline and no tempo percent of its
 * own, percent of the written tempo: a modest start, never the written tempo itself; TODO(R2) in ft_1_35 (the sweep sets it).
 */
export const DEFAULT_START_PERCENT = 70;

/** The next run of the layer: which written bars, at which share, with which aids. */
export interface TempoRun {
  kind: 'pass' | 'final' | 'fix' | 'walk';
  firstBar: number;
  lastBar: number;
  /** The first step of the bar after `lastBar` is played too (`lapSection`). */
  landing: boolean;
  /** Percent of the piece's first tempo mark (the screen's tempo percent, core_04). */
  percent: number;
  /** The click sounds through the run, and one bar of it counts in. */
  click: boolean;
  countIn: boolean;
  /** Judged for time: false only for a fix's Wait lap. */
  timed: boolean;
  /** The Pulse clock fixed at the run's tempo (`pulseRun`'s `fixedBpm`), or locked on starting at it. */
  clock: 'fixed' | 'lock';
  /** The beat lane is brought in for the run (a walk); otherwise the player's own setting. */
  lane: boolean;
  /** The lap of a fix or walk, from 1, for the lap marks; 0 for a pass. */
  lap: number;
}

/** Why the director stops a pass (rules 4, 6, 8): `at` the index of the played bar it stops at. */
export type TempoStop =
  | { kind: 'fix'; bar: number; at: number }
  | { kind: 'rush'; bar: number; at: number }
  | { kind: 'walk'; firstBar: number; lastBar: number; at: number };

export interface TempoRunResult {
  bars: readonly PlayedBar[];
  /** The run reached its last step. */
  complete: boolean;
  /** A key was lit for the student in the run (ft_Y_06): a fix lap with one does not count (rule 7). */
  lit?: boolean;
}

const targetOf = (p: TempoProgress): number => p.target ?? 100;
const isWon = (p: TempoProgress): boolean => p.wonAt !== undefined && p.wonAt >= targetOf(p);
const lastBarOf = (ctx: TempoContext): number => ctx.piece.bars.length - 1;
const passPercent = (p: TempoProgress): number => Math.min(p.pass, targetOf(p));
const isClean = (v: TempoVerdict | null): boolean => v === null || v === 'clean';
/** The steps of one whole pass of the piece, repeats played (a chord one step): the error rate's base (rule 9). */
const pieceSteps = (piece: Chart): number => buildSteps(unrollRepeats(piece).chart).length;

/**
 * The first pass tempo (rule 3), percent: the share of the last counted Pulse run of the piece, else of the Notes baseline,
 * else the piece's last tempo percent (core_04), else `DEFAULT_START_PERCENT`, never above the target.
 */
export function tempoStartPercent(piece: Chart, learn: Pick<LearnProgress, 'pulse' | 'bpm'>, lastPercent: number | null, target = 100): number {
  const bpm = learn.pulse?.bpm ?? baselineBpm(learn.bpm ?? []);
  const share = bpm !== null ? (100 * bpm) / piece.tempoMap[0]!.bpm : lastPercent ?? DEFAULT_START_PERCENT;
  return Math.max(MIN_TEMPO_PERCENT, Math.min(target, Math.round(share)));
}

/** The Tempo progress of a piece opened for the first time (rule 3). */
export function startTempo(piece: Chart, learn: Pick<LearnProgress, 'pulse' | 'bpm'>, lastPercent: number | null, target?: number): TempoProgress {
  const fresh = startTempoProgress(piece.bars.length, tempoStartPercent(piece, learn, lastPercent, target ?? 100));
  return target === undefined ? fresh : { ...fresh, target };
}

/**
 * The player opens the layer on `today` (rules 10, 12, 14): a won piece offers its final pass again (on a later day, or when it
 * stopped); on a later day than the last run the first pass is one step slower and must hold again (recall); after a plateau
 * the session starts one step slower; a target raised over the tempo the final pass waits at opens the climb again. Calling it
 * again on the same day changes nothing, so a won piece's failed final pass is still followed by its pass with the click.
 */
export function tempoSitDown(ctx: TempoContext, progress: TempoProgress, today: DayString): TempoProgress {
  const bars = ctx.piece.bars.length;
  const p = fitBars(progress, bars);
  const later = p.lastDay !== null && today > p.lastDay;
  if (isWon(p)) return later || p.state === 'final' || p.state === 'plateau' ? noLaps({ ...p, state: 'final', current: freshPass(bars), flat: 0 }) : p;
  // the final pass waits at the target the bars held: a target raised since opens the climb again (rule 12), holds kept
  if (p.state === 'final' && p.pass < targetOf(p)) return { ...noLaps(p), state: 'pass', current: freshPass(bars), flat: 0 };
  if (later) return drop({ ...settle(lower(p, ctx.rules, today)), state: 'pass', current: freshPass(bars) }, 'fix', 'walk', 'clickFirst');
  if (p.state === 'plateau') return noLaps({ ...lower(p, ctx.rules, today), state: 'pass', current: freshPass(bars), flat: 0 });
  return p;
}

/** The progress with the optional fields `keys` left out. */
function drop(p: TempoProgress, ...keys: ('fix' | 'walk' | 'clickFirst' | 'counted' | 'missed')[]): TempoProgress {
  const q = { ...p };
  for (const key of keys) delete q[key];
  return q;
}

/** No fix or walk under way. */
const noLaps = (p: TempoProgress): TempoProgress => drop(p, 'fix', 'walk');

/** A piece whose bar count changed keeps what fits (a piece edited after its Tempo progress began). */
function fitBars(p: TempoProgress, bars: number): TempoProgress {
  if (p.held.length === bars) return p;
  const fit = (list: readonly number[]) => Array.from({ length: bars }, (_, b) => list[b] ?? 0);
  return noLaps(drop({ ...p, held: fit(p.held), sore: p.sore.filter((b) => b < bars), current: freshPass(bars), state: p.state === 'plateau' ? 'plateau' : 'pass' }, 'counted', 'missed'));
}

/** No counted pass at the pass tempo yet: the passes must count again (a new tempo, or a recall). */
function settle(p: TempoProgress): TempoProgress {
  return { ...drop(p, 'counted', 'missed'), flat: 0 };
}

/** One `tempoStep` slower, at most once a day and never below the start (rule 11). */
function lower(p: TempoProgress, rules: AutotrainRules, today: DayString): TempoProgress {
  if (p.loweredOn === today || p.pass <= p.start) return p;
  return settle({ ...p, pass: Math.max(p.start, p.pass - rules.tempoStep), loweredOn: today });
}

/** The run to play now; null at a plateau, where the session stops with the sore bars named (rule 10). */
export function nextTempoRun(ctx: TempoContext, p: TempoProgress): TempoRun | null {
  const { aids } = ctx.rules;
  const last = lastBarOf(ctx);
  // after a final pass that did not count, its pass has the click whatever the teacher's switch (rule 5)
  const passClick = aids.passClick || p.clickFirst === true;
  const clicked = { click: passClick, countIn: passClick, clock: passClick ? 'fixed' as const : 'lock' as const };
  switch (p.state) {
    case 'plateau':
      return null;
    case 'final':
      return { kind: 'final', firstBar: 0, lastBar: last, landing: false, percent: targetOf(p), click: !aids.finalSilent, countIn: true, timed: true, clock: aids.finalSilent ? 'lock' : 'fixed', lane: false, lap: 0 };
    case 'fix': {
      const fix = p.fix!;
      const lap = { kind: 'fix' as const, firstBar: fix.bar, lastBar: fix.bar, landing: fix.bar < last, percent: passPercent(p), lane: false, lap: fix.laps + 1 };
      if (fix.waitNext && aids.waitLap) return { ...lap, click: false, countIn: false, timed: false, clock: 'lock' };
      return { ...lap, click: aids.passClick, countIn: aids.passClick, clock: aids.passClick ? 'fixed' : 'lock', timed: true };
    }
    case 'walk': {
      const walk = p.walk!;
      return { kind: 'walk', firstBar: walk.firstBar, lastBar: walk.lastBar, landing: walk.lastBar < last, percent: walk.percent, click: true, countIn: true, timed: true, clock: 'fixed', lane: aids.walkLane, lap: walk.laps + 1 };
    }
    case 'pass':
      return { kind: 'pass', firstBar: Math.min(p.current.from, last), lastBar: last, landing: false, percent: passPercent(p), ...clicked, timed: true, lane: false, lap: 0 };
  }
}

/**
 * The section a walk loops (rule 8): the struggling bars, at most `STRUGGLE_WINDOW` written bars from the first to the last;
 * when they span more, the hardest for this player first, then the others that still fit.
 */
function walkSection(ctx: TempoContext, bars: readonly number[]): { firstBar: number; lastBar: number } | null {
  const unique = [...new Set(bars)];
  if (unique.length === 0) return null;
  const hard = (b: number) => ctx.hardness?.[b] ?? 0;
  const order = unique.sort((a, b) => hard(b) - hard(a) || b - a);
  let first = order[0]!;
  let lastBar = order[0]!;
  for (const b of order.slice(1)) {
    if (Math.max(lastBar, b) - Math.min(first, b) + 1 > STRUGGLE_WINDOW) continue;
    first = Math.min(first, b);
    lastBar = Math.max(lastBar, b);
  }
  return { firstBar: first, lastBar };
}

/**
 * Whether a pass stops now (rules 4, 6, 8), from its bars so far in play order: at the first wrong key (a bar not yet fixed in
 * this pass), at the end of a rushing bar (once per bar), or at the end of the bar where the student clearly struggles (the
 * walk's section of bars not yet walked in this pass, with the walk switched on). Other runs play through: null.
 */
export function tempoStop(ctx: TempoContext, p: TempoProgress, run: TempoRun, bars: readonly PlayedBar[]): TempoStop | null {
  if (run.kind !== 'pass') return null;
  const { current } = p;
  const recent: (TempoVerdict | null)[] = [];
  for (let at = 0; at < bars.length; at++) {
    const b = bars[at]!;
    if (b.verdict === 'wrong' && !current.fixed.includes(b.bar)) return { kind: 'fix', bar: b.bar, at };
    if (!b.done) break;
    if (b.verdict === 'rush' && !current.rushed.includes(b.bar)) return { kind: 'rush', bar: b.bar, at };
    recent.push(b.verdict);
    if (!ctx.rules.aids.walk) continue;
    const places = struggle(recent, ctx.rules);
    const section = places && walkSection(ctx, places.map((i) => bars[i]!.bar).filter((bar) => !current.walked.includes(bar)));
    if (section) return { kind: 'walk', ...section, at };
  }
  return null;
}

/**
 * The progress after a run of the layer (`run` what `nextTempoRun` gave, `result` its bars): a pass records its bars and stops
 * into a fix, a walk or a rush's resume, or ends (rule 9); a fix lap and a walk lap move their loop (rules 6, 8); a final pass
 * wins or raises the medal (rules 5, 13). A run left before its end (and not stopped by the director) changes nothing.
 */
export function afterTempoRun(ctx: TempoContext, progress: TempoProgress, run: TempoRun, result: TempoRunResult, today: DayString): TempoProgress {
  const p = fitBars(progress, ctx.piece.bars.length);
  if (result.bars.length === 0) return progress;
  switch (run.kind) {
    case 'pass':
      return (afterPass(ctx, p, run, result, today));
    case 'final':
      return result.complete ? (afterFinal(ctx, p, run, result, today)) : progress;
    case 'fix':
      return result.complete ? (afterFix(ctx, p, run, result, today)) : progress;
    case 'walk':
      return result.complete ? (afterWalk(ctx, p, result, today)) : progress;
  }
}

function withTest(p: TempoProgress, test: TempoTest): TempoProgress {
  return { ...p, tests: [...(p.tests ?? []), test].slice(-MAX_PULSE_TESTS) };
}

function afterPass(ctx: TempoContext, p: TempoProgress, run: TempoRun, result: TempoRunResult, today: DayString): TempoProgress {
  const stop = tempoStop(ctx, p, run, result.bars);
  if (!stop && !result.complete) return p;
  const upto = stop ? stop.at : result.bars.length - 1;
  const marks = [...p.current.bars];
  // a rushed bar is asked again, its playing kept nowhere (nothing lost)
  const kept = result.bars.slice(0, upto + 1).filter((_, i) => !(stop?.kind === 'rush' && i === stop.at));
  for (const b of kept) marks[b.bar] = (marks[b.bar] ?? true) && isClean(b.verdict);
  const played = result.bars.slice(0, upto + 1);
  // the pass's error tally over every playing of it (d372): a fixed or walked bar's first playing counts too (AX-1)
  const tally = tallyOf(kept);
  const current = {
    ...p.current, bars: marks, wrong: (p.current.wrong ?? 0) + tally.wrong, off: (p.current.off ?? 0) + tally.off,
    ...(p.current.stopped || tally.stopped ? { stopped: true as const } : {}),
  };
  const counts = !stop && passCounts(ctx, current);
  const test: TempoTest = {
    day: today, kind: 'pass', percent: run.percent, firstBar: run.firstBar, played: played.length, clean: played.filter((b) => isClean(b.verdict)).length,
    ...(stop ? { stop: stop.kind } : {}), ...(counts ? { counts: true as const } : {}),
  };
  const q = withTest({ ...p, current, lastDay: today }, test);
  if (!stop) return endPass(ctx, q, counts, today);
  if (stop.kind === 'fix') return { ...q, state: 'fix', current: { ...current, from: stop.bar, fixed: [...current.fixed, stop.bar] }, fix: { bar: stop.bar, clean: 0, wrongLaps: 0, laps: 0, waitNext: false } };
  if (stop.kind === 'rush') return { ...q, state: 'pass', current: { ...current, from: stop.bar, rushed: [...current.rushed, stop.bar] } };
  const walked = Array.from({ length: stop.lastBar - stop.firstBar + 1 }, (_, i) => stop.firstBar + i);
  const percent = Math.max(1, Math.round(passPercent(p) * ctx.rules.walkStart));
  return { ...q, state: 'walk', current: { ...current, from: stop.firstBar, walked: [...new Set([...current.walked, ...walked])] }, walk: { firstBar: stop.firstBar, lastBar: stop.lastBar, percent, laps: 0 } };
}

/**
 * A pass played to its end (rules 9, 10; d372): it counts when it had no stop and its wrong-key steps and off-beat steps each
 * stay within their lines over the piece's steps (`passAccuracy`). A counted pass marks its clean bars held at the pass tempo; after
 * `holdPasses` counted passes in a row the tempo rises a step, or at the target the final pass comes. `plateauPasses` complete
 * passes in a row with none counted stop the session, the bars missed in them sore; a hard pass may bring a slower step.
 */
function endPass(ctx: TempoContext, p: TempoProgress, counts: boolean, today: DayString): TempoProgress {
  const { rules } = ctx;
  const bars = ctx.piece.bars.length;
  const pass = passPercent(p);
  const { current } = p;
  const clean = (b: number) => current.bars[b] === true;
  const hard = current.walked.length * 3 > bars;
  const base = drop({ ...p, current: freshPass(bars), state: 'pass' }, 'fix', 'walk', 'clickFirst');
  if (counts) {
    const q: TempoProgress = {
      ...base, counted: (p.counted ?? 0) + 1, flat: 0, held: p.held.map((h, b) => (clean(b) ? Math.max(h, pass) : h)), sore: p.sore.filter((b) => !clean(b)),
    };
    delete q.missed;
    if (q.counted! >= rules.holdPasses) {
      if (pass < targetOf(q)) return settle({ ...q, pass: Math.min(targetOf(q), pass + rules.tempoStep) });
      return { ...q, state: 'final' };
    }
    return hard && rules.aids.slowerAfterHard ? lower(q, rules, today) : q;
  }
  const missed = [...new Set([...(p.missed ?? []), ...current.bars.flatMap((m, b) => (m === false ? [b] : []))])].sort((a, b) => a - b);
  const q: TempoProgress = { ...drop(base, 'counted'), missed, flat: p.flat + 1 };
  if (q.flat >= rules.plateauPasses) return { ...q, state: 'plateau', sore: withSore(q, missed) };
  return hard && rules.aids.slowerAfterHard ? lower(q, rules, today) : q;
}

/** A complete pass counts (rule 9, d372): no stop, and its wrong-key and off-beat steps each within their lines (`passAccuracy`). */
function passCounts(ctx: TempoContext, current: TempoPass): boolean {
  return current.stopped !== true && passAccuracy(pieceSteps(ctx.piece), current.wrong ?? 0, current.off ?? 0) !== null;
}

/** The sore bars after a plateau (rule 10): those kept and `bars`; a won piece adds none, its bars held at the target once. */
function withSore(p: TempoProgress, bars: readonly number[]): number[] {
  if (p.wonAt !== undefined) return p.sore;
  return [...new Set([...p.sore, ...bars])].sort((a, b) => a - b);
}

function afterFinal(ctx: TempoContext, p: TempoProgress, run: TempoRun, result: TempoRunResult, today: DayString): TempoProgress {
  // counted by the same error rate as a pass (rule 5, d372): no stop, wrong-key and off-beat steps each within the lines
  const tally = tallyOf(result.bars);
  const accuracy = tally.stopped ? null : passAccuracy(tally.steps, tally.wrong, tally.off);
  const counts = accuracy !== null;
  const test: TempoTest = { day: today, kind: 'final', percent: run.percent, firstBar: 0, played: result.bars.length, clean: result.bars.filter((b) => isClean(b.verdict)).length, ...(counts ? { counts: true as const } : {}) };
  const q = withTest({ ...p, lastDay: today, current: freshPass(ctx.piece.bars.length) }, test);
  if (counts) {
    const medal: Medal | undefined = raiseMedal(q.medal, tempoMedal(run.percent, accuracy, ctx.rules));
    return drop({ ...q, state: 'final', wonAt: Math.max(q.wonAt ?? 0, run.percent), flat: 0, ...(medal ? { medal } : {}) }, 'clickFirst');
  }
  // a final pass that does not count loses nothing: one pass with the click at the target, then the final pass again; it is a
  // complete pass with none counted, so final passes that never count end in a plateau with their bars named
  const flat = q.flat + 1;
  if (flat >= ctx.rules.plateauPasses) {
    const missed = result.bars.filter((b) => !isClean(b.verdict)).map((b) => b.bar);
    return { ...q, flat, state: 'plateau', sore: withSore(q, missed) };
  }
  return { ...q, flat, state: 'pass', clickFirst: true };
}

/** The clean laps in a row of a fix after a lap (rule 6): a lap in Wait mode leaves them, a lit or an unclean one starts them over. */
export function fixLapsAfter(clean: number, run: Pick<TempoRun, 'timed'>, result: Pick<TempoRunResult, 'bars' | 'lit'>): number {
  if (!run.timed) return clean;
  return !result.lit && result.bars.every((b) => isClean(b.verdict)) ? clean + 1 : 0;
}

function afterFix(ctx: TempoContext, p: TempoProgress, run: TempoRun, result: TempoRunResult, today: DayString): TempoProgress {
  const { rules } = ctx;
  const fix = p.fix!;
  const laps = fix.laps + 1;
  let next = { ...fix, laps, clean: fixLapsAfter(fix.clean, run, result) };
  if (!run.timed) next = { ...next, waitNext: false, wrongLaps: 0 };
  else if (result.bars.some((b) => b.verdict === 'wrong')) {
    const wrongLaps = fix.wrongLaps + 1;
    next = { ...next, wrongLaps, waitNext: rules.aids.waitLap && wrongLaps >= rules.fixWaitAfter };
  }
  const q = { ...p, lastDay: today };
  if (next.clean >= rules.fixLaps || laps >= rules.lapsMax) return noLaps({ ...q, state: 'pass', current: { ...p.current, from: fix.bar } });
  return { ...q, fix: next };
}

function afterWalk(ctx: TempoContext, p: TempoProgress, result: TempoRunResult, today: DayString): TempoProgress {
  const { rules } = ctx;
  const walk = p.walk!;
  const laps = walk.laps + 1;
  const clean = result.bars.every((b) => isClean(b.verdict));
  const pass = passPercent(p);
  const q = { ...p, lastDay: today };
  if ((clean && walk.percent >= pass) || laps >= rules.lapsMax) return noLaps({ ...q, state: 'pass', current: { ...p.current, from: walk.firstBar } });
  return { ...q, walk: { ...walk, laps, percent: clean ? Math.min(pass, walk.percent + rules.tempoStep) : walk.percent } };
}

/** Only a pass played unbroken from the first bar to the end earns XP (rule 16); a resumed pass, fix and walk laps earn none. */
export function tempoRunEarns(run: TempoRun, result: Pick<TempoRunResult, 'complete'>): boolean {
  return (run.kind === 'pass' || run.kind === 'final') && run.firstBar === 0 && result.complete;
}

/**
 * The Tempo gate (rule 15, ft_1_62 rule 4): won with the medal of its final pass; its numbers the bars held at the pass tempo
 * (clean in a counted pass there or faster) of the piece's bars, and the pass tempo (♩ = N).
 */
export function tempoStatus(piece: Chart, progress: TempoProgress | undefined): LayerStatus {
  if (!progress) return { medal: null, started: false, numbers: [] };
  const pass = passPercent(progress);
  const done = progress.held.filter((h) => h >= pass).length;
  const bpm = Math.max(1, Math.round((piece.tempoMap[0]!.bpm * pass) / 100));
  const numbers: GateNumber[] = [{ kind: 'bars', done, of: piece.bars.length }, { kind: 'passTempo', bpm }];
  return { medal: progress.medal ?? null, started: progress.lastDay !== null, numbers };
}

/** The piece's prize (rule 13): its metronome mark, ♩ = N at the target it was won at, with its medal; null before. */
export function metronomeMark(piece: Chart, progress: TempoProgress | undefined): { bpm: number; medal: Medal | null } | null {
  if (progress?.wonAt === undefined) return null;
  return { bpm: Math.round((piece.tempoMap[0]!.bpm * progress.wonAt) / 100), medal: progress.medal ?? null };
}

/** Each written bar's hardness for this player (rule 8): core_08's measured gap where measured, else its estimate. */
export function barHardness(measured: { bars: readonly { bar: number; gap: number | null; prior: number }[]; measured: boolean }): number[] {
  const out: number[] = [];
  // a measured piece ranks by the player's own gaps, a bar not measured below every measured one
  for (const b of measured.bars) out[b.bar] = measured.measured ? b.gap ?? -1 : b.prior;
  return out;
}
