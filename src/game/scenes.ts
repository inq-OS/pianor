import type Phaser from 'phaser';
import type { ChordTrainerData } from './ChordTrainerScene';
import type { ColourRowData } from './ColourRowScene';
import type { ColourShelfData } from './ColourShelfScene';
import type { FirstSightData } from './FirstSightScene';
import type { BackingData } from './BackingScene';
import type { BandData } from './BandScene';
import type { OwnChordsData } from './OwnChordsScene';
import type { ShapeTrainerData } from './ShapeTrainerScene';
import type { StoryPuzzleData } from './StoryPuzzleScene';
import type { AskData } from './quests/TuneRoundsScene';
import type { QuestSceneData } from './quests/FourBarsScene';
import type { EditorData } from './EditorScene';
import type { LookData } from './LookScene';
import type { NameData } from './NameScene';
import type { SongData } from './SongScene';
import type { SongsData } from './SongsScene';
import type { PracticeData } from './PracticeScene';
import type { PreviewData } from './PreviewScene';
import type { ResultsData } from './ResultsScene';
import type { SettingsData } from './SettingsScene';
import type { BeatLanesData } from './BeatLanesScene';
import type { PiecesData } from './PiecesScene';
import type { AnalyzeData } from './AnalyzeScene';
import type { LearnStatsData } from './LearnStatsScene';
import type { PieceMapReadData } from './PieceMapReadScene';
import type { PieceMapData } from './PieceMapScene';
import type { AdminData } from './AdminScene';
import type { AdminPlayersData } from './AdminPlayersScene';
import type { AdminPlayerData } from './AdminPlayerScene';
import type { CircleKey } from '../core/layout/circleOfFifths';
import type { TeacherData } from './TeacherScene';
import type { TeacherPieceData } from './TeacherPieceScene';
import type { TeacherTestsData } from './TeacherTestsScene';
import type { TeacherCalendarData } from './TeacherCalendarScene';
import type { TeacherRequestData } from './TeacherRequestScene';
import type { TeacherStatsData } from './TeacherStatsScene';
import type { TeacherSkillsData } from './TeacherSkillsScene';
import type { TeacherNotesData } from './TeacherNotesScene';
import type { TeacherPlansData } from './TeacherPlansScene';
import type { TeacherMarksData } from './TeacherMarksScene';
import type { TeacherCardsData } from './TeacherCardsScene';
import type { TestSceneData } from './TestScene';
import type { TeacherHelperData } from './TeacherHelperScene';
import type { TeacherSnippetData } from './TeacherSnippetScene';
import type { TeacherCastData } from './TeacherCastScene';
import type { TeacherKeyLightsData } from './TeacherKeyLightsScene';
import type { TeacherYoungData } from './TeacherYoungScene';
import type { TeacherLearnHelpData } from './TeacherLearnHelpScene';
import type { CircleData } from './CircleOfFifthsScene';
import type { TrainerSummaryData } from './TrainerSummaryScene';
import type { EarSessionData } from './EarSessionScene';
import type { MenuData } from './MenuScene';
import type { VisitData } from './visit/islandVisit';
import type { RoomData } from './ProfileDashboardScene';
import type { IntroData } from './IntroScene';
import type { MapData } from './KeriMapScene';
import type { LessonBookData } from './LessonBookScene';
import type { OriginalBookData } from './OriginalBookScene';
import type { RoadSceneData } from './RoadScene';
import type { LessonData } from './LessonScene';
import type { RhythmData } from './RhythmScene';
import type { KiurAsksData } from './KiurAsksScene';
import type { TeacherSightData } from './TeacherSightScene';
import type { TeacherStartLevelsData } from './TeacherStartLevelsScene';
import type { HelpData } from './HelpScene';
import type { ReportData } from './ReportScene';
import type { ProfilesData } from './ProfilesScene';
import type { GateChoiceData } from './GateChoiceScene';
import type { HomeworkCardData } from './HomeworkCardScene';
import type { ProfileGateData } from './ProfileGateScene';
import type { ProfilePasswordData } from './ProfilePasswordScene';
import type { AdminCastData } from './AdminCastScene';
import type { GeneratorBenchData } from './GeneratorBenchScene';
import type { PianoSetupData } from './PianoSetupScene';
import type { PowerUserData } from './PowerUserGateScene';

