import type Phaser from 'phaser';
import type { Breath } from '../../core/band/playing';
import { BoatVoice } from '../../core/boatround';
import { PPQ, type Chart } from '../../core/chart';
import { EMBER_RULES, glowAfter } from '../../core/ember';
import { TempoMode, type NoteProgress, type PlayState } from '../../core/judge';
import { boatRoundPlan, type BoatRoundPlan } from '../../core/layout/boatRoundPlan';
import { Transport } from '../../core/transport';
import { allCoins, coinsOf, emberBar, facesOver, pageOf, pageRound, paceAfter, playsIn, restShown, shownRound, studentNotes, studentRound, turnsRoundOf, TURN_BAR, type TurnGame } from '../../core/turns';
import { breathsIn, pianoNotes, type Player } from '../../core/turns/players';
import type { MusiciansSound } from '../../io/audio';
import { EMBER_PICTURES } from '../ui/pixel/emberArt';
import { ICONS } from '../ui/pixel/iconArt';
import { ART_DETAIL } from '../../core/layout/frame';
import { nextTempoMark, rightMark } from '../../core/text/marks';
import { PixelImage, type RgbaArt } from '../ui/pixel/PixelObjects';
import type { SharpImage } from '../ui/sharp/SharpImage';
import { STUDENT_INK, VISITOR_INK } from './exchangeView';
import { markStandIns } from './awaitedKeys';
import { AGAIN_MS, AHEAD_MS, COUNT_SIZE, LEAD_MS, SheetGame, TICK_MS, type SheetInput } from './sheetGame';

/** Offered once more, it begins only by a key pressed after this long without one: not by what is still played after the end. */
const QUIET_MS = 1000;
/** The next round is made ready this long before it begins, so its first note may come early; its clicks a moment before. */
const READY_MS = 420;
const CLICKS_MS = 200;
const END_MS = 3500;
/** The inks of the others' bars, by who plays: neither the student's blue nor the green of a note played. */
const OTHERS_INKS = [0x8a4b1f, 0x5b5b66, VISITOR_INK] as const;
/** The count in the student's own ink. */
const COUNT_INK = `#${STUDENT_INK.toString(16).padStart(6, '0')}`;
/** The ember over its bar: staff spaces over the staff, its size, how long it flies to the next bar. AX-3 provisional. */
const FLY = { over: 2.4, times: 1, ms: 220 } as const;
/** The face of who plays a bar, in fine pixels, at the bar's end over the staff, or after the clef: staff spaces from the bar line, from the clef to its far side and over the staff, and how far it rises while they play. AX-3 provisional. */
const FACE = { side: 20, in: 0.3, start: 3.2, over: 0.3, rises: 0.5 } as const;

/** What was played, and whether the student went to the end and did not press to leave there: then the page comes once more. */
export interface TurnsEnd { readonly round: ReturnType<typeof turnsRoundOf>; readonly firstTry: number; readonly again: boolean }

export interface TurnsHandlers {
  /** Which of the others plays, by their place in the circle; null: none. */
  playing(who: number | null): void;
  ended(result: TurnsEnd): void;
}

interface Input extends SheetInput {
  readonly game: TurnGame;
  /** The others by their place in the circle, each with their instrument; null: none, they play the piano. */
  readonly players: readonly (Player | null)[];
  readonly musicians: MusiciansSound;
  /** The face of each of the others in a square of `side` fine pixels; null: they have no art. */
  readonly face: (who: number, side: number) => RgbaArt | null;
}

/** One round: what the student plays, what the others do, on a clock of its own. */
interface Turn {
  readonly round: number;
  readonly chart: Chart;
  /** The place on the page of each of the student's notes. */
  readonly onPage: readonly number[];
  readonly transport: Transport;
  /** What the others play on the piano, and what is still to come on their own instruments. */
  readonly voice: BoatVoice;
  readonly breaths: Breath[];
  /** Bars with something amiss, and the notes right at the first key. */
  readonly amiss: Set<number>;
  firstTry: number;
  state: PlayState | null;
  clicking: boolean;
}

/** The page is read until the student is ready; then round after round; the count. */
type Phase = 'ready' | 'round' | 'over';

/**
 * "Pass the ember" drawn over the fire (ft_1_87): one page, the student's bars in their ink and the others' in theirs, the
 * ember over the bar that sounds. A bar gone by is at once drawn as the next round has it, so what lies ahead is always
 * read as it will be played. The rules are in `core/ember`; the clock never waits. No sentence is shown (d312).
 */
