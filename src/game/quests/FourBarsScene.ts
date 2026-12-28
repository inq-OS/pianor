import type { Chart } from '../../core/chart';
import { sliceChart } from '../../core/chart/section';
import type { NoteJudged } from '../../core/judge';
import type { Bars } from '../../core/learn/fourBars';
import { DEFAULT_DURATION_HELP } from '../../core/layout/durationHelp';
import { handChart } from '../../core/learn/plan';
import type { LearnProgress } from '../../core/learn/progress';
import { barEnds, rowShown, rowWon, stepNow, type RowProgress } from '../../core/learn/rowQuest';
import { shownWithPiece } from '../../core/learn/view';
import type { PlayedLine } from '../../core/progression/playXp';
import { displayText } from '../../core/text/language';
import { t, type StringKey } from '../../core/text/strings';
import type { KeyboardInput } from '../../io/keyboard';
import { dayString } from '../../io/teacher/teacherDesk';
import { contextOf } from '../context';
import { exampleSpeedItem } from '../exampleSpeed';
import { watchKeyBash } from '../practice/bashDoor';
import { ListenAlong } from '../practice/ListenAlong';
import { PlaySession, type WrongKey } from '../practice/PlaySession';
import { startScene } from '../scenes';
import { ICONS } from '../ui/pixel/iconArt';
import { C } from '../ui/pixel/palette';
import { PixelScene, type MarkPart, type ToolbarItem } from '../ui/pixel/PixelScene';
import { TOOL_ICONS } from '../ui/pixel/toolArt';
import { SharpImage } from '../ui/sharp/SharpImage';
import { slipRow } from '../ui/sharp/slipShapes';

/** The count's line and the staff under it, in art pixels from the main area's top; the staff's sheet starts under it. */
const COUNT_Y = 4;
export const STAFF_TOP = 20;
/** The sheet's torn edge at its top, in art pixels: nothing is drawn on it. */
export const SHEET_EDGE = 3;
/** A mark over the staff and a tick of the count, in art pixels; the mark's gap over the notes and how far a bar's box reaches past its staff (staff spaces). */
export const MARK = 12;
const MARK_GAP = 0.5;
const REACH = 3;
const TICK = 7;
/** The round sounds once the screen has been seen, and again after a wrong answer once its mark has (ms). */
export const LISTEN_AFTER_MS = 700;
/** After a round any key brings the next one, once the count was seen (ms). */
const NEXT_AFTER_MS = 1500;

/** The keys while the student listens and looks: they sound, and nothing judges them. */
export const NO_KEYS: KeyboardInput = {
  id: 'none',
  getStatus: () => ({ state: 'connected' }) as ReturnType<KeyboardInput['getStatus']>,
  onNote: () => () => undefined,
  onStatus: () => () => undefined,
  dispose: () => undefined,
};

/** Opened from a piece's side quest on the map; Back returns to `from`. */
export interface QuestSceneData {
  piece: string;
  from: 'pieceMap' | 'profile';
}

/** What every round of four bars has: its bars as written on the staff, what sounds, and which bars of it are played at the end. */
export interface FourBarsRound<S extends string> {
  readonly step: S;
  readonly bars: Bars;
  readonly written: Chart;
  /** The hand played alone; absent: every hand of `written`. */
  readonly hand?: 'RH' | 'LH';
}

/** What tells one quest from another: where its progress is kept, its strip's words, its pay's name. */
export interface QuestKind {
  readonly id: 'ear' | 'mend';
  readonly pay: string;
  readonly listen: StringKey;
  /** Counted rounds in a row that clear a step, read each time: a tunable. */
  readonly need: () => number;
}

/** A place on the screen, in art pixels. */
export interface PlaceBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** The top of a mark that stands over it, clear of its notes. */
  readonly markY: number;
}

/**
 * A side quest that plays four bars of a piece (ft_1_68 rules 4 and 6). A round: the bars sound; the student finds what is wrong
 * or missing (`find`, each quest's own); then plays the bars it was in as written until every key is right (`play`); then the
 * count, the pay and the next round (`over`). The rules are in `core/learn/`; this draws and forwards. `S` the quest's steps, `T`
 * those of this scene.
 */
export abstract class FourBarsScene<S extends string, R extends FourBarsRound<T>, T extends S = S> extends PixelScene {
  /** A screen of the application layer (d338). */
  protected override sharpText = true;
  protected override autoPlayHere = true;

