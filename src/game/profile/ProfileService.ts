import { EMPTY_BOOK, type BackingBook } from '../../core/backing/book';
import { START_RHYTHM, type RhythmProgress } from '../../core/rhythm/progress';
import { START_BY_EAR, type ByEarProgress } from '../../core/byear/progress';
import { START_JOINED, type JoinedProgress } from '../../core/joined/progress';
import { START_SLOW, type SlowProgress } from '../../core/slow/progress';
import { START_STEADY, type SteadyProgress } from '../../core/steady/progress';
import { START_ENDING, type EndingProgress } from '../../core/ending/progress';
import { START_MODE, type ModeProgress } from '../../core/mode/progress';
import { START_TRANSPOSE, type TransposeProgress } from '../../core/transpose/progress';
import { addPieceSight, EMPTY_SIGHT_LOG, type SightLog } from '../../core/sight/log';
import { unseenPiece, type PieceSight } from '../../core/sight/firstPlay';
import { learnedPiece } from '../../core/sight/round';
import type { NoteFades } from '../../core/young/fading';
import { lightWaitOf, type LightWait } from '../../core/young/lightWait';
import { betterMark, type SongMark } from '../../core/young/songRun';
import type { YoungPlayer } from '../../core/young/youngPlayer';
import { DEFAULT_AMBIENCE_VOLUME, type AmbienceVolume } from '../../core/sound/ambience';
import { DEFAULT_MUSIC_VOLUME, type MusicVolume } from '../../core/sound/music';
import { DEFAULT_EFFECTS_VOLUME, type EffectsVolume } from '../../core/sound/effects';
import { earTrainerSettingsSchema, type EarTrainerSettings } from '../../core/trainer/earSettings';
import { trainerRounds } from '../road/trainerRounds';
import type { PlanTrainer } from '../../core/plans/plan';
import { earSessionSchema, type EarSession } from '../../core/trainer/earSession';
import { DEFAULT_LEARN_SETTINGS, START_PROGRESS, learnProgressSchema, learnSettingsSchema, withGold, type LearnProgress, type LearnSettings } from '../../core/learn/progress';
import { t } from '../../core/text/strings';
import type { PlayerLock } from '../../core/progression/repository';
import type { KeyLightSettings, KeyLightUse, PieceResult } from '../../core/judge';
import { keyLightHelps } from '../../core/progression/xp';
import { exercisePot, ExerciseSitting, stepToAskAgain, type ExercisePay, type ExercisePot, type ExerciseWorth } from '../../core/progression/exercisePay';
import type { LinePay } from '../../core/progression/playXp';
import type { Skill } from '../../core/progression/skillLevels';
import type { PlayMeasure } from '../../core/progression/playXp';
import { sessionStart, type TrainerSessionRecord } from '../../core/trainer/session';
import { dayString } from '../../io/teacher/teacherDesk';
import { addItems, emptyKind, emptyRecord, keepAnswers, type PracticeRecord } from '../../core/trainer/practiceRecord';
import type { ItemAnswer } from '../../core/trainer/noteBook';

import { knowledgeSkillChart, skillChart, type SkillChart } from '../../core/progression/skillChart';
import { DEFAULT_STUDENT_LOOK, studentLookSchema, type StudentLook } from '../../core/character/studentLook';
import { playSettingsSchema, type PlaySettings } from '../../core/judge/playSettings';
import type { NotePalette } from '../../core/layout/noteColours';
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
import { askableCards, type RecallCard } from '../../core/recall/cards';
import { readCredit } from '../../core/recall/credit';
import { addCards, dailyQueue, reviewCard, type RecallAnswer } from '../../core/recall/recall';
import { fitDue, fitRecall } from '../../core/recall/fit';
import { addTeacherCards, removeTeacherCards } from '../../core/recall/teacherCards';
import { KNOWLEDGE_RULES, PIECE_BAR_TOPICS, PIECE_TOPICS, LESSONS, RECALL_CONFIG, RECALL_CREDIT, TOPIC_GRAPH, TRAINER_TOPICS } from '../lessonContent';
import { marksRetained, pieceEvidence } from '../../core/knowledge/pieceEvidence';
import { DEFAULT_EVALUATION_RULES } from '../../core/curriculum/evaluate';
import { playResultsFromLog } from '../../core/curriculum/fromLog';
import type { Chart } from '../../core/chart';
import { withTempoTarget } from '../../core/autotrain/teacher';
import type { Medal } from '../../core/learn/progress';
import { staffSettingsSchema, type StaffSettings } from '../../core/layout/staffSettings';
import { DEFAULT_HELPER_INK, helperInkSchema, type HelperInk } from '../../core/layout/helperInk';
import { DEFAULT_DURATION_HELP, durationHelpSchema, type DurationHelp } from '../../core/layout/durationHelp';
import {
  DEFAULT_PLAY_INFO, addEarPoints, keyLightSettingsSchema, addTrainerXp, addTrainerSession, payLine, payExercise, earnedLevels, heldLevels, withLadderLevels, canTurnOff, deriveProgress, pinnedPieces, withPiecePinned, withPinsReleased, chosenVersions, withVersionChosen, worksetIds, withInWorkset, lastWorkset, withWorksetOpened, worksetsMade, withFirstFill, withOutOfWorkset, withPutBack, takenOut, type TakenOut, withTidyShown, tidyDueToday, type Workset, type PiecesSettings, profileSettingsSchema, isPieceOn, pieceHistory, pieceStats, recordAttempt, addExchangeRecord, addPlayedWith, playedWithCharacters, type ExchangeRecordData, setPieceOn, songPartsOff, startPercent, withSongPartsOff,
  type BarPlay, type PracticeLog, type HistoryPoint, type PieceStats, type PlayInfo, appendBarPlays, piecePlays, roundLasted, withRound, type Round,
  markedBars, sameMarkedBars, type MarkedBars, type PieceRecord, type ProfileData, type ProfileRepository, type ProfileSummary, type ProgressEvent, type ProgressionConfig,
  type ProgressSummary,
  barsReadIn,
} from '../../core/progression';
import type { TempoRamp } from '../../core/transport';
import type { PlayedNotes, PlayedWith } from '../../core/island/company';
import { practiceDays } from '../../core/progression/practiceDays';
import type { TrainerItemSeen } from '../../core/progression/trainerReward';
import { withDone, withTaken, type Suggested, type SuggestedExercise } from '../../core/suggest';
import { PlayerKeeper, type KnowledgeOutcome, type SwitchResult } from './PlayerKeeper';
import { MAX_PLAYERS, playerNameProblem, type PlayerNameProblem } from '../../core/progression/playerNames';
import { stretch } from '../../core/difficulty';
import { keepRound, kiurOffers, offered, placingSchema, readsAbove, type PlacedRound, type Placing } from '../../core/placing';
import { demandOf, gapFactor, ladderRows, type Ladder, type LadderRow } from '../../core/concepts';
import { defaultLetterCase, pageLanguage, type Language, type LetterCaseChoice, type TextChoice } from '../../core/text/language';
import { INTERVALS_LADDER, LEVEL_LADDERS, READING_LADDERS, VALUES_LADDER } from './ladders';

