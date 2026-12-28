import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../curriculum/curriculum';
import { DEFAULT_EVALUATION_RULES } from '../curriculum/evaluate';
import type { PieceStatus } from '../curriculum/play';
import type { BarPlay, PracticeLog } from '../progression/practiceLog';
import { DEFAULT_KIUR_RULES } from './kiur';
import { DEFAULT_PRESENCE_RULES } from './presenceRules';
import { checkupPlay, holdCheckup, remindsIn, roomTalk, type RoomTalkInput } from './roomTalk';
import type { WorldState } from './worldState';

const empty: WorldState = { flags: [], items: [], met: {}, teacherVisits: [] };
const curriculum: Curriculum = { base: 85, pieces: [{ piece: 'a', deadline: '1998-11-25', priority: 5 }], calendar: [], testWeekdays: [] };
const status = (over: Partial<PieceStatus> = {}): PieceStatus => ({
  piece: 'a', plays: 5, mode: 'wait', level: 80, spread: 2, histogram: [], retained: false, expected: 90, predicted: 87, band: null, delta: 3, urgency: 1, colour: 'green', ...over,
});
const input = (over: Partial<RoomTalkInput> = {}): RoomTalkInput => ({
  occasion: 'room', day: '1998-11-20', minutes: 12 * 60, curriculum, statuses: [status()], world: empty, remindedToday: false, visit: 0,
  kiurRules: DEFAULT_KIUR_RULES, presenceRules: DEFAULT_PRESENCE_RULES, minPlays: DEFAULT_EVALUATION_RULES.minPlays, ...over,
});

