---
id: "ft_1_79"
title: "Six skills that level up and feed the rank"
scope: "Reading, rhythm, technique, ear, theory and pieces each gather the XP of what trains them, with a level and a bar of their own on the player's card, in the trainers and at the end of a play; the rank is their sum; a level reached is an event a later choice can listen to"
effort: "medium"
status: "built: the counting, the player's card, the level reached in a trainer, the session's summary and the results of a piece; left: the choice at a level (nothing designed here), the ear trainer's own level made one with the Ear skill, painted symbols"
completeness: 70
depends_on: ["ft_0_10", "ft_1_47", "core_22"]
---
# ft_1_79: Six skills that level up and feed the rank

Release R2. Index: [FEATURES.md](FEATURES.md). What an exercise or a play pays is [ft_0_10](ft_0_10-progression.md)'s; this feature only says where that XP goes ([d361](../decisions/game.md#d361)).

One total hides what was trained. AX-2: six bars of their own give the student something to raise next, and the shortest one shows what was left out. AX-0: a skill rises only by playing it, so a student who wants a level there trains it. No XP is made here: the same XP is counted twice, once in its skill and once in the rank.

## Rules

1. **Six skills,** the axes of the skill chart ([ft_1_47](ft_1_47-skill-chart.md)): reading, rhythm, technique, ear, theory, pieces. All XP goes into one of them, and the player's XP is their sum, so the rank ([ft_1_09](ft_1_09-rank-shield.md)) and everything that reads it stay as they were.
2. **What trains which** (`skillOfItem`, `skillOfTopic`, `skillOfLadder` in `src/core/progression/skillLevels.ts`):

   | Skill | Fed by |
   |---|---|
   | Reading | note names, First sight, exchanges on a reading or steps and leaps ladder |
   | Rhythm | the steady beat, the rhythm trainer once built ([ft_1_78](ft_1_78-rhythm-trainer.md)), half of a piece played in Tempo mode, exchanges on note values |
   | Technique | scales, triads and the scale switcher, touch |
   | Ear | the ear trainer, and Learn's quests played from hearing (a wrong note found, notes put back) |
   | Theory | chords and the changes between them, transposing, endings, major and minor, the test, lessons and Kiur's questions |
   | Pieces | pieces, the parts learned on the way, tugs, exchanges from the book |

   A lesson or a question on another skill's topic (note reading, rhythm, the ear, how the hands play) feeds that skill instead.
3. **A level** takes 50 XP more than the one before (50, 100, 150, ...), from level 1 on, with no last one: the first come within a sitting or two, and pieces keep every skill open once its exercises are used up.
4. **Never less.** XP and levels only grow (AX-2). XP earned before the skills were counted is shared out by what the save still tells (First sight's passages, then how often each kind of item was answered right) and written down with the next XP.
5. **Where it shows.** The player's card has the rank and a row per skill; a pressed row shows the skill's concept ladders, a dot a level, what else the save counts of it, and a button to what trains it: Kiur's questions when some are due, else its trainer (the pieces, when the teacher took that trainer off the stand). A trainer shows a level reached at once, by the skill's symbol and number, a new rank before it; lessons, Kiur's questions, his tunes and the test show it on the card only. The session's summary shows the skill's bar; the results of a piece show a new rank and each skill that rose, by symbol and number.
6. **A choice at a level** is a hook and nothing more: `SkillLevelUp` (`skill`, `from`, `to`) is one of progression's events, and each skill's level is read from `ProgressSummary.skills`. What is chosen, if anything, is designed with the island ([ft_1_38](ft_1_38-close-ups-on-keri.md)).

`AX-3 provisional:` which exercise feeds which skill, the half of a Tempo play, and the 50 (`SKILL_LEVEL_STEP`).

## Acceptance criteria

- **ft_1_79.AC1** Every kind of XP goes into one skill, and the skills' XP is the player's XP (`src/core/progression/skillLevels.test.ts`).
- **ft_1_79.AC2** Each level takes 50 XP more than the one before, with no last one.
- **ft_1_79.AC3** An older save's XP is shared out whole, once, and no skill ever loses any.
- **ft_1_79.AC4** A skill that rises is reported with the level it came from and the one it reached.
- **ft_1_79.AC5** The player's card shows the rank, and each skill with its level, a bar and the XP toward the next (`tests/e2e/skills.spec.ts`).
- **ft_1_79.AC6** A pressed skill shows its concept ladders and counts, and its button opens what trains it.
- **ft_1_79.AC7** A skill that rises in a trainer is shown there at once, the session's summary shows the skill's level and bar, and a piece's results show what the play raised.

## TODO

- TODO(R2): the ear trainer keeps a level of its own from its ear points (ft_1_10), beside the Ear skill's: show the skill there and let the points go, with no student ending on a lower number than before.
- TODO(R2): a lesson, Kiur's questions, his tunes and the test show a level reached at their end too (`risen`), where a stop is made anyway.
- TODO(R2): on the card the right arrow goes from a skill's row to its train button (today it reaches Close).
- TODO(painter, R2): Kiur's head on the train button when it opens his questions.
- TODO(painter, R2): the six symbols, large enough to tell apart at a glance on the card and in a level reached (reading's is a note, as is rhythm's).
- NEEDS-HUMAN: whether the first levels come at a good pace for a student who plays most days, once some weeks of play are kept.
