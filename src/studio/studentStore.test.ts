// Covers ft_1_43 rule 6 (giving to several students from the studio, undone and made again) and ft_1_43.AC1.
import { describe, expect, it } from 'vitest';
import { ProfileRepository } from '../core/progression/repository';
import { OWN_LESSONS_PLAN } from '../core/plans/ownLessons';
import { giveDraft, newPlanDraft, takeBackGiven } from '../game/teacher/plansForm';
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
    const { done, failed } = await changeCurricula(saves, [...ids, 'nobody'], (c, player) => giveDraft(c, give, player));
    expect([done.map((g) => g.player), failed]).toEqual([ids, ['nobody']]);
    expect([await given(ids[0]!), await given(ids[1]!)]).toEqual([['lesson-book'], ['lesson-book']]);
    expect(await turnGiving(saves, done, true)).toEqual([]);
    expect(await given(ids[0]!)).toEqual([]);
    expect(await turnGiving(saves, done, false)).toEqual([]);
    expect(await given(ids[1]!)).toEqual(['lesson-book']);
  });

  it('a student changed elsewhere since is left as they are, and named; the others are put back', async () => {
    const { saves, ids, given } = await twoPlayers();
    const { done } = await changeCurricula(saves, ids, (c, player) => giveDraft(c, give, player));
    await changeCurricula(saves, [ids[0]!], (c, player) => giveDraft(c, newPlanDraft('manouche', today), player));
    expect(await turnGiving(saves, done, true)).toEqual([ids[0]]);
    expect([await given(ids[0]!), await given(ids[1]!)]).toEqual([['lesson-book', 'manouche'], []]);
  });

  it('a plan is taken back from the one student', async () => {
    const { saves, ids, given } = await twoPlayers();
    await changeCurricula(saves, ids, (c, player) => giveDraft(c, give, player));
    await changeCurricula(saves, [ids[0]!], (c, player) => takeBackGiven(c, 'lesson-book', c.assignments![0]!, player));
    expect([await given(ids[0]!), await given(ids[1]!)]).toEqual([[], ['lesson-book']]);
  });
});

describe('the form', () => {
  const form = (what: string, more = {}) => ({ ...newGiveForm('x', today), what, ...more });
  it('writes the draft chosen, its days never before today or each other', () => {
    expect(formDraft(form(''), [], today)).toBeNull();
    expect(formDraft(form('own:gone'), [], today)).toBeNull();
    expect(formDraft(form('plan:manouche', { opens: '1998-01-01', due: '1998-02-01' }), [], today)).toMatchObject({ plan: 'manouche', opens: today, due: today });
    expect(formDraft(form('lesson:my-lesson'), [], today)).toMatchObject({ plan: OWN_LESSONS_PLAN, lesson: 'my-lesson', due: null });
  });
});
