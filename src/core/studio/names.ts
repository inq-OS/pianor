/**
 * What a lesson of the teacher's is called wherever it is listed: the studio, the register's Plans page and the student's
 * road (ft_1_43.AC7). Pure: no DOM, no engine.
 */
import { topicNameKey } from '../lessons/catalog';
import type { LessonSource } from '../lessons/source';
import { isStringKey, t } from '../text/strings';

/** The teacher's own lessons as their names read them: each by its id, its topic and the name the teacher gave it. */
export type OwnLessonNames = readonly Pick<LessonSource, 'id' | 'topic' | 'title'>[];

/** A topic's name; its id when it has none. */
export function topicName(topic: string): string {
  const key = topicNameKey(topic);
  return isStringKey(key) ? t(key) : topic;
}

/**
 * The name of the lesson `id`: the one the teacher gave it, else its topic's, numbered from 2 when the teacher wrote more
 * than one unnamed lesson on the topic, in the order written; when `own` does not hold it (removed after it was given), that it is not found.
 */
export function ownLessonName(own: OwnLessonNames, id: string): string {
  const lesson = own.find((l) => l.id === id);
  if (!lesson) return t('studio.notFound');
  if (lesson.title !== undefined) return lesson.title;
  const name = topicName(lesson.topic);
  const n = own.filter((l) => l.topic === lesson.topic && l.title === undefined).indexOf(lesson) + 1;
  return n > 1 ? `${name} ${n}` : name;
}
