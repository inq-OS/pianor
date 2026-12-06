import { describe, expect, it } from 'vitest';
import { branchNameProblem } from './branchName.ts';

describe('the name of a branch an agent makes (d042)', () => {
  it('takes claude/<domain>/<role>/<feature code>-<topic>, the feature code left out when none applies', () => {
    for (const name of [
      'claude/piece-maker/painter/ft_1_32-staff-colors',
      'claude/home-port/architect/ft_Y_18-signed-requests',
      'claude/ci/architect/vulnerability-scan',
      'claude/practice/architect/core_01-follow-clock',
      'claude/release/architect/pack-0-1b',
    ]) expect(branchNameProblem(name), name).toBeNull();
  });

  it('refuses a name fewer than three levels below claude/, so no branch is ever also a folder', () => {
    for (const name of ['claude/project-thread-ypqclf', 'claude/piece-maker', 'claude/ci/architect', 'claude/ci/architect/']) {
      expect(branchNameProblem(name), name).toMatch(/claude\/<domain>\/<role>\//);
    }
  });

  it('refuses a level that is not readable lowercase words in kebab-case, or a level too many', () => {
    for (const name of ['claude/CI/architect/scan', 'claude/ci/architect/vulnerability_scan', 'claude/ci/architect/scan/more', 'claude/ci//scan', 'claude/ci/architect/-scan']) {
      expect(branchNameProblem(name), name).not.toBeNull();
    }
  });

  it('judges only the branches of agents, so the maintainer and the dependency bot name theirs freely', () => {
    for (const name of ['main', 'dependabot/npm_and_yarn/dev-tools-291cfe9185', 'feature/anything', 'fix-x']) expect(branchNameProblem(name), name).toBeNull();
  });
});
