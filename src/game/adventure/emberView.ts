import type Phaser from 'phaser';
import { BoatVoice, type RoundTune } from '../../core/boatround';
import type { Chart } from '../../core/chart';
import { EMBER_BAR, EMBER_BARS, EMBER_COINS, EMBER_RULES, emberPage, emberRoundOf, glowAfter, isStudents, othersRound, paceAfter, pageNotes, shownAsStudents, studentNotes, studentRound, togetherChart, togetherOthers, whoPlays, type EmberStep } from '../../core/ember';
import { TempoMode, type NoteProgress, type PlayState } from '../../core/judge';
import { boatRoundPlan, type BoatRoundPlan } from '../../core/layout/boatRoundPlan';
import { Transport } from '../../core/transport';
import { EMBER_PICTURES } from '../ui/pixel/emberArt';
import { ICONS } from '../ui/pixel/iconArt';
import type { PixelImage } from '../ui/pixel/PixelObjects';
import { STUDENT_INK, VISITOR_INK } from './exchangeView';
import { AHEAD_MS, COUNT_SIZE, LEAD_MS, SheetGame, TICK_MS, type SheetInput } from './sheetGame';

/** The next round is made ready this long before it begins, so its first note may come early; its clicks a moment before. */
const READY_MS = 420;
const CLICKS_MS = 200;
const END_MS = 3500;
/** How strongly the others play in their own bars, and under the student at the end. */
const VELOCITY = { alone: 74, together: 56 } as const;
/** The inks of the others' bars, by who plays: neither the student's blue nor the green of a note played. */
const OTHERS_INKS = [0x8a4b1f, 0x5b5b66, VISITOR_INK] as const;
/** The count in the student's own ink. */
const COUNT_INK = `#${STUDENT_INK.toString(16).padStart(6, '0')}`;
/** The ember over its bar: staff spaces over the staff, its size, how long it flies to the next bar. AX-3 provisional. */
const FLY = { over: 2.4, times: 1, ms: 220 } as const;

export interface EmberEnd { readonly round: ReturnType<typeof emberRoundOf>; readonly firstTry: number }

export interface EmberHandlers {
  /** Which of the others plays, by their place in the circle; null: none. */
  playing(who: number | null): void;
  ended(result: EmberEnd): void;
}

interface Input extends SheetInput {
  readonly tune: RoundTune;
  readonly step: EmberStep;
  /** How many characters sit there. */
  readonly others: number;
}

/** One time round, or the end together: what the student plays, what the others do, on a clock of its own. */
interface Turn {
  /** From 0; `EMBER_RULES.rounds` is the end together. */
  readonly round: number;
  readonly chart: Chart;
  /** The place on the page of each of the student's notes. */
  readonly onPage: readonly number[];
  readonly transport: Transport;
  readonly voice: BoatVoice;
  /** Bars with something amiss, and the notes right at the first key. */
  readonly amiss: Set<number>;
  firstTry: number;
  state: PlayState | null;
  clicking: boolean;
}

/** The page is read until the student is ready; then round after round; the end together; the count. */
type Phase = 'ready' | 'round' | 'together' | 'over';

/**
 * "Pass the ember" drawn over the fire (ft_1_87): one page, the student's bars in their ink and the others' in theirs, the
 * ember over the bar that sounds. A bar gone by is at once drawn as the next round has it, so what lies ahead is always
 * read as it will be played. The rules are in `core/ember`; the clock never waits. No sentence is shown (d312).
 */
export class EmberView extends SheetGame {
  private phase: Phase = 'ready';
  private bpm: number = EMBER_RULES.pace;
  private glow: number = EMBER_RULES.glow.first;
  /** The turn that sounds, and the next one once it is ready: the keys are the next one's from then on. */
  private now: Turn | null = null;
  private next: Turn | null = null;
  private bar = 0;
  private readonly clean: boolean[] = [];
  private readonly right: number[] = [];
  private wrong = 0;
  /** How the round that sounds began, for when it is begun again. */
  private start = { bpm: this.bpm, glow: this.glow, wrong: 0 };
  private who: number | null = null;
  private count: number | null = null;
  /** Whether the bar counted in is over. */
  private counted = false;
  private fact: string | null = null;
  private stopKeys: (() => void) | null = null;
  private readonly plan: BoatRoundPlan;
  private ember: PixelImage | null = null;
  private rings: Phaser.GameObjects.Graphics | null = null;

