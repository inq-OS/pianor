---
id: "ft_0_11"
title: "Piece preview and first content"
scope: "Preview tool, approval workflow, menu paging, first pieces"
effort: "done"
status: "done; review and approval open (Human)"
completeness: 100
---
# ft_0_11: Piece preview tool and first content

Index: [FEATURES.md](FEATURES.md). Here a person looks at, hears and approves the pieces; the other way to approval is a reviewer agent's (d262).

## Rules

- `npm run piece:preview` is a page that loads an ABC file, shows lint output, renders the staff with the game's renderer, plays audio and allows play-along (`docs/authoring/au09-preview-tool.md`). It is built on the compile result (text in; chart, meta and diagnostics out; no file access in compile and lint), so a later importer's output previews on the same page.
- The content manifest and loader enforce the approval gate (`au08-approval.md`): `tools/vite-pieces.ts` provides `virtual:pieces` (every piece in `content/pieces/` compiled and linted; a piece with errors is left out and fails a production build); the menu shows drafts only in the dev server.
- The review board (`npm run piece:board`, `docs/authoring/au10-review-board.md`, d262) shows every draft as a sheet with a Play button on a private page in the Claude app; the maintainer picks Approve or Not yet from a phone, and an approve pick is recorded through the same checked write, only while the piece's files are still the ones the board showed.
- **Drafts are approved in the game** (rule 5), never through `npm run dev`: a Drafts bookmark in the piece book (ft_1_12 rule 10), orange silk with a page and a seal, last in the bookmark column and shown only to a superuser profile (full access, ft_Y_20), holds every draft piece of the build, private ones too (every build carries the drafts, marked as drafts; only this bookmark and the dev server offer them). A draft's card plays it like any piece; the pin's place holds ✓ Approve and the hide's place ✗ Not yet. Approve keeps the decision in the device's own record (`pianor-admin/piece-approvals`, `src/core/piece/approvals.ts`), so every player of this computer has the piece at once; it stays under the bookmark for this visit of the game with its ✓ lit, so ✗ takes a wrong press back (d293), and is gone from it on the next; where Pianor's own server runs (`npm run dev`, `npm run start:local`) the piece's meta file gets `"status": "approved"` too (`POST /__pianor/approve`, checked like the preview tool's write; a private piece without the level limits). Not yet leaves it a draft (or makes an approval here a draft again) with its ✗ lit. AX-3 provisional: Approve in one press, taken back with ✗.
- 11 draft pieces for levels 1 to 5 are in `content/pieces/`; the human reviews, listens, plays along and approves them (the level table they target is provisional). Generators are ft_0_12; import is not here.

## Acceptance criteria

- **ft_0_11.AC1** The human can review and approve pieces without running the full game.
- **ft_0_11.AC2** Unapproved pieces are hidden from the game outside dev mode.
- **ft_0_11.AC3** The maintainer can look at, listen to and approve a draft piece from a phone, and a piece that changed after it was looked at is never approved by that pick.
- **ft_0_11.AC4** A superuser alone sees the book's Drafts bookmark, plays a draft from it, and approves it (every player of the device has it at once, and the meta file says approved where Pianor's own server runs) or leaves it a draft with Not yet.
- **ft_0_11.AC5** Whether the staff can draw a bundled piece is asked once, when the game is built (`drawn` in `virtual:pieces`), so opening the piece list lays out only the student's own pieces (`src/game/pieceCatalogue.test.ts`, `tools/vite-pieces.test.ts`). Each list in that module is one string the module parses, so the build tool need not read it as millions of tokens (`tools/piecesModule.ts`).

## TODO

- NEEDS-HUMAN: the maintainer's look at the Drafts bookmark and its card buttons in the game.
- IDEA: a count of the drafts waiting on the Drafts bookmark.
- TODO(R2): an approval made on the release zip (no server to write the file) stays on that computer only; bring it into the repository.
