import type { HelpColours } from '../core/help/topics';
import type Phaser from 'phaser';
import levelsJson from '../../content/curriculum/levels.json';
import progressionJson from '../../content/curriculum/progression.json';
import sightJson from '../../content/trainer/sight.json';
import { pageNeeds, pageRead } from '../core/band/evening';
import { askedRound, PERSUADE_RULES } from '../core/band/persuade';
import type { CharacterId, DayString } from '../core/contracts';
import { keyName } from '../core/editor/key';
import { levelsFileSchema } from '../core/chart';
import { buildSteps, type JudgeEvent } from '../core/judge';
import type { Rect } from '../core/layout/rect';
import { coverSpans, type CoverMode } from '../core/layout/sightCover';
import { parseProgressionConfig } from '../core/progression/config';
import { baselineDue, localDay, pulseShare } from '../core/sight/log';
import { sightMeasures, type SightMeasures } from '../core/sight/measures';
import { countsFor, sightToday, type SightTask } from '../core/sight/assigned';
import { focusId } from '../core/sight/focus';
import { composePassage, passageLevel, pieceTraits, type Passage, type SightFocus } from '../core/sight/passage';
import { barMarks, chosenFrame, countPassage, learnedPiece, type CountedPassage } from '../core/sight/round';
import { afterFirstSight, firstSightQuest } from '../core/learn/sideQuests';
import type { SightLog } from '../core/sight/log';
import { parseSightRules, rulesFor, type SightRules } from '../core/sight/rules';
import { heldFrame, type Frame } from '../core/sight/staircase';
import { STYLES, type StyleName } from '../core/solo/chorus';
import { displayText } from '../core/text/language';
import { t } from '../core/text/strings';
import { trainerRound } from '../core/knowledge/trainerTopics';
import type { KeyboardInput } from '../io/keyboard';
import { contextOf } from './context';
import { TRAINER_TOPICS } from './lessonContent';
import { GENERATOR_LADDERS, passageContext } from './generatorContent';
import { PlaySession } from './practice/PlaySession';
import { watchKeyBash } from './practice/bashDoor';
import { CANCELLED, isLeaving, openOverlay, startScene } from './scenes';
import { CAP_HEIGHT } from './ui/pixel/font';
import { C } from './ui/pixel/palette';
import { PixelImage } from './ui/pixel/PixelObjects';
import { PixelScene, type MarkPart, type MenuItem, type StripFree, type ToolbarItem } from './ui/pixel/PixelScene';
import { barStrip, SIGHT_ICONS } from './ui/pixel/sightArt';
import { TOOL_ICONS, valueIcon } from './ui/pixel/toolArt';
import { slipRow } from './ui/sharp/slipShapes';
import { SharpImage } from './ui/sharp/SharpImage';
import type { KeriScreen } from './visit/islandVisit';
import { signed } from './madeSigns';

const LEVELS = levelsFileSchema.parse(levelsJson).levels;
const MAX_LEVEL = Math.max(...LEVELS.map((l) => l.level));
const RULES = parseSightRules(sightJson);
const XP_RULES = parseProgressionConfig(progressionJson).sight;

/** The numbers' line, the strip of bars under it, and the staff under both, in art pixels from the main area's top. */
const NUMBERS_Y = 4;
const STRIP_Y = 15;
const STAFF_TOP = 22;
/** After a passage a key starts the next one, once the numbers had time to be read and not with a key still being let go (ms of wall time). */
const AGAIN_PAUSE_MS = 2000;
/** A frame changed by the wheel writes its passage once the turning stops, so one turn gives one passage (ms). */
const FRAME_SETTLE_MS = 400;
/** The teacher's task and its count, beside Back on the strip's line. */
const TASK = { x: 30, y: 13 };
/** Beside them, the notes a page needs. */
const ASKED_NEEDS_X = 74;
/** A tick of the pages a musician asks for, in the task's place. */
const TICK = 7;
/** A page a key brought stands so long before the next key starts it, so a second tap does not spend the first look at it (ms). */
const LOOK_MS = 1000;
/** A level reached, at the right of the numbers. */
const LEVEL_RIGHT = 18;
/** The widest intervals the focus offers, in steps of the scale: a second, a third, a fourth, a fifth, an octave. */
const WIDEST = [1, 2, 3, 4, 7] as const;
const MENU_CELL = { w: 16, h: 16 };
const FOCUS_COLUMNS = 4;
/** The room between the strip's buttons and the level a passage is raised to. */
const RAISED_GAP = 6;

/**
 * Opened from a piece's First sight quest (ft_1_68 rule 2): the passages take their focus from `piece`, and Back returns to
 * `from`, the piece map or the room.
 */
export interface FirstSightData {
  piece?: string;
  from?: 'pieceMap' | 'profile';
  /**
   * A musician asks for pages read at sight (ft_1_83 rule 1): who, how many counted so far, on which day, and the place to go
   * back to. The passages are any music at the student's own frame, and nothing else of the trainer is on offer meanwhile.
   */
  ask?: { readonly character: CharacterId; readonly helped: number; readonly day: DayString; readonly scene: KeriScreen };
}

