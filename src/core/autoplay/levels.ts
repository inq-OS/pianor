import type { Chart } from '../chart';
import { levelItems, riseLevel, type Ladder } from '../concepts';
import { levelForXp } from '../progression/xp';
import { mulberry32 } from '../random';
import { PieceLadderTally } from '../trainer/ladderTally';
import type { PracticeRecord } from '../trainer/noteBook';
import { noteAnswerItem, PieceNoteTally } from '../trainer/noteDrill';
import { keepAnswers } from '../trainer/practiceRecord';
import { ABILITY_GRADES, abilityGrade, rollPlayer, TOP_GRADE } from './grades';
import { playPiece } from './run';
import { runSeeds, runXp, type SweepFinding } from './sweep';

export interface LevelsOptions {
  /** Simulated students per grade: the first plays the grade's own numbers, the rest players the dice draws. */
  runs: number;
  seed: number;
  /** Days each student plays. */
  days: number;
  /** Pieces played a day, drawn from all of them. */
  perDay: number;
  /** The rank table (XP at the start of each rank, `progression.json` `levels`). */
  ranks: readonly number[];
}

/** One grade's students at the end: their mean level on each ladder and mean rank. */
export interface LevelsRow {
  grade: number;
  ladders: Record<string, number>;
  rank: number;
  xp: number;
}

export interface LevelsReport {
  /** Pieces played over all students. */
  plays: number;
  rows: LevelsRow[];
  findings: SweepFinding[];
}

const EMPTY_RECORD: PracticeRecord = { items: {}, drill: [] };
/** The first day of the simulated calendar (a fixed date: the record keeps days, the sweep must be the same every run). */
const FIRST_DAY = Date.UTC(2000, 0, 1);
const DAY_MS = 86_400_000;
const dayOf = (iso: string) => iso.slice(0, 10);

/** Answers a ladder's first level asks that the record holds: enough to judge it, so a clean student must rise on it. */
function asked(record: PracticeRecord, ladder: Ladder): number {
  const items = levelItems(ladder, 1);
  let n = 0;
  for (const item of items) for (const [count] of Object.values(record.items[item]?.days ?? {})) n += count;
  return n;
}

/**
 * Simulated students of every grade play the bundled pieces day after day in Wait mode (ft_1_57 rule 9): every pass's
 * answers go into a practice record as the practice screen keeps them (`PieceNoteTally`, `PieceLadderTally`, `keepAnswers`),
 * the levels on each concept ladder rise by the record (`riseLevel`, core_22 rule 14) and the rank by the passes' XP
 * (`runXp`, `levelForXp`). A clean grade that never rises on a ladder its pieces asked enough of, or a grade that ends
 * below the one under it on a ladder or in rank, is a finding. Pure and seeded.
 */
export function sweepLevels(pieces: readonly { id: string; chart: Chart }[], ladders: readonly Ladder[], options: LevelsOptions): LevelsReport {
  const findings: SweepFinding[] = [];
  const add = (piece: string, kind: SweepFinding['kind'], grades: number[], detail: string) => findings.push({ piece, mode: 'wait', kind, step: -1, bar: null, grades, detail });
  const rows: LevelsRow[] = [];
  let plays = 0;
  for (const { grade } of ABILITY_GRADES) {
    const sums: Record<string, number> = Object.fromEntries(ladders.map((l) => [l.id, 0]));
    let rankSum = 0, xpSum = 0;
    for (let r = 0; r < options.runs; r++) {
      const seeds = runSeeds('levels', 'wait', grade, r, options.seed);
      const player = r === 0 ? abilityGrade(grade) : rollPlayer(grade, seeds.player);
      // every grade's r-th student plays the same pieces on the same days: only the playing differs
      const pick = mulberry32(runSeeds('levels', 'wait', 0, r, options.seed).play);
      const press = mulberry32(seeds.play);
      let record = EMPTY_RECORD;
      const levels: Record<string, number> = Object.fromEntries(ladders.map((l) => [l.id, 0]));
      let xp = 0;
      for (let day = 0; day < options.days; day++) {
        const at = new Date(FIRST_DAY + day * DAY_MS + DAY_MS / 2).toISOString();
        for (let p = 0; p < options.perDay; p++) {
          const { chart } = pieces[Math.floor(pick() * pieces.length)]!;
          const run = playPiece(chart, player, { seed: Math.floor(press() * 2 ** 31), mode: 'wait' });
          plays++;
          const notes = new PieceNoteTally();
          const values = new PieceLadderTally(chart);
          for (const event of run.events) {
            notes.judged(event);
            values.judged(event);
          }
          record = keepAnswers(record, [...notes.take().map(noteAnswerItem), ...values.take()], at, dayOf);
          xp += runXp(chart, run.events)?.xp ?? 0;
        }
        for (const ladder of ladders) levels[ladder.id] = riseLevel(ladder, record, levels[ladder.id]!, ladders);
      }
      for (const ladder of ladders) {
        sums[ladder.id]! += levels[ladder.id]!;
        if (grade === TOP_GRADE && levels[ladder.id] === 0 && asked(record, ladder) >= 2 * 20) add(`ladder ${ladder.id}`, 'level', [grade], `the clean grade asked ${asked(record, ladder)} answers of its first level and never rose`);
      }
      rankSum += levelForXp(xp, options.ranks).level;
      xpSum += xp;
    }
    rows.push({ grade, ladders: Object.fromEntries(ladders.map((l) => [l.id, sums[l.id]! / options.runs])), rank: rankSum / options.runs, xp: xpSum / options.runs });
  }
  for (let i = 1; i < rows.length; i++) {
    const [below, above] = [rows[i - 1]!, rows[i]!];
    for (const ladder of ladders) {
      if (above.ladders[ladder.id]! < below.ladders[ladder.id]!) add(`ladder ${ladder.id}`, 'order', [below.grade, above.grade], `grade ${above.grade} ended at level ${above.ladders[ladder.id]!.toFixed(1)}, below grade ${below.grade}'s ${below.ladders[ladder.id]!.toFixed(1)}`);
    }
    if (above.rank < below.rank) add('rank', 'order', [below.grade, above.grade], `grade ${above.grade} ended at rank ${above.rank.toFixed(1)}, below grade ${below.grade}'s ${below.rank.toFixed(1)}`);
  }
  return { plays, rows, findings };
}
