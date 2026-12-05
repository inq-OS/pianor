---
id: "ft_Y_18"
title: "The teacher's phone"
scope: "The teacher (the parent, for now) opens a phone page served by the laptop over the home network, paired like the errands page: a camera button photographs a sheet of music, the teacher turns it and marks the piece on the phone, the laptop reads it with the photo import, and the manager's piece maker on the laptop checks and finishes it into an own piece or a player's curriculum; the page also shows each player's week"
effort: "large"
status: "partly built: a sheet photo sent from the phone into the manager's queue (steps 2 and 3, plain) and each player's week (step 5), on the errands page"
completeness: 40
depends_on: ["ft_Y_17", "ft_Y_04", "ft_Y_19", "ft_1_26", "ft_1_34"]
---
# ft_Y_18: The teacher's phone

The teacher is the parent for now, on the home network only (d315). Builds on the home port and pairing of errands from home ([ft_Y_17](ft_Y_17-errands-from-home.md)), the photo import of the piece maker ([ft_Y_04](ft_Y_04-piece-import.md) slices 3 to 5), the teacher's screen ([ft_1_26](ft_1_26-teachers-screen.md)) and the telephone ([ft_1_34](ft_1_34-curriculum-telephone.md)). Index: [FEATURES.md](FEATURES.md).

AX-0: the sheets a student brings from lessons are the music the student most needs to read; a photo taken where the sheet is, in a few taps, puts more of them on the staff. Nothing is hosted (d068): the page works only on the home network while Pianor runs on the laptop.

## Rules (AX-3 provisional until the maintainer has tried it)

