/**
 * One rhythm of the trainer, a bar or more, as it is tapped or played (ft_1_78 rules 3 to 5 and 8). Tempo mode's strict clock and windows
 * judge when each press comes (core_01 rule 3): there is no second judge of time. What is this trainer's own is that any key is a
 * tap, that a press where nothing stands is told, and how long a sound is held: a long note let go a half beat or more too soon
 * was no long note, and a key held on over a rest left the rest out. Pure.
 */
import { PRESS_RULES } from '../judge/pressRules';
import { awaitedStep } from '../autoplay/awaited.ts';
import type { AwaitedStep } from '../autoplay/player.ts';
import { fullBarTicks, PPQ, pulsesPerBar, pulseTicks, swingMaps, swungTick } from '../chart';
import { SentTwice, TempoMode, type NoteEvent } from '../judge';
import { DEFAULT_TEMPO_WINDOWS, RELEASES } from '../judge/timing';
import { VIRTUAL_SOURCE } from '../judge/types';
import type { ItemAnswer, NoteAnswer } from '../trainer/noteBook';
import { clickIntervalMs, Transport, type MetronomePlan } from '../transport';
import { RHYTHM_TRAINER } from './progress.ts';
import { bpmOf, placesOf, type RhythmPlace, type RhythmQuestion } from './question.ts';

/** A bar of clicks comes first, and up to a pick-up the beats before it; two bars in a meter of two beats, since two clicks give no pace. */
const FEWEST_CLICKS = 3;

/**
 * How a sound was met, or one press: `open`, not asked yet; `right`; `early` or `late`, outside the on-time band; `short`, let go
 * too soon; `long`, held on over a rest; `missed`; `extra`, a press where nothing stands, or on a wrong key.
 */
export type RhythmMark = 'open' | 'right' | 'early' | 'late' | 'short' | 'long' | 'missed' | 'extra';

/** A press as the lane shows it, in ticks from the rhythm's start; `to` null while the key is down. */
export interface RhythmPress {
  readonly from: number;
  readonly to: number | null;
  readonly mark: RhythmMark;
}

/** A sound of the game's own playing (`hear`): when, and the key it is heard on. */
export interface HeardSound {
  readonly fromMs: number;
  readonly toMs: number;
  readonly midi: number;
}

interface Press {
  onMs: number;
  offMs: number | null;
  /** The keys of the press still down, and the last one struck. */
  keys: Set<number>;
  last: number;
  /** The sound it met, by its place in the bar; null: none. */
  sound: number | null;
  /** A wrong key struck in the time of a sound: no beat of its own, however far it came before or after that sound's time. */
  wrongKey: boolean;
  side: 'right' | 'early' | 'late';
}

const isDown = (event: NoteEvent): boolean => event.kind === 'on' && event.velocity > 0;

export class RhythmRun {
  readonly transport: Transport;
  private readonly mode: TempoMode;
  private readonly sounds: RhythmPlace[];
  private readonly rests: RhythmPlace[];
  /** Where a written tick is heard: a swung eighth stands later than it is written. */
  private readonly heard: (tick: number) => number;
  /** The rhythm's end and its meter's beat, in ticks. */
  readonly length: number;
  private readonly beat: number;
  /** The bars of clicks before the game's playing, or the student's. */
  private readonly counted: number;
  /** The sound each written note belongs to. */
  private readonly soundOf = new Map<number, number>();
  private readonly presses: Press[] = [];
  private readonly missed = new Set<number>();
  /** Sounds met by a wrong key: they say nothing of the rhythm. */
  private readonly mistaken = new Set<number>();
  /** Those met by a key that was neither theirs nor another sound's out of its time: their note was misread. */
  private readonly misread = new Set<number>();
  private readonly twice = new SentTwice();
  private nowMs = -Infinity;
  private ended = false;

