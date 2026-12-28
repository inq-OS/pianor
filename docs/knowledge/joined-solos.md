# A solo joined from phrases

How a character could improvise over a beat by joining phrases from a library: what real solos do, a trial of ours, and what readers made of it. Read it before changing the saxophone or building the border guard's jazz ([ft_1_82](../features/ft_1_82-characters-hum.md) slice 4), a partner who trades bars ([ft_1_81](../features/ft_1_81-backing-tracks.md)) or any music that makes itself up over chords in time. **Built from it:** the saxophone over the backing tracks (`src/core/solo/`, ft_1_81 rule 20), whose engine is the trial's; and the lines the border guard makes up in the quiet music of a scene (`src/core/voices/jazz.ts`, ft_1_82 rule 18); in the student's band nothing of it is heard yet. The trial's clips are in the project's files, `phrase-map/`. The sources are in the [research library](research-library.md), "Solos joined from phrases".

**How sure it is.** The measures are counted from written-out solos. The marks come from reviewer agents who read notes and heard nothing. Nobody has judged the clips by ear.

## 1. What real solos do

Counted from 207 swing and cool solos of the Weimar Jazz Database (4,477 phrases, 100 to 240 beats a minute; numbers only, no solo is kept in the repository).

| What | Count | So |
|---|---|---|
| A phrase's length, at 10, 25, 50, 75 and 90 in a hundred | 5, 8, 13, 23, 35 notes; 1.8, 3.5, 6.3, 11.5, 17 beats | lengths are drawn from this row, never all alike |
| From a phrase's last note to the next phrase, the same way | 1.5, 2, 2.8, 4, 5.5 beats | **phrases are parted by a breath** and need nothing written between them |
| Where a phrase begins and ends in the bar | almost evenly anywhere | no phrase is tied to bar lines |
| The next phrase begins within five half steps of the last note | 62% (47% if phrases were shuffled) | near, but freely |
| The move over a chord change inside a phrase is two half steps or less | 61% | **the joint is here**, where the chord changes under a running line |
| Notes on the beat that belong to the chord | 55% | far from always |
| Four notes in a row taken up by the next phrase | 36% (31% if shuffled) | exact echoes are rare; an idea comes back changed |
| Over the whole solo | no denser later; a little higher, highest at 70 to 80% of the way | a plan from sparse to peak is weak in real solos |
| Note lengths | eighths 60%, triplets 15%, sixteenths 9%, quarters 11%; seldom more than five even eighths in a row | **even eighths give a program away** |

## 2. What was tried

1. **The library:** 333 cells of half a bar or a bar, written by us, each stored as half steps over a chord's root with the kind of chord it fits (seven kinds). So one cell serves every key and every place of the form. Some fit more than one chord: a line over D minor also fits G7.
2. **Joining:** a phrase is a way through the cells over the chords ahead. A joint weighs more the nearer the two notes are, and the exact chain of core_21 draws a whole way that ends on a note to rest on. Of 24 drafts the best is kept: no long scale, no circling, no cell just heard. The last note before a joint may lean into the next from a half step away.
3. **Rhythm:** after a few even eighths a beat turns into a triplet, bites into the note above or holds.
4. **An idea that comes back:** a short riff may open the solo; it is said again over the chord sounding then, returns after some lines, and the opening of an earlier phrase may be taken up moved, thinned, turned or half a beat later.

A solo of 16 bars takes a few milliseconds.

## 3. What readers made of it

Solos of 16 bars read blind as notes. In the fairest round ours were made over the very chords of the real ones, the chords spelled alike:

| | Fine | Line, of 5 | Hangs together, of 5 | Swing, of 5 | Taken for a person |
|---|---|---|---|---|---|
| Ours, joined | 13 of 14 | 3.9 | 3.4 | 3.9 | 2 of 14 |
| Real solos | 8 of 10 | 3.3 | 3.2 | 3.9 | 10 of 10 |
| Ours, a note in six spoiled | 0 of 3 | 2.0 | 2.0 | 3.0 | 0 of 3 |

