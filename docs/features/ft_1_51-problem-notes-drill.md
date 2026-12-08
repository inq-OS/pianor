---
id: "ft_1_51"
title: "Problem notes and the note drill"
scope: "Everything the student reads (the note trainer and played pieces: practice, learning, first sight, characters' phrases) is kept per item and day; a grown-up's page ranks the notes read worst over the last days; the worst go into a drill of cards on the spaced schedule of core_15, asked in the note trainer; chords and the other trainers' items follow by the same record"
effort: "medium"
status: "slice 1 built (notes: the record from the trainer and played pieces, the ranking with the last days, the drill, the teacher's Notes page, the trainer's drill); slice 2 (chords) planned; playtest open (Human)"
completeness: 60
depends_on: ["ft_0_17", "core_15"]
---
# ft_1_51: Problem notes and the note drill

Index: [FEATURES.md](FEATURES.md). The maintainer asked to see which notes on the staff the student misses or reads slowly, from everything the student plays, and to drill those notes on a spaced schedule, as a deck of cards; and the same for the other trainers, each gathering from the whole game and read over the last days.

AX-0: the drill asks exactly the notes the student reads worst, so the time goes where reading is weakest. AX-1: a missed note comes back sooner, in the same drill and on the schedule; nothing is taken away. AX-2: the grown-up sees objective numbers (asked, missed, time); the student sees a count of cards, never a sentence.

## Rules

1. **The record.** An item is one thing the student is asked, keyed by kind and id (`note:65`); each keeps its asks and first-try misses per day (the last `daysKept` days), the answer times of its last `timesKept` answers right at once in a trainer, and how late its last right first presses came in played pieces. Kept in the knowledge document (core_14) as the optional field `record` (`src/core/trainer/noteBook.ts`, `noteDrill.ts`).
   - **The note trainer** (any step, and the drill): one ask per note shown; a wrong press is one miss per showing; a right key pressed with the wrong one takes the miss back (ft_0_17.AC8); the time from the note shown to the right key. Kept when a round ends or is left (`NoteTally`).
   - **Played pieces** (practice in Wait and Tempo, learning bar by bar, first sight, a character's phrases and the teaching run): every awaited note of a step is one ask a pass; a wrong press is a miss of the awaited note it was nearest; a Tempo note that ran out is a miss; a right first press keeps how late it came against the beat (0 when on time or early). A note played while its name is shown on the staff is not reading and is not kept (AX-0). Kept when the run ends, starts over or is left (`PieceNoteTally`, `PlaySession`'s `noteAnswers`, `notesReadInto`).
2. **Trouble.** A note asked at least `minAsked` times in the days read is ranked by its miss share plus `slowWeight` times its slowness: in the trainer how many times the student's own median answer time (the median of the notes' medians), less one; in pieces how much later than the student's median lateness, in `lateScaleMs`; the larger of the two. A note never right at once counts as twice as slow. Fewer asks: listed after the ranked notes, unranked. `noteTrouble`.
3. **The Notes page** (a grown-up's, plain, words allowed, d145, d338): the teacher's toolbar on a player opens it. The left page lists the notes asked in the days read, worst first: note, asked, missed share, the trainer's median time, the pieces' median lateness; a note in the drill is marked `*`. The right page chooses the days read (the last 7, the last 30, the default, or all kept), shows the drill (its notes and how many are due today), and the next `drillAdd` worst notes not in it yet, which **Add** puts in (the list is the preview, d286); **Empty** takes the note cards out. `TeacherNotesScene`.
4. **The drill deck.** Each note in the drill is a card with an FSRS schedule (`src/core/recall/fsrs.ts`, core_15), first due the moment it is added. A card is rated once a day, by its first answer in a drill on a day it is due, by core_15 rule 3 (wrong first: again; slower than `hardAbove` times the student's median: hard; faster than `easyBelow` times it: easy; else good).
5. **The drill** (the student's): a cards button with the number due today stands on the note trainer's toolbar once the drill holds a note. It asks the due cards, most overdue first, then, when fewer than `drillSize` are due, the cards with the weakest recall, up to `drillSize`. A missed note comes back `returnGap` notes later, at most `maxReturns` times in one drill; a note named right at once leaves the queue. The drill ends when the queue is empty; it has no lives, and the hearts become the count of cards left. XP as in the trainer (ft_0_17.AC13). The staff is the smallest step's staff that holds every note of the drill (ft_0_17.AC7).
6. `AX-3 provisional:` every number in `NOTE_RULES` (`timesKept` 9, `daysKept` 120, `minAsked` 3, `slowWeight` 0.5, `lateScaleMs` 500, `drillAdd` 8, `drillSize` 12, `returnGap` 3, `maxReturns` 3), the windows 7 and 30 days, lateness as the pieces' slowness (a reaction time in a piece is not comparable), the rating factors (core_15's), notes kept by key so a key read in either clef counts as one note, extra cards not reviewed on a day they are not due, and only the grown-up adding cards. TODO(R2): set them from the first weeks of the student's drill.

## Slices

| Slice | What | Effort |
|---|---|---|
| 1 | Notes: the record from the note trainer and played pieces, the ranking over the last days, the drill, the Notes page | medium |
| 2 | Chords: the chord trainer's chords and the chords of played pieces in the same record (`chord:<id>`), their page and drill in the chord trainer | medium |
| 3 | The other trainers' items (intervals by ear, scales, first sight) by the same record, as their trainers' rules allow | medium |

TODO(R2): slice 2, then slice 3 (the maintainer asked for the same data-based approach in every trainer).

## Acceptance criteria

- **ft_1_51.AC1** A note shown in the trainer is kept on its day: one ask; a first press that is wrong is one miss however many wrong presses follow; a right first press keeps its answer time; a right key pressed with the wrong one takes the miss back. A note of a played piece is kept the same way, once a pass, with its lateness; a note read off its shown name is not kept.
- **ft_1_51.AC2** The notes are ranked worst first by misses and slowness against the student's own median, over all days kept or the last days only; a note asked fewer than `minAsked` times is not ranked.
- **ft_1_51.AC3** Add puts the worst notes not yet in the drill into it, due at once; Empty takes every card out; the record stays.
- **ft_1_51.AC4** A drill asks the due cards most overdue first, fills up to `drillSize` with the weakest cards, brings a missed note back `returnGap` notes later at most `maxReturns` times, and ends when its queue is empty, with no lives lost.
- **ft_1_51.AC5** A due card's first answer of the day reschedules it by FSRS from the derived rating; a second answer that day, or an answer to a card not due, does not.
- **ft_1_51.AC6** The teacher's Notes page lists a player's notes and the drill, and its Add and Empty buttons change the drill; the note trainer shows the drill's button only when the drill holds a note.
- **ft_1_51.AC7** [human] The student plays a week of drills on the real keyboard and the maintainer reads the Notes page.
