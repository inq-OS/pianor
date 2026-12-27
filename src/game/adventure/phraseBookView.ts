import type Phaser from 'phaser';
import type { Chart } from '../../core/chart';
import { pairLines, rowsOf, wholeBook, type BookSpread } from '../../core/exchange/bookPages';
import type { TurnCharts } from '../../core/exchange/exchangePlay';
import type { PairState } from '../../core/exchange/pairBook';
import { ART_DETAIL } from '../../core/layout/frame';
import type { PairKind } from '../../core/phrases';
import { drawnText, measure } from '../ui/pixel/font';
import type { Bitmap } from '../ui/pixel/bitmap';
import { answerMark, homeMark, pairButton, questionMark } from '../ui/pixel/phraseBookArt';
import { learnBook } from '../ui/pixel/standArt';
import type { JudgeEvent, NoteJudged, PlayState } from '../../core/judge';
import { playedMark } from '../../core/layout/playedMark';
import type { Rect } from '../../core/layout/rect';
import { awaitedStep } from '../../core/autoplay';
import { clipToWidth, wrapToWidth } from '../../core/text/clip';
import { noteLabel, type NoteNaming } from '../../core/text/noteName';
import { rightMark } from '../../core/text/marks';
import type { KeyboardInput } from '../../io/keyboard';
import { contextOf } from '../context';
import { barReader, notesReadInto } from '../practice/notesRead';
import { PracticeController } from '../practice/PracticeController';
import { markChipBitmap } from '../ui/pixel/markChip';
import { PixelImage, PixelText, type RgbaArt } from '../ui/pixel/PixelObjects';
import { C } from '../ui/pixel/palette';
import { markStandIns, phraseMark, tellAwaited } from './awaitedKeys';
import { STUDENT_INK, VISITOR_INK, type ExchangeStaff } from './exchangeView';
import { overlayCatcher } from './overlayExit';

/** How long the count after a pair stays before the book opens again. */
const FACT_MS = 2000;
/** A staff row on a page, in screen pixels on a 1920 wide screen; a piece's title takes half a row (`wholeBook`). */
const ROW_H = 170;
/** The page's top, under the ring or coin that hangs on its edge. */
const HEAD_H = 30;
const COVER = 0x5c3a21;
const PAPER = 0xf3e4be;
const GOLD = 0xf2b630;
const GOLD_EDGE = 0x9a5b13;
const INK_FAINT = 0xd9c79c;

/** The room at a pair's end for the button that says it can be played. */
const PLAY_W = 96;
/** What a taught tune's title takes, in rows: its teacher's face stands beside it. */
const TUNE_HEAD = 0.7;
/** The room between two tunes, in screen pixels on a 1920 wide screen. */
const TUNE_GAP = 24;

/** A friend's face beside the teacher's, as a share of it, and the most room all of them take, in cells. */
const FRIEND_SIDE = 0.7;
const FRIENDS_ROOM = 34;

/** A tune a character taught (ft_1_22.AC18), with how it begins. */
export interface BookTuneEntry {
  readonly id: string;
  readonly piece: string;
  readonly title: string;
  readonly state: PairState;
  readonly start: Chart;
  /** Its teacher's face, `side` fine pixels a side. */
  readonly face: (side: number) => RgbaArt | null;
  /** Those the student took it to (ft_1_95.AC6), and the one who still waits for it. */
  readonly friends: readonly { readonly id: string; readonly waits: boolean; readonly face: (side: number) => RgbaArt | null }[];
}

/** A pair in the book, with its charts and its piece's title. */
export interface BookPairEntry {
  readonly pair: string;
  readonly piece: string;
  readonly title: string;
  readonly state: PairState;
  /** A question and answer gets the home mark over its answer's last note (d362). */
  readonly kind: PairKind;
  readonly turn: TurnCharts;
}

export interface PhraseBookHandlers {
  /** A pair was played (to its end, or left midway): its judge events, kept as practice of the piece's bars. */
  played(events: readonly JudgeEvent[], turn: TurnCharts, firstTry: number): void;
  /** A taught tune was pressed on the open pages `at`: the piano opens on it. */
  tune(piece: string, at: number): void;
  /** The book is closed. */
  ended(): void;
}

