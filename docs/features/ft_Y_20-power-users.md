---
id: "ft_Y_20"
title: "Power users"
scope: "A parent or tester whose player the admin marked, and who protects that player with their own password, sees everything the game has, closed and in-development parts included, and runs the errand manager; a mark without a password gives nothing"
effort: "medium"
status: "in progress; the rule, the per-device marks and full access to closed scenes, every character and draft teaching built (the scenes' wiring has no test of its own yet); the players' own passwords, the admin's tick and the errand manager's move wait on their slices"
completeness: 40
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
5. **The errand manager** (ft_Y_17) belongs to a power user, behind that player's own password, and no longer to the teacher's screen.

## Acceptance criteria

- **ft_Y_20.AC1** A marked player with no password is no power user; with a password on, a power user; with the password turned off again, no power user.
- **ft_Y_20.AC2** A missing, damaged or unknown marks record marks nobody.
- **ft_Y_20.AC3** A player not yet worked out has no full access, and unmarking takes full access away at once.
- **ft_Y_20.AC4** A power user has every scene open, a closed one included; any other player only the scenes not closed.
- **ft_Y_20.AC5** The admin's player table ticks a player as power user after a confirmation, and the tick shows the mark.
- **ft_Y_20.AC6** The errand manager opens for a power user after their own password and is gone from the teacher's screen.

## Plan

1. Built: the rule and the marks record (`src/core/admin/powerUsers.ts`), the marks on the device's store with the rule's cache (`src/io/admin/powerUsers.ts`, `ctx.powerUsers`), worked out on every adopted player (`ProfileService.onActivePlayer`), and full access to closed scenes, every character and draft teaching in place of the tester name.
2. The players' own passwords plug in as `hasActivePassword` in `src/main.ts` (until then no player has one, so nobody is a power user), and their changes call `refresh`.
3. The admin's player table gets the tick (`ctx.powerUsers.isMarked`, `setMarked`) and drops a deleted player's mark.
4. The errand manager moves from the teacher's screen to the power user, behind a gate with the player's own password; its AC9 rule (no helper with the default teacher password) becomes the power user's own password.

## TODO

- TODO(builder, R2): plan step 2, wiring the players' own passwords into `createPowerUsers` in `src/main.ts` and calling `refresh` after a password change, once that slice is on main.
- TODO(builder, R2): plan step 4, the errand manager behind the power user's own password (a gate scene on `PasswordGateScene`), the teacher's Home button gone, `tests/e2e/errands-home.spec.ts` moved to a power user (AC6).
- TODO(architect, R2): AX-3 provisional: in-development parts are the closed scenes, every character and draft teaching; a release build leaves draft pieces out of the bundle, so a power user sees drafts only where the build carries them. Decide whether the release should carry drafts for power users.
