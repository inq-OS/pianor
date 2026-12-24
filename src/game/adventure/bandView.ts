import type Phaser from 'phaser';
import { EVENING_RULES, type TogetherRound } from '../../core/band/evening';
import { awaitedStep } from '../../core/autoplay';
import type { Chart } from '../../core/chart';
import { TempoMode, type JudgeEvent, type PieceResult, type PlayState } from '../../core/judge';
import { playheadAt } from '../../core/layout/playhead';
import type { Rect } from '../../core/layout/rect';
import { risingNotes, TUG } from '../../core/layout/tug';
import type { VoiceInstrument, VoiceNote } from '../../core/sound/sceneVoices';
import { countMark, MARK } from '../../core/text/marks';
import { t } from '../../core/text/strings';
import { Transport } from '../../core/transport/transport';
import type { GameAudio } from '../../io/audio';
import type { KeyboardInput } from '../../io/keyboard';
import { contextOf } from '../context';
import { motionAllowed } from '../motion';
import { notesReadInto } from '../practice/notesRead';
import { PracticeController } from '../practice/PracticeController';
import { markChipBitmap } from '../ui/pixel/markChip';
import { PixelImage } from '../ui/pixel/PixelObjects';
import { talkColour } from '../ui/pixel/talkArt';
import { outlinedNote } from '../ui/pixel/tugArt';
import { phraseMark, tellAwaited } from './awaitedKeys';
import type { ExchangeStaff } from './exchangeView';
import { overlayCatcher } from './overlayExit';
import type { TalkPlace } from './talkView';

/** Time for the audio clock and the screen to be ready before the count-in. */
const LEAD_IN_MS = 400;
/** An instrument that is slow to come is waited for this long at most, then the band plays without it. */
const WAIT_MS = 4000;
/** How long the count of notes stays once the tune has ended, before the talk goes on. */
const COUNT_MS = 2200;
/** How far the musician's rising notes drift sideways as they rise, layout cells. */
const RISING_DRIFT = 14;

/** One musician beside the student: who plays, on what, and the notes of a round in seconds from its first beat. */
export interface BandVoice {
  readonly character: string;
  readonly instrument: VoiceInstrument;
  readonly notes: readonly VoiceNote[];
}

export interface BandInput {
  /** The student's part, read from the staff. */
  readonly chart: Chart;
  /** At how many percent of the tune's tempo. */
  readonly percent: number;
  readonly voices: readonly BandVoice[];
  readonly place: TalkPlace;
  readonly door?: Rect;
  readonly staff: (chart: Chart) => ExchangeStaff;
  readonly keyboard: KeyboardInput;
  readonly audio: Pick<GameAudio, 'clock' | 'metronome' | 'musicians'>;
}

export interface BandHandlers {
  /** The musicians play (true) or have ended. */
  playing(on: boolean): void;
  /** What the student played, as it is judged. */
  events(events: readonly JudgeEvent[]): void;
  /** A round was played to its end; gives the XP it paid, once it is kept. */
  round(result: PieceResult): Promise<number>;
  /** The view is over, with every round played; fewer than the evening has when it was left. */
  ended(rounds: readonly TogetherRound[]): void;
}

/**
 * The band plays a tune over a scene (ft_1_83, "Events"): a bar is counted in, then the student reads and plays their part on the
 * staff while the musicians play theirs in time, the tune going round without a gap. Nobody waits: a missed note is only not
 * there. Esc or the corner door leaves at any time. The rules are `core/band`; this only plays, listens and draws.
 */
export class BandView {
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  private staff: ExchangeStaff | null = null;
  private controller: PracticeController | null = null;
  /** The clock of each round, one leading into the next; empty until the instruments are there. */
  private laps: readonly Transport[] = [];
  private state: PlayState | null = null;
  private readonly rounds: TogetherRound[] = [];
  /** The round the staff shows: the next one's notes stand clean only once it begins. */
  private shown = 0;
  private counted: number | null = null;
  private xp = 0;
  private rising: ((ms: number) => void) | null = null;
  private timer: Phaser.Time.TimerEvent | null = null;
  private done = false;
  private readonly notesRead: ReturnType<typeof notesReadInto>;