Three rounds before, on progressions of our own, while the engine was being mended (readings, some solos read twice):

| | Fine |
|---|---|
| Joined, with ideas that come back | 30 of 34 |
| Joined, new lines only | 23 of 26 |
| The same cells in a row, not joined | 8 of 11 |
| Real solos | 26 of 26 |
| The phrases a trade plays today (ft_1_81; made for reading, not for swing) | 0 of 8 |
| Spoiled | 2 of 15 |

- **As pleasant to read as real solos, and still told from them every time.** Real ones are uneven: a fragment, a rough note, a long silence, a held note against the chord. Ours are even and correct.
- **The library makes the style, the joints make the line, the idea that comes back makes the story.** Cells in a random row already read as swing; without a riff the mark for hanging together stayed near 3.
- **What readers marked down:** the same riff rhythm four or five times in 16 bars, a riff of equal long notes, a held note that rubs against the chord. So there are 61 riffs now, no rhythm on more than four of them, and a chorus opens with another rhythm than the last four did. One reader marked every riff alone and passages over the game's own tracks, not told which were new or spoiled: all 26 new riffs, all 35 older ones and all 13 passages were fine, and all 9 spoiled items were marked down.

**Skill as a setting works.** One player in three settings over the same chords: 66 cells in a random row; 126 joined; all 285 there were then joined with ideas that come back. Two readers named the accomplished one in 7 of 8 groups (chance 1 in 3) and got all three right in 4 of 8 (chance 1 in 6); each setting was fine 7 times in 8. Told apart most by **whether an idea is taken up again**, then by leaps at the joints, hardly by how many cells are known.

**Four bars to answer.** In a trade the saxophone says a riff, the same riff over the chords that follow or another between, and a close that ends open (`src/core/solo/riffTrade.ts`). Read blind among phrases made for reading (`src/core/backing/phrase.ts`) and spoiled ones:

| | Fine | Weak | Refused |
|---|---|---|---|
| Riffs, first round | 12 of 16 | 2 | 2 |
| Riffs, second round, after the mending | 17 of 20 | 3 | 0 |
| Phrases made for reading | 1 of 6 | 5 | 0 |
| Spoiled | 0 of 12 | 1 | 11 |

- **What makes a question:** one short figure, a rest round it, the same figure on the next chord, and a last note of a beat or more that is not home nor the root of a chord at rest.
- **What readers marked down, and is held now:** a riff moved to a chord it no longer spells, a plain major chord heard as home where it is the dominant of a minor one (this was wrong in the choruses too), a note from outside the key left by a leap, three bars alike.
- **Quarters alone swing little,** but are clear to a beginner; an off-beat entry helps as soon as the student reads eighth rests.

## 4. Where another way is better than a map of phrases

- **No written joints between phrases.** Breathe there, and join smaller cells inside the phrase instead of whole phrases.
- **No stored graph.** Which cell can follow which depends on the two chords, so it is worked out on the way; a table of pairs would be large and out of date with every cell added.
- **No plan from sparse to peak.** Draw lengths and breaths from the measured rows, let the height rise a little, and spend the effort on the idea that comes back.
- **Skill is first how an idea is taken up again,** then how smooth the joints are, then the number of phrases. A character who learns should begin to answer itself before it learns more licks.
- **A model that learns from solos is not needed** for this quality, and the solos it would learn from are not free.

## 5. What comes next

- Next for the border guard: his part in the student's band (ft_1_83).
- Another style is another library: a manouche one needs its own cells and measures, and no free set of manouche solos was found.
- In the repository only phrases we write, or ones free in both the United States and the European Union (d365).
- NEEDS-HUMAN: listen to the four clips and say whether the joined ones please, and whether the three skills can be heard.
