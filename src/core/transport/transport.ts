import type { Chart, Meter } from '../chart';
import { MS_PER_MINUTE, barLeads, swingMaps, beatQuarters, fullBarTicks, groupPulses, crossesFermata, fermataHolds, meterAt, msPerBeat, msToTick, pulseTicks, pulsesPerBar, tickToMs, ticksPerBar } from '../chart';

export interface TransportOptions {
  /** Speed as a percent of the piece's own tempo; 100 is as written, more than 100 is faster. Default 100. */
  tempoPercent?: number;
  /** Whole bars counted in before tick 0, and with a pick-up also the beats it lacks (core_09.AC23). Default 1. */
  countInBars?: number;
  /** Ticks counted in besides, whole beats that need not fill a bar: a rhythm played first whose bars change meter (ft_1_39.AC13). */
  countInMore?: number;
  /** The chart goes round (core_03.AC4): a fermata at its end does not stop the beat, for the next lap begins on it. */
  loops?: boolean;
}

/** What the browser metronome needs to click along (`Metronome.start`). */
export interface MetronomePlan {
  /** The tempo in quarter beats a minute, as everywhere in the core. */
  bpm: number;
  /** Clicks in a bar: the meter's pulses (d332). */
  beatsPerBar: number;
  /** One click in quarters when it is not a quarter: 1.5 in 6/8, 2 in 2/2, 0.5 in 3/8 (d332); a quarter when left out. */
  beatQuarters?: number;
  /** The clicks of a bar (from 0) that start a group in an odd meter, clicked higher (core_09.AC99): [2, 4] in 7/8; absent in an even one. */
  groupBeats?: number[];
  startAtMs: number;
  /** The number of the first click, counted from the start, when the click joins later (`metronomeFrom`); 0 when left out. */
  firstBeat?: number;
  /** Click only this many beats, then stop (the count-in only); every beat when left out. */
  beats?: number;
  /** Beats (their clock times) that are not clicked: a grace note sounds there instead (d121). Absent: every beat clicks. */
  silentAtMs?: number[];
  /** Where the meter changes (core_09.AC78): from click `beat` (counted from the grid's start) the bar and pulse are these; absent with one meter. */
  changes?: ClickChange[];
  /** Where the music's own tempo changes (core_09.AC89): from click `beat` on it goes at `rate` times `bpm`; absent with one tempo. */
  tempos?: ClickTempo[];
}

/** A change of the click's speed, at a click counted from the grid's start: `rate` against the plan's tempo. */
export interface ClickTempo {
  beat: number;
  rate: number;
}

/** What of a plan says when its clicks fall. */
type ClickTimes = Pick<MetronomePlan, 'bpm' | 'beatQuarters' | 'startAtMs' | 'firstBeat' | 'changes' | 'tempos'>;

/** The ms from click `n` of `plan` to the next. */
function clickStepMs(plan: ClickTimes, n: number): number {
  const quarters = plan.changes?.filter((c) => c.beat <= n).at(-1)?.beatQuarters ?? plan.beatQuarters ?? 1;
  return (msPerBeat(plan.bpm) * quarters) / clickRate(plan.tempos, n);
}

/** How fast click `n` goes against the plan's tempo (core_09.AC89). */
export const clickRate = (tempos: readonly ClickTempo[] | undefined, n: number): number => tempos?.filter((t) => t.beat <= n).at(-1)?.rate ?? 1;

/** The clicks after `from` where the pulse or the tempo changes, in order. */
const clickTurns = (plan: ClickTimes, from: number): number[] =>
  [...new Set([...(plan.changes ?? []), ...(plan.tempos ?? [])].map((c) => c.beat).filter((b) => b > from))].sort((a, b) => a - b);

/** A change of the click's bar and pulse at a meter change (core_09.AC78), at a click counted from the grid's start. */
export interface ClickChange {
  beat: number;
  beatsPerBar: number;
  beatQuarters: number;
  groupBeats?: number[];
}

