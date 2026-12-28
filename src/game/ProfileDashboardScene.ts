import { bandMembers } from '../core/band/persuade';
import { printedNumbers } from '../core/chart';
import { playsSongs } from '../core/young/youngPlayer';
import { conceptRowsLayout } from '../core/layout/conceptRows';
import { ART_DETAIL } from '../core/layout/frame';
import { FOCUS_LAYOUT, type FocusLayout } from '../core/layout/focus';
import { MARK } from '../core/text/marks';
import { strings, t, type StringKey as TextKey } from '../core/text/strings';
import { ROOM_OBJECTS, roomPlan, type RoomObject } from '../core/layout/room';
import { rectCentre, rectRight, type Rect } from '../core/layout/rect';
import { windowButton } from '../core/layout/roomWindow';
import { PixelBar, PixelButton, PixelImage, PixelText, type RgbaArt } from './ui/pixel/PixelObjects';
import { studentFace } from './ui/pixel/studentArt';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { panelBitmap } from './ui/pixel/frames';
import { C, PALETTE } from './ui/pixel/palette';
import { CAP_HEIGHT, LINE_HEIGHT, drawnText, measure, wrap } from './ui/pixel/font';
import { BAR_BUTTON_HEIGHT } from './ui/pixel/playBars';
import { RoomPictureScene, type LivingKiur } from './room/RoomPictureScene';
import type { PerchId } from '../core/room/kiurPerches';
import { keepRoom, roomLeft, type RoomErrands, type RoomShown } from './room/roomShown';
import { playerStats } from '../core/progression/playerStats';
import { SKILL_AXES } from '../core/progression/skillChart';
import { skillOfLadder, type Skill } from '../core/progression/skillLevels';
import { StaffView } from './ui/staff/StaffView';
import { layoutInRect } from '../core/layout/staffSettings';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { levelAhead, levelExample, type LevelExample } from '../core/piece/levelExample';
import type { LadderRow } from '../core/concepts';
import { LEVEL_LADDERS } from './profile/ladders';
import { ListenAlong } from './practice/ListenAlong';
import { ladderDots, symbolBitmap } from './ui/pixel/skillArt';
import type { CornerSymbol } from './ui/pixel/cornerArt';
import type { PianoPlay, PianoTarget } from './ui/piano/PianoNavigator';
import { heldAgain } from './ui/pixel/heldPress';
import { pressPlace, type ToolbarItem } from './ui/pixel/PixelScene';
import { backpackOf, tunePages } from './adventure/backpack';
import type { PhraseBookView } from './adventure/phraseBookView';
import { hasPhrases, phraseBookOver } from './adventure/studentPhrases';
import { phraseBookPicture } from './ui/pixel/phraseBookArt';
import { createBitmap, recolor, type Bitmap } from './ui/pixel/bitmap';
import { contextOf } from './context';
import { exampleSpeedItem } from './exampleSpeed';
import { tunePieces } from './pieceList';
import { isLeaving, startScene } from './scenes';
import { kiurComes } from '../core/recall/shoulder';
import type { RecallCard } from '../core/recall/cards';
import { feedsAxis } from '../core/knowledge/skills';
import { KNOWLEDGE_RULES } from './lessonContent';
import { STAND_GAP, STAND_ROW, WORDED_GAP, standPanel, wordedPanel } from '../core/layout/standPanel';
import { learnedHand } from '../core/learn/progress';
import { pieceLearned } from '../core/learn/route';
import { gameBlock } from '../core/errands/block';
import { deliverList, lineSaid, openListOf, prizeGiven, takeoverList, takeoverWaiting, tickErrand, untickErrand, type Carrier, type ErrandBook, type ErrandList, type ErrandStep, type Step } from '../core/errands/errands';
import { printedSpan } from '../core/errands/printedBars';
import { goalReached, snippetFits, snippetGoalMark, snippetPractice, type Snippet, type SnippetProgress } from '../core/errands/snippet';
import { DOOR_CARRIERS, byPhone, phoneCall, phoneRings, ringNotes, ringingSeconds, type RingPattern } from '../core/errands/phoneRing';
import { askToCashIn, carrierCall, errandPiece, errandsInBackpack, errandVerdict, type CarrierCall } from '../core/errands/visit';
import { errandCues } from '../core/sound/effects';
import { boardNotices, boardOn, studentBoard, type StudentBoard } from '../core/errands/board';
import { applySchedules, dueSchedules, repeatId, todayOf } from '../core/errands/schedules';
import { clipToWidth } from '../core/text/clip';
import { clockFace, dayMark, deskCloseUpPicture, repeatTile } from './ui/pixel/deskArt';
import { DESK_BOARD, deskBoardLayout, NOTICES, type DeskBoardLayout } from '../core/layout/deskBoard';
import { weekWanted, withWeek } from '../core/errands/week';
import { waitingAsks, withPieceChoices } from '../core/errands/lessons';
import { practiceMinutesOn, weekOf } from '../core/progression/practiceTime';
import { ERRAND_PICTURES, greyed, playBox, ringed, snippetPicture, tickBox, type ErrandId, type TickState } from './ui/pixel/errandArt';
import { boxPress, deskTable, rowKey, type DeskErrand, type DeskRow } from '../core/errands/deskTable';
import { rankBadge } from './ui/pixel/rankArt';
import { notebookSheet, PAGE_FROM } from './ui/pixel/notebookArt';
import { wandererPlay } from '../core/island/castToday';
import { lineSpot } from '../core/layout/talk';
import { readingMs } from '../core/scene/scriptRunner';
import { spokenLine, spokenPages, talkColour } from './ui/pixel/talkArt';
import { ICONS } from './ui/pixel/iconArt';
import { SHEET, boardTaskIcon, carrierLabel, clockPicture, delivererHead, errandCoinPicture, foldMark, goalPlate, prizeLabel, SHAKE, shakeOffset, stepDots, tickState, tokenPicture, withHome } from './room/errandsArt';
import { callDeliverer, clockOf, lapseLists, offersFor, treatOf } from '../core/errands/offers';
import { DEFAULT_BOARD_RINGS, claimTask, tasksFor, unseenTasks, type BoardTask } from '../core/errands/whiteboard';
import { telephoneCall, type TelephoneCall } from '../core/curriculum/phoneCall';
import { assignedReminder } from '../core/island/kiur';
import { nodeName } from './road/nodeName';
import { learnBook, takeTurns } from './ui/pixel/standArt';
import { bookOnTop } from './bookStanding';
import { tunePile, tunesPicture } from './ui/pixel/tuneSheets';
import { tunesWait } from '../core/placing';
import { KIUR_PERCHED } from './ui/pixel/kiur/kiurFrames';
import { feederScene, standChoicesFor } from './room/standChoices';
import { BRASS_PALETTE, PLATE_MARGIN, brassCorners, brassPlate } from './ui/pixel/paint/brass';
import { paintedOnce } from './ui/pixel/paintedOnce';
import { motionAllowed } from './motion';
import { idleLongEnough } from '../core/visit/islandVisit';
import { SCENE_SCREENS, sceneKinds, visitable, visitNext } from './visit/islandVisit';
import { helperToday } from '../core/plans/helper';
import type { WorldState } from '../core/island/worldState';
import { answerBarPlays } from '../core/exchange/exchangePlay';
import { trainerQuestions, trainerRules } from '../core/exchange/trainer';
import type { BarSpan } from '../core/phrases';
import { ACTORS, CHARACTERS, WANDERER_RULES } from './adventure/scenesData';
import { characterKnown } from '../core/character/character';
import { postcard } from './room/postcard';
import { lineText } from './adventure/sceneScript';
import { ExchangeView } from './adventure/exchangeView';
import { goesOnBy, goOnByKey } from './adventure/goOnByKey';
import { ExerciseLight } from './young/ExerciseLight';
import { answerStaves, bandStaff, exchangeStaff } from './adventure/sceneStaff';
import type { Curriculum } from '../core/curriculum/curriculum';
import { sightToday } from '../core/sight/assigned';
import { localDay } from '../core/sight/log';
import { DEFAULT_EVALUATION_RULES } from '../core/curriculum/evaluate';
import type { PieceStatus } from '../core/curriculum/play';
import { EMPTY_PRACTICE_LOG, type PracticeLog } from '../core/progression';
import { DEFAULT_KIUR_RULES } from '../core/island/kiur';
import { DEFAULT_PRESENCE_RULES } from '../core/island/presenceRules';
import { checkupPlay, holdCheckup, remindsIn, roomTalk } from '../core/island/roomTalk';
import type { TeacherLine } from '../core/island/teacher';
import { landingDue, teacherToday } from '../core/island/teacherToday';
import type { KiurLine } from '../core/island/kiur';
import type { DayString } from '../core/contracts';
import { pieceTitle } from '../core/text/pieceTitle';
import { dayString } from '../io/teacher/teacherDesk';
import { parentText } from '../core/text/parentText';
import { itemsWithPrizes, loadRoad, prizesEarnedBy, roadMap, roadOffer, type RoadData } from './road/roadData';
import { nextRoad, type PlayerRoad } from '../core/plans/playerRoad';
import { openRoadNode, openSuggested } from './road/openNode';
import { SharpImage } from './ui/sharp/SharpImage';
import { polygon, pt } from './ui/sharp/shapes';
import { fullAccess } from './fullAccess';
import { teacherStatuses } from './teacher/teacherStatuses';
import { pieceChoices, playerWeek, settlePhoneAsks, type PhoneLessonsDeps } from './teacher/phoneLessons';
import { askedOn, askedToday, remindedOn, roomVisit, toldOfOn } from './room/kiurDay';
import { charactersAvailable, whoToMeet } from '../core/island/available';
import { placeKey } from '../core/island/presenceRules';
import type { CastToday } from '../core/island/castToday';
import { castHere, startOuting } from './visit/castHere';
import { RoomTalkView, type RoomLine } from './room/roomTalkView';
import { afterRoom, introDue, introFlags, lessonBars, roomSteps, stepRuns, type RoomSpot, type RoomStage, type RoomStep } from '../core/intro/intro';
import type { HelpTopic } from '../core/help/topics';
import { INTRO } from './intro/introContent';
import { beatQuarters, sliceChart, type Chart } from '../core/chart';
import { openOverlay } from './scenes';
import { ROOM_MAP, stagesAhead, TUCKED, tuckedLayout, tuckedPin, type TuckedLayout } from '../core/layout/pieceMap';
import { onTable } from '../core/layout/table';
import { gatesOf, LAYER_NAME, pressGate } from './pieceMap/pieceInHand';
import { readExercise, type RoomExercise } from './pieceMap/exercise';
import { handLeft, readHand, type HeldPiece } from './pieceMap/hand';
import { LEARN_LAYERS } from '../core/learn/pieceMap';
import { spotStageOf } from '../core/learn/spots';
import { PAPER } from './ui/sharp/pieceMapShapes';
import { INKS } from './ui/lettering/lettering';
import type { StageOnMap } from './ui/pixel/paint/mapPaper';
import { BRASS_NOTE, paintBrassNote } from './ui/pixel/paint/brassNote';
import { paintPushpin, pushpinPalette } from './ui/pixel/paint/pushpin';
import { totemPalette } from './ui/pixel/paint/totem';


/** What the room is opened with: the teacher's check-up just played (ft_1_27.AC2), its piece and when it began. */
export interface RoomData {
  checkup?: { piece: string; since: string };
  /** The piece picked for Kiur the trainer (ft_1_21.AC14): his questions about it open in the room. */
  kiurAsks?: string;
  /** The first-run intro goes on at this stage (ft_1_31): back from one of its plays, or from the map; `skip`: Esc there skipped it. */
  intro?: RoomStage | 'skip';
  /** Back from the play the carrier of errands from home asked for (ft_Y_17.AC3): the list, the piece and when the play began. */
  errand?: { list: string; piece: string; since: string };
  /** Back from a tune of the phrase book (ft_1_22.AC20): the pages it lay open at. */
  book?: number;
}

/** How often the room reads the errand book while it is open (ft_Y_17; AX-3 provisional). */
const ERRANDS_POLL_MS = 5000;
/** How long a box of the desk's table waits for the second press that ticks it (ft_Y_17.AC37). AX-3 provisional: 3 s, as the parent's page asks. */
const DESK_ASK_MS = 3000;
/** Rows under the pictures of the carrier's board for their words. */
const CARRIER_WORD_ROWS = 11;
/** A second press this soon after the carrier's ask showed is a double tap, never an answer (d293). */
const DOUBLE_TAP_MS = 600;

/** What each object in the room opens, and its name (ft_1_08.AC6): a scene, or the stand's panel of trainers (ft_1_08.AC11). */
const OBJECTS: Record<RoomObject, { target: 'menu' | 'keriMap' | 'stand'; label: () => string }> = {
  piano: { target: 'menu', label: () => t('room.piano') },
  // the map of Keri (ft_1_18.AC4)
  door: { target: 'keriMap', label: () => t('room.door') },
  easel: { target: 'stand', label: () => t('room.stand') },
};

/**
 * The player's name written into the rank shield (ft_1_20.AC13; the name is part of the shield,
 * not a separate bubble): in fine pixels, on the shield's own grid, in the band above its chevrons. A longer name goes
 * whole on a ribbon over the shield's point (`ribbonUp` fine pixels above its foot; AX-3 provisional).
 */
/** The player's card: its width, the height of a line, its margin. */
/** The road's chart on the wall (ft_1_45): its gap right of the shield, its size, and how much smaller the road is drawn on it. */
const CARD_WIDTH = 264;
const CARD_LINE = 10;
const CARD_PAD = 6;
/** The player's card's bar toward the next level, with the room under it, and the gap between that block and the stats. */
const CARD_BAR_ROWS = 8;
const CARD_GAP = 4;
/** A skill's row on the card (ft_1_79): its height, and the room of its symbol, its name, its level and, at the right, its XP. */
const CARD_SKILL = { row: 13, symbol: 16, name: 78, number: 14, xp: 54, bar: 7 } as const;
/** Under the skills, what the chosen one is made of: the height kept for the most lines, the room of a count's line, and the button that opens what trains it. */
const CARD_DETAIL_HEIGHT = 45;
const CARD_COUNT_WIDTH = 150;
const CARD_TRAIN = { width: 26, height: 16 } as const;
/** The concept ladders' rows in the detail (d361, `conceptRowsLayout`): a line's height, the gap between two rows of a line, the room of a branch's mark and of the number after it. */
const CARD_ROW = 11;
const CARD_ROW_GAP = 5;
const CARD_MARK_WIDTH = 19;
const CARD_NUMBER_WIDTH = 12;
/** The sheet of a ladder's next level (ft_0_10.AC19): the height of the line over it. */
const CARD_NEXT_HEAD = 18;
/** The ink of the notes the student knows already on it, so the new ones stand out with no colour of right or wrong (d384). */
const NOTE_KNOWN = 0x9a9aa6;
/** The player's face on the card: the room it stands in and the gap to the name, in cells, and how much of the head shows, in fine pixels. */
const CARD_FACE = { w: 29, gap: 4, rows: 52 } as const;
const CLOSE = { width: 26, height: 12 } as const;
/** The rows Kiur's board grows by for the words under its two pictures. */
const KIUR_WORD_ROWS = 13;
/** The room a board's scroll keeps round its choices for its rolls, in cells: over the top, under the foot, at each side. */
const SCROLL_ROOM = { top: 2, foot: 3, side: 2 } as const;
/** How far the brass corners of the choice under the pointer stand out round its picture, in fine pixels. */
const MARK_OUT = 4;
/** The question behind the corner Back: its least width and its height, and an answer's width (art pixels). */
const LEAVE = { width: 120, height: 44, answer: 40 } as const;
/** The intro's skip button: room round its word, and its distance from the screen's corner. */
const INTRO_SKIP = { pad: 10, margin: 4 } as const;

/**
 * The player's room (ft_1_07, the profile screen; a real room since ft_1_08, the warden's living room on Keri since
 * ft_1_18): the name, level and XP of the active player, Settings and Quit (Back, to the player list) are on the toolbar
 * above it (d088); under the band alone (ft_1_20.AC13) the name is written into the shield, the shield opens the
 * player's card and the note plant on the piano grows with the level's XP. The room is one painted picture (`virtual:keri-pictures`, made when the game is built) with the things
 * that move laid over it; its objects are the buttons, as clear boxes over their place in the picture: the piano (practice
 * songs, the piece menu), the door (the map of Keri) and the stand, whose panel of pictures opens every other trainer (the
 * note-name trainer ft_0_17, the ear trainer ft_1_10; ft_1_08.AC11, `room/standChoices.ts`). An object's name shows in a bubble on hover and with the keyboard
 * focus, and while the pointer is on it the object wakes into its second look (the piano's lid opens, the door swings in;
 * ft_1_20.AC15); the shield gets a contour instead (ft_1_20.AC14). The picture is a low band; the strip under it is kept free for the verb buttons and the inventory to come.
 * Placement is `core/layout/room.ts`.
 */
/** Kiur sent out through the window has this long to be back, in milliseconds: then what he brings is shown without him (ft_1_66 rule 14). */
const MEET_AT_MOST_MS = 4500;
/** A press this soon after a finger lifted is that finger's (ms). */
const TOUCH_JUST_MS = 500;
/** How far the lit gate's press reaches round its mark on the room's strip, in layout cells (ft_1_62 rule 5; d293). */
const STRIP_GATE_SLOP = 2;
/** The tucked map's title in the display lettering: its x-height and the least it shrinks to, and where the frame ends inside the sheet's edge (the title keeps the terrain off from there), in flat cells. */
const TUCKED_TITLE = { xHeight: 5, least: 3.5, frame: 11 } as const;
/** How far above the screen's foot the tucked map's press ends (the ergonomics review). */
const STRIP_EDGE = 4;
/** The part of `box` on a `screen` of layout cells: the tucked map runs off the screen's side and foot. */
function onScreen(box: Rect, screen: { w: number; h: number }): Rect {
  const x = Math.max(0, box.x), y = Math.max(0, box.y);
  // a few rows short of the screen's foot, clear of a tablet's swipe from its edge
  return { x, y, w: Math.min(screen.w, box.x + box.w) - x, h: Math.min(screen.h - STRIP_EDGE, box.y + box.h) - y };
}
/** How often the telephone's ring for a new errand plays its next notes: a press stops it within this (ft_Y_17.AC18). */
const ERRAND_RING_STEP_MS = 100;

/** The whiteboard's tasks each player has heard ring in this run of the game (ft_Y_17.AC40), so a task rings once. AX-3 provisional. */
const BOARD_HEARD = new Map<string, Set<string>>();
function boardHeard(player: string): Set<string> {
  let heard = BOARD_HEARD.get(player);
  if (!heard) BOARD_HEARD.set(player, (heard = new Set()));
  return heard;
}

export class ProfileDashboardScene extends RoomPictureScene {
  /** The power user's hand (ft_1_57): Kiur's exchange opens over the room, so a grade can be set before it starts. */
  protected override autoPlayHere = true;
  protected override keyboardNavigation = true;
  protected override pianoSign = true;
  /** The room's things stand in no rows: Left and Right go through them in their order across the screen (ft_Y_13). */
  protected override focusLayout: FocusLayout = FOCUS_LAYOUT.picture;

  /** The screensaver (ft_1_17.AC4): when something was last pressed, played or moved, on the scene clock. */
  private lastInput: number | null = null;
  private touched = false;
  /** The player's card is open over the room (ft_1_20.AC13): its buttons are then the only ones the keyboard reaches. */
  private cardOpen = false;
  /** The skill whose detail the player's card shows (ft_1_79). */
  private cardSkill: Skill = 'reading';
  private cardButtons: PixelButton[] = [];
  /** Of them, the skills' rows and the open skill's train button, null while nothing trains it. */
  private cardRows: readonly PixelButton[] = [];
  private cardTrain: PixelButton | null = null;
  /** The card's buttons line by line, as Up and Down go through them; none while a sheet lies on it. */
  private cardLines: PixelButton[][] = [];
  /** The concept ladder whose next level lies on the card as a sheet (ft_0_10.AC19), by id; its row's button on the card. */
  private cardLadder: string | null = null;
  private ladderButtons = new Map<string, PixelButton>();
  /** The example on the sheet, its staff, and its sound while it plays. */
  private example: { ladder: string; shown: LevelExample } | null = null;
  private exampleStaff: StaffView | null = null;
  private exampleHeard: ListenAlong | null = null;
  /** The stand's panel of trainers is open over the room (ft_1_08.AC11): its pictures are then the only buttons the keyboard reaches. */
  private standOpen = false;
  private standButtons: PixelButton[] = [];
  /** Kiur's question is open over the room (ft_1_32 rule 14): learn a song bar by bar, or answer questions about one; its two buttons are then the only ones the keyboard reaches. */
  private kiurOpen = false;
  private kiurButtons: PixelButton[] = [];
  /** The open window pressed (ft_1_66 rule 14): Kiur is on his way out and back, then the faces of who can be met lie over the room; one picked, he takes the student there. */
  private meet: 'shut' | 'sent' | 'open' | 'ride' = 'shut';
  /** Goes to the place picked, as the two are out of sight or the student will not wait. */
  private rideTo: (() => void) | null = null;
  /** The longest the student waits for him, counted anew each time he is sent. */
  private fetching: Phaser.Time.TimerEvent | null = null;
  private meetButtons: PixelButton[] = [];
  /** Who stands where now, as last read. */
  private cast: CastToday | null = null;
  /** Kiur offers his new tunes (ft_1_74 rule 7): the board with Play and Later is open. */
  private tunesOpen = false;
  private tunesButtons: PixelButton[] = [];
  /** Kiur would bring the tunes on this visit, with nothing else to say. */
  private bringsTunes = false;
  /** The corner Back asks before the player list (Change player?): its two answers are then the only buttons the keyboard reaches. */
  private leaveOpen = false;
  private leaveButtons: PixelButton[] = [];
  /** The telephone's top in art pixels of the main area, as drawn now: where its message is said. */
  private phoneTop: { x: number; y: number } | null = null;
  /** The player's curriculum, for the telephone's call (ft_1_34); null until read, or when there is none. */
  private curriculum: Curriculum | null = null;
  /** The player's world (ft_1_25); null until read. */
  private world: WorldState | null = null;
  /** False when the world could not be read: then nothing is written over it. */
  private worldSaves = false;
  /** The player's road (ft_1_45), read once a visit; null until read. */
  private road: RoadData | null = null;
  /** Counts the visits, so a world read that finishes after the room was opened again is dropped. */
  private worldVisit = 0;
  /** True once this visit wrote the player's week into the home book (ft_Y_18.AC6). */
  private weekWritten = false;
  /** True while the phone's asks are being applied, so a read meanwhile does not apply them twice (ft_Y_18.AC9). */
  private settling = false;
  /** Kiur's or the teacher's questions over the room (ft_1_21.AC14), and the layer they draw on. */
  private trainer: ExchangeView | null = null;
  /** A list that takes over being handed over (ft_Y_17.AC35), so a read meanwhile does not hand it over twice. */
  private handingOver = false;
  /** The student's phrase book open over the room (ft_1_22.AC20). */
  private book: PhraseBookView | null = null;
  /** The pages it opens at again as the student comes back from one of its tunes; null when they come from anywhere else. */
  private bookBack: number | null = null;
  /** What is played or read over the room now, one at a time: the room's own things wait meanwhile. */
  private get over(): ExchangeView | PhraseBookView | null {
    return this.trainer ?? this.book;
  }
  private trainerLayer: Phaser.GameObjects.Container | null = null;
  /** The piece picked for Kiur the trainer on the way here (`RoomData.kiurAsks`), until his questions about it open. */
  private kiurPiece: string | null = null;
  /** The check-up played just before this visit (`RoomData.checkup`); the teacher gives her verdict on it. */
  private heard: RoomData['checkup'] | null = null;
  /** The start of the last check-up handed to the room, so it is not heard again. */
  private heardSince: string | null = null;
  /** Today, the player's local day (the `now` switch sets it for tests and demos). */
  private day: DayString = '1970-01-01';
  /** The room's clock: the instant it opened (the `now` switch sets it) and when that was, so the time runs on from it. */
  private opened = { at: 0, real: 0 };
  /** Waits for the teacher's time today when she is not here yet (ft_1_26.AC9). */
  private teacherTimer: Phaser.Time.TimerEvent | null = null;
  /** This visit as Kiur counts it (ft_1_27.AC3): the game opening or a later visit, the visits before it, reminded today. */
  private moment: ReturnType<typeof roomVisit> = { occasion: 'open', visit: 0, remindedToday: false, toldHere: {} };
  /** What Kiur and the teacher say on this visit (ft_1_27.AC2, AC3), and the layer it draws on; null when nothing is said. */
  private talk: RoomTalkView | null = null;
  private talkLayer: Phaser.GameObjects.Container | null = null;
  /** The intro's skip button over the teacher's talk and questions, as drawn now. */
  private skipLayer: Phaser.GameObjects.Container | null = null;
  /** The skip button was pressed: the stage running now ends the intro instead of going on. */
  private introSkipped = false;
  /** The teacher is in the room for this piece: the talk's end opens the check-up. */
  private checkupPiece: string | null = null;
  /** The teacher stands in the doorway on this visit (from her first line to her verdict). */
  private teacherHere = false;
  /** A character stands in a scene the student can walk to (ft_1_66): the lighthouse window is open and Kiur sits on its sill, not on the bed. */
  private windowOpen = false;
  /** The errands, and the teacher in the doorway and her call, as the room last showed them, until read on this visit (`roomLeft`). */
  private errandsLeft: RoomErrands | null = null;
  private worldLeft: Pick<RoomShown, 'teacher' | 'call'> | null = null;
  /** Her head while she stands there, where her lines are said. */
  private teacherHead: { x: number; y: number } | null = null;
  /** The intro's stage to go on with on this visit (`RoomData.intro`), until the world is read; then the stage running, or null. */
  private introNext: RoomStage | 'skip' | null = null;
  private introStage: RoomStage | null = null;
  /** Kiur asks due recall cards once the talk open now is read to the end (ft_1_46). */
  private shoulderAfterTalk = false;
  /** Kiur offered the road's next step (ft_1_45 rule 5): his line read to the end opens it. */
  private offerRoad: PlayerRoad | null = null;
  private dueNow: RecallCard[] = [];
  /** What the intro's spotlight can show, as drawn now: in art pixels of the main area. */
  private spots: Partial<Record<RoomSpot, Rect>> = {};
  /** Errands from home (ft_Y_17): the book as last read (null before, or with no helper on this server) and its rev. */
  private errandBook: ErrandBook | null = null;
  private errandRev = -1;
  /** The telephone ringing for a new errand (ft_Y_17.AC18): the timer that plays it, until its rings are done or it is pressed. */
  private errandRing: Phaser.Time.TimerEvent | null = null;
  /** An errand came during an exchange: the telephone rings once it is over (ft_Y_17.AC29). */
  private ringHeld = false;
  /** The telephone rings for an open task on the whiteboard (ft_Y_17.AC40): answered or rung out, the tasks show in its bubble. */
  private boardRing = false;
  /** The telephone's press area, so the whiteboard's tasks can open in its bubble by themselves (ft_Y_17.AC40). */
  private phoneRect: Rect | null = null;
  /** The carriers that come to the door rather than calling on the telephone (ft_Y_17.AC19); a test may name its own. */
  private doorCarriers: readonly string[] = DOOR_CARRIERS;
  /** Back from the carrier's play (`RoomData.errand`), heard once the book is read; and the last one heard, so it is heard once. */
  private errandBack: RoomData['errand'] | null = null;
  private errandHeardSince: string | null = null;
  /** The line the carrier says now in the doorway, whether it is its ask (a board answers it), and its timer. */
  private carrierLine: { carrier: Carrier; text: string; ask: boolean } | null = null;
  /** The piece the carrier asks for while its ask shows. */
  private carrierPiece: string | null = null;
  private carrierTimer: Phaser.Time.TimerEvent | null = null;
  private carrierAskedAt = 0;
  private sheetOpenedAt = 0;
  /** The list sheet is open over the room (from the backpack), and its buttons. */
  private sheetOpen = false;
  /** The telephone's bubble is being opened (ft_Y_17.AC25): `bubbleOptions` gives the deliverers while it is. */
  private phoneBubbleAt: { x: number; y: number } | null = null;
  /** Draws the sheet again each second while a deliverer's list runs on its clock (ft_Y_17.AC26). */
  private clockTick: Phaser.Time.TimerEvent | null = null;
  private sheetButtons: PixelButton[] = [];
  /** The carrier's ask board's two buttons while it shows. */
  private carrierButtons: PixelButton[] = [];
  /** The cash-in ask from the backpack (ft_Y_17 step 5): what is asked, its picture and the question; null when closed. */
  private cashIn: { what: { kind: 'errand-coins' } | { kind: 'token'; list: string }; picture: Bitmap; question: string; at: number } | null = null;
  private cashInButtons: PixelButton[] = [];
  /** The desk's close-up, the student's board (ft_Y_17 step 6): what it shows while open, else null. */
  private deskBoard: StudentBoard | null = null;
  /** The task of steps opened on the desk's table, and the box that asks before it is ticked (ft_Y_17.AC37). */
  private deskExpanded: string | null = null;
  /** Whether the sheet shows a block over the screen (ft_Y_17.AC38), so it lifts once the block ends. */
  private blockShown = false;
  private deskAsking: string | null = null;
  private deskAskTimer: Phaser.Time.TimerEvent | null = null;
  /** Draws the asking box's ring as its time runs out. */
  private deskRingTimer: Phaser.Time.TimerEvent | null = null;
  private deskButtons: PixelButton[] = [];
  /** The piece in hand at the room's foot (ft_1_62 rule 5): null with none, undefined until it is read on this visit. */
  private held: HeldPiece | null | undefined = undefined;
  /** The piece suggested to play next beside the one in hand (core_26); null while there is none. */
  private suggested: Chart | null = null;
  /** The exercise suggested beside a piece being worked on (core_26 rule 9); null while there is none. */
  private exercise: RoomExercise | null = null;

