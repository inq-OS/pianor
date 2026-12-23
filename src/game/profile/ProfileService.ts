import { START_STEADY, type SteadyProgress } from '../../core/steady/progress';
import { START_ENDING, type EndingProgress } from '../../core/ending/progress';
import { START_MODE, type ModeProgress } from '../../core/mode/progress';
import { START_TRANSPOSE, type TransposeProgress } from '../../core/transpose/progress';
import { EMPTY_SIGHT_LOG, type SightLog } from '../../core/sight/log';
import { lightWaitOf, type LightWait } from '../../core/young/lightWait';
import type { YoungPlayer } from '../../core/young/youngPlayer';
import { DEFAULT_AMBIENCE_VOLUME, type AmbienceVolume } from '../../core/sound/ambience';
import { DEFAULT_MUSIC_VOLUME, type MusicVolume } from '../../core/sound/music';
import { DEFAULT_EFFECTS_VOLUME, type EffectsVolume } from '../../core/sound/effects';
import { earTrainerSettingsSchema, type EarTrainerSettings } from '../../core/trainer/earSettings';
import type { PlanTrainer } from '../../core/plans/plan';
import { earSessionSchema, type EarSession } from '../../core/trainer/earSession';
import { DEFAULT_LEARN_SETTINGS, START_PROGRESS, learnProgressSchema, learnSettingsSchema, type LearnProgress, type LearnSettings } from '../../core/learn/progress';
import { t } from '../../core/text/strings';
import type { PlayerLock } from '../../core/progression/repository';
import type { KeyLightSettings, KeyLightUse, PieceResult } from '../../core/judge';
import { keyLightHelps } from '../../core/progression/xp';
import type { RunPay, XpPay } from '../../core/progression/trainerReward';
import type { LinePay } from '../../core/progression/playXp';
import type { PlayMeasure } from '../../core/progression/playXp';
import type { TrainerSessionRecord } from '../../core/trainer/session';
import { dayString } from '../../io/teacher/teacherDesk';
import { addItems, emptyKind, emptyRecord, keepAnswers, type PracticeRecord } from '../../core/trainer/practiceRecord';
import type { ItemAnswer } from '../../core/trainer/noteBook';

import { knowledgeSkillChart, skillChart, type SkillChart } from '../../core/progression/skillChart';
import { playSettingsSchema, type PlaySettings } from '../../core/judge/playSettings';
import { barNumberSettingsSchema, type BarNumberSettings } from '../../core/layout/barNumbers';
import { keyboardSettingsSchema, type KeyboardSettings } from '../../core/layout/keyboardSettings';
import type { NoteNaming } from '../../core/text/noteName';
import type { Curriculum } from '../../core/curriculum/curriculum';
import type { WorldState } from '../../core/island/worldState';
import type { Evidence } from '../../core/knowledge/evidence';
import { addEvidence, emptyKnowledge, KNOWLEDGE_CAP, keepMedal, type Knowledge } from '../../core/knowledge/knowledge';
import { raiseKnowledge, skillBest } from '../../core/knowledge/skills';
import { currentSkills } from '../../core/recall/strength';
import { keepTestResult, teacherMarkEvidence, type TeacherMark, type TestResult } from '../../core/knowledge/assessment';
import type { TestSpec } from '../../core/plans/plan';
import type { RecallCard } from '../../core/recall/cards';
import { addCards, dailyQueue, reviewCard, type RecallAnswer } from '../../core/recall/recall';
import { fitDue, fitRecall } from '../../core/recall/fit';
import { addTeacherCards, removeTeacherCards } from '../../core/recall/teacherCards';
import { KNOWLEDGE_RULES, PIECE_BAR_TOPICS, PIECE_TOPICS, RECALL_CONFIG, RECALL_CREDIT, TOPIC_GRAPH } from '../lessonContent';
import { marksRetained, pieceEvidence } from '../../core/knowledge/pieceEvidence';
import { DEFAULT_EVALUATION_RULES } from '../../core/curriculum/evaluate';
import { playResultsFromLog } from '../../core/curriculum/fromLog';
import type { Chart } from '../../core/chart';
import { withTempoTarget } from '../../core/autotrain/teacher';
import type { Medal } from '../../core/learn/progress';
import { staffSettingsSchema, type StaffSettings } from '../../core/layout/staffSettings';
import { DEFAULT_DURATION_HELP, durationHelpSchema, type DurationHelp } from '../../core/layout/durationHelp';
import {
  DEFAULT_PLAY_INFO, addEarPoints, keyLightSettingsSchema, addTrainerXp, addTrainerSession, payLine, payStreak, payTrainerRun, earnedLevels, heldLevels, withLadderLevels, canTurnOff, deriveProgress, pinnedPieces, withPiecePinned, worksetIds, withInWorkset, lastWorkset, withWorksetOpened, worksetsMade, withFirstFill, withOutOfWorkset, withTidyShown, tidyDueToday, type Workset, type PiecesSettings, profileSettingsSchema, isPieceOn, pieceHistory, pieceStats, recordAttempt, addTugRecord, addExchangeRecord, type ExchangeRecordData, setPieceOn, songPartsOff, startPercent, withSongPartsOff,
  type BarPlay, type PracticeLog, type TugInput, type HistoryPoint, type PieceStats, type PlayInfo, appendBarPlays, piecePlays, roundLasted, withRound, type Round,
  type PieceRecord, type ProfileData, type ProfileRepository, type ProfileSummary, type ProgressEvent, type ProgressionConfig,
  type ProgressSummary,
} from '../../core/progression';
import { withTaken, type Suggested } from '../../core/suggest';
import { MAX_PLAYERS, playerNameProblem, type PlayerNameProblem } from '../../core/progression/playerNames';
import { stretch } from '../../core/difficulty';
import { keepRound, kiurOffers, offered, placingSchema, readsAbove, type PlacedRound, type Placing } from '../../core/placing';
import { demandOf, gapFactor, itemDemand, ladderRows, readingGap, type Ladder, type LadderRow } from '../../core/concepts';
import { EAR_LADDER, INTERVALS_LADDER, READING_LADDERS, VALUES_LADDER } from './ladders';

/** The ladders a student level is kept on, raised by the practice record (core_22.AC14). */
const LEVEL_LADDERS: readonly Ladder[] = [...READING_LADDERS, VALUES_LADDER, INTERVALS_LADDER, EAR_LADDER];
/** A player with no suggestion yet: one list, so an unchanged one is told by itself. */
const NO_SUGGESTIONS: readonly Suggested[] = [];
/** The ladders a played piece's demand is weighed on (ft_0_10.AC12). */
const PIECE_LADDERS: readonly Ladder[] = [...READING_LADDERS, VALUES_LADDER, INTERVALS_LADDER];

/** The player's local day of an ISO time, as the recall cards count days. */
const dayOf = (iso: string): string => dayString(new Date(iso));

/** The blocks of a player's settings that the settings screen changes as a whole object. */
type SettingsBlock = 'staff' | 'play' | 'barNumbers' | 'keyboard' | 'earTrainer' | 'keyLights';

export interface CompletionOutcome {
  events: ProgressEvent[];
  before: ProgressSummary;
  after: ProgressSummary;
  /** False when writing the save failed (full or blocked storage): progress still counts for this session. */
  saved: boolean;
  /** After a piece (not a tug): what the history now says about it. */
  stats?: PieceStats;
}

/** What adding a player did: 'ok', or why nothing was added (a bad name, or the device already has MAX_PLAYERS). */
export type NewPlayerResult = 'ok' | PlayerNameProblem | 'full';

/** What renaming a player did: 'ok', or why nothing changed. */
export type RenameResult = 'ok' | PlayerNameProblem | 'missing' | 'busy';

export interface ProfileServiceOptions {
  repository: ProfileRepository;
  config: ProgressionConfig;
  /** The pieces on offer (by id), so turning pieces off always leaves one on. */
  catalogue: () => readonly { id: string }[];
  now?: () => Date;
  /**
   * One player in one window at a time (a second tab of the same player wrote its whole profile over the
   * first one's progress). Without it (tests, dev pages) every claim is granted. The browser's is `webPlayerLock`.
   */
  lock?: PlayerLock;
  /**
   * A new install makes no player (ft_1_07.AC1, d277): with no player whose save can be read, the service starts on an
   * unsaved stand-in and `needsFirstPlayer` is true until `createPlayer` makes the first one. Without it (tests, dev pages) the repository makes "Player 1" or its seeds.
   */
  askFirstPlayer?: boolean;
}


/** What keeps the knowledge document's ladder and skill axes raised as evidence and medals come (core_14.AC4, AC5). */
const RAISE = raiseKnowledge(KNOWLEDGE_RULES);

/** What opening a player did: opened, held by another window, or its save could not be read. */
export type SwitchResult = 'ok' | 'busy' | 'unreadable';

/** The finger numbers the player sees: none, on a chord's top note, or on every note of a chord. */
export type FingerNumbers = 'off' | 'top' | 'all';
/** What the hint label under a chord says (core_09.AC59). */
export type ChordLabels = 'notes' | 'name' | 'both';

/**
 * The game's view of progress: the active profile, its XP and level, each piece's record, and the few things scenes
 * may do (finish a piece, switch or add a player, export or import). Rules live in `core/progression`; this only
 * connects them to storage and keeps the current state in memory.
 */
