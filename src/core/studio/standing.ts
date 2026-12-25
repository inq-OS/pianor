/**
 * How a student stands, as the studio's students desk shows it (ft_1_43 rule 6): each plan on their road with its steps done,
 * the next one and what is due, and each topic of their plans with something in it. Pure: no DOM; the roads and the topics'
 * reports are the core's (core_14, core_16).
 */
import type { DayString } from '../contracts';
import type { TopicReport } from '../knowledge/report';
import type { PlayerRoad } from '../plans/playerRoad';
import type { RoadState } from '../plans/road';

export interface PlanStanding {
  readonly plan: string;
  /** The plan's steps in its order (no units, no prizes): each with where it stands. */
  readonly steps: readonly { readonly id: string; readonly state: RoadState }[];
  readonly done: number;
  /** The step to take next (the one before the test, when a test on the way is next); null when there is none. */
  readonly next: string | null;
  /** The steps not done whose due day is past. */
  readonly late: readonly string[];
  /** The first due day of the steps not done; null when none has one. */
  readonly due: DayString | null;
}

const DONE: ReadonlySet<RoadState> = new Set(['done', 'ahead']);

export function planStanding({ plan, road, due }: PlayerRoad, today: DayString): PlanStanding {
  const steps = road.nodes.filter((n) => n.kind !== 'group' && n.kind !== 'milestone').map(({ id, state }) => ({ id, state }));
  const days = steps.flatMap((s) => (DONE.has(s.state) || due[s.id] === undefined ? [] : [due[s.id]!])).sort();
  return {
    plan: plan.id, steps, due: days[0] ?? null, done: steps.filter((s) => DONE.has(s.state)).length,
    next: road.suggested ?? road.suggestedTest?.from ?? null,
    late: steps.filter((s) => !DONE.has(s.state) && due[s.id] !== undefined && due[s.id]! < today).map((s) => s.id),
  };
}

/** The topics worth a look: those with a result, a mark or a rung, the ones going down first, then the lowest last result, those without one last. */
export function topicsBegun(reports: readonly TopicReport[]): TopicReport[] {
  const rank = (r: TopicReport) => (r.trend === 'down' ? -1 : r.last[0]?.share ?? 2);
  return reports.filter((r) => r.last.length > 0 || r.rung !== 'new' || Object.keys(r.marks).length > 0).sort((a, b) => rank(a) - rank(b));
}