  protected startData!: QuestSceneData;
  protected piece!: Chart;
  protected steps: S[] = [];
  protected round!: R;
  protected phase: 'find' | 'play' | 'over' = 'find';
  protected session: PlaySession | null = null;
  protected listenAlong: ListenAlong | null = null;
  /** Plays what sounded last, and whether it is begun again for another speed. */
  private soundsAgain: (() => void) | null = null;
  private anew = false;
  /** The notes are lit as they sound. */
  protected lit = false;
  /** This round's count shows from its end on: the row it made, and what it paid. */
  private ended: { row: number; xp: number; won: boolean; rose: readonly MarkPart[] } | null = null;
  /** The bars being played: their right keys this time through (one a moment), and the wrong ones, now and in all. */
  protected line: { notes: number[]; ms: number[]; ticks: Set<number>; wrong: number; misses: number } = { notes: [], ms: [], ticks: new Set(), wrong: 0, misses: 0 };
  /** The bars are played again for a wrong key: a loop stands over them. */
  protected again = false;
  private overAtMs = 0;
  /** For the round log (core_24 rule 6): when the round began, how often its bars sounded, and how often those at its end were played. */
  private startedMs = 0;
  private heardTimes = 0;
  private plays = 0;
  private rounds = 0;

  protected abstract readonly quest: QuestKind;
  /** The steps the piece serves. */
  protected abstract stepsOf(piece: Chart): S[];
  /** A new round of `step`, the same for the same seed, on something else than `last`. */
  protected abstract makeRound(step: T, seed: string, last: string | undefined): R;
  /** Whether this scene plays `step`; else it opens the one that does (`openStep`). */
  protected playsStep(step: S): step is T {
    return this.steps.includes(step);
  }
  protected openStep(step: S): void {
    throw new Error(`no scene plays the step ${step}`);
  }
  /** The round is on: the staff to look at, and what there is to find. */
  protected abstract startFind(): void;
  /** Whether the round counts, and what it asked (`RowProgress.last`). */
  protected abstract outcome(): { counted: boolean; asked: string };
  /** What was answered so far of what there is to find, how much of it right at once, and the wrong answers. */
  protected abstract answers(): { readonly of: number; readonly right: number; readonly wrong: number };
  /** The bars of `written` played at the end. */
  protected abstract get playBars(): Bars;
  /** What stands over the staff now. */
  protected abstract drawMarks(layer: Phaser.GameObjects.Container): void;
  /** The four bars as they sound, from the first; again as often as it is asked. */
  protected abstract listen(): void;

  init(data: QuestSceneData): void {
    this.startData = data;
  }

  override create(): void {
    const { pieces, keyboard } = contextOf(this);
    const piece = pieces.find(this.startData.piece)?.chart;
    this.steps = piece ? this.stepsOf(piece) : [];
    if (!piece || this.steps.length === 0) {
      this.leave();
      return;
    }
    this.piece = piece;
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    watchKeyBash(this, keyboard, () => this.leave());
    const unsubscribe = keyboard.onNote((event) => {
      if (event.kind !== 'on' || event.velocity === 0 || !this.scene.isActive()) return;
      if (this.phase === 'over' && this.playNow() - this.overAtMs >= NEXT_AFTER_MS) this.next();
    });
    this.events.once('shutdown', () => {
      unsubscribe();
      this.logLeft();
      this.listenAlong?.stop();
      this.listenAlong = null;
      this.session?.destroy();
      this.session = null;
    });
    if (!this.newRound()) return;
    super.create();
  }

  protected override back(): void {
    this.leave();
  }

  protected override clear(): void {
    this.session?.clearView();
  }

  protected get progress(): RowProgress<S> {
    return (contextOf(this).profiles.learnProgressOf(this.piece.id)[this.quest.id] as RowProgress<S> | undefined) ?? { cleared: [], row: 0, rounds: 0 };
  }

  /** Keep where the quest stands, and the day it was won (ft_1_68 rule 1: a quest won stays won). */
  protected keep(progress: RowProgress<S>): boolean {
    const { profiles } = contextOf(this), { id } = this.quest;
    const kept = profiles.learnProgressOf(this.piece.id);
    const won = kept.quests?.[id] === undefined && rowWon(this.steps, progress);
    const next: LearnProgress = { ...kept, [id]: progress, ...(won ? { quests: { ...kept.quests, [id]: dayString(new Date()) } } : {}) };
    profiles.saveLearnProgress(this.piece.id, next).catch((error: unknown) => console.error('saveLearnProgress failed', error));
    return won;
  }