  constructor() {
    super('profile');
  }

  init(data?: RoomData): void {
    // Phaser starts a scene with its last data when none is given: a check-up is heard once
    const checkup = data?.checkup ?? null;
    this.heard = checkup !== null && checkup.since !== this.heardSince ? checkup : null;
    this.kiurPiece = data?.kiurAsks ?? null;
    this.introNext = data?.intro ?? null;
    this.bookBack = data?.book ?? null;
    const errand = data?.errand ?? null;
    this.errandBack = errand !== null && errand.since !== this.errandHeardSince ? errand : null;
  }

  /** The room's corner is the door: it leaves the room for the main menu, after its question (ft_1_20 rule 3). */
  protected override cornerSymbol(): CornerSymbol {
    return 'door';
  }

  protected override back(): void {
    if (this.over) return this.over.leave();
    if (this.talk) return this.talk.leave();
    // Esc closes the list sheet, and is Not now to the carrier's ask
    if (this.sheetOpen) return this.showSheet(false);
    if (this.carrierLine?.ask) return this.closeCarrier();
    if (this.cashIn) return this.closeCashIn();
    if (this.deskBoard) return this.closeDesk();
    // between the intro's steps Esc does nothing: its spotlight and talks take it
    if (this.introStage) return;
    // Esc and Back close the player's card first
    if (this.cardLadder !== null) return this.closeNext();
    if (this.cardOpen) {
      this.showCard(false);
      return;
    }
    if (this.standOpen) {
      this.showStand(false);
      return;
    }
    if (this.kiurOpen) {
      this.showKiur(false);
      return;
    }
    if (this.meet === 'ride') return this.kiurHasLeft();
    if (this.meetOver) {
      this.showMeet('shut');
      return;
    }
    if (this.tunesOpen) {
      this.showTunes(false);
      return;
    }
    if (this.leaveOpen) return this.showLeave(false);
    // on his way to fetch them: he brings nothing
    if (this.meet === 'sent') this.meet = 'shut';
    // Esc never leaves the room: the player list is behind the corner Back and its question (`askLeave`)
  }

  /**
   * The corner Back: what is open over the room closes first, as with Esc; else it asks once whether to change the player
   * before going to the player list.
   */
  private askLeave(): void {
    // a sheet held by the parent (a list that takes over, a block) does not close: the door still asks to change the player,
    // so the player list and its management stay reachable (ft_Y_17.AC44)
    if (this.sheetOpen && this.takenOver() && !this.leaveOpen) return this.showLeave(true);
    // the list sheet, the carrier's ask, a cash-in and the desk too: the door the student knows closes what they look at
    if (this.over || this.talk || this.introStage || this.cardOpen || this.standOpen || this.kiurOpen || this.meetOver || this.tunesOpen || this.sheetOpen || this.carrierLine?.ask || this.cashIn || this.deskBoard) return this.back();
    if (!this.leaveOpen) this.showLeave(true);
  }

  /**
   * On the card the right arrow opens a skill's row and goes to the button that trains it (or stays on the row while
   * nothing does), and the left arrow goes back to that row. While Kiur carries the student off any key is there at once.
   */
  protected override screenKey(e: KeyboardEvent): boolean {
    if (this.meet === 'ride') {
      // a key still held from the choice, or pressed twice, does not cut the ride
      if (!e.repeat && this.tapSettled) this.kiurHasLeft();
      return true;
    }
    const { focusedButton } = this;
    if (!this.cardOpen || this.cardLadder !== null || !focusedButton) return false;
    // Up and Down go line by line: a skill's row is as wide as the card, so by the middles of the buttons a line would be skipped
    const line = this.cardLines.findIndex((of) => of.includes(focusedButton));
    if (line >= 0 && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      const to = this.cardLines.at((line + (e.key === 'ArrowUp' ? -1 : 1)) % this.cardLines.length)!, middle = (b: PixelButton) => b.rect.x + b.rect.width / 2;
      const away = (b: PixelButton) => Math.abs(middle(b) - middle(focusedButton));
      this.focusOn(this.cardRows.includes(focusedButton) ? to[0] : [...to].sort((a, b) => away(a) - away(b))[0]);
      return true;
    }
    if (e.key === 'ArrowLeft' && focusedButton === this.cardTrain) {
      this.focusOn(this.cardRows[SKILL_AXES.indexOf(this.cardSkill)]);
      return true;
    }
    const row = this.cardRows.indexOf(focusedButton);
    if (e.key !== 'ArrowRight' || row < 0) return false;
    const skill = SKILL_AXES[row]!;
    if (skill !== this.cardSkill) this.openSkill(skill);
    this.focusOn(this.cardTrain ?? this.cardRows[row]);
    return true;
  }

  private showLeave(open: boolean): void {
    this.leaveOpen = open;
    this.redraw();
  }

  /** Kiur's or the teacher's exchange, or a pair of the phrase book, played over the room. */
  protected override playedHere(): PianoPlay | null {
    const { trainer } = this;
    if (this.book) return this.book.listening ? {} : null;
    return trainer && { when: () => !trainer.atEnd, held: () => trainer.hold(), back: () => trainer.goOn() };
  }

  /** Between the intro's steps nothing is to be chosen (ft_1_90 rule 13). */
  protected override pianoFree(): boolean {
    return !(this.introStage && !this.talk && !this.over) && !isLeaving(this);
  }

  protected override pianoTargets(): PianoTarget[] {
    if (this.playedHere() && !this.slideIsOpen) return this.pianoWayOut();
    if (this.book) return this.book.places();
    return this.talk ? this.talk.pianoTargets() : super.pianoTargets();
  }

  /** The room's corner asks whether to change the player, which the lowest key does not. */
  protected override pianoBackIsCorner(): boolean {
    return false;
  }

  /** From the room itself there is no way back but the door's question, which has a note of its own. */
  protected override pianoHome(): boolean {
    return (this.roomFree || this.trainer !== null) && !this.menuOpen;
  }

  protected override focusables(): PixelButton[] {
    // under an exchange the corner is still the way out, ringed when its note points at it
    if (this.over) return this.slideIsOpen ? super.focusables() : [this.toolbarButtons.back, this.floatingButton].filter((b) => b !== null);
    if (this.talk) return [];
    if (this.leaveOpen) return this.leaveButtons;
    if (this.sheetOpen) return this.sheetButtons;
    if (this.carrierLine?.ask) return this.carrierButtons;
    if (this.cashIn) return this.cashInButtons;
    if (this.deskBoard) return this.deskButtons;
    if (this.cardOpen) return this.cardButtons;
    if (this.kiurOpen) return this.kiurButtons;
    if (this.meetOver) return this.meetButtons;
    if (this.tunesOpen) return this.tunesButtons;
    return this.standOpen ? this.standButtons : super.focusables();
  }

  private showCard(open: boolean): void {
    // the card and the backpack's menu never lie one over the other: opening the card closes the backpack
    if (open) this.closeMenu();
    const byKeys = this.focusedButton !== undefined;
    this.cardOpen = open;
    this.cardLadder = null;
    this.hushExample();
    this.redraw();
    if (!open) return;
    // the keyboard starts on the open skill's row, not on what lies nearest the shield
    this.focusOn(this.cardRows[SKILL_AXES.indexOf(this.cardSkill)]);
    if (!byKeys) this.hideFocus();
  }

  /** Opening the backpack closes the player's card. */
  protected override beforeBackpack(): void {
    if (this.cardOpen) this.showCard(false);
  }

  private showStand(open: boolean): void {
    this.standOpen = open;
    this.redraw();
  }

  private showKiur(open: boolean): void {
    this.kiurOpen = open;
    this.answered();
    this.redraw();
  }

  /** A press just changed what lies over the room: the second tap of a double tap presses nothing there (`PixelButton`, `tapSettled`). */
  private answered(): void {
    this.screenOpenedAt = performance.now();
  }

  private get tapSettled(): boolean {
    return performance.now() - this.screenOpenedAt >= DOUBLE_TAP_MS;
  }

  /** The faces lie over the room, or he is taking the student along. */
  private get meetOver(): boolean {
    return this.meet === 'open' || this.meet === 'ride';
  }

  private showMeet(meet: ProfileDashboardScene['meet']): void {
    // nobody known yet (a press in the room's first moment): no empty board
    this.meet = meet === 'open' && this.toMeet().length === 0 ? 'shut' : meet;
    this.answered();
    this.redraw();
  }

  /**
   * The open window is pressed (ft_1_66 rule 14): Kiur flies out and brings who can be met; pressed again while he is on his way, or
   * with reduced motion, they are shown at once.
   */
  private pressWindow(): void {
    if (this.meet === 'sent' || !motionAllowed()) return this.showMeet('open');
    this.meet = 'sent';
    this.answered();
    // a slow machine never leaves the student waiting for a bird
    const visit = this.worldVisit;
    this.fetching?.remove();
    this.fetching = this.time.delayedCall(MEET_AT_MOST_MS, () => { if (visit === this.worldVisit) this.kiurIsBack(); });
  }

  protected override get kiurSent(): boolean {
    return this.meet === 'sent';
  }

  /** Off on Kiur's back to whom the student picked; any press or key meanwhile is there at once, and so it is with reduced motion. */
  private rideOff(go: () => void): void {
    if (!motionAllowed()) return go();
    this.rideTo = go;
    this.showMeet('ride');
    const visit = this.worldVisit;
    this.time.delayedCall(MEET_AT_MOST_MS, () => { if (visit === this.worldVisit) this.kiurHasLeft(); });
  }

  protected override get kiurCarries(): boolean {
    return this.meet === 'ride';
  }

  protected override kiurHasLeft(): void {
    const go = this.rideTo;
    this.rideTo = null;
    if (go && this.sys.isActive()) go();
  }

  protected override kiurIsBack(): void {
    if (this.meet !== 'sent') return;
    // something else was opened meanwhile: that stays, and he brings nothing
    this.meet = 'shut';
    if (this.roomFree) this.time.delayedCall(0, () => { if (this.sys.isActive() && this.roomFree) this.showMeet('open'); });
  }

  private showTunes(open: boolean): void {
    this.tunesOpen = open;
    this.redraw();
  }

  /** Nothing lies open over the room and nobody plays or speaks. */
  private get roomFree(): boolean {
    return !(this.over || this.talk || this.introStage || this.cardOpen || this.standOpen || this.kiurOpen || this.meetOver || this.tunesOpen || this.leaveOpen || this.sheetOpen || this.carrierLine?.ask || this.cashIn || this.deskBoard);
  }

  /** The student's items, in the backpack in the top right corner (ft_1_21.AC15, ft_1_20, d282). */
  protected override backpackItems(): ToolbarItem[] {
    // the phrase book first, as in the places on Keri
    const book: ToolbarItem[] = !this.introStage && hasPhrases(this, this.world) ? [{ label: t('book.name'), icon: phraseBookPicture(), fineIcon: true, tooltip: t('book.name'), onClick: () => this.openPhraseBook() }] : [];
    return [...book, ...tunePages(contextOf(this).profiles.profile.rounds), ...backpackOf(this.world, this.road ? prizesEarnedBy(this.road.roads, contextOf(this).pieces, this.road.ownLessons) : undefined), ...this.errandItems()];
  }

  /** A scene object is reused on every visit: each visit to the room decides its sky again (ft_1_14 AC8). */
  override create(): void {
    this.cardOpen = false;
    this.cardLadder = null;
    this.standOpen = false;
    this.kiurOpen = false;
    this.meet = 'shut';
    this.rideTo = null;
    this.fetching = null;
    this.cast = null;
    this.tunesOpen = false;
    this.bringsTunes = false;
    this.leaveOpen = false;
    this.lastInput = null;
    this.touched = false;
    // anything the player does counts as being there: the pointer, a key, a note on the piano
    const touch = () => {
      this.touched = true;
    };
    this.input.on('pointermove', touch);
    this.input.on('pointerdown', touch);
    this.onWindowKey(touch);
    this.events.once('shutdown', contextOf(this).keyboard.onNote(touch));
    this.world = null;
    this.curriculum = null;
    this.worldSaves = false;
    this.road = null;
    this.held = undefined;
    this.suggested = null;
    this.exercise = null;
    this.trainer = null;
    this.book = null;
    this.talk = null;
    this.checkupPiece = null;
    this.teacherHere = false;
    // what is read a moment later stands as the student last saw it, so coming back from the map nothing jumps (ft_1_62.AC10)
    this.held = handLeft(contextOf(this));
    const left = roomLeft(contextOf(this).profiles.profile.id);
    this.windowOpen = left.windowOpen;
    this.errandsLeft = left.errands;
    this.worldLeft = left;
    this.teacherHead = null;
    this.introStage = null;
    this.shoulderAfterTalk = false;
    this.offerRoad = null;
    this.dueNow = [];
    this.introSkipped = false;
    this.spots = {};
    this.errandBook = null;
    this.errandRev = -1;
    this.errandRing = null;
    this.ringHeld = false;
    this.carrierLine = null;
    this.carrierTimer = null;
    this.sheetOpen = false;
    this.cashIn = null;
    this.deskBoard = null;
    this.weekWritten = false;
    this.worldVisit += 1;
    const context = contextOf(this);
    this.opened = { at: context.flags.sky.now ?? Date.now(), real: Date.now() };
    this.day = dayString(this.now());
    this.teacherTimer = null;
    this.clockTick = null;
    this.moment = roomVisit(context.profiles.profile.id, this.day);
    startOuting();
    void this.readWorld(this.worldVisit);
    void this.readMap(this.worldVisit);
    // errands from home: read now and every few seconds while the room is open (ft_Y_17)
    const errandVisit = this.worldVisit;
    void this.readErrands(errandVisit);
    this.time.addEvent({ delay: ERRANDS_POLL_MS, loop: true, callback: () => {
      void this.readErrands(errandVisit);
      // the desk's clock keeps the time while its close-up is open (ft_Y_17.AC31)
      const board = this.deskBoard;
      if (board && todayOf(new Date(contextOf(this).flags.sky.now ?? Date.now())).minute !== board.clock.minute) void this.openDesk();
    } });
    // while an exchange plays, or Kiur or the teacher speaks, the keys are theirs, ahead of the room's keyboard navigation
    this.onWindowKey((e) => {
      // under an overlay the keys are the overlay's
      // nor while the bar of a number is open
      if (this.sys.isPaused() || this.slideIsOpen) return;
      if (!this.over?.key(e) && !this.talk?.key(e) && !(this.focusedButton === undefined && goesOnBy(e, this.trainer))) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    });
    goOnByKey(this, () => this.trainer);
    // an exchange still playing when the room closes is silenced and not kept
    this.events.once('shutdown', () => {
      if (this.over) contextOf(this).placeSounds?.setPlaying(false);
      this.hushExample();
      this.over?.stop();
      this.trainer = null;
      this.book = null;
    });
    super.create();
  }

  override update(time: number): void {
    super.update(time);
    const { trainer } = this;
    // the speed of what is played over the room (ft_1_20.AC34)
    this.floatSlide(trainer ? () => exampleSpeedItem(this, () => trainer.playAnew()) : null);
    const sounding = this.exampleHeard?.changed();
    if (sounding) this.exampleStaff?.setCursor(sounding);
    // while Kiur or the teacher asks or speaks, or the phrase book is open, the room is not left alone
    if (this.over || this.talk || this.exampleHeard) this.touched = true;
    // left alone long enough, the room goes visiting the island's open scenes by itself (ft_1_17.AC4); never in the
    // self-playing demo, never with reduced motion
    if (this.touched || this.lastInput === null) this.lastInput = time;
    this.touched = false;
    if (!idleLongEnough(this.lastInput, time) || !motionAllowed() || contextOf(this).flags.autoplay) return;
    // with no scene open yet the room stays, and waits the whole time again
    this.lastInput = time;
    visitNext(this, null);
  }

  protected override clear(): void {
    this.exampleStaff = null;
    this.over?.clear();
    this.trainerLayer?.destroy();
    this.trainerLayer = null;
    this.talk?.clear();
    this.talkLayer?.destroy();
    this.talkLayer = null;
    this.skipLayer?.destroy();
    this.skipLayer = null;
  }

  protected draw(): void {
    this.sky();
    const plan = roomPlan();
    const shown = this.shownNow();
    keepRoom(contextOf(this).profiles.profile.id, shown);
    const room = this.paintRoom(shown, this.introStage !== null);
    if (!room) return;
    const { at } = room;

    // the objects, in this order for the keyboard and the tests: piano, door, stand. Each is a clear box over its place in the picture
    // the corner Back asks before the player list; Esc stays in the room (`back`)
    this.backWith(() => this.askLeave());
    const box = (r: Rect): Rect => ({ x: at.x + r.x, y: at.y + r.y, w: r.w, h: r.h });
    for (const thing of ROOM_OBJECTS) {
      const { target, label } = OBJECTS[thing];
      const r = box(plan.objects[thing]);
      this.button({ ...rectCentre(r), label: label(), picture: createBitmap(r.w, r.h), onHover: (over) => room.wake(thing, over), onClick: () => (target === 'stand' ? this.showStand(true) : startScene(this, this.pianoOpens(target))) });
    }
    // the shield opens the player's card; under the band alone the player's name is written into it (ft_1_20.AC13)
    const shield = { x: at.x + Math.floor(plan.shield.x / ART_DETAIL), y: at.y + Math.floor(plan.shield.y / ART_DETAIL), w: Math.ceil(plan.shield.w / ART_DETAIL), h: Math.ceil(plan.shield.h / ART_DETAIL) };
    const card = this.button({ ...rectCentre(shield), label: t('room.shield'), tooltip: t('room.shield'), picture: createBitmap(shield.w, shield.h), onHover: (over) => room.contour.setVisible(over), onClick: () => this.showCard(true) });
    // while somebody can be met the lighthouse window stands open and is pressed (ft_1_66 rule 14); it lies under Kiur on its sill
    const window = box(windowButton()), lit = shown.windowOpen ? this.brassMark({ x: window.x + 2, y: window.y + 2, w: window.w - 4, h: window.h - 4 }) : null;
    this.kiur(room.kiur, lit ? this.button({ ...rectCentre(window), label: t('room.window'), tooltip: t('room.window'), picture: createBitmap(window.w, window.h), onHover: lit, onClick: () => this.pressWindow() }) : card);
    // the desk is the student's board from the first list on (ft_Y_17 step 6); before that it is only a desk (AC7);
    // made before the telephone, which stands in front of it, so a press on the telephone is the telephone's
    this.deskButton(at, plan.desk);
    this.phone(at, plan.phone);
    this.pieceStrip();
    if (!this.introStage) this.bookStack(box(plan.books), room.openBooks);
    const teacher = room.teacher && this.teacherHere ? this.teacher(room.teacher) : null;
    this.teacherHead = teacher;
    // the carrier of errands from home waits in the doorway after the teacher (ft_Y_17.AC3)
    this.carrierButtons = !room.teacher && !this.introStage ? this.carrier(at, room.door) : [];
    this.spots = {
      piano: box(plan.objects.piano), door: box(plan.objects.door), stand: box(plan.objects.easel), shield,
      kiur: room.kiur.box(),
    };
    if (this.talk && !this.over) {
      this.talkLayer = this.overlayLayer();
      this.talk.drawIn(this.talkLayer, {
        area: { w: this.px.width, h: this.mainRows },
        heads: { kiur: room.kiur.head(), teacher: teacher ?? room.kiur.head() },
        ...(this.phoneTop ? { things: { phone: this.phoneTop } } : {}),
        top: this.cornerStrip.rows,
      });
    }
    this.standButtons = this.standOpen ? this.stand(at) : [];
    this.kiurButtons = this.kiurOpen ? this.kiurAsks(at) : [];
    this.meetButtons = this.meet === 'open' ? this.meetBoard(at) : [];
    if (this.meet === 'ride') this.root.add(this.add.rectangle(0, 0, this.px.width, this.px.height, 0x000000, 0).setOrigin(0, 0).setInteractive().on('pointerdown', () => { if (this.tapSettled) this.kiurHasLeft(); }));
    this.tunesButtons = this.tunesOffer();
    this.cardButtons = this.cardOpen ? this.card() : [];
    this.leaveButtons = this.leaveOpen ? this.leaveQuestion() : [];
    this.cashInButtons = this.cashIn ? this.cashInBoard(at) : [];
    this.deskButtons = this.deskCloseUp();
    // the list sheet lies over the desk, which opens it (ft_Y_17.AC19)
    // the door's question stands over a held sheet (ft_Y_17.AC44); No brings the sheet back
    this.sheetButtons = this.sheetDrawn() ? this.errandSheet() : [];
    if (this.over) {
      this.trainerLayer = this.overlayLayer();
      this.over.redrawIn(this.trainerLayer);
    }
    if (this.introStage && (this.talk || this.over)) this.introSkipButton();
  }