/** `AX-3 provisional:` a style of jazz by its instrument: the guitar for manouche, the saxophone for cool, the piano for the blues. */
const STYLE_ICONS = { manouche: TOOL_ICONS.guitar, cool: TOOL_ICONS.saxophone, blues: TOOL_ICONS.pianoKeys } as const;

/** What the focus menu chose, kept apart from the passage's focus so a key or a width is remembered when the kind changes. */
interface FocusChoice {
  kind: SightFocus['kind'];
  widest: number;
  fifths: number;
  chromatic: boolean;
  style: StyleName;
}

const ANY_FOCUS: FocusChoice = { kind: 'any', widest: 2, fifths: 0, chromatic: false, style: 'manouche' };

/** The result of the passage just played: its measures and, on its first play, what was counted. */
interface PlayResult {
  measures: SightMeasures;
  counted: CountedPassage | null;
  levelUp: readonly MarkPart[] | null;
}

/**
 * First sight (ft_1_49 slice 2): a short passage composed on the spot for the frame (level, bars, tempo) and the focus,
 * shown whole; the first key starts the count-in, and the passage plays in Tempo mode on the strict clock, which never
 * waits (rules 3 and 4). The cover hides the notes being played (rule 5). After it, numbers and the strip of bars by the
 * staff, no words (rule 8, d312); a key or the new-passage picture brings the next, the loop picture the same one again.
 * Only a first play is counted: its record, the staircase's next frame and the XP (rules 9 to 12, `core/sight/round.ts`).
 * The baseline set is ten counted passages at one frame, any music, no cover. The rules are all in `core/sight/`; this
 * scene draws and forwards.
 */
export class FirstSightScene extends PixelScene {
  /** A screen of the application layer (d338): its words and icons sharp, Kiur, the frame and the prizes pixel. */
  protected override sharpText = true;
  protected override autoPlayHere = true;
  protected override keyboardNavigation = false;

  private frame!: Frame;
  private focus: FocusChoice = ANY_FOCUS;
  /** Where the sign of a level above the student's stands on the strip (layout cells); null while there is none. */
  private raisedAt: Rect | null = null;
  private cover: CoverMode = 'none';
  /** The cover of the play on screen, fixed at its first key so the record says what was played with. */
  private playCover: CoverMode = 'none';
  private coverFixed = false;
  private clickOn = true;
  private passage!: Passage;
  private session: PlaySession | null = null;
  private judged: JudgeEvent[] = [];
  private result: PlayResult | null = null;
  /** The passage on screen was played before: this play is practice, never counted. */
  private again = false;
  /** A baseline set running: its frame and how many of its passages were counted. */
  private baseline: { frame: Frame; done: number } | null = null;
  private metronomeOn = false;
  private lastBeat: number | null = null;
  private counting = false;
  private overAtMs: number | null = null;
  /** Until then no key starts the page on the screen. */
  private lookUntilMs = 0;
  private seeds = 0;
  private unsubscribe: (() => void) | null = null;
  private settle: Phaser.Time.TimerEvent | null = null;
  /** The piece of the quest this was opened from, else null: the piece being learned gives the piece focus (d335). */
  private questPiece: string | null = null;
  private backTo: 'pieceMap' | 'profile' = 'profile';
  /** The musician who asks for the pages, with those read so far; null in the trainer itself. */
  private ask: NonNullable<FirstSightData['ask']> | null = null;
  /** The pages read for the musician, being written to the player's world. */
  private keeping: Promise<unknown> = Promise.resolve();
  /** What the teacher asks of the trainer a day (rule 13); null when nothing. */
  private task: SightTask | null = null;

  constructor() {
    super('firstSight');
  }

  init(data?: FirstSightData): void {
    this.questPiece = data?.piece ?? null;
    this.backTo = data?.from ?? 'profile';
    this.ask = data?.ask ?? null;
    this.keeping = Promise.resolve();
    this.lookUntilMs = 0;
  }

  /** The musician has heard every page it asked for. */
  private get askedAll(): boolean {
    return this.ask !== null && this.ask.helped >= PERSUADE_RULES.rounds;
  }

  /** Back from Settings the pages read so far stand where they stood. */
  protected override settingsReturnData(): object | undefined {
    return this.ask ? { ask: this.ask } : super.settingsReturnData();
  }

  override create(): void {
    const { profiles } = contextOf(this);
    this.frame = heldFrame(profiles.sightLog.frame, RULES);
    // the scene is used again: nothing of the last player's task or its focus stays
    this.task = null;
    // while a piece is being learned, passages like it come first (d335)
    this.focus = { ...ANY_FOCUS, kind: this.learnedTraits() ? 'piece' : 'any' };
    this.result = null;
    this.baseline = null;
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    watchKeyBash(this, contextOf(this).keyboard, () => this.leave(), { held: () => this.cutShort() });
    // after a passage any key brings the next one (rule 8)
    this.unsubscribe = contextOf(this).keyboard.onNote((event) => {
      if (event.kind !== 'on' || event.velocity === 0 || !this.scene.isActive()) return;
      if (this.overAtMs !== null && this.playNow() - this.overAtMs >= AGAIN_PAUSE_MS) {
        this.next();
        this.lookUntilMs = this.playNow() + LOOK_MS;
      }
    });
    this.events.once('shutdown', () => {
      this.unsubscribe?.();
      this.stopMetronome();
      this.session?.destroy();
      this.session = null;
    });
    this.newPassage(false);
    super.create();
    // a musician's pages are not the teacher's task, and never change what the trainer opens at
    if (!this.ask) void this.readTask();
  }

