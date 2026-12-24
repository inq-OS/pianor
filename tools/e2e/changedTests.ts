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
 * The start lines of the tests that `changed` lines fall in. A test ends at the first line after its start that closes at its
 * own indent; what stands outside every test (imports, shared steps, also between two tests) belongs to every test of the
 * file. A blank line outside the tests is nobody's.
 */
export function touchedTests(source: string, starts: readonly number[], changed: readonly number[]): number[] {
  const lines = source.split('\n');
  const indent = (line: string): number => line.length - line.trimStart().length;
  const tests = [...new Set(starts)].sort((a, b) => a - b).map((start) => {
    const own = indent(lines[start - 1] ?? '');
    const end = lines.findIndex((line, i) => i >= start && line.trim() !== '' && indent(line) <= own && /^\s*[})\]]/.test(line));
    // a test of one line, or one whose end is not found
    return { start, end: /\);\s*$/.test(lines[start - 1] ?? '') ? start : end < 0 ? lines.length : end + 1 };
  });
  const inside = (line: number) => tests.filter((t) => line >= t.start && line <= t.end);
  if (changed.some((line) => inside(line).length === 0 && (lines[line - 1] ?? '').trim() !== '')) return tests.map((t) => t.start);
  return tests.filter((t) => changed.some((line) => line >= t.start && line <= t.end)).map((t) => t.start);
}
