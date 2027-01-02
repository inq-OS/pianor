import { blazeLight } from '../ui/pixel/keri/knollFeast';
import { cloudTones, rainClouds } from '../ui/pixel/overcast';
import { inWeather } from '../ui/pixel/rain';
import { bandTitle } from '../band/bandTitle';
import { partPieceId } from '../../core/band/tune';
import { playedTogether } from '../band/playedTogether';
import { bandGain } from '../../core/backing/book';
import { ART_DETAIL } from '../../core/layout/frame';
import type { VoiceInstrument } from '../../core/sound/sceneVoices';
import { fullAccess, seesAllOfKeri } from '../fullAccess';
import { rectCentre, type Rect } from '../../core/layout/rect';
import { STRIP_ROWS } from '../../core/layout/room';
import type { ActorDef, ActorState } from '../../core/scene/actor';
import { actorFrame, actorStateOf, behindWay, placeActor } from '../../core/scene/actorRuntime';
import type { ExitWay, SceneData, StandingPlace } from '../../core/scene/scene';
import type { CharacterId, Facing, ItemId, PieceId, ScriptId } from '../../core/contracts';
import type { SceneLook } from '../../core/sky/sceneLook';
import { isStringKey, t, type StringKey } from '../../core/text/strings';
import { contextOf } from '../context';
import { dialsNow } from '../humming';
import { motionAllowed } from '../motion';
import { isLeaving, startScene } from '../scenes';
import { watchKeyBash } from '../practice/bashDoor';
import { askedOn, askedToday } from '../room/kiurDay';
import { kiurComesInScene } from '../../core/recall/shoulder';
import type { ShoulderBack } from '../KiurAsksScene';
import { offerDue, SHOULDER_FLIGHT, shoulderFlight, shoulderPerch, type ShoulderOffer } from './shoulderOffer';
import { KIUR_FLIGHT, KIUR_PERCHED } from '../ui/pixel/kiur/kiurFrames';
import { castSceneHere, SCENE_SCREENS, watchVisit, type KeriScreen, type VisitData } from '../visit/islandVisit';
import { blit, createBitmap, zoomed, type Bitmap } from '../ui/pixel/bitmap';
import { stripArt } from '../ui/pixel/keri/stripArt';
import { C, PALETTE } from '../ui/pixel/palette';
import { ICONS, NOTE } from '../ui/pixel/iconArt';
import { LiveImage, PixelImage, PixelText, type PixelButton, type PixelButtonOptions, type RgbaArt } from '../ui/pixel/PixelObjects';
import { SCHOOL, bubblesAt, fishAt, jellyAt, schoolAt, type SwimPlace } from '../ui/pixel/swimMotion';
import type { CornerSymbol } from '../ui/pixel/cornerArt';
import { PixelScene } from '../ui/pixel/PixelScene';
import type { EndKeys } from '../../core/navigation/pianoNavigation';
import type { PianoPlay, PianoTarget } from '../ui/piano/PianoNavigator';
import { lookNow } from '../visit/lookNow';
import { GUST_MS, cloudCourses, daySky, lookMs } from '../ui/pixel/windMotion';
import { blownAt, blownBox } from '../ui/pixel/sway';
import { STILL_AIR, airOf, type Air } from '../ui/pixel/windField';
import { Flock, gullLooks } from '../ui/pixel/flock';
import { sprayAt } from '../ui/pixel/motes';
import { GULL_FLIGHT, SCHOOL_SWIM, surfPoints } from './sceneAir';
import { actorFrames, castAhead } from './actorSheets';
import { SceneFigure, type FigureStage } from './sceneFigure';
import { bearingOf, type Bearing } from '../../core/character/bearing';
import { Noticing, type Noticed } from '../../core/scene/noticing';
import { SceneWalkers, type Stance } from '../../core/scene/sceneWalkers';
import { lineText, SceneScript } from './sceneScript';
import { lineSpot, TALK, thoughtSpot, type LineArea } from '../../core/layout/talk';
import { readingMs } from '../../core/scene/scriptRunner';
import { scriptInk, spokenLine, spokenPages, talkColour } from '../ui/pixel/talkArt';
import type { ScriptView } from '../../core/scene/scriptRunner';
import { actorOf, ACTORS, BIRD_CALLS, CHARACTERS, CONCEPTS, CONVERSATIONS, EXCHANGE_RULES, ITEMS, MUSICIANS, SCRIPTS, WANDERER_RULES } from './scenesData';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { castCharacter, castSettingOf, castTeachPiece, onAtFirst, taughtInTalk, exchangeRulesFor, teachablePieces } from '../../core/island/cast';
import { tunesAwaited } from '../../core/island/habits';
import { characterPlace, mayStandIn, wandererPlace } from '../../core/island/haunts';
import { comesToday, inHours, keptStanding, standingElsewhere, wandererPlay, type CastToday } from '../../core/island/castToday';
import { KNOLL_FIRE } from '../../core/layout/knoll';
import { TendedFire } from '../../core/scene/tendedFire';
import { FIRE_RULES, placesByFire } from '../../core/island/fireEvening';
import { FAIR_RULES, fairGoers } from '../../core/island/fairDay';
import { DEFAULT_PRESENCE_RULES, placeKey } from '../../core/island/presenceRules';
import { snippetChart } from '../../core/errands/snippet';
import { helperTicks } from '../../core/plans/helper';
import { giveKeepsake, keptToday, playedFor, wandererAsks, wandererVerdict, wandererIdle, wandererWords, wanderersAiling } from '../../core/island/wanderer';
import { pieceTitle } from '../../core/text/pieceTitle';
import { castChanges, castHere, changeCast, comingTo, forgetCastChanges, needsAnswered, needsMastered } from '../visit/castHere';
import { keptAlone, placeAlone } from '../../core/island/stormEvening';
import { castHereNow, castStates, changed, scenePeople, withChanges, type CastChanges, type CastScene, type CastState } from '../../core/island/sceneCast';
import { castPanel } from '../../core/layout/castPanel';
import { TOOL_ICONS } from '../ui/pixel/toolArt';
import { actorFace } from './actorFace';
import { levelStaves, rectStaff } from './pageStaves';
import { cleanDaysOf, hasPhrases, phraseBookOver, studentPairs } from './studentPhrases';
import { shownExits } from '../visit/islandVisit';
import { exitArrowAt } from '../../core/layout/exitArrow';
import { glideAt } from '../../core/layout/glide';
import { EXIT_ARROWS, PLAY_SIGN } from '../ui/pixel/exitArrowArt';
import { clearOfWords, wordedPanel } from '../../core/layout/standPanel';
import { endMarks, gained, trainedMost, type Gained, type Holdings } from '../../core/island/gained';
import { learnPlate, learnRow, type Learned } from '../ui/pixel/learnPlate';
import { MARK_ACCENTS } from '../ui/pixel/markChip';
import { lapSign } from '../ui/pixel/lapSign';
import { drawnText, measure, renderMarks } from '../ui/pixel/font';
import { NAV_TAG } from '../ui/sharp/pianoNavShapes';
import type { SkillStandings } from '../../core/progression/skillLevels';
import { bagPicture, bundlePicture } from '../ui/pixel/prizeArt';
import { panelBitmap } from '../ui/pixel/frames';
import type { LegTurn } from '../ui/pixel/keri/pierPack';
import { learnBook } from '../ui/pixel/standArt';
import type { ToolbarItem } from '../ui/pixel/PixelScene';
import { MODE_COLOURS } from '../../core/variation';
import { colourToday } from '../../core/character/mood';
import { ailmentToday, helpedWith, lastAilment, unwellToday, type Ailing, type Ailment, type AilmentNeed } from '../../core/ailment/ailment';
import { ailmentPicture, ailmentThought, THOUGHT_SIZE, tuneThought } from '../ui/pixel/ailmentArt';
import { TurnsView } from './turnsView';
import { agreeEvening, eveningStage, heldTogether, playedEvening, type BandMoment } from '../../core/band/evening';
import { agreeWish, allMet, playedWish, wishOf, wishStage } from '../../core/band/wishes';
import { PERSUADE_RULES, askedRound, askedRounds, isOverScene, isUnderTune, joinBand, type OverScene, type UnderTune } from '../../core/band/persuade';
import { bandKeeper, bandWith, persuasionOf, startBandAsk, underTuneKeeper, underTuneOf, type BandAsk } from './bandTalk';
import { BandView } from './bandView';
import { metBy, musiciansOf, whoComes, wishBand, wishBook, wishTold } from './bandWishes';
import { wishCard } from '../ui/pixel/wishArt';
import { TalkView } from './talkView';
import { goOnByKey, KEY_GOES_ON_MS, QUIET_MS } from './goOnByKey';
import { ExerciseLight } from '../young/ExerciseLight';
import { backpackOf, keptEntries, toolsCarried, tunePages } from './backpack';
import { TeachView } from './teachView';
import { ExchangeView, type ExchangeConcept, type ExchangeQuestion, type ExchangeStaff } from './exchangeView';
import { signed } from '../madeSigns';
import { madeQuestionsHere } from './madeQuestions';
import { askerOf, circleOf, EMBER_STEPS, emberGame, emberStepAfter, emberTuneInSteps, type EmberStep } from '../../core/ember';
import { firstHalfGame, halfHeldFor, halvesStepAfter, heldHalf, tuneText, twoHalvesGame, type HalvesStep } from '../../core/halves';
import type { TurnGame } from '../../core/turns';
import type { Player } from '../../core/turns/players';
import roundsJson from '../../../content/music/rounds.json';
import { boatStepAfter, sungAsked, sungNext, sungPages, tuneInSteps, tuneRequest, type BoatStep, type RoundKind, type RoundPage, type RoundTune } from '../../core/boatround';
import { askedSong, callsOf, LAST_WORD_RULES, leftHand, leftsTurn, ownsTurn, roundOf, songInSteps, songRequest, stepAfter, type Song, type SongRequest } from '../../core/lastword';
import { BoatRoundView, type ThirdVoice } from './boatRoundView';
import { TradeView } from './tradeView';
import { phraseContent } from '../backing/phraseContent';
import { touchOf } from '../band/musiciansUnder';
import { musicianPart } from '../../core/band/persuade';
import { answerLineLayout } from '../../core/trainer/staffFrame';
import { canSolo } from '../../core/solo/saxLead';
import { loadCells } from '../../core/solo/cells';
import soloCellsJson from '../../../content/solo/jazz-cells.json';
import { tradeSong } from '../../core/trading';
import { LastWordView } from './lastWordView';
import { MadeInSteps } from './madeInSteps';
import { companyOf } from '../../core/templates';
import { gateContent, GENERATOR_LADDERS, SHIPPED_VOICES } from '../generatorContent';
import { answerStaves, bandStaff, exchangeStaff, type SceneFrame } from './sceneStaff';
import { exchangeRecord, type ExchangeState, type MadeAt } from '../../core/exchange/answer';
import { markShown, showWanted } from '../../core/exchange/show';
import { moveFlag, moveTurn, type MovePair } from '../../core/exchange/moves';
import { answerable, answerBarPlays, exchangeAfter, turnCharts, type TurnCharts } from '../../core/exchange/exchangePlay';
import { notesMistakes, spotsAfterAnswer } from '../../core/exchange/mistakeSpots';
import type { PhraseBookView } from './phraseBookView';
import { phraseBookPicture } from '../ui/pixel/phraseBookArt';
import type { StudentBook } from '../../core/exchange/studentBook';
import { CONCEPT_RULES, conceptClimbs, conceptDots, conceptFormOn, conceptPrize, conceptQuestions, laddersOf, madeLevelsOf, madeRequests, type MadeAsk } from '../../core/exchange/concept';
import { VOICE_RULES } from '../../core/voices/rules';
import { warmUpAsked, warmUpDue, type ExchangeWarmUp, type WarmUpBook } from '../../core/exchange/warmUp';
import { pickQuestions, pieceDues, weekPiece } from '../../core/exchange/picker';
import { loadRoad } from '../road/roadData';
import type { StorySpot } from '../../core/story';
import { storyBegun, storyLine, storyPuzzle, storySpots } from './storyData';
import { learnedTaught, nextTune, teachAfter, teachLevelOf } from '../../core/exchange/teach';
import { learnedHand } from '../../core/learn/progress';
import { pieceLearned } from '../../core/learn/route';
import { withSpots } from '../../core/learn/spots';
import type { JudgeEvent } from '../../core/judge';
import { StaffView } from '../ui/staff/StaffView';
import { layoutStaff } from '../../core/layout/staff';
import { staffSpaceLimits } from '../../core/layout/canvasSize';
import { talkTeaching, type Outcome } from '../../core/dialogue/talk';
import type { Chart } from '../../core/chart';
import { aboutKey, characterKnown, prizeFor, type CharacterDef } from '../../core/character/character';
import { applyTalkEffects, talkFactsOf } from '../../core/dialogue/talkWorld';
import { meetCharacter, memoriesTold } from '../../core/island/presenceRules';
import type { CarriedTune, WorldState } from '../../core/island/worldState';
import { recallsOf, tellsHum, type RecallInput } from '../../core/dialogue/recall';
import type { Plays } from '../../core/voices';
import { movesOf, playsLike, SCENE_VOICES, toldOf } from '../humming';
import type { TalkFacts } from '../../core/dialogue/talk';
import type { Conversation } from '../../core/dialogue/conversation';
import { Random } from '../../core/random';
import { phraseBook } from '../../core/exchange/phraseBook';
import { agreeToCarry, carriedHeard, tuneUnderWay } from '../../core/island/carriedTunes';
import { carriedFrom, carryFacts, characterName, sentTo, tuneOnItsWay } from './carriedTune';
import { beforeAsked, turnAbout, type AskedKind } from '../../core/dialogue/turnAbout';
import { tuneMissed } from '../../core/exchange/tuneMissed';
import { songQuestions, songRules } from '../../core/exchange/songRound';
import { songIdOfChart } from '../../core/song/chartId';
import { lastPlayDay } from '../../core/curriculum/fromLog';
import { dayString } from '../../io/teacher/teacherDesk';
import { type LifeLayer, type PictureFigure, type SceneDive, type SceneFire, type SceneLife, type ScenePicture, type SceneRound, type SceneTower } from './sceneLife';
import type { HelpColours, HelpTopic } from '../../core/help/topics';
import { areaOfPicture } from '../help/areas';

/** How long the view takes to pan down into a place's second view, or up out of it (ft_1_19). */
const PAN_MS = 900;
/** How much of the fire is pressed before the people round it, in cells: its flames. */
const FLAMES = { w: 16, h: 24 };
const meets = (press: { x: number; y: number; width: number; height: number }, at: Rect): boolean => press.x < at.x + at.w && press.x + press.width > at.x && press.y < at.y + at.h && press.y + press.height > at.y;
/** How long it takes to look up a tall picture, or back down it (ft_1_19.AC15; AX-3 provisional): slow enough to feel how high it is. */
const LOOK_UP_MS = 2600;
/** How long each picture of the way round a place shows (ft_1_19.AC17; AX-3 provisional), and the areas at the picture's sides that lead on round it (layout cells from its corner). */
const TURN_MS = 62;
const ROUND_WAY = { y: 40, w: 36, h: 140 } as const;

const NAME_ABOVE = 9;
/** Rows under the pictures of the wanderer's board for their words. */
const WANDERER_WORD_ROWS = 11;
/** The screen whose rounds answer each need (ft_1_73 rule 4). */
const ROUNDS_OF = { reach: 'transpose', home: 'ending', colour: 'modes', pulse: 'steady', join: 'joined', ear: 'byEar', pace: 'slow' } as const satisfies Record<AilmentNeed, string>;
/** How long an unwell character's thought stands before it rises or sinks. */
const THOUGHT_BOB_MS = 700;
/** How often a place looks whether a character's hours opened or closed (ft_1_50.AC8). */
const HOURS_LOOK_MS = 20_000;
/** The longest step the walkers take at once, so a page that stood still does not make them leap. */
const LONGEST_STEP_MS = 100;
/** How often a walker's next frame is cast before it walks. */
const CAST_EVERY_MS = 60;
/** The least a press area is on somebody who walks far off, art pixels. */
const LEAST_PRESS = { w: 14, h: 20 } as const;
/** How much wider than the figure the press area of one who walks is on each side, art pixels: a finger lands a little behind it. */
const WALKING_SLACK = 4;
/** Before the documents are read. */
const NOBODY_YET: CastToday = { characters: {}, picked: {}, wanderers: {}, helper: null };
/** The room between a face and the edge of its button in the panel of who is here, art pixels, how solid the face of one who may come is, and of one who cannot, and the side of the cross on one who never comes. */
const FACE_EDGE = 2, CAST_AWAY = 0.65, CAST_FADED = 0.4, CROSS = 7;
/** The side of a character's face on a board, in fine pixels, before it is drawn twice as large. */
const FACE_ON_BOARD = 24;
/** The gap round the lines at the head of a board. */
const HEAD_GAP = 5;
/** From a word on a board to the ring round its choice, and to the board's edge. */
const WORD_EDGE = 4;
/** Between a word on a board and the piano's note under it, where the note's tail goes. */
const TAG_ROOM = 4;
/** A second press this soon after a wanderer's ask showed is a double tap, never an answer (d293). */
const DOUBLE_TAP_MS = 600;

/** What a character tells of a tune before it teaches it (d263); a piece the teacher picked from elsewhere may have no story. */
const storyOf = (piece: PieceId): StringKey => {
  const story = aboutKey(piece);
  return isStringKey(story) ? story : 'talk.tuneChosen';
};

/** The demo cast (`?actors=1`, dev only): who stands on the scene's first places, and in which state. AX-3 provisional. */
/** What opens a scene: a visit from the screensaver, and a script to run in it (ft_1_24.AC6). */
export interface AdventureData extends VisitData {
  script?: ScriptId;
}

/** The states a scripted actor can show (its own, or idle in their place). */
const SCRIPT_STATES: readonly ActorState[] = ['idle', 'walk', 'talk', 'play'];

const DEMO_CAST: readonly { actor: string; state: ActorState }[] = [
  { actor: 'kiur', state: 'talk' },
  { actor: 'villager', state: 'idle' },
  { actor: 'placeholder', state: 'idle' },
];

/**
 * One painted place on Keri as data (ft_1_24.AC1, AC2, AC3; d137): the scene's `SceneData` (`content/scenes/<id>.json`)
 * and its picture's life (`sceneLife.ts`) make the screen; no place has a class of its own. The picture, its clouds and
 * what moves over it are laid once per drawing and move by the scene's animators, and the actors stand on the scene's
 * places as sprites stepped every frame, never by drawing the scene again. Back returns to the map of Keri; the
 * screensaver (ft_1_17.AC4) shows a scene too, and then any input returns to the room. With `?actors=1` (dev) the demo
 * cast stands.
 */
export class AdventureScene extends PixelScene {
  protected override keyboardNavigation = true;
  /** The power user's hand (ft_1_57): the exchange opens over the scene, so a grade can be set before one starts. */
  protected override autoPlayHere = true;
  protected override onAsStudent = (turn: () => void): void => {
    turn();
    // the student's view shows who a student meets, so nobody brought here by hand stays
    forgetCastChanges();
    this.redraw();
    // other scenes are open to a student, so its characters may stand elsewhere
    void this.readCast(this.talkVisit);
  };
  /** Nothing is chosen with the keys while the view glides, as nothing shows to be pressed. */
  protected override focusables(): PixelButton[] {
    if (this.glidingUp !== null || this.turningTo !== null) return [];
    const all = super.focusables();
    if (!this.boardAsks) return all;
    const board = all.filter(({ labelText }) => this.boardWords.includes(labelText));
    return board.length > 0 ? board : all;
  }
  /** A wanderer's, the helper's or Kiur's board waits for an answer, and nothing lies over it. */
  private get boardAsks(): boolean {
    return !this.talk && !this.menuOpen && Boolean(this.wandererLine?.ask || this.helperAsking || this.offer?.landed || this.whatNow);
  }
  protected override asStudentWaits(): boolean {
    return !this.free || this.menuOpen;
  }
  private look: SceneLook | null = null;
  /** Shown by the screensaver (ft_1_17.AC4): any input goes back to the room, and Back does too. */
  private visiting = false;
  private scriptId: ScriptId | null = null;
  /** The script running in this visit, or the one that ran (it stays done, its actors where it left them). */
  private scripted: SceneScript | null = null;
  /** The conversation open over the scene (ft_1_22.AC1), its layer, and the player's world it reads and writes. */
  private talk: TalkView | null = null;
  /** A character teaching its phrase over the scene (ft_1_22.AC3), opened from a conversation; it shares the talk's layer. */
  private teach: TeachView | null = null;
  /** The exchange of question and answer over the scene (ft_1_21.AC26) or the last word (ft_1_85), opened from a conversation; it shares the talk's layer. */
  private exchange: ExchangeView | LastWordView | BoatRoundView | TurnsView | TradeView | null = null;
  private book: PhraseBookView | null = null;
  /** The due day of each piece on the player's road, read once a visit (the exchange's week piece). */
  private dueRead: Promise<Record<string, string>> | null = null;
  private pieceDue: Record<string, string> = {};
  private talkLayer: Phaser.GameObjects.Container | null = null;
  private world: WorldState | null = null;
  /** False when the world could not be read: then nothing is written over it this visit. */
  private worldSaves = true;
  /** A talk is opening (its world is being read). */
  private opening = false;
  /** The world being read for this visit: once read, the band shows its items and a talk reads it. */
  private worldRead: Promise<void> | null = null;
  /** Counts the visits, so a world read that finishes after the scene was opened again is dropped. */
  private talkVisit = 0;
  /** The hotspot whose look line shows (ft_1_24.AC4), and the timer that ends it. */
  private looking: string | null = null;
  private lookTimer: Phaser.Time.TimerEvent | null = null;
  private lookImage: PixelImage | null = null;
  /** The arrows of the ways out and the signs of the puzzles, by id: each shows while the pointer or the focus is on its way, or always on a touch screen. */
  private exitArrows = new Map<string, PixelImage>();
  /** A touch was seen on this device: touch has no hover, so the ways' arrows show all the time from then on. */
  private touchSeen = false;
  /** The ways the pointer or the focus is on now. */
  private overWays = new Set<string>();
  /** True for the first moments of a visit: every way's arrow shows once, so a child sees where the paths go without hovering. */
  private hintingWays = false;
  private hintTimer: Phaser.Time.TimerEvent | null = null;
  /** The figures of the characters in the scene, by id: which of their states shows (they talk while their line shows). */
  private readonly figures = new Map<string, (state: ActorState) => void>();
  /** The head each character's lines are said over, by id, while it stands here (`talkTo`). */
  private readonly characterSpots = new Map<string, () => { x: number; y: number }>();
  /** Where everybody stands and walks on this visit (ft_1_24.AC10); kept while the scene is drawn again. */
  private walkers: SceneWalkers;
  private bonfire = new TendedFire(KNOLL_FIRE);
  /** Who looks at whom, and listens (ft_1_24.AC12). */
  private noticing = new Noticing('');
  /** How each moves by its nature, on this visit (ft_1_24.AC13). */
  private readonly bearings = new Map<string, Bearing>();
  /** Whose conversation is open, or was last: with its teaching or exchange it is the one heard. */
  private partner: CharacterId | null = null;
  /** Who is seen coming in, and from which scene. */
  private coming = new Map<string, string>();
  /** Who is drawn here, back to front, and what shows each at a time, given who may walk. */
  private figureStage: FigureStage | null = null;
  /** The layer under what stands before the sky, for who is seen through it (a place `beyond`). */
  private beyond: Phaser.GameObjects.Container | null = null;
  private readonly people = new Map<string, (time: number, going: boolean) => void>();
  /** Their press areas, and the order these lie in: whoever stands in front takes the press. */
  private readonly presses = new Map<string, PixelButton>();
  private pressOrder = '';
  /** The fire's press (ft_1_87 rule 11), and its flames, which are pressed before those who stand round them. */
  private flames: { press: PixelButton; area: Rect } | null = null;
  /** Who waits: the pointer or the focus is on them, or they are unwell and stay where they are. */
  private readonly pointedAt = new Set<string>();
  private readonly staying = new Set<string>();
  /** Whose walking frames are cast for this visit's hour. */
  private readonly warm = new Set<string>();
  private walkedAt = 0;
  private castAt = 0;
  /** Away in the place's second view: under the water (`SceneLife.dive`), or up at the top of a tall picture (`SceneLife.tower`); every visit starts in the first. */
  private deep = false;
  /** Whether a gliding view (`glide`) is on its way up or down, else null: a scene drawn again on the way is drawn where it was going. */
  private glidingUp: boolean | null = null;
  /** Where one stands in a place one walks round (`SceneLife.round`), the way to another stand while one turns there, and the layer the turning is shown in. */
  private stand = 0;
  private turningTo: number | null = null;
  /** The ways on round the place where one stands now, by side. */
  private roundWays: { left?: PixelButton; right?: PixelButton } = {};
  /** The side one walked on to with the keys: they stay on that way, or on the one back where it ends, once the place is drawn. */
  private keysGoOn: 'left' | 'right' | null = null;
  private roundOver: Phaser.GameObjects.Container | null = null;
  /** A tall picture and all that lives in it, which glides as one, and what lies still over it (ways, press areas). */
  private tall: { picture: Phaser.GameObjects.Container; over: Phaser.GameObjects.GameObject[] } | null = null;
  /** The gulls and the school, kept while the scene is open so a redraw (a look, a resize) does not start them again. */
  private flocks: { gulls?: Flock; school?: Flock } = {};
  /** While the view pans between the two, presses do nothing. */
  private panning = false;
  /** The player's curriculum (the teacher's cast, ft_1_37), read with the world; null before, or when it cannot be read. */
  private curriculum: Curriculum | null = null;
  /** Who stands where today (ft_1_37 slice 3); null until the documents are read. */
  private today: CastToday | null = null;
  /** The power user's panel of who is here is open (ft_Y_20.AC9). */
  private castOpen = false;
  /** The day `today` was read for. */
  private castDay = '';
  /** The pieces the student has learned, as the cast was read; null before. */
  private learnedNow: number | null = null;
  /** The character unwell today (ft_1_73), once the world is read, and the one just made well. */
  private unwell: Unwell | null = null;
  private helped: CharacterId | null = null;
  /** The character whose tune the student has just learned: it speaks as they come back. */
  private taughtBy: CharacterId | null = null;
  /** The character whose tune the student just played for it, and how it went (ft_1_22.AC17), until it has said so. */
  private tuneHeard: { readonly id: CharacterId; readonly right: number; readonly total: number; /** The tune, where it was one sent by another (ft_1_95). */ readonly carried: CarriedTune | null } | null = null;
  /** Who asked whom for its tune on which day: once a day, so another press goes to its menu (`tuneAskKey`). */
  private readonly tuneAsked = new Set<string>();
  /** The character the student comes back to from playing its tune: it stays for this visit, its hours over or not, so its answer is heard. */
  private listener: CharacterId | null = null;
  /** The puzzle the student comes back from solved (ft_1_84): its line is said once the world is read, also where something new stands on its spot. */
  private solved: string | null = null;
  /** The one made well stays for this visit, its hours over or not, so its thanks is heard. */
  private stays: CharacterId | null = null;
  /** Whose tune was just learned: it stays for this visit too. */
  private learnedFrom: CharacterId | null = null;
  /** Back from what a musician of the band asked (ft_1_83): it stays for this visit, and until `bandTold` it has yet to speak of it. */
  private bandBack: AdventureData['band'] | null = null;
  /** The phrase book's pages to open again as the student comes back from one of its tunes (ft_1_22.AC18). */
  private bookBack: number | null = null;
  private bandTold = false;
  /** The band playing over the scene now, and how the evening just played went, until its host has spoken of it (ft_1_83, "Events"). */
  private evening: BandView | null = null;
  private eveningOver: BandMoment | null = null;
  /** Back from a wanderer's ask: the play it hears once the documents are read (ft_1_37.AC7). */
  private wandererBack: NonNullable<AdventureData['wanderer']> | null = null;
  /** The line a wanderer says now over its head, whether it is its ask (a press then opens the piece), and its timer. */
  private wandererLine: { id: string; text: string; ask: 'help' | 'piece' | null } | null = null;
  /** Its mouth moves this long, however long an ask then waits for its answer. */
  private wandererSpeaksUntil = 0;
  /** The wanderers who said on this visit what they wait for (`wandererIdle`). */
  private readonly waitSaid = new Set<string>();
  /** The wanderers whose ask for help was put off today: the next press hears the rest they have to say, their piece first (ft_1_73.AC10). */
  private readonly helpPutOff = new Set<string>();
  /** Those who told on this visit which tune they were humming (ft_1_82.AC13): once, so the other things they say get their turn. */
  private readonly tuneSaid = new Set<string>();
  /** What each character asked for at the last presses of this visit, so that the other things it has to ask get theirs (ft_1_22.AC21). */
  private readonly askedLast = new Map<CharacterId, readonly AskedKind[]>();
  private wandererTimer: Phaser.Time.TimerEvent | null = null;
  private wandererLineImage: PixelImage | null = null;
  /** When the ask's board showed (the scene's clock): a press on it this soon after is a double tap, and is ignored. */
  private wandererAskedAt = 0;
  /** When a key of the piano last went down. */
  private keyAt = -Infinity;
  /** The teacher's helper's ask is open (ft_1_55). */
  private helperAsking = false;
  /** A game with a character is over, and it is asked what comes now (ft_1_22.AC24). */
  private whatNow: WhatNow | null = null;
  /** What the student held as the game began. */
  private heldBefore: (Holdings & { readonly levels: Readonly<Record<string, number>>; readonly skills: SkillStandings }) | null = null;

