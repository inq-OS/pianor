import { branchItems } from '../core/concepts';
import type { NoteEvent } from '../core/judge';
import { rhythmCountOn } from '../core/learn/progress';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { askedBoxes, beatMarks, countSigns, pressBoxes, rhythmX } from '../core/layout/rhythmLane';
import { layoutStaff, type StaffLayout } from '../core/layout/staff';
import { stepWorth, type ExercisePay } from '../core/progression/exercisePay';
import {
  afterRhythmRound, askedLevels, levelToAsk, numbersStand, placesFor, RHYTHM_HANDS, RHYTHM_TEMPI, RHYTHM_TRAINER, rhythmBars, rhythmItem, RhythmRound, TAP_MIDI,
  type RhythmBar, type RhythmHands, type RhythmMark, type RhythmProgress, type RhythmRun,
} from '../core/rhythm';
import { displayText } from '../core/text/language';
import { t } from '../core/text/strings';
import { parseTemplates, type HandCell, type RhythmCell } from '../core/templates';
import { emptyRecord, type PracticeRecord } from '../core/trainer/practiceRecord';
import cellsJson from '../../content/templates/rhythm-cells.json';
import handCellsJson from '../../content/templates/rhythm-cells-by-hand.json';
import { contextOf } from './context';
import { watchKeyBash } from './practice/bashDoor';
import { READING_LADDERS, VALUES_LADDER } from './profile/ladders';
import { motionAllowed } from './motion';
import { startScene } from './scenes';
import { ICONS } from './ui/pixel/iconArt';
import { C } from './ui/pixel/palette';
import { PixelScene, type MarkPart, type ToolbarItem } from './ui/pixel/PixelScene';
import { RHYTHM_ICONS } from './ui/pixel/rhythmArt';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { laneSign, roundRow } from './ui/sharp/rhythmShapes';
import { SharpImage } from './ui/sharp/SharpImage';
import { STAFF_FONT } from './ui/staff/staffFont';
import { DEFAULT_THEME, StaffView } from './ui/staff/StaffView';

/** The round's row and the staff's top, in art pixels from the main area's top. */
const ROW_Y = 4;
const STAFF_TOP = 22;
/** The staff's share of the sheet, then where the numbers, the game's lane and the student's stand in it, by their middles. */
const SHARES = { staff: 0.56, numbers: 0.62, game: 0.74, student: 0.87 } as const;
/** A lane's height, in staff spaces of its own. */
const LANE = 1.5;
/** How a bar went stands this long before the next one comes: longer where there is something to see (ms). */
const SHOWN_MS = { right: 1200, missed: 3000 } as const;
/** A key brings the next bar or round only so long after the last, so a tap that comes late wipes no result (ms). */
const KEY_AFTER_MS = { right: 700, missed: 1500, over: 2000 } as const;
/** The game's notes go to the sound this long ahead (ms), and end this much of them early, so two in a row are two. */
const AHEAD_MS = 300;
const LET_GO = 0.1;
const GAME_VELOCITY = 80;
const CELL = { w: 16, h: 16 };

const COLOURS = {
  right: DEFAULT_THEME.correct, off: DEFAULT_THEME.retried, wrong: DEFAULT_THEME.wrong, game: DEFAULT_THEME.ink, faint: 0x8a7a5c, line: 0xe0a800,
} as const;
const colourOf = (mark: RhythmMark): number | null =>
  mark === 'open' ? null : mark === 'right' ? COLOURS.right : mark === 'missed' || mark === 'extra' ? COLOURS.wrong : COLOURS.off;

