# Architecture and interfaces review

A review of module boundaries, encapsulation and interfaces across `src/`: which layer imports which,
where state hides in module globals, and where an interface is missing or bypassed. It follows the whole-codebase sweep
in [maintenance.md](maintenance.md) and does not repeat its findings; scene layout and test-only changes
were left to other work.

## In one paragraph

The layering is sound and mostly enforced. Counting every relative import between the top folders of `src/` (tests left
out), dependencies run one way: the composition root (`src/main.ts`, `src/compose.ts`, `src/profileSetup.ts`) builds
everything; `dev` builds on `game`, `io` and `core`; `game` uses `core` (91 imports) and only the interface files of `io`
(5); `io` uses `core` (15) and nothing above it; `core` imports nothing outside itself but zod and content JSON; `spike`
uses one `io` file. The gaps were in what the lint rules did not say and in two places where state or an implementation
slipped past an interface. In C/C++ terms: the HAL is clean, but two drivers were reached by a direct call instead of
through the function table, and one module kept a private copy of a peripheral's state that callers had to refresh by hand.

## Layer map

| From \ to | core | io | game | dev | root (`src/*.ts`) |
|---|---|---|---|---|---|
| **core** | | 0 | 0 | 0 | 0 |
| **io** | 15 | | 0 | 0 | 0 |
| **game** | 91 | 5 (interfaces) | | 0 | 3 (`appConfig`) |
| **dev** | 12 | 12 | 7 | | 3 |
| **root** | 3 | 6 | 18 | 6 | |

`game` also imports `src/core/piece/check.ts` (in `game/editor/OwnPieces.ts`), which is the documented seam in
`eslint.config.js`: the piece compiler and linter are pure so the browser can reuse them.

## Proposals

Larger than a maintenance fix, or touching a seam; each names its issue when one was filed.

1. **Barrels used half the time.** Four core folders have an `index.ts` (`chart`, `judge`, `progression`,
   `transport`), the others do not, and code outside core imports `core/judge/types` and `core/judge/playSettings`
   directly although the barrel exports them. `core/chart/tempoLabel.ts` is
   not in its barrel at all. Pick one rule: either every core folder has a barrel and outside code imports only that
   (a lint pattern `**/core/*/*` for `src/game` and `src/io` enforces it), or barrels go. The first gives each core
   module a declared public interface, which is the encapsulation the rest of the design assumes. A design choice,
   and mechanical once chosen, with items 2 and 3.
   **Decided:** barrels go. A core module's interface is its file's exports, kept small by knip's unused-export check and the lint boundaries; the `index.ts` files are removed and their importers import the file. Writing and enforcing some forty barrels would rewrite about 900 imports for no change in behaviour (AX-3: the simplest version). TODO(R3): remove the ten barrels under `src/core/` (autoplay, chart, concepts, difficulty, judge, phrases, progression, templates, transport, variation).
2. **Application services outside the coverage gate.** `game/profile/ProfileService.ts` (300 lines) and
   `game/editor/OwnPieces.ts` import no Phaser and no DOM: they are the application layer between the scenes and core
   (saves, unlocks, own-piece compile and storage). Living in `src/game` puts them outside the 90% gate on `src/core`
   and lets them import anything a scene may. A src/app folder (pure TypeScript plus io interfaces, with its own lint
   boundary and a coverage report) would state what they are. `OwnPieces` would then import the piece checker through
   the same seam as today.
   **Decided:** yes. TODO(R3): an app folder under `src/` with its own lint boundary (no Phaser, no DOM; `core` and `io` interfaces only) under the coverage gate, holding `ProfileService`, `OwnPieces` and the practice session classes that import no Phaser.
3. **`tools/piece` is a library the browser ships.** The game's editor and the preview page import
   `src/core/piece/check.ts` and its dependencies, so "tools" holds runtime code. The lint seam keeps those files free of
   Node APIs, which works; moving them to src/core/piece (or a src/content package) would make the folder name
   match its role and put them under the core coverage gate. This touches `docs/futureproofing.md`, so it is a
   design question.

## How this was checked

An import scan of every non-test `.ts` file under `src/` (relative imports resolved to their top folder), a search for
module-level `let` and `var` (four: `content.ts`, `profileSetup.ts`'s store choice, a texture counter in
`PixelObjects.ts`, the spike page's render flag; only the first was state a caller had to keep in step), and a lint run
with temporary files that broke each new boundary rule to confirm it fires.
