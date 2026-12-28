import type Phaser from 'phaser';
import { ART_DETAIL } from '../core/layout/frame';
import type { JudgeEvent } from '../core/judge';
import { PlacingRun, placedLadders, type PlacedRound, type PlacingAsk } from '../core/placing';
import { t } from '../core/text/strings';
import type { MadeQuestion } from '../core/templates';
import { dayString } from '../io/teacher/teacherDesk';
import { madeQuestionsHere } from './adventure/madeQuestions';
import { goOnByKey } from './adventure/goOnByKey';
import { contextOf } from './context';
import { GENERATOR_LADDERS } from './generatorContent';
import { watchKeyBash } from './practice/bashDoor';
import { PlaySession } from './practice/PlaySession';
import { startScene } from './scenes';
import { C } from './ui/pixel/palette';
import { CAP_HEIGHT } from './ui/pixel/font';
import { panelBitmap } from './ui/pixel/frames';
import { KIUR_PERCHED } from './ui/pixel/kiur/kiurFrames';
import { KIUR_SIZE } from './ui/pixel/kiur/kiurModel';
import { PixelImage } from './ui/pixel/PixelObjects';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { ladderDots, symbolBitmap } from './ui/pixel/skillArt';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { tunePile } from './ui/pixel/tuneSheets';

/** Kiur and his pile stand in a line over the staff, right of the corner Back, which fills the rest (art pixels from the main area's top). */
const LINE = { x: 27, kiur: 1, pile: 5 } as const;
const STAFF_TOP = 23;
/** A finished tune stands this long before the next one comes by itself (ms of wall time). */
const TURN_MS = 1200;
/** Making a tune takes a second or two; past this the round ends with what was found rather than keep the student waiting (ms). */
const MAKING_MS = 15_000;
/** How often a page still being made is looked for (ms). */
const LOOK_AGAIN_MS = 150;
/** While the first one is made, one more square by Kiur fills each step (ms). */
const MAKING_STEP_MS = 450;
/** The panel of what was found: a row a ladder, its dots larger than on the player's card (art pixels). */
const FOUND = { pad: 8, row: 14, head: 26, mark: 16, number: 14, dot: 6, gap: 2 } as const;

type Now = { ask: PlacingAsk; tune: MadeQuestion };

/**
 * Kiur's new tunes, the placing round (ft_1_74): short made tunes one after another, each read at sight and played in Wait
 * mode to its end, the next picked by how it went (`PlacingRun`). No score, no total and no words (d312): the pile of sheets
 * by Kiur grows. The page can be turned unplayed, and turned back until a key is pressed. At the end, what was found: each
 * ladder that rose, its found levels half gold; a student who found nothing goes back to the room. Back at any point keeps
 * what was found. The rules are `core/placing/`; this scene plays and draws them.
 */
export class KiurTunesScene extends PixelScene {
  /** A screen of the application layer (d338): the staff and numbers sharp, Kiur pixel. */
  protected override sharpText = true;
  protected override autoPlayHere = true;
  protected override keyboardNavigation = false;

  private player = '';
  private run!: PlacingRun<MadeQuestion>;
  private now: Now | null = null;
  private session: PlaySession | null = null;
  private judged: JudgeEvent[] = [];
  private shownAt = 0;
  /** The tune is played to its end and the next one is on its way. */
  private turning = false;
  private makingSince: number | null = null;
  /** The next look for a page. */
  private pending: Phaser.Time.TimerEvent | null = null;
  private found: PlacedRound | null = null;
  private kept = false;

  constructor() {
    super('kiurTunes');
  }

  init(): void {
    const { profiles } = contextOf(this);
    this.player = profiles.profile.id;
    this.run = new PlacingRun(placedLadders(GENERATOR_LADDERS), profiles.ladderLevels, `tunes-${Date.now().toString(36)}`, (request) => this.made.made(request));
    this.now = null;
    this.judged = [];
    this.turning = false;
    this.makingSince = null;
    this.pending = null;
    this.found = null;
    this.kept = false;
  }

  /** The generator's worker, which makes the tunes ahead (ft_1_52 rule 2). */
  private get made() {
    const { pieces } = contextOf(this);
    return madeQuestionsHere(() => pieces.handWrittenCharts());
  }

  override create(): void {
    this.riseFrom();
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    for (const key of ['ENTER', 'SPACE']) this.input.keyboard?.on(`keydown-${key}`, () => { if (this.found) this.leave(); });
    // no key turns the page of a tune still played, only what was found at the end
    goOnByKey(this, () => (this.found ? { atEnd: true, press: () => this.leave() } : null));
    watchKeyBash(this, contextOf(this).keyboard, () => this.toRoom());
    this.events.once('shutdown', () => {
      this.keep();
      this.session?.destroy();
      this.session = null;
      contextOf(this).awaited?.(null);
    });
    super.create();
    this.next();
  }

