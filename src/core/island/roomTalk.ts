/**
 * What is said in the player's room (ft_1_27.AC2, AC3; ft_1_25.AC5): Kiur's lines on opening the game and on each
 * visit, and the teacher's check-up when she has landed. Pure: the room scene reads the player's world, curriculum and
 * practice log, keeps whether Kiur reminded today, and draws what this gives. AX-3 provisional.
 */
import type { CharacterId, DayString, PieceId } from '../contracts';
import type { Curriculum } from '../curriculum/curriculum';
import { dayNumber, type EvaluationRules } from '../curriculum/evaluate';
import { runScore, wholePiecePlays } from '../curriculum/fromLog';
import type { PieceStatus } from '../curriculum/play';
import type { PracticeLog } from '../progression/practiceLog';
import { kiurAdvice, kiurSays, type AssignedReminder, type KiurLine, type KiurRules } from './kiur';
import { MEETING_RULES } from '../band/meeting';
import { FAIR_BAND, FAIR_RULES, fairGoers } from './fairDay';
import { FIRE_MUSIC, FIRE_RULES } from './fireEvening';
import { LONE_MUSIC } from './stormEvening';
import { headsUpLine, headsUps, teacherBoat, type PresenceRules } from './presenceRules';
import { arrivalLine, checkupsDue, checkupVerdict, nextTestTime, passedPieces, recordCheckup, teacherDays, type CheckupVerdict, type TeacherLine } from './teacher';
import type { WorldState } from './worldState';

/** The boat on the day she comes, before her time: not landed yet. */
const TODAY_COMING = 0.99;

export interface RoomTalkInput {
  /** `open`: the first visit to the room after the player was chosen, as the game opens; `room`: every later visit. */
  readonly occasion: 'open' | 'room';
  readonly day: DayString;
  /** The time of day now, in minutes after midnight (local): she comes from her test time on (ft_1_26.AC9). */
  readonly minutes: number;
  readonly curriculum: Curriculum;
  /** The curriculum's statuses, most urgent first (`curriculumStatuses`). */
  readonly statuses: readonly PieceStatus[];
  readonly world: WorldState;
  readonly remindedToday: boolean;
  /** Visits to the room today before this one. */
  readonly visit: number;
  readonly kiurRules: KiurRules;
  readonly presenceRules: Pick<PresenceRules, 'boatDays' | 'appearChance' | 'offAtFirst'>;
  readonly minPlays: number;
  /** The assigned node Kiur reminds of (`assignedReminder`), read from the player's road; none when absent. */
  readonly assigned?: AssignedReminder | null;
  /** Who stands in which scene now (`CastToday.characters`): Kiur tells where, one a visit; none when absent. */
  readonly here?: Readonly<Record<CharacterId, string>> | undefined;
  /** Who came for an evening by the fire (`CastToday.fire`); none when absent. */
  readonly fire?: { readonly who: readonly CharacterId[] } | undefined;
  /** Where one plays alone on a stormy evening, or a tune in a style (`CastToday.lone`), and by what name it is told; none when absent. */
  readonly lone?: { readonly scene: string; readonly who: CharacterId; readonly told?: CharacterId } | undefined;
  /** The scene Kiur last told of today, by character: he tells of one again only once it stands elsewhere (ft_1_25.AC8). */
  readonly toldHere?: Readonly<Record<CharacterId, string>>;
  /** The teacher's helper lying in a scene today (`helperToday`): Kiur asks on its behalf and says where (ft_1_55); none when absent. */
  readonly helper?: { readonly piece: PieceId; readonly scene: string } | null;
}

export interface RoomTalk {
  /** What Kiur says, in order (`kiurSays`). */
  readonly kiur: readonly KiurLine[];
  /** The teacher is in the room: the piece she checks first and her first line; null when she does not land today. */
  readonly checkup: { readonly piece: PieceId; readonly arrival: TeacherLine } | null;
  /** The character Kiur tells of now and its scene, for the caller to keep as told (`toldHere`); null when none. */
  readonly tellsOf: { readonly id: CharacterId; readonly scene: string } | null;
  /** The next time of day she comes today, in minutes after midnight, when she is not here yet; null when none. */
  readonly next: number | null;
}

