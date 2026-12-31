// Covers core_11.AC1, core_11.AC2, core_11.AC3, core_11.AC4, core_11.AC5, core_11.AC6, core_14.AC7, core_15 rule 7, core_16.AC6, core_17 rule 9.
import { describe, expect, it } from 'vitest';
import progressionJson from '../../content/curriculum/progression.json';
import curriculumV1 from '../fixtures/saves/documents/curriculum.v1.json';
import curriculumV1KeyLights from '../fixtures/saves/documents/curriculum.v1.keylights.json';
import curriculumV1Sight from '../fixtures/saves/documents/curriculum.v1.sight.json';
import curriculumV1Young from '../fixtures/saves/documents/curriculum.v1.young.json';
import curriculumV1Pieces from '../fixtures/saves/documents/curriculum.v1.pieces.json';
import curriculumV1OwnPlan from '../fixtures/saves/documents/curriculum.v1.own-plan.json';
import curriculumV1Plans from '../fixtures/saves/documents/curriculum.v1.plans.json';
import knowledgeV1 from '../fixtures/saves/documents/knowledge.v1.json';
import knowledgeV1Ladder from '../fixtures/saves/documents/knowledge.v1.ladder.json';
import knowledgeV1Recall from '../fixtures/saves/documents/knowledge.v1.recall.json';
import knowledgeV1Fit from '../fixtures/saves/documents/knowledge.v1.fit.json';
import knowledgeV1Tests from '../fixtures/saves/documents/knowledge.v1.tests.json';
import knowledgeV1Record from '../fixtures/saves/documents/knowledge.v1.record.json';
import practiceLogV1 from '../fixtures/saves/documents/practiceLog.v1.json';
import practiceLogV1Reasons from '../fixtures/saves/documents/practiceLog.v1.reasons.json';
import profileV1 from '../fixtures/saves/documents/profile.v1.json';
import profileV2 from '../fixtures/saves/documents/profile.v2.json';
import profileV2PlayedWith from '../fixtures/saves/documents/profile.v2.playedWith.json';
import profileV2Rounds from '../fixtures/saves/documents/profile.v2.rounds.json';
import record from '../fixtures/saves/documents/record.v17.json';
import worldV1 from '../fixtures/saves/documents/world.v1.json';
import studioV1 from '../fixtures/saves/documents/studio.v1.json';
import studioV1Draft from '../fixtures/saves/documents/studio.v1.draft.json';
import {
  PROFILE_SCHEMA_VERSION, ProfileRepository, parseProfile, parseProgressionConfig, recordAttempt,
} from '../../src/core/progression';
import {
  PROFILE_DOCUMENT_V1_HOLDS, SAVE_DOCUMENT_NAMES, curriculumDocument, joinProfile, knowledgeDocument, practiceLogDocument, profileDocument, readDocument,
  splitProfile, studioDocument, worldDocument, type DroppedEntry,
} from '../../src/core/save/documents';
import { DEFAULT_LEARN_SETTINGS } from '../../src/core/learn/progress';
import { DEFAULT_RAMP, rampAfterLap } from '../../src/core/transport';
import { emptyStudio } from '../../src/core/studio/studio';
import type { WorldState } from '../../src/core/island/worldState';
import type { Curriculum } from '../../src/core/curriculum/curriculum';
import { addEvidence, emptyKnowledge, keepMedal, type Knowledge } from '../../src/core/knowledge/knowledge';
import { DEFAULT_PLAN_ID, assignedNodes, defaultPlan } from '../../src/core/plans/assignment';
import { loadPlan } from '../../src/core/plans/plan';
import lessonBookJson from '../../content/curricula/lesson-book.json';
import { MemoryStore } from '../../src/io/storage/MemoryStore';

const config = parseProgressionConfig(progressionJson);
const fixtures = import.meta.glob<unknown>('../fixtures/saves/profile.v*.json', { eager: true, import: 'default' });

function setup(store = new MemoryStore()) {
  let id = 0;
  const told: string[] = [];
  const onDropped = (_: string, dropped: readonly { where: string }[]) => told.push(...dropped.map((d) => d.where));
  return { store, told, repository: new ProfileRepository(store, config, { now: () => new Date(Date.UTC(1998, 10, 17, 10)), idFactory: () => `id-${++id}`, onDropped }) };
}