  private constructor(private readonly scene: Phaser.Scene, private layer: Phaser.GameObjects.Container, private readonly input: BandInput, private readonly handlers: BandHandlers) {
    this.notesRead = notesReadInto(scene);
  }

  static open(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, input: BandInput, handlers: BandHandlers): BandView {
    const view = new BandView(scene, layer, input, handlers), { musicians } = input.audio;
    view.draw();
    const late = new Promise<void>((ready) => { view.timer = scene.time.delayedCall(WAIT_MS, ready); });
    void Promise.race([late, Promise.all(input.voices.map((v) => musicians.load(v.instrument)))]).then(() => view.begin());
    return view;
  }

  /** For the tests and the self-playing demo. */
  get view(): { round: number; rounds: readonly TogetherRound[]; startMs: readonly number[]; percent: number } {
    return { round: this.rounds.length, rounds: this.rounds, startMs: this.laps.map((lap) => lap.songStartMs!), percent: this.input.percent };
  }

  get studentPhrase(): Chart | null {
    return this.controller ? this.input.chart : null;
  }

  get studentTransport(): Transport | null {
    return this.controller ? this.laps[this.rounds.length] ?? null : null;
  }

  private begin(): void {
    if (this.done) return;
    this.timer?.remove();
    this.timer = null;
    const { chart, percent, audio, voices } = this.input;
    const first = new Transport(chart, { tempoPercent: percent });
    first.start(audio.clock.nowMs() + LEAD_IN_MS);
    const laps = [first];
    while (laps.length < EVENING_RULES.rounds) {
      const lap = new Transport(chart, { tempoPercent: percent, countInBars: 0 });
      lap.startAtTick(0, laps.at(-1)!.endMs!);
      laps.push(lap);
    }
    this.laps = laps;
    // handed over whole: the instruments keep the time themselves, whatever holds the screen up
    for (const lap of laps) for (const { instrument, notes } of voices) audio.musicians.play(instrument, notes, lap.songStartMs!);
    audio.metronome.start(first.metronome({ countInOnly: true })!);
    this.handlers.playing(true);
    this.listen(first);
    this.draw();
  }

  /** The student's part in the round `transport` runs, judged on the clock. */
  private listen(transport: Transport): void {
    const { chart, keyboard } = this.input, mark = phraseMark('band');
    const tell = (state: PlayState) => tellAwaited(this.scene, awaitedStep(chart, state, mark, (tick) => transport.timeOfTick(tick)));
    const round = this.rounds.length;
    this.controller = new PracticeController(chart, keyboard, {
      onChange: (state) => {
        tell(state);
        this.state = state;
        if (this.shown === round) this.showJudged();
      },
      onJudged: () => undefined,
      onCompleted: (result) => this.roundOver(result),
      onEvents: (events) => { this.notesRead(events); this.handlers.events(events); },
    }, undefined, new TempoMode(chart, transport));
    this.state = this.controller.getState();
    tell(this.state);
  }

  private roundOver(result: PieceResult): void {
    this.controller?.dispose();
    this.controller = null;
    this.rounds.push({ right: result.firstTryCorrect, of: result.notes });
    void this.handlers.round(result).then((xp) => {
      this.xp += xp;
      if (this.shown >= this.laps.length) this.draw();
    });
    const next = this.laps[this.rounds.length];
    if (next) {
      this.listen(next);
      return;
    }
    tellAwaited(this.scene, null);
    // the last note rings to its end, then the notes that came are counted
    const left = this.laps.at(-1)!.endMs! - this.input.audio.clock.nowMs();
    this.timer = this.scene.time.delayedCall(Math.max(0, left), () => {
      this.handlers.playing(false);
      this.rising = null;
      this.shown = this.rounds.length;
      this.draw();
      this.timer = this.scene.time.delayedCall(COUNT_MS, () => this.finish());
    });
  }