  protected override back(): void {
    this.leave();
  }

  protected override clear(): void {
    this.session?.clearView();
  }

  /** The next tune on the stand, or the wait for it, or the round's end. */
  private next(): void {
    this.pending?.remove();
    this.pending = null;
    if (this.found) return;
    this.made.prepare(this.run.requests());
    const tune = this.run.tune();
    if (tune === 'making') {
      const first = this.makingSince === null;
      this.makingSince ??= this.playNow();
      if (this.playNow() - this.makingSince > MAKING_MS) return this.end();
      // the page before stays up until the next one is there; at the first one, squares by Kiur fill in turn
      this.turning = true;
      if (first || !this.session) this.redraw();
      this.pending = this.time.delayedCall(LOOK_AGAIN_MS, () => this.next());
      return;
    }
    this.makingSince = null;
    this.turning = false;
    this.session?.destroy();
    this.session = null;
    this.now = tune;
    if (tune === null) return this.end();
    this.judged = [];
    this.shownAt = this.playNow();
    this.session = new PlaySession(this, {
      chart: tune.tune.chart,
      keyboard: contextOf(this).keyboard,
      hints: { noteNames: false, fingers: false },
      // what was read goes to the practice record like any other playing (rule 1)
      answers: (answers) => void contextOf(this).profiles.keepAnswers(answers, false),
      awaitedKeys: (step) => contextOf(this).awaited?.(step),
      callbacks: {
        onJudged: (event, state) => {
          if (this.turning) return;
          this.session?.feedback(event, state);
          // a wrong or stray key may still be meant for the page turned by accident
          if (event.verdict === 'correct' && this.run.canTurnBack) { this.run.begun(); this.redraw(); }
        },
        onCompleted: () => this.finished(),
        onEvents: (events) => { if (!this.turning) this.judged.push(...events); },
      },
    });
    this.redraw();
  }

  /** A tune played to its end: its XP as a line read, its answers to the round, and the next one after a moment. */
  private finished(): void {
    const { now } = this;
    if (!now || this.turning) return;
    this.turning = true;
    this.pay(now);
    this.run.finish(now, this.judged, this.playNow() - this.shownAt);
    this.made.prepare(this.run.requests());
    this.pending = this.time.delayedCall(TURN_MS, () => this.next());
    this.redraw();
  }

  private pay({ ask }: Now): void {
    const right = this.judged.flatMap((e) => (e.type === 'NoteJudged' && e.verdict === 'correct' ? [e] : []));
    // a chord is one step of the line, by its last key
    const steps = [...new Map(right.map((e) => [e.stepIndex, e])).values()];
    const misses = this.judged.filter((e) => e.type === 'NoteJudged' && e.verdict === 'wrong').length;
    const first = steps[0]?.timeMs ?? 0;
    this.linePay()(`tune:${ask.ladder}:${ask.level}`, { notes: steps.map((e) => e.midi), ms: steps.map((e) => e.timeMs - first), misses });
  }

  /** The page turned before the tune's end. */
  private skip(): void {
    const { now } = this;
    if (!now || this.turning) return;
    this.run.skip(now, this.judged, this.playNow() - this.shownAt);
    this.next();
  }

  private turnBack(): void {
    if (!this.run.canTurnBack) return;
    this.run.turnBack();
    this.next();
  }

  /** What the round found, kept once: at its end, on leaving, or when the screen closes under it. */
  private keep(): PlacedRound {
    const round = this.found ?? this.run.result(dayString(new Date()));
    if (!this.kept) {
      this.kept = true;
      const { profiles } = contextOf(this);
      if (round.tunes > 0 || round.over) void this.watchSave(`profile:${this.player}`, profiles.keepPlacing(this.player, round));
    }
    return round;
  }

  private end(): void {
    this.now = null;
    this.session?.destroy();
    this.session = null;
    contextOf(this).awaited?.(null);
    const round = this.keep();
    // nothing found or raised is nothing to show: a beginner is back in the room
    if (Object.keys(round.levels).length === 0 && this.roseOnVisit().length === 0) return this.toRoom();
    this.found = round;
    this.redraw();
  }

  /** Back: what was found so far is shown first, then the room. */
  private leave(): void {
    if (this.found) this.toRoom();
    else this.end();
  }

  private toRoom(): void {
    this.keep();
    startScene(this, 'profile', undefined);
  }