  /** False when another scene plays the round. */
  private newRound(): boolean {
    const { progress } = this, step = stepNow(this.steps, progress);
    if (!this.playsStep(step)) {
      this.openStep(step);
      return false;
    }
    this.rounds += 1;
    this.round = this.makeRound(step, `${Date.now().toString(36)}-${this.rounds}`, progress.last);
    this.phase = 'find';
    // the scene is one object for every visit: a round left half way leaves nothing behind
    this.again = false;
    this.ended = null;
    this.startedMs = this.playNow();
    this.heardTimes = 0;
    this.plays = 0;
    this.startFind();
    this.listenSoon(LISTEN_AFTER_MS);
    return true;
  }

  /** The round sounds by itself after a moment, unless it sounds already or the finding is over. */
  protected listenSoon(afterMs: number, listen: () => void = () => this.listen()): Phaser.Time.TimerEvent {
    return this.time.delayedCall(afterMs, () => { if (this.phase === 'find' && !this.listenAlong?.isPlaying) listen(); });
  }

  /** The staff of the round, the hand that does not sound resting grey on its own. */
  protected show(options: ConstructorParameters<typeof PlaySession>[1]): void {
    const { written, hand } = this.round;
    this.session?.destroy();
    const resting = hand ? written.tracks.filter((track) => track.role === 'play' && track.hand !== hand).map((track) => track.id) : [];
    this.session = new PlaySession(this, { asWritten: true, hints: { noteNames: false, fingers: false }, ...(resting.length > 0 ? { restingTracks: resting } : {}), ...options });
  }

  /** Play `chart` over the staff, stopping what sounds. */
  protected playOut(chart: Chart, onEnd: () => void = () => undefined): void {
    const { piano, clock } = contextOf(this).audio;
    if (!this.anew) this.heardTimes += 1;
    this.soundsAgain = () => this.playOut(chart, onEnd);
    this.listenAlong ??= new ListenAlong(piano, clock);
    this.listenAlong.start(chart, contextOf(this).profiles.exampleSpeed, () => {
      this.stopListening();
      onEnd();
    });
    this.redraw();
  }

  /** What sounds begins again, not heard once more. */
  protected playAnew(): void {
    this.anew = true;
    this.soundsAgain?.();
    this.anew = false;
  }

  /** Silence what sounds, but for the key `keep` the student has just struck. */
  protected stopListening(keep?: number): void {
    this.listenAlong?.stop(keep);
    if (this.phase !== 'over') this.redraw();
  }

  /** The bars to play as written, the others dim; `heard` stands beside its note until that is played. */
  protected startBars(heard?: { readonly note: number; readonly midi: number }): void {
    const { written, hand } = this.round, { from, to } = this.playBars;
    const { chart, faint, offset } = shownWithPiece(written, { firstBar: from, lastBar: to, ...(hand ? { hand } : {}) });
    // the key heard in place of a note, by that note's place on the staff
    const wrong = heard ? { midi: heard.midi, awaiting: [chart.notes.findIndex((n) => n.track === written.notes[heard.note]!.track && n.tick === written.notes[heard.note]!.tick)] } : null;
    const until = heard ? written.notes[heard.note]!.tick - offset : 0;
    this.listenAlong?.stop();
    this.phase = 'play';
    this.again = false;
    this.line = { notes: [], ms: [], ticks: new Set(), wrong: 0, misses: 0 };
    this.show({
      chart: handChart(sliceChart(written, from, to), hand),
      // the four bars stay as they lay while the student looked
      section: { whole: handChart(written, hand), first: 0 },
      shown: { chart, faint, offset, look: 'dim' },
      ...(wrong ? { wrongKey: wrong } : {}),
      keyboard: contextOf(this).keyboard,
      answers: (answers) => void contextOf(this).profiles.keepAnswers(answers, false),
      awaitedKeys: (step) => contextOf(this).awaited?.(step),
      callbacks: {
        onJudged: (event, state) => {
          this.session?.feedback(event, state);
          this.judged(event, wrong, until);
        },
        onCompleted: () => this.barsDone(),
      },
    });
    this.session?.breatheCursor(true);
    this.redraw();
  }

