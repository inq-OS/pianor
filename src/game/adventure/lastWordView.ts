import type Phaser from 'phaser';
import { awaitedStep } from '../../core/autoplay';
import { type Chart } from '../../core/chart';
import { EDITOR_LENGTHS, LENGTH_TICKS } from '../../core/editor/model';
import type { JudgeEvent, NoteJudged, PlayState } from '../../core/judge';
import { atFirstTry, atHome, chartAfter, deal, emptySheets, isFound, keyOf, LAST_WORD_RULES, lengthsOf, linesChart, playOwn, playWord, startFind, startMaking, stillOpen, WORD, type Find, type LastWordStep, type Line, type Making, type Song, type SongRequest } from '../../core/lastword';
import { lastWordPlan, type LastWordPlan } from '../../core/layout/lastWordPlan';
import { playedMark } from '../../core/layout/playedMark';
import type { Rect } from '../../core/layout/rect';
import { keyFor, octavesTo } from '../../core/piano/standIn';
import { Random } from '../../core/random';
import { rightMark } from '../../core/text/marks';
import { noteLabel } from '../../core/text/noteName';
import type { KeyboardInput } from '../../io/keyboard';
import { contextOf } from '../context';
import { playsPlainly } from '../../core/voices/playing';
import { exampleRate } from '../exampleSpeed';
import { notesReadInto } from '../practice/notesRead';
import { PracticeController } from '../practice/PracticeController';
import { ChartPlayer } from '../preview/ChartPlayer';
import { recolor, type Bitmap } from '../ui/pixel/bitmap';
import { ICONS, PENCIL } from '../ui/pixel/iconArt';
import { NOTE_ICONS } from '../ui/pixel/lengthArt';
import { C } from '../ui/pixel/palette';
import { homeMark } from '../ui/pixel/phraseBookArt';
import { markStandIns, phraseMark, tellAwaited } from './awaitedKeys';
import { STUDENT_INK, VISITOR_BOX, VISITOR_INK, type ExchangeStaff } from './exchangeView';
import { onceSent } from './onceSent';
import { overlayCatcher } from './overlayExit';
import { SheetArt } from './sheetArt';
import type { TalkPlace } from './talkView';
import type { SceneDevices } from './sceneDevices';

/** How often the box follows the note that sounds. */
const FOLLOW_MS = 40;
/** From the student's last note to the character's next line, and to the whole song. */
const NEXT_MS = 700;
/** With no key for so long the last word sounds again, then after twice as long, up to so many doublings. */
const REMIND = { afterMs: 8000, doublings: 3 } as const;
/** After a wrong key the last word sounds again. */
const AGAIN_MS = 700;
const END_MS = 3000;
/** The table, a card's paper and edge, a card that no longer fits, one crossed out, a ring's coin. AX-3 provisional. */
const LOOK = { table: 0x4a3320, edge: 0x2c1d10, back: 0x4a3320, backAlpha: 0.62, cross: 0xc0392b } as const;
/** The three notes fly from the character's line to the beginning of every card. */
const FLY = { ms: 700, alpha: 0.75 } as const;

export interface LastWordHandlers {
  /** The character sings (true) or listens (false): its figure shows its state. */
  playing(on: boolean): void;
  /** The game is over, played to its end or left: the lines looked for, and the notes of the student's lines right at the first key. */
  ended(result: { finds: readonly Find[]; firstTry: number; left: boolean }): void;
}

interface Input {
  readonly ask: SongRequest;
  readonly song: Song;
  readonly step: LastWordStep;
  readonly seed: string;
  /** An empty sheet lies among the cards, and the student makes up the song's end on it. */
  readonly own: boolean;
  /** Where it may draw: the scene under its top bar, in screen pixels. */
  readonly area: Rect;
  readonly place: TalkPlace;
  readonly devices: Pick<SceneDevices, 'piano' | 'clock' | 'keyboard' | 'naming'>;
  /** One-line staves in their rectangles, their top lines at one height. */
  readonly staves: (charts: readonly Chart[], rects: readonly Rect[]) => ExchangeStaff[];
  readonly door?: Rect;
}

/** `make` is the end made up on the empty sheet; `next` is the breath after the student's line, before the character's next or the whole song. */
type Phase = 'sing' | 'find' | 'play' | 'make' | 'next' | 'whole' | 'over';

