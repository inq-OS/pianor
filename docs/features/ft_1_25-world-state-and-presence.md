---
id: "ft_1_25"
title: "World state and who is where today"
scope: "Per player: flags, items, characters met and taught, cool-downs, the teacher's visits, as one versioned document; one pure function gives every character's presence today (scene, path on the map, arriving or leaving) from practice, eligibility, cool-downs, the curriculum and a seeded daily draw; Kiur's heads-ups; a simulator that runs 30 days of a made-up student"
effort: "medium"
status: "in progress: world document, presence, places by what a character likes (AC7), habits and moves after ten minutes of practice (AC8, AC9), cool-down, teacher's boat, simulator and Kiur's heads-ups built (ft_1_27); left: walkers on the map (ft_1_24), a chance per character, characters saying what they wait for"
completeness: 85
depends_on: ["core_11", "ft_1_21", "ft_1_22"]
---
# ft_1_25: World state and who is where today

Per player one versioned world document; one pure function says where every character is today. Stage 1 or 2 of the [characters and teacher programme](../architect/program-characters-teacher.md); d132.

## Rules

- `src/core/island/presenceRules.ts`: `presence(input, rules)` (contract A.9) with `eligible` (practice threshold `meet.practiceMinutes`; after a lost tug `meet.cooldownCleanPlays` clean plays of its piece since, from `cleanPlaysSinceLostTug`; never the teacher), `turnsUp` (seeded draw per character and day, `appearChance`; never more than `maxDaysAway` days in a row away, and a day it comes for that starts the wait again, so it comes at most 5 points in 100 more often than set), the scene on its own seeded stream (below), and `teacherBoat` (on the map `boatDays` before the next curriculum deadline, 1 on the day). The boat also comes for every `test` entry in the calendar (`teacherDays`), so `askForTest` brings her that day (AC4).
- **Characters move round the island** ([d376](../decisions/game.md#d376)), each drawn to the places that suit it; `src/core/island/haunts.ts`, for characters and wanderers alike. A scene says in `content/world/keri.json` which part of the island it is in (`area`) and what it is (`kinds`: water, nature, village); a character says in its file what it `likes`, a weight per kind (one not named weighs 1), and may name the only `scenes` it goes to (the oak spirit: its knoll). Each day `drawScene` draws a part of the island by the best liked kind there, then a scene in it, among the open scenes only. So a new scene needs only its own data (these two fields, two standing places with one near, and where it is in both languages, `map.scene.<scene>.at`; the content tests ask for them) and no change to a character, and three scenes of the docks do not make the docks three times likelier. A character stands on its own place in a scene (`places` in its file), else on the scene's last; a wanderer on the first near one; a test keeps any two apart.
- Of the open scenes the knoll and the crossroads are nature and the plaza is the village; only the docks are at the water. The fisherman (water 6, nature 3) is met on about 52 days in 100: 22 on the knoll, 23 at the crossroads, 7 on the plaza; once the docks open, nearly half of his days are there. The traveler (village 4) spends about two visits in three on the plaza. AX-3 provisional: the weights.
- **Habits** ([d377](../decisions/game.md#d377); `src/core/island/habits.ts`): a character's file, or a wanderer's, may name `habits`, each the weights it gives some kinds of place `when` the sky (dawn, day, dusk, night) and the wind are right and `after` the student has played enough for it (minutes in all, pieces learned, a phrase of the character taught, the character made well once); the later in the list is the stronger. A habit only pulls: at any hour everybody who comes that day can be met somewhere, since a student who always plays at five would never meet a character of the mornings. What the student must do is always playing, never waiting, and it opens a habit for good (a learned piece taken out of the game no longer counts). The fisherman: the fire at dusk and night, the village and neither water nor fire in a storm, at any hour, the village by day too once he was made well. The traveler: the fire at dusk and night, shelter in the village in a storm, nature too once three pieces are learned. The oak spirit has none: it is a tree. AX-3 provisional: the habits and their weights.
- **They move on when the student has played** (d377): each `MOVE_MINUTES` (10) of practice in a day the characters here draw their scenes anew (`sceneAt`; the same day and move give the same answer), so somebody is somewhere else after more than half of the moves. By the clock nobody would see it: sessions are short. An outing is settled in the room, before the student steps out (`castHere`), and holds until they are back in it, so nobody moves, or changes habits, while they are on the island. Who comes on a day, the hours the teacher sets and the piece a wanderer asks for do not change with a move.
- `meetCharacter` and `recordTug` (a lost tug keeps `lastLostTug { piece, at }`) keep the world document (A.8, core_11's `world` document, still version 1).
- `cleanPlaysSince` (`src/core/curriculum/fromLog.ts`) counts clean whole-piece plays after the tug; `src/core/progression/practiceTime.ts` gives practice minutes from the log's bars (a pause over two minutes counts nothing).
- `presence` fills `headsUps`: the teacher's boat first (`kiur.headsUp.teacher.boat`, `.landed` on the day), then each character in a scene (`headsUpLine`): its own line for that scene (`kiur.headsUp.<character>.<scene>`), else its line for any (`kiur.headsUp.<character>`, with the scene's `map.scene.<scene>.at` in it); a content test fails a character or a scene without its words. In the room Kiur tells of the characters standing in a scene now, one on each return to the room and nobody twice at the same place in a day (one that moved on is told of again, AC8), before a boat still coming and after the teacher landed and the helper's note (`roomTalk`). Which one Kiur says: `kiurSays` (ft_1_27).
- The teacher's cast ([ft_1_37](ft_1_37-teacher-runs-the-cast.md), d298): a character off, with chance 0 or on a weekday not its own is away; on its days it draws with its own chance, and the longest wait counts only its days (`castSettingOf`, `longestWait`).
- Numbers in `content/world/presence.json`. Simulator: `npx tsx tools/presence/simulate-cli.ts [seed] [days]`.
- AX-3 provisional: chance 0.5, three days, seven boat days, two-minute session gap; every character is `present` (arriving and leaving come with the walkers, ft_1_24).

## Acceptance criteria

All AX-3 provisional until built and tried; numbers are content, not code.

- **ft_1_25.AC1** The world document (core_11) holds flags, items, characters met with what they taught, cool-down starts and the teacher's visits; what can be derived from the logs is not stored.
- **ft_1_25.AC2** Presence is a pure function of (player, date, practice records, world document, curriculum) to each character's place today; the same day gives the same answer; a character appears only after its practice threshold and at most three days in a row without appearing once eligible.
- **ft_1_25.AC3** After a lost tug the character is absent until the piece has been played clean three more times in the room (practice records, never hours).
- **ft_1_25.AC4** The teacher's boat has a place on the map from the next curriculum deadline; she lands on the deadline day (or the day the student asks for the test).
- **ft_1_25.AC5** Kiur gives one heads-up per visit to the room about a present character and the scene ("I saw someone with a guitar case at the docks"), through string keys.
- **ft_1_25.AC6** A simulator (`tools/`) runs 30 days of a made-up student's practice and prints who appeared where, to tune the numbers.
- **ft_1_25.AC7** A character is met in different scenes on different days, most often in the kinds of place it likes, only in open ones, and a new scene draws the characters it suits by its own data alone (d376).
- **ft_1_25.AC8** After each ten minutes of practice in a day the characters may be in other scenes when the student next leaves the room, by what draws them at that hour and in that weather; nobody moves while the student is out, and no hour leaves a character of the day nowhere to be met.
- **ft_1_25.AC9** A habit that waits for the student opens once they have played what it asks for, and never closes again.

## Parts

- TODO(R3): the game reads `presence` for every player since ft_1_37 (`castToday`; a power user (ft_Y_20) and `?actors=1` still see every character), and the teacher sets each character's days and chance there. Still to do: a character's own chance in its file, instead of the one `appearChance` for all.
- TODO(R3): the characters seen walking on the map to their new places as the student steps out after a move (ft_1_24's map walkers), and arriving in the scene.
- TODO(R3): a character says in its talk what it waits for (its next `after`), as a line of the kinds of ft_1_22.AC14, so the student knows what playing opens.