  private judged(event: NoteJudged, heard: WrongKey | null, until: number): void {
    const { line, session } = this;
    // the student plays: what still sounds gives way
    if (this.listenAlong?.isPlaying) this.stopListening(event.midi);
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
      line.ms.push(this.playTime(event.timeMs));
    }
    // the key that was heard stays until its own note is played as written
    if (heard && note.tick < until) session!.showWrongKey(heard);
  }

  /** Whether the bars played to their end with `wrong` wrong keys end the round. */
  protected barsEnd(wrong: number): boolean {
    return barEnds(wrong);
  }

  /** The bars' last key: with too many a wrong one on the way the same bars again, else the round is over. */
  private barsDone(): void {
    this.plays += 1;
    if (this.barsEnd(this.line.wrong)) {
      this.finish();
      return;
    }
    this.again = true;
    this.redraw();
    // at once, so the first key of a quick student is heard; not inside the judge's own call
    this.time.delayedCall(0, () => {
      if (this.phase !== 'play') return;
      this.fromFirstKey();
      this.playedAgain();
    });
  }

  /** The bars wait for their first key again. */
  protected fromFirstKey(): void {
    this.line = { ...this.line, notes: [], ms: [], ticks: new Set(), wrong: 0 };
    this.session?.clearWrongKey();
    this.session?.restart();
  }

  /** The bars wait to be played once more. */
  protected playedAgain(): void {}

  /** The kept progress after this round. */
  protected abstract afterRound(progress: RowProgress<S>, counted: boolean, asked: string): RowProgress<S>;

  /** The bars came out with every key right: the round is counted, kept and paid. */
  private finish(): void {
    const { round, line, progress } = this;
    const { counted, asked } = this.outcome();
    const row = rowShown(progress, counted);
    const won = this.keep(this.afterRound(progress, counted, asked));
    const played: PlayedLine = { notes: line.notes, ms: line.ms, misses: line.misses };
    const { progress: before } = contextOf(this).profiles;
    const xp = this.linePay()(`${this.quest.pay}:${this.piece.id}:${round.bars.from + this.playBars.from}`, played);
    this.logRound({ counted, xp });
    this.phase = 'over';
    this.again = false;
    this.overAtMs = this.playNow();
    this.session?.stop();
    this.ended = { row, xp, won, rose: this.risen(before) ?? [] };
    this.redraw();
  }

  /** A round left with something answered already is kept as left; one only looked at is none. */
  private logLeft(): void {
    if (!this.session || this.phase === 'over' || this.answers().of === 0) return;
    this.logRound({ counted: false, left: true });
    // told once: the scene is one object for every visit
    this.phase = 'over';
  }

  /** Keep the round for real play to be held against the quest's numbers (core_24 rule 6). */
  private logRound(end: { readonly counted: boolean; readonly xp?: number; readonly left?: true }): void {
    void contextOf(this).profiles.logRound({
      kind: this.quest.id, step: this.round.step, piece: this.piece.id, asked: this.outcome().asked, ...this.answers(), ms: Math.round(this.playNow() - this.startedMs),
      ...(this.heardTimes > 1 ? { heard: this.heardTimes - 1 } : {}), ...(this.plays > 0 ? { plays: this.plays } : {}), ...end,
    });
  }

  /** The next round; after the one that won the quest, back to the map and its gold counter. */
  private next(): void {
    if (this.ended?.won) {
      this.leave();
      return;
    }
    if (this.newRound()) this.redraw();
  }

  /** Room kept free under the staff, in art pixels. */
  protected get footRows(): number {
    return 0;
  }

  /** The notes missing from the staff now, by their index on it. */
  protected get missingNow(): readonly number[] {
    return [];
  }

  protected draw(): void {
    this.sky();
    if (!this.session) return;
    this.drawCount();
    const { scale } = this.px;
    const { staffGap, noteNaming, barNumberSettings, durationHelp, chordLabels, staffSettings } = contextOf(this).profiles;
    const top = this.mainTop + STAFF_TOP * scale;
    // a helper drawn where a note is missing would tell it
    const missing = this.missingNow;
    // all four bars in view: the student compares them
    this.session.drawStaff({ top, width: this.scale.width, height: Math.max(1, (this.mainRows - STAFF_TOP - 2 - this.footRows) * scale) }, { staffSettings: { ...staffSettings, lines: 'all' }, staffGap, noteNaming, barNumberSettings, durationHelp: missing.length > 0 ? DEFAULT_DURATION_HELP : durationHelp, chordLabels });
    if (missing.length > 0) this.session.staffView?.setHidden(missing);
    if (this.phase === 'find') this.session.staffView?.setCursor(null);
    this.listenAlong?.relight();
    this.drawMarks(this.overStaff().setName('questMarks'));
  }

  /** The step of the piece's steps, the row toward it, and after a round its XP. */
  private drawCount(): void {
    const { width } = this.px;
    const n = this.steps.indexOf(this.round.step) + 1;
    const step = this.markLine(width / 2 - 24, COUNT_Y, [TOOL_ICONS.steps, displayText(t('sight.count', { n, of: this.steps.length }))], C.white);
    const row = slipRow(this.ended?.row ?? this.progress.row, this.quest.need(), TICK);
    this.drawKind(step.x, COUNT_Y);
    const x = step.x + step.width + 6;
    this.root.add(new SharpImage(this, x, COUNT_Y, row, new Map(), this.root.scaleX).setName('questRow'));
    this.takeTop(x, row.width);
    // a bar is worth less than a point: what it paid shows when a whole one moved on
    if (this.ended && this.ended.xp > 0) {
      const paid = [displayText(t('sight.xp', { xp: this.ended.xp })), ...this.ended.rose];
      this.markLine(x + row.width + 10 + this.markWidth(paid) / 2, COUNT_Y, paid, C.white);
    }
  }

  /** What kind of thing the round asks, left of the count that begins at `x`; nothing where the quest has one kind only. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected drawKind(x: number, y: number): void {}

  /** Whether the strip's ear can be pressed now. */
  protected get canListen(): boolean {
    return this.phase === 'find';
  }

  /** The strip's words for hearing the round again. */
  protected get listenLabel(): StringKey {
    return this.quest.listen;
  }

  /** Bars of `written` on the screen, or the part `across` of them (layout x), from over the staff to under it, and the top of their mark, over the notes there. */
  protected placeBox({ from, to }: Bars, across?: { readonly left: number; readonly right: number }): PlaceBox | null {
    const layout = this.session?.layout;
    if (!layout) return null;
    const bars = layout.bars.filter((b) => b.index >= from && b.index <= to);
    // a pick-up that ends a line stands apart from its bar: the bar is the one to press
    const { system } = bars.at(-1)!;
    const own = bars.filter((b) => b.system === system);
    const { topLineY, bottomLineY } = layout.systems[system]!;
    const { scale } = this.px, reach = REACH * layout.staffSpace;
    const { left, right } = across ?? { left: Math.min(...own.map((b) => b.x)), right: Math.max(...own.map((b) => b.x + b.width)) };
    const middle = (left + right) / 2, near = (MARK * scale) / 2 + layout.staffSpace;
    const under = layout.notes.filter((n) => n.system === system && Math.abs(n.x - middle) < near).flatMap((n) => [n.y - layout.staffSpace / 2, ...(n.stem ? [n.stem.y1, n.stem.y2] : [])]);
    const markY = Math.max(STAFF_TOP + SHEET_EDGE, STAFF_TOP + (Math.min(topLineY, ...under) - MARK_GAP * layout.staffSpace) / scale - MARK);
    const y = Math.min(markY, Math.max(STAFF_TOP + SHEET_EDGE, STAFF_TOP + (topLineY - reach) / scale));
    return { x: left / scale, y, w: (right - left) / scale, h: STAFF_TOP + (bottomLineY + reach) / scale - y, markY };
  }

  protected override stripActions(): ToolbarItem[] {
    const listening = this.listenAlong?.isPlaying === true;
    const label = t(listening ? 'slip.stop' : this.listenLabel);
    const listen: ToolbarItem = {
      label: displayText(label), icon: listening ? TOOL_ICONS.stop : ICONS.ear, iconOnly: true, tooltip: label,
      disabled: !this.canListen, main: this.phase === 'find', onClick: () => (listening ? this.stopListening() : this.listen()),
    };
    const next: ToolbarItem = { label: displayText(t('slip.next')), icon: TOOL_ICONS.skip, iconOnly: true, tooltip: t('slip.next'), disabled: this.phase !== 'over', main: this.phase !== 'find', goesOn: true, onClick: () => this.next() };
    const speed = exampleSpeedItem(this, () => {
      // what sounds begins again at the new speed
      if (this.listenAlong?.isPlaying) this.playAnew();
      else this.redraw();
    });
    return this.phase === 'find' ? [next, speed, listen] : [listen, speed, next];
  }

  protected leave(): void {
    startScene(this, this.startData.from);
  }
}
