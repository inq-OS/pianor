/**
 * The teacher's helpers (ft_1_55): small visitors who ask for a few bars of a piece, in one hand or both, a number of clean
 * plays, by a day. A helper is a `helper` node of the player's own plan `helpers` with an assignment (so its opening day,
 * due day and mark on the road are core_16's); the plays made are kept in the curriculum document's `helpers` by node id.
 * A clean play only ever counts up (AX-1); a play that is not clean takes nothing away. Pure: no DOM, no engine.
 * `AX-3 provisional:` every number of `HELPER_RULES`.
 */
import { z } from 'zod';
import { isCalendarDay, storedDaySchema, type DayString } from '../contracts';
import type { Curriculum } from '../curriculum/curriculum';
import { dayNumber } from '../curriculum/evaluate';
import { printedSpan } from '../errands/printedBars';
import { Random } from '../random';
import { piecePlays, type PracticeLog } from '../progression/practiceLog';
import { giveAssignment, keepOwnPlan, shiftDay } from './give';
import type { Plan, PlanNode } from './plan';

export const HELPER_RULES = {
  /** Helpers open (arrived or still to arrive, not done, not home) for one player at most. */
  maxOpen: 2,
  /** The bars a helper asks for, at least and at most. */
  barsMin: 2,
  barsMax: 4,
  /** The clean plays asked, at least, at most and by default. */
  playsMin: 1,
  playsMax: 10,
  playsDefault: 3,
  /** The days from its arrival to its due day, at least, at most and by default. */
  daysMin: 1,
  daysMax: 14,
  daysDefault: 7,
  /** The proposals offered, at most. */
  proposals: 3,
} as const;

/** The id of the plan that holds a player's helpers. */
export const HELPERS_PLAN_ID = 'helpers';

/** What a helper has made, kept in the curriculum document by its node id (d069.3: an optional field of version 1). */
export const helperRecordSchema = z.object({
  /** The day it was sent. */
  sent: storedDaySchema,
  /** The clean plays made; never goes down. */
  clean: z.int().min(0),
  /** The plays that were not clean, kept for the seal (a glowing seal needs none). */
  slips: z.int().min(0),
});
export type HelperRecord = z.infer<typeof helperRecordSchema>;

/** What the teacher asks of a helper. */
export interface HelperAsk {
  readonly piece: string;
  /** The first and last bar, counted from 1. */
  readonly from: number;
  readonly to: number;
  readonly hand?: 'left' | 'right';
  readonly plays?: number;
  /** The days from its arrival to its due day. */
  readonly days?: number;
}

/** A helper as the plan and the record give it. */
export interface Helper {
  readonly id: string;
  readonly piece: string;
  readonly from: number;
  readonly to: number;
  readonly hand?: 'left' | 'right';
  readonly plays: number;
  readonly clean: number;
  readonly slips: number;
  readonly opens: DayString;
  readonly due: DayString;
}

export type HelperState = 'waiting' | 'open' | 'done' | 'home';

/** The helpers of `curriculum` for `player`, in the order sent. */
export function helpersOf(curriculum: Curriculum, player: string): Helper[] {
  const plan = curriculum.plans?.find((p) => p.plan === HELPERS_PLAN_ID)?.own;
  if (plan === undefined) return [];
  const out: Helper[] = [];
  for (const node of plan.nodes) {
    const rec = curriculum.helpers?.[node.id];
    const given = (curriculum.assignments ?? []).find((a) => a.plan === HELPERS_PLAN_ID && a.node === node.id && a.players.includes(player));
    if (node.kind !== 'helper' || node.ref === undefined || node.bars === undefined || node.plays === undefined || rec === undefined || given === undefined) continue;
    out.push({
      id: node.id, piece: node.ref, from: node.bars[0], to: node.bars[1], ...(node.hand === undefined ? {} : { hand: node.hand }),
      plays: node.plays, clean: rec.clean, slips: rec.slips, opens: given.opens ?? rec.sent, due: given.due ?? shiftDay(rec.sent, HELPER_RULES.daysDefault),
    });
  }
  return out;
}

/** Where a helper stands on `today`: not arrived yet, open, done (its plays made) or home (past its due day with plays left). */
export function helperState(helper: Helper, today: DayString): HelperState {
  if (helper.clean >= helper.plays) return 'done';
  if (today > helper.due) return 'home';
  return helper.opens > today ? 'waiting' : 'open';
}

