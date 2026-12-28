// Covers ft_1_43.AC2, ft_1_43 rule 3.
import { describe, expect, it } from 'vitest';
import { emptyStudio, newLesson } from '../core/studio/studio';
import { addBlock } from '../core/studio/edit';
import { editVersion, newVersion } from '../core/studio/variants';
import { writeStudio } from '../core/studio/studioStore';
import { MemoryStore } from '../io/storage/MemoryStore';
import { markStudioOpen } from './gate';
import { previewAddress, studioPreview } from './preview';

const storage = () => {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
};

async function withLesson() {
  const store = new MemoryStore();
  const studio = newLesson(emptyStudio(), 'D1');
  await writeStudio(store, studio);
  return { store, id: studio.lessons[0]!.source.id };
}

describe('Play this step opens the game in the studio\'s lesson (ft_1_43 rule 3)', () => {
  it('ft_1_43.AC2 a tab the gate marked starts in the lesson at the step asked', async () => {
    const { store, id } = await withLesson();
    const marked = storage();
    markStudioOpen(marked, 1000);
    const params = new URL(previewAddress(id, 2, 'en'), 'http://x/').searchParams;
    expect(await studioPreview(store, params, marked, 1000)).toMatchObject({ source: { id }, step: 2 });
  });

  it('ft_1_43.AC6 plays the version named, without what is the teacher\'s alone; one it does not hold plays the master', async () => {
    const { store, id } = await withLesson();
    const marked = storage();
    markStudioOpen(marked, 1000);
    let studio = newVersion(newLesson(emptyStudio(), 'D1'), id);
    studio = editVersion(studio, `${id}-v1`, (l) => addBlock(addBlock(l, 0, { type: 'say', text: 'Mine.' }), 0, { type: 'note', text: 'Slowly.', teacherOnly: true })).studio;
    await writeStudio(store, studio);
    const show = async (version: string | null) => (await studioPreview(store, new URL(previewAddress(id, 0, 'en', version), 'http://x/').searchParams, marked, 1000))!.source.steps[0]!.blocks;
    expect(await show(`${id}-v1`)).toEqual([{ type: 'say', text: 'Mine.' }]);
    expect([await show(null), await show('other')]).toEqual([[], []]);
  });

  it('ft_1_43.AC1 a tab not marked, an unknown lesson or a step that is no number starts as usual', async () => {
    const { store, id } = await withLesson();
    const marked = storage();
    markStudioOpen(marked, 1000);
    expect(await studioPreview(store, new URLSearchParams({ lesson: id }), storage(), 1000)).toBeNull();
    expect(await studioPreview(store, new URLSearchParams({ lesson: 'nobody' }), marked, 1000)).toBeNull();
    expect(await studioPreview(store, new URLSearchParams({ lesson: id, step: 'x' }), marked, 1000)).toMatchObject({ step: 0 });
  });
});