  protected draw(): void {
    const { scale } = this.px;
    this.sky();
    if (this.found) return this.drawFound(this.found);
    this.fineImage(LINE.x * ART_DETAIL, LINE.kiur * ART_DETAIL, KIUR_PERCHED).setName('kiurTunes');
    if (this.run.played > 0) this.fineImage(LINE.x * ART_DETAIL + KIUR_SIZE.w + 6, LINE.pile * ART_DETAIL, tunePile(this.run.played)).setName('tunePile');
    if (!this.session) {
      if (this.makingSince === null) return;
      const filled = Math.floor((this.playNow() - this.makingSince) / MAKING_STEP_MS) % 4;
      this.root.add(new PixelImage(this, LINE.x + Math.ceil(KIUR_SIZE.w / ART_DETAIL) + 4, LINE.pile + 4, ladderDots(filled, 3, 4, 3)).setName('making'));
      return;
    }
    const top = this.mainTop + STAFF_TOP * scale;
    const { profiles } = contextOf(this);
    const { staffGap, noteNaming, barNumberSettings, durationHelp, chordLabels } = profiles;
    // the whole tune in view, to look through before the first key
    this.session.drawStaff({ top, width: this.scale.width, height: Math.max(1, (this.mainRows - STAFF_TOP - 2) * scale) }, { staffSettings: { ...profiles.staffSettings, lines: 'all' }, staffGap, noteNaming, barNumberSettings, durationHelp, chordLabels });
  }

  /** Each ladder that rose: its symbol or its branch's note, the level, and a dot for each level read, the found ones half gold; not how many are left (AX-2.1). */
  private drawFound(round: PlacedRound): void {
    const rows = contextOf(this).profiles.conceptRows.filter((row) => round.levels[row.id] !== undefined);
    // tunes that raised only a skill or the rank (ft_1_79)
    if (rows.length === 0) return void this.markLine(this.px.width / 2, this.mainRows / 2, this.roseOnVisit(), C.gold);
    const symbols = rows.map((row) => symbolBitmap(row.kind, true, 'card'));
    const symbolRoom = Math.max(...symbols.map((b) => b.width)) + 4;
    const dots = rows.map((row) => ladderDots(row.reached, row.reached, FOUND.dot, FOUND.gap, row.earned));
    const { pad } = FOUND;
    const w = 2 * pad + symbolRoom + FOUND.mark + FOUND.number + 6 + Math.max(...dots.map((d) => d.width));
    const h = 2 * pad + FOUND.head + rows.length * FOUND.row;
    const x = Math.floor((this.px.width - w) / 2), y = Math.max(0, Math.floor((this.mainRows - h) / 2));
    this.root.add(new PixelImage(this, x, y, panelBitmap(w, h, 'panel')).setName('foundPanel'));
    this.fineImage((x + pad) * ART_DETAIL, (y + pad - 2) * ART_DETAIL, KIUR_PERCHED);
    this.fineImage((x + pad + Math.ceil(KIUR_SIZE.w / ART_DETAIL) + 2) * ART_DETAIL, (y + pad + 4) * ART_DETAIL, tunePile(round.tunes));
    // the skills and the rank the tunes raised, beside the panel (ft_1_79)
    this.markLine((x + w + this.px.width) / 2, y + pad + 4, this.roseOnVisit(), C.gold);
    rows.forEach((row, i) => {
      const at = y + pad + FOUND.head + i * FOUND.row;
      const symbol = symbols[i]!;
      const middle = at + Math.floor(CAP_HEIGHT / 2) + 1;
      if (i === 0 || row.mark === undefined) this.root.add(new PixelImage(this, x + pad, middle - Math.floor(symbol.height / 2), symbol));
      if (row.mark !== undefined) this.label(x + pad + symbolRoom, at, row.mark, C.white);
      const number = this.label(0, at, String(row.reached), C.gold).setName(`found:${row.id}:${row.reached}`);
      number.x = x + pad + symbolRoom + FOUND.mark + FOUND.number - number.width;
      this.root.add(new PixelImage(this, x + pad + symbolRoom + FOUND.mark + FOUND.number + 6, middle - Math.floor(FOUND.dot / 2), dots[i]!));
    });
  }

  private items(): { back: ToolbarItem; next: ToolbarItem; close: ToolbarItem } {
    return {
      back: { label: t('kiurTunes.back'), icon: TOOL_ICONS.undo, iconOnly: true, tooltip: t('kiurTunes.back'), disabled: !this.run.canTurnBack, onClick: () => this.turnBack() },
      next: { label: t('kiurTunes.next'), icon: TOOL_ICONS.skip, iconOnly: true, tooltip: t('kiurTunes.next'), disabled: this.now === null, main: true, onClick: () => this.skip() },
      close: { label: t('kiurTunes.close'), icon: TOOL_ICONS.tick, iconOnly: true, tooltip: t('kiurTunes.close'), main: true, onClick: () => this.leave() },
    };
  }

  protected override toolbarItems(): ToolbarItem[] {
    const { back, next, close } = this.items();
    return this.found ? [close] : [back, next];
  }

  protected override stripActions(): ToolbarItem[] {
    return this.toolbarItems();
  }
}
