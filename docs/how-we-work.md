# How we work (d153)

The measure of all work is what the student plays, not what the process produces (AX-0). Pianor is built by one Claude project, which does everything: engine, core rules, content, a plain first version of every screen, tests, tools, CI, docs and direction. A separate painter project is called in for artwork only ([painter-project.md](architect/painter-project.md)); it repaints how a screen looks, never what it does, and nothing waits on it.

## The barrel

1. **Raise the shortest stave:** every area of the game is kept at a similar level, and the next work is the area that lags most in play, picked with the maintainer when they feel it, not a fixed weekly goal. `npm run features` prints the levels; what holds each area back is at the top of [roadmap.md](architect/roadmap.md). When the maintainer pivots to another area, the work follows; nothing queued is pushed as the current focus.
2. **Playtest notes show which stave is short:** three lines, what worked, what bored, what broke, kept in the gitignored `private/playtests/` (never committed).
3. **Process is added only when it hurts:** a step, doc, routine or label only after the same thing broke twice, and then as a test or a script when it can be. A line about how work is done stays only if the painter must know it or it changes what is built or checked. Once a day a sweep runs: one rotating focus (smells and dead content, cost, ergonomics of what was built since), small fixes merged on green CI, game questions to the maintainer; what nobody read or used is deleted, git keeps it. Once a week a fault hunt takes one engine area and looks for wrong results that pass every test ([fault-hunt skill](../.claude/skills/fault-hunt/SKILL.md)). Every sweep, whatever its focus, also tends the project's memory outside the repo: its index holds standing rules only and stays under about 8 KB, feature status sits in the status note, each note stays under about 4 KB, and stale or overlapping notes are merged or pruned (a few of the largest each day).

## Work tags

GitHub issues are for people: the maintainer files bugs, features and change requests there, and the plan for one goes into the docs, never into issue comments; its pull request says `Closes #N`. An agent opens an issue only when told, or for a bug whose fix is not trivial and cannot be done in the work at hand ([file-issue skill](../.claude/skills/file-issue/SKILL.md)). Everything else lives **once**, as a tag in the doc the work belongs to (d116):

```
TAG[(<release>)]: <what to do, in one or two sentences>. <why, or a link>
TAG(painter[, <release>]): the same, for how a screen looks
```

| Tag | Meaning | Taken |
|---|---|---|
| `ASAP` | Breaks something now (main is red, the student is stuck, a wrong rule spreads) | Before anything else, issues included |
| `TODO` | Planned work: a slice of a feature, a bug, a chore, a follow-up | In release order, after the issues of the same release |
| `NEEDS-HUMAN` | Waits on the maintainer: the real EZ-220, a verdict on a picture, a product answer the axioms do not settle | Never by an agent |
| `IDEA` | Not planned; worth keeping | Only once it is turned into a `TODO` |

