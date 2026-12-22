// Covers core_17.AC2, core_17.AC3, core_17.AC4, core_17.AC5 (variants as overlays, resolution, stale texts, the short form).
import { describe, expect, it } from 'vitest';
import halfStep from '../../../content/lessons/half-step.json';
import majorScale from '../../../content/lessons/major-scale.json';
import wholeStep from '../../../content/lessons/whole-step.json';
import { stringsEt } from '../text/strings.et';
import { strings } from '../text/strings';
import { AUDIENCES, lessonSourceSchema, type LessonSource } from './source';
import { checkVariant, resolveLesson, shortForm, staleTexts, textHash, type Variant } from './variant';

const master: LessonSource = (() => {
  const base = lessonSourceSchema.parse(halfStep);
  // the teacher's own words beside the shipped ones, and a block for the young only
  return lessonSourceSchema.parse({
    ...base,
    steps: base.steps.map((s) => (s.kind === 'try' ? { ...s, blocks: [
      { type: 'note', text: 'Point at the black key first.' },
      ...s.blocks,
      { type: 'say', text: 'lessons.line.playAlong', when: { audience: ['child'] } },
    ] } : s)),
  });
})();
const kinds = (l: LessonSource) => l.steps.map((s) => s.kind);
const tryBlocks = (l: LessonSource) => l.steps.find((s) => s.kind === 'try')!.blocks.map((b) => b.type === 'say' || b.type === 'note' ? b.text : b.type);

describe('variants and resolution (core_17 slice 2)', () => {
  it('core_17.AC2 a student\'s lesson is the master, its overlays down the chain, then their conditions; a teacher-only block never in it', () => {
    const beginner: Variant = { id: 'beginner', lesson: 'half-step', version: 1, ops: [{ op: 'hide', step: 'pitfall' }] };
    const personal: Variant = { id: 'personal', lesson: 'half-step', basedOn: 'beginner', version: 1, ops: [{ op: 'replace', step: 'try', block: 1, text: 'lessons.halfStep.pitfall', was: textHash('lessons.halfStep.try') }] };
    const child = resolveLesson(master, [beginner, personal], { audience: 'child', role: 'student' });
    expect(kinds(child)).toEqual(['show', 'copy', 'try', 'playAlong', 'check']);
    expect(tryBlocks(child)).toEqual(['lessons.halfStep.pitfall', 'task', 'lessons.line.playAlong']);
    // an adult student does not get the young student's lines; the teacher sees the teacher's note
    expect(tryBlocks(resolveLesson(master, [beginner, personal], { audience: 'adult', role: 'student' }))).toEqual(['lessons.halfStep.pitfall', 'task']);
    expect(tryBlocks(resolveLesson(master, [], { role: 'teacher' }))[0]).toBe('Point at the black key first.');
  });

  it('core_17.AC2 a step or a block is added after another, and conditions read the level, the group and the player', () => {
    const more: Variant = { id: 'more', lesson: 'half-step', version: 1, ops: [
      { op: 'add', step: 'try', block: 1, add: { type: 'say', text: 'lessons.halfStep.try', when: { levels: [2, 3], groups: ['tuesday'] } } },
      { op: 'add', step: 'show', add: { id: 'listen-1', kind: 'listen', blocks: [{ type: 'sound', notes: [60, 61], shown: false, when: { players: ['p-1'] } }] } },
    ] };
    const r = resolveLesson(master, [more], { level: 2, groups: ['tuesday'], player: 'p-1', role: 'student' });
    expect(kinds(r).slice(0, 3)).toEqual(['show', 'listen', 'copy']);
    expect(tryBlocks(r)).toEqual(['lessons.halfStep.try', 'lessons.halfStep.try', 'task']);
    const other = resolveLesson(master, [more], { level: 4, player: 'p-2', role: 'student' });
    expect(tryBlocks(other)).toEqual(['lessons.halfStep.try', 'task']);
    expect(other.steps.find((s) => s.kind === 'listen')!.blocks).toEqual([]);
  });

  it('core_17.AC3 a variant that leaves no played step or no check is refused with the reason', () => {
    expect(checkVariant(master, [{ id: 'v', lesson: 'half-step', version: 1, ops: [{ op: 'hide', step: 'check' }] }])).toMatch(/check/);
    const noPlay: Variant = { id: 'v', lesson: 'half-step', version: 1, ops: ['copy', 'pitfall', 'try', 'playAlong'].map((step) => ({ op: 'hide' as const, step })) };
    expect(checkVariant(master, [noPlay])).toMatch(/played step/);
    expect(checkVariant(master, [{ id: 'v', lesson: 'half-step', version: 1, ops: [{ op: 'hide', step: 'pitfall' }] }])).toBeNull();
    expect(checkVariant(master, [{ id: 'v', lesson: 'half-step', version: 1, ops: [{ op: 'hide', step: 'nowhere' }] }])).toMatch(/nowhere/);
  });

  it('core_17.AC4 a replaced text whose master text changed since is stale, both texts named, until the teacher keeps one', () => {
    const v: Variant = { id: 'v', lesson: 'half-step', version: 1, ops: [{ op: 'replace', step: 'try', block: 1, text: 'mine', was: textHash('lessons.halfStep.try') }] };
    expect(staleTexts(master, v)).toEqual([]);
    const changed = lessonSourceSchema.parse({ ...master, version: 2, steps: master.steps.map((s) => (s.kind === 'try' ? { ...s, blocks: s.blocks.map((b, i) => (i === 1 && b.type === 'say' ? { ...b, text: 'lessons.newer' } : b)) } : s)) });
    expect(staleTexts(changed, v)).toEqual([{ step: 'try', block: 1, master: 'lessons.newer', variant: 'mine' }]);
    // kept: the op written again against the master text now
    expect(staleTexts(changed, { ...v, ops: [{ ...v.ops[0]!, was: textHash('lessons.newer') } as Variant['ops'][number]] })).toEqual([]);
  });

  it('core_17.AC5 the short form is the lesson\'s short blocks in order, else its Show step', () => {
    expect(shortForm(master)).toEqual(master.steps[0]!.blocks);
    const flagged = lessonSourceSchema.parse({ ...master, steps: master.steps.map((s) => ({ ...s, blocks: s.blocks.map((b) => (b.type === 'staff' && s.kind !== 'show' ? { ...b, short: true } : b)) })) });
    expect(shortForm(flagged).map((b) => (b.type === 'staff' ? b.notes[0] : null))).toEqual([64, 64]);
  });
});

