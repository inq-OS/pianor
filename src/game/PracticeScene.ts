import { EFFECTS } from '../core/sound/effects';
import { fullAccess } from './fullAccess';
import type { Piece } from './pieceList';
import { SHIMMER, shimmerDue, shinesOnStaff, youngFeedbackOf } from '../core/young/shine';
import { PARTNER_STEPS, firstPartnerStep, hasPartner, nextPartnerTurn, partnerChart, type PartnerTurn } from '../core/backing/accompany';
import { BAND_LEVELS, bandGain, levelBeside, levelOf, trackAt, type BandLevel } from '../core/backing/book';
import { chordText } from '../core/backing/chordNames';
import { songChords } from '../core/backing/songBand';
import { hasBacking } from '../core/backing/songBacking';
import type { BackingTrack } from '../core/backing/track';
import type { NamedChord } from '../core/layout/chordLine';
import { isChordSymbol, isSection, MS_PER_MINUTE, printedBar, printedNumbers, sectionHasNotes, sliceChart, writtenNotes, type BarNumbering, type Chart } from '../core/chart';
import { backFromAway, followedPercent, playMeasure, type PlayedOnset } from '../core/progression/playXp';
import { sharePercent } from '../core/text/sharePercent';
import { pieceTitle } from '../core/text/pieceTitle';
import { semitoneAway, type SemitoneMove } from '../core/books/semitone';
import { LEAD_RULES } from '../core/band/following';
import { DEFAULT_FOLLOW_RULES, type FollowRules } from '../core/judge/timing';
import { MissedBars, type Hints, type NoteEvent, type JudgeEvent, type NoteJudged, type PieceResult, type PlayState, type WrongNoteJudged } from '../core/judge';
import { backingOn, learnBeatFlash, learnBeatLanes, learnBeatLine, learnLiveTempo, pulseHelpLanes, learnPaceClick, settingHands, type LearnProgress, type LearnRewards, type LearnRun, type Medal, type RunOutcome } from '../core/learn/progress';
import { hearsFirst } from '../core/learn/hearFirst';
import { NOTE_LOOP_RULES } from '../core/learn/noteLoop';
import { PULSE_LOOP_RULES } from '../core/learn/pulseLoop';
import type { AskedAgain } from '../core/learn/askedAgain';
import { PlayingOn, PressSettle } from '../core/learn/pressSettle';
import { learnPace, paceClick, waveQuarterMs, type LearnPace } from '../core/learn/livePace';
import { barFlash, flashLight } from '../core/layout/beatHelpers';
import type { LaneLook, LaneMark } from '../core/layout/beatLane';
import { handsIn, handsOf, LEARN_HANDS, oneHand, type Hand, type LearnHands } from '../core/learn/plan';
import { LEARN_HANDS_LABEL } from './practice/learnHandsText';
import { medalValueIcon } from './practice/rewardNotes';
import { learnsOnOpen } from '../core/learn/route';
import type { GrindState } from '../core/learn/grind';
import type { SpotStage } from '../core/learn/spots';
import { chipWindow, GRIND_ROW, grindRow } from '../core/layout/grindRow';
import { meterAt } from '../core/chart/time';
import { takesInHand } from '../core/learn/pieceMap';
import { onlySuggested } from '../core/suggest';
import { baselinePercent } from '../core/learn/tempo';
import type { BandPlayer } from './band/BandPlayer';
import { roundsOf, seatsInRound } from '../core/band/rounds';
import { loadMusicians, partsTaken, playTogether, type PartTaken } from './band/musiciansUnder';
import { bothWithOwn, playsBoth } from './band/bothWithOwn';
import { ownChordNames } from './band/ownChordNames';
import { loadBand, playUnder } from './band/songBandUnder';
import { ClickAfterHold } from './practice/clickAfterHold';
import { VISITOR_BOX, VISITOR_INK } from './adventure/exchangeView';
import { CHARACTER_PIECES } from './adventure/scenesData';
import { dayString } from '../io/teacher/teacherDesk';
import { PLAY_CHOICES, choiceSettings, followsPlayer, playChoiceOf, type PlayChoice, type PlaySettings } from '../core/judge/playSettings';
import { barAtPoint } from '../core/layout/barPick';
import { TAP_SLIP } from '../core/layout/bubble';
import { WHEEL_IDLE, wheelTurn, type WheelGesture } from '../core/layout/wheelTurn';
import { marksToOffer } from '../core/progression/markedBars';
import { DEFAULT_RAMP, RAMP_CHOICES, RAMP_MAX_PERCENT, TEMPO_PERCENT, clampTempoPercent, stepTempoPercent, cleanLap, NO_LAPS, lapRulesFor, lapsAfterBreak, nextChoice, nextTarget, rampAfterLap, scrollRamp, slowerOffered, streakAfterLap, streakMark, toggleUnit, type LapRules, type LapStreak, type TempoRamp, type Transport, type MetronomePlan, clickBpm, clickPlan, nextLapStartMs, stepClickOffset } from '../core/transport';
import { passGrade } from '../core/scoring/grade';
import { emptyFreePlay, playedToTheEnd, recordFreePlayNote, recordFreePlayRound, summarizeFreePlay, type FreePlaySession } from '../core/scoring/freePlay';
import { t, type StringKey } from '../core/text/strings';
import { passStarsFor } from '../core/scoring/stars';
import { passNumbers, type PassNumbers } from '../core/text/rundown';
import { barsMark, beatTempo, countMark, lapMark, MARK, metronomeMarkText, performanceMark, sectionLogChips, tempoMark } from '../core/text/marks';
import { snippetLap } from '../core/errands/errands';
import { goalReached, snippetAfterLap, snippetChart, snippetGoalMark, snippetPractice, snippetResting, type Snippet, type SnippetBars, type SnippetProgress } from '../core/errands/snippet';
import { HELPER_RULES, helperPlay, helperTicks } from '../core/plans/helper';
import { LOCK } from './ui/pixel/sprites';
import { MODE_LABEL, modeTooltip } from './practice/modeText';
import { STATS_PANE_COUNT_HEIGHT, statsPane, type StatsPane } from '../core/layout/statsPane';
import { createBitmap, recolor, type Bitmap } from './ui/pixel/bitmap';
import type { CompletionOutcome } from './profile/ProfileService';
import { mergeOutcomes } from './profile/sessionOutcome';
import { endsFirstSight, pieceSight, startsFirstSight, type PieceSight } from '../core/sight/firstPlay';
import { localDay } from '../core/sight/log';
import { teacherMay } from './adminGuard';
import { contextOf, MIDI_CHANGED } from './context';
import { BarRecorder } from './practice/BarRecorder';
import { barReader } from './practice/notesRead';
import type { BarPlay } from '../core/progression/practiceLog';
import { NowPlayingWriter, playFor } from './teacher/nowPlayingWriter';
import { draftFromPractice, type HelperDraft } from './teacher/helperForm';
import { handChoices } from './teacher/snippetForm';
import { ListenAlong } from './practice/ListenAlong';
import { MESSAGE_MS, PlaySession, type PlaySessionOptions, type WrongKey } from './practice/PlaySession';
import { HOTKEYS, IDLE, actionForCode, chordStep, hotkeyLabel, typedBarRange, type Chord, type ChordContext, type ChordInput, type HotkeyAction } from './practice/hotkeys';
import { carryOver, metronomeAtCreate } from './practice/metronomeStart';
import { CountInGrace } from './practice/countInGrace';
import { stripBpmLabel } from './practice/clickSpeed';
import { drawnText, fitLine, measure } from './ui/pixel/font';
import { panelBitmap } from './ui/pixel/frames';
import { C } from './ui/pixel/palette';
import { ICONS } from './ui/pixel/iconArt';
import type { PianoTarget } from './ui/piano/PianoNavigator';
import { Mascot, PixelImage, type PixelButton, type PixelButtonOptions } from './ui/pixel/PixelObjects';
import type { SceneText } from './ui/pixel/SharpText';
import { MASCOT_SIZE } from './ui/pixel/sprites';
import { HELPER_INKS, type HelperInk } from '../core/layout/helperInk';
import { BAR_NUMBER_MODES, type BarNumberMode } from '../core/layout/barNumbers';
import { FOLLOW_DEFAULT } from '../core/layout/staffSettings';
import { BAR_BUTTON_HEIGHT, BAR_EDGE, BAR_GAP, BUBBLE_X, TITLE_X, TOP_BAR } from './ui/pixel/playBars';
import { PixelScene, SLIDE_TAIL, type MenuItem, type StripFree, type StripSlide, type ToolbarItem } from './ui/pixel/PixelScene';
import { barsAgainIcon, struckThrough, TOOL_ICONS, valueIcon, type ToolIconId } from './ui/pixel/toolArt';
import { TRAINER_TOUCHES, type TrainerTouch } from '../core/trainer/touchTrainer';
import type { PieceTouch } from '../core/trainer/touch';
import { LANE_ICONS } from './ui/pixel/laneArt';
import { beatQuarters, msPerBeat } from '../core/chart/time';
import { stripeBeat } from '../core/young/heldStripes';
import { openOverlay, restartScene, startScene, type OverlayOutcome } from './scenes';
import { keepLastBook } from './bookNumber';
import { bandOf, goBackFrom, originalOf, placeOf, withoutChords, withoutLead, withoutOut, type SongReturn } from './songReturn';
import { allSettled } from './saveSign';
import { songIdOfChart, songStaffMarks } from '../core/song/songChart';
import { HAT_NOD_MS, type PartMarks, type SectionMarks, type StaffView } from './ui/staff/StaffView';
import { songBarX, songMapLayout, songMapParts, type MapBlock, type MapPart } from '../core/song/songMap';
import type { KeriScreen } from './visit/islandVisit';
import type { ClefFlight } from './MenuScene';
import { openIntroLearning } from './practice/introLearning';
import { afterPlay, type PlayStage, type PracticeSpot } from '../core/intro/intro';
import { INTRO } from './intro/introContent';
import { paletteChoices } from '../core/text/colourWords';
import { barDemo, clicksLeft, demoBeat, lapLine, ringOf, walkLine, type BarDemo, type Plays, type WalkLine, type WalkSaid } from '../core/intro/walk';
import { PRIZE } from '../core/layout/learnPrizes';
import { rectCentre, type Rect } from '../core/layout/rect';
import { LAYER_NAME } from './pieceMap/pieceInHand';
import { arrowShape, chipShape, playShape, ringsShape } from './ui/sharp/grindShapes';
import type { SharpIcon } from './ui/sharp/shapes';
import { SharpImage } from './ui/sharp/SharpImage';
import { VERSION_BUTTON, VERSION_ROW_HEIGHT, versionRowWidth, versionButtonIcon, versionRow, type VersionFacts } from './ui/sharp/versionShapes';
import { songVersions, versionFacts, versionLabel } from './songVersions';
import { circleItem } from './CircleOfFifthsScene';
import { GuardedKeyboard } from './practice/GuardedKeyboard';
import { LearnSession, markersFor } from './practice/LearnSession';
import { PulseSession } from './practice/PulseSession';
import { AutotrainSession } from './practice/AutotrainSession';
import { GrindSession } from './practice/GrindSession';
import { LapSession } from './practice/LapSession';
import { TouchSession } from './practice/TouchSession';
import type { TouchRun } from '../core/learn/touchQuest';
import { askTouch } from '../core/learn/touchQuest';
import { PerformanceSession, type PerformanceShown } from './practice/PerformanceSession';
import { COUNTS_FROM } from '../core/learn/performance';
import { passHeldFor } from '../core/judge/keyBash';
import { keyLightsOnDevice } from './keyLightsOnDevice';
import { keyLightAvailability, runKindOf, type LightRun, type SanctuaryCount, type TeacherKeyLights } from '../core/lighting/keyLightPolicy';
import { homeOf } from '../core/sound/leadIn';
import { helpBackSeconds, lightWaitOf, lightWaitSeconds, runLightSummary, youngWaitNote, type LightWait, type YoungRunNumbers } from '../core/young/lightWait';
import { giveLightKeepsake } from './young/lightKeepsake';
import { colourLookOf } from '../core/young/colours';
import { addFadeChange, fadeCounts, fadeSteps, recordFadeNote, type FadeChange, type NoteFades } from '../core/young/fading';
import { showKeyStickers } from './young/keyStickers';

import { lightSettingsFor, youngHelpOn, youngLightPolicy, type YoungPlayer } from '../core/young/youngPlayer';
import type { HelpColours, HelpTopic } from '../core/help/topics';
import { areaOf, staffArea } from './help/areas';

const RESULTS_DELAY_MS = 1000;
/** Presses this soon after entering the focus are ignored, so a double click on its cell stays in it (ft_0_09 rule 1). AX-3 provisional. */
const FOCUS_DEAF_MS = 300;
/** The computer keys that end the piece played to the student first (ft_1_32 rule 25): the ones that type, not K (the focus), Esc (Back), Tab or the page keys. */
const HEARING_KEYS = /^(Key[A-JL-Z]|Digit\d|Numpad\w+|Space|Enter|Comma|Period|Slash|Semicolon|Quote|Bracket\w+|Backslash|Minus|Equal)$/;
/** The focus's corner sign: art pixels from the paper's top and right edges, and how faint it is (ft_0_09 rule 1). AX-3 provisional. */
const FOCUS_SIGN_EDGE = 7;
const FOCUS_SIGN_ALPHA = 0.4;
/** The loop (ft_1_12): how long the score of a pass stays past the last bar before the piece starts again at bar 1. */
const PASS_SCORE_MS = 2000;
/**
 * Learning bar by bar (ft_1_32): how long the wrong key stays before the same step starts again, and how long a perfect
 * run's new prize note stays before the next step. AX-3 provisional.
 */
const LEARN_STOP_MS = 1800;
/** The Tempo run's count-in in the play's blue (the cursor's), apart from the lap's mark in ink on its pill (ft_1_35 rule 15). */
const COUNT_IN_INK = '#2b6cff';
/** Art pixels between the struck metronome of the final pass and the pass tempo beside it. */
const CLICK_OFF_GAP = 3;
const LEARN_NEXT_MS = 1400;
/** How far Kiur's new bar may slip against its clicks before they are set again (ft_1_31 rule 8): less than an ear hears. */
const DEMO_SLIP_MS = 10;
/** How long Kiur's pass numbers stay once the next pass begins; right notes do not clear them meanwhile. */
const PASS_SUMMARY_MS = 6000;

/** The piece's composer under its title in the strip (`drawHeader`): drawn at this share of the title's size, this many art pixels under it. */
const COMPOSER_SCALE = 0.6;
const HEADER_GAP = 0;
/** Heights of the bars below the top bar (`playBars`), in art pixels: the tools strip (click, tempo, section) and the bottom bar. */
// 18, not 16: its 14-pixel buttons hold a label with tails (Free play) inside their frame
const TOOLS_BAR = 18;
/** The name of the save of the marked bars (core_03 rule 12). */
const MARKS_SAVE = 'marked';
/** The second strip under the tools while a section is played: its tempo ramp (core_03.AC5). */
const RAMP_BAR = 16;
const BOTTOM_BAR = 32;
/** The stats pane under the bottom bar, in place of the on-screen keyboard (ft_1_12.AC5), and the registry key of its switch (session only, no save). */
const STATS_PANE = 40;
/** The live tempo's two half-size lines in the strip at the foot (ft_1_32.AC17), this many rows apart. */
const LIVE_TEMPO_LINE = 6;
export const STATS_PANE_KEY = 'statsPane';

/**
 * The learning bubble's hands setting (ft_1_32 rule 13): both hands, a hand with how often the other comes in written under
 * it (1 every bar, 4 every chunk of four bars, about a line; A the whole piece), or one hand alone. `AX-3 provisional:` the pictures.
 */
const LEARN_HANDS_ICON: Readonly<Record<LearnHands, Bitmap>> = {
  together: TOOL_ICONS.handsPair,
  bar: valueIcon(TOOL_ICONS.handsPair, '1'),
  line: valueIcon(TOOL_ICONS.handsPair, '4'),
  piece: valueIcon(TOOL_ICONS.handsPair, 'A'),
  RH: TOOL_ICONS.handRight,
  LH: TOOL_ICONS.handLeft,
};

/** The mode menu's columns: the four ways to play and the auto restart. */
const MODE_COLUMNS = 5;

/** The hand choices of the mode menu (ft_0_15 rule 6) as the hands lie on the keys: the left alone, both, the right alone. `AX-3 provisional:` the order. */
const HAND_CHOICES = [
  { hand: 'LH', icon: 'handLeft', tip: 'practice.handLeft' },
  { hand: undefined, icon: 'handsPair', tip: 'practice.handsBoth' },
  { hand: 'RH', icon: 'handRight', tip: 'practice.handRight' },
] as const satisfies readonly { hand: Hand | undefined; icon: ToolIconId; tip: string }[];

/** Typing a bar number: how long a number that could still grow waits before it is taken (Enter takes it at once). */
const BAR_TYPING_MS = 1200;
/** The Analyze button at the right end of the tools strip. */
const ANALYZE_WIDTH = 56;
/** The button is as wide as its label needs, never narrower than ANALYZE_WIDTH: Estonian capitals are longer (ft_0_18.AC6); the label wraps when it is wider than the button less 8. */
const analyzeWidth = () => Math.max(ANALYZE_WIDTH, measure(drawnText(t('analyze.button'))) + 10);
/** The tools strip: the tempo's button, and the space either side of the BPM. */
const TEMPO_WIDTH = 42;
/** The least width of a value's button on the ramp's strip. */
const STEP_WIDTH = 14;
/** The picture buttons of the bars: Wait / Tempo (moved here from the settings, for easier access), Click, the hints. */
const ICON_WIDTH = 22;
/** The section button's picture, A | -> | B, is wider. */
const SECTION_WIDTH = 26;
const BPM_PAD = 6;
/** A line of text centred on a button row starts this far above the row's centre. */
const TEXT_RISE = 4;
/** The bottom bar: Kiur at its left, the page buttons (while marking a section) at its right, this far in from the edge. */
const MASCOT_X = 6;
const MASCOT_DROP = 4;
const BOTTOM_EDGE = 6;
const PAGE_BUTTON_WIDTH = 16;
/** The song map (ft_1_36 rule 8): its rows over the paper, and a block's least width (`AX-3 provisional:` a finger). */
/** The song map's rows: the blocks, and under them the bar that marks the page on screen. */
const MAP_ROWS = 15;
const MAP_BLOCK_ROWS = 11;
const MAP_PAGE_BAR = 2;
const MAP_MIN = 16;
const MAP_SIDE = 4;
/** How faint a part that is off, and a blank part, show on the song map. */
const MAP_OFF_FADE = 0.45;
const MAP_BLANK_FADE = 0.7;
const MAP_MARK_ROOM = 4;
/** The bubble starts this far under the bottom bar's top; the piano status line sits this far above its bottom. */
const BUBBLE_DROP = 2;
const STATUS_RISE = 11;
/** With the band (ft_1_20): Kiur and his bubble stand in the strip between the door and the gear, this far below its top. */
const BAND_STRIP_DROP = 1;
/** How long Kiur's one hint about the bubble stays before the start message. */
const BUBBLE_HINT_MS = 6000;

/** A Learn layer's session on the practice screen: Notes (ft_1_32), Pulse (ft_1_64), Tempo (ft_1_35), Performance or the grind of the mistakes (ft_1_67), or the Touch side quest (ft_1_68). */
type LearnLayerSession = LearnSession | PulseSession | AutotrainSession | PerformanceSession | GrindSession | TouchSession;

/** The signs of the touches the Touch quest asks: as marked, or one for every note. */
const questTouchIcons = () => ({ written: valueIcon(TOOL_ICONS.touch, 'v'), portato: TOOL_ICONS.touch, staccato: TOOL_ICONS.touchStaccato, legato: TOOL_ICONS.touchLegato }) as const;
/** The Touch quest's runs counted: "✓ 1/2". */
const touchRunsMark = ({ counted: { done, of } }: TouchSession) => `${MARK.right} ${countMark(done, of)}`;

/**
 * The layers whose bars are marked under the staff after a run: those judged on the Pulse clock (their uneven bars, ft_1_64
 * rule 12, ft_1_35 rule 15) and Performance (its slipped bars, ft_1_67 rule 7).
 */
const onPulseClock = (learn: LearnLayerSession | null): learn is PulseSession | AutotrainSession | PerformanceSession | GrindSession | TouchSession =>
  learn instanceof PulseSession || learn instanceof LapSession || learn instanceof PerformanceSession;

/** Why the run just ended is asked again (ft_1_32 rule 22): in Notes any cause of its own, in the other layers note names shown. */
function signOf(learn: LearnLayerSession | null, outcome?: RunOutcome): { askedAgain?: AskedAgain } {
  const again: AskedAgain | null = learn instanceof LearnSession ? learn.askedAgain : outcome === 'hinted' ? { kind: 'names' } : null;
  return again ? { askedAgain: again } : {};
}

/** A learning run carries the student's pace from the run before it in the sitting (core_13 rule 9). */
function carryPace(learn: LearnLayerSession | null, bpm: number | undefined): LearnLayerSession | null {
  if (learn) learn.carriedBpm = bpm ?? null;
  return learn;
}

/** The notes of a chart as a line of text, to tell whether a pass left for the settings can be picked up on the chart drawn again. */
function chartNotes(chart: Chart): string {
  return `${chart.id}|${chart.notes.map((n) => `${n.tick}:${n.midi}`).join(',')}`;
}

/** A young player's counted notes of a practice session and the wait it began with (ft_1_61.AC5). */
interface YoungWaitRun { notes: { reachMs: number | null; beat: boolean }[]; startS: number; fromS: number | null; toS: number | null; lamps: boolean }

/** A director's run on the screen, the Tempo layer's (ft_1_35) or the grind's (ft_1_67), as the end-to-end tests read it (`PracticeScene.tempoProbe`). */
export interface TempoProbe {
  run: { kind: string; firstBar: number; lastBar: number; percent: number; lane: boolean };
  quarterMs: number;
  /** The run's keys, each at its written time in quarters from the run's start. */
  keys: { midi: number; at: number }[];
  counting: number | null;
  clickOff: boolean;
  marks: string[];
  prizeMark: { bpm: number; won: boolean; medal: string | null } | null;
  flight: boolean;
  waitsForKey: boolean;
  starts: number;
  /** The run is under way: not stopped and not ending. */
  going: boolean;
}

/** One pass of the whole piece that somebody asked to hear, and who. */
interface Checkup {
  since: string;
  wanderer?: { id: string; scene: KeriScreen };
  /** A musician of the student's band hears its own part (ft_1_83.AC1), in the scene it stands in. */
  musician?: { id: string; scene: KeriScreen };
  errand?: string;
}

/**
 * The chart with the way it was moved before its title, as the button that moved it shows it; the composer's name, which stands
 * under the title, leaves it so that the number still fits the bar.
 */
function withTitleSign(chart: Chart, by: SemitoneMove): Chart {
  const { titles } = chart, signed = (title: string): string => `${t(by > 0 ? 'book.higherSign' : 'book.lowerSign')} ${title.replace(/^[^,]+, (?=Op\. )/, '')}`;
  return { ...chart, title: signed(chart.title), ...(titles?.et ? { titles: { et: signed(titles.et) } } : {}) };
}

/** What the scene is started with; a restart (a new tempo, a section, the next lap) passes it on with a change. */
export interface PracticeData {
  chartId?: string;
  /** Started from the songs list or a song page (ft_1_36): Back and the score screen lead there, not to the piece book. */
  fromSong?: SongReturn;
  chart?: Chart;
  preview?: boolean;
  returnTo?: 'preview' | 'editor';
  /**
   * The teacher's check-up (ft_1_27.AC2): the whole piece once, in Wait mode at its written tempo, with no section, mode or
   * tempo buttons; at the end of the first pass (saved as any pass) back to the room, which hears the play from the log
   * after `since` (an ISO time, when she asked for it). Back returns to the room with nothing heard. With `wanderer` it is
   * a wanderer's ask (ft_1_37.AC7): the same one pass, heard back in the wanderer's scene instead of the room.
   * With `musician` a character hears its part of a band's tune (ft_1_83.AC1), in its scene too.
   * With `errand` (a list id) it is the carrier of errands from home asking (ft_Y_17.AC3), heard back in the room.
   */
  checkup?: Checkup;
  /** Learning bar by bar (ft_1_32): this start is the next run after one that ended; Kiur says nothing between runs. */
  learnNext?: true;
  /** The key-light sanctuary's wrong presses so far in this visit (ft_Y_06 rule 6), carried from one run to the next. */
  sanctuary?: SanctuaryCount;
  /** The wrong key that stopped the last learning run (ft_1_32.AC6): it stays on the staff until the first key of this run. */
  learnWrong?: { key: WrongKey; firstBar: number; lastBar: number; loop?: number };
  /** Why the run that ended is asked again (ft_1_32 rule 22): its sign stands by this run's start until the first right key. */
  askedAgain?: AskedAgain;
  /** The sitting went over from Notes to Pulse or back (ft_1_64 rule 17): the new layer's sign arrives on the sheet; `gaveWay`: back from a Pulse step not done, whose sign stands beside it. */
  layerChanged?: true | 'gaveWay';
  /** When the last piano key of the run before was struck (ft_1_64.AC13). */
  lastKeyMs?: number;
  /** The Pulse run that ended had note names shown: this one hides them (ft_1_64 rule 17). */
  pulseNamesOff?: true;
  /** The uneven bars of the Pulse run that ended (ft_1_64 rule 12): marked until the first key of this run. */
  pulseUneven?: number[];
  /** Learning bar by bar: the student's pace so far in this sitting (BPM a quarter), so the beat lane's wave runs from the next run's first key (core_13 rule 9). */
  learnPaceBpm?: number;
  /**
   * Kiur was asked to teach this piece bar by bar (ft_1_32 rule 14): it opens in learning even when it was played to the end
   * before. Without it the piano is a sandbox: only a character's piece is learned before it is played in full.
   */
  learn?: boolean;
  /**
   * Opened from the piece map (ft_1_62 rule 7): a gate on the map (`pieceMap`) or the lit gate on the room's strip
   * (`profile`). Back while learning, and the piece learned, go back there.
   */
  learnFrom?: 'pieceMap' | 'profile';
  /**
   * With `learn`: a one-off learning picked in Kiur's book from his board in the room (ft_1_62 rule 1), which leaves the
   * piece in hand as it is; absent, the piece learned becomes the piece in hand.
   */
  oneOff?: boolean;
  /** With `learn`: the Learn layer opened, Pulse (ft_1_64), Tempo (ft_1_35), Performance or the grind of the mistakes (ft_1_67), or the Touch side quest (ft_1_68); absent, Notes (ft_1_32). */
  layer?: 'pulse' | 'tempo' | 'performance' | 'grind' | 'touch';
  /** The grind of the mistakes (ft_1_67 rule 11): the stage of the gate it was opened from, and where the visit stands from one lap to the next. */
  grindFrom?: SpotStage;
  grind?: GrindState;
  /** The numbers of the Performance run that ended (ft_1_67 rule 7): shown by the staff until the first key of this run. */
  performanceShown?: PerformanceShown;
  /**
   * The Tempo layer was opened from its gate in this visit (ft_1_35 rules 10, 14): every restart after the first start (the
   * next run, a return from the settings, the listen or click toggled) goes on where the progress stands, with no sit-down.
   */
  tempoOpened?: true;
  /**
   * A character teaches this piece (ft_1_32.AC15): it opens in learning with `learn`, and Back, or the piece learned, goes
   * back to the character's scene of Keri, which keeps the learned piece as taught. A `musician` of the student's band shows
   * its own part so (ft_1_83.AC1), and speaks of it as the student comes back.
   */
  teacher?: { scene: KeriScreen; character?: string; musician?: true };
  /**
   * One play of the first-run intro (ft_1_31.AC3, AC4): the lesson's bars as a section in Wait mode, with only Listen and
   * Start over; Kiur's spotlight shows the screen before the first lap (`shown` once it was); after `passes` laps back to
   * the room's next stage, and Back returns to the room's stage that opened it. `said` is what Kiur's walk through the bars
   * told so far (rule 8), and `demo` that this start begins with him playing the new bar.
   */
  intro?: { stage: PlayStage; passes: number; shown?: boolean; learning?: LearnProgress; said?: WalkSaid; demo?: true };
  /** Reopening a half-learned piece asked already whether to go on or start over (ft_1_32.AC16): not asked again on a restart. */
  resumeAsked?: boolean;
  /** The staff alone on the screen (ft_0_09 rule 1): kept from one restart of this visit to the next, never saved. */
  focus?: boolean;
  /** One hand in practice (ft_0_15 rule 6): the hand that plays, the other resting grey; absent: both. Kept through the restarts of this visit, never saved. */
  hand?: Hand;
  /**
   * Practise bars `first` to `last` (0-based, inclusive) of the piece as a loop that earns no XP. `from`: started by a tap on
   * bar `first`, so it runs to the piece's end and carries a start mark instead of A and B. `marked`: the student marked these
   * bars, so their tempo and ramp are kept with the piece (core_03 rule 12).
   */
  section?: { first: number; last: number; from?: boolean; marked?: boolean };
  /** A number of an old book a semitone away, as the book asks (ft_1_59 rule 10): `fingers`, its own kept. */
  moved?: { by: SemitoneMove; fingers: boolean };
  /** Tempo as a percent of the piece's own (default 100). */
  percent?: number;
  /** The metronome click: on by default in Tempo mode, off in Wait mode. */
  click?: boolean;
  /** The song's band plays under the student in Tempo mode (ft_1_81 rule 16). Kept through the restarts of this visit, never saved. */
  band?: boolean;
  /**
   * Accompany, then swap (ft_1_81 rule 18): the left hand is written from the song's chords, at `step` of `PARTNER_STEPS`, and
   * the student and the band swap parts each lap; `hand` is whose turn it is. `alone`: the band was off before, and is again after.
   */
  turns?: PartnerTurn & { alone: boolean };
  /** The click speed in BPM on top of the tempo percent (Wait mode only; core/transport/practiceSpeed.ts). */
  clickOffset?: number;
  /** Laps of a section done so far. */
  lap?: number;
  /**
   * Back from the settings (Wait mode): the keys of the pass left there and the notes it was played on (`chartNotes`), so
   * the pass goes on at the note it stood on; a piece whose notes changed starts it again and Kiur says so. `wrong`: something in it was wrong; `firstSight`: it may be the piece's first sight (ft_1_49). Tempo mode keeps no keys, so it starts the pass again.
   */
  resume?: { keys: readonly NoteEvent[]; notes: string; wrong?: boolean; firstSight?: boolean };
  /**
   * A section's next lap wraps on without a pause: at clock time `atMs` its first bar begins (Tempo mode: no count-in),
   * and the click or the band that was running keeps running.
   */
  wrap?: { atMs: number; rate?: number; keys: readonly NoteEvent[] };
  /** The band that still plays as the screen starts again: into the next lap, or the last bars of a pass that is over (ft_1_81 rule 16). */
  bandPlaying?: BandPlayer | null;
  /** The pass before ran to its end with no note played right (core_01 rule 22): five empty stars and ↻ over bar 1 show it, once, and nothing is scored. */
  emptyPass?: boolean;
  /** A section's tempo ramp (core_03.AC5), kept with the bars the player marked (rule 12), and the laps counted towards its next step. */
  ramp?: TempoRamp;
  rampLaps?: number;
  /** The laps in a row at these bars, hand, mode and tempo (core_03 rule 11): clean ones, or missed ones. Not saved. */
  lapStreak?: LapStreak;
  /** The section so far: laps played, clean laps and the BPM of the first lap (Kiur sums it up on leaving the section). */
  sectionLog?: { laps: number; clean: number; fromBpm: number };
  /** What Kiur shows first: how the section just left went, in marks ("↻4 ✓2 ♩60▶66", d312). */
  /** A section left: its log as chips over the staff (laps, clean laps, the tempo from and to; d312). */
  sectionChips?: string[];
  /** The pass just finished as the piece loops: its stars and numbers past the last bar, held a while (d312). */
  passScore?: { stars: number; numbers: PassNumbers };
  /**
   * The touch asked over the piece (ft_1_60 slices 2 and 3), kept from one pass to the next: one for every note, 'written'
   * for what the piece's marks ask, or 'off'; absent: the marks' where the piece marks a note portato, else none.
   */
  touch?: PieceTouch | 'off';
  /** The touch's helper switch (ft_1_60 rule 7), kept from one pass to the next; absent: on. */
  touchHelp?: boolean;
  /** The ramp stepped up as this lap began (the A mark's tempo gets a ▲). */
  rampedUp?: boolean;
  /**
   * A snippet mission from errands (ft_Y_21): its bars are the section, played in strict Tempo mode; each clean lap steps the
   * tempo by the snippet's rule (not the ramp's) and every lap is written back to the book's errand, which ticks itself at
   * the goal. Back returns to the room.
   */
  snippet?: { list: string; errand: string; snippet: Snippet; progress: SnippetProgress };
  /**
   * A teacher's helper's ask (ft_1_55): its bars are the section, played in Wait mode with the teacher's hand when one was
   * picked; each clean play is kept in the curriculum (`helperPlay`), the plays made so far in `clean`. Back, or the last
   * play, returns to the room.
   */
  helper?: { id: string; ask: SnippetBars; plays: number; clean: number; scene?: KeriScreen };
  /** The play session so far (ft_1_12): every key judged and every pass to the end, passed on from pass to pass. */
  session?: FreePlaySession;
  /** What each finished pass of this session earned and saved, for the score screen. */
  passes?: CompletionOutcome[];
  /** The last pass finished in this session, for the score screen. */
  lastResult?: PieceResult;
  /** A young player's counted notes of this session and the wait it began with (ft_1_61.AC5), for the score screen. */
  waitRun?: YoungWaitRun;
  /** The notes of this session whose colours faded or came back (ft_1_61 rule 17), for the score screen. */
  faded?: readonly FadeChange[];
  /**
   * Kuula (listen): the scene starts with the judge off and the game plays the piece (or the section) from its first note
   * at the tempo percent, lighting the notes on the staff; at its end, or on Stop, the piece starts over to be played.
   * Starting the scene with it again while it plays starts the listening over (the space-bar reset).
   */
  listen?: boolean;
  /** The teacher plays (ft_1_26.AC13): the scene starts with the hat lit and the judge off. Kept for the restarts of this visit until the student's turn. */
  teacherPlays?: boolean;
  /** Back from the teacher's gate with her homework card to open over the bars (ft_1_55.AC17); used once. */
  homework?: true;
  /** The piece was played to the student first in this visit, or that was ended by a key (ft_1_32 rule 25): the restarts after it go on with the learning. */
  heardNow?: true;
  /**
   * The space bar started the play over (ft_1_12.AC8): from the first bar, with nothing said; in Tempo mode the count-in
   * starts at once instead of waiting for the first key.
   */
  reset?: boolean;
  /**
   * The auto reset started the play over (core_01.AC11): like the space bar, but the start is waited for again (a key for the
   * count-in, or the first note), so a student who has stopped playing is not counted in over and over.
   */
  waitForStart?: boolean;
  /** A section wrapping on: its bars in a row with nothing played right so far (the auto reset's run, core_01.AC11). */
  missedBars?: number;
}

/** The piece as it was practised before student and band took turns: both hands, and the band only where it played already. */
function withoutTurns(data: PracticeData): PracticeData {
  const { turns, ...rest } = data;
  if (!turns) return data;
  delete rest.hand;
  if (turns.alone) delete rest.band;
  return rest;
}

/** What a bar numbers choice shows in the bubble (d323): the first bar, every bar, every 2nd, every 4th; off is a cross. */
const BAR_NUMBER_GLYPH: Readonly<Record<BarNumberMode, string>> = { off: 'x', first: '1', every: '#', every2: '2', every4: '4' };
/** How strong the reading helps stand, as their picture: the letter thick, thin or in dots. */
const HELPER_INK_ICON = { full: 'helpFull', soft: 'helpSoft', faint: 'helpFaint' } as const satisfies Record<HelperInk, ToolIconId>;
const BAR_NUMBER_LABEL: Readonly<Record<BarNumberMode, StringKey>> = { off: 'settings.barNumbersOff', first: 'settings.barNumbersFirst', every: 'settings.barNumbersEvery', every2: 'settings.barNumbersEvery2', every4: 'settings.barNumbersEvery4' };

/**
 * Practice: the staff, a judge (Wait mode, or Tempo mode when the player chose it: the first key starts a one-bar count-in and
 * a line runs through the piece) and a keyboard, put together by a `PlaySession`. The scene only draws and forwards: the
 * judge decides what is right, the staff view draws what the judge says; the scene adds the practice tools around them. The bars around the staff are pixel art (Kiur speaks in the bottom
 * bar); the staff itself is drawn at the full screen resolution so its lines stay thin and sharp.
 */