  protected override back(): void {
    this.leave();
  }

  protected override clear(): void {
    this.session?.clearView();
  }

  override helpColours(): HelpColours {
    return 'clock';
  }

  /** The signs that any key starts the count and of a level above the student's, which the help lights. */
  override helpAreas(): ReturnType<PixelScene['helpAreas']> {
    return { ...super.helpAreas(), count: this.session?.staffView?.startArea, raised: this.raisedAt ? this.screenArea(this.raisedAt) : null };
  }

  protected draw(): void {
    const { width, scale } = this.px;
    const { profiles } = contextOf(this);
    this.sky();
    this.drawTask();
    this.drawAsked();
    const result = this.result;
    if (result) this.drawNumbers(result);
    else if (this.baseline) this.markLine(width / 2, NUMBERS_Y, [SIGHT_ICONS.baseline, displayText(t('sight.count', { n: this.baseline.done, of: RULES.baseline.passages }))], C.white);
    if (result?.levelUp != null) this.markLine(width - LEVEL_RIGHT, NUMBERS_Y, result.levelUp, C.gold);
    if (!this.session) return;
    const top = this.mainTop + STAFF_TOP * scale;
    const height = Math.max(1, (this.mainRows - STAFF_TOP - 2) * scale);
    // the whole passage in view, to look through before the first key (rule 3)
    const { staffGap, noteNaming, barNumberSettings, durationHelp, chordLabels } = profiles;
    this.session.drawStaff({ top, width: this.scale.width, height }, { staffSettings: { ...profiles.staffSettings, lines: 'all' }, staffGap, noteNaming, barNumberSettings, durationHelp, chordLabels, unnamed: true, loudnessRoom: true });
    const waits = this.session.transport?.countAhead ?? null;
    if (waits !== null) this.session.staffView?.setSectionMarks({ tint: [], letters: [], start: waits });
    if (!this.session.transport?.started) this.session.breatheCursor(true);
    this.coverNow();
  }

  /**
   * The teacher's task (rule 13), read once the screen stands: the trainer opens at its focus, unless a piece's quest set
   * one or the student was quicker, with a choice of their own or a key. The student may read anything else as well (d305).
   */
  private async readTask(): Promise<void> {
    const { profiles } = contextOf(this);
    const { passage } = this;
    const curriculum = await profiles.curriculumOf(profiles.profile.id).catch(() => null);
    if (!this.scene.isActive()) return;
    this.task = curriculum?.sight ?? null;
    if (this.task === null) return;
    const untouched = this.passage === passage && this.session?.transport?.started === false && this.settle === null && this.baseline === null;
    if (this.questPiece !== null || !untouched) this.redraw();
    else this.setFocus(this.task.focus.kind === 'piece' && !this.learnedTraits() ? { kind: 'any' } : this.task.focus);
  }

  /** The teacher's sheet with the day's passages read of those asked, beside Back; gold once they are done. */
  private drawTask(): void {
    if (this.task === null || this.baseline !== null) return;
    const { profiles } = contextOf(this);
    const { done, of } = sightToday(this.task, profiles.sightLog, localDay(new Date()));
    const parts: MarkPart[] = [TOOL_ICONS.homework, displayText(t('sight.count', { n: done, of }))];
    // dim while the student reads something else, which the count does not take
    const other = !countsFor(this.task, { focus: focusId(this.passageFocus()), noPiece: this.learnedTraits() === null });
    this.markLine(TASK.x + this.markWidth(parts) / 2, TASK.y, parts, done >= of ? C.gold : other ? C.lock : C.white);
  }

  /** The pages the musician asked for, ticked off as they are read, in the task's place. */
  private drawAsked(): void {
    if (!this.ask) return;
    // the same page again is practice: what it would count toward is dim
    const { result } = this, practice = result ? result.counted === null : this.again, color = practice ? C.lock : C.white;
    const sign = this.markLine(TASK.x + 5, TASK.y, [SIGHT_ICONS.newPassage], color);
    const row = new SharpImage(this, sign.x + sign.width + 3, TASK.y, slipRow(this.ask.helped, PERSUADE_RULES.rounds, TICK), new Map(), this.root.scaleX).setName('askedRow').setAlpha(practice ? 0.4 : 1);
    this.root.add(row);
    // the notes a page needs to count, gold once they came
    const needs = pageNeeds(buildSteps(this.passage.chart).reduce((sum, step) => sum + step.noteIndices.length, 0)), parts = [TOOL_ICONS.noteNames, `${needs}+`];
    this.markLine(ASKED_NEEDS_X + this.markWidth(parts) / 2, TASK.y, parts, practice ? C.lock : result && pageRead(result.measures) ? C.gold : C.white);
  }

