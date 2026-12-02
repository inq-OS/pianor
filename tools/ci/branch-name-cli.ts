/**
 * Checks the name of a branch (d042): the one given, else `BRANCH` (CI, the pull request's head), else the branch checked
 * out. Exits 1 with the rule when an agent's branch is misnamed. Node built-ins only, run by the pre-push hook and CI.
 */
import { execFileSync } from 'node:child_process';
import { branchNameProblem } from './branchName.ts';

const name = process.argv[2] || process.env['BRANCH'] || execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).trim();
const problem = branchNameProblem(name);
if (problem) {
  console.error(`${problem}. Rename it before the first push: git branch -m <new name>`);
  process.exit(1);
}
console.log(`branch name ok: ${name || '(detached)'}`);
