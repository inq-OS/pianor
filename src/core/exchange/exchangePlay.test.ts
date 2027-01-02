import { describe, expect, it } from 'vitest';
import { sliceChart } from '../chart';
import { compilePiece } from '../piece/compile';
import { pairsForPlay } from '../phrases';
import { answer, BOOK_PAY, EXCHANGE_RULES, startExchange } from './answer';
import { WaitMode } from '../judge';
import { payPoints } from '../progression/payRuler';
import { songRules } from './songRound';
import { answerable, answerBarPlays, answerWorth, exchangeAfter, pairBarPlays, turnCharts } from './exchangePlay';

const rules = { ...EXCHANGE_RULES };
const meta = JSON.stringify({ id: 'au', title: 'T', level: 7, status: 'draft', hands: ['RH'], phrases: [{ name: 'a', bars: [1, 4] }], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
const chart = compilePiece({ abc: 'X:1\nT:T\nM:4/4\nL:1/4\nK:C\nC C C D | E2 D2 | C E D D | C4 |]', meta }).chart!;
const pair = pairsForPlay(chart, 'au')[0]!;
const world = { flags: [], items: [], met: { puuvaim: { firstDay: '2000-01-01', lastDay: '2000-01-05', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 as const } } }, teacherVisits: [] };

/** The fixture with a left hand an octave under the right. */
const twoHands = {
  ...chart,
  range: { ...chart.range, low: chart.range.low - 12 },
  tracks: [...chart.tracks, ...chart.tracks.map((t) => ({ ...t, id: `${t.id}-lh`, hand: 'LH' as const }))],
  notes: [...chart.notes, ...chart.notes.map((n) => ({ ...n, track: `${n.track}-lh`, midi: n.midi - 12, spelling: { ...n.spelling, octave: n.spelling.octave - 1 } }))].sort((a, b) => a.tick - b.tick),
};
const played = (c: typeof chart) => {
  const play = new Set(c.tracks.filter((t) => t.role === 'play').map((t) => t.id));
  return c.notes.filter((n) => play.has(n.track)).length;
};

describe('the answer in the hands the piece was learned in (program-concepts section 8, choice 11)', () => {
  it('ft_1_21.AC26 a piece learned with one hand is answered with that hand alone; with both, or one-hand pieces, as written', () => {
    const both = turnCharts(twoHands, pair);
    const left = turnCharts(twoHands, pair, 'LH');
    expect(played(left.answer)).toBe(played(both.answer) / 2);
    expect(left.answer.tracks.filter((t) => t.role === 'play').map((t) => t.hand)).toEqual(['LH']);
    // the staff still maps every answer note
    expect(left.answerOnStaff).toHaveLength(left.answer.notes.length);
    // a hand the piece does not have changes nothing
    expect(played(turnCharts(chart, pair, 'LH').answer)).toBe(played(turnCharts(chart, pair).answer));
  });

  it('ft_1_21.AC26 a pair whose answer leaves the learned hand resting is not asked: there would be nothing to play and the turn would never end', () => {
    // the left hand rests in the answer's bars (as in an echo piece, where the hands take turns)
    const answerStart = chart.bars[pair.answer.bars.from]!.startTick;
    const echo = { ...twoHands, notes: twoHands.notes.filter((n) => !(n.track.endsWith('-lh') && n.tick >= answerStart)) };
    expect(answerable(echo, pair, 'LH')).toBe(false);
    expect(answerable(echo, pair, 'RH')).toBe(true);
    expect(answerable(echo, pair)).toBe(true);
    // the judge of such an answer is done before a key, and says nothing: the exchange would wait for ever
    expect(new WaitMode(turnCharts(echo, pair, 'LH').answer).getState().stepCount).toBe(0);
  });
});

describe('an answer that repeats its question (AX-0: the student reads the answer)', () => {
  const tune = (abc: string) => compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:C\n${abc}`, meta }).chart!;
  const span = { ...pair, question: { ...pair.question, bars: { from: 0, to: 1 } }, answer: { ...pair.answer, bars: { from: 2, to: 3 } } };

  it('ft_1_21.AC24 is not asked, whether it repeats the whole question or its beginning; one other note makes it askable', () => {
    expect(answerable(tune('C D E F | G2 G2 | C D E F | G2 G2 |]'), span)).toBe(false);
    expect(answerable(tune('C D E F | G2 G2 | C D E F | G4 |]'), span)).toBe(false);
    expect(answerable(tune('C D E F | G2 G2 | C D E F | G2 E2 |]'), span)).toBe(true);
    // the whole question, then only a pick-up: hardly a note to read; with more new notes it is askable
    expect(answerable(tune('C D E F | G4 | C D E F | G2 E2 |]'), span)).toBe(false);
    expect(answerable(tune('C D E F | G4 | C D E F | G E C2 |]'), span)).toBe(true);
  });

  it('ft_1_21.AC24 is not asked where the question holds only keys of the answer\'s first chord: played back, it presses no wrong key', () => {
    expect(answerable(tune('[CEG]2 [CEG]2 | [CEG]4 | [CEGc]2 F2 | G4 |]'), span)).toBe(false);
    expect(answerable(tune('[CEG]2 [CEG]2 | [CFG]4 | [CEGc]2 F2 | G4 |]'), span)).toBe(true);
    // one key again and again plays the answer's first note, then is wrong; and a question that rests in the learned hand is no echo
    expect(answerable(tune('C C C C | C4 | C D E F | G4 |]'), span)).toBe(true);
    expect(answerable(tune('z4 | z4 | C D E F | G4 |]'), span)).toBe(true);
  });
});

describe('a turn of the exchange on the staff (ft_1_21.AC26)', () => {
  it('ft_1_21.AC26 the staff holds the question and the answer, each with its own notes', () => {
    const turn = turnCharts(chart, pair);
    expect(turn.staff.bars).toHaveLength(4);
    expect(turn.answerBars).toEqual({ from: 2, to: 3 });
    expect(turn.answer.notes.map((n) => n.midi)).toEqual([60, 64, 62, 62, 60]);
    expect(turn.answerOnStaff.map((i) => turn.staff.notes[i]!.midi)).toEqual([60, 64, 62, 62, 60]);
    expect(turn.questionOnStaff.map((i) => turn.staff.notes[i]!.midi)).toEqual([60, 60, 60, 62, 64, 62]);
    expect(turn.question.notes).toHaveLength(6);
    expect(sliceChart(chart, 2, 3).notes).toHaveLength(5);
  });
});

describe('the answer as practice (ft_1_21.AC29)', () => {
  it('ft_1_21.AC29 an answer\'s bars go into the practice log as the piece\'s own bars, with its wrong keys', () => {
    const turn = turnCharts(chart, pair);
    const mode = new WaitMode(turn.answer);
    const press = (midi: number, i: number) => [...mode.handle({ kind: 'on', midi, velocity: 80, timeMs: 1000 + i * 400, source: 'test' }), ...mode.handle({ kind: 'off', midi, velocity: 0, timeMs: 1100 + i * 400, source: 'test' })];
    const events = [61, 60, 64, 62, 62, 60].flatMap(press);
    const plays = answerBarPlays(events, turn, '2000-01-05T10:00:00.000Z');
    expect(plays.map((p) => [p.pieceId, p.bar, p.notes, p.firstTry])).toEqual([['au', 2, 4, 3], ['au', 3, 1, 1]]);
    expect(plays[0]!.section).toEqual({ first: 2, last: 3 });
    expect(plays[0]!.misses).toHaveLength(1);
  });
});

describe('what an answer is worth (ft_1_21.AC28)', () => {
  const turn = turnCharts(chart, pair);
  /** The answer played with `quarter` ms a quarter, `extra` ms more before its last note. */
  const at = (quarter: number, extra = 0) => {
    const mode = new WaitMode(turn.answer), { notes } = turn.answer;
    return notes.flatMap((n, i) => mode.handle({ kind: 'on', midi: n.midi, velocity: 80, timeMs: 1000 + (n.tick / 480) * quarter + (i === notes.length - 1 ? extra : 0), source: 'test' }));
  };
  const written = 60000 / turn.answer.tempoMap[0]!.bpm;

  it('ft_1_21.AC28 ft_0_10.AC14 played as written it is worth its points by the pay ruler; slower or uneven, less', () => {
    const full = answerWorth(turn.answer, at(written));
    expect(full).toBeCloseTo(BOOK_PAY.base + payPoints(turn.answer), 1);
    expect(answerWorth(turn.answer, at(2 * written))).toBeLessThan(full);
    expect(answerWorth(turn.answer, at(written, 2 * written))).toBeLessThan(full);
  });

  it('ft_1_21.AC28 a phrase of a character\'s whole song holds 2 XP and its points, a pair of the book 5 and the same', () => {
    const points = answerWorth(turn.answer, at(written), rules) - 5;
    expect(points).toBeGreaterThan(0);
    expect(answerWorth(turn.answer, at(written), songRules(7)) - 2).toBeCloseTo(points);
  });
});

describe('a pair played whole from the phrase book (ft_1_22.AC13)', () => {
  it('ft_1_22.AC13 its bars are a section play of the piece, question and answer', () => {
    const turn = turnCharts(chart, pair);
    const mode = new WaitMode(turn.staff);
    const press = (midi: number, i: number) => [...mode.handle({ kind: 'on', midi, velocity: 80, timeMs: 1000 + i * 400, source: 'test' }), ...mode.handle({ kind: 'off', midi, velocity: 0, timeMs: 1100 + i * 400, source: 'test' })];
    const events = turn.staff.notes.map((n) => n.midi).flatMap(press);
    const plays = pairBarPlays(events, turn, '2000-01-05T10:00:00.000Z');
    expect(plays.map((p) => p.bar)).toEqual([0, 1, 2, 3]);
    expect(plays.every((p) => p.notes === p.firstTry && p.pieceId === 'au')).toBe(true);
    expect(plays[0]!.section).toEqual({ first: 0, last: 3 });
  });
});

describe('a finished exchange in the world (ft_1_21.AC28, ft_1_22.AC12)', () => {
  const qs = ['a', 'b', 'c', 'd', 'e'];
  const won = [0, 0, 0].reduce((s, w) => answer(s, { wrong: w, firstTry: 5, notes: 5 }, rules), startExchange({ visitor: 'puuvaim', seed: 's', questions: qs }, rules));

  it('ft_1_21.AC28 a won exchange gives the rung of the visitor\'s ladder; every pair asked is heard', () => {
    const after = exchangeAfter(world, { character: 'puuvaim', state: won, item: 'oak-leaf', day: '2000-01-05' });
    expect(after.items).toEqual(['oak-leaf']);
    expect(after.met['puuvaim']?.tugs.won).toBe(1);
    expect(Object.keys(after.pairs ?? {})).toEqual(['a', 'b', 'c']);
  });

  it('ft_1_52.AC4 a rung won with no token lost glows for good, once; one won with a token lost does not', () => {
    const won1 = (glow: boolean, before: Parameters<typeof exchangeAfter>[0] = world) => exchangeAfter(before, { character: 'puuvaim', state: won, item: 'oak-leaf', glow, day: '2000-01-05' });
    expect(won1(false)).not.toHaveProperty('glowing');
    expect(won1(true).glowing).toEqual(['oak-leaf']);
    expect(won1(true, won1(true)).glowing).toEqual(['oak-leaf']);
    // a later win with a token lost takes no glow away
    expect(won1(false, won1(true)).glowing).toEqual(['oak-leaf']);
  });

  it('ft_1_21.AC28 a lost exchange is counted and never keeps the character away; the wait of a tug lost before stays as it was', () => {
    const lost = [2, 2, 2].reduce((s, w) => answer(s, { wrong: w, firstTry: 3, notes: 5 }, rules), startExchange({ visitor: 'puuvaim', seed: 's', questions: qs }, rules));
    const end = { character: 'puuvaim', state: lost, item: 'oak-leaf', day: '2000-01-05' };
    const after = exchangeAfter(world, end);
    expect(after.met['puuvaim']?.tugs.lost).toBe(1);
    expect(after.met['puuvaim']).not.toHaveProperty('lastLostTug');
    const tug = { piece: 'both-hands', at: '2000-01-02T10:00:00Z' };
    expect(exchangeAfter({ ...world, met: { puuvaim: { ...world.met.puuvaim, lastLostTug: tug } } }, end).met['puuvaim']?.lastLostTug).toEqual(tug);
  });

  it('ft_1_21.AC37 a pair the student led is heard, not answered clean: its answer was the character\'s', () => {
    const state = answer(startExchange({ visitor: 'puuvaim', seed: 's', questions: qs }, rules), { wrong: 0, firstTry: 5, notes: 5, move: 'lead' }, rules);
    const before = { ...world, pairs: { a: { heardOn: '2000-01-01' } } };
    const as = (move: 'whole' | undefined) => ({ ...state, turns: state.turns.map((turn) => ({ ...turn, move })) }) as unknown as typeof state;
    const kept = (s: typeof state) => exchangeAfter(before, { character: 'puuvaim', state: { ...s, done: 'left' }, item: undefined, day: '2000-01-05' }).pairs?.['a'];
    expect(kept(state)).toEqual({ heardOn: '2000-01-01' });
    expect(kept(as(undefined))).toEqual({ heardOn: '2000-01-01', mineOn: '2000-01-05' });
    // both halves played unheard hold the answer too
    expect(kept(as('whole'))).toEqual({ heardOn: '2000-01-01', mineOn: '2000-01-05' });
  });

  it('ft_1_52 rule 2 a made pair is read at sight: it is not kept in the book, the book\'s pairs beside it are', () => {
    let state = startExchange({ visitor: 'puuvaim', seed: 's', questions: qs }, rules);
    for (let i = 0; i < 3; i++) state = answer(state, { wrong: 0, firstTry: 5, notes: 5 }, rules);
    const after = exchangeAfter(world, { character: 'puuvaim', state, item: 'oak-leaf', day: '2000-01-05', made: new Set(['b']) });
    expect(Object.keys(after.pairs ?? {})).toEqual(['a', 'c']);
    expect(after.items).toEqual(['oak-leaf']);
  });

  it('ft_1_21.AC28 a lost or left exchange gives nothing and takes nothing; its asked pairs are heard', () => {
    const left = { ...answer(startExchange({ visitor: 'puuvaim', seed: 's', questions: qs }, rules), { wrong: 3, firstTry: 2, notes: 5 }, rules), done: 'left' as const };
    const after = exchangeAfter({ ...world, items: ['acorn'] }, { character: 'puuvaim', state: left, item: 'oak-leaf', day: '2000-01-05' });
    expect(after.items).toEqual(['acorn']);
    expect(after.pairs).toEqual({ a: { heardOn: '2000-01-05' } });
  });
});
