/** Which browser tests a branch wrote or changed, so that they are played several times before anyone else meets them. Pure. */

/** The changed lines of each file in a `git diff -U0`, counted in the new file. A place where lines only went away counts as the line there. */
export function changedLines(diff: string): Map<string, number[]> {
  const files = new Map<string, number[]>();
  let lines: number[] | undefined;
  for (const line of diff.split('\n')) {
    const file = /^\+\+\+ b\/(.+?)\t?$/.exec(line)?.[1];
    if (file !== undefined) files.set(file, (lines = []));
    else if (line.startsWith('+++ ')) lines = undefined; // the file is gone
    const hunk = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (hunk && lines) {
      const from = Number(hunk[1]);
      for (let i = 0; i < Math.max(1, Number(hunk[2] ?? 1)); i++) lines.push(from + i);
    }
  }
  return files;
}

/**
 * The start lines of the tests that `changed` lines fall in. A test reaches from its own line to the next test; what stands
 * before the first one (imports, shared steps) belongs to every test of the file.
 */
export function touchedTests(starts: readonly number[], changed: readonly number[]): number[] {
  const sorted = [...new Set(starts)].sort((a, b) => a - b);
  if (changed.some((line) => sorted.length > 0 && line < sorted[0]!)) return sorted;
  return sorted.filter((start, i) => changed.some((line) => line >= start && line < (sorted[i + 1] ?? Infinity)));
}