export class ProfileService {
  private active: ProfileData;
  private creating: Promise<NewPlayerResult> | null = null;
  private summaries: ProfileSummary[];
  /** The players whose save could not be read when the game started (copied aside; shown on the main menu, never played). */
  private readonly damagedSummaries: readonly { id: string; name: string }[];
  private derived: ProgressSummary;
  /** The player this window has held since it read the save in memory; null while another window may have written a newer one. */
  private held: string | null = null;
  /** The late claim under way (`claimToWrite`), shared by the writes that wait for it. */
  private claiming: { readonly id: string; readonly answer: Promise<'mine' | 'busy' | 'newer'> } | null = null;
  /** The save as this window last opened a player: what a newer save is told by when the player is claimed late. */
  private opened: ProfileData;
  private readonly keyboardListeners: (() => void)[] = [];
  private readonly activeListeners: ((id: string) => void)[] = [];
  /** True while the active player is the unsaved stand-in of a new install (ft_1_07.AC1): nothing of it is ever written. */
  private standIn = false;
  /** The knowledge document (core_14) of the player last asked for, loaded once; its writes go one after another. */
  private knowledgeCache: { id: string; value: Promise<Knowledge> } | null = null;
  private knowledgeWrites: Promise<unknown> = Promise.resolve();
  /** Late claims, switches, new and imported players go one after another (`inTurn`), so none acts on a player another is leaving. */
  private turns: Promise<unknown> = Promise.resolve();

  private constructor(private readonly options: ProfileServiceOptions, active: ProfileData, summaries: ProfileSummary[], damaged: readonly { id: string; name: string }[]) {
    this.active = active;
    this.opened = active;
    this.summaries = summaries;
    this.damagedSummaries = damaged;
    this.derived = deriveProgress(active, options.config);
  }

  static async create(options: ProfileServiceOptions): Promise<ProfileService> {
    // no player whose save can be read (a new install, or only damaged saves): ask for a name, never make a default player
    const fresh = options.askFirstPlayer === true && (await options.repository.listProfiles()).length === 0;
    // claimed before it is read, so nothing another window saves falls between the two
    const wanted = fresh ? null : await options.repository.getActiveId();
    const refused = wanted !== null && options.lock !== undefined && !(await options.lock.claim(wanted));
    const active = fresh ? options.repository.newProfile('') : await options.repository.loadActiveOrCreate();
    const { players, damaged } = await options.repository.listPlayers();
    const service = new ProfileService(options, active, players, damaged);
    service.standIn = fresh;
    // the player this window starts on is claimed at once, so a second window started later cannot take it (d159); when another
    // window has it, this one shows it but writes nothing until that one lets it go
    if (!(refused && active.id === wanted)) await service.claim(active.id);
    service.foldLog();
    return service;
  }

  get profile(): ProfileData {
    return this.active;
  }

  /** A new install with no player yet (ft_1_07.AC1): the game asks for the first player's name before anything else. */
  get needsFirstPlayer(): boolean {
    return this.standIn;
  }

  get progress(): ProgressSummary {
    return this.derived;
  }

  get profiles(): readonly ProfileSummary[] {
    return this.summaries;
  }

  /** The players whose save could not be read at the start: their name (or empty) and id, for the main menu. */
  get damaged(): readonly { id: string; name: string }[] {
    return this.damagedSummaries;
  }

  /** Stars, completions and dates for a piece, or undefined when it was never finished. */
  recordFor(pieceId: string): PieceRecord | undefined {
    return this.derived.pieces[pieceId];
  }

  /** How the active player likes the staff (lines on the screen, bars on a line). */
  get staffSettings(): StaffSettings {
    return this.active.settings.staff;
  }

  /**
   * Change some of the active player's staff settings and save. Invalid values throw and change nothing. Returns false when
   * writing the save failed: the change still holds for this session.
   */
  async updateStaffSettings(change: Partial<StaffSettings>): Promise<boolean> {
    return this.updateSetting('staff', staffSettingsSchema, change);
  }

  /** The space between the two staves of a grand staff: short (middle C between them) or wide. */
  get staffGap(): ProfileData['settings']['staffGap'] {
    return this.active.settings.staffGap;
  }

  /** Change the active player's staff gap and save; like `updateStaffSettings`. */
  async updateStaffGap(staffGap: ProfileData['settings']['staffGap']): Promise<boolean> {
    const value = profileSettingsSchema.shape.staffGap.parse(staffGap);
    this.active = { ...this.active, settings: { ...this.active.settings, staffGap: value } };
    return this.persist();
  }

  /** The note duration helper's marks for each hand (ft_1_11); both off when the save has none. */
  get durationHelp(): DurationHelp {
    return this.active.settings.durationHelp ?? DEFAULT_DURATION_HELP;
  }

  /** Change the note duration helper of one hand or both and save; like `updateStaffSettings`. */
  async updateDurationHelp(change: Partial<DurationHelp>): Promise<boolean> {
    const value = durationHelpSchema.parse({ ...this.durationHelp, ...change });
    this.active = { ...this.active, settings: { ...this.active.settings, durationHelp: value } };
    return this.persist();
  }

  /** Whether a chord shows the finger of every head; absent in older saves reads as off. */
  get chordFingers(): boolean {
    return this.active.settings.chordFingers ?? false;
  }

  /** What the hint label under a chord says: its notes (absent in older saves), its name, or both (core_09.AC59). */
  get chordLabels(): ChordLabels {
    return this.active.settings.chordLabels ?? 'notes';
  }

  /** Change what the hint label under a chord says, and save. */
  async updateChordLabels(mode: ChordLabels): Promise<boolean> {
    const value = profileSettingsSchema.shape.chordLabels.parse(mode);
    this.active = { ...this.active, settings: { ...this.active.settings, chordLabels: value } };
    return this.persist();
  }

  /** The finger numbers setting: off; on the top note of a chord; or on every note of a chord. */
  get fingerNumbers(): FingerNumbers {
    if (!(this.active.settings.showFingers ?? false)) return 'off';
    return this.active.settings.chordFingers ?? false ? 'all' : 'top';
  }

  /** Whether the practice screen shows finger numbers from the start. */
  get showFingers(): boolean {
    return this.fingerNumbers !== 'off';
  }

  /** Change the finger numbers setting and save: off turns both off, top shows the top note's finger, all every note's. */
  async updateFingerNumbers(mode: FingerNumbers): Promise<boolean> {
    this.active = { ...this.active, settings: { ...this.active.settings, showFingers: mode !== 'off', chordFingers: mode === 'all' } };
    return this.persist();
  }

  /**
   * Save the XP of right names in a trainer (ft_0_17.AC3): whole XP that only grows, and it counts towards the level.
   * `levelUp` is the player level the XP reached, null when none (ft_0_17.AC12); `saved` whether it was stored.
   */
  async addTrainerXp(xp: number): Promise<{ saved: boolean; levelUp: number | null }> {
    const outcome = addTrainerXp(this.active, xp, this.options.config);
    this.active = outcome.profile;
    this.derived = outcome.after;
    return { saved: await this.persist(), levelUp: outcome.levelUp };
  }

  /** Where the active player stands in transposing (ft_1_72 rule 6); the start for a new player. */
  get transposeProgress(): TransposeProgress {
    return this.active.transpose ?? START_TRANSPOSE;
  }

  /** Keep where the active player stands in transposing, and save; false when the save failed (it still holds for this session). */
  async saveTranspose(progress: TransposeProgress): Promise<boolean> {
    this.active = { ...this.active, transpose: progress };
    return this.persist();
  }

  /** Where the active player stands in the endings trainer (ft_1_75 rule 7); the start for a new player. */
  get endingProgress(): EndingProgress {
    return this.active.ending ?? START_ENDING;
  }

  /** Keep where the active player stands in the endings trainer, and save; false when the save failed (it still holds for this session). */
  async saveEnding(progress: EndingProgress): Promise<boolean> {
    this.active = { ...this.active, ending: progress };
    return this.persist();
  }

  /** Where the active player stands in major and minor (ft_1_76 rule 6); the start for a new player. */
  get modeProgress(): ModeProgress {
    return this.active.modes ?? START_MODE;
  }

  /** Keep where the active player stands in major and minor, and save; false when the save failed (it still holds for this session). */
  async saveModes(progress: ModeProgress): Promise<boolean> {
    this.active = { ...this.active, modes: progress };
    return this.persist();
  }

  /** Where the active player stands in the steady-beat trainer (ft_1_77 rule 6); the start for a new player. */
  get steadyProgress(): SteadyProgress {
    return this.active.steady ?? START_STEADY;
  }

  /** Keep where the active player stands in the steady-beat trainer, and save; false when the save failed (it still holds for this session). */
  async saveSteady(progress: SteadyProgress): Promise<boolean> {
    this.active = { ...this.active, steady: progress };
    return this.persist();
  }

  /** The First sight log (ft_1_49): counted passages, the staircase's frame and the baselines; empty for a new player. */
  get sightLog(): SightLog {
    return this.active.sight ?? EMPTY_SIGHT_LOG;
  }

  /**
   * Keep the First sight log and add a counted passage's XP to the trainer XP (ft_1_49 rule 12), in one save. `levelUp` is
   * the player level the XP reached, null when none; `saved` whether it was stored.
   */
  async saveSight(log: SightLog, xp = 0): Promise<{ saved: boolean; levelUp: number | null }> {
    this.active = { ...this.active, sight: log };
    let levelUp: number | null = null;
    if (xp > 0) {
      const outcome = addTrainerXp(this.active, xp, this.options.config);
      this.active = outcome.profile;
      this.derived = outcome.after;
      levelUp = outcome.levelUp;
    }
    return { saved: await this.persist(), levelUp };
  }

