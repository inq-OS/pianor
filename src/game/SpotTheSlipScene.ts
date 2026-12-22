import { tickToMs, type Chart } from '../core/chart';
import { sliceChart } from '../core/chart/section';
import type { NoteJudged } from '../core/judge';
import { handChart } from '../core/learn/plan';
import type { LearnProgress } from '../core/learn/progress';
import { SIDE_QUEST_RULES } from '../core/learn/sideQuests';
import { afterMissedPress, afterSlipRound, slipBarEnds, slipRowShown, slipStepNow, slipWon, START_SLIP, type SlipProgress, type SlipStep } from '../core/learn/slipProgress';
import { slipLit, slipRound, slipSteps, type SlipRound } from '../core/learn/slipQuest';
import { shownWithPiece } from '../core/learn/view';
import type { PlayedLine } from '../core/progression/playXp';
import { displayText } from '../core/text/language';
import { t } from '../core/text/strings';
import type { KeyboardInput } from '../io/keyboard';
import { dayString } from '../io/teacher/teacherDesk';
import { contextOf } from './context';
import { watchKeyBash } from './practice/bashDoor';
import { ListenAlong } from './practice/ListenAlong';
import { PlaySession, type WrongKey } from './practice/PlaySession';
import { startScene } from './scenes';
import { createBitmap } from './ui/pixel/bitmap';
import { ICONS } from './ui/pixel/iconArt';
import { C } from './ui/pixel/palette';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { SharpImage } from './ui/sharp/SharpImage';
import { slipFrame, slipMark, slipRow, type SlipMark } from './ui/sharp/slipShapes';

/** The count's line and the staff under it, in art pixels from the main area's top; the staff's sheet starts under it. */
const COUNT_Y = 4;
const STAFF_TOP = 20;
/** A bar's mark and a tick of the count, in art pixels; the mark's gap over the notes and how far a bar's press reaches past its staff (staff spaces). */
const MARK = 12;
const MARK_GAP = 0.5;
/** The sheet's torn edge at its top, in art pixels: nothing is drawn on it. */
const SHEET_EDGE = 3;
/** The frame round a bar to press is faint: the notes stay what is read. */
const FRAME_ALPHA = 0.35;
const TICK = 7;
const REACH = 3;
/** The round sounds once the screen has been seen, and again after a wrong press once its cross has (ms). */
const LISTEN_AFTER_MS = 700;
/** After a round any key brings the next one, once the count was seen (ms). */
const NEXT_AFTER_MS = 1500;

/** The keys while the student listens and looks: they sound, and nothing judges them. */
const NO_KEYS: KeyboardInput = {
  id: 'none',
  getStatus: () => ({ state: 'connected' }) as ReturnType<KeyboardInput['getStatus']>,
  onNote: () => () => undefined,
  onStatus: () => () => undefined,
  dispose: () => undefined,
};

/** Opened from a piece's Ear quest on the map; Back returns to `from`. */
export interface SpotTheSlipData {
  piece: string;
  from: 'pieceMap' | 'profile';
}

/**
 * The Ear quest, "spot the slip" (ft_1_68 rule 4): four bars of the piece sound with one note wrong while the staff stands as
 * written. The student presses the bar, sees the key that was heard, and plays the bar as written until every key is right. The
 * rules are in `core/learn/slipQuest.ts` and `slipProgress.ts`; this scene draws and forwards.
 */
export class SpotTheSlipScene extends PixelScene {
  /** A screen of the application layer (d338). */
  protected override sharpText = true;
  protected override autoPlayHere = true;

