# Painter

Paints Pianor's screens in the agreed manner and keeps the look one: the art direction, the painting code and the pictures. **In use.** Instructions: [docs/architect/painter-project.md](../../docs/architect/painter-project.md). Handbook: [docs/art-direction.md](../../docs/art-direction.md).

Has no routine. Work comes from the maintainer in the project's chat and from work tags in the docs (d116, [todo-tags.md](../../docs/automation/todo-tags.md)). At the start of every session, in this order: `ASAP(painter)` tags, `TODO(painter)` tags by release:

```
git grep -n -E "\b(ASAP|TODO)\(painter" -- docs projects
```

The painter opens no GitHub issue for its own follow-ups or findings: each is one tag line in the doc it belongs to (a feature's file, `docs/art-direction.md`, or its own `notes/`). An issue only when the maintainer says to file one, or for a bug whose fix is not trivial and cannot be done on the way. Plans go in the feature file, never in an issue comment; the pull request that does a tag deletes its line.

## What to know

- **The artist's notes** ([artists-notes/](artists-notes/README.md)): the house recipe for each thing that turns up in more than one picture (stones as the docks paint them, grass and bushes as the knoll does, light as the docks do it at Woodtick's strength), each with its model scene, its code and its atlas words. Read the note before painting the thing (the `artists-notes` skill). Any reference picture is found by a word (`stones`, `plants`, `woodtick`, `library`): [vocabulary/atlas-words.md](vocabulary/atlas-words.md).
- **Pictures the maintainer drops** go through the `study-a-picture` skill (proposed, in a pull request): fingerprinted against the local catalogue (`private/painter/references/`, d223), studied, tied to Keri's places on a development-only 25 m grid, and written down in words in [vocabulary/](vocabulary/README.md). Pictures themselves never enter git.
- A change to how a screen looks is the painter's; a change to what a screen does, to `src/core/` or to a saved format is not. A wish across that line goes as a `TODO(architect)` or `TODO(painter)` tag in the feature file (d222).

## Screenshots of a scene

Run the dev server on a fixed port (`npx vite --port 5181 --strictPort`), wait until the piano samples have loaded, then start a scene by its key with its data (as the end-to-end helpers in `tests/e2e/helpers.ts` do) and take the screenshot.