  /** The numbers after a passage (rule 8): right on time, pulse kept, recovery, the XP, and the strip of bars under them. */
  private drawNumbers({ measures, counted }: PlayResult): void {
    const { width } = this.px;
    const parts: (string | typeof SIGHT_ICONS.pulse)[] = [
      TOOL_ICONS.noteNames, displayText(t('sight.count', { n: measures.rightOnTime, of: measures.notes })), '  ',
      SIGHT_ICONS.pulse, displayText(t('practice.percent', { n: Math.round(pulseShare(measures) * 100) })),
    ];
    if (measures.slips > 0) parts.push('  ', SIGHT_ICONS.recovery, displayText(t('sight.count', { n: measures.recovered, of: measures.slips })));
    if (counted) parts.push('  ', displayText(t('sight.xp', { xp: counted.xp.total })));
    this.markLine(width / 2, NUMBERS_Y, parts, C.white);
    const marks = barMarks(measures, RULES);
    const strip = barStrip(marks);
    this.root.add(new PixelImage(this, Math.floor((width - strip.width) / 2), STRIP_Y, strip));
  }

  /** The traits of the quest's piece, else of the piece being learned, when there is one and it is in the catalogue (d335). */
  private learnedTraits() {
    const { profiles, pieces } = contextOf(this);
    const id = this.questPiece ?? learnedPiece(profiles.learningRecords);
    const chart = id ? pieces.find(id)?.chart : undefined;
    return chart ? pieceTraits(chart, GENERATOR_LADDERS) : null;
  }

  /** The passage's focus from the choice; the piece's when it is still being learned, else any music. */
  private passageFocus(): SightFocus {
    if (this.ask) return { kind: 'any' };
    const { kind, widest, fifths, chromatic, style } = this.focus;
    switch (kind) {
      case 'piece': {
        const piece = this.learnedTraits();
        return piece ? { kind: 'piece', piece } : { kind: 'any' };
      }
      case 'intervals': return { kind: 'intervals', widest };
      case 'key': return { kind: 'key', fifths, chromatic };
      case 'rhythm': return { kind: 'rhythm' };
      case 'staves': return { kind: 'staves' };
      case 'style': return { kind: 'style', style };
      default: return { kind: 'any' };
    }
  }

  /** The rules in the focus read now: a blues may be twelve bars long. */
  private get rules(): SightRules {
    return rulesFor(RULES, focusId(this.baseline ? { kind: 'any' } : this.passageFocus()));
  }

  /** The frame passages are written to now: the baseline set's while one runs. */
  private get playFrame(): Frame {
    return this.baseline?.frame ?? this.frame;
  }

  /** On from a passage that is over: the next one, or back to the musician who has heard enough. */
  private next(): void {
    if (this.askedAll) this.leave();
    else this.newPassage();
  }

  /** A page read at sight counts for the musician who asked (`pageRead`); kept in the player's world at once. */
  private keepAsked(measures: SightMeasures): void {
    const { ask } = this;
    if (!ask || this.askedAll || !pageRead(measures)) return;
    this.ask = { ...ask, helped: ask.helped + 1 };
    const { profiles } = contextOf(this), player = profiles.profile.id;
    this.keeping = this.keeping.then(async () => {
      const world = await profiles.worldOf(player);
      // a save that cannot be read is never written over
      if (world) await this.watchSave(`world:${player}`, profiles.saveWorld(player, askedRound(world, ask.character, ask.day)));
    });
  }

  /** A new passage, composed for the frame and the focus, shown whole and waiting for the first key. */
  private newPassage(draw = true): void {
    this.settle?.remove();
    this.settle = null;
    const { pieces, profiles } = contextOf(this);
    const focus = this.baseline ? { kind: 'any' as const } : this.passageFocus();
    // a length only the focus before had is left with it
    this.frame = heldFrame(this.frame, this.rules);
    this.seeds += 1;
    const seed = `${Date.now().toString(36)}-${this.seeds}`;
    const passage = composePassage({ seed, frame: this.playFrame, focus }, passageContext(pieces.handWrittenCharts()));
    // a style's passage is phrased by its swing, not by slurs of two bars
    this.passage = passage.derivation ? { ...passage, chart: signed(passage.chart, profiles.learnSettings) } : passage;
    this.again = false;
    this.play(draw);
  }

  /** The same passage again: practice, measured and shown, never counted (rule 9). */
  private samePassage(): void {
    this.again = true;
    this.play(true);
  }

  /**
   * The screen stops under a passage that runs (the piano's notes, Kiur at the door): its beat cannot be taken up again, and
   * what was read so far is no longer at first sight. Another passage waits in its place, uncounted (ft_1_90 rule 11).
   */
  private cutShort(): void {
    if (!this.session?.transport?.started || this.result) return;
    if (this.again) this.samePassage();
    else this.newPassage();
  }

