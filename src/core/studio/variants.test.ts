// Covers core_17 rules 1, 3 and 5, core_17.AC3, core_17.AC4, ft_1_43 rule 4, ft_1_43.AC6.
import { describe, expect, it } from 'vitest';
import type { Block, LessonSource } from '../lessons/source';
import { staleTexts } from '../lessons/variant';
import { addBlock, addStep, moveStep, removeBlock, removeStep, setBlock } from './edit';
import { emptyStudio, studioLesson, studioSchema, type Studio } from './studio';
import { editMaster, editVersion, giveVersion, keepWords, lessonFor, nameVersion, newVersion, removeVersion, takeMaster, versionView, versionsOf, withStepIds } from './variants';

const say = (text: string): Block => ({ type: 'say', text });
const staff = (...notes: number[]): Block => ({ type: 'staff', notes, marks: [] });
const lesson: LessonSource = {
  schemaVersion: 2, id: 'my-lesson', version: 3, topic: 'D1', needs: [],
  steps: [
    { kind: 'show', blocks: [say('Look.'), staff(60, 61), { type: 'note', text: 'Slowly.', teacherOnly: true }] },
    { kind: 'try', blocks: [say('Play.'), { type: 'task' }] },
    { kind: 'try', blocks: [staff(64, 65), { type: 'task' }] },
    { kind: 'check', blocks: [{ type: 'task', items: { kind: 'step', semitones: 1, direction: 'up' }, count: 8 }] },
  ],
};
const start = (): Studio => newVersion({ ...emptyStudio(), lessons: [{ source: lesson }] }, 'my-lesson');
const V = 'my-lesson-v1';
const master = (s: Studio) => studioLesson(s, 'my-lesson')!.source;
const version = (s: Studio, id = V) => s.variants.find((v) => v.id === id)!;
const view = (s: Studio) => versionView(master(s), version(s));
const edit = (s: Studio, change: (l: LessonSource) => LessonSource) => editVersion(s, V, change).studio;
const texts = (l: LessonSource) => l.steps.map((step) => step.blocks.map((b) => ('text' in b ? b.text : 'notes' in b ? b.notes.join(' ') : b.type)));

describe('a version of a lesson, edited as a lesson of its own (ft_1_43 rule 4)', () => {
  it('starts as the master, whose steps of one kind can then be told apart', () => {
    const s = start();
    expect(master(s).steps.map((step) => step.id)).toEqual([undefined, undefined, 'try-2', undefined]);
    expect(texts(view(s).lesson)).toEqual(texts(lesson));
    expect(studioSchema.safeParse(s).success).toBe(true);
    expect(withStepIds(master(s))).toBe(master(s));
  });

  it('other words replace the master\'s, a changed staff is a copy in its place, blocks go in and out, and the master stays', () => {
    let s = edit(start(), (l) => setBlock(l, 0, 0, say('Look here.')));
    s = edit(s, (l) => setBlock(l, 0, 1, staff(60, 62)));
    s = edit(s, (l) => setBlock(l, 0, 1, staff(60, 63)));
    s = edit(s, (l) => addBlock(l, 1, say('Again.')));
    s = edit(s, (l) => addBlock(l, 1, say('And again.')));
    s = edit(s, (l) => removeBlock(l, 1, 0));
    expect(texts(view(s).lesson)).toEqual([['Look here.', '60 63', 'Slowly.'], ['task', 'Again.', 'And again.'], ['64 65', 'task'], ['task']]);
    expect(view(s).steps.map((step) => step.blocks.map((b) => b.standing))).toEqual([['words', 'copy', 'master'], ['master', 'own', 'own'], ['master', 'master'], ['master']]);
    expect(view(s).steps[1]!.hidden).toEqual([{ block: say('Play.'), at: 0 }]);
    expect(texts(master(s))).toEqual(texts(lesson));
    expect(version(s).ops.map((op) => op.op)).toEqual(['replace', 'hide', 'add', 'hide', 'add', 'add']);
  });

  it('a change taken back by hand or by a press leaves the master\'s own', () => {
    const changed = edit(edit(start(), (l) => setBlock(l, 0, 0, say('Other.'))), (l) => setBlock(l, 0, 1, staff(72)));
    expect(version(edit(edit(changed, (l) => setBlock(l, 0, 0, say('Look.'))), (l) => setBlock(l, 0, 1, staff(60, 61)))).ops).toEqual([]);
    expect(version(takeMaster(takeMaster(changed, V, 0, 1), V, 0, 0)).ops).toEqual([]);
  });

  it('steps are added, changed and left out; their order stays the master\'s', () => {
    let s = edit(start(), (l) => addStep(l, 1, 'try'));
    s = edit(s, (l) => addBlock(l, 2, say('Mine.')));
    s = edit(s, (l) => addStep(l, 2, 'show'));
    s = edit(s, (l) => removeStep(l, 0));
    expect(view(s).lesson.steps.map((step) => step.id ?? step.kind)).toEqual(['try', 'own-1', 'own-2', 'try-2', 'check']);
    expect(view(s).lesson.steps[1]!.blocks).toEqual([say('Mine.')]);
    expect(view(s).hiddenSteps.map((h) => h.at)).toEqual([0]);
    expect(edit(s, (l) => moveStep(l, 3, -1))).toBe(s);
    expect(view(takeMaster(s, V, 0, null)).hiddenSteps).toEqual([]);
    // the version's own step goes for good
    expect(view(edit(s, (l) => removeStep(l, 1))).lesson.steps.map((step) => step.id ?? step.kind)).toEqual(['try', 'own-2', 'try-2', 'check']);
  });

  it('core_17.AC3 an edit that leaves nothing to play or no check is refused with the reason, unless the master has none itself', () => {
    const s = start();
    expect(editVersion(s, V, (l) => removeStep(l, 3))).toEqual({ studio: s, refused: 'check' });
    const one = edit(s, (l) => removeStep(l, 1));
    expect(editVersion(one, V, (l) => removeStep(l, 1))).toEqual({ studio: one, refused: 'played' });
    const bare = newVersion({ ...emptyStudio(), lessons: [{ source: { ...lesson, steps: lesson.steps.slice(0, 2) } }] }, 'my-lesson');
    expect(editVersion(bare, V, (l) => removeStep(l, 1)).refused).toBeNull();
  });
});