const perfect = (chartId: string) => ({
  chartId, contentVersion: 1, notes: 4, firstTryCorrect: 4, mistakes: 0, accuracy: 1, rhythmErrorMs: null, hints: { noteNames: 0, fingers: 0 }, bothHands: { notes: 0, together: 0 },
});
const bar = (n: number, tempoPercent: number) => ({
  at: `1998-11-17T10:00:0${n}.000Z`, pieceId: 'a', bar: n, notes: 4, firstTry: 4, timing: null, mode: 'wait' as const, tempoPercent, section: null, misses: [],
});
const key = (id: string, name: string) => `pianor/v1/player/${id}/${name}`;
/** A stored text without the stamp the repository puts ahead of a practice log's fields. */
const unstamped = (text: string | null) => text?.replace(/^\{"stamp":"[\w-]+",/, '{') ?? null;
const pretty = (text: string | null) => `${JSON.stringify(JSON.parse(unstamped(text)!), null, 2)}\n`;
const fileText = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

const world: WorldState = {
  flags: ['met-puuvaim'], items: ['golden-leaf'],
  met: { puuvaim: { firstDay: '1998-11-17', lastDay: '1998-11-18', toldAt: '1998-11-18T15:00:00.000Z', taught: ['puuvaim-1'], taughtOn: { 'puuvaim-1': '1998-11-17' }, tugs: { won: 1, lost: 2, bestLevel: 1 }, lastLostTug: { piece: 'puuvaim-1', at: '1998-11-18T16:00:00.000Z' } } },
  teacherVisits: [{ day: '1998-11-18', piece: 'little-steps', result: 'notYet' }],
};
const knowledge: Knowledge = keepMedal(addEvidence(emptyKnowledge(), [
  { at: '1998-11-17T10:06:00.000Z', topics: ['D1'], source: 'lesson', ref: 'half-step#check', items: 8, firstTry: 8, latencyMs: 1200 },
]), 'half-step', 'gold');
const curriculum: Curriculum = {
  base: 85,
  pieces: [{ piece: 'little-steps', deadline: '1998-12-01', priority: 7, overrides: { lastPlays: 8 } }],
  calendar: [{ day: '1998-12-01', kind: 'lesson', text: 'teacher' }],
};

describe('core_11.AC1: a player is five documents, each with its own version', () => {
  it('core_14.AC6 names the five documents, the profile at version 2 with one step and the others (knowledge among them) at version 1 with none', () => {
    expect(SAVE_DOCUMENT_NAMES).toEqual(['profile', 'practiceLog', 'world', 'curriculum', 'knowledge']);
    expect([profileDocument().schemaVersion, profileDocument().migrations.map((m) => m.from)]).toEqual([2, [1]]);
    for (const doc of [practiceLogDocument, worldDocument, curriculumDocument, knowledgeDocument]) {
      expect([doc.schemaVersion, doc.migrations]).toEqual([1, []]);
    }
  });

  it('ft_1_21.AC9 golden: the profile step 1 to 2 turns the battle records into tug records, drops the campaign and the battle setting, and leaves its input unchanged', () => {
    const input = structuredClone(profileV1);
    expect(profileDocument().migrations[0]!.migrate(input)).toEqual(profileV2);
    expect(input).toEqual(profileV1);
    const read = profileDocument().parse(JSON.stringify(profileV1));
    expect(read.tugs.map((t) => [t.n, t.characterId, t.won, t.exchanges, t.xp])).toEqual(profileV1.battles.map((b) => [b.n, b.monsterId, b.won, b.rounds, b.xp]));
    expect(pretty(profileDocument().serialize(read))).toBe(fileText(profileV2));
  });

  it('core_14.AC6 golden: each current fixture reads and writes back byte for byte', () => {
    const cases = [[profileDocument(), profileV2], [practiceLogDocument, practiceLogV1], [practiceLogDocument, practiceLogV1Reasons], [profileDocument(), profileV2Rounds], [worldDocument, worldV1], [curriculumDocument, curriculumV1], [curriculumDocument, curriculumV1Pieces], [curriculumDocument, curriculumV1Plans], [curriculumDocument, curriculumV1KeyLights], [curriculumDocument, curriculumV1Young], [curriculumDocument, curriculumV1Sight], [knowledgeDocument, knowledgeV1], [knowledgeDocument, knowledgeV1Ladder], [knowledgeDocument, knowledgeV1Recall], [knowledgeDocument, knowledgeV1Tests], [knowledgeDocument, knowledgeV1Fit], [knowledgeDocument, knowledgeV1Record], [studioDocument, studioV1], [studioDocument, studioV1Draft]] as const;
    for (const [doc, fixture] of cases) {
      const value = (doc as typeof worldDocument).parse(JSON.stringify(fixture));
      expect(pretty((doc as typeof worldDocument).serialize(value)), doc.name).toBe(fileText(fixture));
      const dropped: DroppedEntry[] = [];
      expect(pretty((doc as typeof worldDocument).checkedText(value, new WeakSet(), dropped)), doc.name).toBe(fileText(fixture)); // core_11.AC6
      expect(dropped).toEqual([]);
    }
  });

  it('core_17 rule 9: the studio is one document per install, new at version 1: none stored is the empty studio, a newer one is refused', () => {
    expect(studioDocument.parse(null)).toEqual(emptyStudio());
    expect(studioDocument.parse(JSON.stringify(studioV1)).lessons[0]!.from).toEqual({ lesson: 'half-step', version: 1 });
    expect(readDocument(studioDocument, JSON.stringify({ ...studioV1, schemaVersion: 2 }))).toEqual({ ok: false, errors: ['studio: version 2 is newer than this game understands (1)'] });
    // a lesson left as a draft carries an optional mark of version 1 (d069.3); one without it is no draft
    expect(studioDocument.parse(JSON.stringify(studioV1)).lessons[0]).not.toHaveProperty('draft');
    expect(studioDocument.parse(JSON.stringify(studioV1Draft)).lessons[0]!.draft).toBe(true);
    expect(SAVE_DOCUMENT_NAMES).not.toContain('studio');
  });

  // core_12.AC9
  it('ft_1_22.AC22 the lines a character said and the tunes it sent are kept, and a world without them reads as before', () => {
    const kept = { ...world, met: { puuvaim: { ...world.met.puuvaim!, said: ['talk.puuvaim.menu'] } }, carried: [{ piece: 'puuvaim-1', from: 'puuvaim', to: 'fisherman', askedOn: '1998-11-18' }] };
    expect(worldDocument.parse(worldDocument.serialize(kept))).toEqual(kept);
    expect(worldDocument.parse(worldDocument.serialize(world))).toEqual(world);
  });

  it('ft_1_52.AC4 the prizes that glow are kept, and a world without them reads as before', () => {
    const kept = { ...world, glowing: ['oak-leaf'] };
    expect(worldDocument.parse(worldDocument.serialize(kept))).toEqual(kept);
    expect(worldDocument.parse(worldDocument.serialize(world))).not.toHaveProperty('glowing');
  });

  it('a filled world and curriculum go round, and a missing document is its empty value', () => {
    expect(worldDocument.parse(worldDocument.serialize(world))).toEqual(world);
    expect(curriculumDocument.parse(curriculumDocument.serialize(curriculum))).toEqual(curriculum);
    expect(worldDocument.parse(null)).toEqual({ flags: [], items: [], met: {}, teacherVisits: [] });
    expect(curriculumDocument.parse(null)).toEqual({ base: 85, pieces: [], calendar: [] });
    expect(practiceLogDocument.parse(null)).toEqual({ bars: [] });
  });

  it('core_14.AC4 core_14.AC5 the ladder and the axes\' best values are optional fields of version 1: a document without them reads with none, and a wrong rung is refused', () => {
    expect(knowledgeDocument.parse(JSON.stringify(knowledgeV1))).not.toHaveProperty('ladder');
    expect(knowledgeDocument.parse(JSON.stringify(knowledgeV1))).not.toHaveProperty('skillBest');
    expect(knowledgeDocument.parse(JSON.stringify(knowledgeV1Ladder))).toMatchObject({ ladder: { D1: 'practised' }, skillBest: { reading: 27 } });
    expect(readDocument(knowledgeDocument, JSON.stringify({ ...knowledgeV1Ladder, ladder: { D1: 'new' } }))).toMatchObject({ ok: false });
    expect(readDocument(knowledgeDocument, JSON.stringify({ ...knowledgeV1Ladder, skillBest: { ear: 101 } }))).toMatchObject({ ok: false });
  });

  it('core_14.AC7 golden: a test\'s best share is an optional field of the knowledge version 1 (d069.3), beside the test and teacher records; a document without it still reads', () => {
    expect(knowledgeDocument.parse(JSON.stringify(knowledgeV1))).not.toHaveProperty('tests');
    const read = knowledgeDocument.parse(JSON.stringify(knowledgeV1Tests));
    expect(read.tests).toEqual({ 'steps-test': 0.9 });
    expect(read.evidence.map((e) => [e.source, e.teacherMark])).toEqual([['test', undefined], ['test', undefined], ['teacher', 3]]);
    expect(readDocument(knowledgeDocument, JSON.stringify({ ...knowledgeV1Tests, tests: { 'steps-test': 1.2 } }))).toMatchObject({ ok: false });
    expect(readDocument(knowledgeDocument, JSON.stringify({ ...knowledgeV1Tests, tests: { '': 0.5 } }))).toMatchObject({ ok: false });
  });

  it('core_14 slice 2 golden: the wrong keys of a bar by reason are an optional field of the practice log version 1 (d069.3); a log without them still reads', () => {
    expect(practiceLogDocument.parse(JSON.stringify(practiceLogV1)).bars.some((b) => 'reasons' in b)).toBe(false);
    expect(practiceLogDocument.parse(JSON.stringify(practiceLogV1Reasons)).bars.map((b) => b.reasons)).toEqual([undefined, { 'neighbour-key': 1 }, undefined, { 'wrong-octave': 1, 'wrong-letter': 2 }]);
    expect(readDocument(practiceLogDocument, JSON.stringify({ ...practiceLogV1Reasons, bars: [{ ...practiceLogV1Reasons.bars[1], reasons: { 'neighbour-key': 0 } }] }))).toMatchObject({ ok: false });
  });

  it('ft_1_25.AC12 what was played with each character is an optional table of the profile version 2 (d069.3): a character that is gone reads, a broken entry costs only itself', () => {
    expect(profileDocument().parse(JSON.stringify(profileV2Rounds)).playedWith).toBeUndefined();
    const dropped: DroppedEntry[] = [], { fisherman, ...others } = profileV2PlayedWith.playedWith;
    expect(profileDocument().parse(JSON.stringify(profileV2PlayedWith)).playedWith).toEqual(profileV2PlayedWith.playedWith);
    const read = profileDocument().parse(JSON.stringify({ ...profileV2PlayedWith, playedWith: { fisherman: { ...fisherman, points: -1 }, ...others } }), dropped);
    expect([read.playedWith, dropped.map((d) => d.where)]).toEqual([others, ['playedWith.fisherman']]);
  });

  it('core_24.AC6 the rounds of quests and trainers are an optional list of the profile version 2 (d069.3): one of a quest that is gone reads, a broken one costs only itself', () => {
    expect(profileDocument().parse(JSON.stringify(profileV2)).rounds).toBeUndefined();
    const dropped: DroppedEntry[] = [];
    const [first, ...rest] = profileV2Rounds.rounds;
    const read = profileDocument().parse(JSON.stringify({ ...profileV2Rounds, rounds: [{ ...first, of: -1 }, ...rest] }), dropped);
    expect([read.rounds?.map((r) => r.kind), read.attempts.length, dropped.map((d) => d.where)]).toEqual([['ear', 'a-quest-that-is-gone'], profileV2Rounds.attempts.length, ['rounds.0']]);
  });

  it('core_26.AC5 the suggestions shown are an optional list of the profile version 2 (d069.3): a broken one costs only itself', () => {
    expect(profileDocument().parse(JSON.stringify(profileV2)).suggested).toBeUndefined();
    const dropped: DroppedEntry[] = [];
    const suggested = [{ day: '1998-11-18', piece: 'a-piece-that-is-gone', step: 8, taken: true }, { day: 'soon', piece: 'x', step: 1 }];
    const read = profileDocument().parse(JSON.stringify({ ...profileV2, suggested }), dropped);
    expect([read.suggested, read.attempts.length, dropped.map((d) => d.where)]).toEqual([[suggested[0]], profileV2.attempts.length, ['suggested.1']]);
  });

  it('core_14.AC6 a filled knowledge document goes round, a missing one is empty, and a wrong one is refused with a reason', () => {
    expect(knowledgeDocument.parse(knowledgeDocument.serialize(knowledge))).toEqual(knowledge);
    expect(knowledgeDocument.parse(null)).toEqual({ evidence: [], summaries: {}, medals: {} });
    expect(readDocument(knowledgeDocument, JSON.stringify({ ...knowledgeV1, medals: { 'half-step': 'tin' } }))).toMatchObject({ ok: false, errors: [expect.stringContaining('knowledge')] });
    expect(readDocument(knowledgeDocument, JSON.stringify({ ...knowledgeV1, schemaVersion: 2 }))).toMatchObject({ ok: false, errors: [expect.stringContaining('newer')] });
  });

  it('core_15 rule 7 golden: the recall cards and their review log are optional fields of the knowledge version 1 (d069.3); a document without them still reads', () => {
    const withRecall = knowledgeDocument.parse(JSON.stringify(knowledgeV1Recall));
    expect(withRecall.cards?.map((c) => [c.id, c.topic, c.fsrs.reps])).toEqual([['half-step#check', 'D1', 2], ['major-scale#check', 'E1', 0]]);
    expect(withRecall.reviews?.map((r) => r.rating)).toEqual([3, 1]);
    const before = knowledgeDocument.parse(JSON.stringify(knowledgeV1));
    expect(['cards' in before, 'reviews' in before]).toEqual([false, false]);
    expect(knowledgeDocument.parse(null)).not.toHaveProperty('cards');
    expect(readDocument(knowledgeDocument, JSON.stringify({ ...knowledgeV1Recall, reviews: [{ card: 'half-step#check', at: '1998-11-18T17:00:00.000Z', rating: 0 }] }))).toMatchObject({ ok: false });
    expect(readDocument(knowledgeDocument, JSON.stringify({ ...knowledgeV1Recall, cards: [{ id: 'x' }] }))).toMatchObject({ ok: false });
  });

  it('core_15.AC6 golden: the fitted initial stabilities are an optional field of the knowledge version 1 (d069.3); a document without them still reads', () => {
    const fitted = knowledgeDocument.parse(JSON.stringify(knowledgeV1Fit));
    expect(fitted.recallFit).toEqual({ initialStability: [0.4071, 1.8203, 4.6125, 12.9007], pairs: 61, at: '1998-11-21T09:15:00.000Z' });
    expect(knowledgeDocument.parse(JSON.stringify(knowledgeV1Recall))).not.toHaveProperty('recallFit');
    expect(knowledgeDocument.parse(knowledgeDocument.serialize(fitted))).toEqual(fitted);
    const fit = knowledgeV1Fit.recallFit;
    expect(readDocument(knowledgeDocument, JSON.stringify({ ...knowledgeV1Fit, recallFit: { ...fit, initialStability: [1, 2, 3] } }))).toMatchObject({ ok: false });
    expect(readDocument(knowledgeDocument, JSON.stringify({ ...knowledgeV1Fit, recallFit: { ...fit, initialStability: [0, 2, 3, 4] } }))).toMatchObject({ ok: false });
    expect(readDocument(knowledgeDocument, JSON.stringify({ ...knowledgeV1Fit, recallFit: { ...fit, pairs: 0 } }))).toMatchObject({ ok: false });
  });

  it('ft_1_51.AC1 golden: the practice record and drill are an optional field of the knowledge version 1 (d069.3); a document without them still reads', () => {
    const read = knowledgeDocument.parse(JSON.stringify(knowledgeV1Record));
    expect(read.record?.items['note:65']).toEqual({ days: { '1999-02-28': [6, 4] }, times: [['1999-02-28', 2600], ['1999-02-28', 3100]], lates: [] });
    expect(read.record?.drill.map((c) => c.item)).toEqual(['note:65', 'note:62']);
    expect(knowledgeDocument.parse(JSON.stringify(knowledgeV1))).not.toHaveProperty('record');
    expect(knowledgeDocument.parse(knowledgeDocument.serialize(read))).toEqual(read);
    const fsrs = knowledgeV1Record.record.drill[0]!.fsrs;
    expect(readDocument(knowledgeDocument, JSON.stringify({ ...knowledgeV1Record, record: { items: { C4: { days: {}, times: [], lates: [] } }, drill: [] } }))).toMatchObject({ ok: false });
    expect(readDocument(knowledgeDocument, JSON.stringify({ ...knowledgeV1Record, record: { items: { 'note:60': { days: { yesterday: [1, 0] }, times: [], lates: [] } }, drill: [] } }))).toMatchObject({ ok: false });
    expect(readDocument(knowledgeDocument, JSON.stringify({ ...knowledgeV1Record, record: { items: {}, drill: [{ item: 'note 60', fsrs }] } }))).toMatchObject({ ok: false });
  });

  it('core_14.AC6 the knowledge document is stored alone, and a damaged one is copied aside while the player loads with none', async () => {
    const { store, repository } = setup();
    const p = await repository.createProfile('Mia');
    expect(await repository.loadKnowledge(p.id)).toEqual(emptyKnowledge());
    await repository.saveDocument(p.id, 'knowledge', knowledge);
    expect(await repository.loadKnowledge(p.id)).toEqual(knowledge);
    const profileText = await store.get(key(p.id, 'profile'));
    await store.set(key(p.id, 'knowledge'), '{ nope');
    expect(await repository.loadKnowledge(p.id)).toEqual(emptyKnowledge());
    const copies = await store.keys(`pianor/v1/corrupt/${p.id}-knowledge-`);
    expect(copies).toHaveLength(1);
    expect(await store.get(copies[0]!)).toBe('{ nope');
    expect(await store.get(key(p.id, 'profile'))).toBe(profileText);
  });

  it('ft_1_26.AC9 the test days and times go round in the curriculum version 1; a version 1 save without them still reads (d069.3)', () => {
    const timed: Curriculum = { ...curriculum, testWeekdays: [1, 4], testTime: '17:30', calendar: [...curriculum.calendar, { day: '1998-11-23', kind: 'test', time: '14:05' }] };
    expect(curriculumDocument.parse(curriculumDocument.serialize(timed))).toEqual(timed);
    expect(readDocument(curriculumDocument, JSON.stringify(curriculumV1))).toMatchObject({ ok: true });
    expect(readDocument(curriculumDocument, JSON.stringify({ ...curriculumV1, testTime: '25:00' }))).toMatchObject({ ok: false });
    expect(readDocument(curriculumDocument, JSON.stringify({ ...curriculumV1, testWeekdays: [7] }))).toMatchObject({ ok: false });
  });

  it('core_16.AC6 golden: a curriculum written before plans reads as before, its pieces as the piece nodes of the default plan, with no version step', () => {
    const read = curriculumDocument.parse(JSON.stringify(curriculumV1Pieces));
    expect([curriculumDocument.schemaVersion, curriculumDocument.migrations]).toEqual([1, []]);
    expect(['plans' in read, 'assignments' in read]).toEqual([false, false]);
    expect(read.pieces).toEqual(curriculumV1Pieces.pieces);
    expect(pretty(curriculumDocument.serialize(read))).toBe(fileText(curriculumV1Pieces));
    const plan = defaultPlan(read);
    expect([plan.id, plan.nodes.map((n) => [n.id, n.kind, n.ref])]).toEqual([DEFAULT_PLAN_ID, [['fern-path', 'piece', 'fern-path'], ['little-steps', 'piece', 'little-steps']]]);
    expect(defaultPlan(curriculumDocument.parse(JSON.stringify(curriculumV1))).nodes).toEqual([]);
  });

  it('core_16.AC6 golden: the plans and assignments are optional fields of the curriculum version 1 (d069.3), and a wrong assignment is refused', () => {
    const read = curriculumDocument.parse(JSON.stringify(curriculumV1Plans));
    expect(pretty(curriculumDocument.serialize(read))).toBe(fileText(curriculumV1Plans));
    expect(read.plans).toEqual([{ plan: 'lesson-book' }]);
    const plans = new Map([['lesson-book', loadPlan(lessonBookJson)], [DEFAULT_PLAN_ID, defaultPlan(read)]]);
    expect(assignedNodes(read, plans, { id: 'p-1', groups: ['tuesday'] }, '1998-11-16').map((n) => [n.plan, n.node, n.due])).toEqual([
      ['lesson-book', 'whole-step', '1998-11-23'], [DEFAULT_PLAN_ID, 'little-steps', '1998-11-30'],
    ]);
    const assignment = curriculumV1Plans.assignments[0]!;
    for (const wrong of [{ priority: 11 }, { grading: 'stars' }, { players: [] }, { due: '23.11.1998' }]) {
      expect(readDocument(curriculumDocument, JSON.stringify({ ...curriculumV1Plans, assignments: [{ ...assignment, ...wrong }] })), JSON.stringify(wrong)).toMatchObject({ ok: false });
    }
    expect(readDocument(curriculumDocument, JSON.stringify({ ...curriculumV1Plans, plans: [{ plan: '' }] }))).toMatchObject({ ok: false });
  });

  it('core_16.AC7 golden: a plan copied from a template is an optional field of a curriculum plan entry (d069.3), tagged with its template and version', () => {
    const read = curriculumDocument.parse(JSON.stringify(curriculumV1OwnPlan));
    expect(pretty(curriculumDocument.serialize(read))).toBe(fileText(curriculumV1OwnPlan));
    expect(read.plans?.[0]?.own).toMatchObject({ id: 'mias-plan', template: 'lesson-book', templateVersion: 1 });
    expect(readDocument(curriculumDocument, JSON.stringify({ ...curriculumV1OwnPlan, plans: [{ plan: 'x', own: { schemaVersion: 1, id: 'Bad Id', nodes: [], links: [] } }] }))).toMatchObject({ ok: false });
    // the plan's own checks run on read too: a loop of needs, or a link to a node it does not hold, is refused
    const own = (links: object[]) => JSON.stringify({ ...curriculumV1OwnPlan, plans: [{ plan: 'x', own: { schemaVersion: 1, id: 'x', nodes: [{ id: 'a', kind: 'lesson', ref: 'a' }, { id: 'b', kind: 'lesson', ref: 'b' }], links } }] });
    expect(readDocument(curriculumDocument, own([{ from: 'a', to: 'b', kind: 'needs' }, { from: 'b', to: 'a', kind: 'needs' }]))).toMatchObject({ ok: false });
    expect(readDocument(curriculumDocument, own([{ from: 'a', to: 'c', kind: 'needs' }]))).toMatchObject({ ok: false });
    expect(readDocument(curriculumDocument, own([{ from: 'a', to: 'b', kind: 'needs' }]))).toMatchObject({ ok: true });
  });

  it('ft_Y_06 golden: the key-light policy is an optional field of the curriculum version 1 (d069.3), and a wrong one is refused', () => {
    const read = curriculumDocument.parse(JSON.stringify(curriculumV1KeyLights));
    expect(read.keyLights).toEqual({ allow: true, characters: ['puuvaim'], maxLevel: 3, pieces: { 'little-steps': 'deny' }, sanctuary: { after: 3, unit: 'bar' } });
    expect(curriculumDocument.parse(JSON.stringify(curriculumV1)).keyLights).toBeUndefined();
    for (const wrong of [{ sanctuary: { after: 0, unit: 'bar' } }, { sanctuary: { after: 3, unit: 'song' } }, { pieces: { a: 'maybe' } }, { maxLevel: 0 }]) {
      expect(readDocument(curriculumDocument, JSON.stringify({ ...curriculumV1KeyLights, keyLights: wrong })), JSON.stringify(wrong)).toMatchObject({ ok: false });
    }
  });

  it('ft_1_61.AC1 golden: the young player is an optional field of the curriculum version 1 (d069.3), and a wrong one is refused', () => {
    expect(curriculumDocument.parse(JSON.stringify(curriculumV1Young)).young).toEqual({ lightAfterS: 8 });
    expect(curriculumDocument.parse(JSON.stringify(curriculumV1)).young).toBeUndefined();
    for (const wrong of [{ lightAfterS: 0 }, { lightAfterS: 16 }, { lightAfterS: 2.5 }, {}]) {
      expect(readDocument(curriculumDocument, JSON.stringify({ ...curriculumV1Young, young: wrong })), JSON.stringify(wrong)).toMatchObject({ ok: false });
    }
  });

  it('ft_1_49.AC11 the curriculum keeps what the teacher asks of First sight without a version step; an older one asks nothing', () => {
    expect(curriculumDocument.parse(JSON.stringify(curriculumV1Sight)).sight).toEqual({ focus: { kind: 'intervals', widest: 2 }, perDay: 3 });
    expect(curriculumDocument.parse(JSON.stringify(curriculumV1)).sight).toBeUndefined();
    for (const wrong of [{ focus: { kind: 'any' }, perDay: 0 }, { focus: { kind: 'intervals', widest: 8 }, perDay: 3 }, { focus: { kind: 'song' }, perDay: 3 }]) {
      expect(readDocument(curriculumDocument, JSON.stringify({ ...curriculumV1Sight, sight: wrong })), JSON.stringify(wrong)).toMatchObject({ ok: false });
    }
  });

  it('refuses a document from a newer game, broken JSON and a wrong shape with a reason, never by throwing from readDocument', () => {
    expect(readDocument(worldDocument, JSON.stringify({ ...worldV1, schemaVersion: 2 }))).toMatchObject({ ok: false, errors: [expect.stringContaining('newer')] });
    expect(readDocument(worldDocument, '{ nope')).toMatchObject({ ok: false, errors: [expect.stringContaining('not valid JSON')] });
    expect(readDocument(curriculumDocument, JSON.stringify({ ...curriculumV1, base: 'x' }))).toMatchObject({ ok: false });
    expect(readDocument(profileDocument(), JSON.stringify({ schemaVersion: 1, id: 'x' }))).toMatchObject({ ok: false });
    expect(readDocument(practiceLogDocument, JSON.stringify({ bars: [] }))).toMatchObject({ ok: false, errors: [expect.stringContaining('no schemaVersion')] });
  });

  it('stores one key per player and document', async () => {
    const { store, repository } = setup();
    const p = await repository.createProfile('Mia');
    await repository.saveDocument(p.id, 'world', world);
    expect((await store.keys('pianor/v1/player/')).sort()).toEqual([key(p.id, 'practiceLog'), key(p.id, 'practiceLogStamp'), key(p.id, 'profile'), key(p.id, 'world')]);
    expect(await store.keys('pianor/v1/profile/')).toEqual([]);
    expect(await repository.loadDocument(p.id, 'world')).toEqual({ ok: true, value: world });
    expect(await repository.loadDocument(p.id, 'curriculum')).toEqual({ ok: true, value: { base: 85, pieces: [], calendar: [] } });
  });
});

describe('core_11.AC2: the one-time move from the single profile record', () => {
  it('golden: a version 17 record becomes the four fixture documents and the record stays untouched', async () => {
    const { store, repository } = setup();
    const text = JSON.stringify(record);
    await store.set('pianor/v1/profile/p-fixture-move', text);
    const loaded = await repository.load('p-fixture-move');
    expect(loaded.ok).toBe(true);
    expect(pretty(await store.get(key('p-fixture-move', 'profile')))).toBe(fileText(profileV2));
    expect(pretty(await store.get(key('p-fixture-move', 'practiceLog')))).toBe(fileText(practiceLogV1));
    expect(pretty(await store.get(key('p-fixture-move', 'world')))).toBe(fileText(worldV1));
    expect(pretty(await store.get(key('p-fixture-move', 'curriculum')))).toBe(fileText(curriculumV1));
    expect(await store.get('pianor/v1/profile/p-fixture-move')).toBe(text);
  });

  it('runs once: later loads read the documents, not the record', async () => {
    const { store, repository } = setup();
    await store.set('pianor/v1/profile/p-fixture-move', JSON.stringify(record));
    const first = await repository.load('p-fixture-move');
    await store.set('pianor/v1/profile/p-fixture-move', JSON.stringify({ ...record, name: 'Changed' }));
    const again = await repository.load('p-fixture-move');
    expect(again).toEqual(first);
    expect(again.ok && again.profile.name).toBe('Fixture Player');
  });

  it('a record of every earlier version moves with every attempt, tug record and practice entry kept', async () => {
    expect(Object.keys(fixtures).length).toBe(PROFILE_SCHEMA_VERSION + 1);
    for (const [path, raw] of Object.entries(fixtures)) {
      const { store, repository } = setup();
      const id = (raw as { id: string }).id;
      await store.set(`pianor/v1/profile/${id}`, JSON.stringify(raw));
      const expected = parseProfile(raw, config);
      expect(expected.ok, path).toBe(true);
      const moved = await repository.load(id);
      expect(moved, path).toEqual({ ok: true, profile: expected.ok && expected.profile });
      // read back from the documents alone, on a new repository
      const reread = await setup(store).repository.load(id);
      expect(reread, path).toEqual(moved);
    }
  });

  it('a move cut short by a failed write is redone on the next start, with every practice bar kept', async () => {
    const store = new MemoryStore();
    await store.set('pianor/v1/profile/p-fixture-move', JSON.stringify(record));
    for (let failAt = 1; failAt <= 4; failAt++) {
      for (const name of SAVE_DOCUMENT_NAMES) await store.remove(key('p-fixture-move', name));
      let writes = 0;
      const flaky = { ...store, get: store.get.bind(store), keys: store.keys.bind(store), remove: store.remove.bind(store),
        set: async (k: string, v: string) => { if (++writes === failAt) throw new Error('closed'); await store.set(k, v); } };
      await expect(setup(flaky as MemoryStore).repository.load('p-fixture-move'), `write ${failAt}`).rejects.toThrow('closed');
      const again = await setup(store).repository.load('p-fixture-move');
      expect(again.ok && again.profile.practice.bars, `write ${failAt}`).toHaveLength(3);
      expect(pretty(await store.get(key('p-fixture-move', 'practiceLog')))).toBe(fileText(practiceLogV1));
    }
  });

  it('a profile document without its practice log and without a record loads with an empty log: the bar history is lost, never the player', async () => {
    const { store, repository } = setup();
    const p = await repository.createProfile('Mia');
    await store.remove(key(p.id, 'practiceLog'));
    const loaded = await repository.load(p.id);
    expect(loaded.ok && loaded.profile.name).toBe('Mia');
    expect(loaded.ok && loaded.profile.practice.bars).toEqual([]);
    expect((await repository.listProfiles()).map((s) => s.name)).toEqual(['Mia']);
  });

  it('a profile document without its practice log beside an old record is copied aside, then moved again', async () => {
    const { store, repository } = setup();
    await store.set('pianor/v1/profile/p-fixture-move', JSON.stringify(record));
    await repository.load('p-fixture-move');
    const profileText = await store.get(key('p-fixture-move', 'profile'));
    await store.remove(key('p-fixture-move', 'practiceLog'));
    const again = await repository.load('p-fixture-move');
    expect(again.ok && again.profile.practice.bars).toHaveLength(3);
    const copies = await store.keys('pianor/v1/corrupt/p-fixture-move-profile-');
    expect(copies).toHaveLength(1);
    expect(await store.get(copies[0]!)).toBe(profileText);
  });

  it('a delete cut short never brings the player back', async () => {
    const store = new MemoryStore();
    await store.set('pianor/v1/profile/p-fixture-move', JSON.stringify(record));
    await setup(store).repository.load('p-fixture-move');
    for (let failAt = 1; failAt <= SAVE_DOCUMENT_NAMES.length + 1; failAt++) {
      let removes = 0;
      const flaky = { ...store, get: store.get.bind(store), keys: store.keys.bind(store), set: store.set.bind(store),
        remove: async (k: string) => { if (++removes === failAt) throw new Error('closed'); await store.remove(k); } };
      await setup(flaky as MemoryStore).repository.deleteProfile('p-fixture-move').catch(() => undefined);
      if (failAt > 2) expect(await setup(store).repository.listProfiles(), `remove ${failAt}`).toEqual([]);
      // the record goes first: once it is gone, whatever is left can only be the moved player, never the progress from before the move
      expect(await store.get('pianor/v1/profile/p-fixture-move'), `remove ${failAt}`).toBe(failAt === 1 ? JSON.stringify(record) : null);
    }
    expect(await setup(store).repository.listProfiles()).toEqual([]);
  });

  it('a damaged record is copied aside and not moved', async () => {
    const { store, repository } = setup();
    await store.set('pianor/v1/profile/bad', '{ nope');
    expect(await repository.load('bad')).toMatchObject({ ok: false, reason: 'corrupt' });
    expect(await store.keys('pianor/v1/player/')).toEqual([]);
  });

  it('a damaged practice log is copied aside and the player loads with an empty log, the other documents untouched', async () => {
    const { store, repository } = setup();
    const p = await repository.createProfile('Mia');
    await store.set(key(p.id, 'practiceLog'), '{ nope');
    const profileText = await store.get(key(p.id, 'profile'));
    const loaded = await repository.load(p.id);
    expect(loaded.ok && loaded.profile.practice.bars).toEqual([]);
    const copies = await store.keys(`pianor/v1/corrupt/${p.id}-practiceLog-`);
    expect(copies).toHaveLength(1);
    expect(await store.get(copies[0]!)).toBe('{ nope');
    expect(await store.get(key(p.id, 'profile'))).toBe(profileText);
    expect((await repository.listProfiles()).map((s) => s.name)).toEqual(['Mia']);
  });

  it('core_11.AC6 a play at a fraction of a percent, as a ramp in BPM gives, is saved as a whole one and opens again', async () => {
    const { repository } = setup();
    const p = await repository.createProfile('Mia');
    const percent = rampAfterLap({ ...DEFAULT_RAMP, step: 5 }, 96, 70, 0, true).percent;
    expect(Number.isInteger(percent)).toBe(false);
    const { profile } = recordAttempt(p, perfect('a'), config, new Date('1998-11-17T10:00:00.000Z'), { mode: 'wait', tempoPercent: percent });
    await repository.save({ ...profile, practice: { bars: [bar(0, 100)] } });
    const loaded = await repository.load(p.id);
    expect(loaded.ok && loaded.profile.attempts[0]!.play.tempoPercent).toBe(75);
  });

  it('core_11.AC6 a save written with a fraction of a percent before that was rounded opens, with every bar and attempt', async () => {
    const { store, repository } = setup();
    const p = await repository.createProfile('Mia');
    const { profile } = recordAttempt(p, perfect('a'), config, new Date('1998-11-17T10:00:00.000Z'), { mode: 'wait', tempoPercent: 100 });
    await repository.save({ ...profile, practice: { bars: [bar(0, 100), bar(1, 100)] } });
    for (const name of ['profile', 'practiceLog']) await store.set(key(p.id, name), (await store.get(key(p.id, name)))!.replaceAll('"tempoPercent":100', '"tempoPercent":79.16666666666666'));
    const loaded = await repository.load(p.id);
    expect(loaded.ok && [loaded.profile.attempts.length, loaded.profile.practice.bars.map((b) => b.tempoPercent)]).toEqual([1, [79, 79]]);
  });

  it('core_11.AC6 one bar and one attempt that cannot be read cost only themselves; the damaged texts are copied aside', async () => {
    const { store, repository } = setup();
    const p = await repository.createProfile('Mia');
    let profile = p;
    for (const id of ['a', 'b', 'c']) profile = recordAttempt(profile, perfect(id), config, new Date('1998-11-17T10:00:00.000Z')).profile;
    await repository.save({ ...profile, practice: { bars: [bar(0, 100), bar(1, 100), bar(2, 100)] } });
    await store.set(key(p.id, 'practiceLog'), (await store.get(key(p.id, 'practiceLog')))!.replace('"bar":1,', '"bar":-1,'));
    await store.set(key(p.id, 'profile'), (await store.get(key(p.id, 'profile')))!.replace('"at":"1998-11-17T10:00:00.000Z","pieceId":"b"', '"at":"","pieceId":"b"'));
    const loaded = await repository.load(p.id);
    expect(loaded.ok && loaded.profile.practice.bars.map((b) => b.bar)).toEqual([0, 2]);
    expect(loaded.ok && loaded.profile.attempts.map((a) => [a.n, a.pieceId])).toEqual([[1, 'a'], [2, 'c']]);
    expect(await store.keys(`pianor/v1/corrupt/${p.id}-`)).toHaveLength(2);
  });

  it('core_11.AC6 a save never writes what it could not read back: a bad entry is left out, copied aside and told of once, a bad setting refuses the save', async () => {
    const { store, repository, told } = setup();
    const p = await repository.createProfile('Mia');
    const practice = { bars: [bar(0, 100), { ...bar(1, 100), notes: 0.5 }, bar(2, 100)] };
    await repository.save({ ...p, practice });
    await repository.save({ ...p, practice }); // the player in memory still holds it: told of once, one copy
    expect(told).toEqual(['bars.1']);
    const [copy] = await store.keys(`pianor/v1/corrupt/${p.id}-`);
    expect(JSON.parse((await store.get(copy!))!)).toEqual([expect.objectContaining({ entry: expect.objectContaining({ bar: 1, notes: 0.5 }) as unknown })]);
    const loaded = await repository.load(p.id);
    expect(loaded.ok && loaded.profile.practice.bars.map((b) => b.bar)).toEqual([0, 2]);
    const before = await store.get(key(p.id, 'profile'));
    await expect(repository.save({ ...p, trainerXp: Number.NaN })).rejects.toThrow('trainerXp');
    const lane = { place: 'above' as const, offset: 0, dots: { ghost: 0, beat: 1, top: 1, bottom: 1 }, wave: { height: 0, reach: 0 } };
    const learn = { ...DEFAULT_LEARN_SETTINGS, beatLanes: Array.from({ length: 4 }, () => lane) };
    await expect(repository.save({ ...p, settings: { ...p.settings, learn } })).rejects.toThrow('beatLanes'); // a list with a rule over all of it
    expect(await store.get(key(p.id, 'profile'))).toBe(before);
  });

  it('core_11.AC6 an attempt of another piece\'s result or out of its number never locks the player out, on writing or on reading', async () => {
    const { store, repository, told } = setup();
    let profile = await repository.createProfile('Mia');
    for (const id of ['a', 'b', 'c']) profile = recordAttempt(profile, perfect(id), config, new Date('1998-11-17T10:00:00.000Z')).profile;
    const [a, b, c] = profile.attempts as [(typeof profile.attempts)[0], (typeof profile.attempts)[0], (typeof profile.attempts)[0]];
    await repository.save({ ...profile, attempts: [a, { ...b, pieceId: 'x' }, { ...c, n: 7 }] });
    const loaded = await repository.load(profile.id);
    expect(loaded.ok && loaded.profile.attempts.map((x) => [x.n, x.pieceId])).toEqual([[1, 'a'], [2, 'c']]);
    await store.set(key(profile.id, 'profile'), (await store.get(key(profile.id, 'profile')))!.replace('"n":2', '"n":9').replace('"pieceId":"a"', '"pieceId":"x"'));
    const again = await repository.load(profile.id);
    expect(again.ok && again.profile.attempts.map((x) => [x.n, x.pieceId])).toEqual([[1, 'c']]);
    expect(told).toEqual(['attempts.1', 'attempts.0']);
  });

  it('core_11.AC6 one bad entry in any list or table (a first sight passage, a learned piece, a character met, a calendar day, a practised item) costs only itself', async () => {
    const { store, repository, told } = setup();
    const p = await repository.createProfile('Mia');
    const learned = { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: null };
    const passage = { at: '1998-11-17T10:00:00.000Z', day: '1998-11-17', seed: 's', frame: { level: 1, bars: 4, bpm: 60, climb: 0 as const }, focus: 'all', level: 1, cover: 'none' as const, notes: 4, rightOnTime: 4, beats: 8, beatsKept: 8, slips: 0, recovered: 0, xp: 5 };
    await repository.save({ ...p, sight: { passages: [passage, { ...passage, beats: 0.5 }] }, learning: { a: learned, b: { ...learned, step: -1 }, '': learned }, ladderLevels: { 'note-values': 2, shapes: 0.5 } });
    const loaded = await repository.load(p.id);
    expect(loaded.ok && [loaded.profile.sight!.passages.length, Object.keys(loaded.profile.learning!), loaded.profile.ladderLevels]).toEqual([1, ['a'], { 'note-values': 2 }]);
    await repository.saveDocument(p.id, 'world', { ...world, met: { ...world.met, x: { ...world.met.puuvaim!, firstDay: 'soon' } } });
    expect(await repository.loadDocument(p.id, 'world')).toEqual({ ok: true, value: world });
    await store.set(key(p.id, 'curriculum'), JSON.stringify({ schemaVersion: 1, ...curriculum, calendar: [...curriculum.calendar, { day: 'soon', kind: 'note' }] }));
    expect(await repository.loadDocument(p.id, 'curriculum')).toEqual({ ok: true, value: curriculum });
    const seen = { days: { '1998-11-17': [1, 0] as const }, times: [], lates: [] };
    await repository.saveDocument(p.id, 'knowledge', { ...knowledge, tests: { a: 1.5, b: 0.5 }, record: { items: { 'note:60': seen, 'NOTE 61': seen, 'note:62': { ...seen, times: [['1998-11-17', -1]] } }, drill: [] } });
    const read = await repository.loadKnowledge(p.id);
    expect([Object.keys(read.record!.items), read.tests]).toEqual([['note:60'], { b: 0.5 }]);
    await store.set(key(p.id, 'knowledge'), (await store.get(key(p.id, 'knowledge')))!.replace('"half-step":"gold"', '"half-step":"gold","x":"tin"'));
    expect((await repository.loadKnowledge(p.id)).medals).toEqual({ 'half-step': 'gold' });
    expect([...told].sort()).toEqual(['calendar.1', 'ladderLevels.shapes', 'learning.', 'learning.b', 'medals.x', 'met.x', 'record.items.NOTE 61', 'record.items.note:62', 'sight.passages.1', 'tests.a']);
  });

  it('a save writes the practice log only when it changed, and again after a write that failed', async () => {
    const { store, repository } = setup();
    const p = await repository.createProfile('Mia');
    const written: string[] = [];
    let full = false;
    const set = store.set.bind(store);
    store.set = (at, value) => {
      if (full) return Promise.reject(new Error('full'));
      written.push(at.split('/').at(-1)!);
      return set(at, value);
    };
    const taken = () => written.splice(0);
    await repository.save({ ...p, trainerXp: 1 });
    expect(taken()).toEqual(['profile']);
    const practised = { ...p, practice: { bars: [bar(0, 100)] } };
    full = true;
    await expect(repository.save(practised)).rejects.toThrow('full');
    full = false;
    await repository.save(practised);
    await repository.save({ ...practised, trainerXp: 2 });
    expect(taken()).toEqual(['practiceLogStamp', 'practiceLog', 'profile', 'profile']);
    const opened = await setup(store).repository.load(p.id);
    expect(opened).toEqual({ ok: true, profile: { ...practised, trainerXp: 2 } });
    // a player read from the store: its log is there already, unless an entry had to be left out
    const loaded = await repository.load(p.id);
    if (loaded.ok) await repository.save({ ...loaded.profile, trainerXp: 3 });
    expect(taken()).toEqual(['profile']);
    await set(key(p.id, 'practiceLog'), (await store.get(key(p.id, 'practiceLog')))!.replace('"notes":4', '"notes":0.5'));
    const mended = await repository.load(p.id);
    if (mended.ok) await repository.save(mended.profile);
    expect(taken().slice(-2)).toEqual(['practiceLog', 'profile']);
  });

  it('a save writes the log again when another window removed or replaced it since', async () => {
    const { store, repository } = setup();
    const p = { ...(await repository.createProfile('Mia')), practice: { bars: [bar(0, 100), bar(1, 100)] } };
    await repository.save(p);
    const bars = async () => {
      const opened = await setup(store).repository.load(p.id);
      return opened.ok && opened.profile.practice.bars.length;
    };
    const other = setup(store).repository;
    await other.deleteProfile(p.id);
    await repository.save({ ...p, trainerXp: 1 });
    expect(await bars()).toBe(2);
    await other.save({ ...p, practice: { bars: [] } });
    expect(await bars()).toBe(0);
    await repository.save({ ...p, trainerXp: 2 });
    expect(await bars()).toBe(2);
  });

  it('saves asked for at once land in the order they were asked for', async () => {
    const { store, repository } = setup();
    const p = await repository.createProfile('Mia');
    const practised = { ...p, practice: { bars: [bar(0, 100)] } };
    await Promise.all([repository.save({ ...practised, trainerXp: 1 }), repository.save({ ...practised, trainerXp: 2 }), repository.save({ ...practised, trainerXp: 3 })]);
    const opened = await setup(store).repository.load(p.id);
    expect(opened.ok && opened.profile.trainerXp).toBe(3);
  });

  it('what is saved in two windows at the same moment never leaves a window sure of a log that is not there', async () => {
    // every order in which the calls of a save and of another window's save or delete can land, by a seeded shuffle
    let seed = 1;
    const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (const what of ['delete', 'save'] as const) {
      for (let round = 0; round < 150; round++) {
        const inner = new MemoryStore();
        const waiting: (() => void)[] = [];
        // a store whose answers come one at a time, whose turn it is by chance
        const slow = () => {
          const held = <T>(work: () => Promise<T>) => new Promise<T>((resolve) => { waiting.push(() => resolve(work())); });
          return { get: (k: string) => held(() => inner.get(k)), set: (k: string, v: string) => held(() => inner.set(k, v)), remove: (k: string) => held(() => inner.remove(k)), keys: (k: string) => held(() => inner.keys(k)) };
        };
        const drain = async (work: Promise<unknown>) => {
          let done = false;
          void work.finally(() => { done = true; });
          while (!done) {
            await new Promise((r) => { setImmediate(r); });
            waiting.splice(Math.floor(next() * waiting.length), 1)[0]?.();
          }
        };
        const p = await setup(inner).repository.createProfile('Mia');
        const [a, b] = [setup(slow() as MemoryStore).repository, setup(slow() as MemoryStore).repository];
        const mine = { ...p, practice: { bars: [bar(0, 100), bar(1, 100)] } };
        await drain(Promise.all([a.save(mine), what === 'delete' ? b.deleteProfile(p.id) : b.save({ ...p, practice: { bars: [bar(2, 100)] } })]));
        await drain(a.save({ ...mine, trainerXp: 1 }));
        const opened = await setup(inner).repository.load(p.id);
        expect(opened.ok && opened.profile.practice.bars.length, `${what} ${round}`).toBe(2);
      }
    }
  });

  it('a load and a delete wait for the saves asked for before them', async () => {
    const { store, repository } = setup();
    const p = await repository.createProfile('Mia');
    const saves = [1, 2, 3].map((n) => repository.save({ ...p, trainerXp: n, practice: { bars: Array.from({ length: n }, (_, i) => bar(i, 100)) } }));
    const loaded = await repository.load(p.id);
    expect(loaded.ok && [loaded.profile.trainerXp, loaded.profile.practice.bars.length]).toEqual([3, 3]);
    await Promise.all(saves);
    const late = repository.save({ ...p, trainerXp: 4 });
    await repository.deleteProfile(p.id);
    await late;
    expect(await store.keys('pianor/v1/player/')).toEqual([]);
  });

  it('listing the players reads no practice log', async () => {
    const { store, repository } = setup();
    for (const name of ['Mia', 'Sam']) await repository.createProfile(name);
    const read: string[] = [];
    const get = store.get.bind(store);
    store.get = (at) => {
      read.push(at.split('/').at(-1)!);
      return get(at);
    };
    expect((await repository.listProfiles()).map((p) => p.name)).toEqual(['Mia', 'Sam']);
    expect(read).toEqual(['profile', 'profile']);
  });

  it('an entry read from a document needs no second check when it is written back', () => {
    const known = new WeakSet<object>();
    const log = practiceLogDocument.parse(JSON.stringify({ schemaVersion: 1, bars: [bar(0, 100), bar(1, 100)] }), undefined, known);
    expect(log.bars.map((b) => known.has(b))).toEqual([true, true]);
  });

  it('a damaged profile document is reported and copied aside; the player is listed as damaged, by the name the text still holds', async () => {
    const { store, repository } = setup();
    const p = await repository.createProfile('Mia');
    const broken = JSON.stringify({ schemaVersion: 1, name: 'Mia', settings: 'x' });
    await store.set(key(p.id, 'profile'), broken);
    const loaded = await repository.load(p.id);
    expect(loaded).toMatchObject({ ok: false, reason: 'corrupt', errors: [expect.stringContaining('profile')] });
    expect(await store.get((loaded as { backupKey: string }).backupKey)).toBe(broken);
    expect(await repository.listProfiles()).toEqual([]);
    expect((await repository.listPlayers()).damaged).toEqual([{ id: p.id, name: 'Mia' }]);
  });

  it('a damaged profile with no readable name is listed as damaged under no name; a readable player is never in that list', async () => {
    const { store, repository } = setup();
    const p = await repository.createProfile('Mia');
    const q = await repository.createProfile('Sam');
    await store.set(key(p.id, 'profile'), 'xx{');
    expect((await repository.listPlayers()).damaged).toEqual([{ id: p.id, name: '' }]);
    expect((await repository.listProfiles()).map((s) => s.id)).toEqual([q.id]);
  });

  it('deleting a player removes its documents and its old record', async () => {
    const { store, repository } = setup();
    await store.set('pianor/v1/profile/p-fixture-move', JSON.stringify(record));
    await repository.load('p-fixture-move');
    await repository.deleteProfile('p-fixture-move');
    expect([...(await store.keys('pianor/v1/player/')), ...(await store.keys('pianor/v1/profile/'))]).toEqual([]);
    expect(await repository.listProfiles()).toEqual([]);
  });

  it('lists moved and not yet moved players once each', async () => {
    const { store, repository } = setup();
    await store.set('pianor/v1/profile/p-fixture-move', JSON.stringify(record));
    await repository.load('p-fixture-move');
    await store.set('pianor/v1/profile/other', JSON.stringify({ ...record, id: 'other', createdAt: '1998-10-02T09:00:00.000Z' }));
    expect((await repository.listProfiles()).map((p) => p.id)).toEqual(['p-fixture-move', 'other']);
  });
});

describe('core_11.AC3: export and import carry every document', () => {
  it('export then import on another device gives the same documents, byte for byte', async () => {
    const { store, repository } = setup();
    const p = recordAttempt(await repository.createProfile('Mia'), {
      chartId: 'a', contentVersion: 1, notes: 10, firstTryCorrect: 9, mistakes: 1, accuracy: 0.9, rhythmErrorMs: null,
      hints: { noteNames: 0, fingers: 0 }, bothHands: { notes: 0, together: 0 },
    }, config, new Date('1998-11-17T12:00:00.000Z')).profile;
    await repository.save(p);
    await repository.saveDocument(p.id, 'world', world);
    await repository.saveDocument(p.id, 'curriculum', curriculum);
    await repository.saveDocument(p.id, 'knowledge', knowledge);
    const text = await repository.exportProfile(p.id);
    expect(Object.keys(JSON.parse(text).documents)).toEqual(['profile', 'practiceLog', 'world', 'curriculum', 'knowledge']);
    const other = setup();
    expect(await other.repository.importProfile(text, 'replace')).toMatchObject({ ok: true, profile: { id: p.id } });
    for (const name of SAVE_DOCUMENT_NAMES) expect(unstamped(await other.store.get(key(p.id, name))), name).toBe(unstamped(await store.get(key(p.id, name))));
  });

  it('refuses an export with any document newer than this game, with a plain message, and stores nothing', async () => {
    const { repository } = setup();
    const p = await repository.createProfile('Mia');
    const doc = JSON.parse(await repository.exportProfile(p.id));
    const other = setup();
    doc.documents.world.schemaVersion = 5;
    const result = await other.repository.importProfile(JSON.stringify(doc), 'new');
    expect(result).toEqual({ ok: false, errors: ['world: version 5 is newer than this game understands (1)'] });
    expect(await other.store.keys('pianor/v1/')).toEqual([]);
  });

  it('an export of version 1 (one profile) still imports, with an empty world and curriculum', async () => {
    const { store, repository } = setup();
    const text = JSON.stringify({ format: 'pianor-profile', exportVersion: 1, exportedAt: 'x', profile: record });
    const result = await repository.importProfile(text, 'new');
    expect(result).toMatchObject({ ok: true, profile: { id: 'id-1', name: 'Fixture Player' } });
    expect(pretty(await store.get(key('id-1', 'world')))).toBe(fileText(worldV1));
  });

  it('core_14.AC6 an export made before the knowledge document imports with an empty one, replacing what the player had', async () => {
    const { store, repository } = setup();
    const p = await repository.createProfile('Mia');
    const doc = JSON.parse(await repository.exportProfile(p.id));
    delete doc.documents.knowledge;
    await repository.saveDocument(p.id, 'knowledge', knowledge);
    expect(await repository.importProfile(JSON.stringify(doc), 'replace')).toMatchObject({ ok: true });
    expect(await repository.loadKnowledge(p.id)).toEqual(emptyKnowledge());
    expect(await store.get(key(p.id, 'knowledge'))).not.toBeNull();
  });

  it('core_14.AC6 a damaged knowledge document never stops an export: it is copied aside and the export holds an empty one', async () => {
    const { store, repository } = setup();
    const p = await repository.createProfile('Mia');
    await store.set(key(p.id, 'knowledge'), '{ nope');
    const doc = JSON.parse(await repository.exportProfile(p.id));
    expect(doc.documents.knowledge).toEqual({ schemaVersion: 1, evidence: [], summaries: {}, medals: {} });
    expect(await store.keys(`pianor/v1/corrupt/${p.id}-knowledge-`)).toHaveLength(1);
  });

  it('refuses a version 2 export without a profile document', async () => {
    const { repository } = setup();
    const result = await repository.importProfile(JSON.stringify({ format: 'pianor-profile', exportVersion: 2, documents: {} }), 'new');
    expect(result).toEqual({ ok: false, errors: ['the export has no profile document'] });
  });
});

describe('core_11.AC4: one document changes without touching the others', () => {
  it('adding the world and the curriculum leaves the profile and the practice log byte-identical', async () => {
    const { store, repository } = setup();
    await store.set('pianor/v1/profile/p-fixture-move', JSON.stringify(record));
    await repository.load('p-fixture-move');
    const before = { profile: await store.get(key('p-fixture-move', 'profile')), practiceLog: await store.get(key('p-fixture-move', 'practiceLog')) };
    await repository.saveDocument('p-fixture-move', 'world', world);
    await repository.saveDocument('p-fixture-move', 'curriculum', curriculum);
    expect({ profile: await store.get(key('p-fixture-move', 'profile')), practiceLog: await store.get(key('p-fixture-move', 'practiceLog')) }).toEqual(before);
    expect(await repository.loadDocument('p-fixture-move', 'world')).toEqual({ ok: true, value: world });
  });

  it('saving the profile leaves the world and the curriculum byte-identical', async () => {
    const { store, repository } = setup();
    const p = await repository.createProfile('Mia');
    await repository.saveDocument(p.id, 'world', world);
    const before = await store.get(key(p.id, 'world'));
    await repository.save({ ...p, name: 'Mari' });
    expect(await store.get(key(p.id, 'world'))).toBe(before);
  });
});

describe('core_11.AC5: the profile document holds the version 17 profile', () => {
  it('a profile change after the split is a step of the profile document, not a new record version', () => {
    // When this fails, the v18 round (or any profile change) went into the old record chain: add it as the profile
    // document's version 2 instead (d136), with a golden step from profile.v1.json.
    expect(PROFILE_SCHEMA_VERSION).toBe(PROFILE_DOCUMENT_V1_HOLDS);
  });

  it('splitting and joining a profile gives it back', () => {
    const parsed = parseProfile(record, config);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const { core, practiceLog } = splitProfile(parsed.profile);
    expect('practice' in core || 'schemaVersion' in core).toBe(false);
    expect(joinProfile(core, practiceLog)).toEqual(parsed.profile);
  });
});