describe("what Kiur and the teacher say in the room (ft_1_27)", () => {
  it('ft_1_27.AC3 after the deadline has passed Kiur says how many days ago it was, after the reminder', () => {
    const late = (day: string) => roomTalk(input({ occasion: 'open', day })).kiur;
    expect(late('1998-12-15')).toEqual([{ line: 'kiur.remind.trend', piece: 'a', params: { gap: 3 } }, { line: 'kiur.remind.overdue', params: { days: 20 } }]);
    expect(late('1998-11-26').map((l) => l.line)).toEqual(['kiur.remind.trend', 'kiur.remind.overdueOne']);
    // on the day and before it nothing is added
    expect(late('1998-11-25').map((l) => l.line)).toEqual(['kiur.remind.trend']);
    expect(late('1998-11-20').map((l) => l.line)).toEqual(['kiur.remind.trend']);
  });

  it('ft_1_27.AC3 on opening the game Kiur reminds of the forced piece with its gap, once a day at a small gap', () => {
    expect(roomTalk(input({ occasion: 'open' })).kiur).toEqual([{ line: 'kiur.remind.trend', piece: 'a', params: { gap: 3 } }]);
    expect(roomTalk(input({ occasion: 'open', remindedToday: true })).kiur).toEqual([]);
    expect(roomTalk(input({ occasion: 'room', remindedToday: true, day: '1998-11-01', statuses: [status({ delta: 8 })] })).kiur).toEqual([{ line: 'kiur.remind.trend', piece: 'a', params: { gap: 8 } }]);
    expect(roomTalk(input({ day: '1998-11-01', statuses: [status({ delta: 0 })] })).kiur).toEqual([]);
  });

  it('ft_1_27.AC3 a piece the teacher passed is no longer reminded of, and her boat no longer comes for its deadline', () => {
    const world: WorldState = { ...empty, teacherVisits: [{ day: '1998-11-19', piece: 'a', result: 'passed' }] };
    expect(roomTalk(input({ world })).kiur).toEqual([]);
    expect(roomTalk(input({ world, day: '1998-11-25' }))).toEqual({ kiur: [], checkup: null, tellsOf: null, next: null });
    // a test day with every piece passed: nothing to check, so no boat lands
    const asked: Curriculum = { ...curriculum, calendar: [{ day: '1998-11-22', kind: 'test' }] };
    expect(roomTalk(input({ world, curriculum: asked, day: '1998-11-22', remindedToday: true }))).toEqual({ kiur: [], checkup: null, tellsOf: null, next: null });
  });

  it("ft_1_25.AC5 in the room Kiur gives the teacher's boat as a heads-up", () => {
    // the fixture's default day is five days before the deadline: the boat is on the map (boatDays 7)
    expect(roomTalk(input({ remindedToday: true })).kiur).toEqual([{ line: 'kiur.headsUp.teacher.boat', params: {} }]);
    expect(roomTalk(input({ remindedToday: true, day: '1998-11-25' })).kiur).toEqual([{ line: 'kiur.headsUp.teacher.landed', params: {} }]);
    expect(roomTalk(input({ remindedToday: true, day: '1998-11-01' })).kiur).toEqual([]);
    expect(roomTalk(input({ occasion: 'open', remindedToday: true, day: '1998-11-25' })).kiur).toEqual([]);
  });

  it('ft_1_25.AC5 Kiur tells who stands where, one on each return to the room, and nobody twice at the same place', () => {
    // the visits before this one told of the first characters
    const told = [{}, { fisherman: 'knoll' }, { fisherman: 'knoll', puuvaim: 'knoll' }];
    const says = (visit: number, over: Partial<RoomTalkInput> = {}) => roomTalk(input({ day: '1998-11-01', remindedToday: true, here: { fisherman: 'knoll', puuvaim: 'knoll' }, toldHere: told[visit - 1] ?? {}, visit, ...over })).kiur.map((l) => l.line);
    expect(says(0, { occasion: 'open' })).toEqual([]);
    expect([1, 2, 3].map((visit) => says(visit))).toEqual([['kiur.headsUp.fisherman'], ['kiur.headsUp.puuvaim.knoll'], []]);
    // a boat still coming waits its turn; the teacher at the piano and her helper's note go first
    expect([1, 2, 3].map((visit) => says(visit, { day: '1998-11-20' }))).toEqual([['kiur.headsUp.fisherman'], ['kiur.headsUp.puuvaim.knoll'], ['kiur.headsUp.teacher.boat']]);
    expect(says(1, { day: '1998-11-25' })).toEqual(['kiur.headsUp.teacher.landed']);
    expect(says(1, { helper: { piece: 'a', scene: 'plaza' } })).toEqual(['kiur.headsUp.helper.plaza']);
  });

  it('ft_1_25.AC8 a character that moved on since Kiur told of it is told of again, where it stands now', () => {
    const talk = (here: Record<string, string>, toldHere: Record<string, string>) => roomTalk(input({ day: '1998-11-01', remindedToday: true, visit: 5, here, toldHere }));
    const told = { fisherman: 'knoll', puuvaim: 'knoll' };
    expect(talk({ fisherman: 'knoll', puuvaim: 'knoll' }, told).tellsOf).toBeNull();
    const moved = talk({ fisherman: 'crossroads', puuvaim: 'knoll' }, told);
    expect(moved.tellsOf).toEqual({ id: 'fisherman', scene: 'crossroads' });
    expect(moved.kiur).toHaveLength(1);
    // one not told of today goes before one that moved on
    expect(talk({ fisherman: 'crossroads', puuvaim: 'knoll' }, { fisherman: 'knoll' }).tellsOf).toEqual({ id: 'puuvaim', scene: 'knoll' });
    // while the teacher is at the piano he tells of nobody, and nobody counts as told
    expect(roomTalk(input({ day: '1998-11-25', visit: 1, here: told })).tellsOf).toBeNull();
  });

  it('ft_1_82.AC23 the band on the plaza is told of as one, before anybody else and once a day', () => {
    const joined = { joinedOn: '1998-10-01' }, world: WorldState = { ...empty, band: { musicians: { fisherman: joined, accordionist: joined } } };
    const here = { puuvaim: 'knoll', fisherman: 'plaza', accordionist: 'plaza', scholar: 'plaza' };
    const talk = (toldHere: Record<string, string>, over: Partial<RoomTalkInput> = {}) => roomTalk(input({ day: '1998-10-31', remindedToday: true, visit: 1, world, here, toldHere, ...over }));
    expect(talk({}).kiur).toEqual([{ line: 'kiur.headsUp.band.plaza', params: {} }]);
    expect(talk({}).tellsOf).toEqual({ id: 'band', scene: 'plaza' });
    // then the others, and no musician of the band by itself
    expect(talk({ band: 'plaza' }).tellsOf).toEqual({ id: 'puuvaim', scene: 'knoll' });
    expect(talk({ band: 'plaza', puuvaim: 'knoll', scholar: 'plaza' }).tellsOf).toBeNull();
    // one of them alone there in its hours is no band; nor are they on another day
    expect(talk({}, { here: { fisherman: 'plaza' } }).tellsOf).toEqual({ id: 'fisherman', scene: 'plaza' });
    expect(talk({}, { day: '1998-10-30', here: { fisherman: 'plaza', accordionist: 'plaza' } }).tellsOf).toEqual({ id: 'fisherman', scene: 'plaza' });
  });

  it('ft_1_82.AC30 the one who plays alone in a storm is told of before anybody else, once', () => {
    const talk = (toldHere: Record<string, string>) => roomTalk(input({ day: '1998-11-01', remindedToday: true, visit: 1, here: { traveller: 'docks', puuvaim: 'knoll' }, lone: { scene: 'docks', who: 'traveller' }, toldHere }));
    expect(talk({}).kiur).toEqual([{ line: 'kiur.headsUp.lone.docks', params: {} }]);
    expect(talk({}).tellsOf).toEqual({ id: 'lone', scene: 'docks' });
    expect(talk({ lone: 'docks' }).tellsOf).toEqual({ id: 'puuvaim', scene: 'knoll' });
  });

  it('ft_1_82.AC33 an evening in a style is told of by its own name', () => {
    const talk = roomTalk(input({ day: '1998-11-01', remindedToday: true, visit: 1, here: { accordionist: 'plaza' }, lone: { scene: 'plaza', who: 'traveller', told: 'waltz' } }));
    expect(talk.kiur).toEqual([{ line: 'kiur.headsUp.waltz.plaza', params: {} }]);
    expect(talk.tellsOf).toEqual({ id: 'waltz', scene: 'plaza' });
  });

  it('ft_1_82.AC28 those who play by the fire are told of as one, before anybody else', () => {
    const here = { puuvaim: 'knoll', fisherman: 'knoll', scholar: 'knoll', fiddler: 'plaza' }, fire = { who: ['fisherman', 'scholar', 'birdwatcher'] };
    const talk = (toldHere: Record<string, string>, over: Partial<RoomTalkInput> = {}) => roomTalk(input({ day: '1998-11-01', remindedToday: true, visit: 1, here, fire, toldHere, ...over }));
    expect(talk({}).kiur).toEqual([{ line: 'kiur.headsUp.fire.knoll', params: {} }]);
    expect(talk({}).tellsOf).toEqual({ id: 'fire', scene: 'knoll' });
    expect(talk({ fire: 'knoll' }).tellsOf).toEqual({ id: 'puuvaim', scene: 'knoll' });
    expect(talk({ fire: 'knoll', puuvaim: 'knoll', fiddler: 'plaza' }).tellsOf).toBeNull();
    // the others' hours are over: one alone is told of by name
    expect(talk({}, { here: { fisherman: 'knoll' } }).tellsOf).toEqual({ id: 'fisherman', scene: 'knoll' });
  });

  it('ft_1_82.AC39 friends who meet to play are told of as one, at the fullest place, and none of them by name', () => {
    const here = { traveller: 'docks', fisherman: 'docks', scholar: 'plaza', fiddler: 'plaza', puuvaim: 'knoll' }, jams = [{ who: ['traveller', 'fisherman'], scene: 'docks' }, { who: ['scholar', 'fiddler'], scene: 'plaza' }];
    const talk = (toldHere: Record<string, string>) => roomTalk(input({ day: '1998-11-01', remindedToday: true, visit: 1, here, jams, toldHere }));
    expect(talk({}).kiur).toEqual([{ line: 'kiur.headsUp.jam.docks', params: {} }]);
    expect(talk({ jam: 'docks' }).tellsOf).toEqual({ id: 'puuvaim', scene: 'knoll' });
    expect(talk({ jam: 'docks', puuvaim: 'knoll' }).tellsOf).toBeNull();
  });

  it('ft_1_27.AC2 on the deadline day the teacher is in the room and asks for the piece; not before, and not once she checked it', () => {
    expect(roomTalk(input()).checkup).toBeNull();
    expect(roomTalk(input({ day: '1998-11-25' })).checkup).toEqual({ piece: 'a', arrival: { line: 'teacherSays.arrive.today', piece: 'a', params: {} } });
    const asked: Curriculum = { ...curriculum, calendar: [{ day: '1998-11-21', kind: 'test', piece: 'a' }] };
    expect(roomTalk(input({ day: '1998-11-21', curriculum: asked })).checkup?.arrival).toEqual({ line: 'teacherSays.arrive', piece: 'a', params: { days: 4 } });
    const checked: WorldState = { ...empty, teacherVisits: [{ day: '1998-11-25', piece: 'a', result: 'notYet' }] };
    expect(roomTalk(input({ day: '1998-11-25', world: checked })).checkup).toBeNull();
  });

  it('ft_1_26.AC9 before her test time she is not here yet and her boat is still coming; after her check-up it is gone', () => {
    const timed: Curriculum = { ...curriculum, testTime: '17:00' };
    const before = roomTalk(input({ day: '1998-11-25', minutes: 600, curriculum: timed, remindedToday: true }));
    expect(before).toEqual({ kiur: [{ line: 'kiur.headsUp.teacher.boat', params: {} }], checkup: null, tellsOf: null, next: 1020 });
    const at = roomTalk(input({ day: '1998-11-25', minutes: 1020, curriculum: timed, remindedToday: true }));
    expect(at.checkup?.piece).toBe('a');
    expect(at.kiur).toEqual([{ line: 'kiur.headsUp.teacher.landed', params: {} }]);
    const checked: WorldState = { ...empty, teacherVisits: [{ day: '1998-11-25', piece: 'a', result: 'notYet' }] };
    expect(roomTalk(input({ day: '1998-11-25', minutes: 1100, curriculum: timed, world: checked, remindedToday: true }))).toEqual({ kiur: [], checkup: null, tellsOf: null, next: null });
  });

  it('ft_1_27.AC3 a reminder said counts as reminded today; a heads-up does not', () => {
    expect(remindsIn([{ line: 'kiur.remind.now', piece: 'a', params: { gap: 2 } }])).toBe(true);
    expect(remindsIn([{ line: 'kiur.remind.unmeasured', piece: 'a', params: { plays: 1, need: 3 } }])).toBe(true);
    expect(remindsIn([{ line: 'kiur.headsUp.teacher.boat', params: {} }])).toBe(false);
    expect(remindsIn([])).toBe(false);
  });
});