  /** A fresh Tempo-mode session for the passage on screen: the first key starts the count-in (rule 3). */
  private play(draw: boolean): void {
    this.stopMetronome();
    this.session?.destroy();
    this.judged = [];
    this.shownMs = this.playNow();
    this.result = null;
    this.overAtMs = null;
    this.lastBeat = null;
    this.coverFixed = false;
    this.counting = false;
    this.session = new PlaySession(this, {
      chart: this.passage.chart,
      keyboard: this.patientKeys(),
      hints: { noteNames: false, fingers: false },
      // the notes read go to the player's note record (ft_1_51 rule 1)
      answers: (answers) => void contextOf(this).profiles.keepAnswers(answers, false),
      // the keys awaited, for the power user's auto-player (ft_1_57.AC5)
      awaitedKeys: (step) => contextOf(this).awaited?.(step),
      tempo: { percent: 100, scoreView: 'colour', start: 'anyKey' },
      callbacks: {
        onJudged: (event, state) => this.session?.feedback(event, state),
        onCompleted: () => this.finished(),
        onEvents: (events) => this.judged.push(...events),
      },
    });
    if (draw) this.redraw();
  }

  /** The keys as the session hears them: none until a page that a key brought was looked at (`LOOK_MS`). */
  private patientKeys(): KeyboardInput {
    const { keyboard } = contextOf(this);
    return {
      id: keyboard.id,
      getStatus: () => keyboard.getStatus(),
      onStatus: (listener) => keyboard.onStatus(listener),
      dispose: () => keyboard.dispose(),
      onNote: (listener) => keyboard.onNote((event) => {
        if (this.playNow() >= this.lookUntilMs) listener(event);
      }),
    };
  }

  /** When the passage came on the screen. */
  private shownMs = 0;

  /** The passage is over: its measures, and on its first play the record, the staircase's frame and the XP. */
  private finished(): void {
    const session = this.session;
    if (!session) return;
    session.stop();
    this.stopMetronome();
    const measures = sightMeasures(session.chart, this.judged);
    const { profiles } = contextOf(this);
    const set = this.baseline;
    const counted = this.again ? null : countPassage(profiles.sightLog, {
      at: new Date(), seed: this.passage.seed, frame: this.playFrame, focus: focusId(set ? { kind: 'any' } : this.passageFocus()), level: this.passage.level, chart: session.chart,
      cover: this.playCover, measures, ms: this.playNow() - this.shownMs, noPiece: this.learnedTraits() === null, ...(set ? { baseline: { last: set.done + 1 >= RULES.baseline.passages } } : {}),
    }, this.rules, XP_RULES, MAX_LEVEL);
    this.result = { measures, counted, levelUp: null };
    // its evidence (rule 11): the notes right on time, for sight-reading and the focus's topics
    const round = counted && trainerRound(TRAINER_TOPICS, { kind: 'sight', focus: set ? { kind: 'any' } : this.passageFocus() });
    if (round) void profiles.addEvidence([{ at: counted.record.at, topics: round.topics, source: 'trainer', ref: round.ref, items: measures.notes, firstTry: measures.rightOnTime }]);
    this.overAtMs = this.playNow();
    this.again = true; // played once: from now on the same passage is practice
    if (counted) {
      this.keepAsked(measures);
      this.frame = counted.next;
      if (set) this.baseline = set.done + 1 >= RULES.baseline.passages ? null : { ...set, done: set.done + 1 };
      const before = profiles.progress;
      void profiles.saveSight(counted.log, counted.xp.total).then(() => this.keepQuest(counted.log)).then(() => {
        const reached = this.risen(before);
        if (reached !== null && this.result && this.scene.isActive()) {
          this.result = { ...this.result, levelUp: reached };
          this.redraw();
        }
      });
    }
    this.redraw();
  }

  /** Every frame: the judge's clock runs, the click starts with the count-in, the count shows, the playhead and the cover move. */
  override update(): void {
    const session = this.session;
    const transport = session?.transport;
    if (!session || !transport || this.result) return;
    const { audio } = contextOf(this);
    const now = audio.clock.nowMs();
    session.advance(audio.clock.keysUntilMs());
    if (!transport.started || this.result) return;
    if (session.staffView?.startShown != null) session.staffView.setSectionMarks(null); // the count is on: its sign goes
    if (!this.coverFixed) {
      this.coverFixed = true;
      // the cover is chosen in the trainer, and a musician's pages have no way to take it off
      this.playCover = this.baseline || this.ask ? 'none' : this.cover;
    }
    if (!this.metronomeOn && this.clickOn) {
      const plan = transport.metronome();
      if (plan) {
        audio.metronome.start(plan);
        this.metronomeOn = true;
      }
    }
    const beat = transport.countIn(now);
    if (beat !== null && beat.beat !== this.lastBeat) {
      this.lastBeat = beat.beat;
      this.counting = true;
      session.breatheCursor(false);
      session.staffView?.setCountIn(beat.inBar + 1);
    } else if (beat === null && this.counting) {
      this.counting = false;
      session.staffView?.setCountIn(null);
    }
    session.movePlayhead(now);
    this.coverNow(now);
  }

  /** The cover over the notes at the playhead and behind it (rule 5); none before the start and after the passage. */
  private coverNow(now = contextOf(this).audio.clock.nowMs()): void {
    const session = this.session;
    const view = session?.staffView;
    const layout = session?.layout;
    if (!session || !view || !layout) return;
    const tick = session.transport?.started && !this.result ? session.transport.tickAt(now) : null;
    const mode = this.playCover;
    view.cover(tick === null ? [] : coverSpans(layout, session.written, session.staffTick(tick), mode));
  }