  /** Every frame: the judge, the count-in, the line that runs over the staff, and the musician's notes. */
  update(): void {
    const { clock } = this.input.audio;
    this.controller?.advance(clock.keysUntilMs());
    const now = clock.nowMs();
    this.rising?.(motionAllowed() ? this.scene.time.now : 0);
    if (!this.staff || this.laps.length === 0 || this.done || this.shown >= this.laps.length) return;
    const round = this.laps.filter((lap) => lap.songStartMs! <= now).length - 1;
    if (round > this.shown) {
      this.shown = round;
      this.draw();
    }
    const lap = this.laps[this.shown]!, counted = lap.countIn(now)?.inBar ?? null;
    if (counted !== this.counted) {
      this.counted = counted;
      this.staff.view.setCountIn(counted === null ? null : counted + 1);
    }
    if (now >= lap.songStartMs!) this.staff.view.setPlayhead(playheadAt(this.staff.layout, this.input.chart, lap.tickAt(now)!));
  }

  /** Esc leaves; every other key is left alone: the computer keys may be the piano. Space, Enter and Tab never reach the buttons under the view. */
  key(e: KeyboardEvent): boolean {
    if (this.done) return false;
    if (e.key === 'Escape') this.leave();
    return ['Escape', ' ', 'Enter', 'Tab'].includes(e.key);
  }

  leave(): void {
    this.finish();
  }

  private finish(): void {
    if (this.done) return;
    this.stop();
    this.handlers.playing(false);
    this.handlers.ended(this.rounds);
  }

  /** The scene closes under the view: silence, and nothing is kept. */
  stop(): void {
    this.done = true;
    this.timer?.remove();
    this.controller?.dispose();
    this.controller = null;
    this.input.audio.metronome.stop();
    this.input.audio.musicians.stop();
    tellAwaited(this.scene, null);
    this.clear();
  }

  clear(): void {
    this.objects.forEach((o) => o.destroy());
    this.objects.length = 0;
    this.rising = null;
    this.staff?.view.destroy();
    this.staff = null;
  }

  redrawIn(layer: Phaser.GameObjects.Container): void {
    this.layer = layer;
    this.draw();
  }

  private add<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.layer.add(object);
    this.objects.push(object);
    return object;
  }

  private draw(): void {
    this.clear();
    if (this.done) return;
    const { chart, place: { area }, door, staff } = this.input;
    overlayCatcher(this.scene, (o) => this.add(o), area, door, () => undefined);
    this.staff = staff(chart);
    this.counted = null;
    this.showJudged();
    // which time round it is, and at the end the notes that came in time
    const over = this.shown >= EVENING_RULES.rounds, sum = (of: 'right' | 'of') => this.rounds.reduce((all, r) => all + r[of], 0);
    const chip = markChipBitmap(over ? `${MARK.right} ${countMark(sum('right'), sum('of'))}${this.xp > 0 ? `  ${t('results.xp', { xp: this.xp })}` : ''}` : `${MARK.lap} ${countMark(this.shown + 1, EVENING_RULES.rounds)}`);
    const scale = this.layer.scaleY || 1, top = Math.round((this.staff.area.y - this.layer.y) / scale);
    this.add(new PixelImage(this.scene, area.w - chip.width - 4, Math.max(2, top - chip.height - 2), chip).setName(over ? 'bandCount' : 'bandRound'));
    if (this.laps.length > 0 && !over) this.drawRising();
  }

  /** The student's notes as judged in the round shown; a round just begun has none. */
  private showJudged(): void {
    const { staff, state } = this;
    if (!staff || !state || this.shown > this.rounds.length) return;
    staff.view.applyProgress(state.noteProgress, [], state.retried);
    staff.view.applyTimings(state.noteProgress, state.timings, contextOf(this.scene).profiles.playSettings.scoreView);
  }

  /** While the musician plays, notes in its colour rise from its head, one after another. */
  private drawRising(): void {
    const { place: { head, area }, voices } = this.input, voice = voices[0];
    if (!voice) return;
    const note = outlinedNote(talkColour('character', voice.character)), drift = head.x < area.w / 2 ? RISING_DRIFT : -RISING_DRIFT;
    const from = { x: head.x - Math.floor(note.width / 2), y: head.y - TUG.noteOver - note.height };
    const images = risingNotes(0, drift).map(() => this.add(new PixelImage(this.scene, from.x, from.y, note).setName('bandRising')));
    this.rising = (ms) => risingNotes(ms, drift).forEach((n, i) => images[i]!.setPosition(from.x + n.dx, from.y + n.dy).setVisible(n.shown));
  }
}