export class PracticeScene extends PixelScene {
  /** A screen of the application layer (d338): its words and icons sharp, Kiur, the frame and the prizes pixel. */
  protected override sharpText = true;
  protected override autoPlayHere = true;
  private chart!: Chart;
  /** The whole piece; `chart` is a section of it while one is being practised. */
  private fullChart!: Chart;
  private startData: PracticeData = {};
  /**
   * The song map of a song or a group played as one staff (ft_1_36 rule 8): its parts, the song bar of every chart bar,
   * the chart bar the staff starts at, and what is drawn now (the blocks, the frame of the page, the part being played).
   */
  private songMap: { parts: MapPart[]; songBars: readonly number[]; first: number } | null = null;
  private mapDrawn: { top: number; blocks: MapBlock[]; buttons: Map<string, PixelButton>; frame: PixelImage | null } | null = null;
  private mapBar = 0;
  private percent = 100;
  private clickOn = false;
  private clickOffset = 0;
  /** Marking a section: waiting for the first bar, then the last, by a tap on the staff. */
  private picking: 'first' | 'last' | null = null;
  /**
   * A bar pressed once while the piece plays (core_03 rule 8): tinted under a ▶, a look at where a second press on it would
   * start the play. A key played, or a press on another bar, takes it away. Not kept across a restart.
   */
  private armedBar: number | null = null;
  /** The wheel or touchpad swipe going on, so that one swipe turns one page (ft_0_16 rule 9). */
  private wheelGesture: WheelGesture = WHEEL_IDLE;
  /** The page buttons drawn on this screen (ft_0_16 rule 9), or null on a staff of one page or in the focus. */
  private pageButtons: { previous: PixelButton; next: PixelButton } | null = null;
  private firstPicked = 0;
  /** The page shown while a section is being marked: the staff keeps its size, and the player turns its pages. */
  private pickPage = 0;
  /** The R, first bar, last bar chord (hotkeys.ts) and the pause after which typed digits are taken. */
  private chord: Chord = IDLE;
  private chordTimer: Phaser.Time.TimerEvent | null = null;
  /** The staff, the judge (and in Tempo mode its clock) and Kiur's bubble. */
  private playSession!: PlaySession;
  /** The message Kiur starts with: none (d312); the session has it once it exists. */
  private startMessage = '';
  /** A section's log, shown as chips over the staff for `PASS_SUMMARY_MS` when the piece is whole again. */
  private sectionChips: string[] | null = null;
  /** The last pass's stars and numbers, shown again past the last bar for `PASS_SUMMARY_MS` at the start of the next. */
  private passScoreShown: { stars: number; numbers: PassNumbers } | null = null;
  /** The play starts again from bar 1 (an empty Tempo pass, or back from the settings with a pass that could not go on): ↻ over bar 1 a while (d312). */
  private startedOver = false;
  /** The ramp stepped up as this lap began: the A mark's tempo has a ▲ (d312). */
  private rampedUp = false;
  /** Something in this lap was wrong (a wrong key, a note not played in time): started over, it is a missed lap (core_03 rule 11). */
  private lapWrong = false;
  /** The run after one with note names: the names button shows a lock a while when pressed (ft_1_32.AC3, d312). */
  private namesLocked = false;
  private metronomeOn = false;
  private readonly afterHold = new ClickAfterHold();
  /** The music has led into the piece's key, and nothing else has sounded since. */
  private ledIn = false;
  /** The song's band while it plays under the student (ft_1_81 rule 16), and whether it has this lap's notes. */
  private band: BandPlayer | null = null;
  private bandLaid = false;
  private lastBeat = -1;
  /** The count-in's grace note (d121), handed to the piano only just before its beat. */
  private countInGrace = new CountInGrace();
  private counting = false;
  /** A suggested piece only looked at so far: it becomes the piece in hand with its first note (core_26 rule 6). */
  private holdsWithNote = false;
  private mascot: Mascot | null = null;
  private statusText: SceneText | null = null;
  private hints: Hints = { noteNames: false, fingers: false };
  private leaving = false;
  /** Opened by the preview tool or the editor: a chart that is not in the menu, no XP, and Back returns to `returnTo`. */
  private preview = false;
  private returnTo: 'preview' | 'editor' = 'preview';
  /** `PracticeData.checkup` of this start; null for any other play. */
  private checkup: Checkup | null = null;
  /**
   * Learning the piece bar by bar (ft_1_32 slice 2): a new piece is learned before it is practised. The staff shows only the
   * run's bars in Wait mode, the first wrong key ends the run and the same step starts again; null for any other play.
   */
  private learn: LearnLayerSession | null = null;
  /** The mistake markers of the chart shown, by note index (ft_1_32.AC5). */
  private markers: ReadonlyMap<number, number> = new Map();
  /** The reward notes as drawn (kept for the tests); null while the piece is not being learned. */
  protected rewardsData: LearnRewards | null = null;
  /** `PracticeData.intro` of this start; null for any other play. */
  private intro: NonNullable<PracticeData['intro']> | null = null;
  /** The intro's skip button was pressed: leaving goes to the room with the intro ended, not to its stage. */
  private introSkipped = false;
  /** The last save of bar plays to the practice log, so the check-up leaves only once its bars are kept. */
  private barsSaved: Promise<unknown> = Promise.resolve();
  /** A snippet's last lap being written to the book (ft_Y_21); kept across a section's restarts, waited for on Back. */
  private snippetSaved: Promise<unknown> = Promise.resolve();
  /** A helper's last play being kept in the curriculum (ft_1_55); waited for on Back. */
  private helperSaved: Promise<unknown> = Promise.resolve();
  /** The looping play (ft_1_12): the session so far, the passes saved, and the pause while a pass's score shows (Back may still leave then). */
  private passes: CompletionOutcome[] = [];
  /** The judge's events of a play that may be the first sight of the piece (ft_1_49 rule 9), else null. */
  private sightEvents: JudgeEvent[] | null = null;
  /** The save of the pass whose score is showing; leaving waits for it. */
  private pendingPass: Promise<CompletionOutcome | undefined> | null = null;
  private lastResult: PieceResult | null = null;
  /** The stats pane as drawn (kept for the tests); null while it is off. */
  protected paneData: StatsPane | null = null;
  /** The live tempo lines of a learning run in the stats pane (ft_1_32.AC17), while it is shown. */
  private liveLabels: SceneText[] | null = null;
  /** The colour of each key of a learning run against the student's own pace, by its tick on the staff (core_13.AC5). */
  private paceMarks = new Map<number, LaneMark>();
  /** Wait mode outside learning (core_13 rule 2): the keys of this pass and the student's own pace from them, for the lane. */
  private ownPace: { events: JudgeEvent[]; pace: LearnPace | null } | null = null;
  /** The click heard last (its beat in the bar and time), for a lane that follows the click (core_13.AC9); null while silent. */
  private heardBeat: { beatInBar: number; atMs: number } | null = null;
  /** The time of the latest key the learning click was started from (core_13.AC6). */
  private paceClickFrom: number | null = null;
  /** Turns the judge's events into the practice log's bar plays; null for a draft preview. */
  private barRecorder: BarRecorder | null = null;
  /** The bars of a Performance run so far: they are logged once it is over and settled (ft_1_67 rule 14), or left halfway. */
  private heldBars: BarPlay[] = [];
  /** Whether a bar of this play is still read and not known by heart (ft_1_51 rule 1). */
  private barRead: ((bar: number) => boolean) | null = null;
  /** The play written for the phone's playing-now line (ft_Y_18 step 10); none for a draft's preview. */
  private nowPlaying: NowPlayingWriter | null = null;
  /** The bars of this play as logged, for its evidence when it ends (core_14.AC3). */
  private playBars: BarPlay[] = [];
  /** The auto-player pressed keys since the last bars were logged (ft_1_57): those bars are marked auto. */
  private autoSinceLogged = false;
  /** The auto-player played in this visit (ft_1_57): the score screen shows its mark. */
  private autoPlayed = false;
  /** The notes of this pass played right, where they stand and when (ft_0_10.AC9): what the player XP measures. */
  private onsets: PlayedOnset[] = [];
  /** The piece went on after a page over it (`fromDoor`): the next note's gap is no playing. */
  private wasAway = false;
  private session: FreePlaySession = emptyFreePlay();
  private loopTimer: Phaser.Time.TimerEvent | null = null;
  /** The piece just learned (ft_1_32 rule 5): the reward stays on the paper until a key or a press calls this, once. */
  private learnedGoOn: (() => void) | null = null;
  /** When the last piano key was struck, and the keys that go on from the run that learned the piece: they are no answer to it. */
  private lastKeyMs = -Infinity;
  private playingOn: PlayingOn | null = null;
  /** The learned piece's clef on its way to the book (ft_1_32.AC22): set at the learned moment, flown when the screen goes on. */
  private clefFlight: Omit<ClefFlight, 'then'> | null = null;
  /** Lifts the prize just won again after the staff is drawn again (another window size), so it stands by the new column. */
  private relift: (() => void) | null = null;
  /** The bar Kiur plays now in the intro's lesson, counting (ft_1_31 rule 8); null while he does not. */
  private demo: BarDemo | null = null;
  /** When that bar began on the song clock, as its clicks were set: a long frame moves its notes on, and the clicks go with them. */
  private demoAtMs = 0;
  /** 1 once the intro's lap on the staff is over, so its tick shows before the next one starts. */
  private lapsDone = 0;
  /** Where the intro's lesson is in learning its bars, handed to the next run (ft_1_31.AC8). */
  private introLearning: LearnProgress | null = null;
  /** This start follows a learning run that ended (the end-to-end tests wait on it for the next run). */
  private afterLearnRun = false;
  /** The wrong key carried from the run before (`learnWrong`), shown again on this run's staff. */
  private carriedWrong: PracticeData['learnWrong'] | null = null;
  /** The uneven bars carried from the Pulse run before, on the staff until this run's first key. */
  private carriedUneven: number[] = [];
  /** The new layer's sign is still to arrive on the sheet (ft_1_64 rule 17). */
  private signArrives: PracticeData['layerChanged'] | null = null;
  /** Why the run before is asked again (ft_1_32 rule 22): by the run's first note until its first right key. */
  private carriedAgain: AskedAgain | null = null;
  /** The numbers of the Performance run before this one (ft_1_67 rule 7): by the staff until this run's first key. */
  private carriedNumbers: PerformanceShown | null = null;
  /** The ramp buttons a mouse wheel changes: the button and what one notch up (1) or down does. */
  private rampWheel: { button: PixelButton; scroll: (direction: 1 | -1) => void }[] = [];
  /** This start wraps on from the lap before (`PracticeData.wrap`); null for any other start. */
  private wrap: PracticeData['wrap'] | null = null;
  /** The keys the lap before left to this one (`PracticeController.keysAfterEnd`), until the first update hands them on. */
  private wrapKeys: NoteEvent[] = [];
  /** A section's lap is over and the next one starts at once: the click is left running for it. */
  private wrapping = false;
  /** Kuula: this start plays the piece to the player instead of judging it (`PracticeData.listen`). */
  private listening = false;
  private listenAlong: ListenAlong | null = null;
  /** The whole piece is played to the student once, before its learning begins (ft_1_32 rule 25): `listening` is on and there is no learning yet; any key, a press on the staff or Stop goes on to it. */
  private hearing = false;
  /** The piano press that ended the piece played first, until its keys are up (`hearingKey`); null before it. */
  private endingPress: PressSettle | null = null;
  /** This start comes from the space bar (`PracticeData.reset`). */
  private resetStart = false;
  /** The auto reset's watch over the finished bars (core_01.AC11): Tempo mode with the player's switch on; null otherwise. */
  private missedBars: MissedBars | null = null;
  /** `PracticeData.waitForStart` and `missedBars` of this start. */
  private waitForStart = false;
  private initialMissedBars = 0;
  /** The player's keyboard behind the key-bash guard (ft_1_15): the judge hears this one. */
  private guarded!: GuardedKeyboard;
  /** Kiur is at the door (ft_1_15), or the intro's spotlight is up (ft_1_31): the overlay is up and this screen is paused. */
  private atDoor = false;
  /** The hat is lit (ft_1_26.AC13): the keys are the teacher's, never judged, counted or saved. */
  private teacherPlays = false;
  /** How long the teacher has played in this start, and since when: taken off the clock the student's waits go by (ms). */
  private teacherMs = 0;
  private teacherSince = 0;
  /**
   * A learning run stopped (a wrong key or rushing) and the same step starts again after a moment: this starts it. A bash
   * in that moment still brings Kiur to the door (ft_1_15.AC7), as the bash's own first key is often what stopped the run.
   */
  private learnAgain: (() => void) | null = null;
  /** The staff's top on the screen, in screen pixels, as last drawn (the intro's spotlight finds the staff from it). */
  private staffOrigin: number | null = null;
  /** With the band (ft_1_20): the tempo ramp's panel is open over the staff's foot (an opening item, rule 2); not saved. */
  private rampOpen = false;
  /** The staff alone on the whole screen (ft_0_09 rule 1): no strip, corners, Kiur, song map or panes; not saved. */
  private staffFocus = false;
  /** A press that began in focus: its lift brings the screen back and does nothing else (ft_0_09 rule 1). */
  private focusPress = false;
  /** When the focus was entered (page time): presses in the first `FOCUS_DEAF_MS` are ignored, so a double click on the cell stays in it. */
  private focusFrom = Number.NEGATIVE_INFINITY;

  constructor() {
    super('practice');
  }

  /** Keep the pass left for the settings for `create`, never for a later restart. */
  private takeResume(data: PracticeData): void {
    this.resume = data.resume ?? null;
    delete this.startData.resume;
  }

  /**
   * The tempo percent a learning layer plays at over the piece's own: the Tempo layer's run tempo (ft_1_35 rule 3), and
   * Performance's tempo the earlier stages won (ft_1_67 rule 2); null for any other start.
   */
  private learnPercent(): number | null {
    return this.learn instanceof LapSession || this.learn instanceof PerformanceSession ? this.learn.percent : null;
  }

  /** The pass left for the settings for the play session: Wait mode, not a play as given, and the same notes. */
  private resumeOption(play: PlaySettings): Pick<PlaySessionOptions, 'resume'> {
    const resume = this.resume;
    if (!resume || play.mode !== 'wait' || this.locked || resume.notes !== chartNotes(this.chart)) return {};
    return { resume: { keys: resume.keys, nowMs: contextOf(this).audio.clock.nowMs() } };
  }

  /** What the start shows instead of words (d312), as `init` reads it: the last pass's score, a start again, a ramp's step. */
  private readStartMarks(data: PracticeData, looping: boolean): void {
    this.passScoreShown = looping && !data.wrap && !data.sectionChips && data.passScore !== undefined ? data.passScore : null;
    this.sectionChips = data.sectionChips ?? null;
    this.startedOver = data.emptyPass === true;
    this.rampedUp = data.rampedUp === true;
    this.lapWrong = false;
    this.namesLocked = false;
  }

  /**
   * The start's marks (d312): the lit note breathes until the first key (Tempo mode's until its count-in begins); the last
   * pass's stars and numbers stand past the last bar a while into the next pass (ft_1_12.AC3); an empty Tempo pass shows
   * its five empty stars (core_01 rule 22); a start again from bar 1 (that, or back from the settings with a pass that
   * could not go on) shows ↻ over bar 1 a while.
   */
  private showStartMarks(): void {
    const fromSettings = this.startsOverFromSettings();
    if (fromSettings) this.startedOver = true;
    if (!this.listening && !this.wrap && !this.playSession.resumed) this.playSession.breatheCursor(true);
    if (this.passScoreShown) this.playSession.showPassScore(this.passScoreShown.stars, this.passScoreShown.numbers);
    else if (this.startedOver && !fromSettings) this.playSession.showPassScore(0);
    if (this.sectionChips) {
      const chips = this.sectionChips;
      this.playSession.showChips(chips);
      this.time.delayedCall(PASS_SUMMARY_MS, () => {
        if (this.sectionChips === chips) this.playSession.showChips(null);
      });
    }
    if (this.passScoreShown || this.startedOver) {
      const shown = this.playSession.passScoreShown;
      this.time.delayedCall(PASS_SUMMARY_MS, () => {
        // not the score of a pass finished since (a short piece)
        if (this.playSession.passScoreShown === shown) this.playSession.hidePassScore();
        this.startedOver = false;
        this.markSection();
      });
    }
  }

  /** Back from the settings with a pass that could not be picked up: it starts again, shown by ↻ over bar 1 (d312). */
  private startsOverFromSettings(): boolean {
    return (this.resume?.keys.length ?? 0) > 0 && !this.playSession.resumed;
  }

  /** The pass left for the settings, to be picked up in `create` (`PracticeData.resume`); null on any other start. */
  private resume: PracticeData['resume'] | null = null;

  /** The left hand plays chords the student gave a tune of the band (ft_1_83 rule 7, step 5), not the ones written. */
  private ownLeft = false;
  /** The piece is played a semitone away (`PracticeData.moved`). */
  private movedAway = false;

  /** The whole piece this start is about: the chart it brings, or the piece it names. */
  private chartToPlay({ chart, chartId = '', fromSong, learn, moved }: PracticeData): Chart {
    const found = chart ?? this.pieceToPlay(chartId)?.chart, band = bandOf(fromSong);
    if (!found) throw new Error(`Unknown piece: ${chartId}`);
    this.ownLeft = false;
    // Learn teaches the piece where it is written
    const away = moved && !learn ? semitoneAway(found, moved.by, moved.fingers) : null;
    this.movedAway = away !== null;
    if (away) return withTitleSign(away, moved!.by);
    if (band?.chords && playsBoth(band.bandTune, found.id)) {
      // Learn teaches the piece as it is written, and the band goes by the written chords with it
      if (learn) this.startData.fromSong = withoutChords(band);
      else {
        this.ownLeft = true;
        return bothWithOwn(this, found, band.bandTune, band.chords);
      }
    }
    return found;
  }

  /** A number of an old book, from wherever it was opened, makes its book the one read last (ft_1_59 rule 8); bars of it asked as an errand or by a helper do not. */
  private keepBook({ preview, snippet, helper, fromSong }: PracticeData): void {
    if (preview || snippet || helper) return;
    const context = contextOf(this), book = originalOf(fromSong)?.original ?? context.pieces.shelvedAt(this.fullChart.id)?.book;
    if (book !== undefined) keepLastBook(context, book);
  }

  init(start: PracticeData): void {
    let data = start;
    this.startData = data;
    this.autoPlayed = this.autoSinceLogged = false;
    this.learnedGoOn = null;
    this.playingOn = null;
    this.lastKeyMs = data.lastKeyMs ?? -Infinity;
    delete this.startData.lastKeyMs;
    this.clefFlight = null;
    this.relift = null;
    this.introLearning = null;
    this.demo = null;
    this.lapsDone = 0;
    this.preview = data.preview === true;
    this.returnTo = data.returnTo ?? 'preview';
    this.readLesson(data);
    this.fullChart = this.chartToPlay(data);
    this.keepBook(data);
    this.takeLearning(data);
    data = this.takeTurns(data);
    // a snippet mission plays its bars, with only the teacher's hand when one was picked (ft_Y_21 rule 1)
    this.chart = this.learn ? this.learn.chart
      : data.snippet ? snippetChart(this.fullChart, data.snippet.snippet)
      : data.helper ? snippetChart(this.fullChart, data.helper.ask)
      : data.section ? sliceChart(this.fullChart, data.section.first, data.section.last) : this.fullChart;
    // one hand (ft_0_15 rule 6): the other hand rests grey on its own staff and is never awaited
    const hands = oneHand(this.chart, this.handOffered ? data.hand : undefined);
    this.chart = hands.chart;
    this.handResting = hands.resting;
    // a new start is where this player last played the piece (100 when never, and for a piece that is not in the menu)
    const profiles = (contextOf(this)).profiles;
    // the following clock starts from the tempo the player's own learning runs measured, when there is one (core_01.AC13)
    const own = !this.locked && followsPlayer(profiles.playSettings) ? baselinePercent(profiles.learnProgressOf(this.fullChart.id).bpm ?? [], this.fullChart.tempoMap[0]!.bpm) : null;
    const percent = this.asWritten ? 100 : (data.percent ?? own ?? profiles.startPercent(this.fullChart.id));
    // a section's tempo ramp may go past the -/+ range, up to RAMP_MAX_PERCENT
    this.percent = data.section && percent > TEMPO_PERCENT.max ? Math.min(RAMP_MAX_PERCENT, percent) : clampTempoPercent(percent);
    this.percent = this.learnPercent() ?? this.percent;
    this.runAfterMarking = false;
    this.picking = null;
    this.chord = IDLE;
    this.chordTimer = null;
    // the finger numbers start on when the player's setting says so; the F key still toggles them
    this.hints = { noteNames: false, fingers: contextOf(this).profiles.showFingers };
    this.leaving = false;
    this.metronomeOn = false;
    this.lastBeat = -1;
    this.countInGrace = new CountInGrace();
    this.counting = false;
    this.session = data.session ?? emptyFreePlay();
    this.passes = data.passes ?? [];
    this.waitRun = data.waitRun ?? null;
    this.faded = data.faded ?? [];
    this.lastResult = data.lastResult ?? null;
    this.pendingPass = null;
    this.loopTimer = null;
    this.learnAgain = null;
    this.wrapping = false;
    // lit already when the strip is first drawn; the keyboard is taken over at the end of `create`
    this.teacherPlays = data.teacherPlays === true;
    this.teacherSince = contextOf(this).audio.clock.nowMs();
    this.teacherMs = 0;
    // the piece loops (ft_1_12): a pass after the first starts with nothing said (its score was shown past the last bar)
    const looping = !data.section && (data.lap ?? 0) > 0;
    // after a pass Kiur says its numbers (the stats the old score screen showed per play)
    this.readStartMarks(data, looping);
    this.waitForStart = data.waitForStart === true;
    this.initialMissedBars = data.missedBars ?? 0;
    // while it plays the piece Kiur says nothing: the staff and the sound are the message (the clean-screen rule); a lap
    // and the start say nothing either (d312): the A mark carries the lap, the lit note breathes until the first key
    // d312: no line at the start; what the start has to say stands by the staff (`showStartMarks`)
    this.startMessage = '';
    // the summary is said once, not again after a later restart
    // the wrap, the step-up note and the summary belong to this start only: a later restart (a tempo change, Whole
    // piece) must not wrap on from an old time or say them again
    this.takeWrap(data);
    // a restart between learning runs: the piece was open already, so it never asks to go on (ft_1_32.AC16)
    this.startData = { ...data, ...(data.learnNext ? { resumeAsked: true } : {}) };
    // the Tempo layer sat down once on this visit: no restart sits down again (ft_1_35 rules 10, 14)
    if (this.learn instanceof AutotrainSession) this.startData.tempoOpened = true;
    // the focus lasts through the restarts of this visit (a lap, a tempo change, a learning run): the screen is drawn whole
    this.staffFocus = data.focus === true;
    this.focusPress = false;
    this.focusFrom = Number.NEGATIVE_INFINITY;
    this.wholeScreen = this.staffFocus;
    this.takeLearnCarry(data);
    delete this.startData.sectionChips;
    delete this.startData.passScore;
    delete this.startData.emptyPass;
    delete this.startData.wrap;
    delete this.startData.bandPlaying;
    delete this.startData.rampedUp;
    delete this.startData.reset;
    delete this.startData.waitForStart;
    delete this.startData.missedBars;
    this.takeResume(data);
    // any other restart (a tempo change, the mode, a section) ends the listening
    delete this.startData.listen;
  }

  private takeWrap({ wrap, reset, bandPlaying = null }: PracticeData): void {
    this.wrap = wrap ?? null;
    this.resetStart = reset === true && !wrap;
    this.wrapKeys = [];
    // the band goes on, and gets this lap's notes once the clock runs
    this.band = bandPlaying;
    this.bandLaid = false;
  }

  /**
   * The bars played (a learning run's, or a section's; undefined for the whole piece), and the section the practice log
   * keeps: a learning run of the whole piece is logged as the piece.
   */
  private playedBars(): { section: { first: number; last: number } | undefined; logged: { first: number; last: number } | null } {
    const run = this.learn?.run;
    if (!run) return { section: this.startData.section, logged: this.startData.section ?? null };
    const section = { first: run.firstBar, last: run.lastBar };
    return { section, logged: run.firstBar === 0 && run.lastBar === this.fullChart.bars.length - 1 ? null : section };
  }

  /** The mistake markers over the bars shown (ft_1_32.AC5); none in a draft preview, which has no practice log. */
  private markersShown(section: { first: number } | undefined): ReadonlyMap<number, number> {
    return this.preview || this.notAsWritten ? new Map() : markersFor(contextOf(this).profiles, this.fullChart.id, this.chart, section?.first ?? 0);
  }

  /** The piece a start names; a superuser also plays a draft from the book's Drafts bookmark before approving it (ft_0_11 rule 5). */
  private pieceToPlay(chartId: string): Piece | undefined {
    const { pieces } = contextOf(this);
    return pieces.find(chartId) ?? (fullAccess(this) ? pieces.draft(chartId) : undefined);
  }

  /**
   * The learning of this piece (ft_1_32), or null: not for a draft preview, the check-up, a section, with `?learn=0`, for a
   * piece picked at the piano that is not a character's (the piano is a sandbox, rule 14), or for a piece that is learned
   * (or, unless Kiur was asked, was played well before learning came, `LearnSession.open`).
   */
  private openLearning(data: PracticeData): LearnLayerSession | null {
    const context = contextOf(this);
    this.holdsWithNote = false;
    // the intro's learn stage learns the lesson's bars bar by bar, kept only for the intro (ft_1_31.AC8)
    if (this.intro?.stage === 'learn' && data.section && context.flags.learn) {
      const lesson = sliceChart(this.fullChart, data.section.first, data.section.last);
      return openIntroLearning(context.profiles, this.intro.learning, (progress) => { this.introLearning = progress; }, lesson, dayString(new Date()));
    }
    if (this.preview || this.checkup || data.section || !context.flags.learn) return null;
    const asked = data.learn === true;
    if (!learnsOnOpen({ route: asked ? 'kiur' : 'piano', mustLearn: CHARACTER_PIECES.has(this.fullChart.id) })) return null;
    // a piece opened in learning for the piece in hand (the strip, the map, the empty sheet) becomes it (ft_1_62 rule 1); a
    // one-off from Kiur's board leaves the piece in hand as it is, and a character's piece taught on Keri stays with the
    // character; a suggested one becomes it with its first note, so a look at it swaps nothing (core_26 rule 6)
    if (asked && takesInHand(data.teacher ? 'character' : data.oneOff ? 'oneOff' : 'inHand')) {
      this.holdsWithNote = onlySuggested(context.profiles.suggestions, this.fullChart.id, dayString(new Date()));
      if (!this.holdsWithNote) this.holdPiece();
    }
    // the Pulse gate opens Learn's second layer on any piece (ft_1_64 rule 1)
    if (asked && data.layer === 'pulse') {
      const pulse = PulseSession.open(context.profiles, this.fullChart, dayString(new Date()));
      if (pulse) pulse.namesHidden = data.pulseNamesOff === true;
      return pulse;
    }
    // the Performance gate plays the whole piece on the strict clock (ft_1_67 rule 1)
    if (asked && data.layer === 'performance') return PerformanceSession.open(context.profiles, this.fullChart, dayString(new Date()));
    // the grind of the counted mistakes, from a gate with some (ft_1_67 rule 11)
    if (asked && data.layer === 'grind') return GrindSession.open(context.profiles, this.fullChart, { state: data.grind, from: data.grindFrom });
    // the Touch side quest beside Pulse (ft_1_68 rule 3)
    if (asked && data.layer === 'touch') return TouchSession.open(context.profiles, this.fullChart, dayString(new Date()));
    // the Tempo gate opens the Autotrainer (ft_1_35 rule 1); any restart after it goes on where its progress stands
    if (asked && data.layer === 'tempo') {
      return AutotrainSession.open(context.profiles, this.fullChart, dayString(new Date()), { lastPercent: context.profiles.startPercent(this.fullChart.id), sitDown: AutotrainSession.sitsDown(data) });
    }
    const notes = LearnSession.open(context.profiles, this.fullChart, dayString(new Date()), undefined, asked);
    // a one-off or a character's piece is learned in Notes alone (ft_1_64 rule 17)
    if (notes) notes.takesTurns = asked && !data.teacher && !data.oneOff;
    return notes;
  }

  /**
   * Whether this start plays the whole piece to the student first (ft_1_32 rule 25): opened in Notes and never learned nor
   * heard before. `AX-3 provisional:` not while a character teaches the piece on Keri; opened anywhere else, the same piece is heard as any other.
   */
  private hearsPiece(data: PracticeData, learning: LearnLayerSession | null): boolean {
    const { flags, profiles } = contextOf(this);
    if (flags.hearFirst === false || data.heardNow || this.intro || data.teacher || !(learning instanceof LearnSession)) return false;
    const piece = this.fullChart.id;
    return hearsFirst({ piece, settings: profiles.learnSettings, progress: profiles.learnProgressOf(piece), heard: profiles.heardFirst, completions: profiles.recordFor(piece)?.completions ?? 0 });
  }

  /** The learning this start goes on with, or the whole piece played first (`hearing`); Kuula plays then, as when it is asked for. */
  private takeLearning(data: PracticeData): void {
    const learning = this.openLearning(data);
    this.hearing = this.hearsPiece(data, learning);
    this.endingPress = null;
    this.learn = this.hearing ? null : carryPace(learning, data.learnPaceBpm);
    this.listening = this.hearing || data.listen === true;
  }

  /** A typing key, or a press on the staff, ends the piece played first and goes on to its learning (ft_1_32 rule 25). */
  private endHearing(): void {
    if (this.hearing && !this.leaving && !this.atDoor && this.scene.isActive()) this.listen(false);
  }

  /**
   * A piano key while the piece is played first: the first one silences it but for the key struck, and the learning begins
   * once that press is over (`PressSettle`, `update`), so its other fingers are no wrong keys in the first bar.
   */
  private hearingKey(event: NoteEvent): void {
    if (!this.hearing || this.leaving || this.atDoor) return;
    const now = contextOf(this).audio.clock.nowMs();
    if (this.endingPress === null) {
      if (event.kind !== 'on' || event.velocity === 0) return;
      this.endingPress = new PressSettle(now);
      this.listenAlong?.stop(event.midi);
      this.lightListened([]);
    }
    this.endingPress.hear(event, now);
  }

  /**
   * Back from Settings: the same start (its section, lap, tempo, click and session) and, in Wait mode, the keys of the pass
   * so far, so it goes on at the note it stood on. Not while the game plays the piece or a pass is ending.
   */
  protected override settingsReturnData(): object {
    const keys = this.listening || this.leaving || this.locked ? [] : this.playSession.passKeys;
    // the grind goes on from the lap just ended, with what it held or cleared (ft_1_67 rule 11)
    const grind = this.learn instanceof GrindSession ? { grind: this.learn.next } : {};
    return { ...this.startData, ...this.carry(), ...grind, 
      // picked up, the lap goes on with what was wrong in it; only a lap that cannot be is started over (`takeLapUp`)
      ...(keys.length > 0 ? { resume: { keys: [...keys], notes: chartNotes(this.chart), wrong: this.lapWrong, firstSight: this.unhelpedSight() }, lapStreak: this.lapStreak } : {}) };
  }

  /** The check-up, the intro and learning play the piece as given: Wait mode, no mode, tempo or section buttons. */
  private get locked(): boolean {
    return this.asWritten || this.learn !== null;
  }

  /** The song as written while its left hand is another, written from its chords (ft_1_81 rule 18): what the band plays by. */
  private song!: Chart;

  /**
   * The left hand written from the song's chords in place of its own, while student and band take turns; the start without
   * them where the band is not offered any more (a microphone switched on, the teacher's switch).
   */
  private takeTurns(data: PracticeData): PracticeData {
    this.song = this.fullChart;
    if (!data.turns) return data;
    const made = this.turnsOffered ? partnerChart(this.song, this.keptBacking, data.turns.step) : null;
    if (!made) return withoutTurns(data);
    this.fullChart = made;
    return data;
  }

  /** The student plays the left hand made from the chords, which is not the piece's own: nothing of it is kept as the piece's. */
  private get playsPartner(): boolean {
    return this.startData.turns !== undefined && handsOf(this.chart).includes('LH');
  }

  /** The left hand is made for this play or by the student, or every note is moved: its bars say nothing about the piece. */
  private get notAsWritten(): boolean {
    return this.playsPartner || this.ownLeft || this.movedAway;
  }

  /** The parts swap as the lap ends: not in bars that hold notes for one hand only. */
  private get swapsParts(): boolean {
    return this.startData.turns !== undefined && this.handNow !== undefined;
  }

  private get turnsOffered(): boolean {
    // the student's own musicians have a part each, and none of them the left hand made for the turns
    return this.musicians === null && this.bandOffered && hasPartner(this.song);
  }

  /** Accompany, then swap: on, the student has the left hand first; off, the piece is as it was before. */
  private toggleTurns(): void {
    if (this.leaving) return;
    this.stopMetronome();
    this.loopTimer?.remove();
    const { turns } = this.startData;
    const data: PracticeData = { ...withoutTurns(this.startData), ...this.carry(), clickOffset: 0, lap: 0, lapStreak: NO_LAPS };
    delete data.click;
    if (!turns) Object.assign(data, { band: true, hand: 'LH', turns: { step: firstPartnerStep(this.song.level), missed: 0, alone: !this.bandOn } } satisfies PracticeData);
    restartScene(this, data);
  }

  /** The next lap's part: the band's and the student's swapped where both have one, the left hand harder or easier by how it went. */
  private swapped(clean: boolean): Pick<PracticeData, 'hand' | 'turns' | 'lapStreak'> {
    const { turns, hand } = this.startData;
    if (!turns) return {};
    const next = this.playsPartner ? { ...turns, ...nextPartnerTurn(turns, clean) } : turns;
    return { ...(this.swapsParts ? { hand: hand === 'LH' ? 'RH' : 'LH' } : {}), turns: next, lapStreak: NO_LAPS };
  }

  /** The other hand's tracks while one hand plays (ft_0_15 rule 6); none with both hands. */
  private handResting: string[] = [];

  /**
   * Whether the hand choices are offered (ft_0_15 rule 6): a piece with notes for both hands, played freely; the check-up and
   * the intro play as written, learning has its own hands apart, a snippet its teacher's hand.
   */
  private get handOffered(): boolean {
    return !this.locked && this.startData.snippet === undefined && this.startData.helper === undefined && handsOf(this.fullChart).length === 2;
  }

  /** The hand that plays now: the one picked, when it plays alone. */
  private get handNow(): Hand | undefined {
    return this.handResting.length > 0 ? this.startData.hand : undefined;
  }

  /** Play from now on with `hand` alone, or both hands (undefined): the pass starts again from its first bar. */
  private setHand(hand: Hand | undefined): void {
    if (!this.handOffered || (!this.startData.turns && this.startData.hand === hand)) return;
    this.stopMetronome();
    this.loopTimer?.remove();
    const data: PracticeData = { ...withoutTurns(this.startData), ...this.carry(), lap: 0, lapStreak: NO_LAPS };
    if (hand) data.hand = hand;
    else delete data.hand;
    restartScene(this, data);
  }

  /** The hand choices, lit on the one that plays now. */
  private handChoices(): MenuItem[] {
    const { hand: now, turns } = this.startData;
    return HAND_CHOICES.map(({ hand, icon, tip }) => ({ label: t(tip), icon: TOOL_ICONS[icon], tooltip: t(tip), active: !turns && hand === now, onPick: () => this.setHand(hand) }));
  }

  /** Tempo mode's options for the session: the percent, the score view, a section's loop and wrap, the hold grading and the start. */
  private tempoOptions(play: PlaySettings): NonNullable<PlaySessionOptions['tempo']> {
    return {
      percent: this.percent, scoreView: play.scoreView, loop: this.startData.section !== undefined || this.handNow !== undefined,
      start: play.tempoStart ?? 'anyKey', ...(this.wrap ? { startAtMs: this.wrap.atMs, ...(this.wrap.rate === undefined ? {} : { rate: this.wrap.rate }) } : {}), ...(followsPlayer(play) ? { follow: this.followRules } : {}),
    };
  }

  /**
   * The key-light hints (ft_Y_06) on a plain practice pass, when the player turned them on: the awaited key lights on the
   * on-screen keyboard while it is shown. AX-3 provisional: not in a learning run, the intro or a draft preview, where the
   * student learns to read the note (AX-0).
   */
  private keyLightOption(): { keyLights?: NonNullable<PlaySessionOptions['keyLights']> } {
    const context = contextOf(this);
    if (!keyLightsOnDevice(context)) return {};
    const data = this.startData;
    const kind = runKindOf({ learning: this.learn !== null, characterTeach: data.teacher !== undefined, intro: this.intro !== null, checkup: data.checkup !== undefined, snippet: data.snippet !== undefined || data.helper !== undefined });
    // a young player's light comes after the teacher's wait alone (ft_1_61 rule 2, ft_Y_06 rule 12)
    const output = {
      settings: () => lightSettingsFor(context.profiles.keyLights, this.young, this.lightWait ? lightWaitSeconds(this.lightWait) : undefined),
      output: context.lights, seen: () => context.keyboardSwitch.shown() || context.lights.onDevice?.() === true,
      waitNote: (reachMs: number | null, heldMs: number) => this.waitNote(reachMs, heldMs),
    };
    if (kind === 'standalone') return { keyLights: output };
    // a Performance run is read alone from the staff (ft_1_67 rule 4): no key lights
    if (this.learn instanceof PerformanceSession) return {};
    // in the Tempo layer only a fix is a teaching run with key lights (ft_1_35 rule 7); a pass, a walk and the final pass read alone
    if (this.learn instanceof AutotrainSession && this.learn.tempoRun.kind !== 'fix') return {};
    // the Touch quest asks a piece the student can play: a lit key would be waited for, not timed (ft_1_68 rule 3)
    if (this.learn instanceof TouchSession) return {};
    // of the grind's laps only a Notes one teaches the keys (ft_1_67 rule 11)
    if (this.learn instanceof GrindSession && this.learn.stage !== 'notes') return {};
    // a teaching run is lit only as the teacher offers it, the sanctuary included; until her policy is read, not at all
    const run: LightRun = { kind, playerLevel: context.profiles.progress.level.level, ...(data.chartId ? { piece: data.chartId } : {}), ...(data.teacher?.character ? { character: data.teacher.character } : {}) };
    return {
      keyLights: {
        ...output,
        gate: {
          offered: (sanctuaryOpen) => {
            // a young player's teaching runs offer it, the teacher's other lines still narrowing it (ft_1_61.AC2)
            const policy = youngLightPolicy(this.keyLightPolicy, this.young);
            return keyLightAvailability({ choice: context.adminSettings.keyboard, run, sanctuaryOpen, ...(policy ? { policy } : {}) }) === 'offered';
          },
          sanctuary: () => this.keyLightPolicy?.sanctuary,
        },
      },
    };
  }

  /** The teacher's key-light policy for this player (ft_Y_06 rule 6), read once the scene opens; absent until then and when she set none. */
  private keyLightPolicy: TeacherKeyLights | undefined = undefined;
  /** The teacher marked this player young (ft_1_61), read with her policy; absent until then and when she did not. */
  private young: YoungPlayer | undefined = undefined;
  /** When the last shimmer of a young player's note sounded (ft_1_61 rule 11), so a chord sounds one. */
  private shimmerAtMs: number | null = null;
  /** A young player's wait as it grew (ft_1_61 rule 4), read with the teacher's start; absent for any other player. */
  private lightWait: LightWait | undefined = undefined;
  /** This visit's notes that counted for the wait: their times to the right key, and the wait's changes, for the score screen. */
  private waitRun: YoungWaitRun | null = null;

  /** One awaited note of a young player's lit run (ft_1_61 rule 4): the wait grows or comes back by it, kept at the next save of answers. */
  private waitNote(reachMs: number | null, heldMs: number): void {
    // a lap of a missed note's loop is no reading of it, and earns nothing (ft_1_32 rule 24)
    if (!this.lightWait || !this.young || this.looping) return;
    this.waitRun ??= { notes: [], startS: this.lightWait.startS, fromS: this.lightWait.waitS, toS: this.lightWait.waitS, lamps: false };
    // the teacher's switches decide what the note does (rule 6, `youngWaitNote`); the notes always count for the score screen
    const step = youngWaitNote(this.young, this.lightWait, reachMs, heldMs);
    this.waitRun.notes.push({ reachMs, beat: step.beat });
    if (!youngHelpOn(this.young, 'grows')) return;
    this.lightWait = step.wait;
    this.waitRun.toS = step.wait.waitS;
    this.waitRun.lamps = step.lamps;
    if (step.keepsake) void giveLightKeepsake(contextOf(this));
  }

  /** How far each note's colours have faded (ft_1_61 rule 17); null until read, and once kept until the next note. */
  private fades: NoteFades | null = null;
  /** This session's notes whose colours faded or came back, for the score screen. */
  private faded: readonly FadeChange[] = [];

