import { branchItems } from '../core/concepts';
import { meterName, type Chart } from '../core/chart';
import type { NoteEvent } from '../core/judge';
import { rhythmCountOn } from '../core/learn/progress';
import { stepWorth, type ExercisePay } from '../core/progression/exercisePay';
import {
  afterRhythmRound, askedLevels, handsWays, hasRhythms, lessonAt, levelForBoth, levelToAsk, metersAt, numbersStand, pieceHands, placesFor, RHYTHM_HANDS, RHYTHM_LENGTHS, RHYTHM_TEMPI, RHYTHM_TRAINER, rhythmBars, rhythmItem, RhythmRound, roundStep,
  type BarRun, type RhythmBar, type RhythmBars, type RhythmHands, type RhythmMeter, type RhythmProgress,
} from '../core/rhythm';
import { displayText } from '../core/text/language';
import { pieceTitle } from '../core/text/pieceTitle';
import { t } from '../core/text/strings';
import { parseTemplates, type HandCell, type RhythmCell } from '../core/templates';
import { noteAnswerItem } from '../core/trainer/noteDrill';
import { emptyRecord, type PracticeRecord } from '../core/trainer/practiceRecord';
import cellsJson from '../../content/templates/rhythm-cells.json';
import handCellsJson from '../../content/templates/rhythm-cells-by-hand.json';
import { contextOf } from './context';
import { comingPieces } from './pieceMap/hand';
import { watchKeyBash } from './practice/bashDoor';
import { READING_LADDERS, VALUES_LADDER } from './profile/ladders';
import { LESSON_SOURCES } from './lessonContent';
import { startScene } from './scenes';
import { ICONS } from './ui/pixel/iconArt';
import { C } from './ui/pixel/palette';
import { PixelScene, type MarkPart, type ToolbarItem } from './ui/pixel/PixelScene';
import { RHYTHM_ICONS } from './ui/pixel/rhythmArt';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { roundRow } from './ui/sharp/rhythmShapes';
import { SharpImage } from './ui/sharp/SharpImage';
import { RhythmBarView } from './ui/staff/RhythmBarView';

/** The round's row and the staff's top, in art pixels from the main area's top. */
const ROW_Y = 4;
const STAFF_TOP = 22;
/** How a bar went stands this long before the next one comes: longer where there is something to see (ms). */
const SHOWN_MS = { right: 1200, missed: 3000, eachBarMore: 1000 } as const;
/** A key brings the next bar or round only so long after the last, so a tap that comes late wipes no result (ms). */
const KEY_AFTER_MS = { right: 700, missed: 1500, over: 2000 } as const;
/** The game's notes go to the sound this long ahead (ms), and end this much of them early, so two in a row are two. */
const AHEAD_MS = 300;
const LET_GO = 0.1;
const GAME_VELOCITY = 80;
/** `AX-3 provisional:` keys this close to the one that brought the bar are the same press, and do not start its count (ms). */
const ONE_PRESS_MS = 250;
/** A key heard this long after it was struck was held back on the way (ms). */
const KEY_LATE_MS = 100;
const CELL = { w: 16, h: 16 };

let bars: readonly RhythmBar[] | null = null;
/** The bars the trainer asks from, put together once a page load. */
const allBars = (): readonly RhythmBar[] => (bars ??= rhythmBars([...parseTemplates(cellsJson).templates as RhythmCell[], ...parseTemplates(handCellsJson).templates as HandCell[]], VALUES_LADDER));

/** The level the student had picked, when the trainer opens again after its lesson. */
export interface RhythmData {
  picked: number | null;
}

/**
 * The rhythm trainer (ft_1_78): a bar is heard and tapped back on any key, read and tapped, and played with its notes. A key
 * starts the count; each press is drawn where it came and as long as it was held, on a lane under the notes. The rules are in
 * `core/rhythm/`; this scene draws, sounds and forwards.
 */
export class RhythmScene extends PixelScene {
  /** A screen of the application layer (d338). */
  protected override sharpText = true;
  protected override autoPlayHere = true;
  protected override keyboardNavigation = false;

