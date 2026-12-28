import type { NoteEvent } from '../core/judge';
import type { LessonItem } from '../core/lessons/lesson';
import { beatsFor, rhythmQuestion } from '../core/lessons/rhythm';
import type { BarPlayed } from '../core/lessons/run';
import { msPerBeat, PPQ } from '../core/chart';
import { handRuns, runOf, type BarRun } from '../core/rhythm';
import type { GameContext } from './context';
import type { RhythmBarView } from './ui/staff/RhythmBarView';

/** `AX-3 provisional:` the tempo a lesson's bars are asked at, a little over the trainer's first (beats a minute, the beat of the bar's own meter: a half note in 2/2, a dotted quarter in 6/8). */
export const LESSON_BPM = 72;
/** How a bar went stands this long: longer where there is something to see; a key goes on only after a while, so a late tap wipes nothing (ms). */
const SHOWN_MS = { right: 1200, missed: 3000 } as const;
const KEY_AFTER_MS = { right: 700, missed: 1500 } as const;
/** The game's notes go to the sound this long ahead (ms), and end this much of them early, so two in a row are two. */
const AHEAD_MS = 300;
const LET_GO = 0.1;
const VELOCITY = 80;
/** A key this close to the one that brought the bar is the same press, and does not start its count (ms). */
const ONE_PRESS_MS = 250;

let broughtAt = -Infinity;

/**
 * One bar of a lesson on rhythm (ft_1_39.AC13): the rhythm trainer's judge and its click, for a lesson's own bars. `heard`: the
 * game plays it and nothing is asked. `judged` tells how it went as soon as it ends, so nothing is lost when the student leaves then;
 * `over` comes when that has stood long enough to be seen. The scene draws it (`RhythmBarView`).
 */
export class LessonBar {
  readonly run: BarRun;
  view: RhythmBarView | null = null;
  private clicking = false;
  private sounded = 0;
  private overAt: number | null = null;
  private done = false;

  constructor(readonly id: string, item: LessonItem, private readonly audio: GameContext['audio'], private readonly heard: boolean, private readonly on: { readonly judged?: (played: BarPlayed) => void; readonly over: () => void }) {
    this.run = runOf(rhythmQuestion(item, beatsFor(item, LESSON_BPM), heard || item.unseen === true));
  }

  /** The game's own bar begins by itself, with its count. */
  begin(): void {
    this.run.key({ kind: 'on', midi: 0, velocity: VELOCITY, timeMs: this.audio.clock.nowMs(), source: 'game' });
  }

  /** Whether the bar is still to be begun or runs; false while how it went stands. */
  get running(): boolean {
    return this.overAt === null;
  }

  /** Whether the bar is judged and still shown. */
  get standing(): boolean {
    return this.overAt !== null && !this.done;
  }

  /** Whether the bar waits for the key that starts its count. */
  get waits(): boolean {
    return !this.run.transport.started;
  }

  key(event: NoteEvent): void {
    if (this.heard) return;
    const down = event.kind === 'on' && event.velocity > 0;
    if (this.running) {
      if (!down || !this.waits || event.timeMs - broughtAt >= ONE_PRESS_MS) this.run.key(event);
      return;
    }
    if (!down || performance.now() - this.overAt! < KEY_AFTER_MS[this.run.counts ? 'right' : 'missed']) return;
    broughtAt = event.timeMs;
    this.finish();
  }

  /** Every frame: the judge's clock, the click, the game's notes and what moves on the staff. */
  update(): void {
    const { run, audio } = this, now = audio.clock.nowMs();
    if (this.done) return;
    if (this.running) {
      run.advance(audio.clock.keysUntilMs());
      this.sound(now);
      // the game's bar is over where the student's would begin
      if (this.heard ? (run.tickAt(now) ?? -1) >= 0 : run.over) {
        this.hush();
        this.overAt = performance.now();
        if (this.heard) this.finish();
        else this.on.judged?.({ counts: run.counts, ms: handRuns(run).flatMap((one) => one.lane()).sort((a, b) => a.from - b.from).map((press) => (press.from / PPQ) * msPerBeat(run.question.chart.tempoMap[0]!.bpm)) });
      }
    } else if (performance.now() - this.overAt! > SHOWN_MS[run.counts ? 'right' : 'missed']) this.finish();
    if (!this.done) this.view?.paint(now, { running: this.running, asks: this.running && this.waits });
  }

  private sound(now: number): void {
    const { run, audio } = this;
    if (!run.transport.started) return;
    if (!this.clicking) {
      const plan = run.metronome();
      if (plan) audio.metronome.start(plan);
      this.clicking = true;
    }
    const heard = run.heardAt();
    for (let next = heard[this.sounded]; next && next.fromMs <= now + AHEAD_MS; next = heard[this.sounded]) {
      audio.piano.noteOn(next.midi, VELOCITY, Math.max(now, next.fromMs));
      audio.piano.noteOff(next.midi, next.toMs - LET_GO * (next.toMs - next.fromMs));
      this.sounded += 1;
    }
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.on.over();
  }

  /** The click and the game's notes stop. */
  hush(): void {
    if (this.clicking) this.audio.metronome.stop();
    if (this.sounded > 0 && (this.run.tickAt(this.audio.clock.nowMs()) ?? 0) < 0) this.audio.piano.allNotesOff();
    this.clicking = false;
  }

  /** The bar is left: nothing more is told of it. */
  drop(): void {
    this.done = true;
    this.hush();
    this.view?.destroy();
    this.view = null;
  }
}