/** What a helper that went home leaves as its fact: the plays made of the plays asked (ft_1_55 rule 4). */
export function homeFact(helper: Helper): { made: number; asked: number } {
  return { made: Math.min(helper.clean, helper.plays), asked: helper.plays };
}

/** The helpers still to be played (arrived or to arrive, not done, not home) for the player. */
export function openHelpers(curriculum: Curriculum, player: string, today: DayString): Helper[] {
  return helpersOf(curriculum, player).filter((h) => ['open', 'waiting'].includes(helperState(h, today)));
}

/** Whether the teacher may send another now: a place is free (two open at most) and the ask is not refused otherwise. */
export function canSendHelper(curriculum: Curriculum, player: string, today: DayString): boolean {
  return openHelpers(curriculum, player, today).length < HELPER_RULES.maxOpen;
}

/** Whether a helper still to be played already asks for a bar of `ask` with the same hand. */
export function helperAsked(curriculum: Curriculum, player: string, ask: HelperAsk, today: DayString): boolean {
  return openHelpers(curriculum, player, today).some((h) => h.piece === ask.piece && h.hand === ask.hand && h.from <= ask.to && h.to >= ask.from);
}

/** The day a helper sent today arrives: today, or the next day when one arrives already (one arrives a day). */
function arrivalDay(curriculum: Curriculum, player: string, today: DayString): DayString {
  const taken = new Set(helpersOf(curriculum, player).map((h) => h.opens));
  let day = today;
  while (taken.has(day)) day = shiftDay(day, 1);
  return day;
}

function validate(ask: HelperAsk, barCount: number): { plays: number; days: number } {
  const plays = ask.plays ?? HELPER_RULES.playsDefault;
  const days = ask.days ?? HELPER_RULES.daysDefault;
  const bars = ask.to - ask.from + 1;
  if (!Number.isInteger(ask.from) || !Number.isInteger(ask.to) || ask.from < 1 || ask.to > barCount) throw new RangeError(`bars ${ask.from} to ${ask.to} are not in the piece`);
  if (bars < HELPER_RULES.barsMin || bars > HELPER_RULES.barsMax) throw new RangeError(`a helper asks for ${HELPER_RULES.barsMin} to ${HELPER_RULES.barsMax} bars`);
  if (!Number.isInteger(plays) || plays < HELPER_RULES.playsMin || plays > HELPER_RULES.playsMax) throw new RangeError(`plays ${plays} out of ${HELPER_RULES.playsMin} to ${HELPER_RULES.playsMax}`);
  if (!Number.isInteger(days) || days < HELPER_RULES.daysMin || days > HELPER_RULES.daysMax) throw new RangeError(`days ${days} out of ${HELPER_RULES.daysMin} to ${HELPER_RULES.daysMax}`);
  return { plays, days };
}

function nextId(curriculum: Curriculum): string {
  const plan = curriculum.plans?.find((p) => p.plan === HELPERS_PLAN_ID)?.own;
  let n = (plan?.nodes.length ?? 0) + 1;
  while (plan?.nodes.some((x) => x.id === `helper-${n}`)) n += 1;
  return `helper-${n}`;
}

/**
 * The curriculum with a helper sent for `player` (ft_1_55.AC1, AC3): the node in the plan `helpers`, its assignment and its
 * record. Throws when the ask breaks the format or no place is free (two open at most; the third waits on the teacher's page).
 * `barCount` is the piece's bars. It arrives today, or tomorrow when one arrives today already.
 */
export function sendHelper(curriculum: Curriculum, player: string, ask: HelperAsk, barCount: number, today: DayString): Curriculum {
  if (!isCalendarDay(today)) throw new RangeError(`no such day: ${today}`);
  const { plays, days } = validate(ask, barCount);
  if (!canSendHelper(curriculum, player, today)) throw new RangeError(`${HELPER_RULES.maxOpen} helpers are open already`);
  const id = nextId(curriculum);
  const opens = arrivalDay(curriculum, player, today);
  const node: PlanNode = { id, kind: 'helper', ref: ask.piece, bars: [ask.from, ask.to], ...(ask.hand === undefined ? {} : { hand: ask.hand }), plays };
  const held = curriculum.plans?.find((p) => p.plan === HELPERS_PLAN_ID)?.own;
  const plan: Plan = { schemaVersion: 1, id: HELPERS_PLAN_ID, nodes: [...(held?.nodes ?? []), node], links: [] };
  const withPlan = keepOwnPlan(curriculum, plan);
  const given = giveAssignment(withPlan, { plan: HELPERS_PLAN_ID, node: id, players: [player], opens, due: shiftDay(opens, days) });
  return { ...given, helpers: { ...(curriculum.helpers ?? {}), [id]: { sent: today, clean: 0, slips: 0 } } };
}