/** A player with no suggestion yet: one list, so an unchanged one is told by itself. */
const NO_SUGGESTIONS: readonly Suggested[] = [];
const NO_EXERCISES: readonly SuggestedExercise[] = [];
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
  /** After a piece (not an exchange): what the history now says about it. */
  stats?: PieceStats;
  /** The piece's first sight, when this play was the first of it ever (ft_1_49 rule 9). */
  sight?: PieceSight;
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
  /** Hears the open player at the start, at every change and at every switch: the game shows its texts as they chose (ft_0_18). */
  onChanged?: (profile: ProfileData) => void;
}


/** What keeps the knowledge document's ladder and skill axes raised as evidence and medals come (core_14.AC4, AC5). */
const RAISE = raiseKnowledge(KNOWLEDGE_RULES);

export type { SwitchResult } from './PlayerKeeper';

/** The finger numbers the player sees: none, on a chord's top note, or on every note of a chord. */
export type FingerNumbers = 'off' | 'top' | 'all';
/** What the hint label under a chord says (core_09.AC59). */
export type ChordLabels = 'notes' | 'name' | 'both';

/** On how many of the player's own days `piece` was practised. */
const daysOf = (profile: Pick<ProfileData, 'practice'>, piece: string): number => practiceDays(profile.practice, piece, dayOf);

/**
 * The game's view of progress: the active profile, its XP and level, each piece's record, and the few things scenes
 * may do (finish a piece, switch or add a player, export or import). Rules live in `core/progression`; this only
 * connects them to storage and keeps the current state in memory.
 */
export class ProfileService {
  /** The open player in memory and every write of a player's save. */
  private readonly keeper: PlayerKeeper;
  private creating: Promise<NewPlayerResult> | null = null;
  private summaries: ProfileSummary[];
  /** The players whose save could not be read when the game started (copied aside; shown on the main menu, never played). */
  private readonly damagedSummaries: readonly { id: string; name: string }[];
  private derived: ProgressSummary;
  /** The active player's exercises of the day (`exercisePay`): not saved, the practice record keeps what lasts. */
  private sitting = { id: '', day: new ExerciseSitting('') };
  private readonly keyboardListeners: (() => void)[] = [];
  private readonly activeListeners: ((id: string) => void)[] = [];
  private constructor(private readonly options: ProfileServiceOptions, active: ProfileData, standIn: boolean, summaries: ProfileSummary[], damaged: readonly { id: string; name: string }[]) {
    this.keeper = new PlayerKeeper({ repository: options.repository, lock: options.lock, onOpened: (profile) => this.adopt(profile), onChanged: options.onChanged }, active, standIn);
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
    const service = new ProfileService(options, active, fresh, players, damaged);
    // the player this window starts on is claimed at once, so a second window started later cannot take it (d159); when another
    // window has it, this one shows it but writes nothing until that one lets it go
    if (!fresh && !(refused && active.id === wanted)) await service.keeper.claimFirst();
    return service;
  }

  get profile(): ProfileData {
    return this.active;
  }

  /** The open player as they stand in memory; a change is made here and saved by `persist`. */
  private get active(): ProfileData {
    return this.keeper.profile;
  }

  private set active(profile: ProfileData) {
    this.keeper.profile = profile;
  }