/**
 * "The last word" drawn over a scene (ft_1_85): the character sings a line on the sheet in its ink; the cards are dealt
 * under it, and the student plays the three notes the line ended on, which picks the card that begins with them; that card
 * comes up on the sheet and is played to its end in Wait mode; then the character goes on. In some songs none of the cards
 * fits the last word: an empty sheet comes up, and the student makes the end up. At the end the whole song sounds.
 * No sentence is shown while the student plays (d312). The rules are in `core/lastword`; this view sounds, listens and draws.
 */
export class LastWordView {
  private phase: Phase = 'sing';
  /** The line of the song now, and what was looked for so far. */
  private at = 0;
  private find: Find | null = null;
  private readonly finds: Find[] = [];
  /** Notes right at the first key: in the lines and words done, and in the line being played (begun again, it counts anew). */
  private firstTry = 0;
  private lineFirstTry = 0;
  /** The rest of the student's line as judged. */
  private played: Pick<PlayState, 'noteProgress' | 'awaiting' | 'retried'> | null = null;
  private controller: PracticeController | null = null;
  /** The song as it is sung at the end, with the student's own last line where they made one; the lines an empty sheet lies in. */
  private readonly lines: Line[];
  private readonly empties: readonly number[];
  private making: Making | null = null;
  private stopKeys: (() => void) | null = null;
  private timer: Phaser.Time.TimerEvent | null = null;
  private follow: Phaser.Time.TimerEvent | null = null;
  private reminded = 0;
  private fact: string | null = null;
  private done = false;
  private held = false;
  private readonly player: ChartPlayer;
  private readonly plan: LastWordPlan;
  private readonly random: Random;
  /** Finding and playing listen in turn, so a key sent twice is told across the two. */
  private readonly keyboard: KeyboardInput;
  private readonly art: SheetArt;
  private sheet: ExchangeStaff | null = null;
  private cards: ExchangeStaff[] = [];
  /** The table and the papers: under the staves, which the scene draws at its own depth. */
  private under: Phaser.GameObjects.Graphics | null = null;
  private over: Phaser.GameObjects.Graphics | null = null;

  private constructor(private readonly scene: Phaser.Scene, layer: Phaser.GameObjects.Container, private readonly input: Input, private readonly handlers: LastWordHandlers) {
    this.art = new SheetArt(scene, layer);
    this.player = new ChartPlayer(input.devices.piano, input.devices.clock);
    this.plan = lastWordPlan(input.area, input.song.lines.length, LAST_WORD_RULES.cards);
    this.random = Random.derive(input.seed, 'cards');
    this.keyboard = onceSent(input.devices.keyboard);
    this.lines = [...input.song.lines];
    this.empties = input.own ? emptySheets(this.lines.length, Random.derive(input.seed, 'empty')) : [];
  }

  static open(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, input: Input, handlers: LastWordHandlers): LastWordView {
    const view = new LastWordView(scene, layer, input, handlers);
    view.sing();
    return view;
  }

  /** What the game shows now, for the tests and the self-playing demo. */
  get view(): { phase: Phase; line: number; step: string; played: number; open: number[]; out: readonly number[]; caught: number; fact: string | null; done: boolean; empty: number | null; made: readonly number[] } {
    return {
      phase: this.phase, line: this.at, step: this.input.step.id, played: this.find?.played ?? 0, open: this.find ? stillOpen(this.find) : [], out: this.find?.out ?? [],
      caught: this.finds.filter(atFirstTry).length, fact: this.fact, done: this.done,
      empty: this.find?.deal.empty ?? null, made: this.making?.line ?? [],
    };
  }

  /** The keys the student is to play now, in order: the word's while it is looked for, then the line's, or the song's own for an end they make up. */
  get studentPhrase(): Chart | null {
    if (this.phase === 'make' && this.making) return chartAfter(this.lineChart(), this.making.line.length);
    if (this.phase !== 'find' && this.phase !== 'play') return null;
    const played = this.phase === 'find' ? this.find?.played ?? 0 : WORD + (this.played?.noteProgress.filter((p) => p === 'correct').length ?? 0);
    return chartAfter(this.lineChart(), played);
  }

