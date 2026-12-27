import type Phaser from 'phaser';
import { aloneChart, barsALine, BoatVoice, boatNotes, boatOnPage, boatRoundOf, clicksOf, countAt, enoughOf, linesOf, mayLook, onPage, pageChart, paceOf, phraseOf, roundPhrases, roundTicks, studentChart, thirdChart, thirdOnPage, type BoatStep, type RoundPage } from '../../core/boatround';
import { playedPart, type Touch } from '../../core/band/playing';
import type { Chart } from '../../core/chart';
import { DEFAULT_FOLLOW_RULES, TempoMode, type PlayState } from '../../core/judge';
import { boatRoundPlan, type BoatRoundPlan } from '../../core/layout/boatRoundPlan';
import { ART_DETAIL } from '../../core/layout/frame';
import { playheadAt } from '../../core/layout/playhead';
import type { VoiceInstrument } from '../../core/sound/sceneVoices';
import { pieceTitle } from '../../core/text/pieceTitle';
import { clickTimeMs, Transport } from '../../core/transport';
import { rightMark } from '../../core/text/marks';
import type { MusiciansSound } from '../../io/audio';
import { BOAT_PICTURES, BOAT_WATERLINE } from '../ui/pixel/ailmentArt';
import { PixelImage, type RgbaArt } from '../ui/pixel/PixelObjects';
import { STUDENT_INK } from './exchangeView';
import { markStandIns } from './awaitedKeys';
import { AGAIN_MS, AHEAD_MS, LEAD_MS, SheetGame, TICK_MS, type RightNote, type SheetInput } from './sheetGame';

/** From the page played alone to the round, and at the end (ms). */
const NEXT_MS = 900;
const END_MS = 3500;
/** How strongly the boat plays: under the student. */
const BOAT_VELOCITY = 58;
/** The water a line of the page stands over, and the boat on it: staff spaces under the staff, on a page of three lines those a boat keeps clear for the notes and its art rows over the sheet's edge, pixels of a wave. AX-3 provisional. */
const WATER = { under: 3.7, clear: 1.6, edge: 5, ink: 0x3d7ea6, alpha: 0.55, wave: 26, high: 3 } as const;

export interface BoatRoundEnd {
  readonly round: ReturnType<typeof boatRoundOf>;
  /** Notes right at the first key, those of the page alone too. */
  readonly firstTry: number;
  /** Played to its end and not pressed away: the page comes once more. */
  readonly again: boolean;
}

export interface BoatRoundHandlers {
  /** The character plays (true) or listens (false): its figure shows its state. */
  playing(on: boolean): void;
  ended(result: BoatRoundEnd): void;
}

/** Who joins in as the third voice, on their own instrument. */
export interface ThirdVoice {
  readonly instrument: VoiceInstrument;
  readonly touch: Touch | undefined;
  readonly musicians: MusiciansSound;
  /** Its face in a square of `side` fine pixels; null: it has no art. */
  readonly face: (side: number) => RgbaArt | null;
  playing(on: boolean): void;
}

interface Input extends SheetInput {
  readonly tune: RoundPage;
  readonly step: BoatStep;
  /** There in the step that asks for it. */
  readonly third?: ThirdVoice;
}

/** The face in the third voice's boat, in fine pixels: no higher over the water than the other's sail. */
const FACE_SIDE = 24;

/** The page alone, the breath after it, the round, its end. */
type Phase = 'alone' | 'next' | 'round' | 'over';

/**
 * "The boat round" drawn over a scene (ft_1_86): the student plays the page alone in Wait mode, which sets the boat's pace;
 * then both go round it twice, the fisherman's boat on the water under the notes he plays; in one step a third voice comes after it in a boat of its own. In the first step the clock follows
 * the student and the boat waits with it; in the last the student plays both parts, one in each hand. No sentence is shown (d312). The rules are in `core/boatround`.
 */
