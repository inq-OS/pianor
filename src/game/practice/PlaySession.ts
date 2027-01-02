import { asWrittenPlan, awaitedKeys, keyPlanOf, octavesOff, onPianoKeys, plannedKey, PIANO_KEYS, StandInMode, type KeyPlan } from '../../core/piano/standIn';
import { PIANO_SHIFT } from '../../core/piano/shiftWatch';
import levelsJson from '../../../content/curriculum/levels.json';
import type { ColourLook } from '../../core/young/colours';
import { noteWasRead } from '../../core/young/fading';
import { HeldKeys, stripeFills } from '../../core/young/heldStripes';
import { SCORE_SEPARATOR, scoreLines } from '../../core/timing/scoreText';
import { buildSteps } from '../../core/judge/steps';
import { awaitedStep } from '../../core/autoplay';
import { PieceChordTally, pieceChords } from '../../core/trainer/chordRecord';
import { noteAnswerItem, PieceNoteTally, type ItemAnswer } from '../../core/trainer/noteDrill';
import { PieceReachTally } from '../../core/trainer/reachRecord';
import { PieceLadderTally } from '../../core/trainer/ladderTally';
import { levelsFileSchema } from '../../core/chart';
import { handShiftMap, sectionShiftMap } from '../../core/fingering/shifts';
import type Phaser from 'phaser';
import { tieLinks } from '../../core/chart/ties';
import { TouchWatch } from '../../core/trainer/touchWatch';
import { markedTouches, touchCount, type NoteTouch, type PieceTouch, type Touch } from '../../core/trainer/touch';
import { touchMarks } from '../../core/layout/touchMarks';
import { barIndexAtTick, fermataHolds, fullBarTicks, heldBefore, printedNumbers, unrollRepeats, writtenTick, writtenView, type BarNumbering, type Chart, type PlayChart } from '../../core/chart';
import { keyAt } from '../../core/chart/key';
import { meterAt, tickToMs } from '../../core/chart/time';
import { TempoMode, WaitMode, keyLightAfterEvent, keyLightAwaited, keyLightDueMs, keyLightUse, keyLitNow, markKeyLit, replayKeys, startKeyLightPlay, type KeyLightPlay, type KeyLightSettings, type KeyLightUse, type WrongReason, type Hints, type NoteEvent, type TempoStart, type JudgeEvent, type NoteJudged, type PieceResult, type PlayMode, type PlaySettings, type PlayState } from '../../core/judge';
import type { FollowRules } from '../../core/judge/timing';
import type { Lead } from '../../core/band/following';
import { countSanctuaryWrong, sanctuaryOpen, startSanctuaryCount, type Sanctuary, type SanctuaryCount } from '../../core/lighting/keyLightPolicy';
import { DEFAULT_HELPER_INK, type HelperInk } from '../../core/layout/helperInk';
import { barNumbersToShow, type BarNumber, type BarNumberSettings } from '../../core/layout/barNumbers';
import { beatLine, flashSystem } from '../../core/layout/beatHelpers';
import { clickedQuarters, clickWaveTick, laneDots, waveTick, type LaneLook, type LaneMark } from '../../core/layout/beatLane';
import { placeChords, type NamedChord } from '../../core/layout/chordLine';
import { placeOfNote, staffStripes } from '../../core/layout/colourStaff';
import { loopSpans } from '../../core/layout/loopSpan';
import { playTicks, PRIZE, prizeColumn, type PlayTick, type PrizeColumn, type PrizeGlyph } from '../../core/layout/learnPrizes';
import { CLEF_FLIGHT, goOnPlace, prizeStage, SIGN_ARRIVAL, type Box } from '../../core/layout/clefFlight';
import type { LearnRewards } from '../../core/learn/progress';
import type { PrizeFocus } from '../../core/learn/view';
import { passScorePlace } from '../../core/layout/passScore';
import { GRADE_STARS } from '../../core/scoring/stars';
import { durationMarks, type DurationHelp } from '../../core/layout/durationHelp';
import { playheadAt, type Playhead } from '../../core/layout/playhead';
import type { StaffLayout, StaffLayoutOptions } from '../../core/layout/staff';
import { followOf, layoutForSettings, layoutSection, type StaffAsked } from '../../core/layout/staffSettings';
import { playedMark } from '../../core/layout/playedMark';
import { noteColours } from '../../core/layout/noteColours';
import { STAFF_INK } from '../../core/layout/scoreColour';
import { noteLabel, type NoteNaming } from '../../core/text/noteName';
import { Transport } from '../../core/transport';
import type { Press, SpotStage } from '../../core/learn/spots';
import type { JudgedRun, RunPlayed } from '../../core/learn/steadyOffset';
import { MICROPHONE_SOURCE, type AwaitedStep, type KeyboardInput, type KeyLightOutput } from '../../io/keyboard';
import type { Mascot } from '../ui/pixel/PixelObjects';
import { SpeechBubble, type BubbleSpot } from '../ui/pixel/SpeechBubble';
import { StaffView, type PartMarks } from '../ui/staff/StaffView';
import { STAFF_FONT } from '../ui/staff/staffFont';
import type { Bitmap } from '../ui/pixel/bitmap';
import type { PassNumbers } from '../../core/text/rundown';
import { readAtOnce } from './notesRead';
import { PracticeController } from './PracticeController';
import type { Plays } from '../../core/intro/walk';
import { drawPlayTicks, drawLayerSign, drawMedalBarline, drawMedalClef, drawMedalMark, drawGoOnKeys, drawPrizeHalo, drawMedalSignature, drawPerformancePrizes, drawPrizes, drawPulsePrizes, drawTempoPrizes } from './prizeGlyphs';
import { performancePrizeColumn, type PerformancePrizeColumn } from '../../core/layout/performancePrizes';
import type { PerformanceRewards } from '../../core/learn/performance';
import { pulsePrizeColumn, type PulsePrizeGlyph } from '../../core/layout/pulsePrizes';
import { tempoPrizeColumn, type TempoFocus, type TempoPrizeColumn } from '../../core/layout/tempoPrizes';
import type { TempoRewards } from '../../core/autotrain/prizes';
import type { ClefFlight } from '../MenuScene';
import type { PulseFocus, PulseRewards } from '../../core/learn/pulse';
import { motionAllowed } from '../motion';
import { staffSpaceLimits } from '../../core/layout/canvasSize';
import chordsJson from '../../../content/trainer/chords.json';
import { loadChordContent } from '../../core/trainer/chordTrainer';
import { nameChord, staffChordName } from '../../core/trainer/chordNamer';
import { markTipFor } from '../markTip';
import { contextOf } from '../context';
import type { PlayTimingLog } from '../../core/timing/midiLog';


/** The levels' hand positions, which the hand-shift arrows prefer (ft_1_30.AC10). */
const LEVELS = levelsFileSchema.parse(levelsJson).levels;
/** A wrong key and the notes it was played for (indices of the written notes). */
export interface WrongKey {
  midi: number;
  awaiting: readonly number[];
  /** Why it was wrong: an octave off shows an 8 beside the played key (d312). */
  reason?: WrongReason;
}

export const MESSAGE_MS = 3500;
/** The words about a piano on Transpose stay longer: they ask for something to be done at the piano. */
const SHIFT_TIP_MS = 9000;
export const HMM_MS = 2500;
/** The pass's stars, in staff spaces across (as big as a notehead's two spaces); its numbers' ink, how solid the ghost head is. */
const PASS_STAR = 1.6;
const PASS_INK = '#14142a';
const WRONG_HEAD_ALPHA = 0.55;

/** What the scene hears from the session; the session itself decides nothing. */
export interface PlaySessionCallbacks {
  /** After the staff has been brought up to date with `state`. */
  onChange?(state: PlayState): void;
  onJudged(event: NoteJudged, state: PlayState): void;
  onCompleted(result: PieceResult): void;
  /** Every judge event of a key press, before the callbacks above (a listener may need the finished bars too). */
  onEvents?(events: readonly JudgeEvent[], state: PlayState): void;
}

/** The player's staff settings the staff is laid out with (`ProfileService` has them). */
export interface StaffPrefs {
  readonly staffSettings: StaffAsked;
  readonly staffGap: NonNullable<StaffLayoutOptions['staffGap']>;
  readonly noteNaming: NonNullable<StaffLayoutOptions['noteNaming']>;
  readonly barNumberSettings: BarNumberSettings;
  /** Which hands get the note duration helper (ft_1_11). */
  readonly durationHelp: DurationHelp;
  /** What the hint label under a chord says: its notes, its name or both (core_09.AC59); absent reads as the notes. */
  readonly chordLabels?: 'notes' | 'name' | 'both';
  /** How strong the note names, finger numbers and bar numbers stand on the staff; absent reads as full. */
  readonly helperInk?: HelperInk;
  /** The lines hold the same bars, so their notes stand one under the other. */
  readonly aligned?: boolean;
  /** No note name is ever shown on this staff. */
  readonly unnamed?: boolean;
  /** The lowest staff keeps room under it for its loudness signs, clear of the cursor's arrow and the sheet's edge. */
  readonly loudnessRoom?: boolean;
}