  /** Null until the practice record is read, which tells the level. */
  private round: RhythmRound | null = null;
  /** A bar waits or runs, its result stands, or the round is over. */
  private phase: 'bar' | 'shown' | 'over' = 'bar';
  private record: PracticeRecord = emptyRecord();
  /** The level the student picked on the strip; null: the one the answers ask for. */
  private picked: number | null = null;
  /** The piece in hand, or the one suggested, where it has rhythms to ask; and whether the rounds are about it now (rule 14). */
  private piece: Chart | null = null;
  private ofPiece = false;
  /** The round asks a cleared level again (ft_0_10.AC18), the first of a visit at most. */
  private again = false;
  private askedAgain = false;
  private clickOn = true;
  /** The numbers as the student set them; null: they stand while the level's value is new (rule 7). */
  private numbers: boolean | null = null;
  private pay!: ExercisePay;
  private ended: { xp: number; rose: readonly MarkPart[] } | null = null;
  private seeds = 0;
  private startedMs = 0;
  private shownAt = 0;
  private standsMs = 0;
  private clicking = false;
  /** The click was switched on in the middle of a bar: it joins at the next beat. */
  private joining = false;
  /** The game's notes already given to the sound. */
  private sounded = 0;
  private barCount = 0;
  private awaitedId: string | number | null = null;
  /** When a key brought the bar on the screen: its bounce, or a second finger, is no key of its own. */
  private broughtAt = -Infinity;
  /** A bar ended under open choices: it is kept, and its result is drawn once they are closed. */
  private unshown = false;
  /** The bar on the screen, drawn. */
  private view: RhythmBarView | null = null;

  constructor() {
    super('rhythm');
  }

  init(data?: RhythmData): void {
    this.picked = data?.picked ?? null;
  }

  override create(): void {
    const { keyboard, profiles } = contextOf(this);
    Object.assign(this, { round: null, phase: 'bar', again: false, askedAgain: false, numbers: null, ended: null, broughtAt: -Infinity, unshown: false, ofPiece: false });
    this.piece = comingPieces(profiles).find(hasRhythms) ?? null;
    this.pay = this.exercisePay();
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    watchKeyBash(this, keyboard, () => this.leave(), { held: () => this.sameBar() });
    // in a bar that runs every key is a tap, the low ones too: heard at once, and no call (ft_1_90 rule 11)
    this.playsPiano({ when: () => this.phase !== 'bar' || this.run?.transport.started !== true, held: () => this.sameBar(), anew: () => this.sameBar() });
    const unsubscribe = keyboard.onNote((event) => { if (this.scene.isActive()) this.key(event); });
    this.events.once('shutdown', () => {
      unsubscribe();
      this.hush();
      this.logLeft();
      contextOf(this).awaited?.(null);
    });
    super.create();
    void profiles.practiceRecordOf().then((record) => {
      if (!this.scene.isActive() || this.round) return;
      this.record = record;
      this.newRound();
    });
  }

  private get progress(): RhythmProgress {
    return contextOf(this).profiles.rhythmProgress;
  }

  private get hands(): RhythmHands {
    return this.progress.hands ?? 'RH';
  }

  private get bpm(): number {
    return this.progress.bpm ?? RHYTHM_TRAINER.bpm;
  }

  private get run(): BarRun | null {
    return this.round?.run ?? null;
  }

  /** The level the answers ask for now, for both hands the one below it, beside those cleared before it. */
  private levels(): { all: readonly number[]; now: number } {
    const all = askedLevels(allBars());
    const now = levelToAsk(allBars(), VALUES_LADDER, this.record, contextOf(this).profiles.ladderLevel(VALUES_LADDER.id), this.progress.level);
    return { all, now: this.hands === 'both' ? levelForBoth(allBars(), now) : now };
  }

  /** A new round; `same`: the one on the screen anew, about its own level, as nothing of it was answered. */
  private newRound(same = false): void {
    const { profiles } = contextOf(this), { all, now } = this.levels(), before = this.round?.ask, last = before?.level, piece = this.ofPiece ? this.piece ?? undefined : undefined;
    this.logLeft();
    // a level known on an earlier day comes back for the visit's first round, if it still holds XP
    const due = piece || this.hands === 'both' ? null : same && this.again ? String(last) : this.picked !== null || this.askedAgain ? null : profiles.stepToAskAgain('rhythm', all.filter((l) => l < now).map(String));
    if (!piece && this.hands !== 'both') this.askedAgain = true;
    this.again = due !== null;
    const reads = branchItems(READING_LADDERS, profiles.ladderLevels), known = (midi: number) => reads.has(`note:${midi}`);
    this.seeds += 1;
    const level = due === null ? this.picked ?? now : Number(due);
    // another level's value, or another piece, may be new: its numbers stand again (rule 7)
    if (!before || roundStep(before) !== roundStep({ level, piece })) this.numbers = null;
    const { bars, meter } = this.progress;
    this.round = new RhythmRound(allBars(), {
      level, piece, hands: this.hands, ways: handsWays(this.progress), bpm: this.bpm, bars, meter, seed: `${Date.now().toString(36)}-${this.seeds}`,
      places: { RH: placesFor('RH', known), LH: placesFor('LH', known) },
    });
    this.ended = null;
    this.startedMs = this.playNow();
    this.showBar();
  }

