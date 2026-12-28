import type { JudgeEvent, NoteEvent } from '../core/judge';
import { printedNumbers, sliceChart, type Chart } from '../core/chart';
import { defaultLaneLook, type LaneMark } from '../core/layout/beatLane';
import { DEFAULT_DURATION_HELP } from '../core/layout/durationHelp';
import { shownWithPiece } from '../core/learn/view';
import { barsHeard, barsHelped, beatsKnocked, lampLightsAll, leavesTheKnock, litBars, opens, puzzleChart, reaches, solvedFlag, tappedRun, Taps, TOOLS, toolStep, tuneRun, unwritten, type Puzzle, type ToolId, type TuneRun } from '../core/story';
import { displayText } from '../core/text/language';
import { t, type StringKey } from '../core/text/strings';
import { contextOf } from './context';
import { exampleSpeedItem } from './exampleSpeed';
import { onceSent } from './adventure/onceSent';
import { storyLine, storyPuzzle } from './adventure/storyData';
import { watchKeyBash } from './practice/bashDoor';
import { ListenAlong } from './practice/ListenAlong';
import { PlaySession, type PlaySessionOptions } from './practice/PlaySession';
import { MARK, NO_KEYS, SHEET_EDGE, STAFF_TOP } from './quests/FourBarsScene';
import { isLeaving, startScene } from './scenes';
import { createBitmap, type Bitmap } from './ui/pixel/bitmap';
import { ICONS } from './ui/pixel/iconArt';
import { C } from './ui/pixel/palette';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { anyKeyMark, bookmarkRibbon, chordKeys, darkBar, flagsMark, lampMark, malletMark, ropeMark, ropeTie, shellMark, startArrow, tuneBookMark } from './ui/sharp/lampShapes';
import type { SharpIcon } from './ui/sharp/shapes';
import { SharpImage } from './ui/sharp/SharpImage';
import { slipMark } from './ui/sharp/slipShapes';
import type { KeriScreen } from './visit/islandVisit';

/** The clue's line under the buttons of the top corners and the staff's sheet under it, in art pixels, and how far the dark reaches past the staff (staff spaces). */
const CLUE_Y = STAFF_TOP + 6;
const TOP = STAFF_TOP + 16;
const REACH = 4;
/** The arrow at the first note while the dark is over it, art pixels. */
const ARROW = 6;
/** With no key pressed the small lamp goes on to the next bar by itself after so long, until the student moves it (ms). */
const LAMP_MS = 3000;
/** The tool sounds once by itself so long after the screen opens (ms). */
const FIRST_HELP_MS = 600;
/** The tools that sound, each with its button. */
const SOUNDS: Partial<Record<ToolId, { label: StringKey; icon: Bitmap }>> = { mallet: { label: 'story.knock', icon: TOOL_ICONS.click }, shell: { label: 'story.hear', icon: ICONS.ear } };
/** The tools' marks over the staff, by size and by how far they have grown. */
const TOOL_MARKS: Partial<Record<ToolId, (size: number, step: number) => SharpIcon>> = { lamp: (size, step) => lampMark(step, size), rope: ropeMark, shell: shellMark, flags: flagsMark };
/** The marks that tell more than which tool it is, drawn larger so they read from the piano. */
const WIDE_MARKS: ReadonlySet<ToolId> = new Set(['rope', 'flags', 'tune-book']);
/** Played to its end and not opened, all of it stands lit with what the taps met for so long, and no key is judged (ms). */
const SHUT_MS = 2500;
/** The opened puzzle is seen for so long before the place comes back (ms). */
const OPEN_MS = 1600;

/** Opened from the puzzle's place in a scene, where Back and a solved puzzle return. */
export interface StoryPuzzleData {
  readonly puzzle: string;
  readonly scene: KeriScreen;
}

/**
 * A puzzle of the adventure up close (ft_1_84 rules 1 and 2): its clue in words, its notes on the staff as far as the lamp lights
 * them, and the keys that open it. No time runs out and no try is lost. The rules are in `core/story/`; this draws and forwards.
 */
export class StoryPuzzleScene extends PixelScene {
  /** A screen of the application layer (d338). */
  protected override sharpText = true;
  protected override autoPlayHere = true;