  private stopMetronome(): void {
    if (!this.metronomeOn) return;
    this.metronomeOn = false;
    contextOf(this).audio.metronome.stop();
  }

  /** A frame the student set (rule 10): the next passage is written to it at once, and the log keeps it. */
  private setFrame(change: Partial<Pick<Frame, 'level' | 'bars' | 'bpm'>>): void {
    this.baseline = null;
    this.frame = chosenFrame({ ...this.frame, ...change }, this.rules, MAX_LEVEL);
    const { profiles } = contextOf(this);
    void profiles.saveSight({ ...profiles.sightLog, frame: this.frame });
    // the value shows at once; the passage is written once the wheel or the picks stop
    this.settle?.remove();
    this.settle = this.time.delayedCall(FRAME_SETTLE_MS, () => {
      this.settle = null;
      this.newPassage();
    });
    this.redraw();
  }

  private setFocus(change: Partial<FocusChoice>): void {
    this.baseline = null;
    this.focus = { ...this.focus, ...change };
    this.newPassage();
  }

  /** The circle of fifths, opened to choose the key of the key focus. */
  private chooseKey(): void {
    void openOverlay(this, 'circle', { key: { fifths: this.focus.fifths, mode: 'major' }, choose: true }).then((key) => {
      if (key !== 'closed' && key !== CANCELLED) this.setFocus({ kind: 'key', fifths: key.fifths });
      else this.redraw();
    });
  }

  /** The baseline set (the reading baseline of ft_1_49): ten counted passages at this frame, any music, no cover. */
  private startBaseline(): void {
    this.baseline = { frame: heldFrame(this.frame, RULES), done: 0 };
    this.newPassage();
  }

  private focusLabel(): string {
    const { kind, widest, fifths, style } = this.focus;
    if (kind === 'style') return t(`sight.focus.${style}`);
    if (kind === 'intervals') return t('sight.focus.intervals', { n: widest + 1 });
    if (kind === 'key') return keyName(fifths, 'major', contextOf(this).profiles.noteNaming);
    return t(`sight.focus.${kind}`);
  }

  private focusIcon() {
    const { kind, style } = this.focus;
    if (kind === 'style') return STYLE_ICONS[style];
    return kind === 'piece' ? TOOL_ICONS.bookOpen : kind === 'staves' ? TOOL_ICONS.handsBoth : SIGHT_ICONS[kind];
  }

  /** A focus's name in the menu, with the level its passages are written at when that is above the student's own. */
  private focusName(name: string, focus: SightFocus): string {
    const level = passageLevel(focus, this.frame.level, LEVELS);
    return level > this.frame.level ? t('sight.focus.level', { focus: name, level }) : name;
  }

  /**
   * The focus menu: any music, the piece being learned (when there is one), each widest interval, rhythm, a key, both hands,
   * and the styles on a row of their own.
   */
  private focusItems(): (MenuItem | null)[] {
    const { kind, widest, style } = this.focus;
    const items: (MenuItem | null)[] = [{ label: t('sight.focus.any'), icon: SIGHT_ICONS.any, active: kind === 'any', tooltip: t('sight.focus.any'), onPick: () => this.setFocus({ kind: 'any' }) }];
    const piece = this.learnedTraits();
    if (piece) items.push({ label: t('sight.focus.piece'), icon: TOOL_ICONS.bookOpen, active: kind === 'piece', tooltip: this.focusName(t('sight.focus.piece'), { kind: 'piece', piece }), onPick: () => this.setFocus({ kind: 'piece' }) });
    for (const w of WIDEST) {
      const label = t('sight.focus.intervals', { n: w + 1 });
      items.push({ label: String(w + 1), active: kind === 'intervals' && widest === w, tooltip: this.focusName(label, { kind: 'intervals', widest: w }), onPick: () => this.setFocus({ kind: 'intervals', widest: w }) });
    }
    items.push(
      { label: t('sight.focus.rhythm'), icon: SIGHT_ICONS.rhythm, active: kind === 'rhythm', tooltip: t('sight.focus.rhythm'), onPick: () => this.setFocus({ kind: 'rhythm' }) },
      { label: t('sight.focus.key'), icon: SIGHT_ICONS.key, active: kind === 'key', tooltip: t('sight.focus.key'), onPick: () => this.chooseKey() },
      { label: t('sight.focus.staves'), icon: TOOL_ICONS.handsBoth, active: kind === 'staves', tooltip: this.focusName(t('sight.focus.staves'), { kind: 'staves' }), onPick: () => this.setFocus({ kind: 'staves' }) },
    );
    while (items.length % FOCUS_COLUMNS !== 0) items.push(null);
    // the styles' row begins with the level they are written at, when that is above the student's
    const level = passageLevel({ kind: 'style', style }, this.frame.level, LEVELS), tip = t('sight.levelTip');
    items.push(
      level > this.frame.level ? { label: `${tip}: ${level}`, icon: valueIcon(TOOL_ICONS.steps, String(level)), tooltip: `${tip}: ${level}`, disabled: true, onPick: () => undefined } : null,
      ...STYLES.map((s) => ({ label: t(`sight.focus.${s}`), icon: STYLE_ICONS[s], active: kind === 'style' && style === s, tooltip: this.focusName(t(`sight.focus.${s}`), { kind: 'style', style: s }), onPick: () => this.setFocus({ kind: 'style', style: s }) })),
    );
    return items;
  }

