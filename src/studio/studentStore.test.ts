// Covers ft_1_43 rule 6 (giving to several students from the studio, undone and made again) and ft_1_43.AC1.
import { describe, expect, it } from 'vitest';
import { ProfileRepository } from '../core/progression/repository';
import { OWN_LESSONS_PLAN } from '../core/plans/ownLessons';
import { changeDays, giveDraft, heldNow, newLessonDraft, newPlanDraft, takeBackGiven } from '../game/teacher/plansForm';
import { MemoryStore } from '../io/storage/MemoryStore';
import { progressionConfig } from '../profileSetup';
import { changeCurricula, readStudent, turnGiving } from './studentStore';
import { formDraft, newGiveForm } from './studentsDesk';

const today = '1999-01-10';
const twoPlayers = async () => {
  const saves = new ProfileRepository(new MemoryStore(), progressionConfig);
  const ids = [(await saves.createProfile('A')).id, (await saves.createProfile('B')).id];
  const given = async (id: string) => ((await readStudent(saves, id, { find: () => undefined })).curriculum?.assignments ?? []).map((a) => a.plan);
  return { saves, ids, given };
};
const give = newPlanDraft('lesson-book', today);

describe('giving from the students desk', () => {
  it('gives to each student ticked, puts it back and makes it again', async () => {
    const { saves, ids, given } = await twoPlayers();
    const { done, same, failed } = await changeCurricula(saves, [...ids, 'nobody'], (c, player) => giveDraft(c, give, player));
    expect([done.map((g) => g.player), same, failed]).toEqual([ids, [], ['nobody']]);
    expect([await given(ids[0]!), await given(ids[1]!)]).toEqual([['lesson-book'], ['lesson-book']]);
    expect((await turnGiving(saves, done, true)).done).toEqual(done);
    expect(await given(ids[0]!)).toEqual([]);
    expect((await turnGiving(saves, done, false)).done).toEqual(done);
    expect(await given(ids[1]!)).toEqual(['lesson-book']);
  });

  it('a student changed elsewhere since is left as they are, and named; the others are put back', async () => {
    const { saves, ids, given } = await twoPlayers();
    const { done } = await changeCurricula(saves, ids, (c, player) => giveDraft(c, give, player));
    await changeCurricula(saves, [ids[0]!], (c, player) => giveDraft(c, newPlanDraft('manouche', today), player));
    expect(await turnGiving(saves, done, true)).toEqual({ done: [done[1]], same: [ids[0]], failed: [] });
    expect([await given(ids[0]!), await given(ids[1]!)]).toEqual([['lesson-book', 'manouche'], []]);
  });

  it('a plan is taken back from the one student', async () => {
    const { saves, ids, given } = await twoPlayers();
    await changeCurricula(saves, ids, (c, player) => giveDraft(c, give, player));
    await changeCurricula(saves, [ids[0]!], (c, player) => takeBackGiven(c, 'lesson-book', c.assignments![0]!, player));
    expect([await given(ids[0]!), await given(ids[1]!)]).toEqual([[], ['lesson-book']]);
  });
});

describe('what the store or another window does meanwhile', () => {
  it('a store that refuses the write is no change elsewhere: the undo can be tried again', async () => {
    const { saves, ids } = await twoPlayers();
    const { done } = await changeCurricula(saves, [ids[0]!], (c, player) => giveDraft(c, give, player));
    const full = Object.assign(Object.create(saves) as typeof saves, { saveDocument: () => Promise.reject(new Error('full')) });
    expect(await turnGiving(full, done, true)).toEqual({ done: [], same: [], failed: [ids[0]] });
    expect((await turnGiving(saves, done, true)).done).toHaveLength(1);
  });

  it('a change that throws costs only its own student', async () => {
    const { saves, ids } = await twoPlayers();
    const made = await changeCurricula(saves, ids, (c, player) => { if (player === ids[0]) throw new Error('x'); return giveDraft(c, give, player); });
    expect([made.done.map((g) => g.player), made.failed]).toEqual([[ids[1]], [ids[0]]]);
  });

  it('a lesson whose days changed elsewhere is still taken back alone, one taken back already changes nothing, and the others stay', async () => {
    const { saves, ids } = await twoPlayers(), id = ids[0]!;
    for (const lesson of ['one', 'two', 'three']) await changeCurricula(saves, [id], (c, player) => giveDraft(c, newLessonDraft(lesson, today), player));
    const asked = { plan: OWN_LESSONS_PLAN, node: 'one' };
    const back = () => changeCurricula(saves, [id], (c, player) => { const held = heldNow(c, asked, player); return held ? takeBackGiven(c, OWN_LESSONS_PLAN, held, player) : c; });
    await changeCurricula(saves, [id], (c, player) => changeDays(c, asked, player, today, '1999-02-01'));
    expect((await back()).done).toHaveLength(1);
    expect(await back()).toEqual({ done: [], same: [id], failed: [] });
    const { curriculum } = await readStudent(saves, id, { find: () => undefined });
    expect(curriculum!.assignments!.map((a) => a.node)).toEqual(['two', 'three']);
    expect(takeBackGiven(curriculum!, OWN_LESSONS_PLAN, null, id)).toBe(curriculum);
  });

  it('other days change that student\'s assignment alone', async () => {
    const { saves, ids } = await twoPlayers();
    await changeCurricula(saves, ids, (c, player) => giveDraft(c, give, player));
    await changeCurricula(saves, [ids[0]!], (c, player) => changeDays(c, { plan: 'lesson-book' }, player, today, '1999-02-01'));
    const due = async (id: string) => (await readStudent(saves, id, { find: () => undefined })).curriculum!.assignments![0]!.due;
    expect([await due(ids[0]!), await due(ids[1]!)]).toEqual(['1999-02-01', undefined]);
  });
});

describe('the form', () => {
  const form = (what: string, more = {}) => ({ ...newGiveForm('x', today), what, ...more });
  it('writes the draft chosen, and none with days that do not fit', () => {
    expect(formDraft(form(''), [], today)).toBeNull();
    expect(formDraft(form('own:gone'), [], today)).toBeNull();
    expect(formDraft(form('plan:manouche', { due: '1999-02-01' }), [], today)).toMatchObject({ plan: 'manouche', opens: today, due: '1999-02-01' });
    for (const wrong of [{ opens: '1998-01-01' }, { due: '0002-01-01' }, { due: '20277-01-05' }, { opens: '' }]) expect(formDraft(form('plan:manouche', wrong), [], today)).toBeNull();
    expect(formDraft(form('lesson:my-lesson'), [], today)).toMatchObject({ plan: OWN_LESSONS_PLAN, lesson: 'my-lesson', due: null });
  });
});
