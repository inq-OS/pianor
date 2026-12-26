import type Phaser from 'phaser';
import { togetherMark, type TogetherRound } from '../../core/band/evening';
import type { Chart } from '../../core/chart';
import type { JudgeEvent, PieceResult, PlayState } from '../../core/judge';
import { playheadAt } from '../../core/layout/playhead';
import type { Rect } from '../../core/layout/rect';
import type { LineArea, Point } from '../../core/layout/talk';
import { risingNotes } from '../../core/layout/risingNotes';
import type { VoiceInstrument, VoiceNote } from '../../core/sound/sceneVoices';
import { countMark, MARK } from '../../core/text/marks';
import { t } from '../../core/text/strings';
import type { Transport } from '../../core/transport/transport';
import type { GameAudio } from '../../io/audio';
import type { KeyboardInput } from '../../io/keyboard';
import { contextOf } from '../context';
import { motionAllowed } from '../motion';
import { notesReadInto } from '../practice/notesRead';
import { markChipBitmap } from '../ui/pixel/markChip';
import { PixelImage } from '../ui/pixel/PixelObjects';
import { talkColour } from '../ui/pixel/talkArt';
import { outlinedNote } from '../ui/pixel/outlinedNote';
import { markStandIns, phraseMark, tellAwaited } from './awaitedKeys';
import { BandRounds, lapsFrom } from './bandRounds';
import type { ExchangeStaff } from './exchangeView';
import { overlayCatcher } from './overlayExit';

/** Time for the audio clock and the screen to be ready before the count-in. */
const LEAD_IN_MS = 400;
/** An instrument that is slow to come is waited for this long at most, then the band plays without it. */
const WAIT_MS = 4000;
/** The count of notes stays once the tune has ended until a press or a key, this long at most; a press in its first moment was meant for the tune. */
const COUNT_MS = 6000;
const COUNT_LEAST_MS = 700;
/** How far the musician's rising notes drift sideways as they rise, layout cells. */
const RISING_DRIFT = 14;
/** Their foot this far over the head. */
const RISING_OVER = 3;

/** One musician beside the student: who plays, on what, and the notes of a round in seconds from its first beat. */
export interface BandVoice {
  readonly character: string;
  readonly instrument: VoiceInstrument;
  readonly notes: readonly VoiceNote[];
  /** Where its notes rise from, when it stands in the picture. */
  readonly head?: Point;
}

export interface BandInput {
  /** The student's part, read from the staff. */
  readonly chart: Chart;
  /** At how many percent of the tune's tempo. */
  readonly percent: number;
  /** Who plays beside the student in each round, as often as the tune goes round. */
  readonly laps: readonly (readonly BandVoice[])[];
  readonly area: LineArea;
  readonly door?: Rect;
  readonly staff: (chart: Chart) => ExchangeStaff;
  readonly keyboard: KeyboardInput;
  readonly audio: Pick<GameAudio, 'clock' | 'metronome' | 'musicians'>;
}