const bar = (n: number, at: string, over: Partial<BarPlay> = {}): BarPlay => ({
  at, pieceId: 'a', bar: n, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [], ...over,
});

describe("the check-up's play (ft_1_27.AC2)", () => {
  const before: BarPlay[] = [0, 1, 2].map((n) => bar(n, `1998-11-25T09:0${n}:00.000Z`, { firstTry: 1 }));
  const heard: BarPlay[] = [
    bar(0, '1998-11-25T10:00:00.000Z'),
    bar(1, '1998-11-25T10:00:10.000Z', { firstTry: 3 }),
    bar(2, '1998-11-25T10:00:20.000Z', { misses: [{ tick: 0, track: 'RH', midi: 61 }] }),
  ];
  const log: PracticeLog = { bars: [...before, ...heard] };

  it('ft_1_27.AC2 she hears the first whole play after the check-up began, with its score and the bars (1-based) that had a mistake', () => {
    const play = checkupPlay(log, 'a', 3, '1998-11-25T09:30:00.000Z', DEFAULT_EVALUATION_RULES);
    expect(play?.piece).toBe('a');
    expect(play?.barsWithMistakes).toEqual([2, 3]);
    expect(play?.score).toBeGreaterThan(0);
    // core_09.AC25 a piece with a pick-up names its bars as printed: the pick-up is 0, so the same bars are 1 and 2
    expect(checkupPlay(log, 'a', 3, '1998-11-25T09:30:00.000Z', DEFAULT_EVALUATION_RULES, 0)?.barsWithMistakes).toEqual([1, 2]);
    expect(checkupPlay(log, 'a', 3, '1998-11-25T11:00:00.000Z', DEFAULT_EVALUATION_RULES)).toBeNull();
    // a play stopped before the last bar is not heard
    expect(checkupPlay({ bars: heard.slice(0, 2) }, 'a', 3, '1998-11-25T09:30:00.000Z', DEFAULT_EVALUATION_RULES)).toBeNull();
    // a section played is not the piece
    expect(checkupPlay({ bars: heard.map((b) => ({ ...b, section: { first: 0, last: 2 } })) }, 'a', 3, '1998-11-25T09:30:00.000Z', DEFAULT_EVALUATION_RULES)).toBeNull();
  });

  it('ft_1_27.AC2 the check-up is kept in the world with her verdict: two short lines on the measured score against the expected level', () => {
    const { world, verdict } = holdCheckup(empty, '1998-11-25', { piece: 'a', score: 91.5, barsWithMistakes: [] }, 90, '1998-11-25T17:00:00.000Z');
    expect(verdict.result).toBe('passed');
    expect(verdict.lines.map((l) => l.line)).toEqual(['teacherSays.result', 'teacherSays.passed']);
    expect(world.teacherVisits).toEqual([{ day: '1998-11-25', piece: 'a', result: 'passed', at: '1998-11-25T17:00:00.000Z' }]);
    const notYet = holdCheckup(empty, '1998-11-25', { piece: 'a', score: 70, barsWithMistakes: [3] }, 90, '1998-11-25T17:00:00.000Z');
    expect(notYet.verdict.lines.map((l) => l.line)).toEqual(['teacherSays.result', 'teacherSays.notYet.bar']);
    expect(notYet.world.teacherVisits[0]!.result).toBe('notYet');
  });
});