  /**
   * How a lesson, Kiur's questions or the test pays a finished line (ft_0_10.AC10): by `lineXp`, priced by how new or due its
   * item is today, through the trainer XP's buffer, the item recorded at once, so a lost round cannot take it away; saved in
   * the background, and `saving` (when given) follows that save (whether it was stored). Returns the whole XP moved on.
   */
  linePay(saving?: (saved: Promise<boolean>) => void): LinePay {
    return (key, line) => {
      const now = this.options.now?.() ?? new Date();
      const outcome = payLine(this.active, key, line, dayString(now), this.options.config);
      this.active = outcome.profile;
      this.derived = deriveProgress(this.active, this.options.config);
      const saved = this.persist();
      if (saving) saving(saved);
      else void saved;
      return outcome.xp;
    };
  }

  /**
   * How a streak trainer pays a right answer (ft_0_17.AC13, ft_1_10.AC14): the XP it is given, a fraction allowed, through the
   * trainer XP's buffer (ft_0_10.AC8) and saved at once, so a lost round cannot take it away; it returns the whole XP the
   * buffer moved on now; an answer with its item's key is priced by how new or due the item is today (ft_0_10.AC11). `saving`
   * (when given) follows that save.
   */
  streakPay(saving?: (saved: Promise<boolean>) => void): XpPay {
    return (xp, key) => {
      const now = this.options.now?.() ?? new Date();
      const outcome = key === undefined ? addTrainerXp(this.active, xp, this.options.config) : payStreak(this.active, xp, key, dayString(now), this.options.config, this.gapOf(key));
      this.active = outcome.profile;
      this.derived = outcome.after;
      const saved = this.persist();
      if (saving) saving(saved);
      else void saved;
      return outcome.paid;
    };
  }

  /**
   * How a scale or triad round pays (ft_1_29, ft_0_10 reward signals): the XP it earned before its shape's newness, priced by
   * how new or due the shape is today, added to the trainer XP with the shape recorded, saved at once; `saving` follows the save.
   */
  runPay(saving?: (saved: Promise<boolean>) => void): RunPay {
    return (key, base) => {
      const now = this.options.now?.() ?? new Date();
      const outcome = payTrainerRun(this.active, { key, base }, dayString(now), this.options.config);
      this.active = outcome.profile;
      this.derived = deriveProgress(this.active, this.options.config);
      const saved = this.persist();
      if (saving) saving(saved);
      else void saved;
      return outcome.xp;
    };
  }

  /** The trainers' finished sessions, the latest last. */
  get trainerSessions(): readonly TrainerSessionRecord[] {
    return this.active.trainerSessions ?? [];
  }

  /** Keep a finished trainer session and save. */
  async addTrainerSession(record: TrainerSessionRecord): Promise<boolean> {
    this.active = addTrainerSession(this.active, record);
    return this.persist();
  }

  /** The pitch trainer by ear's points (ft_1_10, version 16): whole points that only grow; not XP. */
  get earPoints(): number {
    return this.active.earPoints;
  }

  /** Add the points of one ear question and save (ft_1_10 AC5). */
  async addEarPoints(points: number): Promise<boolean> {
    this.active = addEarPoints(this.active, points);
    return this.persist();
  }

  /** The pitch trainer by ear's length and repeat (ft_1_10 AC6). */
  get earTrainerSettings(): EarTrainerSettings {
    return this.active.settings.earTrainer;
  }

  /** Change some of the pitch trainer by ear's settings and save; like `updateStaffSettings`. */
  async updateEarTrainer(change: Partial<EarTrainerSettings>): Promise<boolean> {
    return this.updateSetting('earTrainer', earTrainerSettingsSchema, change);
  }

  /** The active player's saved custom ear session (ft_1_10.AC15); null with none. */
  get earSession(): EarSession | null {
    return this.active.settings.earSession ?? null;
  }

  /** Save the custom ear session, or null to drop it (the trainer goes back to its steps). */
  async updateEarSession(session: EarSession | null): Promise<boolean> {
    const value = session === null ? undefined : earSessionSchema.parse(session);
    this.active = { ...this.active, settings: { ...this.active.settings, earSession: value } };
    return this.persist();
  }

  /** The active player's key-light hints (ft_Y_06): on or off, and after how many wrong presses. */
  get keyLights(): KeyLightSettings {
    return this.active.settings.keyLights;
  }

  /** How loud the place sounds are for the active player (ft_1_40). */
  get ambienceVolume(): AmbienceVolume {
    return (this.active.settings.ambience ?? DEFAULT_AMBIENCE_VOLUME) as AmbienceVolume;
  }

  /** Change how loud the place sounds are and save; like `updateNoteNaming`. */
  async updateAmbienceVolume(volume: AmbienceVolume): Promise<boolean> {
    const value = profileSettingsSchema.shape.ambience.parse(volume);
    this.active = { ...this.active, settings: { ...this.active.settings, ambience: value } };
    return this.persist();
  }

  /** How loud the quiet music is for the active player (ft_1_41). */
  get musicVolume(): MusicVolume {
    return (this.active.settings.music ?? DEFAULT_MUSIC_VOLUME) as MusicVolume;
  }

  /** Change how loud the music is and save; like `updateAmbienceVolume`. */
  async updateMusicVolume(volume: MusicVolume): Promise<boolean> {
    const value = profileSettingsSchema.shape.music.parse(volume);
    this.active = { ...this.active, settings: { ...this.active.settings, music: value } };
    return this.persist();
  }

  /** How loud the sound effects are for the active player (ft_1_42). */
  get effectsVolume(): EffectsVolume {
    return (this.active.settings.effects ?? DEFAULT_EFFECTS_VOLUME) as EffectsVolume;
  }

  /** Change how loud the sound effects are and save; like `updateAmbienceVolume`. */
  async updateEffectsVolume(volume: EffectsVolume): Promise<boolean> {
    const value = profileSettingsSchema.shape.effects.parse(volume);
    this.active = { ...this.active, settings: { ...this.active.settings, effects: value } };
    return this.persist();
  }

  /** Change the key-light hints and save; like `updateStaffSettings` (ft_Y_06.AC3). */
  async updateKeyLights(change: Partial<KeyLightSettings>): Promise<boolean> {
    return this.updateSetting('keyLights', keyLightSettingsSchema, change);
  }

  /**
   * Switch any player's key light on or off and save (ft_1_61 rule 2: marking a player young switches their light on once;
   * the player can switch it off again). The active player is changed in memory too; false when the save failed or the
   * player cannot be read.
   */
  async setKeyLightsOf(id: string, enabled: boolean): Promise<boolean> {
    if (id === this.active.id) return this.updateKeyLights({ enabled });
    return this.changeOther(id, (base) => ({ ...base, settings: { ...base.settings, keyLights: keyLightSettingsSchema.parse({ ...base.settings.keyLights, enabled }) } }));
  }

  /** The active young player's key-light wait as it grew (ft_1_61 rule 4), or the teacher's start. */
  lightWaitOf(young: YoungPlayer): LightWait {
    return lightWaitOf(this.active.lightWait, young);
  }

  /** Keep the active young player's grown wait and save (ft_1_61 rule 4); false when the save failed. */
  async keepLightWait(wait: LightWait): Promise<boolean> {
    this.active = { ...this.active, lightWait: { startS: wait.startS, waitS: wait.waitS, recent: wait.recent } };
    return this.persist();
  }

  /** Change the active player's letter naming (B or H, ft_0_17.AC4) and save; like `updateStaffGap`. */
  async updateNoteNaming(noteNaming: NoteNaming): Promise<boolean> {
    const value = profileSettingsSchema.shape.noteNaming.parse(noteNaming);
    this.active = { ...this.active, settings: { ...this.active.settings, noteNaming: value } };
    return this.persist();
  }

  /** How the active player learns a piece bar by bar (ft_1_32): the step size and the mistake markers. */
  get learnSettings(): LearnSettings {
    return this.active.settings.learn ?? DEFAULT_LEARN_SETTINGS;
  }

  /** Change some of the learning settings and save; invalid values throw and change nothing. */
  async updateLearnSettings(change: Partial<LearnSettings>): Promise<boolean> {
    const learn = learnSettingsSchema.parse({ ...this.learnSettings, ...change });
    this.active = { ...this.active, settings: { ...this.active.settings, learn } };
    return this.persist();
  }

  /** A player's learning settings (the teacher's Learn help page, ft_1_64 rule 10); null when the save cannot be read. */
  async learnSettingsOf(id: string): Promise<LearnSettings | null> {
    if (id === this.active.id) return this.learnSettings;
    const base = await this.loadOk(id).catch(() => null);
    return base ? base.settings.learn ?? DEFAULT_LEARN_SETTINGS : null;
  }

  /** Change a player's learning settings and save (the active one's as `updateLearnSettings`); false when it failed. */
  async setLearnSettingsOf(id: string, learn: LearnSettings): Promise<boolean> {
    const parsed = learnSettingsSchema.parse(learn);
    if (id === this.active.id) {
      this.active = { ...this.active, settings: { ...this.active.settings, learn: parsed } };
      return this.persist();
    }
    return this.changeOther(id, (base) => ({ ...base, settings: { ...base.settings, learn: parsed } }));
  }

  /** The active player's learning records by piece id (ft_1_32), read only: First sight finds the piece being learned (d335). */
  get learningRecords(): Readonly<Record<string, LearnProgress>> {
    return this.active.learning ?? {};
  }

  /** Where the active player is in learning a piece (ft_1_32); a piece never started is at its start. */
  learnProgressOf(pieceId: string): LearnProgress {
    return this.active.learning?.[pieceId] ?? START_PROGRESS;
  }

  /** The piece the active player last opened in learning, the piece in hand (ft_1_62 rule 1); undefined before any. */
  get chosenInHand(): string | undefined {
    return this.active.inHand;
  }