  private startData!: StoryPuzzleData;
  private puzzle!: Puzzle;
  private chart!: Chart;
  /** A whole piece asked for: its lines and where the tune book's mark lies. */
  private tune: TuneRun | null = null;
  private session: PlaySession | null = null;
  private phase: 'play' | 'shut' | 'open' = 'play';
  private judged: JudgeEvent[] = [];
  private toJudge: ((event: NoteEvent) => void) | null = null;
  private taps = new Taps();
  /** How far the tool that helps here has grown; 0 also without one. */
  private toolStep = 0;
  /** The bar the student or the wait moved a small lamp to before the first key. */
  private lampAt = 0;
  private lampWalks: Phaser.Time.TimerEvent | null = null;
  /** It was played to its end and stayed shut: how the taps met the beat stands until the next one. */
  private again = false;
  private marks: ReadonlyMap<number, LaneMark> = new Map();
  private quarterMs: number | null = null;
  /** The shell's notes as they sound, and the beat of the bar the mallet has knocked last. */
  private listenAlong: ListenAlong | null = null;
  private knocked: number | null = null;
  private beats = 0;
  private shutEnds: Phaser.Time.TimerEvent | null = null;
  private keeping: Promise<unknown> = Promise.resolve();

  constructor() {
    super('storyPuzzle');
  }

  init(data: StoryPuzzleData): void {
    this.startData = data;
  }

  override create(): void {
    const { keyboard, profiles, audio, pieces } = contextOf(this);
    const puzzle = storyPuzzle(this.startData.puzzle);
    const grown = puzzle?.tool ? toolStep(profiles.progress.skills[TOOLS[puzzle.tool.id]].level) : 0;
    const chart = puzzle && puzzleChart(puzzle, grown, (piece) => pieces.find(piece)?.chart);
    if (!puzzle || !chart) {
      this.leave();
      return;
    }
    this.puzzle = puzzle;
    this.toolStep = grown;
    this.chart = chart;
    this.tune = puzzle.play.kind === 'piece' ? tuneRun(puzzle, chart, this.toolStep) : null;
    this.phase = 'play';
    this.again = false;
    this.marks = new Map();
    this.keeping = Promise.resolve();
    const shell = this.listenAlong = new ListenAlong(audio.piano, audio.clock);
    this.knocked = null;
    const unbeat = audio.metronome.onBeat(({ index, beatInBar }) => this.knock(index, beatInBar));
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    watchKeyBash(this, keyboard, () => this.leave(), { held: () => this.stopKnocking() });
    // a key sent twice at a line's end is no key of the next line, whose judge has not heard the first
    const unsubscribe = onceSent(keyboard).onNote((event) => {
      if (!this.scene.isActive() || this.phase !== 'play') return;
      // the student's turn: the shell falls silent, the beat goes on under the taps
      if (event.kind === 'on' && shell.isPlaying) this.hush(event.midi);
      for (const heard of puzzle.play.kind === 'rhythm' ? this.taps.heard(event) : [event]) this.toJudge?.(heard);
    });
    this.events.once('shutdown', () => {
      unsubscribe();
      unbeat();
      shell.stop();
      audio.metronome.stop();
      this.session?.destroy();
      this.session = null;
    });
    this.fromStart();
    super.create();
    this.time.delayedCall(FIRST_HELP_MS, () => { if (this.judged.length === 0) this.useTool(0); });
  }

  private show(): void {
    const context = contextOf(this), { kind } = this.puzzle.play, rhythm = kind === 'rhythm', rope = this.puzzle.tool?.id === 'rope';
    this.session?.destroy();
    this.session = new PlaySession(this, {
      ...(this.tune ? this.tunePage(this.tune) : { chart: this.chart }),
      hints: { noteNames: false, fingers: rope }, chordFingers: rope,
      keyboard: { ...NO_KEYS, onNote: (listener) => { this.toJudge = listener; return () => { if (this.toJudge === listener) this.toJudge = null; }; } },
      awaitedKeys: (step) => context.awaited?.(step),
      // a tapped rhythm says nothing of the note it is written on, and a chord made from its name nothing of its notes read
      ...(rhythm ? {} : { answers: (answers) => void context.profiles.keepAnswers(kind === 'chords' ? answers.filter(({ item }) => item.startsWith('chord:')) : answers, false) }),
      callbacks: {
        onEvents: (events) => this.heardBy(events),
        onJudged: (event, state) => { this.session?.feedback(event, state); this.redraw(); },
        onCompleted: () => this.playedOut(),
      },
    });
    if (rhythm) this.session.setLanes([defaultLaneLook('above')]);
  }

