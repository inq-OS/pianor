---
id: "ft_Y_19"
title: "The manager's piece maker"
scope: "A plain page on the laptop, with no game around it, where the parent or teacher brings sheets in as pieces: many photos, PDFs and MusicXML files (and the photos from the teacher's phone) queue and are read one at a time, each shows how much of it came in right, the problem bars are fixed in the piece maker with the photo behind the staff, and a finished piece is saved or put in a player's curriculum"
effort: "large"
status: "partly built: the page, its queue, Fix into an own piece and Give to a curriculum (steps 1 and 2)"
completeness: 65
depends_on: ["ft_Y_04", "ft_1_02b", "ft_1_26", "ft_1_34"]
---
# ft_Y_19: The manager's piece maker

Decision: [d315](../decisions/stack.md#d315). Builds on the photo and PDF import ([ft_Y_04](ft_Y_04-piece-import.md) slices 3 to 6), the piece maker and the teacher's screen ([ft_1_26](ft_1_26-teachers-screen.md)); the teacher's phone ([ft_Y_18](ft_Y_18-teachers-phone.md)) feeds it. Index: [FEATURES.md](FEATURES.md).

AX-0: the sheets from lessons are what the student most needs on the staff, and the person who brings them in is the manager (the parent or teacher), not the student. The tool aims for 80 percent of bars right from the reading and the rest fixed by hand; a sheet that needs more than that is still worth having, and the tool says how much it needs before the manager starts.

## Rules (AX-3 provisional until the maintainer has tried it)

- **No game around it:** a plain page in the browser's own look, like the photo tool (no pixel art, characters, XP, bubble or tour). It opens from the errand manager (`manager.html`, behind the power user's own password, d317) in a new tab the game marks; opened by its address alone it says only where to open it from. AX-3 provisional: the mark keeps a student from stumbling on it; its calls (`tools/import/managerApi.ts`) answer only the laptop itself and take changes only from the game's own pages, so another device on the network gets nothing even when the dev server is open to it. It is not on the home port, so the controls of [home-network-security.md](../home-network-security.md) do not apply to it. TODO(Later): a code of the manager's own; waits on ft_Y_18.AC1 (roles, SEC-09).
- **One queue:** the manager drops or chooses many files at once (JPG, PNG, PDF, MusicXML; MIDI when ft_Y_04 reads it), and the teacher's phone adds its photos. Each is a row: its name, a small picture, its state (waiting, reading, read, not read with the reason), and once read its bars, key, meter and hands. The laptop reads one at a time in the background (`tools/import/queue.ts`), never while the photo tool or a book is being read, and a MusicXML file needs no Audiveris; the queue is kept in `private/photo/queue.json` and survives a restart, and a row being read when Pianor closed is read again. A PDF is read whole, as the photo tool reads one; its parts are chosen in the check step.
- **Readiness:** each read row shows the share of bars that came in whole (no bar to fill, no note dropped, no hand missing) as a number and a bar, worked out in `src/core/import/` from the reading's report. The rows can be sorted by it, so the quick ones come first.
- **Check, then fix:** a row opens in the existing check step (turn and mark a photo again, key and clefs; for a PDF, the parts). Fix opens the game's piece maker straight on that piece, at its first problem bar, with the photo behind the staff; a key goes to the next problem bar; leaving the piece maker returns to the manager's page, never to the game's menus. AX-3 provisional: the fixing editor is the piece maker as it is, with no game menus or characters on the way, because a second note editor would cost far more than it saves.
- **Out:** a finished piece is saved as an own piece (licence `NaN`, private, never committed), or put in a player's curriculum with a deadline, and the telephone in the room rings for it (ft_1_34); a row can also be thrown away. A row shows where its piece went.
- **The photo is the reference:** every fix is made against the photo behind the staff (G, comma and full stop, as in the piece maker), so the manager never needs the paper.

## Acceptance criteria

All AX-3 provisional until built and tried.

- **ft_Y_19.AC1** The manager's page opens from the errand manager, only after the power user's own password, never from another device; opened by its address alone it says where to open it from; it shows no game picture or character.
- **ft_Y_19.AC2** Several files chosen at once each become a row; they are read one at a time, and each row shows its state and, once read, its bars, key, meter, hands and readiness.
- **ft_Y_19.AC3** Readiness is the share of bars that came in whole, from the reading's report, and the rows sort by it.
- **ft_Y_19.AC4** Fix opens the piece maker on the piece at its first problem bar with the photo behind the staff; a key goes to the next problem bar; leaving returns to the manager's page.
- **ft_Y_19.AC5** A finished piece is saved as an own piece, or put in a player's curriculum with a deadline and the telephone rings for it; the row shows where it went.
- **ft_Y_19.AC6** The queue survives closing and opening Pianor.
- **ft_Y_19.AC7** [human] On the real laptop with Audiveris, ten real printed beginner sheets (photos and PDFs): the share of bars ready without a hand, and the minutes it took to finish each.

## Plan

1. Built: the manager's page (`manager.html`, `src/manager/`) and its queue for files from the laptop (`tools/import/queue.ts`, `managerApi.ts`, served by `tools/vite-photo.ts`); readiness in `src/core/import/readiness.ts` (AC1 to AC3, AC6).
2. Built (2a): Fix on a read row asks the game's tab that opened the page (`src/manager/fix.ts`, `src/game/teacher/sheetFix.ts`); the read piece becomes an own piece once (a second Fix opens it again) and the row says so; the piece maker opens at the first bar to fix with the photo behind the staff, B goes to the next one, and Back returns to the errand manager (AC4, AC5 own piece). AX-3 provisional: the piece maker opens in the game's tab, not the manager's page, because the game holds the own pieces and the power user's password; the page stays open in its own tab.
   The bars to fix follow their bars when bars are put in, cut or pasted over, with Undo and Redo (`shiftedNumbers`).
   TODO(R3): a second Fix on a row starts again from the reading's own bar numbers, wrong once bars were added or cut and saved: keep the moved numbers with the row.
   Built (2b): once a row's piece is in the game, Give to a player opens the teacher's screen (behind her own password) with the piece waiting under the players: Add to the curriculum opens her form for the chosen player (deadline, priority), and the telephone rings for it as for any curriculum piece (ft_1_34); Not now lets it go (AC5). AX-3 provisional: the row says the piece was opened, not whose curriculum it is on.
   A row that was not read says why in the page's language, by the kind of trouble kept with the row (`code`: could not be read, does not fit the piece maker, several pieces on one sheet); the reading's own English words are its tooltip.
3. Built: the teacher's phone photos are rows of the queue (ft_Y_18 step 3).
4. NEEDS-HUMAN: AC7, the readiness of ten real sheets, once steps 1 and 2 are built; if it is far under 80 percent, the reading (cleaning, Audiveris settings) is the next work, not more tool.