  /** The old teaching books by the door (ft_1_59 rule 8), painted into the room: a press opens the top one. */
  private bookStack(r: Rect, open: (over: boolean) => void): void {
    const label = t('room.books');
    this.button({
      ...rectCentre(r), label, tooltip: label, picture: createBitmap(r.w, r.h),
      onHover: open, onClick: () => startScene(this, 'originalBook', { book: bookOnTop(contextOf(this)) }),
    });
  }

  /**
   * The piece in hand at the room's foot (ft_1_62 rule 5): the room's one map tucked half off the bottom middle, a torn paper
   * (the adventure layer) with the piece's title and its gates in small written on it in the application look (d338). A
   * press on the lit gate starts its layer for the piece and comes back here; any other press on the paper pulls the piece's
   * map out. With no piece in hand an empty sheet that opens Kiur's Learn book. Not during the first-run intro, which leads
   * the student through the room its own way.
   */
  private pieceStrip(): void {
    if (this.held === undefined || this.introStage) return;
    const screen = { w: this.px.width, h: this.mainRows };
    const held = this.held;
    const phase = this.look?.phase ?? 'day';
    const lie = (layout: TuckedLayout) => ({ table: layout.table, tucked: { curl: TUCKED.curl } });
    if (held === null) {
      // an empty sheet: only the stages' places inked on it, empty circles on the trail (the maintainer's call)
      const layout = tuckedLayout(screen, 0, ROOM_MAP.stages);
      const places = layout.stages.map((at): StageOnMap => ({ ...at, look: 'circle', prize: 'disc', totem: false, ahead: true }));
      this.mapPaper(layout.flat, phase, places, [], lie(layout)).paper.setName('pieceStrip');
      // a student with a road but no piece in hand reaches the road from the empty sheet (d329): the map holds the road too
      const roadGiven = (this.road?.roads.length ?? 0) > 0;
      const label = t(roadGiven ? 'room.roadChart' : 'pieceMap.empty');
      // the whole sheet under the title opens it, as the sheet with a piece pulls the map out
      const press = onScreen(layout.box, screen);
      this.button({ ...rectCentre(press), label, tooltip: label, picture: createBitmap(Math.ceil(press.w), Math.ceil(press.h)), onClick: () => (roadGiven ? startScene(this, 'road') : startScene(this, 'menu', { forKiur: 'learn', holds: true })) });
      this.nextStepMark(layout);
      return;
    }
    const gates = gatesOf(contextOf(this), held.chart);
    const whole = pieceTitle(held.chart);
    // the big map's own sheet swung down about its curled corner (the maintainer's sketch): its stages painted on it as
    // circles, a won one in its medal's paint, the layers not built yet as empty circles after them
    const layout = tuckedLayout(screen, gates.length, stagesAhead(gates.length, LEARN_LAYERS.length));
    const stages = layout.stages.map((at, i): StageOnMap => {
      const gate = gates[i];
      return gate ? { ...at, look: 'circle', prize: 'disc', medal: gate.medal, totem: false } : { ...at, look: 'circle', prize: 'disc', totem: false, ahead: true };
    });
    // the frame and the terrain keep off the title, along the sheet's left column
    const { from, to } = layout.title;
    const titleRoom = { x: layout.flat.x + TUCKED_TITLE.frame, y: to.y - 2, w: from.x - layout.flat.x - TUCKED_TITLE.frame + 2, h: from.y - to.y + 4 };
    const sheet = this.mapPaper(layout.flat, phase, stages, [titleRoom], lie(layout));
    this.tuckedTitle(layout, whole);
    const marks = layout.gates, written = layout.box;
    sheet.paper.setName('pieceStrip');
    // where the player stands: a brass sixteenth note on the next stage (the maintainer's call), no marks but what is painted
    const nextMark = marks[gates.findIndex((g) => g.next)];
    if (nextMark) {
      const note = paintBrassNote(), cx = nextMark.x + nextMark.w / 2, cy = nextMark.y + nextMark.h / 2;
      this.fineImage(Math.round(cx * ART_DETAIL - BRASS_NOTE.foot), Math.round(cy * ART_DETAIL + BRASS_NOTE.stand - BRASS_NOTE.h), note, totemPalette(phase)).setName('nextNote');
    }
    // a small pushpin in the stage's colour where mistakes are counted (ft_1_67 rule 10); how many stands on the map pulled out
    gates.forEach((gate, i) => {
      const cause = spotStageOf(gate.layer), mark = marks[i];
      if (cause === null || gate.mistakes <= 0 || !mark) return;
      const pin = paintPushpin('tucked'), tip = tuckedPin(mark);
      this.fineImage(Math.round(tip.x * ART_DETAIL - pin.width / 2), Math.round(tip.y * ART_DETAIL - pin.height), pin, pushpinPalette(cause, phase)).setName(`pin:${gate.layer}`);
    });
    // the map holds the student's road too (d329, ft_1_45): with a road the strip pulls the whole road out, and a piece on it
    // opens its stages; with none, or with every step on it done, this piece's stages at once, the finished road in their legend
    const hasRoad = this.road !== null && this.road.roads.length > 0 && (this.road.unread || nextRoad(this.road.roads) !== null);
    const open = t(hasRoad ? 'room.roadChart' : 'pieceMap.open');
    const press = onScreen(written, screen);
    const strip = this.button({ ...rectCentre(press), label: open, tooltip: `${whole}: ${open}`, picture: createBitmap(Math.ceil(press.w), Math.ceil(press.h)), onClick: () => startScene(this, hasRoad ? 'road' : 'pieceMap') });
    this.nextStepMark(layout);
    // the lit gate over the strip: one press for the daily grind
    const next = gates.findIndex((g) => g.next);
    const at = marks[next];
    if (next < 0 || !at) return;
    const gate = gates[next]!;
    const name = t(LAYER_NAME[gate.layer]);
    // a little larger than its mark and up over the brass note standing on it, for a young student's finger (d293), and
    // the first stop of the keyboard on the strip
    const noteTop = Math.floor(at.y + at.h / 2 + (BRASS_NOTE.stand - BRASS_NOTE.h) / ART_DETAIL);
    const top = Math.min(at.y - STRIP_GATE_SLOP, noteTop);
    const hit = { x: at.x - STRIP_GATE_SLOP, y: top, w: at.w + 2 * STRIP_GATE_SLOP, h: at.y + at.h + STRIP_GATE_SLOP - top };
    const play = this.button({ ...rectCentre(hit), label: name, tooltip: name, picture: createBitmap(hit.w, hit.h), onClick: () => pressGate(this, gate, held.chart.id, 'profile', rectCentre(hit)) });
    this.buttons.splice(this.buttons.indexOf(play), 1);
    this.buttons.splice(this.buttons.indexOf(strip), 0, play);
  }

  /**
   * The piece's title on the tucked map, in the display lettering's front set as on the big map (d321): along the sheet's
   * left column, so on the screen along its top edge, rising to the curled corner; as small as the paper lies there.
   */
  private tuckedTitle(layout: TuckedLayout, whole: string): void {
    const { from, to } = layout.title;
    const a = onTable(layout.table, from.x, from.y), b = onTable(layout.table, to.x, to.y);
    const angle = Math.atan2(b.y - a.y, b.x - a.x), room = Math.hypot(b.x - a.x, b.y - a.y);
    const scale = (a.scale + b.scale) / 2;
    const lettered = this.lettering(0, 0, [whole], { set: 'front', ink: INKS.book, xHeight: TUCKED_TITLE.xHeight * scale, least: TUCKED_TITLE.least * scale, room });
    if (lettered) lettered.setPosition(a.x, a.y).setRotation(angle).setName('pieceStripTitle');
    else {
      const title = clipToWidth(whole, room, (text) => this.textWidth(text, true));
      // the sharp words turn about their top left corner: carried up a line from the baseline's start
      this.label(a.x + Math.sin(angle) * LINE_HEIGHT, a.y - Math.cos(angle) * LINE_HEIGHT, title, PAPER.ink, { shadow: false, sharp: true }).setRotation(angle).setName('pieceStripTitle');
    }
  }

  /**
   * The tucked map's next step (ft_1_45 rule 5, AC2): a gold pointer at the title's far end, by the curled corner, one press
   * from the room to the suggested node of the first plan that has one, or to the test on a link when that comes first; with
   * no plan's step, to the piece suggested beside the one in hand (core_26), named in its bubble; beside a piece being worked
   * on, the exercise's card in its place. Nothing with none of them. A plain placeholder: TODO(painter, R2) in ft_1_45
   * dresses it.
   */
  private nextStepMark(layout: TuckedLayout): void {
    const step = this.road ? nextRoad(this.road.roads) : null, piece = this.suggested, exercise = this.exercise;
    if (step === null && piece === null && exercise === null) return;
    const end = onTable(layout.table, layout.title.to.x, layout.title.to.y);
    // past the title's last letter, larger than it is drawn, up and to the right where nothing else lies, for a young hand (d293)
    const mark = { x: end.x - 1, y: end.y - 10, w: 15, h: 15 }, art = { x: mark.x, y: end.y - 6 };
    if (step === null && piece === null && exercise) {
      // an exercise has a card with its own symbol, so the pointer always leads on to a piece or along the road
      this.root.add(new PixelImage(this, mark.x, mark.y, exercise.picture()).setName('exerciseNext'));
    } else {
      const pointer = { width: 11, height: 11, parts: [polygon([pt(2, 1.5), pt(9, 5.5), pt(2, 9.5)], C.gold)] };
      this.root.add(new SharpImage(this, art.x, art.y, pointer, new Map(), this.root.scaleX).setName('roadNext'));
    }
    const title = piece ? pieceTitle(piece) : exercise ? exercise.name(contextOf(this).profiles.noteNaming) : '';
    const label = step === null ? t('room.suggested', { title }) : t('room.roadNext');
    // a finger has no hover to read the name by: its first tap says it, the next opens it (the ergonomics review)
    let said = false;
    // the pointer keeps its last touch when the student goes on by keyboard, so only a touch just lifted is one
    const touched = () => this.input.activePointer.wasTouch && performance.now() - this.input.activePointer.upTime < TOUCH_JUST_MS;
    const open = () => {
      if (step) openSuggested(this, step.road, 'profile', step.plan);
      else if (touched() && !said) {
        said = true;
        button.sayName();
      } else if (piece) openRoadNode(this, { kind: 'piece', id: piece.id, ref: piece.id }, 'profile');
      else if (exercise) exercise.open(this);
    };
    const button: PixelButton = this.button({ ...rectCentre(mark), label, tooltip: label, picture: createBitmap(mark.w, mark.h), onClick: open });
  }

  /**
   * The intro's skip button (the intro needs a skip button) in the top right corner, over
   * the teacher's talk and questions, which take every press on the screen under it; Kiur's spotlight has its own.
   */
  private introSkipButton(): void {
    const label = t('intro.skip');
    const w = measure(drawnText(label)) + INTRO_SKIP.pad, h = BAR_BUTTON_HEIGHT;
    this.skipLayer = this.overlayLayer().setName('introSkip');
    const button = new PixelButton(this, this.skipLayer, { x: this.px.width - INTRO_SKIP.margin - w / 2, y: INTRO_SKIP.margin + h / 2, width: w, height: h, label, onClick: () => this.skipIntro() });
    this.buttons.push(button);
  }

  /** The skip button: the talk or the exchange running now is left, and the intro ends there, kept as done. */
  private skipIntro(): void {
    if (!this.introStage) return;
    this.introSkipped = true;
    if (this.talk) return this.talk.leave();
    if (this.over) return this.over.leave();
    this.endIntro(contextOf(this).profiles.profile.id);
  }

  /** Now on the room's clock. */
  private now(): Date {
    return new Date(this.opened.at + Date.now() - this.opened.real);
  }

  /** A young player the teacher starts on the colour row, or on its songs on the big staff, finds its songs at the piano (ft_1_61 rule 7); everyone else gets the piece list. */
  private pianoOpens(target: 'menu' | 'keriMap'): 'menu' | 'keriMap' | 'colourShelf' {
    return target === 'menu' && playsSongs(this.curriculum?.young) ? 'colourShelf' : target;
  }

  /**
   * The active player's world, curriculum and practice log, read once a visit (`visit`, so a read that finishes after the
   * room was opened again is dropped); once here, Kiur can ask questions about a piece, and Kiur and the teacher speak.
   */

  private async readWorld(visit: number, late = false): Promise<void> {
    const { profiles } = contextOf(this);
    const player = profiles.profile.id;
    const [read, curriculum, log] = await Promise.all([
      profiles.worldOf(player).catch(() => null),
      profiles.curriculumOf(player).catch(() => null),
      profiles.practiceLogOf(player).catch(() => null),
    ]);
    if (visit !== this.worldVisit) return;
    // a save that cannot be read is never written over
    this.worldSaves = read !== null;
    this.world = read ?? { flags: [], items: [], met: {}, teacherVisits: [] };
    // the road before anyone speaks: the telephone and Kiur read the assignments on it (core_16 rule 6)
    if (!late) {
      // and the cards due, so Kiur never offers a step he will not open because he asks the cards first (ft_1_45 rule 5)
      const [, due, tunes] = await Promise.all([this.readRoad(visit), contextOf(this).profiles.dueCards(this.now()).catch(() => []), profiles.bringsTunes(this.now()).catch(() => false)]);
      if (visit !== this.worldVisit) return;
      this.dueNow = due;
      this.bringsTunes = tunes;
    }
    if (!late && this.introStarts(player, log ?? EMPTY_PRACTICE_LOG, visit)) return;
    // who stands where now: the lighthouse window and Kiur both tell of it (ft_1_66, ft_1_25.AC5)
    const cast = curriculum === null ? null : await this.castNow(player, curriculum, log ?? EMPTY_PRACTICE_LOG);
    if (visit !== this.worldVisit || !this.sys.isActive()) return;
    // the telephone rings once the curriculum is read (ft_1_34)
    const changed = this.takeCurriculum(curriculum);
    if (!late && this.showsLanding(player, curriculum, log ?? EMPTY_PRACTICE_LOG)) return;
    this.showAvailable(cast);
    if (curriculum !== null) this.speak(player, curriculum, log ?? EMPTY_PRACTICE_LOG, cast, late);
    this.openBookAgain();
    if (!late) void this.askOnShoulder(visit);
    // the telephone's ring, heard once as it starts ringing (ft_1_42, ft_1_34)
    if (changed && this.call()?.ringing) contextOf(this).soundEffects?.play('phoneRings');
    if (changed && !this.talk && this.sys.isActive()) this.redraw();
    // drawn again only when the read changed the room: someone speaks (a redraw under the pointer drops its hover)
    // or the card was opened meanwhile: its axes with cards due open Kiur's asking (ft_1_47 rule 4)
    if ((this.talk || (this.cardOpen && this.dueNow.length > 0)) && this.sys.isActive()) this.redraw();
  }

  /** Back from a tune of the phrase book: the book lies open where it did (ft_1_22.AC20). */
  private openBookAgain(): void {
    const at = this.bookBack;
    this.bookBack = null;
    if (at !== null) this.openPhraseBook(at);
  }

  /** The first-run intro when it is due (ft_1_31): true when a stage of it starts, false when there is none or it was skipped. */
  private introStarts(player: string, log: PracticeLog, visit: number): boolean {
    if (!this.introDue(log)) return false;
    const stage = this.introNext ?? 'tour';
    this.introNext = null;
    if (stage === 'skip') {
      this.endIntro(player);
      return false;
    }
    this.worldLeft = null;
    void this.runIntro(player, stage, visit);
    return true;
  }

  /** The curriculum's statuses today, most urgent first, as the teacher measures them. */
  private statusesOf(curriculum: Curriculum, log: PracticeLog): PieceStatus[] {
    const { pieces } = contextOf(this);
    return teacherStatuses(curriculum, log, (id) => pieces.find(id)?.chart.bars.length, this.day, (iso) => dayString(new Date(iso)));
  }

  /**
   * On the day the teacher comes, the first visit once she has landed shows it first (ft_1_27.AC2): the map, where her boat
   * sails in and she walks to the house; then this room again, with her in the doorway. Once a day, and never over something
   * the student has begun here or come back with. True when the map opens.
   */
  private showsLanding(player: string, curriculum: Curriculum | null, log: PracticeLog): boolean {
    const { flags } = contextOf(this);
    if (curriculum === null || flags.landing === false || flags.autoplay || !motionAllowed()) return false;
    const now = this.now(), minutes = now.getHours() * 60 + now.getMinutes();
    const today = teacherToday({ day: this.day, minutes, curriculum, statuses: this.statusesOf(curriculum, log), world: this.world! }, DEFAULT_PRESENCE_RULES);
    const busy = Boolean(this.heard || this.errandBack || this.kiurPiece || this.menuOpen) || !this.roomFree;
    if (!landingDue(today, { seenToday: askedToday(player, 'landing', this.day), busy })) return false;
    askedOn(player, 'landing', this.day);
    startScene(this, 'keriMap', { landing: true });
    return true;
  }

  /** Takes the curriculum just read; true when the telephone starts or stops ringing by it, or what the room was left with goes. */
  private takeCurriculum(curriculum: Curriculum | null): boolean {
    const rings = (c: Curriculum | null) => this.call(c)?.ringing === true;
    const now = rings(curriculum), left = this.worldLeft;
    const changed = now !== rings(this.curriculum) || left?.teacher === true || (left?.call === true && !now);
    this.worldLeft = null;
    this.curriculum = curriculum;
    return changed;
  }

  /**
   * Whether a character stands in a scene the student can walk to now (ft_1_66 rule 2): the lighthouse window opens and Kiur
   * moves to its sill, or the window shuts and he goes back to the bed. The room is drawn again when that changes.
   */
  private showAvailable(cast: CastToday | null): void {
    if (!this.sys.isActive()) return;
    this.cast = cast;
    const open = charactersAvailable(cast);
    // the last one left while the student looks at the postcards: the board goes with the window
    if (!open && this.meet === 'open') this.meet = 'shut';
    if (open === this.windowOpen) return;
    this.windowOpen = open;
    if (!this.over) this.redraw();
  }

  /** What lies on the room's map (ft_1_62 rule 1, core_26); a visit that has ended draws nothing in the next one. */
  private async readMap(visit: number): Promise<void> {
    const { held, next } = await readHand(contextOf(this));
    if (visit !== this.worldVisit) return;
    this.held = held;
    this.suggested = next;
    if (this.sys.isActive()) this.redraw();
    if (held?.from !== 'chosen' || next !== null) return;
    const exercise = await readExercise(contextOf(this), held.chart);
    if (visit !== this.worldVisit || exercise === null) return;
    this.exercise = exercise;
    if (this.sys.isActive()) this.redraw();
  }

  /** Who stands where on Keri now for the player; null when it cannot be read. */
  private async castNow(player: string, curriculum: Curriculum, log: PracticeLog): Promise<CastToday | null> {
    if (!this.world) return null;
    const now = this.now();
    const here = await castHere(this, { player, day: this.day, minute: now.getHours() * 60 + now.getMinutes(), world: this.world, curriculum, log }).catch(() => null);
    return here?.cast ?? null;
  }

  /**
   * What is said on this visit (ft_1_27.AC2, AC3): after a check-up, the teacher's verdict on the play she heard, kept in
   * the world; else Kiur's lines (`roomTalk`), then the teacher's first line when she has landed today. Kiur counts a
   * reminder said as reminded today. When she comes later today (her test time, ft_1_26.AC9), the room waits for her; `late`
   * is that moment, when only her arrival is said (Kiur's heads-up that she landed, then her line).
   */
  private speak(player: string, curriculum: Curriculum, log: PracticeLog, cast: CastToday | null, late = false): void {
    const statuses = this.statusesOf(curriculum, log);
    const heard = this.heard;
    this.heard = null;
    if (heard && this.verdict(player, heard, log, statuses)) return;
    const now = this.now();
    const moment = late ? { occasion: 'room' as const, visit: 0, remindedToday: true, here: undefined, lone: undefined } : this.moment;
    const { characters: here, fire, lone }: Partial<CastToday> = cast ?? {};
    const talk = roomTalk({
      here, fire, lone, ...moment, day: this.day, minutes: now.getHours() * 60 + now.getMinutes(), curriculum, statuses, world: this.world!,
      kiurRules: DEFAULT_KIUR_RULES, presenceRules: DEFAULT_PRESENCE_RULES, minPlays: DEFAULT_EVALUATION_RULES.minPlays,
      assigned: this.road ? assignedReminder(this.road.assigned, roadMap(this.road), this.day) : null,
      helper: this.helperNote(player, curriculum),
    });
    if (remindsIn(talk.kiur)) remindedOn(player, this.day);
    toldOfOn(player, this.day, talk.tellsOf);
    // she is seen in the room now, so her boat does not sail in after this
    if (talk.checkup !== null) askedOn(player, 'landing', this.day);
    if (late && talk.checkup === null) return this.waitForTeacher(talk.next, now);
    this.waitForTeacher(talk.next, now);
    const lines: RoomLine[] = (late ? talk.kiur.filter((l) => !remindsIn([l])) : talk.kiur).map((l) => ({ who: 'kiur', text: this.lineText(l) }));
    // with nothing else to say Kiur brings his new tunes to a student who reads above their levels (ft_1_74 rule 7)
    if (!late && this.bringsTunes && lines.length === 0 && talk.checkup === null && this.dueNow.length === 0 && this.roomFree) {
      this.checkupPiece = null;
      this.teacherHere = false;
      this.bringsTunes = false;
      void this.watchSave(`profile:${player}`, contextOf(this).profiles.tunesOffered());
      return this.showTunes(true);
    }
    // with nothing else to say on the day's first visit, Kiur offers the road's next step (ft_1_45 rule 5)
    const offer = !late && lines.length === 0 && talk.checkup === null && this.moment.visit === 0 && this.dueNow.length === 0 && this.road ? roadOffer(this.road.roads, contextOf(this).pieces, this.road.ownLessons) : null;
    this.offerRoad = offer?.road ?? null;
    if (offer) lines.push({ who: 'kiur', text: t('kiur.offer.road', { name: offer.name }) });
    if (talk.checkup) lines.push({ who: 'teacher', text: this.lineText(talk.checkup.arrival) });
    this.checkupPiece = talk.checkup?.piece ?? null;
    this.teacherHere = talk.checkup !== null;
    this.openTalk(lines, talk.checkup !== null);
  }

  /** The teacher's helper lying in a scene today with its piece known to the game, for Kiur to speak of (ft_1_55); null when none. */
  private helperNote(player: string, curriculum: Curriculum): { piece: string; scene: string } | null {
    const today = helperToday(curriculum, player, this.day, visitable(this));
    return today && contextOf(this).pieces.find(today.helper.piece) ? { piece: today.helper.piece, scene: today.scene } : null;
  }

  /**
   * The teacher comes at `next` (minutes after midnight) today: the room reads again then and she arrives, unless the
   * student is busy with an exchange or a talk then (she comes on the next visit).
   */
  private waitForTeacher(next: number | null, now: Date): void {
    this.teacherTimer?.remove();
    this.teacherTimer = null;
    if (next === null) return;
    const wait = (next * 60 - (now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds())) * 1000 - now.getMilliseconds() + 50;
    const visit = this.worldVisit;
    this.teacherTimer = this.time.delayedCall(Math.max(0, wait), () => {
      this.teacherTimer = null;
      if (visit === this.worldVisit && !this.talk && !this.over && this.sys.isActive()) void this.readWorld(visit, true);
    });
  }

  /** The teacher's verdict on the check-up just played, kept in the world; false when no whole play was heard. */
  private verdict(player: string, heard: NonNullable<RoomData['checkup']>, log: PracticeLog, statuses: readonly PieceStatus[]): boolean {
    const chart = contextOf(this).pieces.find(heard.piece)?.chart;
    const expected = statuses.find((s) => s.piece === heard.piece)?.expected;
    const play = chart === undefined ? null : checkupPlay(log, heard.piece, chart.bars.length, heard.since, DEFAULT_EVALUATION_RULES, printedNumbers(chart));
    if (play === null || expected === undefined) return false;
    // heard once: Phaser starts the room with this data again when it is next started with none
    this.heardSince = heard.since;
    const { world, verdict } = holdCheckup(this.world!, this.day, play, expected, new Date().toISOString());
    this.world = world;
    if (this.worldSaves) void this.watchSave(`world:${player}`, contextOf(this).profiles.saveWorld(player, world));
    this.teacherHere = true;
    this.openTalk(verdict.lines.map((l) => ({ who: 'teacher', text: this.lineText(l) })));
    return true;
  }