  private startData!: SpotTheSlipData;
  private piece!: Chart;
  private steps: SlipStep[] = [];
  private round!: SlipRound;
  private phase: 'find' | 'play' | 'over' = 'find';
  private session: PlaySession | null = null;
  private listenAlong: ListenAlong | null = null;
  /** The places pressed that did not hold the slip. */
  private missed = new Set<number>();
  /** The bars can be pressed: from the end of the first one heard, so a stray press while nothing was heard costs nothing. */
  private open = false;
  /** Runs out when the first bar was heard. */
  private firstBar: Phaser.Time.TimerEvent | null = null;
  /** The notes are lit as they sound: in the first steps, and after a wrong press. */
  private lit = false;
  /** This round's count shows from its end on: the row it made, and what it paid. */
  private ended: { row: number; xp: number; won: boolean } | null = null;
  /** The bar being played: its right keys this time through (one a moment), and the wrong ones, now and in all. */
  private line: { notes: number[]; ms: number[]; ticks: Set<number>; wrong: number; misses: number } = { notes: [], ms: [], ticks: new Set(), wrong: 0, misses: 0 };
  /** The bar is played again for a wrong key: a loop stands over it. */
  private again = false;
  private overAtMs = 0;
  private rounds = 0;

  constructor() {
    super('spotTheSlip');
  }

  init(data: SpotTheSlipData): void {
    this.startData = data;
  }

  override create(): void {
    const { pieces, keyboard } = contextOf(this);
    const piece = pieces.find(this.startData.piece)?.chart;
    this.steps = piece ? slipSteps(piece) : [];
    if (!piece || this.steps.length === 0) {
      this.leave();
      return;
    }
    this.piece = piece;
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    watchKeyBash(this, keyboard, () => this.leave());
    const unsubscribe = keyboard.onNote((event) => {
      if (event.kind !== 'on' || event.velocity === 0 || !this.scene.isActive()) return;
      if (this.phase === 'over' && performance.now() - this.overAtMs >= NEXT_AFTER_MS) this.next();
    });
    this.events.once('shutdown', () => {
      unsubscribe();
      this.listenAlong?.stop();
      this.listenAlong = null;
      this.session?.destroy();
      this.session = null;
    });
    this.newRound();
    super.create();
  }

  protected override back(): void {
    this.leave();
  }

  protected override clear(): void {
    this.session?.clearView();
  }

  private get progress(): SlipProgress {
    return contextOf(this).profiles.learnProgressOf(this.piece.id).ear ?? START_SLIP;
  }

  /** Keep where the quest stands, and the day it was won (ft_1_68 rule 1: a quest won stays won). */
  private keep(ear: SlipProgress): boolean {
    const { profiles } = contextOf(this);
    const kept = profiles.learnProgressOf(this.piece.id);
    const won = kept.quests?.ear === undefined && slipWon(this.steps, ear);
    const next: LearnProgress = { ...kept, ear, ...(won ? { quests: { ...kept.quests, ear: dayString(new Date()) } } : {}) };
    profiles.saveLearnProgress(this.piece.id, next).catch((error: unknown) => console.error('saveLearnProgress failed', error));
    return won;
  }

  private newRound(): void {
    const { progress } = this;
    const step = slipStepNow(this.steps, progress);
    this.rounds += 1;
    this.round = slipRound(this.piece, step, `${Date.now().toString(36)}-${this.rounds}`, progress.last)!;
    this.phase = 'find';
    this.missed = new Set();
    this.ended = null;
    this.lit = slipLit(this.steps, step);
    this.open = false;
    const { written, hand } = this.round;
    this.show({ chart: handChart(written, hand), keyboard: NO_KEYS, callbacks: { onJudged: () => undefined, onCompleted: () => undefined } });
    this.time.delayedCall(LISTEN_AFTER_MS, () => { if (this.phase === 'find' && !this.listenAlong?.isPlaying) this.listen(); });
  }

  /** The staff of the round, the hand that does not sound resting grey on its own. */
  private show(options: ConstructorParameters<typeof PlaySession>[1]): void {
    const { written, hand } = this.round;
    this.session?.destroy();
    const resting = hand ? written.tracks.filter((track) => track.role === 'play' && track.hand !== hand).map((track) => track.id) : [];
    this.session = new PlaySession(this, { hints: { noteNames: false, fingers: false }, ...(resting.length > 0 ? { restingTracks: resting } : {}), ...options });
  }

