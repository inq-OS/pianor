import type Phaser from 'phaser';
import { awaitedStep } from '../../core/autoplay';
import { BOAT_RULES, BoatVoice, boatNotes, boatOnPage, boatRoundOf, clicksOf, countAt, onPage, pageChart, paceOf, phraseOf, roundPhrases, roundTicks, studentChart, type BoatStep, type RoundTune } from '../../core/boatround';
import type { Chart } from '../../core/chart';
import { DEFAULT_FOLLOW_RULES, TempoMode, type JudgeEvent, type NoteJudged, type PlayMode, type PlayState } from '../../core/judge';
import { boatRoundPlan, type BoatRoundPlan } from '../../core/layout/boatRoundPlan';
import { playedMark } from '../../core/layout/playedMark';
import { playheadAt } from '../../core/layout/playhead';
import type { Rect } from '../../core/layout/rect';
import { noteLabel, type NoteNaming } from '../../core/text/noteName';
import { clickTimeMs, Transport } from '../../core/transport';
import type { KeyboardInput } from '../../io/keyboard';
import { contextOf } from '../context';
import { notesReadInto } from '../practice/notesRead';
import { PracticeController } from '../practice/PracticeController';
import { BOAT_PICTURES, BOAT_WATERLINE } from '../ui/pixel/ailmentArt';
import type { PixelImage } from '../ui/pixel/PixelObjects';
import { phraseMark, tellAwaited } from './awaitedKeys';
import { STUDENT_INK, type ExchangeStaff } from './exchangeView';
import { onceSent } from './onceSent';
import { overlayCatcher } from './overlayExit';
import { SheetArt } from './sheetArt';
import type { TalkPlace } from './talkView';
import type { TugDevices } from './tugView';

/** How often the boat goes on, and how far ahead of the clock its notes are handed over when it never waits (ms). */
const TICK_MS = 16;
const AHEAD_MS = 40;
/** From the page played alone to the round, before the count-in, and at the end. */
const NEXT_MS = 900;
const LEAD_MS = 150;
const END_MS = 3500;
/** How strongly the boat plays: under the student. */
const BOAT_VELOCITY = 58;
/** The water a line of the page stands over, and the boat on it: staff spaces under the staff, pixels of a wave. AX-3 provisional. */
const WATER = { under: 3.7, ink: 0x3d7ea6, alpha: 0.55, wave: 26, high: 3 } as const;

export interface BoatRoundEnd {
  readonly round: ReturnType<typeof boatRoundOf>;
  /** Notes right at the first key, those of the page alone too. */
  readonly firstTry: number;
}

export interface BoatRoundHandlers {
  /** The character plays (true) or listens (false): its figure shows its state. */
  playing(on: boolean): void;
  ended(result: BoatRoundEnd): void;
}

interface Input {
  readonly tune: RoundTune;
  readonly step: BoatStep;
  /** Where it may draw: the scene under its top bar, in screen pixels. */
  readonly area: Rect;
  readonly place: TalkPlace;
  readonly devices: TugDevices & { readonly naming?: NoteNaming };
  /** The page fitted into its rectangle, four bars a line. */
  readonly page: (chart: Chart, rect: Rect) => ExchangeStaff;
  readonly door?: Rect;
}

type RightNote = Exclude<NoteJudged, { verdict: 'wrong' }>;

/** The page alone, the breath after it, the round, its end. */
type Phase = 'alone' | 'next' | 'round' | 'over';

/**
 * "The boat round" drawn over a scene (ft_1_86): the student plays the page alone in Wait mode, which sets the boat's pace;
 * then both go round it twice, the fisherman's boat on the water under the notes he plays. In the first step the clock follows
 * the student and the boat waits with it. No sentence is shown (d312). The rules are in `core/boatround`.
 */
export class BoatRoundView {
  private phase: Phase = 'alone';
  private bpm: number;
  private state: PlayState | null = null;
  private controller: PracticeController | null = null;
  private transport: Transport | null = null;
  private voice: BoatVoice | null = null;
  private timer: Phaser.Time.TimerEvent | null = null;
  private ticker: Phaser.Time.TimerEvent | null = null;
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
  private done = false;
  private held = false;
  private readonly plan: BoatRoundPlan;
  private readonly keyboard: KeyboardInput;
  private readonly art: SheetArt;
  private sheet: ExchangeStaff | null = null;
  private under: Phaser.GameObjects.Graphics | null = null;
  /** The boat as it goes, and as it lies at its anchor while it waits. */
  private boats: { readonly goes: PixelImage; readonly lies: PixelImage } | null = null;
  private stands = false;