export interface PlaySessionOptions {
  /** The chart that is played: the piece, or a section of it (`sliceChart`). */
  chart: Chart;
  /** While a section is played: the whole piece (it sets the size of the staff) and the section's first bar (its bar numbers). */
  section?: { whole: Chart; first: number };
  /** A quest that hears the keys itself: on a piano too short for a note, the keyboard gives the stand-in key as that note (`StandInKeys`, ft_1_89 rule 7), never the judge. */
  asWritten?: boolean;
  /** Tracks drawn grey on their own staves and not played: the resting hand of a hand step in learning (ft_1_32.AC18). */
  restingTracks?: readonly string[];
  /**
   * What the staff draws instead of `chart` (learning, ft_1_32.AC20): the whole piece, the bars of `faint` (inclusive ranges)
   * very faint; its first notes are `chart`'s, in the same order, so the judge's note indexes are its own; `offset` is the
   * tick of `chart`'s start in it (0 when absent); `only`: a missed note's loop, its first and last tick there, the rest of
   * its bars faint too (ft_1_32 rule 24); `numbered`: the staff is only a page of a piece, its first bar there and that piece's `printedNumbers`.
   */
  shown?: { chart: Chart; faint: readonly { from: number; to: number }[]; offset?: number; look?: 'faint' | 'dim'; only?: { from: number; to: number }; numbered?: { first: number; printed: BarNumbering } };
  /** The awaited notes are missing on the staff (ft_1_68 rule 6): a wrong key stands in their empty place, not beside it. */
  gaps?: boolean;
  /** Nothing on the staff shows which note is awaited (ft_1_68 rule 6): to find it is what the student is asked. */
  noCursor?: boolean;
  /** Notes of the staff that stand as played already though `chart` no longer asks them (ft_1_68 rule 6). */
  done?: readonly number[];
  /** The Touch quest (ft_1_68 rule 3): the touch asked of each note of `chart` ('written', `setTouch`), in place of what the piece marks; its hold bars stand over a learning run too. */
  askedTouches?: readonly (Touch | null)[];
  /** A song's part names and folds over the staff (ft_1_36 rule 7), by the bars of `chart`. */
  partMarks?: PartMarks;
  /** The song's chord names over the staff while the student has them on (ft_1_81 rule 19), by the ticks of `chart`; asked each time the staff is drawn. */
  chordLine?: () => readonly NamedChord[];
  /** Staff spaces left free right of the staff (the column of the prizes of learning, ft_1_32.AC19). */
  roomRight?: number;
  /** A wrong key on the staff from the start, as the run before ended on it (ft_1_32.AC6); gone at the first right key. */
  wrongKey?: WrongKey;
  /** A Pulse run's uneven bars of the piece marked from the start, as the run before ended with them (ft_1_64 rule 12). */
  unevenBars?: readonly number[];
  keyboard: KeyboardInput;
  callbacks: PlaySessionCallbacks;
  hints?: Hints;
  /** Every head of a chord shows its finger, not only the top one (the player's setting). */
  chordFingers?: boolean;
  /**
   * Tempo mode at this percent of the piece's tempo, with the player's score view; Wait mode when left out; how long each note is
   * held is always graded (d093, core_01.AC9). `start`: any key starts a
   * count-in (default), or the first note itself starts the piece with no count-in (core_01.AC10). `follow`: the clock
   * follows the player by these rules instead of running on (core_01.AC12), a lap that goes on at `startAtMs` from the pace `rate`.
   */
  tempo?: { percent: number; scoreView: PlaySettings['scoreView']; startAtMs?: number; loop?: boolean; start?: TempoStart; follow?: FollowRules; rate?: number };
  /**
   * Wait mode only: the keys of a pass left for the settings (`passKeys`), handed to the fresh judge so the pass goes on at
   * the note it stood on; `nowMs` is the clock now. Keys that would finish the piece are not picked up (`resumed` false).
   */
  resume?: { keys: readonly NoteEvent[]; nowMs: number };
  /** The sanctuary's count carried from the run before in this visit (`sanctuaryNow`); a new visit starts at none. */
  sanctuaryCount?: SanctuaryCount;
  /**
   * Key-light hints (ft_Y_06): the player's settings, where the awaited key is lit, and whether it can be seen now (the
   * on-screen keyboard shown); a light nobody could see is not lit and costs nothing. Left out: no key is lit.
   */
  keyLights?: {
    /** Read each time: the switch on the practice screen changes it while the run goes on. */
    settings: () => KeyLightSettings; output: KeyLightOutput; seen: () => boolean;
    /**
     * A teaching run's gate (ft_Y_06 rule 6): whether the teacher offers the light now (given whether the sanctuary is open
     * in this bar), and the sanctuary's rule to count the wrong presses by. Left out: a standalone run, the player's switch alone.
     */
    gate?: { offered: (sanctuaryOpen: boolean) => boolean; sanctuary: () => Sanctuary | undefined };
    /**
     * Told each awaited single note of a step that offered the light (ft_1_61 rule 4): its time to the right key, `null` after
     * a wrong key first. A young player's wait grows by it.
     */
    waitNote?: (reachMs: number | null, heldMs: number) => void;
  };
  /**
   * Told each awaited single note of a Wait-mode run that tells whether it was read (ft_1_61 rule 17, `noteWasRead`): its
   * place on the staff (`fadePlace`), and whether it was. A young player's colours fade by it.
   */
  noteRead?: (place: string, read: boolean) => void;
  /**
   * Told the keys the judge awaits whenever they change, and none at the end: the microphone's ear for an acoustic piano
   * (ft_Y_25 rule 3). It only guides what the listener tests first; the judge still decides.
   */
  awaitedKeys?: (step: AwaitedStep | null) => void;
  /**
   * Told the notes the student read and the chords they played in this run (ft_1_51 rule 1), each asked once a pass, when the
   * run ends, starts over or is left; the player's practice record keeps them. Left out: nothing is kept.
   */
  answers?: (answers: ItemAnswer[]) => void;
  /** The run may be judged again once it is over (ft_1_67 rule 14): its answers wait for `settle`. */
  settles?: boolean;
  /** Whether a bar of the played chart is still read and not known by heart (ft_1_51 rule 1), asked at each note. Left out: every bar is. */
  barRead?: (bar: number) => boolean;
  /**
   * The screen's clock now (ms): when each note began to be awaited, for a key light after a wait (ft_Y_06 rule 12) and the
   * time to the right key in Wait mode (ft_1_61 rule 3). Left out: neither is kept.
   */
  now?: () => number;
}

/** Runs made so far, for each run's own mark on its steps. */
let runCount = 0;

/** Things that stand at the sheet's corner over a strip of lines go over the staff's window (`StaffStrip`). */
const OVER_STRIP_DEPTH = 21;

/**
 * The parts every screen where a piece is played puts together: the staff for the player's staff settings, the judge
 * (`PracticeController`, Wait or Tempo mode, with the hints), the Tempo-mode clock link, and Kiur's feedback bubble with
 * its timers. A scene makes one, gives it the chart and its callbacks, and draws its own extras around it. The session
 * only connects and draws: the rules stay in `core/`.
 *
 * Drawing follows the scene's redraws: `drawStaff` and `drawBubble` inside `draw()`, `clearView()` inside `clear()`.
 * `destroy()` on shutdown releases everything.
 */
export class PlaySession {
  /** The chart as played (repeats unrolled, core_09.AC18): the judge, the transport and the audio use it. */
  readonly chart: Chart;
  /** The chart as written: the staff draws it. */
  readonly written: Chart;
  readonly play: PlayChart;
  /** Tempo mode: the clock of the piece; null in Wait mode. */
  readonly transport: Transport | null;
  private controllerNow!: PracticeController;
  /** Tempo mode: every key of this run, down and up, as the judge heard it (a slip's cause, the steady offset: ft_1_67 rules 9 and 14). */
  private readonly keysOfRun: NoteEvent[] = [];
  /** The run's notes as judged again once it was over (`showSettled`), in place of the judge's own. */
  private settledState: PlayState | null = null;
  /** The judge of this run. */
  private modeNow: PlayMode | null = null;
  private colourLook: ColourLook | null = null;
  /**
   * This run's own mark on the steps it tells (ft_1_57): a looped section's next lap is a new run, so its first step is new to
   * the auto-player even when the section has one step.
   */
  private readonly runMark = ++runCount;
  private hints: Hints;
  /** How note names are written (B or H), for the name of a wrong key on the staff. */
  private naming: NoteNaming = 'B';
  private scoreView: PlaySettings['scoreView'];
  private view: StaffView | null = null;
  /** Where the strip's window stood when the staff was last cleared, for the next view (ft_0_16 rule 10). */
  private scrollKept: number | null = null;
  private layoutNow: StaffLayout | null = null;
  /** The awaited notes as the staff drawn numbers them. */
  private awaitedShown: readonly number[] = [];
  /** The tick awaited, and how long after the one before it comes at the piece's tempo: `null` for a run's first (ft_1_61 rule 17). */
  private awaitedTick: number | null = null;
  private awaitedAfterMs: number | null = null;
  /** When the awaited step first got help, a lit key or its faded colours back, from when it was awaited. */
  private helpAtMs: number | null = null;
  /** The beat lanes as the player tuned them (core_13 rules 2 and 10), and the latest right key: its tick on the staff and its time. */
  private laneLooks: readonly LaneLook[] = [];
  private laneAnchor: { tick: number; atMs: number } | null = null;
  /** The staff tick of the next note awaited, for the bar a lane that follows the click runs in (core_13.AC9); null: the first bar. */
  private cursorTick: number | null = null;
  /** The score of the pass just finished, drawn past the last bar (ft_1_12); empty when none is shown. */
  private passScore: Phaser.GameObjects.GameObject[] = [];
  /** The pass score shown now, drawn again over a redraw; null when none. */
  private chipsNow: readonly string[] | null = null;
  private passScoreNow: { stars: number; numbers?: PassNumbers } | null = null;
  /** The cursor box breathes until the first key (`breatheCursor`). */
  private breathing = false;
  /** The width of the area the staff was last drawn in: the sheet's, which the prizes' column keeps inside. */
  private areaWidth = 0;
  /** That whole area on the screen: a won prize grows into its middle. */
  private sheetArea: Box = { x: 0, y: 0, w: 0, h: 0 };
  /** The prizes of learning drawn at the sheet's top right (ft_1_32.AC19), and what they show (read by the tests). */
  private prizes: Phaser.GameObjects.Graphics | null = null;
  /** The ticks of the plays of the intro's lesson, and what they show with their box on the screen (the spotlight on them, the tests). */
  private plays: Phaser.GameObjects.Graphics | null = null;
  playsShown: { readonly ticks: readonly PlayTick[]; readonly box: { x: number; y: number; w: number; h: number } } | null = null;
  /** The stage's won prize lifted off the column on its way to the book (ft_1_32.AC22), the light behind it, and the sign that a key goes on. */
  private clef: Phaser.GameObjects.Graphics | null = null;
  private halo: Phaser.GameObjects.Graphics | null = null;
  private goOn: Phaser.GameObjects.Graphics[] = [];
  private goOnDue = false;
  private prizeBox: Box = { x: 0, y: 0, w: 0, h: 0 };
  private columnShown: PrizeColumn | null = null;
  prizesShown: readonly PrizeGlyph[] = [];
  /** Pulse's prizes drawn (ft_1_64 rule 9), read by the tests. */
  pulsePrizesShown: readonly PulsePrizeGlyph[] = [];
  /** Tempo's prizes drawn (ft_1_35 rule 13), read by the tests and the mark's flight. */
  tempoPrizesShown: TempoPrizeColumn | null = null;
  /** Performance's prize drawn (ft_1_67 rule 8), read by the tests and the barline's flight. */
  performancePrizesShown: PerformancePrizeColumn | null = null;
  private bubble: SpeechBubble | null = null;
  private onBubbleLines: ((lines: number) => void) | undefined;
  private mascot: Mascot | null = null;
  private messageNow = '';
  /** The icon before the message (a chip: the click's metronome and its BPM, d312). */
  private iconNow: Bitmap | undefined = undefined;
  /** Until when (scene time) a message said with `hold` stays, even when right notes are played. */
  private holdUntil = 0;
  private lastWrong: WrongKey | null = null;
  /** This pass's key lights (ft_Y_06): the wrong presses on the awaited note, and whether a key was lit. */
  private keyLightPlay: KeyLightPlay = startKeyLightPlay();
  /** The step whose keys are lit now; null while none is. */
  private litStep: number | null = null;
  /** The awaited step whose light is offered and seen, its note counting for a young player's wait (ft_1_61 rule 4); none else. */
  private offeredStep: number | null = null;
  /** The wrong presses in the current bar (or piece) for the teacher's sanctuary (ft_Y_06 rule 6). */
  private sanctuaryCount: SanctuaryCount;
  /** The sanctuary's count so far, carried to the next run of the same visit (a wrong press ends a learning run). */
  get sanctuaryNow(): SanctuaryCount {
    return this.sanctuaryCount;
  }

  /** The notes read and the chords played in this run, for the player's practice record (ft_1_51 rule 1). */
  private notesRead = new PieceNoteTally();
  /** Whether what an event of the key just judged tells was read: its bar is not known by heart yet (ft_1_51 rule 1). */
  private readNow: (event: JudgeEvent) => boolean = () => true;
  /** Of each bar judged in this run, whether it was read as it was played: a judgement after the run goes by the same. */
  private readonly barsRead = new Map<number, boolean>();
  /** Wait mode: the time from each note awaited to its right key (ft_1_61 rule 3). */
  private readonly reach = new PieceReachTally();
  private chordsPlayed!: PieceChordTally;
  /** The note values and steps played in this run (core_22 rule 16); null when the run keeps no answers. */
  private ladderPlayed: PieceLadderTally | null = null;
  /** `destroy()` ran: nothing may light a key after it (a policy read that came in late). */
  private destroyed = false;
  private messageTimer: Phaser.Time.TimerEvent | null = null;
  /** Wait mode: every key the judge heard in this pass, in order (`passKeys`). */
  private keysOfPass: NoteEvent[] = [];
  /** How each key of the pass was held (ft_1_60 slice 2), and the touch asked of every note; null: no touch marks. */
  private touchWatch!: TouchWatch;
  /** The keys the notes were played with, for the colour staff's stripes (ft_1_61 rule 16), and the frame's time (ms). */
  private heldKeys = new HeldKeys();
  private stripeNowMs = 0;
  private touchAsked: PieceTouch | null = null;
  /** The live fill and target point over the hold bars (ft_1_60 rule 7), a switch; the live shares by written note. */
  private touchHelpOn = true;
  private touchLive: ReadonlyMap<number, number> = new Map();
  /** The click's or the tempo's beat (ms) the hold bars go by; null: the student's own pace. */
  private touchBeat: number | null = null;
  private markedNow: readonly (Touch | null)[] | null = null;
  /** The pass was picked up where it was left (`resume`). */
  resumed = false;
  private readonly timingLog: PlayTimingLog | null;

