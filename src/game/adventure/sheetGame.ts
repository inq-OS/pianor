import type Phaser from 'phaser';
import { awaitedStep } from '../../core/autoplay';
import type { Chart } from '../../core/chart';
import type { JudgeEvent, NoteJudged, PlayMode, PlayState } from '../../core/judge';
import { playedMark } from '../../core/layout/playedMark';
import type { Rect } from '../../core/layout/rect';
import { noteLabel, type NoteNaming } from '../../core/text/noteName';
import type { KeyboardInput } from '../../io/keyboard';
import { contextOf } from '../context';
import { notesReadInto } from '../practice/notesRead';
import { PracticeController } from '../practice/PracticeController';
import { phraseMark, tellAwaited } from './awaitedKeys';
import type { ExchangeStaff } from './exchangeView';
import { onceSent } from './onceSent';
import { overlayCatcher } from './overlayExit';
import { SheetArt } from './sheetArt';
import type { TalkPlace } from './talkView';
import type { TugDevices } from './tugView';

/** How often a game on the clock goes on, how far ahead of the clock its notes are handed over, and from a start to its first click (ms). */
export const TICK_MS = 16;
export const AHEAD_MS = 40;
/** The count over the student's next note: as tall as this many staff spaces, so it is read from the keys. */
export const COUNT_SIZE = 2;
export const LEAD_MS = 150;
/** Its page offered once more after its end lies there this long, and goes by itself (AX-3 provisional). */
export const AGAIN_MS = 15_000;

/** What a game on a page of the staff is given: where it may draw, the instruments and the staff itself. */
export interface SheetInput {
  /** The scene under its top bar, in screen pixels. */
  readonly area: Rect;
  readonly place: TalkPlace;
  readonly devices: TugDevices & { readonly naming?: NoteNaming };
  /** The page fitted into its rectangle, four bars a line or as many as said. */
  readonly page: (chart: Chart, rect: Rect, barsALine?: number) => ExchangeStaff;
  readonly door?: Rect;
  /** Played to its end just now: its page is there once more, and goes by itself when nobody plays. */
  readonly again?: boolean;
}

export type RightNote = Exclude<NoteJudged, { verdict: 'wrong' }>;

/** What a game does with what the judge says of the notes it listens for. */
export interface Heard {
  changed(state: PlayState): void;
  right(event: RightNote): void;
  /** A wrong key, while `awaiting` (notes of the chart) is looked for. */
  wrong(awaiting: readonly number[], midi: number): void;
  missed?(note: number): void;
  completed?(): void;
}

/** How the clock of what is listened for runs, for the auto-player: none in Wait mode. */
export interface HeardClock { readonly timeOfTick: (tick: number) => number | null; readonly waits: boolean }

/**
 * What the games played from one page over a scene share (ft_1_86, ft_1_87): the sheet and its art, the keys, Esc and the
 * door, one timer, one ticker, one judge at a time, and an end that comes once.
 */
export abstract class SheetGame {
  protected done = false;
  protected held = false;
  protected sheet: ExchangeStaff | null = null;
  protected controller: PracticeController | null = null;
  protected ticker: Phaser.Time.TimerEvent | null = null;
  protected readonly keyboard: KeyboardInput;
  protected readonly art: SheetArt;
  private timer: Phaser.Time.TimerEvent | null = null;

  protected constructor(protected readonly scene: Phaser.Scene, layer: Phaser.GameObjects.Container, private readonly given: SheetInput) {
    this.art = new SheetArt(scene, layer);
    this.keyboard = onceSent(given.devices.keyboard);
  }

  abstract press(): void;
  abstract leave(): void;
  protected abstract draw(): void;

  /** Keys while it is open: Esc leaves; Tab never reaches the buttons under it. */
  key(e: KeyboardEvent): boolean {
    if (this.done) return false;
    if (e.key === 'Escape') this.leave();
    else if (e.key !== 'Tab') return false;
    return true;
  }

  /** The tests and the demo: nothing sounds alone that could be cut short. */
  endPhrase(): void {}

  clear(): void {
    this.art.clear();
    this.sheet?.view.destroy();
    this.sheet = null;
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

  protected halt(): void {
    this.timer?.remove();
    this.timer = null;
    this.ticker?.remove();
    this.ticker = null;
    this.controller?.dispose();
    this.controller = null;
    this.given.devices.metronome.stop();
    tellAwaited(this.scene, null);
  }

  protected after(ms: number, then: () => void): void {
    this.timer?.remove();
    this.timer = this.scene.time.delayedCall(ms, () => {
      this.timer = null;
      if (!this.done) then();
    });
  }

  /** Every press on the screen is the game's, but one on the corner door. */
  protected catchPresses(): void {
    overlayCatcher(this.scene, (o) => this.art.add(o), this.given.place.area, this.given.door, () => this.press());
  }

  /** The judge of `chart` from now on, in place of the one before; returns its state. */
  protected listen(kind: string, chart: Chart, mode: PlayMode | undefined, clock: HeardClock | null, heard: Heard): PlayState {
    this.controller?.dispose();
    const read = notesReadInto(this.scene, chart), mark = phraseMark(kind);
    const tell = (state: PlayState) => tellAwaited(this.scene, awaitedStep(chart, state, mark, clock?.timeOfTick, clock?.waits), chart);
    this.controller = new PracticeController(chart, this.keyboard, {
      onChange: (state) => {
        tell(state);
        heard.changed(state);
      },
      onJudged: (event, state) => {
        if (event.verdict === 'wrong') return heard.wrong(state.awaiting, event.midi);
        heard.right(event);
        this.sheet?.view.setPlayed(null);
      },
      onCompleted: () => heard.completed?.(),
      onEvents: (events: readonly JudgeEvent[]) => {
        for (const event of events) if (event.type === 'NoteMissed') heard.missed?.(event.noteIndex);
        read(events);
        const log = contextOf(this.scene)?.timingLog;
        if (log) for (const event of events) log.judged(event);
      },
    }, undefined, mode);
    const state = this.controller.getState();
    tell(state);
    return state;
  }

  /** A wrong key as a faint note beside the notes of the page it missed. */
  protected showWrong(page: Chart, missed: readonly number[], midi: number): void {
    if (!this.sheet) return;
    const mark = playedMark(this.sheet.layout, page, missed, midi);
    this.sheet.view.setPlayed(mark, mark ? noteLabel(mark.spelling, this.given.devices.naming ?? 'B') : '');
  }
}