  /** One note of a young player's staff read (ft_1_61 rule 17): its colours fade or come back by it, seen from the next run on. */
  private noteRead(place: string, read: boolean): void {
    const context = contextOf(this);
    const look = colourLookOf(this.young);
    // a lap of a missed note's loop is no reading of it (ft_1_32 rule 24), nor is the auto-player's
    if (!look || !this.young || this.looping || this.autoPlaying()) return;
    if (!fadeCounts(this.young, this.lightWait, keyLightsOnDevice(context) && context.profiles.keyLights.enabled)) return;
    const fades = this.fades ?? context.profiles.youngNotes;
    const { fade, from } = recordFadeNote(fades[place], read, localDay(new Date()), fadeSteps(look));
    this.fades = { ...fades, [place]: fade };
    if (from !== null) this.faded = addFadeChange(this.faded, { place, from, to: fade.step });
  }

  /** Keep the notes' faded colours on the profile (ft_1_61 rule 17), once a note counted since the last keep. */
  private keepFades(): void {
    const { fades } = this;
    this.fades = null;
    if (fades) void contextOf(this).profiles.keepYoungNotes(fades);
  }

  /** A young player's numbers for the score screen (ft_1_61.AC5): the middle time to the key, the notes that needed the light, the wait's change. */
  private youngResults(): { young?: YoungRunNumbers } {
    const run = this.waitRun;
    if (!run || run.notes.length === 0) return {};
    return { young: { ...runLightSummary(run.notes), startS: run.startS, fromS: run.fromS, toS: run.toS, lamps: run.lamps } };
  }

  /** Keep a young player's wait on the profile (ft_1_61 rule 4), once a note counted since the last keep. */
  private keepLightWait(): void {
    if (this.lightWait && this.young && youngHelpOn(this.young, 'grows') && this.waitRun && this.waitRun.notes.length > 0) void contextOf(this).profiles.keepLightWait(this.lightWait);
  }

  /** The number of the latest policy read; a read that comes back after a newer one started is dropped. */
  private keyLightRead = 0;

  private readKeyLightPolicy(): void {
    const { profiles } = contextOf(this);
    const player = profiles.profile.id;
    // a scene instance is reused: the last visit's policy never counts, nor a read that comes back after the player changed
    this.keyLightPolicy = undefined;
    this.young = undefined;
    this.lightWait = undefined;
    this.fades = null;
    const read = ++this.keyLightRead;
    void profiles.curriculumOf(player).then((curriculum) => {
      if (profiles.profile.id !== player || read !== this.keyLightRead) return;
      this.keyLightPolicy = curriculum?.keyLights;
      this.young = curriculum?.young;
      this.lightWait = !this.young ? undefined : youngHelpOn(this.young, 'grows') ? profiles.lightWaitOf(this.young) : lightWaitOf(undefined, this.young);
      this.playSession?.relightKeys();
      // a young player reads the colour staff (ft_1_61 rule 10), and the on-screen keys wear its colours
      const look = colourLookOf(this.young, profiles.youngNotes, profiles.noteNaming);
      this.playSession?.setColourLook(look);
      showKeyStickers(contextOf(this), look?.set ?? null);
    }).catch(() => undefined);
  }

  /** What every restart passes on: the click, and the session with its passes. */
  private carry(): Pick<PracticeData, 'click' | 'clickOffset' | 'session' | 'passes' | 'lastResult' | 'intro' | 'learnPaceBpm' | 'sanctuary' | 'waitRun' | 'faded' | 'lapStreak'> {
    // the intro's lesson keeps where its learning is from one run to the next (ft_1_31.AC8)
    const intro = this.intro && this.introLearning ? { intro: { ...this.intro, learning: this.introLearning } } : {};
    const pace = this.learn?.paceToCarry ?? null;
    // a lap left with something wrong in it is a missed one, whatever starts it over (core_03 rule 11)
    return { lapStreak: lapsAfterBreak(this.lapStreak, this.lapWrong), ...carryOver({ clickOn: this.clickOn, clickOffset: this.clickOffset, session: this.session, passes: this.passes }), ...(this.lastResult ? { lastResult: this.lastResult } : {}), ...intro, ...(pace !== null ? { learnPaceBpm: pace } : {}), ...(this.playSession ? { sanctuary: this.playSession.sanctuaryNow } : {}), ...(this.waitRun ? { waitRun: this.waitRun } : {}), faded: this.faded, ...(this.playSession ? { touch: this.playSession.touch ?? 'off', touchHelp: this.playSession.touchHelp } : {}) };
  }

  /** Whether the click begins on: as the student left it, else in Tempo mode, where the band keeps the time instead when it plays. */
  private clickWanted(play: PlaySettings): boolean {
    if (this.learn instanceof PerformanceSession) return true;
    return !followsPlayer(play) && (this.startData.click ?? (play.mode === 'tempo' && !this.bandOn));
  }

