import type { Chart } from '../chart';
import { cleanLap, rampAfterLap, type TempoRamp } from '../transport';
import { ABILITY_GRADES, abilityGrade, rollPlayer, TOP_GRADE, type AbilityGrade } from './grades';
import { playPiece } from './run';
import { runSeeds, type SweepFinding, type SweepMode } from './sweep';

/** The ramp the laps sweep climbs: from `LAPS_START_PERCENT`, 10% up after each clean lap, to the written tempo. */
export const LAPS_RAMP: TempoRamp = { step: 10, stepUnit: 'percent', every: 1, onlyClean: true, target: 100, targetUnit: 'percent' };
export const LAPS_START_PERCENT = 60;
/** The ramp is in percent, so it needs no beats a minute to turn bpm into percent. */
const NO_BPM = 0;

export interface LapsOptions {
  /** Players per section, grade and mode: the first plays the grade's own numbers, the rest players the dice draws. */
  runs: number;
  seed: number;
  /** Laps each player plays of a section. */
  laps: number;
  modes?: readonly SweepMode[];
}

/** The laps sweep for one grade in one mode: the share of clean laps and the tempo the ramp reached, means over its players. */
export interface LapsRow {
  mode: SweepMode;
  grade: number;
  clean: number;
  percent: number;
}

export interface LapsReport {
  /** Laps played over all sections, grades, modes and players. */
  laps: number;
  rows: LapsRow[];
  findings: SweepFinding[];
}

/**
 * A looped A to B section played lap after lap (ft_1_57 rule 9, core_03.AC5): each lap is a new run at the tempo the section's
 * ramp gives it, and a clean lap (`cleanLap`) steps the ramp up. A lap that never ends (a stall), a clean grade's lap that is
 * not clean, a clean grade that does not reach the ramp's target, or a grade whose ramp does not climb above the one below
 * over all, is a finding. Pure and seeded.
 */
export function sweepLaps(sections: readonly { id: string; chart: Chart }[], options: LapsOptions): LapsReport {
  const modes = options.modes ?? (['wait', 'tempo'] as const);
  const findings: SweepFinding[] = [];
  const add = (piece: string, mode: SweepMode, kind: SweepFinding['kind'], grades: number[], detail: string) => findings.push({ piece, mode, kind, step: -1, bar: null, grades, detail });
  const rows: LapsRow[] = [];
  let laps = 0;
  const target = Math.min(LAPS_RAMP.target, 100);
  // the clean grade climbs one step a lap: it reaches the target once it has had enough laps for it
  const reachable = options.laps > Math.ceil((target - LAPS_START_PERCENT) / LAPS_RAMP.step);
  for (const mode of modes) {
    for (const { grade } of ABILITY_GRADES) {
      let clean = 0, played = 0, reached = 0, players = 0;
      for (const { id, chart } of sections) {
        for (let r = 0; r < options.runs; r++) {
          const seeds = runSeeds(`laps:${id}`, mode, grade, r, options.seed);
          const player = r === 0 ? abilityGrade(grade) : rollPlayer(grade, seeds.player);
          const loop = loopSection(chart, player, mode, seeds.play, options.laps);
          laps += loop.played;
          played += loop.played;
          clean += loop.clean;
          if (loop.stalled) add(id, mode, 'stall', [grade], loop.stalled);
          if (grade === TOP_GRADE) loop.unclean.forEach((detail) => add(id, mode, 'fault', [grade], detail));
          const percent = loop.percent;
          players++;
          reached += percent;
          if (grade === TOP_GRADE && reachable && percent < target) add(id, mode, 'fault', [grade], `the clean grade's ramp ended at ${percent}%, not ${target}%`);
        }
      }
      rows.push({ mode, grade, clean: played === 0 ? 0 : clean / played, percent: players === 0 ? 0 : reached / players });
    }
  }
  // a worker of the check may get no section at all: no grade played, so there is no order to hold
  for (const mode of sections.length > 0 ? modes : []) {
    const own = rows.filter((r) => r.mode === mode);
    for (let i = 1; i < own.length; i++) {
      const [below, above] = [own[i - 1]!, own[i]!];
      if (!(above.percent > below.percent) && below.percent < target) add('sections *', mode, 'order', [below.grade, above.grade], `grade ${above.grade}'s ramp reached ${above.percent.toFixed(1)}%, not above grade ${below.grade}'s ${below.percent.toFixed(1)}%`);
    }
  }
  return { laps, rows, findings };
}

/** One player loops one section up to `laps` laps on the ramp: the laps played and clean, the tempo reached, and what went wrong. */
function loopSection(chart: Chart, player: AbilityGrade, mode: SweepMode, seed: number, laps: number) {
  let percent = LAPS_START_PERCENT;
  let counted = 0;
  let clean = 0;
  let played = 0;
  let stalled: string | null = null;
  const unclean: string[] = [];
  for (let lap = 0; lap < laps; lap++) {
    const run = playPiece(chart, player, { seed: seed + lap, mode, tempoPercent: percent });
    played++;
    const done = run.events.find((e) => e.type === 'PieceCompleted');
    if (!run.completed || done?.type !== 'PieceCompleted') {
      stalled = `lap ${lap + 1} at ${percent}%, seed ${seed + lap}: the lap never ended`;
      break;
    }
    const isClean = cleanLap(done.result);
    if (isClean) clean++;
    else unclean.push(`lap ${lap + 1} at ${percent}%: the clean grade's lap was not clean (accuracy ${done.result.accuracy.toFixed(2)}, timing ${done.result.timing?.score ?? '-'})`);
    ({ percent, laps: counted } = rampAfterLap(LAPS_RAMP, NO_BPM, percent, counted, isClean));
  }
  return { played, clean, percent, stalled, unclean };
}