  /** A piece's line as it is judged, on its page of the staff. */
  private tunePage({ line, page }: TuneRun): Pick<PlaySessionOptions, 'chart' | 'section' | 'shown'> {
    const whole = sliceChart(this.chart, page.from, page.to);
    return {
      chart: sliceChart(this.chart, line.from, line.to), section: { whole, first: 0 },
      shown: { ...shownWithPiece(whole, { firstBar: line.from - page.from, lastBar: line.to - page.from }), look: 'dim', numbered: { first: page.from, printed: printedNumbers(this.chart) } },
    };
  }

  /** The puzzle waits for its first key, a piece at the bookmark; the lamp shows its bars in turn. */
  private fromStart(): void {
    this.tune?.begin();
    this.show();
    this.judged = [];
    this.taps = new Taps();
    this.quarterMs = null;
    this.lampAt = 0;
    this.session?.breatheCursor(true);
    this.lampWalks?.remove();
    this.lampWalks = this.lampAll ? null : this.time.addEvent({ delay: LAMP_MS, loop: true, callback: () => this.moveLamp((this.lampAt + 1) % this.chart.bars.length) });
  }

  /** What the tool sounds, grown `step` steps: the mallet knocks the beat, the shell plays the notes at the same pace (rule 10). */
  private useTool(step: number): void {
    if (this.phase !== 'play') return;
    const { metronome } = contextOf(this).audio, beats = beatsKnocked(this.puzzle, step), bars = barsHeard(this.puzzle, step);
    this.beats = beats;
    if (beats > 0) metronome.start({ bpm: this.bpm, beatsPerBar: this.beatsPerBar, beats });
    if (bars > 0) this.listenAlong?.start(sliceChart(this.chart, 0, bars - 1), this.ownTempo ? 100 : contextOf(this).profiles.exampleSpeed, () => this.redraw());
    this.redraw();
  }

  /** The puzzle asks for a rhythm: what sounds keeps the beat the mallet knocks. */
  private get ownTempo(): boolean {
    return this.puzzle.play.kind === 'rhythm';
  }

  /** A piece is past the line its try began with. */
  private get tuneBegun(): boolean {
    return this.tune !== null && this.tune.at > this.tune.bookmark;
  }

  private get beatsPerBar(): number {
    return this.chart.meterMap[0]!.num;
  }

  private get bpm(): number {
    return this.chart.tempoMap[0]!.bpm;
  }

  /** The mallet has knocked the beat `index`: its dot lights, and the last one goes out as the beat ends. */
  private knock(index: number, beatInBar: number): void {
    this.knocked = beatInBar;
    if (index === this.beats - 1) this.time.delayedCall(60_000 / this.bpm, () => { if (!contextOf(this).audio.metronome.running) this.stopKnocking(); });
    this.redraw();
  }

  private stopKnocking(): void {
    contextOf(this).audio.metronome.stop();
    this.knocked = null;
    this.redraw();
  }

  /** The shell stops, but for the key the student has just struck. */
  private hush(keep?: number): void {
    this.listenAlong?.stop(keep);
    this.redraw();
  }

  private heardBy(events: readonly JudgeEvent[]): void {
    this.lampWalks?.remove();
    this.lampWalks = null;
    this.again = false;
    this.session?.breatheCursor(false);
    this.judged.push(...events);
    if (this.puzzle.play.kind !== 'rhythm') return;
    const { notes, quarterMs } = tappedRun(this.chart, this.judged);
    this.quarterMs = quarterMs;
    if (this.knocked !== null && leavesTheKnock(quarterMs, this.bpm)) this.stopKnocking();
    this.marks = new Map(notes.map(({ tick, side, far }) => [tick, { side, far, arrow: true }]));
  }

