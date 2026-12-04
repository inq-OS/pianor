import lessonBookJson from '../../content/curricula/lesson-book.json';
import catalogJson from '../../content/lessons/catalog.json';
import trainerTopicsJson from '../../content/curriculum/trainer-topics.json';
import halfStep from '../../content/lessons/half-step.json';
import majorScale from '../../content/lessons/major-scale.json';
import wholeStep from '../../content/lessons/whole-step.json';
import { loadCatalog } from '../core/lessons/catalog';
import { lessonTopicGraph, loadLessons } from '../core/lessons/lesson';
import { loadTrainerTopics } from '../core/knowledge/trainerTopics';
import { loadPlan } from '../core/plans/plan';
import { isStringKey } from '../core/text/strings';

/**
 * The learning catalog and the written lessons (ft_1_39), loaded and checked once for the page. A new lesson is one more
 * file in `content/lessons/` and one more line here.
 */
export const LESSON_CATALOG = loadCatalog(catalogJson);
export const LESSONS = loadLessons([halfStep, wholeStep, majorScale], LESSON_CATALOG, isStringKey);
/** The topic graph of the catalog and the lessons (core_14 rule 1), checked for loops and unknown ids as the lessons load. */
export const TOPIC_GRAPH = lessonTopicGraph(LESSON_CATALOG, LESSONS);
/** The topics a trainer round counts for, by its setting (core_14 rule 2). */
export const TRAINER_TOPICS = loadTrainerTopics(trainerTopicsJson, TOPIC_GRAPH.topics);
/** The lesson book's tree as a plan (core_16, d305): the road over it suggests the next lesson. Every lesson it names is written. */
export const LESSON_BOOK_PLAN = loadPlan(lessonBookJson, { lessons: new Set(LESSONS.map((l) => l.id)) });
