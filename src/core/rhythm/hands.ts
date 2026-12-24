/**
 * Both hands at once (ft_1_78 rule 13): the rhythm beside another in the other hand, which side of the keyboard is which hand's,
 * and the two tapped or played together. Each hand has its own `RhythmRun`, so what is right for one hand is right for two. Pure.
 */
import { awaitedStep } from '../autoplay/awaited.ts';
import type { AwaitedStep } from '../autoplay/player.ts';
import { pulseTicks, type Chart } from '../chart';
import { buildSteps, type NoteEvent } from '../judge';
import type { Random } from '../random';
import { cellIdOf } from '../templates';
import type { MetronomePlan, Transport } from '../transport';
import type { ItemAnswer, NoteAnswer } from '../trainer/noteBook';
import { askedLevels, levelBefore, tapsIn, type RhythmBar } from './bars.ts';
import { phraseOf } from './phrase.ts';
import type { HandsWay, RhythmBars } from './progress.ts';
import { barChart, lineOf, placesOf, TAP_MIDI, type BarHand, type RhythmQuestion, type RhythmStep } from './question.ts';
import { RhythmRun, type HeardSound, type RhythmMark } from './run.ts';

export const BAR_HANDS = ['RH', 'LH'] as const satisfies readonly BarHand[];

/** Keys that are one hand's: from and to, both among them; an end left out is the keyboard's. */
export interface KeyZone {
  readonly from?: number;
  readonly to?: number;
  readonly hand: BarHand;
}

/** Tapped, the keyboard is split at middle C, which is the right hand's. */
export const TAP_ZONES: readonly KeyZone[] = [{ to: 59, hand: 'LH' }, { from: 60, hand: 'RH' }];

/** Whose key `midi` is; null: nobody's. */
export const handAt = (zones: readonly KeyZone[], midi: number): BarHand | null =>
  zones.find(({ from = -Infinity, to = Infinity }) => midi >= from && midi <= to)?.hand ?? null;

/** The key the left hand's line is written and heard on: the middle line of the bass staff. */
const LEFT_TAP_MIDI = 50;

/** The zones of a question: tapped, the two halves; played with its notes, split half way between the two hands' own. */
export function zonesOf({ step, hands }: RhythmQuestion): readonly KeyZone[] {
  if (step !== 'play' || !hands) return TAP_ZONES;
  const split = Math.ceil((hands.LH.chart.range.high + hands.RH.chart.range.low) / 2);
  return [{ to: split - 1, hand: 'LH' }, { from: split, hand: 'RH' }];
}

/** The level a round for both hands is about: the one before the level asked, whose values are known, so only the hands are new. */
export const levelForBoth = (bars: readonly RhythmBar[], level: number): number => levelBefore(bars, level) || askedLevels(bars)[0]!;

/** Where a rhythm's sounds start. */
const startsOf = (bar: RhythmBar): readonly number[] => placesOf(barChart(bar, 'RH', 60, [TAP_MIDI])).sounds.map((s) => s.from);
/** Whether each of two rhythms has a key to strike where the other has none. */
function differ(a: RhythmBar, b: RhythmBar): boolean {
  const [x, y] = [startsOf(a), startsOf(b)];
  return x.some((at) => !y.includes(at)) && y.some((at) => !x.includes(at));
}
const lasts = (bar: RhythmBar): number => bar.lengths.reduce((sum, l) => sum + l.ticks, 0);

/** `AX-3 provisional:` the second hand's own bar has no more keys to strike than this. */
const EASY_TAPS = 4;
const PARTNER_TRIES = 30;

/**
 * What the other hand has beside `bar`: the same; the beats of the meter; or a rhythm of its own of `known`'s, where each hand
 * strikes a key while the other does not, if such a one is found. Beats beside nothing but beats are no second rhythm: then too another.
 */
export function partnerOf(bar: RhythmBar, way: HandsWay, known: readonly RhythmBar[], random: Random): RhythmBar {
  if (way === 'together') return bar;
  const { meter } = bar, whole = lasts(bar), pulse = pulseTicks(meter);
  const beats = Array.from({ length: whole / pulse }, () => ({ ticks: pulse, rest: false }));
  const id = cellIdOf(meter, beats);
  if (way === 'beat' && id !== bar.id) return { id, meter, lengths: beats, level: bar.level, weight: 1 };
  const count = Math.round(whole / lasts(known[0]!)) as RhythmBars;
  // easy ones, so the hands are what is hard
  const easy = known.filter((b) => tapsIn(b.lengths) <= EASY_TAPS), from = easy.length > 1 ? easy : known;
  let found: RhythmBar | null = null;
  for (let tries = 0; tries < PARTNER_TRIES; tries++) {
    const other = phraseOf(random.weighted(from.map((b) => [b, b.weight] as const)), count, known, random);
    if (other.id === bar.id || lasts(other) !== whole) continue;
    if (differ(bar, other)) return other;
    found ??= other;
  }
  return found ?? bar;
}