  /** Keys while it is open: Esc leaves; Tab never reaches the buttons under it. */
  key(e: KeyboardEvent): boolean {
    if (this.done) return false;
    if (e.key === 'Escape') this.leave();
    else if (e.key !== 'Tab') return false;
    return true;
  }

  /** A press on the screen: the last word again while it is looked for; the end once the whole song sounds. */
  press(): void {
    if (this.phase === 'find') this.singWord();
    else if (this.phase === 'whole' || this.phase === 'over') this.finish(false);
  }

  /** The last line stands and waits for a press (`goOnByKey`). */
  get atEnd(): boolean {
    return this.phase === 'over';
  }

  leave(): void {
    // once every line was played, leaving is no song left early
    this.finish(!(this.phase === 'whole' || this.phase === 'over' || (this.phase === 'next' && this.at === this.lines.length - 1)));
  }

  /** Kiur comes to the door after key bashing (ft_1_15 rule 6): the game falls silent, and the line is begun again after. */
  hold(): void {
    if (this.done || this.phase === 'over') return;
    this.held = true;
    this.halt();
    this.handlers.playing(false);
  }

  goOn(): void {
    if (!this.held || this.done) return;
    this.held = false;
    if (this.phase === 'whole') return this.singWhole(this.at);
    if (this.phase === 'sing') return this.sing();
    if (this.phase === 'play') return this.playOn();
    if (this.phase === 'make') return this.make();
    if (this.phase === 'next') return this.making ? this.make() : this.goNext();
    // what the bash pressed counts nowhere
    if (this.find) this.look(startFind(this.find.deal));
  }

  /** Another speed of examples was chosen: what the character plays now begins again with it (ft_1_20.AC34). */
  playAnew(): void {
    if (!this.player.isPlaying || (this.phase !== 'sing' && this.phase !== 'whole')) return;
    this.hold();
    this.goOn();
  }

  /** The tests and the demo: what sounds now ends, as if it had been heard. */
  endPhrase(): void {
    if (!this.player.isPlaying) return;
    this.player.stop();
    if (this.phase === 'sing') this.sung();
    else if (this.phase === 'whole') this.wholeSung();
  }