  constructor(private readonly scene: Phaser.Scene, private readonly options: PlaySessionOptions) {
    this.written = options.chart;
    this.play = unrollRepeats(options.chart);
    this.chart = this.play.chart;
    this.tallyAfresh();
    this.hints = options.hints ?? { noteNames: false, fingers: false };
    this.lastWrong = options.wrongKey ?? null;
    this.unevenBars = options.unevenBars ?? [];
    this.sanctuaryCount = options.sanctuaryCount ?? startSanctuaryCount();
    this.scoreView = options.tempo?.scoreView ?? 'colour';
    const tempo = options.tempo;
    // a looped section's next lap goes on at `startAtMs` with no count-in: the clock was already running; a start on the
    // first note has none either
    const noCountIn = tempo !== undefined && (tempo.startAtMs !== undefined || tempo.start === 'firstNote');
    this.transport = tempo ? new Transport(this.chart, { tempoPercent: tempo.percent, loops: tempo.loop === true, ...(noCountIn ? { countInBars: 0 } : {}) }) : null;
    if (tempo?.startAtMs !== undefined) {
      this.transport!.start(tempo.startAtMs);
      // a lap goes on at the pace the one before was left at
      if (tempo.rate !== undefined) this.transport!.follow(0, tempo.startAtMs, tempo.rate);
    }
    // the MIDI timing log (ft_Y_27): one session per piece played, saved when it ends (off, every call returns at once)
    this.timingLog = (scene.registry as Phaser.Data.DataManager | undefined) ? contextOf(scene)?.timingLog ?? null : null;
    const mode = tempo ? (tempo.follow ? 'tempo-follow' : 'tempo') : 'wait';
    this.timingLog?.begin(`${mode}:${options.chart.id}`, {
      screen: scene.scene.key, piece: options.chart.id, mode, ...(tempo ? { tempo: `${tempo.percent}%`, loop: String(tempo.loop === true), start: tempo.start ?? 'anyKey' } : {}),
      hints: `names ${this.hints.noteNames ? 'on' : 'off'}, fingers ${this.hints.fingers ? 'on' : 'off'}`, bars: `${options.chart.bars.length}`,
      score: scoreLines(options.chart).join(SCORE_SEPARATOR),
    });
    const steps = buildSteps(this.chart);
    this.stepTicks = steps.map((s) => s.tick);
    this.singles = steps.map((s) => (s.noteIndices.length === 1 ? this.chart.notes[s.noteIndices[0]!]!.midi : null));
    this.startJudge(options.resume);
  }

  /** Where the student stands, for a band that follows them (ft_1_83 rule 7, step 3). */
  get lead(): Lead {
    const { stepIndex } = this.controller.getState();
    return { played: this.stepTicks[stepIndex - 1] ?? null, awaited: this.stepTicks[stepIndex] ?? null };
  }

  /** The ticks of the notes the student plays. */
  get steps(): readonly number[] {
    return this.stepTicks;
  }

  /** Wait mode: the keys of this pass so far, for picking it up again on a fresh judge (`resume`); none in Tempo mode. */
  get passKeys(): readonly NoteEvent[] {
    return this.transport ? [] : this.keysOfPass;
  }

  /**
   * Tempo mode: the keys pressed in this run on the played chart's own clock (ms from its first beat, the count-in before it
   * negative, the time a fermata was held left out), so a key the judge left out still tells a slip's cause (ft_1_67 rule 9); none in Wait mode or before the start.
   */
  get runPresses(): Press[] {
    const first = this.transport?.timeOfTick(0) ?? null;
    const pressed = this.modeNow instanceof StandInMode ? this.modeNow.presses : this.keysOfRun.filter((k) => k.kind === 'on' && k.velocity > 0);
    return first === null ? [] : pressed.map((k) => ({ midi: k.midi, timeMs: k.timeMs, ms: this.transport!.writtenMsAt(k.timeMs)! }));
  }

  /** Tempo mode: the keys of this run after the one that started its clock, on the played chart's own clock, and the piano's key plan, to judge it again (ft_1_67 rule 14). */
  get runKeys(): Pick<RunPlayed, 'keys' | 'plan'> {
    const first = this.transport?.timeOfTick(0) ?? null;
    if (first === null) return { keys: [] };
    const started = first - this.transport!.countInMs;
    return { keys: this.keysOfRun.filter((k) => k.timeMs > started).map((k) => ({ ...k, timeMs: k.timeMs - first })), plan: this.keyPlan };
  }

  /** How the run's notes stand: as judged again once it was over, else as the judge has them. */
  private get stateNow(): PlayState {
    return this.settledState ?? this.controllerNow.getState();
  }

  /** The notes read, the chords, note values and steps played are counted from nothing. */
  private tallyAfresh(): void {
    const { answers } = this.options;
    this.notesRead = new PieceNoteTally();
    this.chordsPlayed = new PieceChordTally(answers ? pieceChords(this.chart, buildSteps(this.chart), CHORDS.qualities) : new Map());
    this.ladderPlayed = answers ? new PieceLadderTally(this.chart) : null;
  }

  /** Counts what `events` tell; a bar known by heart is no reading (`isRead`). */
  private tally(events: readonly JudgeEvent[], isRead: (event: JudgeEvent) => boolean): void {
    for (const event of events) {
      const read = isRead(event);
      if (read) {
        this.notesRead.judged(event);
        this.chordsPlayed.judged(event);
      }
      this.ladderPlayed?.judged(event, read);
    }
  }

  /**
   * A run whose record waited for its end (`settles`) is over: as judged again (ft_1_67 rule 14), its notes show and are kept
   * as that judgement has them; `null`, it stands as judged live.
   */
  settle(run: Pick<JudgedRun, 'state' | 'events'> | null): void {
    if (run) {
      this.showSettled(run.state);
      this.tallyAfresh();
      this.tally(run.events, readAtOnce(run.events, (bar) => this.barsRead.get(bar) ?? true));
    }
    this.keepAnswers();
  }

  /** Its notes take the later judgement's colours, for every staff drawn from now on, and a wrong key it does not have goes. */
  private showSettled(state: PlayState): void {
    this.settledState = state;
    this.applyState(state);
    if (state.lastJudged?.verdict === 'wrong') return;
    // the last key, wrong as heard live, was right after all: it does not stay on the staff
    this.clearWrongKey();
  }

  /** The chart the staff draws: the written chart, or what `shown` puts in its place. */
  private get drawn(): Chart {
    return this.options.shown?.chart ?? this.written;
  }

  /** How the piece is played on a piano too short for it (ft_1_89 rule 7); a section goes as its whole piece does. */
  private get keyPlan(): KeyPlan | null {
    this.keyPlanNow ??= { plan: this.options.asWritten ? null : keyPlanOf(this.chart, PIANO_KEYS.now, this.options.section?.whole ?? this.options.shown?.chart) };
    return this.keyPlanNow.plan;
  }

  /** Worked out once for this session: a piano set up or plugged in under it counts from the next. */
  private keyPlanNow: { plan: KeyPlan | null } | null = null;

  /** What the piano attached asks of the hands: the octave of the notes it lacks, and its Transpose to put right. */
  private drawPianoSigns(drawn: Chart): void {
    const { asWritten, restingTracks } = this.options, plan = asWritten ? asWrittenPlan() : this.keyPlan;
    // a quest's missing notes are the student's to find by ear: a mark would tell where they lie, and the others are not played
    const octaves = asWritten && this.options.gaps ? [] : octavesOff(drawn, plan, restingTracks), { faint = [] } = this.options.shown ?? {};
    this.view?.setStandIns(octaves.map((off, i) => (asWritten && faint.some(({ from, to }) => drawn.notes[i]!.bar >= from && drawn.notes[i]!.bar <= to) ? 0 : off)), plan !== null && plan.move !== 0);
    if (!asWritten) this.view?.setPianoShift(PIANO_SHIFT.shift);
  }

  /** The key that plays a note of the chart on this piano, for the lights. */
  keyOf(noteIndex: number): number {
    return plannedKey(this.chart.notes[noteIndex]!.midi, this.keyPlan);
  }

  /** The judge of the round on screen. */
  get controller(): PracticeController {
    return this.controllerNow;
  }

  /** The staff on screen, and its layout; null before the first draw. */
  get staffView(): StaffView | null {
    return this.view;
  }

  get layout(): StaffLayout | null {
    return this.layoutNow;
  }

  get message(): string {
    return this.messageNow;
  }

  /** True while an icon stands before the message, for tests. */
  get messageHasIcon(): boolean {
    return this.iconNow !== undefined;
  }

  getState(): PlayState {
    return this.controllerNow.getState();
  }

  /**
   * A fresh judge for the same chart: the piece again from its first note (the play started over). Wait mode only: a
   * Tempo-mode transport cannot start over.
   */
  restart(): void {
    if (this.transport) throw new Error('PlaySession.restart: Tempo mode starts over with a new scene');
    this.controllerNow.dispose();
    this.keepAnswers();
    this.notesRead.newPass();
    this.chordsPlayed.newPass();
    this.ladderPlayed?.newPass();
    this.startJudge();
    this.drawTouch();
  }

  /** The one written note of each step, null for a chord, for `watchShift`; and the pass it watches. */
  /** Where each step begins, in ticks. */
  private readonly stepTicks: readonly number[];
  private readonly singles: readonly (number | null)[];
  private shiftPass = 0;
  /** The last key came through the microphone: an old piano may be tuned low, and has no Transpose. */
  private byMicrophone = false;