  constructor(readonly question: RhythmQuestion) {
    const { chart, step } = question;
    const meter = chart.meterMap[0]!;
    this.length = chart.bars.at(-1)!.endTick;
    this.beat = pulseTicks(meter);
    // the clicks, and in `hear` the game's own playing, whose pick-up and short last bar make one
    this.counted = pulsesPerBar(meter) < FEWEST_CLICKS && question.bar.pickup === undefined ? 2 : 1;
    // where the meter changes its bars are not all as long as the first: then they are counted by their beats, so the count ends at a bar line
    const heard = step === 'hear' ? this.length : 0;
    this.transport = new Transport(chart, question.bar.changes ? { countInBars: this.counted, countInMore: heard } : { countInBars: this.counted + Math.ceil(heard / fullBarTicks(chart.meterMap) - 1e-9) });
    this.heard = swingMaps(chart)?.heard ?? ((tick) => tick);
    this.mode = new TempoMode(chart, this.transport, { gradeHold: false });
    ({ sounds: this.sounds, rests: this.rests } = placesOf(chart));
    this.sounds.forEach((sound, i) => sound.notes.forEach((note) => this.soundOf.set(note, i)));
  }

  /** The bar is over: its last beat has passed. */
  get over(): boolean {
    return this.ended;
  }

  /** The click of the count and the rhythm; it falls silent after the bars that have it (`RhythmBar.clicked`), in the game's own playing too. Null before the start. */
  metronome(): MetronomePlan | null {
    const plan = this.transport.metronome(), { clicked } = this.question.bar;
    if (!plan) return plan;
    if (this.question.step === 'hear' && plan.changes) return this.heardInMeters(plan, plan.changes);
    if (clicked === undefined) return plan;
    return { ...plan, beats: (this.counted + clicked) * plan.beatsPerBar };
  }

  /** The click where the meter changes on the way (`RhythmBar.changes`): the game's own playing goes through the same bars before the student's. */
  private heardInMeters(plan: MetronomePlan, changes: NonNullable<MetronomePlan['changes']>): MetronomePlan {
    const beats = this.length / this.beat, start = Math.round(this.transport.countInMs / clickIntervalMs(plan)), { groupBeats } = plan;
    const first = { beatsPerBar: plan.beatsPerBar, beatQuarters: plan.beatQuarters ?? 1, ...(groupBeats ? { groupBeats } : {}) };
    return { ...plan, changes: [{ beat: start - beats, ...first }, ...changes.map((change) => ({ ...change, beat: change.beat - beats })), { beat: start, ...first }, ...changes] };
  }

  /** Whether the click is silent at `tick`: the student keeps the beat alone there. */
  silentAt(tick: number): boolean {
    const { clicked } = this.question.bar, { bars } = this.question.chart;
    return clicked !== undefined && tick >= (bars[clicked]?.startTick ?? this.length);
  }

  /** Where the game's own playing of the bar stands on the clock (`hear`), each sound; none before the start, nor in another step. */
  heardAt(): HeardSound[] {
    if (this.question.step !== 'hear' || !this.transport.started) return [];
    const lasts = this.msAt(this.length) - this.msAt(0);
    return this.sounds.map((s) => ({ fromMs: this.msAt(s.from) - lasts, toMs: this.msAt(s.to) - lasts, midi: this.question.chart.notes[s.notes[0]!]!.midi }));
  }

  /** Whether the game plays its own bar now (`hear`): its count is over and the student's bar has not begun. */
  playing(ms: number): boolean {
    const tick = this.tickAt(ms);
    return this.question.step === 'hear' && tick !== null && tick < 0 && tick >= -this.length;
  }