  clear(): void {
    this.art.clear();
    this.sheet?.view.destroy();
    this.sheet = null;
    this.cards.forEach((c) => c.view.destroy());
    this.cards = [];
    this.over = null;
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

  private lineChart(at = this.at): Chart {
    return linesChart([this.lines[at]!], at, this.input.ask);
  }

  private halt(): void {
    this.timer?.remove();
    this.timer = null;
    this.follow?.remove();
    this.follow = null;
    this.player.stop();
    this.controller?.dispose();
    this.controller = null;
    this.stopKeys?.();
    this.stopKeys = null;
    tellAwaited(this.scene, null);
  }

  private after(ms: number, then: () => void): void {
    this.timer?.remove();
    this.timer = this.scene.time.delayedCall(ms, () => {
      this.timer = null;
      if (!this.done) then();
    });
  }

  /** Sounds a chart, the box on the note that sounds; `shown` is where its notes stand on the sheet. */
  private sound(chart: Chart, shown: (note: number) => number, ended: () => void): void {
    const { notes, lengthMs } = playsPlainly(chart, exampleRate(this.scene));
    this.player.start(notes, lengthMs, ended);
    this.follow?.remove();
    this.follow = this.scene.time.addEvent({ delay: FOLLOW_MS, loop: true, callback: () => {
      const at = this.player.elapsedMs();
      if (at === null) return;
      this.sheet?.view.setCursor(notes.filter((n) => n.startMs <= at).at(-1)?.noteIndexes.map(shown) ?? null);
    } });
  }

  private quiet(): void {
    this.follow?.remove();
    this.follow = null;
    this.sheet?.view.setCursor(null);
  }

  /** The character sings its line. */
  private sing(): void {
    this.phase = 'sing';
    this.find = null;
    this.played = null;
    this.draw();
    this.handlers.playing(true);
    this.sound(this.lineChart(), (i) => i, () => this.sung());
  }

  /** Its line is sung: the cards are dealt for the next one, the student's. */
  private sung(): void {
    this.quiet();
    this.handlers.playing(false);
    this.at += 1;
    const { song, step, ask } = this.input;
    this.look(startFind(deal(song, this.at, step, ask, this.random, this.empties.includes(this.at))));
  }

  /** The student looks for the line: every key is a note of the word. */
  private look(find: Find): void {
    this.phase = 'find';
    this.find = find;
    this.reminded = 0;
    this.draw();
    this.flyWord();
    const mark = phraseMark('lastWord');
    const tell = () => {
      const chart = this.studentPhrase;
      if (chart && this.find && !isFound(this.find)) tellAwaited(this.scene, { id: `${mark}:${this.find.slips}:${this.find.played}`, keys: [chart.notes[0]!.midi] });
    };
    this.stopKeys?.();
    this.stopKeys = this.keyboard.onNote((event) => {
      // the key that brought Kiur still comes here after the game was held
      if (event.kind !== 'on' || event.velocity === 0 || !this.find || this.held || this.done) return;
      this.hush();
      const before = this.find;
      this.find = playWord(before, keyOf(event.midi, this.input.ask));
      if (isFound(this.find)) return this.found();
      this.showFind();
      if (this.find.slips > before.slips) {
        this.showWrong(before, event.midi);
        this.after(AGAIN_MS, () => this.singWord());
      } else this.remind();
      tell();
    });
    tell();
    this.remind();
  }

  /** The student plays: the character's word stops. */
  private hush(): void {
    this.timer?.remove();
    this.timer = null;
    this.player.stop();
    this.quiet();
    this.handlers.playing(false);
    this.sheet?.view.setPlayed(null);
  }

  private remind(): void {
    this.after(REMIND.afterMs * 2 ** Math.min(this.reminded, REMIND.doublings), () => {
      this.reminded += 1;
      this.singWord();
    });
  }

  /** The last word of the character's line again. */
  private singWord(): void {
    if (this.phase !== 'find' || this.held) return;
    this.hush();
    const line = this.lineChart(this.at - 1), from = line.notes.length - WORD, start = line.notes[from]!.tick;
    const word: Chart = { ...line, notes: line.notes.slice(from).map((n) => ({ ...n, tick: n.tick - start })) };
    this.handlers.playing(true);
    this.sound(word, (i) => from + i, () => {
      this.quiet();
      this.showFind();
      this.handlers.playing(false);
      this.remind();
    });
  }

  /** The card is found: it comes up on the sheet with its word played, and the student plays on. */
  private found(): void {
    this.stopKeys?.();
    this.stopKeys = null;
    this.finds.push(this.find!);
    if (atFirstTry(this.find!)) this.firstTry += WORD;
    const { empty, right } = this.find!.deal;
    if (empty === right) this.make();
    else this.playOn();
  }

  /**
   * None of the cards fits: the empty sheet comes up with the word on it, and every white key is the line's next note, till
   * only the last one is left, home, which is read and judged as in any line. What was made before, a visit of Kiur's cut it short, counts nowhere.
   */
  private make(): void {
    this.phase = 'make';
    this.played = null;
    this.lineFirstTry = 0;
    this.making = startMaking(this.lines[this.at]!);
    const mark = phraseMark('lastWordOwn');
    // told as the piano's own keys: a key that could stand in for the song's note is itself here (ft_1_89 rule 7)
    const tell = () => tellAwaited(this.scene, { id: `${mark}:${this.making!.line.length}`, keys: [keyFor(this.studentPhrase!.notes[0]!.midi)] });
    this.stopKeys?.();
    this.stopKeys = this.keyboard.onNote((event) => {
      if (event.kind !== 'on' || event.velocity === 0 || !this.making || this.held || this.done) return;
      const at = this.making.line.length;
      this.making = playOwn(this.making, keyOf(event.midi, this.input.ask), this.input.ask);
      // a key that is not written shows in the empty place
      if (this.making.line.length === at) return this.mark(this.lineChart(), [at], event.midi, true);
      if (atHome(this.making)) {
        this.stopKeys?.();
        this.stopKeys = null;
        this.judge(at + 1);
      } else tell();
      this.draw();
    });
    this.draw();
    tell();
  }

  /** The rest of the student's line. */
  private playOn(): void {
    this.phase = 'play';
    this.lineFirstTry = 0;
    this.judge(WORD);
    this.draw();
  }

  /** Learn's Wait judge on the notes of the student's line from the one at `from`. */
  private judge(from: number): void {
    this.controller?.dispose();
    const rest = chartAfter(this.lineChart(), from);
    const read = notesReadInto(this.scene, rest), mark = phraseMark('lastWord');
    this.controller = new PracticeController(rest, this.keyboard, {
      onChange: (state) => {
        this.played = state;
        tellAwaited(this.scene, awaitedStep(rest, state, mark), rest);
        this.showPlayed();
      },
      onJudged: (event: NoteJudged, state) => {
        if (event.verdict !== 'wrong') {
          if (event.firstTry) this.lineFirstTry += 1;
          this.sheet?.view.setPlayed(null);
          return;
        }
        this.mark(this.lineChart(), state.awaiting.map((i) => i + from), event.midi);
      },
      onCompleted: () => {
        this.halt();
        this.phase = 'next';
        if (this.making) this.draw();
        this.after(NEXT_MS, () => this.goNext());
      },
      onEvents: (events: readonly JudgeEvent[]) => {
        read(events);
        const log = contextOf(this.scene)?.timingLog;
        if (log) for (const event of events) log.judged(event);
      },
    });
    this.played = this.controller.getState();
    tellAwaited(this.scene, awaitedStep(rest, this.controller.getState(), mark), rest);
  }

  private goNext(): void {
    // the song has the student's line now
    if (this.making) this.lines[this.at] = [...this.making.line, this.lines[this.at]!.at(-1)!];
    this.making = null;
    this.firstTry += this.lineFirstTry;
    this.lineFirstTry = 0;
    if (this.at + 1 >= this.lines.length) return this.singWhole();
    this.at += 1;
    this.sing();
  }

  /** The whole song from its first line, one line after another. */
  private singWhole(at = 0): void {
    this.phase = 'whole';
    this.at = at;
    this.played = null;
    this.find = null;
    this.draw();
    this.handlers.playing(true);
    this.sound(this.lineChart(), (i) => i, () => this.wholeSung());
  }

  private wholeSung(): void {
    this.quiet();
    if (this.at + 1 < this.lines.length) return this.singWhole(this.at + 1);
    this.phase = 'over';
    this.handlers.playing(false);
    // the count only (d312): lines found at the first try of the lines looked for
    this.fact = rightMark(this.finds.filter(atFirstTry).length, this.finds.length);
    this.draw();
    this.after(END_MS, () => this.finish(false));
  }

  private finish(left: boolean): void {
    if (this.done) return;
    this.done = true;
    this.halt();
    this.clear();
    this.handlers.playing(false);
    // a line begun and not found counts only once a key was wrong
    const begun = this.phase === 'find' && this.find && this.find.slips > 0 ? [this.find] : [];
    this.handlers.ended({ finds: [...this.finds, ...begun], firstTry: this.firstTry + this.lineFirstTry, left });
  }

  private mark(chart: Chart, awaiting: readonly number[], midi: number, inGap = false): void {
    if (!this.sheet) return;
    const mark = playedMark(this.sheet.layout, chart, awaiting, midi, inGap);
    this.sheet.view.setPlayed(mark, mark ? noteLabel(mark.spelling, this.input.devices.naming ?? 'B') : '');
  }

  /** A wrong key of the word, where the note it missed stands, or stood. */
  private showWrong(before: Find, midi: number): void {
    const line = this.lineChart(this.at - 1);
    this.mark(line, [line.notes.length - WORD + before.played], midi);
  }

  private draw(): void {
    this.clear();
    if (this.done) return;
    overlayCatcher(this.scene, (o) => this.art.add(o), this.input.place.area, this.input.door, () => this.press());
    const { table, cards } = this.plan;
    const { sheet, staff } = this.phase === 'find' ? this.plan : this.plan.alone;
    const papers = this.phase === 'find' && this.find ? this.find.deal.cards.map((line) => linesChart([line], this.at, this.input.ask)) : [];
    this.under = this.scene.add.graphics().setName('lastWordTable');
    this.under.fillStyle(LOOK.table, 1).fillRect(table.x, table.y, table.w, table.h);
    // on the sheet stands the character's line until the student's is found
    const shown = this.phase === 'find' ? this.at - 1 : this.at;
    const line = this.making ? linesChart([[...this.making.line, ...this.lines[shown]!.slice(this.making.line.length)]], shown, this.input.ask) : this.lineChart(shown);
    this.sheet = this.input.staves([line], [staff])[0]!;
    this.under.fillStyle(LOOK.edge, 1).fillRect(sheet.x, sheet.y + sheet.h, sheet.w, 3);
    this.cards = this.input.staves(papers, cards);
    // the frames on the cards are the word's, in the ink of the line it is from
    this.cards.forEach((card) => card.view.setCursorInk({ box: VISITOR_BOX, arrow: VISITOR_INK }));
    const mine = shown % 2 === 1;
    const all = line.notes.map((_, i) => i);
    this.sheet.view.setInks(new Map(all.map((i) => [i, mine ? STUDENT_INK : VISITOR_INK])));
    if (mine && !this.making) markStandIns(this.sheet.view, [{ chart: chartAfter(line, WORD), onStaff: all.slice(WORD) }]);
    else if (!mine) this.sheet.view.setCursorInk({ box: VISITOR_BOX, arrow: VISITOR_INK });
    const { line: stands } = this.input.step;
    const unseen = this.phase !== 'whole' && this.phase !== 'over' && !mine && (stands === 'heard' || (stands === 'goes' && this.phase === 'find'));
    if (unseen) this.sheet.view.setHidden(all);
    this.drawRings();
    this.art.leftHand(this.lineChart(0), this.plan.rings[0]!);
    this.drawEar(unseen);
    if (this.phase === 'sing') this.art.hum(this.input.place.head, 'lastWordHum');
    this.showFind();
    this.showPlayed();
    this.showMade();
    this.drawEmpty();
    if (this.fact !== null) this.art.fact(this.fact, sheet, 'lastWordFact');
  }

  /** The song so far: a ring a line in the ink of who sings it, full once sung; a line found at the first try holds a coin. */
  private drawRings(): void {
    const sungTo = this.phase === 'whole' || this.phase === 'over' ? this.lines.length : this.at;
    this.art.rings('lastWordRings', this.plan.rings, (i) => {
      const mine = i % 2 === 1, find = mine ? this.finds[(i - 1) / 2] : undefined;
      return { ink: mine ? STUDENT_INK : VISITOR_INK, is: find && atFirstTry(find) ? 'coin' : i < sungTo ? 'done' : 'open', now: i === this.at && this.phase !== 'over' };
    });
  }

  /** The ear: listen. On the empty staff where the line is not read, else beside the rings while a press sounds the word again. */
  private drawEar(unseen: boolean): void {
    if (this.phase !== 'find' && !unseen) return;
    const { staff } = this.plan, large = this.phase === 'sing' ? this.plan.alone.staff : staff;
    if (unseen) this.art.picture(ICONS.ear, large.x + large.w / 2, large.y + large.h / 2, 'lastWordEar', 2);
    else this.besideRings(ICONS.ear, 'lastWordEar');
  }

  /** A sign at the right of the row of rings. */
  private besideRings(sign: Bitmap, name: string): void {
    const { rings, sheet } = this.plan;
    this.art.picture(sign, sheet.x + sheet.w - 2 * (rings[1]!.x - rings[0]!.x), rings[0]!.y, name);
  }

  /** The empty sheet among the cards, and the one the end is made up on: a pencil says that the student writes it. */
  private drawEmpty(): void {
    const empty = this.phase === 'find' ? this.find?.deal.empty : undefined;
    const paper = empty === undefined ? null : this.plan.cards[empty]!;
    if (paper) this.art.picture(PENCIL, paper.x + paper.w * 0.72, paper.y + paper.h / 2, 'lastWordEmpty', 2);
    else if (this.phase === 'make') this.besideRings(PENCIL, 'lastWordPencil');
  }

  /** The end being made up: what is played stands on the staff, a frame with the note's length over it waits for every note to come, an arrow under the next one, and the last one, home, is written under its house. */
  private showMade(): void {
    if (!this.making || !this.sheet) return;
    const { view, layout } = this.sheet, { line, of } = this.making, last = of - 1, isDone = this.phase === 'next';
    const open = Array.from({ length: last - line.length }, (_, i) => line.length + i), [homeNote] = chartAfter(this.lineChart(), last).notes;
    view.setHidden(open);
    view.setPlaces(open);
    // home may stand on another octave's key; what is made up is written where it is played
    view.setStandIns(Array.from({ length: of }, (_, i) => (i === last ? octavesTo([homeNote!.midi])[0]! : 0)));
    view.applyProgress(Array.from({ length: of }, (_, i) => (i < line.length || isDone ? 'correct' : 'pending')), null);
    view.setCursor(isDone ? null : [line.length]);
    const lengths = lengthsOf(this.input.ask.rhythm, this.at);
    for (const i of [...open, last]) {
      const note = layout.notes.find((n) => n.index === i)!, frameTop = view.origin.y + layout.systems[note.system]!.topLineY - 1.4 * layout.staffSpace;
      const over = i === last ? homeMark() : recolor(NOTE_ICONS[EDITOR_LENGTHS.find((l) => LENGTH_TICKS[l] === lengths[i])!], { [C.white]: C.ink });
      this.art.picture(over, view.origin.x + note.column, frameTop - (over.height * this.art.zoom) / 2, i === last ? 'lastWordHome' : 'lastWordLength');
    }
  }

  /** The heads of the word leave the character's line for the beginning of every card: play these to find yours. */
  private flyWord(): void {
    if (!this.sheet || this.input.step.line === 'heard') return;
    const from = this.sheet, heads = from.layout.notes.slice(-WORD);
    this.cards.forEach((card) => heads.forEach((head, i) => {
      const to = card.layout.notes[i]!, g = this.art.sharp('lastWordFly').fillStyle(VISITOR_INK, FLY.alpha).fillEllipse(0, 0, 2 * head.headRx, 2 * head.headRy);
      const start = this.art.at(from.view.origin.x + head.x, from.view.origin.y + head.y);
      // to the frame, not to a pitch: where each card's own note stands is for the student to read
      const end = this.art.at(card.view.origin.x + to.x, card.area.y + card.area.h * 0.12);
      g.setPosition(start.x, start.y);
      this.scene.tweens.add({ targets: g, ...end, duration: FLY.ms, ease: 'Sine.easeInOut', onComplete: () => g.destroy() });
    }));
  }

  /** The cards as the word goes on: its notes played are green on every card that still fits, the others stand back, a crossed one is out. */
  private showFind(): void {
    this.over?.clear();
    if (this.phase !== 'find' || !this.find) return;
    const { find } = this, open = stillOpen(find);
    this.over ??= this.art.sharp('lastWordCards');
    this.cards.forEach((card, i) => {
      const notes = find.deal.cards[i]!.length;
      card.view.applyProgress(Array.from({ length: notes }, (_, k) => (open.includes(i) && k < find.played ? 'correct' : 'pending')), null);
      const waits = open.includes(i) ? Array.from({ length: WORD - find.played }, (_, k) => find.played + k) : [];
      card.view.setCursor(waits);
      if (i === find.deal.empty) {
        // on the empty sheet stands only what is played
        card.view.setHidden(Array.from({ length: notes - find.played }, (_, k) => find.played + k));
        card.view.setPlaces(waits);
      }
      const { x, y, w, h } = this.plan.cards[i]!;
      if (!open.includes(i)) this.over!.fillStyle(LOOK.back, LOOK.backAlpha).fillRect(x, y, w, h);
      if (find.out.includes(i)) this.over!.lineStyle(8, LOOK.cross, 1).lineBetween(x + w * 0.42, y + h * 0.35, x + w * 0.58, y + h * 0.65).lineBetween(x + w * 0.58, y + h * 0.35, x + w * 0.42, y + h * 0.65);
    });
    // the last word stands out on the sheet where it is still read
    if (this.input.step.line !== 'stays') return;
    const last = this.input.song.lines[this.at - 1]!.length;
    this.sheet?.view.setCursor(Array.from({ length: WORD - find.played }, (_, k) => last - WORD + find.played + k));
  }

  private showPlayed(): void {
    if ((this.phase !== 'play' && this.phase !== 'next') || !this.sheet || !this.played || this.making) return;
    const word = Array.from({ length: WORD }, () => 'correct' as const);
    const slipped = !atFirstTry(this.finds.at(-1)!);
    this.sheet.view.applyProgress([...word, ...this.played.noteProgress], this.played.awaiting.map((i) => i + WORD), [...word.map(() => slipped), ...(this.played.retried ?? [])]);
  }
}