let bars: readonly RhythmBar[] | null = null;
/** The bars the trainer asks from, put together once a page load. */
const allBars = (): readonly RhythmBar[] => (bars ??= rhythmBars([...parseTemplates(cellsJson).templates as RhythmCell[], ...parseTemplates(handCellsJson).templates as HandCell[]], VALUES_LADDER));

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

  private staff: StaffView | null = null;
  private layout: StaffLayout | null = null;
  private lanes: Phaser.GameObjects.Graphics | null = null;
  private lane = { game: 0, student: 0, height: 0 };
  private shownMarks = '';
  private shownCount: number | null = null;
  private signs: { game: SharpImage | null; student: SharpImage; turn: string } | null = null;

  constructor() {
    super('rhythm');
  }

  override create(): void {
    const { keyboard, profiles } = contextOf(this);
    Object.assign(this, { round: null, phase: 'bar', picked: null, again: false, askedAgain: false, numbers: null, ended: null });
    this.pay = this.exercisePay();
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    watchKeyBash(this, keyboard, () => this.leave(), { held: () => this.sameBar() });
    const unsubscribe = keyboard.onNote((event) => { if (this.scene.isActive()) this.key(event); });
    this.events.once('shutdown', () => {
      unsubscribe();
      this.hush();
      this.logLeft();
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

  private get run(): RhythmRun | null {
    return this.round?.run ?? null;
  }

  /** The level the answers ask for now, beside those cleared before it. */
  private levels(): { all: number[]; now: number } {
    const all = askedLevels(allBars());
    return { all, now: levelToAsk(allBars(), VALUES_LADDER, this.record, contextOf(this).profiles.ladderLevel(VALUES_LADDER.id)) };
  }

  private newRound(): void {
    const { profiles } = contextOf(this), { all, now } = this.levels(), last = this.round?.ask.level;
    this.logLeft();
    // a level known on an earlier day comes back for the visit's first round, if it still holds XP
    const due = this.picked !== null || this.askedAgain ? null : profiles.stepToAskAgain('rhythm', all.filter((l) => l < now).map(String));
    this.askedAgain = true;
    this.again = due !== null;
    const reads = branchItems(READING_LADDERS, profiles.ladderLevels), known = (midi: number) => reads.has(`note:${midi}`);
    this.seeds += 1;
    const level = due === null ? this.picked ?? now : Number(due);
    // another level's value may be new: its numbers stand again (rule 7)
    if (level !== last) this.numbers = null;
    this.round = new RhythmRound(allBars(), {
      level, hands: this.hands, bpm: this.bpm, seed: `${Date.now().toString(36)}-${this.seeds}`,
      places: { RH: placesFor('RH', known), LH: placesFor('LH', known) },
    });
    this.ended = null;
    this.startedMs = performance.now();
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
    if (this.phase === 'bar') {
      this.run?.key(event);
      return;
    }
    if (event.kind !== 'on' || event.velocity === 0 || !this.takesKey) return;
    if (this.phase === 'over') this.newRound();
    else this.nextBar();
  }

  /** Whether a press after a bar is taken as the word to go on. */
  private get takesKey(): boolean {
    return performance.now() - this.shownAt >= (this.phase === 'over' ? KEY_AFTER_MS.over : this.standsMs === SHOWN_MS.right ? KEY_AFTER_MS.right : KEY_AFTER_MS.missed);
  }

  /** The bar is over: what it told is kept, and how it went stands a while. */
  private barOver(): void {
    const round = this.round!;
    this.standsMs = round.run.counts ? SHOWN_MS.right : SHOWN_MS.missed;
    this.hush();
    round.keep();
    const answers = round.takeAnswers();
    if (answers.length > 0) void contextOf(this).profiles.keepAnswers(answers, false);
    this.shownAt = performance.now();
    this.phase = round.over ? 'over' : 'shown';
    if (round.over) this.roundOver(round);
    this.redraw();
  }

  /** The round is over: its level is paid and kept once, and the round goes to the log. */
  private roundOver(round: RhythmRound): void {
    const { profiles } = contextOf(this), before = profiles.progress, { level } = round.ask, item = rhythmItem(level);
    const xp = this.pay(item, round.payAnswer(this.again));
    void profiles.keepAnswers([{ item, firstTry: round.counted }], false);
    void profiles.saveRhythm(afterRhythmRound(this.progress, level, round.clean));
    this.ended = { xp, rose: this.risen(before) ?? [] };
    void profiles.logRound({ ...round.logged(), ms: Math.round(performance.now() - this.startedMs), xp });
    // the next round's level goes by these answers too
    void profiles.practiceRecordOf().then((record) => { this.record = record; });
  }

  /** A round left with a bar answered is kept as left; told once. */
  private logLeft(): void {
    const { round } = this;
    if (!round?.begun || round.over) return;
    this.round = null;
    void contextOf(this).profiles.logRound({ ...round.logged(), ms: Math.round(performance.now() - this.startedMs), left: true });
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
    // the next bar comes by itself, never under choices the student has open
    if (this.phase === 'shown' && !this.menuOpen && performance.now() - this.shownAt > this.standsMs) return this.nextBar();
    if (run && this.phase === 'over') this.paint(contextOf(this).audio.clock.nowMs());
    if (!run || this.phase !== 'bar') return;
    const { audio } = contextOf(this), now = audio.clock.nowMs();
    run.advance(audio.clock.keysUntilMs());
    const awaited = run.awaited(`rhythm:${this.barCount}`);
    if ((awaited?.id ?? null) !== this.awaitedId) {
      this.awaitedId = awaited?.id ?? null;
      contextOf(this).awaited?.(awaited);
    }
    if (run.transport.started) {
      const plan = this.clickOn && !this.clicking ? (this.joining ? run.transport.metronomeFrom(now) : run.transport.metronome()) : null;
      if (plan) {
        audio.metronome.start(plan);
        this.clicking = true;
      }
      const heard = run.heardAt();
      for (let next = heard[this.sounded]; next && next.fromMs <= now + AHEAD_MS; next = heard[this.sounded]) {
        audio.piano.noteOn(TAP_MIDI, GAME_VELOCITY, Math.max(now, next.fromMs));
        audio.piano.noteOff(TAP_MIDI, next.toMs - LET_GO * (next.toMs - next.fromMs));
        this.sounded += 1;
      }
    }
    this.paint(now);
    if (run.over) this.barOver();
  }

  protected override back(): void {
    this.leave();
  }

  protected override clear(): void {
    this.staff?.destroy();
    this.staff = null;
    this.layout = null;
    this.lanes = null;
    this.signs = null;
  }

  protected draw(): void {
    const { width, scale } = this.px, { round, run } = this;
    this.sky();
    if (!round || !run) return;
    this.drawPot(stepWorth(rhythmItem(round.ask.level)));
    const row = roundRow(this.phase === 'over' ? null : run.question.step, round.boxes());
    const x = Math.round((width - row.width) / 2);
    this.root.add(new SharpImage(this, x, ROW_Y, row, new Map(), this.root.scaleX).setName('roundRow'));
    if (this.ended && this.ended.xp > 0) {
      const paid = [displayText(t('sight.xp', { xp: this.ended.xp })), ...this.ended.rose];
      this.markLine(x + row.width + 8 + this.markWidth(paid) / 2, ROW_Y + 3, paid, C.white);
    }
    const top = this.mainTop + STAFF_TOP * scale, height = Math.max(1, (this.mainRows - STAFF_TOP - 2) * scale);
    this.drawStaff(run, top, height);
    this.paint(contextOf(this).audio.clock.nowMs());
  }

  private drawStaff(run: RhythmRun, top: number, height: number): void {
    const { chart, step, hand } = run.question, { noteNaming } = contextOf(this).profiles, { scale } = this.px;
    const options = { viewport: { width: this.scale.width, height: height * SHARES.staff }, ...staffSpaceLimits(this.scale.zoom), noteNaming };
    // the sheet goes on under the staff, for the lanes
    const layout = { ...layoutStaff(chart, { ...options, ...(step === 'play' ? { atBeats: true } : { oneLine: true }) }), height };
    this.layout = layout;
    this.staff = new StaffView(this, layout, undefined, { noteNames: false, fingers: false }, { x: 0, y: top }, []);
    this.shownMarks = '';
    this.shownCount = null;
    const S = layout.staffSpace;
    this.lane = { game: height * SHARES.game, student: height * (step === 'hear' ? SHARES.student : (SHARES.game + SHARES.student) / 2), height: Math.min(LANE * S, height * 0.09) };
    this.lanes = this.own(this.add.graphics().setPosition(0, top));
    if (this.numbersShown) {
      const style = { fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize: `${Math.round(S * 1.25)}px`, color: DEFAULT_THEME.hint };
      for (const sign of countSigns(layout, chart)) this.own(this.add.text(sign.x, top + height * SHARES.numbers, sign.text, style).setOrigin(0.5).setName('beatNumber'));
    }
    const layer = this.overStaff(), k = this.lane.height * 1.6 / (12 * scale);
    const sign = (who: 'game' | 'student', y: number) => {
      const image = new SharpImage(this, 0, 0, laneSign(who, false), new Map(), scale, k);
      image.setPosition((rhythmX(layout, 0) / scale) - 12 * k * 2.4, STAFF_TOP + y / scale - 6 * k).setName(`lane:${who}`);
      layer.add(image);
      return image;
    };
    this.signs = { game: step === 'hear' ? sign('game', this.lane.game) : null, student: sign('student', this.lane.student), turn: '' };
    // which hand, by its picture at the lane, never judged (rule 4)
    const at = this.signs.student;
    layer.add(this.iconObject(at.x - 14, at.y + 6 * k - 5, hand === 'RH' ? TOOL_ICONS.handRight : TOOL_ICONS.handLeft).setTint(0x5a4630).setName(`hand:${hand}`));
  }

  /** What moves: the marks of the notes, the count, the lanes and the line of now. */
  private paint(now: number): void {
    const { run, layout, staff, lanes: g } = this;
    if (!run || !layout || !staff || !g) return;
    const S = layout.staffSpace, { game, student, height } = this.lane, running = this.phase === 'bar', { step } = run.question;
    const tick = running ? run.tickAt(now) : 4 * 480, waiting = run.waiting(now) && running;
    const marks = run.noteMarks().map(colourOf), key = marks.join();
    if (key !== this.shownMarks) {
      this.shownMarks = key;
      staff.setPaceColours(new Map(marks.flatMap((colour, i) => (colour === null ? [] : [[i, colour] as const]))));
    }
    const beat = running ? run.transport.countIn(now) : null, plays = step === 'hear' && beat !== null && beat.beat >= 4;
    const count = beat === null || plays ? null : beat.inBar + 1;
    if (count !== this.shownCount) {
      this.shownCount = count;
      staff.setCountIn(count);
    }
    g.clear();
    this.lightSigns(g, run, now, plays);
    this.paintLanes(g, run, layout, tick);
    if (running && tick !== null && (plays || !waiting)) {
      const x = rhythmX(layout, plays ? tick + 4 * 480 : tick), staffTop = layout.systems[0]!.topLineY - 1.2 * S;
      g.lineStyle(Math.max(2, S * 0.16), COLOURS.line, 1).lineBetween(x, staffTop, x, (plays ? game : student) + height * 0.8);
    }
  }

  /** The lanes' signs: whose turn it is; where a key brings the bar or the next round, a ring around the keys' sign asks for it. */
  private lightSigns(g: Phaser.GameObjects.Graphics, run: RhythmRun, now: number, plays: boolean): void {
    const { signs } = this, running = this.phase === 'bar';
    if (!signs) return;
    const asks = running ? !run.transport.started : this.phase === 'over' && this.takesKey;
    const turn = asks ? 'start' : !running ? '' : plays || (run.question.step === 'hear' && run.waiting(now)) ? 'game' : 'student';
    if (signs.turn !== turn) {
      signs.turn = turn;
      signs.game?.show(laneSign('game', turn === 'game'), new Map());
      signs.student.show(laneSign('student', turn === 'student' || asks), new Map());
    }
    if (!asks) return;
    const { student, height } = this.lane, size = height * 1.6, wave = motionAllowed() ? 0.5 - 0.5 * Math.cos(now / 250) : 0.5, out = height * (0.12 + 0.14 * wave);
    g.lineStyle(Math.max(3, height * 0.08), COLOURS.line, 1);
    g.strokeRoundedRect(signs.student.x * this.px.scale - out, student - size / 2 - out, size + 2 * out, size + 2 * out, height * 0.15);
  }

  /** The lanes at `tick` of the bar: the game's in `hear`, filling as its notes sound, and the student's with each press. */
  private paintLanes(g: Phaser.GameObjects.Graphics, run: RhythmRun, layout: StaffLayout, tick: number | null): void {
    const S = layout.staffSpace, { game, student, height } = this.lane;
    const asked = askedBoxes(layout, run.asked()), ends = beatMarks(layout);
    const lane = (y: number) => {
      g.lineStyle(Math.max(1, S * 0.05), COLOURS.faint, 0.6);
      for (const x of ends) g.lineBetween(x, y - height * 0.72, x, y + height * 0.72);
      for (const box of asked) this.dashed(g, box.x, y - height / 2, box.w, height, S);
    };
    if (run.question.step === 'hear') {
      lane(game);
      // the game's boxes fill as they sound
      const until = tick === null ? -Infinity : rhythmX(layout, tick + 4 * 480);
      g.fillStyle(COLOURS.game, 1);
      for (const box of asked) if (until > box.x) g.fillRoundedRect(box.x, game - height / 2, Math.min(box.w, until - box.x), height, Math.min(height, box.w) * 0.15);
    }
    lane(student);
    // a sound that never came: a cross in its box, so it does not hang on the colour alone
    run.marks().forEach((mark, i) => { if (mark === 'missed') this.cross(g, asked[i]!.x + asked[i]!.w / 2, student, height * 0.24, COLOURS.wrong, S); });
    for (const press of pressBoxes(layout, run.lane(), tick ?? 0)) {
      const colour = colourOf(press.mark)!;
      g.fillStyle(colour, 1).fillRoundedRect(press.x, student - height / 2, press.w, height, Math.min(height, press.w) * 0.15);
      if (press.mark === 'extra') this.cross(g, press.x + press.w / 2, student, Math.min(height, press.w) * 0.24, 0xffffff, S);
      if (press.arrow !== 0) {
        // the arrow over the press points back for early, on for late
        const y = student - height * 0.95, r = height * 0.28, tip = press.x + press.arrow * 2.2 * r;
        g.fillTriangle(press.x, y - r, press.x, y + r, tip, y);
      }
    }
  }

  /** A cross `r` each way around (x, y). */
  private cross(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, colour: number, S: number): void {
    g.lineStyle(Math.max(2, S * 0.14), colour, 1).lineBetween(x - r, y - r, x + r, y + r).lineBetween(x - r, y + r, x + r, y - r);
  }

  /** A box in dashes: where a sound should be. */
  private dashed(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, S: number): void {
    const dash = S * 0.35, gap = S * 0.22;
    g.lineStyle(Math.max(1, S * 0.08), COLOURS.faint, 1);
    for (let at = 0; at < w; at += dash + gap) for (const side of [y, y + h]) g.lineBetween(x + at, side, x + Math.min(w, at + dash), side);
    for (let at = 0; at < h; at += dash + gap) for (const side of [x, x + w]) g.lineBetween(side, y + at, side, y + Math.min(h, at + dash));
  }

  /** The beats' numbers are the teacher's to allow; then the student's button, else they stand while the level's value is new (rule 7). */
  private get numbersShown(): boolean {
    if (!this.round || !rhythmCountOn(contextOf(this).profiles.learnSettings)) return false;
    return this.numbers ?? numbersStand(this.progress, this.round.ask.level);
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
    if (this.phase === 'bar' && !this.round?.begun && !this.run?.transport.started) this.newRound();
    else this.redraw();
  }

  protected override stripActions(): ToolbarItem[] {
    const { round, run, bpm } = this, { all } = this.levels(), tip = t('rhythm.levelTip'), tempo = t('sight.tempoTip'), level = round?.ask.level ?? all[0]!;
    const pick = (next: number) => {
      // the level already open: a stray click keeps the round begun
      if (next === level && this.phase !== 'over') return;
      this.picked = next;
      this.newRound();
    };
    return [
      {
        label: displayText(tip), value: String(all.indexOf(level) + 1), icon: TOOL_ICONS.steps, tooltip: tip, onClick: () => undefined, wheel: false,
        menu: { items: () => all.map((l, i) => ({ label: String(i + 1), active: l === level, tooltip: tip, onPick: () => pick(l) })), cell: CELL, columns: Math.ceil(all.length / 2) },
      },
      { label: displayText(tempo), icon: TOOL_ICONS.speed, value: String(bpm), tooltip: tempo, onClick: () => undefined, wheel: false, menu: { items: () => RHYTHM_TEMPI.map((n) => ({ label: String(n), active: n === bpm, tooltip: tempo, onPick: () => this.setBpm(n) })), cell: { w: 20, h: 16 }, columns: 4 } },
      // a bar not answered yet may be counted, and heard, again
      { label: displayText(t('rhythm.againTip')), icon: TOOL_ICONS.repeat, iconOnly: true, tooltip: t('rhythm.againTip'), disabled: this.phase !== 'bar' || run?.touched === true, onClick: () => { if (this.run?.touched === false) this.sameBar(); } },
      { label: displayText(t('rhythm.newTip')), icon: ICONS.dice, iconOnly: true, tooltip: t('rhythm.newTip'), main: true, onClick: () => { if (this.round) this.newRound(); } },
    ];
  }

  /** The settings bar (ft_1_20.AC31): the hand, the beats' numbers and the click. */
  protected override settingsItems(): ToolbarItem[] {
    const { hands } = this, icons = { RH: TOOL_ICONS.handRight, LH: TOOL_ICONS.handLeft, turns: TOOL_ICONS.handsPair };
    const hand = t('rhythm.handTip', { hand: t(`rhythm.hand.${hands}`) }), numbers = t('rhythm.numbersTip'), click = t('sight.clickTip');
    return [
      { label: hand, icon: icons[hands], tooltip: hand, onClick: () => undefined, menu: { items: () => RHYTHM_HANDS.map((h) => ({ label: t(`rhythm.hand.${h}`), icon: icons[h], active: h === hands, tooltip: t(`rhythm.hand.${h}`), onPick: () => this.setHands(h) })), cell: CELL, columns: 3 } },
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
