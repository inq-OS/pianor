/**
 * The change report (ft_1_57 testing tool 7, AC19): how the auto-player's grades fare on a branch beside its base, each
 * grade's accuracy, finished share and XP a run in Wait and Tempo mode, so a change in how the game judges or pays shows in
 * the pull request even when no check fails. Read from two `autoplay-sweep-cli.ts --json` files of the same sweep.
 */
export interface GradeRow {
  mode: string;
  grade: number;
  accuracy: number;
  completed: number;
  xp: number;
}

export interface SweepSummary {
  runs: number;
  findings: number;
  grades: GradeRow[];
}

/** A change worth a reader's eye: accuracy or finished share by half a point or more, XP by 2% or more. */
export const NOTABLE = { points: 0.005, xpShare: 0.02 };
/** Room for floating point at the thresholds' edge. */
const EPSILON = 1e-9;

/** The report as Markdown: one row a mode and grade, base then branch, the notable changes marked. */
export function gradeChange(base: SweepSummary | null, head: SweepSummary): string {
  const lines = ['## Auto-player grades on this branch', ''];
  if (!base) {
    lines.push('The base gave no grades to compare (its sweep has no `--json` yet, or it failed): the branch alone.', '');
  }
  const key = (r: GradeRow) => `${r.mode}:${r.grade}`;
  const before = new Map((base?.grades ?? []).map((r) => [key(r), r]));
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const cell = (now: number, was: number | undefined, show: (x: number) => string, notable: boolean) =>
    was === undefined ? show(now) : now === was ? show(now) : `${show(was)} → ${show(now)}${notable ? ' ⚠' : ''}`;
  let marked = 0;
  lines.push('| mode | grade | accuracy | finished | XP a run |', '| --- | --- | --- | --- | --- |');
  for (const row of [...head.grades].sort((a, b) => a.mode.localeCompare(b.mode) || a.grade - b.grade)) {
    const was = before.get(key(row));
    const acc = was !== undefined && Math.abs(row.accuracy - was.accuracy) >= NOTABLE.points - EPSILON;
    const done = was !== undefined && Math.abs(row.completed - was.completed) >= NOTABLE.points - EPSILON;
    const xp = was !== undefined && Math.abs(row.xp - was.xp) >= NOTABLE.xpShare * Math.max(was.xp, 1) - EPSILON;
    marked += [acc, done, xp].filter(Boolean).length;
    lines.push(`| ${row.mode} | ${row.grade} | ${cell(row.accuracy, was?.accuracy, pct, acc)} | ${cell(row.completed, was?.completed, pct, done)} | ${cell(row.xp, was?.xp, (x) => x.toFixed(1), xp)} |`);
  }
  // a grade the base had and the branch has not is a change of its own
  const now = new Set(head.grades.map(key));
  const gone = [...before.keys()].filter((k) => !now.has(k));
  if (gone.length > 0) marked += gone.length;
  lines.push('', ...(gone.length > 0 ? [`On the base but not on this branch: ${gone.join(', ')} ⚠`, ''] : []));
  if (base) lines.push(marked === 0 ? 'No notable change: the game judges and pays the grades as on the base.' : `${marked} notable ${marked === 1 ? 'change' : 'changes'} (⚠): accuracy or finished share by half a point or more, XP by 2% or more. Say in the pull request whether the change is meant.`);
  lines.push(`Runs: ${head.runs}${base ? ` (base ${base.runs})` : ''}; findings: ${head.findings}${base ? ` (base ${base.findings})` : ''}.`, '');
  return lines.join('\n');
}
