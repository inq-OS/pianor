/**
 * Play this step (ft_1_43 rule 3, AC2): the studio opens the game in a new tab at `?lesson=<id>&step=<n>`, and the game starts
 * in that lesson of the studio document at that step instead of the players' screen. Only a tab the teacher's gate marked
 * (the studio's own, copied into the new tab) does so; any other tab, an unknown lesson or a damaged document starts as usual.
 */
import type { KeyValueStore } from '../core/progression/repository';
import type { LessonSource } from '../core/lessons/source';
import { resolveLesson } from '../core/lessons/variant';
import { chainOf } from '../core/studio/variants';
import { studioLesson } from '../core/studio/studio';
import { readStudio } from '../core/studio/studioStore';
import { studioOpen } from './gate';

export interface StudioPreview {
  source: LessonSource;
  step: number;
}

/** The page address that plays `lesson` from step `step` (counted from 0), as one of its versions makes it (rule 4); in live mode, as the student's window of run `live` (rule 7). */
export function previewAddress(lesson: string, step: number, lang: string, version: string | null = null, live: string | null = null): string {
  return `index.html?${new URLSearchParams({ lesson, step: String(step), lang, ...(version === null ? {} : { version }), ...(live === null ? {} : { live }) }).toString()}`;
}

/** The lesson and step this tab was opened to play, or null. */
export async function studioPreview(store: KeyValueStore, params: URLSearchParams, storage: Pick<Storage, 'getItem' | 'setItem'>, now: number): Promise<StudioPreview | null> {
  const id = params.get('lesson');
  if (!id || !studioOpen(storage, now)) return null;
  const read = await readStudio(store);
  const held = read.ok ? studioLesson(read.studio, id) : null;
  if (!held) return null;
  const step = Number(params.get('step'));
  const version = read.ok ? read.studio.variants.find((v) => v.lesson === id && v.id === params.get('version')) : undefined;
  const player = version?.players?.[0];
  return { source: version ? resolveLesson(held.source, read.ok ? chainOf(read.studio, version) : [version], { role: 'student', ...(player === undefined ? {} : { player }) }) : held.source, step: Number.isInteger(step) && step >= 0 ? step : 0 };
}