  /** A bar on the screen, waiting for the key that starts its count. */
  private showBar(): void {
    this.hush();
    this.phase = 'bar';
    this.barCount += 1;
    this.awaitedId = null;
    this.redraw();
  }

  /** The bar on the screen from its start, as nothing of it was answered. */
  private sameBar(): void {
    if (this.phase !== 'bar' || !this.round) return;
    this.round.next(this.bpm);
    this.showBar();
  }

  private nextBar(): void {
    if (this.phase !== 'shown' || !this.round) return;
    this.round.next(this.bpm);
    this.showBar();
  }

  private key(event: NoteEvent): void {
    const down = event.kind === 'on' && event.velocity > 0;
    if (this.phase === 'bar') {
      if (down && event.timeMs - this.broughtAt < ONE_PRESS_MS) return;
      // a calling key comes late, once it is clear it does not call (ft_1_90 rule 11): the count it starts is a whole one all the same
      const starts = down && this.run?.transport.started === false, now = contextOf(this).audio.clock.nowMs();
      this.run?.key(starts && now - event.timeMs > KEY_LATE_MS ? { ...event, timeMs: now } : event);
      return;
    }
    if (!down || !this.takesKey) return;
    this.broughtAt = event.timeMs;
    this.goOn();
  }

  protected override goesOnNow(): (() => void) | null {
    return this.phase === 'bar' || !this.takesKey ? null : () => this.goOn();
  }

  private goOn(): void {
    if (this.phase === 'over') this.newRound();
    else this.nextBar();
  }

  /** Whether a press after a bar is taken as the word to go on. */
  private get takesKey(): boolean {
    return !this.unshown && this.playNow() - this.shownAt >= (this.phase === 'over' ? KEY_AFTER_MS.over : this.standsMs === SHOWN_MS.right ? KEY_AFTER_MS.right : KEY_AFTER_MS.missed);
  }

  /** The bar is over: what it told is kept, and how it went stands a while. */
  private barOver(): void {
    const round = this.round!;
    this.standsMs = round.run.counts ? SHOWN_MS.right : SHOWN_MS.missed + SHOWN_MS.eachBarMore * (round.run.question.chart.bars.length - 1);
    this.hush();
    round.keep();
    const answers = [...round.takeAnswers(), ...round.takeNotes().map(noteAnswerItem)];
    if (answers.length > 0) void contextOf(this).profiles.keepAnswers(answers, false);
    this.shownAt = this.playNow();
    this.phase = round.over ? 'over' : 'shown';
    if (round.over) this.roundOver(round);
    // choices the student has open stay: how the bar went is shown once they are closed
    this.unshown = this.menuOpen;
    if (!this.unshown) this.redraw();
  }

  /** The round is over: its level or its piece is paid and kept once, and the round goes to the log. */
  private roundOver(round: RhythmRound): void {
    const { profiles } = contextOf(this), before = profiles.progress, { level, piece, hands } = round.ask, item = rhythmItem(round.ask);
    const xp = this.pay(item, round.payAnswer(this.again));
    void profiles.keepAnswers([{ item, firstTry: round.counted }], false);
    void profiles.saveRhythm(afterRhythmRound(this.progress, { level, piece, clean: round.clean, counted: round.counted, own: this.picked === null && !this.again, hands }));
    this.ended = { xp, rose: this.risen(before) ?? [] };
    void profiles.logRound({ ...round.logged(), ms: Math.round(this.playNow() - this.startedMs), xp });
    // the next round's level goes by these answers too
    void profiles.practiceRecordOf().then((record) => { this.record = record; });
  }

  /** A round left with a bar answered is kept as left; told once. */
  private logLeft(): void {
    const { round } = this;
    if (!round?.begun || round.over) return;
    this.round = null;
    void contextOf(this).profiles.logRound({ ...round.logged(), ms: Math.round(this.playNow() - this.startedMs), left: true });
  }

