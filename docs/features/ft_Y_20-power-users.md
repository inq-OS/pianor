---
id: "ft_Y_20"
title: "Power users"
scope: "A parent or tester whose player the admin marked, and who protects that player with their own password, sees everything the game has, closed and in-development parts included, and runs the errand manager; a mark without a password gives nothing"
effort: "medium"
status: "in progress; the rule, the per-device marks, full access to closed scenes, every character and draft teaching (the scenes' wiring has no test of its own yet), the players' own passwords wired in (d316) and the errand manager behind the power user's own password built, and the admin's tick on a player's own admin page"
completeness: 75
depends_on: ["ft_1_07", "ft_1_19", "ft_Y_17"]
---
# ft_Y_20: Power users

Decision: [d317](../decisions/game.md#d317). Index: [FEATURES.md](FEATURES.md). Builds on the admin page ([ft_1_07](ft_1_07-profile-selection-and-room.md)), the closed scenes of Keri ([ft_1_19](ft_1_19-scenes-on-keri.md), [d113](../decisions/game.md#d113)) and errands from home ([ft_Y_17](ft_Y_17-errands-from-home.md)).

AX-0: a power user is an adult or a tester; nothing here reaches the student's play, and the student never gets a power user's access by accident. AX-2: nothing about it is shown to a player who is not one.

## Rules

1. **The rule.** A player is a power user only while the admin has marked them **and** their own password is on (`isPowerUser` in `src/core/admin/powerUsers.ts`). Marked with no password: no power user; a password set: power user; the password turned off again: no power user. A child who reaches a parent's player while it is open cannot keep its access by turning the password off.
2. **The mark** is a per-device record outside every player's profile (`pianor-admin/power-users`, schema version 1: the marked player ids), like the admin's password record, so an exported player never carries one. A missing, damaged or unknown record marks nobody. The admin sets it with a tick in the admin's player table, asked for confirmation first.
3. **Worked out when a player is adopted** (a switch, a rename, an import, a delete), when a mark changes and when a password changes (`refresh` in `src/io/admin/powerUsers.ts`); scenes read the last answer (`fullAccess`, `src/game/fullAccess.ts`). A player never worked out has no access, so a slow or failed lookup fails closed.
4. **Full access** (now): every scene of Keri, a closed one included (`openScenes`); every character in every scene; a character's offer to teach a draft piece. This replaces the player named `tester`.
4a. **Keri as a student sees it.** A student's face in a red cap at the top of the map and of every scene, left of the auto-player's hand and for a power user only, turns the full access of rule 4 off on Keri and is lit while it is: the scenes open to a student, the characters who stand there at that hour for this player (its own practice counts, [ft_1_25](ft_1_25-world-state-and-presence.md)), and only the pieces a student is taught (`seesAllOfKeri`). Pressed again, everyone is back; it is greyed and takes no press while somebody talks or plays there. The errand manager and the auto-player stay. It holds from scene to scene until the game is closed, and nothing of it is saved (AX-3 provisional).
4b. **Who is in a scene, by hand.** A person with a plus left of the student's face, in a scene of Keri and for a power user only, drops a panel with the face of every character and wanderer: lit while in the scene, faded while not, shut where the scene has no free place, and with a red cross where they never come to it (the oak spirit lives in the knoll's tree). A press brings one here or sends one away at once, in the picture, in the scene's music and in who can be spoken to (`castNow` in `AdventureScene`, `src/core/island/sceneCast.ts`); the panel's last button gives back who stands there by the day. A scene with a ground (ft_1_24.AC10) takes as many as it has places to walk to, one without one a person a place. It works over rule 4 and over rule 4a alike, and turning the student's face begins again from who stands there. Each scene keeps its changes, over the map and the piano too, until the player is back in the room; the changes themselves are never saved. A wanderer brought on a day it does not come asks for nothing; a talk with a character brought here is as any talk of this player. The button is lit while anything is changed; the panel stays open beside the scene, a press on somebody in the picture closes it as the talk opens, and Esc closes it first. AX-3 provisional: until the room, and a scene at a time.
5. **The errand manager** (ft_Y_17) belongs to a power user, behind that player's own password, and no longer to the teacher's screen. A power user's desk in the room is always the parent's desk: pressed, it opens the errand manager with no second password (they gave it to play as themselves; Back returns to the room); any other player's desk is the student's board (ft_Y_17). The errand manager's Characters opens the character dashboard for every player of the laptop (ft_1_50.AC10) on the power user's own password; a player who is no power user never reaches it.