  /** The last note was played: the puzzle opens, or it is played again from its first note. */
  private playedOut(): void {
    this.stopKnocking();
    const turn = this.tune?.ended(this.judged);
    if (turn === 'on') {
      // the piece goes on without a stop
      this.judged = [];
      this.show();
      this.redraw();
      return;
    }
    if (turn ? turn === 'done' : opens(this.puzzle.play, this.chart, this.judged)) {
      this.phase = 'open';
      this.session?.stop();
      this.keeping = this.keep();
      this.time.delayedCall(OPEN_MS, () => this.leave());
      this.redraw();
      return;
    }
    this.shut();
  }

  /** Not opened: what was played stands for a moment, then it waits again. */
  private shut(): void {
    this.phase = 'shut';
    this.shutEnds = this.time.delayedCall(SHUT_MS, () => this.startOver());
    this.redraw();
  }

  private startOver(): void {
    this.shutEnds?.remove();
    this.stopKnocking();
    this.listenAlong?.stop();
    this.phase = 'play';
    this.again = true;
    this.fromStart();
    this.redraw();
  }

  /** The solved puzzle is kept in the player's world. */
  private async keep(): Promise<void> {
    const { profiles } = contextOf(this), player = profiles.profile.id, flag = solvedFlag(this.puzzle.id);
    const world = await profiles.worldOf(player).catch(() => null);
    // a save that cannot be read is never written over
    if (world && !world.flags.includes(flag)) await this.watchSave(`world:${player}`, profiles.saveWorld(player, { ...world, flags: [...world.flags, flag] }));
  }

  private get lampAll(): boolean {
    return this.phase !== 'play' || lampLightsAll(this.puzzle, this.toolStep);
  }

  /** The bars that can be read now. */
  get lit(): readonly number[] {
    if (this.lampAll) return this.chart.bars.map((bar) => bar.index);
    const next = this.session?.controller.getState().awaiting[0];
    return this.judged.length === 0 || next === undefined ? [this.lampAt] : litBars(this.chart, next);
  }

  private moveLamp(bar: number): void {
    this.lampAt = bar;
    this.redraw();
  }

  protected override back(): void {
    this.leave();
  }

  protected override clear(): void {
    this.session?.clearView();
  }

  override update(): void {
    const sounding = this.listenAlong?.changed();
    if (sounding) this.session?.staffView?.setCursor(sounding);
    if (this.puzzle?.play.kind === 'rhythm') this.session?.moveLane(contextOf(this).audio.clock.nowMs(), this.phase === 'play' ? this.quarterMs : null, this.marks);
  }

  protected draw(): void {
    this.sky();
    const { session } = this, { scale, width } = this.px;
    if (!session) return;
    const { staffGap, noteNaming, barNumberSettings, durationHelp, chordLabels } = contextOf(this).profiles;
    // a chord's notes the student has to know; a helper drawn where one is missing would tell it
    const hidden = this.phase === 'play' ? unwritten(this.puzzle, this.chart, this.toolStep, this.judged) : [];
    session.drawStaff({ top: this.mainTop + TOP * scale, width: this.scale.width, height: Math.max(1, (this.mainRows - TOP - 2) * scale) }, {
      staffSettings: { lines: 'all', barsPerLine: 4 }, staffGap, noteNaming, barNumberSettings, durationHelp: hidden.length > 0 ? DEFAULT_DURATION_HELP : durationHelp, chordLabels,
    });
    if (hidden.length > 0) session.staffView?.setHidden(hidden);
    this.listenAlong?.relight();
    this.markLine(width / 2, CLUE_Y, [displayText(storyLine(this.puzzle.clue))], C.white);
    const layer = this.overStaff().setName('puzzleMarks');
    const image = (x: number, y: number, icon: SharpIcon, name: string) => { layer.add(new SharpImage(this, x, y, icon, new Map(), this.root.scaleX).setName(name)); };
    this.drawLight(image);
    this.drawRope(image);
    if (this.phase === 'open') image(width / 2 - MARK, TOP + SHEET_EDGE, slipMark('tick', MARK * 2), 'puzzleMark:tick');
    if (this.phase === 'shut') image(width / 2 - MARK, TOP + SHEET_EDGE, slipMark('again', MARK * 2), 'puzzleMark:shut');
    this.drawChordKeys(image, hidden);
    this.drawStart(image);
  }