export interface BandHandlers {
  /** These musicians play now, from the first beat of a round on; nobody once the tune has ended. */
  playing(who: readonly string[]): void;
  /** What the student played, as it is judged. */
  events(events: readonly JudgeEvent[]): void;
  /** A round was played to its end; gives the XP it paid, once it is kept. */
  round(result: PieceResult): Promise<number>;
  /** The view is over, with every round played; fewer when it was left. */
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
  private judged: BandRounds | null = null;
  /** The clock of each round, one leading into the next; empty until the instruments are there. */
  private laps: readonly Transport[] = [];
  /** The student's notes in each round, as judged. */
  private readonly states: PlayState[] = [];
  private readonly rounds: TogetherRound[] = [];
  /** The round the staff shows: the next one's notes stand clean only once it begins. */
  private shown = 0;
  private counted: number | null = null;
  /** The musicians have begun: from the first beat of the tune, not in the count-in. */
  private begun = false;
  /** The last bar of a round that another follows: the eye is told where it goes on. */
  private turning = false;
  /** Since when the count of notes stands (the scene's time); null before. */
  private countSince: number | null = null;
  private unhear: (() => void) | null = null;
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
    void Promise.race([late, Promise.all(input.laps.flat().map((v) => musicians.load(v.instrument)))]).then(() => view.begin());
    return view;
  }

  /** For the tests and the self-playing demo. */
  get view(): { round: number; rounds: readonly TogetherRound[]; startMs: readonly number[]; percent: number } {
    return { round: this.rounds.length, rounds: this.rounds, startMs: this.laps.map((lap) => lap.songStartMs!), percent: this.input.percent };
  }

  get studentPhrase(): Chart | null {
    return this.studentTransport ? this.input.chart : null;
  }

  get studentTransport(): Transport | null {
    return this.judged?.transport ?? null;
  }

  private begin(): void {
    if (this.done) return;
    this.timer?.remove();
    this.timer = null;
    const { chart, percent, audio, laps, keyboard } = this.input;
    this.laps = lapsFrom(chart, percent, laps.length, audio.clock.nowMs() + LEAD_IN_MS);
    // handed over whole: the instruments keep the time themselves, whatever holds the screen up
    this.laps.forEach((lap, round) => { for (const { instrument, notes } of laps[round]!) audio.musicians.play(instrument, notes, lap.songStartMs!); });
    audio.metronome.start(this.laps[0]!.metronome({ countInOnly: true })!);
    this.judged = new BandRounds(chart, keyboard, this.laps, phraseMark('band'), {
      changed: (round, state, awaited) => {
        tellAwaited(this.scene, awaited, chart);
        this.states[round] = state;
        if (this.shown === round) this.showJudged();
      },
      events: (events) => {
        const log = contextOf(this.scene).timingLog;
        if (log) for (const event of events) log.judged(event);
        this.notesRead(events);
        this.handlers.events(events);
      },
      over: (_, result) => this.roundOver(result),
    });
    this.draw();
  }

  private roundOver(result: PieceResult): void {
    this.rounds.push({ right: result.firstTryCorrect, of: result.notes });
    void this.handlers.round(result).then((xp) => {
      this.xp += xp;
      if (this.countSince !== null) this.draw();
    });
    if (this.rounds.length < this.laps.length) return;
    tellAwaited(this.scene, null);
    // the last note rings to its end, then the notes that came are counted
    const left = this.laps.at(-1)!.endMs! - this.input.audio.clock.nowMs();
    this.timer = this.scene.time.delayedCall(Math.max(0, left), () => {
      this.handlers.playing([]);
      this.rising = null;
      this.shown = this.rounds.length;
      this.countSince = this.scene.time.now;
      this.unhear = this.input.keyboard.onNote((key) => { if (key.kind === 'on' && key.velocity > 0) this.goOn(); });
      this.draw();
      this.timer = this.scene.time.delayedCall(COUNT_MS, () => this.finish());
    });
  }

  /** A press or a key while the count of notes stands: on to the talk. */
  private goOn(): void {
    if (this.countSince !== null && this.scene.time.now - this.countSince >= COUNT_LEAST_MS) this.finish();
  }

  private tellPlaying(round: number): void {
    this.handlers.playing(this.input.laps[round]!.map((v) => v.character));
  }

  /** Every frame: the judge, the count-in, the line that runs over the staff, and the musician's notes. */
  update(): void {
    const { clock } = this.input.audio;
    this.judged?.advance(clock.keysUntilMs());
    const now = clock.nowMs();
    this.rising?.(motionAllowed() ? this.scene.time.now : 0);
    if (!this.staff || this.laps.length === 0 || this.done || this.shown >= this.laps.length) return;
    if (!this.begun && now >= this.laps[0]!.songStartMs!) {
      this.begun = true;
      this.tellPlaying(0);
      this.drawRising();
    }
    const round = Math.max(0, this.laps.filter((lap) => lap.songStartMs! <= now).length - 1), lap = this.laps[round]!;
    const { bars } = this.input.chart, tick = now >= lap.songStartMs! ? lap.tickAt(now)! : null;
    const turning = tick !== null && round < this.laps.length - 1 && tick >= bars.at(-1)!.startTick;
    if (round !== this.shown || turning !== this.turning) {
      if (round !== this.shown) this.tellPlaying(round);
      this.shown = round;
      this.turning = turning;
      this.draw();
    }
    const counted = lap.countIn(now)?.inBar ?? null;
    if (counted !== this.counted) {
      this.counted = counted;
      this.staff.view.setCountIn(counted === null ? null : counted + 1);
    }
    if (tick !== null) this.staff.view.setPlayhead(playheadAt(this.staff.layout, this.input.chart, tick));
  }

  /** Esc leaves; every other key is left alone: the computer keys may be the piano. Space, Enter and Tab never reach the buttons under the view. */
  key(e: KeyboardEvent): boolean {
    if (this.done) return false;
    if (e.key === 'Escape') this.leave();
    else if (e.key === ' ' || e.key === 'Enter') this.goOn();
    return ['Escape', ' ', 'Enter', 'Tab'].includes(e.key);
  }

  /** The count of notes stands: any key goes on. */
  get atEnd(): boolean {
    return this.countSince !== null;
  }

  leave(): void {
    this.finish();
  }

  private finish(): void {
    if (this.done) return;
    this.stop();
    this.handlers.playing([]);
    this.handlers.ended(this.rounds);
  }

  /** The scene closes under the view: silence, and nothing is kept. */
  stop(): void {
    this.done = true;
    this.timer?.remove();
    this.unhear?.();
    this.judged?.stop();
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
    const { chart, area, door, staff } = this.input;
    overlayCatcher(this.scene, (o) => this.add(o), area, door, () => this.goOn());
    this.staff = staff(chart);
    markStandIns(this.staff.view, [{ chart }]);
    this.counted = null;
    this.showJudged();
    // "…" until the count-in; then which time round it is, the next one from the last bar on; at the end the notes that came in time, with a tick where they held the tune together
    const over = this.countSince !== null, rounds = this.input.laps.length;
    const told = `${togetherMark(this.rounds)}${this.xp > 0 ? `  ${t('results.xp', { xp: this.xp })}` : ''}`;
    const chip = markChipBitmap(over ? told : this.laps.length === 0 ? '…' : `${MARK.lap} ${countMark(this.shown + (this.turning ? 2 : 1), rounds)}`);
    const scale = this.layer.scaleY || 1, top = Math.round((this.staff.area.y - this.layer.y) / scale), y = Math.max(2, top - chip.height - 2);
    this.add(new PixelImage(this.scene, area.w - chip.width - 4, y, chip).setName(over ? 'bandCount' : 'bandRound'));
    // the tune goes round: the mark over the first note says where to read on
    if (this.turning) this.add(new PixelImage(this.scene, 4, y, markChipBitmap(MARK.lap)).setName('bandBack'));
    if (this.begun && !over) this.drawRising();
  }

  /** The student's notes as judged in the round shown. */
  private showJudged(): void {
    const { staff } = this, state = this.states[Math.min(this.shown, this.input.laps.length - 1)];
    if (!staff || !state) return;
    staff.view.applyProgress(state.noteProgress, [], state.retried);
    staff.view.applyTimings(state.noteProgress, state.timings, contextOf(this.scene).profiles.playSettings.scoreView, state.retried);
  }

  /** While the musicians play, notes in the colour of each rise from its head, one after another. */
  private drawRising(): void {
    const { area, laps } = this.input;
    const rising = laps[Math.min(this.shown, laps.length - 1)]!.flatMap(({ character, head }) => {
      if (!head) return [];
      const note = outlinedNote(talkColour('character', character)), drift = head.x < area.w / 2 ? RISING_DRIFT : -RISING_DRIFT;
      const from = { x: head.x - Math.floor(note.width / 2), y: head.y - RISING_OVER - note.height };
      return [{ from, drift, images: risingNotes(0, drift).map(() => this.add(new PixelImage(this.scene, from.x, from.y, note).setName('bandRising'))) }];
    });
    this.rising = (ms) => rising.forEach(({ from, drift, images }) => risingNotes(ms, drift).forEach((n, i) => images[i]!.setPosition(from.x + n.dx, from.y + n.dy).setVisible(n.shown)));
  }
}