/** The clock time of click `n` of `plan`: its pulse and tempo up to the first change, then each change's own (core_09.AC78, AC89). */
export function clickTimeMs(plan: ClickTimes, n: number): number {
  let ms = plan.startAtMs;
  let at = plan.firstBeat ?? 0;
  for (const turn of clickTurns(plan, at)) {
    if (turn > n) break;
    ms += (turn - at) * clickStepMs(plan, at);
    at = turn;
  }
  return ms + (n - at) * clickStepMs(plan, at);
}

/** The first click of `plan` at or after `nowMs` (none before its own first): its number, counted from the grid's start. */
export function clickAtOrAfter(plan: ClickTimes, nowMs: number): number {
  let n = plan.firstBeat ?? 0;
  for (const end of [...clickTurns(plan, n), Number.POSITIVE_INFINITY]) {
    const k = n + Math.max(0, Math.ceil((nowMs - clickTimeMs(plan, n)) / clickStepMs(plan, n) - 1e-9));
    if (k < end) return k;
    n = end;
  }
  return n;
}

/** A grace note the count-in sounds in place of its last tick (d121): its pitch and its clock times. */
export interface CountInGrace {
  midi: number;
  atMs: number;
  endMs: number;
}

/** Clock times are computed, so one this near a moment is that moment. */
const ROUNDING_MS = 1e-6;

/** The ms of one tick at a tempo. */
const ticksMs = (bpm: number, ppq: number): number => MS_PER_MINUTE / (bpm * ppq);

/** What the metronome clicks for a chart: the tempo (quarter BPM), the pulses in a bar and a pulse's length (d332). */
export type ClickPlan = Pick<MetronomePlan, 'bpm' | 'beatsPerBar' | 'beatQuarters' | 'groupBeats'>;

/** The clicks that start a group, as a plan holds them: left out in an even meter (core_09.AC99). */
export function groupBeatsOf(meter: Meter): Pick<MetronomePlan, 'groupBeats'> {
  const groupBeats = groupPulses(meter);
  return groupBeats.length > 0 ? { groupBeats } : {};
}

/** The pulse of a chart's meter as the metronome takes it: `beatQuarters` only when a click is not a quarter (d332). */
export function pulseOf(chart: Chart): Pick<MetronomePlan, 'beatsPerBar' | 'beatQuarters' | 'groupBeats'> {
  // a whole bar, not bars[0], which is short in a piece with a pick-up (core_09.AC22)
  const meter = chart.meterMap[0]!;
  const quarters = beatQuarters(meter, chart.ppq);
  return { beatsPerBar: pulsesPerBar(meter, chart.ppq), ...(quarters === 1 ? {} : { beatQuarters: quarters }), ...groupBeatsOf(meter) };
}

/** The ms between two clicks of `plan`: its pulse at its tempo. */
export function clickIntervalMs(plan: Pick<MetronomePlan, 'bpm' | 'beatQuarters'>): number {
  return msPerBeat(plan.bpm) * (plan.beatQuarters ?? 1);
}

/** The clicks for a chart at a tempo percent: the first tempo of the piece in quarter BPM, and the meter's pulse (d332). */
export function metronomeFor(chart: Chart, tempoPercent = 100): ClickPlan {
  return { bpm: (chart.tempoMap[0]!.bpm * tempoPercent) / 100, ...pulseOf(chart) };
}

/**
 * Song time for the tempo modes (`docs/features/core_01-tempo-mode.md`): where on the clock each tick of a chart falls
 * once the player has started. Pure: it is told the clock's time and never reads a clock itself.
 * Starting is a moment on the audio clock (the first key press, or a Start button); then one bar is counted in and tick 0
 * follows. The tempo percent stretches or squeezes every distance, count-in included.
 * A piece with a pick-up (d120, core_09.AC23) is counted in from a downbeat: the whole bars and then the beats the pick-up
 * lacks, so a one-beat pick-up in 4/4 is the fourth beat of the count. The click's grid always has a bar line where the
 * pick-up's whole bar would start, also with no count-in, so beat 1 of every full bar is the accented click.
 */
