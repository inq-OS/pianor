import type { Plan } from '../../core/plans/plan';
import { reviewTopics } from '../../core/plans/review';
import type { Road, RoadNode } from '../../core/plans/road';
import { contextOf } from '../context';
import { LESSON_SOURCES, LESSONS, TEST_SPECS } from '../lessonContent';
import { startScene } from '../scenes';
import type Phaser from 'phaser';

/** Where a test goes back to once left: the road, or the room when it was opened from the wall chart. */
export type TestReturn = 'road' | 'profile';

/**
 * What a press on a node of the road opens (ft_1_45 rule 4: every node, whatever its state, d305): a lesson its lesson, a
 * piece its practice, a test its check (core_16's test screen, `test`), a review Kiur's asking with its topics' due cards (`openReview`). `AX-3
 * provisional:` a test whose spec the game does not ship opens the lesson book, and so does a review with no card due or
 * no plan given; a milestone and a group open nothing here (the road shows them). Returns whether anything opened.
 */
export function openRoadNode(scene: Phaser.Scene, node: Pick<RoadNode, 'kind' | 'ref' | 'id'>, back: TestReturn = 'road', plan?: Plan): boolean {
  switch (node.kind) {
    case 'lesson':
      if (node.ref === undefined) return false;
      if (LESSON_SOURCES.has(node.ref)) startScene(scene, 'lesson', { id: node.ref });
      else void openOwnLesson(scene, node.ref);
      return true;
    case 'piece':
      if (node.ref === undefined) return false;
      startScene(scene, 'practice', { chartId: node.ref });
      return true;
    case 'test':
      return node.ref !== undefined && openTest(scene, node.ref, back) ? true : (startScene(scene, 'lessonBook', undefined), true);
    case 'review':
      if (plan === undefined) startScene(scene, 'lessonBook', undefined);
      else void openReview(scene, plan, node.id, back);
      return true;
    case 'helper':
      // a helper opens the practice on its bars in ft_1_55 slice 2 (TODO(R2) in ft_1_55)
      return false;
    case 'milestone':
    case 'group':
      return false;
  }
}

/**
 * A teacher's own lesson given to the student (ft_1_43.AC7): read from the studio document as it is now and played in the
 * lesson screen, kept as a shipped one; a lesson the studio no longer holds opens the lesson book.
 */
export async function openOwnLesson(scene: Phaser.Scene, id: string): Promise<void> {
  const own = (await contextOf(scene).teacher.lessons().catch(() => [])).find((l) => l.id === id);
  if (!scene.sys.isActive()) return;
  if (own) startScene(scene, 'lesson', { id, own });
  else startScene(scene, 'lessonBook', undefined);
}

/**
 * A review node (ft_1_45 rule 4): Kiur's asking (ft_1_46's screen) with the due cards of the topics it reviews
 * (`reviewTopics`), leaving back to where it was opened from; with none due, the lesson book.
 */
export async function openReview(scene: Phaser.Scene, plan: Plan, node: string, back: TestReturn = 'road'): Promise<void> {
  const due = await contextOf(scene).profiles.dueCards().catch(() => []);
  if (!scene.sys.isActive()) return;
  const topics = new Set(reviewTopics(plan, node, (lesson) => LESSONS.find((l) => l.id === lesson)?.topic));
  const cards = due.filter((c) => topics.has(c.topic));
  if (cards.length > 0) startScene(scene, 'kiurAsks', { cards, back });
  else startScene(scene, 'lessonBook', undefined);
}

/** A test by its spec's id, if the game ships it; returns whether it opened. */
export function openTest(scene: Phaser.Scene, spec: string, back: TestReturn = 'road'): boolean {
  if (!TEST_SPECS.some((s) => s.id === spec)) return false;
  startScene(scene, 'test', { spec, back });
  return true;
}

/** The step the road suggests next: its suggested node, or the test on a link when that comes first (core_16 slice 3). */
export function openSuggested(scene: Phaser.Scene, road: Road, back: TestReturn = 'road', plan?: Plan): boolean {
  const next = road.nodes.find((n) => n.id === road.suggested);
  if (next !== undefined) return openRoadNode(scene, next, back, plan);
  return road.suggestedTest !== null && openTest(scene, road.suggestedTest.test, back);
}