/**
 * The phrase book opened from the backpack (ft_1_22.AC13, the sketch the maintainer chose): two pages over the scene, the
 * heard pairs on the left under a blue ring, mine on the right under a gold coin, by piece, each a one-line staff in the
 * visitor's violet and the student's blue. Before them the tunes the characters taught (AC18), each its teacher's face, its
 * title and how it begins, with an open music book: pressed, the piano opens on it. A pair pressed is played whole by the student in Wait mode on the big staff
 * (question and answer, the two colours kept as a reading guide); the count of notes right first try follows (d312), then
 * the book again. The arrow keys, or a press on a page's lower outer corner, turn the pages; Esc closes the book, or leaves
 * a pair being played with what was played kept.
 */
export class PhraseBookView {
  private readonly spreads: BookSpread[];
  private spread = 0;
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  private readonly staves: ExchangeStaff[] = [];
  /** Where each pair of the open spread lies on the screen, for a press. */
  private hits: { pair: string; rect: Rect; /** Its title, off the notes, where it has one. */ head?: Rect }[] = [];
  private turnHits: { step: -1 | 1; rect: Rect }[] = [];
  private playing: BookPairEntry | null = null;
  private controller: PracticeController | null = null;
  private played: Pick<PlayState, 'noteProgress' | 'awaiting' | 'retried'> | null = null;
  private heard: JudgeEvent[] = [];
  private firstTry = 0;
  private fact: string | null = null;
  private timer: Phaser.Time.TimerEvent | null = null;
  private done = false;
  private readonly byId: Map<string, BookPairEntry>;
  private readonly tunes: Map<string, BookTuneEntry>;

  constructor(
    private readonly scene: Phaser.Scene,
    private layer: Phaser.GameObjects.Container,
    private readonly input: {
      readonly entries: readonly BookPairEntry[];
      readonly tunes: readonly BookTuneEntry[];
      /** The pages it opens at; the first by default. */
      readonly at?: number;
      /** The book's area on the screen, in screen pixels. */
      readonly area: Rect;
      /** A staff of `chart` fitted into `rect` on a page, its lines the best of `perLine` bars, or the big staff under the scene when no rect is given. */
      readonly staff: (chart: Chart, rect?: Rect, perLine?: readonly number[]) => ExchangeStaff;
      readonly devices: { readonly keyboard: KeyboardInput; readonly naming?: NoteNaming };
      readonly place: { readonly area: { readonly w: number; readonly h: number } };
      readonly door?: Rect;
      /** Pairs to a page; at the scene's size by default. */
      readonly perPage?: number;
    },
    private readonly handlers: PhraseBookHandlers,
  ) {
    this.byId = new Map(input.entries.map((e) => [e.pair, e]));
    this.tunes = new Map(input.tunes.map((e) => [e.id, e]));
    const rows = Math.max(1, Math.floor(2 * (input.area.h - 2 * this.margin() - HEAD_H * this.zoom()) / (ROW_H * this.zoom())) / 2);
    this.spreads = wholeBook(
      input.tunes.map((e) => ({ pair: e.id, piece: e.id, state: e.state, rows: rowsOf(e.start), head: TUNE_HEAD })),
      input.entries.map((e) => ({ ...e, rows: pairLines(e.turn).rows })), input.perPage ?? rows,
    );
    this.spread = Math.max(0, Math.min(input.at ?? 0, this.spreads.length - 1));
    this.draw();
  }

  /** What the book shows now, for the tests. */
  get view(): { spread: number; spreads: number; heard: string[]; mine: string[]; playing: string | null; fact: string | null } {
    const s = this.spreads[this.spread]!;
    return {
      spread: this.spread, spreads: this.spreads.length,
      heard: s.heard.flatMap((g) => g.pairs), mine: s.mine.flatMap((g) => g.pairs),
      playing: this.playing?.pair ?? null, fact: this.fact,
    };
  }

  /** The chart the student plays now, for the self-playing demo; null in the book. */
  get phrase(): Chart | null {
    return this.playing && this.fact === null ? this.playing.turn.staff : null;
  }

