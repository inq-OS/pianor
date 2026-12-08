---
id: "ft_1_51"
title: "Problem notes and the note drill"
scope: "The note-name trainer keeps each note's asks, first-try misses and answer times; a grown-up's page ranks the notes the student reads worst; the worst go into a drill of note cards on the spaced schedule of core_15, asked in the trainer until each due note is named right"
effort: "medium"
status: "built: the per-note record, the ranking, the drill deck and queue, the teacher's Notes page and the trainer's drill; playtest open (Human)"
completeness: 90
depends_on: ["ft_0_17", "core_15"]
---
# ft_1_51: Problem notes and the note drill

Index: [FEATURES.md](FEATURES.md). The maintainer asked to see which notes on the staff the student misses or reads slowly, and to drill those notes on a spaced schedule, as a deck of cards.

AX-0: the drill asks exactly the notes the student reads worst, so the time goes where reading is weakest. AX-1: a missed note comes back sooner, in the same drill and on the schedule; nothing is taken away. AX-2: the grown-up sees objective numbers (asked, missed, time); the student sees a count of cards, never a sentence.

## Rules

1. **The record.** Every note the note trainer shows (any step, and the drill) is kept by key (MIDI): how often it was asked, how often the first press was wrong, and the answer times of its last `timesKept` names read right at once, from the note shown to the right key. A wrong press counts once per showing; a right key pressed with the wrong one takes the miss back (ft_0_17.AC8). Kept in the knowledge document (core_14) as the optional field `notes`, written when a round ends or is left. `src/core/trainer/noteDrill.ts`.
2. **Trouble.** A note asked at least `minAsked` times is ranked by its miss share plus `slowWeight` times how much slower its median time is than the student's own (the median of the notes' medians); a note never named right at once counts as twice as slow. Fewer asks: listed after the ranked notes, unranked. `noteTrouble`.
3. **The Notes page** (a grown-up's, plain, words allowed, d145, d338): the teacher's toolbar on a player opens it. The left page lists the notes, worst first: note, asked, missed share, median time; a note in the drill is marked. The right page shows the drill: its notes, how many are due today, and the next `drillAdd` worst notes not in it yet, which **Add** puts in (the list is the preview, d286) and **Empty** takes out. `TeacherNotesScene`.
4. **The drill deck.** Each note in the drill is a card with an FSRS schedule (`src/core/recall/fsrs.ts`, core_15), first due the moment it is added. A card is rated once a day, by its first answer in a drill on a day it is due, by core_15 rule 3 (wrong first: again; slower than `hardAbove` times the student's median: hard; faster than `easyBelow` times it: easy; else good).
5. **The drill** (the student's): a cards button with the number due today stands on the note trainer's toolbar once the drill holds a note. It asks the due cards, most overdue first, then, when fewer than `drillSize` are due, the cards with the weakest recall, up to `drillSize`. A missed note comes back `returnGap` notes later, at most `maxReturns` times in one drill; a note named right at once leaves the queue. The drill ends when the queue is empty; it has no lives, and the hearts become the count of cards left. XP as in the trainer (ft_0_17.AC13). The staff is the smallest step's staff that holds every note of the drill (ft_0_17.AC7).
6. `AX-3 provisional:` every number in `NOTE_RULES` (`timesKept` 9, `minAsked` 3, `slowWeight` 0.5, `drillAdd` 8, `drillSize` 12, `returnGap` 3, `maxReturns` 3), the rating factors (core_15's), notes kept by key so a key read in either clef counts as one note, extra cards not reviewed on a day they are not due, and only the grown-up adding cards. TODO(R2): set them from the first weeks of the child's drill.

## Acceptance criteria

- **ft_1_51.AC1** A note shown in the trainer is kept: one ask; a first press that is wrong is one miss however many wrong presses follow; a right first press keeps its answer time; a right key pressed with the wrong one takes the miss back.
- **ft_1_51.AC2** The notes are ranked worst first by misses and slowness against the student's own median; a note asked fewer than `minAsked` times is not ranked.
- **ft_1_51.AC3** Add puts the worst notes not yet in the drill into it, due at once; Empty takes every card out; the record stays.
- **ft_1_51.AC4** A drill asks the due cards most overdue first, fills up to `drillSize` with the weakest cards, brings a missed note back `returnGap` notes later at most `maxReturns` times, and ends when its queue is empty, with no lives lost.
- **ft_1_51.AC5** A due card's first answer of the day reschedules it by FSRS from the derived rating; a second answer that day, or an answer to a card not due, does not.
- **ft_1_51.AC6** The teacher's Notes page lists a player's notes and the drill, and its Add and Empty buttons change the drill; the note trainer shows the drill's button only when the drill holds a note.
- **ft_1_51.AC7** [human] The child plays a week of drills on the real keyboard and the maintainer reads the Notes page.