  /** A line's words: its piece's title in place of `{piece}`. */
  private lineText(l: KiurLine | TeacherLine): string {
    const chart = l.piece === undefined ? undefined : contextOf(this).pieces.find(l.piece)?.chart;
    // a key the game does not have shows as itself (content is checked in its tests)
    if (!(l.line in strings)) return l.line;
    const assigned = 'assigned' in l && l.assigned !== undefined ? this.road?.roads.find((r) => r.plan.id === l.assigned!.plan) : undefined;
    const name = assigned && 'assigned' in l && l.assigned ? { name: nodeName(assigned.plan, l.assigned.node, contextOf(this).pieces, this.road?.ownLessons) } : {};
    return t(l.line as TextKey, { ...l.params, ...name, ...('scene' in l && l.scene !== undefined ? { place: t(placeKey(l.scene) as TextKey) } : {}), ...(l.piece === undefined ? {} : { piece: chart ? pieceTitle(chart) : l.piece }) });
  }

  /** `checkup`: the lines end with the teacher's first line, which read to the end opens her check-up. */
  private openTalk(lines: readonly RoomLine[], checkup = false): void {
    if (lines.length === 0) {
      this.teacherHere = false;
      return;
    }
    this.talk = new RoomTalkView(this, lines, {
      changed: () => this.redraw(),
      ended: (how) => {
        this.talk = null;
        // her first line read to the end opens the piano with her piece (one press, ft_1_27.AC2); Back there returns here
        if (how === 'read' && checkup && this.startCheckup()) return;
        // due recall cards wait for Kiur's lines read to the end; a line left (Esc, a press in the room) sends him off too
        if (this.shoulderAfterTalk && how === 'read' && !this.teacherHere && this.askNow()) return;
        this.shoulderAfterTalk = false;
        // Kiur's offer of the road's next step read to the end opens it; Back there returns here
        const offered = this.offerRoad;
        this.offerRoad = null;
        if (offered && how === 'read' && openSuggested(this, offered.road, 'profile', offered.plan)) return;
        // left (Esc, or a press on something in the room): she still waits in the doorway for her check-up, and can be pressed
        this.teacherHere = this.checkupPiece !== null;
        if (this.sys.isActive()) this.redraw();
      },
      through: (pointer) => this.pressThrough(pointer),
    });
  }

  /**
   * Kiur asks the due recall cards on the day's first visit (ft_1_46.AC1), never while an exchange, the intro or the teacher's
   * check-up is on (AC4); after the lines said now, when there are some. The cards are read once the world is, on every
   * visit, for the skill chart's axes (ft_1_47 rule 4).
   */
  private async askOnShoulder(visit: number): Promise<void> {
    const due = await contextOf(this).profiles.dueCards(this.now()).catch(() => []);
    if (visit !== this.worldVisit || !this.sys.isActive()) return;
    this.dueNow = due;
    const busy = this.over !== null || this.teacherHere || this.introStage !== null || this.checkupPiece !== null;
    const player = contextOf(this).profiles.profile.id;
    if (!kiurComes({ firstVisitToday: this.moment.visit === 0, askedToday: askedToday(player, 'room', this.day), due: due.length, busy })) return;
    askedOn(player, 'room', this.day);
    if (this.talk) this.shoulderAfterTalk = true;
    else this.askNow();
  }

  /** Opens Kiur's asking with the cards due; false when there are none. */
  private askNow(): boolean {
    this.shoulderAfterTalk = false;
    if (this.dueNow.length === 0) return false;
    startScene(this, 'kiurAsks', { cards: this.dueNow });
    return true;
  }

  /** The teacher's check-up on the piano with her piece (ft_1_27.AC2); false when there is none to start. */
  private startCheckup(): boolean {
    const piece = this.checkupPiece;
    if (piece === null || !contextOf(this).pieces.find(piece)) return false;
    this.checkupPiece = null;
    this.teacherHere = false;
    startScene(this, 'practice', { chartId: piece, checkup: { since: new Date().toISOString() } });
    return true;
  }

  /**
   * A press during a line on one of the room's objects (the corners too): the line closes and the object does what it does,
   * so a child going for the door goes out. Never during the intro, whose talks take every press. True when taken.
   */
  private pressThrough(pointer: Phaser.Input.Pointer): boolean {
    if (this.introStage) return false;
    const { x, y } = this.artPoint(pointer);
    // the last made lies on top (the teacher over the door, the corners over the room)
    const hit = [...this.buttons].reverse().find((b) => {
      const r = b.rect;
      return !b.disabled && x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height;
    });
    if (!hit) return false;
    const place = pressPlace(hit);
    this.talk?.leave();
    // the room is drawn again as the line closes: the button pressed is the new one in its place
    (heldAgain(place, this.buttons.map(pressPlace))?.button ?? hit).press();
    return true;
  }

  /** What Kiur and the teacher say now, for the tests and the self-playing demo; null when nobody speaks. */
  get talkState(): RoomTalkView['state'] {
    return this.talk?.state ?? null;
  }

  /** Turns the page of what is said now (a press), for the tests. */
  pressTalk(): void {
    this.talk?.press();
  }

  /** The teacher's line showing now and when she has said it, on the game's clock. */
  private teacherSays: { readonly line: string; readonly until: number } | null = null;

  protected override teacherSpeaks(): number {
    const now = this.game.loop.time, said = this.talk?.state;
    if (said?.who !== 'teacher') this.teacherSays = null;
    else {
      const line = `${said.index}:${said.page}:${said.text}`;
      if (this.teacherSays?.line !== line) this.teacherSays = { line, until: now + readingMs(said.text) };
    }
    return Math.max(0, (this.teacherSays?.until ?? 0) - now);
  }

  /** The teacher in the doorway (ft_1_27.AC2), standing at `r` as the room painted her. Returns her head, where her lines are said. */
  private teacher(r: Rect): { x: number; y: number } {
    // while her check-up waits, pressing her starts it (after Esc on a line, or back from the map)
    if (this.checkupPiece !== null && !this.introStage) {
      this.button({ ...rectCentre(r), label: t('room.teacher'), picture: createBitmap(r.w, r.h), onClick: () => { this.talk?.leave(); this.startCheckup(); } });
    }
    return { x: r.x + Math.round(r.w / 2), y: r.y };
  }

  /** He keeps still, turned to the student, while he speaks, is asked or asks, and while a board lies over the room. */
  protected override get kiurHeld(): boolean {
    return !this.roomFree;
  }

  /** The desk's button lies over its chair, so he does not sit there once the desk is the student's board. */
  protected override get kiurWithout(): readonly PerchId[] {
    return fullAccess(this) || this.boardHere() ? ['chair'] : [];
  }

  /**
   * Kiur is pressed to teach or to train, wherever he sits or flies (ft_1_32 rule 14, ft_1_21.AC14, ft_1_66): he asks whether to learn a
   * song bar by bar or to answer his questions about one (`kiurAsks`); the piece book opens for that, and a piece picked for questions comes back here. A
   * clear box that goes with him; under the pointer he looks up and stays (`wake`), and wakes if he slept. Sitting he takes the press
   * before the thing he sits on (`last`, the button made before his); in flight the room's things take theirs first, so none meant for
   * the piano is lost to a bird passing.
   */
  private kiur({ box, head, wake, follow, picture }: LivingKiur, last: PixelButton): void {
    // while someone speaks he can still be pressed (the line closes, `pressThrough`)
    if (this.over || this.cardOpen || this.standOpen || this.kiurOpen || this.meetOver || this.tunesOpen || this.leaveOpen || this.introStage) return;
    const r = box();
    const button = this.button({ ...rectCentre(r), label: t('room.kiur'), picture: createBitmap(r.w, r.h), onHover: wake, onClick: () => { wake(false); this.showKiur(true); } });
    let passing = false;
    follow((to, flying) => {
      button.setArea(to);
      if (flying === passing) return;
      passing = flying;
      button.layOver(flying ? picture : last.objects[0]!);
    });
    // back from the piece book with a piece: his questions open once the room is drawn
    const piece = this.kiurPiece;
    if (piece === null) return;
    this.kiurPiece = null;
    this.time.delayedCall(0, () => { if (this.sys.isActive() && !this.over && !this.talk) this.kiurQuestions(head(), piece); });
  }

  /**
   * Kiur's question (ft_1_32 rule 14): a board over the room with two pictures, an open music book to learn a song bar by
   * bar and two phrases, one in each player's ink, to take turns on one, each opening the piece book for it, each with its word written under it (a
   * tablet has no hover to show a bubble; AX-3 provisional). A press beside the board closes it. Placement is the stand's (`standPanel`).
   */
  private kiurAsks(at: Rect): PixelButton[] {
    const choices: readonly { id: 'learn' | 'turns' | 'tunes' | 'meet'; name: TextKey; picture: () => Bitmap | RgbaArt }[] = [
      { id: 'learn', name: 'room.kiur.learn', picture: learnBook }, { id: 'turns', name: 'room.kiur.turns', picture: takeTurns },
      // the tunes put off wait here (ft_1_74 rule 7)
      ...(tunesWait(contextOf(this).profiles.placing) ? [{ id: 'tunes', name: 'room.kiur.tunes', picture: tunesPicture } as const] : []),
      // on the open window's sill he lies over half of it: whoever meant the window finds the same here (ft_1_66 rule 14)
      ...this.toMeet().slice(0, 1).map(({ art }) => ({ id: 'meet', name: 'room.kiur.meet', picture: () => art }) as const),
    ];
    const open = { learn: () => startScene(this, 'menu', { forKiur: 'learn' }), turns: () => startScene(this, 'menu', { forKiur: 'turns' }), tunes: () => startScene(this, 'kiurTunes'), meet: () => { this.showKiur(false); this.pressWindow(); } };
    return this.kiurBoard(at, 'kiur', choices.map(({ id, name, picture }) => ({ id, word: t(name), label: t(name), art: picture(), pick: open[id] })), () => this.showKiur(false));
  }

  /**
   * Who can be met now, brought by Kiur (ft_1_66 rule 14): a picture postcard of each at the place where they stand, with the name
   * on a plate ("???" until the student has asked it, ft_1_22.AC10). A press on one takes the student there.
   */
  private meetBoard(at: Rect): PixelButton[] {
    return this.kiurBoard(at, 'meet', this.toMeet(), () => this.showMeet('shut'));
  }

  /** Who can be met now, each with their postcard and the way there. */
  private toMeet(): { id: string; word: string; label: string; art: RgbaArt; pick: () => void }[] {
    return whoToMeet(this.cast).flatMap(({ id, kind, scene }) => {
      const screen = SCENE_SCREENS[scene];
      if (!screen) return [];
      const character = CHARACTERS.get(id), wanderer = WANDERER_RULES.wanderers.find((w) => w.id === id);
      const name = kind === 'helper' ? t('helper.label') : wanderer ? lineText(wanderer.name) : !character || !characterKnown(this.world?.flags ?? [], id) ? t('character.unknown') : character.name.kind === 'generated' ? id : lineText(character.name.name);
      const actor = kind === 'helper' ? undefined : ACTORS.get((wanderer ?? character)?.actor ?? '');
      return [{ id, word: name, label: t('room.window.meet', { name, place: screen.label() }), art: postcard(actor ?? null, sceneKinds(scene)), pick: () => this.rideOff(() => startScene(this, screen.scene)) }];
    });
  }

  /** A scroll of parchment over the room with pictures to choose from, each its word on a brass plate under it; a press beside it closes it. */
  private kiurBoard(at: Rect, board: 'kiur' | 'meet', choices: readonly { id: string; word: string; label: string; art: Bitmap | RgbaArt; pick: () => void }[], close: () => void): PixelButton[] {
    const plates = choices.map(({ word }) => Math.ceil(measure(drawnText(word)) + (2 * PLATE_MARGIN.x) / ART_DETAIL));
    const { panel, cells } = wordedPanel(at, plates);
    const outside = this.add.rectangle(0, 0, this.px.width, this.px.height, 0x000000, 0).setOrigin(0, 0).setInteractive();
    // only a press that began beside the board closes it, and not the second tap of the one that opened it
    let began = false;
    outside.on('pointerdown', () => { began = this.tapSettled; });
    outside.on('pointerup', () => { if (began) close(); });
    this.root.add(outside);
    // the board is a scroll of parchment, grown by a row for the words under the pictures; it takes its own presses
    // a word's plate may be wider than its picture (Köievedu): the scroll widens on both sides to hold it
    const reach = Math.max(0, ...choices.map(({ word }, i) => Math.ceil((measure(drawnText(word)) + PLATE_MARGIN.x) / 2 - cells[i]!.w / 2)));
    this.choiceScroll(panel, reach, panel.h + KIUR_WORD_ROWS, `${board}Panel`);
    return choices.map(({ id, word, label, art, pick }, i) => {
      const cell = cells[i]!;
      // a picture, its word engraved on a brass plate under it; under the pointer brass corners mark it and the plate brightens
      const frame = this.brassMark(cell);
      const plate = this.brassWord(cell.x + cell.w / 2, cell.y + cell.h + 4, word, `${board}Word:${id}`);
      this.fineImage(cell.x * ART_DETAIL + Math.floor((cell.w * ART_DETAIL - art.width) / 2), cell.y * ART_DETAIL + Math.floor((cell.h * ART_DETAIL - art.height) / 2), art).setName(`${board}:${id}`);
      const light = (over: boolean) => {
        frame(over);
        plate(over);
      };
      // the plate looks the most like a button, so it is pressed too
      const wide = Math.max(cell.w, plates[i]!), press = { x: cell.x - Math.floor((wide - cell.w) / 2), y: cell.y, w: wide, h: cell.h + KIUR_WORD_ROWS };
      return this.button({ ...rectCentre(press), label, picture: createBitmap(press.w, press.h), onHover: light, onClick: pick });
    });
  }

  /**
   * Kiur's offer of his new tunes (ft_1_74 rule 7): his picture with the sheets, two short lines, Play and Later. Later, Esc
   * and a press beside the board leave the sheets with him in the room, on his board of choices.
   */
  private tunesOffer(): PixelButton[] {
    if (!this.tunesOpen) return [];
    const { width, height } = this.px;
    const lines = [t('kiurTunes.offer1'), t('kiurTunes.offer2')];
    const kiurW = Math.ceil(KIUR_PERCHED.width / ART_DETAIL), pile = tunePile(3);
    const textW = Math.max(...lines.map((line) => this.textWidth(line, true)), 2 * LEAVE.answer + 8);
    const w = 3 * CARD_PAD + kiurW + textW, h = LEAVE.height + CARD_LINE;
    const x = Math.floor((width - w) / 2), y = Math.max(0, Math.floor((this.mainRows - h) / 2));
    const shade = this.add.rectangle(0, 0, width, height, 0x000000, 0.5).setOrigin(0, 0).setInteractive();
    shade.on('pointerup', () => this.showTunes(false));
    this.root.add(shade);
    this.root.add(new PixelImage(this, x, y, panelBitmap(w, h, 'panel')).setInteractive().setName('tunesPanel'));
    this.fineImage((x + CARD_PAD) * ART_DETAIL, (y + CARD_PAD) * ART_DETAIL, KIUR_PERCHED);
    this.fineImage((x + CARD_PAD) * ART_DETAIL + Math.floor((KIUR_PERCHED.width - pile.width) / 2), (y + CARD_PAD) * ART_DETAIL + KIUR_PERCHED.height - 2, pile);
    const left = x + 2 * CARD_PAD + kiurW;
    lines.forEach((line, i) => this.label(left, y + CARD_PAD + 2 + i * CARD_LINE, line, C.white, { sharp: true }));
    const row = y + h - CARD_PAD - BAR_BUTTON_HEIGHT / 2;
    const answer = (i: number, key: TextKey, quiet: boolean, onClick: () => void) =>
      this.button({ x: left + LEAVE.answer / 2 + i * (LEAVE.answer + 8), y: row, width: LEAVE.answer, height: BAR_BUTTON_HEIGHT, label: t(key), sharp: true, ...(quiet ? { look: 'card' as const } : {}), onClick });
    return [answer(0, 'kiurTunes.play', false, () => startScene(this, 'kiurTunes')), answer(1, 'kiurTunes.later', true, () => this.showTunes(false))];
  }

  // ---- errands from home in the room (ft_Y_17 step 4) ----

  /** Why the carrier waits for this player now; null too while no book is read (nothing of the feature shows, AC7). */
  private errandCall(): CarrierCall | null {
    return this.errandBook ? carrierCall(this.errandBook, contextOf(this).profiles.profile.id) : null;
  }

  /** Why the carrier waits in the doorway: its call, when it comes to the door rather than calling (ft_Y_17.AC19). */
  private doorCall(): CarrierCall | null {
    const call = this.errandCall();
    return call && !byPhone(call.carrier, this.doorCarriers) ? call : null;
  }

  /** The carrier's call the telephone answers now (ft_Y_17.AC19), or null. */
  private phoneErrand(): CarrierCall | null {
    return this.errandBook ? phoneCall(this.errandBook, contextOf(this).profiles.profile.id, this.doorCarriers) : null;
  }

  /** What the room shows of the errands, so a read redraws only when it changed (an open backpack then stays open). */
  private errandShown(): string {
    const book = this.errandBook;
    if (!book) return '';
    const player = contextOf(this).profiles.profile.id;
    // another player's block too: it covers this room as well (ft_Y_17.AC44)
    return JSON.stringify([carrierCall(book, player), errandsInBackpack(book, player), gameBlock(book, Date.now())?.id ?? null]);
  }

  /**
   * A list that takes over the screen opens its sheet and keeps it open until every errand is ticked; a block the parent
   * confirmed, took back, or whose time is up lifts at once (ft_Y_17.AC33, AC38).
   */
  private followTakeover(): void {
    if (this.takenOver()) {
      if (!this.sheetOpen) this.showSheet(true);
    } else if (this.sheetOpen && this.blockShown) this.showSheet(false);
  }

  /** Reads the errand book (a server without the helper answers nothing, and nothing shows); a play the carrier asked for is heard then. */
  private async readErrands(visit: number): Promise<void> {
    const read = await contextOf(this).teacher.home.readBook();
    // an unchanged book is read again only while a list that takes over waits to be handed over (after an exchange, a failed write)
    const pending = this.errandBook ? takeoverWaiting(this.errandBook, contextOf(this).profiles.profile.id) : undefined;
    // and while a list's time is over and it still has to close by itself (a timed block, ft_Y_17.AC38; a failed write)
    const lapsing = read.ok && lapseLists(read.book, Date.now()) !== read.book;
    if (visit !== this.worldVisit || !this.sys.isActive()) return;
    // from here on the room shows the errands as read; with no book to read, nothing of them
    const left = this.errandsLeft;
    this.errandsLeft = null;
    if (!read.ok && left && (left.busy || left.door || left.ringing) && !this.over) this.redraw();
    if (!read.ok || (read.rev === this.errandRev && !pending && !lapsing)) return;
    const before = this.errandShown();
    // the knock of a carrier come to the door, a cash-in answered on the phone (ft_1_42)
    for (const cue of errandCues(this.errandBook, read.book, contextOf(this).profiles.profile.id)) contextOf(this).soundEffects?.play(cue);
    // and the telephone rings for a new errand, in the power user's pattern (ft_Y_17.AC18)
    const ring = phoneRings(this.errandBook, read.book, contextOf(this).profiles.profile.id, this.doorCarriers);
    this.errandBook = read.book;
    this.errandRev = read.rev;
    this.followTakeover();
    // a deliverer's list whose time and grace are over closes by itself when the parent said so (ft_Y_17.AC26)
    if (lapseLists(read.book, Date.now()) !== read.book) void this.changeErrands((b) => ({ ok: true, book: lapseLists(b, Date.now()) }), visit);
    // a repeating list whose time has come today is sent, once (ft_Y_17.AC30)
    const today = todayOf(new Date(contextOf(this).flags.sky.now ?? Date.now()));
    if (dueSchedules(read.book, today).length > 0) void this.changeErrands((b) => applySchedules(b, today, repeatId(), Date.now()), visit);
    if (waitingAsks(read.book).length > 0) void this.settleAsks(visit, read.book);
    if (!this.weekWritten && weekWanted(read.book, contextOf(this).profiles.profile.id)) {
      this.weekWritten = true;
      void this.writeWeek(visit);
    }
    const back = this.errandBack;
    if (back) {
      this.errandBack = null;
      this.errandHeardSince = back.since;
      await this.hearErrandPlay(back, visit);
      return;
    }
    // a list that takes over is handed over at once, with no ring to answer (ft_Y_17.AC35); an exchange ends first
    const waiting = takeoverWaiting(read.book, contextOf(this).profiles.profile.id);
    if (waiting && !this.over) {
      void this.handOverTakeover(waiting.id, visit);
      return;
    }
    if (ring) {
      // a new errand waits for the end of an exchange, unless the parent let it ring over play (ft_Y_17.AC29)
      const overPlay = (read.book.ringOverPlay ?? []).includes(contextOf(this).profiles.profile.id);
      if (this.over && !overPlay) this.ringHeld = true;
      else this.ringForErrand(this.over !== null);
    }
    else this.quietRead(read.book, before);
  }

  /** A read that rings for no errand: an open task on the whiteboard may ring, a ring for nothing any more stops, a change redraws. */
  private quietRead(book: ErrandBook, before: string): void {
    // an open task on the whiteboard rings once for this player, then shows by itself (ft_Y_17.AC40); never over an exchange
    if (!this.errandRing && !this.over && this.freshTasks(book).length > 0) this.ringForBoard(book);
    // ringing for nothing any more (the parent took the list back): it stops
    else if (this.errandRing && !this.boardRing && !this.phoneErrand() && !errandsInBackpack(book, contextOf(this).profiles.profile.id).list) this.stopErrandRing();
    else if (this.errandShown() !== before && !this.over) this.redraw();
  }

  /**
   * Rings the telephone for a new errand (ft_Y_17.AC18): rings and pauses in the pattern set on the errand manager, played a
   * tenth of a second at a time so a press on the telephone stops it at once; the telephone shows its ringing look all along.
   */
  private ringForErrand(overPlay = false, pattern: RingPattern = contextOf(this).adminSettings.phoneRing, then?: () => void): void {
    this.errandRing?.remove();
    this.boardRing = then !== undefined;
    // ringing until answered repeats its first ring and pause
    const notes = ringNotes(pattern), total = ringingSeconds(pattern), step = ERRAND_RING_STEP_MS / 1000;
    // counted in whole ticks, so a repeat starts exactly at its ring's first note
    const ticksPerCycle = Math.round(((pattern.ringSeconds + pattern.pauseSeconds) * 1000) / ERRAND_RING_STEP_MS);
    let tick = 0;
    const timer = this.time.addEvent({
      delay: ERRAND_RING_STEP_MS, loop: true, startAt: ERRAND_RING_STEP_MS,
      callback: () => {
        if (tick * step >= total) {
          this.stopErrandRing();
          then?.();
          return;
        }
        const local = (pattern.rings === 0 ? tick % ticksPerCycle : tick) * step;
        const now = notes.filter((n) => n.at >= local - 1e-9 && n.at < local + step - 1e-9);
        if (now.length > 0) contextOf(this).soundEffects?.playNotes(now, local, overPlay);
        tick += 1;
      },
    });
    this.errandRing = timer;
    if (!this.over && this.sys.isActive()) this.redraw();
  }

  /**
   * The open tasks on the whiteboard this player has not heard yet (ft_Y_17.AC40): none for a power user, and none while the
   * player still holds an open list (a task cannot be taken until it is done; the press then says so).
   */
  private freshTasks(book: ErrandBook): BoardTask[] {
    const player = contextOf(this).profiles.profile.id;
    if (contextOf(this).powerUsers.fullAccess(player) || openListOf(book, player)) return [];
    return unseenTasks(book, player, boardHeard(player));
  }

  /**
   * An open task came on the whiteboard (ft_Y_17.AC40): the telephone rings the power user's count of rings (3 by default),
   * then the tasks show in the telephone's bubble by themselves; 0 rings shows them at once. Each task rings once.
   */
  private ringForBoard(book: ErrandBook): void {
    const player = contextOf(this).profiles.profile.id;
    for (const task of this.freshTasks(book)) boardHeard(player).add(task.id);
    const pattern = contextOf(this).adminSettings.phoneRing;
    const rings = pattern.boardRings ?? DEFAULT_BOARD_RINGS;
    if (rings === 0) this.showBoard();
    else this.ringForErrand(false, { ...pattern, rings }, () => this.showBoard());
  }

  /** The whiteboard's open tasks in the telephone's bubble, unless something else lies over the room now. */
  private showBoard(): void {
    this.boardRing = false;
    const r = this.phoneRect;
    if (!r || !this.sys.isActive() || this.over || this.talk || this.cardOpen || this.standOpen || this.kiurOpen || this.meetOver || this.tunesOpen || this.leaveOpen || this.introStage || this.deskBoard || this.sheetOpen || this.cashIn) return;
    this.phoneBubbleAt = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    this.openBubble(this.phoneBubbleAt);
    this.phoneBubbleAt = null;
  }

  /** An exchange is over: an errand that came during it rings now (ft_Y_17.AC29). */
  private afterTrainer(): void {
    if (!this.ringHeld || !this.sys.isActive()) return;
    this.ringHeld = false;
    this.ringForErrand();
  }

  /** Test handle: an errand came during an exchange and waits for its end. */
  get errandRingHeld(): boolean {
    return this.ringHeld;
  }

