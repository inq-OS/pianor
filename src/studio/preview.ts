/**
 * Play this step (ft_1_43 rule 3, AC2): the studio opens the game in a new tab at `?lesson=<id>&step=<n>`, and the game starts
 * in that lesson of the studio document at that step instead of the players' screen. Only a tab the teacher's gate marked
 * (the studio's own, copied into the new tab) does so; any other tab, an unknown lesson or a damaged document starts as usual.
 */
import type { KeyValueStore } from '../core/progression/repository';
import type { LessonSource } from '../core/lessons/source';
import { studioLesson } from '../core/studio/studio';
import { readStudio } from '../core/studio/studioStore';
import { studioOpen } from './gate';

export interface StudioPreview {
  source: LessonSource;
  step: number;
}

/** The page address that plays `lesson` from step `step` (counted from 0). */
export function previewAddress(lesson: string, step: number, lang: string): string {
  return `index.html?${new URLSearchParams({ lesson, step: String(step), lang }).toString()}`;
}

/** The lesson and step this tab was opened to play, or null. */
export async function studioPreview(store: KeyValueStore, params: URLSearchParams, storage: Pick<Storage, 'getItem' | 'setItem'>, now: number): Promise<StudioPreview | null> {
  const id = params.get('lesson');
  if (!id || !studioOpen(storage, now)) return null;
  const read = await readStudio(store);
  const held = read.ok ? studioLesson(read.studio, id) : null;
  if (!held) return null;
  const step = Number(params.get('step'));
  return { source: held.source, step: Number.isInteger(step) && step >= 0 ? step : 0 };
}