  private coverItems(): MenuItem[] {
    return (['none', 'beat', 'bar'] as const).map((mode) => ({
      label: t(`sight.cover.${mode}`), icon: SIGHT_ICONS[mode === 'none' ? 'coverNone' : mode === 'beat' ? 'coverBeat' : 'coverBar'], active: this.cover === mode, tooltip: t(`sight.cover.${mode}`),
      onPick: () => {
        this.cover = mode;
        this.redraw();
      },
    }));
  }

  /** The numbers to choose a frame value from, the one in use lit. */
  private numberItems(values: readonly number[], now: number, tooltip: string, pick: (n: number) => void): MenuItem[] {
    return values.map((n) => ({ label: String(n), active: n === now, tooltip, onPick: () => pick(n) }));
  }

  /** One step of a frame value by the wheel: the next of `values` up or down. */
  private stepIn(values: readonly number[], now: number, direction: 1 | -1, pick: (n: number) => void): void {
    const i = values.indexOf(now);
    const next = values[Math.min(values.length - 1, Math.max(0, (i < 0 ? values.findIndex((v) => v > now) : i) + direction))];
    if (next !== undefined && next !== now) pick(next);
  }

  /** Each choice of the screen, by name: the strip and the bubble take them from here. */
  private items() {
    const frame = this.playFrame;
    const levels = LEVELS.map((l) => l.level).sort((a, b) => a - b);
    const { min, max, step } = this.rules.bars;
    const bars = Array.from({ length: (max - min) / step + 1 }, (_, i) => min + i * step);
    const tempi = Array.from({ length: Math.floor((RULES.bpm.max - RULES.bpm.min) / RULES.bpm.step) + 1 }, (_, i) => RULES.bpm.min + i * RULES.bpm.step);
    const due = baselineDue(contextOf(this).profiles.sightLog, RULES, new Date());
    const { kind, widest, fifths } = this.focus;
    // the focus's picture, with the widest interval or the key's name beside it
    const focusValue = kind === 'intervals' ? String(widest + 1) : kind === 'key' ? keyName(fifths, 'major', contextOf(this).profiles.noteNaming) : undefined;
    const coverIcon = SIGHT_ICONS[this.cover === 'none' ? 'coverNone' : this.cover === 'beat' ? 'coverBeat' : 'coverBar'];
    const focus: ToolbarItem = {
      label: displayText(this.focusLabel()), icon: this.focusIcon(), tooltip: `${t('sight.focusTip')}: ${this.focusLabel()}`, onClick: () => undefined, wheel: false,
      ...(focusValue === undefined ? { iconOnly: true } : { value: displayText(focusValue) }),
      menu: { items: () => this.focusItems(), cell: MENU_CELL, columns: FOCUS_COLUMNS },
    };
    const chromatic: ToolbarItem | null = kind === 'key'
      ? { label: displayText(t('sight.chromaticTip')), icon: SIGHT_ICONS.chromatic, iconOnly: true, active: this.focus.chromatic, worn: true, tooltip: t('sight.chromaticTip'), onClick: () => this.setFocus({ chromatic: !this.focus.chromatic }) }
      : null;
    const cover: ToolbarItem = {
      label: displayText(t(`sight.cover.${this.cover}`)), icon: coverIcon, iconOnly: true, tooltip: t('sight.coverTip'), onClick: () => undefined, wheel: false,
      menu: { items: () => this.coverItems(), cell: MENU_CELL, columns: 3 },
    };
    const level: ToolbarItem = {
      label: displayText(t('sight.levelTip')), value: String(frame.level), icon: SIGHT_ICONS.level, tooltip: t('sight.levelTip'), onClick: () => undefined,
      wheel: (d) => this.stepIn(levels, frame.level, d, (n) => this.setFrame({ level: n })),
      menu: { items: () => this.numberItems(levels, frame.level, t('sight.levelTip'), (n) => this.setFrame({ level: n })), cell: MENU_CELL, columns: levels.length },
    };
    const barsItem: ToolbarItem = {
      label: displayText(t('sight.barsTip')), value: String(frame.bars), icon: SIGHT_ICONS.bars, tooltip: t('sight.barsTip'), onClick: () => undefined,
      wheel: (d) => this.stepIn(bars, frame.bars, d, (n) => this.setFrame({ bars: n })),
      menu: { items: () => this.numberItems(bars, frame.bars, t('sight.barsTip'), (n) => this.setFrame({ bars: n })), cell: MENU_CELL, columns: bars.length },
    };
    const tempo: ToolbarItem = {
      label: displayText(t('sight.tempoTip')), value: String(frame.bpm), icon: TOOL_ICONS.speed, tooltip: t('sight.tempoTip'), onClick: () => undefined,
      wheel: (d) => this.stepIn(tempi, frame.bpm, d, (n) => this.setFrame({ bpm: n })),
      menu: { items: () => this.numberItems(tempi, frame.bpm, t('sight.tempoTip'), (n) => this.setFrame({ bpm: n })), cell: { w: 20, h: 16 }, columns: 7 },
    };
    const click: ToolbarItem = { label: displayText(t('sight.clickTip')), icon: TOOL_ICONS.click, iconOnly: true, active: this.clickOn, worn: true, tooltip: t('sight.clickTip'), onClick: () => this.toggleClick() };
    const baseline: ToolbarItem = {
      label: displayText(t('sight.baselineTip')), icon: SIGHT_ICONS.baseline, active: this.baseline !== null || due, tooltip: t('sight.baselineTip'),
      ...(this.baseline ? { value: displayText(t('sight.count', { n: this.baseline.done, of: RULES.baseline.passages })) } : { iconOnly: true }),
      onClick: () => (this.baseline ? undefined : this.startBaseline()),
    };
    // the loop keeps its cell while a passage waits or plays (dim), so nothing on the strip moves when a result comes
    const again: ToolbarItem = { label: displayText(t('sight.againTip')), icon: TOOL_ICONS.repeat, iconOnly: true, disabled: this.result === null, tooltip: t('sight.againTip'), onClick: () => this.samePassage() };
    // once the musician has heard enough it leads back to them
    const onward = this.askedAll ? { label: displayText(t('ui.back')), icon: TOOL_ICONS.tick, tooltip: t('ui.back') } : { label: displayText(t('sight.newTip')), icon: SIGHT_ICONS.newPassage, tooltip: t('sight.newTip') };
    const fresh: ToolbarItem = { ...onward, iconOnly: true, main: true, onClick: () => this.next() };
    return { focus, chromatic, cover, level, bars: barsItem, tempo, click, baseline, again, fresh };
  }