  /** A key, down or up. The first starts the clock and is no tap. */
  key(event: NoteEvent): void {
    if (this.ended) return;
    if (!isDown(event)) {
      this.advance(event.timeMs);
      const press = this.presses.find((p) => p.offMs === null && p.keys.has(event.midi));
      if (press && (press.keys.delete(event.midi), press.keys.size === 0)) press.offMs = event.timeMs;
      return;
    }
    if (this.twice.again(event, this.closest(PRESS_RULES.doubleMs))) {
      // the same press sent again: its key is still down, whatever release came between
      const press = this.presses.at(-1);
      if (press && press.last === event.midi) {
        press.keys.add(event.midi);
        press.offMs = null;
      }
      return;
    }
    if (!this.transport.started) {
      this.mode.handle(event);
      return;
    }
    this.advance(event.timeMs);
    if (this.over || !this.inBar(event.timeMs)) return;
    this.press(event);
  }

  /** Presses within `ms` are one; where the bar's sounds lie close, never as much as two of them may come together. */
  private closest(ms: number): number {
    const gaps = this.sounds.slice(1).map((sound, i) => this.msAt(sound.from) - this.msAt(this.sounds[i]!.from));
    return Math.min(ms, ...gaps.map((gap) => gap / 3));
  }

  private press(event: NoteEvent): void {
    const tapped = this.question.step !== 'play', before = this.presses.at(-1);
    if (tapped && before) {
      if (event.timeMs - before.onMs < this.closest(RHYTHM_TRAINER.oneTapMs)) {
        before.keys.add(event.midi);
        before.last = event.midi;
        before.offMs = null;
        return;
      }
      // the next tap ends the one before, whatever finger still lies on its key
      before.offMs ??= event.timeMs;
    }
    const press: Press = { onMs: event.timeMs, offMs: null, keys: new Set([event.midi]), last: event.midi, sound: null, wrongKey: false, side: 'right' };
    const awaited = this.mode.getState().awaiting[0];
    // a key sent twice was told above, so the judge takes every press as meant
    for (const judged of this.mode.handle({ ...event, midi: tapped ? this.question.chart.notes[0]!.midi : event.midi, source: VIRTUAL_SOURCE })) {
      if (judged.type !== 'NoteJudged') continue;
      if (judged.verdict === 'correct') {
        press.sound = this.soundOf.get(judged.noteIndex)!;
        press.side = judged.timing!.verdict === 'on-time' ? 'right' : judged.timing!.verdict;
      } else if (awaited !== undefined) {
        const sound = this.soundOf.get(awaited)!;
        this.mistaken.add(sound);
        press.wrongKey = true;
        if (!this.outOfTime(sound, event)) this.misread.add(sound);
      }
    }
    this.presses.push(press);
  }

  /** Whether a wrong key in the place of `sound` is the right one of a sound before it not struck in time, come late, or of the next, come early: the rhythm went wrong and not the reading. */
  private outOfTime(sound: number, { midi, timeMs }: NoteEvent): boolean {
    const is = (i: number) => this.sounds[i] !== undefined && this.midiOf(i) === midi, off = (i: number) => Math.abs(this.msAt(this.sounds[i]!.from) - timeMs);
    return this.sounds.slice(0, sound).some((_, i) => is(i) && !this.presses.some((p) => p.sound === i)) || (is(sound + 1) && off(sound + 1) < off(sound));
  }

  private midiOf(sound: number): number {
    return this.question.chart.notes[this.sounds[sound]!.notes[0]!]!.midi;
  }

  /** Let time pass, every key before `nowMs` having come (`SongClock.keysUntilMs`). */
  advance(nowMs: number): void {
    if (!this.transport.started || this.ended) return;
    this.nowMs = Math.max(this.nowMs, nowMs);
    for (const event of this.mode.advance(nowMs)) if (event.type === 'NoteMissed') this.missed.add(this.soundOf.get(event.noteIndex)!);
    if (nowMs >= this.msAt(this.length)) this.ended = true;
  }

  /** Where the clock stands in the bar, in ticks: below 0 in the count; null before the start. */
  tickAt(ms: number): number | null {
    return this.transport.started ? this.tick(ms) : null;
  }

