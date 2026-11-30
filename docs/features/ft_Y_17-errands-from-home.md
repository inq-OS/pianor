---
id: "ft_Y_17"
title: "Errands from home"
scope: "A parent writes a short list of real-life errands on a phone page served by the laptop over the home network, and a character the parent picks brings it into the room as a backpack item after one short play; the student ticks errands, the parent confirms or sends one back with a prepared line the character says, and a finished list pays game coins, errand coins the parent trades for real money, or a real-life token"
effort: "large"
status: "in progress; steps 1 to 3 built (the rules in src/core/errands/, the home port in tools/home/ and pianor.ps1, the parent's page in src/home/ and the Home page of the teacher's screen); the Windows firewall prompt and a real phone not verified"
completeness: 45
depends_on: ["ft_1_26", "ft_1_37", "ft_1_20", "ft_1_27", "ft_0_14"]
---
# ft_Y_17: Errands from home

Decision: [d313](../decisions/game.md#d313). Index: [FEATURES.md](FEATURES.md). Builds on the teacher's screen ([ft_1_26](ft_1_26-teachers-screen.md)), the wanderers ([ft_1_37](ft_1_37-teacher-runs-the-cast.md)), the backpack ([d282](../decisions/game.md#d282)), the room's doorway visits and plates ([d310](../decisions/game.md#d310)) and the local server ([ft_0_14](ft_0_14-hosting-and-pwa.md), `tools/release/windows/pianor.ps1`).

AX-0: errands teach no piano, so the feature only brings the student to the keyboard: picking up a list asks for one short play from the staff, and nothing about errands ever blocks or shortens playing. AX-1.1: a sent-back errand takes nothing away. AX-2: one list at a time, one prize per list; errands never give XP (d267). Nothing about it is shown to a student before a parent sends the first list, and the parent's side sits behind the teacher's password.

## Rules

- **The loop:** the parent writes a list (the player, up to 8 errands each with a picture, a few words and an optional prepared follow-up line, the prize, the carrier) and sends it. The carrier waits in the hallway behind the room's open door, framed by the doorway and drawn at the room's size there (`hallSpot`; the teacher goes first if both wait), asks for one short play of a piece the student already knows at the wanderer's share (d298; below it, another try, never a lost list), then puts the list in the backpack. Opened, the list is a painted sheet: per errand its picture, the parent's words and a big tick box. The parent confirms a ticked errand or sends it back; sent back, its box empties and the carrier comes back once with the prepared line (a plain default line if none was written). When every errand is confirmed, the carrier brings the prize.
- **Shortcut:** while the list holds an errand not yet confirmed, the folded list's picture (`ERRAND_CORNER`) stands beside the backpack in the top right corner, and a press opens the list; with no errand open it is not there.
- **Errand states:** open, ticked (the student may untick), confirmed (sealed), sent back (open again). A pure model in `src/core/`.
- **Carrier:** the parent picks per list: Kiur, a wanderer, or a custom visitor drawn for a kind of treat (a cinema operator, an ice cream seller first). The same carrier comes for the follow-ups and the prize.
- **Prizes:** game coins (the copper coin keepsake), errand coins (a bigger coin of its own picture), or a real-life token (a movie cassette, an ice cream cone, a blank ticket with the parent's words). A list can also carry no prize at all, for the student's own duties. Game coins only pile up in the purse for now; what they buy is decided later, and it never locks or opens music, notation or features. The parent can save an errand (its picture, words and line) for later lists, and it shows as one more tile above the pictures; a saved errand can be forgotten. Each errand coin is worth an amount in euros the parent picks on a scale of four (0.50, 1, 1.50 or 2 euro); the game shows only counts, the parent's page the sum. The student asks to cash errand coins or a token in from the backpack; the parent pays or gives the treat, marks it on the page, and the item leaves the backpack.
- **Parent's page:** a phone-sized page in the teacher's register (d145), in Estonian and English through string keys: the player's errands and their states; a new list; checks (confirm, send back); cash-in requests. The same page opens on the laptop inside the teacher's screen.
- **Home network:** the local server (both `pianor.ps1` and `tools/start-local/`) opens a second port, 4174, only while the helper is on. It serves only the parent's page and its few calls, never the game, saves or practice data; it answers only private-network addresses that send the paired secret (a random 128-bit key from a QR code on the teacher's screen; a new code unpairs every phone), and pauses a minute after repeated wrong keys. The state is one JSON file in Pianor's own folder with a `schemaVersion` and a tested migration; the game reads it from localhost while the room is open. Nothing leaves the home network (d068). The page works only while Pianor runs on the laptop.

## Security

The design is public, so nothing relies on being hidden; the threats are a curious student on the same laptop or Wi-Fi, another device on the home network, and a web page open in the laptop's browser.

- **Turning it on** needs a teacher password other than the public default `pianor`; the switch asks for a new one first.
- **The secret** rides in the page address's `#` part (never sent in a request line, never logged) and then in a header on every call; a new QR code makes a new secret and unpairs every phone. Comparison is constant-time.
- **The port** checks the Host header against the laptop's own addresses (against DNS rebinding), answers only private-network addresses, takes only small JSON bodies (16 KB), and pauses a minute after 5 wrong secrets in a row. No cross-origin access.
- **Parent text** (errand words, lines) is length-limited and shown as text only: drawn in the game's canvas, never put into HTML on the page.
- **Errand coins are money:** the parent's page keeps a history of every coin granted and every payout, so a cash-in is checked against what the parent gave, not against the state file alone; a state file changed by hand shows as a mismatch on the page.
- **Plain HTTP on the home network** can be read by another device on the same Wi-Fi; the Home page says so, and nothing private goes into errands.

## Acceptance criteria

All AX-3 provisional until built and tried.

- **ft_Y_17.AC1** The teacher's screen turns the helper on and off and shows a pairing QR code; the phone page opens from it and keeps working until a new code is made.
- **ft_Y_17.AC2** The home port answers only a private-network address with the paired secret, serves nothing of the game or the saves, and is closed while the helper is off.
- **ft_Y_17.AC3** A list sent from the page brings its carrier to the room's doorway; after one short play at the share, the list is in the backpack.
- **ft_Y_17.AC4** A tick in the game shows on the page; a confirm seals it; a send-back empties it and the carrier says the prepared line once.
- **ft_Y_17.AC5** With every errand confirmed, the carrier gives the list's prize; game coins, errand coins and tokens stack in the backpack with counts.
- **ft_Y_17.AC6** A cash-in asked from the backpack shows on the page with its sum in euros; marked paid or given, the items leave the backpack; nothing earned is otherwise ever taken away.
- **ft_Y_17.AC7** Errands give no XP and change nothing in play, and a player who never got a list sees nothing of the feature.
- **ft_Y_17.AC9** The helper cannot be turned on while the teacher password is the default; a call with a wrong Host header, a public address, a missing or old secret, or a body over the limit gets no data; repeated wrong secrets pause the port.
- **ft_Y_17.AC10** A cash-in that is more than the history of coins granted shows as a mismatch on the parent's page.
- **ft_Y_17.AC11** While the list holds an errand not yet confirmed, its shortcut stands beside the backpack and opens the list; once every errand is confirmed, or with no list, it is gone.
- **ft_Y_17.AC8** [human] On the real laptop and an Android phone on the home Wi-Fi: one list sent, ticked, sent back, confirmed and cashed in.

## Plan

1. Built: the rules in `src/core/errands/` (list, states, prize, coins, the saved format), tests first.
2. Built: the home port in both local servers (`tools/home/` for `start:local` and the dev server, `pianor.ps1` for the release), one shared protocol test (`tools/home/protocol.test.ts`; the PowerShell half runs where `pwsh` is installed, as on the CI runner). The game's calls are under `/home-api/` on the game's port (loopback, the game's Host and an `X-Pianor-Home` header); the parent's calls are `/api/book` on the home port (4174 beside 4173, else the game's port plus 1000) with the key in `X-Pianor-Key`. A write names the `rev` it read; a stale one gets 409.
3. Built: the parent's page (`src/home/`, built on its own into the build's `home/` folder; emoji stand in for the painter's pictures) and the Home page of the teacher's screen (`TeacherHomeScene`: the helper's switch, refused while the teacher password is the default, and the pairing code as a QR code drawn with `uqr`); ergonomics review at phone size (d293). AX-3 provisional: the game's calls are open to any program on the laptop that sends the header (a curious student with a terminal could turn the helper on); the teacher password guards the screen, not the port (TODO(architect) below).
4. In the game: the carrier in the doorway, the short play, the list sheet, follow-ups, the prize; a demo scenario plays the loop with a pretend phone. Pictures from free packs first (d084).
5. Cash-in of errand coins and tokens.
6. The student's board: the desk left of the piano, the student's workplace, as it is painted (no cork board); it is the board from the first list on and never stops being it. Close up it shows, in pictures and numbers only, the open list with its tick boxes, the finished lists as a counted stack, the coins, the level with its XP bar and the minutes played on each day of the week; with an open list the list lies on the desk marked so it is seen across the room, with none the desk is as it is. No praise words; errands still give no XP.

## TODO

- IDEA: game coins buy upgrades in the game (things for the room, looks for the figures); decided once the rest is built.
- TODO(architect, R3): AX-3 provisional: one errand coin is worth 0.50 euro by default, at most 8 errands a list, at most 16 saved errands, one open list per player, the game checks the mailbox every 5 seconds while the room is open.
- TODO(architect, R3): decide whether the game's `/home-api/` calls need the teacher password too (now: loopback, the game's Host and a header; a local program can call them), and whether the pairing key may stay in the game's own store, where a student in the same browser profile can read it.
- TODO(builder, R3): the PowerShell server (`pianor.ps1`) checks only that a written book is a JSON object; the Node one checks it against the rules' schema before writing. Port that check, or have the game refuse to show a book that fails it (it does: `broken`).
- TODO(painter, R3): AX-3 provisional: the first pass of the pictures is drawn (`errandArt.ts`, `actors/visitors.ts`; look at them with `npm run art:render -- errands <room|desk|kit>`, and `errands png` writes the phone page's PNG files; the carrier waits at `HALL_SPOT`, cut to the room picture's `hall` mask while the door stands open, and the list's paper is the calm parchment); coins in the backpack are drawn by their count (`coinPicture(kind, count)`: one alone, then stacks that grow, then a heap), tokens as that many copies (`tokenPicture(id, count)`), and the folded list by how far it got (`errandListPicture(done, total)`); the maintainer has not judged them yet. The ids are the ones the code names (`src/core/errands/errands.ts`): `errand-list`, the thirteen errand pictures (`clothes` is clean clothes on a hanger), `errand-coin`, `movie-cassette`, `ice-cream`, `ticket`, `cinema-operator`, `ice-cream-seller`.
- The student's board (plan step 6) is drawn as two looks of the room. Idle: a tidy dark desk, the chair under it, the lamp unlit after dark. At work: paper over the top, the long list hanging over the front edge half way to the floor, the chair pushed left, the big steaming mug in the middle of the sill over the desk, and after dark the lamp lit. The room picture's `busy` and `steamBusy` overlays (`roomPicture.ts`) hold that look.
- TODO(builder, R3): while a list is open, the room screen lays the `busy` overlay under the awake overlays and draws the steam in `steamBusy` as the bedside mug's (`wisps.ts`); a press on the desk opens the close-up.
- TODO(painter, R3): the close-up the desk opens into.
