// Every guessed number of the register is found again when it is planted in synthetic play (core_24.AC1): the backups here are
// made up (`synthetic`), and go through the save format's own reader as a real one does.
import { describe, expect, it } from 'vitest';
import { shippedLadders } from '../../tests/helpers/ladders';
import type { Curriculum } from '../../src/core/curriculum/curriculum';
import { emptyKnowledge, type Knowledge } from '../../src/core/knowledge/knowledge';
import { recordItemsOf } from '../../src/core/concepts';
import { START_PERFORMANCE } from '../../src/core/learn/performance';
import { learnPlan } from '../../src/core/learn/plan';
import { START_PROGRESS, type LearnProgress } from '../../src/core/learn/progress';
import { START_PULSE } from '../../src/core/learn/pulse';
import { startTempoProgress } from '../../src/core/autotrain/progress';
import { helperPlay, sendHelper } from '../../src/core/plans/helper';
import type { BarPlay } from '../../src/core/progression/practiceLog';
import type { Round } from '../../src/core/progression/roundLog';
import { emptyProfile, recordAttempt, type ProfileData } from '../../src/core/progression/profile';
import { parseProgressionConfig } from '../../src/core/progression/config';
import { Random } from '../../src/core/random';
import { curriculumDocument, knowledgeDocument, practiceLogDocument, splitProfile } from '../../src/core/save/documents';
import { emptyRecord, keepAnswers } from '../../src/core/trainer/practiceRecord';
import { readdirSync, readFileSync } from 'node:fs';
import { GUESSED_NUMBERS } from './guessedNumbers';
import { pieceChart } from './labelledSet';
import { measureNumber, realPlayOf, type RealPlay } from './realPlay';

const PIECE = 'twinkle-twinkle';
const SONGS = ['twinkle-twinkle', 'au-clair-de-la-lune', 'aunt-rhody', 'auld-lang-syne'];
/** Long enough to tell a share near all right from one a little under it: bad days are rare, so few days prove little. */
const DAYS = 90;
const dayOf = (iso: string) => iso.slice(0, 10);
const at = (day: number, minute = 0, second = 0) => new Date(Date.UTC(1999, 0, 1 + day, 10, minute, second)).toISOString();

/** A player's backup, through the game's own format. */
function backup(change: { profile?: Partial<ProfileData>; bars?: BarPlay[]; knowledge?: Partial<Knowledge>; curriculum?: Curriculum }): RealPlay {
  const { core } = splitProfile({ ...emptyProfile('p1', 'synthetic', at(0)), ...change.profile });
  const text = JSON.stringify({
    format: 'pianor-profile', exportVersion: 2, exportedAt: at(10 * DAYS),
    documents: {
      profile: { schemaVersion: 2, ...core }, practiceLog: JSON.parse(practiceLogDocument.serialize({ bars: change.bars ?? [] })),
      curriculum: JSON.parse(curriculumDocument.serialize(change.curriculum ?? { base: 85, pieces: [], calendar: [] })),
      knowledge: JSON.parse(knowledgeDocument.serialize({ ...emptyKnowledge(), ...change.knowledge })),
    },
  });
  return realPlayOf(JSON.parse(text), dayOf);
}

const learning = (progress: Partial<LearnProgress>, piece = PIECE) => ({ profile: { learning: { [piece]: { ...START_PROGRESS, ...progress } } } });
const bar = (day: number, index: number, change: Partial<BarPlay> = {}, second = 5 * index): BarPlay => ({ at: at(day, 0, second), pieceId: PIECE, bar: index, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [], ...change });
const result = { chartId: PIECE, contentVersion: 1, notes: 20, firstTryCorrect: 20, mistakes: 0, accuracy: 1, rhythmErrorMs: null, hints: { noteNames: 0, fingers: 0 }, bothHands: { notes: 0, together: 0 } };
const PROGRESSION = parseProgressionConfig(JSON.parse(readFileSync('content/curriculum/progression.json', 'utf8')));

/** A share dealt out evenly over the answers, so what comes back is off by no luck of the draw. */
class Dealt {
  private owed = 0.5;
  constructor(private readonly random: Random) {}
  chance(share: number): boolean {
    this.owed += share;
    if (this.owed < 1) return false;
    this.owed -= 1;
    return true;
  }
  next = () => this.random.next();
  int = (min: number, max: number) => this.random.int(min, max);
}