  /** The four bars with their wrong note, from the first; again as often as it is asked. */
  private listen(): void {
    const { piano, clock } = contextOf(this).audio;
    this.listenAlong ??= new ListenAlong(piano, clock);
    this.listenAlong.start(this.round.heard, 100, () => {
      // a hidden tab stops the timer below, not the sound
      this.openBars();
      this.stopListening();
    });
    const { heard, places } = this.round;
    this.firstBar?.remove();
    this.firstBar = this.open ? null : this.time.delayedCall(tickToMs(heard.tempoMap, heard.bars[places[0]!.to]!.endTick, heard.ppq), () => this.openBars());
    this.redraw();
  }

  private stopListening(): void {
    this.listenAlong?.stop();
    this.firstBar?.remove();
    this.firstBar = null;
    if (this.phase === 'find') this.redraw();
  }

  /** The bars take a press from here on: each gets its frame and its mark. */
  private openBars(): void {
    if (this.open || this.phase !== 'find') return;
    this.open = true;
    this.redraw();
  }

  override update(): void {
    const lit = this.phase === 'find' && this.lit ? this.listenAlong?.changed() : undefined;
    if (lit) this.session?.staffView?.setCursor(lit.length > 0 ? lit.map((i) => this.round.lights[i]!) : null);
  }

  /** A press on a place (rule 4): the first one decides whether the round counts, a wrong one lets the bars sound again, lit. */
  private press(place: number): void {
    if (this.phase !== 'find' || !this.open || this.missed.has(place)) return;
    this.listenAlong?.stop();
    if (place === this.round.place) {
      this.startBar();
      return;
    }
    if (this.missed.size === 0) this.keep(afterMissedPress(this.progress));
    this.missed.add(place);
    this.lit = true;
    this.redraw();
    this.time.delayedCall(LISTEN_AFTER_MS, () => { if (this.phase === 'find' && !this.listenAlong?.isPlaying) this.listen(); });
  }

  /** The bar found, to play as written, the other three dim, with the key that was heard beside its note. */
  private startBar(): void {
    const { written, hand, places, place } = this.round;
    const { from, to } = places[place]!;
    const { chart, faint, offset } = shownWithPiece(written, { firstBar: from, lastBar: to, ...(hand ? { hand } : {}) });
    this.phase = 'play';
    this.again = false;
    this.line = { notes: [], ms: [], ticks: new Set(), wrong: 0, misses: 0 };
    this.show({
      chart: handChart(sliceChart(written, from, to), hand),
      // the four bars stay as they lay while the bar was looked for
      section: { whole: handChart(written, hand), first: 0 },
      shown: { chart, faint, offset, look: 'dim' },
      wrongKey: this.heardKey(chart),
      keyboard: contextOf(this).keyboard,
      answers: (answers) => void contextOf(this).profiles.keepAnswers(answers, false),
      awaitedKeys: (step) => contextOf(this).awaited?.(step),
      callbacks: {
        onJudged: (event, state) => {
          this.session?.feedback(event, state);
          this.judged(event);
        },
        onCompleted: () => this.barDone(),
      },
    });
    this.session?.breatheCursor(true);
    this.redraw();
  }

  /** The key heard in place of the slip's note, by that note's place in `chart`. */
  private heardKey(chart: Chart): WrongKey {
    const { written, note, midi } = this.round;
    const slip = written.notes[note]!;
    return { midi, awaiting: [chart.notes.findIndex((n) => n.track === slip.track && n.tick === slip.tick)] };
  }