  /** Keys while it is open: Esc closes (or leaves the pair), the arrows turn the pages; Tab never reaches the buttons under it. */
  key(e: KeyboardEvent): boolean {
    if (this.done) return false;
    if (e.key === 'Escape') this.back();
    else if (!this.playing && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) this.turn(e.key === 'ArrowRight' ? 1 : -1);
    else if (e.key !== 'Tab') return false;
    return true;
  }

  /** A press at a screen point: a pair opens it, a page's corner turns. */
  pressAt(x: number, y: number): void {
    if (this.playing) return;
    const inside = (r: Rect) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    // the corner first: on a full page it lies over the last tune or pair
    const turn = this.turnHits.find((h) => inside(h.rect));
    if (turn) return this.turn(turn.step);
    const pair = this.hits.find((h) => inside(h.rect));
    if (pair) this.open(pair.pair);
  }

  /** Whether a pair is being played now, its count not yet shown. */
  get listening(): boolean {
    return this.playing !== null && this.fact === null;
  }

  /** What can be pressed on the open pages, with its place in layout cells and all of what a press on it may hit: the tunes and pairs as they stand, then the corners. */
  places(): { name: string; rect: { x: number; y: number; width: number; height: number }; hit: { x: number; y: number; width: number; height: number }; press: () => void; point: (on: boolean) => void }[] {
    if (this.playing) return [];
    const all = [...this.hits.map(({ pair, rect, head }) => ({ name: pair, rect: head ?? rect, hit: rect, press: () => this.open(pair) })), ...this.turnHits.map(({ step, rect }) => ({ name: `page ${step}`, rect, hit: rect, press: () => this.turn(step) }))];
    const inCells = ({ x, y, w, h }: Rect) => { const from = this.cell(x, y), to = this.cell(x + w, y + h); return { ...from, width: to.x - from.x, height: to.y - from.y }; };
    return all.map(({ name, rect, hit, press }) => ({ name, rect: inCells(rect), hit: inCells(hit), press, point: (on) => this.ringOn(on ? inCells(rect) : null) }));
  }

  private ring: Phaser.GameObjects.Graphics | null = null;
  /** The ring on the thing the pointer or a note of the piano points at. */
  private ringOn(at: { x: number; y: number; width: number; height: number } | null): void {
    this.ring?.destroy();
    this.ring = null;
    if (!at || this.done) return;
    this.ring = this.add(this.scene.add.graphics().lineStyle(2, GOLD, 1).strokeRect(at.x, at.y, at.width, at.height).setName('bookRing'));
    // under the marks over the notes, which may reach out of a paper's top
    this.layer.moveTo(this.ring, 0);
  }

  /** Opens a pair to play, or a taught tune at the piano (a press on it; the tests call it directly). */
  open(pair: string): void {
    const tune = this.tunes.get(pair);
    if (tune && !this.playing && !this.done) return this.handlers.tune(tune.piece, this.spread);
    const entry = this.byId.get(pair);
    if (!entry || this.playing || this.done) return;
    this.playing = entry;
    this.listen(entry);
  }

  /** The corner door or Back: as Esc, it leaves a pair being played (what was played kept), else closes the book. */
  back(): void {
    if (this.playing) this.leavePair();
    else this.close();
  }

  /** As the exchange and the other views over a screen name it. */
  leave(): void {
    this.back();
  }

  /** Closes the book. */
  close(): void {
    if (this.done) return;
    this.stop();
    this.handlers.ended();
  }

  /** The scene closes under it: stop listening, with nothing more kept. */
  stop(): void {
    this.done = true;
    this.halt();
    this.clear();
  }

  redrawIn(layer: Phaser.GameObjects.Container): void {
    this.layer = layer;
    this.draw();
  }

  clear(): void {
    this.objects.forEach((o) => o.destroy());
    this.objects.length = 0;
    this.staves.forEach((s) => s.view.destroy());
    this.staves.length = 0;
    this.under?.destroy();
    this.under = null;
  }