  /**
   * Make `pieceId` the active player's piece in hand and save (ft_1_62 rule 1); nothing is written when it already is. The
   * piece suggested today is marked as taken with it (core_26 rule 5).
   */
  async holdPiece(pieceId: string): Promise<boolean> {
    if (this.active.inHand === pieceId) return true;
    const today = dayString(this.options.now?.() ?? new Date());
    const suggested = withTaken(this.suggestions, pieceId, today);
    this.active = { ...this.active, inHand: pieceId, inHandOn: today, ...(suggested === this.suggestions ? {} : { suggested: [...suggested] }) };
    return this.persist();
  }

  /** The day the piece in hand became it (core_26 rule 6); undefined in a save from before it was kept. */
  get inHandSince(): string | undefined {
    return this.active.inHandOn;
  }

  /** The pieces suggested to the active player, by day (core_26 rule 5). */
  get suggestions(): readonly Suggested[] {
    return this.active.suggested ?? NO_SUGGESTIONS;
  }

  /** Keep the suggestions of the active player and save (core_26 rule 5); nothing is written when none is new. */
  async keepSuggestions(log: readonly Suggested[]): Promise<boolean> {
    if (log === this.suggestions) return true;
    this.active = { ...this.active, suggested: [...log] };
    return this.persist();
  }

  /** The pieces played to the active player as they were first opened in Learn (ft_1_32 rule 25). */
  get heardFirst(): readonly string[] {
    return this.active.heardFirst ?? [];
  }

  /** Keep that `pieceId` was played to the active player (ft_1_32 rule 25), and save; false when the save failed (it still holds for this session). */
  async markHeardFirst(pieceId: string): Promise<boolean> {
    if (this.heardFirst.includes(pieceId)) return true;
    this.active = { ...this.active, heardFirst: [...this.heardFirst, pieceId] };
    return this.persist();
  }

  /** Keep where the active player is in learning a piece, and save; false when the save failed (it still holds for this session). */
  async saveLearnProgress(pieceId: string, progress: LearnProgress): Promise<boolean> {
    // the measured runs are stats: if they do not parse, the progress is saved without them, never lost
    const whole = learnProgressSchema.safeParse(progress);
    const bare = { ...progress };
    delete bare.tests;
    const checked = whole.success ? whole.data : learnProgressSchema.parse(bare);
    this.active = { ...this.active, learning: { ...this.active.learning, [pieceId]: checked } };
    return this.persist();
  }

  /** How the active player likes to play: Wait or Tempo mode, and the Tempo-mode score view. */
  get playSettings(): PlaySettings {
    return this.active.settings.play;
  }

  /** Change some of the active player's play settings and save; like `updateStaffSettings`. */
  async updatePlaySettings(change: Partial<PlaySettings>): Promise<boolean> {
    return this.updateSetting('play', playSettingsSchema, change);
  }

  /** How a hint label names a note: B (Bb, B natural) or H (German H for B natural). */
  get noteNaming(): NoteNaming {
    return this.active.settings.noteNaming;
  }

  /** Which bars of the staff carry a number. */
  get barNumberSettings(): BarNumberSettings {
    return this.active.settings.barNumbers;
  }

  /** Change the active player's bar number setting and save; like `updateStaffSettings`. */
  async updateBarNumberSettings(change: Partial<BarNumberSettings>): Promise<boolean> {
    return this.updateSetting('barNumbers', barNumberSettingsSchema, change);
  }

  /** Whether the active player sees the on-screen piano on the practice screen (ft_Y_12). */
  get keyboardSettings(): KeyboardSettings {
    return this.active.settings.keyboard;
  }

  /**
   * Call `listener` whenever the keyboard settings in force may have changed: a new choice, or another active player. The page
   * shows or hides the on-screen piano by it on every screen (ft_Y_12).
   */
  onKeyboardSettings(listener: () => void): void {
    this.keyboardListeners.push(listener);
  }

  /** Call `listener` with the active player's id whenever a player is adopted: a switch, a rename, an import, a delete (the power-user rule, ft_Y_20). */
  onActivePlayer(listener: (id: string) => void): void {
    this.activeListeners.push(listener);
  }

  /** Change the active player's keyboard settings and save; like `updateStaffSettings`. */
  async updateKeyboardSettings(change: Partial<KeyboardSettings>): Promise<boolean> {
    const saving = this.updateSetting('keyboard', keyboardSettingsSchema, change);
    this.keyboardListeners.forEach((listener) => listener());
    return saving;
  }

  /** The ids of the pieces the active player has turned off (may include ids of pieces that no longer exist). */
  get hiddenPieces(): readonly string[] {
    return this.active.settings.pieces.hidden;
  }

  /** Whether a piece is on for the active player. Off pieces are hidden from the menu and the tugs but keep their stars. */
  isPieceOn(pieceId: string): boolean {
    return isPieceOn(this.active.settings.pieces, pieceId);
  }

  /** False for the last piece that is on: the player cannot turn off every piece. */
  canTurnOff(pieceId: string): boolean {
    return canTurnOff(this.active.settings.pieces, pieceId, this.offeredIds());
  }

  /**
   * Turn a piece on or off for the active player and save. `changed` is false when nothing changed (it already was so, or it
   * is the last piece on). `saved` is false when writing the save failed: the change still holds for this session.
   */
  async setPieceOn(pieceId: string, on: boolean): Promise<{ changed: boolean; saved: boolean }> {
    const pieces = setPieceOn(this.active.settings.pieces, pieceId, on, this.offeredIds());
    const before = this.hiddenPieces;
    if (pieces.hidden.length === before.length && pieces.hidden.every((id, i) => id === before[i])) return { changed: false, saved: true };
    this.active = { ...this.active, settings: { ...this.active.settings, pieces } };
    return { changed: true, saved: await this.persist() };
  }

  /** The ids of the pieces the active player bumped to the top of the book, latest first (ft_1_12.AC13). */
  get pinnedPieceIds(): readonly string[] {
    return pinnedPieces(this.active.settings.pieces);
  }

  /** Bump a piece to the top of the book for the active player, or let it go back to its place; false when the save failed (the change still holds for this session). */
  setPiecePinned(pieceId: string, pinned: boolean): Promise<boolean> {
    this.active = { ...this.active, settings: { ...this.active.settings, pieces: withPiecePinned(this.active.settings.pieces, pieceId, pinned) } };
    return this.persist();
  }

  /** The piece ids in the active player's workset `n`, in the order put in (ft_1_65). */
  worksetIds(n: Workset): readonly string[] {
    return worksetIds(this.active.settings.pieces, n);
  }

  /** Whether the active player's worksets were made (the book's first open fills them once, ft_1_65 rule 3). */
  get worksetsMade(): boolean {
    return worksetsMade(this.active.settings.pieces);
  }

  /** The workset the active player opened last, or null: the book opens there (ft_1_65 rule 2). */
  get lastWorkset(): Workset | null {
    return lastWorkset(this.active.settings.pieces);
  }

  /** Put a piece into the active player's workset `n` or take it out; false when the save failed (the change still holds for this session). */
  setInWorkset(n: Workset, pieceId: string, inside: boolean): Promise<boolean> {
    return this.changePieces(withInWorkset(this.active.settings.pieces, n, pieceId, inside, new Date().toISOString()));
  }

  /** Take every piece of `ids` out of the active player's workset `n` at once (the tidy card, ft_1_65 rule 8). */
  takeOutOfWorkset(n: Workset, ids: readonly string[]): Promise<boolean> {
    return this.changePieces(withOutOfWorkset(this.active.settings.pieces, n, ids));
  }

  /** When each piece in the active player's worksets was put in (ISO, by id; ft_1_65 rule 8). */
  get worksetAdded(): Readonly<Record<string, string>> {
    return this.active.settings.pieces.worksetAdded ?? {};
  }

  /** Whether the tidy card may show on the player's `today` (at most once a day, ft_1_65 rule 8). */
  tidyDueToday(today: string): boolean {
    return tidyDueToday(this.active.settings.pieces, today);
  }

  /** Keep the tidy card as shown on the player's `today`. */
  setTidyShown(today: string): Promise<boolean> {
    return this.changePieces(withTidyShown(this.active.settings.pieces, today));
  }

  /** Keep workset `n` as the one the active player opened last. */
  setWorksetOpened(n: Workset): Promise<boolean> {
    if (this.lastWorkset === n && this.worksetsMade) return Promise.resolve(true);
    return this.changePieces(withWorksetOpened(this.active.settings.pieces, n));
  }

  /** Make the active player's worksets once, `ids` in workset 1 (ft_1_65 rule 3); nothing when they were made. */
  fillWorksetsOnce(ids: readonly string[]): Promise<boolean> {
    if (this.worksetsMade) return Promise.resolve(true);
    return this.changePieces(withFirstFill(this.active.settings.pieces, ids, new Date().toISOString()));
  }

  private changePieces(pieces: PiecesSettings): Promise<boolean> {
    this.active = { ...this.active, settings: { ...this.active.settings, pieces } };
    return this.persist();
  }

  /** The node ids of a song the active player turned off (ft_1_36 rule 5); ids the song no longer has are ignored where it is read. */
  songPartsOff(songId: string): readonly string[] {
    return songPartsOff(this.active.settings.pieces, songId);
  }

  /** Keep a song's parts that are off for the active player and save; false when the save failed (the change still holds for this session). */
  setSongPartsOff(songId: string, off: readonly string[]): Promise<boolean> {
    this.active = { ...this.active, settings: { ...this.active.settings, pieces: withSongPartsOff(this.active.settings.pieces, songId, off) } };
    return this.persist();
  }