  private constructor(private readonly scene: Phaser.Scene, layer: Phaser.GameObjects.Container, private readonly input: Input, private readonly handlers: BoatRoundHandlers) {
    this.art = new SheetArt(scene, layer);
    this.plan = boatRoundPlan(input.area, roundPhrases(input.tune));
    this.keyboard = onceSent(input.devices.keyboard);
    this.bpm = paceOf([]);
  }

  static open(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, input: Input, handlers: BoatRoundHandlers): BoatRoundView {
    const view = new BoatRoundView(scene, layer, input, handlers);
    view.playAlone();
    return view;
  }

  /** What the game shows now, for the tests and the self-playing demo. */
  get view(): { phase: Phase; step: string; bpm: number; lap: number; tick: number; played: number; amiss: number[]; boat: number | null; fact: string | null; done: boolean } {
    return {
      phase: this.phase, step: this.input.step.id, bpm: this.bpm, lap: this.lap, tick: this.atTick, played: this.playedNotes, amiss: [...this.amiss],
      boat: this.phase === 'round' ? boatOnPage(this.input.tune, this.input.step, this.atTick) : null, fact: this.fact, done: this.done,
    };
  }

  /** The keys the student is to play now, in order. */
  get studentPhrase(): Chart | null {
    const first = this.state?.awaiting[0], chart = this.playing;
    return chart && first !== undefined ? { ...chart, notes: chart.notes.slice(first) } : null;
  }

  private get playing(): Chart | null {
    const { tune, step } = this.input;
    if (this.phase === 'alone') return pageChart(tune, this.bpm);
    return this.phase === 'round' ? studentChart(tune, step, this.bpm) : null;
  }

  private get playedNotes(): number {
    return this.state?.noteProgress.filter((p) => p !== 'pending').length ?? 0;
  }

  /** Keys while it is open: Esc leaves; Tab never reaches the buttons under it. */
  key(e: KeyboardEvent): boolean {
    if (this.done) return false;
    if (e.key === 'Escape') this.leave();
    else if (e.key !== 'Tab') return false;
    return true;
  }

  press(): void {
    if (this.phase === 'over') this.finish(false);
  }

  leave(): void {
    this.finish(this.phase !== 'over');
  }

  /** Kiur comes to the door after key bashing (ft_1_15 rule 6): all falls silent, and the page or the round is begun again after. */
  hold(): void {
    if (this.done || this.phase === 'over') return;
    this.held = true;
    this.before.alone = Math.max(this.before.alone, this.alone);
    this.before.inRound = Math.max(this.before.inRound, this.inRound);
    this.halt();
    this.handlers.playing(false);
  }

  goOn(): void {
    if (!this.held || this.done) return;
    this.held = false;
    if (this.phase === 'alone') this.playAlone();
    else this.playRound();
  }

  /** The tests and the demo: nothing sounds alone that could be cut short. */
  endPhrase(): void {}

  clear(): void {
    this.art.clear();
    this.sheet?.view.destroy();
    this.sheet = null;
    this.boats = null;
    this.rings = null;
    this.under?.destroy();
    this.under = null;
  }

  redrawIn(layer: Phaser.GameObjects.Container): void {
    this.art.layer = layer;
    this.draw();
  }

  /** The scene closes under it: silence it and stop listening, with nothing more kept. */
  stop(): void {
    this.done = true;
    this.halt();
    this.clear();
  }

  private halt(): void {
    this.timer?.remove();
    this.timer = null;
    this.ticker?.remove();
    this.ticker = null;
    this.controller?.dispose();
    this.controller = null;
    this.input.devices.metronome.stop();
    if (this.voice) this.input.devices.piano.allNotesOff();
    this.voice = null;
    this.transport = null;
    tellAwaited(this.scene, null);
  }

  private after(ms: number, then: () => void): void {
    this.timer?.remove();
    this.timer = this.scene.time.delayedCall(ms, () => {
      this.timer = null;
      if (!this.done) then();
    });
  }

