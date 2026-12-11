import { sliceChart, type Chart } from '../chart';
import { humanRuns } from './human';
import { sweep, type SweepFinding, type SweepMode, type SweepOptions } from './sweep';
import { timingTruth } from './timingTruth';

/**
 * The smallest repro of a check finding (ft_1_57 testing tool 3, AC16): the shortest A to B section around the finding's
 * bar that still gives a finding of the same kind in the same mode, on as few runs as will do, printed as a unit test that
 * fails until the cause is fixed. The fix then starts from a failing test with no one cutting the piece down by hand.
 */
export interface Repro {
  /** The chart's name in the check: the seeds depend on it, so the test keeps it. */
  id: string;
  chart: Chart;
  /** The section's bars, 1-based and inclusive, in the chart the finding came from; null for the whole chart. */
  bars: [number, number] | null;
  runs: number;
  seed: number;
  /** The finding as the repro gives it. */
  finding: SweepFinding;
  /** What the original finding said, for the test's name. */
  original: SweepFinding;
}

/** How far around the finding's bar the cut looks: one bar, two, three, four, then the whole chart. */
const WIDTHS = [1, 2, 3, 4];

/** The findings of `kind`'s own check on one chart, in one mode. */
function findingsOf(kind: SweepFinding['kind'], id: string, chart: Chart, mode: SweepMode, runs: number, options: SweepOptions): SweepFinding[] {
  if (kind === 'human') return humanRuns(id, chart).filter((f) => f.mode === mode);
  if (kind === 'timing') return timingTruth(id, chart).filter((f) => f.mode === mode);
  // a section's grades' order over all pieces is about too few notes to tell: only its own places count
  return sweep([{ id, chart }], { ...options, runs, modes: [mode], order: false }).findings.filter((f) => f.piece !== '*');
}

/**
 * The smallest section of `chart` around `finding` that still gives its kind in its mode, or null when the finding is about
 * no one place (over all pieces, as the grades' order) or does not come back on the chart at all.
 */
export function smallestRepro(finding: SweepFinding, chart: Chart, options: SweepOptions): Repro | null {
  if (finding.piece === '*' || finding.kind === 'order' || finding.kind === 'xp' || finding.kind === 'level') return null;
  const id = finding.piece;
  const same = (found: readonly SweepFinding[]) => found.find((f) => f.kind === finding.kind);
  const at = finding.bar === null ? null : finding.bar - 1;
  for (const width of at === null ? [] : WIDTHS) {
    for (let first = Math.max(0, at! - width + 1); first <= at! && first + width - 1 < chart.bars.length; first++) {
      const last = first + width - 1;
      let section: Chart;
      try {
        section = sliceChart(chart, first, last);
      } catch {
        continue;
      }
      const repro = fewestRuns(finding, id, section, options, same);
      if (repro) return { id, chart: section, bars: [first + 1, last + 1], ...repro, original: finding };
    }
  }
  const whole = fewestRuns(finding, id, chart, options, same);
  return whole ? { id, chart, bars: null, ...whole, original: finding } : null;
}

function fewestRuns(finding: SweepFinding, id: string, chart: Chart, options: SweepOptions, same: (found: readonly SweepFinding[]) => SweepFinding | undefined): { runs: number; seed: number; finding: SweepFinding } | null {
  // the human and timing checks have no runs of their own: one call is the whole check
  const tries = finding.kind === 'human' || finding.kind === 'timing' ? [1] : [...new Set([1, options.runs])];
  for (const runs of tries) {
    const found = same(findingsOf(finding.kind, id, chart, finding.mode, runs, options));
    if (found) return { runs, seed: options.seed, finding: found };
  }
  return null;
}

/** The repro as a Vitest file for `src/core/autoplay/`: it fails while the finding stands, and passes once it is fixed. */
export function reproTest(repro: Repro): string {
  const where = repro.bars ? `bars ${repro.bars[0]}-${repro.bars[1]}` : 'whole';
  const name = `${repro.original.kind} in ${repro.id} ${where} (${repro.finding.mode}): ${repro.original.detail}`.replace(/'/g, "\\'");
  const call = repro.finding.kind === 'human'
    ? `humanRuns(${JSON.stringify(repro.id)}, chart).filter((f) => f.mode === '${repro.finding.mode}')`
    : repro.finding.kind === 'timing'
      ? `timingTruth(${JSON.stringify(repro.id)}, chart).filter((f) => f.mode === '${repro.finding.mode}')`
      : `sweep([{ id: ${JSON.stringify(repro.id)}, chart }], { runs: ${repro.runs}, seed: ${repro.seed}, modes: ['${repro.finding.mode}'], order: false }).findings.filter((f) => f.piece !== '*')`;
  const runner = repro.finding.kind === 'human' ? "import { humanRuns } from './human';" : repro.finding.kind === 'timing' ? "import { timingTruth } from './timingTruth';" : "import { sweep } from './sweep';";
  return [
    "import { describe, expect, it } from 'vitest';",
    "import { chartSchema } from '../chart';",
    runner,
    '',
    '// Made by the auto-player check (`--check`): the smallest section that still shows the finding. Name it for the behaviour once the cause is known.',
    `const chart = chartSchema.parse(${JSON.stringify(repro.chart)});`,
    '',
    "describe('auto-player check repro', () => {",
    `  it('${name}', () => {`,
    `    expect(${call}).toEqual([]);`,
    '  });',
    '});',
    '',
  ].join('\n');
}
