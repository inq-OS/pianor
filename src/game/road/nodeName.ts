import { topicNameKey } from '../../core/lessons/catalog';
import type { Plan } from '../../core/plans/plan';
import { ownLessonName, type OwnLessonNames } from '../../core/studio/names';
import { pieceTitle } from '../../core/text/pieceTitle';
import { isStringKey, t } from '../../core/text/strings';
import type { GameContext } from '../context';
import { LESSONS } from '../lessonContent';
import { trainerChoice } from '../room/standChoices';

/**
 * A node's name, for a tooltip or a prize's tooltip only (ft_1_45 AC3: no sentence on the road): its own title, a lesson's
 * topic (a teacher's own lesson's from `own`, ft_1_43.AC7), a piece's title, a trainer's name as on the stand, else its kind.
 */
export function nodeName(plan: Plan, id: string, pieces: Pick<GameContext['pieces'], 'find'>, own: OwnLessonNames = []): string {
  const node = plan.nodes.find((n) => n.id === id);
  if (!node) return id;
  if (node.title !== undefined) return node.title;
  if (node.kind === 'lesson') {
    const lesson = LESSONS.find((l) => l.id === node.ref);
    const key = lesson ? topicNameKey(lesson.topic) : '';
    if (isStringKey(key)) return t(key);
    if (node.ref !== undefined && own.some((l) => l.id === node.ref)) return ownLessonName(own, node.ref);
  }
  if (node.kind === 'piece' && node.ref !== undefined) {
    const piece = pieces.find(node.ref);
    if (piece) return pieceTitle(piece.chart);
  }
  // the rhythm trainer's name on the stand says what one does there: too long after "next on your road"
  if (node.kind === 'trainer') return t(node.ref === 'rhythm' ? 'road.rhythm' : trainerChoice(node.ref).name);
  return t(`road.${node.kind}` as 'road.test');
}
