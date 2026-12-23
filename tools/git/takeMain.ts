/**
 * How main is taken into a branch that was built on another branch, or that went on after its own pull request merged.
 * A pull request lands on main as one new commit (a squash), so git does not see that the branch holds that work already
 * and finds a conflict between the branch and its own older text. The way round, with no history rewritten: main up to
 * just before the squash is merged as usual, then the squash itself is recorded as merged with the branch's files left as
 * they are (`-s ours`), since all it brings is in the branch; then the rest of main is merged. Work the branch took back
 * after that pull request stays taken back.
 */

export type MainCommit = { sha: string; subject: string };

/** The number of the pull request a commit of main is the squash of, from the end of its subject. */
export const pullOf = (subject: string): number | null => {
  const m = /\(#(\d+)\)$/.exec(subject);
  return m ? Number(m[1]) : null;
};

export type Step = { merge: string; keepOurs: boolean };

/**
 * The merges to make, in order. `commits`: what main has and the branch has not, oldest first; `holds`: whether the branch
 * contains the last commit of that pull request and the commit of main is that work and nothing more. The number in a
 * subject alone is no proof: a later commit may name it too, and what that one brings would be lost without a word.
 */
export function plan(commits: readonly MainCommit[], holds: (commit: MainCommit, pull: number) => boolean, main: string): Step[] {
  const steps: Step[] = [];
  for (const commit of commits) {
    const { sha } = commit;
    const pull = pullOf(commit.subject);
    if (pull !== null && holds(commit, pull)) steps.push({ merge: `${sha}^`, keepOurs: false }, { merge: sha, keepOurs: true });
  }
  return [...steps, { merge: main, keepOurs: false }];
}