  /** The page alone: read and played in Wait mode; what is played sets the boat's pace. */
  private playAlone(): void {
    this.phase = 'alone';
    this.presses = [];
    this.alone = 0;
    const chart = pageChart(this.input.tune, this.bpm);
    this.listen(chart, undefined, (event) => {
      if (event.firstTry) this.alone += 1;
      this.presses.push({ tick: chart.notes[event.noteIndex]!.tick, timeMs: event.timeMs });
    }, () => {
      this.halt();
      this.bpm = paceOf(this.presses);
      this.phase = 'next';
      this.draw();
      this.after(NEXT_MS, () => this.playRound());
    });
    this.draw();
  }

  /** The round: the student's laps on the round's clock, the boat's voice beside them. */
  private playRound(): void {
    const { tune, step, devices } = this.input;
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
      const { beats, silent } = clicksOf(step), click = transport.metronome()!;
      devices.metronome.start({ ...click, beats, silentAtMs: silent.map((beat) => clickTimeMs(click, beat)) });
    }
    const mode = new TempoMode(chart, transport, { gradeHold: false, ...(waits ? { start: 'firstNote' as const, follow: DEFAULT_FOLLOW_RULES } : {}) });
    this.listen(chart, mode, (event) => { if (event.firstTry) this.inRound += 1; }, () => undefined);
    this.draw();
    this.ticker = this.scene.time.addEvent({ delay: TICK_MS, loop: true, callback: () => this.goAlong() });
  }

  private listen(chart: Chart, mode: PlayMode | undefined, right: (event: RightNote) => void, completed: () => void): void {
    this.controller?.dispose();
    const read = notesReadInto(this.scene, chart), mark = phraseMark('boatRound');
    const { transport } = this;
    const timeOfTick = transport ? (tick: number) => transport.timeOfTick(tick) : undefined;
    const tell = (state: PlayState) => tellAwaited(this.scene, awaitedStep(chart, state, mark, timeOfTick, this.input.step.clock === 'waits'));
    this.controller = new PracticeController(chart, this.keyboard, {
      onChange: (state) => {
        this.state = state;
        tell(state);
        this.showPlayed();
      },
      onJudged: (event, state) => {
        if (event.verdict !== 'wrong') {
          right(event);
          this.sheet?.view.setPlayed(null);
          return;
        }
        this.wrong += this.phase === 'round' ? 1 : 0;
        const at = state.awaiting[0];
        if (at !== undefined) this.spoil(at);
        this.showWrong(state.awaiting, event.midi);
      },
      onCompleted: completed,
      onEvents: (events: readonly JudgeEvent[]) => {
        for (const event of events) if (event.type === 'NoteMissed') this.spoil(event.noteIndex);
        read(events);
        const log = contextOf(this.scene)?.timingLog;
        if (log) for (const event of events) log.judged(event);
      },
    }, undefined, mode);
    this.state = this.controller.getState();
    tell(this.state);
  }

  /** The phrase of the round the student's note is in has something amiss: it gets no coin. */
  private spoil(note: number): void {
    if (this.phase === 'round') this.amiss.add(phraseOf(this.input.tune, note));
  }

  /** A moment of the round: the judge's clock goes on, the boat's notes that are due sound, the boat moves. */
  private goAlong(): void {
    const { transport, voice, controller } = this, { piano, clock } = this.input.devices;
    if (!transport || !voice || !controller || !transport.started) return;
    // kept waiting only once every key pressed until then was heard: the keys come a little after the clock
    const heard = clock.keysUntilMs(), kept = this.state?.awaiting[0];
    if (kept !== undefined && controller.standsAt(heard) < heard) this.spoil(kept);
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
    this.showCount(waits ? null : countAt(this.input.step, this.atTick));
    this.moveBoat();
    if (this.atTick >= roundTicks(this.input.tune)) this.roundOver();
  }

  private roundOver(): void {
    this.halt();
    this.phase = 'over';
    this.handlers.playing(false);
    const all = roundPhrases(this.input.tune);
    // the count only (d312): the phrases with nothing amiss of all of them
    this.fact = `${all - this.amiss.size}/${all}`;
    this.draw();
    this.after(END_MS, () => this.finish(false));
  }

  private finish(left: boolean): void {
    if (this.done) return;
    this.done = true;
    const { tune, step } = this.input, first = this.state?.awaiting[0], all = roundPhrases(tune);
    // the phrase left in the middle is not played
    const played = this.phase === 'over' ? all : this.phase === 'round' ? (first === undefined ? all : phraseOf(tune, first)) : 0;
    this.halt();
    this.clear();
    this.handlers.playing(false);
    this.handlers.ended({ round: boatRoundOf(step, played, this.amiss, this.wrong, left), firstTry: Math.max(this.before.alone, this.alone) + Math.max(this.before.inRound, this.inRound) });
  }

  private draw(): void {
    this.clear();
    if (this.done) return;
    overlayCatcher(this.scene, (o) => this.art.add(o), this.input.place.area, this.input.door, () => this.press());
    const { sheet, staff } = this.plan, page = pageChart(this.input.tune, this.bpm);
    this.under = this.scene.add.graphics().setName('boatRoundUnder');
    // in the round the page is gone through twice, and says so by its repeat signs
    this.sheet = this.input.page(this.phase === 'alone' ? page : { ...page, repeats: [{ startBar: 0, endBar: page.bars.length - 1 }] }, staff);
    this.sheet.view.setInks(new Map(page.notes.map((_, i) => [i, STUDENT_INK])));
    if (this.phase !== 'alone') {
      this.drawWater();
      const sails = this.input.step.clock === 'sails';
      this.boats = { goes: this.art.picture(sails ? BOAT_PICTURES.sails : BOAT_PICTURES.rowed, 0, 0, 'boatRoundBoat'), lies: this.art.picture(BOAT_PICTURES.anchored, 0, 0, 'boatRoundAnchor') };
      this.moveBoat();
      if (this.phase === 'next') this.comeIn(this.boats.goes);
    }
    if (this.phase === 'round' || this.phase === 'over') this.drawRings();
    if (this.phase === 'over') this.art.pennant('boatRoundPennant', this.plan.rings[BOAT_RULES.toMoveOn - 1]!);
    this.sheet.view.setCountIn(this.count === 0 ? null : this.count);
    if (this.fact !== null) this.art.fact(this.fact, sheet, 'boatRoundFact');
    this.showPlayed();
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
    return view.origin.y + layout.systems[system]!.bottomLineY + WATER.under * layout.staffSpace;
  }

  /** The boat has set out. */
  private get sets(): boolean {
    return this.phase === 'round' && this.voice?.begun === true;
  }

  /** The boat under the note it plays; before its turn at the page's beginning; through, it is gone. */
  private moveBoat(): void {
    const { boats, sheet } = this;
    if (!boats || !sheet) return;
    const { tune, step } = this.input, at = boatOnPage(tune, step, Math.max(0, this.atTick)), seen = at !== null && this.phase !== 'over';
    boats.goes.setVisible(seen && !this.stands);
    boats.lies.setVisible(seen && this.stands);
    if (at === null) return;
    const { view, layout } = sheet, spot = playheadAt(layout, pageChart(tune, this.bpm), at);
    // before its turn it lies left of the first note
    const x = this.sets ? spot.x : layout.bars[0]!.x - 2 * layout.staffSpace;
    const to = this.art.at(view.origin.x + x, this.waterY(spot.system));
    for (const boat of [boats.goes, boats.lies]) boat.setPosition(Math.round(to.x - BOAT_PICTURES.rowed.width / 2), Math.round(to.y) - BOAT_WATERLINE);
    const sounds = this.sets && this.voice!.sounding;
    if (sounds !== this.sounded) this.handlers.playing((this.sounded = sounds));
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
    return this.phase === 'over' || first === undefined ? roundPhrases(this.input.tune) : phraseOf(this.input.tune, first);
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
    if (!state || !sheet) return;
    const { tune } = this.input, count = pageChart(tune, this.bpm).notes.length, first = state.awaiting[0];
    const lap = first === undefined ? this.lap : onPage(tune, first).lap;
    if (this.phase === 'round' && (lap !== this.lap || this.ringsAt !== this.playedPhrases())) {
      this.lap = lap;
      this.ringsAt = this.playedPhrases();
      this.drawRings();
    }
    const slice = <T>(all: readonly T[]) => all.slice(lap * count, (lap + 1) * count);
    // lit only while keys count: from the student's count-in on
    const lit = this.count === 0 ? [] : state.awaiting.map((i) => i - lap * count);
    sheet.view.applyProgress(slice(state.noteProgress), lit, slice(state.retried ?? []));
  }

  private showWrong(awaiting: readonly number[], midi: number): void {
    if (!this.sheet) return;
    const chart = pageChart(this.input.tune, this.bpm);
    const mark = playedMark(this.sheet.layout, chart, awaiting.map((i) => onPage(this.input.tune, i).note), midi);
    this.sheet.view.setPlayed(mark, mark ? noteLabel(mark.spelling, this.input.devices.naming ?? 'B') : '');
  }
}