export class Transport {
  readonly tempoPercent: number;
  readonly countInBars: number;
  private readonly countInMore: number;
  private startedAtMs: number | null = null;
  /** The following clock (core_01.AC12): where the piece was last pinned to the clock; null while it runs as started. */
  private pin: { chartMs: number; atMs: number } | null = null;
  private rateNow = 1;
  /** A swing piece's written-to-heard tick map (ft_1_58 rule 5, core_09.AC80); null when it is played even. */
  private readonly swing: ReturnType<typeof swingMaps>;

  /** Where the beat stops for a fermata (core_09.AC113), and how long (ms at the chart's tempo): as written, then as the student held it. */
  private readonly holds: { readonly tick: number; ms: number; readonly writtenMs: number; over: boolean; waits: boolean }[];

  constructor(private readonly chart: Chart, options: TransportOptions = {}) {
    this.swing = swingMaps(chart);
    const end = options.loops ? chart.bars.at(-1)!.endTick : Infinity;
    this.holds = fermataHolds(chart).filter((h) => h.tick < end).map((h) => ({ ...h, writtenMs: h.ms, over: false, waits: false }));
    const percent = options.tempoPercent ?? 100;
    if (!(percent > 0) || !Number.isFinite(percent)) throw new Error('tempoPercent must be a positive number');
    this.tempoPercent = percent;
    // a bar of one beat (2/8) counts in twice: one click gives no tempo
    this.countInBars = Math.max(0, Math.floor(options.countInBars ?? 1)) * (pulsesPerBar(chart.meterMap[0]!, chart.ppq) === 1 ? 2 : 1);
    this.countInMore = options.countInMore ?? 0;
  }

  get started(): boolean {
    return this.startedAtMs !== null;
  }

  /** The beats of the bar a start will count in, while the start is waited for; null once begun, or with no count-in. */
  get countAhead(): number | null {
    return this.startedAtMs === null && this.countInBars > 0 ? this.pulse.beatsPerBar : null;
  }

  /** Begin at clock time `atMs`. Returns false (and changes nothing) when it has already begun. */
  start(atMs: number): boolean {
    if (this.startedAtMs !== null) return false;
    this.startedAtMs = atMs;
    return true;
  }

  /**
   * Begin so that `tick` sounds at clock time `atMs` (core_01.AC10: the first note starts the piece where it was played, a
   * pickup keeping its beat). Returns false (and changes nothing) when it has already begun.
   */
  startAtTick(tick: number, atMs: number): boolean {
    return this.start(atMs - this.countInMs - this.chartMsOf(tick) / this.speed);
  }

  reset(): void {
    this.startedAtMs = null;
    this.pin = null;
    this.rateNow = 1;
    for (const h of this.holds) Object.assign(h, { ms: h.writtenMs, over: false });
  }

  /** How fast the piece runs against its tempo percent: 1 until the clock follows the player (`follow`). */
  get rate(): number {
    return this.rateNow;
  }

  /**
   * The following clock (core_01.AC12): from now on `tick` sounds at clock time `atMs`, and the piece runs on from there at
   * `rate` times its tempo percent. Every other tick moves with it, the ones already past too, so the playhead and the
   * windows of the judge stay on one line. The count-in and the click's grid do not move. Nothing before the start.
   */
  follow(tick: number, atMs: number, rate = this.rateNow): void {
    if (this.startedAtMs === null) return;
    if (!(rate > 0) || !Number.isFinite(rate) || !Number.isFinite(atMs)) throw new Error('follow needs a clock time and a positive rate');
    this.pin = { chartMs: this.chartMsOf(tick), atMs };
    this.rateNow = rate;
  }