/**
 * The curriculum after one play of the helper's bars: a clean play adds one, one that is not clean only counts as a slip
 * (nothing earned is taken away, AX-1.1). A helper that is done or unknown changes nothing.
 */
export function helperPlay(curriculum: Curriculum, id: string, clean: boolean, plays: number): Curriculum {
  const rec = curriculum.helpers?.[id];
  if (rec === undefined || rec.clean >= plays) return curriculum;
  const next: HelperRecord = clean ? { ...rec, clean: rec.clean + 1 } : { ...rec, slips: rec.slips + 1 };
  return { ...curriculum, helpers: { ...curriculum.helpers, [id]: next } };
}

/** The curriculum with a helper that went home sent again: a new due day, the plays it made kept (ft_1_55.AC4). */
export function sendHelperAgain(curriculum: Curriculum, player: string, id: string, today: DayString, days: number = HELPER_RULES.daysDefault): Curriculum {
  const helper = helpersOf(curriculum, player).find((h) => h.id === id);
  if (helper === undefined || helperState(helper, today) !== 'home') return curriculum;
  if (!canSendHelper(curriculum, player, today)) throw new RangeError(`${HELPER_RULES.maxOpen} helpers are open already`);
  if (!Number.isInteger(days) || days < HELPER_RULES.daysMin || days > HELPER_RULES.daysMax) throw new RangeError(`days ${days} out of range`);
  const opens = arrivalDay(curriculum, player, today);
  const assignments = (curriculum.assignments ?? []).map((a) => (a.plan === HELPERS_PLAN_ID && a.node === id && a.players.includes(player) ? { ...a, opens, due: shiftDay(opens, days) } : a));
  return { ...curriculum, assignments };
}

/** The ids of the helper nodes done, for the road (`RoadProgress.done`). */
export function helpersDone(curriculum: Curriculum, player: string): Set<string> {
  return new Set(helpersOf(curriculum, player).filter((h) => h.clean >= h.plays).map((h) => h.id));
}

/** The seal a done helper leaves on its step: glowing when every play was clean (ft_1_55.AC9); none before it is done. */
export function helperSeal(helper: Pick<Helper, 'clean' | 'plays' | 'slips'>): 'none' | 'plain' | 'glowing' {
  if (helper.clean < helper.plays) return 'none';
  return helper.slips === 0 ? 'glowing' : 'plain';
}

/** What the game knows of one bar of a piece: the first-try misses of the student's notes in it, by hand. */
export interface BarMisses {
  readonly bar: number;
  readonly left: number;
  readonly right: number;
  /** Misses of a bar kept without hand shares (older saves); they count towards the bar, not towards a hand. */
  readonly other?: number;
}

/** One piece with its bars' misses, the most urgent piece first in the list given. */
export interface MissedPiece {
  readonly piece: string;
  readonly bars: readonly BarMisses[];
}

/**
 * Up to three proposals for the teacher (ft_1_55.AC5), never sent by the game: in the most urgent piece with misses, the
 * windows of 2 to 4 bars in a row that hold the most misses (the shortest, then the earliest, on a tie), none overlapping
 * another; the hand when more than half the misses of the window are in one hand. When that piece has fewer than three
 * windows, the next pieces fill the rest. Bars one of the `open` helpers already asks for are left out.
 */
