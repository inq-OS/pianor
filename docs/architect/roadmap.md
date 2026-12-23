# Pianor releases and roadmap

## The barrel

The game is a barrel: it holds only as much as its shortest stave (d153). Each area of the game has a level, the mean `completeness` of its features weighted by effort, printed lowest first by `npm run docs:index`; how it feels in play can rank an area lower than its number. What comes next is raising the shortest stave the maintainer feels in play, chosen with the maintainer, never a fixed goal for a week.

| Area | Features | What holds it back |
|---|---|---|
| Getting it to a player | ft_0_14, [release.md](../release.md) | the Windows zip never run on a real PC, so 0.1b is not released |
| Pieces to play | ft_0_02, core_05 to core_09, core_18, core_19, core_21, core_22, ft_Y_04, ft_1_36, ft_1_58, ft_1_59, ft_1_65, ft_Y_23, ft_Y_24 | 54 approved pieces, but only 7 at levels 1 to 4; the character songs (R3) not written; about 400 numbers of the old teaching books sit in the corpus as drafts, not in the game ([ft_1_59](../features/ft_1_59-books-in-the-game.md)); no made phrase yet checked by a student's play |
| Home and family | ft_1_07, ft_1_16, ft_Y_17 to ft_Y_20, ft_Y_26 | roles, turn and mark and the Windows photo import of the teacher's phone; errands from home not tried on a real phone or behind the Windows firewall; the bare piano |
| Characters and challenges | ft_1_21 to ft_1_23, ft_1_37, ft_1_50, ft_1_52, ft_1_55, ft_1_70, ft_1_73 | the exchange that replaces the tug ([program-concepts.md](program-concepts.md)) is built with one visitor, and the oak spirit's concept exchange (ft_1_52): both wait on a home trial; then the later rules, the phrase book and the other characters |
| The teacher and the curriculum | core_12, core_14 to core_17, ft_1_26, ft_1_27, ft_1_34, ft_1_43 to ft_1_47 | statistics, calendar and requests; the teacher's figure; the curriculum programme ([program-curriculum.md](program-curriculum.md)) is built plain: the rest of the studio document, the lessons desk's other blocks and the look are open |
| Learning a new piece | ft_1_32, ft_1_35, ft_1_62, ft_1_64, ft_1_67, ft_1_68 | all four stages and the side quests are built; their numbers are not set by real play; a song taught in levels |
| The world of Keri | ft_1_14, ft_1_17 to ft_1_19, ft_1_24, ft_1_25, ft_1_38, ft_1_66, ft_Y_14, ft_Y_16 | the walkers on the map held; the next places wait on the maintainer (d113); the close-ups (ft_1_38) planned |
| The EZ-220 | ft_0_01, ft_Y_06, ft_Y_27, ft_1_60, core_23 | the key lights are built, on the screen and on the keyboard, and not yet seen lighting in the game on the real EZ-220; Tempo latency calibration |
| Theory and ear | ft_0_17, ft_1_10, ft_1_28, ft_1_29, ft_1_39, ft_1_48, ft_1_51, ft_1_72, ft_Y_22 | the lesson book's slice 2 (the picture layout's preview tool, the medal's mark in the book); transposing off the page and in time, steps 10 and 11 (ft_1_72) |
| The piece maker | ft_1_02a, ft_1_02b, ft_1_02c, ft_1_02d, ft_1_02e, ft_1_02f, ft_1_30, ft_1_33, ft_1_69 | per-player helper-mark strength and touch; the dev-server save; held items from ft_1_20 |
| Screens and controls | ft_0_00, ft_0_03, ft_0_04, ft_0_18, ft_1_08, ft_1_20, ft_1_31, ft_1_61, ft_1_63, ft_Y_12, ft_Y_13, core_11 | held items on the pointer (ft_1_20.AC4); the young player's colour notes and key light not tried |
| Reading and playing | ft_0_05 to ft_0_09, ft_0_11 to ft_0_13, ft_0_15, ft_0_16, core_01 to core_04, core_10, core_13, ft_1_11, ft_1_12, ft_1_49, ft_Y_21, ft_Y_25 | rhythm practice (the v18 save round); First sight still composes on the page itself, not in a worker; the acoustic piano |
| Progress and rewards | ft_0_10, ft_1_09, ft_1_13 | earned trophies (Later) |
| Sound and mood | ft_1_15, ft_1_40 to ft_1_42 | levels not set by ear on the real speakers |
| Tools and tests | ft_1_57, ft_1_71, ft_Y_07, ft_Y_09, ft_Y_15 | the report on Learn's gates and the fit to real play (ft_1_71); content packs not started |