  /** Somebody plays the notes at `ticks`: a fermata with one of them after it is held until they play on, not for its written time. */
  waitForPlayer(ticks: readonly number[]): void {
    for (const h of this.holds) h.waits = ticks.some((tick) => tick >= h.tick);
  }

  /** The tick from which nobody knows yet when it sounds, for the player still holds the fermata before it; null with none. */
  get waitsAt(): number | null {
    return this.holds.find((h) => h.waits && !h.over)?.tick ?? null;
  }

  /** Whether the beat stops for a fermata after `from`, up to `to`. */
  stopsBetween(from: number, to: number): boolean {
    return crossesFermata(this.holds, from, to);
  }

  /** How long the beat stands for fermatas after `from`, up to `to`, on the clock. */
  heldMs(from: number, to: number): number {
    return (this.heldTo(to) - this.heldTo(from)) / (this.speed * this.rateNow);
  }

  /**
   * The student holds the fermata before `tick` until clock time `atMs`, where `tick` now sounds: longer or shorter than
   * written, never less than not at all. What is past stays where it was. `over`: the student has played on, and the beat with them.
   */
  holdUntil(tick: number, atMs: number, over: boolean): void {
    const now = this.timeOfTick(tick), open = this.holds.filter((h) => h.tick <= tick && !h.over), last = open.at(-1);
    if (!last || now === null) return;
    const ms = Math.max(0, open.reduce((sum, h) => sum + h.ms, 0) + (atMs - now) * this.speed * this.rateNow);
    for (const h of open) Object.assign(h, { ms: h === last ? ms : 0, over });
  }

  /** The fermatas the student has gone on from: when it grows, the click joins again (`clickAgain`). */
  get holdsOver(): number {
    return this.holds.filter((h) => h.over).length;
  }

  /** The click after a fermata: from the beat's return on, never a beat it clicked before the hold. */
  clickAgain(nowMs: number): MetronomePlan | null {
    const last = this.holds.filter((h) => h.over).at(-1);
    return this.metronomeFrom(last ? Math.max(nowMs, this.timeOfTick(last.tick) ?? nowMs) : nowMs);
  }

  private heldTo(tick: number): number {
    return this.holds.reduce((sum, h) => (h.tick <= tick ? sum + h.ms : sum), 0);
  }

  /** The song time `chartMs` with the fermatas before it taken out, or the tick where the beat stands at that moment. */
  private withoutHolds(chartMs: number): { ms: number } | { standsAt: number } {
    let held = 0;
    for (const h of this.holds) {
      const at = this.chartMsOf(h.tick) - h.ms;
      if (chartMs < at) break;
      // a tick short of the next note, which is not due yet
      if (chartMs < at + h.ms - ROUNDING_MS) return { standsAt: h.tick - 1 };
      held += h.ms;
    }
    return { ms: chartMs - held };
  }

  /** Clock time `timeMs` counted from the first beat with the holds before it taken out: where the notes are written (ms on the clock); null before the start. */
  writtenMsAt(timeMs: number): number | null {
    const first = this.timeOfTick(0);
    if (first === null) return null;
    const into = (timeMs - first) * this.speed * this.rateNow, at = this.withoutHolds(into);
    return ('ms' in at ? at.ms : this.chartMsOf(at.standsAt + 1) - this.heldTo(at.standsAt + 1)) / (this.speed * this.rateNow);
  }

  /** Length of the count-in on the clock, in ms. */
  get countInMs(): number {
    return this.ticksToMs(this.countInTicks);
  }

  /** Clock time of tick 0, or null before the start. */
  get songStartMs(): number | null {
    return this.startedAtMs === null ? null : this.startedAtMs + this.countInMs;
  }

  /** Song time of a written tick: where it is heard, so a swing piece's second eighths come late (core_09.AC80), after the fermatas held before it. */
  private chartMsOf(tick: number, even = false): number {
    return tickToMs(this.chart.tempoMap, this.swing && !even ? this.swing.heard(tick) : tick, this.chart.ppq) + this.heldTo(tick);
  }