  /** The bar has one tempo, so its time runs straight, on both sides of it too. */
  private tick(ms: number): number {
    return ((ms - this.msAt(0)) / (this.msAt(this.length) - this.msAt(0))) * this.length;
  }

  private msAt(tick: number): number {
    return this.transport.timeOfTick(tick)!;
  }

  /**
   * Whether a press is one of the bar's: from a quarter of a beat before it, so one along with the count is free, its last half
   * beat too, to half a beat before its end, where the next one's first may come; and always as far as core_01 calls it on time.
   */
  private inBar(timeMs: number): boolean {
    const start = this.msAt(0), end = this.msAt(this.length), half = this.msAt(this.beat / 2) - start, last = this.msAt(this.sounds.at(-1)!.from);
    const onTime = DEFAULT_TEMPO_WINDOWS.goodMs;
    return timeMs >= start - Math.max(half / 2, onTime) && timeMs <= Math.max(end - half, last + Math.max((end - last) / 2, onTime));
  }

  private markOf(press: Press): RhythmMark {
    if (press.sound === null) return 'extra';
    if (press.side !== 'right') return press.side;
    const uneven = this.otherFeel(press);
    if (uneven) return uneven;
    if (!RELEASES.told) return 'right'; // how long it was held is not known (ft_Y_25 rule 7)
    const from = this.heard(this.sounds[press.sound]!.from), to = this.heard(this.sounds[press.sound]!.to), slack = RHYTHM_TRAINER.holdSlack * this.beat;
    const upAt = press.offMs === null ? null : this.tick(press.offMs);
    // a sound struck a little early or late may end as much so: what counts is how long it was held
    const off = this.tick(press.onMs) - from;
    if (upAt !== null && to - from > this.beat && upAt < to - slack + Math.min(0, off)) return 'short';
    const silence = this.silenceAfter(to), heldTo = Math.min(this.length, upAt ?? this.tick(this.nowMs));
    return silence > 0 && heldTo - to - Math.max(0, off) > Math.min(slack, silence / 2) ? 'long' : 'right';
  }

  /** Where the bar asks for a feel: a beat's second eighth struck nearer to its place in the other one, and which way that lies; null for one in its own. */
  private otherFeel(press: Press): 'early' | 'late' | null {
    const { feel } = this.question.bar, written = this.sounds[press.sound!]!.from;
    if (feel === undefined || written % PPQ !== PPQ / 2) return null;
    const at = this.tick(press.onMs), even = Math.abs(at - written), swung = Math.abs(at - swungTick(written));
    return feel === 'swing' ? (even < swung ? 'early' : null) : swung < even ? 'late' : null;
  }

  /** The rests from `tick`, as heard, to the next sound or the bar's end, in ticks. */
  private silenceAfter(tick: number): number {
    return (this.sounds.map((s) => this.heard(s.from)).find((from) => from >= tick) ?? this.length) - tick;
  }

  /** Each sound of the bar as it was met so far. */
  marks(): RhythmMark[] {
    return this.sounds.map((_, i) => {
      const press = this.presses.find((p) => p.sound === i);
      return press ? this.markOf(press) : this.ended || this.missed.has(i) ? 'missed' : 'open';
    });
  }

  /** What each written note shows: its sound's mark. */
  noteMarks(): RhythmMark[] {
    const marks = this.marks();
    return this.question.chart.notes.map((_, i) => marks[this.soundOf.get(i)!]!);
  }

  /** The presses so far, in ticks of the bar, for the lane. */
  lane(): RhythmPress[] {
    return this.presses.map((p) => ({ from: this.tick(p.onMs), to: p.offMs === null ? null : this.tick(p.offMs), mark: this.markOf(p) }));
  }

  /** Whether the game still counts, or plays: the student's bar has not begun. */
  waiting(ms: number): boolean {
    return (this.tickAt(ms) ?? -1) < 0;
  }

