---
id: "core_11"
title: "The saved player as documents, each with its own version"
scope: "Split the saved player into documents (the profile core, the practice log, the world, the curriculum), each with its own schemaVersion, migration chain and golden fixtures, read and written through the KeyValueStore seam; one document can change without migrating the others"
effort: "medium"
status: "built: the documents, the one-time move and the golden tests; not yet tried in a real install"
completeness: 90
depends_on: ["ft_0_10"]
---
# core_11: The saved player as documents, each with its own version

A player is a set of documents, each with its own version. A futureproofing seam ([programme](../architect/program-characters-teacher.md), plan). Index: [FEATURES.md](FEATURES.md).

## Rules

- **A finished bar is saved alone.** While a piece is played, a bar goes into a small part beside the practice log (`pianor/v1/player/<id>/practiceLogPart/<stamp>/<n>`, itself a practice log document of at most 64 bars), and neither the log nor the profile is written; the profile goes along when a change of it is not saved yet (its save failed). The stamp at the head of the log's text says which parts are its own, so a write cut short anywhere loses no bar and counts none twice. Reading joins them; when the player is opened with more than 512 bars in parts, the log is written whole and its parts removed. Exports hold one log, as before. A build from before the parts does not see them: when it has written the log since, this one copies the parts aside (they may be of another log) and goes on with the log it finds.
- `src/core/save/documents.ts` holds the player's documents (`profileDocument(config)`, `practiceLogDocument`, `worldDocument`, `curriculumDocument`, `knowledgeDocument`) and the install's `studioDocument`, each with its own version and steps; `readDocument` never throws.
- The repository (`src/core/progression/repository.ts`) stores `pianor/v1/player/<id>/<document>`. `save` writes the profile, and the practice log when it changed since it was last read or written (a year of practice is some 13 MB; an answer or a setting changes none of it). Beside the log stands a random stamp, set anew before each write of it: a window skips the log only while the stamp it knows is still there, so a log another window replaced or removed is written again; `saveDocument` and `loadDocument` the world and the curriculum alone.
- The first load of a player with only the old record (`pianor/v1/profile/<id>`) migrates it as before and writes all four documents; the record stays untouched; deleting a player removes both.
- Export is version 2 (`documents`, each with its version); version 1 exports still import.
- The profile document's version 1 holds the version 17 profile (`PROFILE_DOCUMENT_V1_HOLDS`, frozen). The next save round (AC5) lands as the profile document's next version; a test fails if `PROFILE_SCHEMA_VERSION` moves instead.
- A save that cannot be read is copied aside to `pianor/v1/corrupt/<id>-<document>-<time>` before anything replaces it ([d158](../decisions/saves.md#d158)). A missing or damaged practice log costs only the bar history: the player loads with an empty log. A damaged profile document keeps the player off the list of playable players, but the main menu still writes its name (or `?`), greyed, with a tooltip saying the save cannot be read and a copy is kept (`listPlayers`, which reads no practice log).
- **A player's save has one owner,** `src/game/profile/PlayerKeeper.ts`: every write of any player, and everything that puts another player in memory (opening, making, importing, deleting), takes its turn there, one after another, and a turn does the lock, the reading and the writing before the next begins. The open player changes in memory at once and is written as they stand when the turn comes, so an older state never lands on a newer one; what changed just before another player is opened is saved for the one it was made on, and only then is that one's lock let go (`PlayerLock.claim`). Opening the open player reads their save again unless a change of them is still to be saved. A document of a player who was deleted meanwhile is not written. `ProfileService` keeps what the screens ask for.
- One player is open in one window at a time ([d159](../decisions/saves.md#d159)): a window claims the player it starts on and the player it opens (Web Locks); a second window that picks the same player stays on the main menu with a line saying so, and a write from a window without the claim is refused. A window that gets the claim only later (the other one closed) first reads the save again: when it is newer than what the window shows, the window shows that save and the change at hand is not kept; a world the window read before is not written over a newer one, the save sign tells so, and it can be saved again once it is read anew. A rename, a delete, a teacher's setting or a drill card for a player open in another window is refused. A teacher's curriculum is not guarded: it is read afresh before each change.
- **What is written can be read back.** Every document is checked before it is written (`checkedText`; entries checked once are not checked again, so a long log costs nothing). An entry of any list or table of a document (found from its schema, so a new one is covered by itself: a bar, an attempt, a learned piece, a recall card, a character met) that would not read back is left out, copied aside as `<id>-<document>-entries-<time>` and named in the console; anything else refuses the save and leaves the last good one. Reading does the same with a document that fails: it is copied aside and read again without the entries at fault, so one bad bar costs that bar. A tempo percent is kept as a whole number, and an older save's fraction is read as one. `tests/progression/saveRoundTrip.test.ts` saves and opens random plays; a new thing kept of a play goes into it.
- Golden fixtures: `tests/fixtures/saves/documents/`; tests: `tests/progression/saveDocuments.test.ts`.

## Acceptance criteria

All AX-3 provisional until built and tried; numbers are content, not code.

- **core_11.AC1** A player is stored as named documents under one player key prefix; each document has its own `schemaVersion` and its own frozen migration steps with golden fixtures (`save-format-bump` skill).
- **core_11.AC2** The current profile (one object) migrates once into the documents; a profile of any earlier version still loads, keeps every attempt, practice entry and finished challenge, and is checked by a golden test.
- **core_11.AC3** Export and import of a player (admin page) carry all its documents and refuse a newer version of any one of them with a plain message.
- **core_11.AC4** A new document (for example the world) is added without bumping the others; a test proves the others are byte-identical after the addition.
- **core_11.AC5** The next save round (helper marks, wheel, text settings) lands either before the split or inside the profile-core document, never in both.
- **core_11.AC6** A save is never written so that it cannot be read again: a play at a fraction of a percent (a ramp in BPM, a phone errand) is kept and opens, and one unreadable entry costs only itself, on reading and on writing.
- **core_11.AC7** What one window saved is never written over with an older copy by another: not by a change made there, a rename or a teacher's setting.
- **core_11.AC8** A finished bar writes itself and not the history: under 25 kB however many years the log holds, with no bar lost or doubled wherever the writing is cut or another window writes; without a lock between two windows on one player (d159) the last writer's log stands whole.
- **core_11.AC9** Whatever is asked of a player's save in one moment (plays, settings, opening another player, a rename, an import, a delete), the disk ends as the memory, every answer that said saved is on the disk, and a page closed at any write leaves every player whole.

## TODO

- TODO(R3): a player's curriculum is read by a page, changed and written whole, not in one step: two changes made in the same moment (a helper's play and the teacher's phone, or the teacher's page in two windows) keep only the later. Give `PlayerKeeper` a change for it as the knowledge has, when it is seen or the callers are touched anyway.
- TODO(R4): waits on the first release on a player's own computer: remove the old profile records (`pianor/v1/profile/<id>`) and their move one release after core_11 reached a real install (d136).