describe('the words a step says in a shipped lesson (d326)', () => {
  const LIMIT = 12;
  /** The words a student hears at each step of the lesson as resolved for them: what their conditions leave out is not counted. */
  const wordsOf = (lesson: LessonSource, catalogue: Record<string, string>) => lesson.steps.map((s) => s.blocks
    .flatMap((b) => (b.type === 'say' ? (catalogue[b.text] ?? b.text).split(/\s+/u).filter((w) => /[\p{L}\p{N}]/u.test(w)) : [])).length);

  it('are at most twelve for every audience, in both languages', () => {
    for (const shipped of [halfStep, wholeStep, majorScale]) {
      const lesson = lessonSourceSchema.parse(shipped);
      for (const audience of [undefined, ...AUDIENCES]) {
        const resolved = resolveLesson(lesson, [], { role: 'student', ...(audience ? { audience } : {}) });
        for (const catalogue of [strings, stringsEt]) expect(Math.max(...wordsOf(resolved, catalogue)), `${lesson.id} ${audience ?? 'anyone'}`).toBeLessThanOrEqual(LIMIT);
      }
    }
  });

  it('are counted on what the student is shown, not on the master: lines for two audiences are not added up', () => {
    const line = (audience: 'child' | 'adult') => ({ type: 'say' as const, text: 'one two three four five six seven eight', when: { audience: [audience] } });
    const lesson = lessonSourceSchema.parse({ ...halfStep, steps: [{ kind: 'explain', blocks: [line('child'), line('adult')] }] });
    expect(wordsOf(lesson, {})).toEqual([16]);
    expect(wordsOf(resolveLesson(lesson, [], { role: 'student', audience: 'child' }), {})).toEqual([8]);
  });
});