  /** Under the name of a chord not written out, a dot for each of its keys, full for one already played: how many keys the name asks for, not which. */
  private drawChordKeys(image: (x: number, y: number, icon: SharpIcon, name: string) => void, hidden: readonly number[]): void {
    const { layout } = this.session!, { scale } = this.px, { notes } = this.chart, played = new Set(this.judged.flatMap((e) => (e.type === 'NoteJudged' && e.verdict === 'correct' ? [e.noteIndex] : [])));
    if (!layout) return;
    for (const tick of new Set(hidden.map((note) => notes[note]!.tick))) {
      const chord = notes.flatMap((note, i) => (note.tick === tick ? [i] : [])), root = layout.notes[chord[0]!]!, names = layout.systems[root.system]!.chords;
      if (!names) continue;
      const icon = chordKeys(MARK / 2, chord.length, chord.filter((note) => played.has(note)).length);
      image(root.x / scale - icon.width / 2, TOP + (names.y + 1.2 * layout.staffSpace) / scale, icon, `puzzleKeys:${tick}`);
    }
  }

  /** Before the first key: that any key taps a rhythm, the loop over the first note when it is played again, and its arrow over the dark. */
  private drawStart(image: (x: number, y: number, icon: SharpIcon, name: string) => void): void {
    const { layout } = this.session!, { scale, width } = this.px;
    if (!layout || this.phase !== 'play' || this.judged.length > 0) return;
    // a piece begins with the line under the bookmark
    const bar = layout.bars[this.tune ? this.tune.line.from - this.tune.page.from : 0]!;
    const first = layout.notes.filter((note) => note.system === bar.system && note.x >= bar.x).reduce((a, b) => (b.x < a.x ? b : a)), { topLineY, bottomLineY } = layout.systems[first.system]!, x = first.x / scale;
    if (this.puzzle.play.kind === 'rhythm') {
      const keys = anyKeyMark(MARK * 2);
      image((width - keys.width) / 2, this.mainRows - 2 - SHEET_EDGE * 2 - keys.height, keys, 'puzzleMark:anyKey');
    }
    // on a lower line it keeps close to its own staff, clear of the notes above
    const over = first.system > 0 ? Math.min(topLineY, first.y) - 1.5 * layout.staffSpace : topLineY - (REACH + 1) * layout.staffSpace;
    if (this.again) image(x - MARK / 2, Math.max(TOP + SHEET_EDGE, TOP + over / scale - MARK), slipMark('again', MARK), 'puzzleMark:again');
    if (!this.lit.includes(0)) image(x - ARROW / 2, TOP + (bottomLineY + 2.5 * layout.staffSpace) / scale, startArrow(ARROW), 'puzzleMark:start');
  }

  /** The tune book's ribbon at the line the next try begins with: before its staff, or over its bar line where the line begins within one. */
  private drawBookmark(image: (x: number, y: number, icon: SharpIcon, name: string) => void): void {
    const { layout } = this.session!, { scale } = this.px;
    if (!layout || !this.tune?.bookmark) return;
    const bar = layout.bars[this.tune.lines[this.tune.bookmark]!.from - this.tune.page.from];
    if (!bar) return;
    const line = layout.systems[bar.system]!, ribbon = bookmarkRibbon(MARK), top = TOP + line.topLineY / scale;
    if (bar.index === line.firstBar) image(layout.staffLines.find(({ system }) => system === line.index)!.x1 / scale - ribbon.width - 1, top, ribbon, 'puzzleBookmark');
    else image(bar.x / scale - ribbon.width / 2, top - MARK - 1, ribbon, 'puzzleBookmark');
  }

  /** The bars the tool helps with; the lamp's move. */
  private get helped(): ReadonlySet<number> {
    return new Set(this.chart.bars.map((bar) => bar.index).slice(0, this.tune ? undefined : barsHelped(this.puzzle, this.toolStep)));
  }

  /** The rope from note to note of every long reach in the bars it helps with: beside two notes taken together, hanging under two played in turn (rule 12). */
  private drawRope(image: (x: number, y: number, icon: SharpIcon, name: string) => void): void {
    const { layout } = this.session!, { scale } = this.px, { helped } = this;
    if (!layout || this.puzzle.tool?.id !== 'rope') return;
    const space = layout.staffSpace / scale, at = (note: number) => ({ x: layout.notes[note]!.x / scale, y: TOP + layout.notes[note]!.y / scale });
    for (const [from, to] of reaches(this.chart)) {
      // two ends of one line only, both in a bar the rope helps with
      if (!helped.has(this.chart.notes[from]!.bar) || !helped.has(this.chart.notes[to]!.bar) || layout.notes[from]!.system !== layout.notes[to]!.system) continue;
      const { x, y, icon } = ropeTie(at(from), at(to), space);
      image(x, y, icon, `puzzleRope:${from}`);
    }
  }

