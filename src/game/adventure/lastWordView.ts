import type Phaser from 'phaser';
import { awaitedStep } from '../../core/autoplay';
import { playbackLengthMs, playbackNotes, type Chart } from '../../core/chart';
import { SentTwice, type JudgeEvent, type NoteJudged, type PlayState } from '../../core/judge';
import { chartAfter, deal, isFound, LAST_WORD_RULES, linesChart, playWord, startFind, stepOf, stillOpen, WORD, atFirstTry, type Find, type LastWordStep, type Song, type SongRequest } from '../../core/lastword';
import { lastWordPlan, type LastWordPlan } from '../../core/layout/lastWordPlan';
import { playedMark } from '../../core/layout/playedMark';
import type { Rect } from '../../core/layout/rect';
import { Random } from '../../core/random';
import { noteLabel, type NoteNaming } from '../../core/text/noteName';
import type { KeyboardInput } from '../../io/keyboard';
import { contextOf } from '../context';
import { notesReadInto } from '../practice/notesRead';
import { PracticeController } from '../practice/PracticeController';
import { ChartPlayer } from '../preview/ChartPlayer';
import type { Bitmap } from '../ui/pixel/bitmap';
import { ICONS } from '../ui/pixel/iconArt';
import { NOTE_ICONS } from '../ui/pixel/lengthArt';
import { markChipBitmap } from '../ui/pixel/markChip';
import { PixelImage } from '../ui/pixel/PixelObjects';
import { phraseMark, tellAwaited } from './awaitedKeys';
import { STUDENT_INK, VISITOR_INK, type ExchangeStaff } from './exchangeView';
import { overlayCatcher } from './overlayExit';
import type { TalkPlace } from './talkView';
import type { TugDevices } from './tugView';

/** How often the box follows the note that sounds. */
const FOLLOW_MS = 40;
/** From the student's last note to the character's next line, and to the whole song. */
const NEXT_MS = 700;
/** With no key for so long the last word sounds again, then after twice as long, up to so many doublings. */
const REMIND = { afterMs: 8000, doublings: 3 } as const;
/** After a wrong key the last word sounds again. */
const AGAIN_MS = 700;
const END_MS = 3000;
/** The character's box, the table, a card's paper and edge, a card that no longer fits, one crossed out, a ring's coin. AX-3 provisional. */
const VISITOR_BOX = 0xe8def5;
const LOOK = { table: 0x4a3320, edge: 0x2c1d10, back: 0x4a3320, backAlpha: 0.62, cross: 0xc0392b, coin: 0xf2b630, coinEdge: 0x9a5b13, sung: 0.9, paper: 0xf6e7bd } as const;
/** The three notes fly from the character's line to the beginning of every card. */
const FLY = { ms: 700, alpha: 0.75 } as const;
/** The notes that rise over the character while it sings. */
const HUM = { notes: 3, ms: 2100, rise: 26 } as const;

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
  /** Where it may draw: the scene under its top bar, in screen pixels. */
  readonly area: Rect;
  readonly place: TalkPlace;
  readonly devices: Pick<TugDevices, 'piano' | 'clock' | 'keyboard'> & { readonly naming?: NoteNaming };
  /** One-line staves in their rectangles, their top lines at one height. */
  readonly staves: (charts: readonly Chart[], rects: readonly Rect[]) => ExchangeStaff[];
  readonly door?: Rect;
}

/** `next` is the breath after the student's line, before the character's next or the whole song. */
type Phase = 'sing' | 'find' | 'play' | 'next' | 'whole' | 'over';

/** The keyboard without the presses it sent twice (`SentTwice`). */
function onceSent(keyboard: KeyboardInput): KeyboardInput {
  const twice = new SentTwice();
  // the scene's keyboard outlives the game: nothing to dispose of here
  return { id: keyboard.id, dispose: () => undefined, getStatus: () => keyboard.getStatus(), onStatus: (listener) => keyboard.onStatus(listener), onNote: (listener) => keyboard.onNote((event) => { if (!twice.again(event)) listener(event); }) };
}