describe('the master edited under its versions (core_17 rule 5)', () => {
  const changed = () => {
    let s = edit(start(), (l) => setBlock(l, 1, 0, say('Mine.')));
    s = edit(s, (l) => addBlock(l, 2, say('Own.')));
    return edit(s, (l) => removeBlock(l, 0, 1));
  };
  const both = (change: (l: LessonSource) => LessonSource) => view(editMaster(changed(), 'my-lesson', change));

  it('a version stays on the blocks and steps it was written for as others come, go and move', () => {
    expect(texts(both((l) => addStep(l, 0, 'try')).lesson)).toEqual([['Look.', 'Slowly.'], [], ['Mine.', 'task'], ['64 65', 'task', 'Own.'], ['task']]);
    expect(texts(both((l) => removeBlock(l, 0, 0)).lesson)[0]).toEqual(['Slowly.']);
    expect(texts(both((l) => moveStep(l, 1, -1)).lesson)).toEqual([['Mine.', 'task'], ['Look.', 'Slowly.'], ['64 65', 'task', 'Own.'], ['task']]);
    expect(texts(both((l) => removeStep(l, 1)).lesson)).toEqual([['Look.', 'Slowly.'], ['64 65', 'task', 'Own.'], ['task']]);
    // a block new in the master is new in the version; what the version added stays after the block before it
    expect(texts(both((l) => addBlock(l, 2, say('New.'))).lesson)[2]).toEqual(['64 65', 'task', 'Own.', 'New.']);
    expect(texts(both((l) => removeBlock(l, 2, 1)).lesson)[2]).toEqual(['64 65', 'Own.']);
  });

  it('core_17.AC4 other words whose master\'s changed are stale until the teacher keeps one of the two', () => {
    const s = editMaster(changed(), 'my-lesson', (l) => setBlock(l, 1, 0, say('Play it twice.')));
    expect(staleTexts(master(s), version(s))).toEqual([{ step: 'try', block: 0, master: 'Play it twice.', variant: 'Mine.' }]);
    const mine = keepWords(s, V, 'try', 0), theirs = takeMaster(s, V, 1, 0);
    expect([staleTexts(master(mine), version(mine)), texts(view(mine).lesson)[1]![0]]).toEqual([[], 'Mine.']);
    expect([staleTexts(master(theirs), version(theirs)), texts(view(theirs).lesson)[1]![0]]).toEqual([[], 'Play it twice.']);
  });
});

describe('who gets which version', () => {
  it('ft_1_43.AC6 a player gets their version, the others the master, and nobody the teacher\'s notes', () => {
    const s = giveVersion(edit(start(), (l) => setBlock(l, 0, 0, say('For you.'))), V, 'p1', true);
    expect(texts(lessonFor(s, 'my-lesson', 'p1')!)[0]).toEqual(['For you.', '60 61']);
    expect(texts(lessonFor(s, 'my-lesson', 'p2')!)[0]).toEqual(['Look.', '60 61']);
    expect(lessonFor(s, 'nowhere', 'p1')).toBeNull();
  });

  it('a player has one version of a lesson; a version is named, and taken out', () => {
    let s = newVersion(giveVersion(start(), V, 'p1', true), 'my-lesson');
    s = giveVersion(s, 'my-lesson-v2', 'p1', true);
    expect(versionsOf(s, 'my-lesson').map((v) => v.players)).toEqual([[], ['p1']]);
    expect(version(giveVersion(s, 'my-lesson-v2', 'p1', false), 'my-lesson-v2').players).toEqual([]);
    expect(version(nameVersion(s, V, ' Short '), V).title).toBe('Short');
    expect(version(nameVersion(nameVersion(s, V, 'Short'), V, ' '), V)).not.toHaveProperty('title');
    expect(versionsOf(removeVersion(s, V), 'my-lesson').map((v) => v.id)).toEqual(['my-lesson-v2']);
  });
});