  /** Whether the active player was told once what a song page's tick does (ft_1_36 rule 10). */
  get songTickTold(): boolean {
    return this.active.settings.pieces.songTickTold === true;
  }

  /** Marks the tick as told, so the song page does not say it again. */
  markSongTickTold(): Promise<boolean> {
    this.active = { ...this.active, settings: { ...this.active.settings, pieces: { ...this.active.settings.pieces, songTickTold: true } } };
    return this.persist();
  }

  /** The pieces on offer: no piece is locked by level (ft_1_13.AC3), so the guard "keep one piece on" counts them all. */
  private offeredIds(): string[] {
    return this.options.catalogue().map((p) => p.id);
  }

  /**
   * Write the active player; false when the storage refused (full or blocked), or another window has the player: the change
   * still holds for this session. False too when that window has just let it go with a newer save: this window shows that
   * save from then on, and this one change is not kept (d159).
   */
  private persist(): Promise<boolean> {
    return this.persistBy((repository) => repository.save(this.active));
  }

  private async persistBy(save: (repository: ProfileRepository) => Promise<void>): Promise<boolean> {
    if (this.standIn) return false;
    if ((await this.claimToWrite(this.active.id)) !== 'mine') return false;
    try {
      await save(this.options.repository);
      return true;
    } catch (error) {
      console.error('the save failed', error);
      return false;
    }
  }

  /** Replace one block of the active player's settings with `change` merged in, checked by its schema, and save. */
  private updateSetting<K extends SettingsBlock>(
    key: K, schema: { parse(value: unknown): ProfileData['settings'][K] }, change: Partial<ProfileData['settings'][K]>,
  ): Promise<boolean> {
    const value = schema.parse(Object.assign({}, this.active.settings[key], change));
    this.active = { ...this.active, settings: { ...this.active.settings, [key]: value } };
    return this.persist();
  }

  /** Take a finished piece's or tug's new profile, save it, and say what changed. */
  private async commit(outcome: { profile: ProfileData; events: ProgressEvent[]; before: ProgressSummary; after: ProgressSummary }): Promise<CompletionOutcome> {
    this.active = outcome.profile;
    this.derived = outcome.after;
    const saved = await this.persist();
    return { events: outcome.events, before: outcome.before, after: outcome.after, saved };
  }

  /**
   * Save a finished piece: it earns the piece XP (ft_1_13), and with a `measure` of the play the player XP by the difficulty
   * played and the steadiness (ft_0_10.AC9). The attempt is kept in memory even if the save fails. `keyLight`: how the play
   * used the key light (ft_Y_06), which costs some of the XP.
   */
  async completePiece(result: PieceResult, play: PlayInfo = DEFAULT_PLAY_INFO, keyLight: KeyLightUse = 'none', measure?: PlayMeasure, chart?: Chart): Promise<CompletionOutcome> {
    const now = this.options.now?.() ?? new Date();
    const { helps, litKeyLate } = keyLightHelps(keyLight);
    // the gap rule's bonus for a piece above the student's level on its reading, note values or steps (ft_0_10.AC12): the
    // widest stretch's; only the bonus, since a piece easy on its ladders may still be hard to play
    const weight = chart ? this.pieceBonus(chart) : 1;
    const outcome = recordAttempt(this.active, result, this.configWithLightShare(), now, play, [], helps, litKeyLate, (iso) => dayString(new Date(iso)), measure && { ...measure, weight });
    return { ...(await this.commit(outcome)), stats: this.statsFor(result.chartId) };
  }

  /** The share of the key light's cost a late light pays (ft_Y_06.AC6), set from the admin settings; half until then. */
  setLateLightShare(share: number): void {
    this.lateLightShare = share;
  }

  private lateLightShare = 0.5;

  private configWithLightShare(): ProgressionConfig {
    const { config } = this.options;
    return config.modifiers ? { ...config, modifiers: { ...config.modifiers, lateLightShare: this.lateLightShare } } : config;
  }

  /** What the history says about a piece: proficiency, accuracy, timing and speed (core_04). */
  statsFor(pieceId: string): PieceStats {
    return pieceStats(this.active.attempts, pieceId, this.options.config.stats);
  }

  /** The full plays of a piece, oldest first, for the graph on its stats page (core_04). */
  historyFor(pieceId: string): HistoryPoint[] {
    return pieceHistory(this.active.attempts, pieceId);
  }

  /** The tempo percent a piece starts at: where this player last played it (100 when never). */
  startPercent(pieceId: string): number {
    return startPercent(this.active.attempts, pieceId);
  }

  /**
   * Add bar plays of a play to the active player's practice log and save (core_10). Nothing is written for an empty list.
   * Section plays are kept here but never change the piece stats (core_04). False when the save failed.
   */
  async recordBarPlays(plays: readonly BarPlay[]): Promise<boolean> {
    if (plays.length === 0) return true;
    const before = this.active.practice;
    const played = { ...this.active, practice: appendBarPlays(before, plays, dayOf) };
    this.active = played;
    // as the player stands at the write: a change made beside the bar (a new name) is never written over with the state before it
    return this.persistBy((repository) => (this.active.practice === played.practice ? repository.savePlays(this.active, before, plays) : repository.save(this.active)));
  }

  /** Whether the power user's auto-player played in the last `ms` (ft_1_57): `main.ts` tells; never without one. */
  autoPlayedWithin: (ms: number) => boolean = () => false;

  /** Keep a round of a quest or a trainer that ends now (core_24 rule 6), and save. The auto-player's is marked. False when the save failed. */
  async logRound(round: Omit<Round, 'at' | 'auto'>): Promise<boolean> {
    const at = (this.options.now?.() ?? new Date()).toISOString();
    const kept: Round = { at, ...round, ...(this.autoPlayedWithin(roundLasted(round)) ? { auto: true } : {}) };
    this.active = { ...this.active, rounds: withRound(this.active.rounds, kept) };
    return this.persist();
  }

  /** The bar plays of one piece, oldest first, for the practice view (core_10). */
  practiceFor(pieceId: string): BarPlay[] {
    return piecePlays(this.active.practice, pieceId);
  }

  /**
   * Any player's practice log, read only (the teacher's screen, ft_1_26): the active player's from memory, another's from its
   * save; null when that save cannot be read.
   */
  async practiceLogOf(id: string): Promise<PracticeLog | null> {
    if (id === this.active.id) return this.active.practice;
    return (await this.loadOk(id))?.practice ?? null;
  }

  /** The rounds any player has played of the trainers a plan may ask for (core_16 rule 1), read only: First sight's counted passages, the ear trainer's sessions. */
  async trainerRoundsOf(id: string): Promise<Record<PlanTrainer, number>> {
    const profile = id === this.active.id ? this.active : await this.loadOk(id);
    return { sight: profile?.sight?.passages.length ?? 0, ear: (profile?.trainerSessions ?? []).filter((s) => s.trainer === 'ear').length };
  }

  /**
   * Any player's learning records and practice log, read only (the exchange readout on a power user's errand manager,
   * ft_1_21.AC32): the active player's from memory, another's from its save; null when that save cannot be read.
   */
  async bookSourcesOf(id: string): Promise<{ learning: NonNullable<ProfileData['learning']>; practice: PracticeLog; exchanges: NonNullable<ProfileData['exchanges']> } | null> {
    const profile = id === this.active.id ? this.active : await this.loadOk(id);
    return profile ? { learning: profile.learning ?? {}, practice: profile.practice, exchanges: profile.exchanges ?? [] } : null;
  }

  /**
   * Any player's learning records of a piece, read only (the teacher's screen, ft_1_32): the active player's from memory,
   * another's from its save; a piece never started is at its start; null when that save cannot be read.
   */
  async learnProgressFor(id: string, pieceId: string): Promise<LearnProgress | null> {
    if (id === this.active.id) return this.learnProgressOf(pieceId);
    const profile = await this.loadOk(id);
    return profile ? (profile.learning?.[pieceId] ?? START_PROGRESS) : null;
  }

  /**
   * Set a player's Tempo target for a piece (the teacher's piece page, ft_1_35 rule 12) and save: the active player's as
   * `saveLearnProgress`, another's in its save; false when it failed.
   */
  async setTempoTargetOf(id: string, piece: Chart, percent: number): Promise<boolean> {
    if (id === this.active.id) return this.saveLearnProgress(piece.id, withTempoTarget(this.learnProgressOf(piece.id), piece, percent));
    return this.changeOther(id, (base) => {
      const progress = learnProgressSchema.parse(withTempoTarget(base.learning?.[piece.id] ?? START_PROGRESS, piece, percent));
      return { ...base, learning: { ...base.learning, [piece.id]: progress } };
    });
  }

  /**
   * Any player's skill chart (ft_1_47, the card and the teacher's screen): one axis per entry of the skills table, read
   * from the player's knowledge document (core_14) at `at`, an axis it has not measured yet estimated from their save
   * (rule 6). The active player's from memory, another's from its save; null when that save cannot be read. A knowledge
   * document that cannot be read leaves every axis estimated.
   */
  async skillChartOf(id: string, at: string = new Date().toISOString()): Promise<SkillChart | null> {
    const profile = id === this.active.id ? this.active : await this.loadOk(id);
    if (!profile) return null;
    const estimate = skillChart(profile, deriveProgress(profile, this.options.config));
    const knowledge = await (id === this.active.id ? this.knowledgeFor(id) : this.options.repository.loadKnowledge(id)).catch(() => emptyKnowledge());
    return knowledgeSkillChart(KNOWLEDGE_RULES.skills, skillBest(knowledge, KNOWLEDGE_RULES), currentSkills(knowledge, KNOWLEDGE_RULES, at), estimate);
  }

