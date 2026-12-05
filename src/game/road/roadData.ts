import { TEST_PASS_SHARE } from '../../core/plans/plan';
import { piecesDone } from '../../core/plans/assignment';
import { playerRoads, type PlayerRoad } from '../../core/plans/playerRoad';
import { givePrizes } from '../../core/plans/prize';
import { ITEMS } from '../adventure/scenesData';
import { EMPTY_PRACTICE_LOG } from '../../core/progression';
import type { Knowledge } from '../../core/knowledge/knowledge';
import { dayString } from '../../io/teacher/teacherDesk';
import type { GameContext } from '../context';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { teacherStatuses } from '../teacher/teacherStatuses';
import { SHIPPED_PLANS } from './shippedPlans';

/** The active player's road (ft_1_45): every plan on it with its road, and the knowledge it was read from. */
export interface RoadData {
  readonly roads: readonly PlayerRoad[];
  readonly knowledge: Knowledge;
  readonly today: string;
}

/** What a player's road is read from: their curriculum, their knowledge and the pieces they retained, on a day. */
export interface RoadInput {
  readonly id: string;
  readonly curriculum: Curriculum | null;
  readonly knowledge: Knowledge;
  readonly piecesDone: ReadonlySet<string>;
  readonly today: string;
}

/**
 * Reads what a player's road is made of: their curriculum, their knowledge (medals and tests) and their practice log (the
 * pieces retained, core_12). A part that cannot be read counts as empty, so the road shows what is known.
 */
export async function readRoadInput(context: Pick<GameContext, 'profiles' | 'pieces'>, id: string): Promise<RoadInput> {
  const { profiles, pieces } = context;
  const [curriculum, knowledge, log] = await Promise.all([
    profiles.curriculumOf(id).catch(() => null), profiles.knowledgeOf(id), profiles.practiceLogOf(id).catch(() => null),
  ]);
  const today = dayString(new Date());
  const statuses = curriculum === null ? [] : teacherStatuses(curriculum, log ?? EMPTY_PRACTICE_LOG, (piece) => pieces.find(piece)?.chart.bars.length, today, (iso) => dayString(new Date(iso)));
  return { id, curriculum, knowledge, piecesDone: piecesDone(statuses), today };
}

/**
 * The player's roads from `input`, with another curriculum (the teacher's draft, before it is kept) or on another day (the
 * day a draft opens) when given. `AX-3 provisional:` a test passes at `TEST_PASS_SHARE` while the test specs are not
 * shipped (core_16's test screen, TODO(builder, R3) in ft_1_45).
 */
export function roadsOf(input: RoadInput, curriculum: Curriculum | null = input.curriculum, today: string = input.today): PlayerRoad[] {
  const tests = new Set(Object.entries(input.knowledge.tests ?? {}).filter(([, best]) => best >= TEST_PASS_SHARE).map(([test]) => test));
  return playerRoads({ curriculum, shipped: SHIPPED_PLANS, who: { id: input.id }, today, medals: input.knowledge.medals, piecesDone: input.piecesDone, tests });
}

/** Reads the active player's road (ft_1_45). */
export async function loadRoad(context: Pick<GameContext, 'profiles' | 'pieces'>): Promise<RoadData> {
  const input = await readRoadInput(context, context.profiles.profile.id);
  return { roads: roadsOf(input), knowledge: input.knowledge, today: input.today };
}

/** The world's items with the prizes the road's milestones have earned added (core_16 rule 4), only items the game knows. */
export function itemsWithPrizes(roads: readonly PlayerRoad[], items: readonly string[]): readonly string[] {
  return givePrizes(items, roads, new Set(ITEMS.keys()));
}