/**
 * Every scene key and the data its `init` takes (`undefined`: none). `startScene` checks both, so a renamed key or a
 * changed `init` shows up as a type error at each caller instead of a blank screen.
 */
export interface SceneData {
  'boot': undefined;
  'profiles': ProfilesData | undefined;
  'profileGate': ProfileGateData;
  'profilePassword': ProfilePasswordData;
  'profile': RoomData | undefined;
  'noteTrainer': undefined;
  'pianoSetup': PianoSetupData | undefined;
  'earTrainer': undefined;
  'shapeTrainer': ShapeTrainerData | undefined;
  'touchTrainer': undefined;
  'colourRow': ColourRowData | undefined;
  'colourShelf': ColourShelfData | undefined;
  'chordTrainer': ChordTrainerData | undefined;
  'firstSight': FirstSightData | undefined;
  'spotTheSlip': QuestSceneData;
  'mend': QuestSceneData;
  'transpose': AskData | undefined;
  'ending': AskData | undefined;
  'birdCall': AskData | undefined;
  'soft': AskData | undefined;
  'memory': AskData | undefined;
  'answer': AskData | undefined;
  'modes': AskData | undefined;
  'steady': AskData | undefined;
  'joined': AskData | undefined;
  'slow': AskData | undefined;
  'byEar': AskData | undefined;
  'rhythm': RhythmData | undefined;
  'backing': BackingData | undefined;
  'storyPuzzle': StoryPuzzleData;
  'band': BandData | undefined;
  'ownChords': OwnChordsData;
  'mixedBars': QuestSceneData;
  'wrongSignature': QuestSceneData;
  'lessonBook': LessonBookData | undefined;
  'originalBook': OriginalBookData;
  'road': RoadSceneData | undefined;
  'lesson': LessonData;
  'kiurAsks': KiurAsksData;
  'kiurTunes': undefined;
  'admin': AdminData | undefined;
  'adminGate': undefined;
  'adminPlayers': AdminPlayersData | undefined;
  'adminCast': AdminCastData | undefined;
  'generatorBench': GeneratorBenchData | undefined;
  'adminPlayer': AdminPlayerData;
  'adminPassword': undefined;
  'teacher': TeacherData | undefined;
  'teacherGate': undefined;
  'powerUserGate': PowerUserData | undefined;
  'teacherPiece': TeacherPieceData;
  'teacherTests': TeacherTestsData;
  'teacherSkills': TeacherSkillsData;
  'teacherStats': TeacherStatsData;
  'teacherCalendar': TeacherCalendarData;
  'teacherRequest': TeacherRequestData;
  'teacherNotes': TeacherNotesData;
  'teacherPlans': TeacherPlansData;
  'teacherMarks': TeacherMarksData;
  'teacherCards': TeacherCardsData;
  'test': TestSceneData;
  'teacherSnippet': TeacherSnippetData;
  'teacherHelper': TeacherHelperData;
  'teacherCast': TeacherCastData;
  'teacherKeyLights': TeacherKeyLightsData;
  'teacherYoung': TeacherYoungData;
  'teacherLearnHelp': TeacherLearnHelpData;
  'teacherSight': TeacherSightData;
  'teacherStartLevels': TeacherStartLevelsData;
  'teacherPassword': { player?: string } | undefined;
  'teacherHome': PowerUserData | undefined;
  'name': NameData;
  'look': LookData | undefined;
  'song': SongData;
  'songs': SongsData | undefined;
  'credits': undefined;
  'report': ReportData | undefined;
  'help': HelpData;
  'goodbye': undefined;
  'settings': SettingsData | undefined;
  'beat-lanes': BeatLanesData | undefined;
  'pieces': PiecesData | undefined;
  'menu': MenuData | undefined;
  'practice': PracticeData;
  'results': ResultsData;
  'analyze': AnalyzeData;
  'learn-stats': LearnStatsData;
  'pieceMap': PieceMapData | undefined;
  'pieceMapRead': PieceMapReadData;
  'editor': EditorData;
  'preview': PreviewData;
  'staff-demo': undefined;
  'art-demo': undefined;
  'kiurDoor': undefined;
  'learnResume': undefined;
  'gateChoice': GateChoiceData;
  'homeworkCard': HomeworkCardData;
  'trainerSummary': TrainerSummaryData;
  'earSession': EarSessionData;
  'earStats': undefined;
  'editorLeave': undefined;
  'intro': IntroData;
  'circle': CircleData | undefined;
  'keriMap': MapData | undefined;
  'knoll': VisitData | undefined;
  'crossroads': VisitData | undefined;
  'docks': VisitData | undefined;
  'docks-hut': VisitData | undefined;
  'docks-hut-inside': VisitData | undefined;
  'lighthouse-foot': VisitData | undefined;
  'lighthouse-back': VisitData | undefined;
  'plaza': VisitData | undefined;
  pier: VisitData | undefined;
  'pier-platform': VisitData | undefined;
  'pier-down': VisitData | undefined;
  'under-water': VisitData | undefined;
}