- `<release>` is `R1` to `R5` or `Later`, the same as the issue milestones ([roadmap.md](architect/roadmap.md)); left out, the item takes the release of the doc it sits in. A part of a feature is named by its feature id and slice.
- Two more tags: `KERI-TODO` (a fact about Keri only the maintainer can tell; never invent it) and `AX-3 provisional:` (marks a choice made under AX-3 in the text, for the maintainer's review; [axioms.md](axioms.md)). It gets a `TODO` only when there is work to do beyond looking at it again; `docs:check` refuses a `TODO` that only says to confirm or review.
- **Where:** a feature's work in its file in `docs/features/` under `## TODO`; a bug or chore in its area's doc (`docs/architecture.md`, `docs/testing.md`, `docs/art-direction.md`, ...); anything else in the closest doc or [roadmap.md](architect/roadmap.md); plans across features in `docs/architect/`, the painter's own notes in `projects/painter/`. A code comment only points at the doc (`TODO(painter, R2) in ft_1_32`).
- **Waiting:** a tag that cannot be done yet says what frees it, after the words "waits on", and `docs:check` fails in the pull request that frees it, so the work is picked up there or the tag says what it still waits on. Three forms: a criterion (`waits on ft_1_07.AC11`, free once a test names it), the words of another open tag (`waits on ft_1_32 "a song taught in levels"`, free once that tag is gone), or a person's part (`waits on the maintainer's word`, the home trial, the real keyboard).
- **Done:** the pull request that does the work deletes the tag line and updates the feature's `status`, `completeness` and criteria; never a struck-through line or a "done" note. `docs:check` fails on a code comment that points at a feature whose file holds no `TODO` or `IDEA` any more.

```
- TODO(R2): the following clock's waits kept per bar in the practice log.
- NEEDS-HUMAN: does a key lit with channel volume 0 stay silent on the EZ-220? Spike button: `npm run spike`.
```

### Finding work

At the start of a session: the area the maintainer is raising now (the barrel), its `ASAP` tags, the maintainer's open issues, then the `TODO` tags in release order.

```
npm run todo                                  # how many of each, and what came and went in a week
npm run todo -- --list --kind ASAP            # what is burning
npm run todo -- --list --release R2 --in ft_1_32   # one release, one doc (each option narrows)
npm run todo -- --list --painter              # the painter's work
npm run todo -- --waiting                     # tags that name a feature they wait on, with how far it is built
npm run todo -- --oldest 10 --kind TODO       # the ones that have stood longest
```

What waits on the maintainer on one page: `npm run human:board` writes `test-logs/board/human.html`, published with its sounds to the same private Artifact whenever a step or a tag changes. First comes the sitting at the keyboard ([hardware-test-checklist.md](hardware-test-checklist.md)), top to bottom, a press or a word for each answer; then sounds to hear; then the Estonian lines ([estonian-to-read.md](estonian-to-read.md)), corrected in place; then every `NEEDS-HUMAN` tag none of those asks about. The page keeps the answers in its own database (`answers/<step>`, `lines/<key>`). A new check for a person at the keyboard gets its tag and a step in the sitting, unless a simulated keyboard can tell. The board is only a view: an answer counts once a pull request has written it into the docs, and taken its step and tag out.

## Merging

A pull request merges once its checks pass; none waits for the maintainer's approval (d166), and the thread that opened it sets `gh pr merge --auto --merge` at creation, package files included. Never a squash (d042). Main is read with `git log --first-parent` (one line a pull request) and searched for a fault with `git bisect start --first-parent`; a merged pull request is undone with `git revert -m 1 <its merge commit>`, and to land it again that revert is reverted first, since git counts the work as merged. The only labels that do something are `ci:e2e` and `ci:visual`, which ask CI for the end-to-end tests of the affected areas or the screenshot tests, and make the merge wait for them (put the label on when the pull request opens). Failed ones get a second try by themselves; the label comes off only when the failure is not the change's own (red on `main` too), and the pull request says so.

- **Docs only** (`docs/`, `projects/`; no code, content, `.github/`, `.claude/`, `CLAUDE.md` or package files): once `npm run docs:check` passes; the maintainer is told in one line.
- **Code:** one fresh `reviewer` agent (`.claude/agents/reviewer.md`) runs on the head and what it finds is fixed; a head that only fixes findings gets a second run (`effort: "low"` on the call, the prompt says "second run" with the findings and the head they were on) that reads only the diff since (about a quarter of the first run's cost), any other new head a full one; it merges once the last run says `VERDICT: APPROVE`, CI is green on that head and no review thread is open.
- **Save changes** (`[save]` in the title, the `save-format-bump` skill): as code, and with the `ci:e2e` label from the start, which stays on: auto-merge then waits for the end-to-end tests.
- **Pictures** (a painter pull request): once CI is green and the art review has run (`art-review` skill); the maintainer's taste comes back as a later pull request, not as a gate.
- **Sensitive paths** (`.github/`, `.claude/`, `CLAUDE.md`, `package.json`, `package-lock.json`, `.npmrc`): as code; the maintainer is told in one line what changed.

## TODO

- TODO(R2): take `npm run main:take` and `tools/git/` out again (the update workflow then merges plainly) once no open branch was built on a squashed pull request.
- TODO(R2): after the `researcher` agent's first real job (d364), check its table against what the job then found, and tighten its steps if it missed a source.