/**
 * What a student of `DAYS` days would leave behind if the measure of each number were truly `truth`: a share is dealt out
 * over the answers, a middle scattered round it.
 */
const PLANTED: Record<string, (truth: number, random: Dealt) => RealPlay> = {
  'levels.rise': (truth, random) => {
    const items = recordItemsOf(shippedLadders('reading-c4')[0]!.levels[0]!.rule);
    let record = emptyRecord();
    for (let day = 0; day < 3 * DAYS; day++) {
      // three clean days pass the level; from then on the day's first answers are as planted
      const answers = items.flatMap((item) => [{ item, firstTry: day < 3 || random.chance(truth) }, ...Array.from({ length: 20 }, () => ({ item, firstTry: true }))]);
      record = keepAnswers(record, answers, at(day), dayOf);
    }
    return backup({ knowledge: { record } });
  },
  'placing.held': (truth, random) => {
    const { items, placing } = placed();
    const record = [1, 2, 3, 4, 5].reduce((kept, day) => keepAnswers(kept, items.map((item) => ({ item, firstTry: random.chance(truth) })), at(day), dayOf), emptyRecord());
    return backup({ knowledge: { record }, profile: { placing } });
  },
  'learn.loop': (truth, random) => {
    // a loop on the first note of a bar each day, then the bar: with another note missed when that one is right
    const chart = pieceChart(PIECE)!, second = chart.bars[1]!;
    return backup({
      profile: { rounds: days(1, (day) => round(day, { kind: 'note-loop', asked: String(second.startTick) })) },
      bars: Array.from({ length: DAYS + 1 }, (_, day) => bar(day, 1, { at: at(day, 5), firstTry: 3, misses: [{ tick: random.chance(truth) ? 480 : 0, track: 'rh', midi: 60 }] })),
    });
  },
  'rounds.counted': (truth, random) => backup({ profile: { rounds: days(3, (day, i) => round(day, { counted: random.chance(truth) }, i)) } }),
  'learn.steps': (truth, random) => {
    const chart = pieceChart(PIECE)!, plan = learnPlan(chart);
    const bars = Array.from({ length: DAYS }, (_, day) => chart.bars.map((b) => bar(day + 1, b.index, random.chance(truth) ? {} : { firstTry: 3 }))).flat();
    return backup({ ...learning({ step: plan.length, medals: plan.map(() => 'gold' as const), medalDays: plan.map(() => dayOf(at(0))) }), bars });
  },
  'learn.tries': (truth, random) => backup(learning({ rows: days(1, (day) => ({ kind: 'grow' as const, first: day, last: day, most: Math.max(1, Math.round(truth) + random.int(-1, 1)), now: 0, day: dayOf(at(day)) })) })),
  'learn.even': (truth, random) => backup(learning({ tests: days(2, (day) => ({ day: dayOf(at(day)), step: 1, bpm: 80, sd: 10, mad: 8, drift: 0, halts: 0, steady: random.chance(truth) })) })),
  'learn.pulse': (truth, random) => backup(learning({ pulse: { ...START_PULSE, tests: days(2, (day) => ({ day: dayOf(at(day)), step: 1, kind: 'confirm' as const, firstBar: 0, bpm: 80, spread: 8, drift: 0, stops: 0, counts: random.chance(truth), bars: [] })) } })),
  'learn.tempo-step': (truth, random) => backup({ profile: { learning: Object.fromEntries(['a', 'b', 'c', 'd'].map((piece) => {
    let day = 0;
    const tests = Array.from({ length: 8 }, (_, step) => Array.from({ length: Math.max(1, truth + random.int(-1, 1) * (truth > 2 ? 1 : 0)) }, () => ({ day: dayOf(at(day++)), kind: 'pass' as const, percent: 50 + 5 * step, firstBar: 0, played: 8, clean: 8 }))).flat();
    return [piece, { ...START_PROGRESS, tempo: { ...startTempoProgress(8, 50), tests } }];
  })) } }),
  'learn.performance': (truth, random) => backup(learning({ performance: { ...START_PERFORMANCE, tests: days(2, (day) => ({ day: dayOf(at(day)), percent: 100, steps: 40, right: 40, slips: 0, recovered: 0, recoverable: 0, counts: random.chance(truth), bars: [] })) } })),
  'tempo.follow': (truth, random) => backup({ profile: { attempts: days(3, (day, i) => ({ ...attempt(day, i), play: { mode: 'tempo' as const, tempoPercent: 80, pacePercent: random.chance(truth) ? 68 : 78 } })) } }),
  'exchange.won': (truth, random) => backup({ profile: { exchanges: days(2, (day, i) => ({ at: at(day, i), visitor: 'puuvaim', outcome: random.chance(truth) ? 'won' as const : 'lost' as const, turns: [], xp: 1 })) } }),
  'exchange.made': (truth, random) => backup({ profile: { exchanges: days(1, (day) => ({ at: at(day), visitor: 'puuvaim', outcome: 'won' as const, xp: 1, turns: [0, 1].map(() => ({ pair: 'made', wrong: 0, notes: 12, firstTry: right(12, truth, random), token: 'student' as const, cracked: false, made: { ladder: 'intervals', level: 3 } })) })) } }),
  'recall.due': (truth, random) => backup({ knowledge: { reviews: days(5, (day, i) => ({ card: `card-${i % 5}`, at: at(day, i % 5), rating: random.chance(truth) ? 3 as const : 1 as const })) } }),
  'sight.staircase': (truth, random) => backup({ profile: { sight: { passages: days(3, (day, i) => ({ ...sightPassage(day), at: at(day, i % 3), rightOnTime: right(40, truth, random) })) } } }),
  'xp.trainers': (truth, random) => backup({
    // a pass of eight bars, ten seconds each, for 4 XP: 3 a minute
    // and before each a start given up, minutes earlier
    bars: days(3, (day, i) => [...[0, 1, 2].map((b) => bar(day, b, { at: at(day, 5 * (i % 3) - 3, 10 * b) })), ...Array.from({ length: 8 }, (_, b) => bar(day, b, { at: at(day, 5 * (i % 3), 10 * (b + 1)) }))]).flat(),
    profile: {
      attempts: days(3, (day, i) => ({ ...attempt(day, i), at: at(day, 5 * (i % 3), 80), xp: { ...attempt(day, i).xp, total: 4 } })),
      trainerSessions: days(1, (day) => ({ trainer: 'note' as const, at: at(day, 40), ms: 300_000, items: 30, firstTry: 28, xp: Math.round(5 * 3 * truth * (0.8 + 0.4 * random.next())), best: 10 })),
    },
  }),
  'xp.quick': (truth, random) => {
    // a new note every second day, right each day it is met: its times count from its fourth day on
    let record = emptyRecord();
    for (let day = 0; day < DAYS; day++) for (let n = 0; n <= day / 2; n++) record = keepAnswers(record, [{ item: `note:${48 + n}`, firstTry: true, latencyMs: Math.round(2500 * truth * (0.8 + 0.4 * random.next())) }], at(day), dayOf);
    return backup({ knowledge: { record } });
  },
  'trainer.summary': (truth, random) => backup({ profile: { trainerSessions: days(3, (day) => ({ trainer: 'note' as const, at: at(day), ms: 300_000, items: 1000, firstTry: Math.round(700 * (1 + truth * (random.chance(0.5) ? 1 : -1))), xp: 5, best: 10 })) } }),
  'piece.levels': (truth) => backup({ profile: { attempts: ['a', 'b', 'c', 'd'].flatMap((piece) => {
    // XP a play so that the steps from level 2 on, 100 to 300 XP wide, take `truth` plays in the middle
    return Array.from({ length: Math.ceil((900 * truth) / 200) }, (_, i) => ({ ...attempt(0, i), pieceId: piece, result: { ...result, chartId: piece }, pieceXp: Math.round(200 / truth) }));
  }).map((a, i) => ({ ...a, n: i + 1 })) } }),
  'piece.retained': (truth, random) => {
    // three clean plays on a day have the piece learned; from the next day on the day's first play is as planted, those after it and those of later weeks are clean
    const play = (pieceId: string, day: number, minute: number, share: number) => pieceChart(pieceId)!.bars.map((_, index) => bar(day, index, { pieceId, at: at(day, minute, index), notes: 20, firstTry: right(20, share, random) }));
    return backup({ bars: SONGS.flatMap((song) => [0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap((day) => [0, 1, 2].flatMap((n) => play(song, day, 5 * n, n === 0 && day > 0 && day < 6 ? truth : 1)))) });
  },
  'topic.practised': (truth, random) => {
    const record = (topic: string, day: number, minute: number, share: number) => ({ at: at(day, minute), topics: [topic], source: 'trainer' as const, ref: 'note', items: 20, firstTry: right(20, share, random) });
    return backup({ knowledge: { evidence: days(1, (day) => day).filter((day) => day < 9).flatMap((day) => ['B1', 'B2', 'B3', 'B4', 'B5', 'B6'].flatMap((topic) => [record(topic, day, 0, day > 0 && day < 6 ? truth : 1), record(topic, day, 5, 1)])) } });
  },
  'helper.done': (truth, random) => {
    let curriculum: Curriculum = { base: 85, pieces: [], calendar: [] };
    for (let day = 0; day < DAYS; day += 1) {
      const today = dayOf(at(9 * day));
      curriculum = sendHelper(curriculum, 'p1', { piece: 'twinkle', from: 1, to: 2 }, 8, today);
      if (random.chance(truth)) for (let play = 0; play < 3; play++) curriculum = helperPlay(curriculum, `helper-${2 * day + 1}`, true, 3);
      // the teacher's own choice of plays and days says nothing of the defaults
      curriculum = sendHelper(curriculum, 'p1', { piece: 'twinkle', from: 1, to: 2, plays: 1, days: 1 }, 8, today);
      curriculum = helperPlay(curriculum, `helper-${2 * day + 2}`, true, 1);
    }
    return backup({ curriculum });
  },
  'suggest.taken': (truth, random) => backup({ profile: { suggested: Array.from({ length: DAYS }, (_, i) => {
    // each stands two days, and is taken on the second or not at all
    const taken = random.chance(truth);
    return [0, 1].map((d) => ({ day: dayOf(at(2 * i + d)), piece: `piece-${i}`, step: 8, ...(taken && d === 1 ? { taken: true as const } : {}) }));
  }).flat() } }),
  'suggest.exercise': (truth, random) => backup({ profile: { suggestedExercises: Array.from({ length: DAYS }, (_, i) => ({ day: dayOf(at(i)), trainer: 'note' as const, lag: 4, ...(random.chance(truth) ? { taken: true as const } : {}) })) } }),
  'suggest.step': (truth, random) => {
    const pieces = Array.from({ length: 30 }, (_, i) => `piece-${i}`);
    const met = pieces.flatMap((pieceId, i) => Array.from({ length: 8 }, (_, b) => bar(i, b, { pieceId, notes: 8, firstTry: right(8, truth, random) })));
    // the bars played again, and a play from before the piece was suggested, say nothing of the step
    const other = pieces.flatMap((pieceId, i) => [bar(i, 0, { pieceId, at: at(i, 30), notes: 8, firstTry: 8 }), ...(i > 0 ? [bar(i - 1, 0, { pieceId, notes: 8, firstTry: 8 })] : [])]);
    return backup({ bars: [...met, ...other].sort((a, b) => a.at.localeCompare(b.at)), profile: { suggested: pieces.map((piece, i) => ({ day: dayOf(at(i)), piece, step: 8, taken: true as const })) } });
  },
};

const round = (day: number, change: Partial<Round> = {}, i = 0): Round => ({ at: at(day + 1, i % 3), kind: 'mend', step: 'far', piece: PIECE, of: 4, right: 4, wrong: 0, counted: true, ms: 60_000, ...change });
/** A placing round that found the fourth level of every reading ladder, and what those levels add. */
const placed = () => {
  const ladders = shippedLadders('reading').filter((l) => l.levels.length > 4);
  return { items: [...new Set(ladders.flatMap((l) => recordItemsOf(l.levels[3]!.rule)))], placing: { last: { day: dayOf(at(0)), ms: 300_000, tunes: 12, rounds: 1, more: false, levels: Object.fromEntries(ladders.map((l) => [l.id, 4])) } } };
};
const sightPassage = (day: number) => ({ at: at(day), day: dayOf(at(day)), seed: `${day}`, frame: { level: 1, bars: 4, bpm: 60, climb: 0 as const }, focus: 'all', level: 1, cover: 'none' as const, notes: 40, rightOnTime: 40, beats: 16, beatsKept: 16, slips: 0, recovered: 0, xp: 5 });
const days = <T>(perDay: number, make: (day: number, i: number) => T): T[] => Array.from({ length: DAYS * perDay }, (_, i) => make(Math.floor(i / perDay), i));
const right = (notes: number, share: number, random: Dealt) => Array.from({ length: notes }, () => random.chance(share)).filter(Boolean).length;
const plain = recordAttempt(emptyProfile('p1', 'synthetic', at(0)), result, PROGRESSION, new Date(at(0))).attempt;
const attempt = (day: number, i: number) => ({ ...plain, n: i + 1, at: at(day, i % 60) });

const number = (id: string) => GUESSED_NUMBERS.find((n) => n.id === id)!;
/** The planted value read back; one part is planted, so one comes out. */
const found = (id: string, truth: number) => {
  const measured = measureNumber(number(id), [PLANTED[id]!(truth, new Dealt(new Random(id)))]);
  expect(measured).toHaveLength(1);
  return measured[0]!;
};

describe('the guessed numbers against planted play (core_24.AC1)', () => {
  it('core_24.AC1 every number of the register has a planted student, an own id and words for each way it can be off', () => {
    expect(Object.keys(PLANTED).sort()).toEqual(GUESSED_NUMBERS.map((n) => n.id).sort());
    for (const { meant, under, over, today, by, unit } of GUESSED_NUMBERS) {
      const [from, to] = meant();
      expect(from).toBeLessThan(to);
      expect(today()).not.toMatch(/undefined|NaN/);
      if (from > 0 && !(unit === 'days' && from === 1)) expect(under).not.toBe('');
      if (!(by === 'share' && to === 1)) expect(over).not.toBe('');
    }
  });

  it.each(GUESSED_NUMBERS.map((n) => n.id))('core_24.AC1 %s: a value inside what it was meant to be never asks for a change, one far off names its side', (id) => {
    const { meant, by, under, over, unit } = number(id);
    const [from, to] = meant();
    // whole plays and days: a middle one can take
    const middle = unit === 'days' || unit === '' ? Math.round((from + to) / 2) : (from + to) / 2;
    const inside = found(id, middle);
    expect(['holds', 'open']).toContain(inside.verdict);
    expect(Math.abs(inside.value! - middle)).toBeLessThan(by === 'share' ? 0.03 : 0.25 * middle + 0.02);
    if (under) expect(found(id, unit === '' ? 1 : from / 4).verdict).toBe('under');
    if (over) expect(found(id, by === 'share' ? Math.min(1, to + (1 - to) * 0.99) : unit === '%' ? Math.min(1, 2.5 * to) : 2.5 * to).verdict).toBe('over');
  });

  it('core_24.AC1 the auto-player\'s bars are no student\'s', () => {
    const own = backup({ bars: [bar(1, 0), bar(2, 0, { auto: true })] });
    expect(own.log.bars).toHaveLength(1);
    expect(own.autoBars).toBe(1);
  });

  it('core_24.AC1 a step of a quest speaks for itself, so an easy first step hides no hard one; a round left half way or the auto-player\'s is none', () => {
    const play = backup({ profile: { rounds: [
      ...days(1, (day) => round(day)), ...days(1, (day) => round(day, { step: 'bar', counted: day % 4 === 0 })), ...days(1, (day) => round(day, { counted: false, left: true })),
      ...days(1, (day) => round(day, { counted: false, auto: true })),
    ] } });
    expect(play.autoRounds).toBe(DAYS);
    const found = new Map(measureNumber(number('rounds.counted'), [play]).map((m) => [m.part, m]));
    expect([...found.keys()]).toEqual(['mend', 'mend, far', 'mend, bar']);
    expect(found.get('mend, bar')).toMatchObject({ verdict: 'under', answers: DAYS });
    expect(found.get('mend, far')!.value).toBe(1);
  });

  it('core_24.AC1 what every quest, passage and exchange pays a minute comes back beside the trainers\'', () => {
    const minute = (day: number, xp: number) => ({ at: at(day, 45), ms: 120_000, xp });
    const pieces = PLANTED['xp.trainers']!(1, new Dealt(new Random('pay')));
    const profile = {
      ...pieces.profile,
      rounds: days(2, (day, i) => round(day, { ms: 60_000, ...(i % 2 === 0 ? { xp: 18 } : { counted: false, left: true as const }) }, i)).concat(days(1, (day) => round(day, { kind: 'touch' }))),
      sight: { passages: days(1, (day) => ({ ...sightPassage(day), ...minute(day, 6) })) },
      exchanges: days(1, (day) => ({ ...minute(day, 1), visitor: 'puuvaim', outcome: 'won' as const, turns: [] })),
    };
    const verdicts = Object.fromEntries(measureNumber(number('xp.trainers'), [{ ...pieces, profile }]).map((m) => [m.part, m.verdict]));
    expect(verdicts).toEqual({ note: 'holds', mend: 'over', sight: 'holds', exchange: 'under' });
  });

  it('core_24.AC1 a looped note a stopped run never reached, or the resting hand\'s, is read at the next play that came to it', () => {
    const chart = pieceChart(PIECE)!, start = chart.bars[1]!.startTick, half = 960;
    expect(chart.notes.filter((note) => note.tick === start + half).map((note) => note.track)).toEqual(['rh']);
    const loop = [round(1, { kind: 'note-loop', asked: String(start + half) })];
    const read = (...after: Partial<BarPlay>[]) => {
      const bars = [bar(1, 1), ...after.map((change, i) => bar(3 + i, 1, change))];
      return [...number('learn.loop').read(backup({ profile: { rounds: loop }, bars })).values()].flat().map((a) => a.value);
    };
    const miss = (tick: number) => ({ tick, track: 'rh', midi: 60 });
    // stopped at the bar's first note; stopped after the looped one; all four played
    expect(read({ firstTry: 0, misses: [miss(0)] })).toEqual([]);
    expect(read({ firstTry: 0, misses: [miss(0)] }, { firstTry: 2, misses: [miss(half)] })).toEqual([0]);
    expect(read({ firstTry: 2, misses: [miss(half + 480)], notes: 5 })).toEqual([1]);
    expect(read({ hands: { LH: { notes: 4, firstTry: 4 } } })).toEqual([]);
    expect(read({ firstTry: 3, misses: [miss(0)] })).toEqual([1]);
  });

  it('core_24.AC1 a loop of one hand is read from that hand alone', () => {
    // a tick both hands play
    const both = 'beyer-op101-08', chart = pieceChart(both)!, tracks = (tick: number) => new Set(chart.notes.filter((n) => n.tick === tick).map((n) => n.track));
    const tick = chart.notes.find((n) => tracks(n.tick).size === 2)!.tick, at0 = chart.bars.find((b) => tick < b.endTick)!;
    const track = (hand: 'LH' | 'RH') => chart.tracks.find((t) => t.hand === hand)!.id;
    const read = (asked: string, change: Partial<BarPlay>) => {
      const bars = [bar(1, at0.index, { pieceId: both }), bar(3, at0.index, { pieceId: both, ...change })];
      return [...number('learn.loop').read(backup({ profile: { rounds: [round(1, { kind: 'note-loop', asked, piece: both })] }, bars })).values()].flat().map((a) => a.value);
    };
    const missed = (hand: 'LH' | 'RH') => ({ firstTry: 3, misses: [{ tick: tick - at0.startTick, track: track(hand), midi: 60 }] });
    expect(read(`${tick} RH`, { hands: { RH: { notes: 4, firstTry: 4 } } })).toEqual([1]);
    expect(read(`${tick} RH`, missed('LH'))).toEqual([1]);
    expect(read(`${tick} RH`, missed('RH'))).toEqual([0]);
    expect(read(String(tick), missed('LH'))).toEqual([0]);
    expect(read(String(tick), { hands: { RH: { notes: 4, firstTry: 4 } } })).toEqual([]);
  });

  it('core_24.AC1 a chunk of Touch that helps after misses is no run of the piece, and a round left open pays its day no less', () => {
    const last = pieceChart(PIECE)!.bars.length - 1;
    const touch = (asked: string, counted: boolean) => days(1, (day) => round(day, { kind: 'touch', step: 'written', asked, counted }));
    const rounds = [...touch(`0-${last}`, false), ...touch('0-1', true)];
    expect(measureNumber(number('rounds.counted'), [backup({ profile: { rounds } })])).toMatchObject([{ part: 'touch', answers: DAYS, value: 0, verdict: 'under' }]);
    const pieces = PLANTED['xp.trainers']!(1, new Dealt(new Random('pay')));
    const paid = days(3, (day, i) => round(day, i % 3 < 2 ? { xp: 3 } : { xp: 0, ms: 3_600_000 }, i))
      // and most rounds are left at once: the usual is one played to its end
      .concat(days(2, (day, i) => round(day, { counted: false, left: true, ms: 100 }, i)));
    expect(measureNumber(number('xp.trainers'), [{ ...pieces, profile: { ...pieces.profile, rounds: paid } }]).find((m) => m.part === 'mend')).toMatchObject({ verdict: 'holds' });
  });

  it('core_24.AC1 what was learned long after the placing round says nothing of it', () => {
    const { items, placing } = placed();
    const record = Array.from({ length: DAYS }, (_, day) => day + 1).reduce((kept, day) => keepAnswers(kept, items.map((item) => ({ item, firstTry: day > 5 })), at(day), dayOf), emptyRecord());
    expect(measureNumber(number('placing.held'), [backup({ profile: { placing }, knowledge: { record } })])).toMatchObject([{ answers: 5 * items.length, value: 0, verdict: 'under' }]);
    // the record has lost the days next to the round; two bad days are too few to blame it
    const from = (day: number, to: number) => backup({ profile: { placing }, knowledge: { record: Array.from({ length: to - day }, (_, i) => day + i).reduce((kept, d) => keepAnswers(kept, items.map((item) => ({ item, firstTry: false })), at(d), dayOf), emptyRecord()) } });
    expect(measureNumber(number('placing.held'), [from(15, 60)])).toMatchObject([{ answers: 0, verdict: 'few' }]);
    expect(measureNumber(number('placing.held'), [from(1, 3)])).toMatchObject([{ verdict: 'few', groups: 2 }]);
  });

  it('core_24.AC1 a topic called practised before the oldest record kept, or a piece never called learned, says nothing', () => {
    const round = (day: number, firstTry: number) => ({ at: at(day), topics: ['B2'], source: 'trainer' as const, ref: 'note', items: 20, firstTry });
    const folded = { records: 9, items: 180, firstTry: 180, from: at(0), to: at(1), bestShare: 1 };
    const evidence = [2, 3, 4, 5, 6, 7].map((day) => round(day, 12));
    expect(measureNumber(number('topic.practised'), [backup({ knowledge: { evidence, summaries: { B2: { trainer: folded } } } })])).toMatchObject([{ answers: 0, verdict: 'few' }]);
    expect(measureNumber(number('topic.practised'), [backup({ knowledge: { evidence } })])).toMatchObject([{ answers: 0, verdict: 'few' }]);
    const bars = [1, 2, 3, 4, 5].flatMap((day) => pieceChart(PIECE)!.bars.map((_, index) => bar(day, index, { firstTry: 2 })));
    expect(measureNumber(number('piece.retained'), [backup({ bars })])).toMatchObject([{ answers: 0, verdict: 'few' }]);
  });

  it('core_24.AC1 a loop older than the log of its piece says nothing', () => {
    const play = backup({ profile: { rounds: [round(1, { kind: 'note-loop', asked: '0' })] }, bars: [bar(9, 0)] });
    expect(measureNumber(number('learn.loop'), [play])[0]).toMatchObject({ verdict: 'few', answers: 0 });
  });

  it('core_24.AC3 a few days of rounds are too little play to say anything', () => {
    const play = backup({ profile: { rounds: days(3, (day, i) => round(day, { counted: false }, i)).slice(0, 12) } });
    expect(measureNumber(number('rounds.counted'), [play])[0]).toMatchObject({ verdict: 'few', answers: 12, groups: 4 });
  });

  it.each(GUESSED_NUMBERS.map((n) => [n.id, n.doc] as const))('core_24.AC4 the file that holds the guess names %s', (id, doc) => {
    const file = doc.includes('/') ? `${doc}.md` : `features/${readdirSync('docs/features').find((name) => name.startsWith(`${doc}-`))!}`;
    expect(readFileSync(`docs/${file}`, 'utf8').includes(`\`${id}\``)).toBe(true);
  });
});