  /** Any player's level (the teacher's key-light page, ft_Y_06): the active player's from memory, another's from its save; null when that save cannot be read. */
  async levelOf(id: string): Promise<number | null> {
    if (id === this.active.id) return this.progress.level.level;
    const profile = await this.loadOk(id);
    return profile ? deriveProgress(profile, this.options.config).level.level : null;
  }

  /** Any player's level with its fraction and the share of its XP filled (the week on the phone page, ft_Y_18.AC6); null when unread. */
  async levelInfoOf(id: string): Promise<{ readonly level: number; readonly progress: number } | null> {
    if (id === this.active.id) return { level: this.progress.level.level, progress: this.progress.level.progress };
    const profile = await this.loadOk(id);
    if (!profile) return null;
    const level = deriveProgress(profile, this.options.config).level;
    return { level: level.level, progress: level.progress };
  }

  /** A player's curriculum (the teacher's screen, ft_1_26; the `curriculum` save document, d136); null when it cannot be read. */
  async curriculumOf(id: string): Promise<Curriculum | null> {
    const loaded = await this.options.repository.loadDocument(id, 'curriculum').catch(() => null);
    return loaded?.ok ? loaded.value : null;
  }

  /** A player's world (ft_1_25; the `world` save document): what happened on Keri; null when it cannot be read. */
  async worldOf(id: string): Promise<WorldState | null> {
    const loaded = await this.options.repository.loadDocument(id, 'world').catch(() => null);
    return loaded?.ok ? loaded.value : null;
  }

  /** Saves a player's world alone, the other documents untouched (core_11.AC4); false when the save failed. */
  async saveWorld(id: string, world: WorldState): Promise<boolean> {
    if (id === this.active.id && !this.standIn && (await this.claimToWrite(id)) === 'busy') return false;
    if (this.standIn && id === this.active.id) return false;
    return this.options.repository.saveDocument(id, 'world', world).then(() => true).catch(() => false);
  }

  /** Saves a player's curriculum alone, the other documents untouched (core_11.AC4); false when the save failed. */
  async saveCurriculum(id: string, curriculum: Curriculum): Promise<boolean> {
    if (this.standIn && id === this.active.id) return false;
    return this.options.repository.saveDocument(id, 'curriculum', curriculum).then(() => true).catch(() => false);
  }

  /** The active player's knowledge (core_14): evidence per topic and the lesson medals; empty when it cannot be read. */
  knowledge(): Promise<Knowledge> {
    return this.knowledgeFor(this.active.id).catch(() => emptyKnowledge());
  }

  /** Any player's knowledge (the teacher's pages): the active player's as `knowledge`, another's from its save; empty when it cannot be read. */
  knowledgeOf(id: string): Promise<Knowledge> {
    return (id === this.active.id ? this.knowledgeFor(id) : this.options.repository.loadKnowledge(id)).catch(() => emptyKnowledge());
  }

  /** A player's knowledge, read once; a read the store refused is not kept, so the next call reads again. */
  private knowledgeFor(id: string): Promise<Knowledge> {
    if (this.knowledgeCache?.id !== id) {
      const value = this.options.repository.loadKnowledge(id);
      const cache = { id, value };
      this.knowledgeCache = cache;
      value.catch(() => {
        if (this.knowledgeCache === cache) this.knowledgeCache = null;
      });
    }
    return this.knowledgeCache.value;
  }

  /** After a player's documents were written or removed by others (an import, a delete): the knowledge is read again. */
  private async forgetKnowledge(): Promise<void> {
    await this.knowledgeWrites;
    this.knowledgeCache = null;
  }

  /**
   * Keep finished evidence records (core_14 rule 2) for the active player, with the ladder and the skill axes' best values
   * raised (core_14.AC4, AC5) and the recall cards they encompass pushed back (core_15.AC3), in one write; false when the
   * save failed (they still count for this session).
   */
  async addEvidence(records: readonly Evidence[]): Promise<boolean> {
    if (records.length === 0) return true;
    return (await this.updateKnowledge((k) => addEvidence(k, records, KNOWLEDGE_CAP, RAISE, RECALL_CREDIT))).saved;
  }

  /**
   * Keep a finished play of a piece as evidence (core_14.AC3): `bars` are the play's bars, whole piece or section, already in
   * the practice log; its topics are those of the bars played, found once per piece version. The first whole play kept while
   * core_12 says the piece is retained (the player's curriculum's expected level, else core_12's base) is marked so, read in
   * the same write as the knowledge it is added to. False when the save failed.
   */
  async addPlayEvidence(chart: Chart, bars: readonly BarPlay[]): Promise<boolean> {
    const last = bars.at(-1);
    if (!last) return true;
    const id = this.active.id;
    const barTopics = PIECE_BAR_TOPICS.of(chart);
    if (!pieceEvidence(bars, barTopics, PIECE_TOPICS)) return true;
    const plays = last.section === null
      ? playResultsFromLog(this.active.practice, chart.id, chart.bars.length, (iso) => dayString(new Date(iso)), DEFAULT_EVALUATION_RULES)
      : [];
    // the plays are read now, before the curriculum: a play kept meanwhile is not this one
    const isThis = plays.at(-1)?.at === Date.parse(last.at);
    const curriculum = isThis ? await this.curriculumOf(id) : null;
    // another player was opened meanwhile: the play was not theirs
    if (this.active.id !== id) return false;
    return (await this.updateKnowledge((k) => {
      const retained = isThis && marksRetained(plays, chart.id, DEFAULT_EVALUATION_RULES, k, curriculum);
      const record = pieceEvidence(bars, barTopics, PIECE_TOPICS, { retained });
      return record ? addEvidence(k, [record], KNOWLEDGE_CAP, RAISE, RECALL_CREDIT) : k;
    })).saved;
  }

  /**
   * Keep a test's sitting for the active player (core_14 slice 4, core_16.AC5): a test answered whole writes its record, with
   * the ladder and the axes raised and the recall cards it encompasses pushed back, and keeps its best first-try share, never
   * lowered; one left halfway keeps nothing. False when the save failed. No screen asks a test yet.
   */
  async addTestResult(spec: TestSpec, result: TestResult): Promise<boolean> {
    return (await this.updateKnowledge((k) => keepTestResult(k, spec, result, (x, records) => addEvidence(x, records, KNOWLEDGE_CAP, RAISE, RECALL_CREDIT)))).saved;
  }

  /**
   * Keep teacher's marks 1 to 4 as evidence (core_14 slice 4), for the player by id (the teacher's Marks page), the active
   * player when none is named; false when the save failed.
   */
  async addTeacherMarks(marks: readonly TeacherMark[], id: string = this.active.id): Promise<boolean> {
    const records = marks.map(teacherMarkEvidence);
    return (await this.updateKnowledge((k) => addEvidence(k, records, KNOWLEDGE_CAP, RAISE, RECALL_CREDIT), id)).saved;
  }

  /**
   * Keep a lesson's medal for the active player, raised and never lowered (ft_1_39.AC5), the ladder with it, and in the same
   * write the recall cards it makes (core_15 rule 1; a card held already keeps its schedule); returns the medal now kept.
   */
  async keepLessonMedal(lesson: string, medal: Medal, cards: readonly RecallCard[] = []): Promise<Medal> {
    const { knowledge } = await this.updateKnowledge((k) => addCards(keepMedal(k, lesson, medal, RAISE), cards));
    return knowledge.medals[lesson] ?? medal;
  }

  /**
   * Keep the cards a teacher wrote for the player by id, the active one when none is named (core_15 rule 1, slice 3; the
   * teacher's Cards page), first due `due`; a card held already keeps its schedule. Throws, naming the card, when one is
   * invalid (nothing is written then); false when the save failed.
   */
  async keepTeacherCards(defs: readonly unknown[], due: string, id: string = this.active.id): Promise<boolean> {
    addTeacherCards(emptyKnowledge(), defs, TOPIC_GRAPH, due);
    return (await this.updateKnowledge((k) => addTeacherCards(k, defs, TOPIC_GRAPH, due), id)).saved;
  }

  /** Remove the teacher's cards named by id from the player by id, the active one when none is named (lesson cards stay; the review log stays). */
  async removeTeacherCards(ids: readonly string[], id: string = this.active.id): Promise<boolean> {
    return (await this.updateKnowledge((k) => removeTeacherCards(k, ids), id)).saved;
  }

  /** The active player's recall cards due today (core_15's daily queue), most overdue first; none when the knowledge cannot be read. */
  async dueCards(now: Date = new Date()): Promise<RecallCard[]> {
    return dailyQueue(await this.knowledge(), now.toISOString(), RECALL_CONFIG, (iso) => dayString(new Date(iso)));
  }

  /**
   * Answers to recall cards (ft_1_46), each reviewed (rated, rescheduled, kept in the log and as evidence, with the ladder
   * raised and the cards it encompasses credited), then the initial stabilities fitted again when the log is due a fit
   * (core_15 slice 4), all in one write. A card no longer held is passed over. False when the save failed.
   */
  async reviewRecall(answers: readonly { readonly card: string; readonly answer: RecallAnswer }[]): Promise<boolean> {
    if (answers.length === 0) return true;
    return (await this.updateKnowledge((k) => {
      let next = k;
      for (const { card, answer } of answers) {
        if (!(next.cards ?? []).some((c) => c.id === card)) continue;
        next = reviewCard(next, card, answer, RECALL_CONFIG, { raise: RAISE, ...(RECALL_CREDIT ? { credit: RECALL_CREDIT } : {}) }).knowledge;
      }
      return fitDue(next, RECALL_CONFIG) ? fitRecall(next, TOPIC_GRAPH.encompasses, RECALL_CONFIG) : next;
    })).saved;
  }