/** Places for the two hands that go together: on the same notes, the left hand below the right; the first of each where they read no such pair. */
export function placesTogether(places: Readonly<Record<BarHand, readonly (readonly number[])[]>>, random: Random): Record<BarHand, readonly number[]> {
  const pairs = places.RH.flatMap((RH) => places.LH.flatMap((LH) => (RH[0]! % 12 === LH[0]! % 12 && LH.at(-1)! < RH[0]! ? [{ RH, LH }] : [])));
  return pairs.length > 0 ? random.pick(pairs) : { RH: [60, 62, 64, 65, 67], LH: [48, 50, 52, 53, 55] };
}

/** The lowest and the highest of the five keys, by turns: what stands under a tune. */
const underTune = (count: number): number[] => Array.from({ length: count }, (_, i) => (i % 2 === 0 ? 0 : 4));

/**
 * The question of each hand's own rhythm at once: tapped on a line each, or played on both staves in `place`, a tune in the hand of
 * `lead` and two notes under it, or `own`, the notes given for a hand.
 */
export function twoHands(
  step: RhythmStep, bars: Readonly<Record<BarHand, RhythmBar>>, lead: BarHand, bpm: number, place: Readonly<Record<BarHand, readonly number[]>>, random: Random, own?: (hand: BarHand) => Chart,
): RhythmQuestion {
  const line = lineOf(tapsIn(bars[lead].lengths), random);
  const one = (hand: BarHand): RhythmQuestion => {
    const bar = bars[hand];
    if (own) return { step, bar, hand, chart: own(hand) };
    // the same rhythm is the same tune in both hands
    const keys = step !== 'play' ? [hand === 'RH' ? TAP_MIDI : LEFT_TAP_MIDI] : (hand === lead || bar.id === bars[lead].id ? line : underTune(tapsIn(bar.lengths))).map((at) => place[hand][at]!);
    return { step, bar, hand, chart: barChart(bar, hand, bpm, keys) };
  };
  const hands = { RH: one('RH'), LH: one('LH') };
  return { step, bar: bars[lead], hand: lead, chart: joined(hands), hands };
}

/** The question of `bar` in `lead`'s hand and its partner in the other's. */
export const askBoth = (step: RhythmStep, bar: RhythmBar, partner: RhythmBar, lead: BarHand, bpm: number, places: Readonly<Record<BarHand, readonly (readonly number[])[]>>, random: Random): RhythmQuestion =>
  twoHands(step, lead === 'RH' ? { RH: bar, LH: partner } : { RH: partner, LH: bar }, lead, bpm, placesTogether(places, random), random);

/** The two hands' charts as one, each on its own staff. */
function joined({ RH, LH }: Readonly<Record<BarHand, RhythmQuestion>>): Chart {
  const of = <T extends { track: string }>(from: readonly T[], hand: BarHand): T[] => from.map((x) => ({ ...x, track: hand }));
  const byTick = (a: { tick: number }, b: { tick: number }) => a.tick - b.tick;
  const tuplets = [...of(RH.chart.tuplets ?? [], 'RH'), ...of(LH.chart.tuplets ?? [], 'LH')];
  return {
    ...RH.chart,
    tracks: [{ id: 'RH', role: 'play', hand: 'RH', clef: RH.chart.tracks[0]!.clef }, { id: 'LH', role: 'play', hand: 'LH', clef: LH.chart.tracks[0]!.clef }],
    notes: [...of(RH.chart.notes, 'RH'), ...of(LH.chart.notes, 'LH')].sort(byTick), rests: [...of(RH.chart.rests, 'RH'), ...of(LH.chart.rests, 'LH')].sort(byTick),
    ...(tuplets.length > 0 ? { tuplets } : {}),
    range: { low: LH.chart.range.low, high: RH.chart.range.high },
  };
}

/** A rhythm of both hands as it is tapped or played: a run for each, on one clock, a key going to the hand whose side it is on. */
export class HandsRun {
  readonly runs: Readonly<Record<BarHand, RhythmRun>>;
  private readonly zones: readonly KeyZone[];
  /** Each written note of the joined chart: whose, and which of its own chart. */
  private readonly notes: readonly { hand: BarHand; at: number }[];

