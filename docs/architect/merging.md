# Merge rules

No routing labels (d198), no triage, no release labels. The architect takes the maintainer's issues directly; milestones R1 to R5 and `Later pool` stay as the maintainer sets them ([roadmap.md](roadmap.md)). The only labels that do something are `ci:e2e` and `ci:visual`: they ask CI to run the end-to-end tests of the affected areas or the screenshot tests on the pull request.

## Merging

Every thread approves and merges its own pull requests by the rules below; no pull request waits for the maintainer's approval (d166).

Waiting on the maintainer: the `NEEDS-HUMAN` tags (`git grep -n "NEEDS-HUMAN" -- docs projects`) and the questions a thread puts in its reply.

- **Docs only** (`docs/`, `projects/`; no code, content, `.github/`, `.claude/`, `CLAUDE.md` or package files): the agent driving it merges once `npm run docs:check` passes, and tells the maintainer in one line.
- **Code:** every code pull request gets a second reader: the thread starts one fresh `reviewer` agent (`.claude/agents/reviewer.md`) on its head and fixes what it finds (a new head gets a new run). It merges once the last run says `VERDICT: APPROVE`, CI is green on that head and no review thread is open.
- **Save changes** (`[save]` in the title, the `save-format-bump` skill): a student's saved progress is at stake, so it merges only after a fresh `reviewer` run says `VERDICT: APPROVE` and CI is green with the end-to-end tests (`ci:e2e`); then the thread merges it.
- **Pictures** (a painter pull request): the thread merges once CI is green and the art review has run (`art-review` skill); the maintainer's taste comes back as a later pull request, not as a gate.
- **Sensitive paths** (`.github/`, `.claude/`, `CLAUDE.md`, `package.json`, `package-lock.json`, `.npmrc`): the thread merges once a fresh `reviewer` run says `VERDICT: APPROVE` and CI is green, and tells the maintainer in one line what changed.