  /** The places the bar asks a sound, for the lane's empty boxes. */
  asked(): { from: number; to: number }[] {
    return this.sounds.map(({ from, to }) => ({ from: this.heard(from), to: this.heard(to) }));
  }

  /** Whether the bar counts (rule 8): played to its end, every sound in its window and held, nothing struck where nothing stands. */
  get counts(): boolean {
    return this.ended && this.marks().every((m) => m === 'right') && this.presses.every((p) => p.sound !== null);
  }

  /** Whether any key was struck in the bar: one left alone says nothing of the student. */
  get touched(): boolean {
    return this.presses.length > 0;
  }

  /** Sounds asked, and those met right. */
  tally(): { of: number; right: number; wrong: number } {
    const marks = this.marks();
    return { of: marks.length, right: marks.filter((m) => m === 'right').length, wrong: this.presses.filter((p) => p.sound === null).length };
  }

  /** What the bar tells of each note value and rest (core_22 rule 14), for the practice record. */
  answers(): ItemAnswer[] {
    if (!this.touched) return [];
    const marks = this.marks(), noSound = this.presses.filter((p) => p.sound === null);
    const holds = ({ from, to }: RhythmPlace, wrongKey: boolean) => noSound.some((p) => p.wrongKey === wrongKey && this.tick(p.onMs) >= from && this.tick(p.onMs) < to);
    const clean = (place: RhythmPlace) => !holds(place, false);
    const sounds = this.sounds.flatMap((sound, i) => (this.mistaken.has(i) ? [] : sound.items.map((item) => ({ item, firstTry: marks[i] === 'right' && clean(sound) }))));
    // a rest is read by the silence: nothing struck in it, and the sound before it let go; a wrong key for the note after it says neither
    const rests = this.rests.flatMap((rest) => {
      if (clean(rest) && holds(rest, true)) return [];
      const held = this.sounds.some((s, i) => marks[i] === 'long' && s.to <= rest.from && !this.sounds.some((o) => o.from >= s.to && o.from <= rest.from));
      return rest.items.map((item) => ({ item, firstTry: clean(rest) && !held }));
    });
    return [...sounds, ...rests];
  }

  /**
   * What `play` tells of reading its notes, each once a bar: missed where a wrong key was struck for it; one struck early or late was
   * read; a right key far out of its time, or a note not struck at all, may be the rhythm's fault, so it tells nothing.
   */
  notesRead(): NoteAnswer[] {
    if (this.question.step !== 'play') return [];
    const read = new Map<number, boolean>();
    this.sounds.forEach((_, i) => {
      const midi = this.midiOf(i);
      if (this.misread.has(i)) read.set(midi, false);
      else if (this.presses.some((p) => p.sound === i)) read.set(midi, read.get(midi) ?? true);
    });
    return [...read].map(([midi, firstTry]) => ({ midi, firstTry }));
  }

  /** The bar for the round log: its step, its name and tempo, and each press as its time from the bar's start and how long it was held (ms). */
  told(): string {
    const start = this.transport.started ? this.msAt(0) : 0;
    const presses = this.presses.map((p) => `${Math.round(p.onMs - start)}/${p.offMs === null ? '' : Math.round(p.offMs - p.onMs)}`);
    return [this.question.step, `${this.question.bar.id}@${bpmOf(this.question.chart)}`, ...presses].join(' ');
  }

  /** The written notes the judge waits for now; none once the bar is over. */
  get awaiting(): readonly number[] {
    return this.ended ? [] : this.mode.getState().awaiting;
  }

  /** What the auto-player hears awaited (ft_1_57), under an id of its own for each bar (`mark`); null once the bar is over. */
  awaited(mark: string): AwaitedStep | null {
    if (this.ended) return null;
    const { transport } = this;
    return awaitedStep(this.question.chart, this.mode.getState(), mark, transport.started ? (tick) => transport.timeOfTick(tick) : undefined);
  }
}