  private startJudge(resume?: PlaySessionOptions['resume']): void {
    const { callbacks } = this.options;
    this.keysOfPass = [];
    this.heldKeys = new HeldKeys((midi) => plannedKey(midi, this.keyPlan));
    this.shiftPass++;
    this.touchWatch = new TouchWatch(this.chart, (midi) => plannedKey(midi, this.keyPlan));
    this.touchLive = new Map();
    this.keyLightPlay = startKeyLightPlay();
    this.litStep = null;
    this.offeredStep = null;
    this.awaitedTick = this.awaitedAfterMs = this.helpAtMs = null;
    const waitMode = (): PlayMode => onPianoKeys(this.chart, new WaitMode(this.chart, { hints: this.hints }), this.keyPlan);
    let mode: PlayMode = this.transport
      ? onPianoKeys(this.chart, new TempoMode(this.chart, this.transport, {
        hints: this.hints, loop: this.options.tempo?.loop === true, start: this.options.tempo?.start ?? 'anyKey',
        ...(this.options.tempo?.follow ? { follow: this.options.tempo.follow } : {}),
      }), this.keyPlan)
      : waitMode();
    this.resumed = false;
    if (resume && !this.transport && resume.keys.length > 0) {
      if (replayKeys(mode, resume.keys, resume.nowMs)) {
        this.keysOfPass = [...resume.keys];
        this.resumed = true;
      } else mode = waitMode();
    }
    this.modeNow = mode;
    // the keys the judge hears are kept, so a pass left for the settings can be picked up again
    const keyboard: KeyboardInput = {
      id: this.options.keyboard.id,
      getStatus: () => this.options.keyboard.getStatus(),
      onStatus: (listener) => this.options.keyboard.onStatus(listener),
      dispose: () => this.options.keyboard.dispose(),
      onNote: (listener) => this.options.keyboard.onNote((event) => {
        this.byMicrophone = event.source === MICROPHONE_SOURCE;
        if (!this.transport) this.keysOfPass.push(event);
        else this.keysOfRun.push(event);
        // the watch hears the key before the judge, so a right note finds its press (ft_1_60 slice 2)
        const held = this.touchWatch.key(event);
        this.heldKeys.key(event);
        listener(event);
        if (held) this.drawTouch();
      }),
    };
    this.controllerNow = new PracticeController(this.chart, keyboard, {
      onChange: (state) => {
        this.applyState(state);
        this.noteAwaited(state);
        this.lightAwaited(state);
        this.tellAwaited(state);
        callbacks.onChange?.(state);
      },
      onJudged: (event, state) => {
        this.keyLightPlay = keyLightAfterEvent(this.keyLightPlay, event);
        this.watchShift(event);
        const now = this.options.now;
        const answer = now && !this.transport ? this.reach.judged(event, now(), this.readNow(event)) : undefined;
        if (answer && event.type === 'NoteJudged') {
          const reachMs = answer.firstTry ? answer.latencyMs ?? null : null;
          if (event.stepIndex === this.offeredStep) this.options.keyLights?.waitNote?.(reachMs, this.awaitedAfterMs ?? 0);
          const place = this.awaitedShown[0] === undefined || !this.layoutNow ? undefined : placeOfNote(this.layoutNow, this.awaitedShown[0]);
          const read = noteWasRead({ firstTry: answer.firstTry, reachMs: reachMs ?? 0, afterMs: this.awaitedAfterMs, helpAtMs: this.helpAtMs });
          if (place !== undefined && read !== null) this.options.noteRead?.(place, read);
        }
        if (event.type === 'NoteJudged' && event.verdict === 'wrong') this.sanctuaryCount = countSanctuaryWrong(this.sanctuaryCount, this.options.keyLights?.gate?.sanctuary(), event.bar);
        this.followKey(event);
        this.followCursor(state);
        callbacks.onJudged(event, state);
      },
      onCompleted: (result) => callbacks.onCompleted(result),
      onEvents: (events: readonly JudgeEvent[], state: PlayState) => {
        // every judge event, missed notes and the piece's end too, goes to the MIDI timing log (ft_Y_27)
        if (this.timingLog) for (const event of events) this.timingLog.judged(event);
        this.touchWatch.judged(events);
        this.heldKeys.judged(events);
        if (this.touchShown) this.drawTouch();
        this.readNow = readAtOnce(events, (bar) => this.barsRead.set(bar, this.options.barRead?.(bar) ?? true).get(bar)!);
        this.tally(events, this.readNow);
        if (!this.options.settles && events.some((e) => e.type === 'PieceCompleted')) this.keepAnswers();
        callbacks.onEvents?.(events, state);
      },
    }, this.hints, mode, false);
    this.noteAwaited(this.controllerNow.getState());
    this.lightAwaited(this.controllerNow.getState());
    this.tellAwaited(this.controllerNow.getState());
  }

  /** A piano on Transpose is noticed (ft_1_89 rule 9); the quests that ask for other keys than the written ones tell nothing. */
  private watchShift(event: NoteJudged): void {
    if (this.options.asWritten || this.byMicrophone) return;
    const note = this.singles[event.stepIndex] ?? null;
    // the wrong keys of a piece moved whole reach the judge moved back; where single notes stand in, as they are
    const key = note !== null && this.keyPlan?.move === 0 ? plannedKey(note, this.keyPlan) : note;
    PIANO_SHIFT.judged(event, note, `${this.runMark}.${this.shiftPass}`, key);
    // against what is drawn: another piano may have taken the shift away in between
    if (this.view && this.view.pianoShiftShown !== PIANO_SHIFT.shift) this.view.setPianoShift(PIANO_SHIFT.shift);
    // each player is told once, also one who comes to a piano whose shift was noticed before
    const tip = PIANO_SHIFT.shift === 0 || event.verdict === 'correct' ? null : markTipFor(this.scene, 'shift');
    if (tip !== null) this.say(tip, SHIFT_TIP_MS, true);
  }

  /** The notes read and chords played so far to the practice record (ft_1_51 rule 1), each once. */
  private keepAnswers(): void {
    const answers = [...this.notesRead.take().map(noteAnswerItem), ...this.chordsPlayed.take(), ...(this.ladderPlayed?.take() ?? []), ...this.reach.take()];
    if (answers.length > 0) this.options.answers?.(answers);
  }

  /** The awaited keys to whoever listens for them (ft_Y_25): the keys of the step awaited, none once the run is over. */
  private tellAwaited(state: PlayState): void {
    const clock = this.transport?.started ? this.transport : null;
    const step = awaitedStep(this.chart, state, String(this.runMark), clock ? (tick) => clock.timeOfTick(tick) : undefined, this.options.tempo?.follow !== undefined);
    this.options.awaitedKeys?.(awaitedKeys(step, this.keyPlan));
  }

  /** The step awaited now, and since when, for the wait before a key lights (ft_Y_06 rule 12) and the time to the right key (ft_1_61 rule 3). */
  private noteAwaited(state: PlayState): void {
    const now = this.options.now;
    if (!now || state.done || state.awaiting.length === 0) return;
    const at = now();
    this.awaitedShown = this.toWritten(state).awaiting;
    if (this.keyLightPlay.awaited?.step !== state.stepIndex) {
      const { tempoMap, ppq } = this.chart;
      const tick = this.chart.notes[state.awaiting[0]!]!.tick;
      // a slowed Tempo run holds its notes longer
      const pace = (this.options.tempo?.percent ?? 100) / 100;
      this.awaitedAfterMs = this.awaitedTick === null || tick < this.awaitedTick ? null : (tickToMs(tempoMap, tick, ppq) - tickToMs(tempoMap, this.awaitedTick, ppq) + this.fermataMs(this.awaitedTick, tick)) / pace;
      this.awaitedTick = tick;
      this.helpAtMs = null;
    }
    this.keyLightPlay = keyLightAwaited(this.keyLightPlay, state.stepIndex, at, this.awaitedAfterMs ?? 0);
    if (!this.transport) this.reach.awaited(state.stepIndex, state.awaiting.map((i) => this.chart.notes[i]!.midi), at);
  }

  /** How long a fermata between two places in the played chart is held, before a key lights for the note after it. */
  private fermataMs(from: number, to: number): number {
    const holds = fermataHolds(this.chart);
    return heldBefore(holds, to) - heldBefore(holds, from);
  }

  /** The awaited step got help at `nowMs`; its first counts. */
  private helped(nowMs: number): void {
    const { awaited } = this.keyLightPlay;
    if (awaited) this.helpAtMs ??= nowMs - awaited.atMs;
  }

  /**
   * Light the awaited key (every key of an awaited chord) when the key-light rule says so (ft_Y_06.AC1, AC2, AC15), else none.
   * The rule is the core's (`keyLitNow`); a key lit where it can be seen makes the light a help of this pass.
   */
  private lightAwaited(state: PlayState): void {
    const lights = this.options.keyLights;
    if (!lights) return;
    const offered = !state.done && state.awaiting.length > 0 && lights.seen() && lights.settings().enabled && this.lightsOffered(lights, state);
    this.offeredStep = offered ? state.stepIndex : null;
    const lit = offered && keyLitNow(this.keyLightPlay, lights.settings(), state.stepIndex, this.options.now?.());
    if (lit) {
      this.keyLightPlay = markKeyLit(this.keyLightPlay);
      if (this.options.now) this.helped(this.options.now());
    }
    this.litStep = lit ? state.stepIndex : null;
    lights.output.setLitKeys(lit ? state.awaiting.map((i) => this.keyOf(i)) : []);
  }

  /**
   * Every frame: light the awaited key once its wait is over (ft_Y_06 rule 12). Nothing while it is lit already, before the
   * wait ends, or with no wait.
   */
  tickLights(nowMs: number): void {
    const lights = this.options.keyLights;
    if (this.destroyed || !lights) return;
    const state = this.controllerNow.getState();
    if (this.litStep === state.stepIndex) return;
    const due = keyLightDueMs(this.keyLightPlay, lights.settings(), state.stepIndex);
    if (due !== null && nowMs >= due) this.lightAwaited(state);
  }

  /**
   * Every frame of a young player's Wait-mode run: a note awaited for `afterMs` past the note before it shows the colours it had lost again, until it
   * is played (ft_1_61 rule 17).
   */
  tickColours(nowMs: number, afterMs: number): void {
    if (this.destroyed || this.transport || !this.colourLook?.fades) return;
    const state = this.controllerNow.getState();
    const { awaited } = this.keyLightPlay;
    const back = awaited?.step === state.stepIndex && !state.done && nowMs - awaited.atMs - awaited.heldMs >= afterMs;
    if (back) this.helped(nowMs);
    this.view?.setColoursBack(back ? this.awaitedShown : []);
  }

  /** Light again from the state as it is: the teacher's policy was read after the first key was awaited. */
  relightKeys(): void {
    if (this.destroyed) return;
    this.lightAwaited(this.controllerNow.getState());
  }

  /** Whether the key-light switch is offered now (the practice screen draws it only then): on a standalone run always, in a teaching run as the teacher offers it. */
  get keyLightSwitchOffered(): boolean {
    const lights = this.options.keyLights;
    return lights !== undefined && this.lightsOffered(lights, this.controllerNow.getState());
  }

  /** Whether this run may light a key now: always on a standalone run; in a teaching run as the teacher offers it, the sanctuary included. */
  private lightsOffered(lights: NonNullable<PlaySessionOptions['keyLights']>, state: PlayState): boolean {
    const gate = lights.gate;
    if (!gate) return true;
    const first = state.awaiting[0];
    const note = first === undefined ? undefined : this.chart.notes[first];
    const bar = note === undefined ? -1 : barIndexAtTick(this.chart.bars, note.tick);
    return gate.offered(sanctuaryOpen(this.sanctuaryCount, gate.sanctuary(), bar));
  }

  /** A key was lit for this pass, also when the light is switched off by now (no first sight, ft_1_49 rule 9). */
  get keyWasLit(): boolean {
    return this.keyLightPlay.lit;
  }

  /** How this pass used the key light (ft_Y_06 rule 4), for its XP: none, from the start, or after wrong presses. */
  get keyLightUse(): KeyLightUse {
    return this.options.keyLights ? keyLightUse(this.keyLightPlay, this.options.keyLights.settings()) : 'none';
  }

  /**
   * How far the wait before the awaited key lights has run at `nowMs`, 0 to 1 (ft_1_61 rule 6: the ring by the note fills
   * with it); null while no wait runs: the note before still lasts, no light offered, no wait, the key already lit, or the light gone off.
   */
  lightWaitFraction(nowMs: number): number | null {
    const lights = this.options.keyLights;
    if (this.destroyed || !lights) return null;
    const state = this.controllerNow.getState();
    if (this.offeredStep !== state.stepIndex || this.litStep === state.stepIndex) return null;
    const due = keyLightDueMs(this.keyLightPlay, lights.settings(), state.stepIndex);
    const { awaited } = this.keyLightPlay;
    const from = awaited ? awaited.atMs + awaited.heldMs : Infinity;
    if (due === null || !Number.isFinite(due) || due <= from || nowMs < from) return null;
    return Math.min(1, Math.max(0, (nowMs - from) / (due - from)));
  }