  /** Clock time at which `tick` sounds, or null before the start. In a swing piece that is its swung place. */
  timeOfTick(tick: number): number | null {
    return this.clockOf(tick, false);
  }

  /**
   * Clock time at which `tick` would sound played even: the same as `timeOfTick` but in a swing piece, where Tempo mode
   * takes an eighth at either place (core_09.AC80).
   */
  evenTimeOfTick(tick: number): number | null {
    return this.clockOf(tick, true);
  }

  private clockOf(tick: number, even: boolean): number | null {
    const start = this.songStartMs;
    if (start === null) return null;
    const chartMs = this.chartMsOf(tick, even);
    return this.pin ? this.pin.atMs + (chartMs - this.pin.chartMs) / (this.speed * this.rateNow) : start + chartMs / this.speed;
  }

  /** Clock time at the end of the chart's last bar (where a looped section's next lap begins), or null before the start. */
  get endMs(): number | null {
    return this.timeOfTick(this.chart.bars[this.chart.bars.length - 1]!.endTick);
  }

  /** The tick under clock time `timeMs`: negative during the count-in, null before the start; it stands while a fermata is held. */
  tickAt(timeMs: number): number | null {
    const start = this.songStartMs;
    if (start === null) return null;
    const chartMs = this.pin ? this.pin.chartMs + (timeMs - this.pin.atMs) * this.speed * this.rateNow : (timeMs - start) * this.speed;
    const at = this.withoutHolds(chartMs);
    if ('standsAt' in at) return at.standsAt;
    // heard ticks: before the song's start (the count-in) at the first tempo
    const heard = chartMs >= 0 ? msToTick(this.chart.tempoMap, at.ms, this.chart.ppq) : Math.round((chartMs * this.firstBpm * this.chart.ppq) / MS_PER_MINUTE);
    // a swing piece is undone to written ticks on both sides of the start, so a swung pick-up does not jump (core_09.AC80)
    return this.swing ? Math.round(this.swing.written(heard)) : heard;
  }

  /**
   * Which beat of the count-in `timeMs` is in (0-based), how many beats it has (a part beat before a pick-up that starts off
   * the beat counts as one) and which beat of its bar that is (0-based: what is said, 1 2 3 4 | 1 2 3); null outside the count-in.
   */
  countIn(timeMs: number): { beat: number; beats: number; inBar: number } | null {
    const started = this.startedAtMs;
    if (started === null || this.countInBars === 0) return null;
    const into = timeMs - started;
    if (into < 0 || into >= this.countInMs) return null;
    const beat = Math.floor(into / this.clickMs);
    return { beat, beats: this.countInBeats, inBar: beat % this.pulse.beatsPerBar };
  }

  /**
   * The metronome that clicks the count-in and the piece (or with `countInOnly` the count-in alone), or null before the start.
   * It is silent from a fermata not yet gone on from (`clickAgain`).
   * When the count-in ends on a grace note (`countInGraces`), that beat is silent: the grace takes its place.
   */
  metronome(options: { countInOnly?: boolean } = {}): MetronomePlan | null {
    if (this.startedAtMs === null) return null;
    // the grid starts on a downbeat: the count-in's start, or with no count-in the bar line before a pick-up (core_09.AC23)
    const gridStartMs = this.countInBars === 0 ? this.startedAtMs - this.ticksToMs(this.leadTicks) : this.startedAtMs;
    const plan: MetronomePlan = { bpm: this.firstBpm * this.speed, ...this.pulse, startAtMs: gridStartMs };
    const changes = this.clickChanges;
    if (changes.length > 0) plan.changes = changes;
    const tempos = this.clickTempos(changes);
    if (tempos.length > 0) plan.tempos = tempos;
    if (options.countInOnly) plan.beats = this.countInBeats;
    else if (this.clicksToHold !== null) plan.beats = this.clicksToHold;
    const graces = this.countInGraces();
    if (graces.length > 0) plan.silentAtMs = [graces[0]!.atMs];
    return plan;
  }

