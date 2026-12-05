import type { Road, RoadNode } from '../../core/plans/road';
import { TEST_SPECS } from '../lessonContent';
import { startScene } from '../scenes';
import type Phaser from 'phaser';

/** Where a test goes back to once left: the road, or the room when it was opened from the wall chart. */
export type TestReturn = 'road' | 'profile';

/**
 * What a press on a node of the road opens (ft_1_45 rule 4: every node, whatever its state, d305): a lesson its lesson, a
 * piece its practice, a test its check (core_16's test screen, `test`). `AX-3 provisional:` a review opens the lesson book
 * until it opens its due cards (ft_1_46), and a test whose spec the game does not ship opens the lesson book too; a
 * milestone and a group open nothing here (the road shows them). TODO(builder, R3) in ft_1_45. Returns whether anything opened.
 */
export function openRoadNode(scene: Phaser.Scene, node: Pick<RoadNode, 'kind' | 'ref'>, back: TestReturn = 'road'): boolean {
  switch (node.kind) {
    case 'lesson':
      if (node.ref === undefined) return false;
      startScene(scene, 'lesson', { id: node.ref });
      return true;
    case 'piece':
      if (node.ref === undefined) return false;
      startScene(scene, 'practice', { chartId: node.ref });
      return true;
    case 'test':
      return node.ref !== undefined && openTest(scene, node.ref, back) ? true : (startScene(scene, 'lessonBook', undefined), true);
    case 'review':
      startScene(scene, 'lessonBook', undefined);
      return true;
    case 'milestone':
    case 'group':
      return false;
  }
}

/** A test by its spec's id, if the game ships it; returns whether it opened. */
export function openTest(scene: Phaser.Scene, spec: string, back: TestReturn = 'road'): boolean {
  if (!TEST_SPECS.some((s) => s.id === spec)) return false;
  startScene(scene, 'test', { spec, back });
  return true;
}

/** The step the road suggests next: its suggested node, or the test on a link when that comes first (core_16 slice 3). */
export function openSuggested(scene: Phaser.Scene, road: Road, back: TestReturn = 'road'): boolean {
  const next = road.nodes.find((n) => n.id === road.suggested);
  if (next !== undefined) return openRoadNode(scene, next, back);
  return road.suggestedTest !== null && openTest(scene, road.suggestedTest.test, back);
}