<!-- docs:areas docs/architect/roadmap.md -->
| Area | Level |
|---|---|
| Getting it to a player | 0 |
| Tools and tests | 39 |
| The world of Keri | 41 |
| Characters and challenges | 56 |
| Home and family | 59 |
| Pieces to play | 61 |
| Theory and ear | 64 |
| The teacher and the curriculum | 65 |
| Screens and controls | 72 |
| Learning a new piece | 74 |
| Reading and playing | 77 |
| The piece maker | 80 |
| The EZ-220 | 82 |
| Sound and mood | 83 |
| Progress and rewards | 95 |

In no area: core_24, ft_1_74, ft_1_75, ft_1_76, ft_1_77.
<!-- /docs:areas -->

The working tool for the roadmap (roadmap questions are decided under AX-3). Each release is a GitHub milestone (R1 to R5, `Later pool`); when a grouping changes, change this file and the milestone together. Tracking rules: [how-we-work.md](../how-we-work.md#merging).

A release's work is the open issues in its milestone plus every doc tag carrying its release, `TODO(R2)` and the like (d116, [how-we-work.md](../how-we-work.md#finding-work)); the release is the roadmap tag on a tag. Each release lists its content (feature ids), its gate in, its exit and what only the maintainer can do (the real EZ-220, playtests, approvals). **One release = at most one profile save bump** (d069). No dates: order and gates matter, the calendar does not. Order: R1, R2, R3, R4, R5; the Later pool takes items any time after their gate. Three tracks feed the releases: hardware (EZ-220 spike, key lights, EZ-220 sounds), art (sprite toolkit, characters, tiles) and groundwork (refactors that keep the code from working against the next release).

**R0 (done):** MVP features ft_0_00 to ft_0_16 except ft_0_01's measurements and ft_0_17, plus the piece editor (ft_1_02a, c), Tempo mode a to c (core_01), core_02 to core_05, sharps and flats (all slices), keyboard menus ft_Y_13, demo director ft_Y_09, the shared play session and the scene and core groundwork.

## Status

Open work is a doc tag (d116). `npm run todo` counts and lists a release's work ([how-we-work.md](../how-we-work.md#finding-work)).

| Release | Open |
|---|---|
| R1 | **Done** |
| R2 | **Open now.** Count its tags with `npm run todo`. The open work, by area, is the R2 table below |
| R3 | ft_1_21 (challenges with characters, d129), each character's learn, practise, show in the scenes of ft_1_19, the admin settings page, four character songs, harder challenge defaults, EZ-220 sounds; per-piece XP built, try-out open |
| R4 | "Living characters" (d132): the phrase book, the knowledge layer, question and answer, the birth month (ft_1_22, ft_1_23) |
| R5 | the cold start (the pictures' weight), the world (open, d112) |
| Later | the trainers' two-player split (ft_1_29), the rhythm clock, earned trophies, seasonal looks (ft_Y_14, now with the motion kit's weather seam), EZ-220 command keys |
| Keri (maintainer-driven, R2) | ft_1_18 and ft_1_19: the room, the map (a caricature of Keri, d125), the knoll, the docks, the crossroads and the village plaza are painted on one painter's kit (d124) and one motion kit; the garden is paused (d176); the harbour and terrace are shelved (`shelf/README.md`); a scene opens only once the maintainer confirms it (d113) |

## R1 "First lessons": the MVP at the laptop (done)

**Theme:** the student starts the game on a modest laptop with one command (a single start script), reads and plays pieces on the EZ-220, names notes, earns XP. No internet. Draft pieces stay hidden unless a parent turns them on behind the admin password.

**Gate in:** none.

**Done when:** all MVP acceptance criteria (ft_0_00 to ft_0_17) met, `npm run check:ci` and a full end-to-end run pass, and the MVP release criteria in `FEATURES.md` hold.

**Save bump:** none.

**The maintainer by hand:**
1. Hardware spike on the real EZ-220 with `docs/hardware-test-checklist.md`, including section 11 (sounds from the computer); results in `docs/hardware-notes.md`. Unblocks key lights, EZ-220 sounds and Tempo latency calibration.
2. Test ft_0_14 on a modest laptop (Chrome or Edge, MIDI permission, one piece).
3. Approve a first set of pieces in `npm run piece:preview`.
4. **The first playtest**, notes in the gitignored `private/playtests/` ([PLAYTESTS.md](../playtests/PLAYTESTS.md)); only a plain rule or a tag comes into the repo.

## R2 "Practice toolkit"

**Theme:** the student learns a new piece bar by bar, practises the hard spots, sees progress over time, and the family takes part from home.

Built in R2 so far: practice analysis (core_10), Tempo note lengths and the following clock (core_01 f to h), the notation of real classics (core_09), the training piano (ft_1_12), the pitch trainer (ft_1_10), the circle of fifths (ft_1_28), the scales and chords trainer (ft_1_29 slices A to D), learning a piece (ft_1_32 slices 1 to 4), songs (ft_1_36 slices 1 to 3 in part), the bubble, the strip and the backpack (ft_1_20), the tug with Puuvaim (ft_1_21), the teacher's cast (ft_1_37), errands from home with the home port's security (ft_Y_17, steps S1 to S3 of [home-network-security.md](../home-network-security.md)), power users and each player's password (ft_Y_20, ft_1_07), the manager's piece maker steps 1 and 2a (ft_Y_19), key-light hints on the screen (ft_Y_06), the lesson book's slice 1 (ft_1_39).

| Open | What | Size |
|---|---|---|
| ft_1_32 | Slices 5 and 6: the review schedule, a song taught in levels | large |
| ft_1_59 | The old teaching books in the game: checked as the game plays them, the fit accepted, a shelf with the next number at the student's levels, learned bar by bar, found phrases, books as plans | large |
| ft_1_36 | The rest of slices 2 and 3 (changes inside a song), slice 4 | medium |
| ft_1_39 | Slice 2: the picture layout's preview tool and the medals | medium |
| ft_Y_19 | The manager's piece maker after step 2a | medium |
| ft_1_20 | Held items on the pointer (AC4); waits on the painter's cursor that carries an item | medium |
| – | The v18 save round: rhythm practice (core_01), the opacity steps of helper marks, the piece maker's wheel setting, the text settings (capitals or normal text, Estonian or English, per player) | large |
| core_01 slice d | Tempo latency calibration: a short tap-along at the start of each Tempo session (spike: 77 to 129 ms between runs, steady inside a run; `docs/hardware-notes.md`) | simple |
| ft_Y_06 | The real key lights are built (channel 0, velocity 1): the maintainer checks them on the keyboard | simple |
| ft_1_07 | The bare piano (AC11) | medium |
| ft_1_02b, ft_1_02d | The dev-server save of own pieces; per-player helper-mark strength and touch | simple |
| painter | The painter's R2 tags: the staff screens and the inventory sheet ([painter-project.md](painter-project.md) section 6) | medium |

**Gate in:** R1 done and the first playtest written. Met: R1 is done, because the game is already played and watched for bugs; playtest notes follow as they come.

**Save bump:** v18 is shared by rhythm practice, the opacity steps, the editor's wheel setting and the text settings; it lands as the profile document's version 2 (core_11.AC5). The first pull request to land owns it (d069).

**Design rule:** the hand-zone setting is a **list of zones**, so a USB drum kit later needs no save change.

**The maintainer by hand:** run the 0.1b zip once on a Windows PC; take one photo of a printed beginner sheet with the phone and read it through the piece maker's Import (ft_Y_18 step 0); the silent-light test on the EZ-220 (ft_Y_06); try learning a piece, Tempo mode and errands from home with the student; confirm the heatmap colours for a student.

## R3 "Characters"

**The characters and the teacher run as one programme** ([program-characters-teacher.md](program-characters-teacher.md)): stages 1 (foundations) and 2 (the gameplay MVP) make R3; stage 3 is R4 "Living characters".

**Theme:** characters met in the scenes of Keri, one after another: each teaches a part of a piece, the student practises it, then shows it in the character's tug of phrases (ft_1_21, d135). The parent tunes the numbers while watching, and the teacher brings sheets from lessons in with a phone.

| Content | What | Size |
|---|---|---|
| ft_1_21 | The piece pick of AC20 | medium |
| ft_1_21, ft_1_22 (d129, d132) | The other characters after Puuvaim and the Prangli fisherman, the border guard, the painter's look of each (after the maintainer says who they are) | large |
| ft_1_07 | Gameplay numbers on the admin hub; they override the content defaults | medium |
| – | Four original character songs of 8, 16, 24 and 32 bars, taught in levels by ft_1_32; the maintainer approves them | simple + human |
| ft_0_07, if the spike says yes | `SoundOutput` interface; gameplay sounds and drums from the EZ-220 | medium |
| ft_Y_18 | The teacher's phone: roles on the home port, the camera and the inbox, phone photos as rows of the manager's piece maker, into a curriculum, the week's summary | large |
| ft_Y_04 | MIDI import | medium |

**Gate in:** `openOverlay` from d070 built with its first user (met: practice uses it). The teacher's phone also waits on the maintainer's test photo (ft_Y_18 step 0).

**Save bump:** the admin settings are stored per device, outside the student's profile, with their own `schemaVersion`; anything in the profile is one step of the profile document (d069).

**Done when:** ft_1_21 AC1 to AC10 and AC19 to AC21 pass; a character's learn, practise, show plays end to end in the scenes of ft_1_19 with the virtual player (the demo's `challenge` scenario does for Puuvaim); ft_1_21.AC22 (the student understands learn, practise and show) is a playtest.