  /** The click and the game's notes stop. */
  private hush(): void {
    const { audio } = contextOf(this);
    if (this.clicking) audio.metronome.stop();
    if (this.sounded > 0 && this.phase === 'bar' && this.run?.waiting(audio.clock.nowMs())) audio.piano.allNotesOff();
    this.clicking = false;
    this.joining = false;
    this.sounded = 0;
  }

  /** Every frame while a bar waits or runs: the judge's clock, the click, the game's notes, the lanes. */
  override update(): void {
    const { run } = this;
    if (this.unshown && !this.menuOpen) this.redraw();
    // the next bar comes by itself, never under choices the student has open
    if (this.phase === 'shown' && !this.menuOpen && this.playNow() - this.shownAt > this.standsMs) return this.nextBar();
    if (run && this.phase === 'over') this.paint(contextOf(this).audio.clock.nowMs());
    if (!run || this.phase !== 'bar') return;
    const { audio } = contextOf(this), now = audio.clock.nowMs();
    run.advance(audio.clock.keysUntilMs());
    const awaited = run.awaited(`rhythm:${this.barCount}`);
    if ((awaited?.id ?? null) !== this.awaitedId) {
      this.awaitedId = awaited?.id ?? null;
      contextOf(this).awaited?.(awaited);
    }
    if (run.over) {
      this.barOver();
      return;
    }
    if (run.transport.started) {
      const plan = this.clickOn && !this.clicking ? (this.joining ? run.transport.metronomeFrom(now) : run.transport.metronome()) : null;
      if (plan) {
        audio.metronome.start(plan);
        this.clicking = true;
      }
      const heard = run.heardAt();
      for (let next = heard[this.sounded]; next && next.fromMs <= now + AHEAD_MS; next = heard[this.sounded]) {
        audio.piano.noteOn(next.midi, GAME_VELOCITY, Math.max(now, next.fromMs));
        audio.piano.noteOff(next.midi, next.toMs - LET_GO * (next.toMs - next.fromMs));
        this.sounded += 1;
      }
    }
    this.paint(now);
  }

  protected override back(): void {
    this.leave();
  }

  protected override clear(): void {
    this.view?.destroy();
    this.view = null;
    // a result held back stands its whole while from the moment it is drawn
    if (this.unshown) this.shownAt = this.playNow();
    this.unshown = false;
  }

  protected draw(): void {
    const { width, scale } = this.px, { round, run } = this;
    this.sky();
    if (!round || !run) return;
    this.drawPot(stepWorth(rhythmItem(round.ask)));
    const row = roundRow(this.phase === 'over' ? null : run.question.step, round.boxes());
    const x = Math.round((width - row.width) / 2);
    this.root.add(new SharpImage(this, x, ROW_Y, row, new Map(), this.root.scaleX).setName('roundRow'));
    this.takeTop(x, row.width);
    if (this.ended && this.ended.xp > 0) {
      const paid = [displayText(t('sight.xp', { xp: this.ended.xp })), ...this.ended.rose];
      this.markLine(x + row.width + 8 + this.markWidth(paid) / 2, ROW_Y + 3, paid, C.white);
    }
    const top = this.mainTop + STAFF_TOP * scale, height = Math.max(1, (this.mainRows - STAFF_TOP - 2) * scale);
    const layer = this.overStaff();
    this.view = new RhythmBarView(this, run, {
      top, height, width: this.scale.width, zoom: this.scale.zoom, scale, layer, layerTop: STAFF_TOP, noteNaming: contextOf(this).profiles.noteNaming, numbers: this.numbersShown,
      title: round.ask.piece && pieceTitle(round.ask.piece),
    });
    // which hand, by its picture at the lane, never judged (rule 4)
    for (const { hand, x: left, y } of this.view.handsAt) layer.add(this.iconObject(left, y, hand === 'RH' ? TOOL_ICONS.handRight : TOOL_ICONS.handLeft).setTint(0x5a4630).setName(`hand:${hand}`));
    this.paint(contextOf(this).audio.clock.nowMs());
  }

  /** What moves; a ring asks for a key where one brings the bar, or the next round. */
  private paint(now: number): void {
    const running = this.phase === 'bar';
    this.view?.paint(now, { running, asks: running ? this.run?.transport.started === false : this.phase === 'over' && this.takesKey });
  }