  constructor(private readonly sceneData: SceneData, private readonly life: SceneLife) {
    super(sceneData.id);
    this.walkers = new SceneWalkers(sceneData, '');
  }

  /** A place on Keri shows the map in its corner, where Back goes; a visit from the room goes back to the room (ft_1_20 rule 3). */
  protected override cornerSymbol(): CornerSymbol {
    return this.visiting ? 'back' : 'map';
  }

  /** A script runs by itself, and a view that opens or pans is on its way: nothing is to be chosen (ft_1_90 rule 13). */
  protected override pianoFree(): boolean {
    return !(this.opening || this.panning || (this.scripted && !this.scripted.done) || isLeaving(this));
  }

  /** A teaching, an exchange, the band's evening or a pair of the phrase book is played over the scene. */
  protected override playedHere(): PianoPlay | null {
    const { evening, book } = this, view = this.teach ?? this.exchange;
    // the band waits for nobody
    if (view instanceof TradeView) return { when: () => !view.atEnd, runs: true };
    // at the end any key goes on (`goOnByKey`)
    if (view) return { when: () => !view.atEnd, held: () => view.hold(), back: () => view.goOn() };
    if (evening) return { when: () => !evening.atEnd, runs: true };
    return book?.listening ? {} : null;
  }

  /** Asked what comes now, the piano's keys have nothing else to do: the notes stand on the board without the call, once a student who played on has rested. */
  protected override pianoAsking(): EndKeys | null {
    return this.whatNow && !this.menuOpen && this.boardStood() && this.time.now - this.keyAt >= QUIET_MS ? contextOf(this).pianoEnds?.() ?? null : null;
  }

  protected override pianoAsksAlone(): boolean {
    return this.whatNow !== null;
  }

  /** The board has stood long enough for a press to be meant for it: longer after a game, whose last key or tap must not choose. */
  private boardStood(): boolean {
    return this.time.now - this.wandererAskedAt >= (this.whatNow ? KEY_GOES_ON_MS : DOUBLE_TAP_MS);
  }

  /** Over the board of a talk's choices, off their words. */
  protected override pianoSignFoot(): number {
    return this.talk?.boardTop ?? super.pianoSignFoot();
  }

  /** While somebody talks, the talk's own choices; while a board asks, its choices alone. */
  protected override pianoTargets(): PianoTarget[] {
    if (this.talk) return this.talk.pianoTargets();
    if (this.playedHere()) return this.pianoWayOut();
    if (this.book) return this.book.places();
    const all = super.pianoTargets();
    if (!this.boardAsks) return all;
    const board = all.filter(({ name }) => this.boardWords.includes(name));
    // by the word's row, so that the note stands under the word and covers neither it nor the picture
    return board.length > 0 ? board.map((one) => ({ ...one, rect: { ...one.rect, y: one.rect.y + one.rect.height - 1, height: TAG_ROOM - 1 } })) : all;
  }

  protected override back(): void {
    if (this.talk) return this.talk.leave();
    if (this.evening) return this.evening.leave();
    if (this.teach) return this.teach.leave();
    if (this.exchange) return this.exchange.leave();
    if (this.book) return this.book.back();
    // Esc while a wanderer asks is Not now, as a press beside its board
    if (this.wandererLine?.ask) return this.closeWanderer();
    if (this.offer?.landed) return this.closeOffer();
    if (this.whatNow) return this.boardStood() ? this.closeWhatNow() : undefined;
    // Esc skips a script that may be skipped; once it is done, Back leaves as always
    if (this.scripted?.skip()) return;
    if (this.panning) return;
    if (this.castOpen) return this.showCast(false);
    // from the second view Back goes to the first
    if (this.deep) {
      if (this.life.tower) this.glide(false);
      else this.pan(false);
      return;
    }
    startScene(this, this.visiting ? 'profile' : 'keriMap');
  }

  init(data?: AdventureData): void {
    this.visiting = data?.visiting === true;
    this.scriptId = data?.script ?? null;
    this.wandererBack = data?.wanderer ?? null;
    this.helped = data?.helped ?? null;
    this.taughtBy = data?.taught ?? null;
    this.stays = this.helped;
    this.learnedFrom = this.taughtBy;
    this.heldBefore = null;
    this.listener = data?.wanderer && CHARACTERS.has(data.wanderer.id) ? data.wanderer.id : null;
    this.solved = data?.solved ?? null;
    this.bandBack = data?.band ?? null;
    this.bookBack = data?.book ?? null;
    this.bandTold = false;
  }

  /** Back from Settings the place opens as it was started, but a thanks, a play or a solved puzzle's line once heard is not said again (ft_1_73, ft_1_22.AC17, ft_1_84). */
  protected override settingsReturnData(): object | undefined {
    const data = super.settingsReturnData(), heard = this.wandererBack === null && this.tuneHeard === null;
    return { ...data, ...(this.stays !== null && this.helped === null ? { helped: undefined } : {}), ...(heard ? { wanderer: undefined } : {}), ...(this.bandTold ? { band: undefined } : {}), ...(this.taughtBy === null ? { taught: undefined } : {}), solved: undefined };
  }

  /** The script of this visit: whether one runs, is done, what it gave and the line said now. For the demo and the tests. */
  get scriptState(): { id: ScriptId; done: boolean; given: readonly string[]; saying: string | null; line: Rect | null; picture: Rect | null } | null {
    const s = this.scripted;
    const line = s?.view().line;
    return s ? { id: s.script.id, done: s.done, given: s.given, saying: line ? lineText(line.line) : null, line: line ? this.scriptLineBox : null, picture: this.scriptPicture } : null;
  }
  /** Where the script's line is drawn and the picture it stays in, art pixels: for the tests. */
  private scriptLineBox: Rect | null = null;
  private scriptPicture: Rect | null = null;

