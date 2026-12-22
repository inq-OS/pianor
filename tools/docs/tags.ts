import type { Issue } from './lint.ts';
import type { Repo } from './repo.ts';
import { deadPointers, itemsIn, oddTags } from './todo.ts';

/**
 * Work tags (d116, `docs/how-we-work.md`): in a doc a tag names the painter when the work is the
 * painter's (anything else needs no name) and, for a `TODO`, may name its release; in code a tag only points at the doc that holds it (`TODO(painter, R2) in ft_1_32`). Code spans and fenced
 * blocks in a doc are examples, not tags.
 */
const TAG = /\b(ASAP|TODO|IDEA)\(([^)]*)\)/g;
const FORM = /^(?:painter|painter, (?:R[1-5]|Later)|R[1-5]|Later)$/;
const POINTER = /^\s*(?:`\s*)?in (?:ft_[\dY]_\d{2}[a-z]?|core_\d{2}|docs\/)/;
const CODE = /^(?:src|tools|tests)\/.*\.(?:ts|js|mjs|py)$/;

export function lintTags(repo: Repo): Issue[] {
  const issues: Issue[] = [];
  for (const [file, text] of repo.docs) {
    let fenced = false;
    text.split('\n').forEach((line, i) => {
      if (line.trimStart().startsWith('```')) fenced = !fenced;
      if (fenced) return;
      for (const m of line.replace(/`[^`]*`/g, ' ').matchAll(TAG)) {
        if (!FORM.test(m[2] as string)) issues.push({ severity: 'error', file, line: i + 1, message: `${m[0]}: a tag is ${m[1]}, ${m[1]}(R1 to R5 or Later) or ${m[1]}(painter[, release]) (d116)` });
      }
    });
  }
  for (const [file, text] of repo.sources) {
    if (!CODE.test(file) || file.startsWith('tools/docs/')) continue;
    text.split('\n').forEach((line, i) => {
      for (const m of line.matchAll(TAG)) {
        const after = line.slice((m.index ?? 0) + m[0].length);
        if (!POINTER.test(after)) issues.push({ severity: 'error', file, line: i + 1, message: `${m[0]}: a tag in code only points at its doc ("${m[0]} in ft_X_YY"); write the tag there (d116)` });
      }
    });
  }
  for (const [file, text] of repo.docs) {
    for (const line of oddTags(text)) issues.push({ severity: 'error', file, line, message: 'a tag here is never counted: write it with a colon after it and outside a code span, `TODO(R2)` as TODO(R2): (d116)' });
  }
  const items = [...repo.docs].flatMap(([file, text]) => itemsIn(file, text));
  const code = new Map([...repo.sources].filter(([file]) => CODE.test(file)));
  for (const { file, line, id } of deadPointers(code, items)) issues.push({ severity: 'error', file, line, message: `points at a tag in ${id}, whose file holds none: delete the pointer, or write the tag there (d116)` });
  return issues;
}