describe('Kiur reminds of an assigned lesson, test or review (core_16 rule 6, ft_1_27)', () => {
  const due = (days: number) => ({ plan: 'lesson-book', node: 'half-step', kind: 'lesson' as const, ref: 'half-step', due: '1998-11-25', days });
  const quiet = [status({ delta: 0 })];

  it('ft_1_27.AC3 core_16.AC4 Kiur names the assigned node and the days to its due day, after the piece\'s reminder, once a day', () => {
    expect(roomTalk(input({ statuses: quiet, day: '1998-11-01', assigned: due(5) })).kiur).toEqual([{ line: 'kiur.remind.assigned', assigned: { plan: 'lesson-book', node: 'half-step' }, params: { days: 5 } }]);
    expect(roomTalk(input({ statuses: quiet, day: '1998-11-01', assigned: due(5), remindedToday: true })).kiur).toEqual([]);
    expect(roomTalk(input({ occasion: 'open', assigned: due(5) })).kiur.map((l) => l.line)).toEqual(['kiur.remind.trend', 'kiur.remind.assigned']);
  });

  it('ft_1_27.AC3 core_16.AC4 on its due day and after it Kiur says so, with the days past (AX-2.1: the fact, no blame)', () => {
    expect(roomTalk(input({ statuses: quiet, day: '1998-11-01', assigned: due(0) })).kiur[0]).toEqual({ line: 'kiur.remind.assignedToday', assigned: { plan: 'lesson-book', node: 'half-step' }, params: {} });
    expect(roomTalk(input({ statuses: quiet, day: '1998-11-01', assigned: due(-3) })).kiur[0]).toEqual({ line: 'kiur.remind.assignedPast', assigned: { plan: 'lesson-book', node: 'half-step' }, params: { days: 3 } });
    expect(remindsIn(roomTalk(input({ statuses: quiet, day: '1998-11-01', assigned: due(2) })).kiur)).toBe(true);
  });
});

describe("Kiur speaks for the teacher's helper (ft_1_55.AC11)", () => {
  const quiet = [status({ delta: 0 })];
  const helper = { piece: 'a', scene: 'knoll' };

  it('ft_1_55.AC11 once a day Kiur says she asked him to check on the piece, and on every visit where the note lies', () => {
    expect(roomTalk(input({ statuses: quiet, day: '1998-11-01', helper })).kiur).toEqual([
      { line: 'kiur.remind.helper', piece: 'a', params: {} },
      { line: 'kiur.headsUp.helper.knoll', params: {} },
    ]);
    expect(roomTalk(input({ statuses: quiet, day: '1998-11-01', helper, remindedToday: true })).kiur).toEqual([{ line: 'kiur.headsUp.helper.knoll', params: {} }]);
    expect(roomTalk(input({ statuses: quiet, day: '1998-11-01', helper: null })).kiur).toEqual([]);
  });
});