  /** A scene object is reused on every visit: each visit decides its sky again. */
  override create(): void {
    this.look = null;
    this.deep = false;
    this.glidingUp = null;
    this.stand = 0;
    this.turningTo = null;
    this.keysGoOn = null;
    this.hintTimer = null;
    this.flocks = {};
    this.panning = false;
    this.talk = null;
    this.teach = null;
    this.exchange = null;
    this.evening = null;
    this.eveningOver = null;
    this.whatNow = null;
    this.world = null;
    this.worldSaves = true;
    this.opening = false;
    this.looking = null;
    this.lookTimer = null;
    this.lookImage = null;
    this.learnedNow = null;
    this.waitSaid.clear();
    this.helpPutOff.clear();
    this.tuneSaid.clear();
    this.askedLast.clear();
    this.tuneHeard = null;
    this.curriculum = null;
    this.today = null;
    this.castOpen = false;
    this.unwell = null;
    this.wandererLine = null;
    this.helperAsking = false;
    this.offer = null;
    this.wandererTimer = null;
    this.wandererLineImage = null;
    this.talkVisit += 1;
    const seed = [contextOf(this).profiles.profile.id, this.todayString(), this.talkVisit].join('#');
    this.bearings.clear();
    this.bonfire = new TendedFire(KNOLL_FIRE);
    this.walkers = new SceneWalkers(this.sceneData, seed, (id) => this.bearingNow(id));
    this.noticing = new Noticing(seed, (id) => this.bearingNow(id));
    this.partner = null;
    this.coming = comingTo(this.castScene);
    this.warm.clear();
    this.worldRead = this.readWorld(this.talkVisit);
    this.dueRead = null;
    // Kiur once more with the cards still due, once the scene has read who stands here (ft_1_46 rule 1)
    const visit = this.talkVisit;
    void this.worldRead.then(async () => {
      // nobody stands, nor speaks, in a picture still on its way
      if (this.helped ?? this.tuneHeard ?? this.taughtBy) await this.life.pictures.load((this.look ??= lookNow(this)).phase).catch(() => null);
      if (visit === this.talkVisit && this.helped && this.sys.isActive()) await this.thankedBy(this.helped);
      // the scene may have been opened anew meanwhile: what it was opened for is that visit's own
      if (visit !== this.talkVisit) return;
      this.helped = null;
      if (this.tuneHeard && this.sys.isActive()) await this.talkTo(this.tuneHeard.id, true);
      if (visit !== this.talkVisit) return;
      this.tuneHeard = null;
      const { bandBack } = this;
      // the night of an evening may not be loaded yet, and nobody stands in a picture that is not there
      if (bandBack?.evening) await this.life.pictures.load(bandBack.evening.hour).catch(() => null);
      if (visit !== this.talkVisit) return;
      if (bandBack && !this.bandTold && this.sys.isActive()) {
        const { character, evening } = bandBack;
        if (!evening || !this.openEvening(character, 'evening')) await this.talkTo(character, true);
      }
      if (visit !== this.talkVisit) return;
      this.bandTold = true;
      const { taughtBy } = this;
      this.taughtBy = null;
      if (taughtBy && this.free) await this.taughtTold(taughtBy);
      if (visit !== this.talkVisit) return;
      if (this.solved && this.sys.isActive()) this.lookAt(this.solved);
      const { bookBack } = this;
      this.bookBack = null;
      if (bookBack !== null && this.sys.isActive() && this.openPhraseBook(bookBack)) return;
      void this.askOnShoulder(visit);
    });
    // while a conversation is open its keys are its own, ahead of the screen's keyboard navigation
    this.onWindowKey((e) => {
      // under Kiur's door the keys are the door's
      if (this.sys.isPaused()) return;
      if (!(this.talk?.key(e) ?? this.teach?.key(e) ?? this.exchange?.key(e) ?? this.book?.key(e) ?? this.evening?.key(e))) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    });
    if (this.visiting) watchVisit(this, this.sceneData.id);
    // touch has no hover: from the first touch on, every way's arrow shows (ft_1_24.AC9)
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!p.wasTouch || this.touchSeen) return;
      this.touchSeen = true;
      this.showArrows();
    });
    // the ways' arrows show for a moment as the visit opens (ft_1_24.AC9; AX-3 provisional: EXIT_HINT_MS)
    this.overWays.clear();
    this.hintWays();
    this.time.addEvent({ delay: HOURS_LOOK_MS, loop: true, callback: () => this.followHours() });
    // whoever stands here adds a voice to the scene's music (ft_1_41.AC6), silent while somebody talks
    const leaves = contextOf(this).placeSounds?.peopled(() => (this.talk || this.wandererLine || this.helperAsking || this.offer || this.scripted ? null : [...this.characterSpots.keys(), ...this.wanderersHere.ids]),
      // of those the ones of the student's band play together (ft_1_82 rule 17), by the fire whoever plays (rule 22), and on their evenings the one in the shelter (rule 23) or whoever plays in a style (rule 24)
      (...asked) => (this.world ? playedTogether(this, this.world, { fair: this.fairHere, fire: this.sceneData.id === FIRE_RULES.scene ? this.castNow.fire : undefined, lone: this.castScene === this.castNow.lone?.scene ? this.castNow.lone : undefined }, ...asked) : null));
    if (leaves) this.events.once('shutdown', leaves);
    // what still plays when the scene closes is silenced and not kept
    this.events.once('shutdown', () => { this.teach?.stop(); this.teach = null; this.exchange?.stop(); this.exchange = null; this.book?.stop(); this.book = null; this.evening?.stop(); this.evening = null; });
    this.scripted = null;
    if (this.scriptId !== null) {
      const script = SCRIPTS.get(this.scriptId);
      if (!script) throw new Error(`no script ${this.scriptId} in content/scripts`);
      const context = contextOf(this);
      // the visit the script runs in: an item it gives counts only while the scene is still on that visit
      const visit = this.talkVisit;
      const running = new SceneScript(script, this.sceneData, context.pieces, context.audio, (item) => void this.keepGiven(item, visit));
      this.scripted = running;
      // the phrases a script plays are heard over a silent place
      context.placeSounds?.setPlaying(true);
      this.events.once('shutdown', () => {
        running.stop();
        context.placeSounds?.setPlaying(false);
      });
      // a press anywhere, or Space or Enter, ends the line being said (MI2)
      this.input.on('pointerdown', () => running.press());
      // while it runs Space and Enter are the script's own: they never press a focused door behind it
      this.onWindowKey((e) => {
        if (running.done || (e.key !== ' ' && e.key !== 'Enter')) return;
        running.press();
        e.preventDefault();
        e.stopImmediatePropagation();
      });
    }
    // key bashing while a character's exchange or teaching is open brings Kiur to the door (ft_1_15 rule 6)
    watchKeyBash(this, contextOf(this).keyboard, () => void this.leaveForRoom(), {
      // in bars traded the student makes up what they like, and no way of playing is bashing
      when: () => (this.exchange !== null && !(this.exchange instanceof TradeView)) || this.teach !== null,
      held: () => { this.exchange?.hold(); this.teach?.hold(); },
      back: () => { this.exchange?.goOn(); this.teach?.goOn(); },
    });
    // bars traded hear the key that ends them themselves
    this.events.once('shutdown', contextOf(this).keyboard.onNote((e) => { if (e.kind === 'on' && e.velocity > 0) this.keyAt = this.time.now; }));
    goOnByKey(this, () => this.teach ?? (this.exchange instanceof TradeView ? null : this.exchange));
    super.create();
  }

  /** Out by Kiur's door: what is played ends as Back ends it, and once it is kept the room opens. */
  private async leaveForRoom(): Promise<void> {
    this.exchange?.leave();
    this.teach?.leave();
    // the scene may still stand paused under the door, so the visit tells whether it is the same one
    const visit = this.talkVisit;
    await this.keeping;
    if (visit === this.talkVisit && !isLeaving(this)) startScene(this, 'profile');
  }

  /** The last exchange being kept, so leaving waits for it. */
  private keeping: Promise<void> = Promise.resolve();

  /** `id` speaks of the tune just learned from it: its line is said once ever, so from then on the board asks at once (ft_1_22.AC24). */
  private async taughtTold(id: CharacterId): Promise<void> {
    const def = CHARACTERS.get(id);
    if (def && this.world?.flags.includes(`${id}-taught-said`)) this.askWhatNow(def, null, null);
    else await this.talkTo(id, true);
  }

  /** The words of one just made well (ft_1_73): a character's in its talk, a wanderer's over its head. */
  private async thankedBy(id: string): Promise<void> {
    const words = this.world && wandererWords(WANDERER_RULES, id, this.world.helped?.[id]?.of)?.well;
    if (words === undefined) {
      await this.talkTo(id, true);
      return;
    }
    this.sayWanderer(id, t(words as StringKey), null);
    this.redraw();
  }

  /**
   * Kiur comes to the shoulder once more in a scene with recall cards still due (ft_1_46 rule 1): at most once a day, never
   * while a script, a talk, a teaching or a wanderer's line is on, nor in a visit the screensaver shows; leaving his
   * asking comes back here.
   */
  private async askOnShoulder(visit: number): Promise<void> {
    const { profiles, flags } = contextOf(this);
    if (this.visiting || flags.autoplay) return;
    const due = await profiles.dueCards().catch(() => []);
    if (visit !== this.talkVisit || !this.sys.isActive()) return;
    const busy = this.overScene.length > 0 || this.opening || this.whatNow !== null || this.wandererLine !== null || (this.scripted !== null && !this.scripted.done)
      // nor while the view pans, or once an exit was pressed and the scene is on its way out
      || this.panning || isLeaving(this);
    const player = profiles.profile.id;
    const day = this.todayString();
    // back from his cards he does not come straight on with an offer: that waits for the next scene
    const { cardsAsked } = this;
    this.cardsAsked = kiurComesInScene({ askedInSceneToday: askedToday(player, 'scene', day), due: due.length, busy });
    if (!this.cardsAsked) return cardsAsked ? undefined : this.offerPiano(visit, player, day);
    askedOn(player, 'scene', day);
    startScene(this, 'kiurAsks', { cards: due, back: this.sceneData.id as ShoulderBack });
  }

  /** Kiur asked his cards on the visit before this one. */
  private cardsAsked = false;
  /** Kiur's offer of the piano (ft_1_27.AC4): flying in from `since` (the scene's clock), then sitting there until it is answered. */
  private offer: (ShoulderOffer & { readonly since: number; landed: boolean }) | null = null;

  /**
   * Kiur flies to the shoulder with the piece that is clearly out of reach and offers the piano (ft_1_27.AC4), once a day and
   * only while nothing goes on here; something begun before he lands sends him off, and he comes in another scene.
   */
  private async offerPiano(visit: number, player: string, day: string): Promise<void> {
    const due = this.free && this.world ? await offerDue(this, player, day, this.world) : null;
    if (due === null || visit !== this.talkVisit || !this.sys.isActive() || !this.free) return;
    this.offer = { ...due, since: this.time.now, landed: false };
    const land = (): void => {
      if (visit !== this.talkVisit || !this.offer) return;
      const { offer } = this;
      this.offer = null;
      if (this.free && !this.menuOpen) {
        askedOn(player, 'offer', day);
        this.castOpen = false;
        this.offer = { ...offer, landed: true };
        this.wandererAskedAt = this.time.now;
      }
      this.redraw();
    };
    if (!motionAllowed()) return land();
    this.redraw();
    this.time.delayedCall(SHOULDER_FLIGHT.ms, land);
  }

  /** Kiur on his way to the shoulder, or there with his words and the board to answer him. */
  private drawOffer(): void {
    const { offer } = this;
    if (!offer) return;
    const at = this.life.view({ w: this.px.width, h: this.px.height }, this.bandShown ? 0 : STRIP_ROWS).picture, perch = shoulderPerch(at);
    if (!offer.landed) {
      const looks = KIUR_FLIGHT.map((look) => this.fineImage(0, 0, look).setFlipX(true).setName('kiurFlies'));
      const fly = (time: number): void => {
        const gone = time - offer.since, { x, y } = shoulderFlight(at, perch, gone / SHOULDER_FLIGHT.ms), beat = Math.floor(gone / SHOULDER_FLIGHT.beat) % looks.length;
        looks.forEach((look, i) => look.setVisible(i === beat).setPosition(Math.round(x * ART_DETAIL) / ART_DETAIL, Math.round(y * ART_DETAIL) / ART_DETAIL));
      };
      fly(this.time.now);
      this.animators.push(fly);
      return;
    }
    const chart = contextOf(this).pieces.find(offer.piece)?.chart;
    const text = t(offer.line.line as StringKey, { ...offer.line.params, piece: chart ? pieceTitle(chart) : offer.piece });
    const words = spokenLine(spokenPages(text).flat(), talkColour('kiur'));
    const placed = lineSpot({ head: { x: perch.x - at.x + perch.w / 2, y: perch.y - at.y }, size: { w: words.width, h: words.height }, area: this.lineArea(at) });
    const said = { x: at.x + placed.x, y: at.y + placed.y, w: words.width, h: words.height };
    this.wandererBoard(at, () => this.playOffered(), { said, close: () => this.closeOffer() });
    this.fineImage(perch.x * ART_DETAIL, perch.y * ART_DETAIL, KIUR_PERCHED).setName('kiurShoulder');
    this.root.add(new PixelImage(this, said.x, said.y, words).setName('kiurOffer'));
  }

  /** Not now: Kiur is off, and does not offer again today. */
  private closeOffer(): void {
    this.offer = null;
    if (this.sys.isActive()) this.redraw();
  }

  /** Play it: the piano with the piece open; Back there returns to this place (ft_1_27.AC4). */
  playOffered(): boolean {
    const screen = SCENE_SCREENS[this.sceneData.id]?.scene;
    if (!screen || !this.offer?.landed) return false;
    startScene(this, 'practice', { chartId: this.offer.piece, fromSong: { place: screen } });
    return true;
  }

  /** What Kiur offers from the shoulder now, for the tests. */
  get offered(): { readonly piece: string; readonly landed: boolean } | null {
    return this.offer && { piece: this.offer.piece, landed: this.offer.landed };
  }

  /** Today on Keri: the real day, or the one `?now=` sets in a dev build, as the room reads it, so who stands here follows the switch too. */
  private todayString(): string {
    return dayString(new Date(contextOf(this).flags.sky.now ?? Date.now()));
  }

  /** The minute of the local day now (or at `?now=`): a character stands here only inside its hours (ft_1_50.AC8). */
  private minuteOfDay(): number {
    const now = new Date(contextOf(this).flags.sky.now ?? Date.now());
    return now.getHours() * 60 + now.getMinutes();
  }

  /** Every frame: the scene's motion, and the band's evening on the song clock. */
  override update(time: number): void {
    super.update(time);
    this.evening?.update();
  }

  /** A round over the scene is another screen to the student than the place it is in. */
  override helpTopic(): HelpTopic | null {
    if (this.visiting) return null;
    if (this.exchange || this.teach) return 'exchange';
    return this.evening ? 'evening' : this.book ? 'phraseBook' : 'place';
  }

  /** The band's evening runs on its clock, in the colours the player chose for Tempo mode. */
  override helpColours(): HelpColours | null {
    return this.evening && contextOf(this).profiles.playSettings.scoreView !== 'off' ? 'clock' : super.helpColours();
  }

  override helpAreas(): ReturnType<PixelScene['helpAreas']> {
    const arrow = [...this.exitArrows.values()][0], person = [...this.presses.values()][0];
    return { ...super.helpAreas(), who: person?.screenRect(), ways: arrow ? areaOfPicture(arrow) : null };
  }

  /** The ways show their arrows while the help points at one. */
  override helpOpened(topic: HelpTopic): void {
    super.helpOpened(topic);
    this.hintWays();
    this.showArrows();
  }

  /** Shows every way's arrow for a moment: as the visit opens, and as a gliding view lands where the ways are others. */
  private hintWays(): void {
    this.hintTimer?.remove();
    this.hintingWays = true;
    this.hintTimer = this.time.delayedCall(EXIT_HINT_MS, () => {
      this.hintTimer = null;
      this.hintingWays = false;
      this.showArrows();
    });
  }

  protected override clear(): void {
    // what is drawn anew has no pan under way
    this.panning = false;
    if (this.glidingUp !== null) {
      this.deep = this.glidingUp;
      this.glidingUp = null;
      if (this.sys.isActive()) this.hintWays();
    }
    if (this.turningTo !== null) {
      this.stand = this.turningTo;
      this.turningTo = null;
      if (this.sys.isActive()) this.hintWays();
    }
    this.roundOver = null;
    this.roundWays = {};
    this.tall = null;
    this.exitArrows.clear();
    this.figures.clear();
    this.characterSpots.clear();
    this.figureStage = null;
    this.beyond = null;
    this.people.clear();
    this.presses.clear();
    this.flames = null;
    this.pressOrder = '';
    this.pointedAt.clear();
    this.staying.clear();
    this.talk?.clear();
    this.evening?.clear();
    this.teach?.clear();
    this.exchange?.clear();
    this.book?.clear();
    this.talkLayer?.destroy();
    this.talkLayer = null;
  }

  protected draw(): void {
    const screen = { w: this.px.width, h: this.px.height };
    this.sky();
    // under the band the band itself is the strip kept free (ft_1_20)
    const { picture: at, strip } = this.life.view(screen, this.bandShown ? 0 : STRIP_ROWS);
    const context = contextOf(this);
    const sky = context.flags.sky;
    const now = sky.now ?? Date.now();
    // an evening has its own hour, whenever it is played
    this.look ??= lookNow(this);
    const own = this.loaded(this.life.pictures, this.look.phase);
    if (!own) return;
    // in a place one walks round, the picture of where one stands
    const turned = this.turnedFrom(own);
    if (turned === 'loading') return;
    const dry = turned ?? own;
    // what burns is on the layers over the picture (`lit`), and goes on glowing in the rain
    const { wind, weather } = this.look, { picture, lit } = inWeather(dry, weather), { palette } = picture;
    const tower = turned ? undefined : this.life.tower, horizon = this.horizonHere;
    // the whole picture's corner: a tall one starts far above the screen until one looks up
    const origin = { x: at.x * ART_DETAIL, y: at.y * ART_DETAIL - (tower ? tower[this.deep ? 'top' : 'foot'] : 0) };
    const laid = (o: { x: number; y: number; frames: readonly Bitmap[] }, colours = palette) => o.frames.map((frame) => this.fineImage(origin.x + o.x, origin.y + o.y, frame, colours));
    const dive = this.life.dive;

    if (this.deep && dive) {
      // the second view: its own looks, no sky; a press over the water above, or Back, rises again
      const deep = dive.deep(picture);
      this.cycle(laid({ x: 0, y: 0, frames: deep }), lookMs(wind, deep.length), undefined, { fade: true });
      this.swim(dive, picture, origin, palette, daySky(now, wind).seed);
      if (strip.h > 0) this.root.add(new PixelImage(this, strip.x, strip.y, stripArt(strip.w, strip.h)));
      this.hotspot(at, dive.riseAt, t('scene.rise'), () => this.pan(false));
      this.drawOverScene();
      return;
    }

    // back to front: the picture with its sky bare, the day's clouds, what stands before the sky, then what moves over it;
    // all on one wind whose gusts cross the place (`windField.ts`)
    const root = this.root;
    if (tower) {
      this.root = this.add.container(0, 0);
      root.add(this.root);
    }
    const seed = daySky(now, wind).seed;
    const width = picture.frames[0]!.width;
    const air = airOf(wind, this.life.way, seed);
    const sway = lookMs(wind, picture.frames.length), gusting = { fade: true, clock: (time: number) => air.time(time, width / 2) };
    this.cycle(laid({ x: 0, y: 0, frames: picture.frames }), sway, undefined, gusting);
    // the water's strokes, glints, bands and surf, each on its own course (`paint/live.ts`)
    this.liveWater(picture.water, origin, palette, GUST_MS[wind]!, seed, air);
    // in the rain the sky is closed, the day's clouds hanging before it
    if (weather === 'rain') this.overcast({ ...origin, w: width, h: picture.frames[0]!.height }, horizon, cloudTones(picture.clouds, palette), air, seed);
    // each cloud on its own course; one higher in the sky is nearer and goes faster
    const painted = picture.clouds.map((c) => ({ x: c.x, y: c.y, width: c.bitmap.width, height: c.bitmap.height, near: Math.max(0, 1 - c.y / horizon) }));
    const courses = cloudCourses(painted, width, wind, daySky(now, wind, weather), this.life.leastClouds, this.life.clearAt?.(this.look.phase) ?? []);
    this.drift(picture.clouds.map((c, i) => ({ bitmap: c.bitmap, course: courses[i]! })), { ...origin, w: width }, this.life.way, weather === 'rain' ? rainClouds(picture.clouds, palette) : palette, air);
    this.flight(picture, origin, air, seed);
    const whole = { ...origin, w: width, h: picture.frames[0]!.height };
    this.rainOver('beyond', whole, air, seed);
    this.beyond = this.add.container();
    this.root.add(this.beyond);
    this.cycle(laid(picture.fore), sway, undefined, gusting);
    const behind = this.layers(this.life.layers(lit, this.look, seed, this.fireNow), (o) => laid(o, lit.palette), origin, lit.palette, air);
    this.living(lit, origin, air, seed);
    this.rainOver('far', whole, air, seed);
    if (tower) {
      this.rainOver('near', whole, air, seed);
      this.standBefore(root, tower, at, strip);
      this.wayRound(at, palette);
      this.drawOverScene();
      return;
    }
    // the strip under the picture, kept free for the verb buttons and the inventory, as under the room
    if (strip.h > 0) this.root.add(new PixelImage(this, strip.x, strip.y, stripArt(strip.w, strip.h)));

    if (!this.scripted) this.spots(origin);
    if (this.scripted) this.stage(this.scripted, origin, at, { figures: this.life.figures?.(picture) ?? {}, palette, behind });
    else if (context.flags.actors) this.cast(origin);
    if (!this.scripted) this.standing(origin, at);
    this.rainOver('near', whole, air, seed);
    // the look line is said over the figures standing in front of the spot
    if (!this.scripted) this.lookLine(origin, at);
    this.wayRound(at, palette);
    this.drawOverScene();
    // a script is watched where it plays: the view does not dive away from it
    if (dive && !this.scripted) this.hotspot(at, dive.diveAt, t('scene.dive'), () => this.pan(true));
  }

  /**
   * On a day of rain, its part at this depth over the `whole` picture: behind the people and bursting on the ground, or before them. From
   * under a roof there is only what falls `beyond`, over the sea and behind the posts.
   */
  private rainOver(depth: 'beyond' | 'far' | 'near', whole: Rect, air: Air, seed: number): void {
    const { look, horizonHere: horizon, life: { roofed = false } } = this;
    if (look?.weather !== 'rain' || roofed !== (depth === 'beyond')) return;
    if (depth === 'beyond') this.rain('far', { ...whole, h: horizon }, air, look.phase, seed);
    else this.rain(depth, whole, air, look.phase, seed, depth === 'far' ? { ...whole, y: whole.y + horizon, h: whole.h - horizon } : undefined);
  }

  /** Draws again, over every view of the scene, what plays or talks over it: the phrase book opens anywhere, high up a tower too. */
  private drawOverScene(): void {
    this.drawOffer();
    this.drawWhatNow();
    if (this.overScene.length === 0) return;
    this.talkLayer = this.overlayLayer();
    for (const view of this.overScene) view.redrawIn(this.talkLayer);
  }

  /**
   * What sways and swims in the deep view: the kelp in the current (`sway.ts`), and each swimmer's sprite on its own course (`swimMotion.ts`; they should behave
   * like the clouds do): the jellyfish, the school, the bright fish, the bubbles. With reduced motion they stand where
   * they are at the first moment.
   */
  private swim(dive: SceneDive, picture: ScenePicture, origin: { x: number; y: number }, palette: readonly number[], seed: number): void {
    // what changes its place steps whole, in the looks' own time: blended, it would stand twice, half see-through
    const things = dive.things?.(picture);
    if (things) this.cycle(things.frames.map((frame) => this.fineImage(origin.x + things.x, origin.y + things.y, frame, palette)), lookMs(this.look?.wind ?? 0, things.frames.length));
    // the kelp sways as the game runs, in the water's own slow time (no wind down here)
    for (const weed of dive.blown?.(picture) ?? []) this.liveLayer({ ...blownBox(weed), draw: (time, out) => blownAt(weed, time, STILL_AIR, weed.x, out) }, origin, palette);
    const s = dive.swimmers?.(picture);
    if (!s) return;
    const width = picture.frames[0]!.width;
    const place = (image: PixelImage, at: SwimPlace | { x: number; y: number } | null, facesRight = true): void => {
      image.setVisible(at !== null);
      if (!at) return;
      image.setPosition((origin.x + at.x) / ART_DETAIL, (origin.y + at.y) / ART_DETAIL);
      if ('right' in at) image.setFlipX(at.right !== facesRight);
    };
    const movers: ((time: number) => void)[] = [];
    s.jellies.forEach((j, k) => {
      const looks = j.frames.map((frame) => this.fineImage(0, 0, frame, palette));
      movers.push((time) => {
        const at = jellyAt(k, j.x, j.y, looks.length, time, seed);
        looks.forEach((image, i) => place(image, i === at.look ? at : null));
      });
    });
    // the school: each small fish pulled to its place in it (`schoolAt`) and keeping clear of the next, so it darts,
    // lags and bunches as a school does (`flock.ts`); it faces the way it swims
    const school = SCHOOL.map(() => this.fineImage(0, 0, s.school, palette));
    const slot = (k: number, t: number) => schoolAt(k, s.schoolY, width, t, seed);
    const fish = (this.flocks.school ??= new Flock(SCHOOL.length, { ...SCHOOL_SWIM, box: { x: -1000, y: -1000, w: width + 2000, h: 3000 }, follow: slot }, seed, this.time.now));
    movers.push((time) => {
      fish.advance(time);
      school.forEach((image, k) => {
        const f = fish.boids[k]!, at = fish.away[k] ? null : slot(k, fish.time);
        place(image, at && { x: Math.round(f.x), y: Math.round(f.y), right: Math.abs(f.vx) > 4 ? f.vx > 0 : at.right }, false);
      });
    });
    s.fish.forEach((f, k) => {
      const image = this.fineImage(0, 0, f.bitmap, palette);
      movers.push((time) => place(image, fishAt(k, f.y, f.bitmap.width, width, time, seed)));
    });
    const bubbles = Array.from({ length: 4 }, () => this.fineImage(0, 0, s.bubble, palette));
    movers.push((time) => bubblesAt(s.bubbleFrom, time).forEach((at, k) => place(bubbles[k]!, at)));
    for (const move of movers) move(0);
    if (motionAllowed()) this.animators.push(...movers);
  }

  /**
   * The gulls over the sea by day (`flock.ts`), flying as a flock on the
   * place's wind. Started once when the scene opens and kept through a redraw.
   */
  private flight(picture: ScenePicture, origin: { x: number; y: number }, air: Air, seed: number): void {
    const gulls = this.life.gulls;
    if (!gulls || picture.gull === undefined || this.look?.phase === 'night') return;
    this.flocks.gulls ??= new Flock(gulls.n, { ...GULL_FLIGHT, box: gulls.box }, seed, this.time.now);
    const { looks, body } = gullLooks(gulls.span, picture.gull);
    this.gulls(this.flocks.gulls, looks, body, origin, picture.palette, air);
  }

  /** Whether this is the scene of a jolly evening by the fire (ft_1_82 rule 22). */
  private get feast(): boolean {
    return this.sceneData.id === FIRE_RULES.scene && this.castNow.fire !== undefined;
  }

  /** The place's bonfire as those around it keep it (ft_1_19.AC16). */
  private get fireNow(): SceneFire {
    return { high: () => this.bonfire.high, still: !motionAllowed(), feast: this.feast };
  }

  /** The bonfire `ms` later, with whoever is here now: those who live here, or those a script brings on. */
  private keepFire(ms: number): void {
    // until it is known who is here today, nobody has looked at it yet
    if (this.sceneData.id !== FIRE_RULES.scene || (!this.scripted && this.today === null)) return;
    const before = this.bonfire.high, still = !motionAllowed();
    this.bonfire.tick(ms, this.scripted ? this.scripted.view().actors.map(({ x, y, state }) => ({ x, y, walking: state === 'walk' })) : [...this.people.keys()].flatMap((id) => this.walkers.stance(id) ?? []), still);
    // with reduced motion nothing is drawn again by itself
    if (still && this.bonfire.high !== before) this.time.delayedCall(0, () => this.redraw());
  }

  /**
   * What lives over the layers on the place's wind: what the scene draws afresh (smoke), the motes that glow (sparks,
   * fireflies), and the spray off the rocks where the surf breaks when a gust comes.
   */
  private living(picture: ScenePicture, origin: { x: number; y: number }, air: Air, seed: number): void {
    const look = this.look;
    if (!look) return;
    for (const layer of this.life.live?.(picture, look, air, seed, this.fireNow) ?? []) this.liveLayer(layer, origin, picture.palette);
    for (const { source, most } of this.life.motes?.(picture, look, air, seed, this.fireNow) ?? []) this.motes(source, origin, most);
    const rocks = picture.water ? surfPoints(picture.water) : [];
    if (rocks.length > 0 && air.wind > 0) this.motes((time) => sprayAt(time, rocks, air, seed), origin, 16);
  }

  /** Lays the life's layers, back to front; returns where a script's figures from the picture go (under the layer marked `cover`), or null. */
  private layers(layers: readonly LifeLayer[], laid: (o: LifeLayer['overlay']) => PixelImage[], origin: { x: number; y: number }, palette: readonly number[], air: Air): number | null {
    let behind: number | null = null;
    for (const layer of layers) {
      if (layer.cover === true) behind ??= this.root.list.length;
      const images = laid(layer.overlay);
      if (layer.level) this.blend(images, layer.level);
      else this.cycle(images, layer.ms, layer.order, { fade: layer.fade === true });
      // what the wind moves on it (a pennant, washing), drawn afresh on the place's wind where the thing stands in the picture
      const parts = (layer.blown ?? []).map((part) => {
        const box = blownBox(part), at = layer.overlay.x + part.x;
        return this.liveLayer({ ...box, x: layer.overlay.x + box.x, y: layer.overlay.y + box.y, draw: (time, out) => blownAt(part, time, air, at, out) }, origin, palette);
      });
      // a thing afloat rides the swell by parts of a pixel, what the wind moves on it riding with it
      const bob = layer.bob;
      if (bob && motionAllowed()) {
        const riders = [...images, ...parts], rest = riders.map((rider) => rider.y);
        this.animators.push((time) => {
          const dy = bob(time) / ART_DETAIL;
          riders.forEach((rider, i) => rider.setY(rest[i]! + dy));
        });
      }
    }
    return behind;
  }

  /** A clear button over part of the picture (`box` in layout cells from its corner), named in a bubble under the pointer. */
  private hotspot(at: Rect, box: Rect, label: string, onClick: () => void): void {
    const area: Rect = { x: at.x + box.x, y: at.y + box.y, w: box.w, h: box.h };
    this.button({ ...rectCentre(area), label, picture: createBitmap(area.w, area.h), onClick: () => { if (!this.panning) onClick(); } });
  }

  /**
   * Pans the view down into the place's second view (`down`) or up out of it (ft_1_19): the view on top as it stands and
   * the deep view's first look, one under the other as the tall cut lies, slide past the picture's box; then the scene is
   * drawn in the other view. With reduced motion it is drawn there at once.
   */
  private pan(down: boolean): void {
    const dive = this.life.dive;
    const picture = this.look ? this.life.pictures.ready(this.look.phase) : null;
    // a conversation, an exchange or a teaching open over the scene holds the view where it is
    if (!dive || !picture || this.panning || this.overScene.length > 0 || this.scripted) return;
    const arrive = (): void => {
      this.panning = false;
      this.deep = down;
      this.redraw();
    };
    if (!motionAllowed()) {
      arrive();
      return;
    }
    const top = dive.still(picture), deep = dive.deep(picture)[0]!;
    const tall = createBitmap(top.width, dive.depth + deep.height);
    tall.pixels.set(top.pixels);
    tall.pixels.set(deep.pixels, dive.depth * top.width);
    // what steps and what sways down there stand in the pan as in the first look and in still water
    const things = dive.things?.(picture);
    if (things?.frames[0]) blit(tall, things.frames[0], things.x, dive.depth + things.y);
    for (const weed of dive.blown?.(picture) ?? []) blit(tall, weed.bitmap, weed.x, dive.depth + weed.y);
    const { picture: at } = this.life.view({ w: this.px.width, h: this.px.height }, this.bandShown ? 0 : STRIP_ROWS);
    const image = this.fineImage(at.x * ART_DETAIL, at.y * ART_DETAIL, tall, picture.palette);
    this.panning = true;
    let start: number | null = null, landed = false;
    this.animators.push((time) => {
      if (landed) return;
      start ??= time;
      const u = Math.min(1, (time - start) / PAN_MS);
      // eased in and out, on whole fine pixels
      const eased = u * u * (3 - 2 * u);
      const offset = Math.round(dive.depth * (down ? eased : 1 - eased));
      image.setCrop(0, offset, top.width, top.height).setPosition(image.x, at.y - offset / ART_DETAIL);
      if (u < 1) return;
      landed = true;
      // drawn again after this frame's animators, not in the middle of them
      this.time.delayedCall(0, arrive);
    });
  }

  /** What lies still over a tall picture, which keeps the layer it was drawn in to glide as one: at its foot the wall one presses, the things and the ways; at its top the way back down. */
  private standBefore(root: Phaser.GameObjects.Container, tower: SceneTower, at: Rect, strip: Rect): void {
    const picture = this.root, first = { x: at.x * ART_DETAIL, y: at.y * ART_DETAIL };
    this.root = root;
    this.coverBeyond(at);
    if (strip.h > 0) this.root.add(new PixelImage(this, strip.x, strip.y, stripArt(strip.w, strip.h)));
    const under = root.list.length;
    if (this.deep) this.way('look-down', at, 'down', t('scene.lookDown'), () => this.glide(false), {
      // the press area is the whole picture, so its name stands over the arrow and not over the picture
      tooltipAt: (size) => ({ x: Math.round(at.x + (at.w - size.w) / 2), y: at.y + at.h - EXIT_ARROWS.down.height - 3 * EXIT_ARROW_MARGIN - size.h, ...size }),
    });
    else {
      const placed = (box: Rect): Rect => ({ ...box, x: at.x + box.x, y: at.y + box.y });
      if (!this.visiting) this.way('look-up', placed(tower.wall), 'up', t('scene.lookUp'), () => this.glide(true), { arrowIn: placed(tower.arrow) });
      this.spots(first);
    }
    this.lookLine(first, at);
    this.tall = { picture, over: root.list.slice(under) };
  }

  /** Lays the desk again over the rows above and under the picture's box, where a tall picture runs on (a window that is not 16:9). */
  private coverBeyond(at: Rect): void {
    const width = this.px.width * ART_DETAIL, under = at.y + at.h;
    if (at.y > 0) this.sky().setCrop(0, 0, width, at.y * ART_DETAIL);
    if (under < this.mainRows) this.sky().setCrop(0, under * ART_DETAIL, width, (this.mainRows - under) * ART_DETAIL);
  }

  /**
   * Glides the view up a tall picture (`up`) or back down it (ft_1_19.AC15): the picture with its clouds, gulls and flowers
   * moves as one, alive the whole way, and what lies over it is away until the view stands still. With reduced motion it is there at once.
   */
  private glide(up: boolean): void {
    const { tower } = this.life, { tall } = this;
    if (!tower || !tall || this.panning || this.deep === up || this.overScene.length > 0) return;
    this.glidingUp = up;
    this.overWays.clear();
    // what was being said of a thing down here ends as the view leaves it
    this.lookTimer?.remove();
    this.lookTimer = this.looking = null;
    if (!motionAllowed()) return this.redraw();
    const far = tower.foot - tower.top;
    this.panning = true;
    for (const over of tall.over) (over as Phaser.GameObjects.GameObject & { setVisible?(shown: boolean): unknown }).setVisible?.(false);
    let start: number | null = null, landed = false;
    this.animators.push((time) => {
      if (landed) return;
      start ??= time;
      const come = glideAt(time - start, LOOK_UP_MS, far);
      tall.picture.setY((up ? come : -come) / ART_DETAIL);
      if (come < far) return;
      landed = true;
      // drawn again after this frame's animators, not in the middle of them
      this.time.delayedCall(0, () => this.redraw());
    });
  }

  /** The horizon's row in the picture of where one stands. */
  private get horizonHere(): number {
    const { round, horizon } = this.life;
    return round && this.stand !== round.front ? round.horizon : horizon;
  }

  /** In a place one walks round, the key of the leg between two stands beside each other. */
  private legKey(round: SceneRound, a: number, b: number): string {
    return round.stands[Math.min(a, b)]!;
  }

  /** The place's picture where one stands, away from its front (`SceneLife.round`): `own` with that picture in it; null where `own` itself is seen, 'loading' until it is there. */
  private turnedFrom(own: ScenePicture): ScenePicture | 'loading' | null {
    const { round } = this.life, { stand } = this;
    if (!round) return null;
    const last = round.stands.length - 1;
    // the legs to both sides are fetched while one stands here, so that the way on starts at once
    for (const to of [stand - 1, stand + 1]) if (to >= 0 && to <= last) round.legs.load(this.legKey(round, stand, to)).catch((error: unknown) => console.warn('the way round did not load', error));
    if (stand === round.front) return null;
    // both legs that meet here end in this same picture: the one just walked is there already, the other may still be on its way
    const back = stand > 0 && (stand === last || round.legs.ready(this.legKey(round, stand - 1, stand)) !== null);
    const leg = this.loaded(round.legs, this.legKey(round, stand, back ? stand - 1 : stand + 1));
    if (!leg) return 'loading';
    return { palette: own.palette, frames: [round.seen(leg[back ? leg.length - 1 : 0]!, this.look!.phase)], clouds: [], fore: { x: 0, y: 0, frames: [] } };
  }

  protected override redraw(): void {
    super.redraw();
    const { left, right } = this.roundWays, to = this.keysGoOn;
    if (to === null || this.turningTo !== null || !(left ?? right)) return;
    this.keysGoOn = null;
    this.focusOn(this.roundWays[to] ?? left ?? right);
  }

  /** The ways on round the place, to the left and to the right, over all else that is pressed there. */
  private wayRound(at: Rect, palette: readonly number[]): void {
    const { round } = this.life;
    if (!round || this.deep) return;
    if (!this.visiting) {
      const side = (to: number, way: 'left' | 'right'): void => {
        if (to < 0 || to >= round.stands.length) return;
        this.roundWays[way] = this.way(`round-${way}`, { x: way === 'left' ? at.x : at.x + at.w - ROUND_WAY.w, y: at.y + ROUND_WAY.y, w: ROUND_WAY.w, h: ROUND_WAY.h }, way, t(round.name), () => { void this.turn(to, at, palette); });
      };
      side(this.stand - 1, 'left');
      side(this.stand + 1, 'right');
    }
    this.roundOver = this.add.container(0, 0);
    this.root.add(this.roundOver);
  }

  /**
   * Walks round to the stand beside this one (ft_1_19.AC17): the pictures of the way one after the other, over everything that is seen or
   * pressed here. With reduced motion one is there at once.
   */
  private async turn(to: number, at: Rect, palette: readonly number[]): Promise<void> {
    const { round } = this.life, { stand } = this;
    if (!round || this.panning || this.overScene.length > 0) return;
    this.keysGoOn = this.focusedButton === undefined ? null : to > stand ? 'right' : 'left';
    this.turningTo = to;
    this.panning = true;
    this.overWays.clear();
    this.showArrows();
    this.lookTimer?.remove();
    this.lookTimer = this.looking = null;
    const { visit } = this, leg = await round.legs.load(this.legKey(round, stand, to)).catch(() => null);
    // left, or drawn again meanwhile
    if (this.visit !== visit || this.turningTo !== to) return;
    if (!leg || !this.roundOver || !motionAllowed()) return this.redraw();
    const { width, height } = leg[0]!, view = new LiveImage(this, at.x, at.y, width, height, palette).setScale(1 / ART_DETAIL).setName('turning');
    this.roundOver.add(view);
    // the rain falls before the view that turns too
    for (const rain of this.root.list.filter(({ name }) => name === 'rain:near')) this.root.moveAbove(rain, this.roundOver);
    const far = leg.length - 1, phase = this.look!.phase, steps = (time: number): LegTurn => { const come = glideAt(time, far * TURN_MS, far); return leg[to > stand ? come : far - come]!; }, show = (turn: LegTurn): LiveImage => view.show(round.seen(turn, phase).pixels);
    show(steps(0));
    let start: number | null = null, shown = steps(0), landed = false;
    this.animators.push((time) => {
      if (landed) return;
      start ??= time;
      const now = steps(time - start);
      if (now !== shown) show((shown = now));
      if (time - start < far * TURN_MS) return;
      landed = true;
      // drawn again after this frame's animators, not in the middle of them
      this.time.delayedCall(0, () => this.redraw());
    });
  }

  /** Whether a hotspot or an exit of the scene file is there where one stands. */
  private hereabouts({ stand }: { stand?: string }): boolean {
    return stand === undefined || stand === this.life.round?.stands[this.stand];
  }

  /**
   * The scene's hotspots and exits (ft_1_24.AC1, AC4), each a press area over the picture (fine pixels in the scene file).
   * A hotspot's look line is said by the student over it, in the student's colour, for its reading time or until the next
   * press; an exit leaves to its scene, the map or the room. Drawn before the characters, so a character over a hotspot
   * takes the press. AX-3 provisional: every hotspot is looked at (the band's verbs come with ft_1_20's items).
   */
  private spots(origin: { x: number; y: number }): void {
    const boxOf = (area: Rect): Rect => areaBox(origin, area);
    const pressArea = (box: Rect, label: string, onClick: () => void) =>
      this.button({ ...rectCentre(box), label, picture: createBitmap(Math.max(1, Math.round(box.w)), Math.max(1, Math.round(box.h))), onClick });
    for (const spot of this.sceneData.hotspots.filter((s) => this.hereabouts(s))) {
      const box = boxOf(spot.area), press = pressArea(box, lineText(spot.name), () => { if (spot.game !== 'ember' || !this.openFire()) this.lookAt(spot.id); });
      if (spot.game === 'ember') this.flames = { press, area: { x: box.x + (box.w - FLAMES.w) / 2, y: box.y + box.h - FLAMES.h, ...FLAMES } };
    }
    for (const { thing, opens, line } of this.storyHere) {
      const box = boxOf(thing.area);
      if (opens) this.leadsOn(thing.id, box, storyLine(line), PLAY_SIGN, { x: box.x + (box.w - PLAY_SIGN.width) / 2, y: box.y + (box.h - PLAY_SIGN.height) / 2 }, () => this.openPuzzle(thing.id));
      else pressArea(box, storyLine(line), () => this.lookAt(thing.id));
    }
    for (const exit of this.ways()) this.way(exit.id, boxOf(exit.area), exit.arrow, lineText(exit.name), () => this.leaveBy(exit.id));
  }

  /** A way on from here with its arrow, by exit id or `look-up` and `look-down`; the arrow stands in `arrowIn`, the box itself when not given. */
  private way(id: string, box: Rect, to: ExitWay, label: string, onClick: () => void, { arrowIn = box, ...options }: { arrowIn?: Rect } & Pick<PixelButtonOptions, 'tooltipAt'> = {}): PixelButton {
    const art = EXIT_ARROWS[to];
    return this.leadsOn(id, box, label, art, exitArrowAt(arrowIn, to, { w: art.width, h: art.height }, EXIT_ARROW_MARGIN), onClick, options);
  }

  /** A place that leads on: its sign shows as the visit opens, under the pointer, and always on a touch screen. */
  private leadsOn(id: string, box: Rect, label: string, art: Bitmap, at: { x: number; y: number }, onClick: () => void, options: Pick<PixelButtonOptions, 'tooltipAt'> = {}): PixelButton {
    const sign = new PixelImage(this, Math.round(at.x), Math.round(at.y), art).setName(`exitArrow-${id}`).setVisible(this.arrowsAlways());
    this.root.add(sign);
    this.exitArrows.set(id, sign);
    return this.button({
      ...rectCentre(box), label, picture: createBitmap(Math.max(1, Math.round(box.w)), Math.max(1, Math.round(box.h))), onClick, ...options,
      onHover: (over) => {
        if (over) this.overWays.add(id);
        else this.overWays.delete(id);
        this.showArrows();
      },
    });
  }

  /** What of the adventure's story stands here for this student now (ft_1_84); nothing before the world is read, nor on a visit. */
  private get storyHere(): StorySpot[] {
    return this.visiting || !this.world ? [] : storySpots(this.sceneData.id, this.world.flags, seesAllOfKeri(this));
  }

  /** What can be looked at here, and its line: the hotspots, and what of the story only says something. */
  private get looks(): { id: string; area: Rect; look: string }[] {
    const solved = this.solved === null ? undefined : storyPuzzle(this.solved);
    return [
      ...this.sceneData.hotspots.filter((s) => this.hereabouts(s)).map(({ id, area, look }) => ({ id, area, look: lineText(look) })),
      ...this.storyHere.filter(({ opens }) => !opens).map(({ thing, line }) => ({ id: thing.id, area: thing.area, look: storyLine(line) })),
      ...(solved?.done ? [{ id: solved.id, area: solved.area, look: storyLine(solved.done) }] : []),
    ];
  }

  private openPuzzle(id: string): void {
    if (this.free) startScene(this, 'storyPuzzle', { puzzle: id, scene: this.sceneData.id as KeriScreen });
  }

  /** Each way's arrow shows while the pointer or the focus is on it, or all of them while `arrowsAlways`. */
  private showArrows(): void {
    const always = this.arrowsAlways();
    this.exitArrows.forEach((arrow, id) => arrow.setVisible(always || this.overWays.has(id)));
  }

  /** The ways out shown now: none while the screensaver visits (any input goes back to the room), none to a closed scene (d113). */
  private ways(): SceneData['exits'] {
    return this.visiting ? [] : shownExits(this, this.sceneData.exits.filter((exit) => this.hereabouts(exit)));
  }

  /** Whether the ways' arrows show without a pointer over them: as the visit opens, on a screen with no hover, or once a touch was seen. */
  private arrowsAlways(): boolean {
    return this.hintingWays || this.touchSeen || (typeof window !== 'undefined' && window.matchMedia?.('(hover: none)').matches === true);
  }

  /** The ways out and puzzles whose sign shows now, by id: for the tests. */
  get shownArrows(): string[] {
    return [...this.exitArrows].filter(([, arrow]) => arrow.visible).map(([id]) => id);
  }

  /** Where a spoken line may float (`lineSpot`): the picture's box `at`, or the main area, less the buttons in its top corners. */
  private lineArea(at: Rect = { x: 0, y: 0, w: this.px.width, h: this.mainRows }): LineArea {
    const { rows, left, right } = this.cornerStrip;
    return { w: at.w, h: at.h, ...(this.cornerDoor ? { corners: { rows: rows - at.y, left: left - at.x, right: right - at.x } } : {}) };
  }

  /** The line of the hotspot looked at, over its spot. */
  private lookLine(origin: { x: number; y: number }, at: Rect): void {
    const spot = this.looking === null ? undefined : this.looks.find((h) => h.id === this.looking);
    if (spot) {
      const box = areaBox(origin, spot.area);
      const words = spokenLine(spokenPages(spot.look)[0] ?? [], talkColour('student'));
      const head = { x: Math.round(box.x + box.w / 2) - at.x, y: Math.round(box.y) - at.y };
      const place = lineSpot({ head, size: { w: words.width, h: words.height }, area: this.lineArea(at) });
      this.lookImage = new PixelImage(this, at.x + place.x, at.y + place.y, words).setName('lookLine');
      this.root.add(this.lookImage);
    }
  }

  /** The hotspot whose look line shows now, for the tests. */
  get lookingAt(): string | null {
    return this.looking;
  }

  /** Look at hotspot `id` (ft_1_24.AC4): its line shows for its reading time; a second look ends the first. */
  lookAt(id: string): boolean {
    const spot = this.looks.find((h) => h.id === id);
    if (!spot || this.overScene.length > 0 || this.scripted || this.panning) return false;
    this.lookTimer?.remove();
    this.looking = this.looking === id ? null : id;
    // the line runs out without drawing the scene again, so an open backpack or bubble stays open
    this.lookTimer = this.looking === null ? null : this.time.delayedCall(readingMs(spot.look), () => {
      this.lookTimer = null;
      this.looking = null;
      this.lookImage?.destroy();
      this.lookImage = null;
    });
    this.redraw();
    return true;
  }

  /** Leave by exit `id` (ft_1_24.AC1, AC9): to its scene, or `map` and `room`, the two places every scene leads to; never by a way not shown. */
  leaveBy(id: string): boolean {
    const exit = this.ways().find((e) => e.id === id);
    if (!exit || this.overScene.length > 0 || this.scripted || this.panning) return false;
    if (exit.to === 'map') startScene(this, 'keriMap');
    else if (exit.to === 'room') startScene(this, 'profile');
    else if (isAdventureScene(exit.to)) startScene(this, exit.to);
    else return false; // a scene the game does not have (the scene files' test names it)
    return true;
  }

  /** The demo cast on the scene's places, front ones last (z-order by the feet). */
  private cast(origin: { x: number; y: number }): void {
    const standing = DEMO_CAST.flatMap(({ actor, state }, i) => {
      const def = ACTORS.get(actor), place = this.sceneData.places[i];
      return def && place ? [{ def, place, state }] : [];
    });
    standing.sort((a, b) => a.place.y - b.place.y);
    for (const { def, place, state } of standing) this.actor(def, place, state, origin);
  }

  /** One actor on its place: its frames, stepped at its state's rate, or its labelled box when the game has no art for it. */
  private actor(def: ActorDef, place: StandingPlace, state: ActorState, origin: { x: number; y: number }): void {
    const shown = actorStateOf(def, state);
    const at = placeActor(def, place);
    const art = actorFrames(def, shown, this.look?.phase ?? 'day');
    const frames = art ?? [boxOf(def)];
    const images = frames.map((frame) => {
      const image = this.fineImage(origin.x + at.x, origin.y + at.y, frame).setName(`actor:${def.id}`);
      image.setScale(at.scale / ART_DETAIL).setFlipX(at.mirrored);
      return image;
    });
    images.forEach((image, i) => image.setVisible(i === 0));
    if (frames.length > 1 && motionAllowed()) {
      this.animators.push((time) => {
        const frame = actorFrame(def, shown, time) % images.length;
        images.forEach((image, i) => image.setVisible(i === frame));
      });
    }
    // a figure the painter has not drawn yet says who it is
    if (art === null) {
      const x = (origin.x + place.x) / ART_DETAIL, top = (origin.y + at.y) / ART_DETAIL;
      this.root.add(new PixelText(this, 0, Math.round(top) - NAME_ABOVE, def.id, { color: C.white, shadow: C.ink }).centerAt(Math.round(x)));
    }
  }

  /**
   * The script's stage (ft_1_24.AC6): every actor it brings on, each state's frames laid once and moved, shown and stepped
   * every frame from the interpreter's view; the line said over its speaker's head; the dark of a fade over the picture.
   */
  private stage(script: SceneScript, origin: { x: number; y: number }, at: Rect, picture: { figures: Readonly<Record<string, PictureFigure>>; palette: readonly number[]; behind: number | null }): void {
    const phase = this.look?.phase ?? 'day';
    let under = picture.behind;
    const figures = script.actors().flatMap((id) => {
      const def = ACTORS.get(id);
      if (!def) return [];
      // a figure the picture paints (a boat behind the quay) is laid under the layer it passes behind, and stays there
      const painted = def.sheet !== undefined ? picture.figures[def.sheet] : undefined;
      const states = new Map(SCRIPT_STATES.map((state) => {
        const shown = actorStateOf(def, state);
        if (painted) {
          const images = painted.frames.map((frame) => {
            const image = this.fineImage(0, 0, frame, picture.palette).setName(`actor:${def.id}`).setVisible(false);
            if (under !== null) this.root.moveTo(image, under++);
            return image;
          });
          return [state, { shown, images }] as const;
        }
        const art = actorFrames(def, shown, phase);
        const frames: readonly (Bitmap | RgbaArt)[] = art ?? [boxOf(def)];
        const images = frames.map((frame) => this.fineImage(0, 0, frame).setName(`actor:${def.id}`).setVisible(false));
        return [state, { shown, images }] as const;
      }));
      // a figure the painter has not drawn yet says who it is
      let label: PixelText | null = null;
      if (!painted && actorFrames(def, 'idle', phase) === null) {
        label = new PixelText(this, 0, 0, def.id, { color: C.white, shadow: C.ink });
        this.root.add(label);
      }
      return [{ def, states, label, painted }];
    });
    const veil = this.add.rectangle(at.x, at.y, at.w, at.h, PALETTE[C.night]).setOrigin(0).setAlpha(0);
    this.root.add(veil);
    // the line being said: its pages, turned evenly over its reading time, the page shown made again only when it turns
    let said: { key: string; since: number; pages: string[][]; page: number; image: PixelImage | null } | null = null;
    this.scriptPicture = at;

    const show = (time: number): void => {
      script.tick(time);
      this.keepFire(Math.min(LONGEST_STEP_MS, Math.max(0, time - this.walkedAt)));
      this.walkedAt = time;
      const view = script.view();
      // back to front: the view lists the actors by their feet; the line and the dark go over them all
      const front = [...figures].sort((a, b) => order(view, a.def.id) - order(view, b.def.id));
      for (const { def, states, label, painted } of front) {
        const actor = view.actors.find((a) => a.id === def.id);
        for (const [state, { shown, images }] of states) {
          const on = actor !== undefined && actor.state === state;
          const placed = actor ? placeActor(def, { id: def.id, x: actor.x, y: actor.y, facing: actor.facing, scale: actor.scale }) : null;
          const step = painted ? Math.floor(time / painted.ms) : actorFrame(def, shown, time);
          const frame = on && images.length > 1 && motionAllowed() ? step % images.length : 0;
          images.forEach((image, i) => {
            image.setVisible(on && i === frame);
            if (placed && on) {
              image.setPosition((origin.x + placed.x) / ART_DETAIL, (origin.y + placed.y) / ART_DETAIL)
                .setScale(placed.scale / ART_DETAIL).setFlipX(placed.mirrored);
              if (!painted || picture.behind === null) this.root.bringToTop(image);
            }
          });
        }
        if (label) {
          label.setVisible(actor !== undefined);
          if (actor) {
            const top = (origin.y + actor.y - def.size.h * actor.scale) / ART_DETAIL;
            label.setPosition(0, Math.round(top) - NAME_ABOVE).centerAt(Math.round((origin.x + actor.x) / ART_DETAIL));
            this.root.bringToTop(label);
          }
        }
      }
      // the line (ft_1_24): the spoken line in the speaker's colour, placed over its head and kept inside the picture
      const key = view.line ? `${view.line.actor}:${view.line.line}` : '';
      if ((said?.key ?? '') !== key) {
        said?.image?.destroy();
        this.scriptLineBox = null;
        said = view.line ? { key, since: time, pages: spokenPages(lineText(view.line.line)), page: -1, image: null } : null;
      }
      const line = view.line;
      if (said && line) {
        const each = readingMs(lineText(line.line)) / Math.max(1, said.pages.length);
        const page = Math.min(said.pages.length - 1, Math.floor((time - said.since) / each));
        if (page !== said.page) {
          said.image?.destroy();
          said.page = page;
          const speaker = view.actors.find((a) => a.id === line.actor);
          const def = ACTORS.get(line.actor);
          const words = spokenLine(said.pages[page] ?? [], scriptInk(line.actor, CHARACTERS.values()));
          const head = speaker && def
            ? { x: Math.round((origin.x + speaker.x) / ART_DETAIL) - at.x, y: Math.round((origin.y + speaker.y - def.size.h * speaker.scale) / ART_DETAIL) - at.y }
            : { x: Math.round(at.w / 2), y: TALK.margin + words.height + TALK.aboveHead }; // no one to stand over: the top of the picture
          const spot = lineSpot({ head, size: { w: words.width, h: words.height }, area: this.lineArea(at) });
          said.image = new PixelImage(this, at.x + spot.x, at.y + spot.y, words).setName('scriptLine');
          this.scriptLineBox = { x: at.x + spot.x, y: at.y + spot.y, w: words.width, h: words.height };
          this.root.add(said.image);
        }
      }
      if (said?.image) this.root.bringToTop(said.image);
      veil.setAlpha(view.dark);
      this.root.bringToTop(veil);
    };
    show(this.time.now);
    this.animators.push(show);
  }

  /** The scene whose characters stand here: the place this one is a part of (the docks' for their hut), else its own. */
  private get castScene(): string {
    return castSceneHere(this.sceneData.id);
  }

  /** A power user (ft_Y_20) and the dev switches see every character. */
  private get everyoneHere(): boolean {
    const { flags } = contextOf(this);
    return flags.actors || flags.autoplay || seesAllOfKeri(this);
  }

  /** Who stands where by the day: `today`, and every character for a power user (ft_Y_20) and the dev switches. */
  private get dayCast(): CastToday {
    const day = this.today ?? NOBODY_YET;
    // where one plays alone this evening nobody else is for them either
    if (!this.everyoneHere || keptAlone(day.lone) === this.castScene) return day;
    // one who is ready but not on the island yet is brought here by hand alone (ft_1_25.AC11)
    const all = [...CHARACTERS.values()].filter((c) => mayStandIn(c, this.castScene) && onAtFirst(DEFAULT_PRESENCE_RULES, c.id)).map((c) => [c.id, this.castScene] as const);
    return { ...day, characters: { ...day.characters, ...Object.fromEntries(all) } };
  }

  /** Who stands where now: the day's, with what a power user changed here by hand over it (ft_Y_20.AC9). All that shows, sounds or speaks reads this. */
  private get castNow(): CastToday {
    return this.byHand(this.dayCast);
  }

  private byHand(day: CastToday): CastToday {
    return withChanges(day, this.castIn, this.castPeople, this.castChanges);
  }

  private get castIn(): CastScene {
    return { own: this.sceneData.id, characters: this.castScene };
  }

  private get castPeople() {
    return scenePeople(this.sceneData, this.castIn, CHARACTERS.values(), WANDERER_RULES.wanderers, this.today?.lone);
  }

  private get castChanges(): CastChanges {
    return castChanges(this, this.sceneData.id);
  }

  /** Opens or closes the panel of who is here. */
  private showCast(open: boolean): void {
    this.castOpen = open;
    if (open) this.autoPickerOpen = false;
    this.redraw();
  }

  /**
   * A power user's way to bring characters here and send them away (ft_Y_20.AC9): a person and a plus left of the student's
   * face, lit while somebody is changed. Pressed, a panel drops with everybody's face: lit while here, faded while not, shut
   * where the scene is full, and with a cross where they never come. It stays open while the scene is looked at and listened to. A press shows in the scene at once; the last button gives the day's cast back.
   */
  protected override drawBesideStudent = (layer: Phaser.GameObjects.Container, at: Rect, corner: Rect): void => {
    if (this.visiting || this.deep || this.sceneData.places.length === 0 || !fullAccess(this)) return;
    const changes = this.castChanges, people = this.castPeople;
    const opener = this.buttonOn(layer, {
      ...rectCentre(at), label: t('keri.cast'), tooltip: t('keri.cast'), icon: ICONS.cast, iconOnly: true,
      onClick: () => { if (!this.asStudentWaits()) this.showCast(!this.castOpen); },
    });
    opener.setActive(this.castOpen || changes.size > 0);
    // one panel at a time under the top bar, and none over a talk
    if (this.autoPickerOpen || !this.free) this.castOpen = false;
    this.animators.push(() => opener.setAlpha(this.asStudentWaits() ? CAST_FADED : 1));
    if (!this.castOpen) return;
    const day = castHereNow(this.dayCast, this.castIn, people), here = castHereNow(this.castNow, this.castIn, people), states = castStates(this.sceneData, people, here);
    const panel = castPanel(this.px.width, { ...corner, x: at.x }, people.length);
    // the panel takes the presses on it, so none goes through to somebody behind it
    layer.add(new PixelImage(this, panel.box.x, panel.box.y, panelBitmap(panel.box.w, panel.box.h, 'panel')).setInteractive().setName('castPanel'));
    const set = (next: CastChanges): void => {
      changeCast(this.sceneData.id, next);
      this.redraw();
      this.prepareMade();
    };
    people.forEach(({ id }, i) => {
      const box = panel.faces[i]!, state = states.get(id)!, actor = actorOf(id);
      const button = this.buttonOn(layer, {
        ...rectCentre(box), label: this.nameOf(id), tooltip: t(`keri.cast.${state}`, { name: this.nameOf(id) }), iconOnly: true,
        disabled: state === 'full' || state === 'never', onClick: () => set(changed(changes, day, id, state !== 'here')),
      });
      button.setActive(state === 'here');
      const art = actor && actorFace(actor, (box.w - 2 * FACE_EDGE) * ART_DETAIL);
      if (!art) return;
      const face = new PixelImage(this, box.x + FACE_EDGE, box.y + FACE_EDGE, art).setScale(1 / ART_DETAIL).setAlpha(state === 'here' ? 1 : state === 'free' ? CAST_AWAY : CAST_FADED);
      layer.add(face);
      button.attach(face);
      if (state !== 'never') return;
      const cross = createBitmap(CROSS, CROSS);
      for (let j = 0; j < CROSS; j++) for (const x of [j, CROSS - 1 - j]) cross.pixels[j * CROSS + x] = C.redLight;
      const mark = new PixelImage(this, box.x + box.w - CROSS - FACE_EDGE, box.y + box.h - CROSS - FACE_EDGE, cross);
      layer.add(mark);
      button.attach(mark);
    });
    const undo = this.buttonOn(layer, { ...rectCentre(panel.undo), label: t('keri.cast.undo'), tooltip: t('keri.cast.undo'), icon: TOOL_ICONS.undo, iconOnly: true, disabled: changes.size === 0, onClick: () => set(new Map()) });
    if (changes.size === 0) undo.setAlpha(CAST_FADED);
  };

  /** The name of a character or a wanderer as a grown-up knows it, met or not. */
  private nameOf(id: string): string {
    const name = CHARACTERS.get(id)?.name, wanderer = WANDERER_RULES.wanderers.find((w) => w.id === id);
    return wanderer ? lineText(wanderer.name) : name && name.kind !== 'generated' ? lineText(name.name) : id;
  }

  /** Who is in the scene now and how everybody stands to it, for the tests. */
  get castStates(): Record<string, CastState> {
    const people = this.castPeople;
    return Object.fromEntries(castStates(this.sceneData, people, castHereNow(this.castNow, this.castIn, people)));
  }

  /** Who stands here: a power user (ft_Y_20) and the dev switches see every character, every other player who presence puts here today, and the wanderers here today (ft_1_37). */
  private standing(origin: { x: number; y: number }, at: Rect): void {
    const layer = this.add.container();
    this.root.add(layer);
    this.figureStage = { layer, area: at, hour: this.look?.phase ?? 'day', ...(this.sceneData.id === FIRE_RULES.scene ? { fire: () => blazeLight(this.look?.phase ?? 'day', this.bonfire.high) } : {}), image: (art) => this.fineImage(0, 0, art), box: boxOf };
    const here = Object.entries(this.castNow.characters).filter(([, scene]) => scene === this.castScene).map(([id]) => id);
    this.characters(at, new Set(here));
    this.wanderers(at);
    this.walkers.keep([...this.people.keys()]);
    this.helperFigure(origin, at);
    this.walk(this.time.now);
    this.animators.push((time) => this.walk(time));
  }

  /**
   * Everybody here at `time` (ft_1_24.AC10): they rest, stroll, come and go while nothing is open over the scene; one pointed
   * at, spoken to or unwell stays where it is. With reduced motion all stand on their places. A walker's frames are cast one
   * by one beforehand, so the scene never stands still for them.
   */
  private walk(time: number): void {
    const ms = Math.min(LONGEST_STEP_MS, Math.max(0, time - this.walkedAt)), live = motionAllowed() && this.free && !this.menuOpen;
    this.walkedAt = time;
    const held = new Set([...this.pointedAt, ...this.staying]);
    if (live) {
      const { ground } = this.sceneData;
      if (ground) {
        const cold = [...this.people.keys()].filter((id) => !this.warm.has(id));
        for (const id of cold) held.add(id);
        if (cold[0] !== undefined && time - this.castAt >= CAST_EVERY_MS) {
          this.castAt = time;
          const actor = actorOf(cold[0]);
          if (!actor || !castAhead(actor, this.figureStage?.hour ?? 'day', ground.sizes.at(-1)!.scale)) this.warm.add(cold[0]);
        }
      }
      this.walkers.tick(ms, held);
    }
    if (motionAllowed()) this.noticing.tick(ms, this.noticed(live, held), this.heard);
    this.keepFire(ms);
    for (const [id, show] of this.people) show(time, live && !held.has(id));
    const feet = (id: string) => this.walkers.stance(id)?.y ?? 0, front = [...this.presses.keys()].sort((a, b) => feet(b) - feet(a));
    // people side by side by the fire would cover all of it, so its flames come before them all but who walks past, and before that one only who is nearer still
    const { flames } = this, over = flames ? front.reduce((n, id, i) => (this.walkers.stance(id)?.walking && meets(this.presses.get(id)!.rect, flames.area) ? i + 1 : n), 0) : 0, order = `${front.join()};${over}`;
    if (order === this.pressOrder || !this.figureStage) return;
    this.pressOrder = order;
    const { layer } = this.figureStage, lay = (ids: readonly string[]) => { for (const id of ids) this.presses.get(id)!.layOver(layer); };
    lay(front.slice(0, over));
    if (front.length > 0 && flames) {
      flames.press.setArea(flames.area);
      flames.press.layOver(layer);
    }
    lay(front.slice(over));
  }

  /** How `id` moves by its nature, the hour and the wind as the visit began. */
  private bearingNow(id: string): Bearing {
    const known = this.bearings.get(id);
    if (known) return known;
    const nature = contextOf(this).castDefaults.latest().cast.characters?.[id]?.nature;
    const bearing = bearingOf(this.look ? dialsNow(id, nature, this.look) : undefined);
    if (this.look) this.bearings.set(id, bearing);
    return bearing;
  }

  /** Who is heard now, talking with the student or in the music. */
  private get heard(): string | null {
    if (this.talk || this.teach || this.exchange) return this.partner;
    return this.wandererLine?.id ?? contextOf(this).placeSounds?.playingNow ?? null;
  }

  /** Everybody here as the others see them; only who can walk can turn, and not while it sits. */
  private noticed(live: boolean, held: ReadonlySet<string>): Map<string, Noticed> {
    const seen = new Map<string, Noticed>();
    for (const id of this.people.keys()) {
      const stance = this.walkers.stance(id);
      if (stance) seen.set(id, { ...stance, turns: !stance.seat && actorOf(id)?.states.walk !== undefined, waits: !live || held.has(id) });
    }
    return seen;
  }

  /** Where one is and which way it looks: as its walk has it, or turned to somebody it has noticed. One unwell notices nobody. */
  private stanceNow(id: string, going: boolean): Stance | null {
    const stance = this.walkers.stance(id), facing = this.staying.has(id) || (going && stance?.walking) ? null : this.noticing.facing(id);
    return stance && facing ? { ...stance, facing } : stance;
  }

  /**
   * One person of the scene, `who`, whose own place is `place`: its figure, its thought when it is unwell, and the press area
   * that goes with it. Gives where it stands and its head now (art pixels).
   */
  private person(who: Ailing, actor: ActorDef, place: StandingPlace, { area, here = true, talking, thinks, label, press }: {
    area: Rect; here?: boolean; talking: () => boolean; thinks: () => boolean; label: string; press: (() => void) | null;
  }): { head: () => { x: number; y: number }; show: (time: number) => void } | null {
    const { id } = who, near = this.figureStage, from = this.coming.get(id);
    if (!near) return null;
    const stage = place.beyond && this.beyond ? { ...near, layer: this.beyond } : near;
    this.coming.delete(id);
    // one unwell, or waiting for a tune sent to it, stands where it asks, its thought over it
    const asks = this.ailmentNow(who) !== null || this.waitsForTune(id);
    if (here) this.walkers.stand(id, place, from === undefined || asks || !motionAllowed() ? undefined : this.sceneData.exits.find((e) => e.to === from)?.id ?? from);
    if (asks) {
      this.walkers.settle(id);
      this.staying.add(id);
    }
    const figure = new SceneFigure(stage, actor);
    let going = false, at = '';
    const stance = (): Stance | null => this.stanceNow(id, going);
    const now = stance() ?? { ...place, scale: place.scale ?? 1, seen: 'side', walking: false };
    const head = () => {
      const s = stance() ?? now;
      return { x: Math.round(area.x + s.x / ART_DETAIL), y: Math.round(figure.box(s).y) };
    };
    const box = this.thoughtOver(who, { headX: head().x, box: figure.box(now), area, facing: now.facing }, thinks);
    const put = (area: Rect): void => {
      if (!press) return;
      const button = this.button({
        ...rectCentre(area), label, picture: createBitmap(area.w, area.h), onClick: press,
        // it waits for the press: a child's pointer is not to chase it
        onHover: (over) => { if (over) this.pointedAt.add(id); else this.pointedAt.delete(id); },
      });
      this.presses.set(id, button);
      this.pressOrder = '';
    };
    // one coming in is pressed once it has passed the way it comes by, which stays the student's to take
    const passed = (s: Stance): boolean => s.x > 0 && s.x < area.w * ART_DETAIL && s.y < area.h * ART_DETAIL && !behindWay(s, this.ways());
    const pressArea = (b: Rect, more: number): Rect => {
      const w = Math.max(LEAST_PRESS.w, Math.round(b.w) + 2 * more), h = Math.max(LEAST_PRESS.h, Math.round(b.h));
      return { x: Math.round(b.x + b.w / 2 - w / 2), y: Math.round(b.y + b.h - h), w, h };
    };
    if (!now.walking) put({ x: box.x, y: box.y, w: Math.max(1, Math.round(box.w)), h: Math.max(1, Math.round(box.h)) });
    const show = (time: number): void => {
      const s = stance();
      const walks = going && s?.walking && !talking();
      // the feet go as fast as the way does
      figure.show(s, talking() ? 'talk' : walks ? 'walk' : this.poseNow(id), walks ? time * this.bearingNow(id).step : time);
      const button = this.presses.get(id);
      // one unwell stays, and its thought is pressed too
      if (!s || (button && this.staying.has(id))) return;
      const area = pressArea(figure.box(s), s.walking ? WALKING_SLACK : 0), key = [area.x, area.y, area.w, area.h].join();
      if (!button && (passed(s) || !s.walking)) put(area);
      else if (key !== at) button?.setArea(area);
      at = key;
    };
    this.people.set(id, (time, may) => { going = may; show(time); });
    return { head, show };
  }

  /** How one at rest holds itself: it plays while the music lets it be heard, and listens to another. */
  private poseNow(id: string): ActorState {
    if (this.staying.has(id) || !motionAllowed()) return 'idle';
    if (contextOf(this).placeSounds?.plays(id)) return 'play';
    return this.noticing.listens(id) ? 'listen' : 'idle';
  }

  /**
   * The characters of this scene (ft_1_22.AC1), each on its place and pressable: pressing one opens its conversation. Until
   * presence decides who is here today they stand for a power user (ft_Y_20) and with `?actors=1`.
   * Each has its own place in the scene (`characterPlace`), round the fire on a jolly evening, and in the shelter alone in a storm. One who stands behind a way (the hut seen from the docks)
   * is only looked at, as is one on its way out.
   */
  private characters(area: Rect, only: ReadonlySet<string>): void {
    const leaving = this.walkers.leaving, { fire, lone } = this.castNow, called = new Map([...(fire ? placesByFire(fire, this.sceneData) : []), ...placeAlone(this.sceneData, this.castScene, lone)]);
    for (const own of CHARACTERS.values()) {
      const place = called.get(own.id) ?? characterPlace(own, this.sceneData, this.castScene), here = only.has(own.id);
      if (!place || !(here || leaving.includes(own.id))) continue;
      // the teacher's piece in place of its own (ft_1_37.AC4)
      const def = this.curriculum ? castCharacter(own, this.curriculum) : own;
      const actor = ACTORS.get(def.actor);
      if (!(called.has(def.id) || mayStandIn(def, this.castScene)) || !actor || !CONVERSATIONS.has(def.conversation)) continue;
      // "???" until the student has asked who it is (ft_1_22.AC10); the world is read on the first talk of a visit
      const known = characterKnown(this.world?.flags ?? [], def.id);
      const label = !known ? t('character.unknown') : def.name.kind === 'generated' ? def.id : lineText(def.name.name);
      let talking = false;
      const person = this.person(own, actor, place, {
        area, here, label, talking: () => talking, thinks: () => !talking,
        press: this.afar(place) || !here ? null : () => {
          if (this.castOpen) this.showCast(false);
          void this.openTalk(def, this.characterSpots.get(def.id)!());
        },
      });
      if (!person) continue;
      this.figures.set(def.id, (state) => { talking = state === 'talk'; person.show(this.time.now); });
      if (here) this.characterSpots.set(def.id, person.head);
    }
  }

  /** Whether one on `place` is seen from afar in a place one can walk into: a press goes to the way in, and the talk is had there. */
  private afar(place: StandingPlace): boolean {
    return !this.sceneData.ground && behindWay(place, this.ways());
  }

  /** What plays or talks over the scene now: one at a time, and the scene's own things wait meanwhile. */
  private get overScene(): { redrawIn(layer: Phaser.GameObjects.Container): void }[] {
    return [this.talk, this.teach, this.exchange, this.book, this.evening].filter((view) => view !== null);
  }

  /** Whether `id` is a character the student has not asked yet what it knows and teaches (ft_1_22.AC10); a wanderer has no such question. */
  private notAskedYet(id: string): boolean {
    return CHARACTERS.has(id) && !characterKnown(this.world?.flags ?? [], id);
  }

  /** What the talk with `id` opens on: nothing it asks for before it was asked itself (ft_1_22.AC10), then its askings turn about (AC21). */
  private askingNow(id: string, facts: TalkFacts): ReturnType<typeof turnAbout> {
    return turnAbout(this.notAskedYet(id) ? beforeAsked(facts) : facts, this.askedLast.get(id) ?? []);
  }

  /** Opens `def`'s conversation over the scene (ft_1_22.AC1): the student has met it; its world is read once a visit. `after`: it speaks of what was just played, so once its last line is heard it is asked what comes now. */
  async openTalk(def: CharacterDef, head: { x: number; y: number }, about = def.conversation, after: After = false): Promise<boolean> {
    // one talk at a time: a second press while the world is read opens nothing; nor does one while the view pans or is
    // down in the second view, where the talk's layer is not drawn
    if (this.overScene.length > 0 || this.opening || this.panning || this.deep) return false;
    const written = CONVERSATIONS.get(about);
    if (!written) return false;
    const { profiles } = contextOf(this);
    const id = profiles.profile.id;
    this.opening = true;
    if (this.whatNow) this.closeWhatNow();
    // a look line ends when a talk opens: the talk's lines are the ones read now
    this.lookTimer?.remove();
    this.lookTimer = null;
    this.looking = null;
    this.lookImage?.destroy();
    this.lookImage = null;
    const visit = this.talkVisit;
    await (this.worldRead ??= this.readWorld(visit));
    // the pieces' due days on the player's road, for the exchange's week piece (program-concepts section 8, choice 3)
    this.dueRead ??= loadRoad(contextOf(this)).then((road) => pieceDues(this.todayString(), road.roads)).catch(() => ({}));
    this.pieceDue = await this.dueRead;
    if (visit !== this.talkVisit) return false;
    this.opening = false;
    // the scene may have closed, another talk opened or the view begun to pan while the world was read
    if (!this.sys.isActive() || this.overScene.length > 0 || !this.world || this.panning || this.deep) return false;
    this.prepareMade();
    const before = this.world;
    const known = talkFactsOf(meetCharacter(before, def.id, this.todayString()), false);
    const tune = this.tuneToTeach(def, before);
    const conversation = tune === null ? written : talkTeaching(written, { piece: tune, line: storyOf(tune) });
    const all = { ...known, taught: taughtInTalk(known.taught, CHARACTERS.get(def.id) ?? def, this.curriculum ?? undefined), teachable: tune === null ? [] : [tune], exchange: this.exchangeQuestions(def.id) !== null, ...this.healthFacts(def.id), ...this.tuneFacts(def.id, before), wholeSong: this.wholeSongOf(def, before) !== null, ...this.carryFacts(def.id, before), ...this.bandFacts(def.id), half: halfHeldFor(profiles.profile.rounds ?? [], def.id), ...this.recallFacts(def, before) };
    const { facts, asked } = this.askingNow(def.id, all);
    const save = () => { if (this.world && this.worldSaves) void this.watchSave(`world:${id}`, profiles.saveWorld(id, this.world)); };
    this.talkLayer ??= this.overlayLayer();
    this.partner = def.id;
    this.prepareSong(conversation, def);
    this.prepareRound(conversation, def);
    this.talk = TalkView.open(this, this.talkLayer, conversation, def, facts, { area: this.lineArea(), head, ...this.shownWith(def.id, facts.band) }, {
      effects: (effects) => {
        if (!this.world) return;
        // the yes is kept once it is answered, before the friend's place is read to its end (ft_1_95.AC2)
        if (effects.some((e) => 'carry' in e && e.carry === 'take')) this.takeCarried(facts.carry?.tune);
        const next = applyTalkEffects(this.world, effects);
        if (next === this.world) return;
        const named = !characterKnown(this.world.flags, def.id) && characterKnown(next.flags, def.id);
        this.world = next;
        save();
        // asked who it is: its name shows from now on (ft_1_22.AC10)
        if (!named) return;
        // and what it teaches, as it has now said (ft_1_22.AC25)
        this.talk?.showPlate(this.shownWith(def.id, facts.band).plate);
        if (this.sys.isActive()) this.redraw();
      },
      remembered: (line) => {
        if (tellsHum(facts.recalls)) this.tuneSaid.add(def.id);
        if (!this.world) return;
        this.world = memoriesTold(this.world, def.id, new Date(contextOf(this).flags.sky.now ?? Date.now()).toISOString(), line);
        save();
      },
      speaking: (on) => this.figures.get(def.id)?.(on ? 'talk' : 'idle'),
      // `checkup` only ends the talk: a check-up starts from `checkupsDue` (ft_1_27)
      ended: (outcome, heardOut) => this.talkOver(def, head, facts, outcome, heardOut && after),
    });
    if (!this.talk) {
      this.talkLayer?.destroy();
      this.talkLayer = null;
      return false;
    }
    if (about === def.conversation) this.askedLast.set(def.id, asked);
    this.noteTuneAsked(def.id, conversation);
    // the student met the character: only once its talk has opened (A.8 `firstDay`, `lastDay`)
    this.world = meetCharacter(this.world ?? before, def.id, this.todayString());
    save();
    return true;
  }

  /** The talk with `def` is over: what it ended on opens over the scene or in its place, else the scene is free again. */
  private talkOver(def: CharacterDef, head: { x: number; y: number }, facts: TalkFacts, outcome: Outcome | undefined, after: After): void {
    this.talk = null;
    // after a game what it gave is still to be shown
    if (after === false) this.heldBefore = this.holdings();
    const opened = this.openOutcome(def, head, facts, outcome);
    // what was made meanwhile for a game not chosen must not go on working under the one that was
    this.songMaker?.song.stop();
    this.stopRoundMaker();
    if (opened) return;
    this.talkLayer?.destroy();
    this.talkLayer = null;
    if (after !== false) this.askWhatNow(def, after === true ? null : after, null);
  }

  /** What a game can add to, as it stands. */
  private holdings(): NonNullable<AdventureScene['heldBefore']> {
    const { profiles } = contextOf(this);
    return { xp: profiles.progress.totalXp, skills: profiles.progress.skills, levels: profiles.ladderLevels, items: this.world?.items ?? [] };
  }

  /** The concept `id` teaches and how far the student is in it (ft_1_22.AC25), risen since `before`; null for one that carries none, or with its form off. */
  private conceptLearned(id: string, before?: Readonly<Record<string, number>>): Learned | null {
    const { concept } = this.conceptAsk(id) ?? {}, levels = contextOf(this).profiles.ladderLevels;
    const now = concept && conceptClimbs(concept, GENERATOR_LADDERS, levels);
    if (!now) return null;
    const from = before && conceptClimbs(concept, GENERATOR_LADDERS, before)?.level;
    const name: Readonly<Record<string, StringKey>> = { intervals: 'concept.intervals', values: 'concept.values' };
    return { sign: concept.ladder, name: t(name[concept.ladder] ?? 'skill.reading'), level: now.level, ...(from !== undefined && from < now.level ? { from } : {}), way: conceptDots(concept, GENERATOR_LADDERS, levels) };
  }

  /** What a game practised: its character's concept when it asked for that (`concept`), else the skill its XP went into. */
  private practised(def: CharacterDef, concept: boolean): Learned | null {
    const before = this.heldBefore, { skills } = contextOf(this).profiles.progress;
    if (!before) return null;
    const own = concept ? this.conceptLearned(def.id, before.levels) : null, skill = trainedMost(before.skills, skills);
    if (own || !skill) return own;
    const { level, intoLevel, forLevel } = skills[skill], from = before.skills[skill].level;
    return { sign: skill, name: t(`skill.${skill}`), level, ...(from < level ? { from } : {}), way: intoLevel / forLevel };
  }

  /**
   * A game with `def` was played to its end (ft_1_22.AC24): once it is kept, a board says how it went and what it gave, and
   * asks what comes now. `again` plays it once more and answers whether it opened; null, it cannot be. `concept`: it asked for what the character teaches; `prepare` starts making the next one. A game left is not asked about.
   */
  private askWhatNow(def: CharacterDef, result: WhatNow['result'], again: WhatNow['again'], { concept = false, prepare }: { readonly concept?: boolean; readonly prepare?: () => void } = {}): void {
    if (contextOf(this).flags.autoplay) return;
    const visit = this.talkVisit, player = contextOf(this).profiles.profile.id;
    void this.keeping.catch(() => undefined).then(() => {
      if (visit !== this.talkVisit || !this.sys.isActive() || !this.free || contextOf(this).profiles.profile.id !== player) return;
      this.whatNow = { def, result, again, gave: this.heldBefore ? gained(this.heldBefore, this.holdings()) : { xp: 0, item: null }, learned: this.practised(def, concept) };
      prepare?.();
      this.castOpen = false;
      this.wandererAskedAt = this.time.now;
      this.redraw();
      this.focusOn(this.focusables()[0]);
    });
  }

  private drawWhatNow(): void {
    const { whatNow } = this;
    if (!whatNow) return;
    const { def, result, again, gave, learned } = whatNow, actor = actorOf(def.id), at = this.life.view({ w: this.px.width, h: this.px.height }, this.bandShown ? 0 : STRIP_ROWS).picture;
    const face = actor ? actorFace(actor, FACE_ON_BOARD, 2) : null, spot = this.characterSpots.get(def.id)?.();
    // how it went and what it gave, and under it what was practised, at the head of the board
    const marks = endMarks(result, gave.xp > 0 ? t('results.xp', { xp: gave.xp }) : null), item = gave.item === null ? undefined : ITEMS.get(gave.item);
    const count = marks === null ? null : zoomed(renderMarks(drawnText(marks), C.white, { ...MARK_ACCENTS, '✓': C.leaf }), 2), prize = item ? bagPicture(item.picture, 1) ?? bundlePicture() : null;
    const row = learned && learnRow(learned), first = Math.max(count?.height ?? 0, prize ? Math.ceil(prize.height / ART_DETAIL) : 0);
    const head = (first > 0 ? first + HEAD_GAP : 0) + (row ? row.height + HEAD_GAP : 0);
    const panel = this.board(at, [
      ...(again ? [{ word: t('whatNow.again'), name: 'whatNow:again', coarse: lapSign(), pick: () => this.playOnceMore() }] : []),
      { word: t('whatNow.other'), name: 'whatNow:other', ...(face ? { fine: face } : { coarse: ICONS.newPlayer }), pick: () => this.talkOn() },
      { word: t('whatNow.leave'), name: 'whatNow:leave', coarse: zoomed(ICONS.quit, 2), pick: () => this.closeWhatNow() },
    ], { close: () => undefined, head, ...(spot ? { said: { x: at.x + spot.x - 8, y: at.y + spot.y - 2, w: 16, h: 18 } } : {}) });
    const prizeW = prize ? Math.ceil(prize.width / ART_DETAIL) : 0, gap = count && prize ? HEAD_GAP : 0;
    const x = Math.round(panel.x + (panel.w - (count?.width ?? 0) - gap - prizeW) / 2), middle = panel.y + HEAD_GAP + first / 2;
    if (count) this.root.add(new PixelImage(this, x, Math.round(middle - count.height / 2), count).setName('whatNowMarks'));
    if (prize) this.fineImage((x + (count?.width ?? 0) + gap) * ART_DETAIL, Math.round(middle * ART_DETAIL - prize.height / 2), prize).setName('whatNowPrize');
    if (row) this.root.add(new PixelImage(this, Math.round(panel.x + (panel.w - row.width) / 2), panel.y + HEAD_GAP + (first > 0 ? first + HEAD_GAP : 0), row).setName('whatNowLearned'));
  }

  /** Leave: the place is the student's again. */
  private closeWhatNow(): void {
    this.whatNow = null;
    // a song under way for one more game is finished when that opens, and else not wanted
    this.songMaker?.song.stop();
    if (this.sys.isActive()) this.redraw();
  }

  private playOnceMore(): void {
    const { whatNow } = this;
    this.closeWhatNow();
    this.heldBefore = this.holdings();
    this.partner = whatNow?.def.id ?? this.partner;
    this.talkLayer ??= this.overlayLayer();
    if (whatNow?.again?.()) return;
    this.talkLayer?.destroy();
    this.talkLayer = null;
  }

  /** Something else with the same character: its talk, where its other games stand. */
  private talkOn(): void {
    const id = this.whatNow?.def.id;
    this.closeWhatNow();
    if (id !== undefined) void this.talkTo(id);
  }

  /** What is asked after a game now, for the tests and the self-playing demo. */
  get whatNowState(): { readonly who: string; readonly result: WhatNow['result']; readonly gave: Gained; readonly learned: Learned | null; readonly again: boolean } | null {
    const { whatNow } = this;
    return whatNow && { who: whatNow.def.id, result: whatNow.result, gave: whatNow.gave, learned: whatNow.learned, again: whatNow.again !== null };
  }

  /** Opens what a talk ended with; false: it only ended, or that cannot be opened. */
  private openOutcome(def: CharacterDef, head: { x: number; y: number }, facts: TalkFacts, outcome: Outcome | undefined): boolean {
    if (!outcome) return false;
    if ('teach' in outcome) return this.openTeach(def, head, outcome.teach);
    if ('exchange' in outcome) return this.openExchange(def, head, outcome.exchange === 'song');
    if ('lastWord' in outcome) return this.openLastWord(def, head);
    if ('boatRound' in outcome) return this.openBoatRound(def, head, outcome.boatRound);
    if ('ember' in outcome) return this.openEmber(def, head);
    if ('halves' in outcome) return this.openHalves(def, head);
    if ('trade' in outcome) return this.openTrade(def, head);
    if ('help' in outcome) return this.openHelp(def.id);
    if ('carry' in outcome) return outcome.carry === 'play' && facts.carry !== undefined && this.playTuneFor(def.id, facts.carry.tune.piece);
    if ('playTune' in outcome) return facts.tuneMissed !== undefined && this.playTuneFor(def.id, facts.tuneMissed);
    return 'band' in outcome && this.openBand(def.id, outcome.band);
  }

  /** The characters who can pass the ember round (ft_1_87): those here and well. */
  private get fireside(): { def: CharacterDef; head: { x: number; y: number } }[] {
    return [...this.characterSpots].flatMap(([id, head]) => {
      const def = CHARACTERS.get(id);
      return def && this.figures.has(id) && this.standHere.has(id) && !this.healthFacts(def.id).unwell ? [{ def, head: head() }] : [];
    });
  }

  /** The fire pressed while somebody is there: the first of them the student has asked what it knows asks to pass the ember round; a stranger has its first talk instead (ft_1_22.AC10). False: nobody is, or something is open. */
  openFire(): boolean {
    // pressed twice: the talk is on its way
    if (this.opening) return true;
    const near = this.fireside, asks = askerOf(near.map(({ def }) => def.id), (id) => !this.notAskedYet(id)), first = near.find(({ def }) => def.id === asks);
    if (!first || !this.free) return false;
    void this.openTalk(first.def, first.head, this.notAskedYet(first.def.id) ? undefined : 'fire');
    return true;
  }

  /** Who stands in another place of the island now (ft_1_22.AC15), and the words for where. */
  private elsewhere(): { id: CharacterId; place: string }[] {
    const { today, curriculum } = this, here = { scene: this.castScene, shown: new Set(this.figures.keys()) };
    if (!today || !curriculum) return [];
    return standingElsewhere(this.castNow, curriculum, this.castDay, { day: this.todayString(), minute: this.minuteOfDay() }, here, DEFAULT_PRESENCE_RULES)
      .map(({ id, scene }) => ({ id, place: t(placeKey(scene) as StringKey) }));
  }

  /** The tune `id` was humming just now, unless it told of one on this visit already (ft_1_82.AC13): its title, as the student's book has it when it is there. */
  private hummedBy(id: CharacterId): RecallInput['hummed'] {
    const { placeSounds, pieces, profiles } = contextOf(this), tune = this.tuneSaid.has(id) ? null : placeSounds?.tuneOf(id);
    const bandTitleOf = (id: string) => { const part = pieces.find(partPieceId(id, 'tune')); return part && bandTitle(part.chart); };
    return tune ? toldOf(tune, pieces.all(), profiles.hiddenPieces, { bandTitleOf, nameOf: characterName, by: id }) : null;
  }

  /** The hour, the wind and the weather the scene shows. */
  private lookNow(): Pick<SceneLook, 'phase' | 'wind' | 'weather'> {
    return this.look ?? lookNow(this);
  }

  /** How a character plays its written music now, by the dials the admin turned for it too (ft_1_82 rule 11). */
  private playsNow({ id, voice }: { id: string; voice?: string | undefined }): Plays {
    const nature = contextOf(this).castDefaults.latest().cast.characters?.[id]?.nature;
    return playsLike(voice, this.lookNow(), nature);
  }

  /** What `def` remembers of the student and says of the moment (ft_1_22.AC14), read from `world` as it was before this meeting. */
  private recallFacts(def: CharacterDef, world: WorldState): Pick<TalkFacts, 'recalls' | 'recallSeed' | 'said'> {
    const context = contextOf(this), { profile } = context.profiles, met = world.met[def.id], today = this.todayString();
    const dayOf = (iso: string) => dayString(new Date(iso));
    const learned = Object.entries(profile.learning ?? {}).flatMap(([id, { learnedAt }]) => {
      const chart = learnedAt === undefined || met?.taught.includes(id) ? undefined : context.pieces.find(id)?.chart;
      return chart ? [{ title: pieceTitle(chart), at: learnedAt! }] : [];
    });
    // a phrase from a save without the day it was taught has no fixed day it became mine, so it is not told of
    const mineOn = phraseBook(world, cleanDaysOf(this, profile.practice)).flatMap((p) => (p.character === def.id && p.mineOn && met?.taughtOn?.[p.piece] ? [p.mineOn] : []));
    const { phase, wind } = this.lookNow();
    return {
      recalls: recallsOf({ character: def.id, met, today, phase, wind, exchanges: profile.exchanges ?? [], learned, carried: carriedFrom(this, world, def.id), sentTo: sentTo(this, def.id, { world, curriculum: this.curriculum, standing: this.standingNow() }), mineOn, wellOn: world.helped?.[def.id]?.wellOn, unwell: this.healthFacts(def.id).unwell, tunesLeft: this.learnedNow === null ? null : tunesAwaited(def, this.learnedNow), elsewhere: this.elsewhere(), hummed: this.hummedBy(def.id), dayOf }),
      said: met?.said ?? [],
      recallSeed: `${def.id}#${today}#${Math.floor(this.minuteOfDay() / 60)}`,
    };
  }

  /**
   * Who is unwell today on the island (ft_1_73): among everyone who comes to it today, at whatever hours, for a need the
   * student can answer; and what with.
   */
  private unwellNow(): Unwell | null {
    if (!this.world) return null;
    const { today } = this, cast = [...CHARACTERS.values()].filter((c) => (today !== null && comesToday(today, c.id)) || (this.everyoneHere && mayStandIn(c, this.castScene)));
    const guests = this.curriculum ? wanderersAiling(this.curriculum, this.todayString(), Object.keys(this.today?.wanderers ?? {}), WANDERER_RULES) : [];
    const everyone: Ailing[] = [...cast, ...guests], can = needsAnswered(this), day = this.todayString(), player = contextOf(this).profiles.profile.id;
    const who = everyone.find((c) => c.id === unwellToday(everyone, this.world!, day, can, player));
    const ailment = who ? ailmentToday(who, this.world, day, can, player) : null;
    return who && ailment ? { id: who.id, ailment, pleasure: needsMastered(this).has(ailment.need) } : null;
  }

  /** Whether the tune on its way is for `id` (ft_1_95). */
  private waitsForTune(id: CharacterId): boolean {
    return tuneOnItsWay(this, this.world, this.curriculum)?.to === id;
  }

  /** What `who` is unwell with today, or was made well of in this visit; null for neither. */
  private ailmentNow(who: Ailing): Ailment | null {
    if (this.stays === who.id) return this.world ? lastAilment(who, this.world) : null;
    return this.unwell?.id === who.id ? this.unwell.ailment : null;
  }

  /** What a talk knows of it. */
  private healthFacts(id: CharacterId): { unwell: boolean; pleasure: boolean; helped: boolean; ails?: Ailment['picture'] } {
    const ailment = this.ailmentNow(CHARACTERS.get(id) ?? { id });
    const asks = this.unwell?.id === id, pleasure = asks && this.unwell!.pleasure;
    return { unwell: asks && !pleasure, pleasure, helped: this.helped === id, ...(ailment ? { ails: ailment.picture } : {}) };
  }

  /** Who stands where today, with the host of an evening and who comes along, wherever the day has them; one who never leaves another place is only heard. */
  private withHost(standing: CastToday['characters']): CastToday['characters'] {
    const { bandBack } = this;
    return bandBack?.evening ? { ...standing, ...Object.fromEntries([bandBack.character, ...bandBack.evening.with].filter((id) => mayStandIn(CHARACTERS.get(id) ?? {}, this.castScene)).map((id) => [id, this.castScene])) } : standing;
  }

  /** Whether the student's whole band plays in this scene today (ft_1_82 rule 19). */
  private get fairHere(): boolean {
    return this.sceneData.id === FAIR_RULES.scene && this.world !== null && this.curriculum !== null
      && fairGoers({ world: this.world, curriculum: this.curriculum, day: this.castDay, characters: CHARACTERS.values() }, DEFAULT_PRESENCE_RULES).length > 0;
  }

  /** Who stays for this visit, its hours over or not. */
  private get guest(): CharacterId | null {
    return this.stays ?? this.learnedFrom ?? this.listener ?? this.bandBack?.character ?? null;
  }

  /** What a talk knows of the character as a musician (ft_1_83.AC1); one whose part has just been played clean joins the band here, before it says so. */
  private bandFacts(id: CharacterId): Pick<TalkFacts, 'band'> {
    // it speaks of the tune just played for it first, and of the band at the next press
    if (!this.world || this.tuneHeard?.id === id) return {};
    const day = this.todayString(), now = persuasionOf(this, this.world, id, day);
    if (now === null) return {};
    if (now.stage === 'joins' && now.job !== undefined) this.world = joinBand(this.world, id, now.job, day);
    // it heard its part to the end a moment ago, and there was a wrong key in it
    const again = now.stage === 'play' && !this.bandTold && this.bandBack?.character === id && this.bandBack.played === true;
    if (isOverScene(now.stage)) return { band: this.toldOver() ?? now.stage };
    if (again || now.stage !== 'member' || MUSICIANS.get(id)?.evening === undefined) return { band: again ? 'again' : now.stage };
    const { own } = MUSICIANS.get(id)!.evening!;
    return { band: this.toldOver() ?? (own ? eveningStage(this.world, id, day) : null) ?? wishStage(this.world, id, day, own) ?? 'member' };
  }

  /** What stands in the picture while a character talks: what a host of the band wishes for, as a card beside its talk of it, and what the character teaches, once asked (ft_1_22.AC10). */
  private shownWith(id: CharacterId, moment: BandMoment | undefined): { card?: Bitmap; plate?: Bitmap } {
    const told = this.world && (moment === 'wishes' || moment === 'wishNears' || moment === 'wishReady') ? wishTold(this, this.world, id, this.todayString()) : null;
    const teaches = characterKnown(this.world?.flags ?? [], id) ? this.conceptLearned(id) : null;
    return { ...(told ? { card: wishCard(told) } : {}), ...(teaches ? { plate: learnPlate(teaches) } : {}) };
  }

  /** How what the band just played went, told once. */
  private toldOver(): typeof this.eveningOver {
    const over = this.eveningOver;
    this.eveningOver = null;
    return over;
  }

  /** What the talk with a musician led to, then back here. */
  private openBand(id: CharacterId, ask: BandAsk | 'agree' | OverScene | 'rehearse' | 'evening' | 'room'): boolean {
    if (ask === 'form') {
      const def = CHARACTERS.get(id), head = this.characterSpots.get(id)?.();
      return def !== undefined && head !== undefined && this.openTrade(def, head, true);
    }
    if (ask === 'rehearse' || isUnderTune(ask)) return this.openEvening(id, ask);
    if (ask === 'agree') {
      const { world } = this, day = this.todayString(), own = MUSICIANS.get(id)?.evening?.own;
      if (world && wishStage(world, id, day, own) === 'wishes') {
        const book = wishBook(this);
        this.keepWorld(agreeWish(world, id, day, wishOf(world, id, day, book), book, own));
      } else if (world) this.keepWorld(agreeEvening(world, id, day));
      return false;
    }
    if (ask === 'room') {
      startScene(this, 'band', { host: id });
      return true;
    }
    if (ask === 'evening') {
      const evening = MUSICIANS.get(id)?.evening, place = SCENE_SCREENS[evening?.at ?? '']?.scene, { world } = this, wish = world?.band?.evenings?.[id]?.wish;
      if (!evening || !place) return false;
      startScene(this, place, { band: { character: id, evening: { hour: evening.hour, with: world && wish ? musiciansOf(whoComes(this, world, id, this.todayString(), wish)) : [] } } });
      return true;
    }
    const back = SCENE_SCREENS[this.sceneData.id]?.scene;
    return back !== undefined && this.world !== null && startBandAsk(this, ask, { id, world: this.world, day: this.todayString(), back });
  }

  /** The band plays with the student over the scene: what `id` asks for under its tune, trying the tune with it, or the evening it asked for; it speaks of the first and the last after. */
  private openEvening(id: CharacterId, what: UnderTune | 'rehearse' | 'evening'): boolean {
    const { world } = this, context = contextOf(this), now = this.lookNow(), wish = what === 'evening' ? world?.band?.evenings?.[id]?.wish : undefined;
    const band = world && (isUnderTune(what) ? underTuneOf(this, world, id, now) : wish ? wishBand(this, world, id, this.todayString(), now) : bandWith(this, world, id, now));
    if (!band || !this.characterSpots.has(id)) return false;
    const full = world && wish ? allMet(metBy(this, world, id, this.todayString(), wish)) : false;
    // a musician who does not stand in the picture is heard all the same
    const laps = band.laps.map((voices) => voices.map((voice) => { const head = this.characterSpots.get(voice.character)?.(); return head ? { ...voice, head } : voice; }));
    const players = new Set(laps.flat().map((voice) => voice.character));
    const player = context.profiles.profile.id;
    // an evening opens with the scene, with no talk before it
    this.heldBefore ??= this.holdings();
    this.talkLayer ??= this.overlayLayer();
    // the place falls silent while the student plays (ft_1_40.AC3)
    context.placeSounds?.setPlaying(true);
    context.audio.band.setVolume(bandGain(context.profiles.backings));
    this.evening = BandView.open(this, this.talkLayer, {
      ...band, laps, area: this.lineArea(), keyboard: context.keyboard, audio: context.audio,
      staff: (chart) => bandStaff(this, chart, this.staffFrame),
      ...(this.cornerDoor ? { door: this.cornerDoor } : {}),
    }, {
      ...(isUnderTune(what) ? underTuneKeeper(this) : bandKeeper(this, band)),
      playing: (who) => players.forEach((player) => this.figures.get(player)?.(who.includes(player) ? 'talk' : 'idle')),
      ended: (rounds) => {
        this.evening = null;
        context.placeSounds?.setPlaying(false);
        this.talkLayer?.destroy();
        this.talkLayer = null;
        // left before the end, what was asked still stands and nobody has anything to say about it
        const score = { right: rounds.reduce((sum, round) => sum + round.right, 0), of: rounds.reduce((sum, round) => sum + round.of, 0) };
        if (what === 'rehearse' && rounds.length === laps.length) {
          const def = CHARACTERS.get(id);
          if (def) this.askWhatNow(def, score, () => this.openEvening(id, 'rehearse'));
        }
        if (what === 'rehearse' || rounds.length < laps.length || !this.world || context.profiles.profile.id !== player) return;
        const day = this.todayString();
        if (what !== 'evening') return this.tellAsked(id, heldTogether(rounds) ? askedRound(this.world, id, day) : this.world, score);
        const next = wish ? playedWish(this.world, id, day, rounds, full) : playedEvening(this.world, id, day, rounds);
        this.eveningOver = wish ? (next === this.world ? 'wishApart' : full ? 'wishFull' : 'wishPlayed') : next === this.world ? 'apart' : 'played';
        this.keepWorld(next);
        void this.talkTo(id, score);
      },
    });
    return true;
  }

  /** The active player's world as it is from now on, saved; the same one is not written again. */
  private keepWorld(next: WorldState): void {
    if (next === this.world || !this.worldSaves) return;
    const { profiles } = contextOf(this), { id } = profiles.profile;
    this.world = next;
    void this.watchSave(`world:${id}`, profiles.saveWorld(id, next));
  }

  /**
   * What `who` is unwell with as a thought over its head, or beside one with no room above (`thoughtSpot`, ft_1_73), shown while `shows`; it rises and sinks a little, so the eye finds
   * it. Once the student has made it well it thinks of that for the rest of the visit, as it does when it asks for the pleasure of it. Gives the box to press: the figure's with the
   * thought's, or the figure's alone when it thinks of neither.
   */
  private thoughtOver(who: Ailing, { headX, box, area, facing }: { headX: number; box: Rect; area: Rect; facing: Facing }, shows: () => boolean): Rect {
    const { id } = who, well = this.stays === id || (this.unwell?.id === id && this.unwell.pleasure), ailment = this.ailmentNow(who);
    if (!ailment && !this.waitsForTune(id)) return box;
    const size = { w: THOUGHT_SIZE.w / ART_DETAIL, h: THOUGHT_SIZE.h / ART_DETAIL }, spot = thoughtSpot({ headX, box, size, area, facing });
    const phase = this.look?.phase ?? 'day', picture = ailment ? ailmentThought(ailment.picture, well, phase) : tuneThought(phase);
    const image = this.fineImage(Math.round(spot.x * ART_DETAIL), Math.round(spot.y * ART_DETAIL), picture).setName(`${ailment ? (well ? 'well' : 'ailment') : 'waits'}:${id}`);
    const { y } = image;
    const step = (time: number): void => void image.setVisible(shows()).setY(y - (motionAllowed() && Math.floor(time / THOUGHT_BOB_MS) % 2 === 1 ? 1 : 0));
    step(this.time.now);
    this.animators.push(step);
    const x = Math.min(box.x, spot.x), y0 = Math.min(box.y, spot.y);
    return { x, y: y0, w: Math.max(box.x + box.w, spot.x + size.w) - x, h: Math.max(box.y + box.h, spot.y + size.h) - y0 };
  }

  /** The tune `id` taught that it has missed for some days, asked for once a day, and how it just went (ft_1_22.AC17). */
  private tuneFacts(id: CharacterId, world: WorldState): Pick<TalkFacts, 'tuneMissed' | 'tunePlayed'> {
    if (this.tuneHeard?.id === id) return { tunePlayed: { right: this.tuneHeard.right, total: this.tuneHeard.total } };
    const met = world.met[id];
    if (!met || this.tuneAsked.has(this.tuneAskKey(id))) return {};
    const { profiles, pieces } = contextOf(this), dayOf = (iso: string) => dayString(new Date(iso));
    // a tune from a save without the day it was taught has no day to count from
    const tunes = met.taught.flatMap((piece) => {
      // a whole song with a part off is another chart, whose plays are not this tune's: it is not asked for meanwhile
      const chart = pieces.find(piece)?.chart, bars = chart?.id === piece ? chart.bars.length : undefined, taughtOn = met.taughtOn?.[piece];
      return bars === undefined || taughtOn === undefined ? [] : [{ piece, taughtOn, playedOn: lastPlayDay(profiles.profile.practice, piece, bars, dayOf) }];
    });
    const missed = tuneMissed(tunes, this.todayString());
    return missed === null ? {} : { tuneMissed: missed };
  }

  private noteTuneAsked(id: CharacterId, conversation: Conversation): void {
    const opened = conversation.nodes[this.talk?.state?.node ?? ''];
    if (opened?.when && 'tuneMissed' in opened.when) this.tuneAsked.add(this.tuneAskKey(id));
    if (opened?.when && 'carry' in opened.when && opened.when.carry === 'asks') this.tuneAsked.add(this.tuneAskKey('carry'));
  }

  /** Where `id` stands with a tune sent from one to another (ft_1_95): one is asked for a day, whoever asks. */
  private carryFacts(id: CharacterId, world: WorldState): Pick<TalkFacts, 'carry'> {
    const heard = this.tuneHeard;
    if (heard?.id === id && !heard.carried) return {};
    return carryFacts(this, id, {
      world, curriculum: this.curriculum, today: this.todayString(), standing: this.standingNow(), mayAsk: !this.tuneAsked.has(this.tuneAskKey('carry')),
      heard: heard?.id === id && heard.carried ? { tune: heard.carried, right: heard.right, total: heard.total } : null,
    });
  }

  /** The tune sent to `id`, where `piece`, which it has just heard, is that one; heard `whole` it is its own from now on. */
  private broughtTo(id: CharacterId, piece: PieceId, whole: boolean): CarriedTune | null {
    const sent = this.world && tuneUnderWay(this.world);
    if (!this.world || sent?.to !== id || sent.piece !== piece) return null;
    if (whole) this.keepWorld(carriedHeard(this.world, id, piece, new Date(contextOf(this).flags.sky.now ?? Date.now()).toISOString()));
    return sent;
  }

  /** Who stands on the island now, here or elsewhere, and the words for where. */
  private standingNow(): { id: CharacterId; place: string }[] {
    return [...[...this.characterSpots.keys()].map((id) => ({ id, place: t('talk.carry.here') })), ...this.elsewhere()];
  }

  /** The student agrees to take `tune` to its friend. */
  private takeCarried(tune: Pick<CarriedTune, 'piece' | 'from' | 'to'> | undefined): void {
    if (!tune || !this.world) return;
    this.keepWorld(agreeToCarry(this.world, tune, this.todayString()));
    // its friend may stand right here, and thinks of the tune from now on
    this.redraw();
  }

  private tuneAskKey(id: CharacterId): string {
    return `${contextOf(this).profiles.profile.id}|${this.todayString()}|${id}`;
  }

  /** The student plays `id` its tune: one pass in Wait mode from the staff, as for a wanderer, heard back in this scene. */
  private playTuneFor(id: CharacterId, piece: PieceId): boolean {
    const screen = SCENE_SCREENS[this.sceneData.id]?.scene;
    if (!screen) return false;
    // left before the end, it may ask again
    this.tuneAsked.delete(this.tuneAskKey(id));
    startScene(this, 'practice', { chartId: piece, checkup: { since: new Date().toISOString(), wanderer: { id, scene: screen } } });
    return true;
  }

  /** The rounds that help `id` with what it is unwell with today, then back here (ft_1_73.AC1). */
  private openHelp(id: string): boolean {
    const scene = SCENE_SCREENS[this.sceneData.id]?.scene;
    if (!scene || !this.world || this.unwell?.id !== id) return false;
    const { ailment: { need, picture, wish }, pleasure } = this.unwell;
    startScene(this, ROUNDS_OF[need], { ask: { character: id, picture, helped: helpedWith(this.world, id), day: this.todayString(), scene, ...(pleasure ? { pleasure } : {}), ...(wish ? { wish: MODE_COLOURS[wish] } : {}) } });
    return true;
  }

  /**
   * The pieces `def`'s talk may offer to teach: approved ones, the player's own, and the teacher's pick; a draft only on
   * the plain dev server or for a power user (the drafts switch alone does not make a character teach one).
   */
  private teachable(def: CharacterDef, { withPartsOff = false }: { withPartsOff?: boolean } = {}): string[] {
    const context = contextOf(this);
    const drafts = context.flags.draftsShown || seesAllOfKeri(this);
    const offer = (piece: string): 'approved' | 'draft' | undefined => {
      const found = context.pieces.find(piece);
      // a whole song is taught only whole: not while the student has a part of it off (its chart then has an id of its own)
      if (!found || (found.chart.id !== piece && !withPartsOff)) return undefined;
      return found.status === 'approved' || found.own === true || drafts ? 'approved' : 'draft';
    };
    return teachablePieces(CHARACTERS.get(def.id) ?? def, this.curriculum ?? undefined, offer);
  }

  /** The tune `def` teaches when asked for one now (ft_1_22.AC19), the teacher's pick in its place (ft_1_37.AC4); null when it has none. */
  private tuneToTeach(def: CharacterDef, world: WorldState): PieceId | null {
    const { profiles, pieces } = contextOf(this);
    const taught = world.met[def.id]?.taught ?? [];
    const learned = (piece: PieceId) => {
      const chart = pieces.find(piece)?.chart;
      return chart !== undefined && pieceLearned(chart, profiles.learnProgressOf(piece), profiles.learnSettings);
    };
    const tune = nextTune(this.teachable(def), {
      knows: (piece) => taught.includes(piece) || learned(piece),
      playedOn: (piece) => lastPlayDay(profiles.profile.practice, piece, pieces.find(piece)?.chart.bars.length ?? 0, (iso) => dayString(new Date(iso))),
    });
    return tune === null ? null : castTeachPiece(this.curriculum ?? undefined, def.id, tune);
  }

  /**
   * A script's `give` (ft_1_24): the item goes to the active player's world once it is read, and is saved; the band shows
   * it at once. Dropped when the scene was opened again meanwhile, or when the world could not be read.
   */
  private async keepGiven(item: ItemId, visit: number): Promise<void> {
    await this.worldRead;
    if (visit !== this.talkVisit || !this.world || !this.worldSaves) return;
    const before = this.world.items.length;
    this.world = applyTalkEffects(this.world, [{ give: item }]);
    if (this.world.items.length === before) return;
    const { profiles } = contextOf(this);
    if (this.sys.isActive()) this.redraw();
    await this.watchSave(`world:${profiles.profile.id}`, profiles.saveWorld(profiles.profile.id, this.world));
  }

  /**
   * The active player's world, read once a visit (`visit`, so a read that finishes after the scene was opened again is
   * dropped); the band shows its items once it is here.
   */
  private async readWorld(visit: number): Promise<void> {
    const { profiles } = contextOf(this);
    const read = await profiles.worldOf(profiles.profile.id).catch(() => null);
    if (visit !== this.talkVisit) return;
    // a save that cannot be read is never written over with an empty world: this visit talks, but saves nothing
    this.worldSaves = read !== null;
    this.world = read ?? { flags: [], items: [], met: {}, teacherVisits: [] };
    this.keepLearnedTaught();
    await this.readCast(visit);
    if (visit !== this.talkVisit) return;
    const anyKnown = [...CHARACTERS.keys()].some((id) => characterKnown(this.world!.flags, id));
    if ((this.world.items.length > 0 || anyKnown) && this.sys.isActive()) this.redraw();
  }

  /**
   * The teacher's cast for this player and who stands where today (ft_1_37): the curriculum and the practice log read, the
   * characters presence picks and the wanderers here today; then a wanderer's play is heard when the student comes back from it.
   */
  private async readCast(visit: number, wanted: () => boolean = () => true): Promise<void> {
    const { profiles, pieces } = contextOf(this);
    const player = profiles.profile.id;
    const [own, log] = await Promise.all([profiles.curriculumOf(player).catch(() => null), profiles.practiceLogOf(player).catch(() => null)]);
    if (visit !== this.talkVisit || !this.world) return;
    if (own === null || log === null) {
      // one read before stands, and a new day's is read again at the next look
      if (this.today === null) this.curriculum = null;
      return;
    }
    const day = this.todayString();
    // the admin's defaults for the device under the teacher's cast for this player (ft_1_50): played, never saved
    const here = await castHere(this, { player, day, minute: this.minuteOfDay(), world: this.world, curriculum: own, log });
    if (visit !== this.talkVisit || !this.world || !wanted()) return;
    const curriculum = here.curriculum, stood = this.today === null ? null : this.standHere;
    this.curriculum = curriculum;
    this.seatByFire(here.cast);
    this.today = { ...here.cast, characters: this.withHost(keptStanding(here.cast.characters, here.cast.picked, this.guest)) };
    if (this.castDay !== day) this.helpPutOff.clear();
    this.castDay = day;
    this.learnedNow = here.learned;
    this.unwell = this.unwellNow();
    this.keepLearnedTaught();
    const barCount = (piece: string) => pieces.find(piece)?.chart.bars.length;
    const back = this.wandererBack;
    this.wandererBack = null;
    const bars = back ? barCount(back.piece) : undefined;
    const play = back && bars !== undefined ? wandererPlay(log, back.piece, bars, back.since) : null;
    if (back && play && CHARACTERS.has(back.id)) {
      this.tuneHeard = { id: back.id, right: play.right, total: play.notes, carried: this.broughtTo(back.id, back.piece, play.right === play.notes) };
      // one tune a day, though another may be missed
      this.tuneAsked.add(this.tuneAskKey(back.id));
    } else if (back && play) {
      const verdict = wandererVerdict(curriculum, back.id, play.share, WANDERER_RULES);
      let text = t('wanderer.notYet', { right: play.right, notes: play.notes });
      if (verdict.kept && !keptToday(this.world, back.id, day)) {
        this.world = giveKeepsake(this.world, back.id, day, WANDERER_RULES, back.piece);
        const item = ITEMS.get(this.world.items[this.world.items.length - 1] ?? '');
        text = t('wanderer.kept', { right: play.right, notes: play.notes, item: item ? t(item.name as StringKey) : '' });
        if (this.worldSaves) await this.watchSave(`world:${player}`, profiles.saveWorld(player, this.world));
      } else if (verdict.kept) text = t('wanderer.again', { right: play.right, notes: play.notes });
      this.sayWanderer(back.id, text, null);
    }
    if (!this.sys.isActive()) return;
    if (stood) this.comeAndGo(stood);
    this.redraw();
    this.prepareMade();
  }

  /**
   * A character's hours open or close while the student is here (ft_1_50.AC8): it comes or goes at the next look, never over
   * something open in the scene. Who was picked for the day stays as the visit read it, until the day is over: a scene left open
   * overnight has the next day's cast (ft_1_25.AC2).
   */
  private followHours(): void {
    const { today, curriculum } = this, idle = () => this.free && !this.menuOpen;
    if (!today || !curriculum || !idle()) return;
    if (this.todayString() !== this.castDay) {
      void this.readCast(this.talkVisit, idle);
      return;
    }
    const characters = this.withHost(keptStanding(inHours(today.picked, curriculum, this.castDay, this.minuteOfDay(), DEFAULT_PRESENCE_RULES), today.picked, this.guest));
    const before = this.standHere;
    this.today = { ...today, characters };
    if (!this.comeAndGo(before)) return;
    this.redraw();
    this.prepareMade();
  }

  /** A power user saw everybody before the first cast was read: they take their places round the fire now (ft_1_82 rule 22). */
  private seatByFire({ fire }: CastToday): void {
    if (fire && this.today === null && this.everyoneHere && this.sceneData.id === FIRE_RULES.scene) this.walkers.keep([]);
  }

  /** The characters and wanderers the cast has here now. */
  private get standHere(): ReadonlySet<string> {
    const { characters, wanderers } = this.castNow;
    return new Set([...Object.keys(characters).filter((id) => characters[id] === this.castScene), ...Object.keys(wanderers).filter((id) => wanderers[id]!.scene === this.sceneData.id)]);
  }

  /** Whether others stand here than `before`: who came or left since is seen coming and going, where the scene has a ground (ft_1_24.AC10). */
  private comeAndGo(before: ReadonlySet<string>): boolean {
    const after = this.standHere, came = [...after].filter((id) => !before.has(id)), left = [...before].filter((id) => !after.has(id));
    if (motionAllowed() && !this.everyoneHere) {
      for (const id of came) this.coming.set(id, '');
      // one unwell does not walk, so it is gone at once
      for (const id of left) if (this.ailmentNow({ id }) === null) this.walkers.leave(id);
    }
    return came.length > 0 || left.length > 0;
  }

  /** Whether nothing is open over the scene nor moving it. */
  private get free(): boolean {
    return !(this.overScene.length > 0 || this.opening || this.panning || this.scripted || this.wandererLine || this.helperAsking || this.offer?.landed || this.whatNow || isLeaving(this));
  }

  /** The wanderers standing here today (ft_1_37.AC6), each on the scene's first place, pressable; the line one says over its head. */
  private wanderers(at: Rect): void {
    // the first place near enough to stand and talk at: a far one (drawn smaller) is out on the sea
    const { leaving } = this.walkers, place = wandererPlace(this.sceneData);
    if (!place) return;
    for (const def of WANDERER_RULES.wanderers) {
      const { id } = def, ask = this.castNow.wanderers[id], actor = ACTORS.get(def.actor);
      if (!actor) continue;
      if (ask?.scene !== this.sceneData.id) {
        // on its way out: seen, no longer spoken to
        if (leaving.includes(id)) this.person({ id }, actor, place, { area: at, here: false, label: '', talking: () => false, thinks: () => false, press: null });
        continue;
      }
      const who: Ailing = { id, ...(def.unwell ? { ailments: def.unwell.ailments.map((a) => a.ailment) } : {}) }, ill = this.unwell?.id === id ? this.unwell.ailment : undefined;
      const person = this.person(who, actor, place, { area: at, label: lineText(def.name), talking: () => this.wandererLine?.id === id && this.time.now < this.wandererSpeaksUntil, thinks: () => this.wandererLine?.id !== id, press: this.afar(place) ? null : () => this.pressWanderer(id) });
      if (!person) continue;
      const line = this.wandererLine;
      if (line?.id === id) {
        const words = spokenLine(spokenPages(line.text)[0] ?? [], talkColour('character', id));
        const { x, y } = person.head(), head = { x: x - at.x, y: y - at.y };
        const placed = lineSpot({ head, size: { w: words.width, h: words.height }, area: this.lineArea(at) });
        this.wandererLineImage = new PixelImage(this, at.x + placed.x, at.y + placed.y, words).setName('wandererLine');
        this.root.add(this.wandererLineImage);
        const said = { x: at.x + placed.x, y: at.y + placed.y, w: words.width, h: words.height };
        if (line.ask === 'help' && ill) this.wandererBoard(at, () => this.openHelp(id), { said, play: { word: t(this.unwell!.pleasure ? 'wanderer.play' : 'wanderer.help'), name: 'wanderer:help', fine: ailmentPicture(ill.picture, true) } });
        else if (line.ask === 'piece' && ask.piece !== undefined) this.wandererBoard(at, () => this.playForWanderer(id, ask.piece!), { said });
      }
    }
  }

  /** The words of the board's choices drawn last, by which the piano's keys find them (ft_1_90). */
  private boardWords: readonly string[] = [];

  /**
   * The wanderer's ask as a choice (d286, every selection a picture): a board over the scene with two pictures, each with its
   * word under it: the open music book, Play it, which opens the piano on the piece; the door, Not now, which closes the ask
   * (as a press beside the board does). A wanderer who is unwell shows the picture of it made well, Help, in the book's place (ft_1_73). A press on either within `DOUBLE_TAP_MS` of the board showing is a double tap on the
   * wanderer, and is ignored. The board keeps clear of the words `said`. AX-3 provisional: the words under the pictures.
   */
  private wandererBoard(at: Rect, pickPlay: () => unknown, { said, close = () => this.closeWanderer(), play = { word: t('wanderer.play'), name: 'wanderer:play', fine: learnBook() } }: { said?: Rect; close?: () => void; play?: { word: string; name: string; fine: Bitmap | RgbaArt } } = {}): void {
    this.board(at, [
      { ...play, pick: pickPlay },
      { word: t('wanderer.notNow'), name: 'wanderer:notNow', coarse: ICONS.quit, pick: close },
    ], { close, ...(said ? { said } : {}) });
  }

  /** A board of pictures over the scene, each with its word under it, `head` rows kept free over them and room under them for the piano's notes where they stand by themselves; `close` is a press beside it. Answers where it stands. */
  private board(at: Rect, choices: readonly BoardChoice[], { said, close, head = 0 }: { said?: Rect; close: () => void; head?: number }): Rect {
    const words = choices.map(({ word }) => measure(word) + 2 * WORD_EDGE), row = wordedPanel(at, words), foot = this.whatNow && contextOf(this).pianoEnds?.() ? NAV_TAG.h + TAG_ROOM : 0, up = Math.floor((head + foot) / 2);
    // a word wider than its picture still lies on the board
    const wide = Math.max(0, Math.ceil((Math.max(...words) - row.cells[0]!.w) / 2) + WORD_EDGE - (row.cells[0]!.x - row.panel.x));
    const middle = { panel: { x: row.panel.x - wide, w: row.panel.w + 2 * wide, y: row.panel.y - up, h: row.panel.h + head + foot }, cells: row.cells.map((cell) => ({ ...cell, y: cell.y - up + head })) };
    const down = said ? clearOfWords({ ...middle.panel, h: middle.panel.h + WANDERER_WORD_ROWS }, said, at) : 0;
    const [panel, ...cells] = [middle.panel, ...middle.cells].map((r) => ({ ...r, y: r.y + down })) as [Rect, ...Rect[]];
    const answered = () => this.boardStood();
    const outside = this.add.rectangle(0, 0, this.px.width, this.px.height, 0x000000, 0).setOrigin(0, 0).setInteractive();
    outside.on('pointerup', () => { if (answered()) close(); });
    this.root.add(outside);
    this.root.add(new PixelImage(this, panel.x, panel.y, panelBitmap(panel.w, panel.h + WANDERER_WORD_ROWS, 'panel')).setInteractive().setName('wandererPanel'));
    this.boardWords = choices.map(({ word }) => word);
    choices.forEach((choice, i) => {
      const cell = cells[i]!;
      const [rest, lit] = (['card', 'cardHover'] as const).map((kind) => {
        const frame = new PixelImage(this, cell.x, cell.y, panelBitmap(cell.w, cell.h, kind));
        this.root.add(frame);
        return frame;
      }) as [PixelImage, PixelImage];
      lit.setVisible(false);
      if (choice.fine) this.fineImage(cell.x * ART_DETAIL + Math.floor((cell.w * ART_DETAIL - choice.fine.width) / 2), cell.y * ART_DETAIL + Math.floor((cell.h * ART_DETAIL - choice.fine.height) / 2), choice.fine).setName(choice.name);
      if (choice.coarse) this.root.add(new PixelImage(this, cell.x + Math.floor((cell.w - choice.coarse.width) / 2), cell.y + Math.floor((cell.h - choice.coarse.height) / 2), choice.coarse).setName(choice.name));
      // the word under the picture, so the choice is read without the pointer over it
      this.label(0, cell.y + cell.h + 2, choice.word, C.white).setName(`${choice.name}:word`).centerAt(cell.x + cell.w / 2);
      const light = (over: boolean) => { rest.setVisible(!over); lit.setVisible(over); };
      const press = { x: cell.x - Math.ceil((Math.max(cell.w, words[i]!) - cell.w) / 2), w: Math.max(cell.w, words[i]!) };
      this.button({ ...rectCentre({ ...cell, ...press, h: cell.h + WANDERER_WORD_ROWS }), label: choice.word, tooltip: '', picture: createBitmap(press.w, cell.h + WANDERER_WORD_ROWS), onHover: light, onClick: () => { if (answered()) choice.pick(); } });
    });
    return panel;
  }

  /** Not now: the ask closes, and the wanderer stays for another press. */
  private closeWanderer(): void {
    this.wandererTimer?.remove();
    this.wandererTimer = null;
    if (this.wandererLine?.ask === 'help') this.helpPutOff.add(this.wandererLine.id);
    this.wandererLine = null;
    if (this.sys.isActive()) this.redraw();
  }

  /** Play it (ft_1_37.AC7): the piano on the wanderer's piece, one pass in Wait mode with the staff, heard back in this scene. */
  playForWanderer(id: string, piece: string): boolean {
    const screen = SCENE_SCREENS[this.sceneData.id]?.scene;
    if (!screen || this.wandererLine?.id !== id || this.wandererLine.ask !== 'piece') return false;
    startScene(this, 'practice', { chartId: piece, checkup: { since: new Date().toISOString(), wanderer: { id, scene: screen } } });
    return true;
  }

  /** A wanderer says `text` over its head: an ask until it is answered, any other line for its reading time or until the next press. */
  private sayWanderer(id: string, text: string, ask: 'help' | 'piece' | null): void {
    this.wandererTimer?.remove();
    this.wandererTimer = null;
    this.wandererLine = { id, text, ask };
    this.wandererSpeaksUntil = this.time.now + readingMs(text);
    if (ask) { this.wandererAskedAt = this.time.now; return; }
    // the line runs out without drawing the scene again, so an open backpack (the keepsake just given) stays open
    this.wandererTimer = this.time.delayedCall(readingMs(text), () => {
      this.wandererTimer = null;
      this.wandererLine = null;
      this.wandererLineImage?.destroy();
      this.wandererLineImage = null;
    });
  }

  /**
   * A press on a wanderer (ft_1_37.AC6, AC7): it asks for its piece over its head, with the board to answer it
   * (`wandererBoard`). One unwell today asks for help with that first (ft_1_73), and after Not now for the rest, turn about. One that gave its keepsake today, or has no piece to ask for, says what it waits for or that it is done (`wandererIdle`).
   */
  pressWanderer(id: string): boolean {
    const ask = this.castNow.wanderers[id];
    if (!ask || !this.world || this.overScene.length > 0 || this.scripted) return false;
    const { pieces } = contextOf(this);
    if (this.wandererLine?.ask) return false;
    this.castOpen = false;
    const own = this.unwell?.id === id ? wandererWords(WANDERER_RULES, id, this.unwell.ailment.picture) : undefined;
    if (own && !this.helpPutOff.delete(id)) this.sayWanderer(id, t((this.unwell!.pleasure ? own.pleasure : own.ask) as StringKey), 'help');
    else {
      const kept = keptToday(this.world, id, this.todayString());
      if (kept || ask.piece === undefined) {
        const { key, left, tune } = wandererIdle(WANDERER_RULES, id, { kept, learned: this.learnedNow, said: this.waitSaid.has(id), hummed: this.hummedBy(id) });
        if (left !== undefined) this.waitSaid.add(id);
        if (tune !== undefined) this.tuneSaid.add(id);
        this.sayWanderer(id, t(key as StringKey, { ...(left === undefined ? {} : { left }), ...(tune === undefined ? {} : { tune }) }), null);
      } else {
        const title = (piece: PieceId | undefined) => { const chart = piece && pieces.find(piece)?.chart; return chart ? pieceTitle(chart) : undefined; };
        // a piece the game no longer has is not spoken of
        const last = playedFor(this.world, id, this.todayString()), played = title(last);
        const asks = wandererAsks(ask.piece, played === undefined ? undefined : last).map((key) => t(key, { piece: title(ask.piece) ?? ask.piece!, last: played ?? '' }));
        // one page is said: with long titles the plain ask
        this.sayWanderer(id, asks.find((text) => spokenPages(text).length === 1) ?? asks.at(-1)!, 'piece');
      }
    }
    this.redraw();
    return true;
  }

  /**
   * The teacher's helper as a note left behind here today (ft_1_55, d354): on the scene's first place, never a character and never in the room. A press
   * shows its ask as symbols on a dark plate with the board Play it / Not now (the wanderer's board).
   */
  private helperFigure(origin: { x: number; y: number }, at: Rect): void {
    const today = this.today?.helper;
    const place = wandererPlace(this.sceneData);
    if (!today || today.scene !== this.sceneData.id || !place) return;
    // a note left behind, not a character: it lies beside the scene's first place, smaller and nearer to it where the place is far off
    const near = place.scale ?? 1, scale = near < 1 ? 1 : 2;
    const x = Math.round((origin.x + place.x) / ART_DETAIL - 40 * near) - Math.floor((NOTE.width * scale) / 2);
    const y = Math.round((origin.y + place.y) / ART_DETAIL) - NOTE.height * scale;
    this.root.add(new PixelImage(this, x, y, NOTE).setOrigin(0, 0).setScale(scale).setName('helperNote'));
    // a far note is still as easy to press as a near one
    const more = NOTE.width * (2 - scale) / 2, box: Rect = { x: x - more, y: y - more, w: NOTE.width * scale + 2 * more, h: NOTE.height * scale + 2 * more };
    this.button({ ...rectCentre(box), label: t('helper.label'), picture: createBitmap(box.w, box.h), onClick: () => this.pressHelper() });
    if (!this.helperAsking) return;
    // what the student finds, the bars to play on a small staff, then the hand and the ticks to earn (d312, ft_1_55.AC16)
    const helper = today.helper;
    const plate = 96;
    this.root.add(this.add.rectangle(at.x + at.w / 2, at.y + 4 + plate / 2, Math.min(at.w - 8, 300), plate, 0x000000, 0.82).setName('helperPlate'));
    const found = this.label(0, at.y + 8, t(helper.id.length % 2 === 0 ? 'helper.noteSill' : 'helper.noteStep'), C.white, { maxWidth: Math.floor(at.w - 80) }).setName('helperFound');
    found.centerAt(at.x + at.w / 2);
    const chart = contextOf(this).pieces.find(helper.piece)?.chart;
    if (chart) {
      const { scale } = this.px;
      const width = Math.min(at.w - 24, 280);
      const rect = { x: Math.round(this.root.x + (at.x + (at.w - width) / 2) * scale), y: Math.round(this.root.y + (at.y + 30) * scale), w: Math.round(width * scale), h: Math.round(44 * scale) };
      const staff = rectStaff(this, snippetChart(chart, { from: helper.from, to: helper.to, ...(helper.hand === undefined ? {} : { hand: helper.hand }) }), rect);
      this.own(staff.view);
      staff.view.showPage(0, false);
    }
    const hand = helper.hand === undefined ? '' : helper.hand === 'left' ? 'L  ' : 'R  ';
    const ticks = this.label(0, at.y + 80, `${hand}${helperTicks(helper.clean, helper.plays)}`, C.white).setName('helperAsk');
    ticks.centerAt(at.x + at.w / 2);
    this.root.bringToTop(found);
    this.root.bringToTop(ticks);
    // the choice lies under the plate
    this.wandererBoard({ ...at, y: at.y + plate + 8, h: Math.max(60, at.h - plate - 8) }, () => this.playForHelper(), { close: () => this.closeHelper() });
  }

  /** A press on the helper: its ask opens (ft_1_55.AC6); a press while it is open does nothing. */
  pressHelper(): boolean {
    if (!this.today?.helper || this.today.helper.scene !== this.sceneData.id || this.overScene.length > 0 || this.scripted || this.helperAsking) return false;
    this.castOpen = false;
    this.helperAsking = true;
    this.wandererAskedAt = this.time.now;
    this.redraw();
    return true;
  }

  private closeHelper(): void {
    this.helperAsking = false;
    if (this.sys.isActive()) this.redraw();
  }

  /** Play it: the piano on the helper's bars, back to this scene when the plays are made or on Back (ft_1_55.AC7). */
  playForHelper(): boolean {
    const screen = SCENE_SCREENS[this.sceneData.id]?.scene;
    const helper = this.today?.helper?.helper;
    if (!screen || !helper || !this.helperAsking) return false;
    const ask = { from: helper.from, to: helper.to, ...(helper.hand === undefined ? {} : { hand: helper.hand }) };
    startScene(this, 'practice', { chartId: helper.piece, section: { first: helper.from - 1, last: helper.to - 1 }, helper: { id: helper.id, ask, plays: helper.plays, clean: helper.clean, scene: screen } });
    return true;
  }

  /** Where everybody is now and how, for the tests. */
  stanceOf(id: string): Stance | null {
    return this.stanceNow(id, true);
  }

  /** How somebody at rest holds itself now, for the tests. */
  poseOf(id: string): ActorState {
    return this.poseNow(id);
  }

  /** The helper standing here and whether its ask is open, for the tests. */
  get helperHere(): { here: boolean; asking: boolean } {
    return { here: this.today?.helper?.scene === this.sceneData.id, asking: this.helperAsking };
  }

  /** The wanderers here today, the line one says and whether it waits for an answer, for the tests and the demo. */
  get wanderersHere(): { ids: string[]; saying: string | null; asking: boolean } {
    return {
      asking: Boolean(this.wandererLine?.ask),
      ids: Object.entries(this.castNow.wanderers).filter(([, w]) => w.scene === this.sceneData.id).map(([id]) => id),
      saying: this.wandererLine?.text ?? null,
    };
  }

  /**
   * A met character's piece the student has learned bar by bar is taught (ft_1_32.AC15): kept with the character and saved,
   * so its talk goes on as after a teaching. Nothing with learning off.
   */
  private keepLearnedTaught(): void {
    const { flags, pieces, profiles } = contextOf(this);
    if (!flags.learn || !this.world) return;
    const learned = (piece: string): boolean => {
      const chart = pieces.find(piece)?.chart;
      return chart !== undefined && pieceLearned(chart, profiles.learnProgressOf(piece), profiles.learnSettings);
    };
    // each character's own pieces, then the teacher's pick in their place (ft_1_37.AC4) once the cast is read
    const own = learnedTaught(this.world, CHARACTERS.values(), learned, this.todayString());
    const { curriculum } = this;
    const next = curriculum ? learnedTaught(own, [...CHARACTERS.values()].map((def) => castCharacter(def, curriculum)), learned, this.todayString()) : own;
    if (next === this.world) return;
    this.world = next;
    if (this.worldSaves) void this.watchSave(`world:${profiles.profile.id}`, profiles.saveWorld(profiles.profile.id, next));
  }

  /** The student's items, in the backpack in the top right corner (ft_1_21.AC15, ft_1_20, d282). */
  protected override backpackItems(): ToolbarItem[] {
    // the phrase book first, once it holds a pair (ft_1_22.AC13) or a tune somebody taught (AC18)
    const book: ToolbarItem[] = hasPhrases(this, this.world)
      ? [{ label: t('book.name'), icon: phraseBookPicture(), fineIcon: true, tooltip: t('book.name'), onClick: () => this.openPhraseBook() }]
      : [];
    const tools = storyBegun(seesAllOfKeri(this)) ? toolsCarried(contextOf(this).profiles.progress.skills) : [];
    return [...book, ...tools, ...tunePages(contextOf(this).profiles.profile.rounds), ...backpackOf(this.world)];
  }

  /** The save read half a second after the student arrived draws the place again: a backpack opened before that stays open. */
  protected override keepsBackpack(): boolean {
    return !(this.overScene.length > 0 || this.wandererLine?.ask || this.helperAsking || this.offer?.landed || this.whatNow);
  }

  /** The items in the band now, by id: for the tests and the self-playing demo. */
  get bandInventory(): string[] {
    return keptEntries(this.world).map(({ item }) => item.id);
  }

  /**
   * The conversation's `teach` outcome (ft_1_22.AC3): the character teaches `piece` over the scene, on the staff,
   * three tries; a heard phrase is kept with the character in the world (`teachAfter`). False when the piece is not in
   * the game (a draft in a build).
   */
  private openTeach(def: CharacterDef, head: { x: number; y: number }, piece: PieceId): boolean {
    const context = contextOf(this);
    const chart = context.pieces.find(piece)?.chart;
    if (!chart || !this.talkLayer) return false;
    // the character teaches its piece bar by bar (ft_1_32.AC15): learning opens, and leaving it comes back here, where a
    // learned piece is kept as taught. With learning off (`?learn=0`, the self-playing demo) the three tries stay
    const screen = SCENE_SCREENS[this.sceneData.id]?.scene;
    if (context.flags.learn && screen) {
      startScene(this, 'practice', { chartId: piece, learn: true, teacher: { scene: screen, character: def.id } });
      return true;
    }
    const player = context.profiles.profile.id;
    context.placeSounds?.setPlaying(true);
    this.teach = TeachView.open(this, this.talkLayer, {
      chart,
      character: def,
      level: teachLevelOf(def, piece),
      place: { area: this.lineArea(), head },
      devices: { piano: context.audio.piano, clock: context.audio.clock, keyboard: context.keyboard },
      staff: (c) => exchangeStaff(this, c, this.staffFrame, undefined, false).view,
      plays: this.playsNow(def),
      ...(this.cornerDoor ? { door: this.cornerDoor } : {}),
    }, {
      playing: (on) => this.figures.get(def.id)?.(on ? 'talk' : 'idle'),
      ended: (state) => {
        this.teach = null;
        context.placeSounds?.setPlaying(false);
        this.talkLayer?.destroy();
        this.talkLayer = null;
        if (state.outcome === undefined || !this.world || context.profiles.profile.id !== player) return;
        const next = this.worldSaves ? teachAfter(this.world, def.id, state, this.todayString()) : this.world;
        if (next !== this.world) {
          this.world = next;
          void this.watchSave(`world:${player}`, context.profiles.saveWorld(player, next));
        }
        this.askWhatNow(def, null, () => this.openTeach(def, head, piece));
      },
    });
    return true;
  }

  /**
   * The questions an exchange with `visitor` asks today (ft_1_21.AC24): the sure pairs in the student's book (their learned
   * pieces' pairs, ft_1_22.AC11, and their taught ones'), drawn by the seeded picker; null while there are too few. A concept
   * character mixes in the pairs made so far at the student's level on its ladder (ft_1_52 rule 2).
   */
  private exchangeQuestions(visitor: string): AskedExchange | null {
    const context = contextOf(this);
    const { profiles } = context;
    const learning = profiles.profile.learning ?? {};
    const { pairs, book } = this.studentPairs();
    // a piece last learned with one hand is answered with that hand (program-concepts section 8, choice 11)
    const handOf = (piece: string) => learnedHand(learning[piece]);
    // a pair whose answer leaves that hand nothing to play is not asked (ft_1_21.AC26)
    const askable = pairs.filter((p) => book.some((b) => b.pair === p.pair.id) && answerable(p.chart, p.pair, handOf(p.pair.piece)));
    // the week's piece (program-concepts section 8, choice 3): the piece in hand, else the assigned piece due soonest, else
    // the last learned or practised
    const lastPlayed = Object.entries(learning).filter(([, k]) => k.lastDay).sort(([, a], [, b]) => (a.lastDay ?? '').localeCompare(b.lastDay ?? '')).at(-1)?.[0];
    const week = weekPiece({ inHand: profiles.profile.inHand, due: this.pieceDue, today: this.todayString(), ...(lastPlayed ? { lastPlayed } : {}) });
    // the piece in hand's wrong notes (ft_1_67): a pair whose answer holds them is asked first (ft_1_52 rule 10)
    const spots = week === undefined ? undefined : learning[week]?.spots;
    const mistakes = new Map(spots ? askable.filter((p) => p.pair.piece === week).map((p) => [p.pair.id, notesMistakes(p.chart, turnCharts(p.chart, p.pair, handOf(p.pair.piece)), spots)]) : []);
    const from = { askable: askable.map((p) => p.pair), mistakes, ...(week ? { weekPiece: week } : {}) };
    const concept = this.conceptAsk(visitor);
    const asked = concept
      ? conceptQuestions({ ...concept, ...from, made: this.madeQuestions.source })
      : pickQuestions({ ...from, rules: EXCHANGE_RULES, seed: this.exchangeSeed(visitor) })?.map((id) => ({ kind: 'book' as const, id }));
    if (!asked) return null;
    const byId = new Map(askable.map((p) => [p.pair.id, p]));
    const questions = asked.map((q): ExchangeQuestion => {
      if (q.kind === 'made') return { pair: q.made.id, turn: turnCharts(signed(q.made.chart, profiles.learnSettings), q.made.pair), made: q.next ? 'next' : 'level' };
      const { chart, pair } = byId.get(q.id)!;
      return { pair: q.id, turn: turnCharts(chart, pair, handOf(pair.piece)) };
    });
    const first = questions.find((q) => !q.made) ?? questions[0]!;
    const movePairs = askable.map(({ pair, chart }): MovePair => ({ pair, chart, hand: handOf(pair.piece) }));
    return { questions, movePairs, piece: first.turn.piece, heardOn: new Map(book.map((b) => [b.pair, b.heardOn])), ...(concept ? { concept, made: madeLevelsOf(asked), warmUpBook: askable.map(({ pair, chart }) => { const hand = handOf(pair.piece); return { pair, chart, ...(hand ? { hand } : {}) }; }) } : {}) };
  }

  /** The whole song `def` teaches, once the student has learned it (ft_1_36.AC19); every part of it, also one the student switched off for playing; null without one, or with a teacher's pick in its tunes' place. */
  private wholeSongOf(def: CharacterDef, world: WorldState): Chart | null {
    const { profiles, songs } = contextOf(this);
    const id = Object.values((CHARACTERS.get(def.id) ?? def).phrases).flatMap((tunes) => tunes ?? []).find((tune) => songIdOfChart(tune) !== null);
    if (id === undefined || castTeachPiece(this.curriculum ?? undefined, def.id, id) !== id || !this.teachable(def, { withPartsOff: true }).includes(id)) return null;
    const chart = songs.everyPartChart(id);
    return chart && (world.met[def.id]?.taught.includes(id) === true || pieceLearned(chart, profiles.learnProgressOf(id), profiles.learnSettings)) ? chart : null;
  }

  /** What `def`'s whole song asks (ft_1_36.AC19): its phrases in order, then once more with the parts swapped. */
  private songAsked(def: CharacterDef): AskedExchange | null {
    const chart = this.world && this.wholeSongOf(def, this.world);
    const questions = chart ? songQuestions(chart, learnedHand(contextOf(this).profiles.profile.learning?.[chart.id])) : [];
    return chart && questions.length > 0 ? { questions, movePairs: [], piece: chart.id, heardOn: new Map(), song: true } : null;
  }

  /** The pairs of the pieces the student knows, and which of them the phrase book holds. */
  private studentPairs(): StudentBook {
    return studentPairs(this, this.world);
  }

  /** The seed of today's exchange with `visitor`: the same questions for the same player and day (ft_1_21.AC24). */
  private exchangeSeed(visitor: string): string {
    return `${contextOf(this).profiles.profile.id}|${visitor}|${this.todayString()}`;
  }

  /** What `visitor` asks made questions for, when it carries a concept and its form is on for the player (ft_1_52 rules 1, 7). */
  private conceptAsk(visitor: string): MadeAsk | null {
    const { profiles } = contextOf(this);
    const concept = CONCEPTS.get(visitor);
    const asks = concept && conceptClimbs(concept, GENERATOR_LADDERS, profiles.ladderLevels);
    if (!concept || !asks || !conceptFormOn(profiles.learnSettings.conceptExchange)) return null;
    const who = CHARACTERS.get(visitor), voice = who?.voice, colour = who ? colourToday(who, this.todayString(), profiles.profile.id) : 0;
    return { concept, ...(voice ? { voice: { id: voice, share: VOICE_RULES.share, ...(colour ? { colour } : {}) } } : {}), ...asks, rules: EXCHANGE_RULES, seed: this.exchangeSeed(visitor), levels: companyOf(profiles.ladderLevels) };
  }

  /** The day's warm-up with a concept character (ft_1_52 rule 4); none after today's first answered exchange, or while Kiur shows the exchange. */
  private warmUpWith(visitor: string, asked: AskedExchange, show: boolean): ExchangeWarmUp | null {
    const { profiles } = contextOf(this);
    if (!asked.concept || !asked.warmUpBook || show || CONCEPT_RULES.warmUp < 1) return null;
    if (!warmUpDue({ exchanges: profiles.profile.exchanges ?? [], visitor, today: this.todayString(), dayOf: (iso) => dayString(new Date(iso)) })) return null;
    const { concept, levels = {}, seed } = asked.concept;
    return warmUpAsked({ kind: concept.change.kind, book: asked.warmUpBook, seed, levels: { ladders: laddersOf(concept, GENERATOR_LADDERS), of: levels, content: gateContent() } });
  }

  /** The page's made questions; a piece written by hand is never copied. */
  private get madeQuestions() {
    const { pieces } = contextOf(this);
    return madeQuestionsHere(() => pieces.handWrittenCharts());
  }

  /** Starts making the questions of the concept characters standing here, off the main loop, so none waits for them later (ft_1_52 rule 2). */
  private prepareMade(): void {
    for (const visitor of this.characterSpots.keys()) {
      const ask = this.conceptAsk(visitor);
      if (ask && this.exchangeQuestions(visitor)) this.madeQuestions.prepare(madeRequests(ask));
    }
  }

  /** The phrase book opened from the backpack (ft_1_22.AC13), over the scene. */
  openPhraseBook(at = 0): boolean {
    const place = SCENE_SCREENS[this.sceneData.id]?.scene;
    if (this.book || this.talk || this.teach || this.exchange || this.scripted || this.panning || !hasPhrases(this, this.world)) return false;
    this.closeMenu();
    this.talkLayer ??= this.overlayLayer();
    const door = this.cornerDoor;
    this.book = phraseBookOver(this, this.talkLayer, {
      world: this.world, at,
      // under the top bar's buttons, so the door and the backpack stay seen
      area: this.underCorner(door),
      big: (chart) => exchangeStaff(this, chart, this.staffFrame, undefined, false),
      place: { area: { w: this.px.width, h: this.mainRows } },
      ...(door ? { door } : {}),
      from: place,
      ended: () => {
        this.book = null;
        this.talkLayer?.destroy();
        this.talkLayer = null;
      },
    });
    return true;
  }

  /** The phrase book open now, for the tests. */
  get bookState(): PhraseBookView['view'] | null {
    return this.book?.view ?? null;
  }

  /** The pair the student plays from the book now, for the tests and the self-playing demo. */
  get bookPhrase(): Chart | null {
    return this.book?.phrase ?? null;
  }

  /** The tests: a pair of the open book pressed. */
  openBookPair(pair: string): void {
    this.book?.open(pair);
  }

  /**
   * The conversation's `exchange` outcome (ft_1_21.AC26): the exchange of question and answer over the scene, on the staff;
   * its result kept in the world (pairs heard and mine, the rung of the visitor's ladder) and the profile (record, XP). False
   * when there are too few pairs to ask.
   */
  private openExchange(def: CharacterDef, head: { x: number; y: number }, song = false): boolean {
    const context = contextOf(this);
    const asked = song ? this.songAsked(def) : this.exchangeQuestions(def.id);
    if (!asked || !this.talkLayer) return false;
    const player = context.profiles.profile.id;
    const show = this.world ? showWanted(this.world) : false;
    const warmUp = this.warmUpWith(def.id, asked, show);
    let startedMs = performance.now();
    // kept once: a lost one as its result comes up, any other as it closes
    let kept = false;
    const keep = (state: ExchangeState) => {
      if (kept) return;
      kept = true;
      this.keeping = this.keepExchange(def, state, asked, player, Math.round(performance.now() - startedMs));
    };
    const rules = song ? songRules(asked.questions.length) : EXCHANGE_RULES;
    const { move } = def, seed = this.exchangeSeed(def.id);
    context.placeSounds?.setPlaying(true);
    this.exchange = ExchangeView.open(this, this.talkLayer, {
      visitor: def.id,
      seed,
      questions: asked.questions,
      // as needy as the teacher set it (ft_1_37.AC8)
      rules: this.curriculum ? exchangeRulesFor(rules, castSettingOf(this.curriculum, def.id, DEFAULT_PRESENCE_RULES).neediness) : rules,
      place: { area: this.lineArea(), head },
      devices: { piano: context.audio.piano, clock: context.audio.clock, keyboard: context.keyboard, naming: context.profiles.noteNaming, light: (showWait) => new ExerciseLight(this, { showWait, teaching: { character: def.id, piece: asked.piece } }) },
      // the staff under the strip that holds the level and the tally
      staff: (c, level) => exchangeStaff(this, c, this.staffFrame, level),
      plays: this.playsNow(def),
      ...(this.cornerDoor ? { door: this.cornerDoor } : {}),
      ...(asked.concept ? { concept: this.conceptShown(asked.concept) } : {}),
      // a lost one ends by itself as a won one does: the board after it asks for another (ft_1_22.AC24)
      once: true,
      // Kiur shows the exchange the first time (ft_1_21.AC27)
      show,
      ...(warmUp ? { warmUp } : {}),
      // the character's own move after a clean answer (ft_1_21.AC37)
      ...(move && rules.moves >= 1 ? { move: {
        shown: this.world?.flags.includes(moveFlag(move)) ?? true,
        turnOf: (id: string) => {
          const pair = asked.movePairs.find((p) => p.pair.id === id);
          return pair ? moveTurn(move, pair, asked.movePairs, seed) : null;
        },
      } } : {}),
      answers: (charts) => answerStaves(this, charts, this.staffFrame),
    }, {
      playing: (on) => this.figures.get(def.id)?.(on ? 'talk' : 'idle'),
      shown: (shownMove) => {
        if (!this.world || !this.worldSaves) return;
        this.world = markShown(this.world, shownMove && moveFlag(shownMove));
        void this.watchSave(`world:${player}`, context.profiles.saveWorld(player, this.world));
      },
      // every answer is practice of its piece's bars: evidence, recall credit and the problem notes read from the log (AC29)
      answered: (events, turn) => {
        if (context.profiles.profile.id !== player) return;
        void context.profiles.recordBarPlays(answerBarPlays(events, turn, new Date().toISOString()));
        this.clearAnswered(events, turn);
      },
      // the warm-up's echo pays its notes as a lesson's do (ft_1_52 rule 4)
      warmedUp: (events, turn, firstTry) => {
        if (context.profiles.profile.id !== player) return;
        void context.profiles.recordBarPlays(answerBarPlays(events, turn, new Date().toISOString()));
        if (firstTry > 0) void context.profiles.addTrainerXp('repertoire', firstTry);
        // its XP is its own, so the exchange's time begins after it (core_24)
        startedMs = performance.now();
      },
      lost: keep,
      ended: (state) => {
        this.exchange = null;
        context.placeSounds?.setPlaying(false);
        this.talkLayer?.destroy();
        this.talkLayer = null;
        keep(state);
        if (state.done !== 'left') this.askWhatNow(def, { right: state.student, of: song ? asked.questions.length : rules.tokensToWin }, () => this.openExchange(def, head, song), { concept: asked.concept !== undefined });
      },
    });
    return true;
  }

  /** The song of the last word (ft_1_85), made while the character talks: when its talk can come to one. */
  private songMaker: { readonly ask: SongRequest; readonly seed: string; readonly song: MadeInSteps<Song> } | null = null;
  private prepareSong(conversation: Conversation, def: CharacterDef): void {
    this.songMaker?.song.stop();
    this.songMaker = null;
    const asked = Object.values(conversation.nodes).flatMap((node) => node.effects ?? []).find((e) => 'lastWord' in e);
    if (!asked) return;
    // one who asks in a voice of its own sings in its moves (ft_1_70), another in those of the tunes it hums
    const voice = SCENE_VOICES.find((v) => v.character === def.id)?.tunes;
    const moves = (def.voice === undefined ? undefined : SHIPPED_VOICES.get(def.voice)?.moves) ?? (voice === undefined ? null : movesOf(voice));
    if (!moves) return;
    const { profiles } = contextOf(this);
    // another song every time; the round log keeps the seed
    const seed = `${def.id}|${new Date().toISOString()}`;
    const left = leftHand(GENERATOR_LADDERS, profiles.ladderLevels).alone && leftsTurn(profiles.profile.rounds ?? []);
    const ask = songRequest(GENERATOR_LADDERS, profiles.ladderLevels, moves, LAST_WORD_RULES.lines, Random.derive(seed, 'ask'), { left, ...(asked.lastWord === 'calls' ? { calls: callsOf(BIRD_CALLS) } : {}) });
    this.songMaker = { ask, seed, song: new MadeInSteps(this, songInSteps(ask, Random.derive(seed, 'song'))) };
  }

  /** The conversation's `lastWord` outcome (ft_1_85): the character and the student sing a song by turns; what was played is kept in the round log and pays. */
  private openLastWord(def: CharacterDef, head: { x: number; y: number }): boolean {
    const { songMaker: maker, talkLayer } = this;
    if (!maker || !talkLayer) return false;
    const context = contextOf(this), { profiles } = context, player = profiles.profile.id;
    const step = stepAfter(profiles.profile.rounds ?? []), own = ownsTurn(profiles.profile.rounds ?? []), startedMs = performance.now(), door = this.cornerDoor;
    context.placeSounds?.setPlaying(true);
    this.exchange = LastWordView.open(this, talkLayer, {
      ask: maker.ask, song: maker.song.made(), step, seed: maker.seed, own,
      area: this.underCorner(door),
      place: { area: this.lineArea(), head },
      devices: { piano: context.audio.piano, clock: context.audio.clock, keyboard: context.keyboard, naming: profiles.noteNaming },
      staves: (charts, rects) => levelStaves(this, charts, rects),
      ...(door ? { door } : {}),
    }, {
      playing: (on) => this.figures.get(def.id)?.(on ? 'talk' : 'idle'),
      ended: ({ finds, firstTry, left }) => {
        this.exchange = null;
        context.placeSounds?.setPlaying(false);
        this.talkLayer?.destroy();
        this.talkLayer = null;
        if (profiles.profile.id === player && finds.length > 0) this.keeping = this.keepGame(def, roundOf(step, finds, left), askedSong(maker.seed, maker.ask, own), firstTry, startedMs);
        if (left) return;
        const { right, of } = roundOf(step, finds, left);
        // another song every time, made while the board stands
        this.askWhatNow(def, { right, of }, () => this.openLastWord(def, head), { prepare: () => {
          const conversation = CONVERSATIONS.get(def.conversation);
          if (conversation) this.prepareSong(conversation, def);
        } });
      },
    });
    return true;
  }

  /** The tunes of the boat round (ft_1_86), and of the ember and the halves (ft_1_87, ft_1_88), made while the character talks: those its talk can come to. */
  private roundMaker: { readonly seed: string; readonly boat: BoatAsk; readonly circle: readonly CharacterId[]; readonly round: MadeInSteps<RoundTune> | null; readonly ember: MadeInSteps<RoundTune> | null } | null = null;
  private stopRoundMaker(): void {
    this.roundMaker?.round?.stop();
    this.roundMaker?.ember?.stop();
  }

  private prepareRound(conversation: Conversation, def: CharacterDef): void {
    this.stopRoundMaker();
    this.roundMaker = null;
    const starts = (game: 'boatRound' | 'ember' | 'halves') => Object.values(conversation.nodes).some((node) => node.effects?.some((e) => game in e));
    const rounds = starts('boatRound'), ember = starts('ember'), halves = starts('halves');
    if (!rounds && !ember && !halves) return;
    const seed = `${def.id}|${new Date().toISOString()}`;
    // settled now, for who stands by may walk on while they talk
    const boat = this.boatAsk(def), apart = boat.step.hands !== undefined;
    if (rounds && boat.third) void contextOf(this).audio.musicians.load(boat.third.instrument);
    const circle = ember ? circleOf(def.id, this.fireside.map((f) => f.def.id), (id) => MUSICIANS.has(id)) : [def.id];
    for (const id of ember || halves ? circle : []) {
      const musician = MUSICIANS.get(id);
      if (musician) void contextOf(this).audio.musicians.load(musician.instrument);
    }
    const ask = (hands: Parameters<typeof tuneRequest>[2]) => tuneRequest(GENERATOR_LADDERS, contextOf(this).profiles.ladderLevels, hands);
    const lower = (ember && this.emberAsk().left) || (halves && this.halvesAsk().hands !== undefined);
    const round = rounds ? new MadeInSteps(this, tuneInSteps(ask({ lower: apart, apart }), Random.derive(seed, 'round'))) : null;
    this.roundMaker = { seed, boat, circle, round, ember: ember || halves ? new MadeInSteps(this, emberTuneInSteps(ask({ lower }), Random.derive(seed, 'ember'), ember && this.emberAsk().step.shared), round ?? undefined) : null };
  }

  /** The step of the boat round with `def` now, and in the one for three who joins in: the first musician of those here and well. */
  private boatAsk(def: CharacterDef): BoatAsk {
    const { profiles } = contextOf(this);
    const [third] = this.fireside.flatMap(({ def: { id } }) => { const musician = MUSICIANS.get(id); return musician && id !== def.id ? [{ id, instrument: musician.instrument }] : []; });
    const step = boatStepAfter(profiles.profile.rounds ?? [], { bothHands: leftHand(GENERATOR_LADDERS, profiles.ladderLevels).together, third: third !== undefined });
    return step.third && third ? { step, third } : { step };
  }

  /** The conversation's `boatRound` outcome (ft_1_86): both play one page, one of them a phrase behind; what was played is kept in the round log and pays. */
  private openBoatRound(def: CharacterDef, head: { x: number; y: number }, kind: RoundKind): boolean {
    const { roundMaker: maker } = this, { profiles } = contextOf(this);
    if (!maker?.round) return false;
    const { boat, round } = maker, { step } = boat;
    const sung = sungNext(profiles.profile.rounds ?? [], sungPages(roundsJson), step, GENERATOR_LADDERS, profiles.ladderLevels, kind);
    return sung ? this.playBoatRound(def, head, { tune: sung, ...boat }, sungAsked(sung)) : this.playBoatRound(def, head, { tune: round.made(), ...boat }, maker.seed);
  }

  private playBoatRound(def: CharacterDef, head: { x: number; y: number }, { third, ...game }: { readonly tune: RoundPage } & BoatAsk, seed: string): boolean {
    const context = contextOf(this), { profiles } = context, player = profiles.profile.id;
    const startedMs = performance.now(), door = this.cornerDoor;
    context.placeSounds?.setPlaying(true);
    this.exchange = BoatRoundView.open(this, (this.talkLayer ??= this.overlayLayer()), {
      ...game,
      area: this.underCorner(door),
      place: { area: this.lineArea(), head },
      devices: { piano: context.audio.piano, clock: context.audio.clock, keyboard: context.keyboard, metronome: context.audio.metronome, naming: profiles.noteNaming },
      page: (chart, rect, barsALine) => this.pageStaff(chart, rect, barsALine),
      ...(door ? { door } : {}),
      ...(third ? { third: this.thirdVoice(third) } : {}),
    }, {
      playing: (on) => this.figures.get(def.id)?.(on ? 'talk' : 'idle'),
      ended: ({ round, firstTry }) => {
        this.exchange = null;
        context.placeSounds?.setPlaying(false);
        this.talkLayer?.destroy();
        this.talkLayer = null;
        if (profiles.profile.id === player && (round.of > 0 || firstTry > 0)) this.keeping = this.keepGame(def, round, seed, firstTry, startedMs);
        if (!round.left) this.askWhatNow(def, round, () => this.playBoatRound(def, head, { ...game, ...(third ? { third } : {}) }, seed));
      },
    });
    return true;
  }

  /** How `id` joins the boat round: on its instrument, by its nature, its face over its boat. */
  private thirdVoice({ id, instrument }: NonNullable<BoatAsk['third']>): ThirdVoice {
    return {
      instrument, touch: touchOf(this, id, this.lookNow()), musicians: contextOf(this).audio.musicians,
      face: (side) => this.faceOf(id, side),
      playing: (on) => this.figures.get(id)?.(on ? 'talk' : 'idle'),
    };
  }

  /** The ember's step now, and whether its later rounds are the left hand's: not in the first game, which has enough that is new. */
  private emberAsk(): { step: EmberStep; left: boolean } {
    const { profiles } = contextOf(this), step = emberStepAfter(profiles.profile.rounds ?? [], tuneRequest(GENERATOR_LADDERS, profiles.ladderLevels).eighths);
    return { step, left: step !== EMBER_STEPS[0] && leftHand(GENERATOR_LADDERS, profiles.ladderLevels).alone };
  }

  /** The step of the next tune in two halves (ft_1_88). */
  private halvesAsk(): HalvesStep {
    const { profiles } = contextOf(this);
    return halvesStepAfter(profiles.profile.rounds ?? [], leftHand(GENERATOR_LADDERS, profiles.ladderLevels).byTurns);
  }

  /** The fire's `ember` outcome (ft_1_87): a tune goes round it, a bar at a time. */
  private openEmber(def: CharacterDef, head: { x: number; y: number }): boolean {
    const { roundMaker: maker } = this;
    if (!maker?.ember) return false;
    const { circle } = maker, { step, left } = this.emberAsk();
    return this.openTurns(def, head, emberGame(maker.ember.made(), step, circle.length, left), circle, maker.seed);
  }

  /** The conversation's `halves` outcome (ft_1_88): the half `def` knows, or, with the other's half carried here, both; the log keeps the tune itself, for the other to go on with. */
  private openHalves(def: CharacterDef, head: { x: number; y: number }): boolean {
    const held = heldHalf(contextOf(this).profiles.profile.rounds ?? []);
    if (held && held.by !== def.id) return this.openTurns(def, head, twoHalvesGame(held.tune, held.step), [def.id], held.text);
    const tune = held?.tune ?? this.roundMaker?.ember?.made();
    // a half just learned: it says whose the other one is
    const learned = (round: Score) => { if (this.free) void this.openTalk(def, head, `${def.id}-half`, round); };
    return tune !== undefined && this.openTurns(def, head, firstHalfGame(tune, held?.step ?? this.halvesAsk()), [def.id], tuneText(tune), learned);
  }

  /** The face of `id` in a square of `side` fine pixels; null: no art. */
  private faceOf(id: CharacterId, side: number): RgbaArt | null {
    const actor = actorOf(id);
    return actor ? actorFace(actor, side) : null;
  }

  /** How `id` plays in a game: on their instrument, by their nature; null: they have none. */
  private playerOf(id: CharacterId): Player | null {
    const musician = MUSICIANS.get(id);
    return musician ? { instrument: musician.instrument, touch: touchOf(this, id, this.lookNow()) } : null;
  }

  /** A game of rounds in time with `def` and who else plays; what was played is kept in the round log, with what it `asked`, and pays. A counted one leads to what is `next`; else it is asked what comes now. */
  private openTurns(def: CharacterDef, head: { x: number; y: number }, game: TurnGame, others: readonly CharacterId[], asked: string, next?: (round: Score) => void): boolean {
    const context = contextOf(this), { profiles } = context, player = profiles.profile.id;
    const startedMs = performance.now(), door = this.cornerDoor;
    context.placeSounds?.setPlaying(true);
    this.exchange = TurnsView.open(this, (this.talkLayer ??= this.overlayLayer()), {
      game, players: others.map((id) => this.playerOf(id)), musicians: context.audio.musicians, face: (who, side) => this.faceOf(others[who]!, side),
      area: this.underCorner(door),
      place: { area: this.lineArea(), head },
      devices: { piano: context.audio.piano, clock: context.audio.clock, keyboard: context.keyboard, metronome: context.audio.metronome, naming: profiles.noteNaming },
      page: (chart, rect) => this.pageStaff(chart, rect),
      ...(door ? { door } : {}),
    }, {
      playing: (who) => others.forEach((id, i) => this.figures.get(id)?.(i === who ? 'talk' : 'idle')),
      ended: ({ round, firstTry }) => {
        this.exchange = null;
        context.placeSounds?.setPlaying(false);
        this.talkLayer?.destroy();
        this.talkLayer = null;
        if (profiles.profile.id === player && (round.of > 0 || firstTry > 0)) this.keeping = this.keepGame(def, round, asked, firstTry, startedMs);
        if (!this.sys.isActive() || isLeaving(this)) return;
        if (round.counted && next) next(round);
        else if (!round.left) this.askWhatNow(def, round, () => this.openTurns(def, head, game, others, asked, next));
      },
    });
    return true;
  }

  /** The conversation's `trade` outcome (ft_1_93): four bars the character's, four the student's, over the tune it plays in the band; `form`, as what wins it for the band (ft_1_83 rule 1). */
  private openTrade(def: CharacterDef, head: { x: number; y: number }, form = false): boolean {
    const musician = MUSICIANS.get(def.id), context = contextOf(this), { profiles, audio, pieces } = context;
    const chart = musician && pieces.find(musicianPart(musician, 'tune'))?.chart, song = chart ? tradeSong(chart) : null;
    if (!musician || !song) return false;
    const door = this.cornerDoor, player = profiles.profile.id;
    context.placeSounds?.setPlaying(true);
    audio.band.setVolume(bandGain(profiles.backings));
    this.exchange = TradeView.open(this, (this.talkLayer ??= this.overlayLayer()), {
      song, seed: `${def.id}|${new Date().toISOString()}`,
      phrases: phraseContent(profiles.ladderLevels, song.track.meter, canSolo(song.track) ? loadCells(soloCellsJson) : []),
      ...(form ? { form } : {}),
      instrument: musician.instrument, touch: touchOf(this, def.id, this.lookNow()), audio,
      area: this.underCorner(door),
      place: { area: this.lineArea(), head },
      devices: { piano: audio.piano, clock: audio.clock, keyboard: context.keyboard, metronome: audio.metronome, naming: profiles.noteNaming },
      page: (page, rect) => this.pageStaff(page, rect),
      line: (line, rect) => {
        const layout = answerLineLayout(line, { viewport: { width: rect.w, height: rect.h }, ...staffSpaceLimits(this.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming, chordRoom: true, unnamed: true });
        return { view: new StaffView(this, layout, undefined, { noteNames: false, fingers: false }, { x: rect.x, y: rect.y }), layout };
      },
      ...(door ? { door } : {}),
    }, {
      playing: (on) => this.figures.get(def.id)?.(on ? 'talk' : 'idle'),
      ended: (held, over) => {
        this.exchange = null;
        context.placeSounds?.setPlaying(false);
        this.talkLayer?.destroy();
        this.talkLayer = null;
        if (held === null) {
          if (over) this.askWhatNow(def, null, () => this.openTrade(def, head, form));
          return;
        }
        if (!this.world || profiles.profile.id !== player) return;
        this.tellAsked(def.id, held ? askedRound(this.world, def.id, this.todayString()) : this.world);
      },
    });
    return true;
  }

  /** The main area, for the staves over its lower half. */
  private get staffFrame(): SceneFrame {
    return { top: this.mainTop, rows: this.mainRows, scale: this.px.scale };
  }

  /** A round of what `id` asks over the scene is over, `next` the world after it, the same where it did not count: kept, and `id` says how it went. */
  private tellAsked(id: CharacterId, next: WorldState, after: After = true): void {
    this.eveningOver = next === this.world ? 'apart' : askedRounds(next, id) < PERSUADE_RULES.rounds ? 'more' : null;
    this.keepWorld(next);
    void this.talkTo(id, after);
  }

  /** A whole page in its rectangle, four bars a line or as many as said. */
  private pageStaff(chart: Chart, rect: Rect, barsPerLine = 4): ExchangeStaff {
    const { profiles } = contextOf(this);
    const layout = layoutStaff(chart, { viewport: { width: rect.w, height: rect.h }, ...staffSpaceLimits(this.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming, barsPerLine, unnamed: true });
    return { view: new StaffView(this, layout, undefined, { noteNames: false, fingers: false }, { x: rect.x, y: rect.y }), layout, area: rect };
  }

  /** A note right at the first key pays as in a lesson (AX-3 provisional), a game left early too (AX-1.1). */
  private async keepGame(def: CharacterDef, round: ReturnType<typeof roundOf>, asked: string, firstTry: number, startedMs: number): Promise<void> {
    const { profiles } = contextOf(this), ms = Math.round(performance.now() - startedMs);
    if (firstTry > 0) await profiles.addTrainerXp('reading', firstTry);
    await this.watchSave(round.kind, profiles.logRound({ ...round, asked, by: def.id, ms, ...(firstTry > 0 ? { xp: firstTry } : {}) }));
  }

  /** The Notes spots of its piece that an answer played right are cleared, as a Notes run clears them (ft_1_52 rule 10); a made pair's piece has none. */
  private clearAnswered(events: readonly JudgeEvent[], turn: TurnCharts): void {
    const { profiles, pieces, songs } = contextOf(this);
    const progress = profiles.profile.learning?.[turn.piece];
    const chart = songs.everyPartChart(turn.piece) ?? pieces.find(turn.piece)?.chart;
    if (!progress?.spots || !chart) return;
    const left = spotsAfterAnswer(chart, turn, progress.spots, events);
    if (left.length < progress.spots.length) void this.watchSave(`learn:${turn.piece}`, profiles.saveLearnProgress(turn.piece, withSpots(progress, left)));
  }

  /** The concept as its exchange shows it (ft_1_52 rule 8). */
  private conceptShown({ concept, climbs }: MadeAsk): ExchangeConcept {
    const { profiles } = contextOf(this);
    return {
      ladder: concept.ladder,
      level: () => conceptClimbs(concept, GENERATOR_LADDERS, profiles.ladderLevels)?.level ?? 0,
      dots: () => conceptDots(concept, GENERATOR_LADDERS, profiles.ladderLevels, climbs),
    };
  }

  /** A finished or left exchange is kept (ft_1_21.AC28): its pairs in the world, a won rung, the record and XP in the profile. */
  private async keepExchange(def: CharacterDef, state: ExchangeState, asked: AskedExchange, player: string, ms: number): Promise<void> {
    const { profiles } = contextOf(this);
    if (profiles.profile.id !== player) return;
    const at = new Date().toISOString();
    // every exchange is kept, a left one too, even before its first answer: the trial reads it (ft_1_21.AC36); a left one
    // keeps its XP as a lesson's notes do (AX-1)
    const record = exchangeRecord(state, at, asked.made);
    if (record) await profiles.completeExchange({ ...record, ms, turns: record.turns.map((turn) => ({ ...turn })) });
    if (state.turns.length === 0 || !this.world || !this.worldSaves) return;
    const before = this.world;
    // a concept character gives the rung of the level it asked at (ft_1_52 rule 5); a whole song its first prize, glowing when
    // every token was the student's (`AX-3 provisional:` no prize of its own, ft_1_36.AC19)
    const prize = asked.concept && record ? conceptPrize(record, asked.concept.level, def.prizes?.length ?? 0)
      : { rung: 1, glow: asked.song === true && state.student === asked.questions.length };
    const made = new Set(asked.questions.filter((q) => q.made || asked.song).map((q) => q.pair));
    this.world = exchangeAfter(this.world, { character: def.id, state, item: prize ? prizeFor(def, prize.rung) : undefined, glow: prize?.glow === true, made, day: this.todayString(), heardOn: (pair) => asked.heardOn.get(pair) });
    if ((this.world.items.length !== before.items.length || this.world.glowing !== before.glowing) && this.sys.isActive()) this.redraw();
    await this.watchSave(`world:${player}`, profiles.saveWorld(player, this.world));
    // a level may have risen: the next exchange asks at it
    if (this.sys.isActive()) this.prepareMade();
  }

  /** Whether the generator still makes a question, for the tests. */
  get makingQuestions(): boolean {
    return this.madeQuestions.making;
  }

  /** The exchange open now, for the tests and the self-playing demo. */
  get exchangeState(): ExchangeView['view'] | null {
    return this.exchange instanceof ExchangeView ? this.exchange.view : null;
  }

  /** The answer the student plays now in the exchange, for the self-playing demo; null in the visitor's turn. */
  get exchangePhrase(): Chart | null {
    return this.exchange?.studentPhrase ?? null;
  }

  /** The last word open now, for the tests and the self-playing demo. */
  get lastWordState(): LastWordView['view'] | null {
    return this.exchange instanceof LastWordView ? this.exchange.view : null;
  }

  /** The boat round open now, for the tests and the self-playing demo. */
  get boatRoundState(): BoatRoundView['view'] | null {
    return this.exchange instanceof BoatRoundView ? this.exchange.view : null;
  }

  /** The bars traded now, for the tests. */
  get tradeState(): TradeView['view'] | null {
    return this.exchange instanceof TradeView ? this.exchange.view : null;
  }

  /** The game of rounds open now (the ember, the two halves), for the tests and the self-playing demo. */
  get turnsState(): TurnsView['view'] | null {
    return this.exchange instanceof TurnsView ? this.exchange.view : null;
  }

  /** The teaching open now, for the tests and the self-playing demo. */
  get teachState(): TeachView['view'] | null {
    return this.teach?.view ?? null;
  }

  /** The tests and the demo: the character's phrase ends now. */
  endPhrase(): void {
    this.teach?.endPhrase();
    this.exchange?.endPhrase();
  }

  /** The conversation open now, for the tests and the self-playing demo. */
  get talkState(): TalkView['state'] {
    return this.talk?.state ?? null;
  }

  /** The self-playing demo: a press in the talk, or the end of an exchange. */
  pressTalk(): void {
    if (this.talk) this.talk.press();
    else if (this.exchange) this.exchange.press();
    else this.teach?.press();
  }

  /** The self-playing demo: picks the choice that leads to the exchange, the teaching or a game; false when none is shown. */
  choose(outcome: 'teach' | 'exchange' | 'lastWord' | 'boatRound' | 'ember' | 'halves' | 'trade'): boolean {
    const index = this.talk?.choiceTo(outcome) ?? -1;
    if (index < 0) return false;
    this.talk!.choose(index);
    return true;
  }

  /** The phrase the student plays now in the teaching, for the self-playing demo; null in the character's turn. */
  get teachPhrase(): Chart | null {
    return this.teach?.studentPhrase ?? null;
  }

  /** Meets character `id` here as if it was pressed; `after`: it speaks of what was just played (`openTalk`). */
  talkTo(id: string, after: After = false): Promise<boolean> {
    const def = CHARACTERS.get(id);
    const head = this.characterSpots.get(id);
    if (!def || !head) return Promise.resolve(false);
    return this.openTalk(def, head(), def.conversation, after);
  }
}

/** One picture of a board over the scene, on the fine grid or the game's own, and the word under it. */
interface BoardChoice { readonly word: string; readonly name: string; readonly fine?: Bitmap | RgbaArt; readonly coarse?: Bitmap; readonly pick: () => unknown }

/** How a game went. */
interface Score { readonly right: number; readonly of: number }

/** If a talk is about what was just played, and how that went where it was counted; false, it is a talk of its own. */
type After = boolean | Score;

/** What is asked after a game: with whom it was, how it went, what it gave, and how it is played once more. */
interface WhatNow { readonly def: CharacterDef; readonly result: Score | null; readonly gave: Gained; readonly learned: Learned | null; readonly again: (() => boolean) | null }

/** What a boat round asks, and in the step for three who joins in. */
interface BoatAsk { readonly step: BoatStep; readonly third?: { readonly id: CharacterId; readonly instrument: VoiceInstrument } }

/** Who asks for its rounds today, and with what; `pleasure`, its steps are all known, so it is well and asks for the pleasure of it (ft_1_73.AC11). */
interface Unwell { readonly id: CharacterId; readonly ailment: Ailment; readonly pleasure: boolean }

/** What an exchange asks: its questions, the piece it counts for, the book's heard days, and the concept asked for when the visitor carries one. */
interface AskedExchange {
  /** Every pair of the book that may be asked, for the character's move. */
  readonly movePairs: readonly MovePair[];
  readonly questions: ExchangeQuestion[];
  readonly piece: string;
  readonly heardOn: Map<string, string>;
  readonly concept?: MadeAsk;
  /** The made questions by their pair, with the ladder and level each was made at. */
  readonly made?: ReadonlyMap<string, MadeAt>;
  /** The character's whole song (ft_1_36.AC19): its turns are the song's phrases in order, no pairs of the phrase book. */
  readonly song?: boolean;
  /** The pairs a concept character's warm-up is drawn from. */
  readonly warmUpBook?: readonly WarmUpBook[];
}

/** A scene an exit can lead to: one of the adventure scenes the game registers. */
function isAdventureScene(id: string): id is KeriScreen {
  return id in SCENE_SCREENS;
}

/** Where actor `id` stands in the view's back-to-front order; one off the stage sorts first (it is hidden). */
function order(view: ScriptView, id: string): number {
  return view.actors.findIndex((a) => a.id === id);
}

/** An actor with no art yet (d137): a box of its size, outlined, on the fine grid. */
function boxOf(def: ActorDef): Bitmap {
  const { w, h } = def.size;
  const box = createBitmap(w, h);
  for (let x = 0; x < w; x++) { box.pixels[x] = C.gold; box.pixels[(h - 1) * w + x] = C.gold; }
  for (let y = 0; y < h; y++) { box.pixels[y * w] = C.gold; box.pixels[y * w + w - 1] = C.gold; }
  return box;
}

/** How far in from the picture's edge an exit's arrow stands, in art pixels. */
const EXIT_ARROW_MARGIN = 3;
/** How long every way's arrow shows as a visit opens, before only hover, focus or touch shows it (AX-3 provisional). */
const EXIT_HINT_MS = 3000;

/** A scene file's area (fine pixels) as a box on the screen's art pixels, the picture drawn at `origin`. */
function areaBox(origin: { x: number; y: number }, area: Rect): Rect {
  return { x: (origin.x + area.x) / ART_DETAIL, y: (origin.y + area.y) / ART_DETAIL, w: area.w / ART_DETAIL, h: area.h / ART_DETAIL };
}