export class BoatRoundView extends SheetGame {
  private phase: Phase = 'alone';
  private bpm: number;
  private state: PlayState | null = null;
  private transport: Transport | null = null;
  private voice: BoatVoice | null = null;
  private presses: { tick: number; timeMs: number }[] = [];
  /** Notes right at the first key: of the page alone, and of the round now. */
  private alone = 0;
  private inRound = 0;
  /** The most of either before Kiur came to the door and it was begun again: those are paid too, once. */
  private readonly before = { alone: 0, inRound: 0 };
  private wrong = 0;
  private readonly amiss = new Set<number>();
  private lap = 0;
  private atTick = 0;
  /** What is drawn now: the boat's figure as one that plays, the rings and the phrases done they show. */
  private sounded = false;
  private ringsAt = 0;
  /** The beat the student is counted in on, 0 before that bar; null: they play. */
  private count: number | null = null;
  private rings: Phaser.GameObjects.Graphics | null = null;
  private fact: string | null = null;
  private readonly plan: BoatRoundPlan;
  /** The boat as it goes, and as it lies at its anchor while it waits. */
  private boats: { readonly goes: PixelImage; readonly lies: PixelImage } | null = null;
  private stands = false;
  private thirdBoat: { readonly hull: PixelImage; readonly face: PixelImage | null } | null = null;
  private thirdSounds = false;