  /**
   * Answers kept in the active player's practice record (ft_1_51 rule 1): notes, chords and the other kinds. With `drill`, a due
   * card's first answer of the day is its review (ft_1_51.AC5). False when the save failed.
   */
  async keepAnswers(answers: readonly ItemAnswer[], drill: boolean, now: Date = new Date()): Promise<boolean> {
    if (answers.length === 0) return true;
    const id = this.active.id;
    const { saved, knowledge } = await this.updateKnowledge((k) => ({ ...k, record: keepAnswers(k.record ?? emptyRecord(), answers, now.toISOString(), dayOf, { drill }) }));
    // the ladder levels rise by what was played (core_22.AC14), kept on the profile beside the XP they weigh
    if (this.active.id === id && knowledge.record) {
      const raised = withLadderLevels(this.active, LEVEL_LADDERS, knowledge.record);
      if (raised !== this.active) {
        this.active = raised;
        return (await this.persist()) && saved;
      }
    }
    return saved;
  }

  /** The student's level on every concept ladder by id (core_22.AC14); a ladder with no level yet is left out. */
  get ladderLevels(): Readonly<Record<string, number>> {
    return heldLevels(this.active);
  }

  /**
   * The gap rule's bonus of a piece (ft_0_10.AC12): its demand on each piece ladder against the student's level there, the
   * largest; never below 1. The note values and the steps count once the student has a level on them, so a player whose
   * record holds no rhythm answers yet is not paid a bonus for that alone (AX-2.1); every reading branch counts from 0.
   * AX-3 provisional.
   */
  private pieceBonus(chart: Chart): number {
    const { demand } = demandOf(chart, PIECE_LADDERS);
    const weighed = PIECE_LADDERS.filter((ladder) => ladder.kind === 'reading' || this.ladderLevel(ladder.id) > 0);
    const levels = Object.fromEntries(weighed.map((ladder) => [ladder.id, this.ladderLevel(ladder.id)]));
    const widest = stretch(Object.fromEntries(weighed.map((ladder) => [ladder.id, demand[ladder.id] ?? 0])), levels)[0];
    return widest ? gapFactor(levels[widest.ladder]!, levels[widest.ladder]! + widest.by) : 1;
  }

  /** The active player's placing round (ft_1_74): when Kiur brings it, what it found. */
  get placing(): Placing {
    return this.active.placing ?? {};
  }

  /** Whether Kiur offers the round on this visit (ft_1_74 rule 7). */
  async bringsTunes(now: Date = new Date()): Promise<boolean> {
    const { id } = this.active;
    const record = await this.practiceRecordOf();
    return this.active.id === id && kiurOffers(this.placing, dayString(now), () => readsAbove(record, READING_LADDERS, this.ladderLevels));
  }

  /** Kiur has offered the tunes: they wait in the room. False when the save failed. */
  async tunesOffered(): Promise<boolean> {
    this.active = { ...this.active, placing: offered(this.placing) };
    return this.persist();
  }

  /** What a round found, over or left, kept on the profile of `player`, who played it; false when the save failed. */
  async keepPlacing(player: string, round: PlacedRound): Promise<boolean> {
    return this.changePlacing(player, (placing) => keepRound(placing, round));
  }

  /** A player's placing round and the levels it found that play has not earned yet, for the teacher's page; null when that save cannot be read. */
  async placingOf(id: string): Promise<{ placing: Placing; found: Readonly<Record<string, number>> } | null> {
    const profile = id === this.active.id ? this.active : await this.loadOk(id).catch(() => null);
    if (!profile) return null;
    const earned = earnedLevels(profile);
    return { placing: profile.placing ?? {}, found: Object.fromEntries(Object.entries(profile.placing?.found ?? {}).filter(([ladder, level]) => level > (earned[ladder] ?? 0))) };
  }

  /** Change a player's placing round as it stands in the save now, and save; false when it failed. */
  async changePlacing(id: string, change: (placing: Placing) => Placing): Promise<boolean> {
    if (id === this.active.id) {
      this.active = { ...this.active, placing: placingSchema.parse(change(this.placing)) };
      return this.persist();
    }
    return this.changeOther(id, (base) => ({ ...base, placing: placingSchema.parse(change(base.placing ?? {})) }));
  }

  /** The active player's row on each concept ladder, the reading branches, note values, steps and ear (ft_0_10.AC13, d361); their sum is the player level. */
  get conceptRows(): LadderRow[] {
    return ladderRows(LEVEL_LADDERS, this.ladderLevels, earnedLevels(this.active));
  }

  /** The student's level on a ladder by id (core_22.AC14): 0 before its first level. */
  ladderLevel(id: string): number {
    return this.ladderLevels[id] ?? 0;
  }

  /**
   * The gap rule's factor for a trainer item (ft_0_10.AC12): a note's demand on its reading branch against the student's level
   * there, an ear item's ear demand against the ear level; 1 for other items.
   */
  private gapOf(key: string): number {
    if (key.startsWith('ear:')) return gapFactor(this.ladderLevel(EAR_LADDER.id), itemDemand(EAR_LADDER, key));
    const gap = key.startsWith('note:') ? readingGap(READING_LADDERS, this.ladderLevels, key) : null;
    return gap ? gapFactor(gap.student, gap.demand) : 1;
  }

  /** A player's record and drill (ft_1_51), the active one when none is named; empty before the first answer or when it cannot be read. */
  async practiceRecordOf(id: string = this.active.id): Promise<PracticeRecord> {
    return (await this.knowledgeOf(id)).record ?? emptyRecord();
  }

  /** Items (`note:65`, `chord:A-minor`) put into the drill of the player by id, first due `now` (ft_1_51.AC3); an item held keeps its schedule. False when the save failed. */
  async addDrillItems(items: readonly string[], id: string = this.active.id, now: Date = new Date()): Promise<boolean> {
    return (await this.updateKnowledge((k) => ({ ...k, record: addItems(k.record ?? emptyRecord(), items, now.toISOString()) }), id)).saved;
  }

  /** Every card of `kind` out of the drill of the player by id; the record stays (ft_1_51.AC3). False when the save failed. */
  async emptyDrillKind(kind: string, id: string = this.active.id): Promise<boolean> {
    return (await this.updateKnowledge((k) => (k.record ? { ...k, record: emptyKind(k.record, kind) } : k), id)).saved;
  }

  /** Change the active player's knowledge and write it; changes run one after another, so none is lost to another. */
  private updateKnowledge(change: (k: Knowledge) => Knowledge, id: string = this.active.id): Promise<{ saved: boolean; knowledge: Knowledge }> {
    if (id !== this.active.id) return this.updateOthersKnowledge(id, change);
    const standIn = this.standIn;
    const next = this.knowledgeWrites.then(async () => {
      // claimed before it is read: another window may have written it since
      const mayWrite = !standIn && (await this.claimToWrite(id)) !== 'busy';
      if (!standIn && this.active.id !== id) return this.changeOthersKnowledge(id, change); // switched away meanwhile
      // a document the store cannot read is never written over: what this change adds is not kept
      const before = await this.knowledgeFor(id).catch(() => null);
      if (before === null) return { saved: false, knowledge: change(emptyKnowledge()) };
      const knowledge = change(before);
      this.knowledgeCache = { id, value: Promise.resolve(knowledge) };
      if (!mayWrite) return { saved: false, knowledge };
      const saved = await this.options.repository.saveDocument(id, 'knowledge', knowledge).then(() => true).catch(() => false);
      return { saved, knowledge };
    });
    this.knowledgeWrites = next.catch(() => undefined);
    return next;
  }

  /** Another player's knowledge changed and saved (the teacher's pages), after the changes before it. */
  private updateOthersKnowledge(id: string, change: (k: Knowledge) => Knowledge): Promise<{ saved: boolean; knowledge: Knowledge }> {
    const next = this.knowledgeWrites.then(() => this.changeOthersKnowledge(id, change));
    this.knowledgeWrites = next.catch(() => undefined);
    return next;
  }

  /** Read from the player's save, never a cache, as their curriculum is; not while another window has the player: its next write would undo the change. */
  private async changeOthersKnowledge(id: string, change: (k: Knowledge) => Knowledge): Promise<{ saved: boolean; knowledge: Knowledge }> {
    const done = await this.whileFree(id, async () => {
      const before = await this.options.repository.loadKnowledge(id).catch(() => null);
      if (before === null) return null;
      const knowledge = change(before);
      const saved = await this.options.repository.saveDocument(id, 'knowledge', knowledge).then(() => true).catch(() => false);
      if (this.knowledgeCache?.id === id) this.knowledgeCache = null;
      return { saved, knowledge };
    });
    return done ?? { saved: false, knowledge: change(emptyKnowledge()) };
  }

  /**
   * Record a finished tug and its XP and save (ft_1_21.AC9). Kept in memory even if the save fails.
   */
  async completeTug(input: TugInput): Promise<CompletionOutcome> {
    const now = this.options.now?.() ?? new Date();
    const outcome = addTugRecord(this.active, input, this.options.config, now, dayString(now));
    return this.commit(outcome);
  }

  /** Save a finished exchange of question and answer (ft_1_21.AC28): its XP counts, won or lost. */
  async completeExchange(record: ExchangeRecordData): Promise<CompletionOutcome> {
    return this.commit(addExchangeRecord(this.active, record, this.options.config, (iso) => dayString(new Date(iso))));
  }