/**
 * "The last word" drawn over a scene (ft_1_85): the character sings a line on the sheet in its ink; the cards are dealt
 * under it, and the student plays the three notes the line ended on, which picks the card that begins with them; that card
 * comes up on the sheet and is played to its end in Wait mode; then the character goes on. At the end the whole song sounds.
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
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  private sheet: ExchangeStaff | null = null;
  private cards: ExchangeStaff[] = [];
  /** The table and the papers: under the staves, which the scene draws at its own depth. */
  private under: Phaser.GameObjects.Graphics | null = null;
  private over: Phaser.GameObjects.Graphics | null = null;

  private constructor(private readonly scene: Phaser.Scene, private layer: Phaser.GameObjects.Container, private readonly input: Input, private readonly handlers: LastWordHandlers) {
    this.player = new ChartPlayer(input.devices.piano, input.devices.clock);
    this.plan = lastWordPlan(input.area, input.song.lines.length, LAST_WORD_RULES.cards);
    this.random = Random.derive(input.seed, 'cards');
    this.keyboard = onceSent(input.devices.keyboard);
  }

  static open(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, input: Input, handlers: LastWordHandlers): LastWordView {
    const view = new LastWordView(scene, layer, input, handlers);
    view.sing();
    return view;
  }

  /** What the game shows now, for the tests and the self-playing demo. */
  get view(): { phase: Phase; line: number; step: string; played: number; open: number[]; out: readonly number[]; caught: number; fact: string | null; done: boolean } {
    return {
      phase: this.phase, line: this.at, step: this.input.step.id, played: this.find?.played ?? 0, open: this.find ? stillOpen(this.find) : [], out: this.find?.out ?? [],
      caught: this.finds.filter(atFirstTry).length, fact: this.fact, done: this.done,
    };
  }

  /** The keys the student is to play now, in order: the word's while it is looked for, then the line's. */
  get studentPhrase(): Chart | null {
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

  leave(): void {
    // once every line was played, leaving is no song left early
    this.finish(!(this.phase === 'whole' || this.phase === 'over' || (this.phase === 'next' && this.at === this.input.song.lines.length - 1)));
  }

  /** Kiur comes to the door after key bashing (ft_1_15 rule 6): the game falls silent, and the line is begun again after. */
  hold(): void {
    if (this.done || this.phase === 'whole' || this.phase === 'over') return;
    this.held = true;
    this.halt();
    this.handlers.playing(false);
  }

  goOn(): void {
    if (!this.held || this.done) return;
    this.held = false;
    if (this.phase === 'sing') return this.sing();
    if (this.phase === 'play') return this.playOn();
    if (this.phase === 'next') return this.goNext();
    // what the bash pressed counts nowhere
    if (this.find) this.look(startFind(this.find.deal));
  }

  /** The tests and the demo: what sounds now ends, as if it had been heard. */
  endPhrase(): void {
    if (!this.player.isPlaying) return;
    this.player.stop();
    if (this.phase === 'sing') this.sung();
    else if (this.phase === 'whole') this.wholeSung();
  }

  clear(): void {
    this.objects.forEach((o) => o.destroy());
    this.objects.length = 0;
    this.sheet?.view.destroy();
    this.sheet = null;
    this.cards.forEach((c) => c.view.destroy());
    this.cards = [];
    this.over = null;
    this.under?.destroy();
    this.under = null;
  }

  redrawIn(layer: Phaser.GameObjects.Container): void {
    this.layer = layer;
    this.draw();
  }

  /** The scene closes under it: silence it and stop listening, with nothing more kept. */
  stop(): void {
    this.done = true;
    this.halt();
    this.clear();
  }

  private lineChart(at = this.at): Chart {
    return linesChart([this.input.song.lines[at]!], at, this.input.ask.rhythm);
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
    const notes = playbackNotes(chart);
    this.player.start(notes, playbackLengthMs(chart), ended);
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
    this.look(startFind(deal(song, this.at, step, ask, this.random)));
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
      this.find = playWord(before, stepOf(event.midi));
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
    this.playOn();
  }

  /** The rest of the student's line: Learn's Wait judge on the notes after the word. */
  private playOn(): void {
    this.phase = 'play';
    this.played = null;
    this.lineFirstTry = 0;
    this.controller?.dispose();
    const rest = chartAfter(this.lineChart(), WORD);
    const read = notesReadInto(this.scene, rest), mark = phraseMark('lastWord');
    this.controller = new PracticeController(rest, this.keyboard, {
      onChange: (state) => {
        this.played = state;
        tellAwaited(this.scene, awaitedStep(rest, state, mark));
        this.showPlayed();
      },
      onJudged: (event: NoteJudged, state) => {
        if (event.verdict !== 'wrong') {
          if (event.firstTry) this.lineFirstTry += 1;
          this.sheet?.view.setPlayed(null);
          return;
        }
        this.mark(this.lineChart(), state.awaiting.map((i) => i + WORD), event.midi);
      },
      onCompleted: () => {
        this.halt();
        this.phase = 'next';
        this.after(NEXT_MS, () => this.goNext());
      },
      onEvents: (events: readonly JudgeEvent[]) => {
        read(events);
        const log = contextOf(this.scene)?.timingLog;
        if (log) for (const event of events) log.judged(event);
      },
    });
    this.played = this.controller.getState();
    tellAwaited(this.scene, awaitedStep(rest, this.controller.getState(), mark));
    this.draw();
  }

  private goNext(): void {
    this.firstTry += this.lineFirstTry;
    this.lineFirstTry = 0;
    if (this.at + 1 >= this.input.song.lines.length) return this.singWhole();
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
    if (this.at + 1 < this.input.song.lines.length) return this.singWhole(this.at + 1);
    this.phase = 'over';
    this.handlers.playing(false);
    // the count only (d312): lines found at the first try of the lines looked for
    this.fact = `${this.finds.filter(atFirstTry).length}/${this.finds.length}`;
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

  private mark(chart: Chart, awaiting: readonly number[], midi: number): void {
    if (!this.sheet) return;
    const mark = playedMark(this.sheet.layout, chart, awaiting, midi);
    this.sheet.view.setPlayed(mark, mark ? noteLabel(mark.spelling, this.input.devices.naming ?? 'B') : '');
  }

  /** A wrong key of the word, where the note it missed stands, or stood. */
  private showWrong(before: Find, midi: number): void {
    const line = this.lineChart(this.at - 1);
    this.mark(line, [line.notes.length - WORD + before.played], midi);
  }

  private add<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.layer.add(object);
    this.objects.push(object);
    return object;
  }

  private draw(): void {
    this.clear();
    if (this.done) return;
    overlayCatcher(this.scene, (o) => this.add(o), this.input.place.area, this.input.door, () => this.press());
    const { table, cards } = this.plan;
    const { sheet, staff } = this.phase === 'find' ? this.plan : this.plan.alone;
    const papers = this.phase === 'find' && this.find ? this.find.deal.cards.map((line) => linesChart([line], this.at, this.input.ask.rhythm)) : [];
    this.under = this.scene.add.graphics().setName('lastWordTable');
    this.under.fillStyle(LOOK.table, 1).fillRect(table.x, table.y, table.w, table.h);
    // on the sheet stands the character's line until the student's is found
    const shown = this.phase === 'find' ? this.at - 1 : this.at;
    this.sheet = this.input.staves([this.lineChart(Math.min(shown, this.input.song.lines.length - 1))], [staff])[0]!;
    this.under.fillStyle(LOOK.edge, 1).fillRect(sheet.x, sheet.y + sheet.h, sheet.w, 3);
    this.cards = this.input.staves(papers, cards);
    // the frames on the cards are the word's, in the ink of the line it is from
    this.cards.forEach((card) => card.view.setCursorInk({ box: VISITOR_BOX, arrow: VISITOR_INK }));
    const mine = shown % 2 === 1;
    const all = this.lineChart(Math.min(shown, this.input.song.lines.length - 1)).notes.map((_, i) => i);
    this.sheet.view.setInks(new Map(all.map((i) => [i, mine ? STUDENT_INK : VISITOR_INK])));
    if (!mine) this.sheet.view.setCursorInk({ box: VISITOR_BOX, arrow: VISITOR_INK });
    const { line } = this.input.step;
    const unseen = this.phase !== 'whole' && this.phase !== 'over' && !mine && (line === 'heard' || (line === 'goes' && this.phase === 'find'));
    if (unseen) this.sheet.view.setHidden(all);
    this.drawRings();
    this.drawEar(unseen);
    if (this.phase === 'sing') this.drawHum();
    this.showFind();
    this.showPlayed();
    if (this.fact === null) return;
    const chip = markChipBitmap(this.fact), scale = this.layer.scaleX || 1;
    this.add(new PixelImage(this.scene, Math.round((sheet.x + sheet.w / 2 - this.layer.x) / scale - chip.width / 2), Math.round((sheet.y - this.layer.y) / scale) - chip.height - 3, chip).setName('lastWordFact'));
  }

  /** Graphics in the screen's pixels, inside the layer, so over the staves. */
  private sharp(name: string): Phaser.GameObjects.Graphics {
    const scale = this.layer.scaleX || 1;
    return this.add(this.scene.add.graphics().setName(name)).setPosition(-this.layer.x / scale, -this.layer.y / scale).setScale(1 / scale);
  }

  /** The song so far: a ring a line in the ink of who sings it, full once sung; a line found at the first try holds a coin. */
  private drawRings(): void {
    const g = this.sharp('lastWordRings');
    const sungTo = this.phase === 'whole' || this.phase === 'over' ? this.input.song.lines.length : this.at;
    this.plan.rings.forEach(({ x, y, r }, i) => {
      const mine = i % 2 === 1, ink = mine ? STUDENT_INK : VISITOR_INK;
      const caught = mine && this.finds[(i - 1) / 2] !== undefined && atFirstTry(this.finds[(i - 1) / 2]!);
      if (caught) g.fillStyle(LOOK.coin, 1).fillCircle(x, y, r).lineStyle(2, LOOK.coinEdge, 1).strokeCircle(x, y, r);
      else if (i < sungTo) g.fillStyle(ink, LOOK.sung).fillCircle(x, y, r);
      else g.fillStyle(LOOK.paper, 1).fillCircle(x, y, r).lineStyle(4, ink, 1).strokeCircle(x, y, r - 2);
      // the line now
      if (i === this.at && this.phase !== 'over') g.lineStyle(4, LOOK.paper, 1).strokeCircle(x, y, r + 5);
    });
  }

  /** A bitmap in the layer's own pixels with its middle at a point of the screen. */
  private picture(bitmap: Bitmap, x: number, y: number, name: string, times = 1): PixelImage {
    const scale = this.layer.scaleX || 1;
    return this.add(new PixelImage(this.scene, Math.round((x - this.layer.x) / scale - (times * bitmap.width) / 2), Math.round((y - this.layer.y) / scale - (times * bitmap.height) / 2), bitmap).setScale(times).setName(name));
  }

  /** The ear: listen. On the empty staff where the line is not read, else beside the rings while a press sounds the word again. */
  private drawEar(unseen: boolean): void {
    if (this.phase !== 'find' && !unseen) return;
    const { staff, rings, sheet } = this.plan, large = this.phase === 'sing' ? this.plan.alone.staff : staff;
    if (unseen) this.picture(ICONS.ear, large.x + large.w / 2, large.y + large.h / 2, 'lastWordEar', 2);
    else this.picture(ICONS.ear, sheet.x + sheet.w - 2 * (rings[1]!.x - rings[0]!.x), rings[0]!.y, 'lastWordEar');
  }

  /** Notes rise from the character while it sings, so it is seen who does. */
  private drawHum(): void {
    const { head } = this.input.place;
    for (let i = 0; i < HUM.notes; i++) {
      const note = this.add(new PixelImage(this.scene, head.x + 6 + 5 * (i % 2), head.y, NOTE_ICONS.eighth)).setAlpha(0).setName('lastWordHum');
      this.scene.tweens.add({ targets: note, y: head.y - HUM.rise, alpha: { from: 1, to: 0 }, duration: HUM.ms, delay: (i * HUM.ms) / HUM.notes, repeat: -1 });
    }
  }

  /** The heads of the word leave the character's line for the beginning of every card: play these to find yours. */
  private flyWord(): void {
    if (!this.sheet || this.input.step.line === 'heard') return;
    const from = this.sheet, heads = from.layout.notes.slice(-WORD);
    this.cards.forEach((card) => heads.forEach((head, i) => {
      const to = card.layout.notes[i]!, g = this.sharp('lastWordFly').fillStyle(VISITOR_INK, FLY.alpha).fillEllipse(0, 0, 2 * head.headRx, 2 * head.headRy);
      const scale = this.layer.scaleX || 1, at = (x: number, y: number) => ({ x: (x - this.layer.x) / scale, y: (y - this.layer.y) / scale });
      const start = at(from.view.origin.x + head.x, from.view.origin.y + head.y);
      // to the frame, not to a pitch: where each card's own note stands is for the student to read
      const end = at(card.view.origin.x + to.x, card.area.y + card.area.h * 0.12);
      g.setPosition(start.x, start.y);
      this.scene.tweens.add({ targets: g, ...end, duration: FLY.ms, ease: 'Sine.easeInOut', onComplete: () => g.destroy() });
    }));
  }

  /** The cards as the word goes on: its notes played are green on every card that still fits, the others stand back, a crossed one is out. */
  private showFind(): void {
    this.over?.clear();
    if (this.phase !== 'find' || !this.find) return;
    const { find } = this, open = stillOpen(find);
    this.over ??= this.sharp('lastWordCards');
    this.cards.forEach((card, i) => {
      const notes = find.deal.cards[i]!.length;
      card.view.applyProgress(Array.from({ length: notes }, (_, k) => (open.includes(i) && k < find.played ? 'correct' : 'pending')), null);
      card.view.setCursor(open.includes(i) ? Array.from({ length: WORD - find.played }, (_, k) => find.played + k) : null);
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
    if ((this.phase !== 'play' && this.phase !== 'next') || !this.sheet || !this.played) return;
    const word = Array.from({ length: WORD }, () => 'correct' as const);
    const slipped = !atFirstTry(this.finds.at(-1)!);
    this.sheet.view.applyProgress([...word, ...this.played.noteProgress], this.played.awaiting.map((i) => i + WORD), [...word.map(() => slipped), ...(this.played.retried ?? [])]);
  }
}