export type SceneKey = keyof SceneData;

/**
 * Starts scene `key` (stopping the caller) with the data its `init` takes. A scene whose data may be left out (`undefined`
 * in `SceneData`, or a data type that includes it) can be started without any.
 */
export function startScene<K extends SceneKey>(from: Phaser.Scene, key: K, ...data: undefined extends SceneData[K] ? [SceneData[K]?] : [SceneData[K]]): void {
  goTo(from, { key, data: data[0] });
}

/** A screen and what it is started with, kept as a value: where a page goes back to. */
export interface ReturnTo { key: string; data?: object | undefined }

/** `startScene` to a screen known only while the game runs. */
export function goTo(from: Phaser.Scene, to: ReturnTo): void {
  // Phaser only queues the move: a second move asked before it happens (a click, then Esc at once) would start both
  // screens, so a screen on its way out ignores it, until it shuts down or is started anew.
  if (hasLeft(from)) return;
  leaving.add(from);
  const settled = (): void => {
    leaving.delete(from);
    from.events.off('shutdown', settled);
    from.events.off('start', settled);
  };
  from.events.once('shutdown', settled);
  from.events.once('start', settled);
  // eslint-disable-next-line no-restricted-syntax -- the one place a screen is changed
  from.scene.start(to.key, freshData(to.data));
}

/** Starts `scene` over with `data`; nothing once the student has left it. */
export function restartScene(scene: Phaser.Scene, data: object): void {
  // eslint-disable-next-line no-restricted-syntax -- the one place a screen is started over
  if (!hasLeft(scene)) scene.scene.restart(data);
}

/** `Phaser.Scenes.SHUTDOWN`, as a number so that this file runs without Phaser. */
const SHUT_DOWN = 8;

/**
 * Whether `scene` is on its way out or closed. A screen that waited for a save may ask for its move after the student
 * opened another one; Phaser would start the new screen over that one, and both would take keys and clicks.
 */
export function hasLeft(scene: Phaser.Scene): boolean {
  return leaving.has(scene) || scene.sys.getStatus() === SHUT_DOWN;
}

/** The screens that asked `goTo` for a move that has not happened yet. */
const leaving = new WeakSet<Phaser.Scene>();

/** Whether `scene` asked for a move that has not happened yet: it is on its way out (an exit pressed, Esc). */
export function isLeaving(scene: Phaser.Scene): boolean {
  return leaving.has(scene);
}

/**
 * The data a scene is started with, never `undefined`: Phaser keeps a scene's last data when it is started again without
 * any, so a scene would come back with an earlier start's piece list.
 */
export function freshData<T extends object>(data: T | undefined): T | Record<string, never> {
  return data ?? {};
}

/**
 * What each overlay returns when it closes (d070): an overlay is pushed on top of a screen, which is paused and keeps its
 * state, and hands back one of these, or `cancelled` (Esc). Deciding what a choice means stays with the caller and `core/`.
 */