- **One port, one phone, two pages:** the home port of ft_Y_17 serves both pages. A pairing key carries roles (SEC-09); since the teacher is the parent, the Home page's one code holds both, and the phone page shows two tabs, Errands and Lessons. A key without a role reaches none of that role's calls. The teacher's page may be named in the README; the errands stay out of it (ft_Y_17).
- **Camera without a certificate:** the camera button is a file input that asks for the phone's own camera (`accept="image/*" capture="environment"`); it works over plain HTTP, and a photo already on the phone can be chosen too. A live camera view inside the page would need HTTPS and is not built.
- **Turn and mark on the phone:** the photo shows full width; Turn turns it a quarter, a drag marks the piece (a sheet from school holds several), Whole photo takes the mark away: the rules of the PC's photo tool (`src/core/editor/photoCrop.ts`), at phone size. The page sends the marked part as a JPEG of at most 4000 pixels on its long side, with a title (typed, or "Photo" and the date).
- **The laptop reads it:** the home port takes the photo into an inbox (`private/photo/inbox/`, gitignored, never committed, licence `NaN`), and the laptop reads it one at a time with the photo import's own cleaning and Audiveris (`tools/import/photo.ts`). The phone shows each sent photo's state: waiting, reading, read (bars, key, hands, bars to fill), or not read with the reason.
- **Finished on the laptop:** nothing becomes a piece on the phone (d286). Phone photos are rows of the manager's piece maker (ft_Y_19), read and checked there like a photo chosen on the laptop, and fixed with the photo behind the staff.
- **Into the curriculum:** the manager's piece maker puts a finished piece in a player's curriculum with a deadline (default: none); the telephone in the room then rings for it (ft_1_34).
- **The week, read only:** the page shows, per player, the minutes of each day this week, the level with its XP bar and the curriculum pieces with deadline and how far each is learned, in numbers and bars (the student's board of ft_Y_17 shows the same). The game writes this summary to the home file whenever the teacher's screen or the room is open; the page says when it was written. Changing the curriculum from the phone is not built.
- **Security:** every control of [home-network-security.md](../home-network-security.md) holds; the photo call is SEC-14, the roles SEC-09, and the children's numbers travel only in sealed bodies (SEC-08). The summary holds no names beyond the players' own and no practice details beyond the numbers above.

## Where it runs

Photo reading needs the game's Node server and Audiveris on the laptop: the dev server and `npm run start:local` have both (ft_Y_04 slice 4). The Windows release zip (`pianor.ps1`) has no photo import yet; there the teacher's page shows the week and says the camera needs the PC set up for photo import. Porting the photo import to the release is its own work (TODO below).

## Acceptance criteria

All AX-3 provisional until built and tried.

- **ft_Y_18.AC1** A key carries roles: a key with only the teacher's role gets nothing of the errands book, one with only the parent's role nothing of the teacher's calls; the Home page's code holds both, and the phone page shows a tab for each role its key holds.
- **ft_Y_18.AC2** On the teacher's page, the camera button opens the phone's camera over plain HTTP; the photo is turned and marked on the phone and sent as one JPEG.
- **ft_Y_18.AC3** A sent photo is read on the laptop one at a time; the page shows waiting, reading, read with bars and key, or not read with the reason; a body that is not a JPEG or PNG, over 15 MB, or past 20 waiting gets no inbox place.
- **ft_Y_18.AC4** Each photo from the phone is a row of the manager's piece maker, with its reading's result.
- **ft_Y_18.AC5** A finished piece put in a player's curriculum from the manager's piece maker makes the telephone ring for it.
- **ft_Y_18.AC6** The teacher's page shows each player's week (minutes a day, level and XP, curriculum pieces with deadline and progress) and when it was written.
- **ft_Y_18.AC7** [human] On the real laptop with Audiveris and an Android phone on the home Wi-Fi: a photo of a printed beginner sheet taken, marked, read and opened in the piece maker; how many bars had to be fixed.

## Plan

0. NEEDS-HUMAN: one photo of a real printed beginner sheet sent from the phone and read under Sheets into pieces: how many bars came in right. Audiveris could not be run in the cloud, so its accuracy on phone photos is not measured. If most bars need fixing, the reading (cleaning, Audiveris settings) is the next work, not the turn and mark of step 2.
1. TODO(R3): roles on the home port: each key's roles in the home file (a migration to version 2 of `homeFile.ts`), the Lessons tab on the phone page with the shared client, in both servers; protocol test for the role rules (AC1). After the security steps S1 and S2. Small to medium.
2. Built (plain): the phone page's Sheet photo section takes or chooses a photo, shrinks it to 3000 pixels on its long side and draws it again as a JPEG (none of the file's own data goes), shows it with the piece's name typed, and sends it signed and sealed to the home port's `/api/photo` (`src/home/main.ts`); the Node server checks it by its own bytes (`tools/home/photoCheck.ts`, SEC-14) and answers how many from the phone wait (AC3). AX-3 provisional: the section sits on the errands page, below the player's part; no turn or mark on the phone (the laptop's reading turns and cleans it); the phone says only how many wait, not each photo's state. TODO(R3): turn and mark at phone size (reusing `photoCrop.ts`) and each photo's state on the page (AC2, AC3), with an ergonomics review at phone size (d293).
3. Built: a phone photo becomes a waiting row of the manager's queue (`phone-photo.jpg`, the title typed or Phone photo), read one at a time with the other rows (`tools/vite-photo.ts` hands the queue to the home port through `vite.config.ts`) (AC4).
4. TODO(R3): into a player's curriculum from the manager's piece maker, and the telephone (AC5, with ft_Y_19 step 2). Small.
5. Built: the room writes its player's week into the home book once a visit, only for a player the book lists (`weekWanted`: the players the teacher's Home page set, never a new install's stand-in) (`src/game/teacher/weekSummary.ts`, `src/core/errands/week.ts`) and the phone page shows it in that player's section (AC6). AX-3 provisional: it sits on the errands page, with no Lessons tab, until roles (step 1) give the teacher's part its own tab. TODO(Later): move it to the Lessons tab once step 1 is built.
6. TODO(Later): photo import in the Windows release: Audiveris found on Windows, the photo and inbox calls in `pianor.ps1`, the protocol test extended. Large.
7. IDEA: several photos as the pages of one piece, through the PDF import's book path (ft_Y_04 slice 6) with images in place of PDF pages.
8. IDEA: the teacher changes the curriculum (pieces, deadlines, characters) from the phone, as requests the game applies with a preview when it next opens.