**The maintainer by hand:** confirm the challenge defaults; say who the characters are on Keri (ft_1_21); approve the four character songs; playtest, tuning on the admin page; the teacher's phone with a real sheet (ft_Y_18.AC7).

## R4 "Living characters"

**d132:** characters teach phrases of their style into a phrase book, the knowledge layer per player, question and answer as the advanced challenge, the birth month (ft_1_22 slices B and C, ft_1_23); one shared save round.

## R5 "The world"

**Theme:** the map of Keri becomes a small world: walk with the arrow keys and meet characters; their styles are the music styles of d132.

**Open (d112):** the game's world is a set of painted scenes on Keri (ft_1_19), opened from the map. A tile map walked with the arrow keys does not fit that world; nothing below is decided until the maintainer says how the world grows from scenes.

| Content | What |
|---|---|
| Phaser review R3 to R8 | A world base scene (PixelScene's full redraw does not suit scrolling), maps as content, events as data with a pure core interpreter, a loading scene, world save |

**Gate in:** R4 played; the cold start measured on a modest laptop (Phaser is 357 kB gzipped); tiles in outline style A.

**Save bump:** one, for the world state (position, events done, inventory).

**The maintainer by hand:** world design (how big, who lives there); piano keys as movement (d070: arrow keys now).

## Later pool

| Item | Gate | Note |
|---|---|---|
| two-player split, lit keys for the trainers (ft_1_29) | ft_Y_06's real output | |
| the autotrainer (ft_1_35) | the maintainer's word, once the core features are polished | designed |
| close-ups on Keri (ft_1_38) | its slice A turned into criteria | vision and slices written |
| the sea chart beyond Keri (ft_Y_16) | the world of Keri played | vision written |
| photo import in the Windows release (ft_Y_18 step 6) | the teacher's phone built | Audiveris on Windows, the photo calls in `pianor.ps1` |
| rhythm clock, USB drum kit | rhythm practice done; a drum kit tested (needs human) | Zones as a list (R2) make the kit cheap |
| ft_Y_14 seasonal and holiday looks for Keri's scenes | ft_1_14 built | Layers on the day phase through `sceneLook` (d097); weigh a seasonal public-domain piece first (AX-0) |
| EZ-220 command keys (hold an edge key, [key] labels on buttons, mode indicator), record in tempo | recording by playing done; a spec with the maintainer | the vim keys (ft_1_02e) can read its latched mode |
| earned trophies, medals, paintings in the room; piano upgrades with rank | the rank diploma done; a design pass (earned only, AX-2) | Awards as content, derived from progress so no save bump if possible |
| Android tablets | the maintainer decides | Reopens hosting: Web MIDI needs a secure context, a tablet on the LAN is not `localhost` (HTTPS, PWA) |
| ft_Y_07 content packs | none | Drops cloud sync (d068); file-based packs and save export/import only; the feature file changes when it is planned |

## What gates what

| Gate | Unblocks | Who |
|---|---|---|
| EZ-220 spike results (ft_0_01) | core_01 d (sections 1 to 6 done), ft_Y_06 lighting (needs the silent-light test), EZ-220 sounds, the trainers' lit-key games | the maintainer |
| Playtest after each release | the next release's priorities | the maintainer |
| The 0.1b zip run once on a Windows PC | the 0.1b draft release ([release.md](../release.md)) | the maintainer |
| One photo of a printed sheet read through Import (ft_Y_18 step 0) | the teacher's phone (R3) | the maintainer |
| One save bump per release (d069) | parallel save work in each release | each `[save]` pull request |