export function helperProposals(pieces: readonly MissedPiece[], open: readonly Pick<Helper, 'piece' | 'from' | 'to'>[] = []): HelperAsk[] {
  const out: HelperAsk[] = [];
  for (const { piece, bars } of pieces) {
    const byBar = new Map(bars.map((b) => [b.bar, b]));
    const used = new Set(bars.map((b) => b.bar).filter((bar) => open.some((h) => h.piece === piece && bar >= h.from && bar <= h.to)));
    while (out.length < HELPER_RULES.proposals) {
      let best: { from: number; to: number; sum: number; left: number; right: number } | undefined;
      for (const first of byBar.keys()) {
        for (let len = HELPER_RULES.barsMin; len <= HELPER_RULES.barsMax; len += 1) {
          const span = Array.from({ length: len }, (_, i) => first + i);
          if (span.some((b) => !byBar.has(b) || used.has(b))) continue;
          const left = span.reduce((n, b) => n + byBar.get(b)!.left, 0);
          const right = span.reduce((n, b) => n + byBar.get(b)!.right, 0);
          const sum = left + right + span.reduce((n, b) => n + (byBar.get(b)!.other ?? 0), 0);
          const better = best === undefined || sum > best.sum || (sum === best.sum && (len < best.to - best.from + 1 || (len === best.to - best.from + 1 && first < best.from)));
          if (sum > 0 && better) best = { from: first, to: first + len - 1, sum, left, right };
        }
      }
      if (best === undefined) break;
      for (let b = best.from; b <= best.to; b += 1) used.add(b);
      const hand = best.left > best.sum / 2 ? 'left' : best.right > best.sum / 2 ? 'right' : undefined;
      out.push({ piece, from: best.from, to: best.to, ...(hand === undefined ? {} : { hand }) });
    }
    if (out.length >= HELPER_RULES.proposals) break;
  }
  return out;
}

/** The plays as symbols: a ✓ for each clean play made, a _ for each still to make ("✓ _ _"; the pixel font has no ring). */
export function helperTicks(clean: number, plays: number): string {
  const made = Math.min(clean, plays);
  return [...Array.from({ length: made }, () => '✓'), ...Array.from({ length: plays - made }, () => '_')].join(' ');
}

/** The ask as symbols only (d312, ft_1_55.AC7): the bars as the staff prints them (`first`, `printedSpan`), the hand when one, and the ticks to earn. */
export function helperMark(helper: Pick<Helper, 'from' | 'to' | 'hand' | 'plays' | 'clean'>, first: 0 | 1 = 1): string {
  const bars = printedSpan(helper, first);
  const hand = helper.hand === undefined ? '' : helper.hand === 'left' ? ' L' : ' R';
  return `♪${bars.from}-${bars.to}${hand}  ${helperTicks(helper.clean, helper.plays)}`;
}

/**
 * The misses per bar of each piece from the practice log, for `helperProposals`: the notes of a bar not right the first
 * time, by hand, summed over every play kept (section plays too), bars counted from 1. A piece with no miss is left out;
 * the pieces come in the order given (the most urgent first). A bar kept without hand shares counts as `other`.
 */
export function missedPieces(log: PracticeLog, pieces: readonly string[]): MissedPiece[] {
  const out: MissedPiece[] = [];
  for (const piece of pieces) {
    const bars = new Map<number, { left: number; right: number; other: number }>();
    for (const play of piecePlays(log, piece)) {
      const row = bars.get(play.bar + 1) ?? { left: 0, right: 0, other: 0 };
      const missed = (h: { notes: number; firstTry: number } | undefined) => (h === undefined ? 0 : Math.max(0, h.notes - h.firstTry));
      if (play.hands === undefined) row.other += Math.max(0, play.notes - play.firstTry);
      else {
        row.left += missed(play.hands.LH);
        row.right += missed(play.hands.RH);
      }
      bars.set(play.bar + 1, row);
    }
    const rows = [...bars].filter(([, r]) => r.left + r.right + r.other > 0).map(([bar, r]) => ({ bar, ...r })).sort((a, b) => a.bar - b.bar);
    if (rows.length > 0) out.push({ piece, bars: rows });
  }
  return out;
}

/** The scenes of Keri a helper may stand in (never the room, d354); an open one is drawn for the day. `AX-3 provisional:` the wanderer's. */
export const HELPER_SCENES: readonly string[] = ['knoll', 'docks', 'crossroads', 'plaza'];

/**
 * The helper standing in a scene of Keri today (ft_1_55.AC6, d354): the first one open today, in one of `HELPER_SCENES` that is
 * open to the player, drawn for the day (the same all day); none when no helper is open or no such scene is.
 */
export function helperToday(curriculum: Curriculum, player: string, today: DayString, openScenes: readonly string[]): { helper: Helper; scene: string } | null {
  const helper = openHelpers(curriculum, player, today).find((h) => helperState(h, today) === 'open');
  const scenes = HELPER_SCENES.filter((s) => openScenes.includes(s));
  if (helper === undefined || scenes.length === 0) return null;
  return { helper, scene: Random.derive('helper-scene', helper.id, dayNumber(today)).pick(scenes) };
}