export class TurnsView extends SheetGame {
  private phase: Phase = 'ready';
  private bpm: number;
  /** The pace of the round before the one made last: until the new one is under way both are shown. */
  private paceBefore: number;
  private paceShown = '';
  private glow: number = EMBER_RULES.glow.first;
  /** The turn that sounds, and the next one once it is ready: the keys are the next one's from then on. */
  private now: Turn | null = null;
  private next: Turn | null = null;
  private bar = 0;
  /** The beat that sounds, from the round's start; before it negative. */
  private beat = 0;
  private readonly clean: boolean[] = [];
  private readonly right: number[] = [];
  private wrong = 0;
  /** How the round that sounds began, for when it is begun again. */
  private start: { readonly bpm: number; readonly glow: number; readonly wrong: number };
  private who: number | null = null;
  private count: number | null = null;
  /** Whether the bar counted in is over. */
  private counted = false;
  private fact: string | null = null;
  private stopKeys: (() => void) | null = null;
  private readonly plan: BoatRoundPlan;
  private ember: PixelImage | null = null;
  private rings: Phaser.GameObjects.Graphics | null = null;
  private paceChip: SharpImage | null = null;
  private readonly faces: PixelImage[] = [];
  private facesAt = '';

  private constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, private readonly input: Input, private readonly handlers: TurnsHandlers) {
    super(scene, layer, input);
    // the coins of a round stand together, with a gap to the next round's
    const aRound = Math.ceil(input.game.rounds[0]!.bars / input.game.coinBars), coins = allCoins(input.game);
    this.plan = boatRoundPlan(input.area, coins, aRound > 1 ? aRound : coins);
    this.bpm = input.game.pace;
    this.paceBefore = this.bpm;
    this.start = { bpm: this.bpm, glow: this.glow, wrong: 0 };
  }

  static open(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, input: Input, handlers: TurnsHandlers): TurnsView {
    const view = new TurnsView(scene, layer, input, handlers);
    view.getReady();
    return view;
  }

  /** What the game shows now, for the tests and the self-playing demo. */
  get view(): { phase: Phase; step: string; round: number; bar: number; ticks: number; bpm: number; glow: number; pace: string; clean: readonly boolean[]; mine: boolean; fact: string | null; done: boolean } {
    return {
      phase: this.phase, step: this.input.game.step, round: this.now?.round ?? 0, bar: this.bar, ticks: this.input.game.rounds[this.now?.round ?? 0]!.bars * TURN_BAR, bpm: this.bpm, glow: this.glow, pace: this.paceShown, clean: [...this.clean],
      mine: this.phase === 'round' && playsIn(this.input.game, this.now!.round, this.bar), fact: this.fact, done: this.done,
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
    else if (this.phase === 'over') this.finish(false, false);
  }

  /** The last line stands and waits for a press (`goOnByKey`). */
  get atEnd(): boolean {
    return this.phase === 'over';
  }

  leave(): void {
    this.finish(this.phase !== 'over', false);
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
    this.paceChip = null;
    this.faces.length = 0;
    this.facesAt = '';
  }

  protected override halt(): void {
    super.halt();
    this.stopKeys?.();
    this.stopKeys = null;
    for (const turn of [this.now, this.next]) if (turn) this.right[turn.round] = Math.max(this.right[turn.round] ?? 0, turn.firstTry);
    if (this.now) {
      this.input.devices.piano.allNotesOff();
      this.input.musicians.stop();
    }
    this.next = null;
  }

  /** The page is there to be read for as long as the student likes; any key, or a press, begins. */
  private getReady(): void {
    this.phase = 'ready';
    const { again, devices: { clock } } = this.input;
    let last = again ? clock.nowMs() : -Infinity;
    this.stopKeys = this.keyboard.onNote((event) => {
      if (!(event.kind === 'on' && event.velocity > 0) || this.held || this.done) return;
      const quiet = clock.nowMs() - last >= QUIET_MS;
      last = again ? clock.nowMs() : last;
      if (quiet) this.begin(0);
    });
    this.draw();
    if (this.input.again) this.after(AGAIN_MS, () => { if (this.phase === 'ready') this.finish(true); });
  }

  /** Round `round` from its first bar, one bar counted in. */
  private begin(round: number): void {
    this.stopKeys?.();
    this.stopKeys = null;
    this.clean.length = Math.min(this.clean.length, this.coinsBefore(round));
    this.next = null;
    this.bar = 0;
    this.count = null;
    this.counted = false;
    this.beat = -5;
    this.phase = 'round';
    this.now = this.turn(round, this.input.devices.clock.nowMs() + LEAD_MS, 1);
    this.click(this.now);
    this.draw();
    this.ticker = this.scene.time.addEvent({ delay: TICK_MS, loop: true, callback: () => this.goRound() });
  }

  /** Makes a turn that starts at `atMs`; the keys are its from now on. */
  private turn(round: number, atMs: number, countInBars: number): Turn {
    const { game } = this.input, chart = studentRound(game, round, this.bpm);
    const transport = new Transport(chart, { countInBars });
    transport.start(atMs);
    // an instrument still on its way: the piano this round
    const players = this.input.players.map((player) => (player && this.input.musicians.has(player.instrument) ? player : null));
    const turn: Turn = {
      round, chart, transport, onPage: studentNotes(game, round),
      voice: new BoatVoice(pianoNotes(game.rounds[round]!, players)), breaths: breathsIn(game, round, players, this.bpm), amiss: new Set(), firstTry: 0, state: null, clicking: false,
    };
    turn.state = this.listen(game.kind, chart, new TempoMode(chart, transport, { gradeHold: false }), { timeOfTick: (tick) => transport.timeOfTick(tick), waits: false }, {
      changed: (state) => {
        turn.state = state;
        this.showNotes();
      },
      right: (event) => { if (event.firstTry) turn.firstTry += 1; },
      wrong: (awaiting, midi) => {
        this.wrong += 1;
        if (awaiting[0] !== undefined) turn.amiss.add(chart.notes[awaiting[0]]!.bar);
        // while the sheet still shows the page before, there is no place for the mark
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
    if (!this.next && turn.round + 1 < this.input.game.rounds.length && now >= endMs - READY_MS && (turn.state!.done || now >= endMs - CLICKS_MS)) this.settle(turn, endMs);
    if (this.next) this.sound(this.next, now);
    if (this.next && now >= endMs - CLICKS_MS) this.click(this.next);
    if (now >= endMs) {
      if (!this.next) return this.allOver(turn);
      this.passed(turn, this.bar);
      this.right[turn.round] = Math.max(this.right[turn.round] ?? 0, turn.firstTry);
      this.now = this.next;
      this.next = null;
      this.start = { bpm: this.bpm, glow: this.glow, wrong: this.wrong };
      this.goTo(0);
    } else {
      // the tick is rounded, so the last moment may already read as the bar after the end
      const bar = Math.floor(turn.transport.tickAt(now)! / TURN_BAR);
      this.goTo(Math.min(turn.chart.bars.length - 1, Math.max(0, bar)));
    }
    const beat = Math.floor(this.now!.transport.tickAt(now)! / PPQ), begun = !this.counted && beat >= 0;
    const moved = beat !== this.beat && this.input.game.lead === 'beat';
    this.beat = beat;
    if (begun) this.counted = true;
    if (begun || moved) this.showNotes();
    this.countIn(this.now!, now);
    if (this.pace !== this.paceShown) this.drawRings();
  }

  private sound(turn: Turn, now: number): void {
    const { piano } = this.input.devices, { loud } = this.input.game.rounds[turn.round]!, { transport } = turn;
    const at = transport.tickAt(now)!, upTo = transport.tickAt(now + AHEAD_MS)!;
    for (const sound of turn.voice.upTo(upTo, null)) {
      const atMs = Math.max(now, transport.timeOfTick(sound.tick)!);
      if (sound.kind === 'on') piano.noteOn(sound.midi, loud, atMs);
      else piano.noteOff(sound.midi, atMs);
    }
    while (turn.breaths[0] && turn.breaths[0].tick <= upTo) {
      const { instrument, notes, tick, end } = turn.breaths.shift()!;
      // one over before it could sound is left out, never played late in a heap
      if (end > at) this.input.musicians.play(instrument, notes, transport.timeOfTick(tick)!);
    }
  }

  /** The coins of a turn, once nothing more of it can be played: a note not played by then is amiss. */
  private takeCoins(turn: Turn): void {
    turn.state!.noteProgress.forEach((p, i) => { if (p === 'pending') turn.amiss.add(turn.chart.notes[i]!.bar); });
    this.clean.push(...coinsOf(this.input.game, turn.round, turn.amiss));
  }
  private coinsBefore(round: number): number {
    return allCoins({ ...this.input.game, rounds: this.input.game.rounds.slice(0, round) });
  }

  /** The student's notes of a turn are over: its coins, the pace of the next, and the next made ready to begin at `atMs`. */
  private settle(turn: Turn, atMs: number): void {
    this.takeCoins(turn);
    this.paceBefore = this.bpm;
    this.bpm = this.paceNext(turn);
    this.next = this.turn(turn.round + 1, atMs, 0);
    this.drawRings();
    this.showNotes();
  }

  private paceNext(turn: Turn): number {
    return paceAfter(this.bpm, turn.amiss.size, this.input.game.pace);
  }

  /**
   * The pace beside the rings, `♩60`, and as soon as the student's notes of the round are over the next round's with it, `♩60→65`,
   * until that round's first bar is over: the student sees that it goes faster before it does (rule 4).
   */
  private get pace(): string {
    const { now: turn, next } = this;
    if (next || (turn && turn.round > 0 && this.bar === 0)) return nextTempoMark(this.paceBefore, this.bpm);
    const last = !turn || turn.round + 1 >= this.input.game.rounds.length;
    return nextTempoMark(this.bpm, !last && turn.state?.done ? this.paceNext(turn) : this.bpm);
  }

  /** The bar that sounds changed: the ember flies on, the bar behind is drawn as it comes next. */
  private goTo(bar: number): void {
    const turn = this.now!;
    const same = bar === this.bar && this.drawnFor === turn.round;
    if (!same) {
      if (bar > this.bar) this.passed(turn, bar - 1);
      this.bar = bar;
      if (this.pageShown !== this.pageWanted) this.draw();
      else {
        this.showNotes();
        this.fly();
        this.drawRings();
      }
      this.drawnFor = turn.round;
    }
    this.tellWho(this.counted ? this.input.game.rounds[turn.round]!.whoSounds(bar) : null);
  }
  private drawnFor = -1;

  private passed(turn: Turn, bar: number): void {
    if (!playsIn(this.input.game, turn.round, bar)) return;
    // a last short note not played yet has no judgement at the bar line: it is late already
    const open = turn.chart.notes.some((n, i) => n.bar === bar && turn.state!.noteProgress[i] === 'pending');
    this.glow = glowAfter(this.glow, !open && !turn.amiss.has(bar));
  }

  private tellWho(who: number | null): void {
    if (who !== this.who) this.handlers.playing((this.who = who));
  }

  /** The bar counted in; then, while somebody else plays the bar before the student's, its beats over the student's note, not by ear. */
  private countIn(turn: Turn, now: number): void {
    const { game } = this.input, tick = turn.transport.tickAt(now)!, bar = Math.floor(tick / TURN_BAR);
    if (tick < 0) return this.showCount(Math.floor(tick / (TURN_BAR / 4)) + 5);
    const last = bar + 1 >= game.rounds[turn.round]!.bars, into = last ? turn.round + 1 : turn.round;
    const counts = game.guided && into < game.rounds.length && !playsIn(game, turn.round, bar) && playsIn(game, into, last ? 0 : bar + 1);
    const count = counts ? Math.floor((tick - bar * TURN_BAR) / (TURN_BAR / 4)) + 1 : null;
    this.showCount(count);
  }

  private showCount(count: number | null, again = false): void {
    if (count === this.count && !again) return;
    this.count = count;
    // the bar counted in may lead to somebody else's bar: then it is not in the student's ink
    const theirs = !this.counted && this.now !== null && !playsIn(this.input.game, this.now.round, 0);
    this.sheet?.view.setCountIn(count, theirs ? undefined : COUNT_INK, COUNT_SIZE);
  }

  private allOver(turn: Turn): void {
    this.takeCoins(turn);
    this.halt();
    this.tellWho(null);
    this.phase = 'over';
    this.count = null;
    // the count only (d312): the coins of all there were
    this.fact = rightMark(this.clean.filter(Boolean).length, allCoins(this.input.game));
    this.draw();
    this.after(END_MS, () => this.finish(false));
  }

  private finish(left: boolean, again = !left): void {
    if (this.done) return;
    this.done = true;
    this.halt();
    this.clear();
    this.tellWho(null);
    this.handlers.ended({ round: turnsRoundOf(this.input.game, this.clean, this.wrong, left), firstTry: this.right.reduce((sum, n) => sum + n, 0), again });
  }

  /** The round whose page is wanted now, and the one whose page is on the sheet. */
  private get pageWanted(): string {
    return this.input.game.rounds[this.wantedRound]!.page;
  }
  private get wantedRound(): number {
    return pageRound(this.input.game, this.now?.round ?? 0, this.bar);
  }
  private pageShown = '';
  private pageNow(): Chart {
    return pageOf(this.input.game, this.wantedRound, this.bpm);
  }
  /** Whether the notes of a turn stand on the page shown. */
  private shows(turn: Turn): boolean {
    return this.input.game.rounds[turn.round]!.page === this.pageShown;
  }

  protected draw(): void {
    this.clear();
    if (this.done) return;
    this.catchPresses();
    const { sheet, staff } = this.plan;
    this.pageShown = this.pageWanted;
    this.sheet = this.input.page(this.pageNow(), staff);
    this.art.leftHand(this.pageNow(), this.plan.rings[0]!);
    this.showNotes();
    if (this.phase === 'ready' && !this.input.game.guided) this.art.picture(ICONS.ear, sheet.x + sheet.w / 2 + 6 * this.plan.rings[0]!.r, this.plan.rings[0]!.y, 'emberByEar');
    if (this.phase === 'ready') this.art.goSign('emberReady', sheet.x + sheet.w / 2, this.plan.rings[0]!);
    else this.drawRings();
    if (this.phase !== 'over') this.placeEmber();
    if (this.phase === 'over') this.art.pennant('emberPennant', this.plan.rings[this.input.game.toMoveOn - 1]!);
    this.showCount(this.count, true);
    if (this.fact !== null) this.art.fact(this.fact, sheet, 'emberFact');
  }

  /**
   * Whether a note looked for is lit yet, so that a lit note is never too early to play: from the bar before its own, where
   * the beats are counted over it, or from the beat before, where the student counts rests.
   */
  private soon(turn: Turn, note: { readonly tick: number; readonly bar: number }): boolean {
    const bars = turn === this.now ? 0 : this.input.game.rounds[this.now!.round]!.bars;
    if (this.input.game.lead === 'beat') return bars * TURN_BAR + note.tick <= (this.beat + 1) * PPQ;
    return bars + note.bar <= (this.counted ? this.bar + 1 : 0);
  }

  /** Whose bars they are, what was played of the student's, and the note looked for. */
  private showNotes(): void {
    if (!this.sheet) return;
    const { view } = this.sheet;
    const { game } = this.input, round = this.wantedRound, sounds = this.now?.round === round ? this.bar : 0, { notes } = game.rounds[round]!;
    const progress: NoteProgress[] = notes.map(() => 'pending'), retried = notes.map(() => false);
    const inks = new Map<number, number>(), hidden: number[] = [];
    const shown = notes.map((note) => (this.phase === 'over' ? round : shownRound(game, round, note.bar, sounds)));
    notes.forEach((_, i) => {
      const who = game.rounds[shown[i]!]!.whose(i);
      inks.set(i, who === null ? STUDENT_INK : OTHERS_INKS[who]!);
      if (who !== null && !game.whole) hidden.push(i);
    });
    const lit: number[] = [];
    for (const turn of [this.now, this.next]) {
      if (!turn?.state || !this.shows(turn)) continue;
      // of each round the bars shown as its own: of the one that sounds those ahead, of the next one those behind
      turn.onPage.forEach((i, k) => {
        if (shown[i] !== turn.round) return;
        progress[i] = turn.state!.noteProgress[k]!;
        retried[i] = turn.state!.retried?.[k] ?? false;
      });
      if (turn === this.heard && this.phase !== 'over') lit.push(...turn.state.awaiting.filter((k) => this.soon(turn, turn.chart.notes[k]!)).map((k) => turn.onPage[k]!));
    }
    // while somebody else ends the round, the note the next one begins with, if the student begins it
    const { now } = this;
    if (game.lead === 'bar' && now && !this.next && now.state?.done && this.phase === 'round' && now.round + 1 < game.rounds.length && this.bar === game.rounds[now.round]!.bars - 1 && playsIn(game, now.round + 1, 0)) lit.push(studentNotes(game, now.round + 1)[0]!);
    view.setInks(inks);
    view.setHidden(hidden);
    const { rests = [] } = game.rounds[round]!;
    view.setHiddenRests(rests.flatMap((rest, i) => (restShown(rest, game.rounds[this.phase === 'over' ? round : shownRound(game, round, Math.floor(rest.tick / TURN_BAR), sounds)]!) ? [] : [i])));
    markStandIns(view, [...new Set(shown)].map((r) => ({ chart: studentRound(game, r, this.bpm), onStaff: studentNotes(game, r).map((i) => (shown[i] === r ? i : -1)) })));
    view.applyProgress(progress, game.guided ? lit : [], retried);
    this.showFaces(round, this.phase === 'over' ? 0 : sounds);
  }

  /** The face of each of the others over the bars that are theirs, or at the page's start; who plays now rises a little, but not by ear: there the student keeps the place. */
  private showFaces(round: number, sounds: number): void {
    const { game, face } = this.input, { view, layout } = this.sheet!, { start, bars } = facesOver(game, round, sounds);
    const plays = game.guided && this.counted && this.phase === 'round' && this.now?.round === round ? sounds : null, key = JSON.stringify([start, bars, start === null ? plays : plays !== null]);
    if (key === this.facesAt) return;
    this.facesAt = key;
    this.faces.splice(0).forEach((old) => old.destroy());
    const put = (who: number | null, right: number, system: number, rises: boolean) => {
      const art = who === null ? null : face(who, FACE.side), side = FACE.side / ART_DETAIL;
      if (!art) return;
      const to = this.art.at(view.origin.x + right, view.origin.y + layout.systems[system]!.topLineY - (FACE.over + (rises ? FACE.rises : 0)) * layout.staffSpace), fine = (n: number) => Math.round((n - side) * ART_DETAIL) / ART_DETAIL;
      this.faces.push(this.art.add(new PixelImage(this.scene, fine(to.x), fine(to.y), art).setScale(1 / ART_DETAIL).setName('turnsFace')));
    };
    const clef = layout.clefs[0]!;
    put(start, clef.x + clef.w + FACE.start * layout.staffSpace, 0, plays !== null);
    bars.forEach((who, i) => put(who, layout.bars[i]!.x + layout.bars[i]!.width - FACE.in * layout.staffSpace, layout.bars[i]!.system, plays === i));
  }

  /** Where the ember lies: over the middle of its bar, or over the clef while it waits beside the page. */
  private spot(): { x: number; y: number } {
    const { view, layout } = this.sheet!;
    const over = emberBar(this.input.game, this.now?.round ?? 0, this.bar), bar = layout.bars[over ?? 0]!;
    const at = this.art.at(view.origin.x + (over === null ? layout.clefs[0]!.x + layout.clefs[0]!.w / 2 : bar.x + bar.width / 2), view.origin.y + layout.systems[bar.system]!.topLineY - FLY.over * layout.staffSpace);
    const { width, height } = EMBER_PICTURES[this.glow]!;
    return { x: Math.round(at.x - (FLY.times * width) / 2), y: Math.round(at.y - (FLY.times * height) / 2) };
  }

  private placeEmber(from?: { x: number; y: number }): void {
    if (!this.input.game.ember || !this.sheet) return;
    this.ember?.destroy();
    const to = this.spot();
    this.ember = this.art.picture(EMBER_PICTURES[this.glow]!, 0, 0, 'ember', FLY.times).setPosition(from?.x ?? to.x, from?.y ?? to.y);
    if (!from) return;
    this.scene.tweens.add({ targets: this.ember, x: to.x, y: to.y, duration: FLY.ms, ease: 'Sine.easeInOut' });
  }

  private fly(): void {
    if (this.ember) this.placeEmber({ x: this.ember.x, y: this.ember.y });
  }

  /** The coins in their order while the rounds go; at the end those held stand together. */
  private drawRings(): void {
    this.rings?.destroy();
    const over = this.phase === 'over', coins = this.clean.filter(Boolean).length, at = this.now?.round ?? 0;
    const now = this.coinsBefore(at) + Math.floor(this.bar / this.input.game.coinBars);
    this.rings = this.art.rings('emberRings', this.plan.rings, (i) => ({
      ink: STUDENT_INK, is: i >= this.clean.length ? 'open' : (over ? i < coins : this.clean[i]!) ? 'coin' : 'spent', now: !over && i === now,
    }));
    this.paceChip?.destroy();
    this.paceShown = this.pace;
    this.paceChip = over ? null : this.art.beside(this.paceShown, this.plan.rings.at(-1)!, 'emberPace');
  }
}