  /** The tool over the bars it helps with: a lamp with the dark over the others, where before the first key a press on a dark bar moves it; the other tools over those they sound, tie, write out or keep. */
  private drawLight(image: (x: number, y: number, icon: SharpIcon, name: string) => void): void {
    const { layout } = this.session!, { scale } = this.px, tool = this.puzzle.tool?.id, size = tool && WIDE_MARKS.has(tool) ? MARK * 1.5 : MARK, mark = tool === 'mallet' ? () => malletMark(MARK, this.beatsPerBar, this.knocked) : tool && this.tune ? () => tuneBookMark(size, this.tune!) : tool && TOOL_MARKS[tool];
    if (!layout || !mark) return;
    const lit = new Set(this.lit), helped = tool === 'lamp' ? lit : this.helped;
    const boxes = layout.bars.map(({ index, system, x, width }) => {
      const { topLineY, bottomLineY } = layout.systems[system]!, reach = REACH * layout.staffSpace;
      const y = Math.max(TOP + SHEET_EDGE + MARK, TOP + (topLineY - reach) / scale);
      const lines = Array.from({ length: 5 }, (_, i) => TOP + (topLineY + i * layout.staffSpace) / scale - y);
      return { index, system, x: x / scale, y, w: width / scale, h: TOP + (bottomLineY + reach) / scale - y, lines };
    });
    const [first, ...more] = boxes.filter((box) => helped.has(box.index));
    if (first && this.phase === 'play') {
      const right = Math.max(...[first, ...more].filter((box) => box.system === first.system).map((box) => box.x + box.w)), picture = mark(size, this.toolStep);
      // over the names of the chords, where there are any
      const names = layout.systems[first.system]!.chords, y = names ? TOP + (names.y - 1.5 * layout.staffSpace) / scale - size : first.y - size;
      image((first.x + right - picture.width) / 2, Math.max(TOP + SHEET_EDGE, y), picture, 'puzzleTool');
    }
    this.drawBookmark(image);
    for (const { index, x, y, w, h, lines } of boxes) {
      if (lit.has(index)) continue;
      image(x, y, darkBar(w, h, lines), `dark:${index}`);
      if (this.judged.length > 0) continue;
      this.button({
        x: x + w / 2, y: y + h / 2, width: w, height: h, label: t('story.light'), picture: createBitmap(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))),
        onClick: () => { this.lampWalks?.remove(); this.lampWalks = null; this.moveLamp(index); },
      });
    }
  }

  protected override stripActions(): ToolbarItem[] {
    const label = t(this.tune?.bookmark ? 'story.fromBookmark' : 'story.fromStart'), sounds = this.puzzle?.tool && SOUNDS[this.puzzle.tool.id];
    return [
      { label: displayText(label), icon: TOOL_ICONS.repeat, iconOnly: true, tooltip: label, disabled: this.phase === 'open' || (this.judged.length === 0 && !this.tuneBegun), onClick: () => this.startOver() },
      ...(sounds ? [{ label: displayText(t(sounds.label)), icon: sounds.icon, iconOnly: true, tooltip: t(sounds.label), disabled: this.phase !== 'play', active: this.knocked !== null || this.listenAlong?.isPlaying === true, onClick: () => this.useTool(this.toolStep) }] : []),
      // the mallet knocks a beat to be tapped: only a tune heard has an example's speed
      ...(this.puzzle?.tool?.id === 'shell' ? [exampleSpeedItem(this, () => { if (this.listenAlong?.isPlaying) this.useTool(this.toolStep); else this.redraw(); }, this.ownTempo)] : []),
    ];
  }

  /** Back to the place; a solved puzzle is kept first, and its line is said there. */
  private leave(): void {
    const { scene, puzzle } = this.startData, solved = this.phase === 'open';
    void this.keeping.then(() => {
      if (!isLeaving(this)) startScene(this, scene, solved ? { solved: puzzle } : undefined);
    });
  }
}