## Acceptance criteria

- **ft_Y_20.AC1** A marked player with no password is no power user; with a password on, a power user; with the password turned off again, no power user.
- **ft_Y_20.AC2** A missing, damaged or unknown marks record marks nobody.
- **ft_Y_20.AC3** A player not yet worked out has no full access, and unmarking takes full access away at once.
- **ft_Y_20.AC4** A power user has every scene open, a closed one included; any other player only the scenes not closed.
- **ft_Y_20.AC5** The admin's player table ticks a player as power user after a confirmation, and the tick shows the mark.
- **ft_Y_20.AC6** The errand manager opens for a power user from the main menu's gear after their own password (from the desk see AC7) and is gone from the teacher's screen.
- **ft_Y_20.AC7** A power user's desk in the room always opens the errand manager, with or without a list from home and with no second password, and Back returns to the room; any other player's desk is the student's board from their first list on.
- **ft_Y_20.AC8** (built) The student's face on the map and in a scene leaves a power user only what a student sees there now, is lit while it does, and brings everyone back; no other player has it. An end-to-end test reaches it from the menu.
- **ft_Y_20.AC9** (built) A power user brings a character into the scene they stand in and sends one away; the figures, the music and the talks follow at once, a full scene or a place they never come to refuses, one press gives the day's cast back, and nothing of it is saved or left once they were in the room; no other player has it. An end-to-end test reaches it from the menu.

## Plan

1. Built: the rule and the marks record (`src/core/admin/powerUsers.ts`), the marks on the device's store with the rule's cache (`src/io/admin/powerUsers.ts`, `ctx.powerUsers`), worked out on every adopted player (`ProfileService.onActivePlayer`), and full access to closed scenes, every character and draft teaching in place of the tester name.
2. The players' own passwords (d316) plug in as `hasActivePassword` in `src/main.ts`, and their changes call `refresh` through `profileLocks.onChange` (built).
3. The admin's page of a player has the tick (`ctx.powerUsers.isMarked`, `setMarked`), and deleting the player drops the mark. **Built** (`src/game/AdminPlayerScene.ts`).
4. Built: the errand manager (`TeacherHomeScene`) is gone from the teacher's screen and sits under the main menu's gear, shown only while the active player is a power user; it opens through `PowerUserGateScene` with that player's own password for 30 minutes (`src/io/admin/powerUserLock.ts`, `ctx.powerLock`), shuts when another player becomes active or the mark or password goes, and shuts on its Back and on the lock on its toolbar, so a child at the main menu never finds it open. Its toolbar holds the pages it opens that are not about errands (Characters, Exchange, the timing lab) as pictures with their names as tooltips, beside the lock, so the left page's buttons never run into the right page's phones; a line of buttons too wide for the left page goes on to the next line (`AX-3 provisional:` the pictures are the game's own used again: a face for Characters, a metronome for the timing lab).

## TODO

- AX-3 provisional: in-development parts are the closed scenes, every character and draft teaching; draft pieces ride in every build, the release too, and show only to a power user ([release.md](../release.md)).
- NEEDS-HUMAN: a power user's desk always opens the errand manager, so lists sent to a power user show on no board of theirs. Decide whether a power user who is also a student needs a way to their own board.