  private judged(event: NoteJudged): void {
    const { line, session } = this;
    if (event.verdict !== 'correct') {
      line.wrong += 1;
      line.misses += 1;
      return;
    }
    const note = session!.chart.notes[event.noteIndex]!;
    // a chord is one moment to read and pay for
    if (!line.ticks.has(note.tick)) {
      line.ticks.add(note.tick);
      line.notes.push(note.midi);
      line.ms.push(event.timeMs);
    }
    // the key that was heard stays until its own note is played as written
    const { written, places, place, note: slip } = this.round;
    if (note.tick + written.bars[places[place]!.from]!.startTick < written.notes[slip]!.tick) session!.showWrongKey(this.heardKey(shownWithPiece(written, { firstBar: places[place]!.from, lastBar: places[place]!.to }).chart));
  }

  /** The bar's last key: with a wrong one on the way the same bar again, else the round is over. */
  private barDone(): void {
    if (slipBarEnds(this.line.wrong)) {
      this.finish();
      return;
    }
    this.again = true;
    this.line = { ...this.line, notes: [], ms: [], ticks: new Set(), wrong: 0 };
    this.redraw();
    // at once, so the first key of a quick student is heard; not inside the judge's own call
    this.time.delayedCall(0, () => { if (this.phase === 'play') this.session?.restart(); });
  }

  /** The bar came out with every key right: the round is counted, kept and paid. */
  private finish(): void {
    const { round, line } = this;
    const { progress } = this, found = this.missed.size === 0;
    const row = slipRowShown(progress, found);
    const won = this.keep(afterSlipRound(progress, round.step, found, round.slip));
    const played: PlayedLine = { notes: line.notes, ms: line.ms, misses: line.misses };
    const xp = this.linePay()(`slip:${this.piece.id}:${round.bars.from + round.places[round.place]!.from}`, played);
    this.phase = 'over';
    this.again = false;
    this.overAtMs = performance.now();
    this.session?.stop();
    this.ended = { row, xp, won };
    this.redraw();
  }

  /** The next round; after the one that won the quest, back to the map and its gold seal. */
  private next(): void {
    if (this.ended?.won) {
      this.leave();
      return;
    }
    this.newRound();
    this.redraw();
  }

  protected draw(): void {
    this.sky();
    if (!this.session) return;
    this.drawCount();
    const { scale } = this.px;
    const { staffGap, noteNaming, barNumberSettings, durationHelp, chordLabels, staffSettings } = contextOf(this).profiles;
    const top = this.mainTop + STAFF_TOP * scale;
    // all four bars in view: the student compares them
    this.session.drawStaff({ top, width: this.scale.width, height: Math.max(1, (this.mainRows - STAFF_TOP - 2) * scale) }, { staffSettings: { ...staffSettings, lines: 'all' }, staffGap, noteNaming, barNumberSettings, durationHelp, chordLabels });
    if (this.phase === 'find') this.session.staffView?.setCursor(null);
    this.listenAlong?.relight();
    const marks = this.overStaff().setName('slipMarks');
    this.round.places.forEach((_, place) => this.drawPlace(place, marks));
  }

  /** The step of the piece's steps, the row toward it, and after a round its XP. */
  private drawCount(): void {
    const { width } = this.px;
    const n = this.steps.indexOf(this.round.step) + 1;
    const step = this.markLine(width / 2 - 24, COUNT_Y, [TOOL_ICONS.steps, displayText(t('sight.count', { n, of: this.steps.length }))], C.white);
    const row = slipRow(this.ended?.row ?? this.progress.row, SIDE_QUEST_RULES.slipRow, TICK);
    const x = step.x + step.width + 6;
    this.root.add(new SharpImage(this, x, COUNT_Y, row, new Map(), this.root.scaleX).setName('slipRow'));
    // a bar is worth less than a point: what it paid shows when a whole one moved on
    if (this.ended && this.ended.xp > 0) this.markLine(x + row.width + 24, COUNT_Y, [displayText(t('sight.xp', { xp: this.ended.xp }))], C.white);
  }