  private zoom(): number {
    return Math.max(0.5, this.input.area.w / 1920);
  }

  private margin(): number {
    return Math.round(40 * this.zoom());
  }

  private turn(step: -1 | 1): void {
    const next = this.spread + step;
    if (next < 0 || next >= this.spreads.length) return;
    this.spread = next;
    this.draw();
  }

  private halt(): void {
    this.timer?.remove();
    this.timer = null;
    this.controller?.dispose();
    this.controller = null;
    tellAwaited(this.scene, null);
  }

  /** The student plays the pair whole: Learn's Wait judge on the pair's staff, question and answer. */
  private listen(entry: BookPairEntry): void {
    const { turn } = entry;
    this.heard = [];
    this.firstTry = 0;
    this.fact = null;
    this.played = null;
    const notesRead = notesReadInto(this.scene, undefined, barReader(() => contextOf(this.scene).profiles.profile.practice, turn.piece, turn.staff, (bar) => bar + turn.answerInPiece.first - turn.answerBars.from));
    const mark = phraseMark('book');
    this.controller = new PracticeController(turn.staff, this.input.devices.keyboard, {
      onChange: (state) => {
        this.played = state;
        tellAwaited(this.scene, awaitedStep(turn.staff, state, mark), turn.staff);
        this.showPlayed();
      },
      onJudged: (event: NoteJudged, state) => {
        if (event.verdict === 'wrong') return this.showWrongKey(event.midi, state.awaiting);
        if (event.firstTry) this.firstTry += 1;
        this.staves[0]?.view.setPlayed(null);
      },
      onCompleted: () => {
        const notes = this.played?.noteProgress.length ?? 0;
        this.keep();
        this.halt();
        this.fact = rightMark(this.firstTry, notes);
        this.draw();
        this.timer = this.scene.time.delayedCall(FACT_MS, () => {
          this.timer = null;
          if (this.done) return;
          this.playing = null;
          this.fact = null;
          this.draw();
        });
      },
      onEvents: (events) => {
        this.heard.push(...events);
        notesRead(events);
        const log = contextOf(this.scene)?.timingLog;
        if (log) for (const event of events) log.judged(event);
      },
    });
    tellAwaited(this.scene, awaitedStep(turn.staff, this.controller.getState(), mark), turn.staff);
    this.draw();
  }

  /** What was played of the pair is practice (ft_1_22.AC13), kept once. */
  private keep(): void {
    if (this.playing && this.heard.length > 0) this.handlers.played(this.heard, this.playing.turn, this.firstTry);
    this.heard = [];
  }

  /** Esc while a pair is played: what was played is kept, and the book opens again. */
  private leavePair(): void {
    if (this.fact === null) this.keep();
    this.halt();
    this.playing = null;
    this.fact = null;
    this.draw();
  }

  private showPlayed(): void {
    const staff = this.staves[0];
    if (!staff || !this.played) return;
    staff.view.applyProgress(this.played.noteProgress, this.played.awaiting, this.played.retried ?? []);
  }

  private showWrongKey(midi: number, awaiting: readonly number[]): void {
    const staff = this.staves[0];
    if (!staff || !this.playing) return;
    const mark = playedMark(staff.layout, this.playing.turn.staff, awaiting, midi);
    staff.view.setPlayed(mark, mark ? noteLabel(mark.spelling, this.input.devices.naming ?? 'B') : '');
  }