  /** Tempo mode, every frame: let the judge's clock reach `keysUntilMs` (`SongClock.keysUntilMs`). Wait mode does nothing. */
  advance(keysUntilMs: number): void {
    this.controllerNow.advance(keysUntilMs);
    // the clock may have started since the step was told (a start key, the count-in): tell it again, with its time
    if (this.transport?.started) this.tellAwaited(this.controllerNow.getState());
  }

  /** A tick of the judge's chart as the same moment on the staff drawn: its written pass, in the piece a run is shown in. */
  staffTick(playTick: number): number {
    return writtenTick(this.play, playTick) + (this.options.shown?.offset ?? 0);
  }

  /** The timing view changed from the bubble (d323): shown from the next `drawStaff` on. */
  setScoreView(view: PlaySettings['scoreView']): void {
    this.scoreView = view;
  }

  /** The beat lanes drawn from the next `drawStaff` on; none hides them. */
  setLanes(looks: readonly LaneLook[]): void {
    this.laneLooks = looks;
  }

  /** The latest right key anchors the lane's wave in Wait mode: it runs on from there. */
  private followKey(event: JudgeEvent): void {
    if (event.type !== 'NoteJudged' || event.verdict !== 'correct') return;
    const note = this.chart.notes[event.noteIndex];
    if (!note) return;
    const tick = this.staffTick(note.tick);
    // a chord's other keys keep the time of its first
    if (this.laneAnchor?.tick !== tick) this.laneAnchor = { tick, atMs: event.timeMs };
  }

  /** The key in force at the note awaited now, on the staff drawn: a piece may change it at a bar line (core_09.AC57). */
  get keyNow(): Chart['keyMap'][number] {
    const { keyMap } = this.drawn;
    return keyAt(keyMap, this.cursorTick ?? keyMap[0]!.tick);
  }

  /** The bar of the staff the play stands in (0-based, of the chart played), by the next note asked; null once all are played. */
  get barNow(): number | null {
    const next = this.controllerNow.getState().awaiting[0], note = next === undefined ? undefined : this.chart.notes[next];
    const bar = note === undefined ? -1 : barIndexAtTick(this.written.bars, this.staffTick(note.tick));
    return bar < 0 ? null : bar;
  }

  /** The next note awaited after a key: the bar where a lane that follows the click runs its wave. */
  private followCursor(state: PlayState): void {
    const next = state.awaiting[0];
    const note = next === undefined ? undefined : this.chart.notes[next];
    if (note) this.cursorTick = this.staffTick(note.tick);
  }

  /**
   * Move the lane's wave to `nowMs` (core_13.AC1): in Tempo mode with the piece's clock, so it runs with the playhead and the
   * click; in Wait mode on from the latest right key at `msPerQuarter` (the click's, or the student's own pace in learning),
   * at most a bar on, where it waits for the next key; none with no pace. `marks` colour the keys played, by staff tick.
   */
  moveLane(nowMs: number, msPerQuarter: number | null, marks: ReadonlyMap<number, LaneMark>, click?: { beat: { beatInBar: number; atMs: number } | null; msPerQuarter: number; byBar: boolean } | null): void {
    if (!this.view || this.laneLooks.length === 0) return;
    const drawn = this.drawn;
    const playTick = this.transport?.tickAt(this.controllerNow.standsAt(nowMs)) ?? null;
    if (playTick !== null) {
      // Tempo mode: the piece's clock is the click's, so every lane follows it
      this.view.moveLane(playTick < 0 ? null : this.staffTick(playTick), marks);
      return;
    }
    const wave = waveTick(this.laneAnchor, msPerQuarter === null ? null : msPerQuarter / drawn.ppq, nowMs, fullBarTicks(drawn.meterMap, drawn.ppq));
    // a lane that follows the click runs on its beats, in the bar of the next note; with no click it follows the student
    const at = this.cursorTick ?? this.laneAnchor?.tick ?? 0;
    const bar = drawn.bars.find((b) => at >= b.startTick && at < b.endTick) ?? drawn.bars[0] ?? null;
    this.view.moveLane(wave, marks, click ? clickWaveTick(bar, click.beat, click.msPerQuarter, nowMs, drawn.ppq, clickedQuarters(drawn.meterMap, bar, click.byBar, drawn.ppq)) : undefined);
  }

  /** Before the first key: the wave runs over the first bar again and again at `msPerQuarter`, from `sinceMs` on, to show a pace that is asked (ft_1_96). */
  leadLane(nowMs: number, sinceMs: number, msPerQuarter: number): void {
    const { bars, ppq } = this.drawn, { startTick, endTick } = bars[0]!;
    this.view?.moveLane(startTick + ((Math.max(0, nowMs - sinceMs) * ppq) / msPerQuarter) % (endTick - startTick), new Map());
  }

  /**
   * The line and the first-beat flash at `nowMs` (core_13 rules 3 and 5): with `line`, the line where Tempo mode's clock is,
   * on the staff as drawn (a repeat goes back with it; none in the count-in and none in Wait mode); `light` is how brightly
   * the frame shines (0 to 1) round the line of music being played, in Wait mode the one of the next note.
   */
  moveBeatHelp(nowMs: number, line: boolean, light: number): void {
    const { view, layoutNow: layout, drawn } = this;
    if (!view || !layout) return;
    const playTick = this.transport?.tickAt(this.controllerNow.standsAt(nowMs)) ?? null;
    const at = playTick === null || playTick < 0 ? null : this.staffTick(playTick);
    if (line && at !== null && this.lineWay?.layout !== layout) this.lineWay = { layout, at: beatLine(layout, drawn) };
    this.lineNow = line && at !== null ? this.lineWay!.at(at) : null;
    const system = light > 0 ? flashSystem(layout, drawn, at ?? (this.transport ? 0 : this.cursorTick ?? 0)) : 0;
    view.setBeatHelp(this.lineNow, light > 0 ? { system, light } : null);
  }
  /** The line's way through the staff drawn, made when it is first shown on it. */
  private lineWay: { layout: StaffLayout; at: (tick: number) => Playhead | null } | null = null;
  private lineNow: Playhead | null = null;

  /** Tempo mode: move the playhead to where the piece is at `nowMs`; with the line shown, the grey ends at the line. */
  movePlayhead(nowMs: number): void {
    const tick = this.transport?.tickAt(this.controllerNow.standsAt(nowMs)) ?? null;
    if (tick !== null && this.layoutNow) this.view?.setPlayhead(this.lineNow ?? playheadAt(this.layoutNow, this.written, writtenTick(this.play, tick)));
  }

  setHints(hints: Hints): void {
    this.hints = hints;
    this.controllerNow.setHints(hints);
  }

  /** Stop listening to the keyboard (the piece or the exchange is over); what is on screen stays. */
  stop(): void {
    this.controllerNow.dispose();
    this.keepAnswers();
    this.litStep = null;
    this.offeredStep = null;
    this.options.keyLights?.output.setLitKeys([]);
  }

  /** The bars outside a run faint, and round a missed note's loop the rest of its bars too (ft_1_32 rules 20 and 24). */
  private veilRest(view: StaffView, layout: StaffLayout, drawn: Chart): void {
    const shown = this.options.shown;
    view.veil(shown?.faint ?? [], shown?.look, shown?.only ? loopSpans(layout, drawn, shown.only) : null);
  }

  /** How the staff is laid out in `area`; `chordRoom` keeps a row over each line for the names of the song's chords. */
  private layoutOptions(area: { width: number; height: number }, prefs: StaffPrefs, chordRoom: boolean) {
    // in Tempo mode with the Scores view, room above chords for their stacked scores, so none goes off the page
    // the staff space range counts CSS pixels, so Windows display scaling keeps the notes as big as the player had them
    return { viewport: { width: area.width, height: area.height }, scroll: true, ...staffSpaceLimits(this.scene.scale.zoom), scoreRoom: this.transport !== null && this.scoreView === 'number', touchRoom: this.touchShown, chordRoom, nameRoom: this.options.partMarks !== undefined, markRoom: this.options.section !== undefined || this.options.shown !== undefined, staffGap: prefs.staffGap, noteNaming: prefs.noteNaming, ...chordNamesOption(prefs), aligned: prefs.aligned === true, unnamed: prefs.unnamed === true, dynamicRoom: prefs.loudnessRoom === true, ...(this.options.restingTracks ? { restingTracks: this.options.restingTracks } : {}) };
  }

  /** The numbers over the bars, as printed: a piece's pick-up is bar 0 (core_09.AC25). A learning run draws the whole piece, numbered from its first bar, a page of a piece as in the piece. */
  private barNumbers(mode: BarNumberSettings['mode'], bars: number): BarNumber[] {
    const { shown, section } = this.options;
    return barNumbersToShow(mode, bars, shown ? shown.numbered?.first ?? 0 : section?.first ?? 0, shown?.numbered?.printed ?? printedNumbers(section?.whole ?? this.written));
  }

  /**
   * Draw the staff into `area` (screen pixels), laid out for the player's settings and brought up to date with the
   * judge. A section is drawn at the size of the whole piece, with the whole piece's bar numbers.
   */
  drawStaff(area: { top: number; width: number; height: number }, prefs: StaffPrefs): StaffView {
    const settings = prefs.staffSettings;
    const chords = this.options.chordLine?.() ?? [];
    const options = this.layoutOptions(area, prefs, chords.length > 0);
    this.naming = prefs.noteNaming;
    const section = this.options.section;
    const drawn = this.drawn;
    this.areaWidth = area.width;
    this.sheetArea = { x: 0, y: area.top, w: area.width, h: area.height };
    let whole = layoutForSettings(section?.whole ?? this.written, options, settings);
    const room = this.options.roomRight ?? 0;
    if (room > 0) {
      // the room is in staff spaces of the staff that is left: laid out once to know its size, then again narrower
      options.viewport = { ...options.viewport, width: Math.max(1, area.width - Math.ceil(room * whole.staffSpace)) };
      whole = layoutForSettings(section?.whole ?? this.written, options, settings);
    }
    const layout = section ? layoutSection(drawn, whole, options, settings) : whole;
    this.layoutNow = layout;
    const numbers = this.barNumbers(prefs.barNumberSettings.mode, drawn.bars.length);
    // the parchment runs the whole width of the area, also past a staff that leaves room at its right
    this.view = new StaffView(this.scene, layout, undefined, { ...this.hints, chordFingers: this.options.chordFingers === true, ink: prefs.helperInk ?? DEFAULT_HELPER_INK }, { x: 0, y: area.top }, numbers, room > 0 ? { x: 0, width: area.width } : undefined);
    this.view.setDurationMarks(durationMarks(layout, drawn, prefs.durationHelp));
    this.view.setLanes(this.laneLooks.map((look) => ({ dots: laneDots(layout, drawn, look.place, look.offset), look })), drawn.ppq);
    // where the hand moves, shown with the finger numbers (ft_1_30.AC10)
    this.view.setHandShifts(this.handShiftsOf(drawn));
    this.veilRest(this.view, layout, drawn);
    this.view.setFollow(followOf(settings));
    // the sheet drawn again stands where it stood (ft_0_16 rule 10); the play's line then decides from there
    if (this.scrollKept !== null) this.view.scrollTo(this.scrollKept);
    if (this.options.partMarks) this.view.setPartMarks(this.options.partMarks);
    if (chords.length > 0) this.view.setChordLine(placeChords(layout, drawn, chords));
    if (this.transport) this.view.followPlayhead(true);
    this.applyState(this.stateNow);
    if (this.lastWrong) this.showWrongKey(this.lastWrong);
    if (this.breathing) this.view.breathe(true);
    if (this.passScoreNow) this.drawPassScore(this.passScoreNow.stars, this.passScoreNow.numbers);
    if (this.chipsNow) this.view.setChips(this.chipsNow);
    this.drawTouch();
    if (this.colourLook) this.setColourLook(this.colourLook);
    if (this.teacherPlays) this.view.setTeacherPlays(true);
    if (this.unevenBars.length > 0) this.view.setUnevenBars(this.unevenBars, this.wrongKeyBars);
    this.drawPianoSigns(drawn);
    if (this.spots.length > 0) this.setSpots(this.spots);
    return this.view;
  }

