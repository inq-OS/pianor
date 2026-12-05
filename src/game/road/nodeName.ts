import { topicNameKey } from '../../core/lessons/catalog';
import type { Plan } from '../../core/plans/plan';
import { pieceTitle } from '../../core/text/pieceTitle';
import { isStringKey, t } from '../../core/text/strings';
import type { GameContext } from '../context';
import { LESSONS } from '../lessonContent';

/**
 * A node's name, for a tooltip or a prize's tooltip only (ft_1_45 AC3: no sentence on the road): its own title, a lesson's
 * topic, a piece's title, else its kind.
 */
export function nodeName(plan: Plan, id: string, pieces: Pick<GameContext['pieces'], 'find'>): string {
  const node = plan.nodes.find((n) => n.id === id);
  if (!node) return id;
  if (node.title !== undefined) return node.title;
  if (node.kind === 'lesson') {
    const lesson = LESSONS.find((l) => l.id === node.ref);
    const key = lesson ? topicNameKey(lesson.topic) : '';
    if (isStringKey(key)) return t(key);
  }
  if (node.kind === 'piece' && node.ref !== undefined) {
    const piece = pieces.find(node.ref);
    if (piece) return pieceTitle(piece.chart);
  }
  return t(`road.${node.kind}` as 'road.test');
}