  /** The telephone stops ringing for the errand: its rings are done, or it was pressed. */
  private stopErrandRing(): void {
    this.boardRing = false;
    if (!this.errandRing) return;
    this.errandRing.remove();
    this.errandRing = null;
    if (!this.over && this.sys.isActive()) this.redraw();
  }

  /** Test handle: whether the telephone rings for a new errand now. */
  get errandRinging(): boolean {
    return this.errandRing !== null;
  }

  /**
   * Writes the player's week into the home book once a visit, for the parent's phone page (ft_Y_18.AC6), when the book lists
   * the player (`weekWanted`; else it waits for a read that does): the same minutes,
   * level and curriculum numbers the desk and the teacher's list show. The client already writes again over a phone's write
   * made meanwhile; a write that still fails is tried again at the book's next change or the next visit.
   */
  private async writeWeek(visit: number): Promise<void> {
    const deps = this.phoneLessonsDeps();
    const player = contextOf(this).profiles.profile.id;
    const week = await playerWeek(deps, player);
    if (visit !== this.worldVisit || !this.sys.isActive()) return;
    // and the pieces a teacher can give from the phone (ft_Y_18 step 9), written only when they changed
    const choices = pieceChoices(deps.pieces);
    const done = await deps.home.change((book) => ({ ok: true, book: withPieceChoices(week ? withWeek(book, week) : book, choices) })).catch(() => null);
    if (!done?.ok && visit === this.worldVisit) this.weekWritten = false;
  }

  /** What the phone's lessons need of the game, on the room's clock. */
  private phoneLessonsDeps(): PhoneLessonsDeps {
    const { profiles, pieces, flags, teacher } = contextOf(this);
    return { profiles, pieces, home: teacher.home, now: new Date(flags.sky.now ?? Date.now()) };
  }

  /**
   * The teacher's asks from the phone (ft_Y_18.AC9), applied to the players' curricula one read at a time; when the room's
   * own player's changed, the room reads it again, so the telephone rings for a new piece (ft_1_34).
   */
  private async settleAsks(visit: number, book: ErrandBook): Promise<void> {
    if (this.settling) return;
    this.settling = true;
    try {
      const changed = await settlePhoneAsks(this.phoneLessonsDeps(), book);
      if (visit === this.worldVisit && this.sys.isActive() && changed.includes(contextOf(this).profiles.profile.id)) await this.rereadCurriculum(visit);
    } finally {
      this.settling = false;
    }
  }

  /** The curriculum read again after the phone changed it: the telephone starts or stops ringing (ft_1_34). */
  private async rereadCurriculum(visit: number): Promise<void> {
    const curriculum = await contextOf(this).profiles.curriculumOf(contextOf(this).profiles.profile.id).catch(() => null);
    if (visit !== this.worldVisit || !this.sys.isActive() || curriculum === null) return;
    const changed = this.takeCurriculum(curriculum);
    if (changed && this.call()?.ringing) contextOf(this).soundEffects?.play('phoneRings');
    if (changed && !this.talk && !this.over) this.redraw();
  }

  /** Applies a rule of `core/errands` to the book, then reads it again. True when it was written. */
  private async changeErrands(rule: (book: ErrandBook) => Step, visit = this.worldVisit): Promise<boolean> {
    const done = await contextOf(this).teacher.home.change(rule);
    if (done.ok) await this.readErrands(visit);
    // the desk's boxes follow a tick on the sheet over it
    if (done.ok && this.deskBoard && visit === this.worldVisit) await this.openDesk();
    return done.ok;
  }

  /**
   * The play the carrier asked for, heard in the doorway (ft_Y_17.AC3): at the wanderer's share the list goes into the
   * backpack; below it, the carrier asks for another try and the list waits (never lost, AX-1.1).
   */
  private async hearErrandPlay(back: NonNullable<RoomData['errand']>, visit: number): Promise<void> {
    const { profiles, pieces } = contextOf(this);
    const bars = pieces.find(back.piece)?.chart.bars.length;
    const log = await profiles.practiceLogOf(profiles.profile.id).catch(() => null);
    if (visit !== this.worldVisit || !this.sys.isActive()) return;
    const play = log && bars !== undefined ? wandererPlay(log, back.piece, bars, back.since) : null;
    const list = this.errandBook?.lists.find((l) => l.id === back.list);
    if (play && list) {
      if (errandVerdict(play.share)) {
        if (await this.changeErrands((b) => deliverList(b, back.list), visit)) this.sayCarrier(list.carrier, t('errands.carrier.handed', { right: play.right, notes: play.notes }), false);
      } else this.sayCarrier(list.carrier, t('errands.carrier.notYet', { right: play.right, notes: play.notes }), false);
    }
    if (this.sys.isActive() && visit === this.worldVisit) this.redraw();
  }

  /**
   * A press on the carrier (ft_Y_17.AC3 to AC5): with a list to deliver it asks for a piece the student learned (a board
   * answers it); with a sent-back errand it says the parent's line once; with every errand confirmed it gives the prize.
   */
  private async pressCarrier(): Promise<void> {
    const call = this.doorCall();
    if (!call || this.talk || this.over || this.carrierLine?.ask) return;
    const visit = this.worldVisit;
    const { profiles, pieces } = contextOf(this);
    if (call.kind === 'deliver') {
      const learned = tunePieces(pieces.all()).map((p) => p.chart).filter((chart) => pieceLearned(chart, profiles.learnProgressOf(chart.id), profiles.learnSettings)).map((c) => c.id);
      const piece = errandPiece(call.list, learned);
      if (piece === undefined) {
        // AX-3 provisional: with no piece learned yet the list comes with no play
        if (await this.changeErrands((b) => deliverList(b, call.list), visit)) this.sayCarrier(call.carrier, t('errands.carrier.given'), false);
      } else {
        const chart = pieces.find(piece)?.chart;
        this.carrierPiece = piece;
        this.sayCarrier(call.carrier, t('errands.carrier.ask', { piece: chart ? pieceTitle(chart) : piece }), true);
      }
    } else await this.carrierOwes(call, visit);
    if (this.sys.isActive() && visit === this.worldVisit) this.redraw();
  }

  /**
   * The telephone answered (ft_Y_17.AC19): it stops ringing. A list on the line goes straight into the backpack with no play
   * and the desk opens with it, as an errand added to the list opens the desk; a line or the prize is said on the telephone.
   */
  private async answerPhone(): Promise<void> {
    this.errandRing?.remove();
    this.errandRing = null;
    const call = this.phoneErrand();
    const visit = this.worldVisit;
    if (call?.kind === 'deliver') {
      if (!(await this.changeErrands((b) => deliverList(b, call.list), visit))) return;
    } else if (call) {
      await this.carrierOwes(call, visit);
      if (this.sys.isActive() && visit === this.worldVisit) this.redraw();
      return;
    }
    if (!this.sys.isActive() || visit !== this.worldVisit) return;
    await this.openDesk();
    // the list lies open on the desk: its words and its boxes to tick, the first thing the student sees
    if (this.deskBoard) this.showSheet(true);
  }

  /**
   * A list that takes over the screen, handed over the moment the room reads it (ft_Y_17.AC35): into the backpack with no play
   * and no ring to answer, the desk open with its sheet, which stays until every errand is ticked (AC33).
   */
  private async handOverTakeover(listId: string, visit: number): Promise<void> {
    if (this.handingOver) return;
    this.handingOver = true;
    try {
      this.stopErrandRing();
      if (!(await this.changeErrands((b) => deliverList(b, listId), visit))) return;
      if (!this.sys.isActive() || visit !== this.worldVisit) return;
      contextOf(this).soundEffects?.play('carrierArrives');
      await this.openDesk();
      if (this.deskBoard) this.showSheet(true);
    } finally {
      this.handingOver = false;
    }
  }

  /** What a carrier owes beside the list: the parent's line once, or the prize (ft_Y_17.AC4, AC5), at the door or on the telephone. */
  private async carrierOwes(call: CarrierCall, visit: number): Promise<void> {
    if (call.kind === 'line') {
      if (await this.changeErrands((b) => lineSaid(b, call.list, call.errand), visit)) this.sayCarrier(call.carrier, call.ready ? t(`errands.ready.${call.ready}`) : call.line ? parentText(call.line) : t('errands.carrier.defaultLine'), false);
    } else if (call.kind === 'prize') {
      const list = this.errandBook?.lists.find((l) => l.id === call.list);
      // game coins need a world that keeps them: else the carrier waits with the prize, and nothing is marked given
      if (!list || (list.prize.kind === 'game-coins' && (!this.world || !this.worldSaves))) return;
      if (!(await this.changeErrands((b) => prizeGiven(b, call.list), visit))) return;
      contextOf(this).soundEffects?.play('prize');
      if (list.prize.kind === 'game-coins') await this.giveGameCoins(list.prize.count);
      this.sayCarrier(call.carrier, list.prize.kind === 'none' ? t('errands.carrier.done') : t('errands.carrier.prize', { prize: prizeLabel(list.prize) }), false);
    }
  }

  /** Game coins of a prize: copper coins into the backpack, kept with the world (they only pile up for now). */
  private async giveGameCoins(count: number): Promise<void> {
    if (!this.world) return;
    const { profiles } = contextOf(this);
    this.world = { ...this.world, items: [...this.world.items, ...Array.from({ length: count }, () => 'copper-coin')] };
    if (this.worldSaves) await this.watchSave(`world:${profiles.profile.id}`, profiles.saveWorld(profiles.profile.id, this.world));
  }

  /** The carrier says `text` over its head: an ask until it is answered, any other line for its reading time. */
  private sayCarrier(carrier: Carrier, text: string, ask: boolean, after?: () => void): void {
    this.carrierTimer?.remove();
    this.carrierTimer = null;
    this.carrierLine = { carrier, text, ask };
    if (ask) {
      this.carrierAskedAt = this.time.now;
      return;
    }
    this.carrierTimer = this.time.delayedCall(readingMs(text), () => {
      this.carrierTimer = null;
      this.carrierLine = null;
      if (!this.sys.isActive()) return;
      if (after) after();
      else this.redraw();
    });
  }

  /** Not now: the ask closes, and the carrier waits for another press. */
  private closeCarrier(): void {
    this.carrierTimer?.remove();
    this.carrierTimer = null;
    this.carrierLine = null;
    if (this.sys.isActive()) this.redraw();
  }

  /** Play it: the piano on the carrier's piece, one pass in Wait mode with the staff, heard back in the room. */
  private playForCarrier(list: string): void {
    const piece = this.carrierPiece;
    if (piece === null) return;
    this.carrierLine = null;
    startScene(this, 'practice', { chartId: piece, checkup: { since: new Date().toISOString(), errand: list } });
  }

  /** Who waits at the door now (its line said, or its call open), or null. */
  private atDoor(): Carrier | null {
    const said = this.carrierLine;
    return this.doorCall()?.carrier ?? (said && !byPhone(said.carrier, this.doorCarriers) ? said.carrier : null);
  }

  /** What the room shows now, what is not read yet on this visit as it was left. */
  private shownNow(): RoomShown {
    return {
      windowOpen: this.windowOpen,
      errands: this.errandsLeft ?? { busy: this.deskBusy(), door: this.atDoor(), ringing: this.errandRing !== null || this.phoneErrand() !== null },
      teacher: this.teacherHere || this.worldLeft?.teacher === true,
      call: this.worldLeft?.call === true || this.call()?.ringing === true,
    };
  }

  /**
   * What the carrier in the doorway says and asks (ft_Y_17.AC3), its figure standing at `r` as the room painted it; it stays
   * while it says its last line. Returns the ask board's buttons.
   */
  private carrier(at: Rect, r: Rect | null): PixelButton[] {
    // a carrier calling by phone says its line from the telephone and stands nowhere (ft_Y_17.AC19)
    const said = this.carrierLine;
    if (said && byPhone(said.carrier, this.doorCarriers) && this.phoneTop && !this.sheetOpen) {
      const words = spokenLine(spokenPages(said.text)[0] ?? [], talkColour('character', said.carrier.kind === 'kiur' ? 'kiur' : said.carrier.id));
      const placed = lineSpot({ head: { x: this.phoneTop.x - at.x, y: this.phoneTop.y - at.y }, size: { w: words.width, h: words.height }, area: { w: at.w, h: at.h } });
      this.root.add(new PixelImage(this, at.x + placed.x, at.y + placed.y, words).setName('carrierLine'));
    }
    const call = this.doorCall();
    const who = this.atDoor();
    if (!who || !r) return [];
    if (call) this.button({ ...rectCentre(r), label: carrierLabel(who), tooltip: carrierLabel(who), picture: createBitmap(r.w, r.h), onClick: () => void this.pressCarrier() });
    const line = this.carrierLine;
    if (!line || this.sheetOpen) return [];
    const words = spokenLine(spokenPages(line.text)[0] ?? [], talkColour('character', who.kind === 'kiur' ? 'kiur' : who.id));
    const placed = lineSpot({ head: { x: r.x + Math.round(r.w / 2) - at.x, y: r.y - at.y }, size: { w: words.width, h: words.height }, area: { w: at.w, h: at.h } });
    this.root.add(new PixelImage(this, at.x + placed.x, at.y + placed.y, words).setName('carrierLine'));
    return line.ask && call?.kind === 'deliver' ? this.carrierBoard(at, call.list, at.y + placed.y + words.height) : [];
  }

  /** The carrier's ask as a choice (d286): the open music book, Play it, and the door, Not now, each with its word under it. */
  private carrierBoard(at: Rect, list: string, lineFoot: number): PixelButton[] {
    return this.askBoard(at, lineFoot, this.carrierAskedAt, 'carrier', [
      { word: t('wanderer.play'), fine: learnBook(), coarse: null, pick: () => this.playForCarrier(list) },
      { word: t('wanderer.notNow'), fine: null, coarse: ICONS.quit, pick: () => this.closeCarrier() },
    ]);
  }

  /**
   * A two-way ask as pictures, each with its word under it, standing below a line whose foot is `lineFoot`. A press beside
   * the board does nothing (the door and Esc close it), and a press within a double tap of `askedAt` is not taken.
   */
  private askBoard(at: Rect, lineFoot: number, askedAt: number, name: string, choices: readonly { word: string; fine: Bitmap | null; coarse: Bitmap | null; pick: () => void }[]): PixelButton[] {
    const placed = standPanel(at, choices.length, WORDED_GAP);
    const down = Math.max(0, lineFoot + 3 - placed.panel.y);
    const panel = { ...placed.panel, y: placed.panel.y + down };
    const cells = placed.cells.map((c) => ({ ...c, y: c.y + down }));
    const answered = () => this.time.now - askedAt >= DOUBLE_TAP_MS;
    const outside = this.add.rectangle(0, 0, this.px.width, this.px.height, 0x000000, 0).setOrigin(0, 0).setInteractive();
    // a press beside the board does nothing, so a stray touch never answers it
    this.root.add(outside);
    this.root.add(new PixelImage(this, panel.x, panel.y, panelBitmap(panel.w, panel.h + CARRIER_WORD_ROWS, 'panel')).setInteractive().setName(`${name}Panel`));
    return choices.map((choice, i) => {
      const cell = cells[i]!;
      const id = `${name}:${i === 0 ? 'yes' : 'notNow'}`;
      const [rest, lit] = (['card', 'cardHover'] as const).map((kind) => {
        const frame = new PixelImage(this, cell.x, cell.y, panelBitmap(cell.w, cell.h, kind));
        this.root.add(frame);
        return frame;
      }) as [PixelImage, PixelImage];
      lit.setVisible(false);
      if (choice.fine) this.fineImage(cell.x * ART_DETAIL + Math.floor((cell.w * ART_DETAIL - choice.fine.width) / 2), cell.y * ART_DETAIL + Math.floor((cell.h * ART_DETAIL - choice.fine.height) / 2), choice.fine).setName(id);
      if (choice.coarse) this.root.add(new PixelImage(this, cell.x + Math.floor((cell.w - choice.coarse.width) / 2), cell.y + Math.floor((cell.h - choice.coarse.height) / 2), choice.coarse).setName(id));
      this.label(0, cell.y + cell.h + 2, choice.word, C.white).setName(`${id}:word`).centerAt(cell.x + cell.w / 2);
      const light = (over: boolean) => { rest.setVisible(!over); lit.setVisible(over); };
      return this.button({ ...rectCentre({ ...cell, h: cell.h + CARRIER_WORD_ROWS }), label: choice.word, picture: createBitmap(cell.w, cell.h + CARRIER_WORD_ROWS), onHover: light, onClick: () => { if (answered()) choice.pick(); } });
    });
  }

  /** The cash-in ask (ft_Y_17 step 5): the question over the room, then the item's picture, Cash in, and the door, Not now. */
  private cashInBoard(at: Rect): PixelButton[] {
    const ask = this.cashIn;
    if (!ask) return [];
    const words = spokenLine(spokenPages(ask.question)[0] ?? [], C.white);
    const x = at.x + Math.floor((at.w - words.width) / 2), y = at.y + Math.max(this.cornerStrip.rows + 4, Math.floor(at.h / 4));
    this.root.add(new PixelImage(this, x, y, words).setName('cashInQuestion'));
    return this.askBoard(at, y + words.height, ask.at, 'cashIn', [
      { word: t('errands.cashIn.ask'), fine: ask.picture, coarse: null, pick: () => void this.askCashIn() },
      { word: t('wanderer.notNow'), fine: null, coarse: ICONS.quit, pick: () => this.closeCashIn() },
    ]);
  }

  private openCashIn(what: NonNullable<ProfileDashboardScene['cashIn']>['what'], picture: Bitmap, question: string): void {
    this.closeMenu();
    this.cashIn = { what, picture, question, at: this.time.now };
    this.redraw();
  }

  private closeCashIn(): void {
    this.cashIn = null;
    if (this.sys.isActive()) this.redraw();
  }

  /** Cash in: the ask goes into the book for the parent's page; the item stays in the backpack, waiting, until paid. */
  private async askCashIn(): Promise<void> {
    const ask = this.cashIn;
    if (!ask) return;
    this.cashIn = null;
    const player = contextOf(this).profiles.profile.id;
    await this.changeErrands((b) => askToCashIn(b, player, ask.what, `cash-${Date.now().toString(36)}`));
    if (this.sys.isActive()) this.redraw();
  }

  /**
   * The desk to press, never during the intro. For a power user it is always the parent's desk: it opens the errand manager
   * straight away, to send lists (ft_Y_20.AC7; they gave their own password to play as themselves). For anyone else it is the student's board from the first list on (ft_Y_17.AC7).
   */
  private deskButton(at: Rect, place: Rect): void {
    if (this.introStage) return;
    const desk = { ...place, x: at.x + place.x, y: at.y + place.y };
    if (fullAccess(this)) {
      this.button({ ...rectCentre(desk), label: t('menu.errands'), tooltip: t('menu.errands'), picture: createBitmap(desk.w, desk.h), onClick: () => startScene(this, 'teacherHome', { back: 'profile' }) });
      return;
    }
    if (!this.boardHere()) return;
    this.button({ ...rectCentre(desk), label: t('errands.desk'), tooltip: t('errands.desk'), picture: createBitmap(desk.w, desk.h), onClick: () => void this.openDesk() });
  }

  /** Whether a list from home lies on the desk: delivered and not yet done to the end (ft_Y_17 step 6). */
  private deskBusy(): boolean {
    const book = this.errandBook;
    return book !== null && errandsInBackpack(book, contextOf(this).profiles.profile.id).list !== null;
  }

  /** Whether the desk is the student's board: from the first list on (ft_Y_17.AC7). */
  private boardHere(): boolean {
    const book = this.errandBook;
    return book !== null && boardOn(book, contextOf(this).profiles.profile.id);
  }

  /** A press on the desk: its close-up, with the week's minutes read from the practice log. */
  private async openDesk(): Promise<void> {
    const book = this.errandBook;
    if (!book) return;
    const { profiles, flags } = contextOf(this);
    const player = profiles.profile.id, visit = this.worldVisit;
    const log = await profiles.practiceLogOf(player).catch(() => null);
    if (visit !== this.worldVisit || !this.sys.isActive()) return;
    const today = dayString(new Date(flags.sky.now ?? Date.now()));
    const week = weekOf(today);
    const level = profiles.progress.level;
    // the teacher's pieces, most urgent first, as she measures them (her screen's statuses)
    const curriculum = this.curriculum, { pieces } = contextOf(this);
    const statuses = curriculum ? teacherStatuses(curriculum, log ?? EMPTY_PRACTICE_LOG, (id) => pieces.find(id)?.chart.bars.length, today, (iso) => dayString(new Date(iso))) : [];
    this.closeMenu();
    this.deskBoard = studentBoard(book, player, {
      // a piece this build does not have gets no notice (it has no name or plays here)
      notices: curriculum ? boardNotices(statuses.filter((s) => pieces.find(s.piece)), curriculum, today, NOTICES) : [],
      clock: todayOf(new Date(flags.sky.now ?? Date.now())),
      level: Math.floor(level.level), progress: level.progress,
      minutes: practiceMinutesOn(log ?? EMPTY_PRACTICE_LOG, week, (iso) => dayString(new Date(iso))), today: week.indexOf(today),
    });
    this.redraw();
  }

  private closeDesk(): void {
    this.deskBoard = null;
    this.deskExpanded = null;
    this.deskAsking = null;
    if (this.sys.isActive()) this.redraw();
  }