  override create(): void {
    const context = contextOf(this);
    this.readKeyLightPolicy();
    const play = this.playSettings();
    // the click keeps one beat and the following clock does not: no click while the clock follows (core_01.AC13)
    this.clickOn = this.clickWanted(play);
    this.fetchBand();
    this.keepMarks();
    this.clickOffset = this.startData.clickOffset ?? 0;
    // a learning run is drawn like a section, at the size of the whole piece
    const { section, logged } = this.playedBars();
    this.atDoor = false;
    this.playWaits = false;
    this.guarded = new GuardedKeyboard(context.keyboard, { passHeld: passHeldFor(this.chart) }, () => this.onBash());
    this.prepareSongMap(section);
    this.playSession = new PlaySession(this, {
      chart: this.chart,
      ...(section ? { section: { whole: this.fullChart, first: section.first } } : {}),
      ...this.songMarks(section),
      chordLine: () => this.chordLine(section?.first ?? 0),
      keyboard: this.guarded,
      hints: this.hints,
      chordFingers: contextOf(this).profiles.chordFingers,
      ...this.learnViewOptions(),
      ...(play.mode === 'tempo' ? { tempo: this.tempoOptions(play) } : {}),
      ...this.resumeOption(play),
      ...this.keyLightOption(),
      awaitedKeys: (step) => contextOf(this).awaited?.(step),
      noteRead: (place, read) => this.noteRead(place, read),
      // when each note began to be awaited: a young player's light after a wait, and the time to the right key (ft_1_61)
      now: () => this.studentClock(contextOf(this).audio.clock.nowMs()),
      // the notes read go to the player's note record (ft_1_51 rule 1)
      answers: (answers) => {
        // a note looped is asked again and again at once: no reading of it (ft_1_32 rule 24)
        if (this.looping) return;
        void contextOf(this).profiles.keepAnswers(answers, false);
        this.keepLightWait();
        this.keepFades();
      },
      settles: this.learn instanceof PerformanceSession,
      // a bar played time and again is known by heart: its notes are no reading any more (ft_1_51 rule 1)
      barRead: (bar) => this.barRead?.(bar) ?? true,
      ...(this.startData.sanctuary ? { sanctuaryCount: this.startData.sanctuary } : {}),
      callbacks: {
        onJudged: (event, state) => this.onJudged(event, state),
        onCompleted: (result) => this.onCompleted(result),
        onEvents: (events) => {
          this.sightEvents?.push(...events);
          // its notes are met a semitone away: the piece as written is no first sight after that
          if (this.movedAway && events.some((e) => e.type === 'NoteJudged')) this.heardPiece();
          this.recordBars(events);
          this.lapWrong ||= events.some((e) => e.type === 'NoteMissed' || (e.type === 'NoteJudged' && e.verdict === 'wrong'));
          this.watchMissedBars(events);
          this.watchLearnRun(events);
          this.followOwnPace(events);
        },
      },
    });
    this.startTouch();
    this.missedBars = play.mode === 'tempo' && play.autoReset === true ? new MissedBars(this.wrap ? (this.initialMissedBars ?? 0) : 0) : null;
    this.markers = this.markersShown(section);
    // every bar played is logged for the practice analysis (core_10); a draft preview is not
    this.playBars = [];
    this.watchFirstSight();
    this.onsets = [];
    this.takeLapUp();
    this.wasAway = false;
    this.autoSinceLogged = false;
    this.heldBars = [];
    const ownBars = !this.preview && !this.notAsWritten;
    const { chart: played, play: { writtenBar } } = this.playSession;
    this.barRead = !ownBars ? null : barReader(() => contextOf(this).profiles.profile.practice, this.fullChart.id, played, (bar) => (writtenBar?.[bar] ?? bar) + (logged?.first ?? 0));
    this.barRecorder = !ownBars ? null : new BarRecorder(this.playSession.chart, { pieceId: this.fullChart.id, mode: play.mode, tempoPercent: this.percent, section: logged }, () => new Date(), this.playSession.play.writtenBar, play.mode === 'wait' || followsPlayer(play));
    // the space bar: Tempo mode counts in at once (the click starts with the count-in in `update`); a start on the first
    // note, and the auto reset, wait for the start instead (core_01.AC10, AC11)
    if (this.resetStart && !this.waitForStart && !this.listening && play.tempoStart !== 'firstNote') this.transport?.start(context.audio.clock.nowMs());
    this.showStartMarks();
    const startMessage = this.startMessage;
    // AX-3 provisional: the one-time tip to the hidden tools keeps its words (d312 keeps tooltips) (ft_1_20)
    if (this.bubbleHintDue()) {
      // Kiur shows the bubble once (ft_1_20, d282), then says what he says at every start
      this.playSession.say(t('practice.bubbleHint'), BUBBLE_HINT_MS, true);
      this.time.delayedCall(BUBBLE_HINT_MS, () => this.playSession.say(startMessage));
    } else this.playSession.say(startMessage);
    const wrap = this.wrap;
    this.wrapKeys = [...(wrap?.keys ?? [])];
    if (wrap && this.clickOn) {
      // a section that wraps on keeps its click: Wait mode's runs on as it is, Tempo mode's starts again on the lap's first
      // beat, which is on its grid, the click of the lap before running on until then; a lap that starts with a pick-up
      // keeps beat 1 on the bar after it (core_09.AC23)
      if (play.mode === 'tempo') context.audio.metronome.start({ ...this.lapClick(wrap.atMs), takeOverAtMs: wrap.atMs });
      else context.audio.metronome.setBpm(clickPlan(this.chart, this.percent, this.clickOffset).bpm); // the ramp may have stepped
      this.metronomeOn = true;
    }
    // Wait mode has no count-in to start the click, so a restart (loop, section round, tempo change) that carries it on starts it here;
    // not while the game plays the piece (a click at its own speed would muddle what the student hears)
    const startPlan = wrap || this.listening ? null : metronomeAtCreate(play.mode, this.clickOn, this.chart, this.percent, this.clickOffset);
    if (startPlan) {
      context.audio.metronome.start(startPlan);
      this.metronomeOn = true;
    }
    this.startLap();
    this.starts++;

    const midiChanged = () => this.redraw();
    this.game.events.on(MIDI_CHANGED, midiChanged);
    // a key on the piano closes the bubble and an open setting: the student's hands went back to playing (ft_1_20.AC22, AC30)
    const offBubbleKey = context.keyboard.onNote((e) => {
      if (e.kind !== 'on' || e.velocity === 0) return;
      // the hands went back to the piano: a bar pressed once is no longer a look at a start (core_03 rule 8)
      this.disarmBar();
      // the teacher shows how it goes: the student's next step waits (ft_1_26.AC13)
      if (this.teacherPlays) {
        this.answerForTeacher();
        return;
      }
      const playingOn = this.playingOn?.has(e.timeMs) === true;
      this.lastKeyMs = e.timeMs;
      if (this.learnedGoOn) {
        if (!playingOn) this.learnedGoOn();
      } else if (this.grindWaits) this.startGrindLap();
      else if (this.bubbleIsOpen || this.settingIsOpen !== null || this.versionsOpen || this.slideIsOpen) this.closeMenu();
    });
    // Esc first brings the screen back from the focus, before any of its usual meanings (ft_0_09 rule 1)
    this.input.keyboard?.on('keydown-ESC', () => (this.staffFocus ? this.setFocus(false) : this.rampOpen && this.rampShown ? this.toggleRamp() : this.picking ? this.cancelPicking() : this.leave()));
    // Enter starts a lap of the grind that waits (ft_1_67 rule 11)
    this.input.keyboard?.on('keydown-ENTER', () => this.startGrindLap());
    // a mouse press on a bar starts from it at once; a finger only once it lifts from a short tap, so that holding on (the long
    // press) or a second finger (the two-finger tap) can open the bubble instead (ft_1_20, d282)
    // a slow tap is still a tap: a finger held long enough opened the bubble instead, and that lift is the bubble's
    let fingerDown: { x: number; y: number } | null = null;
    // a press that moves on the sheet drags it (ft_0_16 rule 12): it is no tap, and the strip follows the finger or the mouse
    let drag: { x: number; y: number; moved: boolean } | null = null;
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!drag || !pointer.isDown || this.severalFingers) return;
      if (!drag.moved) {
        // a slip any way past the tap's reach is a drag, as it is no tap (no press that does nothing)
        if (Math.hypot(pointer.x - drag.x, pointer.y - drag.y) <= TAP_SLIP) return;
        drag.moved = true;
        this.disarmBar(); // as the wheel does: a bar pressed once goes when the sheet moves by hand (core_03 rule 8)
        fingerDown = null;
        // the sheet follows the finger from here on, with no jump of the slip it took to tell a drag
        drag.y = pointer.y;
        return;
      }
      this.playSession.staffView?.scrollBy(drag.y - pointer.y);
      drag.y = pointer.y;
    });
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      drag = this.onSheet(pointer) ? { x: pointer.x, y: pointer.y, moved: false } : null;
      // in the focus a press of any button, a finger too, is the focus's: its lift brings the screen back (ft_0_09 rule 1)
      if (this.staffFocus) {
        fingerDown = null;
        // the second press of a double click on the Focus cell, just after it entered, is ignored: the focus stays
        this.focusPress = performance.now() - this.focusFrom >= FOCUS_DEAF_MS;
        return;
      }
      if (pointer.wasTouch || this.playSession.staffView?.scrolls) {
        // a finger down while a menu is open is the menu's: its lift closes it and starts nothing; on a strip the mouse's
        // press too waits for its release, so that a press that drags the sheet is not a tap
        fingerDown = this.menuOpen ? null : { x: pointer.x, y: pointer.y };
      } else this.onTap(pointer);
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      const down = fingerDown;
      fingerDown = null;
      // the lift of a press in the focus only brings the screen back: the bar or the button now under it is not pressed;
      // the lift of the press that entered the focus does nothing either
      if (this.focusPress) {
        this.focusPress = false;
        this.setFocus(false);
        return;
      }
      if (this.staffFocus) return;
      const dragged = drag?.moved === true;
      drag = null;
      if (!down || dragged || this.menuOpen || this.severalFingers) return;
      if (!pointer.wasTouch && !this.playSession.staffView?.scrolls) return;
      if (Math.hypot(pointer.x - down.x, pointer.y - down.y) > TAP_SLIP) return;
      this.onTap(pointer);
    });
    // Hotkeys on the window in the capture phase: the computer-keyboard piano listens there too, and a key taken here must not also play a note
    // the mouse wheel over a ramp value turns it by one (a press still cycles through the presets)
    this.input.on('wheel', (pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      const hit = this.rampWheel.find(({ button }) => {
        const r = button.screenRect();
        return pointer.x >= r.left && pointer.x < r.right && pointer.y >= r.top && pointer.y < r.bottom;
      });
      // over the band's inventory the wheel is the band's (ft_1_20.AC16)
      if (dy === 0 || this.slideIsOpen || this.pointerOnInventory(pointer)) return;
      if (hit) hit.scroll(dy < 0 ? 1 : -1);
      // elsewhere the wheel turns the staff's pages, one page a swipe however many steps a touchpad sends: down is the next page
      else if (this.playSession.staffView?.scrolls) {
        // a strip follows the wheel and the touchpad as they turn (ft_0_16 rule 12)
        this.disarmBar();
        this.playSession.staffView.scrollBy(dy);
      } else {
        const step = wheelTurn(this.wheelGesture, dy, performance.now());
        this.wheelGesture = step.gesture;
        if (step.turn !== 0) this.turnPage(step.turn);
      }
    });
    this.onWindowKey((e) => this.onHotkey(e));
    this.paceMarks = new Map();
    this.armedBar = null;
    this.wheelGesture = WHEEL_IDLE;
    this.paceClickFrom = null;
    this.ownPace = null;
    this.heardBeat = null;
    const offBeat = contextOf(this).audio.metronome.onBeat((beat) => {
      if (this.metronomeOn) this.heardBeat = { beatInBar: beat.beatInBar, atMs: beat.atMs };
      this.countTempoIn(beat.index, beat.beatInBar);
    });
    this.events.once('shutdown', offBeat);
    // the phone's playing-now line (ft_Y_18 step 10): this play, or the same piece's going on; ended on leaving
    const nowWriter = this.preview ? null : new NowPlayingWriter(context.teacher.home, playFor({
      player: context.profiles.profile.id, title: pieceTitle(this.fullChart), mode: play.mode, at: Date.now(),
    }));
    this.nowPlaying = nowWriter;
    this.events.once('shutdown', () => void nowWriter?.end());
    this.events.once('shutdown', () => this.saveBars(this.heldBars.splice(0)));
    this.events.once('shutdown', () => {
      // a curriculum read still on its way is dropped, so it puts no stickers back after they came off
      this.keyLightRead++;
      showKeyStickers(contextOf(this), null);
    });
    this.events.once('shutdown', () => {
      this.game.events.off(MIDI_CHANGED, midiChanged);
      offBubbleKey();
      this.chordTimer?.remove();
      this.playSession.destroy();
      this.guarded.dispose();
      this.listenAlong?.stop();
      if (this.listening) this.lightListened([]);
      if (!this.wrapping) this.stopMetronome();
    });
    super.create();
    this.beginPlay();
  }

  /** What the drawn screen begins with: the piece played to the student, the intro's words, or the pass it goes on with. */
  private beginPlay(): void {
    // no mistake is left to work on, as after Settings from the last one cleared: back to the gate (ft_1_67 rule 11)
    if (this.startData.layer === 'grind' && !(this.learn instanceof GrindSession)) {
      this.afterLearned();
      return;
    }
    this.leadIntoKey();
    if (this.hearing) this.startHearing();
    if (this.listening) this.startListening();
    else this.introAfterCreate();
    this.playsPiano({ when: () => this.canHold(), held: () => this.holdPlay(), pressing: () => { this.atDoor = false; }, back: () => this.fromDoor('back'), asks: () => this.picking !== null });
    if (this.startData.teacherPlays) this.takeTeacherPlays();
    if (this.startData.homework) {
      delete this.startData.homework;
      this.openHomework();
    }
    this.resumeAfterCreate();
  }

  /** Where the piece waits for its first note and nothing sounds yet, the music of the place just left closes on its key (ft_1_41.AC9). */
  private leadIntoKey(): void {
    // a lesson of the intro speaks first, and a check-up is not helped
    this.ledIn = !this.soundsItself && !this.wrap && !this.intro && !this.checkup && this.playSettings().mode !== 'tempo';
    if (this.ledIn) contextOf(this).placeSounds?.leadInto(homeOf(this.fullChart));
  }

  /** Whether something sounds here, or is about to, without the student: a demonstration, a click, a band. */
  private get soundsItself(): boolean {
    return this.hearing || this.listening || this.clickOn || this.metronomeOn || this.bandOn || this.startData.teacherPlays === true;
  }

  /** What leads into the key ends as soon as anything else sounds, whatever began it. */
  private keepLeadAlone(): void {
    if (!this.ledIn || !this.soundsItself) return;
    this.ledIn = false;
    contextOf(this).placeSounds?.giveWay();
  }

  /** Kuula plays the piece first: Kiur's bubble holds the sound's sign beside the piece's name, and any piano key ends it (ft_1_32 rule 25). */
  private startHearing(): void {
    const { keyboard } = contextOf(this);
    this.playSession.say(` ${pieceTitle(this.fullChart)}`, 0, true, recolor(TOOL_ICONS.sound, { [C.white]: C.ink }));
    this.events.once('shutdown', keyboard.onNote((e) => this.hearingKey(e)));
  }

  /** The piece counts as heard once its second bar sounds (`lit`, the notes sounding) or it is over (null): a key touched at its very start does not use it up. */
  private keepHeard(lit: readonly number[] | null): void {
    if (!this.hearing) return;
    const { profiles } = contextOf(this);
    const piece = this.fullChart.id;
    if (profiles.heardFirst.includes(piece)) return;
    const second = this.fullChart.bars[1]?.startTick;
    if (lit !== null && (second === undefined || !lit.some((i) => this.playSession.chart.notes[i]!.tick >= second))) return;
    void this.watchSave(`profile:${profiles.profile.id}`, profiles.markHeardFirst(piece));
  }

  /**
   * Whether Kiur tells this player about the bubble now: once, on the first practice that is not the intro, learning or a
   * check-up (those keep their own words). Kept per player in this browser. AX-3 provisional: a browser flag, not the save.
   */
  private bubbleHintDue(): boolean {
    const flags = contextOf(this).flags;
    // the intro switched off (the end-to-end tests) or a self-playing demo: no first-run words
    // nor while a piece is learned (ft_1_32 rule 22)
    if (this.locked || this.wrap || this.listening || this.learn || flags.intro === 'off' || flags.autoplay) return false;
    const key = `pianor.bubbleHint.${contextOf(this).profiles.profile.id}`;
    try {
      if (window.localStorage.getItem(key) === '1') return false;
      window.localStorage.setItem(key, '1');
      return true;
    } catch {
      return false;
    }
  }

  /** The teacher's check-up (ft_1_27.AC2) or the intro's lesson (ft_1_31.AC3) of this start; neither for any other play. */
  private readLesson(data: PracticeData): void {
    this.checkup = !this.preview && !data.section ? (data.checkup ?? null) : null;
    this.intro = !this.preview && data.section ? (data.intro ?? null) : null;
    this.introSkipped = false;
  }

  override helpTopic(): HelpTopic | null {
    if (this.preview || this.intro) return null;
    if (this.checkup) return 'checkup';
    if (this.learn instanceof PulseSession) return 'learnPulse';
    if (this.learn instanceof AutotrainSession) return 'learnTempo';
    if (this.learn instanceof PerformanceSession) return 'learnPerformance';
    if (this.learn instanceof GrindSession) return 'learnGrind';
    if (this.learn instanceof TouchSession) return 'learnTouch';
    if (this.learn) return 'learnNotes';
    return this.playSettings().mode === 'tempo' ? 'practiceTempo' : 'practiceWait';
  }

  /** A young player's staff and the touch layer have colours of their own (d384), and on a clock the player may have them off. */
  override helpColours(): HelpColours | null {
    if (this.young || this.learn instanceof TouchSession) return null;
    if (this.transport === null) return 'waits';
    return this.playSettings().scoreView === 'off' ? null : 'clock';
  }

  /** The prizes hang right of the first line, at the edge of the sheet; the plays to make under them, and a ring over each note missed. */
  override helpAreas(): ReturnType<PixelScene['helpAreas']> {
    const line = this.learn ? staffArea(this) : null;
    const { playsShown, staffView } = this.playSession;
    return {
      ...super.helpAreas(),
      prizes: line && line.right < this.scale.width ? { ...line, left: line.right, right: this.scale.width } : null,
      plays: playsShown && areaOf(playsShown.box),
      rings: staffView?.markerAreas,
      count: staffView?.startArea,
    };
  }

  /** The check-up, the intro's lesson and a piece played to the student before it is learned are as written: at the piece's tempo, in Wait mode. */
  private get asWritten(): boolean {
    return this.checkup !== null || this.intro !== null || this.hearing;
  }

  /** The player's play settings, in Wait mode whatever their own for a play as written (`checkupPlan`, ft_1_31.AC3). */
  private playSettings(): PlaySettings {
    const own = contextOf(this).profiles.playSettings;
    // Performance: Tempo mode on the strict clock, counted in by any key, nothing waiting and no auto reset (ft_1_67 rule 3)
    if (this.learn instanceof PerformanceSession) return { ...own, mode: 'tempo', tempoClock: 'strict', tempoStart: 'anyKey', autoReset: false };
    if (this.locked || this.startData.helper) return { ...own, mode: 'wait' };
    // a snippet's goal is in BPM: the clock keeps its tempo (ft_Y_21 rule 1)
    // so does the band, for as long as it plays: what the player chose for themselves stays saved (ft_1_81 rule 16)
    // but where the student gives it the beat: then the clock is theirs (ft_1_83 rule 7, step 3), counted in only where the others begin
    if (this.leads) return { ...own, mode: 'tempo', tempoClock: 'follow', tempoStart: this.beginsLater ? 'anyKey' : 'firstNote' };
    return this.startData.snippet || this.bandOn ? { ...own, mode: 'tempo', tempoClock: 'strict' } : own;
  }

  /** The student gives the beat to the musicians, who follow (ft_1_83 rule 7, step 3). */
  private get leads(): boolean {
    return this.bandOn && this.musicians !== null && bandOf(this.startData.fromSong)?.leads === true;
  }

  /** The student's part begins with a rest, so somebody has to count for them. */
  private get beginsLater(): boolean {
    return this.chart.notes.every((n) => n.tick > 0);
  }

  private get followRules(): FollowRules {
    return this.leads ? LEAD_RULES : DEFAULT_FOLLOW_RULES;
  }

  /** The way to play the mode cell shows and steps on from: the player's own, or the band's Tempo mode. */
  private get modeShown(): PlaySettings {
    return this.bandOn ? this.playSettings() : contextOf(this).profiles.playSettings;
  }

  /**
   * A piece left halfway through learning, opened again (not a restart between runs): the screen pauses and asks with two
   * pictures whether to go on or start over from the first bar (ft_1_32.AC16, `LearnResumeScene`). Start over saves the
   * learning from its first step and opens it again; go on, or Esc, plays where it stopped.
   */
  private resumeAfterCreate(): void {
    const learn = this.learn;
    if (!learn?.halfway || this.startData.resumeAsked) return;
    this.startData = { ...this.startData, resumeAsked: true };
    this.time.delayedCall(0, () => {
      if (this.leaving || this.atDoor || !this.scene.isActive()) return;
      this.atDoor = true;
      this.guarded.setMuted(true);
      void openOverlay(this, 'learnResume').then((choice) => {
        this.atDoor = false;
        this.guarded.setMuted(this.teacherPlays);
        if (choice !== 'over' || this.leaving) return;
        this.leaving = true;
        // the learning starts over on this screen; if that fails, back to the pieces rather than a screen that waits on nothing
        void this.watchSave(`learn:${learn.piece.id}`, learn.startOver())
          .then(() => restartScene(this, { ...this.startData, ...this.carry() }))
          .catch((error: unknown) => {
            console.error('starting the learning over failed', error);
            this.backToLearnBook();
          });
      });
    });
  }

  /** The intro's spotlight over the screen before a lap or a run, once the screen is drawn with its band (ft_1_31.AC3, AC9). */
  private introAfterCreate(): void {
    if (this.intro) this.time.delayedCall(0, () => this.showIntro());
  }

  /** The plays of the intro's lesson as ticks (ft_1_31 rule 8): the whole piece's while it is learned, the laps while it is practised. */
  private get introPlays(): Plays | null {
    if (!this.intro) return null;
    return this.learn instanceof LearnSession ? this.learn.plays : { done: (this.startData.lap ?? 0) + this.lapsDone, of: this.intro.passes };
  }

  /** The intro's play is done, its last tick showing before the room comes: Back then goes on, and asks for nothing again. */
  private get introOver(): boolean {
    if (this.learn instanceof LearnSession) return this.learn.learned;
    return this.lapsDone > 0 && (this.startData.lap ?? 0) + this.lapsDone >= (this.intro?.passes ?? 0);
  }

  /** What Kiur's walk through the lesson says before this run or lap (rule 8), over what was said; null for nothing new. */
  private introWalk(plays: Plays): WalkLine | null {
    const said = this.intro?.said ?? {};
    if (this.learn instanceof LearnSession) return walkLine(INTRO.walk, this.learn.run, INTRO.bars[1] - INTRO.bars[0] + 1, plays, this.carriedWrong !== null, said);
    return lapLine(INTRO.walk, INTRO.bars[1] - INTRO.bars[0] + 1, plays, said);
  }

  /**
   * Kiur shows the practice screen under the spotlight before the intro's first lap (ft_1_31.AC3), and before each run what
   * comes next and how much is left (AC9): the screen is paused and the keys muted as at the door; Esc there skips the rest
   * of his lines on this screen, and the play goes on. With a new bar he then plays it, counting.
   */
  private showIntro(): void {
    const intro = this.intro;
    if (!intro || this.leaving || this.atDoor || !this.scene.isActive()) return;
    const plays = this.introPlays;
    const walk = plays ? this.introWalk(plays) : null;
    const tour = intro.shown || (this.startData.lap ?? 0) > 0 ? [] : INTRO.practice[intro.stage].map((step) => ({ ...step, params: { n: INTRO.practisePasses } }));
    this.intro = { ...intro, shown: true, ...(walk ? { said: walk.said } : {}) };
    this.startData = { ...this.startData, intro: this.intro };
    const top = this.mainTopRows;
    const steps = [...tour, ...(walk ? [walk] : [])].map((step) => {
      const spot = this.introSpot(step.spot);
      return { spot: spot ? { ...spot, y: spot.y + top } : null, text: t(step.line as StringKey, step.params) };
    });
    if (steps.length === 0) return;
    this.atDoor = true;
    this.guarded.setMuted(true);
    void openOverlay(this, 'intro', { steps }).then((outcome) => {
      this.atDoor = false;
      this.guarded.setMuted(false);
      if (outcome === 'skip') this.skipIntro();
      // once this screen runs again: it is still paused under the overlay that has just closed
      else if (outcome === 'read' && walk?.demo) this.time.delayedCall(0, () => this.playNewBar());
    });
  }

  private playNewBar(): void {
    if (!this.intro || this.leaving) return;
    this.intro = { ...this.intro, demo: true };
    this.startData = { ...this.startData, intro: this.intro };
    this.listen(true);
  }

  /** Kiur's new bar begins (ft_1_31 rule 8): its clicks with it, and its beat's number over the staff (`countDemo`). */
  private startDemo(demo: BarDemo): void {
    this.demo = demo;
    const { clock, metronome } = contextOf(this).audio, elapsed = this.listenAlong?.elapsedMs() ?? 0;
    const { firstBeat, atMs, beats } = clicksLeft(demo, elapsed);
    this.demoAtMs = clock.nowMs() - elapsed;
    metronome.start({ ...demo.click, startAtMs: this.demoAtMs + atMs, firstBeat, beats });
    this.metronomeOn = true;
  }

  private countDemo(): void {
    const elapsed = this.listenAlong?.elapsedMs() ?? null;
    if (!this.demo || elapsed === null) return;
    if (Math.abs(contextOf(this).audio.clock.nowMs() - elapsed - this.demoAtMs) > DEMO_SLIP_MS) this.startDemo(this.demo);
    const beat = demoBeat(this.demo, elapsed);
    if (beat === null || beat === this.lastBeat) return;
    this.lastBeat = beat;
    this.playSession.staffView?.setCountIn(beat, COUNT_IN_INK, 2);
  }

  /** The intro's skip button, in the band or on Kiur's spotlight: to the room, the intro ended there. */
  private skipIntro(): void {
    this.introSkipped = true;
    this.leave();
  }

  /** Where a thing the intro shows is on this screen now, in art pixels of the main area; null when it is not drawn. */
  private introSpot(spot: PracticeSpot | WalkLine['spot'] | null): Rect | null {
    if (spot === null) return null;
    const scale = this.px.scale;
    const layout = this.playSession.layout;
    const fromScreen = (x: number, y: number, w: number, h: number): Rect => ({ x: Math.floor(x / scale), y: Math.floor(y / scale) - this.mainTopRows, w: Math.ceil(w / scale), h: Math.ceil(h / scale) });
    const origin = this.staffOrigin;
    if (spot === 'plays') {
      const box = this.playSession.playsShown?.box;
      return box ? fromScreen(box.x - box.h / 4, box.y - box.h / 4, box.w + box.h / 2, box.h * 1.5) : null;
    }
    if (spot === 'staff' || spot === 'note' || spot === 'bar') {
      if (!layout || origin === null || layout.staffLines.length === 0) return null;
      if (spot === 'bar') {
        const bar = layout.bars.find((b) => b.index === (this.learn instanceof LearnSession ? this.learn.run.lastBar : 0));
        const lines = layout.staffLines.filter((l) => l.system === bar?.system).map((l) => l.y);
        if (!bar || lines.length === 0) return null;
        const y1 = Math.min(...lines) - 3 * layout.staffSpace;
        return fromScreen(bar.x, origin + y1, bar.width, Math.max(...lines) + 3 * layout.staffSpace - y1);
      }
      if (spot === 'note') {
        // the note a wrong key was played for, else the first
        const wrong = this.playSession.wrongKey?.awaiting ?? [];
        const n = layout.notes.find((g) => wrong.includes(g.index)) ?? layout.notes[0];
        if (!n) return null;
        if (wrong.length > 0) return fromScreen(n.x - 3 * n.headRx, origin + n.y - 5 * n.headRy, 9 * n.headRx, 10 * n.headRy);
        return fromScreen(n.x - 3 * n.headRx, origin + n.y - 3 * n.headRy, 6 * n.headRx, 6 * n.headRy);
      }
      const page = layout.staffLines.filter((l) => l.system < layout.linesPerPage);
      const x1 = Math.min(...page.map((l) => l.x1)), x2 = Math.max(...page.map((l) => l.x2));
      const y1 = Math.min(...page.map((l) => l.y)), y2 = Math.max(...page.map((l) => l.y));
      const room = 2 * layout.staffSpace;
      return fromScreen(x1, origin + y1 - room, x2 - x1, y2 - y1 + 2 * room);
    }
    // the intro's band has two actions, Listen and Start over, in that order (`bandActions`)
    const button = spot === 'back' ? this.toolbarButtons.back : this.toolbarButtons.items[spot === 'listen' ? 0 : 1];
    if (!button) return null;
    const r = button.rect;
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  }

  /**
   * Kuula: the judge stops listening to the keys, and the game plays the piece from its first note at the tempo percent,
   * the notes lit on the staff as they sound (`update`). At its end the piece starts over, ready to be played.
   * AX-3 provisional: no count-in and no click while it plays; the end starts the piece over at bar 1 for the student.
   */
  private startListening(): void {
    const context = contextOf(this);
    this.playSession.stop();
    this.heardPiece();
    this.listenAlong = new ListenAlong(context.audio.piano, context.audio.clock);
    // with one touch asked over the piece, Listen plays every note with it (ft_1_60.AC13); the piece's own marks otherwise
    const touch = this.playSession.touch;
    const every = this.learn instanceof TouchSession ? this.learn.every : touch === 'written' ? null : touch;
    // Kiur's new bar in the intro's lesson: that bar alone, counted
    const demo = this.intro?.demo ? barDemo(this.playSession.chart, this.percent) : null;
    this.listenAlong.start(this.playSession.chart, this.percent, () => this.restartForPlay(), every ?? undefined, demo?.fromMs);
    if (this.intro) {
      const intro = { ...this.intro };
      delete intro.demo;
      this.startData.intro = this.intro = intro;
    }
    if (demo) this.startDemo(demo);
  }

  /**
   * Kuula lights the keys of the notes sounding now, on the keyboard that lights keys and on the on-screen one (ft_Y_06
   * rule 11): nothing is judged while the game plays, so a light gives no answer away and costs nothing. None where the
   * device cannot light keys (rule 8).
   */
  private lightListened(chartNotes: readonly number[]): void {
    const context = contextOf(this);
    if (!keyLightsOnDevice(context)) return;
    context.lights.setLitKeys(chartNotes.map((i) => this.playSession.keyOf(i)));
  }

  /**
   * The Kuula button: listen to the piece from bar 1, or (while it plays) stop and play it. A restart, so the staff, the
   * judge and the Tempo clock start clean; a reset during listening is `this.listen(true)` while it plays.
   */
  private listen(on: boolean): void {
    // the pass score showing past the last bar belongs to the loop: its save and restart go first
    if (this.leaving) return;
    this.listenAlong?.stop();
    this.stopMetronome();
    delete this.startData.teacherPlays;
    restartScene(this, { ...this.startData, ...this.carry(), listen: on, ...(this.hearing ? { heardNow: true as const } : {}) });
  }

  /**
   * The lit notes, not the Tempo playhead, turn the pages while the game plays the piece; a new staff lights them again. The
   * piece played before it is learned has the cursor of a character who plays (as in an exchange), so it does not read as the student's turn.
   */
  private followListening(staffView: StaffView): void {
    staffView.followPlayhead(false);
    if (this.hearing || this.demo || this.intro?.demo) staffView.setCursorInk({ box: VISITOR_BOX, arrow: VISITOR_INK });
    this.listenAlong?.relight();
  }

  /**
   * The hat (ft_1_26.AC13): the teacher takes the keyboard and shows how it goes, with nothing judged, counted or saved, and
   * a second press gives it back. The staff stays at the note the student stood on; a run on a clock and a learning run start
   * again. Lit through what the teacher sets meanwhile (a section, the tempo, a hand); Start again and Listen are the
   * student's turn.
   */
  private setTeacherPlays(on: boolean): void {
    if (this.atDoor || this.teacherPlays === on) return;
    if (!on) {
      delete this.startData.teacherPlays;
      this.teacherPlays = false;
      this.teacherMs += contextOf(this).audio.clock.nowMs() - this.teacherSince;
      this.playSession.setTeacherPlays(false);
      // a learning run is measured as a whole, so one with a demonstration in it is asked again from its start
      if (this.learn && !this.leaving && this.playSession.controller.getState().stepIndex > 0) {
        restartScene(this, { ...this.startData, ...this.carry() });
        return;
      }
      this.redraw();
      this.fromDoor('back');
      return;
    }
    this.startData.teacherPlays = true;
    if (this.listening) {
      this.listenAlong?.stop();
      restartScene(this, { ...this.startData, ...this.carry() });
      return;
    }
    this.takeTeacherPlays();
    this.redraw();
  }

  private takeTeacherPlays(): void {
    this.teacherPlays = true;
    this.heardPiece();
    this.teacherSince = contextOf(this).audio.clock.nowMs();
    this.guarded.setMuted(true);
    this.stopMetronome();
    this.playSession.staffView?.setPlayed(null);
    this.playSession.staffView?.setCountIn(null);
    this.counting = false;
    this.playSession.setTeacherPlays(true);
  }

  /** The clock the student's waits go by (a key's light, the time to a right key): it stands while the teacher plays. */
  private studentClock(nowMs: number): number {
    return (this.teacherPlays ? this.teacherSince : nowMs) - this.teacherMs;
  }

  /** The strip's hat, for its answer to a key while it is lit. */
  private hatButton: PixelButton | null = null;

  /** A key while the teacher plays: the hats on the strip and at the note answer it, so a hat left on is seen at the first key. */
  private answerForTeacher(): void {
    this.playSession.staffView?.nodHat();
    const button = this.hatButton;
    if (!button || !this.buttons.includes(button)) return;
    button.setAlpha(0.45);
    this.time.delayedCall(HAT_NOD_MS, () => { if (this.buttons.includes(button)) button.setAlpha(1); });
  }

  /** The hat makes nine actions of the strip's eight. */
  protected override get stripMayNarrow(): boolean {
    return true;
  }

  /** The strip's hat; none on a draft preview, in the intro's lesson or at the check-up, which is the student's alone. */
  private teacherPlaysAction(): ToolbarItem[] {
    if (this.preview || this.checkup || this.intro) return [];
    const on = this.teacherPlays;
    return [{ label: t('practice.teacherPlays'), icon: TOOL_ICONS.teacherHat, active: on, apart: true, ref: (button) => { this.hatButton = button; }, tooltip: t(on ? 'practice.studentPlays' : 'practice.teacherPlaysTip'), onClick: () => this.setTeacherPlays(!on) }];
  }

  /** The piece played by the game is over: the piece starts again from bar 1 for the student. */
  private restartForPlay(): void {
    if (this.leaving || !this.scene.isActive()) return;
    this.keepHeard(null);
    this.listen(false);
  }

  protected override clear(): void {
    this.playSession.clearView();
    this.rampWheel = [];
    this.mascot = null;
    this.statusText = null;
  }

  /** Tempo mode: the clock of the piece; null in Wait mode. */
  /** Tempo mode's click for a lap that goes on at `atMs`, on the transport's grid (beat 1 after a pick-up stays accented). */
  private lapClick(atMs: number): MetronomePlan {
    return this.transport?.metronomeFrom(atMs) ?? { ...clickPlan(this.chart, this.percent, 0), startAtMs: atMs };
  }

  /** What typing a bar number needs: the piece's bars, numbered as printed (a pick-up is 0, core_09.AC25). */
  private chordContext(): ChordContext {
    return { barCount: this.fullChart.bars.length, inSection: this.startData.section !== undefined, numbers: printedNumbers(this.fullChart) };
  }

  private get transport(): Transport | null {
    return this.playSession.transport;
  }

  /** The check-up's pass is kept: the teacher hears it in the room, a wanderer or a musician in its scene (ft_1_27.AC2, ft_1_37.AC7, ft_1_83.AC1). */
  private heardBack(checkup: Checkup): void {
    if (checkup.wanderer) startScene(this, checkup.wanderer.scene, { wanderer: { id: checkup.wanderer.id, piece: this.fullChart.id, since: checkup.since } });
    else if (checkup.musician) startScene(this, checkup.musician.scene, { band: { character: checkup.musician.id, played: true } });
    // a carrier of errands from home hears it in the room's doorway (ft_Y_17.AC3)
    else if (checkup.errand !== undefined) startScene(this, 'profile', { errand: { list: checkup.errand, piece: this.fullChart.id, since: checkup.since } });
    else startScene(this, 'profile', { checkup: { piece: this.fullChart.id, since: checkup.since } });
  }

  /**
   * A song's part names and folds (ft_1_36 rule 7) for the bars on the staff: the whole song's, or a group's when it plays as
   * a section of it (shifted to the section's first bar). None for any other chart.
   */
  private songMarks(section: { first: number } | undefined): { partMarks?: PartMarks } {
    const first = section?.first ?? 0;
    const songs = contextOf(this).songs;
    const songId = songIdOfChart(this.fullChart.id);
    const song = songId === null ? undefined : songs.find(songId);
    const joined = song ? songs.joinedChart(song) : null;
    if (!joined || joined.chart !== this.fullChart) return {};
    const marks = songStaffMarks(joined);
    const count = this.chart.bars.length;
    // a fold's state as a mark after its name and bars (d312): not written yet …, off ✗, missing ?
    const why = { blank: '…', off: MARK.wrong, missing: '?' } as const;
    return {
      partMarks: {
        names: marks.names.map((m) => ({ bar: m.bar - first, text: m.names.join(' · ') })).filter((m) => m.bar >= 0 && m.bar < count),
        tempos: marks.tempos.map((m) => ({ bar: m.bar - first, text: metronomeMarkText(m.bpm, m.beatQuarters) })).filter((m) => m.bar >= 0 && m.bar < count),
        folds: marks.folds
          .map((f) => ({ beforeBar: f.beforeBar - first, text: `${f.name} ${barsMark(f.startBar, f.endBar)} ${why[f.reason]}` }))
          .filter((f) => (section ? f.beforeBar > 0 && f.beforeBar < count : f.beforeBar >= 0 && f.beforeBar <= count)),
      },
    };
  }

  /**
   * The song map's parts (ft_1_36 rule 8) for a song played as one staff, or a group played as a section of it: only the
   * group's own parts then. None for a piece or a phrase; learning a whole song has it too (rule 15).
   */
  private prepareSongMap(played: { first: number; last: number } | undefined): void {
    // the whole song learned is played as a section of every bar
    const section = played?.first === 0 && played.last === this.fullChart.bars.length - 1 ? undefined : played;
    this.songMap = null;
    this.mapDrawn = null;
    this.mapBar = 0;
    const songs = contextOf(this).songs;
    const songId = songIdOfChart(this.fullChart.id);
    const song = songId === null ? undefined : songs.find(songId);
    const joined = song ? songs.joinedChart(song) : null;
    if (!song || !joined || joined.chart !== this.fullChart) return;
    const group = section ? joined.parts.find((p) => p.startBar === section.first && p.endBar === section.last && song.nodes.some(function has(n): boolean { return n.id === p.node ? n.kind === 'group' : n.kind === 'group' && n.nodes.some(has); })) : undefined;
    if (section && !group) return;
    const parts = songMapParts(songs.resolved(song).rows, group?.node ?? null);
    if (parts.length < 2) return;
    this.songMap = { parts, songBars: joined.songBars, first: section?.first ?? 0 };
  }

  /**
   * The song map over the paper (ft_1_36 rule 8): a block per part as wide as its bars, its name in it when it fits, a
   * blank paler with its dashed mark, a part that is off pale, a link with its curled arrow. A white bar under the blocks shows the page on
   * screen; the part being played is lit. A press on a block turns the staff to that part and flashes its name; it never
   * starts play.
   */
  private drawSongMap(staffView: StaffView, top: number): void {
    const map = this.songMap;
    if (!map) return;
    const blocks = songMapLayout(map.parts, this.px.width - 2 * MAP_SIDE, MAP_MIN);
    const buttons = new Map<string, PixelButton>();
    for (const b of blocks) {
      // a link's curled arrow only where it fits beside the name; a blank is hatched instead
      const kind = b.look === 'link' ? TOOL_ICONS.link : undefined;
      const mark = kind && b.w >= fits(b.name) + 2 * (kind.width + MAP_MARK_ROOM) ? kind : undefined;
      // the name only where it fits on one line; a narrower block keeps it for the pointer's bubble, never wrapped over the map
      const named = fits(b.name) <= b.w - 4;
      const button = this.button({
        x: MAP_SIDE + b.x + b.w / 2, y: top + 1 + MAP_BLOCK_ROWS / 2, width: Math.max(1, b.w - 1), height: MAP_BLOCK_ROWS, label: b.name, labelWidth: Math.max(1, b.w - 4),
        ...(named ? {} : { iconOnly: true, tooltip: b.name }), ...(mark && named ? { icon: mark } : {}), onClick: () => this.turnToPart(b),
      });
      if (b.look === 'off') button.setAlpha(MAP_OFF_FADE);
      else if (b.look === 'blank') button.setAlpha(MAP_BLANK_FADE);
      buttons.set(b.id, button);
      if (b.look === 'blank') {
        const w = Math.max(1, b.w - 1);
        this.root.add(new PixelImage(this, MAP_SIDE + b.x, top + 1, mapHatch(w, MAP_BLOCK_ROWS, Math.min(w, fits(b.name) + MAP_MARK_ROOM))).setName('songMapHatch'));
      }
    }
    this.mapDrawn = { top, blocks, buttons, frame: null };
    this.hearPages(staffView);
    this.frameMapPage(staffView, staffView.currentPage);
    this.lightMapPart(this.mapBar);
  }

  /** The frame over the song bars of the page on screen. */
  private frameMapPage(staffView: StaffView, page: number): void {
    const map = this.songMap;
    const drawn = this.mapDrawn;
    if (!map || !drawn) return;
    drawn.frame?.destroy();
    drawn.frame = null;
    const bars = staffView.scrolls ? staffView.barsShown() : staffView.barsOnPage(page);
    if (!bars) return;
    const first = map.songBars[bars.first + map.first];
    const last = map.songBars[bars.last + map.first];
    if (first === undefined || last === undefined) return;
    const x1 = Math.floor(songBarX(drawn.blocks, first));
    const x2 = Math.ceil(songBarX(drawn.blocks, last + 1));
    drawn.frame = new PixelImage(this, MAP_SIDE + x1, drawn.top + MAP_ROWS - MAP_PAGE_BAR, mapFrame(Math.max(3, x2 - x1), MAP_PAGE_BAR)).setName('songMapFrame');
    this.root.add(drawn.frame);
  }

  /** The part holding chart bar `bar` (of the staff) is lit; the others are not. */
  private lightMapPart(bar: number): void {
    const map = this.songMap;
    const drawn = this.mapDrawn;
    this.mapBar = bar;
    if (!map || !drawn) return;
    const songBar = map.songBars[bar + map.first];
    for (const b of drawn.blocks) drawn.buttons.get(b.id)?.setActive(songBar !== undefined && songBar >= b.startBar && songBar <= b.endBar);
  }

  /** A press on a block: the staff turns to the part's first bar (for a part left out, the bar after its fold) and its name flashes. */
  private turnToPart(block: MapBlock): void {
    const map = this.songMap;
    const staffView = this.playSession.staffView;
    if (!map || !staffView) return;
    const at = map.songBars.findIndex((songBar, i) => i >= map.first && songBar >= block.startBar);
    const bar = at < 0 ? map.songBars.length - 1 - map.first : at - map.first;
    if (staffView.pageOfBar(bar) === null) return;
    staffView.showBar(bar);
    staffView.flashPart(bar);
  }

  private leave(): void {
    // the learned moment waits for a key or a press: Esc and Back go on as a key does (ft_1_32 rule 5)
    if (this.learnedGoOn) {
      this.learnedGoOn();
      return;
    }
    // while a pass's score shows the scene is already "leaving" for the next pass; Back still ends the session then
    if (this.leaving && this.loopTimer === null) return;
    this.leaving = true;
    this.loopTimer?.remove();
    this.loopTimer = null;
    this.stopMetronome();
    // every save waited on below settles whatever it came to (`allSettled`), so Back never leaves a frozen screen
    // Back in the intro's play: to the room, where its stage is said again (ft_1_31.AC4)
    if (this.intro) {
      const stage = this.introSkipped ? 'skip' : afterPlay(this.intro.stage, this.introOver); // its last tick still showing: done
      void allSettled([this.barsSaved]).then(() => startScene(this, 'profile', { intro: stage }));
      return;
    }
    const checkup = this.checkup;
    if (checkup) {
      // Back during the check-up: to the room. A whole pass already played (its score showing) is heard there once its
      // bars are kept; before that the teacher still waits for the piece
      const pending = this.pendingPass;
      if (pending === null && this.lastResult === null) {
        const asked = checkup.wanderer ?? checkup.musician;
        if (asked) startScene(this, asked.scene, {});
        else startScene(this, 'profile');
        return;
      }
      void allSettled([pending, this.barsSaved]).then(() => this.heardBack(checkup));
      return;
    }
    const teacher = this.startData.teacher;
    if (teacher) {
      // a character's teaching: back to its scene once the run's bars and a whole run's pass are kept (ft_1_32.AC15)
      void allSettled([this.pendingPass, this.barsSaved]).then(() => this.backToTeacher(teacher));
      return;
    }
    if (this.learn || this.hearing) {
      // learning has no score screen: back to the pieces, or to the piece map it was opened from (ft_1_62 rule 7), once the
      // run's bars and a whole run's pass are kept
      const from = this.startData.learnFrom;
      void allSettled([this.pendingPass, this.barsSaved]).then(() => (from ? startScene(this, from) : this.backToLearnBook()));
      return;
    }
    if (this.startData.helper) {
      // a helper's ask: back to the room once the last play is kept (ft_1_55)
      void allSettled([this.helperSaved]).then(() => startScene(this, this.startData.helper?.scene ?? 'profile'));
      return;
    }
    if (this.startData.snippet) {
      // a snippet mission: back to the room it was opened from once the last lap is in the book (ft_Y_21)
      void allSettled([this.snippetSaved]).then(() => startScene(this, 'profile'));
      return;
    }
    if (!this.preview) {
      // the score screen (ft_1_12.AC4) once a key was played; nothing played: straight back to the piece list
      const summary = summarizeFreePlay(this.session, contextOf(this).audio.clock.nowMs());
      const pending = this.pendingPass;
      // a section gives no score screen either (core_03 rule 4), nor one hand alone (ft_0_15 rule 6): only a whole pass of
      // the piece played before it does
      const sectionOnly = (isSection(this.chart) || this.handNow !== undefined) && this.passes.length === 0 && this.lastResult === null;
      if ((!summary.played || sectionOnly) && !pending) {
        goBackFrom(this, this.startData.fromSong);
        return;
      }
      // a pass whose save threw is left out, and the score screen still comes
      void (pending ?? Promise.resolve(undefined)).catch(() => undefined).then((outcome) => {
        const passes = outcome ? [...this.passes, outcome] : this.passes;
        startScene(this, 'results', {
          chartId: this.fullChart.id, summary, outcome: mergeOutcomes(passes) ?? undefined, ...(this.lastResult ? { result: this.lastResult } : {}),
          ...(this.autoPlayed ? { auto: true } : {}),
          ...this.youngResults(),
          ...(this.faded.length > 0 && this.young ? { faded: { changes: this.faded, young: this.young } } : {}),
          ...(this.startData.fromSong ? { fromSong: this.startData.fromSong } : {}),
          ...(this.movedAway ? { moved: this.startData.moved } : {}),
        });
      });
      return;
    }
    else if (this.returnTo === 'editor') startScene(this, 'editor', {});
    else startScene(this, 'preview', {});
  }

  /** Every frame in Tempo mode: let the judge's clock run, start the metronome with the count-in, move the playhead. */
  override update(): void {
    this.keepLeadAlone();
    this.followKeyLightOffer();
    this.moveLane(contextOf(this).audio.clock.nowMs());
    if (this.listening) {
      const lit = this.listenAlong?.changed();
      if (lit !== undefined) {
        this.playSession.staffView?.setCursor(writtenNotes(this.playSession.play, lit)); // Kuula plays the play chart
        this.lightListened(lit);
        this.keepHeard(lit);
      }
      this.countDemo();
      if (this.endingPress?.over(contextOf(this).audio.clock.nowMs())) this.endHearing();
      return;
    }
    // the play waits (Kiur's door, the notes of the piano's keys), also for the frames before it is told to go on
    if (this.playWaits) return;
    // the teacher's keys: nothing awaited runs on, no clock judges a note missed (ft_1_26.AC13)
    if (this.teacherPlays) return;
    const context = contextOf(this);
    const now = context.audio.clock.nowMs();
    // up to this moment every key pressed has come (core_01.AC15): what ends a wait or a note goes by it, never by the picture's
    const keysUntil = context.audio.clock.keysUntilMs();
    // the keys pressed since the lap before was over are this lap's: its first note may come early (core_03.AC4). This is the
    // step the scene started in, so no later key has come before them
    for (const key of this.wrapKeys.splice(0)) this.guarded.hear(key);
    // keys held back by the key-bash guard go on to the judge once their wait is over (ft_1_15)
    this.guarded.release(keysUntil);
    // a key whose wait is over lights now, in Wait mode too (ft_Y_06 rule 12)
    if (!this.leaving) this.playSession.tickLights(this.studentClock(now));
    // a held key's hold bar fills as it is held (ft_1_60 rule 7): at the click's or the tempo's beat, else the student's pace
    if (!this.leaving) this.playSession.tickTouch(now, this.touchBeatMs);
    // a young player's stripe is painted along with the held key (ft_1_61 rule 16), the last note's too while the pass that ended still shows
    this.playSession.tickStripes(now, this.stripeBeatMs);
    // a note left waiting shows the colours it had lost again (ft_1_61 rule 17)
    if (!this.leaving && this.lightWait) this.playSession.tickColours(this.studentClock(now), helpBackSeconds(this.lightWait) * 1000);
    // a ring by the awaited note fills while a young player's light waits (ft_1_61 rule 6)
    if (!this.leaving) this.playSession.staffView?.setWaitRing(this.young && youngHelpOn(this.young, 'ring') ? this.playSession.lightWaitFraction(this.studentClock(now)) : null);
    const transport = this.transport;
    if (!transport || this.leaving) return;
    // a clock-driven judge never runs past a key that still waits in the guard either, so it is judged at its own time
    this.playSession.advance(this.guarded.judgeClock(keysUntil));
    if (!transport.started || this.leaving) return;
    if (this.playSession.staffView?.startShown != null) this.markSection(); // the count is on: its sign goes
    this.countInGrace.update(transport, context.audio.piano, now); // the first note's grace takes the count-in's last beat
    this.keepTime(transport, now);
    const beat = transport.countIn(now);
    if (beat !== null && beat.beat !== this.lastBeat) {
      this.lastBeat = beat.beat;
      this.counting = true;
      // the count over the first note on the staff, not in the bubble (d312): 1 2 3 4 | 1 2 3 before a pick-up
      this.playSession.breatheCursor(false);
      this.playSession.staffView?.setCountIn(beat.inBar + 1);
    } else if (beat === null && this.counting) {
      this.counting = false;
      this.playSession.staffView?.setCountIn(null);
    }
    this.playSession.movePlayhead(now);
  }

  /** What the student hears the time from while the clock runs: the click, or the song's band after a counted bar (ft_1_81 rule 16). */
  private keepTime(transport: Transport, now: number): void {
    // a fermata stops the click, and the student's next note brings it back (core_09.AC113)
    const again = this.afterHold.update(transport, now);
    if (again && this.metronomeOn && this.clickOn && !(this.learn instanceof PerformanceSession)) contextOf(this).audio.metronome.start(again);
    // the band comes in with the first bar, or at once where the student switches it on while playing
    if (this.bandOn && !this.bandLaid) this.bandUnder(transport);
    if (this.metronomeOn || !(this.clickOn || (this.bandOn && transport.countIn(now)))) return;
    // Performance's click counts the run in and then is silent (ft_1_67 rule 3), as it is before the band
    const countInOnly = this.learn instanceof PerformanceSession || !this.clickOn;
    // a piece started by its first note began at that press, a moment ago: the click joins on the next beat (core_01.AC10)
    const plan = transport.countInBars === 0 ? transport.metronomeFrom(now) : transport.metronome(countInOnly ? { countInOnly } : {});
    if (!plan) return;
    contextOf(this).audio.metronome.start(plan);
    this.metronomeOn = true;
  }

  /** Whether the song's band can play under this play: free practice of a piece with a backing; not into a microphone, which would hear it as keys, nor under chords of the student's own, which it does not have. */
  private get bandOffered(): boolean {
    if (this.locked || this.preview || this.startData.snippet || this.startData.helper) return false;
    return (contextOf(this).microphone?.state() ?? 'off') === 'off' && (this.musicians !== null || (this.backingOffered && !this.ownLeft && !this.movedAway));
  }

  private get backingOffered(): boolean {
    return hasBacking(this.fullChart) && backingOn(contextOf(this).profiles.learnSettings);
  }

  /** Whether the song's chord names can stand over the staff (rule 19): free practice of a piece with a backing that does not print its own (core_09.AC104). */
  private get chordLineOffered(): boolean {
    return !this.locked && !this.preview && !this.startData.snippet && this.backingOffered && !this.fullChart.directions?.some(isChordSymbol);
  }

  /** The chord names of the song by the ticks of what is on the staff, which begins with bar `first`; a guess with its "?" as on the backing's screen. */
  private chordLine(first: number): NamedChord[] {
    const { profiles } = contextOf(this);
    if (profiles.staffSettings.chords !== true || !this.chordLineOffered) return [];
    const own = this.musicians || this.ownLeft ? bandOf(this.startData.fromSong)?.chords : undefined;
    if (own) return ownChordNames(this.song, own, profiles.noteNaming).map(({ tick, name }) => ({ tick: tick - this.song.bars[first]!.startTick, name }));
    const { song, keptBacking: kept } = this;
    if (this.songChords?.song !== song || this.songChords.kept !== kept) this.songChords = { song, kept, read: songChords(song, kept) };
    const { read } = this.songChords;
    const from = song.bars[first]!.startTick;
    return read?.chords.map(({ tick, chord, sure }) => ({ tick: tick - from, name: `${chordText(read.key, chord, profiles.noteNaming)}${sure ? '' : '?'}` })) ?? [];
  }
  /** The song's chords as last read, for every staff drawn again. */
  private songChords: { song: Chart; kept: BackingTrack | null; read: ReturnType<typeof songChords> } | null = null;

  private get bandOn(): boolean {
    return (this.musicians ? !bandOf(this.startData.fromSong)?.out : this.startData.band === true) && this.bandOffered;
  }

  /** Who plays under the student from now on: the song's band for this visit, the student's own for as long as they come from its page. */
  private setBand(on: boolean): void {
    const own = this.musicians && bandOf(this.startData.fromSong);
    if (own) this.startData.fromSong = { ...withoutOut(own), ...(on ? {} : { out: 'sent' as const }) };
    else this.startData.band = on;
  }

  /** The musicians on the other parts of the tune, when it is played with the student's band (ft_1_83, slice 2); null for any other piece, and with nobody on them. */
  private get musicians(): readonly PartTaken[] | null {
    const band = bandOf(this.startData.fromSong), parts = band ? partsTaken(this, band.bandTune, band.seats, undefined, band.chords) : [];
    return parts.length > 0 ? parts : null;
  }

  /** Those of them who play in this round of the tune (ft_1_83 rule 7, step 2); all of them where only some bars are practiced. */
  private get musiciansNow(): readonly PartTaken[] {
    const band = bandOf(this.startData.fromSong);
    if (!band?.rests || this.startData.section) return this.musicians ?? [];
    return partsTaken(this, band.bandTune, seatsInRound(band.seats, band.rests, this.startData.lap ?? 0), undefined, band.chords);
  }

  /** The round played, of how many ("↻2/3"), while the student's band plays the whole tune and somebody rests in a round; null else. */
  private get roundMark(): string | null {
    const band = this.bandOn && !this.startData.section ? bandOf(this.startData.fromSong) : null, rounds = band ? roundsOf(band.seats, band.rests ?? {}) : 1;
    return rounds > 1 ? `${MARK.lap}${countMark((this.startData.lap ?? 0) % rounds + 1, rounds)}` : null;
  }

  private get keptBacking(): BackingTrack | null {
    return trackAt(contextOf(this).profiles.backings, { song: this.fullChart.id });
  }

  private fetchBand(): void {
    if (!this.bandOn) return;
    const { audio, profiles } = contextOf(this), { musicians } = this;
    audio.band.setVolume(bandGain(profiles.backings));
    if (musicians) void loadMusicians(musicians, audio);
    else loadBand(this.keptBacking, audio);
  }

  /** The band's loudness on one button beside its switch: a press takes the next of its five steps and begins again after the loudest, the wheel turns it both ways. */
  private volumeItem(): MenuItem {
    const { audio, profiles } = contextOf(this);
    const take = (level: BandLevel | null) => {
      if (level === null) return undefined;
      const book = { ...profiles.backings, level };
      audio.band.setVolume(bandGain(book));
      return this.watchSave('backing', profiles.saveBackings(book)).then(() => this.redraw());
    };
    const level = levelOf(profiles.backings), label = t('practice.bandVolume', { level, most: BAND_LEVELS.length });
    return { label, icon: TOOL_ICONS[`volume${level}`], stay: true, tooltip: label, onPick: () => take(levelBeside(profiles.backings, 1) ?? BAND_LEVELS[0]), wheel: (way) => take(levelBeside(profiles.backings, way)) };
  }

  private bandUnder(transport: Transport): void {
    const { musicians, percent } = this, { audio } = contextOf(this), { section } = this.startData, loops = section !== undefined || this.handNow !== undefined;
    const session = this.playSession, lead = this.leads ? { at: () => session.lead, ticks: session.steps } : undefined;
    this.band = musicians ? playTogether({ parts: this.musiciansNow, section, percent, loops, lead }, transport, audio, this.band) : playUnder({
      piece: this.song, kept: this.keptBacking, swaps: this.swapsParts, play: this.playSession.play, firstBar: section?.first ?? 0,
      hand: this.playsPartner ? 'LH' : this.handNow, percent, loops,
    }, transport, audio, this.band);
    this.bandLaid = true;
  }

  /**
   * The band's switch. A band keeps time and waits for nobody, so where the student's own mode waits, the piece starts over in
   * Tempo mode with it and in their mode without it (`AX-3 provisional`); in Tempo mode it joins on the spot, and takes the
   * click's place, or gives it back.
   */
  private toggleBand(): void {
    if (this.leaving) return;
    // the band is the partner of the turns: without it there are none
    if (this.startData.turns) {
      this.startData.turns = { ...this.startData.turns, alone: true };
      this.toggleTurns();
      return;
    }
    const on = !this.bandOn;
    this.setBand(on);
    const own = contextOf(this).profiles.playSettings;
    if (own.mode !== 'tempo' || followsPlayer(own) || bandOf(this.startData.fromSong)?.leads) {
      this.stopMetronome();
      this.loopTimer?.remove();
      restartScene(this, { ...this.startData, ...this.carry(), click: undefined, clickOffset: 0, lap: 0, lapStreak: NO_LAPS });
      return;
    }
    // while the bar is counted in, the play starts over, so the count is whole
    if (this.transport?.countIn(contextOf(this).audio.clock.nowMs())) {
      this.stopMetronome();
      restartScene(this, { ...this.startData, ...this.carry(), click: undefined, reset: true });
      return;
    }
    if (on) this.fetchBand();
    else this.stopBand();
    if (this.clickOn === on) this.toggleClick();
    else this.redraw();
  }

  private stopMetronome(): void {
    this.stopBand();
    this.stopClick();
  }

  private stopBand(): void {
    this.band?.stop();
    this.band = null;
    this.bandLaid = false;
  }

  private stopClick(): void {
    this.heardBeat = null;
    if (!this.metronomeOn) return;
    this.metronomeOn = false;
    (contextOf(this)).audio.metronome.stop();
  }

  /** Makes the piece on the stand the piece in hand (ft_1_62 rule 1). */
  private holdPiece(): void {
    const { profiles } = contextOf(this);
    this.holdsWithNote = false;
    void this.watchSave(`profile:${profiles.profile.id}`, profiles.holdPiece(this.fullChart.id));
  }

  private onJudged(event: NoteJudged, state: PlayState): void {
    if (this.autoPlaying()) this.autoSinceLogged = this.autoPlayed = true;
    if (this.holdsWithNote) this.holdPiece();
    if (this.leads) this.band?.beat();
    if (!this.preview) this.session = recordFreePlayNote(this.session, event, contextOf(this).audio.clock.nowMs());
    if (event.verdict === 'correct') {
      this.onsets.push({ tick: this.playSession.chart.notes[event.noteIndex]!.tick, ms: event.timeMs, ...(this.wasAway ? backFromAway : {}) });
      this.wasAway = false;
    }
    this.shimmer(event, state);
    this.playSession.feedback(event, state);
    this.lightMapPart(event.bar);
  }

  /** A young player's note right at first try sounds its shimmer (ft_1_61 rule 11), by the teacher's switch; a chord sounds one. */
  private shimmer(event: NoteJudged, state: PlayState): void {
    if (!this.young || this.preview || event.verdict !== 'correct' || !youngFeedbackOf(this.young).shimmer || !shinesOnStaff(event.verdict, event.noteIndex, state.retried)) return;
    const now = performance.now();
    if (!shimmerDue(this.shimmerAtMs, now)) return;
    this.shimmerAtMs = now;
    contextOf(this).soundEffects?.playNotes(EFFECTS[SHIMMER], 0, true);
  }

  /** A lap of a missed note's loop or of Pulse's hardest bars is played (ft_1_32 rule 24, ft_1_64 rule 19): it earns nothing and is no play of its bars; the loop keeps one record when it ends. */
  private get looping(): boolean {
    return this.learn?.run.kind === 'loop';
  }

  /** Log the bars the judge has just finished (core_10); a failed save is reported, never shown to the student. */
  private recordBars(events: readonly JudgeEvent[]): void {
    // a lap's landing note is not a play of its bar (ft_1_35 rule 6): the log keeps the lap's own bars
    const learn = this.learn;
    const past = learn instanceof LapSession ? learn.tempoRun.lastBar : Number.POSITIVE_INFINITY;
    // a missed note's loop is no play of its bars at all (ft_1_32 rule 24)
    const plays = this.looping ? [] : this.markAuto((this.barRecorder?.push(events) ?? []).filter((p) => p.bar <= past));
    if (plays.length === 0) return;
    this.playBars.push(...plays);
    this.nowPlaying?.bars(plays);
    if (learn instanceof PerformanceSession) this.heldBars.push(...plays);
    else this.saveBars(plays);
  }

  private saveBars(plays: readonly BarPlay[]): void {
    if (plays.length > 0) this.barsSaved = contextOf(this).profiles.recordBarPlays(plays).catch((error: unknown) => console.error('recordBarPlays failed', error));
  }

  /**
   * A Performance run is over and its outcome known (ft_1_67 rule 14): its notes on the staff, its bars in the log, its notes in
   * the practice record and its result, returned, are those of the run as judged again, when it was.
   */
  private settleRun(learn: PerformanceSession, live: PieceResult): PieceResult {
    const { settled } = learn;
    this.playSession.settle(settled);
    const heard = this.heldBars;
    this.heldBars = [];
    const plays = settled && this.barRecorder ? this.barRecorder.settled(settled.events, heard) : heard;
    this.playBars = [...plays];
    this.saveBars(plays);
    return learn.resultOf(live);
  }

  /** Whether the power user's auto-player is playing now (ft_1_57). */
  private autoPlaying(): boolean {
    return (contextOf(this).autoPlay?.grade() ?? null) !== null;
  }

  /** Bars logged while the auto-player played carry its mark (ft_1_57 rule 2); a missed note in Tempo mode counts too. */
  private markAuto(plays: BarPlay[]): BarPlay[] {
    if (plays.length === 0) return plays;
    const auto = this.autoSinceLogged || this.autoPlaying();
    this.autoSinceLogged = false;
    if (auto) this.autoPlayed = true;
    return auto ? plays.map((p) => ({ ...p, auto: true as const })) : plays;
  }

  /**
   * A play that reached its end, whole piece or section, learning run or not, is evidence for the topics of its bars (core_14.AC3):
   * nothing shows. `AX-3 provisional:` a play with note names shown, or with no note right, writes none; a run stopped by a
   * wrong key writes none (as a lesson step left halfway).
   */
  private keepPlayEvidence(result: PieceResult): void {
    // one hand alone read half of each bar: no evidence (ft_0_15 rule 6)
    if (this.preview || this.looping || !playedToTheEnd(result) || result.hints.noteNames > 0 || this.handNow !== undefined || this.notAsWritten) return;
    const bars = this.playBars;
    this.playBars = [];
    void contextOf(this).profiles.addPlayEvidence(this.fullChart, bars).catch((error: unknown) => console.error('addPlayEvidence failed', error));
  }

  /** Keeps the judge's events where a play from here may be the student's first sight of the piece (`startsFirstSight`, ft_1_49 rule 9). */
  private watchFirstSight(): void {
    const { profiles, pieces } = contextOf(this);
    const id = this.fullChart.id;
    const may = startsFirstSight({
      // a pass picked up after the settings goes on as what it was: its own bars are in the save by now
      unseen: this.playSession.resumed ? this.resume?.firstSight === true : profiles.isUnseen(id),
      inBook: pieces.find(id) !== undefined && !this.preview && !this.ownLeft && !this.movedAway,
      asGiven: this.learn !== null || this.intro !== null,
      section: isSection(this.chart),
      hand: this.handNow,
    });
    this.sightEvents = may ? [] : null;
  }

  /** Whether the pass so far may still be a first sight: what helped it is not known to the pass picked up after the settings. */
  private unhelpedSight(): boolean {
    const events = this.sightEvents;
    const noteNames = events?.filter((e) => e.type === 'NoteJudged' && e.hints.noteNames).length ?? 0;
    return events !== null && endsFirstSight({ whole: true, autoPlayed: this.autoPlayed, young: Boolean(this.young), noteNames, keyLight: this.playSession.keyWasLit });
  }

  /** The piece was played to the student (Listen, the teacher's hat): from now on no first sight of it (ft_1_49 rule 9). */
  private heardPiece(): void {
    this.sightEvents = null;
    void contextOf(this).profiles.markHeard(this.fullChart.id).catch((error: unknown) => console.error('markHeard failed', error));
  }

  /** A play that was the first sight of the piece, kept in the log (ft_1_49 rule 9); null for any other play. */
  private keepFirstSight(result: PieceResult): PieceSight | null {
    const events = this.sightEvents;
    this.sightEvents = null;
    if (!events || !endsFirstSight({ whole: playedToTheEnd(result), autoPlayed: this.autoPlayed, young: Boolean(this.young), noteNames: result.hints.noteNames, keyLight: this.playSession.keyWasLit })) return null;
    const strict = this.transport !== null && !followsPlayer(this.playSettings()) && this.missedBars === null;
    const at = new Date();
    const record = pieceSight({ at, day: localDay(at), tempoPercent: this.percent, chart: this.playSession.chart, result, strict: strict ? events : null });
    void contextOf(this).profiles.keepPieceSight(record).catch((error: unknown) => console.error('keepPieceSight failed', error));
    return record;
  }

  /** Learning (ft_1_32): the first wrong key ends a run that may have none (`slipsAllowed`) at once. */
  private watchLearnRun(events: readonly JudgeEvent[]): void {
    const learn = this.learn;
    if (!learn || this.leaving || this.listening || this.atDoor) return;
    // the new layer's sign makes way for the first key (ft_1_64 rule 17)
    if (events.some((e) => e.type === 'NoteJudged')) this.playSession.endArrival();
    // the uneven bars of the run before stay until this run's first key (ft_1_64 rule 12)
    if (this.carriedUneven.length > 0 && events.some((e) => e.type === 'NoteJudged')) {
      this.carriedUneven = [];
      this.playSession.setUnevenBars([], []);
    }
    // and the sign of why it is asked again, until the first right key (ft_1_32 rule 22)
    if (this.carriedAgain && events.some((e) => e.type === 'NoteJudged' && e.verdict === 'correct')) {
      this.carriedAgain = null;
      this.markSection();
    }
    // and the numbers of the Performance run before (ft_1_67 rule 7)
    if (this.carriedNumbers && events.some((e) => e.type === 'NoteJudged')) {
      this.carriedNumbers = null;
      this.redraw();
    }
    const verdict = learn.push(events, this.playSession.chart);
    this.showLiveTempo();
    if (learn instanceof LapSession && events.some((e) => e.type === 'NoteJudged')) this.endTempoCount();
    if (learn instanceof AutotrainSession && learn.stop) this.stopTempoRun(learn);
    else if (verdict.state === 'stopped') this.stopLearnRun(verdict.wrong);
    else if (verdict.state === 'rushed') this.stopRushedRun();
    else {
      this.markPace();
      this.followPaceClick();
    }
  }

  /**
   * A learning run sped up beyond the piece's baseline tempo (the rushing stop, ft_1_32.AC11): it stops, and the same step
   * starts again. Nothing was played wrong, so no bar is logged with a miss; it counts as a run asked again.
   */
  private stopRushedRun(): void {
    const learn = this.learn!;
    this.leaving = true;
    this.stopMetronome();
    this.playSession.stop();
    void this.watchSave(`learn:${learn.piece.id}`, learn.finish('unsteady'));
    this.againAfter();
  }

  /**
   * A wrong key ended a learning run (ft_1_32.AC6): the judge stops, the wrong key stays on the staff (where it sits says
   * the mistake), the bar is logged with its miss (for the markers), and the same step starts again.
   */
  private stopLearnRun(wrong: WrongNoteJudged): void {
    const learn = this.learn!;
    this.leaving = true;
    this.stopMetronome();
    this.playSession.stop();
    const stopped = this.looping ? null : this.barRecorder?.stop(wrong);
    const play = stopped ? this.markAuto([stopped])[0] : undefined;
    if (play) this.saveBars([play]);
    const run = learn.run; // the run that ended, before its end moves the progress on
    void this.watchSave(`learn:${learn.piece.id}`, learn.finish('stopped'));
    this.againAfter(run);
  }

  /**
   * A stopped learning run: after a moment the same step starts again, with nothing said; a wrong key that ended `stopped`
   * (on the staff by then) is carried, to stay until the next run's first key.
   */
  private againAfter(stopped?: LearnRun): void {
    const learn = this.learn;
    this.learnAgain = () => {
      this.learnAgain = null;
      const key = this.playSession.wrongKey;
      const learnWrong = stopped && key ? { learnWrong: { key, firstBar: stopped.firstBar, lastBar: stopped.lastBar, ...(stopped.loop ? { loop: stopped.loop.tick } : {}) } } : {};
      restartScene(this, { ...this.startData, ...this.carry(), learnNext: true, ...learnWrong, ...signOf(learn) });
    };
    this.loopTimer = this.time.delayedCall(LEARN_STOP_MS, () => {
      this.loopTimer = null;
      if (this.scene.isActive()) this.learnAgain?.();
    });
  }

  /**
   * A learning run reached its end with its notes right enough (ft_1_32.AC2): it counts unless note names were shown, or it was a
   * measured run (a confirmation play, the whole piece) whose pace was uneven, which Kiur asks again, slower (AC7). A
   * measured run of the whole piece is also a pass of the piece, saved as one (XP as before). The new prize note says how it
   * went, with no words; then the next run starts, or once the piece is learned the clef grows and waits for a key.
   */
  private finishLearnRun(live: PieceResult): void {
    const learn = this.learn!;
    if (learn instanceof PerformanceSession) {
      learn.presses = this.playSession.runPresses;
      learn.keys = this.playSession.runKeys;
    }
    if (learn instanceof TouchSession) learn.notes = this.playSession.playedTouches();
    const { outcome, bpm } = learn.outcomeOf(this.playSession.chart, live.hints.noteNames > 0);
    const result = learn instanceof PerformanceSession ? this.settleRun(learn, live) : live;
    this.keepPlayEvidence(result);
    this.stopMetronome();
    // a pass of the piece only when the run counts (a play to the end with wrong keys counts, d300): one asked again does not
    if (learn.wholePiece && ['perfect', 'slipped', 'flawed'].includes(outcome) && !this.intro) {
      // the run's chart is a slice of every bar (its id names the bars): the pass is the piece's own
      const pass = { ...result, chartId: this.fullChart.id };
      this.session = recordFreePlayRound(this.session, pass);
      this.pendingPass = contextOf(this).profiles.completePiece(pass, { mode: learn instanceof PerformanceSession ? 'tempo' : 'wait', tempoPercent: this.percent }, 'none', playMeasure(this.playSession.chart, this.onsets), this.playSession.chart)
        .catch((error: unknown) => { console.error('completePiece failed', error); return undefined; });
    }
    // a key lit inside a fix lap keeps the lap from counting (ft_1_35 rule 7)
    if (learn instanceof LapSession) learn.lit = this.playSession.keyLightUse !== 'none';
    const playsBefore = this.introPlays?.done ?? 0;
    const saved = this.watchSave(`learn:${learn.piece.id}`, learn.finish(outcome, bpm));
    // a Pulse or Tempo run marks its uneven bars until the next run starts (ft_1_64 rule 12, ft_1_35 rule 15)
    if (onPulseClock(learn)) this.playSession.setUnevenBars(learn.unevenBars, learn.wrongKeyBars);
    const clefBefore = this.playSession.prizesShown.find((p) => p.role === 'piece')?.medal ?? null;
    const markBefore = this.playSession.tempoPrizesShown?.mark;
    if (learn instanceof TouchSession && learn.result) this.sayTouchRun(learn, learn.result);
    this.redraw(); // the new note shows at once
    this.ringPlay(playsBefore);
    // a part secured pays once (ft_0_10.AC16): the XP stands in the bubble, as after a trainer's answer, until the next run
    if (learn instanceof LearnSession && learn.earned > 0 && !this.intro) this.playSession.say(t('results.xp', { xp: learn.earned }), LEARN_NEXT_MS, true);
    this.relift = () => this.liftPrize(learn, clefBefore, markBefore);
    this.relift();
    // the Touch quest's hold bars stay as long as a pass's score, to be looked over
    this.loopTimer = this.time.delayedCall(learn instanceof TouchSession ? PASS_SCORE_MS : LEARN_NEXT_MS, () => {
      this.loopTimer = null;
      void allSettled([this.pendingPass, this.barsSaved, saved]).then(() => {
        if (!this.scene.isActive() || this.loopTimer !== null) return;
        this.pendingPass = null;
        if (!learn.learned) {
          const uneven = onPulseClock(learn) && learn.unevenBars.length > 0 ? { pulseUneven: learn.unevenBars } : {};
          const numbers = learn instanceof PerformanceSession && learn.shownNumbers ? { performanceShown: learn.shownNumbers } : {};
          // a walk's next lap one step faster carries the ramp's ▲ (ft_1_35 rule 15)
          const ramp = learn instanceof LapSession && learn.rampsUp ? { rampedUp: true as const } : {};
          const grind = learn instanceof GrindSession ? { grind: learn.next } : {};
          const next = this.layerAfter(learn);
          const names = { pulseNamesOff: learn instanceof PulseSession && learn.hidesNamesNext ? true as const : undefined };
          // over to the other layer (ft_1_64 rule 17): its run is a new one, with no bars marked from the run that ended
          if (next) restartScene(this, { ...this.startData, ...this.carry(), learnNext: true, ...names, layerChanged: learn instanceof PulseSession && learn.gaveWay ? 'gaveWay' : true, lastKeyMs: this.lastKeyMs, layer: next === 'pulse' ? next : undefined });
          else restartScene(this, { ...this.startData, ...this.carry(), learnNext: true, ...names, ...uneven, ...ramp, ...numbers, ...grind, ...signOf(learn, outcome) });
          return;
        }
        // learned (ft_1_32 rule 5): the whole note and the clef stay until the student plays a key or presses
        this.playingOn = new PlayingOn(this.lastKeyMs);
        this.learnedGoOn = () => {
          this.learnedGoOn = null;
          this.afterLearned();
        };
        this.playSession.showGoOn();
      });
    });
  }

  /** A play of the intro's lesson that counts is heard as its number (ft_1_31 rule 8): as many rising notes as plays done. */
  private ringPlay(before: number): void {
    const plays = this.introPlays, ring = plays && ringOf(before, plays);
    if (ring) contextOf(this).soundEffects?.playNotes(ring, 0, true);
  }

  /** A lap of the intro's practice is over: its tick shows and sounds, then the next lap, or the room's next stage (ft_1_31.AC4). */
  private endIntroLap(intro: NonNullable<PracticeData['intro']>, lap: number): void {
    const before = this.introPlays?.done ?? 0;
    this.lapsDone = 1;
    this.stopMetronome();
    this.redraw();
    this.ringPlay(before);
    this.loopTimer = this.time.delayedCall(LEARN_NEXT_MS, () => {
      this.loopTimer = null;
      void allSettled([this.barsSaved]).then(() => {
        if (!this.scene.isActive()) return;
        if (lap >= intro.passes) startScene(this, 'profile', { intro: afterPlay(intro.stage, true) });
        else restartScene(this, { ...this.startData, ...this.carry(), lap });
      });
    });
  }

  /**
   * The other layer the sitting goes on in after a run of `learn`, Notes and Pulse in turn chunk by chunk (ft_1_64 rule 17), or
   * null to stay.
   */
  private layerAfter(learn: LearnLayerSession): 'notes' | 'pulse' | null {
    if (learn instanceof LearnSession) return learn.nextLayer === 'pulse' ? 'pulse' : null;
    return learn instanceof PulseSession && learn.nextLayer === 'notes' ? 'notes' : null;
  }

  /** The stage's prize a run won lifts off the column and grows, on its way to the book as `clefFlight` once the student goes on. */
  private liftPrize(learn: LearnLayerSession, clefBefore: Medal | null, markBefore: { won: boolean; medal: Medal | null } | undefined): void {
    // learned: the clef lifts off the column and grows, on its way to the book (ft_1_32.AC22)
    // won Pulse: the piece's time signature lifts, grows and flies into the book the same way (ft_1_64 rule 9)
    if (learn.learned && !this.intro && learn instanceof PulseSession) {
      const from = this.playSession.liftSignature();
      const glyph = this.playSession.pulsePrizesShown.find((p) => p.kind === 'signature');
      this.clefFlight = from && glyph?.medal ? { chartId: this.fullChart.id, before: null, after: glyph.medal, from, signature: { num: glyph.num ?? 4, den: glyph.den ?? 4 } } : null;
    }
    // a counted final pass: the metronome mark lifts, grows and flies into the book the same way (ft_1_35 rule 13); a plateau
    // and a mark won with no medal go straight back
    else if (learn instanceof AutotrainSession) {
      if (learn.counted && !this.intro) this.clefFlight = this.playSession.tempoPrizeWon(this.fullChart.id, markBefore?.won ? markBefore.medal : null);
    }
    // a run that won or raised Performance's medal: the final barline lifts, grows and flies into the book (ft_1_67 rule 8)
    else if (learn instanceof PerformanceSession) {
      if (learn.learned && !this.intro) this.clefFlight = this.playSession.performancePrizeWon(this.fullChart.id, learn.barlineBefore);
    } else if (learn instanceof LearnSession && learn.learned && !this.intro) {
      const from = this.playSession.liftClef();
      const after = this.playSession.prizesShown.find((p) => p.role === 'piece')?.medal ?? null;
      this.clefFlight = from && after ? { chartId: this.fullChart.id, before: clefBefore, after, from } : null;
    }
  }

  /**
   * Where a learned piece goes on: the book, where its clef drops onto its card (ft_1_32.AC22), then a character's piece
   * back to the character, who has taught it (ft_1_32.AC15), and a piece Kiur was asked to teach back to the room, where
   * Kiur waits with his questions (rule 15); a piece learned at the piano stays in the book. With no clef shown, straight there
   * (a piece learned at the piano opens for practice).
   */
  private afterLearned(): void {
    // the intro's lesson is learned: on to the room's next stage, practise (ft_1_31.AC8)
    if (this.intro) {
      startScene(this, 'profile', { intro: afterPlay('learn', true) });
      return;
    }
    // a part of a tune of the student's band has no card in the book: back to the band, where its ✓ now stands
    if (bandOf(this.startData.fromSong)) {
      goBackFrom(this, this.startData.fromSong);
      return;
    }
    // a number of an old teaching book: back to its page, where its medal now stands (ft_1_59)
    if (originalOf(this.startData.fromSong)) {
      goBackFrom(this, this.startData.fromSong);
      return;
    }
    // a number of an old book has no card to drop its clef onto: learned from the map, the room or a place on Keri it goes back
    // there, as any piece in hand (ft_1_62 rule 7); from anywhere else to its page
    const shelved = this.startData.teacher || this.startData.learnFrom || placeOf(this.startData.fromSong) ? undefined : contextOf(this).pieces.shelvedAt(this.fullChart.id);
    if (shelved && this.startData.learn === true) {
      startScene(this, 'originalBook', shelved);
      return;
    }
    // a song's piece, or the song: back to its page in Kiur's book, where its clef now stands and what comes next is lit (ft_1_36 rule 15)
    const song = this.startData.fromSong;
    if (this.startData.learn === true && typeof song === 'object' && 'songId' in song) {
      goBackFrom(this, song);
      return;
    }
    const teacher = this.startData.teacher, place = placeOf(this.startData.fromSong);
    // the book opens and the clef drops onto the piece's card (ft_1_32.AC22); then on to the character, the place on Keri it was opened in, or the room
    const then = teacher ? teacher.scene : place ? place.place : this.startData.learn === true ? this.startData.learnFrom ?? 'profile' as const : null;
    // a musician's part has no card in the book to drop the clef onto
    if (this.clefFlight && !teacher?.musician && !contextOf(this).pieces.shelvedAt(this.fullChart.id)) startScene(this, 'menu', { clefFlight: { ...this.clefFlight, ...(then ? { then } : {}), ...(teacher?.character ? { taught: teacher.character } : {}) } });
    else if (teacher) this.backToTeacher(teacher, true);
    else if (place) goBackFrom(this, place);
    else if (this.startData.learn === true) startScene(this, this.startData.learnFrom ?? 'profile', {});
    else restartScene(this, { ...this.startData, ...this.carry(), learnNext: true });
  }

  /** To the character's place on Keri; `learned`: its tune is, and it speaks of that. */
  private backToTeacher({ scene, character, musician }: NonNullable<PracticeData['teacher']>, learned = false): void {
    startScene(this, scene, character === undefined ? {} : musician ? { band: { character } } : learned ? { taught: character } : {});
  }

  /** With the following clock a pass counts at the pace really played (core_01.AC14), else at the tempo chosen. */
  private pacePlayed(): { percentPlayed: number; saved: { tempoPercent: number; pacePercent?: number } } {
    const tempoPercent = this.percent;
    const pace = this.transport && followsPlayer(this.playSettings()) ? followedPercent(this.playSession.chart, this.onsets, tempoPercent, this.followRules.band) : null;
    return pace === null ? { percentPlayed: tempoPercent, saved: { tempoPercent } } : { percentPlayed: pace, saved: { tempoPercent, pacePercent: pace } };
  }

  /** Where the next lap goes on: on the beat, at the student's own pace where the band follows it. */
  private wrapOn(): NonNullable<PracticeData['wrap']> {
    const { transport } = this;
    return { atMs: nextLapStartMs(contextOf(this).audio.clock.nowMs(), transport?.endMs ?? null), ...(this.leads && transport ? { rate: transport.rate } : {}), keys: this.playSession.controller.keysAfterEnd };
  }

  private onCompleted(result: PieceResult): void {
    if (this.leaving) return;
    this.leaving = true;
    if (this.learn) {
      this.finishLearnRun(result);
      return;
    }
    this.keepPlayEvidence(result);
    const lap = (this.startData.lap ?? 0) + 1;
    if (this.intro) {
      this.endIntroLap(this.intro, lap);
      return;
    }
    if (isSection(this.chart) || this.handNow !== undefined) {
      // A section is practice, not the piece: no XP and no score, also when it holds the last bar (ft_1_12.AC3); it wraps
      // over to its first bar at once, on the beat, and the click keeps ticking. One hand alone is practice too
      // (ft_0_15 rule 6): only both hands play the piece. `AX-3 provisional:` no XP or score for one hand
      // `keys` goes on filling until the scene has started again: the keys pressed meanwhile are the next lap's
      const wrap = this.wrapOn();
      this.wrapping = true;
      const base = this.chart.tempoMap[0]!.bpm;
      const clean = cleanLap(result);
      const mission = this.startData.snippet;
      const progress = mission ? snippetAfterLap(mission.snippet, mission.progress, clean) : null;
      if (mission) {
        // the lap is written to the book; Back waits for it, so the room shows the lap just played (ft_Y_21.AC6)
        this.snippetSaved = contextOf(this).teacher.home.change((b) => snippetLap(b, mission.list, mission.errand, clean))
          .catch((error: unknown) => console.error('snippetLap failed', error));
      }
      const asked = this.startData.helper;
      const made = asked ? asked.clean + (clean ? 1 : 0) : 0;
      if (asked) {
        // the play is kept at once and never taken back (ft_1_55.AC2); the last one ends the visit, Back waits for the save
        const profiles = contextOf(this).profiles;
        const player = profiles.profile.id;
        this.helperSaved = profiles.curriculumOf(player)
          .then((c) => (c === null ? false : profiles.saveCurriculum(player, helperPlay(c, asked.id, clean, asked.plays))))
          .catch((error: unknown) => console.error('helperPlay failed', error));
        if (made >= asked.plays) {
          this.stopMetronome();
          void this.helperSaved.then(() => { if (this.scene.isActive()) startScene(this, asked.scene ?? 'profile'); });
          return;
        }
      }
      const ramp = mission && progress
        ? { percent: snippetPractice(mission.snippet, progress, base).percent, laps: 0 }
        : this.startData.section ? rampAfterLap(this.startData.ramp ?? DEFAULT_RAMP, base, this.percent, this.startData.rampLaps ?? 0, clean)
        : { percent: this.percent, laps: 0 };
      const log = this.startData.sectionLog ?? { laps: 0, clean: 0, fromBpm: this.bpmNow };
      const sectionLog = { ...log, laps: log.laps + 1, clean: log.clean + (clean ? 1 : 0) };
      restartScene(this, {
        ...this.startData, ...this.carry(), lap, wrap, bandPlaying: this.band, percent: ramp.percent, rampLaps: ramp.laps, rampedUp: ramp.percent > this.percent, sectionLog,
        lapStreak: streakAfterLap(this.lapStreak, clean),
        ...this.swapped(clean),
        ...(mission && progress ? { snippet: { ...mission, progress } } : {}),
        ...(asked ? { helper: { ...asked, clean: made } } : {}),
        ...(this.missedBars ? { missedBars: this.missedBars.missed } : {}),
      });
      return;
    }
    // the band plays its last bars out, also while the next pass is drawn; Back and all that leaves the piece stop it
    this.stopClick();
    this.wrapping = true;
    if (this.preview) {
      // A play-along of a draft earns nothing and is not saved: back to the preview with what happened.
      this.time.delayedCall(RESULTS_DELAY_MS, () => (this.returnTo === 'editor' ? startScene(this, 'editor', {}) : startScene(this, 'preview', { result })));
      return;
    }
    // the clock ran to the end with no note played right: no pass, nothing saved or scored, the piece starts again
    if (!playedToTheEnd(result)) {
      restartScene(this, { ...this.startData, ...this.carry(), emptyPass: true, bandPlaying: this.band });
      return;
    }
    // The piece loops (ft_1_12.AC3): the pass is saved (XP as before; ft_1_13 moves it to the piece), its score shows past
    // the last bar, and the piece starts again at bar 1. Back while the score shows ends the session (`leave`).
    const { percentPlayed, saved: tempo } = this.pacePlayed();
    this.session = recordFreePlayRound(this.session, result, percentPlayed);
    this.lastResult = result;
    const sight = this.keepFirstSight(result);
    // A failed save still reports `saved: false`; a rejection is a bug, and the loop goes on.
    const saved = contextOf(this).profiles.completePiece(result, { mode: this.transport ? 'tempo' : 'wait', ...tempo }, this.playSession.keyLightUse, playMeasure(this.playSession.chart, this.onsets), this.playSession.chart)
      .then((outcome) => (sight ? { ...outcome, sight } : outcome))
      .catch((error: unknown) => { console.error('completePiece failed', error); return undefined; });
    this.pendingPass = saved;
    // the grade and its numbers past the last bar: no sentence (d312)
    const passScore = { stars: passStarsFor(passGrade(result, percentPlayed)), numbers: passNumbers(result) };
    this.playSession.showPassScore(passScore.stars, passScore.numbers);
    this.sayTouchCount();
    this.loopTimer = this.time.delayedCall(PASS_SCORE_MS, () => {
      this.loopTimer = null;
      void saved.then((outcome) => {
        // Back may have been pressed meanwhile: `leave` has taken this pass then
        if (this.pendingPass !== saved || !this.scene.isActive()) return;
        this.pendingPass = null;
        // the check-up is one pass: once its bars are kept, the teacher hears it in the room
        const checkup = this.checkup;
        if (checkup) {
          void this.barsSaved.then(() => { if (this.scene.isActive()) this.heardBack(checkup); });
          return;
        }
        restartScene(this, { ...this.startData, ...this.carry(), passes: outcome ? [...this.passes, outcome] : this.passes, lap, lastResult: result, passScore, bandPlaying: this.band });
      });
    });
  }

  /**
   * Key bashing (ft_1_15): the piece pauses and Kiur points at the door (`KiurDoorScene`), in whatever the screen is doing
   * (ft_1_15.AC8): the student playing, the game playing the piece (Kuula), a pass's score, or a learning run ended
   * and waiting for the next run. The keys of the bash were never judged (`KeyBashGuard`), and nothing earned is touched.
   * Not when the screen is already on its way out (no next run waits) or another overlay is up.
   */
  private onBash(): void {
    if (!this.scene.isActive() || !this.canHold()) return;
    this.holdPlay();
    void openOverlay(this, 'kiurDoor').then((choice) => this.fromDoor(choice));
  }

  /** The staff alone on the screen has nothing beside it (ft_0_09 rule 1). */
  protected override showsReportButton(): boolean {
    return !this.staffFocus;
  }

  override reportNumbers(): BarNumbering {
    return printedNumbers(this.fullChart);
  }

  override reportBar(): number | undefined {
    const bar = this.playSession?.barNow ?? null;
    return bar === null ? undefined : printedBar(this.fullChart, bar + (this.startData.section?.first ?? 0));
  }

  /** What is wanted most on the first page of notes: the way out, hear it, again, the tempo; the gear and the on-screen keys last. */
  protected override pianoTargets(): PianoTarget[] {
    const all = super.pianoTargets();
    if (this.menuOpen) return all;
    if (this.picking !== null) return [...this.barTargets(), ...all.filter(({ name }) => name === t('practice.pagePrevious') || name === t('practice.pageNext')).map((target): PianoTarget => ({
      ...target,
      // at once: the screen stops again under the notes, and a glide with it
      press: () => {
        target.press();
        const staff = this.playSession.staffView;
        staff?.scrollTo(staff.scrollGoal);
      },
    }))];
    const { settings, keys, items } = this.toolbarButtons;
    const first = [items[0]?.labelText, t('practice.restart'), t('practice.percent', { n: Math.round(this.percent) })], last = [settings?.labelText, keys?.labelText];
    const rank = ({ name, twice }: PianoTarget): number => (twice || first.includes(name) ? 0 : last.includes(name) ? 2 : 1);
    const buttons = [...all].sort((a, b) => rank(a) - rank(b));
    // the bars after them: a bar's note starts the play from it, as two presses on it do (core_03 rule 8)
    return [...buttons, ...this.barTargets()];
  }

  /** The bars in sight: each a start of the play, or an end of the section being marked; tinted while its key is down. */
  private barTargets(): PianoTarget[] {
    const { layout, staffView } = this.playSession;
    if (!layout || !staffView) return [];
    const { scale } = this.px, top = this.staffTop(), view = layout.scroll?.view ?? Infinity, last = this.picking === 'last', starts = this.picking === null;
    return layout.bars.flatMap((bar) => {
      const system = layout.systems[bar.system]!, y = system.topLineY - staffView.scrollY, height = system.bottomLineY - system.topLineY;
      if (system.page !== staffView.currentPage || y < 0 || y + height > view || (starts && !this.startsAt(bar.index))) return [];
      const middle = bar.x + bar.width / 2;
      const from = last ? Math.min(this.firstPicked, bar.index) : bar.index, to = last ? Math.max(this.firstPicked, bar.index) : bar.index;
      return [{
        name: String(bar.index + 1), order: bar.index - layout.bars.length, press: () => (starts ? this.startFrom(bar.index) : this.pickBar(bar.index)),
        rect: { x: bar.x / scale, y: (top + y) / scale, width: bar.width / scale, height: height / scale },
        // where its number would stand, clear of the notes; a start over its first note
        smallTagAt: { x: Math.min(middle, ...(starts ? layout.notes.filter((n) => n.bar === bar.index).map((n) => n.x) : [])) / scale, y: (top + y) / scale - 9 },
        point: (on: boolean) => {
          if (starts) {
            this.armedBar = on ? bar.index : null;
            return this.markSection();
          }
          if (!on) return this.markSection();
          staffView.setSectionMarks({ tint: Array.from({ length: to - from + 1 }, (_, i) => from + i), letters: [{ bar: from, text: t('practice.markStart') }, ...(last ? [{ bar: to, text: t('practice.markEnd') }] : [])] });
        },
      }];
    });
  }

  /** While a section is being marked the lowest key gives that up, as Esc does. */
  protected override pianoHome(): boolean {
    return super.pianoHome() && this.picking === null;
  }

  protected override pianoBack(): void {
    if (this.picking !== null && !this.menuOpen) this.cancelPicking();
    else super.pianoBack();
  }

  /** Whether the play can wait now, for Kiur at the door or the notes of the piano's keys (ft_1_90 rule 11). */
  private canHold(): boolean {
    return !this.atDoor && !(this.leaving && this.loopTimer === null && this.learnAgain === null);
  }

  /** From `holdPlay` to `fromDoor`: no clock runs the play on, though a thing chosen by a note is pressed in between. */
  private playWaits = false;
  /** The notes were put away in the middle of marking a section, over a run that starts anew after them: it does so when the marking is given up. */
  private runAfterMarking = false;

  /** Whatever the screen is doing stops and no key is judged, until `fromDoor`. */
  private holdPlay(): void {
    // a learning run stopped: the step does not start again under Kiur, Back starts it (`fromDoor`)
    if (this.learnAgain) {
      this.loopTimer?.remove();
      this.loopTimer = null;
    }
    // the game playing the piece stops; Back has the piece ready to play
    if (this.listening) {
      this.listenAlong?.stop();
      this.lightListened([]);
    }
    this.atDoor = true;
    this.playWaits = true;
    this.guarded.setMuted(true);
    this.stopMetronome();
    // a pass's score stays for the rest of its wait after Back
    // and so does what is asked while a section is being marked
    if (!this.leaving && this.picking === null) this.playSession.say('');
    // the keys judged before the bash could be told from playing leave no mark on the staff
    this.playSession.staffView?.setPlayed(null);
  }

  /**
   * The bars being practised as the teacher's homework (ft_1_55.AC17), with the hand practised alone; null while no section
   * plays, on a draft preview or a visitor's bars, and for a piece the shelf does not hold.
   */
  private homeworkDraft(): { draft: HelperDraft; cut: boolean } | null {
    const { section, snippet, helper } = this.startData;
    const chart = contextOf(this).pieces.find(this.fullChart.id)?.chart;
    if (!section || snippet || helper || this.preview || this.locked || !chart || chart.bars.length < HELPER_RULES.barsMin) return null;
    const hands = handChoices(chart.tracks.filter((x) => x.role === 'play').map((x) => x.hand ?? ''));
    // in turns with the band both parts are played, and the left one is not the piece's own
    const alone = this.startData.turns ? undefined : this.handNow;
    const hand = alone === undefined ? undefined : alone === 'LH' ? 'left' : 'right';
    const plays = (first: number, last: number) => (alone === undefined ? sectionHasNotes(chart, first, last) : handsIn(chart, first, last).includes(alone));
    const draft = draftFromPractice(chart.id, chart.bars.length, section, hand, hands, plays);
    return { draft, cut: draft.bars?.first !== section.first || draft.bars.last !== section.last };
  }

  /** The bubble's Homework (ft_1_55.AC17): dim while no bars are marked, so a teacher finds it and learns what it needs. */
  private homeworkItem(): ToolbarItem | null {
    if (this.preview || this.startData.snippet || this.startData.helper) return null;
    const ready = this.homeworkDraft() !== null;
    return { label: t('homework'), icon: TOOL_ICONS.homework, tooltip: t(ready ? 'homework.tip' : 'homework.first'), disabled: !ready || this.listening, onClick: () => this.openHomework() };
  }

  /**
   * The teacher's homework card over the piece, which waits as at Kiur's door (`fromDoor`): past her password, once in her
   * 30 minutes. Change opens her Helper page with the card's numbers, and Back there comes back to these bars.
   */
  private openHomework(): void {
    const homework = this.homeworkDraft();
    const player = contextOf(this).profiles.profile.id;
    if (homework === null || this.leaving || this.listening || this.atDoor) return;
    const here = { ...this.startData, ...this.carry() };
    if (!teacherMay(this, { onward: { key: 'practice', data: { ...here, homework: true } }, back: { key: 'practice', data: here } })) {
      this.stopMetronome();
      return;
    }
    this.atDoor = true;
    this.guarded.setMuted(true);
    this.stopMetronome();
    void openOverlay(this, 'homeworkCard', { player, ...homework }).then((choice) => {
      if (choice === 'change') startScene(this, 'teacherHelper', { player, draft: homework.draft, back: { key: 'practice', data: here } });
      else this.fromDoor('back');
    });
  }

  /**
   * The circle of fifths over the piece (ft_1_28 rule 1), the key where the student is marked (a piece may change it, core_09.AC57): the piece pauses as at Kiur's door and goes
   * on the same way when the circle closes (Wait mode where the cursor was, Tempo mode from the start of the pass). Not while
   * the game plays the piece or a pass is ending.
   */
  private openCircle(): void {
    if (this.leaving || this.listening || this.atDoor) return;
    this.atDoor = true;
    this.guarded.setMuted(true);
    this.stopMetronome();
    const { fifths, mode } = this.playSession.keyNow;
    // a note played under the circle chooses a key there, so the prompt to play is hidden while it is open, and back after
    const said = this.playSession.message;
    this.playSession.say('');
    void openOverlay(this, 'circle', { key: { fifths, mode } }).then(() => {
      this.fromDoor('back');
      if (!this.leaving && !this.transport && this.playSession.message === '') this.playSession.say(said);
    });
  }

  /** The beat dots in the bubble (core_13 rule 10): their tuning page over the piece; none in a draft preview. */
  private laneItem(): ToolbarItem | null {
    if (this.preview) return null;
    return { label: t('lanes.title'), tooltip: t('settings.beatLanesTune'), icon: LANE_ICONS.between, disabled: this.listening, onClick: () => this.openLanes() };
  }

  /**
   * Tune the beat lanes over the paused piece (core_13 rule 10): the keys are muted and the click stops while the page is
   * open, and the piece goes on as after the circle: Wait mode where it was, Tempo mode from the pass's start.
   */
  private openLanes(): void {
    if (this.leaving || this.listening || this.atDoor) return;
    this.atDoor = true;
    this.guarded.setMuted(true);
    this.stopMetronome();
    void openOverlay(this, 'beat-lanes', { overlay: true }).then(() => {
      this.playSession.setLanes(this.laneLooks());
      this.redraw();
      this.fromDoor('back');
    });
  }

  /**
   * The student's choice at the door. Back (or Esc): Wait mode goes on where the cursor was, with the click if it was on;
   * Tempo mode starts the pass again, as its clock ran on (AX-3 provisional: a Tempo clock cannot pause). The door: out to
   * the room, once the pass being saved is saved; a draft preview goes back where it came from.
   */
  private fromDoor(choice: OverlayOutcome<'kiurDoor'>): void {
    this.atDoor = false;
    this.playWaits = false;
    if (choice !== 'door') {
      // a bash as a learning run stopped (ft_1_15.AC7): Back starts the same step again
      if (this.learnAgain) {
        this.learnAgain();
        return;
      }
      // a pass's score or a learning run's line (ft_1_15.AC8): its wait goes on with the screen, then the next run
      if (this.leaving) {
        this.guarded.setMuted(this.teacherPlays);
        return;
      }
      // the game was playing the piece: the piece is ready to play
      if (this.listening) {
        this.listen(false);
        return;
      }
    } else if (this.leaving) {
      // the next run that waited is not played: out the door as from a run
      this.loopTimer?.remove();
      this.loopTimer = null;
      this.learnAgain = null;
      this.leaving = false;
    }
    // the screen may still be resuming here (Phaser runs the resume on its next step), so only a leave stops this
    if (this.leaving) return;
    if (choice === 'door') {
      // a draft preview goes back where it came from, a character's teaching to its scene, the intro's lesson to its stage in the room
      if (this.preview || this.startData.teacher || this.intro) {
        this.leave();
        return;
      }
      this.leaving = true;
      void (this.pendingPass ?? Promise.resolve(undefined)).then(() => startScene(this, 'profile'));
      return;
    }
    // a lap of the grind that waits for its start goes on waiting (ft_1_67 rule 11)
    if (this.grindWaits) return;
    // a page the teacher opened over the piece closes: still the teacher's turn (ft_1_26.AC13)
    if (this.teacherPlays) return;
    this.guarded.setMuted(false);
    this.wasAway = true;
    this.playSession.controller.resumed();
    // a director's run with a count-in starts again too: its click stopped at the door
    if (this.transport || (this.learn instanceof LapSession && this.learn.tempoRun.countIn)) {
      if (this.picking !== null) {
        this.runAfterMarking = this.playWaits = true;
        this.guarded.setMuted(true);
        return;
      }
      restartScene(this, { ...this.startData, ...this.carry() });
      return;
    }
    const plan = metronomeAtCreate('wait', this.clickOn, this.chart, this.percent, this.clickOffset);
    if (plan) {
      contextOf(this).audio.metronome.start(plan);
      this.metronomeOn = true;
    }
  }

  /** What Kiur says in the bubble; an empty message hides the bubble. */
  private say(text: string, forMs = 0): void {
    this.playSession.say(text, forMs);
  }

  protected draw(): void {
    this.pageButtons = null;
    this.keyLightDrawn = this.keyLightOffered;
    if (this.staffFocus) return this.drawFocus();
    if (this.bandShown) return this.drawOverBand();
    const { width, scale } = this.px;
    const rows = this.mainRows; // whole art pixel rows that fit on the screen
    this.sky();

    // the staff, at screen resolution, between the two bars, as the player likes it (one line at a time by default)
    const staffTop = this.mainTop + (TOP_BAR + this.toolRows) * scale;
    const paneRows = this.paneShown ? STATS_PANE : 0;
    this.paneData = null;
    this.liveLabels = null;
    const staffHeight = Math.max(1, (rows - TOP_BAR - this.toolRows - BOTTOM_BAR - paneRows - this.grindRows) * scale);
    // A section is drawn at the size of the whole piece, and marking one keeps the player's own view, page by page: the
    // clef and the notes never change size when a section is chosen.
    this.staffOrigin = staffTop;
    this.playSession.setLanes(this.laneLooks());
    const staffView = this.playSession.drawStaff({ top: staffTop, width: this.scale.width, height: staffHeight }, contextOf(this).profiles);
    staffView.setMarkers(this.markers);
    this.drawPrizes();
    this.relift?.();
    const layout = this.playSession.layout!;
    if (this.picking !== null) staffView.showPage(this.pickPage, false);
    if (this.listening) this.followListening(staffView);
    this.markSection();
    // the bars cover the sky and keep the staff's paper from running into them
    this.topBar(() => this.leave());
    const barTools = new PixelImage(this, 0, TOP_BAR, panelBitmap(Math.max(5, width), this.toolRows, 'panel'));
    const barBottom = new PixelImage(this, 0, rows - BOTTOM_BAR - paneRows, panelBitmap(Math.max(5, width), BOTTOM_BAR, 'panel'));
    this.root.add([barTools, barBottom]);

    // top bar: the title; Back and the two hint switches are on the toolbar (d088)
    // one line: a section's longer title gives way to the piece's own, then is cut short, rather than run out of the bar
    const titleRoom = width - BAR_EDGE - TITLE_X;
    this.topBarTitle(fitLine([pieceTitle(this.chart), pieceTitle(this.fullChart)], titleRoom));

    this.drawTools();
    if (this.rampShown) this.drawRamp();

    // bottom bar: Kiur, what it says, and the piano; on a staff of several pages, the page buttons at its right end
    const barY = rows - BOTTOM_BAR - paneRows;
    this.mascot = this.own(new Mascot(this, this.root, MASCOT_X, barY + MASCOT_DROP));
    this.playSession.setMascot(this.mascot);
    const paging = layout.pageCount > 1 || staffView.scrollMax > 0;
    const nextRight = width - BOTTOM_EDGE;
    const previousRight = nextRight - PAGE_BUTTON_WIDTH - BAR_GAP;
    if (paging) this.drawPageButtons(staffView, barY + BUBBLE_DROP + (BAR_BUTTON_HEIGHT / 2), previousRight, nextRight, (o) => this.button(o));
    // the bubble ends at the edge, or a gap of 4 short of the page buttons
    const bubbleRight = paging ? previousRight - PAGE_BUTTON_WIDTH - 4 : nextRight;
    const bubbleWidth = bubbleRight - BUBBLE_X;
    // the bubble is as tall as its text (one line or two); the piano status below it needs room, so it shows only while the
    // bubble is one line or empty
    const statusText = this.sceneText(BUBBLE_X, barY + BOTTOM_BAR - STATUS_RISE, this.pianoStatus(), { color: C.dim, maxWidth: bubbleWidth });
    this.statusText = statusText;
    this.playSession.drawBubble(this.root, { x: BUBBLE_X, y: barY + BUBBLE_DROP, width: bubbleWidth }, (lines) => statusText.setVisible(lines <= 1), this.sharpText ? this.root.scaleX : undefined);
    this.root.add(statusText);
    if (this.learn instanceof GrindSession) this.drawGrindRow(this.learn, barY - this.grindRows, this.overStaff());
    if (paneRows > 0) this.drawStatsPane(rows - paneRows, paneRows);
  }

  /**
   * The page buttons (ft_0_16 rule 9): an arrow up for the page before and an arrow down for the next one, each dim at the
   * first or the last page; they turn the page to look at, or the page to mark a section on.
   */
  private drawPageButtons(staffView: StaffView, y: number, previousRight: number, nextRight: number, make: (options: PixelButtonOptions) => PixelButton): void {
    const at = (right: number) => ({ x: right - PAGE_BUTTON_WIDTH / 2, y, width: PAGE_BUTTON_WIDTH, height: BAR_BUTTON_HEIGHT, iconOnly: true });
    const next = make({ ...at(nextRight), label: t('practice.pageNext'), icon: TOOL_ICONS.pageDown, onClick: () => this.turnPage(1) });
    const previous = make({ ...at(previousRight), label: t('practice.pagePrevious'), icon: TOOL_ICONS.pageUp, onClick: () => this.turnPage(-1) });
    this.pageButtons = { previous, next };
    this.hearPages(staffView);
    this.dimPageButtons();
  }

  /** Every page turn of the staff shown, by hand or by the play: the song map's frame follows it (ft_1_36 rule 8) and the page buttons dim at either end. */
  private hearPages(staffView: StaffView): void {
    // a strip's window: the buttons dim at its ends, and the song map's frame follows the bars in sight
    let framed = '';
    staffView.onScrolled = () => {
      if (this.playSession.staffView !== staffView) return;
      this.dimPageButtons();
      const bars = staffView.barsShown();
      const now = bars ? `${bars.first}-${bars.last}` : '';
      if (now === framed) return;
      framed = now;
      this.frameMapPage(staffView, 0);
    };
    staffView.onPageShown = (page) => {
      if (this.playSession.staffView !== staffView) return;
      this.frameMapPage(staffView, page);
      this.dimPageButtons();
    };
  }

  private dimPageButtons(): void {
    const { layout, staffView } = this.playSession;
    if (!this.pageButtons || !layout || !staffView) return;
    const first = staffView.scrolls ? staffView.scrollGoal <= 0 : staffView.currentPage <= 0;
    const last = staffView.scrolls ? staffView.scrollGoal >= staffView.scrollMax : staffView.currentPage >= layout.pageCount - 1;
    if (this.pageButtons.previous.disabled !== first) this.pageButtons.previous.setDisabled(first);
    if (this.pageButtons.next.disabled !== last) this.pageButtons.next.setDisabled(last);
  }

  /**
   * The practice screen over the band (ft_1_20.AC8): no bars of its own, and what was in them is in the band's cells and
   * slots (`bandActions`, `bandItems`). The staff gets every row under the strip of the door and the gear (less the stats
   * pane while it is on). In that strip, between the door and the gear, stand Kiur and his bubble, and the page buttons of a
   * section being marked; the tempo ramp opens as a panel along the staff's foot. The piece's title and composer stand in
   * the room while Kiur is silent (`drawHeader`). AX-3 provisional: Kiur in the corners' strip, so nothing of his covers a note (AX-0).
   */
  private drawOverBand(): void {
    const { width, scale } = this.px;
    const rows = this.mainRows;
    this.sky();
    const paneRows = this.paneShown ? STATS_PANE : 0;
    this.paneData = null;
    this.liveLabels = null;
    const row = this.grindRows;
    const foot = rows - paneRows - row;
    const strip = this.cornerStrip;
    // the song map starts under Kiur's feet, which hang below the strip
    const mapGap = this.songMap ? Math.max(0, Math.ceil(BAND_STRIP_DROP + MASCOT_SIZE.h + 1) - strip.rows) : 0;
    const mapRows = this.songMap ? MAP_ROWS + mapGap : 0;
    this.staffOrigin = this.mainTop + (strip.rows + mapRows) * scale;
    this.playSession.setLanes(this.laneLooks());
    const staffView = this.playSession.drawStaff({ top: this.staffOrigin, width: this.scale.width, height: Math.max(1, (foot - strip.rows - mapRows) * scale) }, contextOf(this).profiles);
    this.drawSongMap(staffView, this.mainTopRows + strip.rows + mapGap);
    staffView.setMarkers(this.markers);
    this.drawPrizes();
    this.relift?.();
    const layout = this.playSession.layout!;
    if (this.picking !== null) staffView.showPage(this.pickPage, false);
    if (this.listening) this.followListening(staffView);
    this.markSection();
    this.backWith(() => this.leave());

    const layer = this.overStaff();
    const make = (options: PixelButtonOptions) => this.buttonOn(layer, options);
    if (this.rampShown && this.rampOpen) {
      layer.add(new PixelImage(this, 0, foot - RAMP_BAR, panelBitmap(Math.max(5, width), RAMP_BAR, 'panel')));
      this.drawRamp(foot - RAMP_BAR / 2 - 1, make);
    }
    const mascotX = strip.left + 2;
    this.mascot = this.own(new Mascot(this, layer, mascotX, BAND_STRIP_DROP));
    this.playSession.setMascot(this.mascot);
    const paging = layout.pageCount > 1 || staffView.scrollMax > 0;
    const nextRight = strip.right - 2;
    const previousRight = nextRight - PAGE_BUTTON_WIDTH - BAR_GAP;
    if (paging) this.drawPageButtons(staffView, strip.rows / 2, previousRight, nextRight, make);
    const bubbleLeft = mascotX + MASCOT_SIZE.w + 2;
    const bubbleRight = paging ? previousRight - PAGE_BUTTON_WIDTH - 4 : nextRight;
    // the Tempo layer's pass tempo stands at the strip's right end, the title beside it (ft_1_35 rule 15)
    const passTempo = this.learn instanceof AutotrainSession ? this.passTempoText(this.learn) : this.learn instanceof GrindSession ? this.grindTempoText(this.learn) : this.learn instanceof PerformanceSession ? this.performanceText(this.learn) : this.learn instanceof TouchSession ? this.touchRunsText(this.learn) : null;
    if (passTempo) {
      passTempo.x = Math.floor(bubbleRight - passTempo.width);
      passTempo.y = Math.max(0, Math.floor((strip.rows - passTempo.height) / 2));
      layer.add(passTempo);
      this.clickOffMark(layer, passTempo.x - CLICK_OFF_GAP, strip.rows / 2);
    }
    const headerRight = passTempo ? (this.clickOff ? this.clickOff.x : passTempo.x) - BAR_GAP : bubbleRight;
    const versions = this.versionPieces();
    const versionRoom = versions.length > 1 ? VERSION_BUTTON.w + 6 + BAR_GAP : 0;
    const header = this.drawHeader(layer, bubbleLeft, headerRight - versionRoom, strip.rows);
    this.versionsButton = null;
    const versionButton = versionRoom > 0 && header[0] ? this.drawVersionsButton(versions, layer, Math.ceil(header[0].x + header[0].width) + BAR_GAP, strip.rows / 2) : null;
    // the auto-player's hand keeps off Kiur, the title with its versions button, and what stands right of them
    this.takeTop(0, bubbleLeft);
    if (passTempo || paging) this.takeTop(headerRight, width - headerRight);
    for (const line of header) this.takeTop(line.x, line.displayWidth + (versionButton ? versionRoom : 0));
    // the prizes are on the sheet (d287); the piece's title gives way while Kiur says something
    this.playSession.drawBubble(layer, { x: bubbleLeft, y: BAND_STRIP_DROP + 1, width: bubbleRight - bubbleLeft }, (lines) => {
      for (const text of header) text.setVisible(lines === 0);
      versionButton?.setShown(lines === 0);
    });
    if (this.learn instanceof GrindSession) this.drawGrindRow(this.learn, foot, layer, make);
    if (paneRows > 0) this.drawStatsPane(foot + row, paneRows);
  }

  /** The button beside the title that opens the song's versions, as last drawn (for the tests). */
  protected versionsButton: PixelButton | null = null;

  /**
   * The versions of this song (ft_1_80), easiest first, where the player picks what is played: in practice and in learning
   * from the book or the map. None where the piece was asked for by somebody (the check-up, a character, a helper, a
   * mission, the intro), opened from a song page, or while a section is being marked.
   */
  private versionPieces(): Piece[] {
    const { preview, startData: data } = this;
    if (preview || this.checkup || this.intro || this.hearing || data.teacher || data.helper || data.snippet || data.fromSong || this.picking !== null) return [];
    const context = contextOf(this);
    return (songVersions(context).get(this.fullChart.id) ?? []).flatMap((id) => context.pieces.find(id) ?? []);
  }

  /** The button beside the title: the book's sheets, how hard the version played is, and an arrow; it opens the others (ft_1_80 rule 4), its left edge at `x`. */
  private drawVersionsButton(versions: readonly Piece[], layer: Phaser.GameObjects.Container, x: number, y: number): PixelButton {
    const now = versions.find((p) => p.chart.id === this.fullChart.id);
    const label = t('practice.versions');
    const button: PixelButton = this.buttonOn(layer, {
      x: x + VERSION_BUTTON.w / 2 + 3, y, width: VERSION_BUTTON.w + 6, height: VERSION_BUTTON.h + 6, label, tooltip: hotkeyLabel(label, 'versions'), iconOnly: true, icon: createBitmap(1, 1),
      onClick: () => this.openVersions(button, versions),
    });
    const icon = new SharpImage(this, x + 3, y - VERSION_BUTTON.h / 2, versionButtonIcon(now?.difficulty ?? null, versions.length), new Map(), this.px.scale);
    layer.add(icon);
    button.attach(icon);
    this.versionsButton = button;
    return button;
  }

  /** Whether the choice of versions is open: a piano key closes it, as it closes the bubble. */
  private versionsOpen = false;

  protected override closeMenu(): void {
    this.versionsOpen = false;
    super.closeMenu();
  }

  private openVersions(button: PixelButton, versions: readonly Piece[], walk: 'pointer' | 'keyboard' = 'pointer'): void {
    const counted = versionFacts(versions);
    this.openMenu(button, versions.map((p, i) => this.versionChoice(p, counted[i]!)), { cell: { w: versionRowWidth(counted[0]!) + 8, h: VERSION_ROW_HEIGHT + 6 }, columns: 1, open: 'below', walk, names: 'beside' });
    this.versionsOpen = true;
  }

  /** Shift+V: opens the versions with the keyboard on the one played, or closes them; nothing where the button is not shown. */
  private versionsKey(): void {
    if (this.versionsOpen) this.closeMenu();
    else if (this.versionsButton && !this.staffFocus) this.openVersions(this.versionsButton, this.versionPieces(), 'keyboard');
  }

  private versionChoice({ chart }: Piece, facts: VersionFacts): MenuItem {
    const active = chart.id === this.fullChart.id;
    const label = versionLabel(facts);
    return { label, tooltip: label, drawing: versionRow(facts, active), active, onPick: () => this.switchVersion(chart.id) };
  }

  /**
   * Another version of the song (ft_1_80 rule 5): it opens from its first bar with its own tempo, records and learning, and
   * the song opens at it from now on. Every whole pass was saved as it ended; the unfinished one is dropped, as the space bar
   * drops it.
   */
  private switchVersion(id: string): void {
    if (id === this.fullChart.id || (this.leaving && this.loopTimer === null)) return;
    this.leaving = true;
    this.loopTimer?.remove();
    this.loopTimer = null;
    this.listenAlong?.stop();
    this.stopMetronome();
    const context = contextOf(this);
    const { learn, oneOff, learnFrom } = this.startData;
    const kept = context.profiles.chooseVersion(id, songVersions(context).get(id) ?? [id]);
    void allSettled([this.pendingPass, this.barsSaved, kept]).then(() => {
      if (this.scene.isActive()) restartScene(this, { chartId: id, ...(learn ? { learn } : {}), ...(oneOff ? { oneOff } : {}), ...(learnFrom ? { learnFrom } : {}) });
    });
  }

  /**
   * The piece's title and composer over the staff, as a printed score heads its first page: the title
   * centred in the strip's room between Kiur and the page buttons, the composer smaller under it, ending where the title
   * ends; both cut to the room. A piece with no composer (folk, our own) shows the title alone, centred on the strip's
   * height. In the strip, not on the paper, where it costs the staff no room (the maintainer's choice).
   */
  private drawHeader(layer: Phaser.GameObjects.Container, left: number, right: number, rows: number): SceneText[] {
    const room = right - left;
    if (room <= 0) return [];
    const title = this.sceneText(0, 0, this.fitLabel([pieceTitle(this.chart), pieceTitle(this.fullChart)], room), { color: C.white, shadow: C.groove });
    const name = contextOf(this).pieces.find(this.fullChart.id)?.composer;
    const composer = name === undefined ? null : this.sceneText(0, 0, this.fitLabel([name], room / COMPOSER_SCALE), { color: C.white, shadow: C.groove }).setScale(COMPOSER_SCALE);
    title.x = Math.floor(left + (room - title.width) / 2);
    const lines: SceneText[] = composer === null ? [title] : [title, composer];
    const height = title.height + (composer === null ? 0 : HEADER_GAP + composer.height * COMPOSER_SCALE);
    title.y = Math.max(0, Math.floor((rows - height) / 2));
    if (composer !== null) {
      composer.x = Math.max(left, title.x + title.width - composer.width * COMPOSER_SCALE);
      composer.y = title.y + title.height + HEADER_GAP;
      composer.setName('pieceComposer');
    }
    title.setName('pieceTitle');
    for (const line of lines) layer.add(line);
    return lines;
  }

  /**
   * The staff alone on the whole screen (ft_0_09 rule 1): laid out again for every row, at the player's own lines, so the
   * notes grow; the marks, the hints, the beat lanes and a learning run's prizes stay on it, and nothing else is drawn (no
   * strip, door, gear, Kiur, song map, stats pane or ramp panel) but a faint sign of the way back in the paper's corner.
   */
  private drawFocus(): void {
    this.sky();
    this.paneData = null;
    this.liveLabels = null;
    this.staffOrigin = this.mainTop;
    this.playSession.setLanes(this.laneLooks());
    const staffView = this.playSession.drawStaff({ top: this.staffOrigin, width: this.scale.width, height: Math.max(1, this.mainRows * this.px.scale) }, contextOf(this).profiles);
    staffView.setMarkers(this.markers);
    this.drawPrizes();
    this.relift?.();
    if (this.picking !== null) staffView.showPage(this.pickPage, false);
    if (this.listening) this.followListening(staffView);
    this.markSection();
    this.playSession.setMascot(null);
    // a faint sign in the paper's top right corner that there is a way back; no button: any press brings the rest back
    const sign = recolor(TOOL_ICONS.focusOut, { [C.white]: C.ink });
    this.overStaff().add(this.iconObject(this.px.width - sign.width - FOCUS_SIGN_EDGE, FOCUS_SIGN_EDGE, sign).setAlpha(FOCUS_SIGN_ALPHA).setName('focusSign'));
  }

  /**
   * Shows the staff alone on the whole screen, or brings the rest back (ft_0_09 rule 1): the Focus cell or K enters it; a
   * click anywhere, K or Esc leaves it. The play goes on as it was: only the screen is drawn again. Kept for the restarts of
   * this visit, never saved.
   */
  /** K: in or out of focus; an open bubble or menu closes first, and the intro lesson, which has no Focus cell, has no focus either. */
  private focusKey(): void {
    if (this.intro && !this.staffFocus) return;
    if (this.menuOpen) this.closeMenu();
    this.setFocus(!this.staffFocus);
  }

  private setFocus(on: boolean): void {
    if (this.staffFocus === on) return;
    this.staffFocus = on;
    this.focusPress = false;
    this.focusFrom = on ? performance.now() : Number.NEGATIVE_INFINITY;
    this.wholeScreen = on;
    this.startData = { ...this.startData, focus: on };
    this.redraw();
  }

  /**
   * The strip along the foot (ft_1_20, d282): Listen or Stop, the teacher's hat, Start again, the mode (a menu of the four ways to play, and
   * the auto restart in Tempo mode, the hands, and the touch, ft_1_60), the tempo on one button; More (drawn by the frame) opens the bubble. Each cell's word is its label (read by tests).
   */
  protected override stripActions(): ToolbarItem[] {
    // the check-up is the piece as written: only starting over is left
    const restart: ToolbarItem = { label: t('practice.restart'), icon: TOOL_ICONS.repeat, tooltip: hotkeyLabel(t('practice.restart'), 'reset'), onClick: () => this.resetPlay() };
    // the staff alone (ft_0_09 rule 1), last before More on every play but the intro's scripted lesson
    const focus: ToolbarItem = { label: t('practice.focus'), icon: TOOL_ICONS.focus, tooltip: hotkeyLabel(t('practice.focusTip'), 'focus'), onClick: () => this.setFocus(true) };
    if (this.checkup) return [restart, focus];
    if (this.hearing) return [this.listenAction(), focus];
    // the intro's lesson and learning (ft_1_31.AC3, ft_1_32): Listen and Start over (and the teacher's hat while learning), nothing that changes the play;
    // the intro's lesson also has its skip button, last
    if (this.intro) return [this.listenAction(), restart, { label: t('intro.skipShort'), tooltip: t('intro.skip'), onClick: () => this.skipIntro() }];
    if (this.learn instanceof GrindSession) return [this.listenAction(), ...this.teacherPlaysAction(), restart, ...this.grindActions(this.learn), focus];
    if (this.learn instanceof TouchSession) return [this.listenAction(), ...this.teacherPlaysAction(), restart, this.touchAction(this.learn), focus];
    if (this.learn) return [this.listenAction(), ...this.teacherPlaysAction(), restart, focus];
    const choice = playChoiceOf(this.modeShown);
    return [
      this.listenAction(),
      ...this.teacherPlaysAction(),
      restart,
      {
        // turns with the band stand over the mode they need, lit, so what is on and the way out are in sight
        ...(this.startData.turns ? { label: t('practice.turns'), icon: TOOL_ICONS.trade, tooltip: t('practice.turnsTip'), active: true } : { label: t(MODE_LABEL[choice]), icon: TOOL_ICONS[choice], tooltip: modeTooltip(choice) }), onClick: () => this.switchMode(),
        // a stray scroll never changes how the student plays: the wheel leaves the mode alone
        menu: { items: () => this.modeChoices(), cell: { w: 22, h: 22 }, columns: MODE_COLUMNS }, wheel: false,
      },
      this.tempoAction(),
      focus,
    ];
  }

  /** The tempo on one button (ft_1_20.AC33): the percent, its BPM in the tooltip, framed while a slower one is offered (core_03 rule 11). */
  private tempoAction(): ToolbarItem {
    const offered = this.slowerNow;
    const bpm = stripBpmLabel(this.chart.tempoMap[0]!.bpm, { tempoMode: this.transport !== null, percent: this.percent, clickOn: this.clickOn, offset: this.clickOffset, beatQuarters: this.beatQuarters });
    const less = offered === null ? t('practice.slower') : `${t('practice.slower')} ${this.slowerMark(offered)}`;
    const { min, max, step } = TEMPO_PERCENT;
    return this.tempoItem(this.percent, hotkeyLabel(offered === null ? bpm : less, 'tempo'), {
      range: { min, max, step }, next: stepTempoPercent, normal: TEMPO_PERCENT.normal, less, offered: offered !== null, commit: (percent) => this.setPercent(percent),
    });
  }

  private tempoItem(percent: number, tooltip: string, slide: Pick<StripSlide, 'range' | 'next' | 'less' | 'commit'> & Partial<Pick<StripSlide, 'normal' | 'offered'>>): ToolbarItem {
    const format = (value: number) => t('practice.percent', { n: Math.round(value) });
    return {
      label: format(percent), value: format(percent), icon: TOOL_ICONS.speed, tooltip, keepCase: true, ...(slide.offered ? { offered: true } : {}), onClick: () => undefined,
      slide: { name: 'tempo', value: percent, format, says: (value) => `${format(value)}  ${tempoMark((this.chart.tempoMap[0]!.bpm * value) / 100, false, this.beatQuarters)}`, more: t('practice.faster'), ...slide },
    };
  }

  /** Shift+T: the tempo's bar, opened or closed; nothing where the play has no tempo to set. */
  private tempoKey(): void {
    if (this.slideIsOpen) this.closeMenu();
    else if (!this.staffFocus) this.openSlide('tempo');
  }

  /**
   * The mode cell's choices: the four ways to play in the order the button cycles them, and in Tempo mode the auto restart
   * (core_01.AC11), lit while on; on a two-hand piece a second row of the hands, left alone, both, right alone (ft_0_15 rule 6),
   * and student and band in turns (ft_1_81 rule 18).
   */
  private modeChoices(): (MenuItem | null)[] {
    const play = this.modeShown;
    const now = playChoiceOf(play);
    const choices: MenuItem[] = PLAY_CHOICES.map((choice) => ({ label: t(MODE_LABEL[choice]), icon: TOOL_ICONS[choice], tooltip: modeTooltip(choice), active: choice === now, onPick: () => this.setMode(choice) }));
    if (play.mode === 'tempo') choices.push({ label: t('practice.autoReset'), icon: TOOL_ICONS.autoReset, active: play.autoReset === true, onPick: () => this.toggleAutoReset() });
    const rows: (MenuItem | null)[] = [...choices, ...Array<null>(MODE_COLUMNS - choices.length).fill(null)];
    // the hands on a row of their own, under the middle of the modes' row (a row is MODE_COLUMNS wide)
    const turns: MenuItem | null = this.turnsOffered ? { label: t('practice.turns'), icon: TOOL_ICONS.trade, tooltip: t('practice.turnsTip'), active: this.startData.turns !== undefined, onPick: () => this.toggleTurns() } : null;
    if (this.handOffered) rows.push(null, ...this.handChoices(), turns);
    else if (turns) rows.push(turns, ...Array<null>(MODE_COLUMNS - 1).fill(null));
    // the touch asked over the piece on the last row (ft_1_60): how the keys come up is part of how the piece is played
    // an empty row apart from the ways to play, so the touches read as a setting of their own (ergonomics review)
    if (this.touchOffered) {
      const touches = this.touchChoices();
      rows.push(...Array<null>(MODE_COLUMNS).fill(null), ...touches);
      // with a touch asked, its helper under the touches' first (rule 7): the bar fills while the key is held, a tick where to let go
      if (this.playSession.touch !== null) rows.push(...Array<null>(MODE_COLUMNS - (touches.length % MODE_COLUMNS || MODE_COLUMNS)).fill(null), this.touchHelpChoice());
    }
    return rows;
  }

  /**
   * The settings bar (ft_1_20.AC31, d282): the preferences of the play, at the right end of the strip, each a group whose
   * settings open above its button and step on with each press (d323), the key light's switch before them. Beat: the click,
   * the beat dots, the moving line and the first-beat light; Hints: note names and fingers; Staff: the staff's look; learning adds how a piece is learned first. The intro keeps the hints.
   * A group is lit while any of its switches is on, so what is on stays in sight. `AX-3 provisional:` the groups and their order.
   */
  protected override settingsItems(): ToolbarItem[] {
    // the key light stands first, so its coming and going (a sanctuary's offer) moves no other button of the bar
    const light = this.keyLightSwitch();
    return [...(light ? [light] : []), ...this.settingGroups()];
  }

  /**
   * The key light's own button on the bar (ft_Y_06.AC13): the student switches it often, so one press flips the saved hint
   * and the keys on the screen and on the keyboard follow at once; lit while on. Null while it is not offered.
   */
  private keyLightSwitch(): ToolbarItem | null {
    if (!this.keyLightOffered) return null;
    const { profiles } = contextOf(this);
    return {
      label: t('settings.keyLights'), icon: TOOL_ICONS[profiles.keyLights.enabled ? 'keyLightOn' : 'keyLight'], active: profiles.keyLights.enabled, tooltip: t('settings.keyLights'),
      onClick: () => {
        // the choice holds in memory at once, so the keys follow the press and never wait for the save
        void this.watchSave(`profile:${profiles.profile.id}`, profiles.updateKeyLights({ enabled: !profiles.keyLights.enabled }));
        // while the game plays the piece the lit keys are the notes sounding, not the hint (ft_Y_06 rule 11)
        if (!this.listening) this.playSession.relightKeys();
        this.redraw();
      },
    };
  }

  /** Whether the bar carries the key-light switch now: the device lights keys and the run offers it (ft_Y_06 rules 6 to 8). */
  private get keyLightOffered(): boolean {
    return keyLightsOnDevice(contextOf(this)) && this.playSession.keyLightSwitchOffered;
  }

  /** Whether the switch was offered when the screen was last drawn. */
  private keyLightDrawn = false;

  /** The bar is always in sight, so an offer that comes or goes (the teacher's policy read, a sanctuary) draws it again. */
  private followKeyLightOffer(): void {
    if (this.leaving || this.playSession.getState().done || this.keyLightOffered === this.keyLightDrawn) return;
    this.redraw();
  }

  private settingGroups(): ToolbarItem[] {
    const hints = this.hintsGroup();
    if (this.intro) return [hints];
    const staff = this.groupItem(t('practice.staffLook'), TOOL_ICONS.staff, this.staffLook());
    const lanes = this.laneChoice();
    if (this.asWritten) return [hints, staff];
    if (this.learn instanceof GrindSession || this.learn instanceof TouchSession) return [...(lanes ? [this.groupItem(t('practice.beatGroup'), TOOL_ICONS.click, [lanes, ...this.beatSwitches()])] : []), hints, staff];
    if (this.learn) return [this.groupItem(t('settings.pageLearn'), TOOL_ICONS.learn, this.learnLook()), ...(lanes ? [this.groupItem(t('practice.beatGroup'), TOOL_ICONS.click, [lanes, ...this.beatSwitches()])] : []), hints, staff];
    const click: MenuItem = { label: t('practice.click'), icon: TOOL_ICONS.click, active: this.clickOn, stay: true, tooltip: this.clickTooltip(), onPick: () => this.toggleClick() };
    const band: MenuItem[] = this.bandOffered ? [{ label: t('practice.band'), icon: TOOL_ICONS.band, active: this.bandOn, stay: true, tooltip: t('practice.bandTip'), onPick: () => this.toggleBand() }, ...(this.bandOn ? [this.volumeItem()] : [])] : [];
    const beat = this.groupItem(t('practice.beatGroup'), TOOL_ICONS.click, [click, ...band, ...(lanes ? [lanes, ...this.beatSwitches()] : [])]);
    // lit while either keeps the time; with the band alone the button wears the band's picture, not a click nobody hears
    const heard = this.clickOn ? { ...beat, active: true } : this.bandOn ? { ...beat, icon: TOOL_ICONS.band, active: true } : beat;
    return [heard, hints, staff];
  }

  /** The hints on the staff a student switches while playing (ft_1_20.AC31): note names and fingers; the group is lit while one is on. */
  private hintsGroup(): ToolbarItem {
    const { profiles } = contextOf(this);
    const chords = profiles.staffSettings.chords === true;
    const fingered = this.fullChart.notes.some((n) => n.finger !== undefined);
    const items: MenuItem[] = [
      { label: t('ui.hint.names'), icon: TOOL_ICONS[this.hints.noteNames ? 'noteNamesOn' : 'noteNames'], active: this.hints.noteNames, stay: true, shortcut: HOTKEYS.noteNames.letter, tooltip: hotkeyLabel(t('ui.hint.names'), 'noteNames'), onPick: () => this.toggle('noteNames') },
      // a piece whose notes carry no finger numbers has nothing to show: dim, never a switch that does nothing
      { label: t('ui.hint.fingers'), icon: TOOL_ICONS.fingers, active: this.hints.fingers && fingered, disabled: !fingered, stay: true, shortcut: HOTKEYS.fingers.letter, tooltip: hotkeyLabel(t('ui.hint.fingers'), 'fingers'), onPick: () => this.toggle('fingers') },
      ...(this.chordLineOffered ? [{ label: t('ui.hint.chords'), icon: TOOL_ICONS.chordLine, active: chords, stay: true, tooltip: t('ui.hint.chordsTip'), onPick: () => { void profiles.updateStaffSettings({ chords: !chords }).then(() => this.redraw()); } }] : []),
      // how strong they stand, with the bar numbers: they fade as the student reads more (ft_1_02d.AC61)
      this.settingStep(t('settings.helperInk'), HELPER_INKS.map((value) => ({ value, icon: TOOL_ICONS[HELPER_INK_ICON[value]], tip: t(`settings.helperInk.${value}`) })), profiles.helperInk, (value) => profiles.updateHelperInk(value)),
    ];
    const on = this.hints.noteNames || (this.hints.fingers && fingered) || (chords && this.chordLineOffered);
    return { ...this.groupItem(t('practice.hintsGroup'), TOOL_ICONS.noteNames, items), ...(on ? { active: true } : {}) };
  }

  /** The beat dots' tuning as a choice of the Beat group (core_13 rule 10); none in a draft preview. */
  private laneChoice(): MenuItem | null {
    const lane = this.laneItem();
    return lane ? { label: lane.label, ...(lane.icon ? { icon: lane.icon } : {}), ...(lane.tooltip ? { tooltip: lane.tooltip } : {}), ...(lane.disabled ? { disabled: true } : {}), onPick: lane.onClick } : null;
  }

  /**
   * The line's and the first-beat light's switches in the Beat group (core_13 rule 6): each a picture, struck through while
   * off. The line runs in Tempo mode only: dim in Wait mode, and not offered in a learning run, which has no Tempo clock.
   */
  private beatSwitches(): MenuItem[] {
    const { profiles } = contextOf(this);
    const learn = profiles.learnSettings;
    const item = (name: string, on: boolean, tooltip: string, icon: Bitmap, save: () => Promise<boolean>, disabled = false): MenuItem =>
      ({ label: name, icon, active: on && !disabled, stay: true, disabled, tooltip, onPick: () => { void save().then(() => this.redraw()); } });
    const [line, flash] = [learnBeatLine(learn), learnBeatFlash(learn)];
    return [
      ...(this.learn ? [] : [item(t('lanes.line'), line, t('lanes.lineTip'), LANE_ICONS[line ? 'line' : 'lineOff'], () => profiles.updateLearnSettings({ beatLine: !line }), !this.transport)]),
      item(t('lanes.flash'), flash, t('lanes.flashTip'), LANE_ICONS[flash ? 'flash' : 'flashOff'], () => profiles.updateLearnSettings({ beatFlash: !flash })),
    ];
  }

  /**
   * The bubble (ft_1_20, d282), what is done with the piece, the same wherever it opens on this screen, each option in its
   * fixed slot: 0 the section (or the whole piece again), 1 the tempo ramp (a section only), 3 the circle of fifths, 4 the
   * rare tools (the stats pane, Analyse), 5 the bars marked last (core_03 rule 12). The preferences are on the settings bar (ft_1_20.AC31); the intro, learning and
   * the check-up have none here, so no bubble.
   */
  protected override bubbleOptions(): (ToolbarItem | null)[] | null {
    if (this.intro || this.learn || this.asWritten) return null;
    const section = this.startData.section;
    const sectionName = t(section ? 'practice.whole' : 'practice.section');
    const tools: MenuItem[] = this.preview ? [] : [
      { label: t('practice.statsPane'), icon: TOOL_ICONS.statsPane, active: this.paneShown, onPick: () => this.toggleStatsPane() },
      { label: t('analyze.button'), icon: TOOL_ICONS.analyse, onPick: () => this.openAnalysis() },
      ...(this.backingOffered ? [{ label: t('backing.open'), icon: TOOL_ICONS.guitar, onPick: () => this.openBacking() }] : []),
    ];
    return [
      { label: sectionName, icon: TOOL_ICONS.section, shortcut: HOTKEYS.section.letter, tooltip: hotkeyLabel(sectionName, 'section'), active: this.picking !== null || section !== undefined, onClick: () => (section ? this.backToWhole() : this.startPicking()) },
      this.rampShown ? { label: t('practice.ramp'), icon: TOOL_ICONS.steps, active: this.rampOpen, onClick: () => this.toggleRamp() } : null,
      this.homeworkItem(),
      { ...circleItem(() => this.openCircle()), disabled: this.listening },
      tools.length === 0 ? null : this.groupItem(t('practice.tools'), TOOL_ICONS.analyse, tools),
      this.marksAgainItem(),
      null, null,
    ];
  }

  /** With a touch asked, the notes held in its band of those judged, beside its sign, while the pass's score shows (ft_1_60 slice 2, d312). */
  private sayTouchCount(): void {
    const touch = this.playSession.touchCount();
    if (touch && touch.judged > 0) this.playSession.say(countMark(touch.right, touch.judged), PASS_SCORE_MS, false, TOOL_ICONS.touch);
  }

  /**
   * The touch asked over the piece (ft_1_60 slice 2) stays from one pass to the next; not in the intro, learning or the
   * check-up; a piece that marks notes portato asks it of them from the start (rule 6).
   */
  private startTouch(): void {
    const chosen = contextOf(this).profiles.learnProgressOf(this.fullChart.id).touch?.asked;
    const touch = this.startData.touch ?? chosen ?? (this.playSession.touchMarked ? 'written' : 'off');
    if (this.startData.touchHelp === false) this.playSession.setTouchHelp(false);
    // the Touch quest asks its own touches of the run (ft_1_68 rule 3)
    this.playSession.setTouch(this.learn instanceof TouchSession ? 'written' : this.touchOffered && touch !== 'off' ? touch : null);
  }

  /** Whether this play offers the touch asked over the piece (ft_1_60 slice 2): not the intro, learning or the check-up. */
  private get touchOffered(): boolean {
    return !this.intro && !this.learn && !this.asWritten;
  }

  /**
   * The touch asked over the piece (ft_1_60 rules 5 and 6), a row of the mode cell's drop-down: the piece's own marks
   * (where it marks any note portato), off, then one touch for every note. A bar over each note then shows how long its key
   * was held against the asked band, and Listen plays every note with the touch. A touch chosen is kept for the piece, and
   * brings its Touch quest to the map (ft_1_68 rule 3); off and as marked keep none.
   */
  private touchChoices(): MenuItem[] {
    const icons = { written: valueIcon(TOOL_ICONS.touch, 'v'), off: TOOL_ICONS.touchOff, portato: TOOL_ICONS.touch, staccato: TOOL_ICONS.touchStaccato, legato: TOOL_ICONS.touchLegato } as const;
    const tip = (value: keyof typeof icons) => t(value === 'off' ? 'practice.touchOff' : value === 'written' ? 'practice.touchWritten' : `touch.${value}`);
    const choices = [...(this.playSession.touchMarked ? ['written' as const] : []), 'off' as const, ...TRAINER_TOUCHES];
    const now = this.playSession.touch ?? 'off';
    return choices.map((value): MenuItem => ({ label: tip(value), icon: icons[value], tooltip: `${t('practice.touch')}: ${tip(value)}`, active: value === now, onPick: () => {
      this.playSession.setTouch(value === 'off' ? null : value);
      this.keepTouch(value === 'off' || value === 'written' ? null : value);
      this.redraw();
    } }));
  }

  /** The touch chosen in practice kept with the piece (ft_1_68 rule 3): taking it back leaves no trace unless the quest was played. */
  private keepTouch(touch: TrainerTouch | null): void {
    if (this.preview) return;
    const { profiles } = contextOf(this);
    const { touch: kept, ...rest } = profiles.learnProgressOf(this.fullChart.id);
    if (!kept && touch === null) return;
    const next = askTouch(kept, touch);
    if (next === kept) return;
    const begun = next.asked !== undefined || next.played === true;
    void this.watchSave(`learn:${this.fullChart.id}`, profiles.saveLearnProgress(this.fullChart.id, begun ? { ...rest, touch: next } : rest));
  }

  /** The Touch quest's choice on the strip (ft_1_68 rule 3): as marked, where the piece marks any, or one touch for every note, then the helper switch. */
  private touchAction(learn: TouchSession): ToolbarItem {
    const icons = questTouchIcons(), now = learn.every ?? 'written';
    const items = (): MenuItem[] => [
      ...[...(learn.marked ? ['written' as const] : []), ...TRAINER_TOUCHES].map((value): MenuItem => {
        const tip = t(value === 'written' ? 'practice.touchWritten' : `touch.${value}`);
        return { label: tip, icon: icons[value], tooltip: `${t('practice.touch')}: ${tip}`, active: value === now, onPick: () => this.askQuestTouch(learn, value === 'written' ? null : value) };
      }),
      this.touchHelpChoice(),
    ];
    return { label: t('practice.touch'), icon: icons[now], tooltip: t('practice.touch'), onClick: () => undefined, wheel: false, menu: { items, cell: { w: 22, h: 22 }, columns: MODE_COLUMNS } };
  }

  /** The run just ended in Kiur's bubble: the touch asked and its notes in band; after a whole run also the runs counted, which the bubble covers on the strip. */
  private sayTouchRun(learn: TouchSession, run: TouchRun): void {
    const held = countMark(run.right, run.asked);
    this.playSession.say(learn.ranWhole ? `${held}   ${touchRunsMark(learn)}` : held, PASS_SCORE_MS, false, questTouchIcons()[learn.every ?? 'written']);
  }

  /** Another touch asked in the quest: saved, and the run starts again with it. */
  private askQuestTouch(learn: TouchSession, touch: TrainerTouch | null): void {
    if (this.leaving || touch === learn.every) return;
    this.leaving = true;
    void this.watchSave(`learn:${learn.piece.id}`, learn.ask(touch)).then(() => {
      if (this.scene.isActive()) restartScene(this, { ...this.startData, ...this.carry(), listen: false });
    });
  }

  /** The touch's helper switch (ft_1_60 rule 7), lit while on; `AX-3 provisional:` on by default, not saved, kept from pass to pass. */
  private touchHelpChoice(): MenuItem {
    const on = this.playSession.touchHelp;
    return { label: t('touch.helpTip'), icon: TOOL_ICONS.touchFill, tooltip: t('touch.helpTip'), active: on, onPick: () => {
      this.playSession.setTouchHelp(!on);
      this.redraw();
    } };
  }

  /**
   * One setting of a group (d282): its picture with its value written under it, a press moves it to the next value, saves it
   * and draws the screen again, and the ring stays open on the new value.
   */
  private settingStep<T>(name: string, values: readonly { value: T; icon: Bitmap; tip: string }[], now: T, save: (value: T) => Promise<boolean>): MenuItem {
    const at = Math.max(0, values.findIndex((v) => v.value === now));
    const shown = values[at]!;
    const next = values[(at + 1) % values.length]!;
    return { label: name, icon: shown.icon, tooltip: `${name}: ${shown.tip} (${values.map((v) => v.tip).join(' / ')})`, keepCase: true, stay: true, onPick: () => save(next.value).then(() => this.redraw()) };
  }

  /** The staff's look (d323): lines, the gap between staves, bar numbers, the timing view (Tempo mode only) and when the music moves on; Settings keeps a copy of each. */
  private staffLook(): MenuItem[] {
    const profiles = contextOf(this).profiles;
    const staff = profiles.staffSettings;
    const look: MenuItem[] = [
      this.settingStep(t('settings.lines'), ([1, 2, 3, 4, 'all'] as const).map((value) => ({ value, icon: valueIcon(TOOL_ICONS.staff, value === 'all' ? 'A' : String(value)), tip: value === 'all' ? t('settings.all') : String(value) })), staff.lines, (lines) => profiles.updateStaffSettings({ lines })),
      this.settingStep(t('settings.staffGap'), (['short', 'wide'] as const).map((value) => ({ value, icon: TOOL_ICONS[value === 'short' ? 'gapShort' : 'gapWide'], tip: t(value === 'short' ? 'settings.staffGapShort' : 'settings.staffGapWide') })), profiles.staffGap, (gap) => profiles.updateStaffGap(gap)),
      this.settingStep(t('settings.barNumbers'), BAR_NUMBER_MODES.map((mode) => ({ value: mode, icon: valueIcon(TOOL_ICONS.barNumbers, BAR_NUMBER_GLYPH[mode]), tip: t(BAR_NUMBER_LABEL[mode]) })), profiles.barNumberSettings.mode, (mode) => profiles.updateBarNumberSettings({ mode })),
    ];
    if (this.playSession.transport !== null && !this.asWritten) {
      const scores = { off: valueIcon(TOOL_ICONS.scoreNumber, 'x'), colour: TOOL_ICONS.scoreColour, number: TOOL_ICONS.scoreNumber } as const;
      look.push(this.settingStep(t('settings.score'), (['off', 'colour', 'number'] as const).map((value) => ({ value, icon: scores[value], tip: t(value === 'off' ? 'settings.scoreOff' : value === 'colour' ? 'settings.scoreColour' : 'settings.scoreNumber') })), profiles.playSettings.scoreView, (view) => {
        this.playSession.setScoreView(view);
        return profiles.updatePlaySettings({ scoreView: view });
      }));
    }
    look.push(this.settingStep(t('settings.noteColours'), paletteChoices().map(({ value, label }) => ({ value, icon: TOOL_ICONS[`notes.${value}`], tip: label })), profiles.notePalette, (palette) => profiles.updateNotePalette(palette)));
    look.push(this.settingStep(t('settings.follow'), (['hidden', 1, 2, 3] as const).map((value) => ({ value, icon: valueIcon(TOOL_ICONS.follow, value === 'hidden' ? 'x' : String(value)), tip: value === 'hidden' ? t('settings.followHidden') : t('settings.followAhead', { n: value }) })), staff.follow ?? FOLLOW_DEFAULT, (follow) => profiles.updateStaffSettings({ follow })));
    return look;
  }

  /** How a piece is learned (d323): the bars a step adds, the rings over missed notes (off, or after 1 to 5 misses), hands apart, the live tempo and the click at the student's pace; Settings keeps a copy. */
  private learnLook(): MenuItem[] {
    const profiles = contextOf(this).profiles;
    const learn = profiles.learnSettings;
    // Performance has one setting of its own: the lowest medal that counts (ft_1_67 rule 5)
    if (this.learn instanceof PerformanceSession) return [this.countsStep(this.learn)];
    const onOff = (name: string, icon: Bitmap, on: boolean, tips: [string, string], save: (value: boolean) => Promise<boolean>) =>
      this.settingStep(name, [{ value: true, icon: valueIcon(icon, 'v'), tip: tips[0] }, { value: false, icon: valueIcon(icon, 'x'), tip: tips[1] }], on, save);
    // the two settings Settings keeps apart are one here: off, or on after this many misses on a note
    const rings = [0, 1, 2, 3, 4, 5] as const;
    return [
      this.settingStep(t('settings.learnStep'), ([1, 2] as const).map((value) => ({ value, icon: valueIcon(TOOL_ICONS.steps, String(value)), tip: t(value === 1 ? 'settings.learnStepOne' : 'settings.learnStepTwo') })), learn.stepBars, (stepBars) => profiles.updateLearnSettings({ stepBars })),
      this.settingStep(t('settings.learnMarkers'), rings.map((n) => ({ value: n, icon: valueIcon(TOOL_ICONS.markers, n === 0 ? 'x' : String(n)), tip: t(n === 0 ? 'settings.learnMarkersOff' : n === 1 ? 'settings.learnMarkersFromOne' : 'settings.learnMarkersFromN', { n }) })), learn.markers ? learn.markersFrom : 0, (n) => profiles.updateLearnSettings(n === 0 ? { markers: false } : { markers: true, markersFrom: n })),
      this.settingStep(t('settings.learnHands'), LEARN_HANDS.map((value) => ({ value, icon: LEARN_HANDS_ICON[value], tip: t(LEARN_HANDS_LABEL[value]) })), settingHands(learn), (hands) => profiles.updateLearnSettings({ hands })),
      onOff(t('settings.learnLiveTempo'), TOOL_ICONS.speed, learnLiveTempo(learn), [t('settings.learnLiveTempoOn'), t('settings.learnLiveTempoOff')], (liveTempo) => profiles.updateLearnSettings({ liveTempo })),
      onOff(t('settings.paceClick'), TOOL_ICONS.click, learnPaceClick(learn), [t('settings.paceClickOn'), t('settings.paceClickOff')], (paceClick) => profiles.updateLearnSettings({ paceClick })),
    ];
  }

  /**
   * The lowest medal a Performance run counts from (ft_1_67 rule 5, AC4): the student steps gold, silver, bronze; set by the
   * teacher, the control shows the teacher's medal under the hat, greyed.
   */
  private countsStep(learn: PerformanceSession): MenuItem {
    const name = t('settings.performanceCounts');
    const { medal, byTeacher } = learn.counting;
    const tip = (m: Medal) => t(`medal.${m}`);
    if (byTeacher) return { label: name, icon: medalValueIcon(TOOL_ICONS.teacherHat, medal), tooltip: `${name}: ${t('settings.performanceCountsTeacher', { medal: tip(medal) })}`, keepCase: true, disabled: true, onPick: () => undefined };
    const values = COUNTS_FROM.map((m) => ({ value: m, icon: medalValueIcon(TOOL_ICONS.ribbon, m), tip: tip(m) }));
    return this.settingStep(name, values, medal, (performanceCounts) => contextOf(this).profiles.updateLearnSettings({ performanceCounts }));
  }

  /** The piano's status as a picture left of the gear: lit while a piano is connected, its name or what to do without one in the tooltip. */
  protected override cornerStatus(): { label: string; icon: Bitmap; lit: boolean } {
    return { label: this.pianoStatus(), icon: ICONS.freePlay, lit: contextOf(this).midi?.getStatus().state === 'connected' };
  }

  /** Kuula in the band: listen to the piece (or the bars shown), or stop the game playing it. */
  private listenAction(): ToolbarItem {
    return {
      label: t(this.listening ? 'practice.listenStop' : 'practice.listen'), icon: this.listening ? TOOL_ICONS.stop : TOOL_ICONS.sound, active: this.listening,
      onClick: () => this.listen(!this.listening),
    };
  }

  /** The tempo ramp's panel over the staff's foot (with the band): opened and closed by its item, or closed by Esc. */
  private toggleRamp(): void {
    this.rampOpen = !this.rampOpen;
    this.redraw();
  }

  /** Whether the stats pane is on (not in a draft preview, which has no history). */
  private get paneShown(): boolean {
    return !this.preview && this.registry.get(STATS_PANE_KEY) === true;
  }

  /**
   * The stats pane (ft_1_12.AC5): the latest full plays of the piece as bars (`statsPane`), the star lines, the trend and
   * the newest play's percent, and each play's wrong keys over its bar; pictures and numbers, not words. It is drawn again after every pass, so the new bar appears at once.
   */
  private drawStatsPane(top: number, height: number): void {
    const { width } = this.px;
    this.root.add(new PixelImage(this, 0, top, panelBitmap(Math.max(5, width), height, 'panel')));
    const plotWidth = Math.min(width - 60, 200);
    // the plot starts low enough that the wrong key count over a full bar stays inside the panel
    const plotX = Math.floor((width - plotWidth) / 2);
    const plot = { x: plotX, y: top + 3 + STATS_PANE_COUNT_HEIGHT, w: plotWidth, h: height - 5 - 3 - STATS_PANE_COUNT_HEIGHT };
    this.paneData = statsPane(contextOf(this).profiles.historyFor(this.fullChart.id), plot);
    const box = createBitmap(plot.w, plot.h + 1);
    const set = (x: number, y: number, color: number) => {
      const bx = x - plot.x;
      const by = y - plot.y;
      if (bx >= 0 && by >= 0 && bx < box.width && by < box.height) box.pixels[by * box.width + bx] = color;
    };
    for (const guide of this.paneData.guides) for (let x = plot.x; x < plot.x + plot.w; x += 2) set(x, guide.y, C.lock);
    for (const bar of this.paneData.bars) {
      const grade = passStarsFor(bar.accuracy);
      const colour = grade >= 4 ? C.gold : grade >= 2 ? C.cream : C.dim;
      for (let y = bar.y; y < bar.y + bar.h; y++) for (let x = bar.x; x < bar.x + bar.w; x++) set(x, y, bar.latest && (x === bar.x || x === bar.x + bar.w - 1 || y === bar.y) ? C.white : colour);
    }
    const trend = this.paneData.trend;
    if (trend) {
      const steps = Math.max(1, Math.abs(trend.x2 - trend.x1));
      for (let k = 0; k <= steps; k += 1) if (k % 4 < 2) set(Math.round(trend.x1 + ((trend.x2 - trend.x1) * k) / steps), Math.round(trend.y1 + ((trend.y2 - trend.y1) * k) / steps), C.green);
    }
    this.root.add(new PixelImage(this, plot.x, plot.y, box));
    // each play's wrong keys as a bare number over its bar: how many wrong keys were pressed
    for (const bar of this.paneData.bars) this.label(0, bar.count.y, String(bar.mistakes), bar.mistakes > 0 ? C.redLight : C.green).centerAt(bar.count.x);
    const latest = this.paneData.bars.at(-1);
    if (latest) {
      const text = t('practice.paneLatest', { percent: sharePercent(latest.accuracy) });
      this.label(latest.x + latest.w + 3, Math.max(top + 2, latest.y - 3), text, C.white);
    }
  }

  /** What a restart between learning runs carries: that it is one, and the wrong key. */
  private takeLearnCarry(data: PracticeData): void {
    this.grindWaits = false;
    this.grindFirst = null;
    // the grind's visit goes on from one lap to the next (ft_1_67 rule 11)
    if (this.learn instanceof GrindSession) this.startData.grind = this.learn.state;
    this.afterLearnRun = data.learnNext === true;
    this.carriedWrong = data.learnWrong ?? null;
    this.carriedUneven = data.pulseUneven ?? [];
    this.carriedNumbers = data.performanceShown ?? null;
    this.signArrives = data.layerChanged ?? null;
    this.carriedAgain = data.askedAgain ?? null;
    delete this.startData.askedAgain;
    delete this.startData.layerChanged;
    delete this.startData.performanceShown;
    delete this.startData.learnNext;
    delete this.startData.learnWrong;
    delete this.startData.pulseUneven;
  }

  /** What a learning run adds to the play session: the resting hand's staff (AC18), the wrong key that ended the run before (AC6), the whole piece with the other bars faint and room for the prizes (AC19, AC20). */
  private learnViewOptions(): Pick<PlaySessionOptions, 'restingTracks' | 'shown' | 'roomRight' | 'wrongKey' | 'unevenBars' | 'askedTouches'> {
    // a one-hand snippet's other hand rests as a hand step's does: grey on its own staff, read but never awaited (ft_Y_21)
    const mission = this.startData.snippet;
    const helper = this.startData.helper;
    const resting = this.learn?.restingTracks ?? (mission ? snippetResting(this.fullChart, mission.snippet) : helper ? snippetResting(this.fullChart, helper.ask) : this.handResting);
    // only on the same bars: the indices of the awaited notes are of the run that ended
    const wrong = this.carriedWrong;
    const same = wrong && this.learn && this.learn.run.firstBar === wrong.firstBar && this.learn.run.lastBar === wrong.lastBar && this.learn.run.loop?.tick === wrong.loop;
    // the whole piece with the bars outside the run very faint, and room at the right for the prizes (ft_1_32.AC19, AC20)
    const learnView = this.learn ? { shown: this.learn.shown, roomRight: this.learn.prizeRoom, ...(this.learn instanceof TouchSession ? { askedTouches: this.learn.asked } : {}) } : this.intro ? { roomRight: PRIZE.room } : {};
    const uneven = onPulseClock(this.learn) && this.carriedUneven.length > 0 ? { unevenBars: this.carriedUneven } : {};
    return { ...(resting.length > 0 ? { restingTracks: resting } : {}), ...(same ? { wrongKey: wrong.key } : {}), ...learnView, ...uneven };
  }

  /**
   * The learning run's live tempo in the strip at the foot (ft_1_32.AC17), when the player turned it on: the pace on the
   * first line, the spread and the wobble on the second, small and dim, at the right end of the strip's free stretch, out
   * of the student's way. Nothing when the stretch is too narrow for it.
   */
  protected override afterFrame(free: StripFree | null): void {
    this.liveLabels = null;
    if (!free || !this.learn || !learnLiveTempo(contextOf(this).profiles.learnSettings)) return;
    // at half size, on the fine pixels (d110), the spread and the wobble each after its icon, their words in its tooltip
    // (d312); as wide as its widest numbers, so changing numbers never move it
    const number = Math.ceil(measure('100%') / 2);
    const icons = [TOOL_ICONS.spread, TOOL_ICONS.wobble];
    const width = icons.reduce((w, icon) => w + icon.width + 1 + number, 0) + 3;
    const left = free.right - 3 - width;
    if (left < free.left + 3) return;
    const top = free.top + Math.max(1, Math.floor((free.rows - 2 * LIVE_TEMPO_LINE) / 2));
    const tempo = this.label(left, top, '', C.dim).setScale(0.5);
    const second = top + LIVE_TEMPO_LINE;
    let x = left;
    const values = icons.map((icon, i) => {
      const word = t(i === 0 ? 'practice.liveSpread' : 'practice.liveWobble');
      // a picture, not a button: it does nothing when pressed, its tooltip says what it measures
      this.button({ x: x + icon.width / 2, y: second + 2, width: icon.width, height: icon.height, label: word, tooltip: word, picture: recolor(icon, { [C.white]: C.dim }), onClick: () => undefined });
      const value = this.label(x + icon.width + 1, second, '', C.dim).setScale(0.5);
      x += icon.width + 1 + number + 3;
      return value;
    });
    this.liveLabels = [tempo, ...values];
    this.showLiveTempo();
  }

  /** The beat lanes (core_13 rules 2 and 10): as the player tuned them, and none in a draft preview and while Kuula plays. */
  private laneLooks(): LaneLook[] {
    if (this.preview || this.listening) return [];
    const settings = contextOf(this).profiles.learnSettings;
    // Pulse's help click shows as its beat dots even where the player turned the lanes off (ft_1_64 rule 10); a Tempo walk
    // brings the lane in the same way, and the next run gives the player's own setting back (ft_1_35 rule 8)
    if (this.learn instanceof LapSession) return pulseHelpLanes(settings, this.learn.tempoRun.lane);
    return this.learn instanceof PulseSession ? pulseHelpLanes(settings, this.learn.helped) : learnBeatLanes(settings);
  }

  /**
   * Run the lane's wave (core_13.AC1): with the piece's clock in Tempo mode; in Wait mode at the click's tempo while it
   * clicks, else at the student's own pace (AC5): in a learning run the run's, else the sitting's so far, else the baseline;
   * outside learning this pass's, else the click's tempo it would have.
   */
  private moveLane(nowMs: number): void {
    if (this.listening) return;
    const clicking = !this.learn && this.metronomeOn ? clickPlan(this.chart, this.percent, this.clickOffset).bpm : null;
    // a lane that follows the click: on the click's beats while it sounds (in learning, the click at the student's pace)
    const clickMs = !this.metronomeOn ? null : this.learn ? this.learn.pace?.beatMs ?? null : msPerBeat(clickPlan(this.chart, this.percent, this.clickOffset).bpm);
    const click = clickMs === null ? null : { beat: this.heardBeat, msPerQuarter: clickMs, byBar: Boolean(this.learn) };
    this.playSession.moveLane(nowMs, waveQuarterMs(clicking, this.livePace), this.paceMarks, click);
    this.moveBeatHelp(nowMs);
  }

  /** The line and the first-beat flash (core_13 rules 3 and 5): each only while its switch is on and the click runs, none in a draft preview. */
  private moveBeatHelp(nowMs: number): void {
    const { audio, profiles } = contextOf(this);
    const clicks = !this.preview && this.metronomeOn && audio.metronome.running;
    const learn = profiles.learnSettings;
    // each bar's first click is followed also while the flash is off, so one switched on lights with the next bar
    this.flashedAtMs = barFlash(this.flashedAtMs, this.heardBeat);
    this.playSession.moveBeatHelp(nowMs, clicks && learnBeatLine(learn), clicks && learnBeatFlash(learn) ? flashLight(this.flashedAtMs, nowMs) : 0);
  }
  /** When the staff's frame last lit; kept over a start again, so two flashes always stand apart. */
  private flashedAtMs: number | null = null;

  /** The beat (ms a quarter) a held key's live fill runs at: the tempo's in Tempo mode or while the click sounds, else none (the student's pace). */
  private get touchBeatMs(): number | null {
    return !this.learn && (this.transport || this.metronomeOn) ? msPerBeat(clickPlan(this.chart, this.percent, this.clickOffset).bpm) : null;
  }

  /** The beat (ms a quarter) a young player's stripes fill at (ft_1_61 rule 16): the tempo's or the click's, in a learning run too; none, null. */
  private get stripeBeatMs(): number | null {
    const { learn } = this, bpm = (percent: number, offset: number) => clickPlan(this.chart, percent, offset).bpm;
    return stripeBeat({
      // a lap run has its own tempo; every other clocked run (Tempo mode, Performance) goes at the screen's
      clock: learn instanceof LapSession ? bpm(learn.tempoRun.percent, 0) : this.transport ? bpm(this.percent, this.clickOffset) : null,
      click: !this.metronomeOn ? null : learn ? learn.pace?.beatMs ?? null : msPerBeat(bpm(this.percent, this.clickOffset)),
    });
  }

  /** The student's own pace on the latest key: the learning run's, or this Wait-mode pass's; null in Tempo mode. */
  private get livePace(): LearnPace | null {
    return this.learn ? this.learn.pace : this.ownPace?.pace ?? null;
  }

  /**
   * Wait mode outside learning (core_13 rule 2): measure the student's own pace from the keys of this pass, against the
   * click's tempo before three keys, so the lane's wave runs with the student and each key shows how far off it was.
   */
  private followOwnPace(events: readonly JudgeEvent[]): void {
    if (this.learn || this.transport || this.listening || this.preview || events.length === 0) return;
    const own = this.ownPace ?? { events: [], pace: null };
    own.events.push(...events);
    own.pace = learnPace(this.playSession.chart, own.events, clickPlan(this.chart, this.percent, this.clickOffset).bpm);
    this.ownPace = own;
    this.markPace();
  }

  /** Keep the latest key's colour against the student's own pace (core_13.AC5): it stays on its dot for the run. */
  private markPace(): void {
    // a Pulse run colours every key the clock has judged, the lock-on's too once it has locked on (ft_1_64 rule 12), as Tempo's
    if (onPulseClock(this.learn)) {
      for (const { tick, mark } of this.learn.marks()) this.paceMarks.set(this.playSession.staffTick(tick), mark);
      return;
    }
    const press = this.livePace?.press;
    if (!press?.mark) return;
    const tick = this.playSession.staffTick(press.tick);
    if (!this.paceMarks.has(tick)) this.paceMarks.set(tick, { side: press.mark.side, far: press.mark.far });
  }

  /**
   * The click at the student's own pace in a learning run, when the player turned it on (core_13.AC6): started afresh from
   * each new key, on the next beat of its bar, once the pace is known.
   */
  private followPaceClick(): void {
    const learn = this.learn;
    if (learn instanceof PulseSession) {
      this.pulseHelpClick(learn);
      return;
    }
    // the click of a director's run is the director's, started with the run (ft_1_35 rule 4, ft_1_67 rule 11)
    if (learn instanceof LapSession) return;
    if (!learn || !learnPaceClick(contextOf(this).profiles.learnSettings)) return;
    const pace = learn.pace;
    if (!pace?.press || pace.press.atMs === this.paceClickFrom) return;
    const plan = paceClick(pace);
    if (!plan) return;
    this.paceClickFrom = pace.press.atMs;
    contextOf(this).audio.metronome.start(plan);
    this.metronomeOn = true;
  }

  /** Starts of the screen so far (the end-to-end tests wait for the next run by it). */
  private starts = 0;

  /**
   * The Tempo layer as the end-to-end tests read it (ft_1_35): the run on the staff with its keys at their written times, the
   * count-in's beats while it counts, the struck metronome, the marks over the bars, the prize column's mark, whether a won
   * mark is on its way to the book, whether the screen waits for a key to go back, and the screen's starts; null outside it.
   */
  tempoProbe(): TempoProbe | null {
    const learn = this.learn;
    if (!(learn instanceof LapSession)) return null;
    const { kind, firstBar, lastBar, percent, lane } = learn.tempoRun;
    const keys = learn.chart.notes.slice().sort((a, b) => a.tick - b.tick).map((n) => ({ midi: n.midi, at: n.tick / learn.chart.ppq }));
    const mark = this.playSession.tempoPrizesShown?.mark;
    return {
      run: { kind, firstBar, lastBar, percent, lane }, quarterMs: MS_PER_MINUTE / learn.clickBpm, keys,
      counting: this.tempoCount, clickOff: this.clickOff?.visible === true, marks: this.playSession.staffView?.sectionMarksShown ?? [],
      prizeMark: mark ? { bpm: mark.bpm, won: mark.won, medal: mark.medal } : null, flight: this.clefFlight !== null,
      waitsForKey: this.learnedGoOn !== null, starts: this.starts, going: !this.leaving,
    };
  }

  /** The count-in of a Tempo run: the clicks of its first bar, counted over the first note; null once it is over. */
  private tempoCount: number | null = null;

  /**
   * The Tempo layer's click (ft_1_35 rules 4 to 8): at the run's tempo, one bar counting in and going on through the run; the
   * final pass's stops after its count-in; a Wait lap has none. Wait mode does not wait for the count: the clock that judges
   * is fixed at the click's tempo and measures gaps, so an early first key loses nothing (`AX-3 provisional:`).
   */
  private startTempoClick(learn: LapSession): void {
    const run = learn.tempoRun;
    this.tempoCount = null;
    this.tempoCountDone = false;
    if (!run.click && !run.countIn) return;
    const plan = clickPlan(this.chart, run.percent, 0);
    contextOf(this).audio.metronome.start({ ...plan, ...(learn.countInOnly ? { beats: plan.beatsPerBar } : {}) });
    this.metronomeOn = true;
    if (run.countIn) this.tempoCount = plan.beatsPerBar;
  }

  /** A click of the count-in: its number over the first note (d312), as Tempo mode counts; gone with the bar or the first key. */
  private countTempoIn(index: number, beatInBar: number): void {
    if (this.tempoCount === null || this.leaving) return;
    if (index >= this.tempoCount) {
      this.endTempoCount();
      return;
    }
    this.playSession.breatheCursor(false);
    // in the play's blue, so the count is never read as the lap's mark on its pill (ft_1_35 rule 15)
    this.playSession.staffView?.setCountIn(beatInBar + 1, COUNT_IN_INK);
    // the final pass's click falls silent after the count's last beat: the count ends with that beat (rule 5)
    const learn = this.learn;
    if (index === this.tempoCount - 1 && learn instanceof LapSession && learn.countInOnly) {
      const count = this.tempoCount;
      this.time.delayedCall(msPerBeat(clickPlan(this.chart, learn.tempoRun.percent, 0).bpm), () => {
        if (this.tempoCount === count && this.learn === learn) this.endTempoCount();
      });
    }
  }

  private endTempoCount(): void {
    if (this.tempoCount === null) return;
    this.tempoCount = null;
    this.tempoCountDone = true;
    this.playSession.staffView?.setCountIn(null);
    // the final pass's click is silent from here: the struck metronome says so (ft_1_35 rule 5)
    this.clickOff?.setVisible(true);
  }

  /**
   * The director stopped a pass (ft_1_35 rules 4, 6, 8): into a fix of the bar with the wrong key, a walk of the bars that lost
   * the pace, or the rushed bar asked again. The bars played are marked, the progress is saved, and the next run starts.
   */
  private stopTempoRun(learn: AutotrainSession): void {
    this.leaving = true;
    this.endTempoCount();
    this.stopMetronome();
    this.playSession.stop();
    learn.lit = this.playSession.keyLightUse !== 'none';
    const saved = this.watchSave(`learn:${learn.piece.id}`, learn.finishStop());
    this.playSession.setUnevenBars(learn.unevenBars, learn.wrongKeyBars);
    this.loopTimer = this.time.delayedCall(LEARN_STOP_MS, () => {
      this.loopTimer = null;
      void allSettled([saved, this.barsSaved]).then(() => {
        if (!this.scene.isActive() || this.loopTimer !== null) return;
        const uneven = learn.unevenBars.length > 0 ? { pulseUneven: learn.unevenBars } : {};
        restartScene(this, { ...this.startData, ...this.carry(), learnNext: true, ...uneven });
      });
    });
  }

  /**
   * The pass tempo as a metronome mark (ft_1_35 rule 15): "♩ = 84"; gold while a walk ramps below it, so the walk's own tempo
   * over its bars is read as the one played now.
   */
  private passTempoText(learn: AutotrainSession): SceneText {
    const colour = learn.tempoRun.kind === 'walk' ? C.goldLight : C.white;
    return this.sceneText(0, 0, metronomeMarkText(learn.passBpm, this.beatQuarters), { color: colour, shadow: C.groove }).setName('passTempo');
  }

  /**
   * The click off (ft_1_35 rule 5): a metronome struck through beside the pass tempo, shown in the final pass once its count-in
   * is over and the click is silent; `right` its right edge, `y` its middle.
   */
  private clickOffMark(layer: Phaser.GameObjects.Container, right: number, y: number): void {
    this.clickOff = null;
    const learn = this.learn;
    if (!(learn instanceof AutotrainSession) || !learn.countInOnly) return;
    const icon = struckThrough(recolor(TOOL_ICONS.click, { [C.ink]: C.white }));
    const mark = new PixelImage(this, Math.floor(right - icon.width), Math.floor(y - icon.height / 2), icon).setName('clickOff');
    mark.setVisible(this.tempoCount === null && this.tempoCountDone);
    layer.add(mark);
    this.clickOff = mark;
  }

  /** The struck metronome of the final pass (`clickOffMark`), hidden during its count-in. */
  private clickOff: PixelImage | null = null;
  /** The count-in of this Tempo run is over (its bar clicked, or the first key played). */
  private tempoCountDone = false;

  /**
   * Performance's numbers on the strip (ft_1_67 rule 7, d312), symbols and numbers only: after a run its steps right "48/50" and
   * its slips recovered "↶ 2/2", until the next run's first key; before that the run's tempo "♩ = 84" when it is below the written
   * tempo (rule 2); else nothing.
   */
  private performanceText(learn: PerformanceSession): SceneText | null {
    const numbers = learn.shownNumbers ?? this.carriedNumbers;
    const text = numbers ? performanceMark(numbers) : learn.shownBpm !== null ? metronomeMarkText(learn.shownBpm, this.beatQuarters) : null;
    return text ? this.sceneText(0, 0, text, { color: C.white, shadow: C.groove }).setName('performanceNumbers') : null;
  }

  /** The Touch quest's counted runs of those that win it, "✓ 1/2" (ft_1_68 rule 3). */
  private touchRunsText(learn: TouchSession): SceneText {
    return this.sceneText(0, 0, touchRunsMark(learn), { color: C.white, shadow: C.groove }).setName('touchRuns');
  }

  /** Performance's numbers on the strip under the top bar (the screen without the band). */
  private drawPerformanceText(learn: PerformanceSession): void {
    const text = this.performanceText(learn);
    if (!text) return;
    text.setPosition(BAR_EDGE, TOP_BAR + TOOLS_BAR / 2 - TEXT_RISE);
    this.root.add(text);
  }

  /** The pass tempo on the strip under the top bar (the screen without the band). */
  private drawPassTempo(learn: AutotrainSession): void {
    const text = this.passTempoText(learn);
    text.setPosition(BAR_EDGE, TOP_BAR + TOOLS_BAR / 2 - TEXT_RISE);
    this.root.add(text);
    this.clickOffMark(this.root, text.x + text.width + CLICK_OFF_GAP + TOOL_ICONS.click.width, TOP_BAR + TOOLS_BAR / 2);
  }

  /**
   * The Tempo run's looped bars framed with their mark on a pill (ft_1_35 rule 15, d312): a fix lap the clean laps in a row made
   * and still to make "↻ ✓ _", as every loop; a walk lap its tempo, with ▲ when the ramp stepped up, and the pass tempo it climbs
   * to "♩77▲→84"; a pass and the final pass none (their tempo stands on the strip).
   */
  private tempoRunMarks(learn: AutotrainSession): SectionMarks | null {
    const run = learn.tempoRun;
    const loop = { tint: [], letters: [] };
    if (run.kind === 'fix') return { ...loop, run: { first: run.firstBar, last: run.lastBar, text: `${MARK.lap} ${helperTicks(learn.fixLaps.clean, learn.fixLaps.of)}` } };
    if (run.kind === 'walk') return { ...loop, run: { first: run.firstBar, last: run.lastBar, text: `${tempoMark(learn.clickBpm, this.rampedUp, this.beatQuarters)}${MARK.to}${beatTempo(learn.passBpm, this.beatQuarters)}` } };
    return null;
  }

  /**
   * Pulse's help click (ft_1_64 rule 10): a run after uneven ones clicks from the beat after its first key at the pace those
   * runs were played, steady to the run's end; Pulse's other runs never click.
   */
  private pulseHelpClick(learn: PulseSession): void {
    if (!learn.helped || this.metronomeOn) return;
    const pace = learn.pace;
    const bpm = learn.helpBpm;
    if (!pace?.press || bpm === null || bpm <= 0) return;
    const plan = paceClick({ ...pace, beatMs: MS_PER_MINUTE / bpm });
    if (!plan) return;
    this.paceClickFrom = pace.press.atMs;
    contextOf(this).audio.metronome.start(plan);
    this.metronomeOn = true;
  }

  /**
   * The learning run measured while it is played (ft_1_32.AC17): the pace, the spread and the wobble of the notes so far,
   * as the learning stats screen names them; a dash before three notes are played.
   */
  private showLiveTempo(): void {
    const labels = this.liveLabels;
    if (!labels || !this.learn) return;
    const live = this.learn.liveTempo;
    const percent = (share: number): string => (live ? `${Math.round(share * 100)}%` : '-');
    labels[0]!.setText(tempoMark(live ? live.bpm : '-', false, this.beatQuarters));
    labels[1]!.setText(percent(live?.spread ?? 0));
    labels[2]!.setText(percent(live?.robust ?? 0));
  }

  /**
   * The two hint switches on the toolbar (d088): a hand with numbered fingers, and a note that shows its name once names are
   * on. Names first, so they keep the order they had in the top bar.
   */
  protected override toolbarItems(): ToolbarItem[] {
    return [
      // Kuula: an ear, a square while the game plays the piece
      {
        label: t(this.listening ? 'practice.listenStop' : 'practice.listen'), icon: this.listening ? TOOL_ICONS.stop : TOOL_ICONS.sound, iconOnly: true, active: this.listening,
        onClick: () => this.listen(!this.listening),
      },
      ...(this.preview ? [] : [{
        label: t('practice.statsPane'), icon: TOOL_ICONS.statsPane, iconOnly: true, active: this.paneShown, onClick: () => this.toggleStatsPane(),
      }]),
      {
        label: t('ui.hint.names'), icon: this.namesLocked ? LOCK : TOOL_ICONS[this.hints.noteNames ? 'noteNamesOn' : 'noteNames'], iconOnly: true, active: this.hints.noteNames,
        tooltip: hotkeyLabel(t('ui.hint.names'), 'noteNames'), onClick: () => this.toggle('noteNames'),
      },
      {
        label: t('ui.hint.fingers'), icon: TOOL_ICONS.fingers, iconOnly: true, active: this.hints.fingers,
        tooltip: hotkeyLabel(t('ui.hint.fingers'), 'fingers'), onClick: () => this.toggle('fingers'),
      },
      { ...circleItem(() => this.openCircle()), disabled: this.listening },
    ];
  }

  /**
   * The stats pane in place of the on-screen keyboard (ft_1_12.AC5): turning it on hides the keyboard. Kept for the session
   * in the game's registry, not saved (no save-format bump).
   */
  private toggleStatsPane(): void {
    const on = !this.paneShown;
    this.registry.set(STATS_PANE_KEY, on);
    const keys = contextOf(this).keyboardSwitch;
    if (on && keys.shown()) keys.toggle();
    this.redraw();
  }

  /** The ramp strip is there while a section is played (not while one is being marked). */
  private get rampShown(): boolean {
    // a snippet steps its tempo by its own rule: no ramp to set
    return this.startData.section !== undefined && this.picking === null && this.startData.snippet === undefined && this.startData.helper === undefined;
  }

  /** Back from the settings: the lap goes on with what was wrong in it, or, not picked up, is a lap started over (core_03 rule 11). */
  private takeLapUp(): void {
    const wrong = this.resume?.wrong === true;
    if (this.playSession.resumed) this.lapWrong = wrong;
    else if (wrong) this.startData.lapStreak = lapsAfterBreak(this.lapStreak, true);
  }

  /** The laps in a row up to this one (core_03 rule 11). */
  private get lapStreak(): LapStreak {
    return this.startData.lapStreak ?? NO_LAPS;
  }

  /**
   * The rules for the laps of these marked bars, as the teacher set them for the player (core_03 rule 11); null where a lap is
   * no lap of the student's own: a play from a bar to the end, a snippet's or a helper's ask (their own goals stand there),
   * and the intro.
   */
  private get lapRules(): LapRules | null {
    if (!this.rampShown || this.startData.section?.from || this.locked) return null;
    return lapRulesFor(contextOf(this).profiles.learnSettings);
  }

  /** The slower tempo percent offered now (core_03 rule 11), or null; only where the tempo is heard: a clock that leads, or the click. */
  private get slowerNow(): number | null {
    const rules = this.lapRules;
    const heard = this.clickOn || (this.transport !== null && !followsPlayer(this.playSettings()));
    return rules?.slower && heard ? slowerOffered(this.lapStreak, this.percent, rules.slowerAfter) : null;
  }

  /** What stands after the lap on the A mark: the slower tempo offered ("→♩63"), else the clean laps in a row ("✓2/3", in gold at the goal). */
  private lapGoal(): { text: string; reached: boolean } | null {
    const slower = this.slowerNow;
    if (slower !== null) return { text: this.slowerMark(slower), reached: false };
    const rules = this.lapRules;
    return rules?.count ? streakMark(this.lapStreak, rules.inRow) : null;
  }

  /** The tempo at `percent` as one to go to: "→♩63". */
  private slowerMark(percent: number): string {
    return `${MARK.to}${tempoMark((this.chart.tempoMap[0]!.bpm * percent) / 100, false, this.beatQuarters)}`;
  }

  /** Art rows of the tools strip, with the ramp strip under it while it is shown. */
  private get toolRows(): number {
    return TOOLS_BAR + (this.rampShown ? RAMP_BAR : 0);
  }

  /**
   * The tempo ramp of a section (core_03.AC5), one cycling button per value: the step and its unit, the laps per step,
   * Clean (lit: only a clean lap steps up) and the target and its unit. A unit button switches BPM and %. A change
   * applies from the next lap and does not start the lap over. The mouse wheel over a value turns it by one.
   * AX-3 provisional: the ramp sits on a second strip under the tools, which shows only while a section is played.
   */
  private drawRamp(y = TOP_BAR + TOOLS_BAR + RAMP_BAR / 2 - 1, make: (options: PixelButtonOptions) => PixelButton = (options) => this.button(options)): void {
    const h = BAR_BUTTON_HEIGHT;
    const ramp = this.startData.ramp ?? DEFAULT_RAMP;
    const base = this.chart.tempoMap[0]!.bpm;
    let x = BAR_EDGE;
    this.rampWheel = [];
    const add = (label: string, tooltip: string, onClick: () => void, active?: boolean, wheel?: 'step' | 'every' | 'target') => {
      const w = Math.max(STEP_WIDTH, measure(drawnText(label)) + 10);
      const button = make({ x: x + w / 2, y, width: w, height: h, label, tooltip, onClick });
      if (active !== undefined) button.setActive(active);
      if (wheel) this.rampWheel.push({ button, scroll: (direction) => set(scrollRamp(ramp, wheel, direction, base)) });
      x += w + BAR_GAP;
    };
    const unit = (u: TempoRamp['stepUnit']) => t(u === 'bpm' ? 'practice.unitBpm' : 'practice.unitPercent');
    const set = (next: TempoRamp) => {
      this.startData = { ...this.startData, ramp: next };
      this.keepMarks();
      this.redraw();
    };
    add(t('practice.rampStep', { n: ramp.step }), t('practice.rampStepHint'), () => set({ ...ramp, step: nextChoice(RAMP_CHOICES.step[ramp.stepUnit], ramp.step) }), ramp.step > 0, 'step');
    add(unit(ramp.stepUnit), t('practice.unitHint'), () => set(toggleUnit(ramp, 'step', base)));
    add(t('practice.rampEvery', { n: ramp.every }), t('practice.rampEveryHint'), () => set({ ...ramp, every: nextChoice(RAMP_CHOICES.every, ramp.every) }), undefined, 'every');
    add(t('practice.rampClean'), t('practice.rampCleanHint'), () => set({ ...ramp, onlyClean: !ramp.onlyClean }), ramp.onlyClean);
    add(t('practice.rampTarget', { n: ramp.target }), t('practice.rampTargetHint'), () => set({ ...ramp, target: nextTarget(ramp, base) }), undefined, 'target');
    add(unit(ramp.targetUnit), t('practice.unitHint'), () => set(toggleUnit(ramp, 'target', base)));
  }

  /** Art rows of the grind's row under the staff (ft_1_67 rule 11); none on any other play. */
  private get grindRows(): number {
    return this.learn instanceof GrindSession ? GRIND_ROW.rows : 0;
  }

  /** The grind's lap waits for ▶ or any key before its click counts in (ft_1_67 rule 11); the keys are not judged meanwhile. */
  private grindWaits = false;
  /** The first chip in sight of the grind's row once an arrow turned it; null: where the chip worked on is in sight. */
  private grindFirst: number | null = null;

  /** A director's run begins with its click (ft_1_35 rule 4), or waits for the student's start (`grindWaits`); not while the game plays the piece. */
  private startLap(): void {
    if (!(this.learn instanceof LapSession) || this.listening) return;
    if (this.learn instanceof GrindSession && this.learn.waits) {
      this.grindWaits = true;
      this.guarded.setMuted(true);
    } else this.startTempoClick(this.learn);
  }

  /** ▶, Enter, the space bar or any key: the click counts the lap in. */
  private startGrindLap(): void {
    const learn = this.learn;
    if (!this.grindWaits || this.leaving || this.atDoor || !(learn instanceof GrindSession)) return;
    // ▶ is the student's turn (ft_1_26.AC13)
    if (this.teacherPlays) this.setTeacherPlays(false);
    this.grindWaits = false;
    if (this.picking !== null) this.cancelPicking();
    this.guarded.setMuted(false);
    this.startTempoClick(learn);
    this.redraw();
  }

  /** The grind goes on from `state`, as the student set it: another chip, another tempo, another loop. */
  private restartGrind(state: GrindState): void {
    if (!(this.learn instanceof GrindSession) || state === this.learn.state || this.leaving) return;
    this.leaving = true;
    this.stopMetronome();
    restartScene(this, { ...this.startData, ...this.carry(), grind: state, listen: false });
  }

  /** The strip's setup of the grind's lap (ft_1_67 rule 11): the loop's ends (core_03), and for a Tempo mistake the tempo it starts at. */
  private grindActions(learn: GrindSession): ToolbarItem[] {
    const name = t('practice.section');
    const section: ToolbarItem = { label: name, icon: TOOL_ICONS.section, tooltip: hotkeyLabel(name, 'section'), active: this.picking !== null, onClick: () => (this.picking === null ? this.startPicking() : this.cancelPicking()) };
    if (learn.stage !== 'tempo') return [section];
    const range = learn.tempoRange;
    return [
      section,
      this.tempoItem(learn.percent, hotkeyLabel(metronomeMarkText(learn.clickBpm, this.beatQuarters), 'tempo'), {
        range, next: (percent, way) => Math.min(range.max, Math.max(range.min, percent + way * range.step)), less: t('practice.slower'), commit: (percent) => this.restartGrind(learn.withTempo(percent)),
      }),
    ];
  }

  /** The tempo of a Tempo mistake's lap, gold below Performance's, as the Tempo layer writes it; none for the other stages. */
  private grindTempoText(learn: GrindSession): SceneText | null {
    if (learn.stage !== 'tempo') return null;
    const colour = learn.percent < learn.context.target ? C.goldLight : C.white;
    return this.sceneText(0, 0, `${metronomeMarkText(learn.clickBpm, this.beatQuarters)}${this.rampedUp ? ` ${MARK.up}` : ''}`, { color: colour, shadow: C.groove }).setName('passTempo');
  }

  /** A press on a bar with a mistake picks its chip (ft_1_67 rule 11): the next one of that bar when it is the one worked on. */
  private pickGrindBar(learn: GrindSession, bar: number): void {
    const { at } = learn.state;
    const here = learn.chips.flatMap((c, i) => (c.bar === bar && !c.cleared ? [i] : []));
    const next = here.find((i) => i > at) ?? here[0];
    if (next !== undefined && next !== at) this.restartGrind(learn.withChip(next));
  }

  /**
   * The grind's row under the staff (ft_1_67 rule 11): the mistakes as chips, the one worked on lit, a cleared one ticked in its
   * place; the rings of the laps held; ▶ while the click waits to count in. The same mistakes are marked on the staff.
   */
  private drawGrindRow(learn: GrindSession, top: number, layer: Phaser.GameObjects.Container, make = (options: PixelButtonOptions) => this.buttonOn(layer, options)): void {
    const { width } = this.px;
    const { chips, rings } = learn;
    const { at } = learn.state;
    const meter = meterAt(this.fullChart.meterMap, 0);
    // the chip worked on last, so its column lies over the others
    this.playSession.setSpots(chips.filter((c) => !c.cleared).sort((a, b) => Number(a.current) - Number(b.current)));
    const first = this.grindFirst ?? chipWindow(width, chips.length, at, 0);
    const row = grindRow(width, top, chips.length, first, rings.of);
    const picture = (box: { x: number; y: number }, icon: SharpIcon, name: string) => layer.add(new SharpImage(this, box.x, box.y, icon, new Map(), layer.scaleX).setName(name));
    const press = (box: Rect, label: string, onClick: () => void) => make({ ...rectCentre(box), label, tooltip: label, picture: createBitmap(box.w, box.h), onClick });
    for (const { index, box } of row.chips) {
      const chip = chips[index]!;
      const names = { stage: t(LAYER_NAME[chip.stage]), bar: printedBar(this.fullChart, chip.bar) };
      picture(box, chipShape(box, chip, meter), `chip:${chip.stage}:${chip.bar}:${chip.cleared ? 'cleared' : chip.current ? 'current' : 'open'}`);
      // a cleared chip only says so
      press(box, chip.cleared ? t('grind.chipCleared', names) : t('grind.chip', { ...names, count: chip.count }), () => {
        if (!chip.cleared && index !== at) this.restartGrind(learn.withChip(index));
      });
    }
    if (row.arrows) {
      const last = chips.length - row.chips.length, by = Math.max(1, row.chips.length - 1);
      const turn = (box: Rect, label: string, way: -1 | 1, to: number) => {
        // no arrow at the row's end
        if (to === first) return;
        picture(box, arrowShape(box, way), `turn:${way < 0 ? 'before' : 'after'}`);
        press(box, label, () => { this.grindFirst = to; this.redraw(); });
      };
      turn(row.arrows.before, t('grind.earlier'), -1, Math.max(0, first - by));
      turn(row.arrows.after, t('grind.later'), 1, Math.min(last, first + by));
    }
    const area = row.ringsBox, held = `rings:${rings.held}/${rings.of}`;
    if (row.rings.length > 0) picture(area, { width: area.w, height: area.h, parts: ringsShape(row.rings.map((r) => ({ ...r, cx: r.cx - area.x, cy: r.cy - area.y })), rings.held) }, held);
    else {
      const text = this.sceneText(0, 0, countMark(rings.held, rings.of), { color: C.white, shadow: C.groove }).setName(held);
      text.setPosition(Math.floor(area.x + area.w - text.width), Math.floor(area.y + (area.h - text.height) / 2));
      layer.add(text);
    }
    if (!this.grindWaits) return;
    picture(row.start, playShape(row.start.w, true), 'grindStart');
    press(row.start, t('grind.count'), () => this.startGrindLap());
  }

  /** The prizes earned in learning the piece, in a column at the top right of the staff's sheet (ft_1_32.AC4, AC19, d287). */
  private drawPrizes(): void {
    // the plays that end the learning, from the first of them on: no run before them fills a circle (ft_1_32 rule 19, ft_1_31 rule 8)
    const plays = this.learn instanceof LearnSession ? (this.learn.atPlays ? this.learn.plays : null) : this.introPlays;
    if (plays) this.playSession.showPlays(plays);
    if (!this.learn) return;
    // the Tempo layer's metronome mark and each bar's tick (ft_1_35 rule 13), the run's bars lit
    if (this.learn instanceof AutotrainSession) {
      const tempo = this.learn.tempoRewards();
      this.playSession.showTempoPrizes(tempo, this.learn.tempoFocus);
      return;
    }
    // the grind wins no prize (ft_1_67 rule 11): its row and its marks on the staff say how far it is
    if (this.learn instanceof GrindSession) return;
    // the Touch quest's sign is on the map and the card (ft_1_68 rule 3)
    if (this.learn instanceof TouchSession) return;
    // Performance's final double barline (ft_1_67 rule 8); every run is for it
    if (this.learn instanceof PerformanceSession) {
      this.playSession.showPerformancePrizes(this.learn.performanceRewards(), { barline: true });
      this.playSession.showPlays(this.learn.days);
      return;
    }
    // Pulse's rests and time signature (ft_1_64 rule 9)
    if (this.learn instanceof PulseSession) {
      const pulse = this.learn.pulseRewards();
      this.playSession.showPulsePrizes(pulse, this.learn.pulseFocus(pulse));
    } else {
      const rewards = this.learn.rewards();
      this.rewardsData = rewards;
      this.playSession.showPrizes(rewards, this.learn.prizeFocus(rewards));
    }
    if (this.signArrives) {
      const left = this.signArrives === 'gaveWay' ? this.fullChart.meterMap[0] ?? null : null;
      this.playSession.arriveSign(left);
      // while the hands play on the sign stays, so the student sees why those keys start nothing
      this.guarded.dropPlayingOn(this.lastKeyMs, () => this.playSession.arriveSign(left));
    }
    this.signArrives = null;
  }

  /** Leave for the Analyze screen of this piece; the metronome and the loop timer stop first. */
  private openAnalysis(): void {
    this.stopMetronome();
    this.loopTimer?.remove();
    // Back opens the piece again as it was being practised: its section, hand and tempo (core_10.AC8)
    const { section, hand, ramp, fromSong, lap, moved } = withoutTurns(this.startData);
    startScene(this, 'analyze', { chartId: this.fullChart.id, from: { percent: this.percent, ...(moved ? { moved } : {}), ...(section ? { section } : {}), ...(hand ? { hand } : {}), ...(ramp ? { ramp } : {}), ...(fromSong ? { fromSong } : {}), ...(bandOf(fromSong) && lap !== undefined ? { lap } : {}) } });
  }

  /** The piece's chords and backing track (ft_1_81 rule 10); Back opens the piece again as it was being practised. */
  private openBacking(): void {
    this.stopMetronome();
    this.loopTimer?.remove();
    startScene(this, 'backing', { piece: { ...this.startData, chartId: this.fullChart.id, percent: this.percent } });
  }

  /** The strip under the top bar: the metronome click, the tempo percent, and marking a section to practise. */
  private drawTools(): void {
    if (this.asWritten) return;
    // learning has nothing to set here: its prizes are on the staff (d287); the Tempo layer shows its pass tempo (ft_1_35 rule 15)
    if (this.learn instanceof AutotrainSession) this.drawPassTempo(this.learn);
    if (this.learn instanceof PerformanceSession) this.drawPerformanceText(this.learn);
    if (this.learn) return;
    const y = TOP_BAR + TOOLS_BAR / 2;
    const h = BAR_BUTTON_HEIGHT;
    let x = BAR_EDGE;
    const place = (w: number) => {
      const centre = x + w / 2;
      x += w + BAR_GAP;
      return centre;
    };
    const bpmText = stripBpmLabel(this.chart.tempoMap[0]!.bpm, { tempoMode: this.transport !== null, percent: this.percent, clickOn: this.clickOn, offset: this.clickOffset, beatQuarters: this.beatQuarters });
    // Pictures, not words: each button's name and key are its label (read by tests) and its tooltip.
    // Wait (a fermata) or Tempo (a running note); a press switches and starts the piece over in the other mode
    // a third press starts Tempo mode on the first note with no count-in (core_01.AC10)
    const play = this.modeShown;
    const choice = playChoiceOf(play);
    this.button({
      x: place(ICON_WIDTH), y, width: ICON_WIDTH, height: h, label: t(MODE_LABEL[choice]), icon: TOOL_ICONS[choice], iconOnly: true, tooltip: modeTooltip(choice),
      onClick: () => this.switchMode(),
    });
    // the metronome, lit while it clicks
    const clickLabel = this.clickTooltip();
    this.button({ x: place(ICON_WIDTH), y, width: ICON_WIDTH, height: h, label: t('practice.click'), icon: TOOL_ICONS.click, iconOnly: true, tooltip: clickLabel, onClick: () => this.toggleClick() }).setActive(this.clickOn);
    // Tempo mode: start over after two bars with nothing played right, lit while on (core_01.AC11)
    if (this.transport) {
      this.button({ x: place(ICON_WIDTH), y, width: ICON_WIDTH, height: h, label: t('practice.autoReset'), icon: TOOL_ICONS.autoReset, iconOnly: true, tooltip: t('practice.autoReset'), onClick: () => this.toggleAutoReset() })
        .setActive(play.autoReset === true);
    }
    const tempo = this.tempoAction();
    this.mountSlide(this.button({ x: place(TEMPO_WIDTH), y, width: TEMPO_WIDTH, height: h, label: tempo.label, offered: tempo.offered === true, tooltip: tempo.tooltip!, tail: SLIDE_TAIL, onClick: () => this.openSlide('tempo') }), tempo.slide!);
    x += BPM_PAD;
    // the piece's own BPM, in Wait mode too; in Tempo mode the effective BPM follows the percent
    const bpm = this.sceneText(x, y - TEXT_RISE, bpmText, { color: C.white, shadow: C.groove });
    this.root.add(bpm);
    x += bpm.width + BPM_PAD;
    // A | -> | B: lit while a section is being marked or played; a press then goes back to the whole piece
    const section = this.startData.section;
    const sectionName = t(section ? 'practice.whole' : 'practice.section');
    this.button({
      x: place(SECTION_WIDTH), y, width: SECTION_WIDTH, height: h, label: sectionName, icon: TOOL_ICONS.section, iconOnly: true, tooltip: hotkeyLabel(sectionName, 'section'),
      onClick: () => (section ? this.backToWhole() : this.startPicking()),
    }).setActive(this.picking !== null || section !== undefined);
    if (!this.preview) {
      // the analysis of the whole piece: where it is tricky and what to practise (core_10)
      const analyze = analyzeWidth();
      this.button({ x: this.px.width - BAR_EDGE - analyze / 2, y, width: analyze, height: h, label: t('analyze.button'), onClick: () => this.openAnalysis() });
    }
  }

  /**
   * Wait or Tempo, saved for the player like the other play settings, starts the piece over from the top in the new mode. The
   * click starts as that mode's default (on in Tempo, off in Wait), not as it was.
   */
  private switchMode(): void {
    this.setMode(PLAY_CHOICES[(PLAY_CHOICES.indexOf(playChoiceOf(this.modeShown)) + 1) % PLAY_CHOICES.length]!);
  }

  /** Play from now on in `choice` (a pick in the mode menu, or the next one on a press of the cell or its key). */
  private setMode(choice: PlayChoice): void {
    if (this.locked) return; // the check-up, the intro and learning play as given (ft_1_27.AC2, ft_1_31.AC3, ft_1_32)
    const profiles = contextOf(this).profiles;
    if (playChoiceOf(this.modeShown) === choice) return;
    // the student's band goes with the student or keeps the beat, for as long as they come from its page
    // (in Wait mode they are out, and come back with the next mode, unless the student sent them out)
    const from = this.musicians ? bandOf(this.startData.fromSong) : null, own = from?.out === 'sent' ? null : from;
    if (own) this.startData.fromSong = { ...withoutLead(withoutOut(own)), ...(choice === 'follow' ? { leads: true } : {}), ...(choice === 'wait' ? { out: 'waits' as const } : {}) };
    // a mode that waits has no band, and nobody to take turns with (ft_1_81 rules 16, 18)
    else if (choice === 'wait' || choice === 'follow') {
      this.startData = withoutTurns(this.startData);
      this.setBand(false);
    }
    this.stopMetronome();
    this.loopTimer?.remove();
    // what they chose for playing alone stays as it is
    void (own && choice === 'follow' ? Promise.resolve() : profiles.updatePlaySettings(choiceSettings(choice))).then(() => {
      restartScene(this, { ...this.startData, ...this.carry(), click: undefined, clickOffset: 0, lap: 0, lapStreak: NO_LAPS });
    });
  }

  /** The click's tooltip, with why its keys do nothing now: the tempo follows the player, or Tempo mode keeps the music's pulse. */
  private clickTooltip(): string {
    const name = hotkeyLabel(t('practice.click'), 'click');
    if (followsPlayer(this.playSettings())) return `${name}. ${t('practice.clickFollow')}`;
    return this.transport ? `${name}. ${t('practice.clickTempoMode')}` : name;
  }

  private toggleClick(): void {
    if (followsPlayer(this.playSettings())) {
      // the metronome crossed: no click while the tempo follows the player (core_01.AC13, d312; the button's tooltip says why)
      this.playSession.say(MARK.wrong, MESSAGE_MS, false, TOOL_ICONS.click);
      return;
    }
    this.clickOn = !this.clickOn;
    const context = contextOf(this);
    const metronome = context.audio.metronome;
    if (!this.clickOn) {
      this.stopClick();
    } else if (this.transport) {
      // Tempo mode: join the beat grid of the count-in on its next beat (the update loop starts it before the first key only after the start)
      const plan = this.transport.metronomeFrom(context.audio.clock.nowMs());
      if (plan) {
        metronome.start(plan);
        this.metronomeOn = true;
      }
    } else {
      metronome.start(clickPlan(this.chart, this.percent, this.clickOffset));
      this.metronomeOn = true;
    }
    this.redraw();
  }

  private setPercent(percent: number): void {
    if (this.locked) return; // the check-up, the intro and learning play as given (ft_1_27.AC2, ft_1_31.AC3, ft_1_32)
    this.stopMetronome();
    // at an end (the wheel, or a press before the dimmed cell is drawn) nothing changes and nothing starts over
    if (clampTempoPercent(percent) === this.percent) return;
    // kept at once: a second press before the restart happens (a double click) steps on from this one
    this.percent = clampTempoPercent(percent);
    // a new tempo percent starts the click speed afresh
    // and its laps in a row are counted afresh (core_03 rule 11)
    restartScene(this, { ...this.startData, percent: this.percent, ...this.carry(), clickOffset: 0, lapStreak: NO_LAPS });
  }

  /** Shift+= / Shift+-: the click 5 beats a minute faster or slower. Wait mode only; in Tempo mode the click is the pulse of the music. */
  private stepClick(direction: 1 | -1): void {
    if (this.transport) {
      // the metronome crossed: in Tempo mode the click is the music's pulse (d312; the button's tooltip says why)
      this.playSession.say(MARK.wrong, MESSAGE_MS, false, TOOL_ICONS.click);
      return;
    }
    const pieceBpm = this.chart.tempoMap[0]!.bpm;
    this.clickOffset = stepClickOffset(this.clickOffset, direction, pieceBpm, this.percent, this.beatQuarters);
    const bpm = clickBpm(pieceBpm, this.percent, this.clickOffset);
    if (this.metronomeOn) (contextOf(this)).audio.metronome.setBpm(bpm);
    // a chip: the metronome and its BPM (d312)
    this.playSession.say(String(beatTempo(bpm, this.beatQuarters)), MESSAGE_MS, false, TOOL_ICONS.click);
    this.redraw();
  }

  /** A, and the soft background, on the first bar once it is tapped; A and B over the section being practised. */
  private markSection(): void {
    const staffView = this.playSession.staffView;
    if (!staffView) return;
    const armed = this.picking === null ? this.armedBar : null;
    if (armed !== null) {
      // a bar pressed once: tinted under ▶ over the marks it has (core_03 rule 8), until the second press starts there
      const shown = this.plainSectionMarks();
      staffView.setSectionMarks({ tint: [...(shown?.tint ?? []), armed], letters: [...(shown?.letters ?? []).filter((l) => l.bar !== armed), { bar: armed, text: t('practice.markFrom') }] });
      return;
    }
    staffView.setSectionMarks(this.plainSectionMarks());
  }

  /** The marks of the section, the start mark or the start over, with no bar pressed once. */
  private plainSectionMarks(): SectionMarks | null {
    const marks = this.ownSectionMarks();
    const { turns } = this.startData;
    if (!turns || this.picking !== null) return marks;
    // the steps the left hand has climbed, and over the last bar the swap that comes as it ends (ft_1_81 rule 18)
    const climbed = this.playsPartner ? [{ bar: 0, text: helperTicks(turns.step, PARTNER_STEPS.length - 1) }] : [];
    return { tint: [], ...marks, letters: [...(marks?.letters ?? []), ...climbed, ...(this.swapsParts ? [{ bar: this.chart.bars.length - 1, text: MARK.swap }] : [])] };
  }

  /** The marks of the run or section, with the sign of why the run is asked again (ft_1_32 rule 22). */
  private ownSectionMarks(): SectionMarks | null {
    const marks = this.runOrSectionMarks();
    const why = this.carriedAgain, start = this.countAhead;
    if ((!this.learn || !why) && start === null) return marks;
    return { tint: [], letters: [], ...marks, ...(this.learn && why ? { again: { bar: this.learn.run.firstBar, why } } : {}), ...(start !== null ? { start } : {}) };
  }

  /** The beats counted in once the student presses any key, while a Tempo play waits for it (core_01.AC16): the staff says that this key is no note yet. */
  private get countAhead(): number | null {
    if (this.listening || this.teacherPlays || this.picking !== null || (this.playSettings().tempoStart ?? 'anyKey') !== 'anyKey') return null;
    return this.transport?.countAhead ?? null;
  }

  private runOrSectionMarks(): SectionMarks | null {
    if (this.learn instanceof AutotrainSession) return this.tempoRunMarks(this.learn);
    // the grind's loop framed (ft_1_67 rule 11); while its ends are marked, the marks of a section
    if (this.learn instanceof GrindSession && this.picking === null) return { tint: [], letters: [], run: { first: this.learn.tempoRun.firstBar, last: this.learn.tempoRun.lastBar, text: '' } };
    // a missed note's loop, or Pulse's hardest bars, framed, with the clean laps made and still to make (ft_1_32 rule 24, ft_1_64 rule 19, d312)
    const run = this.looping ? this.learn!.run : null;
    if (run?.loop) return { tint: [], letters: [], run: { first: run.firstBar, last: run.lastBar, text: `${MARK.lap} ${helperTicks(run.loop.clean, (this.learn instanceof PulseSession ? PULSE_LOOP_RULES : NOTE_LOOP_RULES).clean)}` } };
    // the intro's lesson has no section's marks: nobody marked its bars, and its ticks count its plays (ft_1_31 rule 8)
    if (this.intro) return null;
    if (this.picking === 'last') {
      return { tint: [this.firstPicked], letters: [{ bar: this.firstPicked, text: t('practice.markStart') }] };
    } else if (this.picking === null && this.startData.section?.from) {
      return { tint: [], letters: [{ bar: 0, text: t('practice.markFrom') }] };
    } else if (this.picking === null && this.startData.section) {
      const last = this.chart.bars.length - 1;
      // A carries the tempo and the lap, so a rising ramp is seen where the section begins: "A ♩77▲ ↻3" (d312)
      const mission = this.startData.snippet;
      // a snippet's goal reached turns its count gold, written apart after the mark (ft_Y_21 rule 6)
      // a helper's ticks to earn: ✓ for each clean play made, then the plays still to make (d312)
      const asked = this.startData.helper;
      // the student's own marked bars count the clean laps in a row, or name a slower tempo (rule 11)
      const laps = this.startData.turns ? null : this.lapGoal();
      const goal = mission ? snippetGoalMark(mission.snippet, mission.progress, this.beatQuarters) : asked ? helperTicks(asked.clean, asked.plays) : (laps?.text ?? '');
      const gold = mission !== undefined ? goalReached(mission.snippet, mission.progress) : laps?.reached === true;
      const start = `${t('practice.markStart')} ${tempoMark(this.bpmNow, this.rampedUp, this.beatQuarters)} ${lapMark((this.startData.lap ?? 0) + 1)}${goal && !gold ? ` ${goal}` : ''}`;
      return { tint: [], letters: [{ bar: 0, text: start, ...(gold ? { goal } : {}) }, { bar: last, text: t('practice.markEnd') }] };
    } else if (this.roundMark !== null) {
      return { tint: [], letters: [{ bar: 0, text: this.roundMark }] };
    } else if (this.startedOver) {
      // the play starts again from bar 1: ↻ over it a while (d312)
      return { tint: [], letters: [{ bar: 0, text: MARK.lap }] };
    } else {
      return null;
    }
  }

  /**
   * Turn the staff's page (the arrow keys, Page Up / Page Down, the wheel): while a section is being marked, the page to
   * mark on; otherwise a look at another page, and the next key judged turns back to the lit notes.
   * AX-3 provisional: a look only, the play goes on where it was; two presses on a bar of that page start the play there (`startFrom`).
   */
  private turnPage(step: number): void {
    const strip = this.playSession.staffView;
    if (strip?.scrolls) {
      // a strip glides a window of lines (ft_0_16 rule 12), while a section is being marked too
      this.disarmBar();
      strip.scrollPage(step > 0 ? 1 : -1);
      return;
    }
    if (this.picking !== null) {
      this.turnPickPage(step);
      return;
    }
    const { layout, staffView } = this.playSession;
    // a bar pressed once is not carried to another page, where its ▶ would not be seen
    this.disarmBar();
    if (layout && staffView) staffView.showPage(staffView.currentPage + step);
  }

  /** Turn the page while a section is being marked (the page buttons, or the arrow keys). */
  private turnPickPage(step: number): void {
    const layout = this.playSession.layout;
    if (this.picking === null || !layout) return;
    const page = Math.max(0, Math.min(layout.pageCount - 1, this.pickPage + step));
    if (page === this.pickPage) return;
    this.pickPage = page;
    this.redraw();
  }

  private startPicking(): void {
    // the student may move the ends of the grind's loop (ft_1_67 rule 11)
    if (this.locked && !(this.learn instanceof GrindSession)) return; // the check-up, the intro and learning play as given (ft_1_27.AC2, ft_1_31.AC3, ft_1_32)
    this.pickPage = this.playSession.staffView?.currentPage ?? 0;
    this.picking = 'first';
    this.chord = { phase: 'first', digits: '' };
    this.say(t('practice.pickStart'));
    this.redraw();
  }

  private cancelPicking(): void {
    this.picking = null;
    this.chord = IDLE;
    this.chordTimer?.remove();
    this.say('');
    const runs = this.runAfterMarking && !this.atDoor;
    this.runAfterMarking = false;
    if (runs) restartScene(this, { ...this.startData, ...this.carry() });
    else this.redraw();
  }

  /** A tap on the staff: while marking a section the first, then the last bar (then the scene starts over on that part); otherwise the play starts from the bar. */
  private onTap(pointer: Phaser.Input.Pointer): void {
    // a press in the focus only brings the screen back (ft_0_09 rule 1)
    if (this.staffFocus) return;
    if (this.learnedGoOn) {
      this.learnedGoOn();
      return;
    }
    if (this.hearing && !this.menuOpen && !this.pointerOnButton(pointer)) {
      this.endHearing();
      return;
    }
    const { layout, staffView } = this.playSession;
    // a press while the bubble or a menu is open is theirs: it never starts the play from a bar under them
    if (!layout || !staffView || this.isBubblePress(pointer) || this.menuOpen) return;
    // a press on a button over the staff (the page buttons, with the band) is the button's
    if (this.pointerOnButton(pointer)) return;
    const top = this.staffTop();
    // on a strip only the window's lines can be pressed, at the strip's scroll
    const view = layout.scroll?.view;
    const outside = view !== undefined && (pointer.y < top || pointer.y >= top + view);
    const bar = outside ? null : barAtPoint(layout, pointer.x, pointer.y - top + staffView.scrollY, staffView.currentPage);
    // a press on the paper beside the bars takes back a bar pressed once
    if (bar === null) {
      this.disarmBar();
      return;
    }
    if (this.picking === null && this.learn instanceof GrindSession) {
      this.pickGrindBar(this.learn, bar);
      return;
    }
    if (this.picking === null) {
      // the first press on a bar only shows where the play would start (no silent jump, d286); a second press on it starts
      if (!this.canStartFrom(bar)) return;
      if (this.armedBar === bar) {
        this.armedBar = null;
        this.startFrom(bar);
        return;
      }
      this.armedBar = bar;
      this.markSection();
      return;
    }
    this.pickBar(bar);
  }

  /** The top of the staff's picture, in screen pixels. */
  private staffTop(): number {
    return this.staffOrigin ?? this.mainTop + (TOP_BAR + this.toolRows) * this.px.scale;
  }

  /** The first, then the last bar of the section being marked. */
  private pickBar(bar: number): void {
    this.armedBar = null;
    if (this.picking === 'first') {
      this.firstPicked = bar;
      this.picking = 'last';
      this.chord = { phase: 'last', first: bar, digits: '' };
      this.say(t('practice.pickEnd'));
      this.markSection();
      return;
    }
    this.startSection(Math.min(this.firstPicked, bar), Math.max(this.firstPicked, bar));
  }

  /**
   * A tap on a bar while the piece plays: the play starts over from that bar, marked with the start mark,
   * and loops from there to the end as a section does (no XP). A tap on the marked bar takes
   * the mark away; with no mark a tap on the first bar starts the piece over. Not in a section marked with A and B, while the game plays the piece, at the check-up, or
   * after a tap on bars that hold only rests.
   * AX-3 provisional: the mark lasts while the piece is open, and the Section button or R take it away too.
   */
  private startFrom(tapped: number): void {
    if (!this.canStartFrom(tapped)) return;
    const section = this.startData.section;
    // a tap on the marked bar, or on the first bar of the piece, takes the mark away (the whole piece from bar 1)
    if (section && tapped === 0) {
      this.backToWhole();
      return;
    }
    // on a section's staff the bars are counted from its first bar
    const bar = tapped + (section?.first ?? 0);
    const last = this.fullChart.bars.length - 1;
    if (bar === 0) {
      this.resetPlay(this.teacherPlays);
      return;
    }
    this.stopMetronome();
    restartScene(this, { ...this.startData, section: { first: bar, last, from: true }, lap: 0, sectionLog: undefined, rampLaps: 0, ...this.carry(), lapStreak: NO_LAPS });
  }

  /** Whether a press is on the strip's window (ft_0_16 rule 12), where a drag scrolls the sheet; not on a button or a menu. */
  private onSheet(pointer: Phaser.Input.Pointer): boolean {
    const { layout, staffView } = this.playSession;
    if (!layout?.scroll || !staffView?.scrolls || this.staffOrigin === null || this.menuOpen || this.isBubblePress(pointer) || this.pointerOnButton(pointer)) return false;
    return pointer.y >= this.staffOrigin && pointer.y < this.staffOrigin + layout.scroll.view;
  }

  /** Take back a bar pressed once (core_03 rule 8), if there is one. */
  private disarmBar(): void {
    if (this.armedBar === null) return;
    this.armedBar = null;
    this.markSection();
  }

  /** Whether a tap on this bar (counted on the staff shown) can start the play there (`startFrom`). */
  private canStartFrom(tapped: number): boolean {
    return !this.atDoor && this.startsAt(tapped);
  }

  /** The same while the play stands still. */
  private startsAt(tapped: number): boolean {
    const section = this.startData.section;
    if (this.leaving || this.listening || this.checkup || this.learn || (section && !section.from)) return false;
    if (section && tapped === 0) return true;
    const bar = tapped + (section?.first ?? 0);
    return bar === 0 || sectionHasNotes(this.fullChart, bar, this.fullChart.bars.length - 1);
  }

  private startSection(first: number, last: number): void {
    if (!sectionHasNotes(this.fullChart, first, last)) {
      // nothing to play there (rests only): the first bar stays, and the player picks another last bar
      this.picking = 'last';
      this.chord = { phase: 'last', first: this.firstPicked, digits: '' };
      this.say(t('practice.sectionEmpty'));
      this.markSection();
      return;
    }
    this.picking = null;
    this.chord = IDLE;
    if (this.learn instanceof GrindSession) {
      this.restartGrind(this.learn.withLoop(first, last));
      return;
    }
    // the ramp set in this piece holds for newly marked bars too, on a later visit as within one (rule 12)
    // a ramp proposed with a section from Analyse stays with that section; own pieces tried out in the maker keep nothing
    const { ramp, section } = this.startData;
    const kept = contextOf(this).profiles.markedBarsOf(this.fullChart.id)?.ramp;
    this.playMarked({ first, last }, this.percent, this.keepsMarks ? kept ?? (section?.from ? ramp : undefined) : ramp);
  }

  /** Play bars the student marked, from their first lap, and keep them with the piece (core_03 rule 12). */
  private playMarked(section: { first: number; last: number }, percent: number, ramp: TempoRamp | undefined): void {
    this.stopMetronome();
    if (this.keepsMarks) void this.watchSave(MARKS_SAVE, contextOf(this).profiles.keepMarkedBars(this.fullChart.id, section, percent, ramp));
    restartScene(this, { ...this.startData, section: { ...section, marked: true }, percent, ramp, lap: 0, sectionLog: undefined, rampLaps: 0, ...this.carry(), lapStreak: NO_LAPS });
  }

  /** Whether marked bars are kept with the piece here: not in the maker's try-out, nor where a snippet or a helper asks for bars of its own. */
  private get keepsMarks(): boolean {
    return !this.preview && !this.locked && this.startData.snippet === undefined && this.startData.helper === undefined;
  }

  /**
   * The marked bars being played keep their tempo and ramp with the piece as these change (core_03 rule 12). Only the bars the
   * student marked: a section opened from Analyse, a song or an ask leaves the ones kept as they are.
   */
  private keepMarks(): void {
    const { section, ramp } = this.startData;
    if (!section?.marked || !this.keepsMarks) return;
    void this.watchSave(MARKS_SAVE, contextOf(this).profiles.keepMarkedBars(this.fullChart.id, section, this.percent, ramp));
  }

  /** The bubble's way back to the bars marked last in this piece (core_03 rule 12), while the whole piece plays; its picture and tooltip name them. */
  private marksAgainItem(): ToolbarItem | null {
    const { section, turns } = this.startData;
    if ((section && !section.from) || turns || !this.keepsMarks || this.picking !== null) return null;
    const kept = marksToOffer(contextOf(this).profiles.markedBarsOf(this.fullChart.id), this.fullChart);
    if (!kept) return null;
    const first = printedBar(this.fullChart, kept.first), last = printedBar(this.fullChart, kept.last);
    const label = first === last ? t('practice.barAgain', { n: first }) : t('practice.barsAgain', { first, last });
    return { label, icon: barsAgainIcon(first === last ? String(first) : `${first}-${last}`), disabled: this.listening, onClick: () => this.playMarked({ first: kept.first, last: kept.last }, kept.percent, kept.ramp) };
  }

  /** Leave the section for the whole piece; chips over the staff then show how the section went (laps, clean laps, tempo from and to). */
  /**
   * Learning left with no piece map or song behind it: back to Kiur's book, still for learning, so the next piece picked
   * there is learned too (ft_1_32 rule 14), not played in full. A character's piece picked at the piano is learned without
   * being asked, so it goes back to the piano's book, whose next piece plays in full.
   */
  private backToLearnBook(): void {
    if (this.startData.fromSong === undefined) startScene(this, 'menu', this.startData.learn === true ? { forKiur: 'learn' } : undefined);
    else goBackFrom(this, this.startData.fromSong);
  }

  private backToWhole(): void {
    this.stopMetronome();
    const log = this.startData.sectionLog;
    const chips = log && log.laps > 0 ? sectionLogChips({ laps: log.laps, clean: log.clean, from: log.fromBpm, to: this.bpmNow }, this.beatQuarters) : undefined;
    restartScene(this, { ...this.startData, section: undefined, lap: 0, sectionLog: undefined, sectionChips: chips, ...this.carry(), lapStreak: NO_LAPS });
  }

  /**
   * The space bar (ft_1_12.AC8): the piece, or the section being practised, starts over from its first
   * bar; the click and the count-in start again (Tempo mode counts in at once). The keys judged so far stay in the
   * session's numbers; the unfinished pass earns nothing and is not scored. A section keeps its lap and its tempo ramp.
   */
  private resetPlay(teacherGoesOn = false): void {
    if (this.leaving) return;
    // a lap that waits for its start is started (ft_1_67 rule 11)
    if (this.grindWaits) {
      this.startGrindLap();
      return;
    }
    this.stopMetronome();
    // the student's turn (ft_1_26.AC13), unless the teacher only set where the piece starts
    if (!teacherGoesOn) delete this.startData.teacherPlays;
    // Kuula starts over from its first note (Kiur's new bar in the intro's lesson as that bar, counted), play from its first bar
    const intro = this.demo && this.intro ? { intro: { ...this.intro, demo: true } } : {};
    restartScene(this, { ...this.startData, ...this.carry(), ...intro, reset: true, listen: this.listening });
  }

  /**
   * The auto reset (core_01.AC11): two bars in a row with nothing played right start the play over as the
   * space bar does, but the start is waited for again (any key for the count-in, or the first note). Not while the game plays
   * the piece, a pass is ending or Kiur is at the door.
   */
  private watchMissedBars(events: readonly JudgeEvent[]): void {
    if (!this.missedBars?.push(events) || this.leaving || this.listening || this.atDoor) return;
    this.leaving = true; // the same batch may finish the piece: that pass is not scored
    // a left hand made for the student that they could not keep up with counts as a turn not clean (ft_1_81 rule 18)
    const { turns } = this.startData;
    this.stopMetronome();
    this.loopTimer?.remove();
    restartScene(this, { ...this.startData, ...this.carry(), reset: true, waitForStart: true, lapStreak: lapsAfterBreak(this.lapStreak, true), ...(this.playsPartner && turns ? { turns: { ...turns, ...nextPartnerTurn(turns, false) } } : {}) });
  }

  /** The Tempo-mode switch "start over after 2 missed bars", saved for the player (core_01.AC11); no restart needed. */
  private toggleAutoReset(): void {
    const on = contextOf(this).profiles.playSettings.autoReset !== true;
    this.missedBars = on && this.transport ? new MissedBars() : null;
    void contextOf(this).profiles.updatePlaySettings({ autoReset: on }).then(() => this.redraw());
  }

  /** One beat of the piece's meter in quarters, the note its tempo is shown in (d332, core_09.AC74): 1.5 in 6/8. */
  private get beatQuarters(): number {
    return beatQuarters(this.fullChart.meterMap[0]!, this.fullChart.ppq);
  }

  /** The tempo now, in BPM: the piece's first tempo at the tempo percent. */
  private get bpmNow(): number {
    return Math.round((this.fullChart.tempoMap[0]!.bpm * this.percent) / 100);
  }

  /** A hotkey of the practice screen (hotkeys.ts): the hint buttons and the section chord. Keys taken here do not reach the keyboard piano. */
  private onHotkey(e: KeyboardEvent): void {
    if (this.leaving || this.atDoor || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as { tagName?: string; isContentEditable?: boolean } | null;
    if (target?.isContentEditable === true || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName?.toUpperCase() ?? '')) return;
    if (this.hearing && !this.menuOpen && HEARING_KEYS.test(e.code)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) this.endHearing();
      return;
    }
    if (this.pageKey(e)) return;
    const action = actionForCode(e.code, e.shiftKey);
    const chording = this.chord.phase !== 'idle';
    const chordKey = chording && !(e.code === 'KeyR' && !e.shiftKey) && /^(Digit\d|Numpad\d|Enter|NumpadEnter|Backspace)$/.test(e.code);
    if (!action && !chordKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (action && action !== 'section') this.hotkeyDone[action]();
    else this.stepChord({ kind: 'key', code: e.code });
  }

  /** What each hotkey does; the section key is the chord's. */
  private readonly hotkeyDone: Readonly<Record<Exclude<HotkeyAction, 'section'>, () => void>> = {
    reset: () => this.resetPlay(),
    click: () => this.toggleClick(),
    clickFaster: () => this.stepClick(1),
    clickSlower: () => this.stepClick(-1),
    noteNames: () => this.toggle('noteNames'),
    fingers: () => this.toggle('fingers'),
    focus: () => this.focusKey(),
    versions: () => this.versionsKey(),
    tempo: () => this.tempoKey(),
  };

  /**
   * The arrow keys turn the staff's pages instead of moving the keyboard piano's octave, on a staff with
   * more pages; Page Up and Page Down always do. True when the key was taken.
   */
  private pageKey(e: KeyboardEvent): boolean {
    const pages = (this.playSession.layout?.pageCount ?? 1) > 1 || (this.playSession.staffView?.scrollMax ?? 0) > 0;
    if (!['PageUp', 'PageDown'].includes(e.code) && !(pages && ['ArrowLeft', 'ArrowRight'].includes(e.code))) return false;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) this.turnPage(e.code === 'ArrowLeft' || e.code === 'PageUp' ? -1 : 1);
    return true;
  }

  private stepChord(input: ChordInput): void {
    const step = chordStep(this.chord, input, this.chordContext());
    this.chord = step.chord;
    this.chordTimer?.remove();
    this.chordTimer = null;
    // a number that could still grow is taken after a pause
    if (this.chord.phase !== 'idle' && this.chord.digits !== '') this.chordTimer = this.time.delayedCall(BAR_TYPING_MS, () => this.stepChord({ kind: 'timeout' }));
    const effect = step.effect;
    switch (effect.kind) {
      case 'picking':
        this.chord = step.chord;
        this.startPicking();
        break;
      case 'first-picked': {
        this.firstPicked = (this.chord as { first: number }).first;
        this.picking = 'last';
        // a bar typed by number may be on another page: show it with its A
        const layout = this.playSession.layout;
        const bar = layout?.bars[this.firstPicked];
        if (bar && layout) this.pickPage = layout.systems[bar.system]!.page;
        this.say(t('practice.pickEnd'));
        this.redraw();
        this.playSession.staffView?.showBar(this.firstPicked);
        break;
      }
      case 'cancel':
        this.cancelPicking();
        break;
      case 'whole':
        this.backToWhole();
        break;
      case 'section':
        this.startSection(effect.first, effect.last);
        break;
      case 'rejected':
        this.say(t('practice.badBar', { first: typedBarRange(this.chordContext()).first, n: typedBarRange(this.chordContext()).last }), MESSAGE_MS);
        break;
      case 'none':
        break;
    }
  }

  private toggle(hint: keyof Hints): void {
    // the run after one with note names is played without them (ft_1_32.AC3)
    if (hint === 'noteNames' && !this.hints.noteNames && this.learn?.namesHidden) {
      // the names button shows a lock a while: no names this run (d312)
      this.namesLocked = true;
      this.redraw();
      this.time.delayedCall(MESSAGE_MS, () => {
        this.namesLocked = false;
        if (this.scene.isActive()) this.redraw();
      });
      return;
    }
    this.hints = { ...this.hints, [hint]: !this.hints[hint] };
    if (hint === 'noteNames' && this.hints.noteNames) this.learn?.namesShown();
    this.playSession.setHints(this.hints);
    this.redraw();
  }

  private pianoStatus(): string {
    const midi = (contextOf(this)).midi;
    const status = midi?.getStatus();
    if (status?.state === 'connected') return t('midi.connected', { name: status.name ?? '' });
    // the on-screen keys are hidden unless the settings screen's switch showed them (d099): point at the keys there are
    return t(contextOf(this).keyboardSwitch.shown() ? 'midi.notConnected' : 'midi.notConnectedHidden');
  }
}

/** The song map's mark of the page on screen: a white bar under the blocks, so it never covers a name nor looks like the lit part. */
function mapFrame(w: number, h: number): Bitmap {
  const box = createBitmap(w, h);
  box.pixels.fill(C.white);
  return box;
}

const fits = (text: string): number => measure(drawnText(text));

/** A blank part's hatching on the song map: dark diagonal strokes, left clear round its name (`clear` wide, centred). */
function mapHatch(w: number, h: number, clear: number): Bitmap {
  const box = createBitmap(w, h);
  const from = Math.floor((w - clear) / 2);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) if ((i + j) % 4 === 0 && (i < from || i >= from + clear)) box.pixels[j * w + i] = C.umberDark;
  }
  return box;
}