  private add<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.layer.add(object);
    this.objects.push(object);
    return object;
  }

  /**
   * The book's paper and titles: under the staves, which the scene draws at its own depth, so in a container of the layer's
   * place and scale at that depth, made after the scene's picture and before the staves.
   */
  private under: Phaser.GameObjects.Container | null = null;
  private addUnder<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.under ??= this.scene.add.container(this.layer.x, this.layer.y).setScale(this.layer.scaleX || 1);
    this.under.add(object);
    return object;
  }

  /** A point in screen pixels as the layer's cells. */
  private cell(x: number, y: number): { x: number; y: number } {
    const scale = this.layer.scaleX || 1;
    return { x: Math.round((x - this.layer.x) / scale), y: Math.round((y - this.layer.y) / scale) };
  }

  private inks(turn: TurnCharts): Map<number, number> {
    const inks = new Map<number, number>();
    for (const i of turn.questionOnStaff) inks.set(i, VISITOR_INK);
    for (const i of turn.answerOnStaff) inks.set(i, STUDENT_INK);
    return inks;
  }

  private draw(): void {
    this.clear();
    if (this.done) return;
    const pointer = this.scene.input.activePointer;
    const catcher = overlayCatcher(this.scene, (o) => this.add(o), this.input.place.area, this.input.door, () => this.pressAt(pointer.x, pointer.y));
    if (this.playing) return this.drawPlaying(this.playing);
    this.drawBook();
    // what a press would open is lit under the pointer (d286)
    const light = () => this.ringOn(this.places().find(({ hit: r }) => { const at = this.cell(pointer.x, pointer.y); return at.x >= r.x && at.x < r.x + r.width && at.y >= r.y && at.y < r.y + r.height; })?.rect ?? null);
    catcher.on('pointermove', light).on('pointerdown', light).on('pointerout', () => this.ringOn(null));
  }

  /** The pair being played on the big staff under the scene, and its count once played. */
  private drawPlaying(entry: BookPairEntry): void {
    const staff = this.input.staff(entry.turn.staff);
    this.staves.push(staff);
    staff.view.setInks(this.inks(entry.turn));
    markStandIns(staff.view, [{ chart: entry.turn.staff }]);
    this.drawParts(staff, entry.turn);
    if (entry.kind === 'question-answer') this.drawHome(staff, entry.turn);
    this.showPlayed();
    if (this.fact === null) return;
    const chip = markChipBitmap(this.fact);
    const at = this.cell(staff.area.x + staff.area.w / 2, staff.area.y);
    this.add(new PixelImage(this.scene, at.x - Math.floor(chip.width / 2), at.y - chip.height - 3, chip).setName('bookFact'));
  }

  /** Whose part it is by shape as well as by colour: a violet diamond over the question's first note, a blue disc over the answer's. */
  private drawParts(staff: ExchangeStaff, turn: TurnCharts): void {
    const parts = [{ first: turn.questionOnStaff[0], mark: questionMark(), name: 'bookQuestion' }, { first: turn.answerOnStaff[0], mark: answerMark(), name: 'bookAnswer' }];
    for (const { first, mark, name } of parts) this.drawOver(staff, first, mark, name);
  }

  /** The sign that a pair is there to be played, a wooden button at the end of its paper (`rect`), as the game's own play buttons look. */
  private drawPlayMark(rect: Rect): void {
    const mark = pairButton(), scale = this.layer.scaleX || 1, end = this.cell(rect.x + rect.w, rect.y);
    this.addUnder(new PixelImage(this.scene, end.x + 1, end.y + Math.round((rect.h / scale - mark.height) / 2), mark).setName('bookPairPlay'));
  }

  /** `mark` over the staff at a note, clear of a head or a stem that stands higher than the staff. */
  private drawOver(staff: ExchangeStaff, note: number | undefined, mark: Bitmap, name: string): void {
    const glyph = note === undefined ? undefined : staff.layout.notes.find((n) => n.index === note);
    if (!glyph) return;
    // above the system's top staff, whichever hand has the note
    const { staffSpace, systems, notes } = staff.layout;
    const tops = notes.filter((n) => n.system === glyph.system && Math.abs(n.column - glyph.column) < 3 * staffSpace).flatMap((n) => [n.y - n.headRy, ...(n.stem ? [n.stem.y1, n.stem.y2] : [])]);
    const top = Math.min(systems[glyph.system]!.topLineY - staffSpace / 2, ...tops) - staffSpace / 2;
    const at = this.cell(staff.view.origin.x + glyph.column, staff.view.origin.y + top);
    this.add(new PixelImage(this.scene, at.x - Math.floor(mark.width / 2), at.y - mark.height, mark).setName(name));
  }

  /** The home mark over the note where the answer lands home (d362; TODO(painter) in ft_1_22). */
  private drawHome(staff: ExchangeStaff, turn: TurnCharts): void {
    this.drawOver(staff, turn.answerOnStaff.at(-1), homeMark(), 'bookHome');
  }

  /** A taught tune on a page from `y`: its teacher's face, its title, the open music book of a press that opens the piano, and its first line. Gives its height. */
  private drawTune(tune: BookTuneEntry, x: number, y: number, w: number): number {
    const z = this.zoom(), head = TUNE_HEAD * ROW_H * z, scale = this.layer.scaleX || 1, cells = Math.floor(head / scale) - 2;
    const at = this.cell(x + 20 * z, y), end = this.cell(x + w - 20 * z, y);
    const face = tune.face(cells * ART_DETAIL), book = learnBook();
    if (face) this.addUnder(new PixelImage(this.scene, at.x, at.y + 1, face).setScale(1 / ART_DETAIL).setName('bookFace'));
    const left = at.x + cells + 3, shown = end.x - book.width / ART_DETAIL, right = shown - this.drawFriends(tune.friends, shown - 2, at.y, cells);
    // two lines at most beside the face
    const width = (text: string) => measure(drawnText(text)), room = right - left - 3;
    const [first = '', ...rest] = wrapToWidth(tune.title, room, width);
    const words = [first, ...(rest.length > 0 ? [clipToWidth(rest.join(' '), room, width)] : [])].join('\n');
    const title = this.addUnder(new PixelText(this.scene, left, at.y, words, { color: C.ink }).setName('bookTitle'));
    title.setY(at.y + Math.max(1, Math.round((cells + 2 - title.height) / 2)));
    this.addUnder(new PixelImage(this.scene, shown, at.y + Math.round((cells + 2 - book.height / ART_DETAIL) / 2), book).setScale(1 / ART_DETAIL).setName('bookPlay'));
    const rect = { x: x + 10 * z, y: y + head, w: w - 20 * z, h: rowsOf(tune.start) * ROW_H * z };
    this.staves.push(this.input.staff(tune.start, rect));
    this.hits.push({ pair: tune.id, rect: { x: rect.x, y, w: rect.w, h: head + rect.h }, head: { x: rect.x, y, w: rect.w, h: head } });
    return head + rect.h;
  }

  /** The small faces of those who have the tune from the student, right-aligned at `end`, closer together the more they are; the one who waits for it pale. Gives the width they take. */
  private drawFriends(friends: BookTuneEntry['friends'], end: number, top: number, cells: number): number {
    if (friends.length === 0) return 0;
    const side = Math.round(cells * FRIEND_SIDE), step = Math.min(side + 1, Math.floor((FRIENDS_ROOM - side) / Math.max(1, friends.length - 1)));
    const width = side + step * (friends.length - 1);
    friends.forEach(({ waits, face }, i) => {
      const art = face(side * ART_DETAIL);
      if (art) this.addUnder(new PixelImage(this.scene, end - width + i * step, top + cells + 1 - side, art).setScale(1 / ART_DETAIL).setAlpha(waits ? 0.4 : 1).setName(waits ? 'bookWaits' : 'bookFriend'));
    });
    return width + 2;
  }

  /** The open spread: two pages, the heard pairs left under a blue ring, mine right under a gold coin. */
  private drawBook(): void {
    const { area } = this.input;
    const z = this.zoom();
    const m = this.margin();
    const scale = this.layer.scaleX || 1;
    const g = this.addUnder(this.scene.add.graphics().setName('phraseBook'));
    const box = (x: number, y: number, w: number, h: number, colour: number) => {
      const a = this.cell(x, y), b = this.cell(x + w, y + h);
      g.fillStyle(colour, 1).fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    };
    box(area.x, area.y, area.w, area.h, COVER);
    const pageW = (area.w - 3 * m) / 2;
    const pages = [{ x: area.x + m, state: 'heard' as const }, { x: area.x + 2 * m + pageW, state: 'mine' as const }];
    this.hits = [];
    this.turnHits = [];
    const spread = this.spreads[this.spread]!;
    for (const page of pages) {
      box(page.x, area.y + m, pageW, area.h - 2 * m, PAPER);
      // the page's mark: a blue ring for heard, a gold coin for mine
      const r = Math.max(4, Math.round(16 * z / scale));
      const c = this.cell(page.x + 40 * z, area.y + m);
      if (page.state === 'heard') g.fillStyle(PAPER, 1).fillCircle(c.x, c.y, r).lineStyle(Math.max(1, 4 * z / scale), STUDENT_INK, 1).strokeCircle(c.x, c.y, r);
      else g.fillStyle(GOLD, 1).fillCircle(c.x, c.y, r).lineStyle(Math.max(1, 3 * z / scale), GOLD_EDGE, 1).strokeCircle(c.x, c.y, r);
      let y = area.y + m + HEAD_H * z;
      const groups = page.state === 'heard' ? spread.heard : spread.mine;
      if (groups.length === 0) {
        // an empty page shows a faint empty staff, so it reads as waiting, not broken (the ergonomics review)
        const a = this.cell(page.x + 30 * z, y + 40 * z), b = this.cell(page.x + pageW - 30 * z, y);
        g.lineStyle(Math.max(1, 2 * z / scale), INK_FAINT, 1);
        for (let line = 0; line < 5; line++) g.lineBetween(a.x, a.y + line * 3 * z * 4 / scale, b.x, a.y + line * 3 * z * 4 / scale);
      }
      // the tunes of a page stand a little apart where it has the room, so a title is not read as the staff's above it
      const tall = groups.reduce((sum, { piece }) => { const tune = this.tunes.get(piece); return sum + (tune ? (TUNE_HEAD + rowsOf(tune.start)) * ROW_H * z : 0); }, 0);
      const gap = Math.max(0, Math.min(TUNE_GAP * z, (area.y + area.h - m - y - tall) / Math.max(1, groups.length - 1)));
      for (const group of groups) {
        const tune = this.tunes.get(group.pairs[0]!);
        if (tune) {
          y += this.drawTune(tune, page.x, y, pageW) + gap;
          continue;
        }
        const first = this.byId.get(group.pairs[0]!);
        const at = this.cell(page.x + 30 * z, y);
        this.addUnder(new PixelText(this.scene, at.x, at.y, first?.title ?? group.piece, { color: C.ink }).setName('bookTitle'));
        y += (ROW_H / 2) * z;
        for (const id of group.pairs) {
          const entry = this.byId.get(id);
          if (!entry) continue;
          const { rows, perLine } = pairLines(entry.turn);
          const rect = { x: page.x + 10 * z, y, w: pageW - 20 * z, h: rows * ROW_H * z }, paper = { ...rect, w: rect.w - PLAY_W * z };
          const staff = this.input.staff(entry.turn.staff, paper, perLine);
          staff.view.setInks(this.inks(entry.turn));
          this.staves.push(staff);
          this.hits.push({ pair: id, rect });
          this.drawParts(staff, entry.turn);
          this.drawPlayMark(paper);
          if (entry.kind === 'question-answer') this.drawHome(staff, entry.turn);
          y += rect.h;
        }
      }
    }
    // a page turns at its lower outer corner, drawn as a dog-ear where there is a page that way
    // big enough for a young student's press (the ergonomics review)
    const ear = 120 * z;
    const corners = [
      { step: -1 as const, x: pages[0]!.x, show: this.spread > 0 },
      { step: 1 as const, x: pages[1]!.x + pageW - ear, show: this.spread < this.spreads.length - 1 },
    ];
    for (const corner of corners) {
      if (!corner.show) continue;
      const top = area.y + area.h - m - ear;
      const a = this.cell(corner.x, top), b = this.cell(corner.x + ear, top + ear);
      const tip = corner.step === 1 ? [a.x, b.y, b.x, a.y, b.x, b.y] : [a.x, a.y, b.x, b.y, a.x, b.y];
      g.fillStyle(COVER, 0.35).fillTriangle(tip[0]!, tip[1]!, tip[2]!, tip[3]!, tip[4]!, tip[5]!);
      this.turnHits.push({ step: corner.step, rect: { x: corner.x, y: top, w: ear, h: ear } });
    }
  }
}
