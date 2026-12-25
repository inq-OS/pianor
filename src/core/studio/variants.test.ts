// Covers core_17 rules 1, 3 and 5, core_17.AC3, core_17.AC4, ft_1_43 rule 4, ft_1_43.AC6.
import { describe, expect, it } from 'vitest';
import type { Block, LessonSource } from '../lessons/source';
import { waysOf } from '../lessons/flow';
import { resolveLesson, staleTexts } from '../lessons/variant';
import { Random } from '../random';
import { addBlock, addStep, moveStep, removeBlock, removeStep, setBlock } from './edit';
import { setStaff } from './spotEdit';
import { addNote, moveNote, removeNote, type StaffBlock } from './staffEdit';
import { emptyStudio, studioLesson, studioSchema, type Studio } from './studio';
import { chainOf, editMaster, editVersion, giveVersion, keepWords, lacks, lacksNow, lessonFor, nameVersion, newVersion, removeVersion, takeMaster, versionView, versionsOf, withStepIds, writtenOn } from './variants';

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

  it.each(['E#4 F#4', 'F4 F#4'])("a note moved and moved back on a version's staff leaves the master's own, whatever order its fields stand in (%s)", (names) => {
    const named: StaffBlock = { type: 'staff', notes: [65, 66], names, marks: [{ from: 0, to: 1, kind: 'half' }] };
    const s = newVersion({ ...emptyStudio(), lessons: [{ source: { ...lesson, steps: lesson.steps.map((step, i) => (i === 0 ? { ...step, blocks: [named] } : step)) } }] }, 'my-lesson');
    const by = (studio: Studio, steps: number) => edit(studio, (l) => setStaff(l, 0, 0, moveNote(l.steps[0]!.blocks[0] as StaffBlock, 1, steps).block));
    expect(version(by(s, 7)).ops).toHaveLength(2);
    expect(version(by(by(s, 7), -7)).ops).toEqual([]);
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

  it('core_17 rule 11 the ways of a step it adds are kept, also to another step it adds; a master\'s step keeps the master\'s', () => {
    const way = (l: LessonSource, at: number, to: object): LessonSource => ({ ...l, steps: l.steps.map((s, i) => (i === at ? { ...s, way: to } : s)) });
    let s = edit(start(), (l) => addStep(addStep(l, 0, 'copy'), 1, 'explain'));
    s = edit(s, (l) => way(l, 1, { wrong: 'own-2' }));
    expect(view(s).lesson.steps[1]!.way).toEqual({ wrong: 'own-2' });
    // two steps put in at once, one leading to the other: both get names of the version's
    const step = (id: string, more: object = {}) => ({ id, kind: 'pitfall' as const, blocks: [say(id)], ...more });
    s = edit(s, (l) => ({ ...l, steps: [...l.steps.slice(0, 3), step('question', { way: { wrong: 'recap', right: 'try' } }), step('recap'), ...l.steps.slice(3)] }));
    expect(view(s).lesson.steps.slice(3, 5).map((x) => [x.id, x.way])).toEqual([['own-3', { wrong: 'own-4', right: 'try' }], ['own-4', undefined]]);
    expect(view(edit(s, (l) => way(l, 0, { wrong: 'try' }))).lesson.steps[0]).not.toHaveProperty('way');
  });

  it('core_17 rule 11 a way of its own step leads to the very step of the master, or nowhere once that is gone', () => {
    const own = { id: 'q', kind: 'try' as const, blocks: [say('Mine.')], way: { wrong: 'try' } };
    const s = edit(start(), (l) => ({ ...l, steps: [l.steps[0]!, own, ...l.steps.slice(1)] }));
    const wrong = (studio: Studio) => { const { steps } = resolveLesson(master(studio), [version(studio)], { role: 'student' }), way = waysOf({ steps }); return way[1]!.wrong === null ? null : steps[way[1]!.wrong]!.blocks.map((b) => b.type); };
    // the master's first Try, not the version's own Try before it
    expect(wrong(s)).toEqual(['say', 'task']);
    expect(waysOf(view(s).lesson)[1]!.wrong).toBe(2);
    expect(wrong(edit(s, (l) => removeStep(l, 2)))).toBeNull();
    expect(wrong(editMaster(s, 'my-lesson', (l) => removeStep(l, 1)))).toBeNull();
    expect(wrong(editMaster(s, 'my-lesson', (l) => addStep(l, 0, 'try')))).toEqual(['say', 'task']);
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

describe('what a version adds is never taken for the master\'s', () => {
  it('a step of its own of the same kind as a master\'s leaves that one to be changed, removed and followed', () => {
    const s = edit(edit(start(), (l) => addStep(l, 0, 'try')), (l) => addBlock(l, 1, say('Own.')));
    const shown = (after: Studio) => texts(view(after).lesson);
    expect(shown(edit(s, (l) => setBlock(l, 2, 0, say('Mine.')))).slice(1, 3)).toEqual([['Own.'], ['Mine.', 'task']]);
    expect(shown(edit(s, (l) => removeStep(l, 2))).slice(1)).toEqual([['Own.'], ['64 65', 'task'], ['task']]);
    expect(view(edit(s, (l) => addStep(l, 2, 'show'))).lesson.steps.map((step) => step.id ?? step.kind)).toEqual(['show', 'own-1', 'try', 'own-2', 'try-2', 'check']);
  });

  it('a step of its own stays readable as the master\'s steps move around it', () => {
    const s = edit(edit(start(), (l) => setBlock(l, 0, 0, say('Other.'))), (l) => addStep(l, 1, 'show'));
    const moved = editMaster(s, 'my-lesson', (l) => moveStep(l, 0, 1));
    expect(texts(view(moved).lesson)).toEqual([['Play.', 'task'], [], ['Other.', '60 61', 'Slowly.'], ['64 65', 'task'], ['task']]);
  });

  it('words of its own after a master\'s it leaves out are its own, not a changed copy', () => {
    const s = edit(edit(start(), (l) => addBlock(l, 1, say('Own.'))), (l) => removeBlock(removeBlock(l, 1, 1), 1, 0));
    const both = edit(edit(newVersion({ ...emptyStudio(), lessons: [{ source: { ...lesson, steps: [{ kind: 'show', blocks: [say('a')] }] } }] }, 'my-lesson'), (l) => addBlock(l, 0, say('Own.'))), (l) => removeBlock(l, 0, 0));
    expect(view(both).steps[0]).toMatchObject({ blocks: [{ standing: 'own' }], hidden: [{ block: say('a'), at: 0 }] });
    expect(texts(view(takeMaster(both, V, 0, 0)).lesson)).toEqual([['a', 'Own.']]);
    expect(texts(view(s).lesson)[1]).toEqual(['Own.']);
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

  it('a changed copy whose master block goes is the version\'s own', () => {
    const s = editMaster(edit(start(), (l) => setBlock(l, 2, 0, staff(72))), 'my-lesson', (l) => removeBlock(l, 2, 0));
    expect([texts(view(s).lesson)[2], view(s).steps[2]!.blocks.map((b) => b.standing)]).toEqual([['72', 'task'], ['own', 'master']]);
  });

  it('core_17.AC3 a version the master\'s edit leaves with nothing to play says so, and its players get the master till it is mended', () => {
    let s = giveVersion(edit(start(), (l) => removeStep(l, 1)), V, 'p1', true);
    s = editMaster(s, 'my-lesson', (l) => removeStep(l, 2));
    expect(lacks(master(s), version(s))).toBe('played');
    expect(lessonFor(s, 'my-lesson', 'p1')!.steps.map((step) => step.kind)).toEqual(['show', 'try', 'check']);
    // and one left with no step at all shows the master's
    const bare = editVersion(newVersion({ ...emptyStudio(), lessons: [{ source: { ...lesson, steps: lesson.steps.slice(0, 2) } }] }, 'my-lesson'), V, (l) => removeStep(l, 1)).studio;
    expect(view(editMaster(bare, 'my-lesson', (l) => removeStep(l, 0))).lesson.steps.map((step) => step.kind)).toEqual(['try']);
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

describe('any run of edits, on the master and on two versions of it', () => {
  const at = (rng: Random, n: number) => Math.floor(rng.next() * n);
  const anyEdit = (rng: Random, n: number) => (l: LessonSource): LessonSource => {
    const step = at(rng, l.steps.length), blocks = l.steps[step]!.blocks, block = at(rng, Math.max(1, blocks.length));
    const made = [say(`w${n}`), staff(60 + (n % 12)), { type: 'keys', notes: [60 + (n % 12)] } as Block][at(rng, 3)]!;
    switch (at(rng, 6)) {
      case 0: return addStep(l, step, (['show', 'try', 'check'] as const)[at(rng, 3)]!);
      case 1: return removeStep(l, step);
      case 2: return moveStep(l, step, rng.next() < 0.5 ? -1 : 1);
      case 3: return blocks.length > 0 ? setBlock(l, step, block, made.type === blocks[block]!.type ? made : blocks[block]!) : l;
      case 4: return blocks.length > 0 ? removeBlock(l, step, block) : l;
      default: return addBlock(l, step, made);
    }
  };

  it('one built on another shows what it was made to show, never changes the one under it, and outlives it', () => {
    const ids = [V, 'my-lesson-v2', 'my-lesson-v3'];
    const shows = (s: Studio, id: string) => texts(versionView(writtenOn(s, version(s, id))!, version(s, id)).lesson);
    for (let seed = 0; seed < 250; seed++) {
      const rng = Random.derive('chains', String(seed));
      let s = newVersion(newVersion(start(), 'my-lesson', V), 'my-lesson', ids[1]);
      for (let n = 0; n < 12; n++) {
        const change = anyEdit(rng, n), who = at(rng, 4);
        if (who === 3) { s = editMaster(s, 'my-lesson', change); } else {
          const was = shows(s, ids[who]!), under = ids.slice(0, who).map((id) => version(s, id));
          let asked: string[][] = was;
          s = editVersion(s, ids[who]!, (l) => { const made = change(l); asked = texts(made); return made; }).studio;
          expect([asked, was], `seed ${seed}, edit ${n}`).toContainEqual(shows(s, ids[who]!));
          expect(ids.slice(0, who).map((id) => version(s, id))).toEqual(under);
        }
        for (const id of ids) expect(shows(s, id).length, `seed ${seed}, edit ${n}`).toBeGreaterThan(0);
        expect(studioSchema.safeParse(s).success).toBe(true);
      }
      const was = [shows(s, ids[1]!), shows(s, ids[2]!)], out = removeVersion(s, V);
      expect([shows(out, ids[1]!), shows(out, ids[2]!)], `seed ${seed}`).toEqual(was);
    }
  });

  it('each shows what it was made to show, and an edit of one never changes the other', () => {
    for (let seed = 0; seed < 250; seed++) {
      const rng = Random.derive('versions', String(seed));
      let s = newVersion(start(), 'my-lesson');
      for (let n = 0; n < 12; n++) {
        const change = anyEdit(rng, n), who = at(rng, 3), other = version(s, who === 1 ? 'my-lesson-v2' : V);
        if (who === 0) { s = editMaster(s, 'my-lesson', change); } else {
          const id = who === 1 ? V : 'my-lesson-v2', was = versionView(master(s), version(s, id)).lesson;
          let asked = was;
          const made = editVersion(s, id, (l) => (asked = change(l)));
          const shown = texts(versionView(master(made.studio), version(made.studio, id)).lesson);
          // made as asked, or, when a version cannot (steps out of the master's order, nothing left to play), as it was
          expect([texts(asked), texts(was)], `seed ${seed}, edit ${n}`).toContainEqual(shown);
          expect(version(made.studio, other.id)).toEqual(other);
          s = made.studio;
        }
        for (const v of s.variants) { expect(versionView(master(s), v).lesson.steps.length).toBeGreaterThan(0); staleTexts(master(s), v); }
        expect(studioSchema.safeParse(s).success).toBe(true);
      }
    }
  });
});

describe('a version built on another version (ft_1_43 rule 4)', () => {
  const W = 'my-lesson-v2';
  const shows = (s: Studio, id: string) => { const v = version(s, id); return texts(versionView(writtenOn(s, v)!, v).lesson); };
  const on = (s: Studio, id: string, change: (l: LessonSource) => LessonSource) => editVersion(s, id, change).studio;
  const two = () => newVersion(edit(start(), (l) => setBlock(l, 0, 0, say('Short.'))), 'my-lesson', V);

  it('ft_1_43.AC6 starts as that one shows, follows its edits and the master\'s, and keeps its own', () => {
    let s = on(two(), W, (l) => addBlock(l, 0, say('Mine.')));
    expect(shows(s, W)[0]).toEqual(['Short.', '60 61', 'Slowly.', 'Mine.']);
    s = on(s, V, (l) => setBlock(l, 0, 0, say('Shorter.')));
    expect([shows(s, V)[0], shows(s, W)[0]]).toEqual([['Shorter.', '60 61', 'Slowly.'], ['Shorter.', '60 61', 'Slowly.', 'Mine.']]);
    s = editMaster(s, 'my-lesson', (l) => setStaff(l, 0, 1, staff(64) as StaffBlock));
    expect(shows(s, W)[0]).toEqual(['Shorter.', '64', 'Slowly.', 'Mine.']);
    expect(texts(lessonFor(giveVersion(s, W, 'p1', true), 'my-lesson', 'p1')!)[0]).toEqual(['Shorter.', '64', 'Mine.']);
    // and its own edits never reach the one under it
    expect(shows(s, V)[0]).toEqual(['Shorter.', '64', 'Slowly.']);
  });

  it('stays on its steps and blocks when the one under it adds, hides and changes some', () => {
    let s = on(two(), W, (l) => setBlock(l, 1, 0, say('My play.')));
    s = on(s, V, (l) => addStep(l, 0, 'try'));
    s = on(s, V, (l) => removeBlock(l, 0, 0));
    expect(shows(s, W).slice(0, 3)).toEqual([['60 61', 'Slowly.'], [], ['My play.', 'task']]);
    s = editMaster(s, 'my-lesson', (l) => addStep(l, 0, 'try'));
    expect(shows(s, W).filter((step) => step.includes('My play.'))).toEqual([['My play.', 'task']]);
  });

  it('has its changes back when the one under it brings back a step or a block it had left out', () => {
    let s = on(two(), W, (l) => addBlock(setBlock(l, 1, 0, say('My play.')), 1, say('Mine.')));
    const was = shows(s, W);
    s = on(s, V, (l) => removeStep(l, 1));
    expect(shows(s, W)).toHaveLength(3);
    s = takeMaster(s, V, 1, null);
    expect(shows(s, W)).toEqual(was);
    s = on(s, V, (l) => removeBlock(l, 1, 0));
    expect(shows(s, W)[1]).toEqual(['task', 'Mine.']);
    s = takeMaster(s, V, 1, 0);
    expect(shows(s, W)).toEqual(was);
    expect(version(s, W)).not.toHaveProperty('aside');
    expect(studioSchema.safeParse(s).success).toBe(true);
  });

  it('goes on showing the same, and so does one built on it, when the one under it is taken out', () => {
    let s = on(on(two(), V, (l) => addStep(l, 0, 'try')), W, (l) => addBlock(l, 1, say('Mine.')));
    s = editVersion(newVersion(s, 'my-lesson', W), 'my-lesson-v3', (l) => addBlock(l, 1, say('Last.'))).studio;
    const was = [shows(s, W), shows(s, 'my-lesson-v3')];
    s = removeVersion(s, V);
    expect([shows(s, W), shows(s, 'my-lesson-v3')]).toEqual(was);
    expect([version(s, W).basedOn, version(s, 'my-lesson-v3').basedOn]).toEqual([undefined, W]);
  });

  it('its players get the master when the one under it has nothing left to play', () => {
    let s = giveVersion(on(start(), V, (l) => removeStep(l, 1)), V, 'p2', true);
    s = giveVersion(newVersion(s, 'my-lesson', V), W, 'p1', true);
    s = editMaster(s, 'my-lesson', (l) => removeStep(l, 2));
    expect(lacksNow(s, version(s, W))).toBe('played');
    expect(lessonFor(s, 'my-lesson', 'p1')!.steps).toHaveLength(3);
  });

  it('a ring of bases ends', () => {
    const s = two(), ring = { ...s, variants: s.variants.map((v) => (v.id === V ? { ...v, basedOn: W } : v)) };
    expect(chainOf(ring, version(ring, W)).map((v) => v.id)).toEqual([V, W]);
  });
});

describe('a light or a drawing of a version when the master\'s staff is edited (core_17 rule 11)', () => {
  const G = { step: 'G', alter: 0, octave: 4 } as const;
  const spot = (at: number): Block => ({ type: 'spotlight', on: 'staff', span: [at, at] });
  const stroke = (at: number): Block => ({ type: 'drawing', strokes: [{ ink: 'red', on: 'staff', at, points: [[at, 1]] }] });
  const before = (l: LessonSource) => setStaff(l, 0, 1, addNote(l.steps[0]!.blocks[1] as StaffBlock, { before: 0 }, G).block);
  const lights = (l: LessonSource) => l.steps[0]!.blocks.filter((b) => b.type === 'spotlight' || b.type === 'drawing');

  it('goes along with its notes, and a drawing goes with a note taken out', () => {
    const s = edit(edit(start(), (l) => addBlock(l, 0, spot(1))), (l) => addBlock(l, 0, stroke(1)));
    expect(lights(view(editMaster(s, 'my-lesson', before)).lesson)).toEqual([spot(2), stroke(2)]);
    const gone = editMaster(s, 'my-lesson', (l) => setStaff(l, 0, 1, removeNote(l.steps[0]!.blocks[1] as StaffBlock, 1).block));
    expect(lights(view(gone).lesson)).toEqual([{ type: 'spotlight', on: 'staff' }]);
  });

  it('stays by the notes of a staff of the version\'s own, the master\'s light too', () => {
    const lit = editMaster(start(), 'my-lesson', (l) => addBlock(l, 0, spot(1)));
    const s = edit(edit(lit, (l) => setBlock(l, 0, 1, staff(72, 74))), (l) => addBlock(l, 0, stroke(1)));
    const after = editMaster(s, 'my-lesson', before);
    expect(lights(master(after))).toEqual([spot(2)]);
    expect(lights(view(after).lesson)).toEqual([spot(1), stroke(1)]);
  });
});