  /** Where the hand moves on the staff `drawn`: a practised section shows the whole piece's moves (ft_1_30.AC10). */
  private handShiftsOf(drawn: Chart): ReturnType<typeof handShiftMap> {
    const level = LEVELS.find((l) => l.level === drawn.level);
    const { section, shown } = this.options;
    return section && !shown ? sectionShiftMap(section.whole, drawn, section.first, level) : handShiftMap(drawn, level);
  }

  /** After a Pulse run, the piece's uneven bars marked under the staff (ft_1_64 rule 12), kept for every staff drawn again. */
  setUnevenBars(bars: readonly number[], wrong: readonly number[] = []): void {
    this.unevenBars = bars;
    this.wrongKeyBars = wrong;
    this.view?.setUnevenBars(bars, wrong);
  }

  /** The counted mistakes marked on the staff (ft_1_67 rule 11): each chip's written ticks, its stage and count; kept for every staff drawn again. */
  setSpots(spots: readonly { ticks: readonly number[]; stage: SpotStage; count: number; current: boolean }[]): void {
    this.spots = spots;
    const { drawn } = this;
    this.view?.setSpots(spots.map(({ ticks, ...spot }) => ({
      ...spot, meter: meterAt(drawn.meterMap, ticks[0] ?? 0),
      steps: ticks.map((tick) => drawn.notes.flatMap((n, i) => (n.tick === tick ? [i] : []))),
    })));
  }
  private spots: Parameters<PlaySession['setSpots']>[0] = [];
  private unevenBars: readonly number[] = [];
  private wrongKeyBars: readonly number[] = [];

  /** The teacher's hat at the cursor (ft_1_26.AC13), kept for every staff drawn again. */
  setTeacherPlays(on: boolean): void {
    this.teacherPlays = on;
    this.view?.setTeacherPlays(on);
  }
  private teacherPlays = false;

  /** A young player's colour staff (ft_1_61 rule 10), kept for every staff drawn again; null, the plain staff. */
  setColourLook(look: ColourLook | null): void {
    this.colourLook = look;
    this.view?.setColourLook(look, look?.stripes && this.layoutNow ? staffStripes(this.layoutNow, this.drawn) : undefined);
    if (this.view) this.paintStripes(this.controllerNow.getState());
  }

  /**
   * Ask one touch of every note (ft_1_60 slice 2), or the touch the piece's marks ask of its marked notes ('written',
   * portato for a dot under a slur, rule 6): the hold bars over the notes; null takes them away.
   */
  setTouch(touch: PieceTouch | null): void {
    this.touchAsked = touch;
    this.drawTouch();
  }

  get touch(): PieceTouch | null {
    return this.touchAsked;
  }

  /** The live fill and the target point over the hold bars (ft_1_60 rule 7): on by default, a switch beside the touches. */
  setTouchHelp(on: boolean): void {
    this.touchHelpOn = on;
    this.touchLive = new Map();
    this.drawTouch();
  }

  get touchHelp(): boolean {
    return this.touchHelpOn;
  }

  /**
   * Every frame (rule 7): the bar of each note whose key is down fills as it is held, at `beatMs` a quarter (the click's or
   * the tempo's) or else the student's pace this pass. Drawn again only while a key fills or one just stopped.
   */
  tickTouch(nowMs: number, beatMs: number | null): void {
    // the bands to come are those of the beat (rule 5): a new one draws them again, before the first key too
    const newBeat = beatMs !== this.touchBeat;
    this.touchBeat = beatMs;
    if (newBeat && this.touchShown) this.drawTouch();
    if (!this.touchHelpOn || !this.touchShown) return;
    const live = this.touchWatch.live(nowMs, beatMs);
    if (live.size === 0 && this.touchLive.size === 0) return;
    this.touchLive = this.writtenLive(live);
    this.drawTouch();
  }

  /** The hold bars filled as a tune that sounds holds its notes, by written note, so what is heard is seen; the next `tickTouch` takes them away. */
  showHolds(shares: ReadonlyMap<number, number>): void {
    this.touchLive = new Map(shares);
    this.drawTouch();
  }

  /** The live shares by play note as the staff's written notes (a repeat's written note shows its pass that is on). */
  private writtenLive(live: ReadonlyMap<number, number>): Map<number, number> {
    if (this.play.chart === this.written || live.size === 0) return new Map(live);
    const state = this.controllerNow.getState();
    const position = state.awaiting.length > 0 ? Math.min(...state.awaiting) : this.chart.notes.length;
    const out = new Map<number, number>();
    writtenView(this.play, this.written.notes.length, position).forEach((p, w) => {
      const share = live.get(p);
      if (share !== undefined) out.set(w, share);
    });
    return out;
  }

  /** Whether the piece marks any note portato (ft_1_60 rule 6). */
  get touchMarked(): boolean {
    return this.marked().some((t) => t !== null);
  }

  /** The touch the written notes' own marks ask, by written note. */
  private marked(): readonly (Touch | null)[] {
    this.markedNow ??= this.options.askedTouches ?? markedTouches(this.written);
    return this.markedNow;
  }

  /** Whether hold bars stand over the staff: a touch asked (by the marks, where there are any), not over a learning run's own chart, but over the Touch quest's. */
  private get touchShown(): boolean {
    return this.touchAsked !== null && (!this.options.shown || this.options.askedTouches !== undefined) && (this.touchAsked !== 'written' || this.touchMarked);
  }

  /** The touch asked of the judge's notes: one for all, or by play note from the written marks. */
  private askedPlay(): Touch | readonly (Touch | null)[] {
    if (this.touchAsked !== 'written') return this.touchAsked ?? [];
    const marks = this.marked();
    return this.play.chart === this.written ? marks : this.play.writtenNote.map((w) => marks[w] ?? null);
  }

  /** The written notes' touches this pass (the staff's notes; a repeat's written note shows its pass that is on). */
  private writtenTouches(): (NoteTouch | null)[] {
    const touches = this.touchWatch.touches(this.askedPlay());
    if (this.play.chart === this.written) return touches;
    const state = this.controllerNow.getState();
    const position = state.awaiting.length > 0 ? Math.min(...state.awaiting) : this.chart.notes.length;
    return writtenView(this.play, this.written.notes.length, position).map((p) => touches[p] ?? null);
  }

  /** The notes held with the asked touch, of the notes judged this pass; null with no touch asked. */
  touchCount(): { right: number; judged: number } | null {
    return this.touchShown ? touchCount(this.touchWatch.touches(this.askedPlay())) : null;
  }

  /** Every key of the pass so far as its note was held against the touch asked, each by its written note (the Touch quest's run). */
  playedTouches(): { written: number; touch: NoteTouch | null }[] {
    return this.touchWatch.touches(this.askedPlay()).map((touch, i) => ({ written: this.play.writtenNote[i] ?? i, touch }));
  }

  /** The hold bars over the notes, or none: not with no touch asked, nor over a learning run's own chart. */
  private drawTouch(): void {
    const view = this.view;
    const layout = this.layoutNow;
    if (!view || !layout) return;
    if (!this.touchShown || !this.touchAsked) {
      view.setTouchMarks([]);
      return;
    }
    const drawn = this.drawn;
    const ties = tieLinks(drawn, new Set(drawn.tracks.map((t) => t.id)));
    const help = this.touchHelpOn ? { live: this.touchLive } : null;
    view.setTouchMarks(touchMarks(layout, drawn, this.writtenTouches(), this.touchAsked === 'written' ? this.marked() : this.touchAsked, ties.continuations, help, this.touchBeat ?? this.touchWatch.paceMs));
  }

  private applyState(state: PlayState): void {
    const shown = this.toWritten(state);
    const { done } = this.options;
    const progress = done ? this.drawn.notes.map((_, i) => (done.includes(i) ? 'correct' : shown.noteProgress[i] ?? 'pending')) : shown.noteProgress;
    this.paintStripes(state);
    this.view?.applyProgress(progress, this.options.noCursor ? null : shown.awaiting, shown.retried);
    if (this.transport) this.view?.applyTimings(shown.noteProgress, shown.timings, this.scoreView, shown.retried);
  }

  /** Every frame: with holding on, the stripe of a note whose key is down is painted along, at `beatMs` a quarter or else the set beat (ft_1_61 rule 16). */
  tickStripes(nowMs: number, beatMs: number | null): void {
    this.stripeNowMs = nowMs;
    this.heldKeys.beatMs = beatMs;
    if (this.view && this.colourLook?.stripes && this.colourLook.holds) this.paintStripes(this.controllerNow.getState());
  }

  /** The drawn notes' stripes as far as they are painted (`stripeFills`): worked out on the notes the judge plays, as only they say what is asked. */
  private paintStripes(state: PlayState): void {
    const look = this.colourLook;
    if (!look?.stripes || !this.view) return;
    const { done } = this.options;
    const played = stripeFills(this.chart, state.noteProgress, look.holds ? this.heldKeys : null, this.stripeNowMs);
    const plays = this.play.chart === this.written ? null : this.shownPlays(state);
    this.view.setStripeFills(this.drawn.notes.map((_, i) => (done?.includes(i) ? 1 : played[plays ? plays[i] ?? -1 : i] ?? 0)));
  }

  /** The play note each written note stands for now: the pass that is on (core_09.AC18). */
  private shownPlays(state: PlayState): number[] {
    const position = state.awaiting.length > 0 ? Math.min(...state.awaiting) : this.chart.notes.length;
    return writtenView(this.play, this.written.notes.length, position);
  }

  /** The judge's state (play notes) as the written notes the staff draws: the pass that is on (core_09.AC18). */
  private toWritten(state: PlayState): Pick<PlayState, 'noteProgress' | 'awaiting' | 'timings' | 'retried'> {
    if (this.play.chart === this.written) return state;
    const shown = this.shownPlays(state);
    const timings = state.timings;
    const retried = state.retried;
    return {
      noteProgress: shown.map((p) => state.noteProgress[p] ?? 'pending'),
      awaiting: state.awaiting.map((p) => this.play.writtenNote[p]!),
      ...(timings ? { timings: shown.map((p) => timings[p] ?? null) } : {}),
      ...(retried ? { retried: shown.map((p) => retried[p] === true) } : {}),
    };
  }

  /**
   * Draw Kiur's bubble at `spot` with the current message; `onLines` hears how many lines it shows after every change. With
   * `sharpZoom` (a screen of the application layer, d338, at that zoom) its symbols and numbers are sharp, its frame pixel.
   */
  drawBubble(root: Phaser.GameObjects.Container, spot: BubbleSpot, onLines?: (lines: number) => void, sharpZoom?: number): SpeechBubble {
    this.bubble = new SpeechBubble(this.scene, root, spot, this.messageNow, sharpZoom);
    this.onBubbleLines = onLines;
    this.showMessage();
    return this.bubble;
  }

