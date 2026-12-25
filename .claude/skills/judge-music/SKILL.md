---
name: judge-music
description: Use in pianor whenever you must say if written music sounds good or is well made (a made phrase, a draft or imported piece, a character's tune, a variation, a left hand), or before you write or change a tune yourself, to judge it from computed facts and sourced rules instead of taste.
---

# Judge music

Rules and numbers: [what-sounds-good.md](../../../docs/knowledge/theory/what-sounds-good.md). What the tool computes and how this way was tested: [core_25](../../../docs/features/core_25-judging-music.md). You read notes; you hear nothing. Say so in every report.

## 1. Get the facts

**A piece of 14 bars or more: facts first, always.** A shorter one: read the notes by sections 2 to 4, and take the facts for any bar you doubt; on such passages the facts made reviewers milder, not better.

`npx tsx tools/analysis/music-facts-cli.ts <piece folder, .abc or .chart.json> [--bars 9-16] [--style jazz] [--chords "Dm7 | G7 | C6 | %"]` prints each bar's chord, each tune note with its degree, its move and, for a note outside the chord, how it is reached and left, then a `LOOK AGAIN` list. A board may hold the facts already. **Name the style and the chords.** For jazz, cool, manouche, noir, bossa, tango, chanson, musette, choro, ragtime, blues, klezmer and flamenco `--style` reads the notes by that style's own rules. Where the chords are known (a lead sheet, a made passage) give them by name, a bar for each whole bar, or keep them as `chords` in the meta file: a note is then called a `colour` when the style lets it stay, and the list holds only what the style does not explain. Without them the tool guesses plain chords, and in jazz most of its list is then wrong: of real jazz passages 75 in 100 have an empty list with the chords given, 20 without. Never settle a doubt about an interval, a chord or a key from the ABC by hand: read it off the facts. Never judge a tune before you read the rules page.

`LOOK AGAIN` is a list of places, not of faults, and it misses faults too. Each line says how many real passages in a hundred have one, in the old books or in the style you name. A line marked `RARE` stands until you clear it in writing, in your report, with the step, pattern, style or chord that explains it and its bar. The others are only a hint: more than half of real passages have one.

**Read at most 14 tunes in one go.** Past that a reader begins to pass everything: of 41 tunes in one go reviewers caught just over half the spoiled ones, of 14 about four in five of others like them. Whoever starts a review splits a longer list among fresh reviewers.

## 2. Say what the tune is

One line for yourself: its style, whether it is a whole piece or a passage, its pattern (what the left hand does, which bars come back, how long the phrases are). A passage may start and end anywhere sensible, an end on the fifth's chord included. If the music was cut, whoever asks must say so: a cut end is not the piece's end, and is not marked.

## 3. Go through the bars, one question at a time

Answer each with yes or no and the bar and beat, for the last tune as carefully as for the first:

1. **Rub:** does a note clash with what sounds under it with no step into it or out of it? In jazz: does a note of a beat or more stand a half step over a note the left hand holds, and stay there? (rules 2 to 5, 24 to 28)
2. **Harmony:** do the tune and the left hand of some bar spell different chords? Does a chord or a key lead nowhere? (6 to 9)
3. **Odd one out:** does one note, bar or left-hand figure break a pattern the music itself has set up, where nothing (an ending, a turn, a high point) explains it? Compare every bar with the bars it repeats or answers. (12, 23)
4. **Line:** does the tune jump away and back for no reason, or wander with nothing that returns? (14 to 19)
5. **Rhythm:** does a bar go against the beat, once, in music that otherwise agrees with it? Do the hands belong to the same beat? (22)
6. **Life:** does it stand still, one bar again and again with nothing new?
7. **Ending:** does it stop somewhere that is neither home nor a clear half close? (21)

For each yes look for the reason the style, the pattern or the next notes give (the style table, rule 10 for drones, rules 24 to 28 for jazz and blues). A reason you can name with its bar clears it; "it could be meant" does not.

## 4. Mark

- `REFUSE`: a yes that nothing clears and that a listener would hear as a mistake or as aimless: a wrong note, hands that do not fit, a broken bar, a tune with no thread.
- `WEAK`: a yes that is half cleared, small and short, or a tune that is right but dull.
- `FINE`: no yes is left. Plain, old, odd or unlike the others is not a fault, and an unusual thing done twice is a style.

An uncleared `RARE` line is `WEAK` at least. One uncleared wrong note is enough to not be `FINE`: do not average it away over good bars. And do not hunt: if every question is cleared, say `FINE` and stop.

Report one line a tune: id, mark, bar and beat, the note and the rule it breaks. A tune with `RARE` lines that you call `FINE` gets each of them in the line with what clears it ("p07: FINE; bar 3 off-beat: the same rhythm answers in bar 7"). Good reasons: the tune does the same thing elsewhere, the note moves on by step, the piece turns to a new key and stays, the style does it (style table). "It is only a passing colour", or no reason at all, clears nothing.

When two versions are to be compared, judge them in both orders and call it a tie when the answers differ.

## 5. When you write music

Write, run the facts, clear every `LOOK AGAIN` line or change the note, then let a fresh reviewer judge it, never yourself. Do not flatten a tune to empty the list: a quarter of its notes outside the chord is what good tunes have.