  private constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, private readonly input: Input, private readonly handlers: EmberHandlers) {
    super(scene, layer, input);
    this.plan = boatRoundPlan(input.area, EMBER_COINS);
  }

  static open(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, input: Input, handlers: EmberHandlers): EmberView {
    const view = new EmberView(scene, layer, input, handlers);
    view.getReady();
    return view;
  }

  /** What the game shows now, for the tests and the self-playing demo. */
  get view(): { phase: Phase; step: string; round: number; bar: number; bpm: number; glow: number; clean: readonly boolean[]; mine: boolean; fact: string | null; done: boolean } {
    return {
      phase: this.phase, step: this.input.step.id, round: this.now?.round ?? 0, bar: this.bar, bpm: this.bpm, glow: this.glow, clean: [...this.clean],
      mine: this.phase === 'together' || (this.phase === 'round' && isStudents(this.bar, this.now?.round ?? 0)), fact: this.fact, done: this.done,
    };
  }

  /** The keys the student is to play now, in order, and when. */
  get studentPhrase(): Chart | null {
    const turn = this.heard, first = turn?.state?.awaiting[0];
    return turn && first !== undefined ? { ...turn.chart, notes: turn.chart.notes.slice(first) } : null;
  }
  /** The clock of those keys. */
  get transport(): Transport | null {
    return this.heard?.transport ?? null;
  }
  private get heard(): Turn | null {
    return this.next ?? this.now;
  }

  press(): void {
    if (this.phase === 'ready') this.begin(0);
    else if (this.phase === 'over') this.finish(false);
  }

  leave(): void {
    this.finish(this.phase !== 'over');
  }

  /** Kiur comes to the door after key bashing (ft_1_15 rule 6): all falls silent, and the round is begun again after. */
  hold(): void {
    if (this.done || this.phase === 'over') return;
    this.held = true;
    this.halt();
    this.tellWho(null);
  }

  goOn(): void {
    if (!this.held || this.done) return;
    this.held = false;
    if (this.phase === 'ready') return this.getReady();
    ({ bpm: this.bpm, glow: this.glow, wrong: this.wrong } = this.start);
    this.begin(this.now?.round ?? 0);
  }

  override clear(): void {
    super.clear();
    this.ember = null;
    this.rings = null;
  }

  protected override halt(): void {
    super.halt();
    this.stopKeys?.();
    this.stopKeys = null;
    for (const turn of [this.now, this.next]) if (turn) this.right[turn.round] = Math.max(this.right[turn.round] ?? 0, turn.firstTry);
    if (this.now) this.input.devices.piano.allNotesOff();
    this.next = null;
  }

  /** The page is there to be read for as long as the student likes; any key, or a press, begins. */
  private getReady(): void {
    this.phase = 'ready';
    this.stopKeys = this.keyboard.onNote((event) => {
      if (event.kind === 'on' && event.velocity > 0 && !this.held && !this.done) this.begin(0);
    });
    this.draw();
  }

  /** Round `round` from its first bar, one bar counted in. */
  private begin(round: number): void {
    this.stopKeys?.();
    this.stopKeys = null;
    this.clean.length = Math.min(this.clean.length, round);
    this.next = null;
    this.bar = 0;
    this.count = null;
    this.counted = false;
    this.phase = round < EMBER_RULES.rounds ? 'round' : 'together';
    this.now = this.turn(round, this.input.devices.clock.nowMs() + LEAD_MS, 1);
    this.click(this.now);
    this.draw();
    this.ticker = this.scene.time.addEvent({ delay: TICK_MS, loop: true, callback: () => this.goRound() });
  }

  /** Makes a turn that starts at `atMs`; the keys are its from now on. */
  private turn(round: number, atMs: number, countInBars: number): Turn {
    const { tune } = this.input, together = round === EMBER_RULES.rounds;
    const chart = together ? togetherChart(tune, this.bpm) : studentRound(tune, round, this.bpm);
    const transport = new Transport(chart, { countInBars });
    transport.start(atMs);
    const turn: Turn = {
      round, chart, transport, onPage: together ? chart.notes.map((_, i) => i) : studentNotes(tune, round),
      voice: new BoatVoice(together ? togetherOthers(tune, this.bpm) : othersRound(tune, round)), amiss: new Set(), firstTry: 0, state: null, clicking: false,
    };
    turn.state = this.listen('ember', chart, new TempoMode(chart, transport, { gradeHold: false }), { timeOfTick: (tick) => transport.timeOfTick(tick), waits: false }, {
      changed: (state) => {
        turn.state = state;
        this.showNotes();
      },
      right: (event) => { if (event.firstTry) turn.firstTry += 1; },
      wrong: (awaiting, midi) => {
        this.wrong += 1;
        if (awaiting[0] !== undefined) turn.amiss.add(chart.notes[awaiting[0]]!.bar);
        // while the page still shows the round before, the end has no place for the mark
        if (this.shows(turn)) this.showWrong(this.pageNow(), awaiting.map((i) => turn.onPage[i]!), midi);
      },
      missed: (note) => turn.amiss.add(chart.notes[note]!.bar),
    });
    return turn;
  }

  /** The click under the whole turn, set going just before it: the last one's clicks are over by then. */
  private click(turn: Turn): void {
    if (turn.clicking) return;
    turn.clicking = true;
    // from now on only: a page that stood still would sound all the clicks gone by at once
    const { metronome, clock } = this.input.devices, plan = turn.transport.metronomeFrom(clock.nowMs())!;
    const beats = (turn.chart.bars.length + turn.transport.countInBars) * plan.beatsPerBar - (plan.firstBeat ?? 0);
    if (beats > 0) metronome.start({ ...plan, beats });
  }

  /** A moment of the game: the judge's clock, the others' notes, the ember, and the next turn made ready in time. */
  private goRound(): void {
    const turn = this.now, { clock } = this.input.devices;
    if (!turn || !this.controller) return;
    this.controller.advance(clock.keysUntilMs());
    const now = clock.nowMs(), endMs = turn.transport.timeOfTick(turn.chart.bars.at(-1)!.endTick)!;
    this.sound(turn, now);
    if (!this.next && turn.round < EMBER_RULES.rounds && now >= endMs - READY_MS && (turn.state!.done || now >= endMs - CLICKS_MS)) this.settle(turn, endMs);
    if (this.next) this.sound(this.next, now);
    if (this.next && now >= endMs - CLICKS_MS) this.click(this.next);
    if (now >= endMs) {
      if (!this.next) return this.allOver(turn);
      this.passed(turn, this.bar);
      this.right[turn.round] = Math.max(this.right[turn.round] ?? 0, turn.firstTry);
      this.now = this.next;
      this.next = null;
      this.start = { bpm: this.bpm, glow: this.glow, wrong: this.wrong };
      this.phase = this.now.round < EMBER_RULES.rounds ? 'round' : 'together';
      this.goTo(0);
    } else {
      // the tick is rounded, so the last moment may already read as the bar after the end
      const bar = Math.floor(turn.transport.tickAt(now)! / EMBER_BAR);
      this.goTo(Math.min(turn.chart.bars.length - 1, Math.max(0, bar)));
    }
    if (!this.counted && this.now!.transport.tickAt(now)! >= 0) {
      this.counted = true;
      this.showNotes();
    }
    this.countIn(this.now!, now);
  }

  private sound(turn: Turn, now: number): void {
    const { piano } = this.input.devices, velocity = turn.round < EMBER_RULES.rounds ? VELOCITY.alone : VELOCITY.together;
    for (const sound of turn.voice.upTo(turn.transport.tickAt(now + AHEAD_MS)!, null)) {
      const atMs = Math.max(now, turn.transport.timeOfTick(sound.tick)!);
      if (sound.kind === 'on') piano.noteOn(sound.midi, velocity, atMs);
      else piano.noteOff(sound.midi, atMs);
    }
  }

  /** The student's notes of a turn are over: its coin, the pace of the next, and the next made ready to begin at `atMs`. */
  private settle(turn: Turn, atMs: number): void {
    turn.state!.noteProgress.forEach((p, i) => { if (p === 'pending') turn.amiss.add(turn.chart.notes[i]!.bar); });
    this.clean.push(turn.amiss.size === 0);
    if (turn.round < EMBER_RULES.rounds) this.bpm = paceAfter(this.bpm, turn.amiss.size);
    this.next = this.turn(turn.round + 1, atMs, 0);
    this.drawRings();
    this.showNotes();
  }

  /** The bar that sounds changed: the ember flies on, the bar behind is drawn as it comes next. */
  private goTo(bar: number): void {
    const turn = this.now!;
    const same = bar === this.bar && this.drawnFor === turn.round;
    if (!same) {
      if (bar > this.bar) this.passed(turn, bar - 1);
      this.bar = bar;
      // the end is on the sheet from the last bar of the last round on, which somebody else plays
      if (this.pageShown !== this.pageWanted) this.draw();
      else {
        this.showNotes();
        this.fly();
        this.drawRings();
      }
      this.drawnFor = turn.round;
    }
    const others = turn.round < EMBER_RULES.rounds && !isStudents(bar, turn.round), begun = turn.voice.begun;
    this.tellWho(begun && (others || this.phase === 'together') ? whoPlays(bar, turn.round, this.input.others) : null);
  }
  private drawnFor = -1;

  private passed(turn: Turn, bar: number): void {
    if (turn.round === EMBER_RULES.rounds || !isStudents(bar, turn.round)) return;
    // a last short note not played yet has no judgement at the bar line: it is late already
    const open = turn.chart.notes.some((n, i) => n.bar === bar && turn.state!.noteProgress[i] === 'pending');
    this.glow = glowAfter(this.glow, !open && !turn.amiss.has(bar));
  }

  private tellWho(who: number | null): void {
    if (who !== this.who) this.handlers.playing((this.who = who));
  }

  /** The bar counted in; then, while somebody else plays the bar before the student's, its beats over the student's note, not by ear. */
  private countIn(turn: Turn, now: number): void {
    const tick = turn.transport.tickAt(now)!, bar = Math.floor(tick / EMBER_BAR), next = bar + 1;
    if (tick < 0) return this.showCount(Math.floor(tick / (EMBER_BAR / 4)) + 5);
    const into = turn.round === EMBER_RULES.rounds ? -1 : next < EMBER_BARS ? turn.round : turn.round + 1;
    const counts = this.input.step.ember && tick >= 0 && into >= 0 && !isStudents(bar, turn.round) && (into === EMBER_RULES.rounds || isStudents(next % EMBER_BARS, into));
    const count = counts ? Math.floor((tick - bar * EMBER_BAR) / (EMBER_BAR / 4)) + 1 : null;
    this.showCount(count);
  }

  private showCount(count: number | null, again = false): void {
    if (count === this.count && !again) return;
    this.count = count;
    // the bar counted in may lead to somebody else's bar: then it is not in the student's ink
    const theirs = !this.counted && this.phase === 'round' && !isStudents(0, this.now!.round);
    this.sheet?.view.setCountIn(count, theirs ? undefined : COUNT_INK, COUNT_SIZE);
  }

  private allOver(turn: Turn): void {
    turn.state!.noteProgress.forEach((p, i) => { if (p === 'pending') turn.amiss.add(turn.chart.notes[i]!.bar); });
    this.clean.push(turn.amiss.size === 0);
    this.halt();
    this.tellWho(null);
    this.phase = 'over';
    this.count = null;
    // the count only (d312): the coins of all there were
    this.fact = `${this.clean.filter(Boolean).length}/${EMBER_COINS}`;
    this.draw();
    this.after(END_MS, () => this.finish(false));
  }

  private finish(left: boolean): void {
    if (this.done) return;
    this.done = true;
    this.halt();
    this.clear();
    this.tellWho(null);
    this.handlers.ended({ round: emberRoundOf(this.input.step, this.clean, this.wrong, left), firstTry: this.right.reduce((sum, n) => sum + n, 0) });
  }

  /** The page wanted now: the tune, or the end together from the last bar before it on. */
  private get pageWanted(): 'tune' | 'end' {
    const round = this.now?.round ?? 0;
    return round === EMBER_RULES.rounds || (round === EMBER_RULES.rounds - 1 && this.bar === EMBER_BARS - 1) ? 'end' : 'tune';
  }
  private pageShown: 'tune' | 'end' = 'tune';
  private pageNow(): Chart {
    return this.pageShown === 'end' ? togetherChart(this.input.tune, this.bpm) : emberPage(this.input.tune, this.bpm);
  }
  /** Whether the notes of a turn stand on the page shown. */
  private shows(turn: Turn): boolean {
    return (turn.round === EMBER_RULES.rounds) === (this.pageShown === 'end');
  }

  protected draw(): void {
    this.clear();
    if (this.done) return;
    this.catchPresses();
    const { sheet, staff } = this.plan;
    this.pageShown = this.pageWanted;
    this.sheet = this.input.page(this.pageNow(), staff);
    this.showNotes();
    if (this.phase === 'ready' && !this.input.step.ember) this.art.picture(ICONS.ear, sheet.x + sheet.w / 2 + 6 * this.plan.rings[0]!.r, this.plan.rings[0]!.y, 'emberByEar');
    if (this.phase === 'ready') this.art.goSign('emberReady', sheet.x + sheet.w / 2, this.plan.rings[0]!);
    else this.drawRings();
    if (this.phase !== 'over') this.placeEmber();
    if (this.phase === 'over') this.art.pennant('emberPennant', this.plan.rings[EMBER_RULES.toMoveOn - 1]!);
    this.showCount(this.count, true);
    if (this.fact !== null) this.art.fact(this.fact, sheet, 'emberFact');
  }

  /** Whose bars they are, what was played of the student's, and the note looked for. */
  private showNotes(): void {
    if (!this.sheet) return;
    const { view } = this.sheet;
    if (this.pageShown === 'end') {
      const turn = this.heard?.round === EMBER_RULES.rounds ? this.heard : null;
      const { step } = this.input;
      view.setInks(new Map(togetherChart(this.input.tune, this.bpm).notes.map((_, i) => [i, STUDENT_INK])));
      return view.applyProgress(turn?.state?.noteProgress ?? [], this.phase === 'over' || !step.ember ? [] : turn?.state?.awaiting ?? [0]);
    }
    const { tune, step, others } = this.input, round = this.now?.round ?? 0, notes = pageNotes(tune);
    const progress: NoteProgress[] = notes.map(() => 'pending'), retried = notes.map(() => false);
    const inks = new Map<number, number>(), hidden: number[] = [];
    notes.forEach((note, i) => {
      const mine = shownAsStudents(note.bar, this.bar, round), when = note.bar < this.bar ? Math.min(round + 1, EMBER_RULES.rounds - 1) : round;
      inks.set(i, mine ? STUDENT_INK : OTHERS_INKS[whoPlays(note.bar, when, others)]!);
      if (!mine && step.page === 'own') hidden.push(i);
    });
    const lit: number[] = [];
    for (const turn of [this.now, this.next]) {
      if (!turn?.state || !this.shows(turn)) continue;
      // of the round that sounds only the bars still shown as its own; of the next one those behind the ember
      const here = (i: number) => (turn === this.now ? notes[i]!.bar >= this.bar || round + 1 === EMBER_RULES.rounds : notes[i]!.bar < this.bar);
      turn.onPage.forEach((i, k) => {
        if (!here(i)) return;
        progress[i] = turn.state!.noteProgress[k]!;
        retried[i] = turn.state!.retried?.[k] ?? false;
      });
      // the note looked for is lit in its bar and in the one before, where the beats are counted, so a lit note is never too early to play
      const soon = turn === this.now ? (this.counted ? this.bar + 1 : 0) : this.bar + 1 - EMBER_BARS;
      if (turn === this.heard) lit.push(...turn.state.awaiting.filter((k) => turn.chart.notes[k]!.bar <= soon).map((k) => turn.onPage[k]!));
    }
    view.setInks(inks);
    view.setHidden(hidden);
    view.applyProgress(progress, step.ember ? lit : [], retried);
  }

  /** Where the ember lies: over the middle of the bar that sounds. */
  private spot(): { x: number; y: number } {
    const { view, layout } = this.sheet!;
    const onEnd = this.pageShown === 'end' && this.phase !== 'together', bar = layout.bars[onEnd ? 0 : this.bar]!;
    const at = this.art.at(view.origin.x + bar.x + bar.width / 2, view.origin.y + layout.systems[bar.system]!.topLineY - FLY.over * layout.staffSpace);
    const { width, height } = EMBER_PICTURES[this.glow]!;
    return { x: Math.round(at.x - (FLY.times * width) / 2), y: Math.round(at.y - (FLY.times * height) / 2) };
  }

  private placeEmber(from?: { x: number; y: number }): void {
    if (!this.input.step.ember || !this.sheet) return;
    this.ember?.destroy();
    const to = this.spot();
    this.ember = this.art.picture(EMBER_PICTURES[this.glow]!, 0, 0, 'ember', FLY.times).setPosition(from?.x ?? to.x, from?.y ?? to.y);
    if (!from) return;
    this.scene.tweens.add({ targets: this.ember, x: to.x, y: to.y, duration: FLY.ms, ease: 'Sine.easeInOut' });
  }

  private fly(): void {
    if (this.ember) this.placeEmber({ x: this.ember.x, y: this.ember.y });
  }

  /** The rounds in their order while they go; at the end the coins stand together. */
  private drawRings(): void {
    this.rings?.destroy();
    const over = this.phase === 'over', coins = this.clean.filter(Boolean).length, at = this.now?.round ?? 0;
    this.rings = this.art.rings('emberRings', this.plan.rings, (i) => ({
      ink: STUDENT_INK, is: i >= this.clean.length ? 'open' : (over ? i < coins : this.clean[i]!) ? 'coin' : 'spent', now: !over && i === at,
    }));
  }
}