  /**
   * Add a player and switch to them (ft_1_07.AC10). A given name must not be blank or another player's; with no name the
   * default "Player N" is used (tests and the first start). Nothing is added once the device has MAX_PLAYERS. A call while
   * one is still saving joins it instead of adding a second player (a double tap made two players).
   */
  createPlayer(name?: string): Promise<NewPlayerResult> {
    if (this.creating) return this.creating;
    const add = async (): Promise<NewPlayerResult> => {
      if (this.summaries.length >= MAX_PLAYERS) return 'full';
      if (name !== undefined) {
        const problem = playerNameProblem(name, this.summaries.map((p) => p.name));
        if (problem) return problem;
      }
      return this.inTurn<NewPlayerResult>(async () => {
        const created = await this.options.repository.createProfile(name?.trim() ?? t('profile.defaultName', { n: this.summaries.length + 1 }));
        await this.claim(created.id);
        await this.options.repository.setActiveId(created.id);
        await this.adopt(created);
        return 'ok';
      });
    };
    // cleared only once settled (a refusal settles at once, so it must not be cleared before it is stored)
    const creating = add().finally(() => {
      if (this.creating === creating) this.creating = null;
    });
    this.creating = creating;
    return creating;
  }

  /** True when the device has room for one more player (ft_1_07.AC10). */
  get canAddPlayer(): boolean {
    return this.summaries.length < MAX_PLAYERS;
  }

  switchTo(id: string): Promise<SwitchResult> {
    return this.inTurn(async () => {
      // loaded before the claim: a claim frees the player held before, which must stay held when this player cannot be read
      const loaded = await this.options.repository.load(id);
      if (!loaded.ok) return 'unreadable';
      if (!(await this.claim(id))) return 'busy';
      // and read again under it: the window that had the player may have saved in between
      const profile = this.options.lock ? ((await this.loadOk(id).catch(() => null)) ?? loaded.profile) : loaded.profile;
      await this.options.repository.setActiveId(id);
      this.knowledgeCache = null;
      await this.adopt(profile);
      this.foldLog();
      return 'ok';
    });
  }

  /** The bars saved one by one join the player's log on the disk now that the player is just opened and nobody plays yet; nothing waits for it. */
  private foldLog(): void {
    if (this.standIn || this.held !== this.active.id) return;
    this.options.repository.foldLog(this.active).catch((error: unknown) => console.error('the practice log was not written whole; its parts stand', error));
  }

  /** Runs `work` after the claims, switches and new players asked for before it. */
  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const next = this.turns.then(work);
    this.turns = next.catch(() => undefined);
    return next;
  }

  /** Claim player `id` for this window (`ProfileServiceOptions.lock`), just before it is opened; granted when there is no lock. Refused, the player held before stays held. */
  private async claim(id: string): Promise<boolean> {
    const granted = (await this.options.lock?.claim(id)) ?? true;
    if (granted) this.held = id;
    return granted;
  }

  /**
   * Before player `id`, the active one, is written: `mine` when what is in memory may be written, `newer` when another window
   * had the player until now and saved more, which is then what is in memory; else `busy`: another window has the player, its
   * save is gone or cannot be read, or this window went on to another. A window that claims late must never write the copy it
   * read at its start over what was played since.
   */
  private claimToWrite(id: string): Promise<'mine' | 'busy' | 'newer'> {
    // every caller gets the one promise itself, so the writes go on in the order they were asked for: a bar's write holds the
    // player as the bar left them, and must not land on a newer one
    if (this.claiming?.id === id) return this.claiming.answer; // the change of this call was made on the same copy
    if (this.held === id && this.active.id === id) return Promise.resolve('mine');
    const answer = this.inTurn(() => this.claimLate(id));
    const claiming = { id, answer };
    this.claiming = claiming;
    const done = () => {
      if (this.claiming === claiming) this.claiming = null;
    };
    answer.then(done).catch(done);
    return answer;
  }

  private async claimLate(id: string): Promise<'mine' | 'busy' | 'newer'> {
    if (this.active.id !== id) return 'busy';
    if (this.held === id) return 'mine';
    if (this.options.lock && !(await this.options.lock.claim(id))) return 'busy';
    const saved = await this.loadOk(id).catch(() => null);
    if (saved === null) return 'busy';
    const newer = JSON.stringify(saved) !== JSON.stringify(this.opened);
    this.knowledgeCache = null;
    if (newer) await this.adopt(saved);
    this.held = id;
    return newer ? 'newer' : 'mine';
  }

  /** Changes a player other than the active one in its save, read anew; false, with nothing written, while another window has the player (its next save would undo the change), or when the save failed. */
  private async changeOther(id: string, change: (profile: ProfileData) => ProfileData): Promise<boolean> {
    const done = await this.whileFree(id, async () => {
      const base = await this.loadOk(id).catch(() => null);
      return base !== null && this.options.repository.save(change(base)).then(() => true).catch(() => false);
    });
    return done ?? false;
  }

  /** Runs `work` while no other window can open the player; null, with nothing run, while one has it. */
  private whileFree<T>(id: string, work: () => Promise<T>): Promise<T | null> {
    return this.options.lock ? this.options.lock.during(id, work) : work();
  }

  /** The next player after the active one, wrapping round. The game uses the profiles screen (ft_1_07); this stays for tests and the on-screen keyboard spec. */
  async switchToNext(): Promise<void> {
    if (this.summaries.length < 2) return;
    const index = this.summaries.findIndex((p) => p.id === this.active.id);
    await this.switchTo(this.summaries[(index + 1) % this.summaries.length]!.id);
  }

  /**
   * Rename a player (ft_1_07, admin). A blank name, or one another player has (ft_1_07.AC10), is refused and changes nothing.
   */
  async renamePlayer(id: string, name: string): Promise<RenameResult> {
    const problem = playerNameProblem(name, this.summaries.filter((p) => p.id !== id).map((p) => p.name));
    if (problem) return problem;
    if (this.active.id === id) {
      // renamed from memory, so progress not yet saved is kept
      if ((await this.claimToWrite(id)) === 'busy') return 'busy';
      const renamed: ProfileData = { ...this.active, name: name.trim() };
      this.active = renamed;
      await this.options.repository.save(renamed);
      if (this.active.id === id) await this.adopt(this.active);
      return 'ok';
    }
    const done = await this.whileFree(id, async (): Promise<RenameResult> => {
      const base = await this.loadOk(id);
      if (!base) return 'missing';
      await this.options.repository.save({ ...base, name: name.trim() });
      return 'ok';
    });
    this.summaries = await this.options.repository.listProfiles();
    return done ?? 'busy';
  }

  private async loadOk(id: string): Promise<ProfileData | null> {
    const loaded = await this.options.repository.load(id);
    return loaded.ok ? loaded.profile : null;
  }

  /**
   * Delete a player's save (ft_1_07, admin). The last player cannot be deleted: returns false. When the active player is
   * deleted, the first remaining player this window can open becomes active, one with no password (`locked`, d316) before any
   * that has one; when every other player is open in another window (d159) the delete is refused, returns false, and changes nothing.
   */
  async deletePlayer(id: string, locked: (id: string) => Promise<boolean> = () => Promise.resolve(false)): Promise<boolean> {
    if (this.summaries.length < 2) return false;
    if (this.active.id === id && !(await this.switchToAnyBut(id, locked))) return false;
    await this.forgetKnowledge();
    await this.options.repository.deleteProfile(id);
    await this.adopt(this.active);
    return true;
  }

  /** Opens the first other player this window can have, those with no password first; false when there is none. */
  private async switchToAnyBut(id: string, locked: (id: string) => Promise<boolean>): Promise<boolean> {
    const others = await Promise.all(this.summaries.filter((p) => p.id !== id).map(async (p) => ({ id: p.id, locked: await locked(p.id) })));
    for (const other of [...others.filter((p) => !p.locked), ...others.filter((p) => p.locked)]) {
      if ((await this.switchTo(other.id)) === 'ok') return true;
    }
    return false;
  }

  exportActive(): Promise<string> {
    return this.options.repository.exportProfile(this.active.id);
  }

  /** Any player's save as a file's text (the admin's user table, ft_1_07.AC15). */
  exportPlayer(id: string): Promise<string> {
    return this.options.repository.exportProfile(id);
  }

  /** Import a backup. It becomes the active player. Returns readable errors when it cannot be read, and `full` when there is no room. */
  async importPlayer(text: string, mode: 'new' | 'replace'): Promise<{ ok: true } | { ok: false; errors: string[]; full?: true }> {
    // a new player needs room on the device (ft_1_07.AC10); replacing one does not
    if (mode === 'new' && !this.canAddPlayer) return { ok: false, errors: [`At most ${MAX_PLAYERS} players.`], full: true };
    // a knowledge write still on its way must not land over the imported document
    await this.knowledgeWrites;
    return this.inTurn(async () => {
      const result = await this.options.repository.importProfile(text, mode);
      if (!result.ok) return result;
      this.knowledgeCache = null;
      // not guarded: an import that replaces a player open in another window (d159)
      if (!(await this.claim(result.profile.id))) this.held = null;
      await this.options.repository.setActiveId(result.profile.id);
      await this.adopt(result.profile);
      return { ok: true };
    });
  }

  private async adopt(profile: ProfileData): Promise<void> {
    this.active = profile;
    this.opened = profile;
    this.standIn = false;
    this.derived = deriveProgress(profile, this.options.config);
    this.summaries = await this.options.repository.listProfiles();
    this.keyboardListeners.forEach((listener) => listener());
    this.activeListeners.forEach((listener) => listener(profile.id));
  }
}