/**
 * What is said in the room now. Kiur's heads-ups are who stands in a scene now
 * (`characterHere`), else the teacher's boat (coming; landed, it goes first), so he never sends the student to an empty place (AX-2.1); the boat no longer comes for
 * the deadline of a piece she passed. AX-3 provisional.
 */
export function roomTalk(input: RoomTalkInput): RoomTalk {
  const { day, curriculum, statuses, world } = input;
  const passed = passedPieces(world, curriculum);
  const advice = kiurAdvice(statuses, input.kiurRules, passed);
  // her boat comes for the deadlines of the pieces she has not passed, and for every test day
  const owed: Curriculum = { ...curriculum, pieces: curriculum.pieces.filter((p) => !passed.has(p.piece)) };
  const piece = checkupsDue(day, curriculum, statuses, world, input.minutes)[0];
  const deadline = curriculum.pieces.find((p) => p.piece === piece)?.deadline;
  const checkup = piece === undefined || deadline === undefined ? null : { piece, arrival: arrivalLine(piece, deadline, day) };
  const next = checkup === null ? nextTestTime(day, owed, input.minutes) : null;
  // on her day the boat has landed only while she waits at the piano; before her time it is still coming, after her check-up gone
  const boat = teacherBoat(day, teacherDays(owed, day), input.presenceRules);
  const today = boat?.progress === 1 ? (checkup !== null ? boat : next !== null ? { progress: TODAY_COMING } : null) : boat;
  // who stands on Keri now is told before the boat that is still coming, but not once she waits at the piano
  const tellsOf = today?.progress === 1 ? null : characterHere(input);
  const met: KiurLine[] = tellsOf ? [{ ...headsUpLine(tellsOf.id, tellsOf.scene), params: {} }] : [];
  const heads = met.length > 0 ? [] : headsUps({}, today);
  const said = kiurSays({ occasion: input.occasion, advice, remindedToday: input.remindedToday, headsUps: heads, visit: input.visit, minPlays: input.minPlays });
  const reminder = input.assigned && !input.remindedToday ? [assignedLine(input.assigned)] : [];
  return { kiur: [...overdue(said, curriculum, day), ...reminder, ...met, ...helperLines(input.helper, input.remindedToday)], checkup, tellsOf, next };
}

/**
 * The character Kiur tells of, so a student who wants it finds it (ft_1_25.AC5): on each return to the room the first one he
 * has not told of where it stands now, one not told of today before one that moved on; then nobody, until one has moved on (AC8), so the room does not say the same all day.
 * AX-3 provisional. The helper's note goes first. The band that plays on the plaza is told of as one, before anybody else (ft_1_82 rule 19), and so are those who play by the fire (rule 22) and the one who plays alone in a storm (rule 23) or in a style (rule 24).
 */
function characterHere({ occasion, here = {}, fire, lone, toldHere = {}, helper, world, curriculum, day, presenceRules }: RoomTalkInput): RoomTalk['tellsOf'] {
  const together = [
    { name: FAIR_BAND, scene: FAIR_RULES.scene, who: fairGoers({ world, curriculum, day }, presenceRules) },
    { name: FIRE_MUSIC, scene: FIRE_RULES.scene, who: fire?.who ?? [] },
  ].map((some) => ({ ...some, who: some.who.filter((id) => here[id] === some.scene) })).find(({ who }) => who.length >= MEETING_RULES.least);
  const others = together ? { [together.name]: together.scene, ...Object.fromEntries(Object.entries(here).filter(([id]) => !together.who.includes(id))) } : here;
  const told = lone ? { [lone.told ?? LONE_MUSIC]: lone.scene, ...Object.fromEntries(Object.entries(others).filter(([id]) => id !== lone.who)) } : others;
  const news = Object.entries(told).filter(([id, scene]) => toldHere[id] !== scene);
  const found = occasion !== 'room' || helper ? undefined : news.find(([id]) => toldHere[id] === undefined) ?? news[0];
  return found ? { id: found[0], scene: found[1] } : null;
}