  /**
   * The desk's close-up (ft_Y_17 step 6): pictures and numbers only, no praise. The open list's boxes as they stand, the
   * finished lists, the errand coins, the copper coins, the level with its XP bar, and a bar of minutes for each day of this
   * week from Monday with today's lit, and a notice for each of the teacher's most urgent pieces (its level against the
   * expected one, the days to its deadline). All of it lies on the painted desk (`deskCloseUpPicture`). A press anywhere
   * (after a double tap) or Esc closes it.
   */
  private deskCloseUp(): PixelButton[] {
    const board = this.deskBoard;
    if (!board) return [];
    const l = deskBoardLayout({ w: this.px.width, h: this.mainRows }, this.cornerStrip.rows + 2);
    // a press beside the papers does nothing, so a student pressing about the desk never loses it; the corner door and Esc close it
    this.root.add(this.add.rectangle(0, 0, this.px.width, this.px.height, 0x000000, 0).setOrigin(0, 0).setInteractive());
    this.fineImage(l.panel.x * ART_DETAIL, l.panel.y * ART_DETAIL, deskPicture(l, board.open !== null, board.notices.length)).setName('deskBoard');
    const centred = (r: Rect, b: Bitmap, name: string) => this.fineImage(r.x * ART_DETAIL + Math.floor((r.w * ART_DETAIL - b.width) / 2), r.y * ART_DETAIL + Math.floor((r.h * ART_DETAIL - b.height) / 2), b).setName(name);
    const state: Record<string, TickState> = { open: 'open', ticked: 'ticked', confirmed: 'confirmed', 'sent-back': 'sentBack' };
    // the list of tasks (ft_Y_17.AC37): each task by its name with its box; a task of steps opens to show them under it
    const rows = deskTable(board.open ?? [], this.deskExpanded, l.errands.length);
    const presses: PixelButton[] = [];
    rows.forEach((row, i) => {
      const cell = l.errands[i];
      if (!cell) return;
      const key = rowKey(row);
      if (row.kind === 'errand') {
        if (row.colour !== undefined) centred(cell.picture, repeatTile(row.colour, cell.picture.w * ART_DETAIL + 6), `desk:colour:${i}:${row.colour}`);
        if (row.picture) centred(cell.picture, row.picture === 'snippet' ? snippetPicture() : (ERRAND_PICTURES[row.picture as ErrandId] ?? ERRAND_PICTURES.other)(), `desk:errand:${i}`);
        if (row.snippet && row.progress) this.deskGoal(row.snippet, row.progress, cell.goal, i);
      }
      this.deskName(row, (board.open ?? []).find((e) => e.id === row.errand), cell, i);
      // the box: grey while it takes no press of its own (a task of steps with one still to do, a locked one), ringed while it asks
      const asking = this.deskAsking === key;
      // while it asks, the box already shows what the second press makes of it (ticked, or empty again), ringed in gold
      const painted = tickBox(asking ? (row.box === 'tick' ? 'ticked' : 'open') : (state[row.state] ?? 'open'));
      const grey = row.box === 'grey' || row.locked;
      const boxed = centred(cell.box, grey ? greyed(painted) : asking ? ringed(painted, this.deskAskLeft()) : painted, `desk:box:${i}:${row.state}${grey ? ':grey' : ''}${this.deskAsking === key ? ':asking' : ''}`);
      if (asking) this.shrinkRing(boxed, painted);
      const box = row.box;
      if (box === 'tick' || box === 'untick') {
        // the box takes presses from the end of the name to the sheet's edge, wider than it is drawn (ergonomics review)
        const reach = { x: rectRight(cell.name) + 1, y: cell.box.y, w: rectRight(l.sheet) - 2 - rectRight(cell.name), h: cell.box.h };
        presses.push(this.button({
          ...rectCentre(reach), label: t(box === 'tick' ? 'errands.desk.tick' : 'errands.desk.untick', { task: parentText(row.words) }), picture: createBitmap(reach.w, reach.h),
          onClick: () => this.pressDeskBox(key, box, row.errand, row.step),
        }));
      }
      // a press on the name: a task of steps opens or closes; any other opens the list's sheet (a piece to practice opens there)
      const nameRect = { x: cell.picture.x, y: cell.name.y - 2, w: rectRight(cell.name) - cell.picture.x, h: cell.name.h + 4 };
      presses.push(this.button({
        ...rectCentre(nameRect), label: t('errands.desk.open', { task: parentText(row.words) }), picture: createBitmap(nameRect.w, nameRect.h),
        onClick: () => {
          if (row.kind === 'errand' && row.steps !== undefined) {
            this.deskExpanded = this.deskExpanded === row.errand ? null : row.errand;
            this.deskAsking = null;
            this.redraw();
          } else this.showSheet(true);
        },
      }));
    });
    // the clock with the day's repeating errands on its dial (ft_Y_17.AC31), its quarters numbered; the level beside it
    centred(l.clock, clockFace(l.clock.w * ART_DETAIL, board.clock.minute, board.marks), `desk:clock:${board.marks.map((m) => `${m.minute}${m.done ? '+' : '-'}${m.colour}`).join(',')}`);
    const hub = { x: l.clock.x + l.clock.w / 2, y: l.clock.y + l.clock.h / 2 }, reach = l.clock.w / 2 - 12;
    ['12', '3', '6', '9'].forEach((n, k) => {
      const x = hub.x + Math.sin((k * Math.PI) / 2) * reach, y = hub.y - Math.cos((k * Math.PI) / 2) * reach;
      this.label(0, Math.round(y - CAP_HEIGHT / 2), n, C.ink, { shadow: false }).centerAt(x);
    });
    centred(l.level.picture, rankBadge(board.level), 'desk:level');
    this.label(l.level.number.x, l.level.number.y, String(board.level), C.ink, { shadow: false }).setName(`desk:level:${board.level}`);
    const bar = (r: Rect, share: number, fill: number, name: string) => {
      const b = createBitmap(r.w, r.h);
      const full = Math.round(Math.max(0, Math.min(1, share)) * r.w);
      // an outlined frame, so an empty bar still shows where it fills
      for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) b.pixels[y * r.w + x] = x < full ? fill : x === 0 || y === 0 || x === r.w - 1 || y === r.h - 1 ? C.umberDark : C.clear;
      this.root.add(new PixelImage(this, r.x, r.y, b).setName(name));
    };
    bar(l.xp, board.progress, C.gold, 'desk:xp');
    // each day's bar grows to its minutes against the week's most (at least 30), its whole minutes over it
    const most = Math.max(30, ...board.minutes);
    board.minutes.forEach((m, i) => {
      const day = l.days[i]!;
      const tall = Math.round((m / most) * day.bar.h);
      const b = createBitmap(day.bar.w, day.bar.h);
      for (let y = 0; y < day.bar.h; y++) {
        for (let x = 0; x < day.bar.w; x++) {
          const edge = x === 0 || x === day.bar.w - 1 || y === day.bar.h - 1;
          b.pixels[y * day.bar.w + x] = y >= day.bar.h - tall ? (i === board.today ? C.gold : C.leaf) : edge ? (i === board.today ? C.goldDark : C.umberDark) : C.clear;
        }
      }
      this.root.add(new PixelImage(this, day.bar.x, day.bar.y, b).setName(`desk:day:${i}`));
      this.label(0, day.number.y, String(Math.round(m)), i === board.today ? C.goldDark : C.ink, { shadow: false }).setName(`desk:minutes:${i}`).centerAt(day.number.x + day.number.w / 2);
      // the desk paints each day's mark in ink; today's is gold over it
      if (i === board.today) centred(day.mark, dayMark(i, C.goldDark), `desk:today:${i}`);
    });
    this.deskNotices(board, l);
    return presses;
  }

  /** A row's name on the desk's list of tasks, with a task of steps's marks and the line down its opened steps (ft_Y_17.AC37). */
  private deskName(row: DeskRow, errand: DeskErrand | undefined, cell: DeskBoardLayout['errands'][number], i: number): void {
    // the name: a step sits in from its task's name; a task of steps has its open or closed mark before it and a dot for each step after
    const left = row.kind === 'step' ? cell.name.x + 8 : cell.name.x + 1;
    const right = rectRight(cell.name) - (row.snippet && row.progress ? measure(drawnText(this.goalMark(row.snippet, row.progress))) + 10 : 0);
    const doneSteps = row.steps !== undefined ? errand?.steps?.filter((p) => p.state === 'ticked' || p.state === 'confirmed').length ?? 0 : 0;
    const mark = row.steps !== undefined ? foldMark(row.expanded === true) : null, dots = row.steps !== undefined ? stepDots(doneSteps, row.steps) : null;
    const cells = (b: Bitmap | null) => (b ? Math.ceil(b.width / ART_DETAIL) + 2 : 0);
    const from = left + cells(mark), name = clipToWidth(parentText(row.words), Math.max(8, right - from - cells(dots)), (x) => measure(drawnText(x)));
    this.label(from, cell.name.y + Math.floor((cell.name.h - CAP_HEIGHT) / 2), name, C.ink, { shadow: false }).setName(`desk:name:${i}:${rowKey(row)}`);
    const middle = (b: Bitmap) => cell.name.y * ART_DETAIL + Math.floor((cell.name.h * ART_DETAIL - b.height) / 2);
    if (mark) this.fineImage(left * ART_DETAIL, middle(mark), mark).setName(`desk:fold:${i}:${row.expanded ? 'open' : 'closed'}`);
    if (dots) this.fineImage((from + measure(drawnText(name)) + 4) * ART_DETAIL, middle(dots), dots).setName(`desk:steps:${i}:${doneSteps}/${row.steps}`);
    // a thin line down the opened task's steps, under its mark
    if (row.kind === 'step') {
      const line = createBitmap(1, DESK_BOARD.row * ART_DETAIL);
      line.pixels.fill(C.ink);
      this.fineImage((cell.name.x + 4) * ART_DETAIL, middle(line), line).setName(`desk:stepLine:${i}`);
    }
  }

  /**
   * A press on a box of the desk's table (ft_Y_17.AC37): the first press rings the box and asks, a second press on it within
   * `DESK_ASK_MS` ticks or unticks it; a press on another box asks there instead.
   */
  private pressDeskBox(key: string, box: 'tick' | 'untick', errand: string, step: string | undefined): void {
    const list = this.deskBoard?.list;
    if (!list) return;
    const press = boxPress(this.deskAsking, key);
    this.deskAsking = press.asking;
    this.deskAskTimer?.remove();
    this.deskAskTimer = null;
    this.deskRingTimer?.remove();
    if (press.asking) {
      this.deskAskTimer = this.time.delayedCall(DESK_ASK_MS, () => {
        this.deskAskTimer = null;
        if (this.deskAsking === key) { this.deskAsking = null; this.redraw(); }
      });
      this.redraw();
      return;
    }
    if (press.act) void this.changeErrands((b) => (box === 'tick' ? tickErrand : untickErrand)(b, list, errand, step));
  }

  /** A snippet's goal, its tempo in the beat of its piece (core_09.AC74); in quarters when the piece is not there. */
  private goalMark(snippet: Snippet, progress: SnippetProgress): string {
    const chart = contextOf(this).pieces.find(snippet.piece)?.chart;
    return snippetGoalMark(snippet, progress, chart ? beatQuarters(chart.meterMap[0]!, chart.ppq) : 1);
  }

  /** The share of the asking's time left, 1 to 0. */
  private deskAskLeft(): number {
    return this.deskAskTimer ? 1 - this.deskAskTimer.getProgress() : 0;
  }

  /** The asking box's ring drawn shorter as the time to press again runs out, while the box is on the screen. */
  private shrinkRing(image: PixelImage, painted: Bitmap): void {
    this.deskRingTimer?.remove();
    this.deskRingTimer = this.time.addEvent({ delay: DESK_ASK_MS / 24, loop: true, callback: () => {
      if (image.active) image.setBitmap(ringed(painted, this.deskAskLeft()));
      else this.deskRingTimer?.remove();
    } });
  }

  /**
   * A snippet's goal on the desk's list (ft_Y_21 rule 6): in a slab of its own between the picture and the tick box, as the list
   * sheet has it, gold once reached.
   */
  private deskGoal(snippet: Snippet, progress: SnippetProgress, cell: Rect, i: number): void {
    const reached = goalReached(snippet, progress);
    // the goal as the list sheet writes it, whole: the slab grows leftward from the cell's right edge, over the row's empty middle
    const text = this.goalMark(snippet, progress);
    const w = measure(drawnText(text)) + 8, x = cell.x + cell.w + 12 - w;
    this.fineImage(x * ART_DETAIL, cell.y * ART_DETAIL, goalPlate(w, cell.h, reached, ART_DETAIL)).setName(`desk:goal:${i}:${reached ? 'reached' : 'open'}`);
    this.label(x + 4, cell.y + Math.floor((cell.h - CAP_HEIGHT) / 2), text, reached ? C.gold : C.cream, { shadow: false }).setName(`desk:goalText:${i}:${text}`);
  }

  /**
   * The teacher's pieces on the desk's notices (ft_Y_17.AC12): each piece's name, its level as a bar against the expected
   * one (a tick; green when it reaches it, gold below; empty before enough plays) and the days left to its deadline, red in
   * the last three. Numbers and marks only.
   */
  private deskNotices(board: StudentBoard, l: DeskBoardLayout): void {
    const { pieces } = contextOf(this);
    board.notices.forEach((n, i) => {
      const at = l.notices[i];
      if (!at) return;
      const chart = pieces.find(n.piece)?.chart;
      // AX-3 provisional: a name too long for its notice is cut with the cut mark, as a player's name is
      const title = clipToWidth(chart ? pieceTitle(chart) : n.piece, at.title.w, (s) => measure(drawnText(s)));
      this.label(at.title.x, at.title.y, title, C.ink, { shadow: false }).setName(`desk:notice:${i}:${n.piece}`);
      const bar = createBitmap(at.level.w * ART_DETAIL, at.level.h * ART_DETAIL);
      const full = n.level === null ? 0 : Math.round(Math.min(1, n.level / 100) * bar.width);
      const tick = Math.min(bar.width - 1, Math.round((Math.min(100, n.expected) / 100) * bar.width));
      for (let y = 0; y < bar.height; y++) {
        for (let x = 0; x < bar.width; x++) bar.pixels[y * bar.width + x] = x === tick || x === tick + 1 ? C.ink : x < full ? ((n.level ?? 0) >= n.expected ? C.leaf : C.gold) : C.clear;
      }
      this.fineImage(at.level.x * ART_DETAIL, at.level.y * ART_DETAIL, bar).setName(`desk:notice:${i}:level`);
      this.label(at.days.x, at.days.y, String(n.daysLeft), n.daysLeft <= 3 ? C.redDark : C.ink, { shadow: false }).setName(`desk:notice:${i}:days:${n.daysLeft}`);
    });
  }

  /** The errands kept in the backpack: the list being done (it opens the sheet), the errand coins, the tokens (ft_Y_17.AC5). */
  private errandItems(): ToolbarItem[] {
    const book = this.errandBook;
    if (!book) return [];
    const kept = errandsInBackpack(book, contextOf(this).profiles.profile.id);
    const items: ToolbarItem[] = [];
    if (kept.list) items.push({ label: t('errands.backpack.list'), tooltip: t('errands.backpack.list'), onClick: () => this.showSheet(true) });
    // coins and tokens asked to be cashed in stay, dim, until the parent pays or gives them (ft_Y_17.AC6)
    // the coins free to ask and the coins waiting at home are two stacks, each with its count
    const free = kept.errandCoins - kept.coinsAsked;
    if (free > 0) {
      const coins = t('errands.backpack.coins', { n: free });
      items.push({ label: coins, tooltip: coins, icon: errandCoinPicture(free), fineIcon: true, onClick: () => this.openCashIn({ kind: 'errand-coins' }, withHome(errandCoinPicture(free), ART_DETAIL), t('errands.cashIn.askCoins', { n: free })) });
    }
    if (kept.coinsAsked > 0) {
      const coins = t('errands.backpack.coins', { n: kept.coinsAsked });
      items.push({ label: t('errands.backpack.waiting', { item: coins }), tooltip: t('errands.backpack.waiting', { item: coins }), icon: withHome(errandCoinPicture(kept.coinsAsked), ART_DETAIL), fineIcon: true, disabled: true, onClick: () => undefined });
    }
    for (const token of kept.tokens) {
      const name = t(`errands.token.${token.token}` as TextKey);
      items.push(token.asked
        ? { label: t('errands.backpack.waiting', { item: name }), tooltip: t('errands.backpack.waiting', { item: name }), icon: withHome(tokenPicture(token.token), ART_DETAIL), fineIcon: true, disabled: true, onClick: () => undefined }
        : { label: name, tooltip: name, icon: tokenPicture(token.token), fineIcon: true, onClick: () => this.openCashIn({ kind: 'token', list: token.list }, withHome(tokenPicture(token.token), ART_DETAIL), t('errands.cashIn.askToken', { token: name })) });
    }
    return items;
  }

  /** The list the parent let take over the screen, while it is not done: the sheet stays and nothing else is reachable. */
  private takenOver(): ErrandList | undefined {
    return this.errandBook ? takeoverList(this.errandBook, contextOf(this).profiles.profile.id, Date.now()) ?? this.othersBlock() : undefined;
  }

  /** The sheet is drawn while open, except under the door's question (ft_Y_17.AC44). */
  private sheetDrawn(): boolean {
    return this.sheetOpen && !this.leaveOpen;
  }

  /** Another player's block, which holds this player's game too unless they are a power user (ft_Y_17.AC44). */
  private othersBlock(): ErrandList | undefined {
    const context = contextOf(this);
    const me = context.profiles.profile.id;
    if (!this.errandBook || context.powerUsers.fullAccess(me)) return undefined;
    const list = gameBlock(this.errandBook, Date.now());
    return list && list.player !== me ? list : undefined;
  }

  private showSheet(open: boolean): void {
    if (!open && this.takenOver()) return;
    if (open) this.closeMenu();
    if (open && !this.sheetOpen) this.sheetOpenedAt = this.time.now;
    this.sheetOpen = open;
    this.redraw();
  }

  /**
   * The list sheet over the room (ft_Y_17.AC4): per errand its picture, the parent's words and a big tick box the student
   * ticks and unticks; a confirmed box is sealed, a sent-back one red and empty. The prize is not shown: the student sees it only when the carrier hands it over. The cross at its corner, Esc or a press beside it closes it.
   */
  private errandSheet(): PixelButton[] {
    const book = this.errandBook;
    const list = book ? errandsInBackpack(book, contextOf(this).profiles.profile.id).list : null;
    // another player's block covers this player's screen too, with nothing to press: only the parent lifts it (ft_Y_17.AC44)
    const others = list ? undefined : this.othersBlock();
    if (others) {
      this.blockShown = true;
      return this.blockOverlay(others, {});
    }
    if (!list) {
      this.sheetOpen = false;
      this.blockShown = false;
      return [];
    }
    this.blockShown = list.block !== undefined;
    if (list.block) return this.blockOverlay(list, list.block);
    // one line for each errand and, under it, one for each of its steps (ft_Y_17.AC23)
    const lines = list.errands.flatMap((e) => [{ e, step: undefined as ErrandStep | undefined }, ...(e.steps ?? []).map((step) => ({ e, step }))]);
    const w = SHEET.w, h = SHEET.pad * 2 + lines.length * SHEET.row;
    // the sheet is the desk's notebook with its cover folded back: the cover and spine take the left, the rows lie on the page
    const spine = Math.ceil(PAGE_FROM / ART_DETAIL), x0 = Math.floor((this.px.width - w - spine) / 2), x = x0 + spine;
    const y = Math.max(this.cornerStrip.rows + 2, Math.floor((this.mainRows - h) / 2));
    const outside = this.add.rectangle(0, 0, this.px.width, this.px.height, 0x000000, 0).setOrigin(0, 0).setInteractive();
    // the press that opened it, or a bounce of it, does not close it again
    outside.on('pointerup', () => { if (this.time.now - this.sheetOpenedAt >= DOUBLE_TAP_MS) this.showSheet(false); });
    this.root.add(outside);
    const rules = lines.slice(1).map((_, i) => (SHEET.pad + (i + 1) * SHEET.row) * ART_DETAIL - 1);
    this.fineImage(x0 * ART_DETAIL, y * ART_DETAIL, notebookSheet((w + spine) * ART_DETAIL, h * ART_DETAIL, rules)).setInteractive().setName('errandSheet');
    this.sheetClock(list, x + w, y);
    const room = w - SHEET.pad * 2 - SHEET.picture - SHEET.box - 10;
    const buttons = lines.flatMap(({ e, step }, i) => {
      const top = y + SHEET.pad + i * SHEET.row;
      // a step stands under its errand's words, a small ink dash before it
      if (step) {
        const indent = x + SHEET.pad + SHEET.picture + 4;
        const dash = createBitmap(3, 1);
        dash.pixels.fill(C.ink);
        this.root.add(new PixelImage(this, indent, top + 6, dash).setName('errandStepDash'));
        const words = parentText(step.words);
        this.label(indent + 6, top + 3, words, C.ink, { maxWidth: room - 6, shadow: false });
        return [this.tickRow(list.id, e.id, step.id, step, words, indent, top, x + w - SHEET.pad - indent)];
      }
      // an errand of a repeating list has its list's colour as a square behind its picture, as its mark on the desk's clock (ft_Y_17.AC31)
      if (e.colour !== undefined) this.fineImage((x + SHEET.pad) * ART_DETAIL - 2, top * ART_DETAIL - 2, repeatTile(e.colour, SHEET.picture * ART_DETAIL + 4)).setName(`errandColour:${e.id}:${e.colour}`);
      // its painted picture in the picture's cell (24 fine pixels in 26), or the cell left empty: a picture is attached or not
      if (e.picture) {
        const picture = e.picture === 'snippet' ? snippetPicture() : (ERRAND_PICTURES[e.picture] ?? ERRAND_PICTURES.other)();
        this.fineImage((x + SHEET.pad) * ART_DETAIL + 1, top * ART_DETAIL + 1, picture).setName(`errandPicture:${e.picture}`);
      }
      // a snippet mission (ft_Y_21): its bars after the piece's name and its goal in a cell of its own, the count in gold
      // once the goal is reached; the row opens it to practise
      const mission = e.snippet && e.progress ? { snippet: e.snippet, progress: e.progress } : null;
      const goal = mission ? this.goalMark(mission.snippet, mission.progress) : '';
      // the parent's words start with a capital, as the game's own lines do, however they were typed
      const words = parentText(e.words);
      const chart = mission && contextOf(this).pieces.find(mission.snippet.piece)?.chart;
      const bars = mission && printedSpan(mission.snippet, chart ? printedNumbers(chart) : 1);
      const named = bars ? `${words} ${bars.from}-${bars.to}` : words;
      const shown = mission ? `${named} ${goal}` : words;
      const plateW = mission ? measure(drawnText(goal)) + 8 : 0;
      this.label(x + SHEET.pad + SHEET.picture + 4, top + 3, named, C.ink, { maxWidth: room - (mission ? plateW + 4 : 0), shadow: false });
      if (mission) {
        const reached = goalReached(mission.snippet, mission.progress);
        const px = x + w - SHEET.pad - SHEET.box - 4 - plateW;
        this.fineImage(px * ART_DETAIL, top * ART_DETAIL, goalPlate(plateW, SHEET.box, reached, ART_DETAIL)).setName(`snippetGoal:${reached ? 'reached' : 'open'}`);
        this.label(px + 4, top + 4, goal, reached ? C.gold : C.cream, { shadow: false }).setName(`snippetGoalText:${goal}`);
      }
      if (mission) {
        const row = createBitmap(w - SHEET.pad * 2, SHEET.box);
        this.sheetBox(playBox(tickState(e.state)), x + w - SHEET.pad - SHEET.box, top).setName(`errandPlay:${e.id}:${e.state}`);
        const chart = contextOf(this).pieces.find(mission.snippet.piece)?.chart;
        return [this.button({
          x: x + SHEET.pad + row.width / 2, y: top + SHEET.box / 2, width: row.width, height: SHEET.box, label: shown, picture: row,
          // a confirmed snippet is done; a piece no longer here, or now too short for the bars, cannot be opened (ft_Y_21.AC1)
          disabled: e.state === 'confirmed' || !chart || !snippetFits(mission.snippet, chart.bars.length),
          onClick: () => {
            if (!chart) return;
            const at = snippetPractice(mission.snippet, mission.progress, chart.tempoMap[0]!.bpm);
            startScene(this, 'practice', { chartId: chart.id, section: at.section, percent: at.percent, snippet: { list: list.id, errand: e.id, ...mission } });
          },
        })];
      }
      // an errand split into steps is not pressed itself: until it is done it shows how many of its steps are, as a count
      // and not a box, so it does not look pressable (ft_Y_17.AC23)
      if (e.steps) {
        if (e.state === 'confirmed') this.sheetBox(tickBox('confirmed'), x + w - SHEET.pad - SHEET.box, top).setName(`errandBox:${e.id}:${e.state}`);
        else this.label(0, top + 1, `${e.steps.filter((p) => p.state === 'confirmed').length}/${e.steps.length}`, C.ink, { shadow: false }).setName(`errandBox:${e.id}:${e.state}`).centerAt(x + w - SHEET.pad - SHEET.box / 2);
        return [];
      }
      return [this.tickRow(list.id, e.id, undefined, e, words, x + SHEET.pad, top, w - SHEET.pad * 2)];
    });
    // the way out in sight: a cross on a tab at the sheet's top right corner, none while the list holds the screen
    if (!this.takenOver()) buttons.push(this.button({ x: x + w + SHEET.tab / 2, y: y + SHEET.tab / 2, width: SHEET.tab, height: SHEET.tab, label: t('errands.sheet.close'), icon: TOOL_ICONS.close, iconOnly: true, tooltip: t('errands.sheet.close'), onClick: () => this.showSheet(false) }));
    return buttons;
  }

  /**
   * The game blocked by the parent (ft_Y_17.AC38): the whole screen covered, the parent's text in big letters in its middle,
   * and under it the button with the parent's words; pressed, it waits for the parent (its words then with ?), unless the
   * parent confirmed it before, and the game is free again. With no button words there is nothing to press. A time set shows
   * as the sheet's clock does, and the block ends by itself when it is up.
   */
  private blockOverlay(list: ErrandList, block: NonNullable<ErrandList['block']>): PixelButton[] {
    const errand = list.errands[0];
    if (!errand) return [];
    const cover = createBitmap(this.px.width, this.px.height);
    cover.pixels.fill(C.night);
    this.root.add(new PixelImage(this, 0, 0, cover).setInteractive().setName('blockCover'));
    const text = parentText(errand.words);
    const room = this.px.width - 40;
    // big letters (twice the size) wrapped to the screen, the block of lines centred
    const lines = wrap(text, room / 2);
    const tall = lines.length * LINE_HEIGHT * 2;
    const top = Math.max(this.cornerStrip.rows + 4, Math.floor((this.px.height - tall - (block.button ? 40 : 0)) / 2));
    lines.forEach((line, i) => {
      this.label(Math.floor((this.px.width - measure(drawnText(line)) * 2) / 2), top + i * LINE_HEIGHT * 2, line, C.cream, { big: true }).setName(`blockText:${i}`);
    });
    this.sheetClock(list, this.px.width - 8, this.cornerStrip.rows + 14);
    if (!block.button) return [];
    const waiting = errand.state === 'ticked';
    const words = parentText(block.button);
    const width = Math.min(this.px.width - 40, Math.max(80, measure(drawnText(words)) * 2 + 24));
    return [this.button({
      x: this.px.width / 2, y: top + tall + 24, width, height: 26, big: true, main: true,
      label: waiting ? `${words} ?` : words, disabled: waiting || errand.state === 'confirmed',
      onClick: () => void this.changeErrands((b) => tickErrand(b, list.id, errand.id)),
    })];
  }

  /**
   * A deliverer's list on its clock (ft_Y_17.AC26): a clock face and the minutes and seconds left over the sheet's top right,
   * in orange with the grace period's number once the time itself is over, red at time's end. Numbers only (d312). The
   * sheet is drawn again each second while it is open.
   */
  private sheetClock(list: ErrandList, right: number, top: number): void {
    const clock = clockOf(list, Date.now());
    if (!clock) {
      this.clockTick?.remove();
      this.clockTick = null;
      return;
    }
    const secs = Math.ceil(clock.left / 1000);
    const text = `${clock.grace > 0 ? `+${clock.grace} ` : ''}${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    const colour = clock.over ? C.red : clock.grace > 0 ? C.orange : C.cream;
    const width = measure(drawnText(text)) + 14;
    this.root.add(new PixelImage(this, right - width, top - 11, clockPicture(clock.over ? C.red : undefined)).setName(`errandClock:${clock.over ? 'over' : clock.grace}`));
    this.label(right - width + 12, top - 11, text, colour).setName('errandClockText');
    this.clockTick ??= this.time.addEvent({ delay: 1000, loop: true, callback: () => { if (this.sheetOpen && this.sys.isActive()) this.redraw(); } });
  }

  /**
   * One line of the list sheet the student ticks (ft_Y_17.AC4, AC22, AC23): an errand with no steps, or a step. The whole
   * line is the press (picture, words and box), so a small hand cannot miss the box at the line's far end. A tick waits for
   * the parent (`?`), counts at once (a free one), or, locked, cannot be made: the box holds a padlock and the press does nothing.
   */
  private tickRow(listId: string, errandId: string, stepId: string | undefined, item: Pick<ErrandStep, 'state' | 'tick'>, words: string, left: number, top: number, width: number): PixelButton {
    const locked = item.tick === 'locked';
    const untickable = item.state === 'ticked' || (item.state === 'confirmed' && item.tick === 'free');
    const toggle = locked ? null : untickable ? untickErrand : item.state === 'confirmed' ? null : tickErrand;
    const row = createBitmap(width, SHEET.box);
    const box = this.sheetBox(tickBox(tickState(item.state), locked), left + width - SHEET.box, top);
    const button = this.button({
      x: left + row.width / 2, y: top + SHEET.box / 2, width: row.width, height: SHEET.box, label: words, picture: row, disabled: toggle === null,
      onClick: () => { if (toggle) void this.changeErrands((b) => toggle(b, listId, errandId, stepId)); },
    });
    if (!toggle) this.shakes(box, { x: left, y: top, w: width, h: SHEET.box });
    return button;
  }

  /** A press on a row that takes none (locked, or done at home) shakes its box a little, so the press is seen to have come (ft_Y_17.AC23). */
  private shakes(box: PixelImage, over: Rect): void {
    const press = this.add.zone(over.x, over.y, over.w, over.h).setOrigin(0).setInteractive();
    this.root.add(press);
    const at = box.x;
    let since = 0, shaking: Phaser.Time.TimerEvent | null = null;
    press.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.button !== 0 || shaking) return;
      since = this.time.now;
      shaking = this.time.addEvent({ delay: 16, loop: true, callback: () => {
        const past = this.time.now - since;
        if (box.active) box.setX(at + shakeOffset(past));
        if (box.active && past < SHAKE.ms) return;
        shaking?.remove();
        shaking = null;
      } });
    });
  }

  /** A painted tick or play box (28 fine pixels) laid in a row's box cell, its top left at (x, y) in layout cells. */
  private sheetBox(box: Bitmap, x: number, y: number): PixelImage {
    return this.fineImage(x * ART_DETAIL, y * ART_DETAIL, box);
  }

  /** The errands as the room shows them now, for the tests and the demo. */
  get errandsShown(): { call: CarrierCall['kind'] | null; saying: string | null; asking: boolean; sheet: boolean } {
    return { call: this.errandCall()?.kind ?? null, saying: this.carrierLine?.text ?? null, asking: this.carrierLine?.ask ?? false, sheet: this.sheetOpen };
  }

  /** Test handle: the carriers that come to the door instead of calling (ft_Y_17.AC19); the room is drawn again. */
  doorCarriersForTest(door: readonly string[]): void {
    this.doorCarriers = door;
    this.redraw();
  }

  /** Test and demo handle: the carrier pressed, as a press on it does. */
  pressCarrierNow(): Promise<void> {
    return this.pressCarrier();
  }

  /** Test and demo handle: the list sheet opened, as the list in the backpack opens it. */
  openErrandSheet(): void {
    this.showSheet(true);
  }

  /** Test and demo handle: the desk as it shows now: busy with a list, a board to press, and its close-up when open. */
  get deskShown(): { busy: boolean; board: boolean; closeUp: StudentBoard | null } {
    return { busy: this.deskBusy(), board: this.boardHere(), closeUp: this.deskBoard };
  }

  /** Test and demo handle: the cash-in ask as it shows now (its question), or null. */
  get cashInShown(): string | null {
    return this.cashIn?.question ?? null;
  }

  /** Test and demo handle: Play it on the carrier's ask. */
  playCarrierNow(): void {
    const call = this.errandCall();
    if (call?.kind === 'deliver' && this.carrierLine?.ask) this.playForCarrier(call.list);
  }

  /**
   * The telephone's call now (ft_1_34, core_16 rule 6): the teacher's piece or an assigned lesson it is about and whether it
   * rings; null when it is quiet. The assigned lessons are read from the road (empty until it is read).
   */
  private call(curriculum: Curriculum | null = this.curriculum): TelephoneCall | null {
    if (curriculum === null) return null;
    const { pieces, profiles } = contextOf(this);
    const chart = (id: string) => pieces.find(id)?.chart;
    return telephoneCall(curriculum, {
      known: (id) => chart(id) !== undefined,
      learned: (id) => pieceLearned(chart(id)!, profiles.learnProgressOf(id), profiles.learnSettings),
      begun: (id) => profiles.learnProgressOf(id).lastDay !== null,
    }, { assigned: this.road?.assigned ?? [], roads: this.road ? roadMap(this.road) : new Map() });
  }

  /** Test handle: what the telephone's call is about now, or null. */
  get phoneNow(): { kind: 'piece' | 'lesson'; id: string; ringing: boolean } | null {
    const call = this.call();
    return call === null ? null : { kind: call.kind, id: call.kind === 'lesson' ? call.lesson : call.piece, ringing: call.ringing };
  }

  /**
   * The old telephone on the round table (ft_1_34), painted into the room's picture: it rings (arcs of sound beside it, near
   * then far, in turn) while the teacher's curriculum holds a piece
   * whose learning has not begun; pressed, it opens the piece of its call to be learned bar by bar. Pressed while there is
   * no piece to learn, Kiur says it is quiet. `place` is its box in the plan, in layout cells of the picture.
   */
  private phone(at: Rect, place: Rect): void {
    const call = this.call();
    const errand = this.errandRing !== null || this.phoneErrand() !== null;
    const r = { x: at.x + place.x, y: at.y + place.y, w: place.w, h: place.h };
    this.phoneRect = r;
    this.phoneTop = { x: r.x + Math.round(r.w / 2), y: r.y };
    this.button({
      ...rectCentre(r), label: t(this.boardRing ? 'room.phone.ringing.board' : errand ? 'room.phone.ringing.errand' : call?.ringing ? (call.kind === 'lesson' ? 'room.phone.ringing.lesson' : 'room.phone.ringing') : 'room.phone'), picture: createBitmap(r.w, r.h),
      onClick: () => {
        if (this.over || this.talk || this.cardOpen || this.standOpen || this.kiurOpen || this.meetOver || this.tunesOpen || this.leaveOpen || this.introStage) return;
        // ringing for an open task on the whiteboard: the press answers it and the tasks show (ft_Y_17.AC40)
        if (this.boardRing) {
          this.stopErrandRing();
          this.showBoard();
          return;
        }
        // ringing for a new errand: the press answers it and opens the desk, where the errands lie (ft_Y_17.AC18)
        if (this.errandRing || this.phoneErrand()) {
          void this.answerPhone();
          return;
        }
        const now = this.call();
        // the deliverers the parent offered, as bubbles to call (ft_Y_17.AC25), with the teacher's call among them
        if (!now?.ringing && (this.offered().length > 0 || this.openTasks().length > 0)) {
          this.showBoard();
          return;
        }
        // a lesson's call opens the lesson, a piece's its learning bar by bar; with no call and no deliverer it does nothing
        if (now) this.answerTeacher(now);
      },
    });
  }

  /** The teacher's call answered: a lesson opens, a piece's learning bar by bar. */
  private answerTeacher(now: TelephoneCall): void {
    if (now.kind === 'lesson') startScene(this, 'lesson', { id: now.lesson });
    else startScene(this, 'practice', { chartId: now.piece, learn: true });
  }

  /** The deliverers the parent offered to this player (ft_Y_17.AC25). */
  private offered(): { deliverer: string; treat: string }[] {
    if (!this.errandBook) return [];
    return offersFor(this.errandBook, contextOf(this).profiles.profile.id).map((o) => ({ deliverer: o.deliverer, treat: treatOf(o.deliverer) ?? '' }));
  }

  /** The whiteboard's open tasks this player may take (ft_Y_17.AC40); none for a power user. */
  private openTasks(): BoardTask[] {
    const player = contextOf(this).profiles.profile.id;
    if (!this.errandBook || contextOf(this).powerUsers.fullAccess(player)) return [];
    return tasksFor(this.errandBook, player);
  }

  /**
   * The telephone's bubble (ft_Y_17.AC25): the whiteboard's open tasks first, each its picture on the board's colour with its
   * words (ft_Y_17.AC40); each deliverer offered as its head with its treat, named; the teacher's call
   * too when there is one. While a list is still open a press is still taken: the deliverer says why it cannot come yet
   * and that list opens on the desk (a dim head that took no press looked like a frozen game).
   */
  protected override bubbleOptions(): (ToolbarItem | null)[] | null {
    if (!this.phoneBubbleAt || !this.errandBook) return null;
    const tasks: ToolbarItem[] = this.openTasks().map((task) => {
      const words = parentText(task.errands.map((e) => e.words).join(', '));
      return { label: words, tooltip: words, icon: boardTaskIcon(task.errands[0]?.picture), onClick: () => void this.claimBoardTask(task) };
    });
    const items: ToolbarItem[] = [...tasks, ...this.offered().map(({ deliverer, treat }) => {
      const name = t(`errands.visitor.${deliverer}` as TextKey);
      return { label: name, tooltip: name, icon: delivererHead(deliverer, treat), onClick: () => void this.callDeliverer(deliverer) };
    })];
    const now = this.call();
    if (now) items.push({ label: t('room.phone.teacher'), tooltip: t('room.phone.teacher'), icon: ICONS.freePlay, onClick: () => this.answerTeacher(now) });
    return items;
  }

  /**
   * A deliverer called (ft_Y_17.AC25): its errands come into the backpack as the treat's price, it says so on the
   * telephone, and once that is read the desk opens with the list on it.
   */
  private async callDeliverer(deliverer: string): Promise<void> {
    const visit = this.worldVisit;
    const player = contextOf(this).profiles.profile.id;
    if (this.deliveryWaits({ kind: 'visitor', id: deliverer as 'pizza-courier' }, visit)) return;
    const id = `l-${Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('')}`;
    if (!(await this.changeErrands((b) => callDeliverer(b, player, deliverer, id, Date.now()), visit))) {
      // refused (a list came meanwhile, or the laptop did not take it): say why rather than nothing
      if (this.sys.isActive() && visit === this.worldVisit) {
        await this.readErrands(visit);
        if (!this.deliveryWaits({ kind: 'visitor', id: deliverer as 'pizza-courier' }, visit)) this.redraw();
      }
      return;
    }
    if (!this.sys.isActive() || visit !== this.worldVisit) return;
    const treat = treatOf(deliverer);
    // the price is said from the telephone first, read in full; then the desk opens with the list on it
    this.sayCarrier({ kind: 'visitor', id: deliverer as 'pizza-courier' }, t('errands.offer.price', { treat: treat ? t(`errands.token.${treat}` as TextKey) : '' }), false, () => void this.openListAfterCall(visit));
    this.redraw();
  }

  /**
   * A deliverer called while the player still has a list open (ft_Y_17.AC25): it cannot come yet, says so from the telephone
   * (finish that list first, or wait for home to confirm the ticks), and that list opens on the desk. False with no list open.
   */
  private deliveryWaits(carrier: Carrier, visit: number): boolean {
    const open = this.errandBook ? openListOf(this.errandBook, contextOf(this).profiles.profile.id) : undefined;
    if (!open) return false;
    // a list still to hand over is the telephone's own call: answered, it lies on the desk
    if (open.state === 'sent') {
      void this.answerPhone();
      return true;
    }
    const ticked = open.errands.every((e) => e.state === 'ticked' || e.state === 'confirmed' || e.tick === 'locked');
    this.sayCarrier(carrier, t(ticked ? 'errands.offer.waitHome' : 'errands.offer.finishFirst'), false, () => void this.openListAfterCall(visit));
    this.redraw();
    return true;
  }

  /**
   * An open task taken from the whiteboard (ft_Y_17.AC40): it is this player's list, in the backpack at once; its carrier says
   * so from the telephone and the desk opens with it. Another player took it first: it is gone from the bubble, nothing else.
   */
  private async claimBoardTask(task: BoardTask): Promise<void> {
    const visit = this.worldVisit;
    const player = contextOf(this).profiles.profile.id;
    if (this.deliveryWaits(task.carrier, visit)) return;
    const id = `l-${Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('')}`;
    if (!(await this.changeErrands((b) => claimTask(b, task.id, player, id), visit))) {
      if (this.sys.isActive() && visit === this.worldVisit) {
        await this.readErrands(visit);
        if (!this.deliveryWaits(task.carrier, visit)) this.redraw();
      }
      return;
    }
    if (!this.sys.isActive() || visit !== this.worldVisit) return;
    this.sayCarrier(task.carrier, t('errands.board.claimed'), false, () => void this.openListAfterCall(visit));
    this.redraw();
  }

  /** The called deliverer's list on the desk, open as its sheet, unless the room was left or something else opened meanwhile. */
  private async openListAfterCall(visit: number): Promise<void> {
    if (visit !== this.worldVisit || this.deskBoard || this.over || this.talk || this.cashIn) return this.redraw();
    await this.openDesk();
    if (this.deskBoard) this.showSheet(true);
  }

  /**
   * A piece picked for Kiur's questions: they open once the piece is learned (ft_1_32 rule 15); before that he says to learn
   * it with him first, and nothing is played. With learning off (`?learn=0`) every piece may be asked about.
   */
  private kiurQuestions(head: { x: number; y: number }, piece: string): void {
    const { pieces, profiles, flags } = contextOf(this);
    const chart = pieces.find(piece)?.chart;
    if (!chart) return;
    if (flags.learn && !pieceLearned(chart, profiles.learnProgressOf(chart.id), profiles.learnSettings)) {
      this.openTalk([{ who: 'kiur', text: t('room.kiur.learnFirst', { piece: pieceTitle(chart) }) }]);
      this.redraw();
      return;
    }
    this.openTrainer({ who: 'kiur', chart, head }, () => this.redraw());
  }

  /**
   * Whether this visit goes on with the first-run intro (ft_1_31.AC1): back from one of its plays, or due for this player
   * (`introDue`, the `?intro=` switch; never while the game plays itself). A world that could not be read never starts it,
   * so it is not offered again and again with nothing kept.
   */
  private introDue(log: PracticeLog): boolean {
    const { flags, profiles } = contextOf(this);
    if (flags.autoplay) return false;
    // one asked for again in the help (ft_1_97) goes on whatever the page's switch says of the first one
    if (this.introNext !== null) return true;
    if (flags.intro === 'off') return false;
    if (!this.worldSaves && flags.intro !== 'force') return false;
    const played = profiles.profile.attempts.length > 0 || log.bars.length > 0;
    return introDue({ flags: this.world!.flags, played, mode: flags.intro });
  }

  /** The intro's lesson: the first bars of its piece as a piece of their own (no XP, `sliceChart`), or null in a build without it. */
  private lesson(): Chart | null {
    const { piece, first, last } = lessonBars(INTRO);
    const chart = contextOf(this).pieces.find(piece)?.chart;
    return chart && last < chart.bars.length ? sliceChart(chart, first, last) : null;
  }

  /** The intro's flags kept in the player's world (`intro.started`, `intro.done`), when the world can be saved. */
  private keepIntro(player: string, event: 'started' | 'done'): void {
    if (!this.world) return;
    this.world = { ...this.world, flags: introFlags(this.world.flags, event) };
    if (this.worldSaves) void this.watchSave(`world:${player}`, contextOf(this).profiles.saveWorld(player, this.world));
  }

  /**
   * One stage of the first-run intro in the room (ft_1_31.AC2, AC4): its steps said in runs, Kiur's under the spotlight
   * overlay (`IntroScene`), the teacher's from the doorway; then what follows (`afterRoom`): the next stage, a play on the
   * practice screen with the lesson, the teacher's questions over the room, or the end. Esc in a spotlight or a talk skips the rest of the
   * intro, kept as done (AX-3 provisional).
   */
  private async runIntro(player: string, stage: RoomStage, visit: number): Promise<void> {
    const lesson = this.lesson();
    this.introStage = stage;
    if (stage === 'tour') this.keepIntro(player, 'started');
    // the teacher stands in the doorway from her first line at the knock, and through the stages after it
    this.teacherHere = stage !== 'tour' && stage !== 'knock' && lesson !== null;
    this.redraw();
    const steps = roomSteps(INTRO, stage, lesson !== null);
    for (const run of stepRuns(steps)) {
      if (visit !== this.worldVisit) return;
      const read = run[0]!.who === 'kiur' ? await this.introSpotlight(run) : await this.introTalk(run);
      if (visit !== this.worldVisit) return;
      if (!read) return this.endIntro(player);
    }
    const next = afterRoom(INTRO, stage, lesson !== null);
    if (next.kind === 'room') return this.runIntro(player, next.stage, visit);
    // out to the map of Keri, where Kiur shows a place and the way home; it comes back at `AFTER_MAP`
    if (next.kind === 'map') {
      startScene(this, 'keriMap', { intro: true });
      return;
    }
    if (next.kind === 'done') return this.endIntro(player);
    if (lesson === null) return this.endIntro(player);
    if (next.kind === 'play') {
      // the lesson's bars as a section of the piece: practice, no XP, its bars kept in the log under the piece (core_03)
      const { piece, first, last } = lessonBars(INTRO);
      startScene(this, 'practice', { chartId: piece, section: { first, last }, intro: { stage: next.stage, passes: next.passes } });
      return;
    }
    // the teacher asks about the lesson's bars, on the whole piece so its bars go into the log under their own numbers
    const { piece, first, last } = lessonBars(INTRO), chart = contextOf(this).pieces.find(piece)?.chart;
    const over = () => {
      if (visit !== this.worldVisit) return;
      if (this.introSkipped) this.endIntro(player);
      else void this.runIntro(player, 'end', visit);
    };
    const head = this.teacherHead ?? { x: Math.round(this.px.width / 2), y: 20 };
    if (!chart || !this.openTrainer({ who: 'teacher', chart, head, within: { from: first, to: last } }, over)) over();
  }

  /** What is open over the room has its own help (ft_1_97 rule 6); a line that waits for an answer and the intro have none. */
  override helpTopic(): HelpTopic | null {
    if (this.introStage) return null;
    if (this.trainer) return 'exchange';
    if (this.book) return 'phraseBook';
    if (this.standOpen) return 'exercises';
    if (this.cardOpen) return 'yourCard';
    if (this.kiurOpen) return 'kiurBoard';
    if (this.meetOver) return 'meetBoard';
    return this.talk || this.tunesOpen || this.leaveOpen || this.sheetOpen || this.carrierLine?.ask || this.cashIn || this.deskBoard ? null : 'room';
  }

  override helpDoors(): readonly { label: string; open: () => void }[] {
    // the room anew, with nothing open over it
    return this.helpTopic() === 'room' ? [{ label: t('help.intro'), open: () => startScene(this, 'profile', { intro: 'tour' }) }] : [];
  }

  /** The intro's text for a line: every line may name the passes practise asks for. */
  private introText(step: RoomStep): string {
    return t(step.line as TextKey, { n: INTRO.practisePasses });
  }

  /** Kiur's steps under the spotlight, over the paused room; false when skipped (Esc). */
  private async introSpotlight(run: readonly RoomStep[]): Promise<boolean> {
    const top = this.mainTopRows;
    const steps = run.map((step) => {
      const spot = step.who === 'kiur' && step.spot ? this.spots[step.spot] ?? null : null;
      return { spot: spot ? { ...spot, y: spot.y + top } : null, text: this.introText(step) };
    });
    return (await openOverlay(this, 'intro', { steps })) === 'read';
  }

  /** The teacher's steps from the doorway, as the room's talk; false when left (Esc). */
  private introTalk(run: readonly RoomStep[]): Promise<boolean> {
    this.teacherHere = true;
    return new Promise((resolve) => {
      this.talk = new RoomTalkView(this, run.map((step) => ({ who: step.who, text: this.introText(step) })), {
        changed: () => this.redraw(),
        ended: (how) => {
          this.talk = null;
          if (this.sys.isActive()) this.redraw();
          resolve(how === 'read');
        },
      });
      this.redraw();
    });
  }

  /** The intro is over, played to its end or skipped: kept as done, and the room is the player's again. */
  private endIntro(player: string): void {
    this.keepIntro(player, 'done');
    this.introStage = null;
    this.teacherHere = false;
    // a skip in Kiur's spotlight ends the intro while the overlay still pauses the room: drawn again once it runs, so Kiur
    // on the bed can be pressed on this visit (the way into learning, ft_1_32 rule 14)
    if (this.sys.isActive()) this.redraw();
    else this.time.delayedCall(0, () => { if (this.sys.isActive() && !this.introStage) this.redraw(); });
  }

  /** The intro's stage running now, for the tests; null when none. */
  get introState(): RoomStage | null {
    return this.introStage;
  }

  /**
   * Kiur the trainer's questions about a piece over the room (ft_1_21.AC14), or the teacher's about the first lesson's bars
   * (ft_1_31): the exchange first to two, always asked plainly. What is answered is practice of the piece's bars; nothing is
   * won or lost, no XP and no record. False for a piece with nothing to ask. `over`: it ended and the room is still open.
   */
  private openTrainer(ask: { readonly who: 'kiur' | 'teacher'; readonly chart: Chart; readonly head: { x: number; y: number }; readonly within?: BarSpan }, over: () => void): boolean {
    const context = contextOf(this), { profiles, audio } = context, { who, chart, head, within } = ask;
    const player = profiles.profile.id, piece = chart.id, seed = `${who}|${new Date().toISOString()}`;
    const questions = trainerQuestions(chart, piece, seed, { ...(within ? { within } : {}), hand: learnedHand(profiles.learnProgressOf(piece)) });
    if (!questions) return false;
    const frame = { top: this.mainTop, rows: this.mainRows, scale: this.px.scale };
    // the place and its effects fall silent while the student plays (ft_1_40.AC3, ft_1_42.AC3)
    context.placeSounds?.setPlaying(true);
    this.trainer = ExchangeView.open(this, this.overlayLayer(), {
      visitor: who, seed, questions, rules: trainerRules(), once: who === 'teacher',
      place: { area: { w: this.px.width, h: this.mainRows }, head },
      devices: { piano: audio.piano, clock: audio.clock, keyboard: context.keyboard, naming: profiles.noteNaming, light: (showWait) => new ExerciseLight(this, { showWait, teaching: { character: who, piece } }) },
      staff: (c, level) => exchangeStaff(this, c, frame, level),
      answers: (charts) => answerStaves(this, charts, frame),
      // the intro's corner holds its skip button
      ...(this.cornerDoor && who === 'kiur' ? { door: this.cornerDoor } : {}),
    }, {
      playing: () => undefined,
      answered: (events, turn) => { if (profiles.profile.id === player) void profiles.recordBarPlays(answerBarPlays(events, turn, new Date().toISOString())); },
      ended: (_state, again) => {
        this.trainer = null;
        context.placeSounds?.setPlaying(false);
        if (!this.sys.isActive()) return;
        // asked again at once, the ring held meanwhile waits on
        if (again && this.openTrainer(ask, over)) return;
        this.afterTrainer();
        over();
      },
    });
    this.redraw();
    return true;
  }

  /** The phrase book opened from the backpack over the room (ft_1_22.AC20), at the pages `at`. */
  openPhraseBook(at = 0): boolean {
    if (!this.roomFree || !hasPhrases(this, this.world)) return false;
    const door = this.cornerDoor;
    this.book = phraseBookOver(this, this.overlayLayer(), {
      world: this.world, at,
      area: this.underCorner(door),
      big: (chart) => bandStaff(this, chart, { top: this.mainTop, rows: this.mainRows, scale: this.px.scale }),
      place: { area: { w: this.px.width, h: this.mainRows } },
      ...(door ? { door } : {}),
      from: 'profile',
      ended: () => {
        this.book = null;
        if (!this.sys.isActive()) return;
        this.afterTrainer();
        this.redraw();
      },
    });
    this.redraw();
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

  /** Kiur's or the teacher's exchange open now, for the tests and the self-playing demo. */
  get trainerState(): ExchangeView['view'] | null {
    return this.trainer?.view ?? null;
  }

  /** The answer the student plays now, for the tests. */
  get trainerPhrase(): Chart | null {
    return this.trainer?.studentPhrase ?? null;
  }

  /** Ends the question playing now, for the tests. */
  endTrainerPhrase(): void {
    this.trainer?.endPhrase();
  }

  /** Whether a musician has joined the student's band (ft_1_83): then the stand has the band's page. */
  private get hasBand(): boolean {
    return this.world !== null && bandMembers(this.world).length > 0;
  }

  /**
   * The stand's panel over the room (ft_1_08.AC11; clicking it gives a choice of all
   * available options there, as pictures, not text): a board with one picture per trainer from `standChoicesFor`, each a
   * button that opens its trainer and shows its name only in its bubble. The room is not darkened behind it; a press
   * beside the board closes it. Returns its buttons. Placement is `core/layout/standPanel.ts`.
   */
  private stand(at: Rect): PixelButton[] {
    const choices = standChoicesFor(contextOf(this).profiles.learnSettings, this.hasBand);
    const { panel, cells } = standPanel(at, choices.length, STAND_GAP, STAND_ROW);
    const outside = this.add.rectangle(0, 0, this.px.width, this.px.height, 0x000000, 0).setOrigin(0, 0).setInteractive();
    outside.on('pointerup', () => this.showStand(false));
    this.root.add(outside);
    // the stand's choices lie on a scroll of parchment, which takes its own presses
    this.choiceScroll(panel, 0, panel.h, 'standPanel');
    return choices.map((choice, i) => {
      const cell = cells[i]!;
      // brass corners round the picture under the pointer
      const light = this.brassMark(cell);
      const art = choice.picture();
      this.fineImage(cell.x * ART_DETAIL + Math.floor((cell.w * ART_DETAIL - art.width) / 2), cell.y * ART_DETAIL + Math.floor((cell.h * ART_DETAIL - art.height) / 2), art).setName(`stand:${choice.id}`);
      if (choice.id === 'sight') this.sightAsked(cell);
      return this.button({ ...rectCentre(cell), label: t(choice.name), picture: createBitmap(cell.w, cell.h), onHover: light, onClick: () => startScene(this, choice.scene) });
    });
  }

  /** The day's First sight passages read of those the teacher asks, under its picture (ft_1_49 rule 13); nothing when none are asked. */
  private sightAsked(cell: Rect): void {
    const task = this.curriculum?.sight;
    if (!task) return;
    const { done, of } = sightToday(task, contextOf(this).profiles.sightLog, localDay(new Date()));
    // the teacher's sheet, as beside the trainer's own count
    const count = t('sight.count', { n: done, of });
    const sheet = recolor(TOOL_ICONS.homework, { [C.white]: C.ink, [C.gold]: C.redDark });
    const x = Math.round(cell.x + (cell.w - sheet.width - 2 - this.textWidth(count)) / 2);
    this.iconImage(x, cell.y + cell.h - 1, sheet);
    this.label(x + sheet.width + 2, cell.y + cell.h, count, done >= of ? C.goldDark : C.ink, { shadow: false });
  }

  /**
   * The parchment scroll a board of choices lies on (`parchmentScroll`, the one every menu shares): its sheet over `panel`
   * widened by `reach` cells on each side and `height` cells tall, its roll and curl reaching round it.
   */
  private choiceScroll(panel: Rect, reach: number, height: number, name: string): void {
    const w = panel.w + 2 * (reach + SCROLL_ROOM.side), h = height + SCROLL_ROOM.top + SCROLL_ROOM.foot;
    this.parchmentScroll({ x: panel.x - reach - SCROLL_ROOM.side, y: panel.y - SCROLL_ROOM.top, w, h }).setInteractive().setName(name);
  }

  /** Brass corners round `cell` (`paint/brass.ts`), shown while the choice is under the pointer; returns the call that shows them. */
  private brassMark(cell: Rect): (over: boolean) => void {
    const w = cell.w * ART_DETAIL + 2 * MARK_OUT, h = cell.h * ART_DETAIL + 2 * MARK_OUT;
    const mark = this.fineImage(cell.x * ART_DETAIL - MARK_OUT, cell.y * ART_DETAIL - MARK_OUT, paintedOnce(`brassCorners:${w}x${h}`, () => brassCorners(w, h)), BRASS_PALETTE).setVisible(false);
    return (over) => { mark.setVisible(over); };
  }

  /** A choice's word engraved in dark letters on a small brass plate, centred on `cx`, its letters' top at `y`; and the call that brightens the plate. */
  private brassWord(cx: number, y: number, word: string, name: string): (over: boolean) => void {
    const letters = new PixelText(this, 0, y, word, { color: C.umberDeep });
    // the plate fits the letters' own box (capitals to baseline), with room for a screw at each end
    const box = letters.letterBox;
    const w = (box.right - box.left) * ART_DETAIL + 2 * PLATE_MARGIN.x, h = (box.bottom - box.top + 2) * ART_DETAIL + 2 * PLATE_MARGIN.y;
    const x = Math.round(cx * ART_DETAIL - w / 2), top = (y + box.top - 1) * ART_DETAIL - PLATE_MARGIN.y;
    const [rest, lit] = [false, true].map((on) => this.fineImage(x, top, paintedOnce(`brassPlate:${w}x${h}:${on}`, () => brassPlate(w, h, on)), BRASS_PALETTE)) as [PixelImage, PixelImage];
    lit.setVisible(false);
    letters.setName(name).centerAt(cx);
    this.root.add(letters);
    return (over) => { rest.setVisible(!over); lit.setVisible(over); };
  }

  /**
   * The player's road (ft_1_45), read once a visit, and the prizes its milestones have earned put into the backpack
   * (core_16 rule 4), kept in the world in the same write as any other item.
   */
  private async readRoad(visit: number): Promise<void> {
    const road = await loadRoad(contextOf(this)).catch(() => null);
    if (visit !== this.worldVisit || road === null || this.world === null) return;
    this.road = road;
    const items = itemsWithPrizes(road.roads, this.world.items);
    if (items !== this.world.items) {
      this.world = { ...this.world, items: [...items] };
      const player = contextOf(this).profiles.profile.id;
      if (this.worldSaves) void this.watchSave(`world:${player}`, contextOf(this).profiles.saveWorld(player, this.world));
    }
    // drawn again only when the chart has a road to show (a redraw under the pointer drops its hover)
    if (road.roads.length > 0 && this.sys.isActive()) this.redraw();
  }

  /**
   * The player's card over the room (ft_1_20.AC13, ft_1_79): the name, the rank with its bar and the total XP, which only
   * grows; then the six skills, each with its level and a bar toward the next, whose XP is the rank's; and under them what the
   * pressed skill is made of. Returns its buttons; a press outside the card closes it.
   */
  private card(): PixelButton[] {
    const { profiles } = contextOf(this);
    const stats = playerStats(profiles.profile, profiles.progress);
    // the total XP by the rank; under it a bar toward the next one and the XP inside the rank: that alone would look like XP
    // lost at every rank up
    const xp = stats.xpForLevel === null ? t('menu.xpTop', { xp: stats.totalXp }) : t('card.xpTotal', { xp: stats.totalXp });
    const toNext = stats.xpForLevel === null ? null : t('card.toNext', { xp: stats.xpIntoLevel, next: stats.xpForLevel, level: stats.level + 1 });
    // the top rank has no bar and no next one, but keeps their room: Close stands at the end of it
    const barBlock = CARD_BAR_ROWS + CARD_LINE;
    const skillsBlock = CARD_SKILL.row * SKILL_AXES.length;
    const h = 2 * CARD_PAD + CARD_LINE + barBlock + CARD_GAP + skillsBlock + CARD_GAP + CARD_DETAIL_HEIGHT;
    const { width, height } = this.px;
    const x = Math.floor((width - CARD_WIDTH) / 2);
    const y = Math.max(0, Math.floor((this.mainRows - h) / 2));
    // the second tap of a double tap that took the sheet away does not close the card too
    const stepBack = () => { if (this.cardLadder !== null || this.tapSettled) this.back(); };
    // the room behind it darkens, and a press there closes the card
    const shade = this.add.rectangle(0, 0, width, height, 0x000000, 0.5).setOrigin(0, 0).setInteractive();
    shade.on('pointerup', stepBack);
    this.root.add(shade);
    // the card itself takes its presses, so only a press beside it closes it
    this.root.add(new PixelImage(this, x, y, panelBitmap(CARD_WIDTH, h, 'panel')).setInteractive());
    // a button with the player's own face on it, in the student's hat (d154), left of the name: a press opens the page where the look is chosen
    const headRows = CARD_LINE + barBlock, left = x + CARD_PAD + CARD_FACE.w + CARD_FACE.gap;
    const face = studentFace(profiles.studentLook, Math.min(CARD_FACE.rows, headRows * ART_DETAIL));
    const look = this.button({ ...rectCentre({ x: x + CARD_PAD, y: y + CARD_PAD - 2, w: CARD_FACE.w, h: headRows + 2 }), label: t('look.open'), tooltip: t('look.open'), sharp: true, icon: createBitmap(1, 1), iconOnly: true, onClick: () => startScene(this, 'look', { returnTo: { key: 'profile' } }) });
    const picture = this.fineImage((x + CARD_PAD) * ART_DETAIL + Math.round((CARD_FACE.w * ART_DETAIL - face.width) / 2), (y + CARD_PAD + headRows - 1) * ART_DETAIL - face.height, face).setName('card:face');
    look.attach(picture);
    const name = this.label(left, y + CARD_PAD, profiles.profile.name, C.gold, { sharp: true });
    const rank = this.label(name.x + name.width + 8, y + CARD_PAD, t('menu.level', { level: stats.level }), C.white, { sharp: true });
    // the long line of the top rank goes in the bar's room, clear of the signs over the card's corner
    if (toNext === null) this.label(left, y + CARD_PAD + CARD_LINE + CARD_BAR_ROWS + 1, xp, C.white, { sharp: true });
    else this.label(rank.x + rank.width + 8, y + CARD_PAD, xp, C.white, { sharp: true });
    if (toNext !== null && stats.xpForLevel !== null) {
      const barY = y + CARD_PAD + CARD_LINE + 1;
      this.root.add(new PixelBar(this, left, barY, x + CARD_WIDTH - CARD_PAD - left, 5, stats.xpIntoLevel / stats.xpForLevel));
      this.label(left, barY + CARD_BAR_ROWS, toNext, C.white, { sharp: true });
    }
    const skillsTop = y + CARD_PAD + CARD_LINE + barBlock + CARD_GAP;
    // at the end of the line under the bar, for the backpack and the report's sign stay over the card's corner and may be pressed from here
    const close = this.button({ x: x + CARD_WIDTH - CARD_PAD - CLOSE.width / 2, y: y + CARD_PAD + CARD_LINE + CARD_BAR_ROWS + 5, ...CLOSE, label: t('card.close'), sharp: true, icon: TOOL_ICONS.close, iconOnly: true, tooltip: t('card.close'), onClick: stepBack });
    const row = this.cardLadder === null ? undefined : profiles.conceptRows.find((r) => r.id === this.cardLadder);
    this.cardLines = [];
    if (row) return [...this.nextLevel(row, { x: x + CARD_PAD, y: skillsTop, w: CARD_WIDTH - 2 * CARD_PAD, h: y + h - CARD_PAD - skillsTop }), close, look];
    const skills = SKILL_AXES.map((skill, i) => this.skillRow(skill, x, skillsTop + CARD_SKILL.row * i));
    const { ladders, lines, train } = this.skillDetail(this.cardSkill, x, skillsTop + skillsBlock + CARD_GAP);
    this.cardRows = skills;
    this.cardTrain = train;
    this.cardLines = [[close, look], ...skills.map((b) => [b]), ...lines, ...(train ? [[train]] : [])];
    return [close, look, ...skills, ...ladders, ...(train ? [train] : [])];
  }

  /** Shows `skill`'s detail on the card. */
  private openSkill(skill: Skill): void {
    this.cardSkill = skill;
    this.redraw();
  }

  /** One skill's row on the card: its symbol, name and level, and the bar and XP toward the next level. A press shows its detail. */
  private skillRow(skill: Skill, x: number, y: number): PixelButton {
    const { level, xp, intoLevel, forLevel } = contextOf(this).profiles.progress.skills[skill];
    const chosen = this.cardSkill === skill;
    const middle = y + CARD_SKILL.row / 2;
    if (chosen) this.root.add(this.add.rectangle(x + 2, y, CARD_WIDTH - 4, CARD_SKILL.row, PALETTE[C.panelDark]).setOrigin(0, 0));
    // the row lights up under the pointer and the arrow keys; its name is written on it, so no bubble
    const lit = this.add.rectangle(x + 2, y, CARD_WIDTH - 4, CARD_SKILL.row, PALETTE[C.white], 0.15).setOrigin(0, 0).setVisible(false);
    this.root.add(lit);
    const symbol = symbolBitmap(skill, xp > 0, 'card');
    this.root.add(new PixelImage(this, x + CARD_PAD, Math.round(middle - symbol.height / 2), symbol));
    const textY = y + 2;
    const left = x + CARD_PAD + CARD_SKILL.symbol;
    this.label(left, textY, t(`skill.${skill}`), chosen ? C.gold : C.white, { sharp: true });
    const number = this.label(0, textY, String(level), C.gold, { sharp: true }).setName(`card:skill:${skill}:${level}`);
    number.x = left + CARD_SKILL.name + CARD_SKILL.number - number.width;
    const barX = left + CARD_SKILL.name + CARD_SKILL.number + 5;
    const right = x + CARD_WIDTH - CARD_PAD;
    this.root.add(new PixelBar(this, barX, Math.round(middle - CARD_SKILL.bar / 2), right - CARD_SKILL.xp - barX, CARD_SKILL.bar, intoLevel / forLevel));
    const toNext = this.label(0, textY, t('card.skillXp', { xp: intoLevel, next: forLevel }), C.white, { sharp: true });
    toNext.x = right - toNext.width;
    const w = CARD_WIDTH - 4;
    return this.button({
      x: x + CARD_WIDTH / 2, y: middle, width: w, height: CARD_SKILL.row, label: t(`skill.${skill}`), sharp: true, picture: createBitmap(w, CARD_SKILL.row), tooltip: '',
      onHover: (over) => lit.active && lit.setVisible(over),
      onClick: () => this.openSkill(skill),
    });
  }

  /**
   * What a skill is made of, under the skills: its concept ladders, a dot per level (d361), and what else the save counts of it.
   * Its button opens what trains it (ft_1_47 rule 4): Kiur's asking when questions on it are due, else its trainer.
   */
  private skillDetail(skill: Skill, x: number, top: number): { ladders: PixelButton[]; lines: PixelButton[][]; train: PixelButton | null } {
    const { profiles } = contextOf(this);
    const rows = profiles.conceptRows.filter((row) => skillOfLadder(row.id) === skill);
    const left = x + CARD_PAD;
    // every row's dots start at one line, past the widest symbol
    // the letters give way to small pictures: TODO(painter, R2) in core_22
    const symbols = rows.map((row) => symbolBitmap(row.kind, row.reached > 0, 'card'));
    const symbolRoom = Math.max(0, ...symbols.map((b) => b.width)) + 2;
    const { cells, lines: count } = conceptRowsLayout(rows, CARD_WIDTH - 2 * CARD_PAD, symbolRoom, CARD_ROW_GAP);
    this.ladderButtons = new Map(rows.map((row, i) => {
      const cell = cells[i]!;
      const rowX = left + cell.x;
      const rowY = top + CARD_ROW * cell.line;
      const symbol = symbols[i]!;
      // a dark plate under each row says that it can be pressed
      const plate = { x: rowX - 1, y: rowY - 1, w: cell.w + 2, h: CARD_ROW - 1 };
      this.root.add(this.add.rectangle(plate.x, plate.y, plate.w, plate.h, PALETTE[C.panelDark]).setOrigin(0, 0));
      if (cell.symbol) this.root.add(new PixelImage(this, rowX, rowY, symbol));
      const textX = rowX + (cell.symbol ? symbolRoom : 0);
      if (row.mark !== undefined) this.label(textX, rowY + 1, row.mark, row.reached > 0 ? C.white : C.dim, { sharp: true });
      // the number stands between the mark and its dots, so it is never taken for the next row's
      const numberX = textX + (row.mark === undefined ? 0 : CARD_MARK_WIDTH);
      const reached = this.label(0, rowY + 1, String(row.reached), row.reached > 0 ? C.gold : C.dim, { sharp: true }).setName(`card:ladder:${row.id}:${row.reached}`);
      reached.x = numberX + CARD_NUMBER_WIDTH - reached.width;
      const dots = ladderDots(row.reached, row.top, 3, 1, row.earned);
      this.root.add(new PixelImage(this, numberX + CARD_NUMBER_WIDTH + 3, rowY + Math.floor((symbol.height - dots.height) / 2), dots));
      return [row.id, this.ladderButton(row, plate)];
    }));
    const ladders = [...this.ladderButtons.values()];
    const lines = Array.from({ length: count }, (_, line) => ladders.filter((_b, i) => cells[i]!.line === line));
    const stats = playerStats(profiles.profile, profiles.progress);
    const counts: [string, number][] = skill === 'repertoire'
      ? [[t('card.pieces'), stats.piecesPlayed], [t('card.passes'), stats.passes], [t('card.fiveStars'), stats.fiveStarPieces], [t('card.wins'), stats.wins]]
      : [];
    counts.forEach(([label, value], i) => {
      const lineY = top + CARD_ROW * count + CARD_LINE * i + 1;
      this.label(left, lineY, label, C.dim, { sharp: true });
      const shown = this.label(0, lineY, String(value), C.white, { sharp: true });
      shown.x = left + CARD_COUNT_WIDTH - shown.width;
    });
    const opens = KNOWLEDGE_RULES.skills.axes.find((axis) => axis.id === skill)?.opens;
    // a trainer the teacher took off the stand is not opened from here either: the pieces then
    const onStand = opens === 'piano' || standChoicesFor(profiles.learnSettings, this.hasBand).some((c) => c.id === opens);
    const feeder = feederScene(onStand ? opens : 'piano');
    const scene = feeder === 'menu' ? this.pianoOpens(feeder) : feeder;
    const due = this.dueNow.filter((c) => feedsAxis(KNOWLEDGE_RULES.skills, skill, c.topic));
    if (scene === null && due.length === 0) return { ladders, lines, train: null };
    const label = t(due.length > 0 ? 'card.asks' : 'card.train', { skill: t(`skill.${skill}`) });
    const train = this.button({
      x: x + CARD_WIDTH - CARD_PAD - CARD_TRAIN.width / 2, y: top + CARD_DETAIL_HEIGHT - CARD_TRAIN.height / 2, ...CARD_TRAIN, label, sharp: true, icon: TOOL_ICONS.play, iconOnly: true, tooltip: label,
      onClick: () => (due.length > 0 ? startScene(this, 'kiurAsks', { cards: due }) : scene !== null && startScene(this, scene)),
    });
    return { ladders, lines, train };
  }

  /** A concept ladder's row as a button: a press shows its next level (ft_0_10.AC19). It lights up under the pointer, as a skill's row does. */
  private ladderButton(row: LadderRow, box: Rect): PixelButton {
    const lit = this.add.rectangle(box.x, box.y, box.w, box.h, PALETTE[C.white], 0.15).setOrigin(0, 0).setVisible(false);
    this.root.add(lit);
    const step = [row.mark, levelAhead(row)].filter((part) => part !== undefined).join(' ');
    const label = t(row.reached < row.top ? 'card.next' : 'card.last', { step });
    return this.button({
      ...rectCentre(box), label, tooltip: label, sharp: true, picture: createBitmap(box.w, box.h),
      onHover: (over) => lit.active && lit.setVisible(over),
      onClick: () => this.openNext(row.id),
    });
  }

  private openNext(ladder: string): void {
    const byKeys = this.focusedButton !== undefined;
    this.cardLadder = ladder;
    this.redraw();
    if (byKeys) this.focusOn(this.cardButtons[0]);
  }

  /** From the sheet back to the card, the keyboard on the row it was opened from. */
  private closeNext(): void {
    const from = this.cardLadder!, byKeys = this.focusedButton !== undefined;
    this.cardLadder = null;
    this.hushExample();
    // the sheet's Close and the card's stand in one place: a double tap closes one of them
    this.answered();
    this.redraw();
    if (byKeys) this.focusOn(this.ladderButtons.get(from));
  }

  /**
   * The next level of a concept ladder as a sheet over the card's skills (ft_0_10.AC19): the ladder's symbol and mark, the
   * number of the level and its dots, and its example on the staff, the known notes fainter than the new thing, with a button that plays it.
   * A climbed ladder shows its last level. Returns its buttons.
   */
  private nextLevel(row: LadderRow, box: Rect): PixelButton[] {
    const { profiles } = contextOf(this), { scale } = this.px;
    const level = levelAhead(row);
    if (this.example?.ladder !== row.id || this.example.shown.level !== level) this.example = { ladder: row.id, shown: levelExample(LEVEL_LADDERS.find((l) => l.id === row.id)!, level, LEVEL_LADDERS) };
    const { chart, known } = this.example.shown;
    const middle = box.y + CARD_NEXT_HEAD / 2, textY = Math.round(middle - CAP_HEIGHT / 2);
    const symbol = symbolBitmap(row.kind, true, 'card');
    this.root.add(new PixelImage(this, box.x, Math.round(middle - symbol.height / 2), symbol));
    let x = box.x + symbol.width + 4;
    if (row.mark !== undefined) x += this.label(x, textY, row.mark, C.white, { sharp: true }).width + 6;
    // the level reached in gold and the way to the next in white, so the next one never looks earned
    if (row.reached < row.top) x += this.label(x, textY, String(row.reached), C.gold, { sharp: true }).width + 4;
    x += this.label(x, textY, row.reached < row.top ? `${MARK.to} ${level}` : String(level), row.reached < row.top ? C.white : C.gold, { sharp: true }).setName(`card:next:${row.id}:${level}`).width + 6;
    const dots = ladderDots(row.reached, row.top, 5, 1, row.earned);
    this.root.add(new PixelImage(this, x, Math.round(middle - dots.height / 2), dots));
    const on = this.exampleHeard !== null, label = t(on ? 'practice.listenStop' : 'practice.listen');
    const listen = this.button({ x: box.x + box.w - CARD_TRAIN.width / 2, y: middle, ...CARD_TRAIN, label, tooltip: label, sharp: true, icon: TOOL_ICONS[on ? 'stop' : 'sound'], iconOnly: true, onClick: () => this.hearExample(chart) });
    const sheet = { x: this.root.x + box.x * scale, y: this.root.y + (box.y + CARD_NEXT_HEAD) * scale, w: box.w * scale, h: (box.h - CARD_NEXT_HEAD) * scale };
    const layout = layoutInRect(chart, { viewport: { width: sheet.w, height: sheet.h }, ...staffSpaceLimits(this.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming }, [4, 2]);
    this.exampleStaff = this.own(new StaffView(this, layout, undefined, { noteNames: false, fingers: false }, { x: sheet.x, y: sheet.y }, [], { x: sheet.x, width: sheet.w }));
    this.exampleStaff.setInks(new Map(known.map((i) => [i, NOTE_KNOWN])));
    this.exampleHeard?.relight();
    return [listen];
  }

  /** Plays the example, or stops it; the room is quiet meanwhile. */
  private hearExample(chart: Chart): void {
    if (this.exampleHeard) this.hushExample();
    else {
      const { audio, placeSounds } = contextOf(this);
      placeSounds?.setPlaying(true);
      this.exampleHeard = new ListenAlong(audio.piano, audio.clock);
      this.exampleHeard.start(chart, contextOf(this).profiles.exampleSpeed, () => {
        this.hushExample();
        this.redraw();
      });
    }
    this.redraw();
  }

  private hushExample(): void {
    if (!this.exampleHeard) return;
    this.exampleHeard.stop();
    this.exampleHeard = null;
    contextOf(this).placeSounds?.setPlaying(false);
  }

  /**
   * The question behind the corner Back (AX-3 provisional: one question, two answers): change the player? No, on the left,
   * the keyboard's first and the louder, stays; Yes goes to the player list. The room darkens behind it, and a press there or Esc answers No.
   */
  private leaveQuestion(): PixelButton[] {
    const { width, height } = this.px;
    const ask = t('room.leave.ask');
    const w = Math.max(LEAVE.width, this.textWidth(ask, true) + 2 * CARD_PAD), h = LEAVE.height;
    const x = Math.floor((width - w) / 2), y = Math.max(0, Math.floor((this.mainRows - h) / 2));
    const shade = this.add.rectangle(0, 0, width, height, 0x000000, 0.5).setOrigin(0, 0).setInteractive();
    shade.on('pointerup', () => this.showLeave(false));
    this.root.add(shade);
    this.root.add(new PixelImage(this, x, y, panelBitmap(w, h, 'panel')).setInteractive().setName('leavePanel'));
    this.label(0, y + CARD_PAD + 2, ask, C.white, { sharp: true }).centerAt(x + w / 2);
    const row = y + h - CARD_PAD - BAR_BUTTON_HEIGHT / 2;
    const answer = (dx: number, key: TextKey, quiet: boolean, onClick: () => void) =>
      this.button({ x: x + w / 2 + dx, y: row, width: LEAVE.answer, height: BAR_BUTTON_HEIGHT, label: t(key), sharp: true, ...(quiet ? { look: 'card' as const } : {}), onClick });
    // No on the left and first, so the keyboard starts on staying; Yes is the quieter dark card
    const no = answer(-LEAVE.answer / 2 - 4, 'room.leave.no', false, () => this.showLeave(false));
    const yes = answer(LEAVE.answer / 2 + 4, 'room.leave.yes', true, () => startScene(this, 'profiles'));
    return [no, yes];
  }
}

/** The desk's painted close-up, painted once for each size and look (it takes a while to paint). */
const DESK_PICTURES = new Map<string, Bitmap>();
function deskPicture(l: DeskBoardLayout, atWork: boolean, notices: number): Bitmap {
  const key = `${l.panel.w}x${l.panel.h}:${l.far}:${atWork}:${notices}`;
  let picture = DESK_PICTURES.get(key);
  if (!picture) DESK_PICTURES.set(key, (picture = deskCloseUpPicture(l, atWork, notices)));
  return picture;
}