  private constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, private readonly input: Input, private readonly handlers: BoatRoundHandlers) {
    super(scene, layer, input);
    this.plan = boatRoundPlan(input.area, roundPhrases(input.tune), roundPhrases(input.tune), linesOf(input.tune));
    this.bpm = paceOf([], input.tune);
  }

  static open(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, input: Input, handlers: BoatRoundHandlers): BoatRoundView {
    const view = new BoatRoundView(scene, layer, input, handlers);
    view.playAlone();
    return view;
  }

  /** What the game shows now, for the tests and the self-playing demo. */
  get view(): { phase: Phase; step: string; bpm: number; lap: number; tick: number; played: number; amiss: number[]; boat: number | null; third: number | null; fact: string | null; done: boolean } {
    return {
      phase: this.phase, step: this.input.step.id, bpm: this.bpm, lap: this.lap, tick: this.atTick, played: this.playedNotes, amiss: [...this.amiss],
      boat: this.phase === 'round' ? boatOnPage(this.input.tune, this.input.step, this.atTick) : null, third: this.thirdSounds ? thirdOnPage(this.input.tune, this.atTick).at : null, fact: this.fact, done: this.done,
    };
  }

  /** The keys the student is to play now, in order. */
  get studentPhrase(): Chart | null {
    const first = this.state?.awaiting[0], chart = this.playing;
    return chart && first !== undefined ? { ...chart, notes: chart.notes.slice(first) } : null;
  }

  private get playing(): Chart | null {
    const { tune, step } = this.input;
    if (this.phase === 'alone') return aloneChart(tune, step, this.bpm);
    return this.phase === 'round' ? studentChart(tune, step, this.bpm) : null;
  }

  private get playedNotes(): number {
    return this.state?.noteProgress.filter((p) => p !== 'pending').length ?? 0;
  }

  press(): void {
    if (this.phase === 'over') this.finish(false, false);
  }

  /** The last line stands and waits for a press (`goOnByKey`). */
  get atEnd(): boolean {
    return this.phase === 'over';
  }

  leave(): void {
    // who has played all of theirs and only hears the others end it has not left it
    const through = this.phase === 'round' && this.state?.awaiting.length === 0;
    this.finish(this.phase !== 'over' && !through, false);
  }

  /** The scene was drawn again, its figures at rest: those that play are told again. */
  override redrawIn(layer: Phaser.GameObjects.Container): void {
    this.sounded = this.thirdSounds = false;
    super.redrawIn(layer);
  }

  /** Kiur comes to the door after key bashing (ft_1_15 rule 6): all falls silent, and the page or the round is begun again after. */
  hold(): void {
    if (this.done || this.phase === 'over') return;
    this.held = true;
    this.before.alone = Math.max(this.before.alone, this.alone);
    this.before.inRound = Math.max(this.before.inRound, this.inRound);
    this.halt();
    this.rest();
  }

  goOn(): void {
    if (!this.held || this.done) return;
    this.held = false;
    if (this.phase === 'alone') this.playAlone();
    else this.playRound();
  }

  override clear(): void {
    super.clear();
    this.boats = null;
    this.thirdBoat = null;
    this.rings = null;
  }

  protected override halt(): void {
    super.halt();
    if (this.voice) {
      this.input.devices.piano.allNotesOff();
      this.input.third?.musicians.stop();
    }
    this.voice = null;
    this.transport = null;
  }

  /** The page alone: read and played in Wait mode; what is played sets the boat's pace. */
  private playAlone(): void {
    this.phase = 'alone';
    this.presses = [];
    this.alone = 0;
    const chart = aloneChart(this.input.tune, this.input.step, this.bpm);
    this.hear(chart, undefined, (event) => {
      if (event.firstTry) this.alone += 1;
      this.presses.push({ tick: chart.notes[event.noteIndex]!.tick, timeMs: event.timeMs });
    }, () => {
      this.halt();
      this.bpm = paceOf(this.presses, this.input.tune);
      this.phase = 'next';
      this.draw();
      this.after(NEXT_MS, () => this.playRound());
    });
    this.draw();
    this.offer();
  }

  /** The page offered once more goes by itself when nobody plays; a wrong key is a try. */
  private offer(): void {
    if (this.input.again) this.after(AGAIN_MS, () => { if (this.phase === 'alone' && this.presses.length === 0) this.finish(true); });
  }

  /** The round: the student's laps on the round's clock, the boat's voice beside them. */
  private playRound(): void {
    const { tune, step, devices, third } = this.input;
    this.phase = 'round';
    this.inRound = 0;
    this.wrong = 0;
    this.amiss.clear();
    this.lap = 0;
    this.atTick = 0;
    this.stands = false;
    this.count = step.clock === 'waits' ? null : 0;
    const chart = studentChart(tune, step, this.bpm), waits = step.clock === 'waits';
    const transport = new Transport(chart, { countInBars: waits ? 0 : 1 });
    this.transport = transport;
    this.voice = new BoatVoice(boatNotes(tune, step));
    if (!waits) {
      transport.start(devices.clock.nowMs() + LEAD_MS);
      const { beats, silent } = clicksOf(tune, step), click = transport.metronome()!;
      devices.metronome.start({ ...click, beats, silentAtMs: silent.map((beat) => clickTimeMs(click, beat)) });
      // handed over whole: nobody waits in this step, so its notes keep their times
      if (step.third && third) third.musicians.play(third.instrument, playedPart(thirdChart(tune, step, this.bpm), third.instrument, 100, undefined, third.touch, 'second'), transport.timeOfTick(0)!);
    }
    const mode = new TempoMode(chart, transport, { gradeHold: false, ...(waits ? { start: 'firstNote' as const, follow: DEFAULT_FOLLOW_RULES } : {}) });
    this.hear(chart, mode, (event) => { if (event.firstTry) this.inRound += 1; }, () => undefined);
    this.draw();
    this.ticker = this.scene.time.addEvent({ delay: TICK_MS, loop: true, callback: () => this.goAlong() });
  }

  private hear(chart: Chart, mode: TempoMode | undefined, right: (event: RightNote) => void, completed: () => void): void {
    const { transport } = this, clock = transport ? { timeOfTick: (tick: number) => transport.timeOfTick(tick), waits: this.input.step.clock === 'waits' } : null;
    this.state = this.listen('boatRound', chart, mode, clock, {
      changed: (state) => {
        this.state = state;
        this.showPlayed();
      },
      right,
      wrong: (awaiting, midi) => {
        this.wrong += this.phase === 'round' ? 1 : 0;
        if (this.phase === 'alone') this.offer();
        if (awaiting[0] !== undefined) this.spoil(awaiting[0]);
        this.showWrong(this.pageNow(), awaiting.map((i) => (this.phase === 'round' ? onPage(this.input.tune, this.input.step, i).note : i)), midi);
      },
      missed: (note) => this.spoil(note),
      completed,
    });
  }

  /** The phrase of the round the student's note is in has something amiss: it gets no coin. */
  private spoil(note: number): void {
    if (this.phase === 'round') this.amiss.add(phraseOf(this.input.tune, this.input.step, note));
  }

  /** A moment of the round: the judge's clock goes on, the boat's notes that are due sound, the boat moves. */
  private goAlong(): void {
    const { transport, voice, controller } = this, { piano, clock } = this.input.devices;
    if (!transport || !voice || !controller || !transport.started) return;
    // kept waiting only once every key pressed until then was heard: the keys come a little after the clock
    const heard = clock.keysUntilMs(), kept = this.state?.awaiting[0];
    if (kept !== undefined && !mayLook(this.input.tune, this.input.step, kept) && controller.standsAt(heard) < heard) this.spoil(kept);
    controller.advance(heard);
    const now = clock.nowMs(), stands = controller.standsAt(now), waits = this.input.step.clock === 'waits';
    const first = this.state?.awaiting[0], notes = this.playing!.notes;
    this.stands = first !== undefined && stands < now;
    this.atTick = transport.tickAt(stands)!;
    const upTo = waits ? this.atTick : transport.tickAt(now + AHEAD_MS)!;
    for (const sound of voice.upTo(upTo, waits && first !== undefined ? notes[first]!.tick : null)) {
      const atMs = Math.max(now, transport.timeOfTick(sound.tick)!);
      if (sound.kind === 'on') piano.noteOn(sound.midi, BOAT_VELOCITY, atMs);
      else piano.noteOff(sound.midi, atMs);
    }
    this.showCount(waits ? null : countAt(this.input.tune, this.input.step, this.atTick));
    this.moveBoat();
    if (this.atTick >= roundTicks(this.input.tune, this.input.step)) this.roundOver();
  }

  private roundOver(): void {
    this.halt();
    this.phase = 'over';
    this.rest();
    const all = roundPhrases(this.input.tune);
    // the count only (d312): the phrases with nothing amiss of all of them
    this.fact = rightMark(all - this.amiss.size, all);
    this.draw();
    this.after(END_MS, () => this.finish(false));
  }

  private finish(left: boolean, again = !left): void {
    if (this.done) return;
    this.done = true;
    const { tune, step } = this.input, first = this.state?.awaiting[0], all = roundPhrases(tune);
    // the phrase left in the middle is not played
    const played = this.phase === 'over' ? all : this.phase === 'round' ? (first === undefined ? all : phraseOf(tune, step, first)) : 0;
    this.halt();
    this.clear();
    this.rest();
    this.handlers.ended({ round: boatRoundOf(step, played, this.amiss, this.wrong, left), firstTry: Math.max(this.before.alone, this.alone) + Math.max(this.before.inRound, this.inRound), again });
  }

  protected draw(): void {
    this.clear();
    if (this.done) return;
    this.catchPresses();
    const { sheet, staff } = this.plan, { tune } = this.input, page = this.pageNow();
    // in the round the page is gone through twice, and says so by its repeat signs, or it has a second page
    this.sheet = this.input.page(this.phase === 'alone' || this.input.step.hands === 2 ? page : { ...page, repeats: [{ startBar: 0, endBar: page.bars.length - 1 }] }, staff, barsALine(tune));
    this.art.leftHand(page, this.plan.rings[0]!);
    this.sheet.view.setInks(new Map(page.notes.map((_, i) => [i, STUDENT_INK])));
    markStandIns(this.sheet.view, [{ chart: page }]);
    if (this.phase !== 'alone') {
      this.drawWater();
      const sails = this.input.step.clock === 'sails';
      this.boats = { goes: this.art.picture(sails ? BOAT_PICTURES.sails : BOAT_PICTURES.rowed, 0, 0, 'boatRoundBoat'), lies: this.art.picture(BOAT_PICTURES.anchored, 0, 0, 'boatRoundAnchor') };
      if (this.input.step.third) this.thirdBoat = this.boatOfThird();
      this.moveBoat();
      if (this.phase === 'next') this.comeIn(this.boats.goes);
    }
    if (this.phase === 'round' || this.phase === 'over') this.drawRings();
    if (this.phase === 'over') this.art.pennant('boatRoundPennant', this.plan.rings[enoughOf(roundPhrases(tune)) - 1]!);
    this.sheet.view.setCountIn(this.count === 0 ? null : this.count);
    if (this.fact !== null) this.art.fact(this.fact, sheet, 'boatRoundFact', tune.title === undefined ? undefined : pieceTitle({ title: tune.title, titles: tune.titles }));
    this.showPlayed();
  }

  /** The page on the sheet. */
  private pageNow(): Chart {
    const { tune, step } = this.input;
    return this.phase === 'alone' ? aloneChart(tune, step, this.bpm) : pageChart(tune, this.bpm, step, this.lap);
  }

  /** The water each line of the page stands over. */
  private drawWater(): void {
    const { view, layout } = this.sheet!, g = this.art.sharp('boatRoundWater').lineStyle(3, WATER.ink, WATER.alpha);
    layout.systems.forEach((_, i) => {
      const bars = layout.bars.filter((b) => b.system === i), from = bars[0]!.x, to = bars.at(-1)!.x + bars.at(-1)!.width, y = this.waterY(i);
      g.beginPath();
      for (let x = from; x <= to; x += 4) {
        const at = y + WATER.high * Math.sin((x / WATER.wave) * Math.PI);
        if (x === from) g.moveTo(view.origin.x + x, at);
        else g.lineTo(view.origin.x + x, at);
      }
      g.strokePath();
    });
  }

  private waterY(system: number): number {
    const { view, layout } = this.sheet!;
    const line = view.origin.y + layout.systems[system]!.bottomLineY;
    if (linesOf(this.input.tune) <= 2) return line + WATER.under * layout.staffSpace;
    // the notes of a page of three lines are smaller, the boat is not: it lies deeper, and on the last line no deeper than the sheet
    return Math.min(line + WATER.clear * layout.staffSpace + BOAT_WATERLINE * this.art.zoom, this.plan.sheet.y + this.plan.sheet.h - WATER.edge * this.art.zoom);
  }

  /** The boat has set out: the one it goes with has begun. */
  private get sets(): boolean {
    return this.phase === 'round' && (this.input.step.hands === 2 ? this.transport?.started === true : this.voice?.begun === true);
  }

  /** Where in the round the boat is: with both hands under the note looked for while it waits, for the clock has gone a little past it. */
  private boatTick(): number {
    const awaited = this.input.step.hands === 2 && this.phase === 'round' ? this.state?.awaiting[0] : undefined;
    return awaited === undefined ? this.atTick : Math.min(this.atTick, this.playing!.notes[awaited]!.tick);
  }

  /** The boat under the note it plays; before its turn at the page's beginning; through, it is gone. */
  private moveBoat(): void {
    const { boats, sheet } = this;
    if (!boats || !sheet) return;
    const { tune, step } = this.input, at = boatOnPage(tune, step, Math.max(0, this.boatTick())), seen = at !== null && this.phase !== 'over';
    boats.goes.setVisible(seen && !this.stands);
    boats.lies.setVisible(seen && this.stands);
    if (at !== null) for (const boat of [boats.goes, boats.lies]) this.place(boat, at, this.sets);
    this.moveThird();
    const sounds = this.sets && this.voice?.sounding === true;
    if (sounds !== this.sounded) this.handlers.playing((this.sounded = sounds));
  }

  /** The figures of both stop playing. */
  private rest(): void {
    this.sounded = false;
    this.handlers.playing(false);
    this.tellThird(false);
  }

  /** A boat under the note at `at` of the page; before its turn left of the first note. */
  private place(boat: PixelImage, at: number, begun: boolean): void {
    const { view, layout } = this.sheet!, spot = playheadAt(layout, this.pageNow(), at);
    const x = begun ? spot.x : layout.bars[0]!.x - 2 * layout.staffSpace, to = this.art.at(view.origin.x + x, this.waterY(spot.system));
    boat.setPosition(Math.round(to.x - BOAT_PICTURES.rowed.width / 2), Math.round(to.y) - BOAT_WATERLINE);
  }

  /** The third voice's own boat, its face where the other has its sail, behind the boat's side. */
  private boatOfThird(): NonNullable<BoatRoundView['thirdBoat']> {
    const art = this.input.third?.face(FACE_SIDE);
    const face = art ? this.art.add(new PixelImage(this.scene, 0, 0, art).setScale(1 / ART_DETAIL).setName('boatRoundThirdFace')) : null;
    return { face, hull: this.art.picture(BOAT_PICTURES.empty, 0, 0, 'boatRoundThird') };
  }

  /** The third voice's boat lies ready once the first has set out, and goes under the notes it plays. */
  private moveThird(): void {
    if (!this.thirdBoat) return;
    const { hull, face } = this.thirdBoat, { at, begun } = thirdOnPage(this.input.tune, this.atTick), seen = this.phase === 'round' && this.sets && at !== null;
    hull.setVisible(seen);
    face?.setVisible(seen);
    if (at !== null) this.place(hull, at, begun);
    face?.setPosition(hull.x + (BOAT_PICTURES.rowed.width - FACE_SIDE / ART_DETAIL) / 2, hull.y + BOAT_WATERLINE - FACE_SIDE / ART_DETAIL);
    this.tellThird(seen && begun);
  }

  private tellThird(on: boolean): void {
    if (on !== this.thirdSounds) this.input.third?.playing((this.thirdSounds = on));
  }

  /** The boat comes in from the left edge to where it lies before its turn. */
  private comeIn(boat: PixelImage): void {
    const to = boat.x;
    boat.x = this.art.at(0, 0).x - BOAT_PICTURES.rowed.width;
    this.scene.tweens.add({ targets: boat, x: to, duration: 0.8 * NEXT_MS, ease: 'Sine.easeOut' });
  }

  /** The phrases in their order while the round goes; at its end the coins stand together, a pennant where enough of them reach. */
  private drawRings(): void {
    const done = this.playedPhrases();
    this.rings?.destroy();
    const over = this.phase === 'over', coins = roundPhrases(this.input.tune) - this.amiss.size;
    this.rings = this.art.rings('boatRoundRings', this.plan.rings, (i) => ({ ink: STUDENT_INK, is: i >= done ? 'open' : (over ? i >= coins : this.amiss.has(i)) ? 'spent' : 'coin', now: i === done }));
  }

  private playedPhrases(): number {
    const first = this.state?.awaiting[0];
    return this.phase === 'over' || first === undefined ? roundPhrases(this.input.tune) : phraseOf(this.input.tune, this.input.step, first);
  }

  /** The student is counted in over their first note, which is lit from that bar on: before it the boat goes alone. */
  private showCount(count: number | null): void {
    if (count === this.count) return;
    this.count = count;
    this.showPlayed();
    this.sheet?.view.setCountIn(count === 0 ? null : count);
  }

  /** Notes of the round as notes of the page: the lap now. */
  private showPlayed(): void {
    const { state, sheet } = this;
    // both hands' first page is there before anything of it was played
    if (!state || !sheet || (this.phase === 'next' && this.input.step.hands === 2)) return;
    const { tune, step } = this.input, count = this.pageNow().notes.length, first = state.awaiting[0], round = this.phase === 'round';
    const lap = first === undefined || !round ? this.lap : onPage(tune, step, first).lap;
    // the second page of both hands is another one
    if (lap !== this.lap && step.hands === 2) {
      this.lap = lap;
      return this.draw();
    }
    if (round && (lap !== this.lap || this.ringsAt !== this.playedPhrases())) {
      this.lap = lap;
      this.ringsAt = this.playedPhrases();
      this.drawRings();
    }
    const slice = <T>(all: readonly T[]) => all.slice(lap * count, (lap + 1) * count);
    // lit only while keys count: from the student's count-in on
    const lit = this.count === 0 ? [] : state.awaiting.map((i) => i - lap * count);
    sheet.view.applyProgress(slice(state.noteProgress), lit, slice(state.retried ?? []));
  }
}