  /** The beats' numbers are the teacher's to allow; then the student's button, else they stand while the level's value, or the piece, is new (rule 7). */
  private get numbersShown(): boolean {
    if (!this.round || !rhythmCountOn(contextOf(this).profiles.learnSettings)) return false;
    return this.numbers ?? numbersStand(this.progress, roundStep(this.round.ask));
  }

  private keep(change: Partial<Pick<RhythmProgress, 'bpm' | 'hands'>>): void {
    void contextOf(this).profiles.saveRhythm({ ...this.progress, ...change });
  }

  /** The tempo from the next count on: a bar already running goes on as it is. */
  private setBpm(bpm: number): void {
    this.keep({ bpm });
    if (this.phase === 'bar' && !this.run?.transport.started) this.sameBar();
    else this.redraw();
  }

  /** A round already begun goes on with the hand it asked for. */
  private setHands(hands: RhythmHands): void {
    this.keep({ hands });
    if (this.phase === 'bar' && !this.round?.begun && !this.run?.transport.started) this.newRound(true);
    else this.redraw();
  }

  /** How long the rhythms are, or their meter, from the next round on: at once where nothing of this one was answered; null: by the level. */
  private setShape(change: { bars: RhythmBars | null } | { meter: RhythmMeter | null }): void {
    const { bars, meter, ...rest } = this.progress, now = { bars: bars ?? null, meter: meter ?? null, ...change };
    void contextOf(this).profiles.saveRhythm({ ...rest, ...(now.bars === null ? {} : { bars: now.bars }), ...(now.meter === null ? {} : { meter: now.meter }) });
    if (this.phase === 'bar' && !this.round?.begun && !this.run?.transport.started) this.newRound(true);
    else this.redraw();
  }

  /** How long the rhythms are and their meter: as the student chose, which stands lit, or the level's own way; the strip then tells the one on the screen. A piece has its own meter. */
  private shapeItems(level: number): ToolbarItem[] {
    const { bars, meter } = this.progress, meters = metersAt(allBars(), level), chosen = meter !== undefined && meters.includes(meter) ? meter : null;
    const asked = this.run?.question;
    const grow = t('rhythm.byLevel'), length = t('rhythm.barsTip'), beats = t('rhythm.meterTip');
    return [
      {
        label: displayText(length), icon: RHYTHM_ICONS.bars, value: String(bars ?? asked?.chart.bars.length ?? 1), active: bars !== undefined, tooltip: length, onClick: () => undefined, wheel: false,
        menu: { items: () => [
          { label: grow, icon: TOOL_ICONS.steps, active: bars === undefined, tooltip: grow, onPick: () => this.setShape({ bars: null }) },
          ...RHYTHM_LENGTHS.map((n) => ({ label: String(n), active: n === bars, tooltip: length, onPick: () => this.setShape({ bars: n }) })),
        ], cell: CELL, columns: 1 + RHYTHM_LENGTHS.length },
      },
      ...(this.ofPiece || meters.length < 2 ? [] : [{
        label: displayText(beats), icon: TOOL_ICONS.meter, value: chosen ?? (asked ? meterName(asked.bar.meter) : ''), active: chosen !== null, tooltip: beats, onClick: () => undefined, wheel: false as const,
        menu: { items: () => [
          { label: grow, icon: TOOL_ICONS.steps, active: chosen === null, tooltip: grow, onPick: () => this.setShape({ meter: null }) },
          ...meters.map((m) => ({ label: m, active: m === chosen, tooltip: beats, onPick: () => this.setShape({ meter: m }) })),
        ], cell: { w: 28, h: 16 }, columns: 1 + meters.length },
      }]),
    ];
  }

  /** The lesson on what is new at the level, while it is new; back from it leads here. Never out of a round begun: a stray press would lose it. */
  private lessonItems(level: number): ToolbarItem[] {
    const id = lessonAt(VALUES_LADDER, level), tip = t('rhythm.lessonTip');
    if (this.ofPiece || id === null || !LESSON_SOURCES.has(id) || !numbersStand(this.progress, String(level))) return [];
    return [{ label: displayText(tip), icon: TOOL_ICONS.bookOpen, iconOnly: true, tooltip: tip, disabled: this.round?.begun === true && !this.round.over, onClick: () => startScene(this, 'lesson', { id, from: { scene: 'rhythm', picked: this.picked } }) }];
  }