  /**
   * The grace notes of the piece's first note (d121, core_09.AC34): when it starts the piece on tick 0, its grace
   * is the count-in's last beat (in 4/4: tick, tick, tick, grace, then bar 1), sounding from that beat to the first note.
   * Empty before the start, with no count-in, and when the first note has no grace. AX-3 provisional: the grace takes the
   * last beat's place instead of adding a beat. A grace group (core_09.AC61) plays its notes one after another in that beat.
   */
  countInGraces(): CountInGrace[] {
    const start = this.songStartMs;
    if (start === null || this.countInBars === 0) return [];
    const playTracks = new Set(this.chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
    const played = this.chart.notes.filter((n) => playTracks.has(n.track));
    if (played.length === 0 || Math.min(...played.map((n) => n.tick)) !== 0) return [];
    // the last click of the count-in on the metronome's own grid, so the two always agree
    const atMs = this.startedAtMs! + (this.countInBeats - 1) * this.clickMs;
    // a grace group shares that beat out evenly, in its written order (core_09.AC61)
    const firsts = (this.chart.graces ?? []).filter((g) => g.tick === 0 && playTracks.has(g.track));
    return firsts.map((g) => {
      const group = firsts.filter((o) => o.track === g.track && o.voice === g.voice);
      const slot = (start - atMs) / group.length;
      const k = group.indexOf(g);
      return { midi: g.pitch.midi, atMs: atMs + k * slot, endMs: k === group.length - 1 ? start : atMs + (k + 1) * slot };
    });
  }

  /** The time of the first click at or after `nowMs` on the beat grid of the count-in, or null before the start: for a click switched on mid-piece. */
  nextClickMs(nowMs: number): number | null {
    const plan = this.metronome();
    if (plan === null) return null;
    return clickTimeMs(plan, clickAtOrAfter(plan, nowMs));
  }

  /**
   * The metronome joining at the first beat at or after `nowMs` (a click switched on mid-piece, or a piece started by its
   * first note, core_01.AC10, whose own beat is already past): that beat's time and number, so the bar's first beat is
   * still the accented one. Null before the start.
   */
  metronomeFrom(nowMs: number): MetronomePlan | null {
    const plan = this.metronome();
    if (plan === null) return null;
    const firstBeat = clickAtOrAfter(plan, nowMs);
    const left = plan.beats === undefined ? {} : { beats: Math.max(0, plan.beats - firstBeat) };
    return { ...plan, startAtMs: clickTimeMs(plan, firstBeat), ...(firstBeat > 0 ? { firstBeat } : {}), ...left };
  }

  private get speed(): number {
    return this.tempoPercent / 100;
  }

  private get firstBpm(): number {
    return this.chart.tempoMap[0]!.bpm;
  }

  /** A whole bar (core_09.AC22): the count-in is whole bars even when the piece starts with a pick-up. */
  private get barTicks(): number {
    return fullBarTicks(this.chart.meterMap, this.chart.ppq);
  }

  /** The meter's pulse, which the click counts (d332). */
  private get pulse(): Pick<MetronomePlan, 'beatsPerBar' | 'beatQuarters' | 'groupBeats'> {
    return pulseOf(this.chart);
  }

  /** The ms between two clicks at the tempo percent. */
  private get clickMs(): number {
    return clickIntervalMs({ bpm: this.firstBpm * this.speed, ...this.pulse });
  }

  /**
   * The clicks where the meter changes (core_09.AC78): counted on the grid from its downbeat (the count-in's start, or the bar
   * line before a pick-up), each meter's pulses up to the next change, which always stands at a bar line. Where a part with no
   * pick-up meets one with its own (core_09.AC116), the bar begins off that grid, and the click counts from it anew.
   */
  private get clickChanges(): ClickChange[] {
    const map = this.chart.meterMap;
    const out: ClickChange[] = [];
    let tick = -(this.countInTicks || this.leadTicks);
    let beat = 0;
    let pulse = pulseTicks(map[0]!, this.chart.ppq);
    for (const { startTick, endTick } of this.chart.bars) {
      const m = meterAt(map, startTick), whole = ticksPerBar(m, this.chart.ppq), turns = m.tick === startTick && startTick > 0;
      const off = endTick - startTick === whole && (startTick - tick) % whole !== 0 && (startTick - tick) % pulse === 0;
      if (!turns && !off) continue;
      beat += Math.round((startTick - tick) / pulse);
      tick = startTick;
      pulse = pulseTicks(m, this.chart.ppq);
      out.push({ beat, beatsPerBar: pulsesPerBar(m, this.chart.ppq), beatQuarters: beatQuarters(m, this.chart.ppq), ...groupBeatsOf(m) });
    }
    return out;
  }

  /**
   * The clicks where the music's own tempo changes (core_09.AC89): every pulse of the piece lasts as long as its ticks do, so a
   * click falls with the note on it also where a tempo starts between two pulses. The pulse a fermata stands in lasts as long
   * as it was held (core_09.AC113).
   */
  private clickTempos(changes: readonly ClickChange[]): ClickTempo[] {
    const { tempoMap, ppq, bars } = this.chart;
    if (tempoMap.length < 2 && this.holds.length === 0) return [];
    const out: ClickTempo[] = [];
    const evenMs = ticksMs(this.firstBpm, ppq), ms = (tick: number) => (tick < 0 ? tick * evenMs : tickToMs(tempoMap, tick, ppq) + this.heldTo(tick));
    const end = Math.max(bars.at(-1)!.endTick, tempoMap.at(-1)!.tick);
    let quarters = this.pulse.beatQuarters ?? 1, rate = 1;
    for (let beat = 0, tick = -(this.countInTicks || this.leadTicks); tick < end; beat++) {
      quarters = changes.find((c) => c.beat === beat)?.beatQuarters ?? quarters;
      const next = tick + quarters * ppq, now = ((next - tick) * evenMs) / (ms(next) - ms(tick));
      if (Math.abs(now - rate) > 1e-9) out.push({ beat, rate: now });
      rate = now;
      tick = next;
    }
    return out;
  }

  /** The clicks, counted from the grid's start, before the first fermata the player has not gone on from, or one that ends the piece; null with none left. */
  private get clicksToHold(): number | null {
    const end = this.chart.bars.at(-1)!.endTick, stop = this.waitsAt ?? this.holds.find((h) => h.tick >= end)?.tick;
    if (stop === undefined) return null;
    let clicks = 0;
    for (let tick = -(this.countInTicks || this.leadTicks); tick < stop; clicks++) tick += pulseTicks(meterAt(this.chart.meterMap, tick), this.chart.ppq);
    return clicks;
  }

  /** The ticks from the bar line before a pick-up to tick 0: the beats the pick-up lacks; 0 without a pick-up. */
  private get leadTicks(): number {
    return barLeads(this.chart)[0]!;
  }

  /** Whole bars, then the beats a pick-up lacks (core_09.AC23); none at all with no count-in bars. */
  private get countInTicks(): number {
    return this.countInBars === 0 ? 0 : this.barTicks * this.countInBars + this.countInMore + this.leadTicks;
  }

  /** The clicks of the count-in: a part beat before a pick-up that starts off the beat is clicked as a whole one. */
  private get countInBeats(): number {
    return Math.ceil(this.countInTicks / pulseTicks(this.chart.meterMap[0]!, this.chart.ppq));
  }

  private ticksToMs(ticks: number): number {
    return (ticks * MS_PER_MINUTE) / (this.firstBpm * this.chart.ppq) / this.speed;
  }
}