  /** What stands over a place, and the press on it while the bar is looked for. */
  private drawPlace(place: number, layer: Phaser.GameObjects.Container): void {
    const box = this.placeBox(place);
    if (!box) return;
    const here = place === this.round.place && this.phase !== 'find';
    const asked = this.phase === 'find' && this.open && !this.missed.has(place);
    const mark: SlipMark | null = here ? (this.again ? 'again' : 'tick') : this.missed.has(place) ? 'cross' : asked ? 'ask' : null;
    if (asked) {
      layer.add(new SharpImage(this, box.x + 1, box.y, slipFrame(box.w - 2, box.h), new Map(), this.root.scaleX).setAlpha(FRAME_ALPHA).setName(`slipFrame:${place}`));
      const label = t('slip.bar', { n: place + 1 });
      this.button({ x: box.x + box.w / 2, y: box.y + box.h / 2, label, tooltip: label, width: box.w, height: box.h, picture: createBitmap(Math.ceil(box.w), Math.ceil(box.h)), onClick: () => this.press(place) });
    }
    if (mark) layer.add(new SharpImage(this, box.x + (box.w - MARK) / 2, box.markY, slipMark(mark, MARK), new Map(), this.root.scaleX).setName(`slipMark:${place}:${mark}`));
  }

  /** A place on the screen, in art pixels: its bars from over the staff to under it, and the top of its mark, over the notes there. */
  private placeBox(place: number): { x: number; y: number; w: number; h: number; markY: number } | null {
    const layout = this.session?.layout;
    if (!layout) return null;
    const { from, to } = this.round.places[place]!;
    const bars = layout.bars.filter((b) => b.index >= from && b.index <= to);
    // a pick-up that ends a line stands apart from its bar: the bar is the one to press
    const { system } = bars.at(-1)!;
    const own = bars.filter((b) => b.system === system);
    const { topLineY, bottomLineY } = layout.systems[system]!;
    const { scale } = this.px, reach = REACH * layout.staffSpace;
    const left = Math.min(...own.map((b) => b.x)), right = Math.max(...own.map((b) => b.x + b.width));
    const middle = (left + right) / 2, near = (MARK * scale) / 2 + layout.staffSpace;
    const under = layout.notes.filter((n) => n.system === system && Math.abs(n.x - middle) < near).flatMap((n) => [n.y - layout.staffSpace / 2, ...(n.stem ? [n.stem.y1, n.stem.y2] : [])]);
    const markY = Math.max(STAFF_TOP + SHEET_EDGE, STAFF_TOP + (Math.min(topLineY, ...under) - MARK_GAP * layout.staffSpace) / scale - MARK);
    const y = Math.min(markY, Math.max(STAFF_TOP + SHEET_EDGE, STAFF_TOP + (topLineY - reach) / scale));
    return { x: left / scale, y, w: (right - left) / scale, h: STAFF_TOP + (bottomLineY + reach) / scale - y, markY };
  }

  protected override stripActions(): ToolbarItem[] {
    const listening = this.listenAlong?.isPlaying === true;
    const listen: ToolbarItem = {
      label: displayText(t(listening ? 'slip.stop' : 'slip.listen')), icon: listening ? TOOL_ICONS.stop : ICONS.ear, iconOnly: true, tooltip: t(listening ? 'slip.stop' : 'slip.listen'),
      disabled: this.phase !== 'find', main: this.phase === 'find', onClick: () => (listening ? this.stopListening() : this.listen()),
    };
    const next: ToolbarItem = { label: displayText(t('slip.next')), icon: TOOL_ICONS.skip, iconOnly: true, tooltip: t('slip.next'), disabled: this.phase !== 'over', main: this.phase !== 'find', onClick: () => this.next() };
    return this.phase === 'find' ? [next, listen] : [listen, next];
  }

  private leave(): void {
    startScene(this, this.startData.from);
  }
}