/**
 * Kiur by proxy for the teacher's helper (ft_1_55): once a day he says she kindly asked him to check on the piece, and on
 * every visit while the helper lies there, where the note is. `AX-3 provisional:` the wording.
 */
function helperLines(helper: RoomTalkInput['helper'], remindedToday: boolean): KiurLine[] {
  if (!helper) return [];
  const where = `kiur.headsUp.helper.${helper.scene}`;
  return [...(remindedToday ? [] : [{ line: 'kiur.remind.helper', piece: helper.piece, params: {} }]), { line: where, params: {} }];
}

/**
 * Kiur's line for an assigned lesson, test or review (core_16 rule 6): the node and the days to its due day, on the day, or
 * the days since (AX-2.1: the measured fact, no blame). Said once a day, after a piece's reminder. `AX-3 provisional:` the
 * wording and the order.
 */
function assignedLine(r: AssignedReminder): KiurLine {
  const assigned = { plan: r.plan, node: r.node };
  if (r.days > 0) return { line: 'kiur.remind.assigned', assigned, params: { days: r.days } };
  if (r.days === 0) return { line: 'kiur.remind.assignedToday', assigned, params: {} };
  return { line: 'kiur.remind.assignedPast', assigned, params: { days: -r.days } };
}

/**
 * A reminder of a piece whose deadline has passed is followed by how long ago it was, so it does not read the same weeks
 * later (AX-2.1: the measured fact, no blame). AX-3 provisional: the wording.
 */
function overdue(lines: readonly KiurLine[], curriculum: Curriculum, day: DayString): KiurLine[] {
  return lines.flatMap((l) => {
    const deadline = l.line.startsWith('kiur.remind.') ? curriculum.pieces.find((p) => p.piece === l.piece)?.deadline : undefined;
    const days = deadline === undefined ? 0 : dayNumber(day) - dayNumber(deadline);
    if (days <= 0) return [l];
    return [l, days === 1 ? { line: 'kiur.remind.overdueOne', params: {} } : { line: 'kiur.remind.overdue', params: { days } }];
  });
}

/** Whether these lines hold a reminder, so the caller counts Kiur as having reminded today (a heads-up does not count). */
export function remindsIn(lines: readonly KiurLine[]): boolean {
  return lines.some((l) => l.line.startsWith('kiur.remind.'));
}

/** The play the teacher hears: its score (core_12) and the bars with a mistake, numbered as on the staff (a pick-up is 0). */
export interface CheckupPlay {
  readonly piece: PieceId;
  readonly score: number;
  readonly barsWithMistakes: readonly number[];
}

/**
 * The first whole play of `piece` (every bar, from the first, no section) that ended after `since`, the moment the
 * check-up began; null when there is none (the student left before the end). `firstPrinted` is the piece's
 * `firstPrintedBar`: with a pick-up (0) the bars are named as printed, the pick-up 0 (core_09.AC25).
 */
export function checkupPlay(log: PracticeLog, piece: PieceId, barCount: number, since: string, rules: EvaluationRules, firstPrinted: 0 | 1 = 1): CheckupPlay | null {
  const from = Date.parse(since);
  const run = wholePiecePlays(log, piece, barCount).find((r) => Date.parse(r[r.length - 1]!.at) > from && Date.parse(r[0]!.at) >= from);
  if (run === undefined) return null;
  const barsWithMistakes = run.filter((b) => b.firstTry < b.notes || b.misses.length > 0).map((b) => b.bar + firstPrinted);
  return { piece, score: runScore(run, rules), barsWithMistakes };
}

/** The check-up held at `at` (ISO time): her verdict on the play against the expected level, kept in the world (A.8 `teacherVisits`). */
export function holdCheckup(world: WorldState, day: DayString, play: CheckupPlay, expected: number, at: string): { world: WorldState; verdict: CheckupVerdict } {
  const verdict = checkupVerdict(play, expected);
  return { world: recordCheckup(world, { day, piece: play.piece, result: verdict.result, at }), verdict };
}