  /** The Kiur on screen, who looks puzzled at a wrong note. */
  setMascot(mascot: Mascot | null): void {
    this.mascot = mascot;
  }

  /**
   * What Kiur says in the bubble; an empty message hides it. `forMs` clears it again; with `hold` right notes played
   * meanwhile do not clear it (`feedback`).
   */
  say(text: string, forMs = 0, hold = false, icon?: Bitmap): void {
    this.messageNow = text;
    this.iconNow = icon;
    if (hold) this.holdUntil = this.scene.time.now + forMs;
    this.showMessage();
    this.messageTimer?.remove();
    this.messageTimer = null;
    if (forMs > 0) {
      this.messageTimer = this.scene.time.delayedCall(forMs, () => {
        this.messageTimer = null;
        this.messageNow = '';
        this.iconNow = undefined;
        this.showMessage();
      });
    }
  }

  /**
   * The feedback for a judged note: a right note clears the bubble (unless a held message is still on) and the played key;
   * a wrong one puts the key that was played beside the awaited note, with its name, and makes Kiur look puzzled;
   * the awaited notes stay as they are (d384). No sentence (the clean-screen rule, ft_1_12.AC7): the staff shows what was played.
   */
  feedback(event: NoteJudged, state: PlayState): void {
    this.breatheCursor(false);
    if (event.verdict === 'correct') {
      if (this.scene.time.now >= this.holdUntil) this.say('');
      this.view?.setPlayed(null);
      this.lastWrong = null;
      return;
    }
    const awaiting = this.toWritten(state).awaiting;
    this.showWrongKey({ midi: event.midi, awaiting, reason: event.reason });
    // the 8 by the played key is named in Kiur's bubble the first time this player sees it (d312)
    const tip = event.reason === 'wrong-octave' ? markTipFor(this.scene, 'octave') : null;
    if (tip !== null) this.say(tip, MESSAGE_MS, true);
    this.mascot?.setMood('hmm', HMM_MS);
  }

  /** The wrong key played last, while it is on the staff (null after a right one): carried to the next learning run. */
  get wrongKey(): WrongKey | null {
    return this.lastWrong;
  }

  /** Put a wrong key on the staff beside the awaited note (`awaiting`, of the written notes), with its name; it stays until a right key. */
  showWrongKey(wrong: WrongKey): void {
    this.lastWrong = wrong;
    const mark = this.layoutNow ? playedMark(this.layoutNow, this.drawn, wrong.awaiting, wrong.midi, this.options.gaps) : null;
    this.view?.setPlayed(mark, mark ? noteLabel(mark.spelling, this.naming) : '', wrong.reason === 'wrong-octave');
  }

  /** Take the wrong key off the staff, as a right key does. */
  clearWrongKey(): void {
    this.lastWrong = null;
    this.view?.setPlayed(null);
  }

  private showMessage(): void {
    const lines = this.bubble?.show(this.messageNow, this.iconNow) ?? 0;
    this.onBubbleLines?.(lines);
  }

  /**
   * The lit note's cursor box breathes until the first key (d312: the start needs no line): on at a start, off at the first
   * key judged or when the count-in begins. It is kept over a redraw.
   */
  breatheCursor(on: boolean): void {
    if (this.breathing === on) return;
    this.breathing = on;
    this.view?.breathe(on);
  }

  /**
   * The grade of the pass just finished, at the end of the piece's last bar (ft_1_12.AC3, d312): in a row under the staff
   * ending at its final bar line, five stars as big as a notehead's two spaces, the earned ones gold (`passStarsFor`), then
   * its numbers: the share right in percent, the wrong key's ghost notehead with the count of wrong keys, and in Tempo mode
   * the tempo gauge with the timing score. Drawn at the staff's resolution (`passScorePlace`); it stays over a redraw
   * until `hidePassScore`.
   */
  /** Chips over the staff (a section's log, d312), kept over a redraw until `showChips(null)`. */
  showChips(values: readonly string[] | null): void {
    this.chipsNow = values;
    this.view?.setChips(values);
  }

  showPassScore(stars: number, numbers?: PassNumbers): void {
    this.passScoreNow = { stars, ...(numbers ? { numbers } : {}) };
    this.drawPassScore(stars, numbers);
  }

  /** The pass's stars and numbers go. */
  hidePassScore(): void {
    this.passScoreNow = null;
    this.clearPassScore();
  }

  /** The numbers shown beside the stars now, for tests: "91%", the wrong keys, the timing; null with none shown. */
  get passScoreShown(): { stars: number; numbers?: PassNumbers } | null {
    return this.passScoreNow;
  }

  private drawPassScore(stars: number, numbers?: PassNumbers): void {
    this.clearPassScore();
    const layout = this.layoutNow;
    const view = this.view;
    if (!layout || !view) return;
    const S = layout.staffSpace;
    // one row under the last bar, ending at its final bar line: five stars as big as a notehead's two spaces, then the
    // numbers, the share right, the wrong keys by a red ghost notehead as on the staff, and in Tempo mode the timing by a
    // tempo gauge (a half dial and its needle)
    const star = S * PASS_STAR;
    const starStep = star * 1.05;
    const gap = 0.6 * S;
    const head = { rx: S * 0.6, ry: S * 0.45 };
    const r = S * 0.6;
    const style = { fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize: `${Math.round(S * 1.2)}px`, color: PASS_INK };
    const values = numbers ? [`${numbers.percent}%`, String(numbers.wrong), ...(numbers.timing !== undefined ? [String(numbers.timing)] : [])] : [];
    const texts = values.map((value) => this.scene.add.text(0, 0, value, style).setOrigin(0, 0.5).setDepth(1));
    const marks = [0, 2 * head.rx + 0.3 * S, 2 * r + 0.3 * S];
    const starsW = star + 4 * starStep;
    const rowW = starsW + texts.reduce((sum, text, i) => sum + gap + marks[i]! + text.width, 0);
    const place = passScorePlace(layout, { w: Math.ceil(rowW), h: Math.ceil(star) });
    const y = view.origin.y + place.y + place.h / 2;
    const g = this.scene.add.graphics();
    for (let i = 0; i < GRADE_STARS; i++) {
      const points = starPoints(view.origin.x + place.x + star / 2 + i * starStep, y, star / 2, star / 4.4) as Phaser.Math.Vector2[];
      g.fillStyle(i < stars ? 0xf2b632 : 0xd8d2bf, 1).fillPoints(points, true);
      g.lineStyle(Math.max(1, Math.round(S / 10)), STAFF_INK, 1).strokePoints(points, true);
    }
    g.setDepth(1);
    view.own(g);
    for (const text of texts) view.own(text);
    this.passScore = [g];
    let x = view.origin.x + place.x + starsW + gap;
    texts.forEach((text, i) => {
      if (i === 1) g.fillStyle(noteColours().wrong, WRONG_HEAD_ALPHA).fillEllipse(x + head.rx, y, head.rx * 2, head.ry * 2);
      if (i === 2) {
        const cx = x + r, cy = y + r * 0.45;
        g.lineStyle(Math.max(1, Math.round(S / 8)), STAFF_INK, 1);
        g.beginPath().arc(cx, cy, r, Math.PI, 2 * Math.PI).closePath().strokePath();
        g.lineBetween(cx, cy, cx + r * 0.55, cy - r * 0.7);
      }
      x += marks[i]!;
      text.setPosition(Math.round(x), Math.round(y));
      x += text.width + gap;
    });
    const objects: Phaser.GameObjects.GameObject[] = texts;
    this.passScore.push(...objects);
  }

  /** The prizes of learning a piece in a column at the sheet's top right (ft_1_32.AC19); they stay until the staff is drawn again. */
  showPrizes(rewards: LearnRewards, focus: PrizeFocus): void {
    this.prizes?.destroy();
    const layout = this.layoutNow;
    const view = this.view;
    if (!layout || !view) return;
    // the column's right edge a little in from the sheet's, in the room the staff left there
    const column = prizeColumn(layout.staffSpace, this.areaWidth - view.origin.x - 1.2 * layout.staffSpace, rewards, focus);
    this.prizesShown = column.glyphs;
    this.columnShown = column;
    this.prizes = drawPrizes(this.scene, column, view.origin, layout.staffSpace, { withoutClef: this.clef !== null });
    // over a strip the column stays at the sheet's corner while the lines scroll under it
    if (view.scrolls) this.prizes.setDepth(OVER_STRIP_DEPTH);
  }

  /** The plays of the whole piece as circles to tick, under the prizes' place (ft_1_31 rule 8); they stay until the staff is drawn again. */
  showPlays(plays: Plays & { readonly tomorrow?: boolean }): void {
    this.plays?.destroy();
    const { layoutNow: layout, view } = this;
    if (!layout || !view) return;
    const { ticks, box } = playTicks(layout.staffSpace, this.areaWidth - view.origin.x - 1.2 * layout.staffSpace, plays);
    this.playsShown = { ticks, box: { ...box, x: box.x + view.origin.x, y: box.y + view.origin.y } };
    this.plays = drawPlayTicks(this.scene, ticks, view.origin, layout.staffSpace);
    if (view.scrolls) this.plays.setDepth(OVER_STRIP_DEPTH);
  }

  /** Pulse's prizes in the same column at the sheet's top right (ft_1_64 rule 9); they stay until the staff is drawn again. */
  showPulsePrizes(rewards: PulseRewards, focus: PulseFocus): void {
    this.prizes?.destroy();
    const layout = this.layoutNow;
    const view = this.view;
    if (!layout || !view) return;
    this.pulsePrizesShown = pulsePrizeColumn(layout.staffSpace, this.areaWidth - view.origin.x - 1.2 * layout.staffSpace, rewards, focus);
    this.prizes = drawPulsePrizes(this.scene, this.pulsePrizesShown, view.origin, layout.staffSpace, { withoutSignature: this.clef !== null });
    if (view.scrolls) this.prizes.setDepth(OVER_STRIP_DEPTH);
  }

  /**
   * Tempo's prizes in the same column at the sheet's top right (ft_1_35 rule 13): the metronome mark and each bar's tick; they
   * stay until the staff is drawn again. The Tempo screen calls it after each run with `tempoRewards` and the run's bars.
   */
  showTempoPrizes(rewards: TempoRewards, focus: TempoFocus): void {
    this.prizes?.destroy();
    const layout = this.layoutNow;
    const view = this.view;
    if (!layout || !view) return;
    this.tempoPrizesShown = tempoPrizeColumn(layout.staffSpace, this.areaWidth - view.origin.x - 1.2 * layout.staffSpace, rewards, focus);
    this.prizes = drawTempoPrizes(this.scene, this.tempoPrizesShown, view.origin, layout.staffSpace, { withoutMark: this.clef !== null });
    if (view.scrolls) this.prizes.setDepth(OVER_STRIP_DEPTH);
  }

  /**
   * The hook the Tempo screen calls when a final pass counts (ft_1_35 rules 5 and 13), after `showTempoPrizes` with the progress
   * it won: the metronome mark lifts off the column and grows, as the learned piece's clef; the flight into the book it returns
   * goes to the menu as `clefFlight` once the student goes on. Null when no mark is shown or it has no medal (a target below
   * bronze: the mark is won where it stands and nothing flies).
   */
  tempoPrizeWon(chartId: string, before: ClefFlight['before'] = null): Omit<ClefFlight, 'then'> | null {
    const column = this.tempoPrizesShown;
    const mark = column?.mark;
    if (!column || !mark?.medal) return null;
    const from = this.lift(mark.box, (centre, S) => drawMedalMark(this.scene, mark.bpm, mark.medal, true, centre, S), (origin, S) => drawTempoPrizes(this.scene, column, origin, S, { withoutMark: true }));
    return from && { chartId, before, after: mark.medal, from, mark: { bpm: mark.bpm } };
  }

