import { TEST_PASS_SHARE } from '../../core/plans/plan';
import { piecesDone } from '../../core/plans/assignment';
import { playerRoads, type PlayerRoad } from '../../core/plans/playerRoad';
import { givePrizes } from '../../core/plans/prize';
import { ITEMS } from '../adventure/scenesData';
import { EMPTY_PRACTICE_LOG } from '../../core/progression';
import type { Knowledge } from '../../core/knowledge/knowledge';
import { dayString } from '../../io/teacher/teacherDesk';
import type { GameContext } from '../context';
import { LESSON_BOOK_PLAN } from '../lessonContent';
import { teacherStatuses } from '../teacher/teacherStatuses';

/** The shipped plans by id (`content/curricula/`): today the lesson book's. */
const SHIPPED = new Map([[LESSON_BOOK_PLAN.id, LESSON_BOOK_PLAN]]);

/** The active player's road (ft_1_45): every plan on it with its road, and the knowledge it was read from. */
export interface RoadData {
  readonly roads: readonly PlayerRoad[];
  readonly knowledge: Knowledge;
  readonly today: string;
}

/**
 * Reads the active player's road: their curriculum, their knowledge (medals and tests) and their practice log (the pieces
 * retained, core_12). A part that cannot be read counts as empty, so the road shows what is known. `AX-3 provisional:` a
 * test passes at `TEST_PASS_SHARE` while the test specs are not shipped (core_16's test screen, TODO(builder, R3) in ft_1_45).
 */
export async function loadRoad(context: Pick<GameContext, 'profiles' | 'pieces'>): Promise<RoadData> {
  const { profiles, pieces } = context;
  const id = profiles.profile.id;
  const [curriculum, knowledge, log] = await Promise.all([
    profiles.curriculumOf(id).catch(() => null), profiles.knowledge(), profiles.practiceLogOf(id).catch(() => null),
  ]);
  const today = dayString(new Date());
  const statuses = curriculum === null ? [] : teacherStatuses(curriculum, log ?? EMPTY_PRACTICE_LOG, (piece) => pieces.find(piece)?.chart.bars.length, today, (iso) => dayString(new Date(iso)));
  const tests = new Set(Object.entries(knowledge.tests ?? {}).filter(([, best]) => best >= TEST_PASS_SHARE).map(([test]) => test));
  const roads = playerRoads({ curriculum, shipped: SHIPPED, who: { id }, today, medals: knowledge.medals, piecesDone: piecesDone(statuses), tests });
  return { roads, knowledge, today };
}

/** The world's items with the prizes the road's milestones have earned added (core_16 rule 4), only items the game knows. */
export function itemsWithPrizes(roads: readonly PlayerRoad[], items: readonly string[]): readonly string[] {
  return givePrizes(items, roads, new Set(ITEMS.keys()));
}
