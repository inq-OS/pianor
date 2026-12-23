import { writeFileSync } from 'node:fs';
import { cleanFilesAt } from './cleanFiles.ts';
import { reportCriteria } from './criteria.ts';
import { expandAll, readItems } from './generate.ts';
import { lintDocs } from './lint.ts';
import { brokenPatterns, missingWordList, PERSONAL_WORDS, personalWords } from './privacy.ts';
import { loadRepo } from './repo.ts';

/** The code the kept results depend on. */
const RULE_FILES = ['privacy', 'oldWords', 'cleanFiles'].map((f) => `tools/docs/${f}.ts`);

const [command] = process.argv.slice(2);
const root = process.cwd();
const repo = loadRepo(root);

if (command === 'index') {
  const { changed, errors } = expandAll(repo);
  for (const e of errors) console.error(e);
  for (const [path, text] of changed) {
    writeFileSync(`${root}/${path}`, text);
    console.log(`updated ${path}`);
  }
  if (changed.size === 0) console.log('docs are up to date');
  process.exit(errors.length > 0 ? 1 : 0);
}

if (command === 'check') {
  // The private list is required in the privacy workflow (.github/workflows/privacy.yml, tools/docs/privacy-ci.ts); here its absence is a warning.
  const words = personalWords(repo.read(PERSONAL_WORDS));
  const listIssues = [missingWordList(repo, words, false), brokenPatterns(words)].filter((i) => i !== undefined);
  // CI reads every file; on a machine the line-by-line rules skip the files they already found clean
  const store = process.env.CI ? undefined : cleanFilesAt(`${root}/node_modules/.cache/docs-check.json`, [...words, ...RULE_FILES.map((f) => repo.read(f) ?? '')]);
  const issues = [...listIssues, ...(await lintDocs(repo, store))];
  store?.save();
  for (const i of issues) console.error(`${i.severity === 'error' ? 'error' : 'warning'}: ${i.file}${i.line ? `:${i.line}` : ''}: ${i.message}`);
  const errors = issues.filter((i) => i.severity === 'error').length;
  console.log(errors === 0 ? 'docs check passed' : `docs check failed: ${errors} error(s)`);
  process.exit(errors > 0 ? 1 : 0);
}

if (command === 'criteria') {
  console.log(reportCriteria(repo, readItems(repo)));
  process.exit(0);
}

console.error('usage: docs <index | check | criteria> (touched: tools/docs/touched-cli.ts)');
process.exit(2);
