---
id: "ft_Y_18"
title: "The teacher's phone"
scope: "The teacher opens a phone page served by the laptop over the home network, paired like the parent's page of errands from home: a camera button photographs a sheet of music, the teacher turns it and marks the piece on the phone, the laptop reads it with the photo import, and once checked on the laptop it becomes an own piece the teacher can put in a player's curriculum; the page also shows each player's week"
effort: "large"
status: "planned; design written, nothing built"
completeness: 0
depends_on: ["ft_Y_17", "ft_Y_04", "ft_1_26", "ft_1_34"]
---
# ft_Y_18: The teacher's phone

Builds on the home port and pairing of errands from home ([ft_Y_17](ft_Y_17-errands-from-home.md)), the photo import of the piece maker ([ft_Y_04](ft_Y_04-piece-import.md) slices 3 to 5), the teacher's screen ([ft_1_26](ft_1_26-teachers-screen.md)) and the telephone ([ft_1_34](ft_1_34-curriculum-telephone.md)). Index: [FEATURES.md](FEATURES.md).

AX-0: the sheets a student brings from lessons are the music the student most needs to read; a photo taken where the sheet is, in a few taps, puts more of them on the staff. Nothing is hosted (d068): the page works only on the home network while Pianor runs on the laptop.

## Rules (AX-3 provisional until the maintainer has tried it)

- **One port, two roles:** the home port of ft_Y_17 serves both pages. A pairing key carries a role, `parent` or `teacher`; the Home page of the teacher's screen shows one QR code per role, and a new code unpairs only the phones of that role. A teacher's key never reads or writes the errands book, a parent's key never reaches the teacher's calls. The teacher's page may be named in the README; the parent's stays out of it (ft_Y_17).
- **Camera without a certificate:** the camera button is a file input that asks for the phone's own camera (`accept="image/*" capture="environment"`); it works over plain HTTP, and a photo already on the phone can be chosen too. A live camera view inside the page would need HTTPS and is not built.
- **Turn and mark on the phone:** the photo shows full width; Turn turns it a quarter, a drag marks the piece (a sheet from school holds several), Whole photo takes the mark away: the rules of the PC's photo tool (`src/core/editor/photoCrop.ts`), at phone size. The page sends the marked part as a JPEG of at most 4000 pixels on its long side, with a title (typed, or "Photo" and the date).
- **The laptop reads it:** the home port takes the photo into an inbox (`private/photo/inbox/`, gitignored, never committed, licence `NaN`), and the laptop reads it one at a time with the photo import's own cleaning and Audiveris (`tools/import/photo.ts`). The phone shows each sent photo's state: waiting, reading, read (bars, key, hands, bars to fill), or not read with the reason.
- **Checked on the laptop:** nothing becomes a piece on the phone (d286). In the piece maker, Import lists the photos from the phone; one opens in the existing check step and then in the piece maker with the photo behind the staff, as a photo chosen on the PC does.
- **Into the curriculum:** saved from a phone photo, the piece maker asks once for the player and a deadline (default: none) and puts the piece in that player's curriculum; the telephone in the room then rings for it (ft_1_34). Skipped, the piece is an own piece like any other.
- **The week, read only:** the page shows, per player, the minutes of each day this week, the level with its XP bar and the curriculum pieces with deadline and how far each is learned, in numbers and bars (the student's board of ft_Y_17 shows the same). The game writes this summary to the home file whenever the teacher's screen or the room is open; the page says when it was written. Changing the curriculum from the phone is not built.
- **Security:** every rule of ft_Y_17's Security section holds. The photo call takes only a JPEG or PNG body (its first bytes checked) of at most 15 MB, keeps at most 20 photos waiting (a full inbox refuses), and runs one reading at a time; the summary holds no names beyond the players' own and no practice details beyond the numbers above.

## Where it runs

Photo reading needs the game's Node server and Audiveris on the laptop: the dev server and `npm run start:local` have both (ft_Y_04 slice 4). The Windows release zip (`pianor.ps1`) has no photo import yet; there the teacher's page shows the week and says the camera needs the PC set up for photo import. Porting the photo import to the release is its own work (TODO below).

## Acceptance criteria

All AX-3 provisional until built and tried.

- **ft_Y_18.AC1** The Home page shows a teacher's QR code beside the parent's; a teacher's key reads the teacher's calls and gets nothing of the errands book, and a parent's key the other way round; a new teacher's code unpairs only teachers' phones.
- **ft_Y_18.AC2** On the teacher's page, the camera button opens the phone's camera over plain HTTP; the photo is turned and marked on the phone and sent as one JPEG.
- **ft_Y_18.AC3** A sent photo is read on the laptop one at a time; the page shows waiting, reading, read with bars and key, or not read with the reason; a body that is not a JPEG or PNG, over 15 MB, or past 20 waiting gets no inbox place.
- **ft_Y_18.AC4** The piece maker's Import lists the photos from the phone; one opens in the check step and then in the piece maker with the photo behind the staff.
- **ft_Y_18.AC5** Saved from a phone photo, the piece can go into a player's curriculum with a deadline, and the telephone rings for it.
- **ft_Y_18.AC6** The teacher's page shows each player's week (minutes a day, level and XP, curriculum pieces with deadline and progress) and when it was written.
- **ft_Y_18.AC7** [human] On the real laptop with Audiveris and an Android phone on the home Wi-Fi: a photo of a printed beginner sheet taken, marked, read and opened in the piece maker; how many bars had to be fixed.

## Plan

0. NEEDS-HUMAN: before any build, one photo of a real printed beginner sheet taken with the phone and read through the piece maker's Import on the PC (photo import exists): how many bars came in right. Audiveris could not be run in the cloud, so its accuracy on phone photos is not measured. If most bars need fixing, step 2 onward waits.
1. TODO(builder, Later): roles on the home port: the key's role in the home file (a migration to version 2 of `homeFile.ts`), the teacher's QR code on the Home page, the teacher's page as a second entry of `src/home/` with the shared client, in both servers; protocol test for the role rules (AC1). Small to medium, one PR.
2. TODO(builder, Later): the camera button, turn and mark at phone size (reusing `photoCrop.ts`), the photo call and the inbox in `tools/home/`, the photo's states on the page (AC2, AC3). Ergonomics review at phone size (d293). Medium, one PR.
3. TODO(builder, Later): the laptop reads the inbox one at a time with `readSheet`; the piece maker's Import lists phone photos and opens them in the check step (AC4). Medium, one PR.
4. TODO(builder, Later): into a player's curriculum from the save, and the telephone (AC5). Small, one PR.
5. TODO(builder, Later): the week's summary written by the game and shown on the page (AC6). Medium, one PR.
6. TODO(builder, Later): photo import in the Windows release: Audiveris found on Windows, the photo and inbox calls in `pianor.ps1`, the protocol test extended. Large, one or two PRs.
7. IDEA: several photos as the pages of one piece, through the PDF import's book path (ft_Y_04 slice 6) with images in place of PDF pages.
8. IDEA: the teacher changes the curriculum (pieces, deadlines, characters) from the phone, as requests the game applies with a preview when it next opens.
