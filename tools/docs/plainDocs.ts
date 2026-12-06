import { parseFrontMatter } from './frontmatter.ts';
import { classify } from './items.ts';
import type { Issue } from './lint.ts';
import type { Repo } from './repo.ts';
import { plainMeta } from './schemas.ts';

/** Docs that are not items (architecture, testing, ...) may have front matter, but only a title. */
export function lintPlainDocs(repo: Repo): Issue[] {
  const issues: Issue[] = [];
  for (const [path, text] of repo.docs) {
    if (classify(path)) continue;
    const fm = parseFrontMatter(text);
    if (fm.kind === 'none') continue;
    if (fm.kind === 'error') {
      issues.push({ severity: 'error', file: path, line: 1, message: fm.message });
      continue;
    }
    const parsed = plainMeta.safeParse(fm.data);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      issues.push({ severity: 'error', file: path, line: 1, message: `front matter: ${issue?.path.join('.') || 'value'}: ${issue?.message ?? 'invalid'}` });
    }
  }
  return issues;
}
