import type { RoadNode } from '../../core/plans/road';
import { startScene } from '../scenes';
import type Phaser from 'phaser';

/**
 * What a press on a node of the road opens (ft_1_45 rule 4: every node, whatever its state, d305): a lesson its lesson, a
 * piece its practice. `AX-3 provisional:` a test and a review open the lesson book until the test screen (core_16) and the
 * due cards (ft_1_46) have screens of their own; a milestone and a group open nothing here (the road shows them).
 * TODO(builder, R3) in ft_1_45. Returns whether anything opened.
 */
export function openRoadNode(scene: Phaser.Scene, node: Pick<RoadNode, 'kind' | 'ref'>): boolean {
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
    case 'review':
      startScene(scene, 'lessonBook', undefined);
      return true;
    case 'milestone':
    case 'group':
      return false;
  }
}