  /** The rhythms of the piece in hand, lit while they are asked; pressed again, the levels' (rule 14). Never out of a round begun, as for the lesson. */
  private pieceItems(): ToolbarItem[] {
    if (!this.piece) return [];
    const tip = t('rhythm.pieceTip', { piece: pieceTitle(this.piece) });
    return [{ label: displayText(tip), icon: TOOL_ICONS.pieces, iconOnly: true, tooltip: tip, active: this.ofPiece, disabled: this.round?.begun === true && !this.round.over, onClick: () => {
      if (!this.round) return;
      this.ofPiece = !this.ofPiece;
      this.newRound();
    } }];
  }

  protected override stripActions(): ToolbarItem[] {
    const { round, run, bpm } = this, { all } = this.levels(), tip = t('rhythm.levelTip'), tempo = t('sight.tempoTip'), level = round?.ask.level ?? all[0]!;
    const pick = (next: number) => {
      // the level already open: a stray click keeps the round begun
      if (next === level && !this.ofPiece && this.phase !== 'over') return;
      this.ofPiece = false;
      this.picked = next;
      this.newRound();
    };
    return [
      {
        label: displayText(tip), ...(this.ofPiece ? { iconOnly: true } : { value: String(all.indexOf(level) + 1) }), icon: TOOL_ICONS.steps, tooltip: tip, onClick: () => undefined, wheel: false,
        menu: { items: () => all.map((l, i) => ({ label: String(i + 1), active: l === level && !this.ofPiece, tooltip: tip, onPick: () => pick(l) })), cell: CELL, columns: Math.ceil(all.length / 2) },
      },
      ...this.pieceItems(),
      { label: displayText(tempo), icon: TOOL_ICONS.speed, value: String(bpm), tooltip: tempo, onClick: () => undefined, wheel: false, menu: { items: () => RHYTHM_TEMPI.map((n) => ({ label: String(n), active: n === bpm, tooltip: tempo, onPick: () => this.setBpm(n) })), cell: { w: 20, h: 16 }, columns: 4 } },
      ...this.shapeItems(level),
      ...this.lessonItems(level),
      // a bar not answered yet may be counted, and heard, again
      { label: displayText(t('rhythm.againTip')), icon: TOOL_ICONS.repeat, iconOnly: true, tooltip: t('rhythm.againTip'), disabled: this.phase !== 'bar' || run?.touched === true, onClick: () => { if (this.run?.touched === false) this.sameBar(); } },
      { label: displayText(t('rhythm.newTip')), icon: ICONS.dice, iconOnly: true, tooltip: t('rhythm.newTip'), main: true, onClick: () => { if (this.round) this.newRound(); } },
    ];
  }

  /** The settings bar (ft_1_20.AC31): the hand, the beats' numbers and the click. */
  protected override settingsItems(): ToolbarItem[] {
    // a piece for one hand is asked in that hand, and the button shows it
    const piece = this.ofPiece ? this.piece : null, hands = piece ? pieceHands(piece, this.hands) : this.hands, one = piece !== null && pieceHands(piece, 'RH') === pieceHands(piece, 'LH');
    const icons = { RH: TOOL_ICONS.handRight, LH: TOOL_ICONS.handLeft, turns: RHYTHM_ICONS.turns, both: RHYTHM_ICONS.both };
    const hand = t('rhythm.handTip', { hand: t(`rhythm.hand.${hands}`) }), numbers = t('rhythm.numbersTip'), click = t('sight.clickTip');
    return [
      { label: hand, icon: icons[hands], tooltip: hand, disabled: one, onClick: () => undefined, menu: { items: () => RHYTHM_HANDS.map((h) => ({ label: t(`rhythm.hand.${h}`), icon: icons[h], active: h === hands, tooltip: t(`rhythm.hand.${h}`), onPick: () => this.setHands(h) })), cell: CELL, columns: RHYTHM_HANDS.length } },
      ...(rhythmCountOn(contextOf(this).profiles.learnSettings) ? [{ label: numbers, icon: RHYTHM_ICONS.numbers, tooltip: numbers, active: this.numbersShown, onClick: () => { this.numbers = !this.numbersShown; this.redraw(); } }] : []),
      { label: click, icon: TOOL_ICONS.click, tooltip: click, active: this.clickOn, onClick: () => this.toggleClick() },
    ];
  }

  private toggleClick(): void {
    this.clickOn = !this.clickOn;
    this.joining = this.run?.transport.started === true;
    if (!this.clickOn && this.clicking) {
      contextOf(this).audio.metronome.stop();
      this.clicking = false;
    }
    this.redraw();
  }

  private leave(): void {
    startScene(this, 'profile');
  }
}