export interface SceneResult {
  /** Kiur at the door after key bashing (ft_1_15): back to the piece, or out through the door. */
  'kiurDoor': 'back' | 'door';
  /** Reopening a half-learned piece (ft_1_32.AC16): go on where it stopped, or start over from the first bar. */
  'learnResume': 'continue' | 'over';
  /** A gate with counted mistakes pressed (ft_1_67 rule 10): play its stage again, or grind the mistakes. */
  'gateChoice': 'play' | 'grind';
  /** The teacher's homework card over the practised bars (ft_1_55.AC17): it was sent, or its numbers are to be changed on her Helper page. */
  'homeworkCard': 'sent' | 'change';
  /** The end-of-session summary of a trainer (ft_0_10 reward signals): read, and the trainer is left. */
  'trainerSummary': 'closed';
  /** The ear trainer's custom session box (ft_1_10.AC15): start the session it saved, go back to the steps, or cancel (nothing changed). */
  'earSession': 'start' | 'steps' | 'cancel';
  /** The ear trainer's numbers (ft_1_10.AC19): read, and closed. */
  'earStats': 'closed';
  /** Leaving the piece maker with unsaved work (ft_1_02a.AC16): save and leave, leave without saving, or stay. */
  'editorLeave': 'save' | 'leave' | 'stay';
  /** The first-run intro's spotlight (ft_1_31): Kiur's steps were all read (Esc gives `cancelled`: skip the intro). */
  'intro': 'read' | 'skip';
  /** The circle of fifths (ft_1_28): it closed, or (opened to choose, from the piece maker) the key chosen. */
  'circle': 'closed' | CircleKey;
  /** Tuning the beat lanes over the practice screen (core_13 rule 10): it closed, whatever was kept is saved. */
  'beat-lanes': 'closed';
  /** A bug report over any screen (ft_1_16): it is kept, or was deleted, and the screen goes on. */
  'report': 'closed';
  /** The help over any screen (ft_1_97): it closed, or one of the screen's own doors on its card was pressed, by its place. */
  'help': 'closed' | number;
}

export type OverlayKey = keyof SceneResult;
export const CANCELLED = 'cancelled';
export type OverlayOutcome<K extends OverlayKey> = SceneResult[K] | typeof CANCELLED;

/** The overlays open now: who opened each, and how to hand the result back. */
const openOverlays = new Map<OverlayKey, { caller: string; resolve: (result: never) => void }>();

/** Whether screen `key` is open as an overlay over another screen now (the place sounds keep the screen's under it). */
export function isOpenOverlay(key: string): boolean {
  return openOverlays.has(key as OverlayKey);
}

/**
 * Pushes overlay `key` on top of `from` (d070): launches it with its data, pauses `from` and resolves with what the
 * overlay returns (`closeOverlay`), or `cancelled` when it closes any other way. `from` is resumed before the promise resolves.
 */
export function openOverlay<K extends OverlayKey>(from: Phaser.Scene, key: K, ...data: undefined extends SceneData[K] ? [SceneData[K]?] : [SceneData[K]]): Promise<OverlayOutcome<K>> {
  return new Promise<OverlayOutcome<K>>((resolve) => {
    settleOverlay(key, CANCELLED); // an overlay is open once at a time
    openOverlays.set(key, { caller: from.scene.key, resolve });
    from.scene.launch(key, freshData(data[0]));
    from.scene.pause();
  });
}

/** The overlay closes itself with `result`: it stops, the screen under it is resumed, and `openOverlay` resolves. */
export function closeOverlay<K extends OverlayKey>(overlay: Phaser.Scene, key: K, result: OverlayOutcome<K>): void {
  const entry = openOverlays.get(key);
  openOverlays.delete(key);
  overlay.scene.stop();
  if (!entry) return;
  overlay.scene.resume(entry.caller);
  (entry.resolve as (r: OverlayOutcome<K>) => void)(result);
}

/** The overlay went away without a choice (its shutdown): `cancelled`, and the caller is resumed. Nothing when already closed. */
export function settleOverlay<K extends OverlayKey>(key: K, result: OverlayOutcome<K>, overlay?: Phaser.Scene): void {
  const entry = openOverlays.get(key);
  if (!entry) return;
  openOverlays.delete(key);
  overlay?.scene.resume(entry.caller);
  (entry.resolve as (r: OverlayOutcome<K>) => void)(result);
}