  /**
   * Performance's prize in the same column at the sheet's top right (ft_1_67 rule 8): the piece's final double barline, in the
   * stage's medal once won; it stays until the staff is drawn again.
   */
  showPerformancePrizes(rewards: PerformanceRewards, focus: { barline: boolean }): void {
    this.prizes?.destroy();
    const layout = this.layoutNow;
    const view = this.view;
    if (!layout || !view) return;
    this.performancePrizesShown = performancePrizeColumn(layout.staffSpace, this.areaWidth - view.origin.x - 1.2 * layout.staffSpace, rewards, focus);
    this.prizes = drawPerformancePrizes(this.scene, this.performancePrizesShown, view.origin, layout.staffSpace, { withoutBarline: this.clef !== null });
    if (view.scrolls) this.prizes.setDepth(OVER_STRIP_DEPTH);
  }

  /**
   * The hook the Performance screen calls when a run won or raised the stage's medal (ft_1_67 rule 8), after
   * `showPerformancePrizes` with the progress it won: the barline lifts off the column and grows, as the learned piece's clef;
   * the flight into the book it returns goes to the menu as `clefFlight`. Null with no medal shown.
   */
  performancePrizeWon(chartId: string, before: ClefFlight['before'] = null): Omit<ClefFlight, 'then'> | null {
    const column = this.performancePrizesShown;
    const barline = column?.barline;
    if (!column || !barline?.medal) return null;
    const from = this.lift(barline.box, (centre, S) => drawMedalBarline(this.scene, barline.medal, centre, S), (origin, S) => drawPerformancePrizes(this.scene, column, origin, S, { withoutBarline: true }));
    return from && { chartId, before, after: barline.medal, from, barline: true };
  }

  /**
   * The sitting went over to this layer (ft_1_64 rule 17): its sign, Pulse's time signature or Notes' clef, stands big on the
   * sheet and drops onto its place in the prize column; with reduced motion it stands there and goes. `endArrival` ends it. Called again it starts over
   * (the hands still play on, ft_1_64.AC13). `left`: the time signature of a Pulse step that gave way stands beside the clef in
   * the faint ink of a prize still to earn, and stays there until the clef has landed.
   */
  arriveSign(left: { num: number; den: number } | null = null): void {
    const layout = this.layoutNow;
    const view = this.view;
    if (!layout || !view) return;
    const S = layout.staffSpace;
    const signature = this.pulsePrizesShown.find((p) => p.kind === 'signature');
    const clef = this.prizesShown.find((p) => p.role === 'piece');
    const box = signature?.box ?? (clef ? { x: clef.x, y: clef.y, w: PRIZE.clefBox.w * PRIZE.clefScale * S, h: PRIZE.clefBox.h * PRIZE.clefScale * S } : null);
    if (!box) return;
    this.endArrival();
    const { width, height } = this.scene.scale;
    const sign = drawLayerSign(this.scene, signature ? { num: signature.num ?? 4, den: signature.den ?? 4 } : null, { x: width / 2, y: height * 0.45 }, S)
      .setScale(SIGN_ARRIVAL.grow).setDepth(OVER_STRIP_DEPTH + 1).setName('arrivingSign');
    this.arriving = sign;
    if (left) {
      const beside = { x: width / 2 - SIGN_ARRIVAL.besideSpaces * S, y: height * 0.45 };
      this.leftSign = drawMedalSignature(this.scene, left.num, left.den, null, beside, S).setScale(SIGN_ARRIVAL.grow).setDepth(OVER_STRIP_DEPTH + 1).setName('leftSign');
    }
    const drop = motionAllowed() ? { x: view.origin.x + box.x + box.w / 2, y: view.origin.y + box.y + box.h / 2, scale: 1 } : { alpha: 1 };
    this.scene.tweens.add({ targets: sign, ...drop, delay: SIGN_ARRIVAL.holdMs, duration: SIGN_ARRIVAL.dropMs, ease: 'Quad.easeIn', onComplete: () => this.endArrival() });
  }

  /** The arriving sign is gone: it landed, or the first key was played. */
  endArrival(): void {
    if (this.arriving) this.scene.tweens.killTweensOf(this.arriving);
    this.arriving?.destroy();
    this.arriving = null;
    this.leftSign?.destroy();
    this.leftSign = null;
  }

  private arriving: Phaser.GameObjects.Graphics | null = null;
  private leftSign: Phaser.GameObjects.Graphics | null = null;

  /** The faint sign of the layer that gave way stands beside the arriving one, for the tests. */
  get gaveWayShown(): boolean {
    return this.leftSign !== null;
  }

  /** A layer's sign is arriving now, for the tests. */
  get signArriving(): boolean {
    return this.arriving !== null;
  }

  /** Lifts the won piece's time signature off Pulse's column, as the learned piece's clef (ft_1_64 rule 9). Returns its grown box on the screen, or null with none shown. */
  liftSignature(): Box | null {
    const glyph = this.pulsePrizesShown.find((p) => p.kind === 'signature');
    if (!glyph) return null;
    return this.lift(glyph.box, (centre, S) => drawMedalSignature(this.scene, glyph.num ?? 4, glyph.den ?? 4, glyph.medal, centre, S), (origin, S) => drawPulsePrizes(this.scene, this.pulsePrizesShown, origin, S, { withoutSignature: true }));
  }

  /** Lifts the learned piece's clef off the prize column (ft_1_32.AC22). Returns its grown box on the screen, or null with no clef shown. */
  liftClef(): Box | null {
    const glyph = this.prizesShown.find((p) => p.role === 'piece');
    const column = this.columnShown;
    const S = this.layoutNow?.staffSpace;
    if (!glyph || !column || !S) return null;
    const box = { x: glyph.x, y: glyph.y, w: PRIZE.clefBox.w * PRIZE.clefScale * S, h: PRIZE.clefBox.h * PRIZE.clefScale * S };
    return this.lift(box, (centre) => drawMedalClef(this.scene, glyph.medal, centre, S), (origin) => drawPrizes(this.scene, column, origin, S, { withoutClef: true }));
  }

  /**
   * Lifts a stage's won prize off the column, where it fills `box` (in the staff's own pixels), and grows it smoothly into the
   * middle of the sheet over a soft light (ft_1_32.AC22), the same for all four stages; it stays until the screen closes. Called
   * again (the screen drawn again) it stands there at once and never starts over. `prize` draws it about a centre, `column` what
   * is left of the column. Returns its grown box on the screen.
   */
  private lift(box: Box, prize: (centre: { x: number; y: number }, staffSpace: number) => Phaser.GameObjects.Graphics, column: (origin: { x: number; y: number }, staffSpace: number) => Phaser.GameObjects.Graphics): Box | null {
    const layout = this.layoutNow;
    const view = this.view;
    if (!layout || !view) return null;
    const S = layout.staffSpace;
    const moves = this.clef === null && motionAllowed();
    this.dropLifted();
    this.prizes?.destroy();
    this.prizes = column(view.origin, S).setDepth(OVER_STRIP_DEPTH);
    const from = { ...box, x: view.origin.x + box.x, y: view.origin.y + box.y };
    const { scale, box: grown } = prizeStage(from, this.sheetArea, this.markedBars(layout, view));
    this.prizeBox = grown;
    const end = { x: grown.x + grown.w / 2, y: grown.y + grown.h / 2, scale };
    this.halo = drawPrizeHalo(this.scene, grown).setDepth(OVER_STRIP_DEPTH + 1);
    this.clef = prize({ x: from.x + from.w / 2, y: from.y + from.h / 2 }, S).setDepth(OVER_STRIP_DEPTH + 1).setName('wonPrize');
    if (moves) {
      this.halo.setAlpha(0);
      this.scene.tweens.add({ targets: this.halo, alpha: 1, duration: CLEF_FLIGHT.growMs });
      this.scene.tweens.add({ targets: this.clef, ...end, duration: CLEF_FLIGHT.growMs, ease: 'Sine.easeInOut' });
    } else this.clef.setPosition(end.x, end.y).setScale(end.scale);
    if (this.goOnDue) this.showGoOn();
    return grown;
  }

  /** The bars the run marks as uneven or wrong, on the screen with their marks under them, so a won prize stands off them. */
  private markedBars(layout: StaffLayout, view: StaffView): Box[] {
    const marked = new Set([...this.unevenBars, ...this.wrongKeyBars]);
    const S = layout.staffSpace;
    return layout.bars.filter((bar) => marked.has(bar.index)).map((bar) => {
      const line = layout.systems[bar.system]!;
      return { x: view.origin.x + bar.x, y: view.origin.y + line.topLineY - 2 * S - view.scrollGoal, w: bar.width, h: line.bottomLineY - line.topLineY + 5 * S };
    });
  }

  /** From now on a key goes on from the won prize (ft_1_32 rule 5): the sign for it stands under the prize; none with no prize lifted. */
  showGoOn(): void {
    this.goOnDue = true;
    if (!this.clef) return;
    for (const part of this.goOn) {
      this.scene.tweens.killTweensOf(part);
      part.destroy();
    }
    const { x, y, h } = goOnPlace(this.sheetArea, this.prizeBox);
    const { keys, arrow } = drawGoOnKeys(this.scene, { x, y }, h);
    this.goOn = [keys, arrow];
    for (const part of this.goOn) part.setDepth(OVER_STRIP_DEPTH + 1).setName('goOnKeys');
    if (motionAllowed()) this.scene.tweens.add({ targets: arrow, y: y + h * 0.12, duration: 500, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });
  }

  /** The lifted prize, its light and the sign under it go, before they are drawn again. */
  private dropLifted(): void {
    for (const part of [this.clef, this.halo, ...this.goOn]) {
      if (!part) continue;
      this.scene.tweens.killTweensOf(part);
      part.destroy();
    }
    this.clef = null;
    this.halo = null;
    this.goOn = [];
  }

  private clearPassScore(): void {
    for (const o of this.passScore) o.destroy();
    this.passScore = [];
  }

  /** Before the scene draws again: the staff goes, and the bubble and Kiur with the scene's root. */
  clearView(): void {
    if (this.view?.scrolls) this.scrollKept = this.view.scrollGoal;
    this.clearPassScore();
    this.prizes?.destroy();
    this.prizes = null;
    this.plays?.destroy();
    this.plays = this.playsShown = null;
    this.view?.destroy();
    this.view = null;
    this.bubble = null;
    this.onBubbleLines = undefined;
    this.mascot = null;
  }

  /** On shutdown: the judge stops listening, the timers stop and the staff goes. */
  destroy(): void {
    this.destroyed = true;
    this.endArrival();
    this.timingLog?.end();
    this.controllerNow.dispose();
    this.keepAnswers();
    this.options.keyLights?.output.setLitKeys([]);
    this.options.awaitedKeys?.(null);
    this.messageTimer?.remove();
    this.messageTimer = null;
    this.clearView();
  }
}

/** The five points and five inner corners of a star around (cx, cy), point up. */
function starPoints(cx: number, cy: number, outer: number, inner: number): { x: number; y: number }[] {
  return Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  });
}

const CHORDS = loadChordContent(chordsJson);

/** The layout's chord names from the player's setting (core_09.AC59): none for the notes only. */
function chordNamesOption(prefs: StaffPrefs): Pick<StaffLayoutOptions, 'chordNames'> {
  const show = prefs.chordLabels ?? 'notes';
  if (show === 'notes') return {};
  return { chordNames: { show, name: (keys, spellings) => { const chord = nameChord(CHORDS, keys, { spellings }); return chord ? staffChordName(chord, prefs.noteNaming) : null; } } };
}