  /** Every choice, for a screen drawn with the old toolbar. */
  protected override toolbarItems(): ToolbarItem[] {
    const i = this.items();
    if (this.ask) return [i.click, i.again, i.fresh];
    return [i.focus, i.chromatic, i.cover, i.level, i.bars, i.tempo, i.click, i.baseline, i.again, i.fresh].filter((x): x is ToolbarItem => x !== null);
  }

  /**
   * The strip along the foot (ft_1_20, d282): what a round uses, the focus, the cover and the tempo, then after a passage the
   * same one again, and at the right end a new passage (also any key after a passage).
   */
  protected override stripActions(): ToolbarItem[] {
    const i = this.items();
    if (this.ask) return [i.again, i.fresh];
    return [i.focus, i.cover, i.tempo, i.again, i.fresh].filter((x): x is ToolbarItem => x !== null);
  }

  /**
   * The bubble (ft_1_20, d282), the same wherever it opens: 0 the level and 1 the bars of the frame, 2 the click and 3 the
   * chromatic neighbours of a key (worn: lit while on), 4 the baseline set. `AX-3 provisional:` the slots.
   */
  protected override bubbleOptions(): (ToolbarItem | null)[] | null {
    const i = this.items();
    if (this.ask) return [null, null, i.click, null, null, null, null, null];
    return [i.level, i.bars, i.click, i.chromatic, i.baseline, null, null, null];
  }

  /**
   * A passage above the student's own level (a style starts at level 5): the steps with both levels, "2 < 5", on the
   * strip, so a page that is suddenly hard says why. Nothing at the student's own level.
   */
  protected override afterFrame(free: StripFree | null): void {
    this.raisedAt = null;
    const own = this.playFrame.level, { level } = this.passage;
    if (!free || level <= own) return;
    const parts: MarkPart[] = [SIGHT_ICONS.level, displayText(t('sight.raised', { own, level }))];
    const width = this.markWidth(parts);
    if (free.left + RAISED_GAP + width > free.right) return;
    this.raisedAt = { x: free.left + RAISED_GAP, y: free.top, w: width, h: free.rows };
    this.markLine(free.left + RAISED_GAP + width / 2, free.top + Math.round((free.rows - CAP_HEIGHT) / 2), parts, C.white);
  }

  private toggleClick(): void {
    this.clickOn = !this.clickOn;
    if (!this.clickOn) this.stopMetronome();
    this.redraw();
  }

  /**
   * A counted passage with a piece's focus (ft_1_68 rule 2): the piece's First sight quest, won once its latest passages reach
   * the player's own median, is kept in the piece's learning progress from that day on.
   */
  private async keepQuest(log: SightLog): Promise<void> {
    const latest = log.passages.at(-1);
    const id = latest?.focus.startsWith('piece-') ? latest.focus.slice('piece-'.length) : null;
    if (!latest || id === null) return;
    const { profiles } = contextOf(this);
    const kept = profiles.learnProgressOf(id);
    const next = afterFirstSight(kept, firstSightQuest(log, id, RULES), latest.day);
    if (next !== kept) await profiles.saveLearnProgress(id, next);
  }

  /** Back to where the trainer was opened from; or, once the pages are kept, to the musician who asked. */
  private leave(): void {
    const { ask } = this;
    if (!ask) {
      startScene(this, this.backTo);
      return;
    }
    void this.keeping.then(() => {
      if (!isLeaving(this)) startScene(this, ask.scene, this.askedAll ? { band: { character: ask.character } } : undefined);
    });
  }
}