  /** The ticks at which a key is awaited of either hand. */
  private readonly steps: readonly number[];

  constructor(readonly question: RhythmQuestion) {
    const { hands, chart } = question;
    if (!hands) throw new Error('a rhythm of one hand is a RhythmRun');
    this.runs = { RH: new RhythmRun(hands.RH), LH: new RhythmRun(hands.LH) };
    this.zones = zonesOf(question);
    this.steps = buildSteps(chart).map((s) => s.tick);
    const next = { RH: 0, LH: 0 };
    this.notes = chart.notes.map((n) => { const hand = n.track as BarHand; return { hand, at: next[hand]++ }; });
  }

  private get both(): readonly RhythmRun[] {
    return [this.runs.RH, this.runs.LH];
  }

  get transport(): Transport {
    return this.runs.RH.transport;
  }

  get length(): number {
    return this.runs.RH.length;
  }

  get over(): boolean {
    return this.both.every((run) => run.over);
  }

  /** A key, down or up. The first starts the clock of both and is no tap; a release goes to both, as only one has the key. */
  key(event: NoteEvent): void {
    const down = event.kind === 'on' && event.velocity > 0, hand = handAt(this.zones, event.midi);
    if (!down || !this.transport.started) for (const run of this.both) run.key(event);
    else if (hand) this.runs[hand].key(event);
  }

  advance(nowMs: number): void {
    for (const run of this.both) run.advance(nowMs);
  }

  metronome(): MetronomePlan | null {
    return this.runs.RH.metronome();
  }

  silentAt(tick: number): boolean {
    return this.runs.RH.silentAt(tick);
  }

  heardAt(): HeardSound[] {
    return this.both.flatMap((run) => run.heardAt()).sort((a, b) => a.fromMs - b.fromMs);
  }

  playing(ms: number): boolean {
    return this.runs.RH.playing(ms);
  }

  tickAt(ms: number): number | null {
    return this.runs.RH.tickAt(ms);
  }

  waiting(ms: number): boolean {
    return this.runs.RH.waiting(ms);
  }

  noteMarks(): RhythmMark[] {
    const marks = { RH: this.runs.RH.noteMarks(), LH: this.runs.LH.noteMarks() };
    return this.notes.map(({ hand, at }) => marks[hand][at]!);
  }

  /** Both hands were right. */
  get counts(): boolean {
    return this.both.every((run) => run.counts);
  }

  get touched(): boolean {
    return this.both.some((run) => run.touched);
  }

  tally(): { of: number; right: number; wrong: number } {
    const [a, b] = [this.runs.RH.tally(), this.runs.LH.tally()];
    return { of: a.of + b.of, right: a.right + b.right, wrong: a.wrong + b.wrong };
  }

  /** None: a miss of two hands does not tell whether the value or the other hand was hard. */
  answers(): ItemAnswer[] {
    return [];
  }

  /** Which key was wrong is told by its side, so each hand's notes are. */
  notesRead(): NoteAnswer[] {
    return this.both.flatMap((run) => run.notesRead());
  }

  told(): string {
    return `RH ${this.runs.RH.told()} + LH ${this.runs.LH.told()}`;
  }

  /** What is awaited of either hand first, each key held as long as its own sound. */
  awaited(mark: string): AwaitedStep | null {
    const { chart } = this.question, { transport } = this;
    const waits = this.notes.flatMap(({ hand, at }, i) => (this.runs[hand].awaiting.includes(at) ? [i] : []));
    if (waits.length === 0) return null;
    const tick = Math.min(...waits.map((i) => chart.notes[i]!.tick)), awaiting = waits.filter((i) => chart.notes[i]!.tick === tick);
    const of = (indexes: number[]) => awaitedStep(chart, { done: false, awaiting: indexes, stepIndex: this.steps.indexOf(tick) }, mark, transport.started ? (at) => transport.timeOfTick(at) : undefined);
    const step = of(awaiting), holds = awaiting.map((i) => of([i])?.holdMs);
    return step && holds.every((ms) => ms !== undefined) ? { ...step, keyHoldMs: holds } : step;
  }
}

/** One rhythm on the screen, of one hand or both. */
export type BarRun = RhythmRun | HandsRun;
export const runOf = (question: RhythmQuestion): BarRun => (question.hands ? new HandsRun(question) : new RhythmRun(question));
/** The run of each hand asked, the right one first. */
export const handRuns = (run: BarRun): readonly RhythmRun[] => (run instanceof HandsRun ? BAR_HANDS.map((hand) => run.runs[hand]) : [run]);