  /** A new install with no player yet (ft_1_07.AC1): the game asks for the first player's name before anything else. */
  get needsFirstPlayer(): boolean {
    return this.keeper.standIn;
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

  /** How strong the note names, finger numbers and bar numbers stand on the staff; full where nothing is saved. */
  get helperInk(): HelperInk {
    return this.active.settings.helperInk ?? DEFAULT_HELPER_INK;
  }

  /** Change how strong the reading helps stand on the staff, and save. */
  async updateHelperInk(value: HelperInk): Promise<boolean> {
    this.active = { ...this.active, settings: { ...this.active.settings, helperInk: helperInkSchema.parse(value) } };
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

  /** How the game's texts look for the active player (ft_0_18.AC8): what they chose, else the page's language and its own case. */
  get textChoice(): { language: Language; letterCase: LetterCaseChoice } {
    const { language = pageLanguage(), letterCase } = this.active.settings.text ?? {};
    return { language, letterCase: letterCase ?? (defaultLetterCase(language) === 'normal' ? 'normal' : 'smallCaps') };
  }

  /** Save the language or the letter case of the texts. False when the storage refused; it still holds for this session. */
  async updateText(changes: TextChoice): Promise<boolean> {
    this.active = { ...this.active, settings: { ...this.active.settings, text: { ...this.active.settings.text, ...changes } } };
    return this.persist();
  }

  /** The palette the active player's played notes are coloured in (ft_0_05.AC5). */
  get notePalette(): NotePalette {
    return this.active.settings.noteColours ?? 'standard';
  }

  /** Change the active player's note palette and save; false when the save failed (it still holds for this session). */
  updateNotePalette(noteColours: NotePalette): Promise<boolean> {
    this.active = { ...this.active, settings: { ...this.active.settings, noteColours } };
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
   * Save XP in the skill it trained (ft_0_17.AC3, ft_1_79): whole XP that only grows, and it counts towards the level.
   * `levelUp` is the player level the XP reached, null when none (ft_0_17.AC12); `saved` whether it was stored.
   */
  async addTrainerXp(skill: Skill, xp: number): Promise<{ saved: boolean; levelUp: number | null }> {
    const outcome = addTrainerXp(this.active, skill, xp, this.options.config);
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

  /** Where the active player stands in notes by ear (ft_1_92 rule 6); the start for a new player. */
  get byEarProgress(): ByEarProgress {
    return this.active.byEar ?? START_BY_EAR;
  }

  /** Keep where the active player stands in notes by ear, and save; false when the save failed (it still holds for this session). */
  async saveByEar(progress: ByEarProgress): Promise<boolean> {
    this.active = { ...this.active, byEar: progress };
    return this.persist();
  }

  /** Where the active player stands in holding a slow pace (ft_1_96 rule 6); the start for a new player. */
  get slowProgress(): SlowProgress {
    return this.active.slow ?? START_SLOW;
  }

  /** Keep where the active player stands in holding a slow pace, and save; false when the save failed (it still holds for this session). */
  async saveSlow(progress: SlowProgress): Promise<boolean> {
    this.active = { ...this.active, slow: progress };
    return this.persist();
  }

  /** Where the active player stands in joining notes (ft_1_91 rule 6); the start for a new player. */
  get joinedProgress(): JoinedProgress {
    return this.active.joined ?? START_JOINED;
  }

  /** Keep where the active player stands in joining notes, and save; false when the save failed (it still holds for this session). */
  async saveJoined(progress: JoinedProgress): Promise<boolean> {
    this.active = { ...this.active, joined: progress };
    return this.persist();
  }

  /** What the rhythm trainer keeps of the active player (ft_1_78 rules 7 and 9); the start for a new player. */
  get rhythmProgress(): RhythmProgress {
    return this.active.rhythm ?? START_RHYTHM;
  }

  /** Keep what the rhythm trainer keeps of the active player, and save; false when the save failed (it still holds for this session). */
  async saveRhythm(progress: RhythmProgress): Promise<boolean> {
    this.active = { ...this.active, rhythm: progress };
    return this.persist();
  }

  /** The active player's backing tracks (ft_1_81 rule 9); empty for a new player. */
  get backings(): BackingBook {
    return this.active.backings ?? EMPTY_BOOK;
  }

  /** Keep the active player's backing tracks, and save; false when the save failed (they still hold for this session). */
  async saveBackings(book: BackingBook): Promise<boolean> {
    this.active = { ...this.active, backings: book };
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
    let levelUp: number | null = null;
    if (xp > 0) {
      const outcome = addTrainerXp(this.active, 'reading', xp, this.options.config);
      this.active = outcome.profile;
      this.derived = outcome.after;
      levelUp = outcome.levelUp;
    }
    this.active = { ...this.active, sight: log };
    return { saved: await this.persist(), levelUp };
  }

  /** Whether the active player never met the piece, so its next whole play is a first sight (ft_1_49 rule 9). */
  isUnseen(pieceId: string): boolean {
    return unseenPiece(pieceId, this.active);
  }

  /** The game or the teacher played the piece to the active player: an unseen piece is one no more (ft_1_49 rule 9). False when the save failed. */
  async markHeard(pieceId: string): Promise<boolean> {
    if (!this.isUnseen(pieceId)) return true;
    const log = this.sightLog;
    this.active = { ...this.active, sight: { ...log, heard: [...(log.heard ?? []), pieceId] } };
    return this.persist();
  }

  /** A piece's first sight by the active player, or null. */
  pieceSight(pieceId: string): PieceSight | null {
    return this.active.sight?.pieces?.find((p) => p.piece === pieceId) ?? null;
  }

  /**
   * Keep a piece's first play as a first sight (ft_1_49 rules 9 and 11): once a piece in the log, with its evidence for
   * sight-reading. It pays nothing here: the play itself pays as a new piece's (ft_0_10). False when a save failed.
   */
  async keepPieceSight(record: PieceSight): Promise<boolean> {
    const log = addPieceSight(this.sightLog, record);
    if (log === this.sightLog) return true;
    this.active = { ...this.active, sight: log };
    const saved = this.persist();
    const kept = await this.addEvidence([{ at: record.at, topics: TRAINER_TOPICS.sight.every, source: 'piece', ref: `${record.piece}#sight`, items: record.notes, firstTry: record.right }]);
    return (await saved) && kept;
  }

  /**
   * How a lesson, Kiur's questions or the test pays a finished line (ft_0_10.AC10): by `lineXp`, one of Kiur's questions
   * by how new or due it is today, a lesson's or a test's line once (AC17), through the trainer XP's buffer, the item recorded at once, so a lost round cannot take it away; saved in
   * the background, and `saving` (when given) follows that save (whether it was stored). Returns the whole XP moved on.
   */
  linePay(saving?: (saved: Promise<boolean>) => void): LinePay {
    return (key, line, skill) => {
      const now = this.options.now?.() ?? new Date();
      const outcome = payLine(this.active, key, line, dayString(now), this.options.config, skill);
      this.active = outcome.profile;
      this.derived = deriveProgress(this.active, this.options.config);
      const saved = this.persist();
      if (saving) saving(saved);
      else void saved;
      return outcome.xp;
    };
  }

  /**
   * How an exercise pays an answer, right or wrong (ft_0_10.AC11: a note name, an ear question, a chord, a scale): by what the
   * student has shown of its item, today here and before in the practice record, less what it has paid already; through the
   * trainer XP's buffer and saved at once, so a lost round cannot take it away. It returns the whole XP the buffer moved on now.
   * `answerMs` tells how long the answer being paid took, null where no time is measured; `saving` (when given) follows the save.
   */
  exercisePay(answerMs: () => number | null = () => null, saving?: (saved: Promise<boolean>) => void): ExercisePay {
    const { id } = this.active;
    const dayNow = () => dayString(this.options.now?.() ?? new Date());
    let record: PracticeRecord | null = null;
    let readOn = '';
    const read = (day: string) => {
      record = null;
      readOn = day;
      void this.practiceRecordOf(id).then((of) => {
        record = of;
      });
    };
    read(dayNow());
    return (key, answer) => {
      const today = dayNow();
      // a visit past midnight: the day before is read with its answers
      if (today !== readOn) read(today);
      if (this.sitting.id !== id || this.sitting.day.day !== today) this.sitting = { id, day: new ExerciseSitting(today) };
      const worth = this.sitting.day.answer(key, answer, answerMs(), record);
      const outcome = payExercise(this.active, key, answer, worth, today, this.options.config);
      this.active = outcome.profile;
      this.derived = outcome.after;
      const saved = this.persist();
      if (saving) saving(saved);
      else void saved;
      return outcome.paid;
    };
  }

  /** What the player's save knows of an exercise's item: when it was last right and what it has paid; undefined before the first time. */
  trainerItemSeen(item: string): TrainerItemSeen | undefined {
    return this.active.trainerItems?.[item];
  }

  /** What the items of an exercise's step have paid the player of what they hold (ft_0_10.AC15). */
  exercisePot(worth: ExerciseWorth): ExercisePot {
    return exercisePot(this.active.trainerItems ?? {}, worth);
  }

  /** The cleared step a tune trainer asks again today, null when none is due (ft_0_10.AC18). */
  stepToAskAgain<S extends string>(trainer: string, cleared: readonly S[]): S | null {
    const today = dayString(this.options.now?.() ?? new Date()), { id, day } = this.sitting;
    return stepToAskAgain(trainer, cleared, this.active.trainerItems ?? {}, today, (item) => id === this.active.id && day.day === today && day.has(item));
  }

  /** The trainers' finished sessions, the latest last. */
  get trainerSessions(): readonly TrainerSessionRecord[] {
    return this.active.trainerSessions ?? [];
  }

  /** Keep a finished trainer session and save; the exercise suggested today is done with it (core_26 rule 10). */
  async addTrainerSession(record: TrainerSessionRecord): Promise<boolean> {
    this.active = addTrainerSession(this.active, record);
    const exercises = withDone(this.exerciseSuggestions, record.trainer, dayString(sessionStart(record)));
    if (exercises !== this.exerciseSuggestions) this.active = { ...this.active, suggestedExercises: [...exercises] };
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

  /** How the active player's student looks (ft_1_07.AC18). */
  get studentLook(): StudentLook {
    return this.active.settings.look ?? DEFAULT_STUDENT_LOOK;
  }

  /** Dress the active player's student and save; like `updateNoteNaming`. */
  async updateStudentLook(look: StudentLook): Promise<boolean> {
    this.active = { ...this.active, settings: { ...this.active.settings, look: studentLookSchema.parse(look) } };
    return this.persist();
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
    return this.keeper.changeOther(id, (base) => ({ ...base, settings: { ...base.settings, keyLights: keyLightSettingsSchema.parse({ ...base.settings.keyLights, enabled }) } }));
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

  /** How far each written note's colours have faded for the active young player, by its place (ft_1_61 rule 17). */
  get youngNotes(): NoteFades {
    return this.active.youngNotes ?? {};
  }

  /** Keep how far the notes' colours have faded and save (ft_1_61 rule 17); false when the save failed. */
  async keepYoungNotes(notes: NoteFades): Promise<boolean> {
    this.active = { ...this.active, youngNotes: notes };
    return this.persist();
  }

  /** The songs of the colour row the active player has learned, by song id (ft_1_61 rule 13). */
  get youngSongs(): Readonly<Record<string, SongMark>> {
    return this.active.youngSongs ?? {};
  }

  /** Keep a song of the colour row learned to its end, its best mark, and save; false when the save failed. */
  async keepYoungSong(id: string, mark: SongMark): Promise<boolean> {
    this.active = { ...this.active, youngSongs: { ...this.youngSongs, [id]: betterMark(this.youngSongs[id], mark) } };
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
    const base = await this.keeper.read(id).catch(() => null);
    return base ? base.settings.learn ?? DEFAULT_LEARN_SETTINGS : null;
  }

  /** Change a player's learning settings and save (the active one's as `updateLearnSettings`); false when it failed. */
  async setLearnSettingsOf(id: string, learn: LearnSettings): Promise<boolean> {
    const parsed = learnSettingsSchema.parse(learn);
    if (id === this.active.id) {
      this.active = { ...this.active, settings: { ...this.active.settings, learn: parsed } };
      return this.persist();
    }
    return this.keeper.changeOther(id, (base) => ({ ...base, settings: { ...base.settings, learn: parsed } }));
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

  /** The exercises suggested to the active player beside a piece, by day (core_26 rule 10). */
  get exerciseSuggestions(): readonly SuggestedExercise[] {
    return this.active.suggestedExercises ?? NO_EXERCISES;
  }

  /** Keep the suggested exercises of the active player and save (core_26 rule 10); nothing is written when none is new. */
  async keepExerciseSuggestions(log: readonly SuggestedExercise[]): Promise<boolean> {
    if (log === this.exerciseSuggestions) return true;
    this.active = { ...this.active, suggestedExercises: [...log] };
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

  /**
   * Keep where the active player is in learning a piece, with the XP of a part just secured (`xp`, ft_0_10.AC16), and save; false
   * when the save failed (it still holds for this session).
   */
  async saveLearnProgress(pieceId: string, progress: LearnProgress, xp = 0): Promise<boolean> {
    // the measured runs are stats: if they do not parse, the progress is saved without them, never lost
    const whole = learnProgressSchema.safeParse(progress);
    const bare = { ...progress };
    delete bare.tests;
    const parsed = whole.success ? whole.data : learnProgressSchema.parse(bare);
    // a stage holds its progress while its bars are played: a bar won in gold meanwhile is kept
    const checked = withGold(parsed, pieceId, [], this.active.learning?.[pieceId]);
    this.active = { ...this.active, learning: { ...this.active.learning, [pieceId]: checked } };
    if (xp > 0) {
      const paid = addTrainerXp(this.active, 'repertoire', xp, this.options.config);
      this.active = paid.profile;
      this.derived = paid.after;
    }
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

  /** Whether a piece is on for the active player. Off pieces are hidden from the menu but keep their stars. */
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

  /** Let go of every pinned piece of `ids` at once (a song's versions, ft_1_80 rule 6). */
  releasePins(ids: readonly string[]): Promise<boolean> {
    return this.changePieces(withPinsReleased(this.active.settings.pieces, ids));
  }

  /** The versions the active player switched to last, one for each song (ft_1_80). */
  get chosenVersions(): readonly string[] {
    return chosenVersions(this.active.settings.pieces);
  }

  /** Keep `pieceId` as the version its song (all its `versions`) opens at for the active player; false when the save failed (the change still holds for this session). */
  chooseVersion(pieceId: string, versions: readonly string[]): Promise<boolean> {
    return this.changePieces(withVersionChosen(this.active.settings.pieces, pieceId, versions));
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

  /** What taking `ids` out of the active player's workset `n` would leave to put back (ft_1_65 rule 5), or null. */
  takenOut(n: Workset, ids: readonly string[]): TakenOut | null {
    return takenOut(this.active.settings.pieces, n, ids);
  }

  /** Put back what a take-out took, at its old place with its old put-in times (ft_1_65 rule 5). */
  putBack(back: TakenOut): Promise<boolean> {
    return this.changePieces(withPutBack(this.active.settings.pieces, back));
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

  /** Saves the active player with every change made so far (`PlayerKeeper.write`). */
  private persist(): Promise<boolean> {
    return this.keeper.write();
  }

  /** Replace one block of the active player's settings with `change` merged in, checked by its schema, and save. */
  private updateSetting<K extends SettingsBlock>(
    key: K, schema: { parse(value: unknown): ProfileData['settings'][K] }, change: Partial<ProfileData['settings'][K]>,
  ): Promise<boolean> {
    const value = schema.parse(Object.assign({}, this.active.settings[key], change));
    this.active = { ...this.active, settings: { ...this.active.settings, [key]: value } };
    return this.persist();
  }

  /** Take a finished piece's or exchange's new profile, save it, and say what changed. */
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

  /** The bars the active player marked last in a piece, with their tempo and ramp (core_03 rule 12); undefined before any. */
  markedBarsOf(pieceId: string): MarkedBars | undefined {
    return this.active.markedBars?.[pieceId];
  }

  /** Keep the bars marked in a piece as they are now and save, when that changes anything; false when the save failed. */
  async keepMarkedBars(pieceId: string, section: { first: number; last: number }, percent: number, ramp: TempoRamp | undefined): Promise<boolean> {
    const now = markedBars(section, percent, ramp);
    if (sameMarkedBars(this.markedBarsOf(pieceId), now)) return true;
    this.active = { ...this.active, markedBars: { ...this.active.markedBars, [pieceId]: now } };
    return this.persist();
  }

  /**
   * Add bar plays of a play to the active player's practice log and save (core_10). Nothing is written for an empty list.
   * Section plays are kept here but never change the piece stats (core_04). A bar these plays raise to gold is kept with the
   * piece's learning, since the log drops old plays (ft_1_32.AC4), as is one an older save shows gold only by its log. The student's own notes count for the character `by` they
   * are played with (ft_1_25.AC12). False when the save failed.
   */
  async recordBarPlays(plays: readonly BarPlay[], by?: string): Promise<boolean> {
    const last = plays[plays.length - 1];
    if (last === undefined) return true;
    const own = plays.filter((play) => !play.auto), notes = { of: own.reduce((n, play) => n + play.notes, 0), right: own.reduce((n, play) => n + play.firstTry, 0) };
    const active = by === undefined ? this.active : addPlayedWith(this.active, by, notes, last.at, dayOf);
    const practice = appendBarPlays(this.active.practice, plays, dayOf);
    let learning = this.active.learning;
    for (const id of new Set(plays.map((play) => play.pieceId))) {
      const kept = learning?.[id];
      const now = kept && withGold(withGold(kept, id, this.active.practice.bars), id, practice.bars);
      if (now && now !== kept) learning = { ...learning, [id]: now };
    }
    return this.keeper.writePlays({ ...active, practice, ...(learning ? { learning } : {}) }, plays);
  }

  /** Whether the power user's auto-player played in the last `ms` (ft_1_57): `main.ts` tells; never without one. */
  autoPlayedWithin: (ms: number) => boolean = () => false;

  /** Keep a round of a quest or a trainer that ends now (core_24 rule 6), and save. The auto-player's is marked. False when the save failed. */
  async logRound(round: Omit<Round, 'at' | 'auto'>): Promise<boolean> {
    const at = (this.options.now?.() ?? new Date()).toISOString();
    const kept: Round = { at, ...round, ...(this.autoPlayedWithin(roundLasted(round)) ? { auto: true } : {}) };
    // counted before the round is in the log, which tells it where the record is not kept yet
    const counted = kept.by === undefined || kept.auto ? this.active : addPlayedWith(this.active, kept.by, kept, at, dayOf);
    this.active = { ...counted, rounds: withRound(this.active.rounds, kept) };
    return this.persist();
  }

  /** What the active player played with each character (ft_1_25.AC12), by which characters are out. */
  get playedWith(): PlayedWith {
    return playedWithCharacters(this.active, dayOf);
  }

  /** Notes played with a character that no log of rounds or exchanges keeps (a phrase taught over the scene, the band's rounds, a page read at sight), and save. The auto-player's are not counted. False when the save failed. */
  async playedWithCharacter(id: string, notes: PlayedNotes, ms = 0): Promise<boolean> {
    if (notes.of <= 0 || this.autoPlayedWithin(ms > 0 ? ms : roundLasted({}))) return true;
    this.active = addPlayedWith(this.active, id, notes, (this.options.now?.() ?? new Date()).toISOString(), dayOf);
    return this.persist();
  }

  /** On how many days the active player practised a piece, for its map (ft_1_62 rule 10). */
  practiceDaysFor(pieceId: string): number {
    return daysOf(this.active, pieceId);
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
    return (await this.keeper.read(id))?.practice ?? null;
  }

  /** Any player's First sight log and the piece they are learning, read only (ft_1_49 rule 13); null when their save cannot be read. */
  async sightOf(id: string): Promise<{ log: SightLog; learned: string | null } | null> {
    const profile = id === this.active.id ? this.active : await this.keeper.read(id).catch(() => null);
    return profile ? { log: profile.sight ?? EMPTY_SIGHT_LOG, learned: learnedPiece(profile.learning) } : null;
  }

  /** The rounds any player has played of the trainers a plan may ask for (core_16 rule 1), read only: First sight's counted passages, the ear trainer's sessions, the rhythm trainer's rounds played to the end. */
  async trainerRoundsOf(id: string): Promise<Record<PlanTrainer, number>> {
    const profile = id === this.active.id ? this.active : await this.keeper.read(id);
    return trainerRounds(profile);
  }

  /**
   * Any player's learning records and practice log, read only (the exchange readout on a power user's errand manager,
   * ft_1_21.AC32): the active player's from memory, another's from its save; null when that save cannot be read.
   */
  async bookSourcesOf(id: string): Promise<{ learning: NonNullable<ProfileData['learning']>; practice: PracticeLog; exchanges: NonNullable<ProfileData['exchanges']> } | null> {
    const profile = id === this.active.id ? this.active : await this.keeper.read(id);
    return profile ? { learning: profile.learning ?? {}, practice: profile.practice, exchanges: profile.exchanges ?? [] } : null;
  }

  /**
   * Any player's learning records of a piece, read only (the teacher's screen, ft_1_32): the active player's from memory,
   * another's from its save; a piece never started is at its start; null when that save cannot be read.
   */
  async learnProgressFor(id: string, pieceId: string): Promise<LearnProgress | null> {
    if (id === this.active.id) return this.learnProgressOf(pieceId);
    const profile = await this.keeper.read(id);
    return profile ? (profile.learning?.[pieceId] ?? START_PROGRESS) : null;
  }

  /**
   * All that a player's piece map shows (ft_1_62 rule 9), read only, of `pieceId` or else of the piece they have in hand, or
   * are learning; `piece` is undefined when they have none. The active player's from memory, another's from its save; null when
   * that save cannot be read.
   */
  async pieceRecordsOf(id: string, pieceId?: string): Promise<{ piece: string | undefined; kept: LearnProgress; settings: LearnSettings; practice: BarPlay[]; sight: SightLog; days: number } | null> {
    const profile = id === this.active.id ? this.active : await this.keeper.read(id).catch(() => null);
    if (!profile) return null;
    const piece = pieceId ?? profile.inHand ?? learnedPiece(profile.learning) ?? undefined;
    return {
      piece, kept: (piece === undefined ? undefined : profile.learning?.[piece]) ?? START_PROGRESS, settings: profile.settings.learn ?? DEFAULT_LEARN_SETTINGS,
      practice: piece === undefined ? [] : piecePlays(profile.practice, piece), sight: profile.sight ?? EMPTY_SIGHT_LOG,
      days: piece === undefined ? 0 : daysOf(profile, piece),
    };
  }

  /**
   * Set a player's Tempo target for a piece (the teacher's piece page, ft_1_35 rule 12) and save: the active player's as
   * `saveLearnProgress`, another's in its save; false when it failed.
   */
  async setTempoTargetOf(id: string, piece: Chart, percent: number): Promise<boolean> {
    if (id === this.active.id) return this.saveLearnProgress(piece.id, withTempoTarget(this.learnProgressOf(piece.id), piece, percent));
    return this.keeper.changeOther(id, (base) => {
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
    const profile = id === this.active.id ? this.active : await this.keeper.read(id);
    if (!profile) return null;
    const estimate = skillChart(profile, deriveProgress(profile, this.options.config));
    const knowledge = await this.knowledgeOf(id);
    return knowledgeSkillChart(KNOWLEDGE_RULES.skills, skillBest(knowledge, KNOWLEDGE_RULES), currentSkills(knowledge, KNOWLEDGE_RULES, at), estimate);
  }

  /** Any player's songs of the colour row, grown key-light wait and notes' faded colours, read only (the teacher's young-player page, ft_1_61 rule 15); null when that save cannot be read. */
  async youngProgressOf(id: string): Promise<{ readonly songs: Readonly<Record<string, SongMark>>; readonly lightWait: LightWait | undefined; readonly notes: NoteFades } | null> {
    const profile = id === this.active.id ? this.active : await this.keeper.read(id);
    return profile ? { songs: profile.youngSongs ?? {}, lightWait: profile.lightWait, notes: profile.youngNotes ?? {} } : null;
  }

  /** Any player's level (the teacher's key-light page, ft_Y_06): the active player's from memory, another's from its save; null when that save cannot be read. */
  async levelOf(id: string): Promise<number | null> {
    if (id === this.active.id) return this.progress.level.level;
    const profile = await this.keeper.read(id);
    return profile ? deriveProgress(profile, this.options.config).level.level : null;
  }

  /** Any player's level with its fraction and the share of its XP filled (the week on the phone page, ft_Y_18.AC6); null when unread. */
  async levelInfoOf(id: string): Promise<{ readonly level: number; readonly progress: number } | null> {
    if (id === this.active.id) return { level: this.progress.level.level, progress: this.progress.level.progress };
    const profile = await this.keeper.read(id);
    if (!profile) return null;
    const level = deriveProgress(profile, this.options.config).level;
    return { level: level.level, progress: level.progress };
  }

  /** A player's curriculum (the teacher's screen, ft_1_26; the `curriculum` save document, d136); null when it cannot be read. */
  curriculumOf(id: string): Promise<Curriculum | null> {
    return this.keeper.readCurriculum(id);
  }

  /** A player's world (ft_1_25; the `world` save document): what happened on Keri; null when it cannot be read. */
  worldOf(id: string): Promise<WorldState | null> {
    return this.keeper.readWorld(id);
  }

  /** The active player's world as last read or saved here, for what cannot wait for the store (the characters' humming); null before. */
  get worldSeen(): WorldState | null {
    return this.keeper.worldSeen(this.active.id);
  }

  /** The active player's curriculum as last read or saved here, as `worldSeen`. */
  get curriculumSeen(): Curriculum | null {
    return this.keeper.curriculumSeen(this.active.id);
  }

  /** Saves a player's world alone, the other documents untouched (core_11.AC4); false when the save failed. */
  saveWorld(id: string, world: WorldState): Promise<boolean> {
    return this.keeper.writeWorld(id, world);
  }

  /** Saves a player's curriculum alone, the other documents untouched (core_11.AC4); false when the save failed. */
  saveCurriculum(id: string, curriculum: Curriculum): Promise<boolean> {
    return this.keeper.writeCurriculum(id, curriculum);
  }

  /** The active player's knowledge (core_14): evidence per topic and the lesson medals; empty when it cannot be read. */
  knowledge(): Promise<Knowledge> {
    return this.keeper.knowledge(this.active.id).catch(() => emptyKnowledge());
  }

  /** Any player's knowledge (the teacher's pages): the active player's as `knowledge`, another's from its save; empty when it cannot be read. */
  knowledgeOf(id: string): Promise<Knowledge> {
    return this.keeper.knowledge(id).catch(() => emptyKnowledge());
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
    // a bar known by heart is evidence, but no review of the topics in it
    const read = pieceEvidence(barsReadIn(this.active.practice, bars), barTopics, PIECE_TOPICS);
    // the plays are read now, before the curriculum: a play kept meanwhile is not this one
    const isThis = plays.at(-1)?.at === Date.parse(last.at);
    const curriculum = isThis ? await this.curriculumOf(id) : null;
    // another player was opened meanwhile: the play was not theirs
    if (this.active.id !== id) return false;
    return (await this.updateKnowledge((k) => {
      const retained = isThis && marksRetained(plays, chart.id, DEFAULT_EVALUATION_RULES, k, curriculum);
      const record = pieceEvidence(bars, barTopics, PIECE_TOPICS, { retained });
      return record ? addEvidence(k, [record], KNOWLEDGE_CAP, RAISE, readCredit(RECALL_CREDIT, read)) : k;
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
    const knowledge = await this.knowledge();
    const cards = askableCards(knowledge.cards ?? [], LESSONS);
    return dailyQueue({ ...knowledge, cards }, now.toISOString(), RECALL_CONFIG, (iso) => dayString(new Date(iso)));
  }

  /**
   * Answers to recall cards (ft_1_46), each reviewed (rated, rescheduled, kept in the log and as evidence, with the ladder
   * raised and the cards it encompasses credited), then the initial stabilities fitted again when the log is due a fit
   * (core_15 slice 4), all in one write. A card no longer held is passed over. False when the save failed.
   */
  async reviewRecall(answers: readonly { readonly card: string; readonly answer: RecallAnswer }[]): Promise<boolean> {
    if (answers.length === 0) return true;
    return (await this.updateKnowledge((k) => {
      // reviewed as it was asked (`dueCards`): by what its lesson asks today
      const asked = new Map(askableCards(k.cards ?? [], LESSONS).map((c) => [c.id, c]));
      let next = k.cards ? { ...k, cards: k.cards.map((c) => asked.get(c.id) ?? c) } : k;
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
    const profile = id === this.active.id ? this.active : await this.keeper.read(id).catch(() => null);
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
    return this.keeper.changeOther(id, (base) => ({ ...base, placing: placingSchema.parse(change(base.placing ?? {})) }));
  }

  /** The active player's row on each concept ladder, the reading branches, note values, steps and ear (ft_0_10.AC13, d361) */
  get conceptRows(): LadderRow[] {
    return ladderRows(LEVEL_LADDERS, this.ladderLevels, earnedLevels(this.active));
  }

  /** The student's level on a ladder by id (core_22.AC14): 0 before its first level. */
  ladderLevel(id: string): number {
    return this.ladderLevels[id] ?? 0;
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

  /** Change a player's knowledge and write it; changes run one after another, so none is lost to another. */
  private updateKnowledge(change: (k: Knowledge) => Knowledge, id: string = this.active.id): Promise<KnowledgeOutcome> {
    return this.keeper.changeKnowledge(id, change);
  }

  /** Save a finished exchange of question and answer (ft_1_21.AC28): its XP counts, won or lost. */
  async completeExchange(record: ExchangeRecordData): Promise<CompletionOutcome> {
    const played = this.autoPlayedWithin(roundLasted(record.ms === undefined ? {} : { ms: record.ms })) ? this.active.playedWith : addPlayedWith(this.active, record.visitor, record, record.at, dayOf).playedWith;
    const outcome = addExchangeRecord(this.active, record, this.options.config, dayOf);
    return this.commit({ ...outcome, profile: { ...outcome.profile, ...(played ? { playedWith: played } : {}) } });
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
      await this.keeper.create(name?.trim() ?? t('profile.defaultName', { n: this.summaries.length + 1 }));
      return 'ok';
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

  /** Opens a player; `busy` when another window has them. */
  async switchTo(id: string): Promise<SwitchResult> {
    const result = await this.keeper.open(id);
    // the first picture of the visit needs them at once: the weather of the player's day (ft_1_14.AC13)
    if (result === 'ok') await this.keeper.look(id);
    return result;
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
    const done = await this.keeper.rename(id, name.trim());
    this.summaries = await this.options.repository.listProfiles();
    return done;
  }

  /**
   * Delete a player's save (ft_1_07, admin). The last player cannot be deleted: returns false. When the active player is
   * deleted, the first remaining player this window can open becomes active, one with no password (`locked`, d316) before any
   * that has one; when every other player is open in another window (d159) the delete is refused, returns false, and changes nothing;
   * so is that of a player open in another window, whose next save would bring them back.
   */
  async deletePlayer(id: string, locked: (id: string) => Promise<boolean> = () => Promise.resolve(false)): Promise<boolean> {
    if (this.summaries.length < 2) return false;
    return this.keeper.delete(id, async () => {
      const others = await Promise.all(this.summaries.filter((p) => p.id !== id).map(async (p) => ({ id: p.id, locked: await locked(p.id) })));
      return [...others.filter((p) => !p.locked), ...others.filter((p) => p.locked)].map((p) => p.id);
    });
  }

  exportActive(): Promise<string> {
    return this.keeper.export(this.active.id);
  }

  /** Any player's save as a file's text (the admin's user table, ft_1_07.AC15). */
  exportPlayer(id: string): Promise<string> {
    return this.keeper.export(id);
  }

  /** Import a backup. It becomes the active player. Returns readable errors when it cannot be read, and `full` when there is no room. */
  async importPlayer(text: string, mode: 'new' | 'replace'): Promise<{ ok: true } | { ok: false; errors: string[]; full?: true }> {
    // a new player needs room on the device (ft_1_07.AC10); replacing one does not
    if (mode === 'new' && !this.canAddPlayer) return { ok: false, errors: [`At most ${MAX_PLAYERS} players.`], full: true };
    const result = await this.keeper.importPlayer(text, mode);
    if (result.ok) await this.keeper.look(this.active.id);
    return result;
  }

  /** The keeper has put `profile` in memory: what the screens show follows. */
  private async adopt(profile: ProfileData): Promise<void> {
    this.derived = deriveProgress(profile, this.options.config);
    this.summaries = await this.options.repository.listProfiles().catch(() => this.summaries); // unreadable just now: the list of before
    this.keyboardListeners.forEach((listener) => listener());
    this.activeListeners.forEach((listener) => listener(profile.id));
  }
}
