import { removeStep } from '../../core/studio/edit';
import { editVersion, giveVersion, newVersion } from '../../core/studio/variants';
import { describe, expect, it } from 'vitest';
import { MemoryStore } from '../storage/MemoryStore';
import { TEACHER_RECORD_KEY } from '../../core/admin/teacherRecord';
import { createAdminAccess } from '../admin/adminAccess';
import { createTeacherDesk, dayString, HOME_KEY_KEY } from './teacherDesk';
import { addBox, editPlan, newPlan } from '../../core/studio/planBoard';
import { newLesson } from '../../core/studio/studio';
import { writeStudio } from '../../core/studio/studioStore';
import { STUDIO_KEY } from '../../core/save/documents';

describe("the teacher's own password (d140)", () => {
  it('ft_1_26.AC1 accepts the default pianor on a fresh device', async () => {
    const desk = createTeacherDesk(new MemoryStore());
    expect(await desk.lock.check('pianor')).toBe(true);
    expect(await desk.lock.check('teacher')).toBe(false);
  });

  it('ft_1_26.AC1 is separate from the admin password both ways, and changeable', async () => {
    const store = new MemoryStore();
    const desk = createTeacherDesk(store);
    const admin = createAdminAccess(store);
    expect(await desk.lock.changePassword('pianor', 'noot', 'noot')).toBe('ok');
    expect(await store.get(TEACHER_RECORD_KEY)).not.toContain('noot');
    expect(await desk.lock.check('noot')).toBe(true);
    expect(await desk.lock.check('pianor')).toBe(false);
    expect(await admin.check('pianor')).toBe(true);
    expect(await admin.check('noot')).toBe(false);
    expect(await admin.changePassword('pianor', 'viul', 'viul')).toBe('ok');
    expect(await desk.lock.check('noot')).toBe(true);
    expect(await desk.lock.check('viul')).toBe(false);
  });

  it('stays open 30 minutes after the password, and the lock closes it', async () => {
    let now = 1_000;
    const desk = createTeacherDesk(new MemoryStore(), () => now);
    expect(desk.lock.unlockedFor()).toBe(0);
    await desk.lock.check('pianor');
    now += 60_000;
    expect(desk.lock.unlockedFor()).toBe(29 * 60_000);
    desk.lock.lock();
    expect(desk.lock.unlockedFor()).toBe(0);
  });
});

describe("the teacher's own lessons (ft_1_43.AC7)", () => {
  it('ft_1_43.AC7 reads the lessons written in the studio, fresh at each call', async () => {
    const store = new MemoryStore();
    const desk = createTeacherDesk(store);
    expect(await desk.lessons()).toEqual([]);
    await writeStudio(store, newLesson({ lessons: [], variants: [] }, 'D1'));
    expect((await desk.lessons()).map((l) => l.id)).toEqual(['my-lesson']);
  });

  it('ft_1_43.AC6 gives each player their own version of a lesson, the others the master', async () => {
    const store = new MemoryStore();
    const studio = giveVersion(newVersion(newLesson({ lessons: [], variants: [] }, 'D1'), 'my-lesson'), 'my-lesson-v1', 'p1', true);
    await writeStudio(store, editVersion(studio, 'my-lesson-v1', (l) => removeStep(l, 1)).studio);
    const steps = async (player?: string) => (await createTeacherDesk(store).lessons(player))[0]!.steps.length;
    expect([await steps('p1'), await steps('p2'), await steps()]).toEqual([5, 6, 6]);
  });

  it('ft_1_43 rule 5: gives the plans of the plans desk that can be given, an own lesson in them known, and leaves out one with nothing in it or a step no longer there', async () => {
    const store = new MemoryStore();
    let studio = newPlan(newPlan(newPlan(newLesson({ lessons: [], variants: [] }, 'D1'), 'Summer'), 'Empty'), 'Broken');
    const [summer, , broken] = studio.plans!.map((p) => p.id);
    studio = editPlan(studio, summer!, (p) => addBox(p, { kind: 'lesson', ref: 'my-lesson' }, null).plan);
    studio = editPlan(studio, broken!, (p) => addBox(p, { kind: 'lesson', ref: 'gone' }, null).plan);
    await writeStudio(store, studio);
    expect((await createTeacherDesk(store).plans({ lessons: new Set() })).map((p) => p.title)).toEqual(['Summer']);
  });

  it('a studio document that cannot be read gives no lessons, and is left as it is', async () => {
    const store = new MemoryStore();
    await store.set(STUDIO_KEY, '{ broken');
    expect(await createTeacherDesk(store).lessons()).toEqual([]);
    expect(await store.get(STUDIO_KEY)).toBe('{ broken');
  });
});

describe('the local day', () => {
  it('writes a date as YYYY-MM-DD in local time', () => {
    expect(dayString(new Date(1998, 0, 5, 23, 30))).toBe('1998-01-05');
  });
});

describe('the teacher desk and errands from home (ft_Y_17)', () => {
  it('SEC-11 keeps no pairing key on the laptop: one an older Pianor kept is removed', async () => {
    const store = new MemoryStore();
    await store.set(HOME_KEY_KEY, 'a'.repeat(32));
    const desk = createTeacherDesk(store);
    await Promise.resolve();
    expect(await store.get(HOME_KEY_KEY)).toBeNull();
    expect('homeKey' in desk).toBe(false);
  });
});
